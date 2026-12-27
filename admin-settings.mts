import type { Config } from "@netlify/functions";
import { sql } from "drizzle-orm";
import { db } from "../../db/index.js";
import { settings } from "../../db/schema.js";
import { api, HttpError, readJson, text, webUrl } from "../lib/http.js";
import { audit, requireOwner } from "../lib/players.js";
import { readSettings, type Settings } from "../lib/settings.js";

const HOST = /^[A-Za-z0-9.-]{1,253}$/;

export default api(async (req, context) => {
  const viewer = await requireOwner(req, context);
  if (req.method === "GET") return { settings: await readSettings(), rconReady: Netlify.env.has("RCON_PASSWORD") };

  const body = await readJson(req);
  const values: Settings = {
    serverIp: text(body.serverIp, "Adresa serverului", 260, true),
    storeUrl: webUrl(body.storeUrl, "Magazin Tebex"),
    discordUrl: webUrl(body.discordUrl, "Invitație Discord"),
    rconHost: text(body.rconHost, "Adresa RCON", 253),
    rconPort: text(body.rconPort, "Port RCON", 5) || "25575",
    aiName: text(body.aiName, "Numele asistentului", 40) || "Asistent",
    aiInstructions: text(body.aiInstructions, "Instrucțiuni pentru asistent", 4000),
  };
  if (!/^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(values.serverIp)) throw new HttpError(400, "Scrie adresa serverului ca IP:port, de exemplu 193.46.81.92:30039.");
  if (values.rconHost && !HOST.test(values.rconHost)) throw new HttpError(400, "Adresa RCON nu este validă.");
  if (!/^\d+$/.test(values.rconPort) || Number(values.rconPort) < 1 || Number(values.rconPort) > 65535) throw new HttpError(400, "Portul RCON este un număr între 1 și 65535.");

  await db.insert(settings).values(Object.entries(values).map(([key, value]) => ({ key, value })))
    .onConflictDoUpdate({ target: settings.key, set: { value: sql`excluded.value` } });
  await audit(viewer, "A modificat setările");
  return { ok: true };
});

export const config: Config = { path: "/api/admin/settings", method: ["GET", "PUT"] };
