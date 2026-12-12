import { config } from "../config.js";
import type { BotFunction } from "../function.js";
import { publishBoard } from "../lib/board-post.js";
import { readServer } from "../lib/game-server.js";
import { readGame } from "../lib/records.js";
import { clanChannelText, eloChannelText, seedChannelText } from "../lib/standings.js";

export const ratingsFeed: BotFunction = {
  id: "ratings-feed",
  what: "Держит в каналах «рейтинг-elo», «рейтинг-сид» и «топ-кланов» одно актуальное сообщение.",
  everyMs: 60_000,
  delayMs: 12_000,
  async tick(client) {
    const [data, snap] = await Promise.all([readGame(), readServer()]);
    await publishBoard(client, config.eloChannelId, "elo", eloChannelText(data));
    await publishBoard(client, config.seedChannelId, "seed", seedChannelText(snap, data));
    await publishBoard(client, config.clanChannelId, "clans", clanChannelText(snap));
  },
};
