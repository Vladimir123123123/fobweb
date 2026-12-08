import { randomBytes, timingSafeEqual } from "node:crypto";
import https from "node:https";
import Fastify, { type FastifyReply, type FastifyRequest } from "fastify";
import { config } from "./config.js";
import { dumpDatabase } from "./backup.js";
import { migrate, sql } from "./db.js";
import { discordInvite, imageFile, readMedia, removeMedia, saveMedia } from "./media.js";
import { clearSession, cookieString, createSession, readSession, writeCookies } from "./session.js";
import { seedGuides } from "./guides.js";
import { SEARCH_TAGS } from "./seo.js";
import { combatCard } from "./combat-card.js";
import { feedSamples, reconcileOpenMatches } from "./match-history.js";
import { bansFromPayload, punishmentsFor, rememberBans, syncBans } from "./punishments.js";
import { acceptFeed, feedAuthorized, recentKills } from "./kill-feed.js";
import { fightSnapshot, ingestCombat, reconcileCombat, rememberLive, squadActivity } from "./server-combat.js";
import { balanceBoard, balanceDone, balanceOffer, balanceTick, saveBalanceSettings } from "./balance.js";
import { liveServer } from "./server-live.js";
import { ackQuestAlerts, adminQuestBoard, botQuestBoard, claimQuest, insertQuest, pendingQuestAlerts, publicQuests, questInput, removeQuest, rewardPing, saveQuest, startQuest, startQuestByDiscord } from "./quests.js";
import { applyDiscordActivity, applyDiscordActivityBatch, backfillDiscordActivity, communityByDiscord, creditServerTag } from "./discord-activity.js";
import { clearDiscordLink, confirmDiscordLink, denyDiscordLink, discordLinkState, failDiscordLink, markDiscordDm, pendingDiscordLinks, startDiscordLink } from "./discord-link.js";
import { adminShop, buyProduct, creditStatRefresh, ensureShop, finishGrant, insertProduct, pendingGrants, productInput, publicShop, removeProduct, saveProduct, saveSettings, settingsInput, shopVipBuyers } from "./shop.js";
import {
  activeClanSlotHolders,
  addMember,
  adminGrantSlots,
  assignClanSlot,
  buyClanSlot,
  clanView,
  depositClanPoints,
  enqueueSquadNickBackfill,
  finishNickJob,
  pendingNickJobs,
  queueDiscordNick,
  clearClanSlot,
  disbandSquad,
  ackReserves,
  finishRevoke,
  noteTicketReserve,
  officerOf,
  openReserves,
  pendingRevokes,
  promoteClanGrants,
  removeMember,
  setDeputy,
  vipBadgeOf,
} from "./clan.js";
import { eloLevel } from "./elo.js";
import { squadWeekBoard, weekBoard } from "./week.js";
import {
  buySquadPromo,
  listLivePromos,
  mediaIsLivePromo,
  officerPromoDesk,
  promoOf,
  PROMO_DAYS,
  PROMO_PRICE,
} from "./promo.js";
import { resolveSteamRef, steamLoginUrl, steamProfile, verifySteamLogin } from "./steam.js";
import { createSwr } from "./swr.js";

function trackerRequest(url: string, init: { method?: string; headers?: Record<string, string>; body?: string; signal?: AbortSignal }) {
  return new Promise<Response>((resolve, reject) => {
    const target = new URL(url);
    const req = https.request({
      hostname: target.hostname,
      path: `${target.pathname}${target.search}`,
      method: init.method || "GET",
      headers: init.headers,
      family: 4,
    }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => {
        resolve(new Response(Buffer.concat(chunks), {
          status: res.statusCode || 0,
          headers: { "content-type": String(res.headers["content-type"] || "application/json") },
        }));
      });
    });
    const stop = (error: Error) => {
      req.destroy(error);
    };
    init.signal?.addEventListener("abort", () => stop(Object.assign(new Error("timeout"), { name: "TimeoutError" })), { once: true });
    req.on("error", reject);
    if (init.body) req.write(init.body);
    req.end();
  });
}

const SORTS: Record<string, string> = {
  elo: "elo_rating",
  level: "wardog_level",
  xp: "xp",
  value: "account_value",
  cash: "cash",
  gold: "gold",
  unlocks: "unlocks",
  assault: "role_assault",
  medic: "role_medic",
  recon: "role_recon",
  support: "role_support",
  driver: "role_driver",
  pilot: "role_pilot",
  kills: "server_kills",
  deaths: "server_deaths",
  kd: "server_kd",
};

const PUBLIC_EVENTS = new Set(["page_view", "discord_click", "share_build", "squad_banner_click", "search_land", "vip_click"]);
const PROFILE_ACCENTS = new Set(["orange", "gold", "blue", "red", "green"]);
const hits = new Map<string, { n: number; at: number }>();
const boardCache = createSwr<{ players: Array<Record<string, unknown>>; total: number }>(20_000, 70_000, 64);
const orderCache = createSwr<string[]>(20_000, 70_000, 24);
const playerCache = createSwr<Record<string, unknown> | null>(15_000, 45_000, 80);
const HISTORY_PAGE = 25;

function forgetPublicStats(steamId?: string) {
  boardCache.clear();
  orderCache.clear();
  if (steamId) playerCache.delete(steamId);
  else playerCache.clear();
}

function steamIdOf(request: FastifyRequest) {
  return readSession(request)?.steamId ?? null;
}

async function isAdmin(steamId: string | null) {
  if (!steamId) return false;
  const rows = await sql<{ steam_id: string }[]>`SELECT steam_id FROM admins WHERE steam_id = ${steamId}`;
  return rows.length > 0;
}

function notFound(reply: FastifyReply) {
  return reply.code(404).send({ error: "not_found" });
}

function asObject(body: unknown) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return null;
  return body as Record<string, unknown>;
}

function text(value: unknown, max: number) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function loadoutCode(value: unknown) {
  const code = text(value, 2000);
  if (!/^[A-Za-z0-9_-]{8,2000}$/.test(code)) return "";
  try {
    const pad = code.length % 4 === 0 ? "" : "=".repeat(4 - (code.length % 4));
    const json = Buffer.from(code.replaceAll("-", "+").replaceAll("_", "/") + pad, "base64").toString("utf8");
    const payload = JSON.parse(json) as Record<string, unknown>;
    const slotsOk = (slots: unknown) => {
      if (!slots || typeof slots !== "object" || Array.isArray(slots)) return false;
      const entries = Object.entries(slots);
      return entries.length <= 16 && entries.every(([key, item]) => key.length < 40 && typeof item === "string" && item.length < 80);
    };
    const piece = (key: string) => typeof payload[key] === "string" && (payload[key] as string).length < 80;
    if (!["w", "s", "h", "a", "v", "b"].every(piece) || !payload.w || !slotsOk(payload.t) || !slotsOk(payload.u)) return "";
    return code;
  } catch {
    return "";
  }
}

function whole(value: unknown, max: number) {
  if (value === null || value === undefined) return null;
  const number = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(number) || number < 0 || number > max) return undefined;
  return Math.round(number);
}

function deadline(ms: number) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { signal: ctrl.signal, stop: () => clearTimeout(timer) };
}

function readCookie(header: string | undefined, name: string) {
  return (header ?? "").split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`))?.slice(name.length + 1) ?? "";
}

const AUTH_COOKIE_AGE = 30 * 60;

type LoginJob = {
  ticket: string;
  code: string;
  where: string;
  status: "pending" | "ok" | "fail";
  fail: string;
  steamId: string;
  flag: string;
  reward?: number;
};
const loginBusy = new Set<string>();

async function readLoginJob(ticket: string): Promise<LoginJob | null> {
  if (!ticket) return null;
  const rows = await sql<{
    oauth_code: string;
    next_path: string;
    status: string;
    fail: string;
    steam_id: string;
    flag: string;
    reward: number;
  }[]>`
    SELECT oauth_code, next_path, status, fail, steam_id, flag, reward
    FROM auth_jobs WHERE ticket = ${ticket} AND expires_at > NOW()
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    ticket,
    code: row.oauth_code,
    where: row.next_path,
    status: row.status === "ok" || row.status === "fail" ? row.status : "pending",
    fail: row.fail,
    steamId: row.steam_id,
    flag: row.flag,
    reward: Number(row.reward),
  };
}

async function writeLoginJob(job: LoginJob) {
  await sql`
    INSERT INTO auth_jobs (ticket, oauth_code, next_path, status, fail, steam_id, flag, reward, expires_at)
    VALUES (
      ${job.ticket}, ${job.code}, ${job.where}, ${job.status}, ${job.fail}, ${job.steamId}, ${job.flag},
      ${job.reward ?? -1},
      DATE_ADD(NOW(), INTERVAL ${AUTH_COOKIE_AGE} SECOND)
    )
    ON DUPLICATE KEY UPDATE
      status = VALUES(status), fail = VALUES(fail), steam_id = VALUES(steam_id),
      flag = VALUES(flag), reward = VALUES(reward), oauth_code = VALUES(oauth_code)
  `;
}

function loginNext(next: string) {
  const value = next.startsWith("/") && !next.startsWith("//") ? next : "/ratings";
  return value === "/" ? "/ratings" : value;
}

async function rememberAuth(state: string, next: string) {
  await sql`
    INSERT INTO auth_pending (state, next_path, expires_at)
    VALUES (${state}, ${next}, DATE_ADD(NOW(), INTERVAL ${AUTH_COOKIE_AGE} SECOND))
    ON DUPLICATE KEY UPDATE next_path = VALUES(next_path), expires_at = VALUES(expires_at)
  `;
}

async function takeAuth(state: string) {
  if (!state) return "";
  const rows = await sql<{ next_path: string }[]>`
    SELECT next_path FROM auth_pending WHERE state = ${state} AND expires_at > NOW()
  `;
  await sql`DELETE FROM auth_pending WHERE state = ${state} OR expires_at < NOW()`;
  return rows[0]?.next_path ?? "";
}

function continueOffsite(reply: FastifyReply, url: string, cookies: string[]) {
  writeCookies(reply, cookies);
  reply.header("cache-control", "no-store");
  return reply.redirect(url);
}

function finishLogin(reply: FastifyReply, steamId: string, where: string, saved: boolean) {
  writeCookies(reply, [
    cookieString("wd_session", createSession(steamId), 14 * 24 * 3600),
    cookieString("wd_next", "", 0),
    cookieString("wd_wdt", "", 0),
  ]);
  const back = new URL(where, config.siteOrigin);
  if (!saved) back.searchParams.set("sync", "empty");
  return reply.redirect(back.toString());
}

function nextPath(cookieHeader: string | undefined, fallback: string) {
  const raw = readCookie(cookieHeader, "wd_next");
  let target = fallback;
  if (raw) {
    try {
      target = decodeURIComponent(raw);
    } catch {
      target = fallback;
    }
  }
  return target.startsWith("/") && !target.startsWith("//") ? target : fallback;
}

function roleLevel(stats: { roles?: Record<string, unknown> } | null, name: string) {
  const raw = stats?.roles?.[name];
  if (typeof raw === "number" || typeof raw === "string") return whole(raw, 1000);
  if (raw && typeof raw === "object") return whole((raw as { level?: unknown }).level, 1000);
  return null;
}

function unlockCount(value: unknown) {
  if (value && typeof value === "object") return whole((value as { total?: unknown }).total, 100_000);
  return whole(value, 100_000);
}

function careerReset(previous: { wardog_level?: unknown; xp?: unknown }, stats: { wardogLevel?: unknown; careerXp?: unknown }) {
  const level = whole(stats.wardogLevel, 1000);
  const xp = whole(stats.careerXp, 50_000_000_000);
  const prevLevel = Number(previous.wardog_level);
  const prevXp = Number(previous.xp);
  if (level == null || xp == null || !Number.isFinite(prevLevel) || !Number.isFinite(prevXp)) return false;
  return prevXp >= 10_000 && xp < prevXp * 0.5 && level + 15 < prevLevel;
}

async function saveCareer(steamId: string, stats: {
  wardogLevel?: unknown;
  careerXp?: unknown;
  cash?: unknown;
  gold?: unknown;
  unlocks?: unknown;
  accountValue?: unknown;
  roles?: Record<string, { level?: unknown }>;
} | null, source: string, openSession: boolean) {
  if (!stats) return false;
  const level = whole(stats.wardogLevel, 1000);
  const xp = whole(stats.careerXp, 50_000_000_000);
  if (level === undefined || xp === undefined) return false;
  const value = whole(stats.accountValue, 50_000_000_000);
  await sql`
    INSERT INTO snapshots (
      steam_id, season, wardog_level, xp, account_value, cash, gold, unlocks,
      role_assault, role_medic, role_recon, role_support, role_driver, role_pilot, source
    ) VALUES (
      ${steamId}, ${config.season}, ${level}, ${xp}, ${value ?? null},
      ${whole(stats.cash, 50_000_000_000) ?? null}, ${whole(stats.gold, 1_000_000) ?? null}, ${unlockCount(stats.unlocks) ?? null},
      ${roleLevel(stats, "assault")}, ${roleLevel(stats, "medic")}, ${roleLevel(stats, "recon")},
      ${roleLevel(stats, "support")}, ${roleLevel(stats, "driver")}, ${roleLevel(stats, "pilot")}, ${source}
    )
  `;
  if (openSession) {
    await sql`
      INSERT INTO sync_sessions (steam_id, status, expires_at, updated_at)
      VALUES (${steamId}, 'active', DATE_ADD(NOW(), INTERVAL 3 HOUR), NOW())
      ON DUPLICATE KEY UPDATE status = 'active', expires_at = DATE_ADD(NOW(), INTERVAL 3 HOUR), updated_at = NOW()
    `;
  }
  return true;
}

function sameCareer(row: Record<string, unknown>, stats: NonNullable<Parameters<typeof saveCareer>[1]>) {
  const num = (value: unknown) => value == null ? null : Number(value);
  const level = whole(stats.wardogLevel, 1000);
  const xp = whole(stats.careerXp, 50_000_000_000);
  if (level == null || xp == null) return false;
  return num(row.wardog_level) === level
    && num(row.xp) === xp
    && num(row.cash) === whole(stats.cash, 50_000_000_000)
    && num(row.gold) === whole(stats.gold, 1_000_000)
    && num(row.unlocks) === unlockCount(stats.unlocks)
    && num(row.role_assault) === roleLevel(stats, "assault")
    && num(row.role_medic) === roleLevel(stats, "medic")
    && num(row.role_recon) === roleLevel(stats, "recon")
    && num(row.role_support) === roleLevel(stats, "support")
    && num(row.role_driver) === roleLevel(stats, "driver")
    && num(row.role_pilot) === roleLevel(stats, "pilot");
}

async function trackerGet(path: string, withKey: boolean, ms = 6_000) {
  const wait = deadline(ms);
  try {
    const headers: Record<string, string> = { accept: "application/json", "user-agent": "wd-axis/career" };
    if (withKey && config.trackerKey) headers.authorization = `Bearer ${config.trackerKey}`;
    const response = await trackerRequest(`https://wardogstracker.gg${path}`, { headers, signal: wait.signal });
    wait.stop();
    const raw = await response.text();
    let json: unknown = null;
    try {
      json = raw ? JSON.parse(raw) as unknown : null;
    } catch {
      json = null;
    }
    return { status: response.status, json };
  } catch {
    wait.stop();
    return { status: 0, json: null };
  }
}

function playerStats(json: unknown): Parameters<typeof saveCareer>[1] | null {
  if (!json || typeof json !== "object") return null;
  const root = json as Record<string, unknown>;
  const player = root.player && typeof root.player === "object" ? root.player as Record<string, unknown> : root;
  const stats = player.stats;
  if (!stats || typeof stats !== "object") return null;
  return stats as Parameters<typeof saveCareer>[1];
}

function trackerSyncedAt(json: unknown) {
  const stats = playerStats(json) as { syncedAt?: unknown } | null;
  return typeof stats?.syncedAt === "string" ? stats.syncedAt : "";
}

async function pullPublicCareer(steamId: string) {
  const got = await trackerGet(`/api/v1/players/${steamId}`, false);
  const stats = playerStats(got.json);
  if (!stats) return false;
  return (await storeCareer(steamId, stats, "tracker", false)).ok;
}

async function refreshPublicCareers() {
  const due = await sql<{ steam_id: string }[]>`
    SELECT steam_id FROM users
    ORDER BY last_login_at DESC
    LIMIT 80
  `;
  for (const row of due) await pullPublicCareer(row.steam_id);
}

