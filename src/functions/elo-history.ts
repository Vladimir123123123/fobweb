import type { BotFunction } from "../function.js";
import { applyMatch } from "../lib/apply-match.js";
import { matchPage, nightwatchReady, noteNightwatchOff, type HistoryRow } from "../lib/nightwatch.js";
import { changeGame, readGame, type GameData } from "../lib/records.js";

const MINUTES = 20;

export const eloHistory: BotFunction = {
  id: "elo-history",
  what: "После верификации подтягивает прошлые матчи Steam и начисляет ELO с самых старых.",
  everyMs: 20_000,
  delayMs: 15_000,
  async tick() {
    if (!nightwatchReady()) {
      noteNightwatchOff();
      return;
    }
    const data = await readGame();
    const steamId = Object.keys(data.catchups)[0];
    if (!steamId) return;
    if (data.catchups[steamId]?.collect) await collect(steamId, 6);
    await score(steamId, 12);
    await changeGame((draft) => {
      const job = draft.catchups[steamId];
      if (!job) return;
      delete draft.catchups[steamId];
      draft.catchups[steamId] = job;
    });
  },
};

async function collect(steamId: string, pages: number) {
  for (let index = 0; index < pages; index += 1) {
    const data = await readGame();
    const job = data.catchups[steamId];
    if (!job?.collect) return;
    const page = await matchPage(steamId, job.before);
    if (!page) return;
    await changeGame((draft) => {
      const current = draft.catchups[steamId];
      if (!current?.collect) return;
      if (page.nextBefore && page.nextBefore === current.before) current.collect = false;
      else {
        current.pages.push(page.rows);
        current.before = page.nextBefore;
        if (!page.nextBefore) current.collect = false;
      }
      if (!current.collect) finish(draft, steamId);
    });
  }
}

function finish(draft: GameData, steamId: string) {
  const current = draft.catchups[steamId];
  if (!current) return;
  const queue: HistoryRow[] = [];
  for (let pageIndex = current.pages.length - 1; pageIndex >= 0; pageIndex -= 1) {
    const page = current.pages[pageIndex] ?? [];
    for (let rowIndex = page.length - 1; rowIndex >= 0; rowIndex -= 1) {
      const row = page[rowIndex];
      if (row) queue.push(row);
    }
  }
  queue.sort((a, b) => (a.endedAt || Number.MAX_SAFE_INTEGER) - (b.endedAt || Number.MAX_SAFE_INTEGER));
  const seen = new Set<string>();
  current.queue = [];
  for (const row of queue) {
    if (seen.has(row.matchKey) || draft.applied[row.matchKey]) continue;
    seen.add(row.matchKey);
    if (row.minutes != null && row.minutes < MINUTES) {
      draft.applied[row.matchKey] = true;
      continue;
    }
    current.queue.push(row);
  }
  current.pages = [];
  current.collect = false;
  if (!current.queue.length) delete draft.catchups[steamId];
}

async function score(steamId: string, limit: number) {
  for (let index = 0; index < limit; index += 1) {
    const data = await readGame();
    const row = data.catchups[steamId]?.queue[0];
    if (!row) {
      if (data.catchups[steamId] && !data.catchups[steamId].collect) {
        await changeGame((draft) => {
          const job = draft.catchups[steamId];
          if (job && !job.collect && !job.queue.length) delete draft.catchups[steamId];
        });
      }
      return;
    }
    if (data.applied[row.matchKey]) {
      await changeGame((draft) => {
        const job = draft.catchups[steamId];
        if (job?.queue[0]?.matchKey === row.matchKey) job.queue.shift();
      });
      continue;
    }
    const outcome = await applyMatch(row.matchKey, new Map([[steamId, row]]));
    if (outcome === "wait") return;
    await changeGame((draft) => {
      const job = draft.catchups[steamId];
      if (!job) return;
      if (job.queue[0]?.matchKey === row.matchKey) job.queue.shift();
      if (!job.queue.length && !job.collect) delete draft.catchups[steamId];
    });
  }
}
