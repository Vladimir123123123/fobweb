import type { ButtonInteraction } from "discord.js";
import type { BotFunction } from "../function.js";
import { logLine } from "../lib/log.js";
import { site } from "../site.js";

async function onLinkButton(interaction: ButtonInteraction) {
  const confirm = interaction.customId === "fob:link:yes";
  await interaction.deferReply();
  const { status, data } = await site<{ ok?: boolean; error?: string }>("POST", "/api/bot/discord-links", {
    action: confirm ? "confirm" : "deny",
    discordId: interaction.user.id,
    discordName: interaction.user.username,
  });
  if (status >= 500) {
    await interaction.editReply("Сайт сейчас не отвечает. Нажмите кнопку ещё раз.");
    return;
  }
  if (!confirm) {
    await interaction.editReply(data?.ok ? "Заявку отклонил." : "Активной заявки уже нет.");
    return;
  }
  if (data?.ok) {
    await interaction.editReply("Discord привязан к Steam. Ник сквада и роли подтянутся сами.");
    await logLine(interaction.client, `Привязан Discord ${interaction.user.username} (${interaction.user.id}).`);
    return;
  }
  const error = data?.error;
  const text =
    error === "taken"
      ? "Этот Discord уже привязан к другому Steam."
      : error === "gone"
        ? "Заявка уже закрыта. Отправьте её с сайта ещё раз."
        : "Привязать не удалось.";
  await interaction.editReply(text);
}

export const linkButton: BotFunction = {
  id: "link-button",
  what: "Кнопки в личке: подтвердить или отклонить привязку Steam.",
  async button(interaction) {
    if (interaction.customId !== "fob:link:yes" && interaction.customId !== "fob:link:no") return false;
    await onLinkButton(interaction);
    return true;
  },
};
