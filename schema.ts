import { boolean, index, integer, jsonb, numeric, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const players = pgTable("players", {
  id: text().primaryKey(), // id-ul din Netlify Identity
  email: text().notNull(),
  nickname: text(),
  nicknameKey: text("nickname_key").unique(), // nickname cu litere mici
  provider: text().notNull().default("email"),
  role: text().$type<"player" | "staff" | "owner">().notNull().default("player"),
  permissions: text().array().notNull().default([]),
  blocked: boolean().notNull().default(false),
  blockReason: text("block_reason").notNull().default(""),
  note: text().notNull().default(""),
  lastIp: text("last_ip").notNull().default(""),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
  createdAt: createdAt(),
});

export const visits = pgTable("visits", {
  id: serial().primaryKey(),
  playerId: text("player_id").notNull().references(() => players.id, { onDelete: "cascade" }),
  ip: text().notNull(),
  city: text().notNull().default(""),
  country: text().notNull().default(""),
  userAgent: text("user_agent").notNull().default(""),
  createdAt: createdAt(),
}, (t) => [
  index("visits_player_idx").on(t.playerId),
  index("visits_ip_idx").on(t.ip),
  index("visits_created_idx").on(t.createdAt),
]);

export const ipBlocks = pgTable("ip_blocks", {
  ip: text().primaryKey(),
  reason: text().notNull().default(""),
  createdAt: createdAt(),
});

export const products = pgTable("products", {
  id: text().primaryKey(),
  name: text().notNull(),
  category: text().notNull(),
  tag: text().notNull().default(""),
  icon: text().notNull().default(""),
  price: numeric({ precision: 10, scale: 2 }).notNull(),
  currency: text().notNull().default("EUR"),
  description: text().notNull().default(""),
  features: text().array().notNull().default([]),
  url: text().notNull().default(""),
  position: integer().notNull().default(0),
  visible: boolean().notNull().default(true),
});

export const announcements = pgTable("announcements", {
  id: text().primaryKey(),
  title: text().notNull(),
  body: text().notNull().default(""),
  visible: boolean().notNull().default(true),
  createdAt: createdAt(),
});

export const pages = pgTable("pages", {
  id: text().primaryKey(),
  slug: text().notNull().unique(),
  title: text().notNull(),
  body: text().notNull().default(""),
  inMenu: boolean("in_menu").notNull().default(true),
  visible: boolean().notNull().default(false),
  createdAt: createdAt(),
});

export const scripts = pgTable("scripts", {
  id: text().primaryKey(),
  name: text().notNull(),
  kind: text().$type<"js" | "css" | "html">().notNull(),
  code: text().notNull(),
  visible: boolean().notNull().default(false),
  createdAt: createdAt(),
});

export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: text().notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: serial().primaryKey(),
  actor: text().notNull(),
  action: text().notNull(),
  detail: text().notNull().default(""),
  createdAt: createdAt(),
}, (t) => [index("audit_created_idx").on(t.createdAt)]);

export const aiMessages = pgTable("ai_messages", {
  id: serial().primaryKey(),
  role: text().$type<"user" | "assistant">().notNull(),
  content: jsonb().notNull(), // blocuri Messages API: text și tool_use
  createdAt: createdAt(),
});
