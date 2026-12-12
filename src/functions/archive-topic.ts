import { Locale, SlashCommandBuilder } from "discord.js";
import type { BotFunction } from "../function.js";
import { archiveChannel } from "../lib/archive.js";
import { isStaff } from "../lib/staff.js";

export const archiveTopic: BotFunction = {
  id: "archive-topic",
  what: "Команда /archive: персонал копирует текущий канал или топик в форум «архив».",
  command: new SlashCommandBuilder()
    .setName("archive")
    .setNameLocalization(Locale.Russian, "архив")
    .setDescription("Архивировать этот канал в форум")
    .setDescriptionLocalization(Locale.Russian, "Архивировать этот канал в форум"),
  async run(interaction) {
    if (!isStaff(interaction)) {
      await interaction.editReply("В архив отправляет роль персонала.");
      return;
    }
    const channel = interaction.channel;
    if (!channel || !channel.isTextBased() || channel.isDMBased()) {
      await interaction.editReply("Эту комнату архивировать нельзя.");
      return;
    }
    const title = `Топик · ${"name" in channel && channel.name ? channel.name : interaction.user.username}`;
    const result = await archiveChannel(interaction.client, channel, title, "топик");
    if (result === "exists") await interaction.editReply("Этот канал уже лежит в форуме архива.");
    else if (!result) await interaction.editReply("Форум «архив» ещё не готов.");
    else await interaction.editReply(`Топик сохранён: ${result}`);
  },
};
