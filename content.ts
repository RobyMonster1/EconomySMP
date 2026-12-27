import { HttpError, text, webUrl } from "./http.js";
import { announcements, pages, products, scripts } from "../../db/schema.js";
import type { Permission } from "./players.js";

type Body = Record<string, unknown>;

export const CATEGORIES = ["ranks", "kits", "cosmetics", "kingdoms", "keys", "money", "bundles"];
const SCRIPT_KINDS = ["js", "css", "html"] as const;

const slugify = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

const parseProduct = (b: Body) => {
  const price = Number(String(b.price ?? "").replace(",", "."));
  if (!String(b.price ?? "").trim() || !Number.isFinite(price) || price < 0 || price > 99_999) throw new HttpError(400, "Scrie un preț valid, de exemplu 4.99.");
  if (!CATEGORIES.includes(String(b.category))) throw new HttpError(400, "Alege categoria produsului.");
  const currency = text(b.currency, "Moneda", 3) || "EUR";
  const features = (Array.isArray(b.features) ? b.features : []).map((f) => text(f, "Beneficii", 120)).filter(Boolean).slice(0, 10);
  return {
    name: text(b.name, "Nume", 80, true),
    category: String(b.category),
    tag: text(b.tag, "Etichetă", 30),
    icon: text(b.icon, "Iconiță", 16),
    price: price.toFixed(2),
    currency: currency.toUpperCase(),
    description: text(b.description, "Descriere", 500),
    features,
    url: webUrl(b.url, "Link Tebex"),
    position: Math.min(100_000, Math.max(0, Math.trunc(Number(b.position)) || 0)),
    visible: b.visible === true,
  };
};

const parseAnnouncement = (b: Body) => ({
  title: text(b.title, "Titlu", 120, true),
  body: text(b.body, "Mesaj", 2000),
  visible: b.visible === true,
});

const parsePage = (b: Body) => {
  const title = text(b.title, "Titlu", 120, true);
  const slug = slugify(text(b.slug, "Adresă", 80) || title);
  if (!slug) throw new HttpError(400, "Adresa paginii trebuie să conțină litere sau cifre.");
  return { title, slug, body: text(b.body, "Conținut", 200_000), inMenu: b.inMenu === true, visible: b.visible === true };
};

const parseScript = (b: Body) => {
  const kind = SCRIPT_KINDS.find((k) => k === b.kind);
  if (!kind) throw new HttpError(400, "Alege tipul de cod.");
  return { name: text(b.name, "Nume", 80, true), kind, code: text(b.code, "Cod", 200_000, true), visible: b.visible === true };
};

/** Paginile și scripturile pot rula cod în browserul vizitatorilor, deci sunt doar ale proprietarului. */
export const CONTENT = {
  products: { table: products, parse: parseProduct, permission: "products" as Permission, label: "produsul", nameKey: "name" },
  announcements: { table: announcements, parse: parseAnnouncement, permission: "announcements" as Permission, label: "anunțul", nameKey: "title" },
  pages: { table: pages, parse: parsePage, permission: null, label: "pagina", nameKey: "title" },
  scripts: { table: scripts, parse: parseScript, permission: null, label: "scriptul", nameKey: "name" },
} as const;
export type ContentKind = keyof typeof CONTENT;
