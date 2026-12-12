import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  type TextChannel,
} from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { changeGame, readGame, type JoinTicket } from "../lib/records.js";
import { hasRole } from "../lib/staff.js";

function panelText() {
  const rules = config.clanRulesChannelId ? `<#${config.clanRulesChannelId}>` : "«📋・правила-клана»";
  const charter = config.charterChannelId ? `<#${config.charterChannelId}>` : "«устав»";
  return [
    "Вступление в клан.",
    `Сначала прочитай ${rules} и ${charter}.`,
    "Потом открой тикет и напиши, кто ты и зачем вступаешь.",
    "Персонал принимает заявку и выдаёт роль «Состав».",
  ].join("\n");
}

function ticketText(ticket: JoinTicket) {
  return [
    `<@${ticket.discordId}> <@&${config.ticketStaffRoleId}>`,
    "Заявка на вступление в клан.",
    "Напиши, кто ты и почему хочешь в состав.",
    "Персонал нажимает «Принять» или «Отклонить».",
  ].join("\n");
}

function ticketButtons() {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId("fob:join:done").setLabel("Принять").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("fob:join:cancel").setLabel("Отклонить").setStyle(ButtonStyle.Secondary),
  );
}

export const joinPanel: BotFunction = {
  id: "join-panel",
  what: "Кнопка в канале «вступление» открывает тикет заявки в клан.",
  everyMs: 10 * 60_000,
  delayMs: 8_000,
  async tick(client) {
    if (!config.joinChannelId) return;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const channel = guild ? await guild.channels.fetch(config.joinChannelId).catch(() => null) : null;
    if (!channel?.isTextBased() || channel.isDMBased()) return;
    const data = await readGame();
    if (data.joinPanelId) {
      const existing = await channel.messages.fetch(data.joinPanelId).catch(() => null);
      if (existing) return;
    }
    const button = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("fob:join:open").setLabel("Подать заявку").setStyle(ButtonStyle.Primary),
    );
    const message = await channel.send({ content: panelText(), components: [button] });
    await changeGame((draft) => {
      draft.joinPanelId = message.id;
    });
  },
  async button(interaction) {
    if (interaction.customId !== "fob:join:open") return false;
    if (!interaction.guild || interaction.guild.id !== config.guildId || !config.ticketCategoryId || !config.ticketStaffRoleId) {
      await interaction.reply({ content: "Канал вступления ещё готовится.", flags: 64 });
      return true;
    }
    if (hasRole(interaction.member, config.roleRoster)) {
      await interaction.reply({ content: "Ты уже в составе клана.", flags: 64 });
      return true;
    }
    await interaction.deferReply({ flags: 64 });
    const data = await readGame();
    const open = Object.values(data.joins).find((ticket) => ticket.discordId === interaction.user.id);
    if (open) {
      const room = await interaction.guild.channels.fetch(open.channelId).catch(() => null);
      if (room) {
        await interaction.editReply(`Заявка уже открыта: <#${room.id}>`);
        return true;
      }
    }
    let channel: TextChannel;
    try {
      channel = await interaction.guild.channels.create({
        name: `j-${interaction.user.id.slice(-8)}`,
        type: ChannelType.GuildText,
        parent: config.ticketCategoryId,
        topic: `Вступление ${interaction.user.username}`.slice(0, 100),
        permissionOverwrites: [
          { id: interaction.guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          {
            id: config.ticketStaffRoleId,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
          },
          {
            id: interaction.user.id,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
          },
        ],
      });
    } catch (error) {
      console.error(`[join] ${error instanceof Error ? error.message : error}`);
      await interaction.editReply("Тикет не создался. Проверьте, что роль бота выше роли персонала и есть право управлять каналами.");
      return true;
    }
    const ticket: JoinTicket = {
      channelId: channel.id,
      messageId: "",
      discordId: interaction.user.id,
      name: interaction.user.username,
    };
    const message = await channel.send({ content: ticketText(ticket), components: [ticketButtons()] });
    ticket.messageId = message.id;
    await changeGame((draft) => {
      for (const [id, row] of Object.entries(draft.joins)) {
        if (row.discordId === interaction.user.id) delete draft.joins[id];
      }
      draft.joins[channel.id] = ticket;
    });
    await interaction.editReply(`Тикет: <#${channel.id}>. Напиши там, кто ты и зачем вступаешь.`);
    return true;
  },
};
