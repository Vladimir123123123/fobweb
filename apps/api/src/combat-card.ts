import { config } from "./config.js";
import { sql } from "./db.js";
import { eloDeltas, syncProfileElo } from "./elo.js";
import { MIN_PLAY_MINUTES } from "./match-rules.js";
import { cleanSide } from "./sides.js";

export type CombatCard = {
  kills: number;
  deaths: number;
  kd: number | null;
  place: number;
  of: number;
  headshots: number | null;
  headshotPct: number | null;
  longest: number | null;
  average: number | null;
  bestMatch: number | null;
  matches: number | null;
  perMatch: number | null;
  faction: string | null;
  side: "lone" | "valk" | "mant" | null;
  teamkills: number | null;
  enemy: { name: string; count: number } | null;
  target: { name: string; count: number } | null;
  weapons: Array<{ name: string; kills: number; headshots: number }>;
  winrate: number | null;
  /** Сколько последних решённых игр вошло в винрейт, не больше 10. */
  winGames: number;
  /** Винрейт по всем победам и поражениям в истории, не только по последним 10. */
  careerWinrate: number | null;
  careerWins: number;
  careerLosses: number;
  careerGames: number;
  /** Последние решённые игры, новые первыми. */
  form: Array<"win" | "loss">;
  history: PlayedMatch[];
  elo: number | null;
  eloLevel: number | null;
  eloGames: number;
  since: string | null;
  last: string | null;
};