async function refreshCareers() {
  if (!config.trackerKey) return;
  const due = await sql<{ steam_id: string }[]>`
    SELECT steam_id FROM sync_sessions WHERE status = 'active' AND expires_at > NOW() LIMIT 30
  `;
  for (const row of due) {
    try {
      const response = await trackerRequest(`https://wardogstracker.gg/api/v1/connect/players/${row.steam_id}`, {
        headers: { authorization: `Bearer ${config.trackerKey}` },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) continue;
      const body = await response.json() as { player?: { stats?: Parameters<typeof saveCareer>[1] } };
      await storeCareer(row.steam_id, body.player?.stats ?? null, "refresh", false);
    } catch (error) {
      app.log.error(error);
    }
  }
}

async function fillSteamProfile(steamId: string) {
  const profile = await steamProfile(steamId);
  if (!profile.persona && !profile.avatar && !profile.country) return;
  await sql`
    UPDATE users SET
      persona = COALESCE(${profile.persona}, persona),
      avatar = COALESCE(${profile.avatar}, avatar),
      country = COALESCE(${profile.country}, country)
    WHERE steam_id = ${steamId}
  `;
}

async function upsertUser(steamId: string) {
  await sql`
    INSERT INTO users (steam_id, persona, avatar, country, cis_opt_in, hide_leaderboard, last_login_at)
    VALUES (${steamId}, null, null, null, 1, 0, now())
    ON DUPLICATE KEY UPDATE last_login_at = NOW()
  `;
  await sql`
    INSERT INTO events (name, steam_id) VALUES ('login_ok', ${steamId})
  `;
  fillSteamProfile(steamId).catch((error) => app.log.error(error));
}

const ROLE_KEYS = ["assault", "medic", "recon", "support", "driver", "pilot"] as const;

function primaryClassOf(snap: Record<string, unknown> | null | undefined) {
  if (!snap) return null;
  let best: (typeof ROLE_KEYS)[number] | null = null;
  let peak = 0;
  for (const key of ROLE_KEYS) {
    const value = Number(snap[`role_${key}`] ?? 0);
    if (!Number.isFinite(value) || value <= peak) continue;
    peak = value;
    best = key;
  }
  return peak > 0 ? best : null;
}

function safeEqual(left: string, right: string) {
  if (!left || !right) return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function botAuthorized(request: FastifyRequest) {
  const key = String(request.headers["x-bot-key"] ?? "");
  if (!key) return false;
  // Только выделенный ключ бота. SESSION_SECRET и SYNC_INGEST_KEY сюда не подходят.
  return safeEqual(key, config.botKey);
}

async function latestSnapshot(steamId: string) {
  const rows = await sql<Record<string, unknown>[]>`
    SELECT id, steam_id, season, wardog_level, xp, account_value, cash, gold, unlocks,
           role_assault, role_medic, role_recon, role_support, role_driver, role_pilot, source, created_at
    FROM snapshots
    WHERE steam_id = ${steamId} AND season = ${config.season}
    ORDER BY created_at DESC
    LIMIT 1
  `;
  return rows[0] ?? null;
}

function unlockCash(json: unknown) {
  if (!json || typeof json !== "object") return null;
  const cash = (json as { unlockValue?: { cash?: unknown } }).unlockValue?.cash;
  const value = whole(cash, 50_000_000_000);
  return value == null ? null : value;
}

async function attachAccountValue<T extends { accountValue?: unknown } | null>(steamId: string, stats: T): Promise<T> {
  if (!stats || whole(stats.accountValue, 50_000_000_000) != null) return stats;
  const got = await trackerGet(`/api/v1/players/${steamId}/unlocks`, false, 8_000);
  const cash = unlockCash(got.json);
  if (cash == null) return stats;
  return { ...stats, accountValue: cash };
}

async function storeCareer(steamId: string, stats: Parameters<typeof saveCareer>[1], source: string, openSession: boolean) {
  const ready = await attachAccountValue(steamId, stats);
  if (!ready) return { ok: false, unchanged: false };
  const latest = await latestSnapshot(steamId);
  if (latest) {
    const roles = { ...(ready.roles ?? {}) };
    for (const name of ["assault", "medic", "recon", "support", "driver", "pilot"]) {
      if (roleLevel({ roles }, name) == null && latest[`role_${name}`] != null) roles[name] = { level: Number(latest[`role_${name}`]) };
    }
    ready.roles = roles;
    if (whole(ready.accountValue, 50_000_000_000) == null && latest.account_value != null) ready.accountValue = Number(latest.account_value);
    if (unlockCount(ready.unlocks) == null && latest.unlocks != null) ready.unlocks = Number(latest.unlocks);
    if (whole(ready.cash, 50_000_000_000) == null && latest.cash != null) ready.cash = Number(latest.cash);
    if (whole(ready.gold, 1_000_000) == null && latest.gold != null) ready.gold = Number(latest.gold);
  }
  const nextValue = whole(ready.accountValue, 50_000_000_000);
  const reset = Boolean(latest && careerReset(latest, ready));
  if (latest && sameCareer(latest, ready)) {
    const prev = latest.account_value == null ? null : Number(latest.account_value);
    if (nextValue != null && prev !== nextValue) {
      await sql`UPDATE snapshots SET account_value = ${nextValue} WHERE id = ${latest.id}`;
    }
    if (openSession) {
      await sql`
        INSERT INTO sync_sessions (steam_id, status, expires_at, updated_at)
        VALUES (${steamId}, 'active', DATE_ADD(NOW(), INTERVAL 3 HOUR), NOW())
        ON DUPLICATE KEY UPDATE status = 'active', expires_at = DATE_ADD(NOW(), INTERVAL 3 HOUR), updated_at = NOW()
      `;
    }
    return { ok: true, unchanged: nextValue == null || prev === nextValue };
  }
  const saved = await saveCareer(steamId, ready, source, openSession);
  if (saved && reset) {
    await sql`
      DELETE FROM snapshots
      WHERE steam_id = ${steamId} AND season = ${config.season}
        AND id < (SELECT id FROM (SELECT MAX(id) AS id FROM snapshots WHERE steam_id = ${steamId} AND season = ${config.season}) AS current_row)
    `;
  }
  return { ok: saved, unchanged: false };
}

async function pullConnectCareer(steamId: string) {
  if (!config.trackerKey) return false;
  const got = await trackerGet(`/api/v1/connect/players/${steamId}`, true);
  const stats = playerStats(got.json);
  if (!stats) return false;
  return (await storeCareer(steamId, stats, "bot_connect", false)).ok;
}

async function applyCareer(steamId: string, json: unknown, source: string) {
  const stats = playerStats(json);
  if (!stats) {
    return { saved: false, unchanged: false, reason: "empty", source: null as string | null, syncedAt: "" };
  }
  const syncedAt = trackerSyncedAt(json);
  const stored = await storeCareer(steamId, stats, source, false);
  return {
    saved: stored.ok,
    unchanged: stored.unchanged,
    reason: stored.ok ? (stored.unchanged ? "same" : "ok") : "bad_stats",
    source,
    syncedAt,
  };
}

async function refreshCareer(steamId: string) {
  const pub = await trackerGet(`/api/v1/players/${steamId}`, false, 6_000);
  if (playerStats(pub.json)) return applyCareer(steamId, pub.json, "tracker");
  return {
    saved: false,
    unchanged: false,
    reason: pub.status === 0 ? "tracker_down" : "empty",
    source: null as string | null,
    syncedAt: "",
  };
}

async function ensureCareer(steamId: string) {
  const result = await refreshCareer(steamId);
  return result.saved;
}

async function upsertBotUser(steamId: string, discordId: string, discordName: string) {
  const profile = await steamProfile(steamId);
  // Один Discord не может быть привязан к двум Steam-профилям.
  let taken = false;
  if (discordId) {
    const owner = await sql<Array<{ steam_id: string }>>`
      SELECT steam_id FROM users WHERE discord_id = ${discordId} AND steam_id <> ${steamId} LIMIT 1
    `;
    taken = owner.length > 0;
  }
  await sql`
    INSERT INTO users (steam_id, persona, avatar, country, cis_opt_in, hide_leaderboard, discord_id, discord_name, last_login_at)
    VALUES (
      ${steamId}, ${profile.persona}, ${profile.avatar}, ${profile.country},
      1, 0, ${taken ? null : discordId || null}, ${taken ? null : discordName || null}, NOW()
    )
    ON DUPLICATE KEY UPDATE
      persona = COALESCE(VALUES(persona), persona),
      avatar = COALESCE(VALUES(avatar), avatar),
      country = COALESCE(VALUES(country), country),
      cis_opt_in = 1,
      hide_leaderboard = 0,
      discord_id = COALESCE(VALUES(discord_id), discord_id),
      discord_name = COALESCE(VALUES(discord_name), discord_name),
      last_login_at = NOW()
  `;
  return { taken };
}

async function botPlayerPayload(steamId: string) {
  const users = await sql<Record<string, unknown>[]>`
    SELECT steam_id, persona, avatar, country, cis_opt_in, hide_leaderboard, discord_id, discord_name
    FROM users WHERE steam_id = ${steamId}
  `;
  if (!users.length) return null;
  const snapshot = await latestSnapshot(steamId);
  return {
    user: users[0],
    snapshot,
    primaryClass: primaryClassOf(snapshot),
    combat: await combatCard(steamId),
    punishments: await punishmentsFor(steamId),
  };
}

const app = Fastify({
  logger: { level: "error" },
  disableRequestLogging: true,
  bodyLimit: 2_000_000,
});
const seenLogs = new Map<string, string>();
function report(name: string, error?: unknown) {
  const text = error instanceof Error ? error.message : error ? String(error) : "";
  if (seenLogs.get(name) === text) return;
  const failed = Boolean(seenLogs.get(name));
  seenLogs.set(name, text);
  if (text) console.error(`FOB API: ${name}: ${text}`);
  else if (failed) console.log(`FOB API: ${name}: работает`);
}
app.addHook("onResponse", async (request, reply) => {
  if (reply.statusCode < 500) return;
  report(`${request.method} ${request.url.split("?")[0]}`, new Error(String(reply.statusCode)));
});
app.removeContentTypeParser("application/json");
app.addContentTypeParser("application/json", { parseAs: "string" }, (_request, body, done) => {
  try {
    done(null, body ? JSON.parse(body as string) : {});
  } catch {
    done(new Error("bad_json"), undefined);
  }
});
app.addContentTypeParser("*", { parseAs: "string" }, (_request, body, done) => {
  done(null, body || "");
});

app.setErrorHandler((error, _request, reply) => {
  const message = error instanceof Error ? error.message : "";
  if (message === "bad_json") return reply.code(400).send({ error: "bad_request" });
  const status = typeof (error as { statusCode?: number }).statusCode === "number"
    ? (error as { statusCode: number }).statusCode
    : 500;
  if (status >= 500) app.log.error(error);
  return reply.code(status).send({ error: status === 415 ? "unsupported_type" : "server" });
});

app.get("/api/health", async () => {
  await sql`SELECT 1`;
  return { ok: true, season: config.season };
});

function guideFields(body: Record<string, unknown> | null) {
  if (!body) return null;
  const title = text(body.title, 120);
  const content = text(body.body, 8000);
  if (!title || !content) return null;
  let href = text(body.href, 200);
  if (href && !((href.startsWith("/") && !href.startsWith("//")) || href.startsWith("https://"))) href = "";
  const sort = Number(body.sort);
  return {
    rubric: text(body.rubric, 40),
    title,
    body: content,
    href,
    sort: Number.isFinite(sort) ? Math.max(0, Math.min(9999, Math.round(sort))) : 0,
    hidden: body.hidden === true,
  };
}

app.get("/api/guides", async () => {
  const guides = await sql`
    SELECT id, rubric, title, body, href, sort_order
    FROM guides
    WHERE hidden = 0
    ORDER BY sort_order, id
  `;
  return { guides };
});

app.post("/api/ingest/events", async (request, reply) => {
  const header = String(request.headers.authorization ?? "");
  if (!(await feedAuthorized(header))) return reply.code(401).send({ error: "unauthorized" });
  await acceptFeed(request.body);
  return reply.code(204).send();
});

let joinLinkCache: { at: number; link: string } | null = null;

app.get("/api/server/join-link", async (_request, reply) => {
  reply.header("Cache-Control", "no-store");
  if (joinLinkCache && Date.now() - joinLinkCache.at < 15_000) return { link: joinLinkCache.link };
  try {
    const response = await fetch("https://wardogserverlist.com/discord/api/join", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://wardogserverlist.com",
        Referer: "https://wardogserverlist.com/server",
        "User-Agent": "fob-wd.ru join",
      },
      body: JSON.stringify({ key: `id|${config.browserServerId}`, from: "site" }),
      signal: AbortSignal.timeout(6000),
    });
    const data = (await response.json().catch(() => ({}))) as { link?: string };
    const link = String(data.link ?? "");
    if (!response.ok || !/^steam:\/\/joinlobby\/\d+\/\d+$/.test(link)) {
      return reply.code(response.status === 429 ? 429 : 503).send({ error: "unavailable" });
    }
    joinLinkCache = { at: Date.now(), link };
    return { link };
  } catch {
    return reply.code(503).send({ error: "unavailable" });
  }
});

app.get("/api/server", async (_request, reply) => {
  try {
    const server = await liveServer();
    if (!server) return reply.code(503).send({ error: "offline" });
    const fight = await fightSnapshot(server.factions);
    return {
      ...server,
      factions: fight.teams.map((team) => ({ name: team.name, score: team.score })),
      ...fight,
    };
  } catch {
    return reply.code(503).send({ error: "offline" });
  }
});

app.get("/auth/steam", async (request, reply) => {
  const next = loginNext(text((request.query as Record<string, unknown>).next, 200));
  const state = randomBytes(16).toString("hex");
  await rememberAuth(state, next);
  return continueOffsite(
    reply,
    steamLoginUrl(`${config.siteOrigin}/auth/steam/callback`, config.siteOrigin),
    [
      cookieString("wd_next", encodeURIComponent(next), AUTH_COOKIE_AGE),
      cookieString("wd_wdt", state, AUTH_COOKIE_AGE),
    ],
  );
});

app.get("/auth/wardogs/start", async (request, reply) => {
  if (!config.trackerKey || !config.trackerClientId) {
    return reply.redirect(`${config.siteOrigin}/ratings?sync=retry`);
  }
  const query = request.query as Record<string, unknown>;
  // next=/p?id=… ломается в query-string (второй ?). Для профиля: next=/p&steamId=…
  const steamId = text(query.steamId, 20);
  let next = loginNext(text(query.next, 200));
  if (/^\d{17}$/.test(steamId) && (next === "/p" || next === "/p/" || next.startsWith("/p?"))) {
    next = `/p/?id=${steamId}`;
  }
  const state = randomBytes(16).toString("hex");
  await rememberAuth(state, next);
  const url = new URL("https://wardogstracker.gg/api/connect");
  url.searchParams.set("client_id", config.trackerClientId);
  url.searchParams.set("redirect_uri", config.trackerRedirectUri);
  url.searchParams.set("state", state);
  return continueOffsite(reply, url.toString(), [
    cookieString("wd_next", encodeURIComponent(next), AUTH_COOKIE_AGE),
    cookieString("wd_wdt", state, AUTH_COOKIE_AGE),
  ]);
});

type Traded = {
  steamId?: string;
  synced?: boolean;
  errorCode?: string;
  player?: { steamId?: string; stats?: Parameters<typeof saveCareer>[1] };
};

function steamHint(where: string) {
  const match = where.match(/[?&]id=(\d{17})\b/);
  return match?.[1] ?? "";
}

async function tradeWardogsCode(code: string): Promise<{ fail: string; traded: Traded | null }> {
  let last: { fail: string; traded: Traded | null } = { fail: "token_err", traded: null };
  for (let attempt = 0; attempt < 2; attempt += 1) {
    last = await tradeWardogsOnce(code);
    if (!last.fail || last.fail === "expired") return last;
  }
  return last;
}

async function tradeWardogsOnce(code: string): Promise<{ fail: string; traded: Traded | null }> {
  let tokenStatus = 0;
  try {
    const response = await trackerRequest("https://wardogstracker.gg/api/v1/connect/token", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.trackerKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ code, redirect_uri: config.trackerRedirectUri }),
      signal: AbortSignal.timeout(20_000),
    });
    tokenStatus = response.status;
    const raw = await response.text();
    let traded: Traded | null = null;
    try {
      traded = raw ? JSON.parse(raw) as Traded : null;
    } catch {
      app.log.error({ tokenStatus, detail: raw.slice(0, 300) }, "wardogs token non-json");
      return { fail: `token_${tokenStatus || "err"}`, traded: null };
    }
    if (!response.ok) {
      const errCode = traded?.errorCode || "";
      const fail = errCode === "invalid_grant" ? "expired" : `token_${tokenStatus || "err"}`;
      app.log.error({ tokenStatus, errCode, detail: raw.slice(0, 300) }, "wardogs token exchange failed");
      return { fail, traded: null };
    }
    return { fail: "", traded };
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || /aborted|timeout/i.test(error.message));
    const fail = timedOut ? "token_timeout" : "token_err";
    app.log.error({ err: error, fail }, "wardogs token exchange exception");
    return { fail, traded: null };
  }
}

async function rewardForRefresh(steamId: string) {
  try {
    return await creditStatRefresh(steamId);
  } catch (error) {
    app.log.error(error);
    return -1;
  }
}

