import { config } from "./config.js";
import { sql } from "./db.js";
import { ELO_START } from "./elo.js";
import { liveMatchId } from "./match-history.js";
import { playingFactions, pushedLive } from "./server-combat.js";
import { sideKeyOf } from "./sides.js";
import {
  balanceGaps,
  normalizeSettings,
  PLAYABLE_OPTIONS,
  planBalance,
  reasonText,
  tagFromName,
  type BalanceMove,
  type BalancePlayer,
  type BalanceSettings,
  type BalanceSide,
  type PlayableSide,
} from "./balance-plan.js";

type LiveSide = {
  name: string;
  count: number;
  avgElo: number;
  tags: Array<{ tag: string; count: number }>;
};

type LiveView = {
  at: string;
  matchId: string;
  map: string;
  canMove: boolean;
  canMoveNote: string;
  enabled: boolean;
  note: string;
  gaps: { count: number; elo: number; tag: number; score: number };
  held: { count: number; tag: number; elo: number; score: number };
  sides: LiveSide[];
  planned: Array<{ name: string; tag: string; from: string; to: string; reason: string; detail: string }>;
};

type Scene = {
  settings: BalanceSettings;
  matchId: string;
  map: string;
  scoreCap: number;
  canMove: boolean;
  canMoveNote: string;
  executor: "rcon" | "bot";
  sides: BalanceSide[];
  players: BalancePlayer[];
  movesThisMatch: number;
  scoreMovesThisMatch: number;
  matchAgeMin: number;
  matchAgeSec: number;
  sessionKey: string;
};

const since = { count: 0, tag: 0, elo: 0, score: 0 };
const failedUntil = new Map<string, number>();
const blockedLogged = new Set<string>();
let watchMatch = "";
let watchSession = "";
let view: LiveView | null = null;
type KickJob = { steamId: string; name: string; message: string };
type PlanJob = { at: number; scene: Scene; moves: BalanceMove[]; kicks: KickJob[] };
let lastPlan: PlanJob | null = null;
let offered: PlanJob | null = null;
const handedUntil = new Map<string, number>();
let busy = false;
let routes: string[] | null = null;
let routesAt = 0;

/** Кого АБ уже перевёл: обязаны остаться на stay. 1 возврат → обратно, 2 → кик. */
type SidePin = { stay: string; stayName: string; strikes: number; name: string };
const sidePins = new Map<string, SidePin>();

const NOTICE_MOVE = "FOB: переведены на {team} ради баланса. Назад нельзя — 1× вернём, 2× кик.";
const NOTICE_BOUNCE = "FOB: возврат после баланса. Снова на {team}. Ещё раз — кик с сервера.";
const NOTICE_KICK = "FOB баланс: повторный возврат на старую сторону";

function pinAfterMove(move: BalanceMove) {
  if (move.reason === "return") {
    sidePins.set(move.steamId, {
      stay: move.to,
      stayName: move.toName,
      strikes: 1,
      name: move.name,
    });
    return;
  }
  sidePins.set(move.steamId, {
    stay: move.to,
    stayName: move.toName,
    strikes: 0,
    name: move.name,
  });
}

function collectReturns(scene: Scene): { moves: BalanceMove[]; kicks: KickJob[] } {
  const moves: BalanceMove[] = [];
  const kicks: KickJob[] = [];
  const nameOf = (key: string) => scene.sides.find((side) => side.key === key)?.name || key;
  for (const [steamId, pin] of sidePins) {
    const player = scene.players.find((row) => row.steamId === steamId);
    if (!player) continue;
    if (player.side === pin.stay) continue;
    // Повторный перевод того же человека — только после cooldownMin. Возврат тоже перевод.
    if (player.cooled) continue;
    // White / слот выбора тоже считаем уходом с назначенной стороны.
    if (pin.strikes >= 1) {
      kicks.push({ steamId, name: player.name, message: NOTICE_KICK });
      continue;
    }
    moves.push({
      steamId,
      name: player.name,
      tag: player.tag,
      from: player.side,
      to: pin.stay,
      fromName: nameOf(player.side) || player.side || "вне сторон",
      toName: pin.stayName || nameOf(pin.stay),
      reason: "return",
      detail: "возврат после перевода баланса — обратно",
      elo: player.elo,
    });
  }
  return { moves, kicks };
}

