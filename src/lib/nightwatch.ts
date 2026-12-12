import { config } from "../config.js";
import { sideKey } from "./elo-math.js";

export type HistoryRow = {
  matchKey: string;
  minutes: number | null;
  side: string;
  result: "win" | "loss" | "leave";
  kills: number;
  deaths: number;
  endedAt: number;
};

export type BoardPlayer = {
  steamId: string;
  side: string;
  left: boolean;
  kills: number;
  deaths: number;
};

let nextSlot = 0;
let missingKeyLogged = false;

function text(value: unknown, limit: number) {
  return String(value || "").trim().slice(0, limit);
}

function num(value: unknown) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function pace() {
  const now = Date.now();
  const slot = Math.max(now, nextSlot);
  nextSlot = slot + 250;
  if (slot > now) await new Promise((resolve) => setTimeout(resolve, slot - now));
}

function headers() {
  const out: Record<string, string> = { Accept: "application/json", "User-Agent": "FOB-bot" };
  if (config.nightwatchKey) out["X-Api-Key"] = config.nightwatchKey;
  return out;
}

export function nightwatchReady() {
  return Boolean(config.nightwatchBase && (config.nightwatchKey || config.nightwatchPublicC));
}

export function noteNightwatchOff() {
  if (nightwatchReady() || missingKeyLogged) return;
  missingKeyLogged = true;
  console.error("[elo] задайте NIGHTWATCH_API_KEY, иначе рейтинг с сервера не читается");
}

async function getJson(path: string) {
  await pace();
  const response = await fetch(`${config.nightwatchBase}${path}`, {
    headers: headers(),
    signal: AbortSignal.timeout(12_000),
  }).catch(() => null);
  if (!response?.ok) return null;
  return response.json() as Promise<unknown>;
}

function resultOf(won: boolean, left: boolean): HistoryRow["result"] {
  if (won) return "win";
  if (left) return "leave";
  return "loss";
}

function endedAt(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? parsed : 0;
}

export async function matchPage(steamId: string, before = ""): Promise<{ rows: HistoryRow[]; nextBefore: string } | null> {
  if (!nightwatchReady() || !/^\d{17}$/.test(steamId)) return null;
  const query = new URLSearchParams({ limit: "20" });
  if (before) query.set("before", before);
  if (config.nightwatchServerId) query.set("serverId", config.nightwatchServerId);
  if (!config.nightwatchKey && config.nightwatchPublicC) query.set("c", config.nightwatchPublicC);
  const body = await getJson(`/players/${steamId}/matches?${query}`);
  if (!body || typeof body !== "object") return null;
  const record = body as { matches?: unknown; nextBefore?: unknown };
  const matches = Array.isArray(record.matches) ? record.matches : [];
  const rows: HistoryRow[] = [];
  for (const item of matches) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const id = text(row.id, 64);
    if (!id || !sideKey(text(row.side, 40))) continue;
    const minutes = Math.max(0, Math.round(num(row.durationSeconds) / 60));
    rows.push({
      matchKey: `nw:${id}`,
      minutes: minutes || null,
      side: text(row.side, 40),
      result: resultOf(row.won === true, Boolean(row.left)),
      kills: Math.max(0, Math.floor(num(row.kills))),
      deaths: Math.max(0, Math.floor(num(row.deaths))),
      endedAt: endedAt(row.endedAtUtc),
    });
  }
  return { rows, nextBefore: text(record.nextBefore, 80) };
}

export async function recentMatches(steamId: string): Promise<HistoryRow[]> {
  const page = await matchPage(steamId);
  return page?.rows ?? [];
}

export async function matchBoard(matchKey: string): Promise<BoardPlayer[] | null> {
  const id = matchKey.replace(/^nw:/, "");
  if (!nightwatchReady() || !id) return null;
  const query = new URLSearchParams();
  if (!config.nightwatchKey && config.nightwatchPublicC) query.set("c", config.nightwatchPublicC);
  const suffix = query.size ? `?${query}` : "";
  const body = await getJson(`/matches/${id}${suffix}`);
  if (!body || typeof body !== "object") return null;
  const record = body as Record<string, unknown>;
  const board = record.board && typeof record.board === "object" ? (record.board as Record<string, unknown>) : null;
  const list = board && Array.isArray(board.scoreboard) ? board.scoreboard : [];
  const players: BoardPlayer[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const steamId = text(row.steamId, 20);
    if (!/^\d{17}$/.test(steamId) || !sideKey(text(row.side, 40))) continue;
    players.push({
      steamId,
      side: text(row.side, 40),
      left: Boolean(row.left),
      kills: Math.max(0, Math.floor(num(row.kills))),
      deaths: Math.max(0, Math.floor(num(row.deaths))),
    });
  }
  return players;
}
