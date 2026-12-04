import { sql, type Sql } from "./db.js";
import { VIP_ROSTER } from "./vip-roster.js";

export type Office = "leader" | "deputy";

function cleanClanTag(raw: string) {
  const tag = String(raw || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  // На сайте сквад KRIG, в никах иногда пишут KRIEG.
  if (tag === "KRIEG") return "KRIG";
  return tag;
}

function tagFromVipName(name: string) {
  const match = String(name || "").match(/\[\s*([A-Za-z0-9][A-Za-z0-9 ._-]{0,10})\s*\]/);
  return match ? cleanClanTag(match[1]) : "";
}

function endOfUtcDay(isoDate: string) {
  const text = String(isoDate || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return null;
  const until = new Date(`${text.slice(0, 10)}T23:59:59.000Z`);
  return Number.isNaN(until.getTime()) ? null : until;
}

type SlotRow = {
  id: number;
  until_at: Date | string;
  holder_steam: string | null;
  persona: string | null;
  assigned_at?: Date | string | null;
};

const HOLD_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function asDate(value: Date | string | null | undefined) {
  if (value == null) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function cooldownUntil(assignedAt: Date | string | null | undefined) {
  const stamp = asDate(assignedAt);
  if (!stamp) return null;
  const unlock = new Date(stamp.getTime() + HOLD_COOLDOWN_MS);
  return unlock.getTime() > Date.now() ? unlock : null;
}

function slotCard(row: SlotRow) {
  const until = asDate(row.until_at);
  const lockedUntil = cooldownUntil(row.assigned_at);
  return {
    id: Number(row.id),
    until: until ? until.toISOString() : "",
    holder: row.holder_steam || "",
    holderName: row.persona || row.holder_steam || "",
    assignedAt: asDate(row.assigned_at)?.toISOString() || "",
    lockedUntil: lockedUntil ? lockedUntil.toISOString() : "",
  };
}

export async function officerOf(squadId: number, steamId: string): Promise<Office | null> {
  const rows = await sql<Array<{ role: string; owner_steam_id: string }>>`
    SELECT m.role, s.owner_steam_id
    FROM squad_members m
    JOIN squads s ON s.id = m.squad_id
    WHERE m.squad_id = ${squadId} AND m.steam_id = ${steamId} AND m.status = 'member'
  `;
  const row = rows[0];
  if (!row) return null;
  if (row.owner_steam_id === steamId || row.role === "leader") return "leader";
  if (row.role === "deputy") return "deputy";
  return null;
}

/** Участник переводит свои очки сообщества в казну сквада. */
export async function depositClanPoints(squadId: number, steamId: string, amount: number) {
  if (!Number.isInteger(squadId) || squadId < 1) return { error: "bad_request" as const };
  if (!Number.isInteger(amount) || amount < 1 || amount > 1_000_000) return { error: "bad_request" as const };
  return sql.begin(async (tx) => {
    const seat = await tx<Array<{ squad_id: number }>>`
      SELECT squad_id
      FROM squad_members
      WHERE steam_id = ${steamId} AND squad_id = ${squadId} AND status = 'member'
      LIMIT 1
      FOR UPDATE
    `;
    const squad = await tx<Array<{ id: number }>>`
      SELECT id FROM squads WHERE id = ${squadId} AND status = 'approved' LIMIT 1
    `;
    if (!seat.length || !squad.length) return { error: "forbidden" as const };
    const paid = await tx<{ affected?: number }[]>`
      UPDATE community SET coins = coins - ${amount}
      WHERE steam_id = ${steamId} AND coins >= ${amount}
    `;
    if (!paid[0]?.affected) return { error: "poor" as const };
    await tx`
      INSERT INTO squad_wallets (squad_id, coins) VALUES (${squadId}, ${amount})
      ON DUPLICATE KEY UPDATE coins = coins + ${amount}
    `;
    const wallet = await tx<Array<{ coins: number }>>`SELECT coins FROM squad_wallets WHERE squad_id = ${squadId}`;
    const mine = await tx<Array<{ coins: number }>>`SELECT coins FROM community WHERE steam_id = ${steamId}`;
    return { error: "" as const, coins: Number(wallet[0]?.coins) || 0, purse: Number(mine[0]?.coins) || 0 };
  });
}

async function offer(tx: Sql = sql) {
  const rows = await tx<Array<{ id: number; price: number; days: number; title: string }>>`
    SELECT id, price, days, title
    FROM shop_products
    WHERE kind = 'clanvip' AND hidden = 0
    ORDER BY sort_order, id
    LIMIT 1
  `;
  const row = rows[0];
  if (!row || Number(row.price) < 1 || Number(row.days) < 1) return null;
  return { id: Number(row.id), price: Number(row.price), days: Number(row.days), title: row.title };
}

async function liveSlots(squadId: number) {
  return sql<SlotRow[]>`
    SELECT sl.id, sl.until_at, sl.holder_steam, sl.assigned_at, u.persona
    FROM squad_slots sl
    LEFT JOIN users u ON u.steam_id = sl.holder_steam
    WHERE sl.squad_id = ${squadId} AND sl.until_at > NOW(3)
    ORDER BY sl.until_at, sl.id
  `;
}

export async function clanView(squadId: number, office: Office | null, shareWallet = false) {
  const slots = (await liveSlots(squadId)).map(slotCard).filter((slot) => slot.until);
  if (!office && !shareWallet) return { slots };
  const money = await sql<Array<{ coins: number }>>`SELECT coins FROM squad_wallets WHERE squad_id = ${squadId}`;
  const product = office ? await offer() : null;
  return {
    slots,
    coins: Number(money[0]?.coins) || 0,
    price: product?.price ?? 0,
    days: product?.days ?? 0,
    rubSlot: 300,
    rubMin: 10,
  };
}

async function queueRevoke(tx: Sql, steamId: string, until: Date) {
  const users = await tx<Array<{ discord_id: string | null }>>`
    SELECT discord_id FROM users WHERE steam_id = ${steamId}
  `;
  const discordId = String(users[0]?.discord_id || "");
  if (!/^\d+$/.test(discordId)) return;
  await tx`
    INSERT INTO shop_revokes (discord_id, until_at, status)
    VALUES (${discordId}, ${until}, ${"pending"})
  `;
}

/** Слот кончился или сменился носитель: роль в Discord снимается, резерв на сервере уходит в очередь снятия. */
async function endSlot(tx: Sql, steamId: string, until: Date, slotId: number) {
  await queueRevoke(tx, steamId, until);
  await tx`
    UPDATE shop_grants SET status = 'cancelled'
    WHERE steam_id = ${steamId} AND kind = 'clanvip' AND status IN ('wait', 'pending')
      AND (until_at IS NULL OR ABS(TIMESTAMPDIFF(SECOND, until_at, ${until})) <= 5)
  `;
  await tx`
    UPDATE game_reserves SET status = 'drop'
    WHERE slot_id = ${slotId} AND status IN ('add', 'live')
  `;
}

async function clearHolder(tx: Sql, squadId: number, steamId: string) {
  const slots = await tx<SlotRow[]>`
    SELECT id, until_at, holder_steam, assigned_at, NULL AS persona
    FROM squad_slots
    WHERE squad_id = ${squadId} AND holder_steam = ${steamId}
    FOR UPDATE
  `;
  for (const slot of slots) {
    const until = asDate(slot.until_at);
    if (until) await endSlot(tx, steamId, until, Number(slot.id));
    await tx`UPDATE squad_slots SET holder_steam = NULL, assigned_at = NULL WHERE id = ${slot.id}`;
  }
}

export async function buyClanSlot(squadId: number, steamId: string) {
  const office = await officerOf(squadId, steamId);
  if (!office) return { error: "forbidden" as const };
  return sql.begin(async (tx) => {
    const product = await offer(tx);
    if (!product) return { error: "closed" as const };
    const paid = await tx<{ affected?: number }[]>`
      UPDATE squad_wallets SET coins = coins - ${product.price}
      WHERE squad_id = ${squadId} AND coins >= ${product.price}
    `;
    if (!paid[0]?.affected) return { error: "poor" as const };
    const until = new Date(Date.now() + product.days * 86_400_000);
    await tx`
      INSERT INTO squad_slots (squad_id, until_at, holder_steam, assigned_at)
      VALUES (${squadId}, ${until}, NULL, NULL)
    `;
    await tx`
      INSERT INTO shop_orders (steam_id, product_id, title, price, kind, days)
      VALUES (${steamId}, ${product.id}, ${product.title}, ${product.price}, ${"clanvip"}, ${product.days})
    `;
    return { error: "" as const };
  });
}

/** Админ выдаёт квоту слотов на N дней — без казны. Лидер/зам сами назначают носителей. */
export async function adminGrantSlots(squadId: number, count: number, days: number) {
  if (!Number.isInteger(squadId) || squadId < 1) return { error: "bad_request" as const };
  if (!Number.isInteger(count) || count < 1 || count > 100) return { error: "bad_request" as const };
  if (!Number.isInteger(days) || days < 1 || days > 366) return { error: "bad_request" as const };
  const squad = await sql`SELECT id FROM squads WHERE id = ${squadId} AND status = 'approved'`;
  if (!squad.length) return { error: "gone" as const };
  const until = new Date(Date.now() + days * 86_400_000);
  await sql.begin(async (tx) => {
    for (let i = 0; i < count; i += 1) {
      await tx`
        INSERT INTO squad_slots (squad_id, until_at, holder_steam, assigned_at)
        VALUES (${squadId}, ${until}, NULL, NULL)
      `;
    }
  });
  return { error: "" as const, until: until.toISOString(), count, days };
}

export async function memberHasStats(steamId: string, db: Sql = sql) {
  const rows = await db`SELECT 1 FROM snapshots WHERE steam_id = ${steamId} LIMIT 1`;
  return rows.length > 0;
}

/** Очередь для бота: Discord-ник [TAG] ник (имя). Без discord_id — пропускаем. */
export async function queueDiscordNick(steamId: string, tag: string) {
  if (!/^\d{17}$/.test(steamId)) return false;
  const cleanTag = String(tag || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  const rows = await sql<Array<{ discord_id: string | null; persona: string | null; discord_name: string | null }>>`
    SELECT discord_id, persona, discord_name FROM users WHERE steam_id = ${steamId} LIMIT 1
  `;
  const discordId = String(rows[0]?.discord_id || "");
  if (!/^\d{5,32}$/.test(discordId)) return false;
  const persona = String(rows[0]?.persona || rows[0]?.discord_name || "")
    .trim()
    .slice(0, 80);
  const pending = await sql`
    SELECT id FROM nick_jobs
    WHERE discord_id = ${discordId} AND steam_id = ${steamId} AND tag = ${cleanTag} AND status = 'pending'
    LIMIT 1
  `;
  if (pending.length) return false;
  await sql`
    INSERT INTO nick_jobs (discord_id, steam_id, tag, persona, status)
    VALUES (${discordId}, ${steamId}, ${cleanTag}, ${persona}, ${"pending"})
  `;
  return true;
}

/** Разовая/ручная очередь: все участники одобренных сквадов с привязкой Discord. */
export async function enqueueSquadNickBackfill() {
  const rows = await sql<Array<{ steam_id: string; tag: string }>>`
    SELECT m.steam_id, UPPER(s.tag) AS tag
    FROM squad_members m
    JOIN squads s ON s.id = m.squad_id AND s.status = 'approved'
    JOIN users u ON u.steam_id = m.steam_id
    WHERE m.status = 'member'
      AND u.discord_id IS NOT NULL AND u.discord_id <> ''
  `;
  let queued = 0;
  for (const row of rows) {
    if (await queueDiscordNick(String(row.steam_id), String(row.tag || ""))) queued += 1;
  }
  return { members: rows.length, queued };
}

/** Носители активных клановых слотов сайта + VIP_ROSTER с [TAG] → роль в Discord. */
export async function activeClanSlotHolders() {
  const rows = await sql<
    Array<{ discord_id: string; tag: string; until_at: Date | string; steam_id: string }>
  >`
    SELECT u.discord_id, UPPER(s.tag) AS tag, sl.until_at, sl.holder_steam AS steam_id
    FROM squad_slots sl
    JOIN squads s ON s.id = sl.squad_id AND s.status = 'approved'
    JOIN users u ON u.steam_id = sl.holder_steam
    WHERE sl.until_at > NOW(3)
      AND sl.holder_steam IS NOT NULL
      AND u.discord_id IS NOT NULL AND u.discord_id <> ''
    ORDER BY s.tag, sl.until_at
  `;
  const byDiscord = new Map<string, { discordId: string; steamId: string; tag: string; until: string }>();
  for (const row of rows) {
    const until = row.until_at instanceof Date ? row.until_at : new Date(row.until_at);
    const discordId = String(row.discord_id);
    const tag = cleanClanTag(String(row.tag || ""));
    if (!tag || !/^\d+$/.test(discordId) || Number.isNaN(until.getTime())) continue;
    byDiscord.set(discordId, {
      discordId,
      steamId: String(row.steam_id),
      tag,
      until: until.toISOString(),
    });
  }

  const rosterSteam = [...new Set(VIP_ROSTER.map((row) => row.steamId).filter((id) => /^\d{17}$/.test(id)))];
  if (rosterSteam.length) {
    const placeholders = rosterSteam.map(() => "?").join(",");
    const linked = await sql.unsafe<Array<{ steam_id: string; discord_id: string | null }>>(
      `SELECT steam_id, discord_id FROM users WHERE steam_id IN (${placeholders})`,
      rosterSteam,
    );
    const discordBySteam = new Map(
      linked.map((row) => [String(row.steam_id), String(row.discord_id || "")]),
    );
    const now = Date.now();
    for (const card of VIP_ROSTER) {
      // Только клановый VIP из списка — личный VIP с [TAG] в нике роль клана не получает.
      if (card.kind !== "clanvip") continue;
      const tag = tagFromVipName(card.name);
      if (!tag) continue;
      const until = endOfUtcDay(card.until);
      if (!until || until.getTime() <= now) continue;
      const steamId = String(card.steamId || "");
      const discordId = discordBySteam.get(steamId) || "";
      if (!/^\d{17}$/.test(steamId) || !/^\d+$/.test(discordId)) continue;
      const prev = byDiscord.get(discordId);
      if (prev && new Date(prev.until).getTime() >= until.getTime()) continue;
      byDiscord.set(discordId, {
        discordId,
        steamId,
        tag,
        until: until.toISOString(),
      });
    }
  }

  return [...byDiscord.values()].sort((a, b) => a.tag.localeCompare(b.tag) || a.discordId.localeCompare(b.discordId));
}

export async function pendingNickJobs() {
  const rows = await sql<
    Array<{ id: number; discord_id: string; steam_id: string; tag: string; persona: string }>
  >`
    SELECT id, discord_id, steam_id, tag, persona
    FROM nick_jobs
    WHERE status = 'pending'
    ORDER BY id
    LIMIT 40
  `;
  return rows.map((row) => ({
    id: Number(row.id),
    discordId: String(row.discord_id),
    steamId: String(row.steam_id),
    tag: String(row.tag || ""),
    persona: String(row.persona || ""),
  }));
}

export async function finishNickJob(id: number) {
  const updated = await sql<{ affected?: number }[]>`
    UPDATE nick_jobs SET status = 'done' WHERE id = ${id} AND status = 'pending'
  `;
  return Boolean(updated[0]?.affected);
}

export async function addMember(squadId: number, actor: string, target: string) {
  const office = await officerOf(squadId, actor);
  if (!office) return { error: "forbidden" as const };
  if (!/^\d{17}$/.test(target) || target === actor) return { error: "bad_request" as const };
  const result = await sql.begin(async (tx) => {
    const squad = await tx<Array<{ status: string; tag: string }>>`
      SELECT status, tag FROM squads WHERE id = ${squadId} FOR UPDATE
    `;
    if (!squad.length || squad[0].status !== "approved") return { error: "gone" as const, tag: "" };
    const seat = await tx<Array<{ squad_id: number; status: string; role: string }>>`
      SELECT squad_id, status, role FROM squad_members WHERE steam_id = ${target} FOR UPDATE
    `;
    if (seat.some((row) => row.status === "member" && Number(row.squad_id) === squadId)) {
      return { error: "already" as const, tag: "" };
    }
    if (seat.some((row) => row.status === "member" && Number(row.squad_id) !== squadId)) {
      return { error: "elsewhere" as const, tag: "" };
    }
    await tx`DELETE FROM squad_members WHERE steam_id = ${target}`;
    await tx`
      INSERT INTO squad_members (squad_id, steam_id, role, status, joined_at)
      VALUES (${squadId}, ${target}, 'member', 'member', NOW(3))
    `;
    return { error: "" as const, tag: String(squad[0].tag || "") };
  });
  if (!result.error) await queueDiscordNick(target, result.tag);
  return { error: result.error };
}

export async function assignClanSlot(squadId: number, actor: string, slotId: number, target: string) {
  const office = await officerOf(squadId, actor);
  if (!office) return { error: "forbidden" as const };
  if (!/^\d{17}$/.test(target)) return { error: "bad_request" as const };
  return sql.begin(async (tx) => {
    const slots = await tx<SlotRow[]>`
      SELECT id, until_at, holder_steam, assigned_at, NULL AS persona
      FROM squad_slots
      WHERE id = ${slotId} AND squad_id = ${squadId}
      FOR UPDATE
    `;
    const slot = slots[0];
    const until = slot ? asDate(slot.until_at) : null;
    if (!slot || !until || until.getTime() <= Date.now()) return { error: "gone" as const };
    if (slot.holder_steam) return { error: "taken" as const };
    const members = await tx<Array<{ role: string }>>`
      SELECT role FROM squad_members
      WHERE squad_id = ${squadId} AND steam_id = ${target} AND status = 'member'
      FOR UPDATE
    `;
    if (!members.length) return { error: "gone" as const };
    if (!(await memberHasStats(target, tx))) return { error: "inactive" as const };
    const held = await tx<Array<{ id: number }>>`
      SELECT id FROM squad_slots
      WHERE squad_id = ${squadId} AND holder_steam = ${target} AND until_at > NOW(3)
      LIMIT 1
    `;
    if (held.length) return { error: "held" as const };
    const linked = await tx<Array<{ discord_id: string | null; persona: string | null }>>`
      SELECT discord_id, persona FROM users WHERE steam_id = ${target}
    `;
    const squadMeta = await tx<Array<{ tag: string }>>`
      SELECT tag FROM squads WHERE id = ${squadId} LIMIT 1
    `;
    const squadTag = String(squadMeta[0]?.tag || "")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8);
    const discordId = String(linked[0]?.discord_id || "");
    const hasDiscord = /^\d+$/.test(discordId);
    const persona = String(linked[0]?.persona || target).slice(0, 80);
    const product = await offer(tx);
    const days = Math.max(1, Math.ceil((until.getTime() - Date.now()) / 86_400_000));
    const order = await tx`
      INSERT INTO shop_orders (steam_id, product_id, title, price, kind, days)
      VALUES (${target}, ${product?.id ?? 0}, ${"Клановый слот"}, 0, ${"clanvip"}, ${days})
    `;
    await tx`
      INSERT INTO shop_grants (order_id, steam_id, discord_id, kind, days, status, until_at, squad_tag)
      VALUES (
        ${Number(order[0]?.id ?? 0)},
        ${target},
        ${hasDiscord ? discordId : ""},
        ${"clanvip"},
        ${days},
        ${hasDiscord ? "pending" : "wait"},
        ${until},
        ${squadTag || null}
      )
    `;
    await tx`
      INSERT INTO game_reserves (steam_id, persona, until_at, status, source, slot_id)
      VALUES (${target}, ${persona}, ${until}, ${"add"}, ${"clan"}, ${slotId})
    `;
    await tx`
      UPDATE squad_slots
      SET holder_steam = ${target}, assigned_at = NOW(3)
      WHERE id = ${slotId}
    `;
    return { error: "" as const, discord: hasDiscord };
  });
}

export async function clearClanSlot(squadId: number, actor: string, slotId: number) {
  const office = await officerOf(squadId, actor);
  if (!office) return { error: "forbidden" as const };
  return sql.begin(async (tx) => {
    const slots = await tx<SlotRow[]>`
      SELECT id, until_at, holder_steam, assigned_at, NULL AS persona
      FROM squad_slots WHERE id = ${slotId} AND squad_id = ${squadId} FOR UPDATE
    `;
    const slot = slots[0];
    const until = slot ? asDate(slot.until_at) : null;
    if (!slot || !until) return { error: "gone" as const };
    if (!slot.holder_steam) return { error: "" as const };
    if (cooldownUntil(slot.assigned_at)) return { error: "cooldown" as const };
    await endSlot(tx, slot.holder_steam, until, slotId);
    await tx`UPDATE squad_slots SET holder_steam = NULL, assigned_at = NULL WHERE id = ${slotId}`;
    return { error: "" as const };
  });
}

export async function setDeputy(squadId: number, actor: string, target: string, deputy: boolean) {
  const office = await officerOf(squadId, actor);
  if (!office) return { error: "forbidden" as const };
  if (!/^\d{17}$/.test(target) || target === actor) return { error: "bad_request" as const };
  const role = deputy ? "deputy" : "member";
  const updated = await sql<{ affected?: number }[]>`
    UPDATE squad_members SET role = ${role}
    WHERE squad_id = ${squadId} AND steam_id = ${target} AND status = 'member' AND role <> 'leader'
  `;
  if (!updated[0]?.affected) return { error: "gone" as const };
  return { error: "" as const };
}

export async function removeMember(squadId: number, actor: string, target: string) {
  const office = await officerOf(squadId, actor);
  if (!office) return { error: "forbidden" as const };
  if (!/^\d{17}$/.test(target) || target === actor) return { error: "bad_request" as const };
  const result = await sql.begin(async (tx) => {
    const rows = await tx<Array<{ role: string }>>`
      SELECT role FROM squad_members
      WHERE squad_id = ${squadId} AND steam_id = ${target} AND status = 'member'
      FOR UPDATE
    `;
    if (!rows.length || rows[0].role === "leader") return { error: "gone" as const };
    await clearHolder(tx, squadId, target);
    await tx`
      DELETE FROM squad_members
      WHERE squad_id = ${squadId} AND steam_id = ${target} AND role <> 'leader'
    `;
    return { error: "" as const };
  });
  if (!result.error) await queueDiscordNick(target, "");
  return result;
}

export async function disbandSquad(squadId: number, actor: string) {
  const office = await officerOf(squadId, actor);
  if (office !== "leader") return { error: "forbidden" as const };
  return sql.begin(async (tx) => {
    const slots = await tx<SlotRow[]>`
      SELECT id, until_at, holder_steam, assigned_at, NULL AS persona
      FROM squad_slots
      WHERE squad_id = ${squadId} AND holder_steam IS NOT NULL
      FOR UPDATE
    `;
    for (const slot of slots) {
      const until = asDate(slot.until_at);
      if (slot.holder_steam && until) await endSlot(tx, slot.holder_steam, until, Number(slot.id));
    }
    const removed = await tx<{ affected?: number }[]>`DELETE FROM squads WHERE id = ${squadId}`;
    if (!removed[0]?.affected) return { error: "gone" as const };
    return { error: "" as const };
  });
}

export async function pendingRevokes() {
  const rows = await sql<Array<{ id: number; discord_id: string; until_at: Date | string }>>`
    SELECT id, discord_id, until_at
    FROM shop_revokes
    WHERE status = 'pending'
    ORDER BY id
    LIMIT 20
  `;
  return rows.flatMap((row) => {
    const until = asDate(row.until_at);
    if (!until) return [];
    return [{ id: Number(row.id), discordId: String(row.discord_id), until: until.toISOString() }];
  });
}

export async function finishRevoke(id: number) {
  const updated = await sql<{ affected?: number }[]>`
    UPDATE shop_revokes SET status = 'done' WHERE id = ${id} AND status = 'pending'
  `;
  return Boolean(updated[0]?.affected);
}

/** Привязка Discord позже: ждущая роль кланового VIP уходит боту. */
export async function promoteClanGrants(steamId: string, discordId: string) {
  if (!/^\d{17}$/.test(steamId) || !/^\d+$/.test(discordId)) return 0;
  const updated = await sql<{ affected?: number }[]>`
    UPDATE shop_grants
    SET discord_id = ${discordId}, status = 'pending'
    WHERE steam_id = ${steamId} AND kind = 'clanvip' AND status = 'wait'
      AND (until_at IS NULL OR until_at > NOW(3))
  `;
  return Number(updated[0]?.affected) || 0;
}

/** Носитель слота на сайте без строки в game_reserves — карточка VIP есть, на сервере резерва нет. */
export async function ensureSlotReserves() {
  const missing = await sql<Array<{
    slot_id: number;
    holder_steam: string;
    until_at: Date | string;
    persona: string | null;
  }>>`
    SELECT sl.id AS slot_id, sl.holder_steam, sl.until_at,
           COALESCE(NULLIF(u.persona, ''), sl.holder_steam) AS persona
    FROM squad_slots sl
    LEFT JOIN users u ON u.steam_id = sl.holder_steam
    WHERE sl.holder_steam IS NOT NULL
      AND sl.until_at > NOW(3)
      AND NOT EXISTS (
        SELECT 1 FROM game_reserves gr
        WHERE gr.steam_id = sl.holder_steam
          AND gr.status IN ('add', 'live')
          AND gr.until_at > NOW(3)
      )
  `;
  for (const row of missing) {
    const steam = String(row.holder_steam || "");
    if (!/^\d{17}$/.test(steam)) continue;
    const until = asDate(row.until_at);
    if (!until) continue;
    const persona = String(row.persona || steam).replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80) || steam;
    await sql`
      INSERT INTO game_reserves (steam_id, persona, until_at, status, source, slot_id)
      VALUES (${steam}, ${persona}, ${until}, ${"add"}, ${"clan"}, ${Number(row.slot_id)})
    `;
  }
  return missing.length;
}

export async function openReserves() {
  await ensureSlotReserves();
  const rows = await sql<Array<{ id: number; steam_id: string; persona: string; until_at: Date | string; status: string }>>`
    SELECT id, steam_id, persona, until_at, status
    FROM game_reserves
    WHERE status IN ('add', 'live', 'drop')
    ORDER BY id
    LIMIT 80
  `;
  return rows.flatMap((row) => {
    const until = asDate(row.until_at);
    if (!until) return [];
    return [{
      id: Number(row.id),
      steamId: String(row.steam_id),
      persona: String(row.persona || ""),
      until: until.toISOString(),
      status: String(row.status),
    }];
  });
}

export async function ackReserves(live: number[], done: number[]) {
  for (const id of live) {
    await sql`UPDATE game_reserves SET status = 'live' WHERE id = ${id} AND status = 'add'`;
  }
  for (const id of done) {
    await sql`UPDATE game_reserves SET status = 'done' WHERE id = ${id} AND status IN ('add', 'live', 'drop')`;
  }
}

/** Тикет уже записал резерв на сервер. Сайт помнит срок, чтобы бот снял его, и роль, если Discord ещё нет. */
export async function noteTicketReserve(input: {
  steamId: string;
  persona: string;
  until: Date;
  discordId: string;
  days: number;
  tag: string;
  role: "" | "pending" | "wait";
}) {
  const persona = input.persona.replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80) || input.steamId;
  await sql`
    INSERT INTO game_reserves (steam_id, persona, until_at, status, source, slot_id)
    VALUES (${input.steamId}, ${persona}, ${input.until}, ${"live"}, ${"ticket"}, NULL)
  `;
  if (input.role !== "pending" && input.role !== "wait") return;
  const discordId = input.role === "pending" && /^\d+$/.test(input.discordId) ? input.discordId : "";
  if (input.role === "pending" && !discordId) return;
  const existing = await sql`
    SELECT id FROM shop_grants
    WHERE steam_id = ${input.steamId} AND kind = 'clanvip' AND status IN ('wait', 'pending')
      AND (until_at IS NULL OR until_at > NOW(3))
    LIMIT 1
  `;
  if (existing.length) return;
  const days = Math.max(1, Math.min(366, Math.trunc(input.days) || 1));
  const tag = input.tag.replace(/[^\w-]/g, "").slice(0, 16);
  const order = await sql`
    INSERT INTO shop_orders (steam_id, product_id, title, price, kind, days)
    VALUES (${input.steamId}, ${0}, ${"Клановый слот"}, 0, ${"clanvip"}, ${days})
  `;
  await sql`
    INSERT INTO shop_grants (order_id, steam_id, discord_id, kind, days, status, until_at, squad_tag)
    VALUES (
      ${Number(order[0]?.id ?? 0)}, ${input.steamId}, ${discordId}, ${"clanvip"}, ${days},
      ${input.role}, ${input.until}, ${tag || null}
    )
  `;
}

/** Рамка профиля: clanvip важнее личного vip. */
export async function vipBadgeOf(steamId: string): Promise<"vip" | "clanvip" | null> {
  if (!/^\d{17}$/.test(steamId)) return null;
  const clan = await sql`SELECT 1 FROM squad_slots WHERE holder_steam = ${steamId} AND until_at > NOW(3) LIMIT 1`;
  if (clan.length) return "clanvip";
  const grants = await sql<Array<{ kind: string }>>`
    SELECT kind FROM shop_grants
    WHERE steam_id = ${steamId}
      AND status IN ('done', 'pending')
      AND (until_at IS NULL OR until_at > NOW(3))
    ORDER BY id DESC
    LIMIT 20
  `;
  if (grants.some((row) => row.kind === "clanvip")) return "clanvip";
  if (grants.some((row) => row.kind === "vip")) return "vip";
  const side = await sql<Array<{ vips: string | null }>>`SELECT vips FROM home_side WHERE id = 1`;
  const raw = side[0]?.vips;
  if (!raw) return null;
  try {
    const list = JSON.parse(raw) as Array<{ steamId?: string; kind?: string; until?: string }>;
    if (!Array.isArray(list)) return null;
    const today = new Date().toISOString().slice(0, 10);
    const hit = list.find((row) => row.steamId === steamId && (!row.until || row.until >= today));
    if (!hit) return null;
    return hit.kind === "clanvip" ? "clanvip" : "vip";
  } catch {
    return null;
  }
}