/** Смена карты / обнуление счёта по RCON — новый «сеанс» АБ, даже если Nightwatch ещё держит старый match_id. */
let abSession: { map: string; startedAt: number; lastMaxScore: number; key: string } | null = null;

/** Рост deaths в RCON = только что умер → можно перевести, пока не зареспаунился. */
const deathWatch = new Map<string, { deaths: number; diedAt: number }>();

function touchAbSession(map: string, scores: number[]) {
  const mapKey = map.trim() || "unknown";
  const maxScore = scores.length ? Math.max(...scores) : 0;
  const now = Date.now();
  const had = abSession;
  let reset = !had || had.map !== mapKey;
  if (!reset && had && had.lastMaxScore >= 15 && maxScore <= 3) reset = true;
  if (reset) {
    abSession = { map: mapKey, startedAt: now, lastMaxScore: maxScore, key: `${mapKey}:${now}` };
    deathWatch.clear();
    afkWatch.clear();
  } else if (abSession) {
    abSession.lastMaxScore = Math.max(abSession.lastMaxScore, maxScore);
  }
  const session = abSession!;
  return {
    sessionKey: session.key,
    matchAgeMin: Math.max(0, (now - session.startedAt) / 60_000),
    matchAgeSec: Math.max(0, (now - session.startedAt) / 1000),
    /** Только что сменилась карта/счёт (не холодный старт процесса). */
    mapFresh: reset && Boolean(had),
    coldStart: reset && !had,
  };
}

function heldSeconds(active: boolean, key: "count" | "tag" | "elo" | "score") {
  if (!active) {
    since[key] = 0;
    return 0;
  }
  if (!since[key]) since[key] = Date.now();
  return (Date.now() - since[key]) / 1000;
}

async function rcon(method: string, path: string, body?: unknown) {
  if (!config.rconHost || !config.rconPassword) return { ok: false, status: 0, json: null as unknown };
  const response = await fetch(`http://${config.rconHost}:${config.rconPort}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${config.rconPassword}`,
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      "User-Agent": "FOB-site",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });
  const json = await response.json().catch(() => null);
  return { ok: response.ok, status: response.status, json };
}

async function patchRoutes() {
  if (routes && Date.now() - routesAt < 5 * 60_000) return routes;
  const got = await rcon("GET", "/v1/capabilities");
  if (!got.ok || !got.json || typeof got.json !== "object") return routes ?? [];
  const list = Array.isArray((got.json as { routes?: unknown }).routes)
    ? (got.json as { routes: unknown[] }).routes.map((item) => String(item))
    : [];
  routes = list;
  routesAt = Date.now();
  return list;
}

export async function readBalanceSettings(): Promise<BalanceSettings> {
  const rows = await sql<Array<{ body: string }>>`SELECT body FROM balance_settings WHERE id = 1`;
  if (!rows[0]) return normalizeSettings({});
  try {
    return normalizeSettings(JSON.parse(String(rows[0].body || "{}")));
  } catch {
    return normalizeSettings({});
  }
}

export async function saveBalanceSettings(raw: unknown) {
  const settings = normalizeSettings(raw);
  const body = JSON.stringify(settings);
  await sql`
    INSERT INTO balance_settings (id, body) VALUES (1, ${body})
    ON DUPLICATE KEY UPDATE body = VALUES(body), updated_at = NOW(3)
  `;
  return settings;
}

async function readLog() {
  return sql<Array<Record<string, unknown>>>`
    SELECT id, created_at, match_id, map_name, steam_id, persona, tag,
      from_faction, to_faction, reason, detail, from_count, to_count, from_elo, to_elo, ok
    FROM balance_log
    ORDER BY id DESC
    LIMIT 80
  `;
}

function marks(ids: string[]) {
  return ids.map(() => "?").join(", ");
}

