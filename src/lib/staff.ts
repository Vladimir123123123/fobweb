import { PermissionFlagsBits, type OverwriteResolvable, type ButtonInteraction, type ChatInputCommandInteraction } from "discord.js";
import { config } from "../config.js";

type Member = ButtonInteraction["member"] | ChatInputCommandInteraction["member"];

const ticketAllow = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory];

export function hasRole(member: Member, roleId: string) {
  if (!member || !roleId || !("roles" in member)) return false;
  const roles = member.roles;
  if (Array.isArray(roles)) return roles.includes(roleId);
  return roles.cache.has(roleId);
}

export function staffRoleIds() {
  return [...new Set([config.roleAdmin, config.roleSeniorMod, config.roleMod, config.roleTrainee, config.ticketStaffRoleId].filter(Boolean))];
}

export function isStaff(interaction: { guildId: string | null; member: Member }) {
  return interaction.guildId === config.guildId && staffRoleIds().some((id) => hasRole(interaction.member, id));
}

export function staffChannelOverwrites(): OverwriteResolvable[] {
  return staffRoleIds().map((id) => ({ id, allow: ticketAllow }));
}
