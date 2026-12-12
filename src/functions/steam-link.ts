import { Locale, SlashCommandBuilder } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";

export const steamLink: BotFunction = {
  id: "steam-link",
  what: "Команда /steam объясняет, что привязка открывается тикетом верификации.",
  command: new SlashCommandBuilder()
    .setName("steam")
    .setNameLocalization(Locale.Russian, "стим")
    .setDescription("Как привязать Steam")
    .setDescriptionLocalization(Locale.Russian, "Как привязать Steam"),
  async run(interaction) {
    const where = config.verifyChannelId ? `<#${config.verifyChannelId}>` : "канале «✅・верификация»";
    await interaction.editReply(
      `Привязка Steam открывается тикетом в ${where}. Нажми кнопку и впиши SteamID64 или ссылку на профиль. После подтверждения персоналом придёт привязка, и прошлые матчи подтянутся в рейтинг.`,
    );
  },
};
