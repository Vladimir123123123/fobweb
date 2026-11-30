import { sql, type Sql } from "./db.js";
import { officerOf } from "./clan.js";
import { removeMedia, saveMedia } from "./media.js";

export const PROMO_PRICE = 600;
export const PROMO_DAYS = 7;

type PromoRow = {
  squad_id: number;
  image_path: string;
  until_at: Date | string;
  name?: string;
  tag?: string;
  logo_path?: string | null;
  closed?: boolean | number;
  discord_url?: string;
};

function asDate(value: Date | string | null | undefined) {
  if (value == null) return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function remainLabel(until: Date) {
  const ms = until.getTime() - Date.now();
  if (ms <= 0) return "";
  const hours = Math.floor(ms / 3_600_000);
  const days = Math.floor(hours / 24);
  const leftHours = hours % 24;
  if (days > 0) return `${days} дн. ${leftHours} ч.`;
  const mins = Math.max(1, Math.floor((ms % 3_600_000) / 60_000));
  return hours > 0 ? `${hours} ч. ${mins} мин.` : `${mins} мин.`;
}

export async function listLivePromos() {
  const rows = await sql<PromoRow[]>`
    SELECT p.squad_id, p.image_path, p.until_at,
           sq.name, sq.tag, sq.logo_path, sq.closed, sq.discord_url
    FROM squad_promos p
    JOIN squads sq ON sq.id = p.squad_id
    WHERE p.until_at > NOW(3) AND sq.status = 'approved'
    ORDER BY p.until_at DESC, p.squad_id
  `;
  return rows.map((row) => {
    const until = asDate(row.until_at);
    return {
      id: Number(row.squad_id),
      name: row.name || "",
      tag: row.tag || "",
      logo: row.logo_path ? `/api/media/${row.logo_path}` : "",
      image: `/api/media/${row.image_path}`,
      href: `/squad?id=${row.squad_id}`,
      closed: Boolean(row.closed),
      until: until ? until.toISOString() : "",
      remain: until ? remainLabel(until) : "",
    };
  });
}

export async function promoOf(squadId: number) {
  const rows = await sql<PromoRow[]>`
    SELECT squad_id, image_path, until_at
    FROM squad_promos
    WHERE squad_id = ${squadId} AND until_at > NOW(3)
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  const until = asDate(row.until_at);
  if (!until) return null;
  return {
    image: `/api/media/${row.image_path}`,
    until: until.toISOString(),
    remain: remainLabel(until),
  };
}

export async function officerPromoDesk(steamId: string) {
  const rows = await sql<Array<{
    id: number;
    name: string;
    tag: string;
    logo_path: string | null;
    banner_path: string | null;
    coins: number | null;
    image_path: string | null;
    until_at: Date | string | null;
  }>>`
    SELECT sq.id, sq.name, sq.tag, sq.logo_path, sq.banner_path,
           w.coins, p.image_path, p.until_at
    FROM squad_members m
    JOIN squads sq ON sq.id = m.squad_id
    LEFT JOIN squad_wallets w ON w.squad_id = sq.id
    LEFT JOIN squad_promos p ON p.squad_id = sq.id AND p.until_at > NOW(3)
    WHERE m.steam_id = ${steamId}
      AND m.status = 'member'
      AND m.role IN ('leader', 'deputy')
      AND sq.status = 'approved'
    ORDER BY sq.name
  `;
  return {
    price: PROMO_PRICE,
    days: PROMO_DAYS,
    squads: rows.map((row) => {
      const until = asDate(row.until_at);
      return {
        id: Number(row.id),
        name: row.name,
        tag: row.tag,
        logo: row.logo_path ? `/api/media/${row.logo_path}` : "",
        banner: row.banner_path ? `/api/media/${row.banner_path}` : "",
        coins: Number(row.coins) || 0,
        promoUntil: until ? until.toISOString() : "",
        promoRemain: until ? remainLabel(until) : "",
        promoImage: row.image_path ? `/api/media/${row.image_path}` : "",
      };
    }),
  };
}

export async function buySquadPromo(
  squadId: number,
  actor: string,
  image: { bytes: Buffer; ext: "jpg" | "png" | "webp" } | null,
) {
  const office = await officerOf(squadId, actor);
  if (!office) return { error: "forbidden" as const };
  return sql.begin(async (tx) => {
    const squad = await tx<Array<{ status: string; banner_path: string | null }>>`
      SELECT status, banner_path FROM squads WHERE id = ${squadId} FOR UPDATE
    `;
    if (!squad.length || squad[0].status !== "approved") return { error: "gone" as const };
    const current = await tx<PromoRow[]>`
      SELECT squad_id, image_path, until_at FROM squad_promos WHERE squad_id = ${squadId} FOR UPDATE
    `;
    const live = current[0] && asDate(current[0].until_at);
    const liveOk = live && live.getTime() > Date.now();
    let file = current[0]?.image_path || "";
    if (image) {
      file = saveMedia(image.bytes, image.ext);
    } else if (!file) {
      file = String(squad[0].banner_path || "");
    }
    if (!file) return { error: "image" as const };

    const paid = await tx<{ affected?: number }[]>`
      UPDATE squad_wallets SET coins = coins - ${PROMO_PRICE}
      WHERE squad_id = ${squadId} AND coins >= ${PROMO_PRICE}
    `;
    if (!paid[0]?.affected) {
      if (image) removeMedia(file);
      return { error: "poor" as const };
    }

    const base = liveOk && live ? live.getTime() : Date.now();
    const until = new Date(base + PROMO_DAYS * 86_400_000);
    const oldFile = current[0]?.image_path || "";
    await tx`
      INSERT INTO squad_promos (squad_id, image_path, until_at)
      VALUES (${squadId}, ${file}, ${until})
      ON DUPLICATE KEY UPDATE image_path = VALUES(image_path), until_at = VALUES(until_at)
    `;
    await tx`
      INSERT INTO shop_orders (steam_id, product_id, title, price, kind, days)
      VALUES (${actor}, 0, ${"Баннер сквада"}, ${PROMO_PRICE}, ${"squadpromo"}, ${PROMO_DAYS})
    `;
    const shared = oldFile && (oldFile === squad[0].banner_path || oldFile === file);
    if (image && oldFile && !shared) removeMedia(oldFile);
    return {
      error: "" as const,
      until: until.toISOString(),
      remain: remainLabel(until),
      image: `/api/media/${file}`,
    };
  });
}

export async function mediaIsLivePromo(file: string, db: Sql = sql) {
  const rows = await db`
    SELECT 1 FROM squad_promos
    WHERE image_path = ${file} AND until_at > NOW(3)
    LIMIT 1
  `;
  return rows.length > 0;
}
