import { Locale, SlashCommandBuilder } from "discord.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";

type QuestCard = { id: number; title: string; body: string; kills: number; xp: number; coins: number };

export const questList: BotFunction = {
  id: "quest-list",
  what: "Команда /quests: список живых квестов.",
  command: new SlashCommandBuilder()
    .setName("quests")
    .setNameLocalization(Locale.Russian, "квесты")
    .setDescription("Живые квесты FOB")
    .setDescriptionLocalization(Locale.Russian, "Живые квесты FOB"),
  async run(interaction) {
    const { status, data } = await site<{ quests?: QuestCard[] }>("GET", "/api/bot/quests");
    if (rejected("quests", status) || status >= 400 || !data) {
      await interaction.editReply("Список квестов сейчас не открывается.");
      return;
    }
    const quests = data.quests ?? [];
    if (!quests.length) {
      await interaction.editReply("Сейчас нет живых квестов.");
      return;
    }
    const lines = quests.slice(0, 20).map((quest) => {
      const reward = [`${quest.kills} убийств`, quest.xp ? `${quest.xp} XP` : "", quest.coins ? `${quest.coins} очк.` : ""]
        .filter(Boolean)
        .join(" · ");
      return `**#${quest.id} ${quest.title}**\n${quest.body}\n${reward}`;
    });
    const more = quests.length > 20 ? `\n\nИ ещё ${quests.length - 20} на сайте.` : "";
    await interaction.editReply(
      [`Живые квесты. Взять: \`/quest номер\`. Награда забирается на сайте.`, "", lines.join("\n\n"), more]
        .join("\n")
        .slice(0, 2000),
    );
  },
};
