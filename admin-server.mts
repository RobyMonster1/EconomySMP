import type { Config } from "@netlify/functions";
import { api, HttpError, readJson, text } from "../lib/http.js";
import { ACTIONS, runCommand, serverStatus } from "../lib/minecraft.js";
import { audit, requirePermission } from "../lib/players.js";
import { readSettings, splitAddress } from "../lib/settings.js";

/** Starea serverului Minecraft și comenzile trimise prin RCON. */
export default api(async (req, context) => {
  const viewer = await requirePermission(req, context, "server");
  const settings = await readSettings();
  const { host, port } = splitAddress(settings.serverIp);
  const password = Netlify.env.get("RCON_PASSWORD");

  if (req.method === "GET") {
    return { status: host ? await serverStatus(host, port) : null, address: settings.serverIp, rconReady: Boolean(password) };
  }

  const body = await readJson(req);
  let command: string;
  if (typeof body.action === "string") {
    const action = Object.hasOwn(ACTIONS, body.action) ? ACTIONS[body.action] : null;
    if (!action) throw new HttpError(400, "Acțiune necunoscută.");
    if (action.ownerOnly && viewer.role !== "owner") throw new HttpError(403, "Doar proprietarul poate face asta.");
    command = action.build(body);
  } else {
    if (viewer.role !== "owner") throw new HttpError(403, "Doar proprietarul poate scrie comenzi libere.");
    command = text(body.command, "Comandă", 1400, true).replace(/^\//, "").replace(/[\r\n]+/g, " ");
  }
  if (!password) throw new HttpError(503, "Consola nu este conectată încă: lipsește parola RCON.");
  const output = await runCommand(settings.rconHost || host, Number(settings.rconPort), password, command);
  await audit(viewer, "Comandă server", command);
  return { command, output };
});

export const config: Config = { path: "/api/admin/server", method: ["GET", "POST"] };
