import type { Config } from "@netlify/functions";
import Anthropic from "@anthropic-ai/sdk";
import { asc, desc } from "drizzle-orm";
import { db } from "../../db/index.js";
import { aiMessages, products, scripts } from "../../db/schema.js";
import { CATEGORIES } from "../lib/content.js";
import { api, HttpError, readJson, text } from "../lib/http.js";
import { requireOwner } from "../lib/players.js";
import { readSettings } from "../lib/settings.js";

const HISTORY = 30;
type Stored = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: Record<string, unknown> };

const tool = (name: string, description: string, properties: Record<string, unknown>, required: string[]): Anthropic.Tool => ({
  name,
  description: `${description} Se deschide ca ciornă în panou; proprietarul o verifică și o salvează.`,
  input_schema: { type: "object", properties, required },
});
const str = (description: string) => ({ type: "string", description });

/** Asistentul doar propune. Nimic nu se salvează și nu rulează fără proprietar. */
const TOOLS = [
  tool("scripts", "Propune un script pentru site.", {
    name: str("Nume scurt"),
    kind: { type: "string", enum: ["js", "css", "html"], description: "js = JavaScript, css = stiluri, html = widget cu etichete" },
    code: str("Codul complet, fără etichete <script> sau <style> la js și css"),
  }, ["name", "kind", "code"]),
  tool("pages", "Propune o pagină nouă pe site, la adresa /p/<slug>.", {
    title: str("Titlu"), slug: str("Adresă cu litere mici și cratime"), body: str("Conținut HTML, fără <html>, <body> și fără titlul h1"),
  }, ["title", "slug", "body"]),
  tool("announcements", "Propune un anunț pentru prima pagină.", { title: str("Titlu"), body: str("Mesaj text simplu") }, ["title", "body"]),
  tool("products", "Propune un produs în magazin.", {
    name: str("Nume"), category: { type: "string", enum: CATEGORIES }, tag: str("Etichetă scurtă cu majuscule"), icon: str("Un emoji"),
    price: str("Preț, de exemplu 4.99"), currency: str("Moneda, de obicei EUR"), description: str("O propoziție"),
    features: { type: "array", items: { type: "string" }, description: "Trei beneficii scurte" },
  }, ["name", "category", "price", "description"]),
  tool("command", "Propune o comandă pentru consola serverului Minecraft (Paper).", { command: str("Comanda, fără /") }, ["command"]),
];

const clean = (blocks: Anthropic.ContentBlock[]): Stored[] =>
  blocks.flatMap((b): Stored[] => {
    if (b.type === "text" && b.text.trim()) return [{ type: "text", text: b.text }];
    if (b.type === "tool_use") return [{ type: "tool_use", id: b.id, name: b.name, input: b.input as Record<string, unknown> }];
    return [];
  });

/** Reface conversația pentru API: fiecare propunere primește un rezultat înaintea mesajului următor. */
const toApi = (rows: (typeof aiMessages.$inferSelect)[]): Anthropic.MessageParam[] => {
  const start = rows.findIndex((r) => r.role === "user");
  return rows.slice(Math.max(0, start)).map((row, i, all): Anthropic.MessageParam => {
    const blocks = row.content as Stored[];
    if (row.role === "assistant" || i === 0) return { role: row.role, content: blocks };
    const pending = (all[i - 1].content as Stored[]).flatMap((b) => (b.type === "tool_use" ? [b.id] : []));
    const results = pending.map((id): Anthropic.ToolResultBlockParam => ({
      type: "tool_result", tool_use_id: id, content: "Ciorna a fost afișată proprietarului. Nu știi dacă a salvat-o.",
    }));
    return { role: "user", content: [...results, ...blocks] };
  });
};

