import { sql } from "./db.js";
import { communityRank, LEVEL_CAP, LEVEL_STEP } from "./quests.js";

/** Очки/XP сообщества за Discord-активность. */
export const DISCORD_MESSAGE = { coins: 2, xp: 0.1 } as const;
export const DISCORD_VOICE = { coins: 3, xp: 0.3 } as const;

const XP_CAP = LEVEL_CAP * LEVEL_STEP;

function round2(value: number) {
  return Math.round(value * 100) / 100;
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
