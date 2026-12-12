import { DiscordAPIError, type Guild, type GuildMember, type Role } from "discord.js";
import { report, sleep } from "../util.js";

const missingRole = new Set<string>();

export function needRole(name: string, id: string) {
  if (id) return false;
  if (!missingRole.has(name)) {
    missingRole.add(name);
    console.error(`[roles] в .env не задано ${name}, эту роль бот не трогает`);
  }
  return true;
}

export function untilFrom(until: string, days: number) {
  const parsed = until ? new Date(until) : null;
  if (parsed && !Number.isNaN(parsed.getTime())) return parsed.toISOString();
  return new Date(Date.now() + Math.max(1, days || 1) * 86_400_000).toISOString();
}

export function liveIds(map: Record<string, string>, now = Date.now()) {
  const ids = new Set<string>();
  for (const [id, until] of Object.entries(map)) {
    const time = new Date(until).getTime();
    if (Number.isFinite(time) && time > now) ids.add(id);
  }
  return ids;
}

export async function addRole(member: GuildMember, roleId: string, reason = "Покупка на сайте FOB") {
  if (member.roles.cache.has(roleId)) return true;
  const role = member.guild.roles.cache.get(roleId) ?? (await member.guild.roles.fetch(roleId).catch(() => null));
  if (!role) return false;
  try {
    await member.roles.add(role as Role, reason);
    return true;
  } catch (error) {
    if (error instanceof DiscordAPIError && error.code === 50013) {
      report("roles", `нет права выдать роль ${role.name}. Поднимите роль бота выше неё.`);
      return false;
    }
    console.error(`[roles] ${member.id}: ${error instanceof Error ? error.message : error}`);
    return false;
  }
}

export async function syncRole(guild: Guild, roleId: string, wanted: Set<string>, reason: string) {
  const role = await guild.roles.fetch(roleId).catch(() => null);
  if (!role) {
    report("roles", `роль ${roleId} не найдена`);
    return;
  }
  let roster;
  try {
    roster = await guild.members.fetch();
  } catch (error) {
    report("roles", error);
    return;
  }
  for (const id of wanted) {
    const member = roster.get(id);
    if (!member || member.roles.cache.has(role.id)) continue;
    await addRole(member, role.id, reason);
    await sleep(200);
  }
  for (const [id, member] of role.members) {
    if (wanted.has(id) || member.id === guild.ownerId) continue;
    await member.roles.remove(role, reason).catch((error: unknown) => {
      if (!(error instanceof DiscordAPIError && error.code === 50013)) {
        console.error(`[roles] снять ${id}: ${error instanceof Error ? error.message : error}`);
      }
    });
    await sleep(200);
  }
}
