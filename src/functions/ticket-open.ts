import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionFlagsBits,
  type Guild,
  type TextChannel,
} from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { rejected, site } from "../site.js";
import { profileUrl, sleep } from "../util.js";

type VipRequest = {
  id: number;
  steamId: string;
  discordId: string;
  persona: string;
  kind: string;
  squadTag: string;
  note: string;
};

let warned = false;

async function openTicket(guild: Guild, row: VipRequest) {
  const kind = row.kind === "clanvip" ? "Клановый VIP" : "VIP";
  const name = `vip-${row.id}`;
  const existing = guild.channels.cache.find((channel) => channel.name === name && channel.parentId === config.ticketCategoryId);
  let channel = existing && existing.isTextBased() ? (existing as TextChannel) : null;
  if (!channel) {
    try {
      channel = await guild.channels.create({
        name,
        type: ChannelType.GuildText,
        parent: config.ticketCategoryId,
        topic: `${kind} · ${row.persona} · ${row.steamId}`.slice(0, 100),
        permissionOverwrites: [
          { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
          {
            id: config.ticketStaffRoleId,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
          },
          {
            id: row.discordId,
            allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
          },
        ],
      });
    } catch (error) {
      console.error(`[tickets] ${error instanceof Error ? error.message : error}`);
      return;
    }
  }
  const lines = [
    `<@${row.discordId}> <@&${config.ticketStaffRoleId}>`,
    `**${kind}** · заявка #${row.id}`,
    `Steam: **${row.persona}**`,
    `Профиль: ${profileUrl(config.siteOrigin, row.steamId)}`,
    row.squadTag ? `Сквад: ${row.squadTag}` : "",
    row.note ? `Комментарий: ${row.note}` : "",
  ].filter(Boolean);
  const buttons = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`fob:vip:done:${row.id}`).setLabel("Выполнено").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`fob:vip:cancel:${row.id}`).setLabel("Отклонить").setStyle(ButtonStyle.Secondary),
  );
  await channel.send({ content: lines.join("\n").slice(0, 1800), components: [buttons] });
  const ack = await site("POST", "/api/bot/vip-requests/ack", {
    id: row.id,
    status: "ticket",
    channelId: channel.id,
  });
  if (ack.status >= 400) console.error(`[tickets] сайт не засчитал тикет #${row.id} (${ack.status})`);
}

export const ticketOpen: BotFunction = {
  id: "ticket-open",
  what: "Заявка VIP с сайта открывает отдельный канал.",
  everyMs: 30_000,
  delayMs: 6_000,
  async tick(client) {
    if (!config.ticketCategoryId || !config.ticketStaffRoleId) {
      if (!warned) {
        warned = true;
        console.error("[tickets] задайте TICKET_CATEGORY_ID и TICKET_STAFF_ROLE_ID, иначе заявки VIP остаются на сайте");
      }
      return;
    }
    const { status, data } = await site<{ requests?: VipRequest[] }>("GET", "/api/bot/vip-requests");
    if (rejected("tickets", status) || status >= 400) return;
    const guild = await client.guilds.fetch(config.guildId);
    for (const row of data?.requests ?? []) {
      await openTicket(guild, row);
      await sleep(500);
    }
  },
};
