import type { GuildMember } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { memberShowsFob } from "../lib/fob.js";
import { sleep } from "../util.js";

async function syncFob(member: GuildMember) {
  if (member.user.bot || !config.roleFob || member.guild.id !== config.guildId) return;
  const has = member.roles.cache.has(config.roleFob);
  const wanted = memberShowsFob(member);
  if (wanted && !has) await member.roles.add(config.roleFob, "Приписка [FOB]").catch(() => undefined);
  else if (!wanted && has) await member.roles.remove(config.roleFob, "Нет приписки [FOB]").catch(() => undefined);
}

export const fobRole: BotFunction = {
  id: "fob-role",
  what: "Выдаёт роль «FOB» тем, у кого в нике есть приписка [FOB], и снимает её, когда приписки нет.",
  start(client) {
    client.on("guildMemberUpdate", (_before, after) => {
      if (after.guild.id !== config.guildId) return;
      void syncFob(after);
    });
  },
  async onJoin(member) {
    await syncFob(member);
  },
  everyMs: 10 * 60_000,
  delayMs: 3_000,
  async tick(client) {
    if (!config.roleFob) return;
    const guild = await client.guilds.fetch(config.guildId).catch(() => null);
    const members = guild ? await guild.members.fetch().catch(() => null) : null;
    if (!members) return;
    for (const member of members.values()) {
      const before = member.roles.cache.has(config.roleFob);
      await syncFob(member);
      if (before !== member.roles.cache.has(config.roleFob)) await sleep(300);
    }
  },
};
