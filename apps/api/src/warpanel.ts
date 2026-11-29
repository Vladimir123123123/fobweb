import { config } from "./config.js";
import { sql } from "./db.js";
import { matchResult, MIN_PLAY_MINUTES } from "./match-rules.js";
import { cleanSide } from "./sides.js";

type PanelMatch = {
  id?: unknown;
  map?: unknown;
  startedAt?: unknown;
  endedAt?: unknown;
  live?: unknown;
  abandoned?: unknown;
  durationSeconds?: unknown;
  winner?: unknown;
  peakPlayers?: unknown;
  players?: unknown;
  server?: { name?: unknown } | null;
  lineup?: Array<{
    steamId?: unknown;
    name?: unknown;
    team?: unknown;
    kills?: unknown;
    deaths?: unknown;
    headshots?: unknown;
    place?: unknown;
    weapon?: unknown;
  }> | null;
};

function text(value: unknown, limit: number) {
  return String(value || "").trim().slice(0, limit);
}

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function when(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date;
}

async function panelGet(path: string) {
  if (!config.warpanelKey) return null;
  const response = await fetch(`https://warpanel.gg/api/v1${path}`, {
    headers: {
      Authorization: `Bearer ${config.warpanelKey}`,
      Accept: "application/json",
      "User-Agent": "FOB-site",
    },
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) return null;
  return (await response.json()) as Record<string, unknown>;
}

/** Подтянуть матчи со всех серверов сети WARPANEL (переименования = один владелец). */
export async function syncWarpanelMatches(pages = 6): Promise<number> {
  if (!config.warpanelKey) return 0;
  let before = "";
  let saved = 0;
  const season = config.season;
  for (let page = 0; page < pages; page += 1) {
    const query = new URLSearchParams({
      server: "all",
      limit: "50",
      players: "1",
    });
    if (before) query.set("before", before);
    const body = await panelGet(`/matches?${query}`);
    if (!body) break;
    const matches = Array.isArray(body.matches) ? (body.matches as PanelMatch[]) : [];
    if (!matches.length) break;
    for (const match of matches) {
      if (match.live || match.abandoned) continue;
      const rawId = text(match.id, 64);
      if (!rawId) continue;
      const matchKey = `wp:${rawId}`;
      const endedAt = when(match.endedAt) || when(match.startedAt);
      if (!endedAt) continue;
      const minutes = Math.max(0, Math.round(num(match.durationSeconds) / 60));
      if (minutes > 0 && minutes < MIN_PLAY_MINUTES) continue;
      const map = text(match.map, 80);
      const server = text(match.server?.name, 80);
      const winner = cleanSide(text(match.winner, 40));
      const field = Math.max(num(match.peakPlayers), num(match.players), 0) || null;
      const lineup = Array.isArray(match.lineup) ? match.lineup : [];
      if (!lineup.length) continue;

      const ranked = [...lineup]
        .map((row) => ({
          steamId: text(row.steamId, 20),
          faction: cleanSide(text(row.team, 40)),
          kills: Math.max(0, Math.floor(num(row.kills))),
          deaths: Math.max(0, Math.floor(num(row.deaths))),
          headshots: Math.max(0, Math.floor(num(row.headshots))),
          place: row.place == null ? null : Math.max(0, Math.floor(num(row.place))),
          weapon: text(row.weapon, 80),
        }))
        .filter((row) => /^\d{17}$/.test(row.steamId))
        .sort((a, b) => b.kills - a.kills || a.steamId.localeCompare(b.steamId));

      if (!ranked.length) continue;

      const placeholders: string[] = [];
      const values: unknown[] = [];
      ranked.forEach((person, index) => {
        const playMinutes = minutes || null;
        const result = matchResult(person.faction, winner, false, playMinutes);
        placeholders.push("(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)");
        values.push(
          person.steamId,
          matchKey,
          endedAt,
          server,
          map,
          playMinutes,
          person.faction,
          result,
          person.place ?? index + 1,
          field,
          person.kills,
          person.deaths,
          person.headshots,
          0,
          person.weapon,
          season,
        );
      });
      await sql.unsafe(
        `INSERT INTO played_matches (
          steam_id, match_key, ended_at, server_name, map_name, minutes, faction, result,
          place, field_size, kills, deaths, headshots, teamkills, weapon, season
        ) VALUES ${placeholders.join(", ")}
        ON DUPLICATE KEY UPDATE
          ended_at = VALUES(ended_at),
          server_name = VALUES(server_name),
          map_name = IF(VALUES(map_name) = '', map_name, VALUES(map_name)),
          minutes = COALESCE(VALUES(minutes), minutes),
          faction = IF(VALUES(faction) = '', faction, VALUES(faction)),
          result = IF(VALUES(result) = '', result, VALUES(result)),
          place = VALUES(place),
          field_size = COALESCE(VALUES(field_size), field_size),
          kills = VALUES(kills),
          deaths = VALUES(deaths),
          headshots = GREATEST(headshots, VALUES(headshots)),
          weapon = IF(VALUES(weapon) = '', weapon, VALUES(weapon)),
          season = IF(VALUES(season) = '', season, VALUES(season))`,
        values,
      );
      saved += 1;
    }
    const next = text(body.next, 40);
    if (!next || next === before) break;
    before = next;
  }
  return saved;
}
