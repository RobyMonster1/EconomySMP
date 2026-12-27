import { db } from "../../db/index.js";
import { settings } from "../../db/schema.js";

export const DEFAULT_SETTINGS = {
  serverIp: "",
  storeUrl: "",
  discordUrl: "",
  rconHost: "",
  rconPort: "25575",
  aiName: "Asistent",
  aiInstructions: "",
};
export type Settings = typeof DEFAULT_SETTINGS;

export const readSettings = async (): Promise<Settings> => {
  const rows = await db.select().from(settings);
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
};

/** „193.46.81.92:30039” → adresă și port; portul implicit este cel din Minecraft. */
export const splitAddress = (address: string) => {
  const [host, port] = address.split(":");
  return { host: host.trim(), port: Number(port) || 25565 };
};
