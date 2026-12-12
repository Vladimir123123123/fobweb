import "dotenv/config";

function optional(name: string) {
  return (process.env[name] ?? "").trim();
}

function numberEnv(name: string, fallback: number) {
  const raw = optional(name);
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) ? value : fallback;
}

function required(name: string) {
  const value = optional(name);
  if (!value) throw new Error(`В .env не задано ${name}`);
  return value;
}

export const config = {
  token: required("DISCORD_TOKEN"),
  clientId: required("DISCORD_CLIENT_ID"),
  guildId: optional("GUILD_ID") || "1387770606589706312",
  siteOrigin: (optional("SITE_ORIGIN") || "https://fob-wd.ru").replace(/\/$/, ""),
  botKey: optional("BOT_API_KEY"),
  nightwatchBase: (optional("NIGHTWATCH_API_BASE") || "https://nightwatch.to/api/public/stats").replace(/\/$/, ""),
  nightwatchKey: optional("NIGHTWATCH_API_KEY"),
  nightwatchPublicC: optional("NIGHTWATCH_PUBLIC_C"),
  nightwatchServerId: optional("NIGHTWATCH_SERVER_ID"),
  rconHost: optional("GAME_SERVER_HOST"),
  rconPort: optional("GAME_SERVER_RCON_PORT") || "31489",
  rconPassword: optional("GAME_SERVER_RCON_PASSWORD"),
  browserServerId: optional("GAME_BROWSER_SERVER_ID") || "8bc9a68b-e41c-4801-988f-a594e48762b6",
  seedBelow: numberEnv("SEED_BELOW", 20),
  seedCoins: numberEnv("SEED_COINS", 2),
  seedCap: numberEnv("SEED_CAP", 120),
  roleAdmin: optional("ROLE_ADMIN"),
  roleSeniorMod: optional("ROLE_SENIOR_MOD"),
  roleMod: optional("ROLE_MOD"),
  roleTrainee: optional("ROLE_TRAINEE"),
  roleClanVip: optional("ROLE_CLAN_VIP"),
  roleFriends: optional("ROLE_FRIENDS"),
  roleVeteran: optional("ROLE_VETERAN"),
  roleSeed: optional("ROLE_SEED"),
  roleVerified: optional("ROLE_VERIFIED"),
  roleFob: optional("ROLE_FOB"),
  roleGuest: optional("ROLE_GUEST"),
  roleSeparatorTop: optional("ROLE_SEPARATOR_TOP"),
  roleSeparatorBottom: optional("ROLE_SEPARATOR_BOTTOM"),
  roleRoster: optional("ROLE_ROSTER"),
  verifyChannelId: optional("VERIFY_CHANNEL_ID"),
  rulesChannelId: optional("RULES_CHANNEL_ID"),
  ticketCategoryId: optional("TICKET_CATEGORY_ID"),
  ticketStaffRoleId: optional("TICKET_STAFF_ROLE_ID"),
  questChannelId: optional("QUEST_CHANNEL_ID"),
  logChannelId: optional("LOG_CHANNEL_ID"),
  eloChannelId: optional("ELO_CHANNEL_ID"),
  seedChannelId: optional("SEED_CHANNEL_ID"),
  clanChannelId: optional("CLAN_CHANNEL_ID"),
  managementChannelId: optional("MANAGEMENT_CHANNEL_ID"),
  rosterChannelId: optional("ROSTER_CHANNEL_ID"),
  clanRulesChannelId: optional("CLAN_RULES_CHANNEL_ID"),
  charterChannelId: optional("CHARTER_CHANNEL_ID"),
  joinChannelId: optional("JOIN_CHANNEL_ID"),
  calendarChannelId: optional("CALENDAR_CHANNEL_ID"),
  eventsChannelId: optional("EVENTS_CHANNEL_ID"),
  clanChatChannelId: optional("CLAN_CHAT_CHANNEL_ID"),
  archiveForumId: optional("ARCHIVE_FORUM_ID"),
  controlChannelId: optional("CONTROL_CHANNEL_ID"),
  voiceCategoryId: optional("VOICE_CATEGORY_ID"),
  voiceHubId: optional("VOICE_HUB_ID"),
  mysqlHost: optional("MYSQL_HOST"),
  mysqlPort: numberEnv("MYSQL_PORT", 3306),
  mysqlUser: optional("MYSQL_USER"),
  mysqlPassword: optional("MYSQL_PASSWORD"),
  mysqlDatabase: optional("MYSQL_DATABASE"),
};
