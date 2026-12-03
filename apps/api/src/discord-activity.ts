import { sql } from "./db.js";
import { communityRank, LEVEL_CAP, LEVEL_STEP } from "./quests.js";

/** Очки/XP сообщества за Discord-активность. */
export const DISCORD_MESSAGE = { coins: 2, xp: 0.1 } as const;
export const DISCORD_VOICE = { coins: 3, xp: 0.3 } as const;
/** Ежедневный бонус за Discord Server Tag нашего сервера. */
export const SERVER_TAG_COINS = 100;

const XP_CAP = LEVEL_CAP * LEVEL_STEP;

function round2(value: number) {
  return Math.round(value * 100) / 100;
}

function moscowDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export type DiscordActivityKind = "message" | "voice";

export function ratesFor(kind: DiscordActivityKind) {
  return kind === "voice" ? DISCORD_VOICE : DISCORD_MESSAGE;
}

async function steamByDiscord(discordId: string) {
  if (!/^\d{5,32}$/.test(discordId)) return null;
  const rows = await sql<Array<{ steam_id: string }>>`
    SELECT steam_id FROM users WHERE discord_id = ${discordId} LIMIT 1
  `;
  const steamId = String(rows[0]?.steam_id || "");
  return /^\d{17}$/.test(steamId) ? steamId : null;
}

async function creditCommunity(steamId: string, xp: number, coins: number) {
  const addXp = round2(Math.max(0, xp));
  const addCoins = round2(coins);
  if (addXp <= 0 && addCoins === 0) return;
  await sql`
    INSERT INTO community (steam_id, xp, coins)
    VALUES (${steamId}, LEAST(${XP_CAP}, ${addXp}), ${Math.max(0, addCoins)})
    ON DUPLICATE KEY UPDATE
      xp = LEAST(${XP_CAP}, xp + ${addXp}),
      coins = GREATEST(0, coins + ${addCoins})
  `;
}

export async function applyDiscordActivity(discordId: string, kind: DiscordActivityKind) {
  const steamId = await steamByDiscord(discordId);
  if (!steamId) return { ok: false as const, reason: "no_link" as const };
  const rates = ratesFor(kind);
  await creditCommunity(steamId, rates.xp, rates.coins);
  const wallet = await sql<Array<{ xp: number; coins: number }>>`
    SELECT xp, coins FROM community WHERE steam_id = ${steamId}
  `;
  const xp = Number(wallet[0]?.xp) || 0;
  const coins = Number(wallet[0]?.coins) || 0;
  return {
    ok: true as const,
    steamId,
    kind,
    awarded: rates,
    ...communityRank(xp),
    coins: round2(coins),
  };
}

export async function applyDiscordActivityBatch(
  awards: Array<{ discordId: string; kind: DiscordActivityKind }>,
) {
  const results = [];
  for (const row of awards.slice(0, 120)) {
    const kind = row.kind === "voice" ? "voice" : "message";
    const discordId = String(row.discordId || "").trim();
    results.push(await applyDiscordActivity(discordId, kind));
  }
  return results;
}

/** +100 очков раз в московский день, если бот подтвердил тег сообщества. */
export async function creditServerTag(discordIds: string[]) {
  const day = moscowDay();
  const results: Array<Record<string, unknown>> = [];
  let granted = 0;
  let already = 0;
  let skipped = 0;

  const unique = [...new Set(discordIds.map((id) => String(id || "").trim()).filter((id) => /^\d{5,32}$/.test(id)))];
  for (const discordId of unique.slice(0, 500)) {
    const steamId = await steamByDiscord(discordId);
    if (!steamId) {
      skipped += 1;
      results.push({ discordId, ok: false, reason: "no_link" });
      continue;
    }
    const inserted = await sql`
      INSERT IGNORE INTO tag_days (steam_id, day, coins)
      VALUES (${steamId}, ${day}, ${SERVER_TAG_COINS})
    `;
    if (!inserted.length) {
      already += 1;
      results.push({ discordId, steamId, ok: true, already: true, day, coins: SERVER_TAG_COINS });
      continue;
    }
    await creditCommunity(steamId, 0, SERVER_TAG_COINS);
    granted += 1;
    const wallet = await sql<Array<{ coins: number }>>`
      SELECT coins FROM community WHERE steam_id = ${steamId}
    `;
    results.push({
      discordId,
      steamId,
      ok: true,
      already: false,
      day,
      coins: SERVER_TAG_COINS,
      balance: round2(Number(wallet[0]?.coins) || 0),
    });
  }

  return {
    ok: true as const,
    day,
    coins: SERVER_TAG_COINS,
    granted,
    already,
    skipped,
    results,
  };
}

