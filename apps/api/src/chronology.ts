import { appendFile, mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { config } from "./config.js";
import { sql } from "./db.js";
import { nightwatchBoard, nightwatchHistory, type NwMatch } from "./nightwatch.js";
import { sideKeyOf } from "./sides.js";

const progressPath = join(tmpdir(), "fob-chronology-paged.txt");

type Row = {
  steamId: string;
  matchKey: string;
  endedAt: Date | null;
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

const winners = new Map<string, string>();

function when(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function rememberWinner(matchKey: string, winner: string) {
  const key = sideKeyOf(winner);
  if (key) winners.set(matchKey, key);
}

function fromPlayer(steamId: string, match: NwMatch): Row {
  rememberWinner(match.matchKey, match.winner);
  return {
    steamId,
    matchKey: match.matchKey,
    endedAt: when(match.endedAt),
    server: match.server,
    map: match.map,
    minutes: match.minutes,
    faction: match.faction,
    result: match.result,
    place: match.place,
    field: match.field,
    kills: match.kills,
    deaths: match.deaths,
    headshots: match.headshots,
    teamkills: match.teamkills,
    weapon: match.weapon,
  };
}

async function savedPlayers() {
  try {
    const text = await readFile(progressPath, "utf8");
    return new Set(text.split(/\s+/).filter((id) => /^\d{17}$/.test(id)));
  } catch {
    return new Set<string>();
  }
}

let progressChain = Promise.resolve();

function markPaged(steamId: string) {
  progressChain = progressChain.then(() => appendFile(progressPath, `${steamId}\n`)).then(() => undefined, () => undefined);
  return progressChain;
}

async function exec(query: string, values: unknown[]) {
  let last: unknown;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      return await sql.unsafe(query, values);
    } catch (error) {
      last = error;
      await new Promise((resolve) => setTimeout(resolve, 700 * (attempt + 1)));
    }
  }
  throw last;
}

async function writeRows(rows: Row[], ignore: boolean) {
  const chunk = 40;
  let written = 0;
  for (let offset = 0; offset < rows.length; offset += chunk) {
    const part = rows.slice(offset, offset + chunk);
    const marks = part.map(() => "(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)").join(", ");
    const values: unknown[] = [];
    for (const row of part) {
      values.push(
        row.steamId,
        row.matchKey,
        row.endedAt,
        row.server,
        row.map,
        row.minutes,
        row.faction,
        row.result,
        row.place,
        row.field,
        row.kills,
        row.deaths,
        row.headshots,
        row.teamkills,
        row.weapon,
        config.season,
      );
    }
    const update = ignore
      ? ""
      : `
      ON DUPLICATE KEY UPDATE
        ended_at = VALUES(ended_at),
        server_name = IF(VALUES(server_name) = '', server_name, VALUES(server_name)),
        map_name = IF(VALUES(map_name) = '', map_name, VALUES(map_name)),
        minutes = VALUES(minutes),
        faction = IF(VALUES(faction) = '', faction, VALUES(faction)),
        result = IF(VALUES(result) = '', result, VALUES(result)),
        place = IF(VALUES(place) IS NULL, place, VALUES(place)),
        field_size = IF(VALUES(field_size) IS NULL, field_size, VALUES(field_size)),
        kills = VALUES(kills),
        deaths = VALUES(deaths),
        headshots = VALUES(headshots),
        teamkills = VALUES(teamkills),
        weapon = IF(VALUES(weapon) = '', weapon, VALUES(weapon)),
        season = IF(VALUES(season) = '', season, VALUES(season))`;
    await exec(
      `INSERT ${ignore ? "IGNORE " : ""}INTO played_matches (
        steam_id, match_key, ended_at, server_name, map_name, minutes, faction, result,
        place, field_size, kills, deaths, headshots, teamkills, weapon, season
      ) VALUES ${marks}${update}`,
      values,
    );
    written += part.length;
  }
  return written;
}

async function pool<T>(items: T[], size: number, job: (item: T) => Promise<void>) {
  let cursor = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      await job(items[index]!);
    }
  });
  await Promise.all(workers);
}