async function finishWardogsJob(ticket: string) {
  if (loginBusy.has(ticket)) return;
  const job = await readLoginJob(ticket);
  if (!job || job.status !== "pending" || !job.code) return;
  loginBusy.add(ticket);
  try {
    const { fail, traded } = await tradeWardogsCode(job.code);
    const steamId = traded?.steamId || traded?.player?.steamId || steamHint(job.where);
    if (!steamId || !/^\d{17}$/.test(steamId)) {
      await writeLoginJob({ ...job, code: "", status: "fail", fail: fail || "token_err" });
      return;
    }
    if (!traded?.steamId && !traded?.player?.steamId) {
      try {
        await upsertUser(steamId);
        const saved = await pullPublicCareer(steamId);
        const reward = saved ? await rewardForRefresh(steamId) : -1;
        await writeLoginJob({
          ...job,
          code: "",
          steamId,
          where: `/p/?id=${steamId}`,
          status: saved ? "ok" : "fail",
          fail: saved ? "" : (fail || "empty"),
          flag: "",
          reward,
        });
      } catch (error) {
        app.log.error(error);
        await writeLoginJob({ ...job, code: "", steamId, status: "fail", fail: fail || "token_err" });
      }
      return;
    }
    try {
      await upsertUser(steamId);
    } catch (error) {
      app.log.error(error);
      await writeLoginJob({ ...job, code: "", steamId, status: "fail", fail: "retry" });
      return;
    }
    const careerStats = traded?.player?.stats ?? null;
    let saved = false;
    try {
      saved = (await storeCareer(steamId, careerStats, "login", true)).ok;
    } catch (error) {
      app.log.error(error);
    }
    if (!saved) saved = await pullPublicCareer(steamId);
    const live = traded?.synced === true;
    const reward = saved ? await rewardForRefresh(steamId) : -1;
    await writeLoginJob({
      ...job,
      code: "",
      steamId,
      where: `/p/?id=${steamId}`,
      status: "ok",
      fail: "",
      flag: !saved ? (careerStats == null ? "game_running" : "empty") : live ? "" : "stale",
      reward,
    });
  } finally {
    loginBusy.delete(ticket);
  }
}

app.get("/auth/wardogs", async (request, reply) => {
  const query = request.query as Record<string, unknown>;
  const state = text(query.state, 120);
  const code = text(query.code, 4000);
  const pendingNext = await takeAuth(state) || nextPath(request.headers.cookie, "/ratings");
  const where = loginNext(pendingNext);
  const failure = text(query.error_code, 40) || text(query.error, 40);
  if (failure && !code) {
    return reply.redirect(`${config.siteOrigin}${where}?sync=${encodeURIComponent(failure)}`);
  }
  if (!code) return reply.redirect(`${config.siteOrigin}${where}?sync=expired`);
  if (!config.trackerKey) {
    app.log.error("TRACKER_KEY empty on wardogs callback");
    return reply.redirect(`${config.siteOrigin}${where}?sync=token_cfg`);
  }
  const ticket = randomBytes(16).toString("hex");
  await writeLoginJob({ ticket, code, where, status: "pending", fail: "", steamId: "", flag: "" });
  void finishWardogsJob(ticket).catch(async (error) => {
    app.log.error(error);
    const job = await readLoginJob(ticket);
    if (job && job.status === "pending") {
      await writeLoginJob({ ...job, code: "", status: "fail", fail: "token_err" });
    }
  });
  writeCookies(reply, [
    cookieString("wd_login", ticket, AUTH_COOKIE_AGE),
    cookieString("wd_next", "", 0),
    cookieString("wd_wdt", "", 0),
  ]);
  const back = new URL(where, config.siteOrigin);
  back.searchParams.set("sync", "wait");
  back.searchParams.set("job", ticket);
  return reply.redirect(back.toString());
});

app.get("/api/auth/status", async (request, reply) => {
  const query = request.query as Record<string, unknown>;
  const ticket = text(query.job, 80) || readCookie(request.headers.cookie, "wd_login");
  const job = await readLoginJob(ticket);
  if (!job) return { status: "missing" };
  if (job.status === "pending") {
    void finishWardogsJob(ticket).catch((error) => app.log.error(error));
    return { status: "pending" };
  }
  if (job.status === "ok" && job.steamId) {
    writeCookies(reply, [
      cookieString("wd_login", "", 0),
      cookieString("wd_session", createSession(job.steamId), 14 * 24 * 3600),
    ]);
    return {
      status: "ok",
      steamId: job.steamId,
      flag: job.flag || "",
      next: `/p/?id=${job.steamId}`,
      coins: job.reward && job.reward > 0 ? job.reward : 0,
      already: job.reward === 0,
    };
  }
  writeCookies(reply, [cookieString("wd_login", "", 0)]);
  return { status: "fail", sync: job.fail || "token_err", next: job.where };
});

app.get("/auth/steam/callback", async (request, reply) => {
  const steamId = await verifySteamLogin(request.query as Record<string, unknown>);
  if (!steamId) return reply.redirect(`${config.siteOrigin}/ratings?sync=expired`);
  try {
    await upsertUser(steamId);
  } catch (error) {
    app.log.error(error);
    return reply.redirect(`${config.siteOrigin}/ratings?sync=retry`);
  }
  ensureCareer(steamId).catch((error) => app.log.error(error));
  const pendingNext = await takeAuth(readCookie(request.headers.cookie, "wd_wdt"));
  const where = loginNext(pendingNext || nextPath(request.headers.cookie, "/ratings"));
  return finishLogin(reply, steamId, where, true);
});

app.get("/auth/logout", async (_request, reply) => {
  clearSession(reply);
  return reply.redirect(`${config.siteOrigin}/`);
});

app.post("/auth/logout", async (_request, reply) => {
  clearSession(reply);
  return { ok: true };
});

app.get("/auth/discord", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId || !config.discordId) return notFound(reply);
  const url = new URL("https://discord.com/api/oauth2/authorize");
  url.searchParams.set("client_id", config.discordId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", "identify");
  url.searchParams.set("redirect_uri", `${config.siteOrigin}/auth/discord/callback`);
  url.searchParams.set("state", steamId);
  return reply.redirect(url.toString());
});

app.get("/auth/discord/callback", async (request, reply) => {
  const steamId = steamIdOf(request);
  const query = request.query as Record<string, unknown>;
  const code = text(query.code, 200);
  if (!steamId || !config.discordId || !config.discordSecret || query.state !== steamId || !code) return notFound(reply);
  const body = new URLSearchParams({
    client_id: config.discordId,
    client_secret: config.discordSecret,
    grant_type: "authorization_code",
    code,
    redirect_uri: `${config.siteOrigin}/auth/discord/callback`,
  });
  const tokenResponse = await fetch("https://discord.com/api/oauth2/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!tokenResponse.ok) return notFound(reply);
  const token = (await tokenResponse.json()) as { access_token?: string };
  const userResponse = await fetch("https://discord.com/api/users/@me", {
    headers: { authorization: `Bearer ${token.access_token}` },
  });
  if (!userResponse.ok) return notFound(reply);
  const discord = (await userResponse.json()) as { id?: string | number; username?: string };
  // id всегда строкой: JS Number теряет цифры у snowflake > 2^53-1
  const discordId = String(discord.id ?? "").trim();
  if (!/^\d{17,20}$/.test(discordId)) return notFound(reply);
  const taken = await sql<Array<{ steam_id: string }>>`
    SELECT steam_id FROM users WHERE discord_id = ${discordId} AND steam_id <> ${steamId} LIMIT 1
  `;
  if (taken.length) return reply.redirect(`${config.siteOrigin}/p?id=${steamId}&discord=taken`);
  await sql`UPDATE users SET discord_id = ${discordId}, discord_name = ${discord.username ?? null} WHERE steam_id = ${steamId}`;
  await sql`DELETE FROM discord_link_requests WHERE steam_id = ${steamId} OR discord_id = ${discordId}`;
  await promoteClanGrants(steamId, discordId);
  forgetPublicStats(steamId);
  return reply.redirect(`${config.siteOrigin}/p?id=${steamId}&discord=ok`);
});

app.get("/api/me", async (request) => {
  const steamId = steamIdOf(request);
  if (!steamId) return { user: null };
  const rows = await sql<Array<Record<string, unknown>>>`
    SELECT u.steam_id, u.persona, u.avatar, u.country, u.cis_opt_in, u.hide_leaderboard,
           u.discord_id, u.discord_name, u.motto, u.accent, s.status AS sync_status, s.expires_at
    FROM users u
    LEFT JOIN sync_sessions s ON s.steam_id = u.steam_id
    WHERE u.steam_id = ${steamId}
  `;
  const admin = await isAdmin(steamId);
  const linkedDiscord = Boolean(rows[0]?.discord_id);
  const discordRequest = await discordLinkState(steamId);
  const reward = await rewardPing(steamId);
  const logoRows = await sql<Array<{ id: number; tag: string; logo_path: string | null }>>`
    SELECT sq.id, sq.tag, sq.logo_path
    FROM squad_members m
    JOIN squads sq ON sq.id = m.squad_id
    WHERE m.steam_id = ${steamId} AND m.status = 'member' AND sq.status = 'approved'
    LIMIT 1
  `;
  const logo = logoRows[0];
  return {
    user: rows[0] ?? null,
    reward,
    squadLogo: logo && !logo.logo_path ? { id: Number(logo.id), tag: String(logo.tag || "") } : null,
    admin,
    adminPath: admin ? `/g/${config.adminPath}` : "",
    discordLink: Boolean(config.discordId && config.discordSecret),
    discordLinked: linkedDiscord,
    discordRequest,
    careerConnect: Boolean(config.trackerKey && config.trackerClientId),
  };
});

app.post("/api/me/discord", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const discordId = text(asObject(request.body)?.discordId, 32);
  const result = await startDiscordLink(steamId, discordId);
  if (result.status === "bad") return reply.code(400).send({ error: "bad_request" });
  if (result.status === "taken") return reply.code(409).send({ error: "taken" });
  return result;
});

app.delete("/api/me/discord", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  await clearDiscordLink(steamId);
  forgetPublicStats(steamId);
  return { ok: true };
});

app.post("/api/me/sync", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body);
  const brought = body?.player && typeof body.player === "object" ? body.player as Record<string, unknown> : null;
  const broughtId = brought && typeof brought.steamId === "string" ? brought.steamId : "";
  const result = brought && broughtId === steamId && playerStats({ player: brought })
    ? await applyCareer(steamId, { player: brought }, "tracker")
    : await refreshCareer(steamId);
  const coins = result.saved ? await rewardForRefresh(steamId) : -1;
  forgetPublicStats(steamId);
  return { ok: true, ...result, coins: coins > 0 ? coins : 0, already: coins === 0 };
});

app.patch("/api/me", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body);
  if (!body) return reply.code(400).send({ error: "bad_request" });
  const accent = typeof body.accent === "string" ? text(body.accent, 16) : undefined;
  if (accent && !PROFILE_ACCENTS.has(accent)) return reply.code(400).send({ error: "bad_request" });
  // Один смысл: showInTop=true → в рейтинге; false → скрыт. cis_opt_in держим 1, пока сам не вышел.
  if (typeof body.showInTop === "boolean") {
    if (body.showInTop) {
      await sql`UPDATE users SET cis_opt_in = 1, hide_leaderboard = 0 WHERE steam_id = ${steamId}`;
    } else {
      await sql`UPDATE users SET hide_leaderboard = 1 WHERE steam_id = ${steamId}`;
    }
  } else {
    if (typeof body.cisOptIn === "boolean") {
      await sql`UPDATE users SET cis_opt_in = ${body.cisOptIn} WHERE steam_id = ${steamId}`;
    }
    if (typeof body.hideLeaderboard === "boolean") {
      await sql`UPDATE users SET hide_leaderboard = ${body.hideLeaderboard} WHERE steam_id = ${steamId}`;
    }
  }
  if (typeof body.motto === "string") {
    const motto = text(body.motto, 80).replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim();
    await sql`UPDATE users SET motto = ${motto || null} WHERE steam_id = ${steamId}`;
  }
  if (accent !== undefined) {
    await sql`UPDATE users SET accent = ${accent || null} WHERE steam_id = ${steamId}`;
  }
  forgetPublicStats(steamId);
  return { ok: true };
});

app.post("/api/events", async (request, reply) => {
  const body = asObject(request.body);
  if (!body || !PUBLIC_EVENTS.has(String(body.name))) return reply.code(400).send({ error: "bad_request" });
  const visitor = text(body.visitorId, 64);
  const now = Date.now();
  const bucket = hits.get(visitor || "anon") ?? { n: 0, at: now };
  if (now - bucket.at > 60_000) {
    bucket.n = 0;
    bucket.at = now;
  }
  bucket.n += 1;
  hits.set(visitor || "anon", bucket);
  if (bucket.n > 60) return reply.code(429).send({ error: "rate" });
  await sql`
    INSERT INTO events (name, steam_id, visitor_id, path, utm_source, utm_medium, utm_campaign)
    VALUES (
      ${String(body.name)},
      ${steamIdOf(request)},
      ${visitor || null},
      ${text(body.path, 200) || null},
      ${text(body.utmSource, 80) || null},
      ${text(body.utmMedium, 80) || null},
      ${text(body.utmCampaign, 80) || null}
    )
  `;
  return { ok: true };
});

const BOARD_ORDER: Record<string, string> = {
  elo_rating: "e.rating IS NULL, e.rating DESC, e.games DESC, ids.steam_id ASC",
  wardog_level: "s.wardog_level IS NULL, s.wardog_level DESC",
  xp: "s.xp IS NULL, s.xp DESC",
  account_value: "s.account_value IS NULL, s.account_value DESC",
  cash: "s.cash IS NULL, s.cash DESC",
  gold: "s.gold IS NULL, s.gold DESC",
  unlocks: "s.unlocks IS NULL, s.unlocks DESC",
  role_assault: "s.role_assault IS NULL, s.role_assault DESC",
  role_medic: "s.role_medic IS NULL, s.role_medic DESC",
  role_recon: "s.role_recon IS NULL, s.role_recon DESC",
  role_support: "s.role_support IS NULL, s.role_support DESC",
  role_driver: "s.role_driver IS NULL, s.role_driver DESC",
  role_pilot: "s.role_pilot IS NULL, s.role_pilot DESC",
  server_kills: "c.kills IS NULL, c.kills DESC",
  server_deaths: "c.deaths IS NULL, c.deaths DESC",
  server_kd: "c.steam_id IS NULL, (CASE WHEN c.deaths = 0 THEN c.kills ELSE c.kills / c.deaths END) DESC",
};

function boardOrder(column: string) {
  const primary = BOARD_ORDER[column] ?? BOARD_ORDER.elo_rating;
  if (column === "elo_rating") return primary;
  return `${primary}, e.rating IS NULL, e.rating DESC, s.xp IS NULL, s.xp DESC, COALESCE(u.persona, c.persona) ASC, ids.steam_id ASC`;
}

function boardFrom() {
  return `
    FROM (
      SELECT steam_id FROM server_combat WHERE steam_id REGEXP '^[0-9]{17}$'
      UNION
      SELECT steam_id FROM played_matches
      WHERE steam_id REGEXP '^[0-9]{17}$' AND match_key NOT LIKE 'legacy-%'
    ) ids
    LEFT JOIN users u ON u.steam_id = ids.steam_id
    LEFT JOIN (
      SELECT s.*
      FROM snapshots s
      JOIN (
        SELECT steam_id, MAX(created_at) AS created_at
        FROM snapshots
        WHERE season = ?
        GROUP BY steam_id
      ) latest ON latest.steam_id = s.steam_id AND latest.created_at = s.created_at
      WHERE s.season = ?
    ) s ON s.steam_id = ids.steam_id
    LEFT JOIN server_combat c ON c.steam_id = ids.steam_id
    LEFT JOIN player_elo e ON e.steam_id = ids.steam_id
    WHERE (? = '' OR COALESCE(u.persona, c.persona, '') LIKE ? ESCAPE '\\\\' OR ids.steam_id LIKE ? ESCAPE '\\\\')
  `;
}

function boardSelect() {
  return `
    SELECT ids.steam_id, COALESCE(s.season, ?) AS season, s.wardog_level, s.xp, s.account_value, s.cash, s.gold, s.unlocks,
           s.role_assault, s.role_medic, s.role_recon, s.role_support, s.role_driver, s.role_pilot,
           s.created_at, COALESCE(u.persona, c.persona) AS persona, COALESCE(u.avatar, c.avatar) AS avatar, u.country,
           c.kills AS server_kills, c.deaths AS server_deaths, c.faction AS server_faction,
           CASE
             WHEN c.steam_id IS NULL THEN NULL
             WHEN c.deaths = 0 THEN c.kills
             ELSE ROUND(c.kills / c.deaths, 2)
           END AS server_kd,
           e.rating AS elo_rating,
           CASE
             WHEN e.rating IS NULL THEN NULL
             ELSE GREATEST(1, LEAST(40, FLOOR((e.rating - 750) / 50) + 1))
           END AS elo_level,
           e.games AS elo_games,
           COALESCE(e.last_delta, 0) AS elo_delta,
           (
             SELECT sq.tag FROM squad_members m
             JOIN squads sq ON sq.id = m.squad_id
             WHERE m.steam_id = ids.steam_id AND m.status = 'member' AND sq.status = 'approved'
             ORDER BY m.role = 'leader' DESC, sq.id ASC
             LIMIT 1
           ) AS squad_tag
  `;
}