export type PlayedMatch = {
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
  kd: number | null;
  headshots: number;
  teamkills: number;
  weapon: string;
  assists?: number | null;
  kda?: number | null;
  eloDelta: number | null;
};

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function iso(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function sideKey(name: string) {
  const key = name.toLowerCase();
  if (key.includes("lone") || key.includes("star") || key.includes("лоун") || key.includes("стар")) return "lone" as const;
  if (key.includes("valk") || key.includes("вальк")) return "valk" as const;
  if (key.includes("mant") || key.includes("мант")) return "mant" as const;
  return null;
}

function person(name: unknown, count: unknown) {
  const label = String(name || "").trim();
  const times = Math.round(num(count));
  return label && times > 0 ? { name: label, count: times } : null;
}

const THEATER = /^(russia|europe|northamerica|kavkazi|america)$/i;

function dedupeHistory(rows: Array<Record<string, unknown>>) {
  const kept: Array<Record<string, unknown>> = [];
  for (const row of rows) {
    const at = row.ended_at ? new Date(String(row.ended_at)).getTime() : NaN;
    const key = String(row.match_key || "");
    const fromRemote = key.startsWith("nw:") || key.startsWith("wds:") || key.startsWith("wp:");
    const twin = Number.isFinite(at)
      ? kept.find((item) => {
          const other = item.ended_at ? new Date(String(item.ended_at)).getTime() : NaN;
          return Number.isFinite(other) && Math.abs(other - at) <= 20 * 60_000;
        })
      : undefined;
    if (!twin) {
      kept.push(row);
      continue;
    }
    const twinKey = String(twin.match_key || "");
    const twinRemote = twinKey.startsWith("nw:") || twinKey.startsWith("wds:") || twinKey.startsWith("wp:");
    const twinTheater = THEATER.test(String(twin.map_name || ""));
    const rowTheater = THEATER.test(String(row.map_name || ""));
    if (fromRemote && !twinRemote) {
      Object.assign(twin, row);
      continue;
    }
    if (!fromRemote && twinRemote) continue;
    if (!rowTheater && twinTheater) Object.assign(twin, row);
  }
  kept.sort((a, b) => {
    const left = a.ended_at ? new Date(String(a.ended_at)).getTime() : 0;
    const right = b.ended_at ? new Date(String(b.ended_at)).getTime() : 0;
    return right - left;
  });
  return kept;
}

const seasonClause = `AND (season = '' OR season = ?)`;
// Старые записи часто без minutes — не режем их нулём. Новые: от 15 минут в матче.
const playClause = `AND (minutes IS NULL OR minutes >= ${MIN_PLAY_MINUTES})`;
// Размер поля не режет историю и винрейт: в зачёт идёт любая сыгранная игра.

/** Карточка боя на нашем сервере: счёт из ростера, оружие и дистанции из киллфида. */
export async function combatCard(steamId: string): Promise<CombatCard | null> {
  if (!/^\d{17}$/.test(steamId)) return null;
  const season = config.season;
  const rows = await sql<Array<{
    kills: number;
    deaths: number;
    kd: number | string | null;
    faction: string | null;
    match_kills: number;
    match_deaths: number;
    seen_at: unknown;
    first_seen: unknown;
  }>>`
    SELECT kills, deaths, faction, match_kills, match_deaths, seen_at, first_seen,
           CASE WHEN deaths = 0 THEN kills ELSE ROUND(kills / deaths, 2) END AS kd
    FROM server_combat
    WHERE steam_id = ${steamId}
  `;
  // Без строки в server_combat всё равно собираем карточку: матчи Nightwatch / фид уже есть.
  const row = rows[0] ?? {
    kills: 0,
    deaths: 0,
    kd: null,
    faction: null,
    match_kills: 0,
    match_deaths: 0,
    seen_at: null,
    first_seen: null,
  };
  const hasCombatRow = Boolean(rows[0]);
  const [totals, ahead, finished, shots, foes, marks, guns] = await Promise.all([
    sql<Array<{ n: number }>>`SELECT COUNT(*) AS n FROM server_combat`,
    sql<Array<{ n: number }>>`SELECT COUNT(*) AS n FROM server_combat WHERE kills > ${row.kills}`,
    sql<Array<{ n: number; best: number | null }>>`
      SELECT COUNT(*) AS n, MAX(kills) AS best FROM server_matches WHERE steam_id = ${steamId}
    `,
    sql<Array<{ kills: number; headshots: number | null; longest: number | null; average: number | null }>>`
      SELECT COUNT(*) AS kills,
             SUM(headshot) AS headshots,
             MAX(CASE WHEN meters BETWEEN 1 AND 300 THEN meters END) AS longest,
             ROUND(AVG(CASE WHEN meters BETWEEN 1 AND 300 THEN meters END)) AS average
      FROM server_kills
      WHERE killer_steam = ${steamId} AND suicide = 0
    `,
    sql<Array<{ name: string; n: number }>>`
      SELECT killer_name AS name, COUNT(*) AS n
      FROM server_kills
      WHERE victim_steam = ${steamId} AND suicide = 0 AND killer_steam <> '' AND killer_steam <> ${steamId}
      GROUP BY killer_name
      ORDER BY n DESC
      LIMIT 1
    `,
    sql<Array<{ name: string; n: number }>>`
      SELECT victim_name AS name, COUNT(*) AS n
      FROM server_kills
      WHERE killer_steam = ${steamId} AND suicide = 0 AND victim_name <> ''
      GROUP BY victim_name
      ORDER BY n DESC
      LIMIT 1
    `,
    sql<Array<{ name: string; kills: number; headshots: number | null }>>`
      SELECT weapon AS name, COUNT(*) AS kills, SUM(headshot) AS headshots
      FROM server_kills
      WHERE killer_steam = ${steamId} AND suicide = 0 AND weapon <> ''
      GROUP BY weapon
      ORDER BY kills DESC
      LIMIT 6
    `,
  ]);
  const teamRows = await sql<Array<{ n: number }>>`
    SELECT COUNT(*) AS n FROM server_kills WHERE killer_steam = ${steamId} AND teamkill = 1
  `;
  const deathRows = await sql<Array<{ n: number }>>`
    SELECT COUNT(*) AS n FROM server_kills WHERE victim_steam = ${steamId}
  `;
  // Полная хронология: наш фид и Nightwatch, от первого матча. Короткие тоже в списке.
  const historyRowsRaw = await sql.unsafe<Array<Record<string, unknown>>>(
    `SELECT match_key, ended_at, server_name, map_name, minutes, faction, result, place, field_size,
            kills, deaths, headshots, teamkills, weapon
     FROM played_matches
     WHERE steam_id = ?
       ${seasonClause}
       AND result IN ('win', 'loss', 'leave')
       AND ended_at IS NOT NULL
       AND (map_name <> '' OR result <> '')
     ORDER BY ended_at DESC, id DESC
     LIMIT 2000`,
    [steamId, season],
  );
  const { nightwatchMatches } = await import("./nightwatch.js");
  const remote = await nightwatchMatches(steamId).catch(() => []);
  const remoteRows = remote.map((item) => ({
    match_key: item.matchKey,
    ended_at: item.endedAt,
    server_name: item.server,
    map_name: item.map,
    minutes: item.minutes,
    faction: item.faction,
    result: item.result,
    place: item.place,
    field_size: item.field,
    kills: item.kills,
    deaths: item.deaths,
    assists: item.assists,
    headshots: item.headshots,
    teamkills: item.teamkills,
    weapon: item.weapon,
  }));
  // Nightwatch — полная лента с открытия. Фид добавляет матчи, которых в панели нет.
  const historyRows = dedupeHistory([...remoteRows, ...historyRowsRaw]);
  await syncProfileElo(steamId, historyRows.map((item) => ({
    matchKey: String(item.match_key || ""),
    endedAt: iso(item.ended_at),
    server: String(item.server_name || ""),
    map: String(item.map_name || ""),
    minutes: item.minutes == null ? null : num(item.minutes),
    faction: String(item.faction || ""),
    result: String(item.result || ""),
    place: item.place == null ? null : num(item.place),
    field: item.field_size == null ? null : num(item.field_size),
    kills: num(item.kills),
    deaths: num(item.deaths),
    headshots: num(item.headshots),
    teamkills: num(item.teamkills),
    weapon: String(item.weapon || ""),
  }))).catch(() => undefined);
  const deltaMap = await eloDeltas(steamId, historyRows.map((item) => String(item.match_key || ""))).catch(() => new Map<string, number>());
  const history = historyRows.map((item) => {
    const kills = num(item.kills);
    const deaths = num(item.deaths);
    const assists = item.assists == null || item.assists === "" ? null : num(item.assists);
    const kda = assists == null ? null : Math.round(((kills + assists) / Math.max(1, deaths)) * 100) / 100;
    return {
      endedAt: iso(item.ended_at),
      server: String(item.server_name || ""),
      map: String(item.map_name || ""),
      minutes: item.minutes == null ? null : num(item.minutes),
      faction: String(item.faction || ""),
      result: String(item.result || ""),
      place: item.place == null ? null : num(item.place),
      field: item.field_size == null ? null : num(item.field_size),
      kills,
      deaths,
      assists,
      kd: kills + deaths > 0 ? Math.round((deaths ? kills / deaths : kills) * 100) / 100 : 0,
      kda,
      headshots: num(item.headshots),
      teamkills: num(item.teamkills),
      weapon: String(item.weapon || ""),
      eloDelta: deltaMap.get(String(item.match_key || "")) ?? null,
    };
  });
  const favoriteRows = await sql.unsafe<Array<{ faction: string }>>(
    `SELECT faction
     FROM played_matches
     WHERE steam_id = ?
       ${seasonClause}
       ${playClause}
       AND ended_at IS NOT NULL
       AND faction <> ''
       AND (map_name <> '' OR result <> '')
     GROUP BY faction
     ORDER BY COUNT(*) DESC, MAX(ended_at) DESC
     LIMIT 1`,
    [steamId, season],
  );
  const decidedRows = history.filter((item) => item.result === "win" || item.result === "loss");
  const form = decidedRows.slice(0, 10).map((item) => (item.result === "win" ? "win" : "loss") as "win" | "loss");
  const decided = form.length;
  const wins = form.filter((item) => item === "win").length;
  const winrate = decided > 0 ? Math.round((wins / decided) * 1000) / 10 : null;
  const careerWins = decidedRows.filter((item) => item.result === "win").length;
  const careerGames = decidedRows.length;
  const careerLosses = careerGames - careerWins;
  const careerWinrate = careerGames > 0 ? Math.round((careerWins / careerGames) * 1000) / 10 : null;
  const { playerElo } = await import("./elo.js");
  const eloCard = await playerElo(steamId);
  const feedKills = num(shots[0]?.kills);
  const hasFeed = feedKills > 0;
  const historyKills = history.reduce((sum, item) => sum + item.kills, 0);
  const historyDeaths = history.reduce((sum, item) => sum + item.deaths, 0);
  const kills = hasFeed ? feedKills : hasCombatRow ? num(row.kills) : historyKills;
  const deaths = num(deathRows[0]?.n) > 0
    ? num(deathRows[0]?.n)
    : hasCombatRow
      ? num(row.deaths)
      : historyDeaths;
  const historyBest = history.reduce((top, item) => Math.max(top, item.kills), 0);
  const matches = history.length > 0 ? history.length : kills + deaths > 0 ? 1 : null;
  const best = Math.max(num(finished[0]?.best), num(row.match_kills), historyBest);
  const headshots = hasFeed ? num(shots[0]?.headshots) : null;
  const faction = cleanSide(favoriteRows[0]?.faction) || cleanSide(row.faction);
  if (!hasCombatRow && !history.length && !hasFeed && !eloCard.games && kills + deaths <= 0) {
    return null;
  }
  const since = iso(row.first_seen) || history.at(-1)?.endedAt || null;
  const last = iso(row.seen_at) || history[0]?.endedAt || null;
  return {
    kills,
    deaths,
    kd: kills + deaths > 0 ? Math.round((deaths ? kills / deaths : kills) * 100) / 100 : null,
    place: hasCombatRow ? num(ahead[0]?.n) + 1 : Math.max(1, num(totals[0]?.n) + 1),
    of: hasCombatRow ? num(totals[0]?.n) : num(totals[0]?.n) + 1,
    headshots,
    headshotPct: hasFeed ? Math.round((headshots! / feedKills) * 1000) / 10 : null,
    longest: hasFeed && shots[0]?.longest != null ? num(shots[0].longest) : null,
    average: hasFeed && shots[0]?.average != null ? num(shots[0].average) : null,
    bestMatch: best > 0 ? best : null,
    matches,
    perMatch: matches ? Math.round((kills / matches) * 10) / 10 : null,
    faction: faction || null,
    side: sideKey(faction),
    teamkills: hasFeed ? num(teamRows[0]?.n) : null,
    enemy: person(foes[0]?.name, foes[0]?.n),
    target: person(marks[0]?.name, marks[0]?.n),
    weapons: hasFeed ? guns.map((gun) => ({
      name: String(gun.name || "неизвестно"),
      kills: num(gun.kills),
      headshots: num(gun.headshots),
    })) : [],
    winrate,
    winGames: decided,
    careerWinrate,
    careerWins,
    careerLosses,
    careerGames,
    form,
    history,
    elo: eloCard.rating,
    eloLevel: eloCard.level,
    eloGames: eloCard.games,
    since,
    last,
  };
}
