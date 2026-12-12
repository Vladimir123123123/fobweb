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

export const guestRole: BotFunction = {
  id: "guest-role",
  what: "Выдаёт «Гость» при входе и снимает её, когда появляется любая другая роль. Разделители никому не выдаёт.",
  start(client) {
    client.on("guildMemberUpdate", (_before, after) => {
      if (after.guild.id !== config.guildId) return;
      void syncGuest(after);
    });
  },
  async onJoin(member) {
    await syncGuest(member);
  },
  everyMs: 30 * 60_000,
  delayMs: 20_000,
  async tick(client) {
    if (!config.roleGuest) return;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const members = guild ? await guild.members.fetch().catch(() => null) : null;
    if (!members) return;
    for (const member of members.values()) {
      const before = member.roles.cache.has(config.roleGuest);
      await syncGuest(member);
      if (before !== member.roles.cache.has(config.roleGuest)) await sleep(300);
    }
  },
};
