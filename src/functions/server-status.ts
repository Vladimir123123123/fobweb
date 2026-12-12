import { ActivityType, type Client } from "discord.js";
import type { BotFunction } from "../function.js";
import { readServer } from "../lib/game-server.js";
import { every } from "../util.js";

let shown = "";

function line(online: number, queue: number | null, map: string) {
  return `${online} | ${queue ?? "—"} | ${map || "—"}`.slice(0, 128);
}

async function publish(client: Client) {
  const snap = await readServer();
  const text = snap ? line(snap.online, snap.queue, snap.map) : shown || "нет данных";
  if (text === shown) return;
  shown = text;
  client.user?.setActivity(text, { type: ActivityType.Watching });
  console.log(`[server-status] ${text}`);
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
