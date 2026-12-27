import type { Config } from "@netlify/functions";
import { AuthError, login, signup } from "@netlify/identity";
import { api, HttpError, readJson, text } from "../lib/http.js";
import { findByNickname, isIpBlocked, NICKNAME } from "../lib/players.js";

const BAD_LOGIN = "Numele sau parola nu sunt corecte. Dacă abia ți-ai făcut cont, confirmă întâi adresa de email.";

const signIn = async (name: string, password: string) => {
  const email = name.includes("@") ? name : (await findByNickname(name))?.email;
  if (!email) throw new HttpError(401, BAD_LOGIN);
  try {
    await login(email, password);
  } catch (error) {
    if (error instanceof AuthError && error.status && error.status < 500) {
      throw error.status === 429 ? new HttpError(429, "Prea multe încercări. Așteaptă câteva minute.") : new HttpError(401, BAD_LOGIN);
    }
    throw error;
  }
};

/** Conectare cu nickname sau email și înregistrare cu nickname, email și parolă. */
export default api(async (req, context) => {
  const body = await readJson(req);
  const password = typeof body.password === "string" ? body.password : "";
  if (await isIpBlocked(context.ip)) throw new HttpError(403, "Accesul de la această adresă IP a fost blocat.");

  if (context.params.action === "login") {
    await signIn(text(body.name, "Nickname sau email", 254, true), password);
    return { ok: true };
  }
  if (context.params.action !== "signup") throw new HttpError(404, "Nu există.");

  const nickname = text(body.nickname, "Nickname", 17, true);
  const email = text(body.email, "Email", 254, true);
  if (!NICKNAME.test(nickname)) throw new HttpError(400, "Nickname-ul are 3–16 caractere: litere, cifre și _.");
  if (password.length < 8) throw new HttpError(400, "Parola are cel puțin 8 caractere.");
  if (await findByNickname(nickname)) throw new HttpError(409, "Acest nickname este deja folosit.");
  try {
    const user = await signup(email, password, { nickname, full_name: nickname });
    if (!user.confirmedAt) return { confirm: true };
  } catch (error) {
    if (!(error instanceof AuthError) || !error.status || error.status >= 500) throw error;
    if (error.status === 403) throw new HttpError(403, "Înregistrările sunt închise momentan.");
    if (error.status === 429) throw new HttpError(429, "Prea multe încercări. Așteaptă câteva minute.");
    throw new HttpError(400, "Nu am putut crea contul. Verifică emailul; dacă ai deja cont, conectează-te sau resetează parola.");
  }
  await signIn(email, password);
  return { ok: true };
});

export const config: Config = {
  path: "/api/auth/:action",
  method: "POST",
  rateLimit: { windowSize: 60, windowLimit: 10, aggregateBy: ["ip", "domain"] },
};
