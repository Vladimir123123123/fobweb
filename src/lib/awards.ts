export type Award = { discordId: string; kind: "message" | "voice" };

const queue: Award[] = [];

export function pushAward(award: Award) {
  if (queue.length > 500) queue.shift();
  queue.push(award);
}

export function takeAwards(limit: number) {
  return queue.splice(0, limit);
}

export function restoreAwards(batch: Award[]) {
  const room = Math.max(0, 500 - queue.length);
  if (room > 0) queue.unshift(...batch.slice(0, room));
}