function rosterRows(raw: unknown) {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const steamId = String(row.steamId || "").trim();
    if (!/^\d{17}$/.test(steamId)) return [];
    const deaths = Number(row.deaths);
    const kills = Number(row.kills);
    const rawScore = row.score ?? row.points;
    const score = Number(rawScore);
    return [{
      steamId,
      name: String(row.name || "").trim().slice(0, 80),
      faction: String(row.faction || "").trim().slice(0, 40),
      deaths: Number.isFinite(deaths) && deaths > 0 ? Math.floor(deaths) : 0,
      kills: Number.isFinite(kills) && kills > 0 ? Math.floor(kills) : 0,
      score: Number.isFinite(score) ? Math.floor(score) : 0,
    }];
  });
}

/** AFK: нет роста kills/deaths/score дольше afkKickMin. */
const afkWatch = new Map<string, { stamp: string; since: number; name: string }>();
let lastActivity: Array<{ steamId: string; name: string; kills: number; deaths: number; score: number }> = [];

function collectAfkKicks(
  rows: Array<{ steamId: string; name: string; kills: number; deaths: number; score: number }>,
  afkKickMin: number,
): KickJob[] {
  if (afkKickMin <= 0) {
    afkWatch.clear();
    return [];
  }
  const now = Date.now();
  const seen = new Set<string>();
  const kicks: KickJob[] = [];
  const needMs = Math.max(1, afkKickMin) * 60_000;
  for (const row of rows) {
    seen.add(row.steamId);
    const stamp = `${row.kills}:${row.deaths}:${row.score}`;
    const prev = afkWatch.get(row.steamId);
    if (!prev || prev.stamp !== stamp) {
      afkWatch.set(row.steamId, { stamp, since: now, name: row.name });
      continue;
    }
    if (now - prev.since >= needMs) {
      kicks.push({
        steamId: row.steamId,
        name: row.name,
        message: `FOB: AFK ${afkKickMin}+ мин без активности — кик, место нужно играющим`,
      });
      // Не спамим: следующий кик только после новой активности / релога.
      afkWatch.set(row.steamId, { stamp, since: now, name: row.name });
    }
  }
  for (const id of [...afkWatch.keys()]) {
    if (!seen.has(id)) afkWatch.delete(id);
  }
  if (afkWatch.size > 800) {
    for (const id of [...afkWatch.keys()]) {
      if (!seen.has(id)) afkWatch.delete(id);
    }
  }
  return kicks;
}

export function noteRosterDeaths(rows: Array<{ steamId: string; deaths: number }>) {
  const now = Date.now();
  const seen = new Set<string>();
  for (const row of rows) {
    const steamId = String(row.steamId || "").trim();
    if (!/^\d{17}$/.test(steamId)) continue;
    seen.add(steamId);
    const deaths = Math.max(0, Math.floor(Number(row.deaths) || 0));
    const prev = deathWatch.get(steamId);
    if (!prev) {
      deathWatch.set(steamId, { deaths, diedAt: 0 });
      continue;
    }
    if (deaths < prev.deaths) {
      deathWatch.set(steamId, { deaths, diedAt: 0 });
    } else if (deaths > prev.deaths) {
      deathWatch.set(steamId, { deaths, diedAt: now });
    }
  }
  if (deathWatch.size > 800) {
    for (const id of [...deathWatch.keys()]) {
      if (!seen.has(id)) deathWatch.delete(id);
    }
  }
}

function recentlyDead(steamId: string, windowSec: number) {
  const row = deathWatch.get(steamId);
  if (!row?.diedAt) return false;
  return Date.now() - row.diedAt <= Math.max(20, windowSec) * 1000;
}

export function resetDeathWatch() {
  deathWatch.clear();
}

