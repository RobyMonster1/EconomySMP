import { isIP } from "node:net";
import type { Config } from "@netlify/functions";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { ipBlocks, players, visits } from "../../db/schema.js";
import { api, HttpError, methodNotAllowed, readJson, text } from "../lib/http.js";
import { audit, requirePermission } from "../lib/players.js";

export default api(async (req, context) => {
  const viewer = await requirePermission(req, context, "ips");

  if (req.method === "GET") {
    const lastSeen = sql<string>`max(${visits.createdAt})`;
    const [recent, blocks] = await Promise.all([
      db.select({
        ip: visits.ip,
        city: sql<string>`max(${visits.city})`,
        country: sql<string>`max(${visits.country})`,
        visits: sql<number>`count(*)::int`,
        accounts: sql<string[]>`array_agg(distinct coalesce(${players.nickname}, ${players.email}))`,
        lastSeen,
      }).from(visits).innerJoin(players, eq(players.id, visits.playerId)).groupBy(visits.ip).orderBy(desc(lastSeen)).limit(200),
      db.select().from(ipBlocks).orderBy(desc(ipBlocks.createdAt)),
    ]);
    return { recent, blocks, yourIp: context.ip };
  }

  const body = await readJson(req);
  const ip = text(body.ip, "Adresă IP", 45, true);
  if (req.method === "POST") {
    if (!isIP(ip)) throw new HttpError(400, "Scrie o adresă IP validă.");
    if (ip === context.ip) throw new HttpError(400, "Aceasta este adresa ta IP. Nu o poți bloca.");
    const reason = text(body.reason, "Motiv", 300);
    await db.insert(ipBlocks).values({ ip, reason }).onConflictDoUpdate({ target: ipBlocks.ip, set: { reason } });
    await audit(viewer, "IP blocat", reason ? `${ip}: ${reason}` : ip);
    return { ok: true };
  }
  if (req.method === "DELETE") {
    await db.delete(ipBlocks).where(eq(ipBlocks.ip, ip));
    await audit(viewer, "IP deblocat", ip);
    return { ok: true };
  }
  throw methodNotAllowed();
});

export const config: Config = { path: "/api/admin/ips" };
