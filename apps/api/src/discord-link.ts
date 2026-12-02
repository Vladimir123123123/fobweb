import { sql } from "./db.js";

export type DiscordLinkView = {
  status: "linked" | "pending" | "dm" | "failed" | "taken" | "bad";
  discordId: string;
  detail: string;
};

const SNOWFLAKE = /^\d{17,20}$/;

function view(status: DiscordLinkView["status"], discordId = "", detail = ""): DiscordLinkView {
  return { status, discordId, detail };
}

export async function discordLinkState(steamId: string): Promise<DiscordLinkView | null> {
  const rows = await sql<Array<{ discord_id: string; status: string; detail: string }>>`
    SELECT discord_id, status, detail
    FROM discord_link_requests
    WHERE steam_id = ${steamId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  const status = row.status === "dm" || row.status === "failed" || row.status === "pending" ? row.status : "pending";
  return view(status, String(row.discord_id), String(row.detail || ""));
}

export async function startDiscordLink(steamId: string, discordId: string): Promise<DiscordLinkView> {
  if (!SNOWFLAKE.test(discordId)) return view("bad");
  const own = await sql<Array<{ discord_id: string | null }>>`
    SELECT discord_id FROM users WHERE steam_id = ${steamId} LIMIT 1
  `;
  if (String(own[0]?.discord_id || "") === discordId) return view("linked", discordId);
  const taken = await sql<Array<{ steam_id: string }>>`
    SELECT steam_id FROM users WHERE discord_id = ${discordId} AND steam_id <> ${steamId} LIMIT 1
  `;
  if (taken.length) return view("taken", discordId);
  const waiting = await sql<Array<{ steam_id: string }>>`
    SELECT steam_id FROM discord_link_requests
    WHERE discord_id = ${discordId} AND steam_id <> ${steamId} AND status IN ('pending', 'dm')
    LIMIT 1
  `;
  if (waiting.length) return view("taken", discordId);
  const current = await sql<Array<{ discord_id: string; status: string; created_at: Date | string }>>`
    SELECT discord_id, status, created_at FROM discord_link_requests WHERE steam_id = ${steamId} LIMIT 1
  `;
  const same = current[0];
  if (same && String(same.discord_id) === discordId && same.status === "dm") {
    const at = new Date(same.created_at).getTime();
    if (Number.isFinite(at) && Date.now() - at < 10 * 60 * 1000) return view("dm", discordId);
  }
  await sql`
    INSERT INTO discord_link_requests (steam_id, discord_id, status, detail)
    VALUES (${steamId}, ${discordId}, 'pending', '')
    ON DUPLICATE KEY UPDATE
      discord_id = VALUES(discord_id),
      status = 'pending',
      detail = '',
      created_at = CURRENT_TIMESTAMP(3)
  `;
  return view("pending", discordId);
}

export async function clearDiscordLink(steamId: string) {
  await sql`UPDATE users SET discord_id = NULL, discord_name = NULL WHERE steam_id = ${steamId}`;
  await sql`DELETE FROM discord_link_requests WHERE steam_id = ${steamId}`;
}

export async function pendingDiscordLinks() {
  const rows = await sql<Array<{ steam_id: string; discord_id: string; persona: string | null }>>`
    SELECT r.steam_id, r.discord_id, u.persona
    FROM discord_link_requests r
    JOIN users u ON u.steam_id = r.steam_id
    WHERE r.status = 'pending'
    ORDER BY r.created_at
    LIMIT 20
  `;
  return rows.map((row) => ({
    steamId: String(row.steam_id),
    discordId: String(row.discord_id),
    persona: String(row.persona || "Steam"),
  }));
}

export async function markDiscordDm(steamId: string, discordId: string) {
  const rows = await sql`
    UPDATE discord_link_requests
    SET status = 'dm', detail = ''
    WHERE steam_id = ${steamId} AND discord_id = ${discordId} AND status = 'pending'
  `;
  return rows.length > 0;
}

export async function failDiscordLink(steamId: string, discordId: string, detail: string) {
  const reason = detail.replace(/[^a-z_]/g, "").slice(0, 40) || "failed";
  await sql`
    UPDATE discord_link_requests
    SET status = 'failed', detail = ${reason}
    WHERE steam_id = ${steamId} AND discord_id = ${discordId}
  `;
}

export async function confirmDiscordLink(discordId: string, discordName: string) {
  if (!SNOWFLAKE.test(discordId)) return { ok: false as const, error: "bad" };
  const rows = await sql<Array<{ steam_id: string }>>`
    SELECT steam_id FROM discord_link_requests
    WHERE discord_id = ${discordId} AND status IN ('pending', 'dm')
    ORDER BY created_at DESC
    LIMIT 1
  `;
  const steamId = String(rows[0]?.steam_id || "");
  if (!steamId) return { ok: false as const, error: "gone" };
  const taken = await sql<Array<{ steam_id: string }>>`
    SELECT steam_id FROM users WHERE discord_id = ${discordId} AND steam_id <> ${steamId} LIMIT 1
  `;
  if (taken.length) {
    await failDiscordLink(steamId, discordId, "taken");
    return { ok: false as const, error: "taken" };
  }
  const name = discordName.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80);
  await sql`
    UPDATE users SET discord_id = ${discordId}, discord_name = ${name || null}
    WHERE steam_id = ${steamId}
  `;
  await sql`DELETE FROM discord_link_requests WHERE steam_id = ${steamId} OR discord_id = ${discordId}`;
  return { ok: true as const, steamId };
}

export async function denyDiscordLink(discordId: string) {
  if (!SNOWFLAKE.test(discordId)) return { ok: false as const };
  const rows = await sql`
    UPDATE discord_link_requests
    SET status = 'failed', detail = 'denied'
    WHERE discord_id = ${discordId} AND status IN ('pending', 'dm')
  `;
  return { ok: rows.length > 0 };
}
