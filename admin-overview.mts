import type { Config } from "@netlify/functions";
import { count, desc, eq, gte } from "drizzle-orm";
import { db } from "../../db/index.js";
import { auditLog, players } from "../../db/schema.js";
import { api, HttpError } from "../lib/http.js";
import { requirePlayer } from "../lib/players.js";
import { readSettings, splitAddress } from "../lib/settings.js";
import { serverStatus } from "../lib/minecraft.js";

const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

export default api(async (req, context) => {
  const player = await requirePlayer(req, context);
  if (player.role === "player") throw new HttpError(403, "Panoul este doar pentru echipă.");
  const { serverIp } = await readSettings();
  const { host, port } = splitAddress(serverIp);
  const [total, fresh, blocked, active, status, log] = await Promise.all([
    db.select({ n: count() }).from(players),
    db.select({ n: count() }).from(players).where(gte(players.createdAt, daysAgo(7))),
    db.select({ n: count() }).from(players).where(eq(players.blocked, true)),
    db.select({ n: count() }).from(players).where(gte(players.lastSeenAt, daysAgo(1))),
    host ? serverStatus(host, port) : null,
    player.role === "owner" ? db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(100) : [],
  ]);
  return { players: total[0].n, fresh: fresh[0].n, blocked: blocked[0].n, active: active[0].n, status, log };
});

export const config: Config = { path: "/api/admin/overview", method: "GET" };
