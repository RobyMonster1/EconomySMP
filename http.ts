import type { Context } from "@netlify/functions";

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type Handler = (req: Request, context: Context) => Promise<Response | object>;

/** Învelește un endpoint: verifică originea, transformă erorile în JSON și oprește cache-ul. */
export const api = (handler: Handler) => async (req: Request, context: Context): Promise<Response> => {
  try {
    // Cererile care modifică date pot veni doar din paginile acestui site.
    if (req.method !== "GET" && req.headers.get("sec-fetch-site") !== "same-origin") {
      throw new HttpError(403, "Cererea nu vine de pe acest site.");
    }
    const result = await handler(req, context);
    if (result instanceof Response) return result;
    return Response.json(result, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof HttpError) {
      return Response.json({ error: error.message }, { status: error.status, headers: { "Cache-Control": "private, no-store" } });
    }
    console.error(error);
    return Response.json({ error: "A apărut o eroare pe server. Încearcă din nou." }, { status: 500 });
  }
};

export const readJson = async (req: Request): Promise<Record<string, unknown>> => {
  const body = await req.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Date invalide.");
  return body as Record<string, unknown>;
};

/** Text curățat, cu limită de lungime. */
export const text = (value: unknown, label: string, max: number, required = false): string => {
  const s = typeof value === "string" ? value.trim() : "";
  if (required && !s) throw new HttpError(400, `Completează câmpul „${label}”.`);
  if (s.length > max) throw new HttpError(400, `Câmpul „${label}” are cel mult ${max} de caractere.`);
  return s;
};

export const webUrl = (value: unknown, label: string): string => {
  const s = text(value, label, 500);
  if (!s) return "";
  try {
    if (["https:", "http:"].includes(new URL(s).protocol)) return s;
  } catch { /* mesajul de mai jos */ }
  throw new HttpError(400, `„${label}” trebuie să fie un link complet, care începe cu https://.`);
};

export const methodNotAllowed = () => new HttpError(405, "Metodă nepermisă.");