async function loadScene(settings: BalanceSettings): Promise<Scene | null> {
  let factionRows: Array<{ name: string; score: number }> = [];
  let roster: Array<{ steamId: string; name: string; faction: string; deaths: number; kills: number; score: number }> = [];
  let mapHint = "";
  let scoreCap = 0;
  let executor: Scene["executor"] = "bot";
  let canMove = false;
  let canMoveNote = "";
  if (config.rconHost && config.rconPassword) {
    const [statusGot, playersGot, routeList] = await Promise.all([
      rcon("GET", "/v1/status"),
      rcon("GET", "/v1/players"),
      patchRoutes(),
    ]);
    if (playersGot.ok && playersGot.json && typeof playersGot.json === "object") {
      const status = statusGot.json && typeof statusGot.json === "object" ? statusGot.json as Record<string, unknown> : {};
      factionRows = Array.isArray(status.factionScores) ? status.factionScores.flatMap((item) => {
        if (!item || typeof item !== "object") return [];
        const row = item as Record<string, unknown>;
        const name = String(row.name || "").trim();
        if (!name) return [];
        const score = Number(row.score);
        return [{ name, score: Number.isFinite(score) ? Math.round(score) : 0 }];
      }) : [];
      roster = rosterRows((playersGot.json as { players?: unknown }).players);
      mapHint = String(status.map || "");
      scoreCap = Number(status.scoreCap) || 0;
      executor = "rcon";
      canMove = routeList.some((route) => /patch\s+\/v1\/players\//i.test(route));
      canMoveNote = canMove
        ? "Сервер принимает смену стороны."
        : "Сервер не принимает смену стороны. Переводы не уйдут, расчёт ниже всё равно виден.";
    }
  }
  if (executor !== "rcon") {
    const pushed = pushedLive();
    if (!pushed) return null;
    factionRows = pushed.factions;
    roster = rosterRows(pushed.players);
    mapHint = pushed.map;
    scoreCap = pushed.scoreCap;
    executor = "bot";
    canMove = true;
    canMoveNote = "Состав присылает бот. Переводы уйдут через него.";
  }
  noteRosterDeaths(roster);
  lastActivity = roster.map((row) => ({
    steamId: row.steamId,
    name: row.name,
    kills: row.kills,
    deaths: row.deaths,
    score: row.score,
  }));
  const named = (key: PlayableSide) => PLAYABLE_OPTIONS.find((row) => row.key === key)?.name || key;
  const scoreOf = (key: PlayableSide) => {
    const row = factionRows.find((faction) => sideKeyOf(faction.name) === key);
    return { name: row?.name || named(key), score: row?.score ?? 0 };
  };
  let sides: BalanceSide[];
  if (settings.playable.length === 2) {
    sides = settings.playable.map((key) => {
      const row = scoreOf(key);
      return { key, name: row.name, score: row.score };
    });
  } else {
    const playing = playingFactions(factionRows, roster.map((player) => ({
      steamId: player.steamId,
      name: player.name,
      kills: 0,
      deaths: 0,
      faction: player.faction,
    })));
    sides = playing.flatMap((row) => {
      const key = sideKeyOf(row.name);
      if (!key) return [];
      return [{ key, name: row.name, score: row.score }];
    });
  }
  const liveId = liveMatchId();
  const clock = liveId
    ? await sql<Array<{ match_id: string; map_name: string; started_at: Date | string | null; age_min: number | null }>>`
      SELECT match_id, map_name, started_at,
             TIMESTAMPDIFF(MINUTE, started_at, NOW()) AS age_min
      FROM match_clock WHERE match_id = ${liveId}
    `
    : await sql<Array<{ match_id: string; map_name: string; started_at: Date | string | null; age_min: number | null }>>`
      SELECT match_id, map_name, started_at,
             TIMESTAMPDIFF(MINUTE, started_at, NOW()) AS age_min
      FROM match_clock
      WHERE started_at > NOW() - INTERVAL 4 HOUR
      ORDER BY started_at DESC
      LIMIT 1
    `;
  const map = String(mapHint || clock[0]?.map_name || "").slice(0, 80);
  const session = touchAbSession(map, factionRows.map((row) => row.score));
  // Без live match_id не цепляемся к старому Europe на 6 часов — иначе пауза старта не срабатывает.
  const matchId = liveId || `ab:${session.sessionKey}`;
  const clockAge = clock[0]?.started_at != null
    ? Math.max(0, Number(clock[0].age_min) || 0)
    : null;
  const clockMap = String(clock[0]?.map_name || "").trim().toLowerCase();
  const liveMap = map.trim().toLowerCase();
  const clockTrusted = Boolean(liveId && clockAge != null && (!liveMap || !clockMap || clockMap === liveMap
    || /^(russia|europe|northamerica|kavkazi|america)$/i.test(clockMap)));
  let matchAgeMin = session.matchAgeMin;
  let matchAgeSec = session.matchAgeSec;
  if (session.mapFresh) {
    matchAgeMin = session.matchAgeMin;
    matchAgeSec = session.matchAgeSec;
  } else if (clockTrusted && clockAge != null && !(session.coldStart && clockAge < 10)) {
    // Холодный рестарт Node посреди матча — берём возраст из clock, не заново 5 мин паузы.
    matchAgeMin = clockAge;
    matchAgeSec = Math.max(session.matchAgeSec, clockAge * 60);
  } else if (!session.coldStart) {
    matchAgeMin = session.matchAgeMin;
    matchAgeSec = session.matchAgeSec;
  } else if (clockTrusted && clockAge != null) {
    matchAgeMin = clockAge;
    matchAgeSec = Math.max(session.matchAgeSec, clockAge * 60);
  }
  const ids = roster.map((player) => player.steamId);
  const eloRows = ids.length
    ? await sql.unsafe<Array<{ steam_id: string; rating: number; games: number }>>(
      `SELECT steam_id, rating, games FROM player_elo WHERE steam_id IN (${marks(ids)})`,
      ids,
    )
    : [];
  const minuteRows = ids.length && matchId
    ? await sql.unsafe<Array<{ steam_id: string; minutes: number | null }>>(
      `SELECT steam_id, TIMESTAMPDIFF(MINUTE, first_seen, NOW()) AS minutes
       FROM match_presence WHERE match_id = ? AND steam_id IN (${marks(ids)})`,
      [matchId, ...ids],
    )
    : [];
  const coolRows = ids.length && settings.cooldownMin > 0
    ? await sql.unsafe<Array<{ steam_id: string }>>(
      `SELECT steam_id FROM balance_log
       WHERE ok = 1 AND reason IN ('count', 'tag', 'elo', 'side', 'score')
         AND created_at > NOW() - INTERVAL ${settings.cooldownMin} MINUTE
         AND steam_id IN (${marks(ids)})`,
      ids,
    )
    : [];
  const squadRows = ids.length
    ? await sql.unsafe<Array<{ steam_id: string; tag: string }>>(
      `SELECT m.steam_id, s.tag
       FROM squad_members m
       JOIN squads s ON s.id = m.squad_id
       WHERE m.status = 'member' AND s.status = 'approved' AND m.steam_id IN (${marks(ids)})`,
      ids,
    )
    : [];
  const vipRows = ids.length
    ? await sql.unsafe<Array<{ steam_id: string }>>(
      `SELECT steam_id FROM game_reserves
       WHERE until_at > NOW(3) AND status IN ('live', 'add') AND steam_id IN (${marks(ids)})
       UNION
       SELECT holder_steam AS steam_id FROM squad_slots
       WHERE until_at > NOW(3) AND holder_steam IN (${marks(ids)})`,
      [...ids, ...ids],
    )
    : [];
  const eloOf = new Map(eloRows.map((row) => [String(row.steam_id), row]));
  const minuteOf = new Map(minuteRows.map((row) => [String(row.steam_id), Number(row.minutes) || 0]));
  const cooled = new Set(coolRows.map((row) => String(row.steam_id)));
  const squadOf = new Map(squadRows.map((row) => [String(row.steam_id), String(row.tag || "")]));
  const vipOf = new Set(vipRows.map((row) => String(row.steam_id)));
  const players: BalancePlayer[] = roster.flatMap((player) => {
    const side = sideKeyOf(player.faction) || String(player.faction || "").trim().toLowerCase() || "other";
    const card = eloOf.get(player.steamId);
    const bracket = tagFromName(player.name);
    const site = String(squadOf.get(player.steamId) || "").replace(/[^A-Za-zА-Яа-яЁё0-9]/g, "").slice(0, 8).toUpperCase();
    const failed = (failedUntil.get(player.steamId) || 0) > Date.now();
    const handed = (handedUntil.get(player.steamId) || 0) > Date.now();
    return [{
      steamId: player.steamId,
      name: player.name || player.steamId,
      side,
      tag: bracket || (site.length >= 2 ? site : ""),
      elo: card ? Math.round(Number(card.rating) || ELO_START) : ELO_START,
      games: card ? Math.max(0, Math.round(Number(card.games) || 0)) : 0,
      minutes: minuteOf.get(player.steamId) ?? 0,
      cooled: cooled.has(player.steamId) || failed || handed,
      deadOk: recentlyDead(player.steamId, settings.deathWindowSec),
      pending: handed,
      vip: vipOf.has(player.steamId),
    }];
  });
  const counted = matchId
    ? await sql<{ n: number }[]>`
      SELECT CAST(COUNT(*) AS SIGNED) AS n FROM balance_log
      WHERE match_id = ${matchId} AND ok = 1 AND reason IN ('count', 'tag', 'elo', 'side', 'score')
    `
    : [{ n: 0 }];
  const scoreCounted = matchId
    ? await sql<{ n: number }[]>`
      SELECT CAST(COUNT(*) AS SIGNED) AS n FROM balance_log
      WHERE match_id = ${matchId} AND ok = 1 AND reason = 'score'
    `
    : [{ n: 0 }];
  return {
    settings,
    matchId,
    map,
    scoreCap,
    canMove,
    canMoveNote,
    executor,
    sides,
    players,
    movesThisMatch: Number(counted[0]?.n) || 0,
    scoreMovesThisMatch: Number(scoreCounted[0]?.n) || 0,
    matchAgeMin,
    matchAgeSec,
    sessionKey: session.sessionKey,
  };
}

function paint(scene: Scene, note: string, planned: BalanceMove[], held: LiveView["held"]): LiveView {
  const sides = scene.sides.map((side) => {
    const people = scene.players.filter((player) => player.side === side.key);
    const tags = new Map<string, number>();
    for (const player of people) {
      if (!player.tag) continue;
      tags.set(player.tag, (tags.get(player.tag) ?? 0) + 1);
    }
    const avg = people.length ? Math.round(people.reduce((sum, player) => sum + player.elo, 0) / people.length) : 0;
    return {
      name: side.name,
      count: people.length,
      avgElo: avg,
      tags: [...tags.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0])).map(([tag, count]) => ({ tag, count })),
    };
  });
  return {
    at: new Date().toISOString(),
    matchId: scene.matchId,
    map: scene.map,
    canMove: scene.canMove,
    canMoveNote: scene.canMoveNote,
    enabled: scene.settings.enabled,
    note,
    gaps: balanceGaps(scene.sides, scene.players, scene.settings),
    held,
    sides,
    planned: planned.map((move) => ({
      name: move.name,
      tag: move.tag,
      from: move.fromName,
      to: move.toName,
      reason: move.reason,
      detail: move.detail,
    })),
  };
}

