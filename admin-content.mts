import type { Config } from "@netlify/functions";
import { and, eq, ne } from "drizzle-orm";
import { db } from "../../db/index.js";
import { pages, products } from "../../db/schema.js";
import { CONTENT, type ContentKind } from "../lib/content.js";
import { api, HttpError, methodNotAllowed, readJson } from "../lib/http.js";
import { audit, requireOwner, requirePermission } from "../lib/players.js";

/** Listează, adaugă, modifică și șterge produse, anunțuri, pagini și scripturi. */
export default api(async (req, context) => {
  const { kind, id } = context.params;
  if (!Object.hasOwn(CONTENT, kind)) throw new HttpError(404, "Nu există.");
  const type = CONTENT[kind as ContentKind];
  const viewer = type.permission ? await requirePermission(req, context, type.permission) : await requireOwner(req, context);
  // Tabelele au forme diferite; `parse` garantează că valorile se potrivesc cu tabelul ales.
  const table = type.table as typeof products;

  if (req.method === "GET" && !id) {
    const rows = await db.select().from(table);
    const sortKey = (row: Record<string, unknown>) => (kind === "products" ? Number(row.position) : -new Date(String(row.createdAt)).getTime());
    return { items: rows.sort((a, b) => sortKey(a) - sortKey(b)) };
  }

  if (req.method === "DELETE" && id) {
    const [gone] = await db.delete(table).where(eq(table.id, id)).returning();
    if (!gone) throw new HttpError(404, "Elementul nu mai există.");
    await audit(viewer, `A șters ${type.label}`, String((gone as Record<string, unknown>)[type.nameKey]));
    return { ok: true };
  }

  if ((req.method === "POST" && !id) || (req.method === "PUT" && id)) {
    const values = type.parse(await readJson(req)) as unknown as Omit<typeof products.$inferInsert, "id">;
    const itemId = id ?? crypto.randomUUID().slice(0, 13);
    if (kind === "pages") {
      const [taken] = await db.select({ id: pages.id }).from(pages)
        .where(and(eq(pages.slug, (values as unknown as { slug: string }).slug), ne(pages.id, itemId)));
      if (taken) throw new HttpError(409, "Există deja o pagină cu această adresă.");
    }
    const [saved] = id
      ? await db.update(table).set(values).where(eq(table.id, id)).returning()
      : await db.insert(table).values({ id: itemId, ...values }).returning();
    if (!saved) throw new HttpError(404, "Elementul nu mai există.");
    await audit(viewer, `${id ? "A modificat" : "A adăugat"} ${type.label}`, String((saved as Record<string, unknown>)[type.nameKey]));
    return { item: saved };
  }
  throw methodNotAllowed();
});

export const config: Config = { path: ["/api/admin/content/:kind", "/api/admin/content/:kind/:id"] };
