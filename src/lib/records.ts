import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { openDatabase, readFileState, readState, usingMysql, writeState } from "./db.js";
import type { HistoryRow } from "./nightwatch.js";

export type PlayerRecord = {
  name: string;
  discordId: string;
  rating: number;
  games: number;
  wins: number;
  losses: number;
  lastDelta: number;
  lastSeen: number;
  verified: boolean;
  seedRole: boolean;
};

export type Catchup = {
  before: string;
  collect: boolean;
  pages: HistoryRow[][];
  queue: HistoryRow[];
};

export type VerifyTicket = {
  channelId: string;
  messageId: string;
  discordId: string;
  steamId: string;
  persona: string;
  seed: boolean;
};

export type JoinTicket = {
  channelId: string;
  messageId: string;
  discordId: string;
  name: string;
};

export type RosterMember = {
  discordId: string;
  name: string;
  steamId: string;
  at: number;
};

export type ClanEvent = {
  id: string;
  title: string;
  when: string;
  at: number;
  about: string;
  places: number;
  signups: string[];
  names: Record<string, string>;
  specs: Record<string, string[]>;
  messageId: string;
  closed: boolean;
  pingDay: boolean;
  pingHour: boolean;
};

export type SeedDay = {
  day: string;
  seconds: number;
  paidSeconds: number;
  coins: number;
  lastSeen: number;
};

export type GameData = {
  players: Record<string, PlayerRecord>;
  links: Record<string, string>;
  applied: Record<string, true>;
  seed: Record<string, SeedDay>;
  catchups: Record<string, Catchup>;
  tickets: Record<string, VerifyTicket>;
  joins: Record<string, JoinTicket>;
  roster: Record<string, RosterMember>;
  events: Record<string, ClanEvent>;
  panelId: string;
  joinPanelId: string;
  boards: Record<string, string>;
  archived: Record<string, true>;
};

export function withPlayer(previous: PlayerRecord | undefined, patch: Partial<PlayerRecord>): PlayerRecord {
  return {
    name: patch.name || previous?.name || "",
    discordId: patch.discordId ?? previous?.discordId ?? "",
    rating: patch.rating ?? previous?.rating ?? 1000,
    games: patch.games ?? previous?.games ?? 0,
    wins: patch.wins ?? previous?.wins ?? 0,
    losses: patch.losses ?? previous?.losses ?? 0,
    lastDelta: patch.lastDelta ?? previous?.lastDelta ?? 0,
    lastSeen: patch.lastSeen ?? previous?.lastSeen ?? 0,
    verified: patch.verified ?? previous?.verified ?? false,
    seedRole: patch.seedRole ?? previous?.seedRole ?? false,
  };
}

const file = path.join(process.cwd(), "data", "game.json");

function blank(): GameData {
  return {
    players: {},
    links: {},
    applied: {},
    seed: {},
    catchups: {},
    tickets: {},
    joins: {},
    roster: {},
    events: {},
    panelId: "",
    joinPanelId: "",
    boards: {},
    archived: {},
  };
}

function flagsOf(value: unknown) {
  const flags: Record<string, true> = {};
  if (!value || typeof value !== "object") return flags;
  for (const [key, on] of Object.entries(value as Record<string, unknown>)) {
    if (on) flags[key] = true;
  }
  return flags;
}

function joinsOf(value: unknown) {
  const joins: Record<string, JoinTicket> = {};
  if (!value || typeof value !== "object") return joins;
  for (const [id, row] of Object.entries(value as Record<string, Partial<JoinTicket>>)) {
    if (!row?.discordId || !row.channelId) continue;
    joins[id] = {
      channelId: String(row.channelId),
      messageId: String(row.messageId || ""),
      discordId: String(row.discordId),
      name: String(row.name || "").slice(0, 64),
    };
  }
  return joins;
}

function rosterOf(value: unknown) {
  const roster: Record<string, RosterMember> = {};
  if (!value || typeof value !== "object") return roster;
  for (const [id, row] of Object.entries(value as Record<string, Partial<RosterMember>>)) {
    if (!row || typeof row !== "object") continue;
    roster[id] = {
      discordId: String(row.discordId || id),
      name: String(row.name || id).slice(0, 64),
      steamId: String(row.steamId || ""),
      at: Number(row.at) || 0,
    };
  }
  return roster;
}

function eventsOf(value: unknown) {
  const events: Record<string, ClanEvent> = {};
  if (!value || typeof value !== "object") return events;
  for (const [id, row] of Object.entries(value as Record<string, Partial<ClanEvent>>)) {
    if (!row || typeof row !== "object" || !row.title) continue;
    const names: Record<string, string> = {};
    if (row.names && typeof row.names === "object") {
      for (const [userId, name] of Object.entries(row.names)) {
        if (typeof name === "string") names[userId] = name.slice(0, 64);
      }
    }
    const specs: Record<string, string[]> = {};
    if (row.specs && typeof row.specs === "object") {
      for (const [userId, list] of Object.entries(row.specs)) {
        if (!Array.isArray(list)) continue;
        const picked = list.filter((item) => typeof item === "string").slice(0, 3);
        if (picked.length) specs[userId] = picked;
      }
    }
    events[id] = {
      id: String(row.id || id),
      title: String(row.title).slice(0, 80),
      when: String(row.when || ""),
      at: Number(row.at) || 0,
      about: String(row.about || "").slice(0, 400),
      places: Math.max(0, Number(row.places) || 0),
      signups: Array.isArray(row.signups) ? row.signups.filter((item) => typeof item === "string") : [],
      names,
      specs,
      messageId: String(row.messageId || ""),
      closed: row.closed === true,
      pingDay: row.pingDay === true,
      pingHour: row.pingHour === true,
    };
  }
  return events;
}

