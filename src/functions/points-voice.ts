import { ChannelType, type VoiceState } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { pushAward } from "../lib/awards.js";

const gap = 60_000;
const last = new Map<string, number>();

function noteVoice(state: VoiceState) {
  const member = state.member;
  if (!member || member.user.bot || state.guild.id !== config.guildId) return;
  const channel = state.channel;
  if (!channel || (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice)) return;
  if (state.guild.afkChannelId && channel.id === state.guild.afkChannelId) return;
  if (channel.members.filter((item) => !item.user.bot).size < 2) return;
  const now = Date.now();
  if (now - (last.get(member.id) ?? 0) < gap) return;
  last.set(member.id, now);
  pushAward({ discordId: member.id, kind: "voice" });
}

export const pointsVoice: BotFunction = {
  id: "points-voice",
  what: "Очки за минуту в голосе, если в канале есть ещё один человек. AFK не считается.",
  everyMs: 15_000,
  delayMs: 11_000,
  start(client) {
    client.on("voiceStateUpdate", (_before, after) => noteVoice(after));
  },
  async tick(client) {
    const guild = client.guilds.cache.get(config.guildId) ?? (await client.guilds.fetch(config.guildId));
    guild.channels.cache.forEach((channel) => {
      if (channel.type !== ChannelType.GuildVoice && channel.type !== ChannelType.GuildStageVoice) return;
      for (const [, member] of channel.members) noteVoice(member.voice);
    });
  },
};
