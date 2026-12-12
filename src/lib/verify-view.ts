import { ActionRowBuilder, ButtonBuilder, ButtonStyle } from "discord.js";
import { config } from "../config.js";
import type { VerifyTicket } from "./records.js";

export function ticketText(ticket: VerifyTicket) {
  const steam = ticket.steamId
    ? `Steam: **${ticket.persona || ticket.steamId}** \`${ticket.steamId}\``
    : "Напиши сюда SteamID64 (17 цифр) или ссылку на профиль Steam.";
  const seed = ticket.seed
    ? `Роль сида: **да**. ${config.seedCoins} очка в минуту, лимит ${config.seedCap} в сутки.`
    : "Роль сида: нет. Кнопка ниже включает её.";
  return [
    `<@${ticket.discordId}> <@&${config.ticketStaffRoleId}>`,
    "Верификация для топа ELO и начисления сида.",
    steam,
    seed,
    "Персонал подтверждает привязку. После этого в личку приходит привязка, и прошлые матчи подтягиваются в рейтинг.",
  ].join("\n");
}

export function ticketButtons(seed: boolean) {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("fob:verify:seed")
      .setLabel(seed ? "Роль сида: да" : "Хочу роль сида")
      .setStyle(seed ? ButtonStyle.Success : ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("fob:verify:done").setLabel("Подтвердить").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("fob:verify:cancel").setLabel("Отклонить").setStyle(ButtonStyle.Secondary),
  );
}
