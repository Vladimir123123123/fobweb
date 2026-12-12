import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { refreshCalendar } from "../lib/clan-boards.js";

export const calendarFeed: BotFunction = {
  id: "calendar-feed",
  what: "Держит в канале «календарь» список открытых мероприятий.",
  everyMs: 60_000,
  delayMs: 25_000,
  async tick(client) {
    if (!config.calendarChannelId) return;
    await refreshCalendar(client);
  },
};