export async function communityByDiscord(discordId: string) {
  const steamId = await steamByDiscord(discordId);
  if (!steamId) return null;
  const rows = await sql<Array<{ xp: number; coins: number; persona: string | null }>>`
    SELECT c.xp, c.coins, u.persona
    FROM community c
    LEFT JOIN users u ON u.steam_id = c.steam_id
    WHERE c.steam_id = ${steamId}
  `;
  const xp = Number(rows[0]?.xp) || 0;
  const coins = Number(rows[0]?.coins) || 0;
  const persona = String(rows[0]?.persona || "");
  return {
    steamId,
    persona,
    coins: round2(coins),
    ...communityRank(xp),
  };
}

export type BackfillAward = {
  discordId: string;
  coins: number;
  xp: number;
  messages?: number;
  voiceMinutes?: number;
};

/** Разовая выдача за прошлую Discord-активность. key — идемпотентность (feed_keys). */
export async function backfillDiscordActivity(key: string, awards: BackfillAward[], force = false) {
  const mark = String(key || "").trim().slice(0, 80);
  if (!mark) return { ok: false as const, error: "bad_key" as const };
  if (!force) {
    const inserted = await sql`INSERT IGNORE INTO feed_keys (name, value) VALUES (${mark}, '1')`;
    if (!inserted.length) return { ok: false as const, error: "already_done" as const, key: mark };
  } else {
    await sql`INSERT INTO feed_keys (name, value) VALUES (${mark}, '1') ON DUPLICATE KEY UPDATE value = '1'`;
  }

  const results: Array<Record<string, unknown>> = [];
  let granted = 0;
  let skipped = 0;
  let coinsTotal = 0;
  let xpTotal = 0;

  for (const row of awards.slice(0, 2000)) {
    const discordId = String(row.discordId || "").trim();
    const coins = round2(Number(row.coins) || 0);
    const xp = round2(Number(row.xp) || 0);
    if (!/^\d{5,32}$/.test(discordId) || (coins <= 0 && xp <= 0)) {
      skipped += 1;
      continue;
    }
    const steamId = await steamByDiscord(discordId);
    if (!steamId) {
      skipped += 1;
      results.push({ discordId, ok: false, reason: "no_link" });
      continue;
    }
    await creditCommunity(steamId, xp, coins);
    granted += 1;
    coinsTotal = round2(coinsTotal + coins);
    xpTotal = round2(xpTotal + xp);
    const wallet = await sql<Array<{ xp: number; coins: number }>>`
      SELECT xp, coins FROM community WHERE steam_id = ${steamId}
    `;
    results.push({
      discordId,
      steamId,
      ok: true,
      awarded: { coins, xp, messages: Number(row.messages) || 0, voiceMinutes: Number(row.voiceMinutes) || 0 },
      ...communityRank(Number(wallet[0]?.xp) || 0),
      coins: round2(Number(wallet[0]?.coins) || 0),
    });
  }

  return {
    ok: true as const,
    key: mark,
    granted,
    skipped,
    coinsTotal,
    xpTotal,
    results,
  };
}
