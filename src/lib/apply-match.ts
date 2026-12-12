import { ELO_START, settleMatch, sideKey, type EloOutcome, type EloRow } from "./elo-math.js";
import { matchBoard, type HistoryRow } from "./nightwatch.js";
import { changeGame, readGame, withPlayer } from "./records.js";

export async function applyMatch(matchKey: string, personal: Map<string, HistoryRow>): Promise<"scored" | "wait" | "empty"> {
  const data = await readGame();
  if (data.applied[matchKey]) return "empty";
  const board = await matchBoard(matchKey);
  if (!board?.length) return "wait";
  const rows = scoreRows(board, personal);
  if (!rows.some((row) => row.result === "win")) return "empty";
  await changeGame((draft) => {
    if (draft.applied[matchKey]) return;
    const current = new Map<string, number>();
    for (const row of rows) current.set(row.steamId, draft.players[row.steamId]?.rating ?? ELO_START);
    for (const update of settleMatch(current, rows)) {
      draft.players[update.steamId] = withPlayer(draft.players[update.steamId], {
        name: draft.players[update.steamId]?.name || update.steamId,
        rating: update.rating,
        games: (draft.players[update.steamId]?.games ?? 0) + 1,
        wins: (draft.players[update.steamId]?.wins ?? 0) + (update.outcome === "win" ? 1 : 0),
        losses: (draft.players[update.steamId]?.losses ?? 0) + (update.outcome === "loss" ? 1 : 0),
        lastDelta: update.delta,
        lastSeen: draft.players[update.steamId]?.lastSeen || Date.now(),
      });
    }
    draft.applied[matchKey] = true;
  });
  return "scored";
}

function scoreRows(
  board: Array<{ steamId: string; side: string; left: boolean; kills: number; deaths: number }>,
  personal: Map<string, HistoryRow>,
): EloRow[] {
  const sideWon = new Set<string>();
  const sideLost = new Set<string>();
  for (const row of personal.values()) {
    const key = sideKey(row.side);
    if (!key) continue;
    if (row.result === "win") sideWon.add(key);
    if (row.result === "loss") sideLost.add(key);
  }
  return board.flatMap((player) => {
    const key = sideKey(player.side);
    if (!key) return [];
    const own = personal.get(player.steamId);
    let result: EloOutcome;
    if (own) result = own.result;
    else if (player.left) result = "leave";
    else if (sideWon.has(key)) result = "win";
    else if (sideLost.has(key)) result = "loss";
    else return [];
    return [{ steamId: player.steamId, side: player.side, result, kills: player.kills, deaths: player.deaths }];
  });
}
