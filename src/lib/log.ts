import type { Client } from "discord.js";
import { config } from "../config.js";

export async function logLine(client: Client, text: string) {
  if (!config.logChannelId) return;
  const guild = await client.guilds.fetch(config.guildId).catch(() => null);
  const channel = guild ? await guild.channels.fetch(config.logChannelId).catch(() => null) : null;
  if (channel?.isTextBased() && !channel.isDMBased()) {
    await channel.send({ content: text.slice(0, 1800) }).catch(() => undefined);
  }
}
