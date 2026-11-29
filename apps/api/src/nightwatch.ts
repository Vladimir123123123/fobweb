import { config } from "./config.js";
import { MIN_PLAY_MINUTES } from "./match-rules.js";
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
  headshots: number;
  teamkills: number;
  weapon: string;
};

const cache = new Map<string, { at: number; rows: NwMatch[] }>();
const CACHE_MS = 10 * 60_000;

function text(value: unknown, limit: number) {
  return String(value || "").trim().slice(0, limit);
}

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function whenIso(value: unknown) {
  if (!value) return null;
  const date = new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Матчи игрока из Nightwatch — та же панель, что «хранить навсегда». */
export async function nightwatchMatches(steamId: string, limit = 50): Promise<NwMatch[]> {
  if (!config.nightwatchBase || !/^\d{17}$/.test(steamId)) return [];
  if (!config.nightwatchKey && !config.nightwatchPublicC) return [];

  const hit = cache.get(steamId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;

  const query = new URLSearchParams({
    limit: String(Math.min(50, Math.max(1, limit))),
  });
  if (config.nightwatchServerId) query.set("serverId", config.nightwatchServerId);
  if (!config.nightwatchKey && config.nightwatchPublicC) query.set("c", config.nightwatchPublicC);

  const headers: Record<string, string> = {
    Accept: "application/json",
    "User-Agent": "FOB-site",
  };
  if (config.nightwatchKey) headers["X-Api-Key"] = config.nightwatchKey;

  const response = await fetch(
    `${config.nightwatchBase}/players/${steamId}/matches?${query}`,
    { headers, signal: AbortSignal.timeout(12_000) },
  ).catch(() => null);

  if (!response || !response.ok) {
    if (hit) return hit.rows;
    return [];
  }

  const body = (await response.json()) as { matches?: unknown };
  const list = Array.isArray(body.matches) ? body.matches : [];
  const rows: NwMatch[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = text(row.id, 64);
    if (!id) continue;
    const minutes = Math.max(0, Math.round(num(row.durationSeconds) / 60));
    if (minutes > 0 && minutes < MIN_PLAY_MINUTES) continue;
    const left = Boolean(row.left);
    const won = row.won === true;
    let result = "";
    if (won) result = "win";
    else if (!left) result = "loss";
    else if (minutes >= MIN_PLAY_MINUTES) result = "loss";
    if (result !== "win" && result !== "loss") continue;

    rows.push({
      matchKey: `nw:${id}`,
      endedAt: whenIso(row.endedAtUtc) || whenIso(row.startedAtUtc),
      server: text(row.serverName, 80),
      map: text(row.map, 80),
      minutes: minutes || null,
      faction: cleanSide(text(row.side, 40)),
      result,
      place: row.place == null ? null : Math.max(0, Math.floor(num(row.place))),
      field: row.players == null ? null : Math.max(0, Math.floor(num(row.players))),
      kills: Math.max(0, Math.floor(num(row.kills))),
      deaths: Math.max(0, Math.floor(num(row.deaths))),
      headshots: Math.max(0, Math.floor(num(row.headshots))),
      teamkills: Math.max(0, Math.floor(num(row.teamkills))),
      weapon: text(row.topWeapon, 80),
    });
  }
  cache.set(steamId, { at: Date.now(), rows });
  return rows;
}
