import type { Config, Context } from "@netlify/functions";
import { asc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pages, scripts } from "../../db/schema.js";
import { currentPlayer } from "../lib/players.js";

const escape = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const shell = (title: string, body: string, code: object[]) => `<!doctype html>
<html lang="ro">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escape(title)} — EconomySMP</title>
  <link rel="stylesheet" href="/assets/style.css">
  <link rel="stylesheet" href="/assets/panel.css">
</head>
<body class="plain">
  <header class="bar wrap">
    <a class="brand" href="/"><span class="brand-cube" data-pixel="coin"></span><span>Economy<b>SMP</b></span></a>
    <a class="btn" href="/">Înapoi la magazin</a>
  </header>
  <main class="wrap"><article class="card page-body"><h1>${escape(title)}</h1>
${body}
  </article></main>
  <script type="application/json" id="siteScripts">${JSON.stringify(code).replace(/</g, "\\u003c")}</script>
  <script src="/assets/icons.js"></script><script src="/assets/extras.js"></script>
</body>
</html>`;

/** Paginile create din panou. Cele nepublicate le vede doar proprietarul. */
export default async (req: Request, context: Context) => {
  const headers = { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" };
  const [page] = await db.select().from(pages).where(eq(pages.slug, context.params.slug));
  let allowed = page?.visible;
  if (page && !allowed) {
    const session = await currentPlayer(req, context).catch(() => null);
    allowed = session?.player.role === "owner";
  }
  if (!page || !allowed) {
    return new Response(shell("Pagina nu există", "<p>Verifică adresa sau întoarce-te la magazin.</p>", []), { status: 404, headers });
  }
  const code = await db.select({ name: scripts.name, kind: scripts.kind, code: scripts.code }).from(scripts)
    .where(eq(scripts.visible, true)).orderBy(asc(scripts.createdAt));
  return new Response(shell(page.title, page.body, code), { headers });
};

export const config: Config = { path: "/p/:slug", method: "GET" };
