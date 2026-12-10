import { spawnSync } from "node:child_process";
import { createWriteStream, writeFileSync } from "node:fs";
import { mkdir, readdir, stat, unlink } from "node:fs/promises";
import { join } from "node:path";
import { finished } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { sql } from "./db.js";

// Падение по памяти пишет в текущую папку файл core на гигабайты и забивает диск.
try {
  writeFileSync("/proc/self/coredump_filter", "0");
} catch {
  // На Windows /proc нет.
}
try {
  spawnSync("prlimit", ["--pid", String(process.pid), "--core=0"], { stdio: "ignore" });
} catch {
  // В контейнере может не быть prlimit.
}

const TABLES = [
  "users",
  "admins",
  "admin_invites",
  "snapshots",
  "sync_sessions",
  "squads",
  "squad_assets",
  "squad_members",
  "squad_reports",
  "squad_slots",
  "squad_wallets",
  "squad_promos",
  "presence_days",
  "events",
  "guides",
  "community",
  "shop_settings",
  "shop_products",
  "shop_orders",
  "shop_grants",
  "shop_revokes",
  "vip_requests",
  "quests",
  "quest_runs",
  "seed_days",
  "stat_days",
  "tag_days",
  "kill_streaks",
  "nick_jobs",
  "discord_link_requests",
  "game_reserves",
  "balance_settings",
  "balance_log",
  "feed_keys",
  "feed_samples",
  "home_side",
  "played_matches",
  "server_combat",
  "server_kills",
  "server_matches",
  "server_punishments",
  "match_clock",
  "match_presence",
];

const KEEP = 7;
const PAGE = 400;
// Каждое убийство — строка. SELECT всей таблицы в память раздувает процесс до гигабайта,
// V8 делает abort, и ядро оставляет файл core. Эти строки и так живут в MySQL.
const SKIP = new Set(["server_kills"]);

function literal(value: unknown) {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "boolean") return value ? "1" : "0";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "NULL";
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) {
    const pad = (part: number, size = 2) => String(part).padStart(size, "0");
    return `'${value.getUTCFullYear()}-${pad(value.getUTCMonth() + 1)}-${pad(value.getUTCDate())} ${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}:${pad(value.getUTCSeconds())}.${pad(value.getUTCMilliseconds(), 3)}'`;
  }
  return `'${String(value).replaceAll("\\", "\\\\").replaceAll("'", "''")}'`;
}

function writeChunk(stream: ReturnType<typeof createWriteStream>, chunk: string) {
  return new Promise<void>((resolve, reject) => {
    const onError = (error: Error) => {
      stream.off("drain", done);
      reject(error);
    };
    const done = () => {
      stream.off("error", onError);
      resolve();
    };
    stream.once("error", onError);
    if (stream.write(chunk)) done();
    else stream.once("drain", done);
  });
}

export async function dumpDatabase() {
  const dir = fileURLToPath(new URL("../data/backups", import.meta.url));
  await mkdir(dir, { recursive: true });
  const stamp = new Date().toISOString().slice(0, 10);
  const file = join(dir, `wardogs-${stamp}.sql`);
  const out = createWriteStream(file);
  await writeChunk(out, "BEGIN;\n");
  for (const table of TABLES) {
    if (!/^[a-z_]+$/.test(table) || SKIP.has(table)) continue;
    const columns = await sql<{ column_name: string }[]>`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_schema = DATABASE() AND table_name = ${table}
      ORDER BY ordinal_position
    `;
    if (!columns.length) continue;
    const names = columns.map((column) => column.column_name);
    const listed = names.map((name) => `\`${name}\``).join(", ");
    const keys = await sql<{ column_name: string }[]>`
      SELECT column_name
      FROM information_schema.key_column_usage
      WHERE table_schema = DATABASE() AND table_name = ${table} AND constraint_name = 'PRIMARY'
      ORDER BY ordinal_position
    `;
    const order = (keys.length ? keys : columns).map((column) => `\`${column.column_name}\``).join(", ");
    let offset = 0;
    for (;;) {
      const rows = await sql.unsafe<Array<Record<string, unknown>>>(
        `SELECT ${listed} FROM \`${table}\` ORDER BY ${order} LIMIT ${PAGE} OFFSET ${offset}`,
      );
      if (!rows.length) break;
      let block = "";
      for (const row of rows) {
        const values = names.map((name) => literal(row[name])).join(", ");
        block += `INSERT INTO \`${table}\` (${listed}) VALUES (${values});\n`;
      }
      await writeChunk(out, block);
      if (rows.length < PAGE) break;
      offset += PAGE;
    }
  }
  await writeChunk(out, "COMMIT;\n");
  out.end();
  await finished(out);

  const files = await readdir(dir);
  const dumps = await Promise.all(files.filter((name) => name.endsWith(".sql")).map(async (name) => ({
    name,
    time: (await stat(join(dir, name))).mtimeMs,
  })));
  dumps.sort((a, b) => b.time - a.time);
  for (const old of dumps.slice(KEEP)) await unlink(join(dir, old.name));
  return file;
}
