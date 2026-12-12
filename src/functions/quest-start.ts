import { Locale, SlashCommandBuilder } from "discord.js";
import type { BotFunction } from "../function.js";
import { site } from "../site.js";
import { formatWait } from "../util.js";

export const questStart: BotFunction = {
  id: "quest-start",
  what: "Команда /quest: взять квест по номеру.",
  command: new SlashCommandBuilder()
    .setName("quest")
    .setNameLocalization(Locale.Russian, "квест")
    .setDescription("Начать квест по номеру")
    .setDescriptionLocalization(Locale.Russian, "Начать квест по номеру")
    .addIntegerOption((option) =>
      option
        .setName("id")
        .setNameLocalization(Locale.Russian, "номер")
        .setDescription("Номер из /quests")
        .setDescriptionLocalization(Locale.Russian, "Номер из списка квестов")
        .setRequired(true)
        .setMinValue(1),
    ),
  async run(interaction) {
    const questId = interaction.options.getInteger("id", true);
    const { status, data } = await site<{ ok?: boolean; error?: string; retryIn?: number }>(
      "POST",
      `/api/bot/quests/${questId}/start`,
      { discordId: interaction.user.id },
    );
    if (status >= 500 || !data) {
      await interaction.editReply("Сайт не ответил. Попробуйте ещё раз.");
      return;
    }
    if (data.ok || data.error === "") {
      await interaction.editReply(`Квест #${questId} запущен. Прогресс считается на сайте.`);
      return;
    }
    const retry = data.retryIn ? ` Снова можно через ${formatWait(data.retryIn)}.` : "";
    const text: Record<string, string> = {
      link: "Сначала привяжите Discord на сайте: в профиле укажите свой Discord ID, бот пришлёт подтверждение в личку.",
      closed: "Этот квест закрыт.",
      ready: "Квест уже выполнен. Заберите награду на сайте.",
      cooldown: `Квест на перезарядке.${retry}`,
      wait: "Квест ещё не выполнен.",
      done: "Награда по этому квесту уже получена.",
    };
    await interaction.editReply(text[data.error || ""] || "Квест сейчас не берётся.");
  },
};