async function queryBoard(season: string, column: string, q: string, offset: number, limit: number) {
  const from = boardFrom();
  const filter = [season, season, q, `%${q}%`, `%${q}%`];
  const totals = await sql.unsafe<Array<{ n: number }>>(
    `SELECT COUNT(*) AS n ${from}`,
    filter,
  );
  const rows = await sql.unsafe(
    `${boardSelect()}
     ${from}
     ORDER BY ${boardOrder(column)}
     LIMIT ? OFFSET ?`,
    [season, ...filter, limit, offset],
  );
  return {
    total: Number(totals[0]?.n) || 0,
    players: rows as Array<Record<string, unknown>>,
  };
}

async function ratingsBoard(season: string, sort: string, q: string, offset: number, limit: number) {
  const column = SORTS[sort] ?? "";
  if (!/^[a-z_]+$/.test(column) || !BOARD_ORDER[column]) return { players: [], total: 0 };
  const { value } = await boardCache.get(
    `${season}|${column}|${q}|${offset}|${limit}`,
    () => queryBoard(season, column, q, offset, limit),
  );
  return value;
}

async function boardPlace(season: string, sort: string, q: string, steamId: string) {
  const column = SORTS[sort] ?? "";
  if (!/^[a-z_]+$/.test(column) || !BOARD_ORDER[column] || !/^\d{17}$/.test(steamId)) return null;
  const { value } = await orderCache.get(`${season}|${column}|${q}`, async () => {
    const rows = await sql.unsafe<Array<{ steam_id: string }>>(
      `SELECT ids.steam_id ${boardFrom()} ORDER BY ${boardOrder(column)}`,
      [season, season, q, `%${q}%`, `%${q}%`],
    );
    return rows.map((row) => String(row.steam_id));
  });
  const index = value.indexOf(steamId);
  return index >= 0 ? index + 1 : null;
}

function pageLimit(value: unknown, fallback: number, max: number) {
  const number = Math.trunc(Number(value));
  if (!Number.isFinite(number) || number < 1) return fallback;
  return Math.min(max, number);
}

app.get("/api/ratings", async (request, reply) => {
  const query = request.query as Record<string, unknown>;
  const sort = SORTS[text(query.sort, 20)] ? text(query.sort, 20) : "elo";
  const season = text(query.season, 20) || config.season;
  // _ и % в LIKE — маски; для ников вроде V_A_T_N_i_K экранируем, а не выкидываем.
  const q = text(query.q, 40).replace(/[\\%_]/g, (ch) => `\\${ch}`);
  const offset = Math.min(100_000, Math.max(0, Math.trunc(Number(query.offset) || 0)));
  const limit = pageLimit(query.limit, 20, 100);
  const focus = text(query.steam, 20);
  const board = await ratingsBoard(season, sort, q, offset, limit);
  const place = /^\d{17}$/.test(focus) ? await boardPlace(season, sort, q, focus) : null;
  reply.header("cache-control", "public, max-age=15, stale-while-revalidate=60");
  return {
    season,
    sort,
    total: board.total,
    offset,
    limit,
    place,
    hasMore: offset + board.players.length < board.total,
    players: board.players,
  };
});

async function buildPlayer(steamId: string) {
  if (!/^\d{17}$/.test(steamId)) return null;
  const users = await sql<Array<Record<string, unknown>>>`
    SELECT steam_id, persona, avatar, country, cis_opt_in, hide_leaderboard, discord_name, motto, accent, created_at
    FROM users WHERE steam_id = ${steamId}
  `;
  if (!users.length) {
    const seen = await sql<Array<Record<string, unknown>>>`
      SELECT steam_id, persona, avatar, kills, deaths, faction,
             CASE WHEN deaths = 0 THEN kills ELSE ROUND(kills / deaths, 2) END AS kd
      FROM server_combat WHERE steam_id = ${steamId}
    `;
    if (!seen.length) {
      const punishments = await punishmentsFor(steamId);
      if (!punishments.length) return null;
      return {
        user: {
          steam_id: steamId,
          persona: "Игрок",
          avatar: "",
          country: null,
          cis_opt_in: 1,
          hide_leaderboard: 1,
          discord_name: null,
          motto: null,
          accent: null,
        },
        history: [],
        combat: null,
        punishments,
        squad: null,
        sync: null,
      };
    }
    return {
      user: {
        steam_id: steamId,
        persona: seen[0].persona,
        avatar: seen[0].avatar,
        country: null,
        cis_opt_in: 1,
        hide_leaderboard: 0,
        discord_name: null,
        motto: null,
        accent: null,
      },
      history: [],
      combat: await combatCard(steamId),
      punishments: await punishmentsFor(steamId),
      squad: null,
      sync: null,
    };
  }
  const history = await sql`
    SELECT created_at, wardog_level, xp, cash, gold, unlocks, account_value,
           role_assault, role_medic, role_recon, role_support, role_driver, role_pilot, source
    FROM snapshots
    WHERE steam_id = ${steamId} AND season = ${config.season}
    ORDER BY created_at ASC
    LIMIT 60
  `;
  const squads = await sql<Array<{ id: number; name: string; tag: string; role: string; status: string; logo_path: string | null; banner_path: string | null }>>`
    SELECT sq.id, sq.name, sq.tag, sq.logo_path, sq.banner_path, m.role, m.status
    FROM squad_members m
    JOIN squads sq ON sq.id = m.squad_id
    WHERE m.steam_id = ${steamId} AND m.status = 'member' AND sq.status = 'approved'
    LIMIT 1
  `;
  const sync = await sql`SELECT status, expires_at, updated_at FROM sync_sessions WHERE steam_id = ${steamId}`;
  const picture = (file: string | null) => file && /^[a-f0-9]{32}\.(jpg|png|webp)$/.test(file) ? `/api/media/${file}` : "";
  const squad = squads[0];
  return {
    user: users[0],
    history,
    combat: await combatCard(steamId),
    punishments: await punishmentsFor(steamId),
    vip: await vipBadgeOf(steamId),
    squad: squad ? {
      id: squad.id,
      name: squad.name,
      tag: squad.tag,
      role: squad.role,
      logo: picture(squad.logo_path),
      banner: picture(squad.banner_path),
    } : null,
    sync: sync[0] ?? null,
  };
}

function withHistoryPage(payload: Record<string, unknown>, offset: number, limit: number) {
  const combat = payload.combat;
  if (!combat || typeof combat !== "object" || !Array.isArray((combat as { history?: unknown }).history)) return payload;
  const card = combat as { history: unknown[] };
  const start = Math.max(0, offset);
  return {
    ...payload,
    combat: {
      ...card,
      history: card.history.slice(start, start + limit),
      historyTotal: card.history.length,
      historyOffset: start,
    },
  };
}

app.get("/api/players/:steamId/matches", async (request, reply) => {
  const steamId = (request.params as { steamId: string }).steamId;
  if (!/^\d{17}$/.test(steamId)) return notFound(reply);
  const query = request.query as Record<string, unknown>;
  const offset = Math.min(4000, Math.max(0, Math.trunc(Number(query.offset) || 0)));
  const limit = pageLimit(query.limit, HISTORY_PAGE, 50);
  const { value } = await playerCache.get(steamId, () => buildPlayer(steamId));
  if (!value) return notFound(reply);
  const combat = value.combat as { history?: unknown[] } | null;
  const history = Array.isArray(combat?.history) ? combat.history : [];
  const matches = history.slice(offset, offset + limit);
  reply.header("cache-control", "public, max-age=15, stale-while-revalidate=45");
  return { matches, total: history.length, offset, limit, hasMore: offset + matches.length < history.length };
});

app.get("/api/players/:steamId", async (request, reply) => {
  const steamId = (request.params as { steamId: string }).steamId;
  if (!/^\d{17}$/.test(steamId)) return notFound(reply);
  const { value } = await playerCache.get(steamId, () => buildPlayer(steamId));
  if (!value) return notFound(reply);
  const board = await ratingsBoard(config.season, "level", "", 0, 1);
  const place = await boardPlace(config.season, "level", "", steamId);
  reply.header("cache-control", "public, max-age=15, stale-while-revalidate=45");
  return {
    ...withHistoryPage(value, 0, HISTORY_PAGE),
    ladder: { place, of: board.total, sort: "level" },
  };
});

app.post("/api/bot/link", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const steamId = text(body?.steamId, 20);
  const discordId = text(body?.discordId, 32);
  const discordName = text(body?.discordName, 80);
  if (!/^\d{17}$/.test(steamId) || !/^\d{5,32}$/.test(discordId)) {
    return reply.code(400).send({ error: "bad_request" });
  }
  const link = await upsertBotUser(steamId, discordId, discordName);
  if (link.taken) return reply.code(409).send({ error: "discord_taken" });
  const wantPull = body?.pull !== false;
  const pulled = wantPull ? await ensureCareer(steamId) : false;
  const payload = await botPlayerPayload(steamId);
  return { ok: true, pulled, ...payload };
});

/** Принятие заявки в Discord → член сквада FOB на сайте (сразу status=member). */
app.post("/api/bot/clan/join", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const steamId = text(body?.steamId, 20);
  const discordId = text(body?.discordId, 32);
  const discordName = text(body?.discordName, 80);
  if (!/^\d{17}$/.test(steamId)) {
    return reply.code(400).send({ error: "bad_request" });
  }
  if (discordId && /^\d{5,32}$/.test(discordId)) {
    await upsertBotUser(steamId, discordId, discordName);
  } else {
    const known = await sql`SELECT steam_id FROM users WHERE steam_id = ${steamId}`;
    if (!known.length) {
      await upsertBotUser(steamId, "", "");
    }
  }
  const squads = await sql<{ id: number }[]>`
    SELECT id FROM squads
    WHERE status = 'approved' AND UPPER(tag) = 'FOB'
    ORDER BY id ASC
    LIMIT 1
  `;
  if (!squads.length) return reply.code(404).send({ error: "no_fob_squad" });
  const squadId = Number(squads[0].id);
  await sql.begin(async (tx) => {
    await tx`DELETE FROM squad_members WHERE steam_id = ${steamId}`;
    await tx`
      INSERT INTO squad_members (squad_id, steam_id, role, status, joined_at)
      VALUES (${squadId}, ${steamId}, 'member', 'member', NOW(3))
    `;
  });
  await sql`INSERT INTO events (name, steam_id) VALUES ('bot_clan_join', ${steamId})`;
  await queueDiscordNick(steamId, "FOB");
  return { ok: true, squadId, tag: "FOB" };
});

app.get("/api/bot/player/:steamId", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const steamId = (request.params as { steamId: string }).steamId;
  if (!/^\d{17}$/.test(steamId)) return reply.code(400).send({ error: "bad_request" });
  const payload = await botPlayerPayload(steamId);
  if (!payload) return notFound(reply);
  return payload;
});

app.post("/api/bot/refresh/:steamId", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const steamId = (request.params as { steamId: string }).steamId;
  if (!/^\d{17}$/.test(steamId)) return reply.code(400).send({ error: "bad_request" });
  const known = await sql`SELECT steam_id FROM users WHERE steam_id = ${steamId}`;
  if (!known.length) return notFound(reply);
  const pulled = await ensureCareer(steamId);
  const payload = await botPlayerPayload(steamId);
  return { ok: true, pulled, ...payload };
});

function sideList(raw: unknown) {
  if (typeof raw !== "string" || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function cleanStreams(value: unknown) {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const name = text(row.name, 40);
    const url = text(row.url, 200);
    const platform = text(row.platform, 16);
    if (!name || !/^https:\/\/[^\s]+$/i.test(url) || !["twitch", "kick", "youtube"].includes(platform)) return [];
    const viewers = Math.max(0, Math.min(1_000_000, Math.round(Number(row.viewers) || 0)));
    return [{ name, url, platform, viewers, title: text(row.title, 120) }];
  }).slice(0, 12);
}

function cleanVips(value: unknown) {
  if (!Array.isArray(value)) return null;
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const name = text(row.name, 40);
    const kind = text(row.kind, 16);
    const until = text(row.until, 10);
    const steamId = text(row.steamId, 20);
    if (!name || (kind !== "vip" && kind !== "clanvip")) return [];
    if (until && !/^\d{4}-\d{2}-\d{2}$/.test(until)) return [];
    return [{ name, kind, until, steamId: /^\d{17}$/.test(steamId) ? steamId : "" }];
  }).slice(0, 80);
}

/** Ростер VIP приходит от бота (/api/bot/side). Истёкшие даты на сайт не попадают. */
function mergeVips(stored: Array<{ name: string; kind: string; until: string; steamId?: string }>) {
  const today = new Date().toISOString().slice(0, 10);
  const keyOf = (row: { name: string; steamId?: string }) => (row.steamId ? row.steamId : row.name.toLowerCase());
  const merged = new Map<string, { name: string; steamId: string; kind: string; until: string }>();
  for (const row of stored) {
    if (!row.name) continue;
    if (row.until && /^\d{4}-\d{2}-\d{2}$/.test(row.until) && row.until < today) continue;
    merged.set(keyOf(row), {
      name: row.name,
      steamId: row.steamId || "",
      kind: row.kind === "clanvip" ? "clanvip" : "vip",
      until: row.until,
    });
  }
  return [...merged.values()].sort((a, b) => a.name.localeCompare(b.name, "ru"));
}

app.get("/api/side", async () => {
  const rows = await sql`SELECT streams, vips FROM home_side WHERE id = 1`;
  const row = rows[0] as { streams?: string; vips?: string } | undefined;
  return { streams: sideList(row?.streams), vips: mergeVips(sideList(row?.vips)) };
});

// Виджет Discord для главной: у discord.com нет CORS, поэтому читаем здесь и кэшируем на минуту.
let discordCache: { at: number; body: Record<string, unknown> } | null = null;
app.get("/api/discord", async (_request, reply) => {
  if (discordCache && Date.now() - discordCache.at < 60_000) return discordCache.body;
  try {
    const response = await fetch("https://discord.com/api/guilds/1387770606589706312/widget.json", { signal: AbortSignal.timeout(6000) });
    if (!response.ok) throw new Error(String(response.status));
    const data = await response.json() as {
      name?: string;
      instant_invite?: string;
      presence_count?: number;
      channels?: Array<{ name?: string }>;
      members?: Array<{ username?: string; status?: string; avatar_url?: string }>;
    };
    const body = {
      name: String(data.name || "").slice(0, 80),
      invite: /^https:\/\/discord\.(com|gg)\//.test(String(data.instant_invite || "")) ? String(data.instant_invite) : "",
      online: Number(data.presence_count) || (data.members?.length ?? 0),
      channels: (data.channels ?? []).slice(0, 6).map((row) => String(row.name || "").slice(0, 40)).filter(Boolean),
      members: (data.members ?? []).slice(0, 24).map((row) => ({
        name: String(row.username || "").slice(0, 40),
        status: ["online", "idle", "dnd"].includes(String(row.status)) ? String(row.status) : "online",
        avatar: /^https:\/\/cdn\.discordapp\.com\//.test(String(row.avatar_url || "")) ? String(row.avatar_url) : "",
      })),
    };
    discordCache = { at: Date.now(), body };
    return body;
  } catch {
    if (discordCache) return discordCache.body;
    return reply.code(502).send({ error: "discord_unavailable" });
  }
});

app.post("/api/bot/side", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const streams = cleanStreams(body?.streams);
  const vips = cleanVips(body?.vips);
  if (streams === null && vips === null) return reply.code(400).send({ error: "bad_request" });
  if (streams !== null) {
    await sql`UPDATE home_side SET streams = ${JSON.stringify(streams)} WHERE id = 1`;
  }
  if (vips !== null) {
    await sql`UPDATE home_side SET vips = ${JSON.stringify(vips)} WHERE id = 1`;
  }
  return { ok: true, streams: streams?.length ?? null, vips: vips?.length ?? null };
});

app.post("/api/bot/live", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = request.body as { factions?: unknown; players?: unknown; map?: unknown; scoreCap?: unknown } | null;
  const factions = Array.isArray(body?.factions) ? body.factions.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const name = text(row.name, 40);
    if (!name) return [];
    const score = Number(row.score);
    return [{ name, score: Number.isFinite(score) ? Math.round(score) : 0 }];
  }) : [];
  const players = Array.isArray(body?.players) ? body.players.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const steamId = text(row.steamId, 20);
    if (!/^\d{17}$/.test(steamId)) return [];
    return [{
      steamId,
      name: text(row.name, 80),
      kills: Number(row.kills) || 0,
      deaths: Number(row.deaths) || 0,
      faction: text(row.faction, 40),
    }];
  }).slice(0, 200) : [];
  const scoreCap = Number(body?.scoreCap);
  rememberLive(factions, players, {
    map: text(body?.map, 80),
    scoreCap: Number.isFinite(scoreCap) ? scoreCap : undefined,
  });
  const moves = await balanceOffer();
  return { ok: true, players: players.length, moves };
});

