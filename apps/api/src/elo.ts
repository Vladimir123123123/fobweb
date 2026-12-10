import { sql } from "./db.js";
import { MIN_PLAY_MINUTES } from "./match-rules.js";

export const ELO_START = 1000;
/** Матч короче этого в ELO не идёт. Считаем по часам матча или по самой долгой явке. */
export const ELO_MIN_MATCH_MINUTES = 20;
/** Сколько дней назад смотрим явки. На место в топе больше не влияет. */
export const ELO_ACTIVITY_DAYS = 14;
export const ELO_ACTIVITY_CAP = 7;
export const ELO_ACTIVITY_WEIGHT = 10;
const ELO_K = 24;
const ELO_FLOOR = 100;
const ELO_CEIL = 3000;

type SideRow = {
  steam_id: string;
  faction: string;
  result: string;
  kills: number;
  deaths: number;
};

/** Уровень по ELO: 1…40. Старт 1000 ≈ уровень 6. */
export function eloLevel(rating: number) {
  const safe = Number.isFinite(rating) ? rating : ELO_START;
  return Math.max(1, Math.min(40, Math.floor((safe - 750) / 50) + 1));
}

/** Место в топе — сам ELO. Дни на сервере в порядок не входят. */
export function eloRankScore(rating: number, _activeDays = 0) {
  return Number.isFinite(rating) ? rating : 0;
}

/** Явки за окно: день матча от 15 минут или день сида от 10 минут. */
export function activityDaysJoin(steamColumn: string) {
  if (!/^[\w.]+$/.test(steamColumn)) throw new Error("bad steam column");
  return `
    LEFT JOIN (
      SELECT steam_id, COUNT(*) AS days
      FROM (
        SELECT steam_id, DATE(ended_at) AS day
        FROM played_matches
        WHERE ended_at > NOW(3) - INTERVAL ${ELO_ACTIVITY_DAYS} DAY
          AND (minutes IS NULL OR minutes >= ${MIN_PLAY_MINUTES})
        UNION
        SELECT steam_id, day
        FROM seed_days
        WHERE day >= CURRENT_DATE - INTERVAL ${ELO_ACTIVITY_DAYS} DAY
          AND seconds >= 600
      ) played_days
      GROUP BY steam_id
    ) act ON act.steam_id = ${steamColumn}
  `;
}

export async function activityDaysOf(steamId: string) {
  if (!/^\d{17}$/.test(steamId)) return 0;
  const rows = await sql.unsafe<Array<{ days: number }>>(
    `SELECT COALESCE(act.days, 0) AS days
     FROM (SELECT ? AS steam_id) player
     ${activityDaysJoin("player.steam_id")}`,
    [steamId],
  );
  return Number(rows[0]?.days) || 0;
}

export function eloRankSql(ratingColumn = "e.rating") {
  if (!/^[\w.]+$/.test(ratingColumn)) throw new Error("bad rating column");
  return `COALESCE(${ratingColumn}, 0)`;
}

/** Длинный матч: часы от старта до конца или самая долгая явка. Без обеих цифр матч не выкидываем. */
export async function matchLongEnough(matchKey: string) {
  const rows = await sql<Array<{ clock_min: number | null; play_min: number | null; known: number }>>`
    SELECT
      TIMESTAMPDIFF(MINUTE, MIN(mc.started_at), MAX(pm.ended_at)) AS clock_min,
      MAX(pm.minutes) AS play_min,
      (MIN(mc.started_at) IS NOT NULL OR MAX(pm.minutes) IS NOT NULL) AS known
    FROM played_matches pm
    LEFT JOIN match_clock mc ON mc.match_id = pm.match_key
    WHERE pm.match_key = ${matchKey}
  `;
  const row = rows[0];
  if (!row || !Number(row.known)) return true;
  const clock = row.clock_min == null ? 0 : Number(row.clock_min);
  const play = row.play_min == null ? 0 : Number(row.play_min);
  return Math.max(clock, play) >= ELO_MIN_MATCH_MINUTES;
}

