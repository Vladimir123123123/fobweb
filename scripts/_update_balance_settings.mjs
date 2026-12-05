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

const next = {
  enabled: true,
  playable: ["lonestar", "valkyra"],
  minPlayers: 20,
  countGap: 1,
  sideCap: 50,
  scoreGap: 20,
  startGraceMin: 5,
  gearSafeMin: 6,
  sustainSec: 15,
  eloGap: 50,
  newGraceMin: 8,
  cooldownMin: 20,
  maxMovesPerPass: 4,
  maxMovesPerMatch: 80,
  tagSplitAt: 8,
  smallTagMax: 6,
  tagSlack: 3,
  severeCount: 3,
  severeElo: 150,
  skipLead: 0,
  nearCap: 40,
  whisper: "Вас перевели на {team}: {reason}",
};

const c = await mysql.createConnection(env.DATABASE_URL);
await c.query(
  `INSERT INTO balance_settings (id, body) VALUES (1, ?)
   ON DUPLICATE KEY UPDATE body = VALUES(body), updated_at = NOW(3)`,
  [JSON.stringify(next)],
);
const [rows] = await c.query(`SELECT body FROM balance_settings WHERE id = 1`);
console.log(rows[0].body);
await c.end();