async function writeLog(scene: Scene, move: BalanceMove, ok: boolean) {
  const fromCount = scene.players.filter((player) => player.side === move.from).length;
  const toCount = scene.players.filter((player) => player.side === move.to).length;
  const avg = (key: string) => {
    const people = scene.players.filter((player) => player.side === key);
    if (!people.length) return 0;
    return Math.round(people.reduce((sum, player) => sum + player.elo, 0) / people.length);
  };
  await sql`
    INSERT INTO balance_log (
      match_id, map_name, steam_id, persona, tag, from_faction, to_faction, reason, detail,
      from_count, to_count, from_elo, to_elo, ok
    ) VALUES (
      ${scene.matchId}, ${scene.map}, ${move.steamId}, ${move.name}, ${move.tag},
      ${move.fromName}, ${move.toName}, ${move.reason}, ${move.detail.slice(0, 240)},
      ${fromCount}, ${toCount}, ${avg(move.from)}, ${avg(move.to)}, ${ok ? 1 : 0}
    )
  `;
}

function whisper(_settings: BalanceSettings, move: BalanceMove) {
  const template = move.reason === "return" ? NOTICE_BOUNCE : NOTICE_MOVE;
  return template
    .replaceAll("{team}", move.toName)
    .replaceAll("{reason}", reasonText(move.reason))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);
}