app.post("/api/bot/balance/done", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = request.body as { rows?: unknown } | null;
  const rows = Array.isArray(body?.rows) ? body.rows.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const steamId = text(row.steamId, 20);
    if (!/^\d{17}$/.test(steamId)) return [];
    return [{ steamId, ok: row.ok === true }];
  }) : [];
  await balanceDone(rows);
  return { ok: true };
});

app.post("/api/bot/bans", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = request.body as { bans?: unknown } | null;
  if (!body || !Array.isArray(body.bans)) return reply.code(400).send({ error: "bad_request" });
  const bans = bansFromPayload(body.bans).slice(0, 500);
  await rememberBans(bans);
  return { ok: true, bans: bans.length };
});

/** Кто из текущего ростера сидит и может получать очки: Discord привязан и хотя бы раз обновлял стату. */
app.post("/api/bot/seeders", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = request.body as { steamIds?: unknown } | null;
  const ids = Array.isArray(body?.steamIds)
    ? [...new Set(body.steamIds.map((item) => text(item, 20)).filter((id) => /^\d{17}$/.test(id)))].slice(0, 200)
    : [];
  if (!ids.length) return { players: [] };
  const marks = ids.map(() => "?").join(", ");
  const rows = await sql.unsafe<Array<{ steam_id: string; persona: string | null; discord_id: string }>>(
    `SELECT u.steam_id, u.persona, u.discord_id
     FROM users u
     WHERE u.steam_id IN (${marks})
       AND u.discord_id IS NOT NULL AND u.discord_id <> ''
       AND EXISTS (SELECT 1 FROM snapshots s WHERE s.steam_id = u.steam_id LIMIT 1)`,
    ids,
  );
  const order = new Map(ids.map((id, index) => [id, index]));
  rows.sort((a, b) => (order.get(String(a.steam_id)) ?? 0) - (order.get(String(b.steam_id)) ?? 0));
  return {
    players: rows.map((row) => ({
      steamId: String(row.steam_id),
      persona: String(row.persona || row.steam_id),
      discordId: String(row.discord_id),
    })),
  };
});

app.get("/api/bot/feed-samples", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { samples: await feedSamples() };
});

app.get("/api/bot/week", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return weekBoard();
});

app.get("/api/bot/squad-week", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return squadWeekBoard();
});

app.get("/api/bot/elo", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const query = request.query as Record<string, unknown>;
  const discordId = text(query.discordId, 32);
  const { steamProfiles } = await import("./steam.js");
  const top = await sql.unsafe<Array<{
    steam_id: string;
    rating: number;
    games: number;
    wins: number;
    losses: number;
    persona: string | null;
    discord_id: string | null;
  }>>(
    `SELECT e.steam_id, e.rating, e.games, e.wins, e.losses,
            COALESCE(NULLIF(u.persona, ''), NULLIF(c.persona, '')) AS persona,
            u.discord_id
     FROM player_elo e
     LEFT JOIN users u ON u.steam_id = e.steam_id
     LEFT JOIN server_combat c ON c.steam_id = e.steam_id
     ORDER BY e.rating DESC, e.games DESC, e.steam_id ASC
     LIMIT 100`,
  );
  const needSteam = top
    .map((row) => String(row.steam_id))
    .filter((id, index) => {
      const name = String(top[index]?.persona || "").trim();
      return !name || name === id;
    });
  const steamNames = needSteam.length ? await steamProfiles(needSteam) : new Map();
  for (const row of top) {
    const id = String(row.steam_id);
    const have = String(row.persona || "").trim();
    if (have && have !== id) continue;
    const fromSteam = steamNames.get(id)?.persona;
    if (fromSteam) row.persona = fromSteam;
  }
  // Кэшируем ники в users, чтобы следующий раз не ходить в Steam.
  const cacheJobs = [...steamNames.entries()]
    .filter(([, profile]) => Boolean(profile.persona))
    .map(([id, profile]) =>
      sql`
        INSERT INTO users (steam_id, persona, avatar, country, cis_opt_in, hide_leaderboard, last_login_at)
        VALUES (${id}, ${profile.persona}, ${profile.avatar}, ${profile.country}, 1, 0, CURRENT_TIMESTAMP(3))
        ON DUPLICATE KEY UPDATE
          persona = IF(persona IS NULL OR persona = '' OR persona = steam_id, VALUES(persona), persona),
          avatar = COALESCE(avatar, VALUES(avatar)),
          country = COALESCE(country, VALUES(country))
      `.catch(() => null),
    );
  if (cacheJobs.length) await Promise.all(cacheJobs);
  const players = top.map((row, index) => ({
    rank: index + 1,
    steamId: String(row.steam_id),
    persona: String(row.persona || row.steam_id),
    rating: Number(row.rating) || 0,
    level: eloLevel(Number(row.rating) || 0),
    games: Number(row.games) || 0,
    wins: Number(row.wins) || 0,
    losses: Number(row.losses) || 0,
    discordId: row.discord_id ? String(row.discord_id) : "",
  }));
  type EloMe = {
    rank: number;
    steamId: string;
    persona: string;
    rating: number;
    level: number;
    games: number;
    wins: number;
    losses: number;
    inTop: boolean;
  };
  async function eloMeOf(steamId: string): Promise<EloMe | null> {
    if (!/^\d{17}$/.test(steamId)) return null;
    const rows = await sql.unsafe<Array<{
      steam_id: string;
      rating: number;
      games: number;
      wins: number;
      losses: number;
      persona: string | null;
    }>>(
      `SELECT e.steam_id, e.rating, e.games, e.wins, e.losses,
              COALESCE(NULLIF(u.persona, ''), NULLIF(c.persona, '')) AS persona
       FROM player_elo e
       LEFT JOIN users u ON u.steam_id = e.steam_id
       LEFT JOIN server_combat c ON c.steam_id = e.steam_id
       WHERE e.steam_id = ?
       LIMIT 1`,
      [steamId],
    );
    const row = rows[0];
    if (!row) return null;
    const rating = Number(row.rating) || 0;
    const games = Number(row.games) || 0;
    let persona = String(row.persona || "").trim();
    if (!persona || persona === steamId) {
      const got = await steamProfiles([steamId]);
      persona = got.get(steamId)?.persona || steamId;
    }
    const ahead = await sql.unsafe<Array<{ n: number }>>(
      `SELECT COUNT(*) AS n
       FROM player_elo e
       WHERE e.rating > ?
          OR (e.rating = ? AND e.games > ?)
          OR (e.rating = ? AND e.games = ? AND e.steam_id < ?)`,
      [rating, rating, games, rating, games, steamId],
    );
    const rank = Number(ahead[0]?.n || 0) + 1;
    return {
      rank,
      steamId,
      persona: persona || steamId,
      rating,
      level: eloLevel(rating),
      games,
      wins: Number(row.wins) || 0,
      losses: Number(row.losses) || 0,
      inTop: rank <= 100,
    };
  }
  let me: EloMe | null = null;
  const steamIdQ = text(query.steamId, 20);
  if (/^\d{5,32}$/.test(discordId)) {
    const linked = await sql<Array<{ steam_id: string }>>`
      SELECT steam_id FROM users WHERE discord_id = ${discordId} LIMIT 1
    `;
    if (linked[0]?.steam_id) me = await eloMeOf(String(linked[0].steam_id));
  }
  if (!me && /^\d{17}$/.test(steamIdQ)) me = await eloMeOf(steamIdQ);
  return { season: config.season, players, me, total: players.length };
});

app.get("/api/bot/board", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const query = request.query as Record<string, unknown>;
  const sort = SORTS[text(query.sort, 20)] ? text(query.sort, 20) : "elo";
  const column = SORTS[sort];
  const season = text(query.season, 20) || config.season;
  const fobOnly = text(query.fob, 8) === "1" || text(query.fob, 8).toLowerCase() === "true";
  if (!/^[a-z_]+$/.test(column)) return { season, sort, players: [] };
  const eloSort = column === "elo_rating";
  const rows = await sql.unsafe(
    `SELECT u.steam_id, COALESCE(s.season, ?) AS season, s.wardog_level, s.xp, s.account_value, s.cash, s.gold, s.unlocks,
            s.role_assault, s.role_medic, s.role_recon, s.role_support, s.role_driver, s.role_pilot,
            s.created_at, u.persona, u.avatar, u.country, u.discord_id, u.discord_name,
            e.rating AS elo_rating,
            CASE
              WHEN e.rating IS NULL THEN NULL
              ELSE GREATEST(1, LEAST(40, FLOOR((e.rating - 750) / 50) + 1))
            END AS elo_level
     FROM users u
     JOIN (
       SELECT s.*
       FROM snapshots s
       JOIN (
         SELECT steam_id, MAX(created_at) AS created_at
         FROM snapshots
         WHERE season = ?
         GROUP BY steam_id
       ) latest ON latest.steam_id = s.steam_id AND latest.created_at = s.created_at
       WHERE s.season = ?
     ) s ON s.steam_id = u.steam_id
     LEFT JOIN player_elo e ON e.steam_id = u.steam_id
     WHERE u.hide_leaderboard = 0 AND u.cis_opt_in = 1
       AND (
         ? = 0 OR EXISTS (
           SELECT 1 FROM squad_members m
           JOIN squads sq ON sq.id = m.squad_id
           WHERE m.steam_id = u.steam_id AND m.status = 'member'
             AND sq.status = 'approved' AND UPPER(sq.tag) = 'FOB'
         )
       )
     ORDER BY ${eloSort
       ? "e.rating IS NULL, e.rating DESC, e.games DESC"
       : `\`${column}\` IS NULL, \`${column}\` DESC, elo_rating IS NULL, elo_rating DESC`}, xp IS NULL, xp DESC, u.persona ASC
     LIMIT 200`,
    [season, season, season, fobOnly ? 1 : 0],
  );
  return {
    season,
    sort,
    players: rows.map((row, index) => ({
      ...row,
      rank: index + 1,
      primaryClass: primaryClassOf(row),
    })),
  };
});

app.post("/api/bot/import", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const players = Array.isArray(body?.players) ? body.players : [];
  if (!players.length || players.length > 500) return reply.code(400).send({ error: "bad_request" });
  const wantPull = body?.pull !== false;
  const results: Array<{ steamId: string; ok: boolean; pulled: boolean; primaryClass: string | null }> = [];
  for (const item of players) {
    const row = asObject(item);
    const steamId = text(row?.steamId, 20);
    const discordId = text(row?.discordId, 32);
    const discordName = text(row?.discordName, 80);
    if (!/^\d{17}$/.test(steamId)) {
      results.push({ steamId, ok: false, pulled: false, primaryClass: null });
      continue;
    }
    await upsertBotUser(steamId, discordId, discordName);
    const pulled = wantPull ? await ensureCareer(steamId) : false;
    const payload = await botPlayerPayload(steamId);
    results.push({ steamId, ok: true, pulled, primaryClass: payload?.primaryClass ?? null });
  }
  return { ok: true, count: results.length, results };
});

app.post("/api/internal/sync", async (request, reply) => {
  if (!config.syncKey || request.headers["x-sync-key"] !== config.syncKey) return notFound(reply);
  const body = asObject(request.body);
  const steamId = text(body?.steamId, 20);
  if (!body || !/^\d{17}$/.test(steamId)) return reply.code(400).send({ error: "bad_request" });
  const known = await sql`SELECT steam_id FROM users WHERE steam_id = ${steamId}`;
  if (!known.length) return notFound(reply);
  const roles = asObject(body.roles) ?? {};
  const fields = {
    level: whole(body.wardogLevel, 1000),
    xp: whole(body.xp, 50_000_000_000),
    value: whole(body.accountValue, 50_000_000_000),
    cash: whole(body.cash, 50_000_000_000),
    gold: whole(body.gold, 1_000_000),
    unlocks: whole(body.unlocks, 100_000),
    assault: whole(roles.assault, 1000),
    medic: whole(roles.medic, 1000),
    recon: whole(roles.recon, 1000),
    support: whole(roles.support, 1000),
    driver: whole(roles.driver, 1000),
    pilot: whole(roles.pilot, 1000),
  };
  const clean: Record<string, number | null> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (value === undefined) return reply.code(400).send({ error: "bad_request" });
    clean[key] = value;
  }
  const expires = text(body.sessionExpiresAt, 40);
  const parsed = expires ? new Date(expires) : null;
  const expiry = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  await sql`
    INSERT INTO snapshots (
      steam_id, season, wardog_level, xp, account_value, cash, gold, unlocks,
      role_assault, role_medic, role_recon, role_support, role_driver, role_pilot, source
    ) VALUES (
      ${steamId}, ${text(body.season, 20) || config.season}, ${clean.level}, ${clean.xp}, ${clean.value},
      ${clean.cash}, ${clean.gold}, ${clean.unlocks}, ${clean.assault}, ${clean.medic}, ${clean.recon},
      ${clean.support}, ${clean.driver}, ${clean.pilot}, 'helper'
    )
  `;
  const status = expiry && expiry.getTime() > Date.now() ? "active" : "expired";
  await sql`
    INSERT INTO sync_sessions (steam_id, status, expires_at, updated_at)
    VALUES (${steamId}, ${status}, ${expiry}, now())
    ON DUPLICATE KEY UPDATE
      status = VALUES(status), expires_at = VALUES(expires_at), updated_at = NOW()
  `;
  return { ok: true };
});

async function squadPromosPayload() {
  const promos = await listLivePromos();
  return { price: PROMO_PRICE, days: PROMO_DAYS, promos, ads: promos };
}

app.get("/api/squad-promos", async () => squadPromosPayload());
app.get("/api/squad-ads", async () => squadPromosPayload());

app.get("/api/squad-promos/mine", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  return officerPromoDesk(steamId);
});
app.get("/api/squad-ads/mine", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  return officerPromoDesk(steamId);
});

async function buySquadPromoRoute(request: FastifyRequest, reply: FastifyReply) {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body);
  const squadId = Number(body?.squadId);
  if (!Number.isInteger(squadId) || squadId < 1) return reply.code(400).send({ error: "bad_request" });
  const rawImage = typeof body?.image === "string" ? body.image : "";
  const image = rawImage ? imageFile(rawImage) : null;
  if (rawImage && !image) return reply.code(400).send({ error: "image" });
  const result = await buySquadPromo(squadId, steamId, image);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(400).send({ error: result.error });
  await sql`INSERT INTO events (name, steam_id) VALUES ('squad_promo', ${steamId})`;
  return { ok: true, until: result.until, remain: result.remain, image: result.image, price: PROMO_PRICE, days: PROMO_DAYS };
}
app.post("/api/squad-promos", buySquadPromoRoute);
app.post("/api/squad-ads", buySquadPromoRoute);

app.get("/api/media/:file", async (request, reply) => {
  const file = (request.params as { file: string }).file;
  const media = readMedia(file);
  if (!media) return notFound(reply);
  if (await mediaIsLivePromo(file)) {
    reply.header("cache-control", "public, max-age=600");
    reply.header("content-type", media.type);
    return reply.send(media.bytes);
  }
  const rows = await sql<{ status: string; owner_steam_id: string; squad_status: string; banner_path: string | null; logo_path: string | null }[]>`
    SELECT a.status, sq.owner_steam_id, sq.status AS squad_status, sq.banner_path, sq.logo_path
    FROM squad_assets a
    JOIN squads sq ON sq.id = a.squad_id
    WHERE a.path = ${file}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return notFound(reply);
  const live = row.squad_status === "approved" && (row.banner_path === file || row.logo_path === file);
  if (!live) {
    const steamId = steamIdOf(request);
    const owner = steamId !== null && steamId === row.owner_steam_id && row.status === "pending";
    if (!owner && !(row.status === "pending" && await isAdmin(steamId))) return notFound(reply);
    reply.header("cache-control", "private, no-store");
  } else {
    reply.header("cache-control", "public, max-age=3600");
  }
  reply.header("content-type", media.type);
  return reply.send(media.bytes);
});

app.get("/api/squads", async (request) => {
  const steamId = steamIdOf(request);
  const rows = await sql`
    SELECT sq.id, sq.name, sq.tag, sq.closed, sq.status, sq.about, sq.criteria, sq.discord_url, sq.logo_path, u.persona AS owner_name,
           (SELECT CAST(COUNT(*) AS SIGNED) FROM squad_members m WHERE m.squad_id = sq.id AND m.status = 'member') AS members
    FROM squads sq
    JOIN users u ON u.steam_id = sq.owner_steam_id
    WHERE sq.status = 'approved' OR sq.owner_steam_id = ${steamId ?? ""}
    ORDER BY sq.created_at DESC
    LIMIT 100
  `;
  const mine = steamId
    ? await sql`SELECT squad_id, status, role FROM squad_members WHERE steam_id = ${steamId}`
    : [];
  const deskRows = steamId
    ? await sql<{ id: number; name: string; tag: string; status: string; about: string; criteria: string; discord_url: string; closed: boolean; logo_path: string | null; banner_path: string | null }[]>`
      SELECT sq.id, sq.name, sq.tag, sq.status, sq.about, sq.criteria, sq.discord_url, sq.closed, sq.logo_path, sq.banner_path
      FROM squads sq
      JOIN squad_members m ON m.squad_id = sq.id AND m.steam_id = ${steamId} AND m.status = 'member'
      WHERE m.role IN ('leader', 'deputy') OR sq.owner_steam_id = ${steamId}
      LIMIT 1
    `
    : [];
  const desk = deskRows[0] ?? null;
  const pending = desk
    ? await sql<{ kind: string; status: string }[]>`
      SELECT kind, status FROM squad_assets WHERE squad_id = ${desk.id} AND status = 'pending'
    `
    : [];
  return {
    squads: rows.map((row) => ({ ...row, logo: row.logo_path ? `/api/media/${row.logo_path}` : "" })),
    mine,
    desk: desk ? { ...desk, pending } : null,
  };
});