function expectedScore(mine: number, opp: number) {
  return 1 / (1 + 10 ** ((opp - mine) / 400));
}

function clamp(value: number) {
  return Math.max(ELO_FLOOR, Math.min(ELO_CEIL, Math.round(value)));
}

/**
 * Доигранный матч — полные очки.
 * Досрочный выход — половина очков стороны. Сторона победила: половина плюса.
 * Сторона проиграла или результат неизвестен: половина поражения, то есть минус.
 */
export function eloShare(result: string, sideWon: boolean, sideLost: boolean): {
  score: number;
  weight: number;
  outcome: "win" | "loss" | "leave";
} {
  const kind = result.trim().toLowerCase();
  if (kind === "win") return { score: 1, weight: 1, outcome: "win" };
  if (kind === "loss") return { score: 0, weight: 1, outcome: "loss" };
  if (sideWon && !sideLost) return { score: 1, weight: 0.5, outcome: "leave" };
  return { score: 0, weight: 0.5, outcome: "leave" };
}

function sideKey(faction: string) {
  const raw = faction.trim().toLowerCase();
  if (raw.includes("lone") || raw.includes("star") || raw.includes("лоун") || raw.includes("стар")) return "ls";
  if (raw.includes("valk") || raw.includes("вальк")) return "vk";
  if (raw.includes("mant") || raw.includes("мант")) return "mc";
  return "";
}

