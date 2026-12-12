import type { Message } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { pushAward } from "../lib/awards.js";

const gap = 45_000;
const last = new Map<string, number>();

function noteMessage(message: Message) {
  if (!message.guild || message.guild.id !== config.guildId) return;
  if (message.author.bot || message.system || message.webhookId) return;
  if (!message.content && message.attachments.size === 0 && message.stickers.size === 0) return;
  if (config.ticketCategoryId && "parentId" in message.channel && message.channel.parentId === config.ticketCategoryId) return;
  const now = Date.now();
  if (now - (last.get(message.author.id) ?? 0) < gap) return;
  last.set(message.author.id, now);
  pushAward({ discordId: message.author.id, kind: "message" });
}

export const pointsMessage: BotFunction = {
  id: "points-message",
  what: "Очки за сообщение на сервере, не чаще раза в 45 секунд. Тикеты не считаются.",
  start(client) {
    client.on("messageCreate", (message) => noteMessage(message));
  },
};
