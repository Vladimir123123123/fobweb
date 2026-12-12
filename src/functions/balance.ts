import { Locale, SlashCommandBuilder } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";
import { formatCoins, profileUrl } from "../util.js";

export const balance: BotFunction = {
  id: "balance",
  what: "Команда /points: очки и уровень сообщества.",
  command: new SlashCommandBuilder()
    .setName("points")
    .setNameLocalization(Locale.Russian, "очки")
    .setDescription("Очки и уровень сообщества")
    .setDescriptionLocalization(Locale.Russian, "Очки и уровень сообщества"),
  async run(interaction) {
    const { status, data } = await site<{
      steamId?: string;
      persona?: string;
      coins?: number;
      level?: number;
      into?: number;
      need?: number;
      maxed?: boolean;
    }>("GET", `/api/bot/community?discordId=${interaction.user.id}`);
    if (status === 404) {
      await interaction.editReply("Discord ещё не привязан. На сайте в профиле укажите свой Discord ID — бот напишет в личку.");
      return;
    }
    if (rejected("points", status) || status >= 400 || !data?.steamId) {
      await interaction.editReply("Очки сейчас не прочитались.");
      return;
    }
    const level = data.maxed ? `Уровень ${data.level} · максимум` : `Уровень ${data.level} · ${data.into}/${data.need} XP`;
    await interaction.editReply(
      [`**${data.persona || "Steam"}**`, level, `Очки: ${formatCoins(data.coins ?? 0)}`, profileUrl(config.siteOrigin, data.steamId)].join("\n"),
    );
  },
};