/** Складывает в played_matches каждый матч Nightwatch с открытия сервера, для каждого игрока. */
export async function rebuildChronology(log: (line: string) => void = console.log) {
  await mkdir(tmpdir(), { recursive: true });
  const already = await savedPlayers();
  const seeds = await sql.unsafe<Array<{ steam_id: string }>>(`
    SELECT steam_id FROM (
      SELECT steam_id FROM played_matches WHERE steam_id REGEXP '^[0-9]{17}$'
      UNION
      SELECT steam_id FROM server_combat WHERE steam_id REGEXP '^[0-9]{17}$'
    ) people
  `);
  const queue = seeds.map((row) => String(row.steam_id)).filter((id) => !already.has(id));
  log(`уже готово ${already.size}, в очереди ${queue.length}`);
  const queued = new Set(queue);
  const paged = new Set<string>();
  const boarded = new Set<string>();
  const matches = new Set<string>();
  let playerRows = 0;
  let boardRows = 0;
  let stuck = 0;
  let lastLeft = -1;
  const attempts = new Map<string, number>();

  while (queue.length || [...matches].some((id) => !boarded.has(id))) {
    const batch = queue.splice(0, queue.length);
    log(`игроки ${batch.length}, уже снято ${paged.size}, матчей ${matches.size}`);
    let done = 0;
    await pool(batch, 1, async (steamId) => {
      if (paged.has(steamId)) return;
      paged.add(steamId);
      try {
        const history = await nightwatchHistory(steamId).catch(() => ({ rows: [] as NwMatch[], complete: false }));
        if (!history.complete) {
          paged.delete(steamId);
          const tried = (attempts.get(steamId) ?? 0) + 1;
          attempts.set(steamId, tried);
          if (tried < 4) {
            await new Promise((resolve) => setTimeout(resolve, 1500));
            queue.push(steamId);
          } else log("история оборвалась");
          return;
        }
        const rows = history.rows.map((match) => fromPlayer(steamId, match));
        for (const row of rows) matches.add(row.matchKey);
        if (rows.length) playerRows += await writeRows(rows, false);
        await markPaged(steamId);
      } catch (error) {
        paged.delete(steamId);
        log(`повтор позже: ${error instanceof Error ? error.message : "запись"}`);
      }
      done += 1;
      if (done % 100 === 0) log(`снято ${paged.size} игроков, строк ${playerRows}, матчей ${matches.size}`);
    });

    const pending = [...matches].filter((id) => !boarded.has(id));
    log(`составы ${pending.length}`);
    await pool(pending, 3, async (matchKey) => {
      let board = await nightwatchBoard(matchKey).catch(() => null);
      if (!board) board = await nightwatchBoard(matchKey).catch(() => null);
      boarded.add(matchKey);
      if (!board || !board.players.length) return;
      const winner = winners.get(matchKey) ?? "";
      const ranked = [...board.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      const rows: Row[] = ranked.map((player, index) => {
        const side = sideKeyOf(player.side) ?? "";
        let result = "";
        if (winner && side) result = side === winner ? "win" : player.left ? "leave" : "loss";
        else if (player.left) result = "leave";
        if (!queued.has(player.steamId) && !paged.has(player.steamId)) {
          queued.add(player.steamId);
          queue.push(player.steamId);
        }
        return {
          steamId: player.steamId,
          matchKey: board.matchKey,
          endedAt: when(board.endedAt),
          server: board.server,
          map: board.map,
          minutes: board.minutes,
          faction: player.side,
          result,
          place: index + 1,
          field: board.players.length,
          kills: player.kills,
          deaths: player.deaths,
          headshots: player.headshots,
          teamkills: player.teamkills,
          weapon: player.weapon,
        };
      });
      try {
        boardRows += await writeRows(rows, true);
      } catch (error) {
        boarded.delete(matchKey);
        log(`состав позже: ${error instanceof Error ? error.message : "запись"}`);
      }
    });
    const left = pending.filter((id) => !boarded.has(id)).length;
    if (!queue.length && left === 0) break;
    if (!queue.length && left === lastLeft) stuck += 1;
    else stuck = 0;
    lastLeft = left;
    if (stuck >= 2) break;
  }

  return { players: paged.size, matches: matches.size, playerRows, boardRows };
}

/** Дописывает игроков со скорборда, которых не было в личной истории. Победитель берётся из уже записанных побед. */
export async function fillScoreboards(log: (line: string) => void = console.log) {
  const known = await sql.unsafe<Array<{ match_key: string; faction: string }>>(`
    SELECT match_key, faction
    FROM played_matches
    WHERE match_key LIKE 'nw:%' AND result = 'win' AND faction <> ''
    GROUP BY match_key, faction
  `);
  for (const row of known) rememberWinner(String(row.match_key), String(row.faction));
  const keys = await sql.unsafe<Array<{ match_key: string }>>(`
    SELECT DISTINCT match_key FROM played_matches WHERE match_key LIKE 'nw:%'
  `);
  const ids = keys.map((row) => String(row.match_key));
  let written = 0;
  let done = 0;
  await pool(ids, 2, async (matchKey) => {
    let board = await nightwatchBoard(matchKey).catch(() => null);
    if (!board) board = await nightwatchBoard(matchKey).catch(() => null);
    done += 1;
    if (board && board.players.length) {
      const winner = winners.get(matchKey) ?? "";
      const ranked = [...board.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
      const rows: Row[] = ranked.map((player, index) => {
        const side = sideKeyOf(player.side) ?? "";
        let result = "";
        if (winner && side) result = side === winner ? "win" : player.left ? "leave" : "loss";
        else if (player.left) result = "leave";
        return {
          steamId: player.steamId,
          matchKey: board!.matchKey,
          endedAt: when(board!.endedAt),
          server: board!.server,
          map: board!.map,
          minutes: board!.minutes,
          faction: player.side,
          result,
          place: index + 1,
          field: board!.players.length,
          kills: player.kills,
          deaths: player.deaths,
          headshots: player.headshots,
          teamkills: player.teamkills,
          weapon: player.weapon,
        };
      });
      written += await writeRows(rows, true);
    }
    if (done % 20 === 0 || done === ids.length) log(`составы ${done}/${ids.length}, строк ${written}`);
  });
  return { matches: ids.length, rows: written };
}
