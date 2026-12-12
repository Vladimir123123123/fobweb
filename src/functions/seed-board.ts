import { Locale, SlashCommandBuilder } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { readServer } from "../lib/game-server.js";
import { readGame } from "../lib/records.js";

function moscowDay(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export const seedBoard: BotFunction = {
  id: "seed-board",
  what: "Команда /seed: онлайн, порог сида и кто сегодня его качает.",
  command: new SlashCommandBuilder()
    .setName("seed")
    .setNameLocalization(Locale.Russian, "сид")
    .setDescription("Сид сервера за сегодня")
    .setDescriptionLocalization(Locale.Russian, "Сид сервера за сегодня"),
  async run(interaction) {
    const [snap, data] = await Promise.all([readServer(), readGame()]);
    const day = moscowDay();
    const top = Object.entries(data.seed)
      .filter(([steamId, row]) => row.day === day && row.coins > 0 && data.players[steamId]?.verified)
      .sort((a, b) => b[1].coins - a[1].coins)
      .slice(0, 10);
    const mineId = data.links[interaction.user.id];
    const mine = mineId ? data.players[mineId] : undefined;
    const mineRow = mineId ? data.seed[mineId] : undefined;
    const lines = [
      snap
        ? `Сейчас на сервере **${snap.online}${snap.max ? `/${snap.max}` : ""}**. Сид идёт, пока меньше **${config.seedBelow}**.`
        : "Сервер сейчас не ответил.",
      `Очки получают прошедшие верификацию с ролью «Сид»: **${config.seedCoins}** в минуту, лимит **${config.seedCap}** в сутки.`,
      mine?.verified && mine.seedRole && mineRow && mineRow.day === day
        ? `Твои очки сида сегодня: **${mineRow.coins}**.`
        : "Свои очки появятся после тикета верификации и роли «Сид».",
      top.length ? "" : "Сегодня очков сида ещё нет.",
      ...top.map(([steamId, row], index) => {
        const name = data.players[steamId]?.name || steamId;
        return `${index + 1}. **${name}** — ${row.coins}`;
      }),
    ];
    await interaction.editReply(lines.filter((line) => line !== undefined).join("\n").slice(0, 2000));
  },
};