app.post("/api/squads", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body);
  const name = text(body?.name, 32);
  const tag = text(body?.tag, 6).toUpperCase();
  const about = text(body?.about, 700);
  const criteria = text(body?.criteria, 700);
  if (name.length < 3 || !/^[A-Z0-9]{2,5}$/.test(tag) || about.length < 20 || criteria.length < 10) return reply.code(400).send({ error: "bad_request" });
  const existing = await sql`SELECT 1 FROM squad_members WHERE steam_id = ${steamId}`;
  if (existing.length) return reply.code(400).send({ error: "already" });
  const created = await sql<{ id: number }[]>`
    INSERT INTO squads (name, tag, owner_steam_id, about, criteria) VALUES (${name}, ${tag}, ${steamId}, ${about}, ${criteria})
  `;
  await sql`
    INSERT INTO squad_members (squad_id, steam_id, role, status, joined_at)
    VALUES (${created[0].id}, ${steamId}, 'leader', 'member', NOW(3))
  `;
  await sql`INSERT INTO events (name, steam_id) VALUES ('squad_create', ${steamId})`;
  await queueDiscordNick(steamId, tag);
  return { id: created[0].id };
});

app.post("/api/squads/:id/join", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id)) return reply.code(400).send({ error: "bad_request" });
  const squad = await sql`SELECT id, closed, status FROM squads WHERE id = ${id}`;
  if (!squad.length || squad[0].status !== "approved") return notFound(reply);
  if (squad[0].closed) return reply.code(400).send({ error: "closed" });
  try {
    await sql.begin(async (tx) => {
      const seat = await tx<{ squad_id: number; status: string }[]>`
        SELECT squad_id, status FROM squad_members WHERE steam_id = ${steamId} FOR UPDATE
      `;
      const taken = seat.find((row) => row.status === "member");
      if (taken && Number(taken.squad_id) !== id) throw new Error("already");
      if (taken) return;
      if (seat.some((row) => row.status === "pending" && Number(row.squad_id) === id)) return;
      await tx`DELETE FROM squad_members WHERE steam_id = ${steamId}`;
      await tx`
        INSERT INTO squad_members (squad_id, steam_id, role, status)
        VALUES (${id}, ${steamId}, 'member', 'pending')
      `;
    });
  } catch (error) {
    const errno = typeof error === "object" && error && "errno" in error ? Number(error.errno) : 0;
    if (errno === 1062 || (error instanceof Error && error.message === "already")) {
      return reply.code(400).send({ error: "already" });
    }
    throw error;
  }
  return { ok: true };
});

app.post("/api/squads/:id/report", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const id = Number((request.params as { id: string }).id);
  const body = asObject(request.body);
  const target = text(body?.steamId, 20);
  const note = text(body?.note, 400);
  if (!Number.isInteger(id) || !/^\d{17}$/.test(target) || note.length < 10) return reply.code(400).send({ error: "bad_request" });
  if (target === steamId) return reply.code(400).send({ error: "self" });
  const squad = await sql`SELECT id FROM squads WHERE id = ${id} AND status = 'approved'`;
  if (!squad.length) return notFound(reply);
  const member = await sql`
    SELECT 1 FROM squad_members
    WHERE squad_id = ${id} AND steam_id = ${target} AND status = 'member'
  `;
  if (!member.length) return reply.code(400).send({ error: "not_member" });
  const recent = await sql`
    SELECT 1 FROM squad_reports
    WHERE squad_id = ${id} AND target_steam_id = ${target} AND reporter_steam_id = ${steamId}
      AND created_at > NOW(3) - INTERVAL 7 DAY
  `;
  if (recent.length) return reply.code(400).send({ error: "duplicate" });
  await sql`
    INSERT INTO squad_reports (squad_id, target_steam_id, reporter_steam_id, note)
    VALUES (${id}, ${target}, ${steamId}, ${note})
  `;
  await sql`INSERT INTO events (name, steam_id) VALUES ('squad_report', ${steamId})`;
  return { ok: true };
});

app.post("/api/squads/:id/decide", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const body = asObject(request.body);
  const target = text(body?.steamId, 20);
  if (!steamId || !/^\d{17}$/.test(target) || !body) return reply.code(400).send({ error: "bad_request" });
  if (!(await officerOf(id, steamId))) return notFound(reply);
  if (body.accept === true) {
    const member = await sql`SELECT 1 FROM squad_members WHERE steam_id = ${target} AND status = 'member'`;
    if (member.length) return reply.code(400).send({ error: "already" });
    const updated = await sql`
      UPDATE squad_members SET status = 'member', joined_at = NOW(3)
      WHERE squad_id = ${id} AND steam_id = ${target} AND status = 'pending' AND role <> 'leader'
    `;
    if (!updated.length) return reply.code(400).send({ error: "gone" });
    const squad = await sql<Array<{ tag: string }>>`SELECT tag FROM squads WHERE id = ${id}`;
    await queueDiscordNick(target, String(squad[0]?.tag || ""));
  } else {
    const removed = await sql`
      DELETE FROM squad_members
      WHERE squad_id = ${id} AND steam_id = ${target} AND status = 'pending' AND role <> 'leader'
    `;
    if (!removed.length) return reply.code(400).send({ error: "gone" });
  }
  return { ok: true };
});

app.post("/api/squads/:id/remove", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const body = asObject(request.body);
  const target = text(body?.steamId, 20);
  if (!steamId || !/^\d{17}$/.test(target) || target === steamId) return reply.code(400).send({ error: "bad_request" });
  const result = await removeMember(id, steamId, target);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(400).send({ error: result.error });
  return { ok: true };
});

/** Лидер/зам: сразу в состав по SteamID64, vanity, steamcommunity или /p?id=. */
app.post("/api/squads/:id/add", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const body = asObject(request.body);
  const ref = text(body?.ref ?? body?.steamId, 200);
  if (!steamId || !Number.isInteger(id) || !ref) return reply.code(400).send({ error: "bad_request" });
  if (!(await officerOf(id, steamId))) return notFound(reply);
  const target = await resolveSteamRef(ref);
  if (!/^\d{17}$/.test(target)) return reply.code(400).send({ error: "steam" });
  if (target === steamId) return reply.code(400).send({ error: "self" });
  const profile = await steamProfile(target);
  await sql`
    INSERT INTO users (steam_id, persona, avatar, country, cis_opt_in, hide_leaderboard)
    VALUES (${target}, ${profile.persona}, ${profile.avatar}, ${profile.country}, 1, 0)
    ON DUPLICATE KEY UPDATE
      persona = COALESCE(VALUES(persona), persona),
      avatar = COALESCE(VALUES(avatar), avatar),
      country = COALESCE(VALUES(country), country)
  `;
  const result = await addMember(id, steamId, target);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(400).send({ error: result.error });
  await sql`INSERT INTO events (name, steam_id) VALUES ('squad_add', ${steamId})`;
  const stats = await sql`SELECT 1 FROM snapshots WHERE steam_id = ${target} LIMIT 1`;
  return { ok: true, steamId: target, inactive: !stats.length };
});

app.post("/api/squads/:id/profile", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  if (!steamId || !Number.isInteger(id)) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body);
  if (!body) return reply.code(400).send({ error: "bad_request" });
  const name = text(body.name, 32);
  const tag = text(body.tag, 6).toUpperCase();
  const about = text(body.about, 700);
  const criteria = text(body.criteria, 700);
  const discordRaw = text(body.discord, 200);
  const discord = discordRaw ? discordInvite(discordRaw) : "";
  const closed = body.closed === true;
  if (name.length < 3 || !/^[A-Z0-9]{2,5}$/.test(tag) || about.length < 20 || criteria.length < 10 || (discordRaw && !discord)) {
    return reply.code(400).send({ error: "bad_request" });
  }
  if (!(await officerOf(id, steamId))) return notFound(reply);
  await sql`
    UPDATE squads
    SET name = ${name}, tag = ${tag}, about = ${about}, criteria = ${criteria}, discord_url = ${discord}, closed = ${closed}
    WHERE id = ${id}
  `;
  return { ok: true };
});

app.get("/api/squads/:id", async (request, reply) => {
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id)) return notFound(reply);
  const viewer = steamIdOf(request);
  const rows = await sql`
    SELECT sq.id, sq.name, sq.tag, sq.closed, sq.status, sq.about, sq.criteria, sq.discord_url,
           sq.logo_path, sq.banner_path, sq.owner_steam_id, u.persona AS owner_name,
           (SELECT CAST(COUNT(*) AS SIGNED) FROM squad_members m WHERE m.squad_id = sq.id AND m.status = 'member') AS members
    FROM squads sq
    JOIN users u ON u.steam_id = sq.owner_steam_id
    WHERE sq.id = ${id}
  `;
  const squad = rows[0];
  const office = viewer && squad ? await officerOf(id, viewer) : null;
  if (!squad || (squad.status !== "approved" && squad.owner_steam_id !== viewer && !office)) return notFound(reply);
  const members = await sql`
    SELECT m.steam_id, m.role, m.status, m.created_at, m.joined_at,
           u.persona, u.avatar, u.last_login_at, u.discord_id,
           c.seen_at AS server_seen,
           EXISTS(SELECT 1 FROM snapshots s WHERE s.steam_id = m.steam_id LIMIT 1) AS has_stats
    FROM squad_members m
    JOIN users u ON u.steam_id = m.steam_id
    LEFT JOIN server_combat c ON c.steam_id = m.steam_id
    WHERE m.squad_id = ${id} AND (m.status = 'member' OR ${office ? 1 : 0} = 1)
    ORDER BY m.role = 'leader' DESC, m.role = 'deputy' DESC, u.persona
  `;
  const memberCards = members.map((row) => {
    const login = row.last_login_at ? new Date(String(row.last_login_at)).getTime() : 0;
    const seen = row.server_seen ? new Date(String(row.server_seen)).getTime() : 0;
    const lastMs = Math.max(login, seen);
    const joined = row.joined_at || row.created_at;
    const hasStats = Boolean(Number(row.has_stats) || row.has_stats === true || row.has_stats === "1");
    const discordId = String(row.discord_id || "").trim();
    return {
      steam_id: row.steam_id,
      role: row.role,
      status: row.status,
      persona: row.persona,
      avatar: row.avatar,
      joinedAt: joined ? new Date(String(joined)).toISOString() : "",
      lastActiveAt: lastMs > 0 ? new Date(lastMs).toISOString() : "",
      inactive: !hasStats,
      discord: /^\d{5,}$/.test(discordId),
    };
  });
  const seatRows = viewer
    ? await sql<{ squad_id: number; status: string }[]>`
      SELECT squad_id, status FROM squad_members WHERE steam_id = ${viewer} LIMIT 1
    `
    : [];
  const activity = office
    ? await squadActivity(memberCards.filter((member) => member.status === "member").map((member) => String(member.steam_id)))
    : null;
  const promo = await promoOf(id);
  const memberOfThis = seatRows[0]?.status === "member" && Number(seatRows[0].squad_id) === id;
  const purseRows = memberOfThis
    ? await sql<Array<{ coins: number }>>`SELECT coins FROM community WHERE steam_id = ${viewer}`
    : [];
  return {
    squad: {
      ...squad,
      logo: squad.logo_path ? `/api/media/${squad.logo_path}` : "",
      banner: squad.banner_path ? `/api/media/${squad.banner_path}` : "",
    },
    members: memberCards,
    mine: Boolean(office),
    office: office ?? "",
    clan: await clanView(id, office, memberOfThis),
    purse: memberOfThis ? Number(purseRows[0]?.coins) || 0 : null,
    promo: office || promo
      ? {
          price: PROMO_PRICE,
          days: PROMO_DAYS,
          ...(promo ?? { image: "", until: "", remain: "" }),
        }
      : null,
    seat: seatRows[0] ?? null,
    activity,
  };
});

app.post("/api/squads/:id/fund", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const amount = Number(asObject(request.body)?.amount);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  if (!Number.isInteger(id)) return reply.code(400).send({ error: "bad_request" });
  const result = await depositClanPoints(id, steamId, amount);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error === "bad_request") return reply.code(400).send({ error: result.error });
  if (result.error) return reply.code(409).send({ error: result.error });
  return result;
});

app.post("/api/squads/:id/slots", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  if (!steamId || !Number.isInteger(id)) return reply.code(401).send({ error: "steam" });
  const result = await buyClanSlot(id, steamId);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(409).send({ error: result.error });
  return clanView(id, "leader");
});

app.post("/api/squads/:id/slots/:slotId/assign", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const slotId = Number((request.params as { slotId: string }).slotId);
  const target = text(asObject(request.body)?.steamId, 20);
  if (!steamId || !Number.isInteger(id) || !Number.isInteger(slotId)) return reply.code(401).send({ error: "steam" });
  const result = await assignClanSlot(id, steamId, slotId, target);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error === "bad_request") return reply.code(400).send({ error: result.error });
  if (result.error) return reply.code(409).send({ error: result.error });
  return clanView(id, "leader");
});

app.post("/api/squads/:id/slots/:slotId/clear", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const slotId = Number((request.params as { slotId: string }).slotId);
  if (!steamId || !Number.isInteger(id) || !Number.isInteger(slotId)) return reply.code(401).send({ error: "steam" });
  const result = await clearClanSlot(id, steamId, slotId);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(409).send({ error: result.error });
  return clanView(id, "leader");
});

app.post("/api/squads/:id/role", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  const body = asObject(request.body);
  const target = text(body?.steamId, 20);
  if (!steamId || !Number.isInteger(id) || !body) return reply.code(401).send({ error: "steam" });
  const result = await setDeputy(id, steamId, target, body.deputy === true);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(400).send({ error: result.error });
  return { ok: true };
});

app.post("/api/squads/:id/disband", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  if (!steamId || !Number.isInteger(id)) return reply.code(401).send({ error: "steam" });
  const result = await disbandSquad(id, steamId);
  if (result.error === "forbidden") return notFound(reply);
  if (result.error) return reply.code(400).send({ error: result.error });
  return { ok: true };
});

app.post("/api/squads/:id/assets", async (request, reply) => {
  const steamId = steamIdOf(request);
  const id = Number((request.params as { id: string }).id);
  if (!steamId || !Number.isInteger(id)) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body);
  const kind = body?.kind === "banner" ? "banner" : body?.kind === "logo" ? "logo" : "";
  if (!kind || !body) return reply.code(400).send({ error: "bad_request" });
  const invite = kind === "banner" ? discordInvite(text(body.discord, 200)) : "";
  if (kind === "banner" && !invite) return reply.code(400).send({ error: "discord" });
  const image = imageFile(text(body.image, 1_800_000));
  if (!image) return reply.code(400).send({ error: "image" });
  if (!(await officerOf(id, steamId))) return notFound(reply);
  const file = saveMedia(image.bytes, image.ext);
  try {
    await sql.begin(async (tx) => {
      await tx`
        UPDATE squad_assets SET status = 'replaced'
        WHERE squad_id = ${id} AND kind = ${kind} AND status = 'pending'
      `;
      await tx`
        INSERT INTO squad_assets (squad_id, kind, path, discord_url, status)
        VALUES (${id}, ${kind}, ${file}, ${invite}, 'pending')
      `;
    });
  } catch (error) {
    removeMedia(file);
    throw error;
  }
  return { ok: true };
});

