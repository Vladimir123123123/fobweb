import type { User } from "discord.js";

export const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const failures = new Map<string, string>();

export function report(name: string, error: unknown) {
  const text = error instanceof Error ? error.message : String(error);
  if (failures.get(name) === text) return;
  failures.set(name, text);
  console.error(`[${name}] ${text}`);
}

export function every(ms: number, name: string, task: () => Promise<void>, delay = 0) {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await task();
    } catch (error) {
      report(name, error);
    } finally {
      running = false;
    }
  };
  setTimeout(() => {
    void tick();
    setInterval(() => void tick(), ms);
  }, delay);
}

export function squadNick(tag: string, persona: string) {
  const name = persona.replace(/[\u0000-\u001F\u007F]/g, "").replace(/\s+/g, " ").trim();
  const cleanTag = tag.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
  if (!cleanTag) return name.slice(0, 32);
  return `[${cleanTag}] ${name}`.slice(0, 32).trim();
}

type GuildTag = { identityGuildId?: string | null; identityEnabled?: boolean | null };

/** Тег сервера Discord (primary guild / старое поле clan). */
export function wearsServerTag(user: User, guildId: string) {
  const raw = user as User & { primaryGuild?: GuildTag | null; clan?: GuildTag | null };
  const tag = raw.primaryGuild ?? raw.clan;
  return Boolean(tag?.identityEnabled && tag.identityGuildId === guildId);
}

export function profileUrl(origin: string, steamId: string) {
  return `${origin}/p?id=${steamId}`;
}

export function formatWait(seconds: number) {
  const whole = Math.max(0, Math.ceil(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.ceil((whole % 3600) / 60);
  if (hours > 0) return `${hours} ч ${minutes} мин`;
  if (minutes > 0) return `${minutes} мин`;
  return `${whole} с`;
}

export function formatCoins(value: number) {
  const rounded = Math.round((Number(value) || 0) * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}
