import { config as loadEnv } from "dotenv";
import { fileURLToPath } from "node:url";

loadEnv({ path: fileURLToPath(new URL("../../../.env", import.meta.url)) });

function required(name: string, fallback?: string) {
  const value = process.env[name] ?? fallback;
  if (!value) throw new Error(`В .env не задано ${name}`);
  return value;
}

const requestedOrigin = (process.env.SITE_ORIGIN ?? "").replace(/\/$/, "");
const siteOrigin = !requestedOrigin || /localhost|127\.0\.0\.1/.test(requestedOrigin)
  ? "https://fob-wd.ru"
  : requestedOrigin;

export const config = {
  siteOrigin,
  sessionSecret: required("SESSION_SECRET", "dev-only-change-me"),
  adminPath: process.env.ADMIN_PATH || "local-staff-gate",
  ownerSteamId: (process.env.OWNER_STEAM_ID ?? "").trim(),
  steamKey: (process.env.STEAM_WEB_API_KEY ?? "").trim(),
  season: process.env.GAME_SEASON || "03",
  syncKey: (process.env.SYNC_INGEST_KEY ?? "").trim(),
  /** Только явный ключ бота. Синхронизация игрового сервера его не заменяет. */
  botKey: (process.env.BOT_API_KEY ?? "").trim(),
  trackerKey: (process.env.TRACKER_KEY ?? "").trim(),
  trackerClientId: (process.env.TRACKER_CLIENT_ID ?? "").trim(),
  trackerRedirectUri: ((process.env.TRACKER_REDIRECT_URI ?? "").trim()
    || `${siteOrigin}/auth/wardogs`
  ).replace(/\/$/, ""),
  discordId: (process.env.DISCORD_CLIENT_ID ?? "").trim(),
  discordSecret: (process.env.DISCORD_CLIENT_SECRET ?? "").trim(),
  databaseUrl: required("DATABASE_URL"),
  port: Number(process.env.SERVER_PORT || process.env.API_PORT || 3000),
  secureCookie: siteOrigin.startsWith("https://"),
  rconHost: (process.env.GAME_SERVER_HOST ?? "").trim(),
  rconPort: (process.env.GAME_SERVER_RCON_PORT ?? "").trim() || "31489",
  rconPassword: (process.env.GAME_SERVER_RCON_PASSWORD ?? "").trim(),
  browserServerId: (process.env.GAME_BROWSER_SERVER_ID ?? "").trim() || "8bc9a68b-e41c-4801-988f-a594e48762b6",
  /** Nightwatch.to — те же матчи, что в панели («хранить навсегда»). Ключи как у бота. */
  nightwatchBase: ((process.env.NIGHTWATCH_API_BASE ?? "").trim() || "https://nightwatch.to/api/public/stats").replace(/\/$/, ""),
  nightwatchKey: (process.env.NIGHTWATCH_API_KEY ?? "").trim(),
  nightwatchPublicC: (process.env.NIGHTWATCH_PUBLIC_C ?? "").trim(),
  nightwatchServerId: (process.env.NIGHTWATCH_SERVER_ID ?? "").trim(),
};

export const CIS = new Set(["RU", "BY", "KZ", "AM", "AZ", "GE", "MD", "KG", "TJ", "TM", "UZ"]);
