import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mysql, { type Pool, type PoolConnection, type ResultSetHeader, type RowDataPacket } from "mysql2/promise";
import { config } from "./config.js";

const url = new URL(config.databaseUrl);
const pool = mysql.createPool({
  host: url.hostname,
  port: Number(url.port || 3306),
  user: decodeURIComponent(url.username),
  password: decodeURIComponent(url.password),
  database: decodeURIComponent(url.pathname.replace(/^\//, "")),
  connectionLimit: 10,
  connectTimeout: 10_000,
  enableKeepAlive: true,
  keepAliveInitialDelay: 10_000,
  charset: "utf8mb4",
  timezone: "Z",
  typeCast(field, next) {
    if (field.type === "TINY" && field.length === 1) {
      const value = field.string();
      return value === null ? null : value === "1";
    }
    return next();
  },
});

type Row = RowDataPacket & Record<string, unknown>;
type Runner = Pool | PoolConnection;

async function run(conn: Runner, text: string, params: unknown[]) {
  const [result] = await conn.query(text, params);
  if (Array.isArray(result)) return result as Row[];
  const header = result as ResultSetHeader;
  if (header.insertId) return [{ id: Number(header.insertId) } as Row];
  if (header.affectedRows > 0) return [{ affected: header.affectedRows } as Row];
  return [] as Row[];
}

function compile(strings: TemplateStringsArray, values: unknown[]) {
  let text = "";
  const params: unknown[] = [];
  strings.forEach((part, index) => {
    text += part;
    if (index < values.length) {
      text += "?";
      params.push(values[index] === undefined ? null : values[index]);
    }
  });
  return { text, params };
}

export type Sql = {
  <T = Row[]>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T>;
  unsafe<T = Row[]>(query: string, params?: unknown[]): Promise<T>;
  begin<T>(fn: (tx: Sql) => Promise<T>): Promise<T>;
};

function createSql(conn: Runner): Sql {
  const sql = (async (strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = compile(strings, values);
    return run(conn, query.text, query.params);
  }) as Sql;
  sql.unsafe = async (query, params = []) => run(conn, query, params) as never;
  sql.begin = async (fn) => {
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const result = await fn(createSql(connection));
      await connection.commit();
      return result;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  };
  return sql;
}

export const sql = createSql(pool);

async function ensureColumn(table: string, column: string, definition: string) {
  const rows = await sql.unsafe<Array<{ n: number }>>(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column],
  );
  if (Number(rows[0]?.n)) return;
  await sql.unsafe(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
}

export async function migrate() {
  const schema = readFileSync(fileURLToPath(new URL("./schema.sql", import.meta.url)), "utf8");
  const statements = schema.split(/;\s*\n/).map((part) => part.trim()).filter(Boolean);
  for (const statement of statements) await sql.unsafe(statement);
  await ensureColumn("users", "motto", "varchar(80) NULL");
  await ensureColumn("users", "accent", "varchar(16) NULL");
  await ensureColumn("server_combat", "persona", "varchar(80) NULL");
  await ensureColumn("server_combat", "avatar", "varchar(300) NULL");
  await ensureColumn("server_combat", "first_seen", "datetime(3) NULL");
  await ensureColumn("match_presence", "first_seen", "datetime(3) NULL");
  await ensureColumn("shop_grants", "until_at", "datetime(3) NULL");
  await ensureColumn("shop_grants", "squad_tag", "varchar(16) NULL");
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS game_reserves (
      id bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
      steam_id varchar(20) NOT NULL,
      persona varchar(80) NOT NULL DEFAULT '',
      until_at datetime(3) NOT NULL,
      status varchar(12) NOT NULL DEFAULT 'add',
      source varchar(16) NOT NULL DEFAULT 'clan',
      slot_id bigint NULL,
      created_at datetime(3) NOT NULL DEFAULT current_timestamp(3),
      KEY game_reserves_status (status, until_at),
      KEY game_reserves_steam (steam_id, status)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await ensureColumn("squad_slots", "assigned_at", "datetime(3) NULL");
  await ensureColumn("squad_members", "joined_at", "datetime(3) NULL");
  await sql`UPDATE squad_members SET joined_at = created_at WHERE joined_at IS NULL AND status = 'member'`;
  await ensureColumn("server_kills", "received_at", "datetime(3) NULL");
  await ensureColumn("auth_jobs", "reward", "smallint NOT NULL DEFAULT -1");
  await ensureColumn("quest_runs", "announced", "tinyint NOT NULL DEFAULT 0");
  await ensureColumn("played_matches", "season", "varchar(8) NOT NULL DEFAULT ''");
  await sql.unsafe(
    `UPDATE played_matches SET season = ? WHERE season = '' OR season IS NULL`,
    [config.season],
  );
  // leave → win/loss, если по presence игрок был ≥15 минут; минуты — фактическое время в матче.
  const leaveFix = await sql`INSERT IGNORE INTO feed_keys (name, value) VALUES ('fix-leave-15m-1', '1')`;
  if (leaveFix.length) {
    await sql.unsafe(`
      UPDATE played_matches pm
      JOIN match_presence mp ON mp.match_id = pm.match_key AND mp.steam_id = pm.steam_id
      JOIN match_clock mc ON mc.match_id = pm.match_key
      JOIN (
        SELECT match_key, SUBSTRING_INDEX(GROUP_CONCAT(faction ORDER BY result = 'win' DESC), ',', 1) AS win_side
        FROM played_matches
        WHERE result = 'win' AND faction <> ''
        GROUP BY match_key
      ) w ON w.match_key = pm.match_key
      SET
        pm.minutes = GREATEST(
          0,
          TIMESTAMPDIFF(
            MINUTE,
            COALESCE(mp.first_seen, mc.started_at),
            COALESCE(mp.left_at, pm.ended_at, UTC_TIMESTAMP(3))
          )
        ),
        pm.result = CASE
          WHEN LOWER(pm.faction) REGEXP 'lone|star' AND LOWER(w.win_side) REGEXP 'lone|star' THEN 'win'
          WHEN LOWER(pm.faction) REGEXP 'valk' AND LOWER(w.win_side) REGEXP 'valk' THEN 'win'
          WHEN LOWER(pm.faction) REGEXP 'mant' AND LOWER(w.win_side) REGEXP 'mant' THEN 'win'
          WHEN pm.faction <> '' AND w.win_side <> '' THEN 'loss'
          ELSE pm.result
        END
      WHERE pm.result = 'leave'
        AND pm.faction <> ''
        AND TIMESTAMPDIFF(
          MINUTE,
          COALESCE(mp.first_seen, mc.started_at),
          COALESCE(mp.left_at, pm.ended_at, UTC_TIMESTAMP(3))
        ) >= 15
    `);
  }
  await sql`UPDATE server_combat SET first_seen = seen_at WHERE first_seen IS NULL`;
  await sql`
    UPDATE server_combat c
    JOIN (
      SELECT steam_id, MIN(ended_at) AS first_at
      FROM server_matches
      GROUP BY steam_id
    ) m ON m.steam_id = c.steam_id
    SET c.first_seen = m.first_at
    WHERE c.first_seen IS NULL OR m.first_at < c.first_seen
  `;
  await sql`
    INSERT IGNORE INTO played_matches (steam_id, match_key, ended_at, faction, kills, deaths)
    SELECT steam_id, CONCAT('legacy-', id), ended_at, COALESCE(faction, ''), kills, deaths
    FROM server_matches
  `;
  // «White» и прочее из игры — не сторона. Чистим и подставляем настоящую, где она известна по сыгранным матчам.
  const notSide = "NOT (LOWER(faction) REGEXP 'lone|star|valk|mant')";
  await sql.unsafe(`UPDATE server_combat SET faction = NULL WHERE faction IS NOT NULL AND ${notSide}`);
  await sql.unsafe(`UPDATE server_matches SET faction = NULL WHERE faction IS NOT NULL AND ${notSide}`);
  await sql.unsafe(`UPDATE played_matches SET faction = '' WHERE faction <> '' AND ${notSide}`);
  await sql.unsafe(`UPDATE match_presence SET faction = '' WHERE faction <> '' AND ${notSide}`);
  await sql`
    UPDATE server_combat c
    JOIN (
      SELECT steam_id, SUBSTRING_INDEX(GROUP_CONCAT(faction ORDER BY n DESC), ',', 1) AS faction
      FROM (
        SELECT steam_id, faction, COUNT(*) AS n
        FROM played_matches
        WHERE faction <> ''
        GROUP BY steam_id, faction
      ) t
      GROUP BY steam_id
    ) f ON f.steam_id = c.steam_id
    SET c.faction = f.faction
    WHERE c.faction IS NULL
  `;
  // Один раз: матчи, где «проиграли» все, значит победителя не распознали. Результат стираем, винрейт не врёт.
  const repaired = await sql`INSERT IGNORE INTO feed_keys (name, value) VALUES ('fix-no-winner-1', '1')`;
  if (repaired.length) {
    await sql`
      UPDATE played_matches
      SET result = ''
      WHERE result = 'loss' AND match_key NOT LIKE 'legacy-%'
        AND match_key NOT IN (SELECT match_key FROM (SELECT DISTINCT match_key FROM played_matches WHERE result = 'win') w)
    `;
  }
  // Топ по умолчанию: все в рейтинге, пока сами/админ не скроют.
  await sql.unsafe("ALTER TABLE users MODIFY cis_opt_in tinyint(1) NOT NULL DEFAULT 1");
  await sql.unsafe("ALTER TABLE community MODIFY coins decimal(12,2) NOT NULL DEFAULT 0");
  await sql.unsafe("ALTER TABLE community MODIFY xp decimal(12,2) NOT NULL DEFAULT 0");
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS kill_streaks (
      steam_id varchar(20) NOT NULL PRIMARY KEY,
      streak int NOT NULL DEFAULT 0,
      updated_at datetime(3) NOT NULL DEFAULT current_timestamp(3)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS discord_link_requests (
      steam_id varchar(20) NOT NULL PRIMARY KEY,
      discord_id varchar(32) NOT NULL,
      status varchar(16) NOT NULL,
      detail varchar(40) NOT NULL DEFAULT '',
      created_at datetime(3) NOT NULL DEFAULT current_timestamp(3),
      CONSTRAINT discord_link_user FOREIGN KEY (steam_id) REFERENCES users (steam_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS tag_days (
      steam_id varchar(20) NOT NULL,
      day date NOT NULL,
      coins int NOT NULL DEFAULT 0,
      created_at datetime(3) NOT NULL DEFAULT current_timestamp(3),
      PRIMARY KEY (steam_id, day)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql.unsafe(`
    CREATE TABLE IF NOT EXISTS nick_jobs (
      id bigint NOT NULL AUTO_INCREMENT PRIMARY KEY,
      discord_id varchar(32) NOT NULL,
      steam_id varchar(20) NOT NULL,
      tag varchar(8) NOT NULL DEFAULT '',
      persona varchar(80) NOT NULL DEFAULT '',
      status varchar(12) NOT NULL DEFAULT 'pending',
      created_at datetime(3) NOT NULL DEFAULT current_timestamp(3),
      KEY nick_jobs_status (status, id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
  `);
  await sql`UPDATE users SET cis_opt_in = 1 WHERE cis_opt_in = 0`;
  await ensureDiscordUnique();
  if (config.ownerSteamId) {
    await sql`INSERT IGNORE INTO admins (steam_id) VALUES (${config.ownerSteamId})`;
  }
  await ensureKdColumn();
}

/** Один Discord — один Steam-профиль. Дубли чистим, затем ставим уникальный индекс. */
async function ensureDiscordUnique() {
  try {
    const index = await sql.unsafe<Array<{ n: number }>>(
      `SELECT COUNT(*) AS n FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'users_discord_unique'`,
    );
    if (Number(index[0]?.n)) return;
    await sql`UPDATE users SET discord_id = NULL WHERE discord_id = ''`;
    // Оставляем привязку у самого свежего профиля, остальные дубли отвязываем.
    await sql.unsafe(`
      UPDATE users u
      JOIN (
        SELECT steam_id FROM (
          SELECT steam_id,
                 ROW_NUMBER() OVER (
                   PARTITION BY discord_id
                   ORDER BY last_login_at DESC, created_at DESC, steam_id DESC
                 ) AS n
          FROM users
          WHERE discord_id IS NOT NULL AND discord_id <> ''
        ) ranked
        WHERE ranked.n > 1
      ) dup ON dup.steam_id = u.steam_id
      SET u.discord_id = NULL
    `);
    await sql.unsafe(`ALTER TABLE users ADD UNIQUE INDEX users_discord_unique (discord_id)`);
  } catch (error) {
    console.error("FOB API: уникальный индекс Discord", error instanceof Error ? error.message : error);
  }
}

async function ensureKdColumn() {
  try {
    const rows = await sql.unsafe<Array<{ n: number }>>(
      `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'server_combat' AND COLUMN_NAME = 'kd'`,
    );
    if (!Number(rows[0]?.n)) {
      await sql.unsafe(
        `ALTER TABLE server_combat ADD COLUMN kd DECIMAL(8,2)
         AS (CASE WHEN deaths = 0 THEN kills ELSE ROUND(kills / deaths, 2) END) PERSISTENT`,
      );
    }
    await sql.unsafe(`CREATE INDEX IF NOT EXISTS server_combat_kd ON server_combat (kd)`);
  } catch (error) {
    console.error("FOB API: индекс K/D", error instanceof Error ? error.message : error);
  }
}
