import type { ButtonInteraction } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { archiveChannel } from "../lib/archive.js";
import { site } from "../site.js";

function staff(interaction: ButtonInteraction) {
  if (!interaction.guild || interaction.guild.id !== config.guildId) return false;
  if (!config.ticketStaffRoleId) return false;
  const member = interaction.member;
  if (!member || !("roles" in member)) return false;
  const roles = member.roles;
  const list = "cache" in roles ? roles.cache : null;
  return Boolean(list?.has(config.ticketStaffRoleId));
}

export const ticketClose: BotFunction = {
  id: "ticket-close",
  what: "Кнопки тикета: персонал отмечает заявку выполненной или отклоняет её.",
  async button(interaction) {
    if (!interaction.customId.startsWith("fob:vip:")) return false;
    if (!staff(interaction)) {
      await interaction.reply({ content: "Закрывает тикет роль персонала.", flags: 64 });
      return true;
    }
    const [, , action, rawId] = interaction.customId.split(":");
    const id = Number(rawId);
    if (!Number.isInteger(id) || (action !== "done" && action !== "cancel")) {
      await interaction.reply({ content: "Кнопка устарела.", flags: 64 });
      return true;
    }
    await interaction.deferUpdate();
    const status = action === "done" ? "done" : "cancel";
    const { status: http } = await site("POST", "/api/bot/vip-requests/ack", {
      id,
      status,
      channelId: interaction.channelId,
      detail: status,
    });
    if (http >= 400) {
      await interaction.followUp({ content: "Сайт не закрыл заявку. Нажмите ещё раз.", flags: 64 });
      return true;
    }
    const label = status === "done" ? "Заявка выполнена." : "Заявка отклонена.";
    await interaction.message.edit({ content: `${interaction.message.content}\n\n${label}`, components: [] }).catch(() => undefined);
    const room = interaction.channel;
    if (room?.isSendable()) await room.send(label).catch(() => undefined);
    if (room && room.isTextBased() && !room.isDMBased()) {
      await archiveChannel(interaction.client, room, `VIP #${id} · ${label}`, "тикет").catch(() => undefined);
    }
    if (room && !room.isDMBased()) {
      setTimeout(() => {
        room.delete("Тикет закрыт и сдан в архив").catch(() => undefined);
      }, 15_000);
    }
    return true;
  },
};