app.get("/api/builds", async (request) => {
  const asked = text((request.query as Record<string, unknown>).season, 8);
  const season = asked === "all" ? "" : /^\d{2}$/.test(asked) ? asked : config.season;
  const seasons = await sql<{ season: string }[]>`
    SELECT DISTINCT season FROM builds WHERE NOT hidden ORDER BY season DESC
  `;
  const rows = season
    ? await sql`
      SELECT b.id, b.title, b.summary, b.code, b.season, b.created_at, u.persona, u.steam_id,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_votes v WHERE v.build_id = b.id AND v.useful) AS useful,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_votes v WHERE v.build_id = b.id AND NOT v.useful) AS useless,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_notes n WHERE n.build_id = b.id AND n.kind = 'comment') AS comments,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_notes n WHERE n.build_id = b.id AND n.kind = 'review') AS reviews
      FROM builds b
      JOIN users u ON u.steam_id = b.steam_id
      WHERE NOT b.hidden AND b.season = ${season}
      ORDER BY useful DESC, reviews DESC, b.created_at DESC
      LIMIT 50
    `
    : await sql`
      SELECT b.id, b.title, b.summary, b.code, b.season, b.created_at, u.persona, u.steam_id,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_votes v WHERE v.build_id = b.id AND v.useful) AS useful,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_votes v WHERE v.build_id = b.id AND NOT v.useful) AS useless,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_notes n WHERE n.build_id = b.id AND n.kind = 'comment') AS comments,
        (SELECT CAST(COUNT(*) AS SIGNED) FROM build_notes n WHERE n.build_id = b.id AND n.kind = 'review') AS reviews
      FROM builds b
      JOIN users u ON u.steam_id = b.steam_id
      WHERE NOT b.hidden
      ORDER BY useful DESC, reviews DESC, b.created_at DESC
      LIMIT 50
    `;
  const known = seasons.map((row) => row.season);
  if (!known.includes(config.season)) known.unshift(config.season);
  return { season: season || "all", current: config.season, seasons: known, builds: rows };
});

app.get("/api/builds/:id", async (request, reply) => {
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1) return notFound(reply);
  const [build] = await sql`
    SELECT b.id, b.title, b.summary, b.season, b.code, b.created_at, b.steam_id, u.persona, u.avatar,
      (SELECT CAST(COUNT(*) AS SIGNED) FROM build_votes v WHERE v.build_id = b.id AND v.useful) AS useful,
      (SELECT CAST(COUNT(*) AS SIGNED) FROM build_votes v WHERE v.build_id = b.id AND NOT v.useful) AS useless
    FROM builds b
    JOIN users u ON u.steam_id = b.steam_id
    WHERE b.id = ${id} AND NOT b.hidden
  `;
  if (!build) return notFound(reply);
  const notes = await sql`
    SELECT n.id, n.kind, n.body, n.created_at, u.persona, u.steam_id
    FROM build_notes n
    JOIN users u ON u.steam_id = n.steam_id
    WHERE n.build_id = ${id}
    ORDER BY n.created_at
  `;
  const steamId = steamIdOf(request);
  const [mine] = steamId
    ? await sql<{ useful: boolean }[]>`SELECT useful FROM build_votes WHERE build_id = ${id} AND steam_id = ${steamId}`
    : [];
  return { build, notes, current: config.season, mine: steamId, myVote: mine?.useful ?? null };
});

