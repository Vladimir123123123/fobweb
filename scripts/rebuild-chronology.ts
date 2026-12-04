import { rebuildChronology } from "../apps/api/src/chronology.ts";
import { sql } from "../apps/api/src/db.ts";
import { recomputeAllElo } from "../apps/api/src/elo.ts";

async function main() {
  const started = Date.now();
  const stats = await rebuildChronology((line) => {
    console.log(new Date().toISOString().slice(11, 19), line);
  });
  console.log("chronology", JSON.stringify(stats));
  const applied = await recomputeAllElo();
  await sql`INSERT IGNORE INTO feed_keys (name, value) VALUES ('elo-v5', '1')`;
  const span = await sql.unsafe(`
    SELECT COUNT(*) AS rows_n,
           COUNT(DISTINCT match_key) AS matches_n,
           COUNT(DISTINCT steam_id) AS players_n,
           MIN(ended_at) AS first_at,
           MAX(ended_at) AS last_at
    FROM played_matches
    WHERE match_key LIKE 'nw:%'
  `);
  console.log("nw", JSON.stringify(span), "elo", applied, "sec", Math.round((Date.now() - started) / 1000));
}

main().then(() => process.exit(0)).catch((error) => {
  console.error(error instanceof Error ? error.stack || error.message : "rebuild failed");
  process.exit(1);
});
