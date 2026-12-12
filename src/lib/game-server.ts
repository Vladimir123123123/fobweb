import { config } from "../config.js";

export type OnlinePlayer = { steamId: string; name: string };

export type ServerSnapshot = {
  online: number;
  max: number;
  queue: number | null;
  map: string;
  players: OnlinePlayer[];
  source: "server" | "browser";
};

function steamOf(row: Record<string, unknown>) {
  const id = String(row.steamId ?? row.steam_id ?? row.steam ?? "").trim();
  return /^\d{17}$/.test(id) ? id : "";
}

function nameOf(row: Record<string, unknown>) {
  return String(row.name ?? row.persona ?? row.playerName ?? "Игрок").replace(/[\u0000-\u001F]/g, "").trim().slice(0, 40) || "Игрок";
}

function playersFrom(value: unknown, into: Map<string, OnlinePlayer>) {
  if (!value || typeof value !== "object") return;
  if (Array.isArray(value)) {
    for (const item of value) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const steamId = steamOf(row);
      if (steamId) into.set(steamId, { steamId, name: nameOf(row) });
    }
    return;
  }
  const record = value as Record<string, unknown>;
  for (const key of ["list", "players", "connected", "online"]) playersFrom(record[key], into);
}

function label(value: unknown) {
  if (typeof value !== "string") return "";
  return value.replace(/^str:/i, "").replace(/[\u0000-\u001F]/g, "").trim();
}

function count(value: unknown) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.trunc(n);
}

function mapTitle(value: unknown): string {
  if (typeof value === "string") return label(value);
  if (!value || typeof value !== "object" || Array.isArray(value)) return "";
  const row = value as Record<string, unknown>;
  return label(row.variant) || label(row.name) || label(row.base) || label(row.mapName);
}

function mapOf(body: Record<string, unknown>) {
  const direct = mapTitle(body.map) || label(body.mapName) || label(body.layer);
  if (direct) return direct.slice(0, 80);
  const attrs = body.attributes;
  if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) return "";
  const row = attrs as Record<string, unknown>;
  return (label(row.VariantMapName) || label(row.MAPNAME) || label(row.map)).slice(0, 80);
}

function queueOf(body: Record<string, unknown>): number | null {
  const queue = body.queue;
  if (typeof queue === "number") return count(queue);
  if (queue && typeof queue === "object" && !Array.isArray(queue)) {
    const row = queue as Record<string, unknown>;
    return count(row.waiting ?? row.current ?? row.size ?? row.count);
  }
  if ("queueSize" in body || "queued" in body || "queueCount" in body) {
    return count(body.queueSize ?? body.queued ?? body.queueCount);
  }
  return null;
}

async function readJson(url: string, headers: Record<string, string>) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!response?.ok) return null;
  return response.json() as Promise<unknown>;
}

let browserCache: { at: number; snap: ServerSnapshot } | null = null;

async function readBrowser(): Promise<ServerSnapshot | null> {
  if (!config.browserServerId) return null;
  const listed = await readJson(`https://api.wardogservers.com/v1/servers/${config.browserServerId}`, {
    Accept: "application/json",
    "User-Agent": "FOB-bot",
  });
  const data = listed && typeof listed === "object" && "data" in listed ? (listed as { data?: Record<string, unknown> }).data : null;
  if (!data) return browserCache && Date.now() - browserCache.at < 5 * 60_000 ? browserCache.snap : null;
  const snap: ServerSnapshot = {
    online: Number(data.players) || 0,
    max: Number(data.maxPlayers) || 0,
    queue: queueOf(data),
    map: mapOf(data),
    players: [],
    source: "browser",
  };
  browserCache = { at: Date.now(), snap };
  return snap;
}

async function readLive(): Promise<ServerSnapshot | null> {
  if (config.rconHost && config.rconPassword) {
    const headers = {
      Authorization: `Bearer ${config.rconPassword}`,
      Accept: "application/json",
      "User-Agent": "FOB-bot",
    };
    const root = `http://${config.rconHost}:${config.rconPort}`;
    const status = await readJson(`${root}/v1/status`, headers);
    const roster = await readJson(`${root}/v1/players`, headers);
    const found = new Map<string, OnlinePlayer>();
    playersFrom(status, found);
    playersFrom(roster, found);
    const body = status && typeof status === "object" ? (status as Record<string, unknown>) : {};
    const players = body.players && typeof body.players === "object" ? (body.players as Record<string, unknown>) : {};
    const online = Number(players.current ?? body.online ?? body.playerCount) || found.size;
    const max = Number(players.max ?? body.maxPlayers) || 0;
    if (status || roster) {
      return { online, max, queue: queueOf(body), map: mapOf(body), players: [...found.values()], source: "server" };
    }
  }

  return null;
}

export async function readServer(): Promise<ServerSnapshot | null> {
  const browserPromise = readBrowser();
  const live = await readLive();
  const browser = await browserPromise;
  if (!live) return browser;
  return {
    ...live,
    queue: live.queue ?? browser?.queue ?? null,
    map: live.map || browser?.map || "",
  };
}