app.post("/api/builds", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "login" });
  const body = asObject(request.body);
  const title = text(body?.title, 60).replace(/\s+/g, " ");
  const summary = text(body?.summary, 160).replace(/\s+/g, " ");
  const code = loadoutCode(body?.code);
  if (title.length < 3 || !code) return reply.code(400).send({ error: "bad_request" });
  const bucket = hits.get(`build:${steamId}`) ?? { n: 0, at: Date.now() };
  if (Date.now() - bucket.at > 60_000) {
    bucket.n = 0;
    bucket.at = Date.now();
  }
  bucket.n += 1;
  hits.set(`build:${steamId}`, bucket);
  if (bucket.n > 8) return reply.code(429).send({ error: "rate" });
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO builds (steam_id, season, title, summary, code)
    VALUES (${steamId}, ${config.season}, ${title}, ${summary}, ${code})
  `;
  await sql`INSERT INTO events (name, steam_id, path) VALUES ('build_publish', ${steamId}, ${`/b?id=${row?.id ?? ""}`})`;
  return { id: row?.id, season: config.season };
});

app.delete("/api/builds/:id", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "login" });
  const id = Number((request.params as { id: string }).id);
  const rows = await sql`DELETE FROM builds WHERE id = ${id} AND steam_id = ${steamId}`;
  if (!rows.length) return notFound(reply);
  return { ok: true };
});

app.post("/api/builds/:id/vote", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "login" });
  const id = Number((request.params as { id: string }).id);
  const useful = asObject(request.body)?.useful;
  if (typeof useful !== "boolean") return reply.code(400).send({ error: "bad_request" });
  const [build] = await sql<{ steam_id: string }[]>`SELECT steam_id FROM builds WHERE id = ${id} AND NOT hidden`;
  if (!build) return notFound(reply);
  if (build.steam_id === steamId) return reply.code(400).send({ error: "own" });
  await sql`
    INSERT INTO build_votes (build_id, steam_id, useful)
    VALUES (${id}, ${steamId}, ${useful})
    ON DUPLICATE KEY UPDATE useful = VALUES(useful), created_at = NOW()
  `;
  return { ok: true };
});

app.post("/api/builds/:id/notes", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "login" });
  const id = Number((request.params as { id: string }).id);
  const body = asObject(request.body);
  const kind = body?.kind === "review" ? "review" : body?.kind === "comment" ? "comment" : "";
  const note = text(body?.body, kind === "review" ? 1200 : 400).replace(/\s+/g, " ");
  if (!kind || (kind === "review" ? note.length < 20 : note.length < 2)) return reply.code(400).send({ error: "bad_request" });
  const [build] = await sql`SELECT id FROM builds WHERE id = ${id} AND NOT hidden`;
  if (!build) return notFound(reply);
  const bucket = hits.get(`note:${steamId}`) ?? { n: 0, at: Date.now() };
  if (Date.now() - bucket.at > 60_000) {
    bucket.n = 0;
    bucket.at = Date.now();
  }
  bucket.n += 1;
  hits.set(`note:${steamId}`, bucket);
  if (bucket.n > 10) return reply.code(429).send({ error: "rate" });
  await sql`
    INSERT INTO build_notes (build_id, steam_id, kind, body)
    VALUES (${id}, ${steamId}, ${kind}, ${note})
  `;
  return { ok: true };
});

app.get("/api/quests", async (request) => publicQuests(steamIdOf(request)));

app.post("/api/quests/:id/start", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1) return notFound(reply);
  const result = await startQuest(steamId, id);
  if (result.error) {
    return reply.code(409).send({ error: result.error, retryIn: (result as { retryIn?: number }).retryIn ?? 0 });
  }
  return publicQuests(steamId);
});

app.post("/api/quests/:id/claim", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1) return notFound(reply);
  const result = await claimQuest(steamId, id);
  if (result.error) return reply.code(409).send({ error: result.error });
  return publicQuests(steamId);
});

app.post("/api/bot/discord-activity", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const raw = body?.awards;
  if (Array.isArray(raw) && raw.length) {
    const awards = raw.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const discordId = text(row.discordId, 24);
      const kind = text(row.kind, 16) === "voice" ? "voice" : "message";
      if (!/^\d{5,32}$/.test(discordId)) return [];
      return [{ discordId, kind: kind as "message" | "voice" }];
    });
    if (!awards.length) return reply.code(400).send({ error: "bad_request" });
    return { results: await applyDiscordActivityBatch(awards) };
  }
  const discordId = text(body?.discordId, 24);
  const kind = text(body?.kind, 16) === "voice" ? "voice" : "message";
  if (!/^\d{5,32}$/.test(discordId)) return reply.code(400).send({ error: "bad_request" });
  return applyDiscordActivity(discordId, kind);
});

app.get("/api/bot/community", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const discordId = text((request.query as Record<string, unknown>)?.discordId, 24);
  if (!/^\d{5,32}$/.test(discordId)) return reply.code(400).send({ error: "bad_request" });
  const found = await communityByDiscord(discordId);
  if (!found) return reply.code(404).send({ error: "no_link" });
  return found;
});

app.post("/api/bot/server-tag", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const raw = body?.discordIds;
  if (!Array.isArray(raw) || !raw.length) return reply.code(400).send({ error: "bad_request" });
  const discordIds = raw.flatMap((item) => {
    const id = text(item, 24);
    return /^\d{5,32}$/.test(id) ? [id] : [];
  });
  if (!discordIds.length) return reply.code(400).send({ error: "bad_request" });
  return creditServerTag(discordIds);
});

app.post("/api/bot/discord-activity/backfill", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const key = text(body?.key, 80) || "discord-activity-backfill-v1";
  const force = Boolean(body?.force);
  const raw = body?.awards;
  if (!Array.isArray(raw) || !raw.length) return reply.code(400).send({ error: "bad_request" });
  const awards = raw.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const row = item as Record<string, unknown>;
    const discordId = text(row.discordId, 24);
    if (!/^\d{5,32}$/.test(discordId)) return [];
    return [{
      discordId,
      coins: Number(row.coins) || 0,
      xp: Number(row.xp) || 0,
      messages: Number(row.messages) || 0,
      voiceMinutes: Number(row.voiceMinutes) || 0,
    }];
  });
  if (!awards.length) return reply.code(400).send({ error: "bad_request" });
  return backfillDiscordActivity(key, awards, force);
});

app.get("/api/bot/quests", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return botQuestBoard();
});

app.post("/api/bot/quests/:id/start", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const discordId = text(asObject(request.body)?.discordId, 24);
  if (!Number.isInteger(id) || id < 1 || !/^\d{8,20}$/.test(discordId)) return reply.code(400).send({ error: "bad_request" });
  const result = await startQuestByDiscord(discordId, id);
  if (result.error) {
    return reply.code(409).send({ error: result.error, retryIn: (result as { retryIn?: number }).retryIn ?? 0 });
  }
  return { ok: true };
});

app.get("/api/bot/quest-alerts", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return pendingQuestAlerts();
});

app.post("/api/bot/quest-alerts/ack", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const raw = asObject(request.body)?.ids;
  const ids = Array.isArray(raw) ? raw.map((item) => Number(item)) : [];
  return ackQuestAlerts(ids);
});

app.get("/api/admin/quests", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  return adminQuestBoard();
});

app.post("/api/admin/quests", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const input = questInput(asObject(request.body));
  if (!input) return reply.code(400).send({ error: "bad_request" });
  return { ok: true, id: await insertQuest(input) };
});

app.patch("/api/admin/quests/:id", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const input = questInput(asObject(request.body));
  if (!Number.isInteger(id) || id < 1 || !input) return reply.code(400).send({ error: "bad_request" });
  if (!(await saveQuest(id, input))) return notFound(reply);
  return { ok: true };
});

app.delete("/api/admin/quests/:id", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1 || !(await removeQuest(id))) return notFound(reply);
  return { ok: true };
});

type VipRequestRow = {
  id: number;
  steam_id?: string;
  discord_id?: string;
  discord_name?: string;
  persona?: string;
  kind: string;
  squad_tag?: string;
  note?: string;
  status: string;
  ticket_channel?: string;
  detail?: string;
  created_at?: Date | string;
};

function vipRequestCard(row: VipRequestRow) {
  return {
    id: Number(row.id),
    steamId: String(row.steam_id || ""),
    discordId: String(row.discord_id || ""),
    discordName: String(row.discord_name || ""),
    persona: String(row.persona || ""),
    kind: row.kind === "clanvip" ? "clanvip" : "vip",
    squadTag: String(row.squad_tag || ""),
    note: String(row.note || ""),
    status: String(row.status || "pending"),
    ticketChannel: String(row.ticket_channel || ""),
    detail: String(row.detail || ""),
    createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at || ""),
  };
}

/** Заявка на VIP с сайта → бот создаёт тикет в Discord. */
app.post("/api/vip/request", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const body = asObject(request.body) ?? {};
  const kind = body.kind === "clanvip" ? "clanvip" : "vip";
  const note = text(body.note, 300).replace(/[\u0000-\u001F\u007F]/g, " ");
  const users = await sql<VipRequestRow[]>`
    SELECT steam_id, persona, discord_id, discord_name FROM users WHERE steam_id = ${steamId}
  `;
  const user = users[0];
  if (!user) return reply.code(404).send({ error: "not_found" });
  const discordId = String(user.discord_id || "");
  if (!/^\d{5,32}$/.test(discordId)) return reply.code(409).send({ error: "discord" });
  let squadTag = "";
  if (kind === "clanvip") {
    const squad = await sql<Array<{ tag: string }>>`
      SELECT s.tag
      FROM squad_members m
      JOIN squads s ON s.id = m.squad_id AND s.status = 'approved'
      WHERE m.steam_id = ${steamId} AND m.status = 'member'
      LIMIT 1
    `;
    squadTag = String(squad[0]?.tag || "").slice(0, 16);
    if (!squadTag) return reply.code(409).send({ error: "squad" });
  }
  // Не плодим тикеты: открытая заявка того же типа возвращается как есть.
  const open = await sql<VipRequestRow[]>`
    SELECT * FROM vip_requests
    WHERE steam_id = ${steamId} AND kind = ${kind} AND status IN ('pending', 'ticket')
    ORDER BY id DESC LIMIT 1
  `;
  if (open[0]) return { ok: true, duplicate: true, request: vipRequestCard(open[0]) };
  const inserted = await sql`
    INSERT INTO vip_requests (steam_id, discord_id, discord_name, persona, kind, squad_tag, note)
    VALUES (${steamId}, ${discordId}, ${text(user.discord_name, 80)}, ${text(user.persona, 80)}, ${kind}, ${squadTag}, ${note})
  `;
  const id = Number(inserted[0]?.id ?? 0);
  await sql`INSERT INTO events (name, steam_id) VALUES ('vip_request', ${steamId})`;
  const rows = await sql<VipRequestRow[]>`SELECT * FROM vip_requests WHERE id = ${id}`;
  return { ok: true, duplicate: false, request: rows[0] ? vipRequestCard(rows[0]) : null };
});

app.get("/api/vip/request", async (request) => {
  const steamId = steamIdOf(request);
  if (!steamId) return { request: null };
  const rows = await sql<VipRequestRow[]>`
    SELECT * FROM vip_requests WHERE steam_id = ${steamId} ORDER BY id DESC LIMIT 1
  `;
  return { request: rows[0] ? vipRequestCard(rows[0]) : null };
});

app.get("/api/bot/vip-requests", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const rows = await sql<VipRequestRow[]>`
    SELECT * FROM vip_requests WHERE status = 'pending' ORDER BY id LIMIT 10
  `;
  return { requests: rows.map(vipRequestCard) };
});

app.post("/api/bot/vip-requests/ack", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const id = Number(body?.id);
  const status = text(body?.status, 16);
  const channel = text(body?.channelId, 32);
  const detail = text(body?.detail, 80);
  if (!Number.isInteger(id) || id < 1 || !["ticket", "done", "cancel"].includes(status)) {
    return reply.code(400).send({ error: "bad_request" });
  }
  const updated = await sql<{ affected?: number }[]>`
    UPDATE vip_requests
    SET status = ${status},
        ticket_channel = CASE WHEN ${channel} = '' THEN ticket_channel ELSE ${channel} END,
        detail = ${detail}
    WHERE id = ${id} AND status IN ('pending', 'ticket')
  `;
  if (!updated[0]?.affected) return notFound(reply);
  return { ok: true };
});

app.get("/api/shop", async (request) => publicShop(steamIdOf(request)));

app.post("/api/shop/:id", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!steamId) return reply.code(401).send({ error: "steam" });
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1) return notFound(reply);
  const result = await buyProduct(steamId, id);
  if (result.error) return reply.code(409).send({ error: result.error });
  return publicShop(steamId);
});

app.get("/api/admin/balance", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  return balanceBoard();
});

app.patch("/api/admin/balance", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  return { ok: true, settings: await saveBalanceSettings(asObject(request.body)) };
});

app.get("/api/admin/shop", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  return adminShop();
});

app.patch("/api/admin/shop", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const input = settingsInput(asObject(request.body));
  if (!input) return reply.code(400).send({ error: "bad_request" });
  await saveSettings(input);
  return adminShop();
});

app.post("/api/admin/shop", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const input = productInput(asObject(request.body));
  if (!input) return reply.code(400).send({ error: "bad_request" });
  return { ok: true, id: await insertProduct(input) };
});

app.patch("/api/admin/shop/:id", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const input = productInput(asObject(request.body));
  if (!Number.isInteger(id) || id < 1 || !input) return reply.code(400).send({ error: "bad_request" });
  if (!(await saveProduct(id, input))) return notFound(reply);
  return { ok: true };
});

app.delete("/api/admin/shop/:id", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1 || !(await removeProduct(id))) return notFound(reply);
  return { ok: true };
});

app.get("/api/bot/discord-links", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { requests: await pendingDiscordLinks() };
});

app.post("/api/bot/discord-links", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const action = text(body?.action, 16);
  const discordId = text(body?.discordId, 32);
  const steamId = text(body?.steamId, 20);
  if (action === "confirm") {
    const result = await confirmDiscordLink(discordId, text(body?.discordName, 80));
    if (result.ok) {
      await promoteClanGrants(result.steamId, discordId);
      forgetPublicStats(result.steamId);
    }
    return result;
  }
  if (action === "deny") return denyDiscordLink(discordId);
  if (action === "dm") {
    if (!/^\d{17}$/.test(steamId)) return reply.code(400).send({ error: "bad_request" });
    return { ok: await markDiscordDm(steamId, discordId) };
  }
  if (action === "fail") {
    if (!/^\d{17}$/.test(steamId)) return reply.code(400).send({ error: "bad_request" });
    await failDiscordLink(steamId, discordId, text(body?.detail, 40));
    return { ok: true };
  }
  return reply.code(400).send({ error: "bad_request" });
});

app.get("/api/bot/nick-jobs", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { jobs: await pendingNickJobs() };
});

app.post("/api/bot/nick-jobs/ack", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const id = Number(asObject(request.body)?.id);
  if (!Number.isInteger(id) || id < 1 || !(await finishNickJob(id))) return notFound(reply);
  return { ok: true };
});

app.post("/api/bot/nick-jobs/backfill", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { ok: true, ...(await enqueueSquadNickBackfill()) };
});

app.get("/api/bot/clan-slots", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { holders: await activeClanSlotHolders() };
});

app.get("/api/bot/shop-grants", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { grants: await pendingGrants() };
});

app.get("/api/bot/shop-vip-buyers", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { discordIds: await shopVipBuyers() };
});

app.post("/api/bot/shop-grants/ack", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const id = Number(asObject(request.body)?.id);
  if (!Number.isInteger(id) || id < 1 || !(await finishGrant(id))) return notFound(reply);
  return { ok: true };
});

app.get("/api/bot/shop-revokes", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { revokes: await pendingRevokes() };
});

app.post("/api/bot/shop-revokes/ack", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const id = Number(asObject(request.body)?.id);
  if (!Number.isInteger(id) || id < 1 || !(await finishRevoke(id))) return notFound(reply);
  return { ok: true };
});

app.get("/api/bot/game-reserves", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  return { rows: await openReserves() };
});

app.post("/api/bot/game-reserves", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const steamId = text(body?.steamId, 20);
  const until = new Date(text(body?.until, 40));
  if (!/^\d{17}$/.test(steamId) || Number.isNaN(until.getTime())) return reply.code(400).send({ error: "bad_request" });
  const role = text(body?.role, 16);
  await noteTicketReserve({
    steamId,
    persona: text(body?.persona, 80),
    until,
    discordId: text(body?.discordId, 32),
    days: Number(body?.days) || 0,
    tag: text(body?.tag, 16),
    role: role === "pending" || role === "wait" ? role : "",
  });
  return { ok: true };
});

app.post("/api/bot/game-reserves/ack", async (request, reply) => {
  if (!botAuthorized(request)) return notFound(reply);
  const body = asObject(request.body);
  const ids = (raw: unknown) => (Array.isArray(raw) ? raw : [])
    .map((item) => Number(item))
    .filter((id) => Number.isInteger(id) && id > 0)
    .slice(0, 80);
  await ackReserves(ids(body?.live), ids(body?.done));
  return { ok: true };
});

app.get("/api/admin/session", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!(await isAdmin(steamId))) return notFound(reply);
  return { ok: true, steamId };
});

app.post("/api/admin/invites/redeem", async (request, reply) => {
  const steamId = steamIdOf(request);
  const token = text(asObject(request.body)?.token, 80);
  if (!steamId || !token) return notFound(reply);
  const rows = await sql`
    UPDATE admin_invites
    SET used_by = ${steamId}, used_at = now()
    WHERE token = ${token} AND used_at IS NULL AND expires_at > NOW()
  `;
  if (!rows.length) return notFound(reply);
  await sql`INSERT IGNORE INTO admins (steam_id) VALUES (${steamId})`;
  return { ok: true };
});

app.get("/api/admin/overview", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!(await isAdmin(steamId))) return notFound(reply);
  const [live] = await sql<{ count: number }[]>`
    SELECT CAST(COUNT(DISTINCT s.steam_id) AS SIGNED) AS count
    FROM snapshots s
    JOIN users u ON u.steam_id = s.steam_id
    WHERE s.created_at > NOW() - INTERVAL 7 DAY AND u.hide_leaderboard = 0 AND u.cis_opt_in = 1
  `;
  const counts = await sql<{ name: string; count: number }[]>`
    SELECT name, CAST(COUNT(*) AS SIGNED) AS count
    FROM events
    WHERE created_at > NOW() - INTERVAL 7 DAY
    GROUP BY name
  `;
  const days = await sql`
    SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, CAST(COUNT(*) AS SIGNED) AS count
    FROM events
    WHERE name = 'page_view' AND created_at > NOW() - INTERVAL 14 DAY
    GROUP BY day
    ORDER BY day
  `;
  const sources = await sql`
    SELECT COALESCE(utm_source, 'прямой') AS source, CAST(COUNT(*) AS SIGNED) AS count
    FROM events
    WHERE name = 'page_view' AND created_at > NOW() - INTERVAL 7 DAY
    GROUP BY source
    ORDER BY count DESC
    LIMIT 12
  `;
  const searchHits = await sql`
    SELECT utm_source AS engine, utm_campaign AS query, CAST(COUNT(*) AS SIGNED) AS count
    FROM events
    WHERE name = 'search_land' AND utm_campaign IS NOT NULL AND utm_campaign <> ''
      AND created_at > NOW() - INTERVAL 30 DAY
    GROUP BY engine, query
    ORDER BY count DESC
    LIMIT 30
  `;
  const players = await sql`
    SELECT steam_id, persona, country, cis_opt_in, hide_leaderboard, last_login_at
    FROM users
    ORDER BY last_login_at IS NULL, last_login_at DESC
    LIMIT 100
  `;
  const squads = await sql`
    SELECT sq.id, sq.name, sq.tag, sq.closed, sq.status,
           sq.banner_path IS NOT NULL AS has_banner,
           sq.logo_path IS NOT NULL AS has_logo,
           u.persona
    FROM squads sq
    JOIN users u ON u.steam_id = sq.owner_steam_id
    ORDER BY sq.created_at DESC
    LIMIT 40
  `;
  const assets = await sql`
    SELECT a.id, a.kind, a.path, a.discord_url, sq.id AS squad_id, sq.name, sq.tag
    FROM squad_assets a
    JOIN squads sq ON sq.id = a.squad_id
    WHERE a.status = 'pending'
    ORDER BY a.created_at
    LIMIT 40
  `;
  const reports = await sql`
    SELECT r.id, r.note, r.created_at, sq.tag, sq.name,
           target.persona AS target_name, target.steam_id AS target_steam_id,
           reporter.persona AS reporter_name
    FROM squad_reports r
    JOIN squads sq ON sq.id = r.squad_id
    JOIN users target ON target.steam_id = r.target_steam_id
    JOIN users reporter ON reporter.steam_id = r.reporter_steam_id
    WHERE r.status = 'open'
    ORDER BY r.created_at DESC
    LIMIT 40
  `;
  const builds = await sql`
    SELECT b.id, b.title, b.season, b.hidden, u.persona
    FROM builds b
    JOIN users u ON u.steam_id = b.steam_id
    ORDER BY b.created_at DESC
    LIMIT 20
  `;
  const sync = await sql<{ status: string; count: number }[]>`
    SELECT status, CAST(COUNT(*) AS SIGNED) AS count FROM sync_sessions GROUP BY status
  `;
  const guides = await sql`
    SELECT id, rubric, title, body, href, sort_order, hidden
    FROM guides
    ORDER BY sort_order, id
  `;
  const [seasonBoard] = await sql<{ count: number }[]>`
    SELECT CAST(COUNT(DISTINCT steam_id) AS SIGNED) AS count
    FROM snapshots
    WHERE season = ${config.season}
  `;
  const byName = Object.fromEntries(counts.map((row) => [row.name, row.count]));
  return {
    liveCis: live?.count ?? 0,
    views7d: byName.page_view ?? 0,
    discordClicks7d: byName.discord_click ?? 0,
    shares7d: byName.share_build ?? 0,
    published7d: byName.build_publish ?? 0,
    logins7d: byName.login_ok ?? 0,
    squadBannerClicks7d: byName.squad_banner_click ?? 0,
    days,
    sources,
    searchTags: SEARCH_TAGS,
    searchHits,
    players,
    squads,
    assets,
    reports,
    builds,
    guides,
    sync,
    gate: `/g/${config.adminPath}`,
    season: config.season,
    seasonPlayers: seasonBoard?.count ?? 0,
  };
});

app.post("/api/admin/season/reset", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!(await isAdmin(steamId))) return notFound(reply);
  if (text(asObject(request.body)?.confirm, 40) !== "ОБНУЛИТЬ") {
    return reply.code(400).send({ error: "confirm" });
  }
  if (config.season === "02") {
    return reply.code(409).send({ error: "season_locked", season: config.season });
  }
  const removed = await sql<{ affected?: number }[]>`
    DELETE FROM snapshots WHERE season = ${config.season}
  `;
  return { ok: true, season: config.season, removed: removed[0]?.affected ?? 0 };
});

app.post("/api/admin/guides", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const guide = guideFields(asObject(request.body));
  if (!guide) return reply.code(400).send({ error: "bad_request" });
  const sort = guide.sort || Number((await sql<{ n: number }[]>`SELECT CAST(COALESCE(MAX(sort_order), 0) + 1 AS SIGNED) AS n FROM guides`)[0]?.n ?? 1);
  const inserted = await sql`
    INSERT INTO guides (rubric, title, body, href, sort_order, hidden)
    VALUES (${guide.rubric}, ${guide.title}, ${guide.body}, ${guide.href}, ${sort}, ${guide.hidden})
  `;
  return { ok: true, id: Number(inserted[0]?.id ?? 0) };
});

app.patch("/api/admin/guides/:id", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1) return notFound(reply);
  const guide = guideFields(asObject(request.body));
  if (!guide) return reply.code(400).send({ error: "bad_request" });
  await sql`
    UPDATE guides
    SET rubric = ${guide.rubric}, title = ${guide.title}, body = ${guide.body},
        href = ${guide.href}, sort_order = ${guide.sort}, hidden = ${guide.hidden}
    WHERE id = ${id}
  `;
  return { ok: true };
});

app.delete("/api/admin/guides/:id", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id) || id < 1) return notFound(reply);
  await sql`DELETE FROM guides WHERE id = ${id}`;
  return { ok: true };
});

app.post("/api/admin/invites", async (request, reply) => {
  const steamId = steamIdOf(request);
  if (!(await isAdmin(steamId)) || !steamId) return notFound(reply);
  const token = randomBytes(24).toString("hex");
  await sql`
    INSERT INTO admin_invites (token, created_by, expires_at)
    VALUES (${token}, ${steamId}, NOW() + INTERVAL 48 HOUR)
  `;
  return { url: `${config.siteOrigin}/g/${config.adminPath}?invite=${token}` };
});

/** Админ: выдать скваду N свободных VIP-слотов на days дней. Лидер/зам назначают носителей сами. */
app.post("/api/admin/clan-slots", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const body = asObject(request.body);
  const tag = text(body?.tag, 8).toUpperCase();
  const count = Math.round(Number(body?.count));
  const days = Math.round(Number(body?.days));
  let squadId = Math.round(Number(body?.squadId));
  if ((!Number.isInteger(squadId) || squadId < 1) && tag) {
    const found = await sql<{ id: number }[]>`
      SELECT id FROM squads WHERE status = 'approved' AND UPPER(tag) = ${tag} LIMIT 1
    `;
    squadId = Number(found[0]?.id || 0);
  }
  const result = await adminGrantSlots(squadId, count, days);
  if (result.error === "gone") return notFound(reply);
  if (result.error) return reply.code(400).send({ error: result.error });
  return { ok: true, ...result, squadId };
});

app.post("/api/admin/players/:steamId/hide", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const steamId = (request.params as { steamId: string }).steamId;
  const hide = asObject(request.body)?.hide === true;
  if (!/^\d{17}$/.test(steamId)) return notFound(reply);
  // Скрыть = только hide_leaderboard; вернуть в топ — ещё cis_opt_in=1.
  if (hide) {
    await sql`UPDATE users SET hide_leaderboard = 1 WHERE steam_id = ${steamId}`;
  } else {
    await sql`UPDATE users SET hide_leaderboard = 0, cis_opt_in = 1 WHERE steam_id = ${steamId}`;
  }
  return { ok: true };
});

app.post("/api/admin/builds/:id/hide", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const hide = asObject(request.body)?.hide === true;
  await sql`UPDATE builds SET hidden = ${hide} WHERE id = ${id}`;
  return { ok: true };
});

app.post("/api/admin/reports/:id/close", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  if (!Number.isInteger(id)) return notFound(reply);
  await sql`UPDATE squad_reports SET status = 'closed' WHERE id = ${id}`;
  return { ok: true };
});

app.post("/api/admin/squads/:id/close", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  await sql`UPDATE squads SET closed = true WHERE id = ${id}`;
  return { ok: true };
});

app.post("/api/admin/squads/:id/review", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const accept = asObject(request.body)?.accept === true;
  await sql`UPDATE squads SET status = ${accept ? "approved" : "rejected"} WHERE id = ${id}`;
  return { ok: true };
});

app.post("/api/admin/squads/:id/clear", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const kind = asObject(request.body)?.kind === "logo" ? "logo" : "banner";
  if (kind === "logo") await sql`UPDATE squads SET logo_path = NULL WHERE id = ${id}`;
  else await sql`UPDATE squads SET banner_path = NULL, discord_url = '' WHERE id = ${id}`;
  return { ok: true };
});

app.post("/api/admin/assets/:id/review", async (request, reply) => {
  if (!(await isAdmin(steamIdOf(request)))) return notFound(reply);
  const id = Number((request.params as { id: string }).id);
  const accept = asObject(request.body)?.accept === true;
  const rows = await sql<{ squad_id: number; kind: string; path: string; discord_url: string }[]>`
    SELECT squad_id, kind, path, discord_url FROM squad_assets WHERE id = ${id} AND status = 'pending'
  `;
  const asset = rows[0];
  if (!asset) return notFound(reply);
  if (!accept) {
    await sql`UPDATE squad_assets SET status = 'rejected' WHERE id = ${id}`;
    return { ok: true };
  }
  await sql.begin(async (tx) => {
    await tx`UPDATE squad_assets SET status = 'approved' WHERE id = ${id}`;
    if (asset.kind === "logo") {
      await tx`UPDATE squads SET logo_path = ${asset.path} WHERE id = ${asset.squad_id}`;
    } else {
      await tx`
        UPDATE squads SET banner_path = ${asset.path}, discord_url = ${asset.discord_url}
        WHERE id = ${asset.squad_id}
      `;
    }
  });
  return { ok: true };
});

app.post("/api/admin/admins/:steamId/remove", async (request, reply) => {
  const actor = steamIdOf(request);
  if (!(await isAdmin(actor))) return notFound(reply);
  const steamId = (request.params as { steamId: string }).steamId;
  if (steamId === config.ownerSteamId || steamId === actor) return reply.code(400).send({ error: "keep" });
  await sql`DELETE FROM admins WHERE steam_id = ${steamId}`;
  return { ok: true };
});

setInterval(() => {
  sql`UPDATE sync_sessions SET status = 'expired', updated_at = now() WHERE status = 'active' AND expires_at < now()`.catch((error) => {
    app.log.error(error);
  });
}, 60_000).unref();
setInterval(() => {
  refreshCareers().then(() => report("карьера")).catch((error) => report("карьера", error));
  refreshPublicCareers().then(() => report("карьера")).catch((error) => report("карьера", error));
}, 15 * 60 * 1000).unref();

await migrate();
await seedGuides();
await ensureShop();
import("./elo.js")
  .then(({ ensureEloBootstrap }) => ensureEloBootstrap())
  .then((n) => report(n ? `elo пересчёт ${n}` : "elo"))
  .catch((error) => report("elo", error));
dumpDatabase().catch((error) => report("копия базы", error));
setInterval(() => {
  dumpDatabase().then(() => report("копия базы")).catch((error) => report("копия базы", error));
}, 24 * 60 * 60 * 1000);
await app.listen({ port: config.port, host: "0.0.0.0" });
console.log(`FOB API слушает ${config.port}. Модули: игроки, сквады, квесты, рейтинг, сервер, бой, магазин, баланс.`);
const pullCombat = () => ingestCombat().then(() => report("бой")).catch((error) => report("бой", error));
pullCombat();
setInterval(pullCombat, 20_000).unref();
// Полный пересчёт У/С из киллфида — иначе в топе остаются старые цифры RCON, а в профиле уже фид.
const syncCombatBoard = () => reconcileCombat().then(() => report("бой·фид")).catch((error) => report("бой·фид", error));
syncCombatBoard();
setInterval(syncCombatBoard, 5 * 60_000).unref();
const pullMatches = () => reconcileOpenMatches().then((n) => report(n ? `матчи +${n}` : "матчи")).catch((error) => report("матчи", error));
pullMatches();
setInterval(pullMatches, 3 * 60_000).unref();
const pullBans = () => syncBans().then(() => report("баны")).catch((error) => report("баны", error));
pullBans();
setInterval(pullBans, 60_000).unref();
const pullBalance = () => balanceTick().then((line) => { if (line) report(line); }).catch((error) => report("баланс", error));
pullBalance();
// Чаще, чтобы поймать окно после смерти (~100 с) и успеть перевести до респа.
setInterval(pullBalance, 20_000).unref();
refreshPublicCareers().then(() => report("карьера")).catch((error) => report("карьера", error));