async function applyMove(scene: Scene, move: BalanceMove) {
  const sent = await rcon("PATCH", `/v1/players/${move.steamId}`, { faction: move.toName });
  if (!sent.ok) {
    failedUntil.set(move.steamId, Date.now() + 2 * 60_000);
    await writeLog(scene, move, false);
    if (sent.status === 404 || sent.status === 405) {
      routes = [];
      routesAt = Date.now();
    }
    return false;
  }
  await writeLog(scene, move, true);
  pinAfterMove(move);
  const text = whisper(scene.settings, move);
  if (text) await rcon("POST", `/v1/players/${move.steamId}/message`, { message: text }).catch(() => undefined);
  return true;
}

async function applyKick(scene: Scene, job: KickJob) {
  const sent = await rcon("POST", `/v1/players/${job.steamId}/kick`, { reason: job.message.slice(0, 120) });
  sidePins.delete(job.steamId);
  await sql`
    INSERT INTO balance_log (match_id, map_name, steam_id, persona, reason, detail, ok)
    VALUES (
      ${scene.matchId}, ${scene.map}, ${job.steamId}, ${job.name},
      'kick', ${job.message.slice(0, 240)}, ${sent.ok ? 1 : 0}
    )
  `;
  return sent.ok;
}

function emptyView(settings: BalanceSettings, canMoveNote: string, note: string): LiveView {
  return {
    at: new Date().toISOString(),
    matchId: "",
    map: "",
    canMove: false,
    canMoveNote,
    enabled: settings.enabled,
    note,
    gaps: { count: 0, elo: 0, tag: 0, score: 0 },
    held: { count: 0, tag: 0, elo: 0, score: 0 },
    sides: [],
    planned: [],
  };
}

