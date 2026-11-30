import { CIS } from "./config.js";
import { config } from "./config.js";

const OPENID = "http://specs.openid.net/auth/2.0";

export function steamLoginUrl(returnTo: string, realm: string) {
  const url = new URL("https://steamcommunity.com/openid/login");
  url.searchParams.set("openid.ns", OPENID);
  url.searchParams.set("openid.mode", "checkid_setup");
  url.searchParams.set("openid.return_to", returnTo);
  url.searchParams.set("openid.realm", realm);
  url.searchParams.set("openid.identity", `${OPENID}/identifier_select`);
  url.searchParams.set("openid.claimed_id", `${OPENID}/identifier_select`);
  return url.toString();
}

export async function verifySteamLogin(query: Record<string, unknown>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (!key.startsWith("openid.") || typeof value !== "string") continue;
    params.set(key, value);
  }
  params.set("openid.mode", "check_authentication");
  try {
    const response = await fetch("https://steamcommunity.com/openid/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: params,
      signal: AbortSignal.timeout(20_000),
    });
    const text = await response.text();
    if (!text.includes("is_valid:true")) return null;
    const claimed = String(query["openid.claimed_id"] ?? "");
    return claimed.match(/\/id\/(\d{17})$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

const WARDOGS_APP = 1867240;
const hoursCache = new Map<string, { hours: number | null; at: number }>();

/** Часы в WARDOGS. null — профиль закрыт или Steam не ответил. */
export async function wardogsHours(steamId: string): Promise<number | null> {
  const cached = hoursCache.get(steamId);
  if (cached && Date.now() - cached.at < 6 * 60 * 60 * 1000) return cached.hours;
  if (!config.steamKey) return null;
  try {
    const url = new URL("https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/");
    url.searchParams.set("key", config.steamKey);
    url.searchParams.set("steamid", steamId);
    url.searchParams.set("include_played_free_games", "1");
    url.searchParams.set("appids_filter[0]", String(WARDOGS_APP));
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const payload = await response.json() as { response?: { games?: Array<{ appid?: number; playtime_forever?: number }> } };
    const game = payload.response?.games?.find((row) => row.appid === WARDOGS_APP);
    const hours = game?.playtime_forever == null ? null : Math.round(game.playtime_forever / 6) / 10;
    hoursCache.set(steamId, { hours, at: Date.now() });
    return hours;
  } catch {
    return null;
  }
}

export async function steamProfile(steamId: string) {
  const map = await steamProfiles([steamId]);
  return map.get(steamId) ?? { persona: null, avatar: null, country: null };
}

/** До 100 id за запрос. */
export async function steamProfiles(steamIds: string[]) {
  const out = new Map<string, { persona: string | null; avatar: string | null; country: string | null }>();
  const ids = [...new Set(steamIds.map((id) => String(id || "").trim()).filter((id) => /^\d{17}$/.test(id)))];
  for (const id of ids) out.set(id, { persona: null, avatar: null, country: null });
  if (!config.steamKey || !ids.length) return out;
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    try {
      const url = new URL("https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/");
      url.searchParams.set("key", config.steamKey);
      url.searchParams.set("steamids", chunk.join(","));
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      if (!response.ok) continue;
      const payload = (await response.json()) as { response?: { players?: Array<Record<string, string>> } };
      for (const player of payload.response?.players ?? []) {
        const steamId = String(player.steamid || "");
        if (!steamId) continue;
        out.set(steamId, {
          persona: player.personaname ?? null,
          avatar: player.avatarfull ?? null,
          country: player.loccountrycode ?? null,
        });
      }
    } catch {
      // Часть чанка могла не прийти — остальные id останутся без ника.
    }
  }
  return out;
}

export function cisByCountry(country: string | null) {
  return Boolean(country && CIS.has(country.toUpperCase()));
}

/** SteamID64, steamcommunity /profiles|/id, или ссылка сайта /p?id=. */
export function parseSteamRef(raw: string) {
  const value = String(raw || "").trim();
  if (!value) return { steamId: "", vanity: "" };
  if (/^\d{17}$/.test(value)) return { steamId: value, vanity: "" };
  const fromQuery = value.match(/[?&]id=(\d{17})\b/i)?.[1];
  if (fromQuery) return { steamId: fromQuery, vanity: "" };
  try {
    const href = /^https?:\/\//i.test(value) ? value : `https://${value.replace(/^\/+/, "")}`;
    const url = new URL(href);
    const profile = url.pathname.match(/\/profiles\/(\d{17})\b/i)?.[1];
    if (profile) return { steamId: profile, vanity: "" };
    const vanity = url.pathname.match(/\/id\/([A-Za-z0-9_-]{2,64})\/?/i)?.[1];
    if (vanity) return { steamId: "", vanity };
    if (/fob-wd\.ru$/i.test(url.hostname) || /localhost$/i.test(url.hostname)) {
      const siteId = url.searchParams.get("id");
      if (siteId && /^\d{17}$/.test(siteId)) return { steamId: siteId, vanity: "" };
    }
  } catch {
    // не URL — ниже ещё раз проверим голый vanity
  }
  if (/^[A-Za-z0-9_-]{2,64}$/.test(value) && !/^\d+$/.test(value)) return { steamId: "", vanity: value };
  return { steamId: "", vanity: "" };
}

async function resolveVanity(vanity: string) {
  if (!config.steamKey || !vanity) return "";
  try {
    const url = new URL("https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/");
    url.searchParams.set("key", config.steamKey);
    url.searchParams.set("vanityurl", vanity);
    const response = await fetch(url, { signal: AbortSignal.timeout(8_000) });
    if (!response.ok) return "";
    const payload = (await response.json()) as { response?: { success?: number; steamid?: string } };
    const steamId = String(payload.response?.steamid || "");
    return payload.response?.success === 1 && /^\d{17}$/.test(steamId) ? steamId : "";
  } catch {
    return "";
  }
}

export async function resolveSteamRef(raw: string) {
  const parsed = parseSteamRef(raw);
  if (parsed.steamId) return parsed.steamId;
  if (parsed.vanity) return resolveVanity(parsed.vanity);
  return "";
}
