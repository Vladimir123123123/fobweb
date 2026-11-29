import { config } from "./config.js";

export type WdMatch = {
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

const cache = new Map<string, { at: number; rows: WdMatch[] }>();
const CACHE_MS = 15 * 60_000;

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

function normalizeResult(raw: string) {
  const key = raw.trim().toLowerCase();
  if (!key) return "";
  if (key === "win" || key === "victory" || key === "won" || key.includes("побед")) return "win";
  if (key === "loss" || key === "defeat" || key === "lost" || key.includes("пораж")) return "loss";
  if (key === "draw" || key === "tie") return "";
  return "";
}

/** Последние community-матчи игрока (все сервера, где крутился фид WD Stats). Бесплатный ключ wds_… */
export async function wdstatsMatches(steamId: string, limit = 50): Promise<WdMatch[]> {
  if (!config.wdstatsKey || !/^\d{17}$/.test(steamId)) return [];
  const hit = cache.get(steamId);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.rows;

  const seasonNum = Number(config.season);
  const query = new URLSearchParams({ limit: String(Math.min(50, Math.max(1, limit))) });
  if (Number.isFinite(seasonNum) && seasonNum > 0) query.set("season", String(seasonNum));

  const response = await fetch(`https://wdstats.co.uk/api/v1/players/${steamId}/matches?${query}`, {
    headers: {
      Authorization: `Bearer ${config.wdstatsKey}`,
      Accept: "application/json",
      "User-Agent": "FOB-site",
    },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (!response || !response.ok) {
    if (hit) return hit.rows;
    return [];
  }

  const body = (await response.json()) as { matches?: unknown };
  const list = Array.isArray(body.matches) ? body.matches : [];
  const rows: WdMatch[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = text(row.id, 64);
    if (!id) continue;
    const result = normalizeResult(text(row.result, 40));
    if (result !== "win" && result !== "loss") continue;
    const server = row.server && typeof row.server === "object"
      ? text((row.server as { name?: unknown }).name, 80)
      : "";
    const kills = Math.max(0, Math.floor(num(row.kills)));
    const deaths = Math.max(0, Math.floor(num(row.deaths)));
    rows.push({
      matchKey: `wds:${id}`,
      endedAt: whenIso(row.endedAt),
      server,
      map: text(row.map, 80),
      minutes: null,
      faction: "",
      result,
      place: null,
      field: null,
      kills,
      deaths,
      headshots: 0,
      teamkills: 0,
      weapon: "",
    });
  }
  cache.set(steamId, { at: Date.now(), rows });
  return rows;
}