async function run(act: boolean) {
  const settings = await readBalanceSettings();
  const scene = await loadScene(settings);
  if (!scene) {
    lastPlan = null;
    const viaBot = !config.rconHost || !config.rconPassword;
    view = emptyView(
      settings,
      viaBot ? "Бот ещё не прислал состав." : "Сервер не ответил.",
      viaBot
        ? "На хосте сайта RCON нет — состав и переводы идут через Discord-бота (раз в минуту). Если пусто дольше минуты — рестартни бота в MASSPAS."
        : "RCON с хоста не ответил. Проверь GAME_SERVER_* в .env или дождись пуша от бота.",
    );
    return "";
  }
  if (scene.matchId !== watchMatch || scene.sessionKey !== watchSession) {
    watchMatch = scene.matchId;
    watchSession = scene.sessionKey;
    since.count = 0;
    since.tag = 0;
    since.elo = 0;
    since.score = 0;
    blockedLogged.clear();
    sidePins.clear();
  }
  const gaps = balanceGaps(scene.sides, scene.players, settings);
  const held = {
    count: Math.round(heldSeconds(gaps.count > settings.countGap, "count")),
    tag: Math.round(heldSeconds(gaps.tag > settings.tagSlack, "tag")),
    elo: Math.round(heldSeconds(gaps.elo >= settings.eloGap, "elo")),
    score: Math.round(heldSeconds(gaps.score > settings.scoreGap, "score")),
  };
  const returns = collectReturns(scene);
  const afkKicks = collectAfkKicks(lastActivity, settings.afkKickMin);
  // Не кикаем AFK тех, кого сейчас возвращаем/пиним — сначала сторона.
  const pinned = new Set(returns.moves.map((move) => move.steamId));
  const kicks = [
    ...returns.kicks,
    ...afkKicks.filter((job) => !pinned.has(job.steamId) && !returns.kicks.some((row) => row.steamId === job.steamId)),
  ];
  const locked = new Set([
    ...returns.moves.map((move) => move.steamId),
    ...kicks.map((job) => job.steamId),
  ]);
  const planned = planBalance({
    settings,
    sides: scene.sides,
    players: scene.players.map((player) => (
      locked.has(player.steamId) ? { ...player, pending: true } : player
    )),
    scoreCap: scene.scoreCap,
    movesThisMatch: scene.movesThisMatch,
    scoreMovesThisMatch: scene.scoreMovesThisMatch,
    matchAgeMin: scene.matchAgeMin,
    matchAgeSec: scene.matchAgeSec,
    held,
  });
  const moves = [...returns.moves, ...planned.moves];
  const prefix = settings.enabled ? "" : "Баланс выключен, это только расчёт. ";
  const noteBits = [planned.note];
  if (returns.moves.length) noteBits.unshift(`возврат ${returns.moves.length}`);
  if (kicks.length) noteBits.unshift(`кик ${kicks.length}`);
  lastPlan = { at: Date.now(), scene, moves, kicks };
  view = paint(scene, `${prefix}${noteBits.filter(Boolean).join(" · ")}`.trim(), moves, held);
  if (!act || !settings.enabled || scene.executor === "bot") return "";
  if (!moves.length && !kicks.length) return "";
  if (!scene.canMove) {
    if (scene.matchId && !blockedLogged.has(scene.matchId)) {
      blockedLogged.add(scene.matchId);
      await sql`
        INSERT INTO balance_log (match_id, map_name, reason, detail, ok)
        VALUES (${scene.matchId}, ${scene.map}, 'blocked', ${scene.canMoveNote}, 0)
      `;
    }
    return "";
  }
  let done = 0;
  for (const job of kicks) {
    if (await applyKick(scene, job)) done += 1;
  }
  for (const move of moves) {
    const ok = await applyMove(scene, move);
    if (!ok) break;
    done += 1;
  }
  return done ? `баланс ${done}` : "";
}

