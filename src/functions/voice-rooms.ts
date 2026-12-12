import {
  ChannelType,
  OverwriteType,
  PermissionFlagsBits,
  type GuildBasedChannel,
  type GuildMember,
  type VoiceBasedChannel,
  type VoiceState,
} from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { sleep } from "../util.js";

const prefix = "комната・";
const opening = new Set<string>();
const arrived = new Map<string, string[]>();

const hostAllow = {
  ViewChannel: true,
  Connect: true,
  Speak: true,
  Stream: true,
  ManageChannels: true,
  MoveMembers: true,
  MuteMembers: true,
  DeafenMembers: true,
} as const;

function isHub(channel: VoiceBasedChannel) {
  if (config.voiceHubId && channel.id === config.voiceHubId) return true;
  return channel.name === "🔊・Создать канал" || channel.name === "Создать канал" || channel.name === "🔊・Создать комнату" || channel.name === "Создать комнату";
}

function roomName(displayName: string) {
  const clean = displayName.replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return `${prefix}${clean || "комната"}`;
}

function isHost(channel: VoiceBasedChannel, userId: string) {
  return channel.permissionOverwrites.cache.get(userId)?.allow.has(PermissionFlagsBits.ManageChannels) === true;
}

function isPrivateRoom(channel: GuildBasedChannel | VoiceBasedChannel | null): channel is VoiceBasedChannel {
  if (!channel?.isVoiceBased()) return false;
  if (isHub(channel)) return false;
  if (channel.name === "🎧・Лобби" || channel.name === "Лобби") return false;
  return channel.permissionOverwrites.cache.some(
    (overwrite) => overwrite.type === OverwriteType.Member && overwrite.allow.has(PermissionFlagsBits.ManageChannels),
  );
}

function remember(channelId: string, userId: string) {
  const list = arrived.get(channelId) ?? [];
  if (!list.includes(userId)) list.push(userId);
  arrived.set(channelId, list);
}

function forget(channelId: string, userId: string) {
  const list = (arrived.get(channelId) ?? []).filter((id) => id !== userId);
  arrived.set(channelId, list);
  return list;
}

function people(channel: VoiceBasedChannel) {
  return [...channel.members.values()].filter((member) => !member.user.bot);
}

function nextHost(channel: VoiceBasedChannel, preferred: string[]) {
  const present = people(channel);
  for (const id of preferred) {
    const member = present.find((item) => item.id === id);
    if (member) return member;
  }
  return present[0] ?? null;
}

function ownedRoom(state: VoiceState) {
  const parentId = state.channel?.parentId ?? config.voiceCategoryId;
  if (!parentId) return null;
  return (
    state.guild.channels.cache.find((channel) => channel.isVoiceBased() && channel.parentId === parentId && isHost(channel, state.id)) ?? null
  );
}

async function openRoom(state: VoiceState) {
  const hub = state.channel;
  const member = state.member;
  if (!hub || !member || member.user.bot || !hub.parentId) return;
  if (opening.has(member.id)) return;
  opening.add(member.id);
  try {
    const owned = ownedRoom(state);
    if (owned?.isVoiceBased()) {
      remember(owned.id, member.id);
      await member.voice.setChannel(owned).catch(() => undefined);
      return;
    }
    const channel = await state.guild.channels.create({
      name: roomName(member.displayName),
      type: ChannelType.GuildVoice,
      parent: hub.parentId,
      permissionOverwrites: [
        {
          id: member.id,
          allow: [
            PermissionFlagsBits.ViewChannel,
            PermissionFlagsBits.Connect,
            PermissionFlagsBits.Speak,
            PermissionFlagsBits.Stream,
            PermissionFlagsBits.ManageChannels,
            PermissionFlagsBits.MoveMembers,
            PermissionFlagsBits.MuteMembers,
            PermissionFlagsBits.DeafenMembers,
          ],
        },
      ],
      reason: "Личная голосовая комната",
    });
    remember(channel.id, member.id);
    const moved = await member.voice.setChannel(channel).then(() => true).catch(() => false);
    if (!moved) {
      arrived.delete(channel.id);
      await channel.delete("Не удалось перенести в комнату").catch(() => undefined);
    }
  } finally {
    opening.delete(member.id);
  }
}

async function passHost(channel: VoiceBasedChannel, member: GuildMember) {
  await channel.permissionOverwrites.edit(member.id, hostAllow, { reason: "Смена хоста голосовой" }).catch(() => undefined);
  if (channel.name.startsWith(prefix)) await channel.setName(roomName(member.displayName), "Смена хоста голосовой").catch(() => undefined);
}

async function left(state: VoiceState) {
  const channel = state.channel;
  if (!isPrivateRoom(channel)) return;
  const wasHost = isHost(channel, state.id);
  const preferred = forget(channel.id, state.id);
  await sleep(1500);
  const fresh = await state.guild.channels.fetch(channel.id).catch(() => null);
  if (!fresh?.isVoiceBased()) return;
  const staying = people(fresh);
  if (staying.length === 0) {
    arrived.delete(fresh.id);
    await fresh.delete("Пустая голосовая комната").catch(() => undefined);
    return;
  }
  if (!wasHost || staying.some((member) => isHost(fresh, member.id))) return;
  const next = nextHost(fresh, preferred);
  if (next) await passHost(fresh, next);
  await fresh.permissionOverwrites.delete(state.id, "Хост вышел из голосовой").catch(() => undefined);
}

export const voiceRooms: BotFunction = {
  id: "voice-rooms",
  what: "Вход в «🔊・Создать канал» открывает голосовую с управлением. Когда создатель выходит, хост переходит к тому, кто зашёл следом. Пустая комната удаляется.",
  start(client) {
    client.on("voiceStateUpdate", (before, after) => {
      if (after.guild.id !== config.guildId) return;
      if (before.channelId && before.channelId !== after.channelId) {
        void left(before).catch((error: unknown) => {
          console.error(`[voice-rooms] ${error instanceof Error ? error.message : error}`);
        });
      }
      if (after.channel && after.channelId !== before.channelId && isPrivateRoom(after.channel) && after.member && !after.member.user.bot) {
        remember(after.channel.id, after.id);
      }
      if (!after.channel || after.channelId === before.channelId || !isHub(after.channel)) return;
      void openRoom(after).catch((error: unknown) => {
        console.error(`[voice-rooms] ${error instanceof Error ? error.message : error}`);
      });
    });
  },
  everyMs: 60_000,
  delayMs: 25_000,
  async tick(client) {
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    if (!guild) return;
    const parentId = config.voiceCategoryId;
    const stale = guild.channels.cache.filter(
      (channel): channel is VoiceBasedChannel => isPrivateRoom(channel) && people(channel).length === 0 && (!parentId || channel.parentId === parentId),
    );
    for (const channel of stale.values()) {
      arrived.delete(channel.id);
      await channel.delete("Пустая голосовая комната").catch(() => undefined);
      await sleep(400);
    }
  },
};
