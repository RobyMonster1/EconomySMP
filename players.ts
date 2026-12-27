import type { Context } from "@netlify/functions";
import { getIdentityConfig, refreshSession } from "@netlify/identity";
import { eq, lt } from "drizzle-orm";
import { db } from "../../db/index.js";
import { auditLog, ipBlocks, players, visits } from "../../db/schema.js";
import { HttpError } from "./http.js";

export type Player = typeof players.$inferSelect;

/** Permisiunile pe care proprietarul le poate da echipei. Proprietarul le are pe toate. */
export const PERMISSIONS = ["players", "ips", "server", "products", "announcements"] as const;
export type Permission = (typeof PERMISSIONS)[number];

const VISIT_GAP_MS = 30 * 60 * 1000;
const VISIT_KEEP_DAYS = 90;

/** Nume Java (litere, cifre, _) sau Bedrock prin Floodgate (cu punct în față). */
export const NICKNAME = /^\.?[A-Za-z0-9_]{3,16}$/;

type IdentityUser = {
  id: string;
  email: string;
  app_metadata?: { provider?: string };
  user_metadata?: { nickname?: unknown };
};

/** Întreabă Identity cine deține sesiunea, ca un cont șters sau un token fals să nu treacă. */
const sessionUser = async (context: Context): Promise<IdentityUser | null> => {
  if (!context.cookies.get("nf_jwt")) return null;
  const token = (await refreshSession().catch(() => null)) ?? context.cookies.get("nf_jwt");
  const url = getIdentityConfig()?.url;
  if (!token || !url) return null;
  const res = await fetch(`${url}/user`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(5000),
  });
  if (res.ok) return (await res.json()) as IdentityUser;
  if (res.status < 500) return null;
  throw new HttpError(503, "Serviciul de conturi nu răspunde. Încearcă din nou.");
};

const findById = async (id: string) => (await db.select().from(players).where(eq(players.id, id)))[0];

export const findByNickname = async (nickname: string) =>
  (await db.select().from(players).where(eq(players.nicknameKey, nickname.toLowerCase())))[0];

const createPlayer = async (user: IdentityUser): Promise<Player> => {
  const base = { id: user.id, email: user.email, provider: user.app_metadata?.provider ?? "email" };
  const wanted = user.user_metadata?.nickname;
  if (typeof wanted === "string" && NICKNAME.test(wanted)) {
    await db.insert(players).values({ ...base, nickname: wanted, nicknameKey: wanted.toLowerCase() }).onConflictDoNothing();
  }
  // Dacă numele a fost luat între timp, contul se creează fără nume și îl alege jucătorul.
  await db.insert(players).values(base).onConflictDoNothing();
  return (await findById(user.id))!;
};

export const isIpBlocked = async (ip: string) =>
  (await db.select().from(ipBlocks).where(eq(ipBlocks.ip, ip))).length > 0;

const recordVisit = async (player: Player, req: Request, context: Context) => {
  const now = new Date();
  const recent = player.lastSeenAt && now.getTime() - player.lastSeenAt.getTime() < VISIT_GAP_MS;
  if (recent && player.lastIp === context.ip) return;
  await db.insert(visits).values({
    playerId: player.id,
    ip: context.ip,
    city: context.geo?.city ?? "",
    country: context.geo?.country?.name ?? "",
    userAgent: (req.headers.get("user-agent") ?? "").slice(0, 300),
  });
  await db.update(players).set({ lastSeenAt: now, lastIp: context.ip }).where(eq(players.id, player.id));
  await db.delete(visits).where(lt(visits.createdAt, new Date(now.getTime() - VISIT_KEEP_DAYS * 86_400_000)));
};

/** Jucătorul conectat, sau null. `denied` spune de ce nu are acces. */
export const currentPlayer = async (req: Request, context: Context) => {
  const user = await sessionUser(context);
  if (!user) return null;
  let player = (await findById(user.id)) ?? (await createPlayer(user));
  if (player.email !== user.email) {
    await db.update(players).set({ email: user.email }).where(eq(players.id, user.id));
    player = { ...player, email: user.email };
  }
  await recordVisit(player, req, context);
  let denied = "";
  if (player.role !== "owner") {
    if (player.blocked) denied = player.blockReason || "Contul tău a fost blocat.";
    else if (await isIpBlocked(context.ip)) denied = "Accesul de la această adresă IP a fost blocat.";
  }
  return { player, denied };
};

export const requirePlayer = async (req: Request, context: Context): Promise<Player> => {
  const session = await currentPlayer(req, context);
  if (!session) throw new HttpError(401, "Conectează-te ca să continui.");
  if (session.denied) throw new HttpError(403, session.denied);
  return session.player;
};

export const can = (player: Player, permission: Permission) =>
  player.role === "owner" || (player.role === "staff" && player.permissions.includes(permission));

export const requirePermission = async (req: Request, context: Context, permission: Permission) => {
  const player = await requirePlayer(req, context);
  if (!can(player, permission)) throw new HttpError(403, "Nu ai permisiunea pentru această acțiune.");
  return player;
};

export const requireOwner = async (req: Request, context: Context) => {
  const player = await requirePlayer(req, context);
  if (player.role !== "owner") throw new HttpError(403, "Doar proprietarul poate face asta.");
  return player;
};

export const nameOf = (player: Player) => player.nickname ?? player.email;

export const audit = (player: Player, action: string, detail = "") =>
  db.insert(auditLog).values({ actor: nameOf(player), action, detail: detail.slice(0, 500) });