async function refresh(act: boolean) {
  if (busy) return "";
  busy = true;
  try {
    return await run(act);
  } finally {
    busy = false;
  }
}

export async function balanceBoard() {
  await refresh(false);
  const settings = await readBalanceSettings();
  const log = await readLog();
  return { settings, log, live: view };
}

export async function balanceTick() {
  return refresh(true);
}

/** Бот забирает переводы/кики, когда у сайта нет своего доступа к серверу. */
export async function balanceOffer() {
  if (config.rconHost && config.rconPassword) return [];
  await refresh(false);
  const plan = lastPlan;
  if (!plan || Date.now() - plan.at > 20_000) return [];
  if (plan.scene.executor !== "bot" || !plan.scene.settings.enabled) return [];
  if (!plan.moves.length && !plan.kicks.length) return [];
  offered = plan;
  lastPlan = { ...plan, moves: [], kicks: [] };
  const until = Date.now() + 90_000;
  for (const move of plan.moves) handedUntil.set(move.steamId, until);
  for (const job of plan.kicks) handedUntil.set(job.steamId, until);
  return [
    ...plan.kicks.map((job) => ({
      steamId: job.steamId,
      kick: true as const,
      message: job.message,
    })),
    ...plan.moves.map((move) => ({
      steamId: move.steamId,
      faction: move.toName,
      kick: false as const,
      message: whisper(plan.scene.settings, move),
    })),
  ];
}

export async function balanceDone(rows: Array<{ steamId: string; ok: boolean }>) {
  const job = offered;
  offered = null;
  if (!job) return;
  const byId = new Map(rows.map((row) => [row.steamId, row.ok]));
  for (const kick of job.kicks) {
    if (!byId.has(kick.steamId)) continue;
    const ok = byId.get(kick.steamId) === true;
    if (ok) sidePins.delete(kick.steamId);
    await sql`
      INSERT INTO balance_log (match_id, map_name, steam_id, persona, reason, detail, ok)
      VALUES (
        ${job.scene.matchId}, ${job.scene.map}, ${kick.steamId}, ${kick.name},
        'kick', ${kick.message.slice(0, 240)}, ${ok ? 1 : 0}
      )
    `;
  }
  for (const move of job.moves) {
    if (!byId.has(move.steamId)) continue;
    const ok = byId.get(move.steamId) === true;
    if (!ok) failedUntil.set(move.steamId, Date.now() + 2 * 60_000);
    else pinAfterMove(move);
    await writeLog(job.scene, move, ok);
  }
}
