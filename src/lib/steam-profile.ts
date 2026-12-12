const PROFILE = /steamcommunity\.com\/profiles\/(\d{17})/i;
const VANITY = /steamcommunity\.com\/id\/([A-Za-z0-9_-]{2,32})/i;
const RAW = /\b(765\d{14})\b/;

async function loadXml(url: string, fallbackId: string) {
  const response = await fetch(url, {
    headers: { "User-Agent": "Mozilla/5.0", Accept: "application/xml,text/xml" },
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
  const xml = response?.ok ? await response.text() : "";
  const steamId = xml.match(/<steamID64>(\d{17})<\/steamID64>/)?.[1] || fallbackId;
  if (!/^\d{17}$/.test(steamId)) return null;
  const name = xml.match(/<steamID><!\[CDATA\[([\s\S]*?)\]\]><\/steamID>/)?.[1]?.trim().slice(0, 64) || "";
  return { steamId, name };
}

/** SteamID64 или ссылка steamcommunity.com, в том числе короткий адрес /id/. */
export async function readSteam(input: string) {
  const profile = input.match(PROFILE);
  if (profile?.[1]) return loadXml(`https://steamcommunity.com/profiles/${profile[1]}/?xml=1`, profile[1]);
  const vanity = input.match(VANITY);
  if (vanity?.[1]) return loadXml(`https://steamcommunity.com/id/${encodeURIComponent(vanity[1])}/?xml=1`, "");
  const raw = input.match(RAW);
  if (raw?.[1]) return { steamId: raw[1], name: "" };
  return null;
}
