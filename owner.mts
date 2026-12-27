import type { Config } from "@netlify/functions";
import { redirectToSignIn } from "@netlify/access";
import { eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { players } from "../../db/schema.js";
import { api, HttpError } from "../lib/http.js";
import { audit, requirePlayer } from "../lib/players.js";

/**
 * Cum devine un cont proprietar: vizitatorul dovedește că e membru al echipei Netlify
 * care deține site-ul. Nimeni altcineva nu poate trece de acest pas.
 */
export default api(async (req, context) => {
  if (req.method === "GET") {
    if (!context.user) return redirectToSignIn();
    return new Response(null, { status: 302, headers: { Location: "/cont/?proprietar=1", "Cache-Control": "private, no-store" } });
  }
  if (!context.user) throw new HttpError(403, "Conectează-te întâi cu contul tău Netlify.");
  const player = await requirePlayer(req, context);
  await db.update(players).set({ role: "owner", blocked: false }).where(eq(players.id, player.id));
  await audit(player, "A devenit proprietar");
  return { ok: true };
});

export const config: Config = { path: "/api/owner", method: ["GET", "POST"] };
