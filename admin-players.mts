import type { Config } from "@netlify/functions";
import { admin, AuthError } from "@netlify/identity";
import { and, count, desc, eq, ilike, inArray, ne, or, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { players, visits } from "../../db/schema.js";
import { api, HttpError, methodNotAllowed, readJson, text } from "../lib/http.js";
import { audit, can, findByNickname, nameOf, NICKNAME, PERMISSIONS, requireOwner, requirePermission, type Player } from "../lib/players.js";

const PAGE_SIZE = 50;

/** Ce vede echipa despre un cont; IP-ul doar cu permisiunea lui. */
const publicView = ({ nicknameKey, lastIp, ...rest }: Player, showIp: boolean) => ({ ...rest, lastIp: showIp ? lastIp : null });

const list = async (url: URL, viewer: Player) => {
  const showIp = can(viewer, "ips");
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 100).replace(/[\\%_]/g, "\\$&");
  const page = Math.max(0, Math.trunc(Number(url.searchParams.get("page"))) || 0);
  const where = q
    ? or(
        ilike(players.nickname, `%${q}%`),
        ilike(players.email, `%${q}%`),
        showIp ? inArray(players.id, db.select({ id: visits.playerId }).from(visits).where(ilike(visits.ip, `${q}%`))) : undefined,
      )
    : undefined;
  const [rows, [{ n }]] = await Promise.all([
    db.select().from(players).where(where).orderBy(sql`${players.lastSeenAt} desc nulls last`).limit(PAGE_SIZE).offset(page * PAGE_SIZE),
    db.select({ n: count() }).from(players).where(where),
  ]);
  return { players: rows.map((p) => publicView(p, showIp)), total: n, page, pageSize: PAGE_SIZE };
};

const details = async (target: Player, viewer: Player) => {
  if (!can(viewer, "ips")) return { player: publicView(target, false), visits: null, related: null };
  const history = await db.select().from(visits).where(eq(visits.playerId, target.id)).orderBy(desc(visits.id)).limit(50);
  const ips = [...new Set(history.map((v) => v.ip))];
  const related = ips.length
    ? await db.selectDistinct({ id: players.id, nickname: players.nickname, email: players.email, blocked: players.blocked })
        .from(visits).innerJoin(players, eq(players.id, visits.playerId))
        .where(and(inArray(visits.ip, ips), ne(players.id, target.id))).limit(50)
    : [];
  return { player: publicView(target, true), visits: history, related };
};

const update = async (target: Player, viewer: Player, body: Record<string, unknown>) => {
  const isOwner = viewer.role === "owner";
  if (target.role !== "player" && !isOwner) throw new HttpError(403, "Doar proprietarul poate modifica membrii echipei.");
  const changes: Partial<Player> = {};
  const notes: string[] = [];

  if ("role" in body || "permissions" in body) {
    if (!isOwner) throw new HttpError(403, "Doar proprietarul poate da permisiuni.");
    if (target.role === "owner") throw new HttpError(400, "Rolul de proprietar nu se poate schimba de aici.");
    if (body.role !== "player" && body.role !== "staff") throw new HttpError(400, "Alege un rol.");
    const wanted = Array.isArray(body.permissions) ? body.permissions : [];
    changes.role = body.role;
    changes.permissions = body.role === "staff" ? PERMISSIONS.filter((p) => wanted.includes(p)) : [];
    notes.push(body.role === "staff" ? `rol: echipă (${changes.permissions.join(", ") || "fără permisiuni"})` : "rol: jucător");
  }
  if ("blocked" in body) {
    if (target.role === "owner") throw new HttpError(400, "Contul de proprietar nu poate fi blocat.");
    changes.blocked = body.blocked === true;
    changes.blockReason = changes.blocked ? text(body.blockReason, "Motiv", 300) : "";
    notes.push(changes.blocked ? `blocat${changes.blockReason ? `: ${changes.blockReason}` : ""}` : "deblocat");
  }
  if ("nickname" in body) {
    const nickname = text(body.nickname, "Nickname", 17, true);
    if (nickname !== target.nickname) {
      if (!NICKNAME.test(nickname)) throw new HttpError(400, "Nickname-ul are 3–16 caractere: litere, cifre și _.");
      const taken = await findByNickname(nickname);
      if (taken && taken.id !== target.id) throw new HttpError(409, "Acest nickname este deja folosit.");
      changes.nickname = nickname;
      changes.nicknameKey = nickname.toLowerCase();
      notes.push(`nickname: ${nickname}`);
    }
  }
  if ("note" in body) {
    changes.note = text(body.note, "Notă", 1000);
    if (changes.note !== target.note) notes.push("notă modificată");
  }
  if (Object.keys(changes).length) await db.update(players).set(changes).where(eq(players.id, target.id));
  if (notes.length) await audit(viewer, `Cont ${nameOf(target)}`, notes.join("; "));
  return { ok: true };
};

const remove = async (target: Player, viewer: Player) => {
  if (target.role === "owner") throw new HttpError(400, "Contul de proprietar nu poate fi șters de aici.");
  try {
    await admin.deleteUser(target.id);
  } catch (error) {
    if (!(error instanceof AuthError) || error.status !== 404) throw error;
  }
  await db.delete(players).where(eq(players.id, target.id));
  await audit(viewer, "Cont șters", nameOf(target));
  return { ok: true };
};

export default api(async (req, context) => {
  const viewer = req.method === "DELETE" ? await requireOwner(req, context) : await requirePermission(req, context, "players");
  const id = context.params.id;
  if (!id) {
    if (req.method !== "GET") throw methodNotAllowed();
    return list(new URL(req.url), viewer);
  }
  const [target] = await db.select().from(players).where(eq(players.id, id));
  if (!target) throw new HttpError(404, "Contul nu există.");
  if (req.method === "GET") return details(target, viewer);
  if (req.method === "PATCH") return update(target, viewer, await readJson(req));
  if (req.method === "DELETE") return remove(target, viewer);
  throw methodNotAllowed();
});

export const config: Config = { path: ["/api/admin/players", "/api/admin/players/:id"] };
