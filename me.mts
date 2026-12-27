import type { Config } from "@netlify/functions";
import { desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { players, visits } from "../../db/schema.js";
import { api, HttpError, readJson, text } from "../lib/http.js";
import { can, currentPlayer, findByNickname, NICKNAME, PERMISSIONS, requirePlayer } from "../lib/players.js";

export default api(async (req, context) => {
  if (req.method === "POST") {
    const player = await requirePlayer(req, context);
    if (player.nickname) throw new HttpError(409, "Ai deja un nickname. Doar echipa îl poate schimba.");
    const nickname = text((await readJson(req)).nickname, "Nickname", 17, true);
    if (!NICKNAME.test(nickname)) throw new HttpError(400, "Nickname-ul are 3–16 caractere: litere, cifre și _.");
    if (await findByNickname(nickname)) throw new HttpError(409, "Acest nickname este deja folosit.");
    await db.update(players).set({ nickname, nicknameKey: nickname.toLowerCase() }).where(eq(players.id, player.id));
    return { ok: true };
  }

  const session = await currentPlayer(req, context);
  if (!session) return { signedIn: false };
  const { player, denied } = session;
  if (denied) return { signedIn: true, denied };
  const [recent, owners] = await Promise.all([
    db.select({ ip: visits.ip, city: visits.city, country: visits.country, createdAt: visits.createdAt })
      .from(visits).where(eq(visits.playerId, player.id)).orderBy(desc(visits.createdAt)).limit(5),
    db.select({ id: players.id }).from(players).where(eq(players.role, "owner")).limit(1),
  ]);
  return {
    signedIn: true,
    id: player.id,
    nickname: player.nickname,
    email: player.email,
    provider: player.provider,
    role: player.role,
    permissions: PERMISSIONS.filter((p) => can(player, p)),
    createdAt: player.createdAt,
    visits: recent,
    hasOwner: owners.length > 0,
    netlifyMember: Boolean(context.user),
  };
});

export const config: Config = { path: "/api/me", method: ["GET", "POST"] };
