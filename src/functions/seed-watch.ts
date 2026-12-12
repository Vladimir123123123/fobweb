import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { readServer } from "../lib/game-server.js";
import { changeGame, readGame, withPlayer, type SeedDay } from "../lib/records.js";
import { report } from "../util.js";

const warned = { roster: false, server: false };

function moscowDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function payout(unpaidSeconds: number, rate: number, already: number, cap: number) {
  if (rate < 1 || cap < 1) return { coins: 0, seconds: 0 };
  const minutes = Math.floor(Math.max(0, unpaidSeconds) / 60);
  const room = Math.floor(Math.max(0, cap - already) / rate);
  const give = Math.min(minutes, room);
  return { coins: give * rate, seconds: give * 60 };
}

function touch(row: SeedDay | undefined, day: string, now: number, addSeconds: number): SeedDay {
  if (!row || row.day !== day) return { day, seconds: addSeconds, paidSeconds: 0, coins: 0, lastSeen: now };
  return { ...row, seconds: row.seconds + addSeconds, lastSeen: now };
}

export const seedWatch: BotFunction = {
  id: "seed-watch",
  what: "Пока на сервере меньше порога, верифицированные игроки с ролью «Сид» получают очки сида.",
  everyMs: 60_000,
  delayMs: 25_000,
  async tick(client) {
    const snap = await readServer();
    if (!snap) {
      if (!warned.server) {
        warned.server = true;
        report("seed", "нет GAME_SERVER_HOST или сервер не ответил, сид не считается");
      }
      return;
    }
    if (snap.online < 1 || snap.online >= config.seedBelow) return;
    if (!snap.players.length) {
      if (!warned.roster && snap.source === "browser") {
        warned.roster = true;
        report("seed", "браузер серверов не отдаёт Steam ID. Для сида нужен GAME_SERVER_RCON_PASSWORD");
      }
      return;
    }
    const day = moscowDay();
    const now = Date.now();
    const known = await readGame();
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const seeding = new Map<string, boolean>();
    for (const player of snap.players) {
      const row = known.players[player.steamId];
      const linked = Object.entries(known.links).find(([, id]) => id === player.steamId)?.[0] || "";
      const discordId = row?.discordId || linked;
      if (!row?.verified || !discordId || !config.roleSeed || !guild) {
        seeding.set(player.steamId, false);
        continue;
      }
      const member = await guild.members.fetch(discordId).catch(() => null);
      seeding.set(player.steamId, member ? member.roles.cache.has(config.roleSeed) : row.seedRole);
    }
    await changeGame((data) => {
      for (const player of snap.players) {
        const previousPlayer = data.players[player.steamId];
        const linked = Object.entries(data.links).find(([, id]) => id === player.steamId)?.[0] || "";
        const discordId = previousPlayer?.discordId || linked;
        const seedRole = seeding.get(player.steamId) === true;
        data.players[player.steamId] = withPlayer(previousPlayer, {
          name: player.name,
          discordId,
          lastSeen: now,
          seedRole,
        });
        if (!previousPlayer?.verified || !seedRole) continue;
        const previous = data.seed[player.steamId];
        const gap = previous && previous.day === day ? Math.min(90, Math.max(1, Math.round((now - previous.lastSeen) / 1000))) : 20;
        const next = touch(previous, day, now, gap);
        const earned = payout(next.seconds - next.paidSeconds, config.seedCoins, next.coins, config.seedCap);
        next.paidSeconds += earned.seconds;
        next.coins += earned.coins;
        data.seed[player.steamId] = next;
      }
    });
  },
};
