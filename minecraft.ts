import net from "node:net";
import { HttpError } from "./http.js";

const TIMEOUT_MS = 6000;

/** Deschide o conexiune TCP, rulează `work` și o închide mereu, inclusiv la expirare. */
const withSocket = <T>(host: string, port: number, work: (socket: net.Socket, done: (value: T) => void, fail: (error: Error) => void) => void) =>
  new Promise<T>((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    const finish = (settle: () => void) => { clearTimeout(timer); socket.destroy(); settle(); };
    const fail = (error: Error) => finish(() => reject(error));
    const timer = setTimeout(() => fail(new Error("timeout")), TIMEOUT_MS);
    socket.on("error", fail);
    socket.on("close", () => fail(new Error("closed")));
    socket.on("connect", () => work(socket, (value) => finish(() => resolve(value)), fail));
  });

// ---------- Starea serverului (Server List Ping, fără parolă) ----------

const varint = (value: number) => {
  const bytes: number[] = [];
  do {
    const more = value > 127;
    bytes.push((value & 127) | (more ? 128 : 0));
    value >>>= 7;
  } while (value);
  return Buffer.from(bytes);
};

/** Citește un varint; null dacă nu au sosit destui octeți. */
const readVarint = (data: Buffer, offset: number) => {
  let value = 0;
  for (let i = 0; i < 5; i++) {
    if (offset + i >= data.length) return null;
    value |= (data[offset + i] & 127) << (7 * i);
    if (!(data[offset + i] & 128)) return { value, next: offset + i + 1 };
  }
  throw new Error("varint");
};

const packet = (...parts: Buffer[]) => {
  const body = Buffer.concat(parts);
  return Buffer.concat([varint(body.length), body]);
};

const plainText = (description: unknown): string => {
  if (typeof description === "string") return description;
  if (!description || typeof description !== "object") return "";
  const { text = "", extra = [] } = description as { text?: string; extra?: unknown[] };
  return text + extra.map(plainText).join("");
};

const stripColors = (s: string) => s.replace(/§[0-9A-FK-ORX]/gi, "");

export type ServerStatus = { online: boolean; players: number; max: number; version: string; motd: string; sample: string[] };

export const serverStatus = async (host: string, port: number): Promise<ServerStatus> => {
  try {
    const json = await withSocket<string>(host, port, (socket, done, fail) => {
      const name = Buffer.from(host);
      const portBytes = Buffer.alloc(2);
      portBytes.writeUInt16BE(port);
      socket.write(Buffer.concat([
        packet(varint(0), varint(767), varint(name.length), name, portBytes, varint(1)),
        packet(varint(0)),
      ]));
      let data = Buffer.alloc(0);
      socket.on("data", (chunk: Buffer) => {
        data = Buffer.concat([data, chunk]);
        try {
          const length = readVarint(data, 0);
          if (!length || data.length < length.next + length.value) return;
          const id = readVarint(data, length.next)!;
          const size = readVarint(data, id.next)!;
          done(data.subarray(size.next, size.next + size.value).toString());
        } catch (error) { fail(error as Error); }
      });
    });
    const info = JSON.parse(json);
    return {
      online: true,
      players: info.players?.online ?? 0,
      max: info.players?.max ?? 0,
      version: info.version?.name ?? "",
      motd: stripColors(plainText(info.description)).trim(),
      sample: (info.players?.sample ?? []).map((p: { name: string }) => p.name),
    };
  } catch {
    return { online: false, players: 0, max: 0, version: "", motd: "", sample: [] };
  }
};

// ---------- Consola (RCON) ----------

const AUTH = 3, COMMAND = 2, FRAGMENT = 4096, MAX_COMMAND_BYTES = 1446;

const rconPacket = (id: number, type: number, body: string) => {
  const payload = Buffer.from(body);
  const out = Buffer.alloc(14 + payload.length);
  out.writeInt32LE(10 + payload.length, 0);
  out.writeInt32LE(id, 4);
  out.writeInt32LE(type, 8);
  payload.copy(out, 12);
  return out;
};

