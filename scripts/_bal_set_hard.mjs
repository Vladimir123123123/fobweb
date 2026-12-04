/** Жёсткие настройки АБ: ±1, без паузы на смерть для count, большой проход. */
import fs from "fs";
import mysql from "mysql2/promise";

const env = Object.fromEntries(
  fs.readFileSync(new URL("../.env", import.meta.url), "utf8")
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const i = line.indexOf("=");
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    }),
);

const c = await mysql.createConnection(env.DATABASE_URL);
const [rows] = await c.query(`SELECT body FROM balance_settings WHERE id = 1`);
const prev = rows[0]?.body ? JSON.parse(String(rows[0].body)) : {};
const next = {
  ...prev,
  enabled: true,
  playable: ["lonestar", "valkyra"],
  countGap: 1,
  sideCap: 50,
  waitDeath: true,
  deathWindowSec: 100,
  maxMovesPerPass: 12,
  severeCount: 2,
  sustainSec: 0,
  startGraceMin: 3,
  cooldownMin: 10,
  whisper: "FOB: переведены на {team} ради баланса. Назад нельзя — 1× вернём, 2× кик.",
};
await c.query(
  `INSERT INTO balance_settings (id, body) VALUES (1, ?)
   ON DUPLICATE KEY UPDATE body = VALUES(body), updated_at = NOW(3)`,
  [JSON.stringify(next)],
);
console.log(JSON.stringify(next, null, 2));
await c.end();
