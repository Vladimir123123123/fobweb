import { config } from "./config.js";
import { cleanSide } from "./sides.js";

export type NwMatch = {
  matchKey: string;
  endedAt: string | null;
  server: string;
  map: string;
  minutes: number | null;
  faction: string;
  result: string;
  place: number | null;
  field: number | null;
  kills: number;
  deaths: number;
  assists: number | null;
  headshots: number;
  teamkills: number;
  weapon: string;
  winner: string;
};

const cache = new Map<string, { at: number; rows: NwMatch[]; complete: boolean }>();
const CACHE_MS = 10 * 60_000;
const PAGE_SIZE = 50;
const MAX_PAGES = 24;

function text(value: unknown, limit: number) {
  return String(value || "").trim().slice(0, limit);
}

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function assistsOf(row: Record<string, unknown>) {
  const raw = row.assists ?? row.assist ?? row.playerAssists;
  if (raw == null || raw === "") return null;
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : null;
}

function whenIso(value: unknown) {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export type NwBoard = {
  matchKey: string;
  endedAt: string | null;
  server: string;
  map: string;
  minutes: number | null;
  players: Array<{
    steamId: string;
    side: string;
    left: boolean;
    kills: number;
    deaths: number;
    headshots: number;
    teamkills: number;
    weapon: string;
  }>;
};

let nextSlot = 0;

async function pace() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + 200;
  const wait = slot - now;
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
}

function headers() {
  const out: Record<string, string> = { Accept: "application/json", "User-Agent": "FOB-site" };
  if (config.nightwatchKey) out["X-Api-Key"] = config.nightwatchKey;
  return out;
}

function resultOf(won: boolean, left: boolean) {
  if (won) return "win";
  if (left) return "leave";
  return "loss";
}

function mapPlayerMatch(row: Record<string, unknown>): NwMatch | null {
  const id = text(row.id, 64);
  if (!id) return null;
  const minutes = Math.max(0, Math.round(num(row.durationSeconds) / 60));
  return {
    matchKey: `nw:${id}`,
    endedAt: whenIso(row.endedAtUtc) || whenIso(row.startedAtUtc),
    server: text(row.serverName, 80),
    map: text(row.map, 80),
    minutes: minutes || null,
    faction: cleanSide(text(row.side, 40)),
    result: resultOf(row.won === true, Boolean(row.left)),
    place: row.place == null ? null : Math.max(0, Math.floor(num(row.place))),
    field: row.players == null ? null : Math.max(0, Math.floor(num(row.players))),
    kills: Math.max(0, Math.floor(num(row.kills))),
    deaths: Math.max(0, Math.floor(num(row.deaths))),
    assists: assistsOf(row),
    headshots: Math.max(0, Math.floor(num(row.headshots))),
    teamkills: Math.max(0, Math.floor(num(row.teamkills))),
    weapon: text(row.topWeapon, 80),
    winner: cleanSide(text(row.winnerFaction, 40)),
  };
}

/** Все матчи игрока на нашем сервере, от сегодняшнего до первого. Страницы Nightwatch идут через before. */
export async function nightwatchHistory(steamId: string): Promise<{ rows: NwMatch[]; complete: boolean }> {
  if (!config.nightwatchBase || !/^\d{17}$/.test(steamId)) return { rows: [], complete: true };
  if (!config.nightwatchKey && !config.nightwatchPublicC) return { rows: [], complete: true };

  const hit = cache.get(steamId);
  if (hit && hit.complete && Date.now() - hit.at < CACHE_MS) return { rows: hit.rows, complete: true };

  const rows: NwMatch[] = [];
  const seen = new Set<string>();
  let before = "";
  let complete = true;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (before) query.set("before", before);
    if (config.nightwatchServerId) query.set("serverId", config.nightwatchServerId);
    if (!config.nightwatchKey && config.nightwatchPublicC) query.set("c", config.nightwatchPublicC);
    let response: Response | null = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await pace();
      response = await fetch(
        `${config.nightwatchBase}/players/${steamId}/matches?${query}`,
        { headers: headers(), signal: AbortSignal.timeout(12_000) },
      ).catch(() => null);
      if (response?.ok) break;
      await new Promise((resolve) => setTimeout(resolve, 400 * (attempt + 1)));
    }
    if (!response?.ok) {
      complete = false;
      break;
    }
    const body = (await response.json()) as { matches?: unknown; nextBefore?: unknown };
    const list = Array.isArray(body.matches) ? body.matches : [];
    let fresh = 0;
    for (const item of list) {
      if (!item || typeof item !== "object") continue;
      const mapped = mapPlayerMatch(item as Record<string, unknown>);
      if (!mapped || seen.has(mapped.matchKey)) continue;
      seen.add(mapped.matchKey);
      rows.push(mapped);
      fresh += 1;
    }
    const next = text(body.nextBefore, 80);
    if (!next || next === before || fresh === 0) break;
    before = next;
  }
  if (complete) cache.set(steamId, { at: Date.now(), rows, complete: true });
  return { rows: complete || !hit?.rows.length ? rows : hit.rows, complete };
}

export async function nightwatchMatches(steamId: string): Promise<NwMatch[]> {
  return (await nightwatchHistory(steamId)).rows;
}

/** Полный состав одного матча. Победителя в этом ответе нет — его даёт история игрока. */
export async function nightwatchBoard(matchId: string): Promise<NwBoard | null> {
  const id = text(matchId, 64).replace(/^nw:/, "");
  if (!id || !config.nightwatchBase) return null;
  if (!config.nightwatchKey && !config.nightwatchPublicC) return null;
  await pace();
  const response = await fetch(
    `${config.nightwatchBase}/matches/${id}`,
    { headers: headers(), signal: AbortSignal.timeout(12_000) },
  ).catch(() => null);
  if (!response?.ok) return null;
  const body = (await response.json()) as Record<string, unknown>;
  const board = body.board && typeof body.board === "object" ? body.board as Record<string, unknown> : null;
  const list = board && Array.isArray(board.scoreboard) ? board.scoreboard : [];
  const minutes = Math.max(0, Math.round(num(body.durationSeconds) / 60));
  const players = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const steamId = text(row.steamId, 20);
    if (!/^\d{17}$/.test(steamId)) continue;
    players.push({
      steamId,
      side: cleanSide(text(row.side, 40)),
      left: Boolean(row.left),
      kills: Math.max(0, Math.floor(num(row.kills))),
      deaths: Math.max(0, Math.floor(num(row.deaths))),
      headshots: Math.max(0, Math.floor(num(row.headshots))),
      teamkills: Math.max(0, Math.floor(num(row.teamkills))),
      weapon: text(row.topWeapon, 80),
    });
  }
  return {
    matchKey: `nw:${id}`,
    endedAt: whenIso(body.endedAtUtc) || whenIso(body.startedAtUtc),
    server: text(body.serverName, 80),
    map: text(body.map, 80),
    minutes: minutes || null,
    players,
  };
}
