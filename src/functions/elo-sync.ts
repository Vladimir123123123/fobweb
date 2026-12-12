import type { BotFunction } from "../function.js";
import { applyMatch } from "../lib/apply-match.js";
import { nightwatchReady, noteNightwatchOff, recentMatches, type HistoryRow } from "../lib/nightwatch.js";
import { changeGame, readGame } from "../lib/records.js";

const MINUTES = 20;

export const eloSync: BotFunction = {
  id: "elo-sync",
  what: "Считает новые матчи верифицированных игроков. Прошлая история идёт отдельной очередью после тикета.",
  everyMs: 5 * 60_000,
  delayMs: 40_000,
  async tick() {
    if (!nightwatchReady()) {
      noteNightwatchOff();
      return;
    }
    const data = await readGame();
    const steamIds = Object.entries(data.players)
      .filter(([steamId, player]) => player.verified && !data.catchups[steamId])
      .sort((a, b) => b[1].lastSeen - a[1].lastSeen)
      .slice(0, 40)
      .map(([steamId]) => steamId);
    if (!steamIds.length) return;

    const personal = new Map<string, Map<string, HistoryRow>>();
    const ready = new Set<string>();
    const skip = new Set<string>();
    for (const steamId of steamIds) {
      const rows = await recentMatches(steamId);
      const mine = new Map<string, HistoryRow>();
      for (const row of rows) {
        if (data.applied[row.matchKey]) continue;
        if (row.minutes != null && row.minutes < MINUTES) {
          skip.add(row.matchKey);
          continue;
        }
        mine.set(row.matchKey, row);
        ready.add(row.matchKey);
      }
      if (mine.size) personal.set(steamId, mine);
    }
    if (skip.size) {
      await changeGame((draft) => {
        for (const key of skip) draft.applied[key] = true;
      });
    }

    let scored = 0;
    for (const matchKey of [...ready].slice(0, 8)) {
      const own = new Map<string, HistoryRow>();
      for (const [steamId, rows] of personal) {
        const row = rows.get(matchKey);
        if (row) own.set(steamId, row);
      }
      const outcome = await applyMatch(matchKey, own);
      if (outcome === "scored") scored += 1;
    }
    if (scored) console.log(`[elo] зачтено матчей: ${scored}`);
  },
};
