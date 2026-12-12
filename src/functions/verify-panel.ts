import { ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType, PermissionFlagsBits, type TextChannel } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { changeGame, readGame, type VerifyTicket } from "../lib/records.js";
import { ticketButtons, ticketText } from "../lib/verify-view.js";

function panelText() {
  return [
    "Верификация для топа ELO и сида.",
    "Нажми кнопку и в тикете напиши SteamID64 или ссылку на профиль Steam.",
    "После подтверждения персоналом в личку придёт привязка, и прошлые матчи подтянутся в рейтинг.",
    `Роль «Сид» выбирается в том же тикете: ${config.seedCoins} очка в минуту, лимит ${config.seedCap} в сутки. Начисление начинается после верификации.`,
  ].join("\n");
}

export const verifyPanel: BotFunction = {
  id: "verify-panel",
  what: "Кнопка в канале «верификация» открывает тикет, куда человек вписывает Steam.",
  everyMs: 10 * 60_000,
  delayMs: 5_000,
  async tick(client) {
    if (!config.verifyChannelId) return;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const channel = guild ? await guild.channels.fetch(config.verifyChannelId).catch(() => null) : null;
    if (!channel?.isTextBased() || channel.isDMBased()) return;
    const data = await readGame();
    if (data.panelId) {
      const existing = await channel.messages.fetch(data.panelId).catch(() => null);
      if (existing) return;
    }
    const button = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder().setCustomId("fob:verify:open").setLabel("Открыть верификацию").setStyle(ButtonStyle.Primary),
    );
    const message = await channel.send({ content: panelText(), components: [button] });
    await changeGame((draft) => {
      draft.panelId = message.id;
    });
  },
  async button(interaction) {
    if (interaction.customId !== "fob:verify:open") return false;
    if (!interaction.guild || interaction.guild.id !== config.guildId || !config.ticketCategoryId || !config.ticketStaffRoleId) {
      await interaction.reply({ content: "Канал верификации ещё готовится.", flags: 64 });
      return true;
    }
    await interaction.deferReply({ flags: 64 });
    const data = await readGame();
    const open = Object.values(data.tickets).find((ticket) => ticket.discordId === interaction.user.id);
    if (open) {
      const room = await interaction.guild.channels.fetch(open.channelId).catch(() => null);
      if (room) {
        await interaction.editReply(`Тикет уже открыт: <#${room.id}>`);
        return true;
      }
    }
    const name = `v-${interaction.user.id.slice(-8)}`;
    let channel: TextChannel;
    try {
      channel = await interaction.guild.channels.create({
        name,
        type: ChannelType.GuildText,
        parent: config.ticketCategoryId,
        topic: `Верификация ${interaction.user.username}`.slice(0, 100),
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
      console.error(`[verify] ${error instanceof Error ? error.message : error}`);
      await interaction.editReply("Тикет не создался. Проверьте, что роль бота выше роли персонала и есть право управлять каналами.");
      return true;
    }
    const ticket: VerifyTicket = {
      channelId: channel.id,
      messageId: "",
      discordId: interaction.user.id,
      steamId: "",
      persona: "",
      seed: false,
    };
    const message = await channel.send({ content: ticketText(ticket), components: [ticketButtons(false)] });
    ticket.messageId = message.id;
    await changeGame((draft) => {
      for (const [id, row] of Object.entries(draft.tickets)) {
        if (row.discordId === interaction.user.id) delete draft.tickets[id];
      }
      draft.tickets[channel.id] = ticket;
    });
    await interaction.editReply(`Тикет: <#${channel.id}>. Напиши там SteamID64 или ссылку на профиль.`);
    return true;
  },
};
