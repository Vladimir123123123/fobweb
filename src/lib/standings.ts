import { config } from "../config.js";
import { eloLevel } from "./elo-math.js";
import type { ServerSnapshot } from "./game-server.js";
import type { GameData } from "./records.js";

function moscowDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function clanTag(name: string) {
  return name.match(/\[([A-Za-z0-9]{2,8})\]/)?.[1]?.toUpperCase() || "";
}

export function eloChannelText(data: GameData) {
  const top = Object.entries(data.players)
    .filter(([, player]) => player.verified && player.games > 0)
    .sort((a, b) => b[1].rating - a[1].rating || b[1].games - a[1].games)
    .slice(0, 15);
  const lines = [
    top.length ? "Топ ELO. В списке только прошедшие верификацию." : "В топе пока пусто. Рейтинг появляется после тикета верификации и сыгранных матчей.",
    ...top.map(([, player], index) => {
      const delta = player.lastDelta > 0 ? ` +${player.lastDelta}` : player.lastDelta < 0 ? ` ${player.lastDelta}` : "";
      return `${index + 1}. **${player.name}** — ${player.rating} · ур. ${eloLevel(player.rating)} · ${player.wins}W/${player.losses}L${delta}`;
    }),
    "",
    "Своё место: /elo",
  ];
  return lines.join("\n");
}

export function seedChannelText(snap: ServerSnapshot | null, data: GameData) {
  const day = moscowDay();
  const top = Object.entries(data.seed)
    .filter(([steamId, row]) => row.day === day && row.coins > 0 && data.players[steamId]?.verified)
    .sort((a, b) => b[1].coins - a[1].coins)
    .slice(0, 15);
  const lines = [
    snap
      ? `Сейчас на сервере **${snap.online}${snap.max ? `/${snap.max}` : ""}**. Сид идёт, пока меньше **${config.seedBelow}**.`
      : "Сервер сейчас не ответил.",
    `Очки после верификации и с ролью «Сид»: **${config.seedCoins}** в минуту, лимит **${config.seedCap}** в сутки.`,
    top.length ? "" : "Сегодня очков сида ещё нет.",
    ...top.map(([steamId, row], index) => `${index + 1}. **${data.players[steamId]?.name || steamId}** — ${row.coins}`),
    "",
    "Свои очки: /seed",
  ];
  return lines.join("\n");
}

export function clanChannelText(snap: ServerSnapshot | null) {
  if (!snap) return "Сервер сейчас не ответил. Список кланов появится, когда он ответит.";
  const head = `Онлайн **${snap.online}${snap.max ? `/${snap.max}` : ""}**.`;
  if (!snap.players.length) return `${head}\nСписок игроков не пришёл, количество по кланам посчитать нельзя.`;
  const groups = new Map<string, number>();
  let loose = 0;
  for (const player of snap.players) {
    const tag = clanTag(player.name);
    if (!tag) {
      loose += 1;
      continue;
    }
    groups.set(tag, (groups.get(tag) ?? 0) + 1);
  }
  const ranked = [...groups.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const shown = ranked.slice(0, 25);
  const lines = [
    `${head} Кланов на сервере: **${ranked.length}**.`,
    shown.length ? "" : "Клановых тегов в никах сейчас нет.",
    ...shown.map(([tag, count], index) => `${index + 1}. **[${tag}]** — ${count}`),
  ];
  if (ranked.length > shown.length) lines.push(`Ещё кланов: ${ranked.length - shown.length}.`);
  if (loose) lines.push(`Без клана: ${loose}.`);
  return lines.join("\n");
}
