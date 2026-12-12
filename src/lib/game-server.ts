import { config } from "../config.js";

export type OnlinePlayer = { steamId: string; name: string };

export type ServerSnapshot = {
  online: number;
  max: number;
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

async function readJson(url: string, headers: Record<string, string>) {
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(8000) }).catch(() => null);
  if (!response?.ok) return null;
  return response.json() as Promise<unknown>;
}

export async function readServer(): Promise<ServerSnapshot | null> {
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
    if (status || roster) return { online, max, players: [...found.values()], source: "server" };
  }

  if (!config.browserServerId) return null;
  const listed = await readJson(`https://api.wardogservers.com/v1/servers/${config.browserServerId}`, {
    Accept: "application/json",
    "User-Agent": "FOB-bot",
  });
  const data = listed && typeof listed === "object" && "data" in listed ? (listed as { data?: Record<string, unknown> }).data : null;
  if (!data) return null;
  return {
    online: Number(data.players) || 0,
    max: Number(data.maxPlayers) || 0,
    players: [],
    source: "browser",
  };
}
