/** Полный добор server_combat + пересчёт ELO с нуля по истории матчей. */
import { sql } from "../apps/api/src/db.ts";
import { recomputeAllElo } from "../apps/api/src/elo.ts";
import { reconcileCombat } from "../apps/api/src/server-combat.ts";

async function main() {
  const started = Date.now();
  const before = await sql.unsafe<Array<{ n: number }>>(`
    SELECT COUNT(*) AS n FROM (
      SELECT steam_id FROM played_matches WHERE steam_id REGEXP '^[0-9]{17}$' AND match_key NOT LIKE 'legacy-%'
      UNION SELECT killer_steam FROM server_kills WHERE suicide = 0 AND killer_steam REGEXP '^[0-9]{17}$'
      UNION SELECT victim_steam FROM server_kills WHERE victim_steam REGEXP '^[0-9]{17}$'
    ) ids
    LEFT JOIN server_combat c ON c.steam_id = ids.steam_id
    WHERE c.steam_id IS NULL
  `);
  console.log("missingCombatBefore", Number(before[0]?.n) || 0);

  await reconcileCombat();
  const combat = await sql.unsafe<Array<{ n: number }>>(`SELECT COUNT(*) AS n FROM server_combat`);
  console.log("combatNow", Number(combat[0]?.n) || 0);

  const applied = await recomputeAllElo();
  await sql`INSERT INTO feed_keys (name, value) VALUES ('elo-v6', '1') ON DUPLICATE KEY UPDATE value = '1'`;

  const elo = await sql.unsafe<Array<{ n: number; avg: number | null }>>(`
    SELECT COUNT(*) AS n, ROUND(AVG(rating)) AS avg FROM player_elo
  `);
  const sample = await sql.unsafe<Array<{ steam_id: string; rating: number; games: number }>>(`
    SELECT steam_id, rating, games FROM player_elo ORDER BY rating DESC, games DESC LIMIT 5
  `);
  console.log(
    JSON.stringify({
      matchesApplied: applied,
      eloPlayers: Number(elo[0]?.n) || 0,
      eloAvg: Number(elo[0]?.avg) || 0,
      top: sample,
      sec: Math.round((Date.now() - started) / 1000),
    }),
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error instanceof Error ? error.stack || error.message : error);
    process.exit(1);
  });
