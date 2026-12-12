import { Locale, SlashCommandBuilder } from "discord.js";
import type { BotFunction } from "../function.js";
import { eloLevel } from "../lib/elo-math.js";
import { readGame } from "../lib/records.js";

export const eloBoard: BotFunction = {
  id: "elo-board",
  what: "Команда /elo: внутренний рейтинг. Без аргумента показывает топ и свою строку.",
  command: new SlashCommandBuilder()
    .setName("elo")
    .setNameLocalization(Locale.Russian, "рейтинг")
    .setDescription("Внутренний ELO сервера")
    .setDescriptionLocalization(Locale.Russian, "Внутренний ELO сервера"),
  async run(interaction) {
    const data = await readGame();
    const top = Object.entries(data.players)
      .filter(([, player]) => player.verified && player.games > 0)
      .sort((a, b) => b[1].rating - a[1].rating || b[1].games - a[1].games)
      .slice(0, 10);
    const steamId = data.links[interaction.user.id] || "";
    const mine = steamId ? data.players[steamId] : undefined;
    const ranked = Object.values(data.players).filter((player) => player.verified && player.games > 0);
    const place = mine?.verified ? ranked.filter((player) => player.rating > mine.rating).length + 1 : 0;
    const lines = [
      top.length ? "Топ ELO. В списке только прошедшие верификацию." : "В топе пока пусто. Рейтинг появляется после тикета верификации и сыгранных матчей.",
      ...top.map(([id, player], index) => {
        const delta = player.lastDelta > 0 ? ` +${player.lastDelta}` : player.lastDelta < 0 ? ` ${player.lastDelta}` : "";
        return `${index + 1}. **${player.name}** — ${player.rating} · ур. ${eloLevel(player.rating)} · ${player.wins}W/${player.losses}L${delta}`;
      }),
    ];
    if (mine?.verified && data.catchups[steamId] && !mine.games) {
      lines.push("", "Привязка есть. Прошлые матчи подтягиваются в рейтинг.");
    } else if (mine?.verified && mine.games) {
      lines.push("", `Ты **${place}** место: ${mine.rating}, уровень ${eloLevel(mine.rating)}, ${mine.wins}W/${mine.losses}L.`);
    } else {
      lines.push("", "Место в топе открывается тикетом в канале «✅・верификация»: туда нужно вписать Steam ID или ссылку на профиль.");
    }
    await interaction.editReply(lines.join("\n").slice(0, 2000));
  },
};