const systemPrompt = async (name: string, instructions: string, serverIp: string) => {
  const [items, code] = await Promise.all([
    db.select({ name: products.name, category: products.category, price: products.price, currency: products.currency }).from(products).orderBy(asc(products.position)),
    db.select({ name: scripts.name, kind: scripts.kind, visible: scripts.visible }).from(scripts),
  ]);
  return `Ești ${name}, asistentul personal al proprietarului EconomySMP, un server Minecraft Paper cu magazin online (${serverIp}).
Vorbești doar cu proprietarul, în panoul lui de administrare. Răspunde în română, scurt și concret, ca text simplu, fără Markdown.

Când proprietarul vrea un script, o pagină, un anunț, un produs sau o comandă, folosește instrumentul potrivit; el primește o ciornă pe care o verifică și o salvează. Nu spune niciodată că ai salvat sau ai executat ceva.
Dacă ajustează ceva propus înainte, trimite din nou ciorna completă.

Site-ul: HTML și JavaScript simplu, fără framework. Scripturile rulează pe prima pagină și pe paginile /p/, după ce s-au încărcat produsele; nu rulează în panou sau pe pagina de cont. Elemente utile: header.nav, .hero, #products cu article.product, #hud, #hotbar. Font "Monocraft"; culori: text alb, galben #ffff55, auriu #ffaa00, verde #3a7d2c.
Pluginuri probabile: LuckPerms, EssentialsX, Tebex. Dacă o comandă depinde de un plugin, spune asta.

Produse: ${items.map((p) => `${p.name} (${p.category}, ${p.price} ${p.currency})`).join("; ") || "niciunul"}.
Scripturi: ${code.map((s) => `${s.name} (${s.kind}, ${s.visible ? "pornit" : "oprit"})`).join("; ") || "niciunul"}.
${instructions ? `\nInstrucțiunile proprietarului:\n${instructions}` : ""}`;
};

export default api(async (req, context) => {
  await requireOwner(req, context);

  if (req.method === "GET") {
    const rows = await db.select().from(aiMessages).orderBy(desc(aiMessages.id)).limit(HISTORY);
    return { name: (await readSettings()).aiName, messages: rows.reverse().map(({ role, content }) => ({ role, content })) };
  }
  if (req.method === "DELETE") {
    await db.delete(aiMessages);
    return { ok: true };
  }

  const message = text((await readJson(req)).message, "Mesaj", 8000, true);
  const [settings, past] = await Promise.all([
    readSettings(),
    db.select().from(aiMessages).orderBy(desc(aiMessages.id)).limit(HISTORY),
  ]);
  const question = { id: 0, role: "user" as const, content: [{ type: "text", text: message }], createdAt: new Date() };
  const stream = new Anthropic().messages.stream({
    model: "claude-opus-5-6",
    max_tokens: 8000,
    output_config: { effort: "low" }, // răspunsul trebuie să încapă în cele 60 de secunde ale funcției
    system: await systemPrompt(settings.aiName, settings.aiInstructions, settings.serverIp),
    tools: TOOLS,
    messages: toApi([...past.reverse(), question]),
  });

  const encoder = new TextEncoder();
  const body = new ReadableStream({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      try {
        send({ type: "start" });
        for await (const event of stream) {
          if (event.type !== "content_block_delta" && event.type !== "content_block_start") continue;
          if (event.type === "content_block_delta" && event.delta.type === "text_delta") send({ type: "text", text: event.delta.text });
          if (event.type === "content_block_start" && event.content_block.type === "tool_use") send({ type: "drafting" });
        }
        const final = await stream.finalMessage();
        if (final.stop_reason === "refusal") throw new HttpError(422, "Asistentul nu poate răspunde la această cerere. Reformuleaz-o.");
        if (final.stop_reason === "max_tokens") throw new HttpError(422, "Răspunsul era prea lung. Cere-l pe bucăți mai mici.");
        const content = clean(final.content);
        if (!content.length) throw new HttpError(502, "Asistentul nu a răspuns. Încearcă din nou.");
        // Se salvează doar schimburile complete, ca istoricul să rămână valid.
        await db.insert(aiMessages).values([{ role: "user", content: question.content }, { role: "assistant", content }]);
        send({ type: "done", content });
      } catch (error) {
        if (!(error instanceof HttpError)) console.error(error);
        const reason = error instanceof HttpError ? error.message
          : error instanceof Anthropic.RateLimitError ? "Asistentul e ocupat sau s-au terminat creditele. Încearcă mai târziu."
          : "Asistentul nu este disponibil acum. Încearcă din nou.";
        send({ type: "error", error: reason });
      }
      controller.close();
    },
  });
  return new Response(body, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "private, no-store" } });
});

export const config: Config = { path: "/api/admin/ai", method: ["GET", "POST", "DELETE"] };
