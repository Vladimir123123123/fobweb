import type { GuildMember } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { sleep } from "../util.js";

function ignored(member: GuildMember) {
  return new Set(
    [member.guild.roles.everyone.id, config.roleGuest, config.roleSeparatorTop, config.roleSeparatorBottom].filter(Boolean),
  );
}

function hasOtherRole(member: GuildMember) {
  const skip = ignored(member);
  return member.roles.cache.some((role) => !skip.has(role.id));
}

async function syncGuest(member: GuildMember) {
  if (member.user.bot || !config.roleGuest || member.guild.id !== config.guildId) return;
  const guest = config.roleGuest;
  if (hasOtherRole(member)) {
    if (member.roles.cache.has(guest)) await member.roles.remove(guest, "Есть другая роль").catch(() => undefined);
    return;
  }
  if (!member.roles.cache.has(guest)) await member.roles.add(guest, "Вход на сервер").catch(() => undefined);
}

function needsLine(member: GuildMember, separatorId: string) {
  const separator = member.guild.roles.cache.get(separatorId);
  if (!separator) return false;
  const skip = new Set(
    [member.guild.roles.everyone.id, config.roleSeparatorTop, config.roleSeparatorBottom].filter(Boolean),
  );
  let above = false;
  let below = false;
  for (const role of member.roles.cache.values()) {
    if (skip.has(role.id)) continue;
    if (role.position > separator.position) above = true;
    else if (role.position < separator.position) below = true;
  }
  return above && below;
}

async function syncSeparators(member: GuildMember) {
  if (member.user.bot || member.guild.id !== config.guildId) return;
  for (const id of [config.roleSeparatorTop, config.roleSeparatorBottom]) {
    if (!id) continue;
    const needed = needsLine(member, id);
    const has = member.roles.cache.has(id);
    if (needed && !has) await member.roles.add(id, "Линия между ролями").catch(() => undefined);
    else if (!needed && has) await member.roles.remove(id, "Линия между ролями не нужна").catch(() => undefined);
  }
}

async function syncMember(member: GuildMember) {
  await syncGuest(member);
  await syncSeparators(member);
}

export const guestRole: BotFunction = {
  id: "guest-role",
  what: "Выдаёт «Гость» при входе и снимает её, когда появляется любая другая роль. Линию «-----------------------------» выдаёт только тому, у кого есть роли и выше, и ниже неё.",
  start(client) {
    client.on("guildMemberUpdate", (_before, after) => {
      if (after.guild.id !== config.guildId) return;
      void syncMember(after);
    });
  },
  async onJoin(member) {
    await syncMember(member);
  },
  everyMs: 30 * 60_000,
  delayMs: 20_000,
  async tick(client) {
    if (!config.roleGuest) return;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const members = guild ? await guild.members.fetch().catch(() => null) : null;
    if (!members) return;
    for (const member of members.values()) {
      const before = member.roles.cache.map((role) => role.id).sort().join();
      await syncMember(member);
      const after = member.roles.cache.map((role) => role.id).sort().join();
      if (before !== after) await sleep(300);
    }
  },
};