async function ensureTables() {
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS player_elo (
      steam_id varchar(20) NOT NULL PRIMARY KEY,
      rating int NOT NULL DEFAULT ${ELO_START},
      games int NOT NULL DEFAULT 0,
      wins int NOT NULL DEFAULT 0,
      losses int NOT NULL DEFAULT 0,
      last_delta int NOT NULL DEFAULT 0,
      updated_at datetime(3) NOT NULL DEFAULT current_timestamp(3)
        ON UPDATE current_timestamp(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS elo_applied (
      match_key varchar(80) NOT NULL PRIMARY KEY,
      applied_at datetime(3) NOT NULL DEFAULT current_timestamp(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS elo_deltas (
      steam_id varchar(20) NOT NULL,
      match_key varchar(80) NOT NULL,
      delta int NOT NULL,
      PRIMARY KEY (steam_id, match_key)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql.unsafe(`CREATE INDEX IF NOT EXISTS player_elo_rating ON player_elo (rating)`);
  try {
    await sql.unsafe(`ALTER TABLE player_elo ADD COLUMN last_delta int NOT NULL DEFAULT 0`);
  } catch {
    /* колонка уже есть */
  }
}

async function ratingsOf(ids: string[]) {
  const map = new Map<string, number>();
  if (!ids.length) return map;
  const marks = ids.map(() => "?").join(", ");
  const rows = await sql.unsafe<Array<{ steam_id: string; rating: number }>>(
    `SELECT steam_id, rating FROM player_elo WHERE steam_id IN (${marks})`,
    ids,
  );
  for (const row of rows) map.set(String(row.steam_id), Number(row.rating) || ELO_START);
  for (const id of ids) if (!map.has(id)) map.set(id, ELO_START);
  return map;
}

async function writeRatings(
  updates: Array<{ steamId: string; rating: number; outcome: "win" | "loss" | "leave"; delta: number }>,
) {
  const chunk = 80;
  for (let offset = 0; offset < updates.length; offset += chunk) {
    const part = updates.slice(offset, offset + chunk);
    const marks = part.map(() => "(?, ?, 1, ?, ?, ?)").join(", ");
    const values: unknown[] = [];
    for (const row of part) {
      values.push(row.steamId, row.rating, row.outcome === "win" ? 1 : 0, row.outcome === "loss" ? 1 : 0, Math.round(row.delta));
    }
    await sql.unsafe(
      `INSERT INTO player_elo (steam_id, rating, games, wins, losses, last_delta)
       VALUES ${marks}
       ON DUPLICATE KEY UPDATE
         last_delta = VALUES(rating) - rating,
         rating = VALUES(rating),
         games = games + 1,
         wins = wins + VALUES(wins),
         losses = losses + VALUES(losses),
         updated_at = CURRENT_TIMESTAMP(3)`,
      values,
    );
  }
}

/** Пересчёт ELO одного матча. Повторный вызов по тому же match_key пропускается. */
export async function applyMatchElo(matchKey: string) {
  const id = String(matchKey || "").trim();
  if (!id || id.startsWith("legacy-")) return false;
  await ensureTables();
  const seen = await sql<Array<{ n: number }>>`
    SELECT COUNT(*) AS n FROM elo_applied WHERE match_key = ${id}
  `;
  if (Number(seen[0]?.n || 0) > 0) return false;

  const rows = await sql<SideRow[]>`
    SELECT steam_id, faction, result, kills, deaths
    FROM played_matches
    WHERE match_key = ${id}
      AND result IN ('win', 'loss', 'leave')
      AND faction <> ''
      AND steam_id REGEXP '^[0-9]{17}$'
  `;
  if (!rows.length) {
    await sql`INSERT IGNORE INTO elo_applied (match_key) VALUES (${id})`;
    return false;
  }

  const bySide = new Map<string, SideRow[]>();
  for (const row of rows) {
    const key = sideKey(String(row.faction || ""));
    if (!key) continue;
    const list = bySide.get(key) ?? [];
    list.push(row);
    bySide.set(key, list);
  }
  if (bySide.size < 2) {
    await sql`INSERT IGNORE INTO elo_applied (match_key) VALUES (${id})`;
    return false;
  }

  const ids = rows.map((row) => String(row.steam_id));
  const current = await ratingsOf(ids);
  const sideAvg = new Map<string, number>();
  for (const [key, list] of bySide) {
    const sum = list.reduce((acc, row) => acc + (current.get(String(row.steam_id)) ?? ELO_START), 0);
    sideAvg.set(key, sum / list.length);
  }

  const updates: Array<{ steamId: string; rating: number; outcome: "win" | "loss" | "leave"; delta: number }> = [];
  for (const [key, list] of bySide) {
    const foes = [...sideAvg.entries()].filter(([side]) => side !== key).map(([, avg]) => avg);
    if (!foes.length) continue;
    const opp = foes.reduce((a, b) => a + b, 0) / foes.length;
    const sideWon = list.some((item) => String(item.result).toLowerCase() === "win");
    const sideLost = list.some((item) => String(item.result).toLowerCase() === "loss");
    for (const row of list) {
      const steamId = String(row.steam_id);
      const mine = current.get(steamId) ?? ELO_START;
      const share = eloShare(String(row.result), sideWon, sideLost);
      // Слабый вклад личного K/D: лучше среднего чуть больше очков за победу / меньше за поражение.
      const kd = (Number(row.kills) || 0) / Math.max(1, Number(row.deaths) || 0);
      const tilt = Math.max(-0.15, Math.min(0.15, (kd - 1) * 0.05));
      const swing = ELO_K * (share.score - expectedScore(mine, opp) + (share.score >= 1 ? tilt : -tilt));
      const next = clamp(mine + swing * share.weight);
      updates.push({ steamId, rating: next, outcome: share.outcome, delta: next - mine });
      current.set(steamId, next);
    }
  }
  if (!updates.length) {
    await sql`INSERT IGNORE INTO elo_applied (match_key) VALUES (${id})`;
    return false;
  }
  await writeRatings(updates);
  await writeDeltas(id, updates);
  await sql`INSERT IGNORE INTO elo_applied (match_key) VALUES (${id})`;
  return true;
}

async function writeDeltas(matchKey: string, updates: Array<{ steamId: string; delta: number }>) {
  const chunk = 80;
  for (let offset = 0; offset < updates.length; offset += chunk) {
    const part = updates.slice(offset, offset + chunk);
    const marks = part.map(() => "(?, ?, ?)").join(", ");
    const values: unknown[] = [];
    for (const row of part) values.push(row.steamId, matchKey, Math.round(row.delta));
    await sql.unsafe(
      `INSERT INTO elo_deltas (steam_id, match_key, delta)
       VALUES ${marks}
       ON DUPLICATE KEY UPDATE delta = VALUES(delta)`,
      values,
    );
  }
}

export async function forgetMatchElo(matchKey: string) {
  const id = String(matchKey || "").trim();
  if (!id) return;
  await ensureTables();
  await sql`DELETE FROM elo_applied WHERE match_key = ${id}`;
  await sql`DELETE FROM elo_deltas WHERE match_key = ${id}`;
}

/** Полный пересчёт с нуля: победы, поражения и досрочные выходы. */
export async function recomputeAllElo() {
  await ensureTables();
  await sql`DELETE FROM elo_applied`;
  await sql`DELETE FROM elo_deltas`;
  await sql`DELETE FROM player_elo`;
  const matches = await sql<Array<{ match_key: string }>>`
    SELECT pm.match_key
    FROM played_matches pm
    WHERE pm.result IN ('win', 'loss', 'leave')
      AND pm.match_key NOT LIKE 'legacy-%'
      AND (
        pm.match_key LIKE 'nw:%'
        OR NOT EXISTS (
          SELECT 1
          FROM played_matches feed
          JOIN played_matches nw
            ON nw.steam_id = feed.steam_id
           AND nw.match_key LIKE 'nw:%'
           AND nw.ended_at IS NOT NULL
           AND feed.ended_at IS NOT NULL
           AND ABS(TIMESTAMPDIFF(MINUTE, nw.ended_at, feed.ended_at)) <= 30
          WHERE feed.match_key = pm.match_key
        )
      )
    GROUP BY pm.match_key
    ORDER BY MIN(pm.ended_at) ASC, pm.match_key ASC
  `;
  let n = 0;
  for (const row of matches) {
    if (await applyMatchElo(String(row.match_key))) n += 1;
  }
  return n;
}

export async function ensureEloBootstrap() {
  await ensureTables();
  // v8: все сыгранные матчи; досрочный выход — половина очков стороны, иначе половина поражения.
  const mark = await sql`INSERT IGNORE INTO feed_keys (name, value) VALUES ('elo-v8', '1')`;
  if (!mark.length) return 0;
  return recomputeAllElo();
}

/** Очки матча для истории профиля. Нет строки — матч в пересчёт не входил. */
export async function eloDeltas(steamId: string, keys: string[]) {
  await ensureTables();
  const map = new Map<string, number>();
  if (!/^\d{17}$/.test(steamId)) return map;
  const unique = [...new Set(keys.map((key) => key.trim()).filter(Boolean))];
  const chunk = 200;
  for (let offset = 0; offset < unique.length; offset += chunk) {
    const part = unique.slice(offset, offset + chunk);
    const marks = part.map(() => "?").join(", ");
    const rows = await sql.unsafe<Array<{ match_key: string; delta: number }>>(
      `SELECT match_key, delta FROM elo_deltas WHERE steam_id = ? AND match_key IN (${marks})`,
      [steamId, ...part],
    );
    for (const row of rows) map.set(String(row.match_key), Math.round(Number(row.delta) || 0));
  }
  return map;
}

export async function playerElo(steamId: string) {
  await ensureTables();
  const rows = await sql<Array<{ rating: number; games: number; wins: number; losses: number }>>`
    SELECT rating, games, wins, losses FROM player_elo WHERE steam_id = ${steamId}
  `;
  const row = rows[0];
  if (!row) {
    return { rating: null, level: null, games: 0, wins: 0, losses: 0 };
  }
  const rating = Number(row.rating) || ELO_START;
  return {
    rating,
    level: eloLevel(rating),
    games: Number(row.games) || 0,
    wins: Number(row.wins) || 0,
    losses: Number(row.losses) || 0,
  };
}
