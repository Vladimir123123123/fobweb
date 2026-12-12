import { readFile } from "node:fs/promises";
import path from "node:path";
import mysql, { type Pool, type PoolConnection, type RowDataPacket } from "mysql2/promise";
import { config } from "../config.js";
import type { GameData } from "./records.js";

const file = path.join(process.cwd(), "data", "game.json");

let pool: Pool | null = null;
let opening: Promise<void> | null = null;

export function usingMysql() {
  return Boolean(config.mysqlHost);
}

export function openDatabase() {
  if (!usingMysql()) return Promise.resolve();
  opening ??= connect().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function connect() {
  if (!config.mysqlUser || !config.mysqlDatabase) {
    throw new Error("Для MySQL задай MYSQL_USER и MYSQL_DATABASE");
  }
  pool = mysql.createPool({
    host: config.mysqlHost,
    port: config.mysqlPort,
    user: config.mysqlUser,
    password: config.mysqlPassword,
    database: config.mysqlDatabase,
    waitForConnections: true,
    connectionLimit: 4,
    charset: "utf8mb4",
  });
  const conn = await pool.getConnection();
  try {
    await conn.query(`
      CREATE TABLE IF NOT EXISTS game_state (
        id TINYINT UNSIGNED NOT NULL,
        body LONGTEXT NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS players (
        steam_id VARCHAR(20) NOT NULL,
        name VARCHAR(80) NOT NULL,
        discord_id VARCHAR(24) NOT NULL DEFAULT '',
        rating INT NOT NULL,
        games INT NOT NULL,
        wins INT NOT NULL,
        losses INT NOT NULL,
        last_delta INT NOT NULL,
        verified TINYINT(1) NOT NULL,
        seed_role TINYINT(1) NOT NULL,
        seed_day CHAR(10) NOT NULL DEFAULT '',
        seed_coins INT NOT NULL DEFAULT 0,
        PRIMARY KEY (steam_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS steam_links (
        discord_id VARCHAR(24) NOT NULL,
        steam_id VARCHAR(20) NOT NULL,
        PRIMARY KEY (discord_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS roster (
        discord_id VARCHAR(24) NOT NULL,
        name VARCHAR(80) NOT NULL,
        steam_id VARCHAR(20) NOT NULL DEFAULT '',
        joined_at BIGINT NOT NULL,
        PRIMARY KEY (discord_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await conn.query(`
      CREATE TABLE IF NOT EXISTS clan_events (
        id VARCHAR(40) NOT NULL,
        title VARCHAR(80) NOT NULL,
        when_text VARCHAR(40) NOT NULL,
        starts_at BIGINT NOT NULL,
        places INT NOT NULL,
        signups INT NOT NULL,
        closed TINYINT(1) NOT NULL,
        PRIMARY KEY (id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  } finally {
    conn.release();
  }
  console.log(`[db] таблицы готовы, ${config.mysqlDatabase} на ${config.mysqlHost}`);
}

export async function readState(): Promise<Partial<GameData> | null> {
  const current = pool;
  if (!current) return null;
  const [rows] = await current.query<Array<RowDataPacket & { body: string }>>("SELECT body FROM game_state WHERE id = 1");
  const body = rows[0]?.body;
  if (!body) return null;
  const parsed = typeof body === "string" ? (JSON.parse(body) as Partial<GameData>) : (body as Partial<GameData>);
  return parsed;
}

export async function readFileState(): Promise<Partial<GameData> | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as Partial<GameData>;
  } catch {
    return null;
  }
}

export async function writeState(data: GameData) {
  const current = pool;
  if (!current) throw new Error("MySQL не подключён");
  const conn = await current.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("INSERT INTO game_state (id, body) VALUES (1, ?) ON DUPLICATE KEY UPDATE body = VALUES(body)", [
      JSON.stringify(data),
    ]);
    await conn.query("DELETE FROM players");
    await conn.query("DELETE FROM steam_links");
    await conn.query("DELETE FROM roster");
    await conn.query("DELETE FROM clan_events");
    await insertChunks(
      conn,
      "INSERT INTO players (steam_id, name, discord_id, rating, games, wins, losses, last_delta, verified, seed_role, seed_day, seed_coins) VALUES ?",
      Object.entries(data.players).map(([steamId, player]) => {
        const seed = data.seed[steamId];
        return [
          steamId,
          player.name.slice(0, 80),
          player.discordId.slice(0, 24),
          player.rating,
          player.games,
          player.wins,
          player.losses,
          player.lastDelta,
          player.verified ? 1 : 0,
          player.seedRole ? 1 : 0,
          (seed?.day || "").slice(0, 10),
          seed?.coins || 0,
        ];
      }),
    );
    await insertChunks(
      conn,
      "INSERT INTO steam_links (discord_id, steam_id) VALUES ?",
      Object.entries(data.links).map(([discordId, steamId]) => [discordId.slice(0, 24), String(steamId).slice(0, 20)]),
    );
    await insertChunks(
      conn,
      "INSERT INTO roster (discord_id, name, steam_id, joined_at) VALUES ?",
      Object.values(data.roster).map((member) => [
        member.discordId.slice(0, 24),
        member.name.slice(0, 80),
        member.steamId.slice(0, 20),
        member.at,
      ]),
    );
    await insertChunks(
      conn,
      "INSERT INTO clan_events (id, title, when_text, starts_at, places, signups, closed) VALUES ?",
      Object.values(data.events).map((event) => [
        event.id.slice(0, 40),
        event.title.slice(0, 80),
        event.when.slice(0, 40),
        event.at,
        event.places,
        event.signups.length,
        event.closed ? 1 : 0,
      ]),
    );
    await conn.commit();
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}

async function insertChunks(conn: PoolConnection, sql: string, rows: unknown[][]) {
  const size = 200;
  for (let index = 0; index < rows.length; index += size) {
    const chunk = rows.slice(index, index + size);
    if (!chunk.length) continue;
    await conn.query(sql, [chunk]);
  }
}
