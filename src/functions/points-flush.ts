import type { BotFunction } from "../function.js";
import { restoreAwards, takeAwards } from "../lib/awards.js";
import { rejected, site } from "../site.js";

export const pointsFlush: BotFunction = {
  id: "points-flush",
  what: "Пачкой отдаёт сайту очки за сообщения и голос.",
  everyMs: 15_000,
  delayMs: 13_000,
  async tick() {
    const batch = takeAwards(120);
    if (!batch.length) return;
    const { status } = await site("POST", "/api/bot/discord-activity", { awards: batch });
    if (status >= 500 || status === 429) restoreAwards(batch);
    else rejected("activity", status);
  },
};
