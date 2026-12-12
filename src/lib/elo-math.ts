export const ELO_START = 1000;
const ELO_K = 24;
const ELO_FLOOR = 100;
const ELO_CEIL = 3000;

export type EloOutcome = "win" | "loss" | "leave";

export type EloRow = {
  steamId: string;
  side: string;
  result: EloOutcome;
  kills: number;
  deaths: number;
};

export function eloLevel(rating: number) {
  const safe = Number.isFinite(rating) ? rating : ELO_START;
  return Math.max(1, Math.min(40, Math.floor((safe - 750) / 50) + 1));
}

export function sideKey(faction: string) {
  const raw = faction.trim().toLowerCase();
  if (raw.includes("lone") || raw.includes("star") || raw.includes("лоун") || raw.includes("стар") || raw === "ls") return "ls";
  if (raw.includes("valk") || raw.includes("вальк") || raw === "vk") return "vk";
  if (raw.includes("mant") || raw.includes("мант") || raw === "mc") return "mc";
  return "";
}

function expectedScore(mine: number, opp: number) {
  return 1 / (1 + 10 ** ((opp - mine) / 400));
}

function clamp(value: number) {
  return Math.max(ELO_FLOOR, Math.min(ELO_CEIL, Math.round(value)));
}

/** Доигранный матч — полные очки. Ранний выход — половина очков стороны. */
export function eloShare(result: string, sideWon: boolean, sideLost: boolean) {
  const kind = result.trim().toLowerCase();
  if (kind === "win") return { score: 1, weight: 1, outcome: "win" as const };
  if (kind === "loss") return { score: 0, weight: 1, outcome: "loss" as const };
  if (sideWon && !sideLost) return { score: 1, weight: 0.5, outcome: "leave" as const };
  return { score: 0, weight: 0.5, outcome: "leave" as const };
}

export function settleMatch(current: Map<string, number>, rows: EloRow[]) {
  const bySide = new Map<string, EloRow[]>();
  for (const row of rows) {
    const key = sideKey(row.side);
    if (!key) continue;
    const list = bySide.get(key) ?? [];
    list.push(row);
    bySide.set(key, list);
  }
  const sideAvg = new Map<string, number>();
  for (const [key, list] of bySide) {
    const sum = list.reduce((acc, row) => acc + (current.get(row.steamId) ?? ELO_START), 0);
    sideAvg.set(key, sum / list.length);
  }
  const updates: Array<{ steamId: string; rating: number; outcome: EloOutcome; delta: number }> = [];
  for (const [key, list] of bySide) {
    const foes = [...sideAvg.entries()].filter(([side]) => side !== key).map(([, avg]) => avg);
    const opp = foes.length ? foes.reduce((a, b) => a + b, 0) / foes.length : ELO_START;
    const sideWon = list.some((item) => item.result === "win");
    const sideLost = list.some((item) => item.result === "loss");
    for (const row of list) {
      const mine = current.get(row.steamId) ?? ELO_START;
      const share = eloShare(row.result, sideWon, sideLost);
      const kd = row.kills / Math.max(1, row.deaths);
      const tilt = Math.max(-0.15, Math.min(0.15, (kd - 1) * 0.05));
      const swing = ELO_K * (share.score - expectedScore(mine, opp) + (share.score >= 1 ? tilt : -tilt));
      const next = clamp(mine + swing * share.weight);
      updates.push({ steamId: row.steamId, rating: next, outcome: share.outcome, delta: next - mine });
      current.set(row.steamId, next);
    }
  }
  return updates;
}
