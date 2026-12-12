import type { Client } from "discord.js";
import { config } from "../config.js";
import { changeGame, readGame } from "./records.js";

/** Одно сообщение бота в канале: при изменении текста правится, новое не плодится. */
export async function publishBoard(client: Client, channelId: string, key: string, content: string) {
  if (!channelId) return;
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(channelId).catch(() => null) : null;
  if (!channel?.isTextBased() || channel.isDMBased()) return;
  const text = content.trim().slice(0, 1900);
  const data = await readGame();
  const messageId = data.boards[key] || "";
  if (messageId) {
    const message = await channel.messages.fetch(messageId).catch(() => null);
    if (message) {
      if (message.content !== text) await message.edit({ content: text, allowedMentions: { parse: [] } });
      return;
    }
  }
  const sent = await channel.send({ content: text, allowedMentions: { parse: [] } });
  await changeGame((draft) => {
    draft.boards[key] = sent.id;
  });
}
