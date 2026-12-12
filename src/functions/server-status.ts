import { ActivityType, type Client } from "discord.js";
import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { readServer } from "../lib/game-server.js";
import { every } from "../util.js";

let shown = "";

function line(online: number, queue: number | null, map: string) {
  return `${online} | ${queue ?? "—"} | ${map || "—"}`.slice(0, 128);
}

async function showRole(client: Client, text: string) {
  const guild = client.guilds.cache.get(config.guildId) ?? (await client.guilds.fetch(config.guildId).catch(() => null));
  if (!guild) return;
  const role =
    guild.roles.cache.find((item) => !item.managed && (item.name === text || item.name.toLowerCase() === "сервера" || /^\d+\s\|/.test(item.name))) ??
    null;
  if (!role) return;
  if (role.name !== text || !role.hoist) {
    await role.edit({ name: text.slice(0, 100), hoist: true, mentionable: false, reason: "Статус игрового сервера" }).catch((error: unknown) => {
      console.error(`[server-status] роль: ${error instanceof Error ? error.message : error}`);
    });
  }
  const me = guild.members.me ?? (await guild.members.fetchMe().catch(() => null));
  if (me && !me.roles.cache.has(role.id)) {
    await me.roles.add(role, "Статус игрового сервера").catch(() => undefined);
  }
}

async function publish(client: Client) {
  const snap = await readServer();
  const text = snap ? line(snap.online, snap.queue, snap.map) : shown || "нет данных";
  if (text !== shown) {
    shown = text;
    client.user?.setActivity(text, { type: ActivityType.Watching });
    console.log(`[server-status] ${text}`);
  }
  await showRole(client, text);
}

export const serverStatus: BotFunction = {
  id: "server-status",
  what: "В статусе бота показывает текущий онлайн, очередь и название карты.",
  start(client) {
    client.once("clientReady", () => {
      every(60_000, "server-status", () => publish(client));
    });
  },
};