export const runCommand = async (host: string, port: number, password: string, command: string): Promise<string> => {
  if (Buffer.byteLength(command) > MAX_COMMAND_BYTES) throw new HttpError(400, "Comanda este prea lungă.");
  try {
    return await withSocket<string>(host, port, (socket, done, fail) => {
      let data = Buffer.alloc(0);
      const reply: Buffer[] = [];
      let probing = false;
      socket.write(rconPacket(1, AUTH, password));
      const answer = () => done(stripColors(Buffer.concat(reply).toString()).trim());
      socket.on("data", (chunk: Buffer) => {
        data = Buffer.concat([data, chunk]);
        while (data.length >= 4 && data.length >= 4 + data.readInt32LE(0)) {
          const size = data.readInt32LE(0);
          const id = data.readInt32LE(4), type = data.readInt32LE(8), body = Buffer.from(data.subarray(12, 2 + size));
          data = data.subarray(4 + size);
          if (id === -1) return fail(new HttpError(502, "Serverul a refuzat parola RCON. Verifică rcon.password din server.properties."));
          if (id === 1) {
            if (type === COMMAND) socket.write(rconPacket(2, COMMAND, command)); // conectat
          } else if (id === 2) {
            reply.push(body);
            if (body.length < FRAGMENT && !probing) return answer();
            // Răspuns lung, trimis în bucăți: un pachet-martor arată unde se termină.
            if (!probing) { probing = true; socket.write(rconPacket(3, 0, "")); }
          } else if (id === 3) return answer();
        }
      });
    });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, `Nu mă pot conecta la consola serverului (${host}:${port}). Verifică dacă serverul e pornit, enable-rcon=true și dacă portul RCON e deschis la hosting.`);
  }
};

// ---------- Acțiuni rapide ----------

const PLAYER = /^\.?[A-Za-z0-9_]{1,16}$/;
const line = (value: unknown) => String(value ?? "").replace(/[\x00-\x1f\x7f§]/g, " ").trim().slice(0, 200);
const oneOf = (value: unknown, allowed: string[]) => {
  if (typeof value !== "string" || !allowed.includes(value)) throw new HttpError(400, "Alege o opțiune din listă.");
  return value;
};

type Args = { player?: unknown; text?: unknown; choice?: unknown };
const target = ({ player }: Args) => {
  const name = String(player ?? "").trim();
  if (!PLAYER.test(name)) throw new HttpError(400, "Scrie un nickname valid.");
  return name;
};

export const ACTIONS: Record<string, { ownerOnly?: boolean; build: (args: Args) => string }> = {
  list: { build: () => "list" },
  say: { build: (a) => {
    const message = line(a.text);
    if (!message) throw new HttpError(400, "Scrie mesajul.");
    return `say ${message}`;
  } },
  kick: { build: (a) => `kick ${target(a)} ${line(a.text)}`.trim() },
  ban: { build: (a) => `ban ${target(a)} ${line(a.text)}`.trim() },
  "ban-ip": { build: (a) => `ban-ip ${target(a)} ${line(a.text)}`.trim() },
  pardon: { build: (a) => `pardon ${target(a)}` },
  "whitelist-add": { build: (a) => `whitelist add ${target(a)}` },
  "whitelist-remove": { build: (a) => `whitelist remove ${target(a)}` },
  gamemode: { ownerOnly: true, build: (a) => `gamemode ${oneOf(a.choice, ["survival", "creative", "adventure", "spectator"])} ${target(a)}` },
  op: { ownerOnly: true, build: (a) => `op ${target(a)}` },
  deop: { ownerOnly: true, build: (a) => `deop ${target(a)}` },
  whitelist: { ownerOnly: true, build: (a) => `whitelist ${oneOf(a.choice, ["on", "off"])}` },
  time: { build: (a) => `time set ${oneOf(a.choice, ["day", "noon", "night", "midnight"])}` },
  weather: { build: (a) => `weather ${oneOf(a.choice, ["clear", "rain", "thunder"])}` },
  difficulty: { ownerOnly: true, build: (a) => `difficulty ${oneOf(a.choice, ["peaceful", "easy", "normal", "hard"])}` },
  "save-all": { build: () => "save-all" },
};
