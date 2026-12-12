import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { refreshRoster } from "../lib/clan-boards.js";

export const rosterFeed: BotFunction = {
  id: "roster-feed",
  what: "Держит в канале «состав» список людей с ролью «Состав».",
  everyMs: 5 * 60_000,
  delayMs: 20_000,
  async tick(client) {
    if (!config.rosterChannelId) return;
    await refreshRoster(client);
  },
};
