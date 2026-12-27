import type { Config } from "@netlify/functions";
import { asc, desc, eq } from "drizzle-orm";
import { db } from "../../db/index.js";
import { announcements, pages, products, scripts } from "../../db/schema.js";
import { api } from "../lib/http.js";
import { currentPlayer } from "../lib/players.js";
import { readSettings } from "../lib/settings.js";

/** Tot ce afișează pagina magazinului, într-o singură cerere. */
export default api(async (req, context) => {
  const [settings, productRows, news, menu, code, session] = await Promise.all([
    readSettings(),
    db.select().from(products).where(eq(products.visible, true)).orderBy(asc(products.position), asc(products.name)),
    db.select().from(announcements).where(eq(announcements.visible, true)).orderBy(desc(announcements.createdAt)).limit(5),
    db.select({ slug: pages.slug, title: pages.title, inMenu: pages.inMenu, visible: pages.visible }).from(pages).orderBy(asc(pages.createdAt)),
    db.select({ name: scripts.name, kind: scripts.kind, code: scripts.code }).from(scripts).where(eq(scripts.visible, true)).orderBy(asc(scripts.createdAt)),
    // magazinul se afișează și dacă serviciul de conturi nu răspunde
    currentPlayer(req, context).catch((error) => { console.error(error); return null; }),
  ]);
  return {
    serverIp: settings.serverIp,
    storeUrl: settings.storeUrl,
    discordUrl: settings.discordUrl,
    products: productRows.map(({ visible, position, ...product }) => product),
    announcements: news.map(({ title, body, createdAt }) => ({ title, body, createdAt })),
    pages: menu.filter((p) => p.inMenu && p.visible).map(({ slug, title }) => ({ slug, title })),
    scripts: code,
    me: session && { nickname: session.player.nickname, team: !session.denied && session.player.role !== "player" },
  };
});

export const config: Config = { path: "/api/site", method: "GET" };