function boardsOf(value: unknown) {
  const boards: Record<string, string> = {};
  if (!value || typeof value !== "object") return boards;
  for (const [key, id] of Object.entries(value as Record<string, unknown>)) {
    if (typeof id === "string" && id) boards[key] = id;
  }
  return boards;
}

function historyRow(value: unknown): HistoryRow | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Partial<HistoryRow>;
  if (!row.matchKey || typeof row.matchKey !== "string") return null;
  const result = row.result === "win" || row.result === "loss" || row.result === "leave" ? row.result : "loss";
  return {
    matchKey: row.matchKey,
    minutes: typeof row.minutes === "number" ? row.minutes : null,
    side: String(row.side || ""),
    result,
    kills: Number(row.kills) || 0,
    deaths: Number(row.deaths) || 0,
    endedAt: Number(row.endedAt) || 0,
  };
}

function asPlayer(id: string, raw: Partial<PlayerRecord> | undefined): PlayerRecord {
  return withPlayer(undefined, {
    name: raw?.name || id,
    discordId: raw?.discordId || "",
    rating: raw?.rating,
    games: raw?.games,
    wins: raw?.wins,
    losses: raw?.losses,
    lastDelta: raw?.lastDelta,
    lastSeen: raw?.lastSeen,
    verified: raw?.verified === true,
    seedRole: raw?.seedRole === true,
  });
}

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

function normalize(parsed: Partial<GameData>): GameData {
    const players: Record<string, PlayerRecord> = {};
    for (const [id, row] of Object.entries(parsed.players ?? {})) players[id] = asPlayer(id, row);
    const catchups: Record<string, Catchup> = {};
    for (const [id, row] of Object.entries(parsed.catchups ?? {})) {
      if (!row || typeof row !== "object") continue;
      const pages = Array.isArray(row.pages)
        ? row.pages.map((page) => (Array.isArray(page) ? page.map(historyRow).filter((item) => item !== null) : []))
        : [];
      catchups[id] = {
        before: String(row.before || ""),
        collect: row.collect !== false,
        pages,
        queue: Array.isArray(row.queue) ? row.queue.map(historyRow).filter((item) => item !== null) : [],
      };
    }
    const tickets: Record<string, VerifyTicket> = {};
    for (const [id, row] of Object.entries(parsed.tickets ?? {})) {
      if (!row || typeof row !== "object" || !row.discordId || !row.channelId) continue;
      tickets[id] = {
        channelId: String(row.channelId),
        messageId: String(row.messageId || ""),
        discordId: String(row.discordId),
        steamId: String(row.steamId || ""),
        persona: String(row.persona || ""),
        seed: row.seed === true,
      };
    }
    return {
      players,
      links: parsed.links ?? {},
      applied: parsed.applied ?? {},
      seed: parsed.seed ?? {},
      catchups,
      tickets,
      joins: joinsOf(parsed.joins),
      roster: rosterOf(parsed.roster),
      events: eventsOf(parsed.events),
      panelId: parsed.panelId || "",
      joinPanelId: parsed.joinPanelId || "",
      boards: boardsOf(parsed.boards),
      archived: flagsOf(parsed.archived),
    };
}

async function loadFile(): Promise<GameData> {
  const parsed = await readFileState();
  return parsed ? normalize(parsed) : blank();
}

let memory: GameData | null = null;

async function ensure() {
  if (memory) return memory;
  await openDatabase();
  if (usingMysql()) {
    const stored = await readState();
    if (stored) {
      memory = normalize(stored);
      return memory;
    }
    const fromFile = await readFileState();
    memory = fromFile ? normalize(fromFile) : blank();
    await writeState(memory);
    return memory;
  }
  memory = await loadFile();
  return memory;
}

function trim(data: GameData) {
  const keys = Object.keys(data.applied);
  if (keys.length > 15000) {
    for (const key of keys.slice(0, keys.length - 12000)) delete data.applied[key];
  }
  const archivedKeys = Object.keys(data.archived);
  if (archivedKeys.length > 2000) {
    for (const key of archivedKeys.slice(0, archivedKeys.length - 1500)) delete data.archived[key];
  }
}

export function readGame() {
  return enqueue(async () => structuredClone(await ensure()));
}

export function changeGame(mutate: (data: GameData) => void) {
  return enqueue(async () => {
    const data = structuredClone(await ensure());
    mutate(data);
    trim(data);
    if (usingMysql()) await writeState(data);
    else {
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, JSON.stringify(data));
    }
    memory = data;
    return structuredClone(data);
  });
}
