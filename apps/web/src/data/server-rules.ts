/** Этапы правил FOB #1 по календарю (МСК). */

export type RuleItem = { text: string; hi?: string[]; icon?: string };

export type RulePhase = {
  id: 1 | 2 | 3 | 4;
  name: string;
  title: string;
  /** YYYY-MM-DD inclusive, MSK. null = дата не определена. */
  from: string | null;
  until: string | null;
  summary: string;
  banWeapons: RuleItem[];
  banVehicles: RuleItem[];
  allowWeapons: RuleItem[];
  allowVehicles: RuleItem[];
};

/** Старт сезона 03 — с этой даты действует этап 1. */
export const SEASON_RULES_START = "2026-09-01";

export const PHASES: RulePhase[] = [
  {
    id: 1,
    name: "Этап 1 · Infantry Only",
    title: "FOB #1 · INFANTRY ONLY",
    from: SEASON_RULES_START,
    until: "2026-12-02",
    summary: "Только пехота и транспорт. Без снайперок, MGL и всей ударной техники.",
    banWeapons: [
      { text: "Снайперки (Snipers)", icon: "t_ui_vendor_wepn_008.webp" },
      { text: "Marksman Rifles / DMR", icon: "t_ui_vendor_wepn_015.webp" },
      { text: "MGL-40", hi: ["MGL-40"] },
    ],
    banVehicles: [
      { text: "Вся ударная техника: танки, armed helis, SPH-2, Gepard", hi: ["SPH-2", "Gepard"], icon: "t_ui_vendor_gepard.webp" },
      { text: "L2A6, T-72B3, Havoc", hi: ["L2A6", "T-72B3", "Havoc"], icon: "t_ui_vendor_havoc.webp" },
      { text: "Armed AH-6 / Lakota (миниганы нельзя)", hi: ["AH-6", "Lakota"], icon: "t_ui_vehicle_littlebird_guns_bc.webp" },
    ],
    allowWeapons: [
      { text: "Автоматы, ПП, пулемёты, дробовики", icon: "t_ui_vendor_wepn_002.webp" },
      { text: "Миномёты L81", hi: ["L81"] },
      { text: "C4, мины" },
    ],
    allowVehicles: [
      { text: "Только транспорт: Humvee, Ural, БТР / APCs", hi: ["Humvee", "Ural"], icon: "t_ui_vehicle_transport_humvee_temp_512x512.webp" },
      { text: "Безоружные вертолёты (unarmed helis)", hi: ["unarmed"], icon: "t_ui_vendoricon_rot_4.webp" },
    ],
  },
  {
    id: 2,
    name: "Этап 2 · Restricted",
    title: "FOB #1 · Phase 2 · Restricted Combat 50/50",
    from: "2026-12-03",
    until: "2099-12-31",
    summary: "Нельзя снайперки, DMR, Havoc и SPH-2. Танки, Gepard, MGL и миниганы AH-6 можно.",
    banWeapons: [
      { text: "Снайперские винтовки (Snipers)", icon: "t_ui_vendor_wepn_008.webp" },
      { text: "Снайперские винтовки марксмана (Marksman / DMR)", icon: "t_ui_vendor_wepn_015.webp" },
    ],
    banVehicles: [
      { text: "Havoc: пушка 30mm и ракеты 122mm", hi: ["Havoc", "30mm", "122mm"], icon: "t_ui_vendor_havoc.webp" },
      { text: "SPH-2 и её артиллерия", hi: ["SPH-2"], icon: "t_ui_vehicle_pvtank_temp_512x512.webp" },
    ],
    allowWeapons: [
      { text: "Автоматы, ПП, пулемёты, дробовики, пистолеты", icon: "t_ui_vendor_wepn_002.webp" },
      { text: "Гранатомёты, включая MGL", hi: ["MGL"] },
      { text: "C4, гранаты, мины, миномёты L81", hi: ["L81"] },
    ],
    allowVehicles: [
      { text: "Танки L2A6 и T-72B3, с пушками и пулемётами", hi: ["L2A6", "T-72B3"], icon: "t_ui_vendor_tnk_04.webp" },
      { text: "Flakpanzer Gepard и пушка 35mm", hi: ["Gepard", "35mm"], icon: "t_ui_vendor_gepard.webp" },
      { text: "Littlebird / AH-6 с миниганами и ракетами", hi: ["AH-6"], icon: "t_ui_vehicle_littlebird_guns_bc.webp" },
      { text: "Lakota, Humvee, Ural, БТР и остальной транспорт", hi: ["Lakota", "Humvee", "Ural"], icon: "t_ui_vehicle_ural.webp" },
    ],
  },
  {
    id: 3,
    name: "Этап 3 · Snipers open",
    title: "FOB #1 · Phase 3 · Snipers open 50/50",
    from: null,
    until: null,
    summary: "Снайперки и DMR открыты. По-прежнему нельзя SPH-2 и Havoc.",
    banWeapons: [],
    banVehicles: [
      { text: "САУ SPH-2 (артиллерия)", hi: ["SPH-2"], icon: "t_ui_vehicle_pvtank_temp_512x512.webp" },
      { text: "Ударный вертолёт Havoc", hi: ["Havoc"], icon: "t_ui_vendor_havoc.webp" },
    ],
    allowWeapons: [
      { text: "Автоматы, ПП, пулемёты, дробовики", icon: "t_ui_vendor_wepn_002.webp" },
      { text: "Снайперки и Marksman / DMR", hi: ["DMR"], icon: "t_ui_vendor_wepn_008.webp" },
      { text: "Миномёты L81", hi: ["L81"] },
      { text: "MGL-40", hi: ["MGL-40"] },
      { text: "Гранаты, C4, мины" },
    ],
    allowVehicles: [
      { text: "Танки: L2A6, T-72B3", hi: ["L2A6", "T-72B3"], icon: "t_ui_vendor_tnk_04.webp" },
      { text: "Зенитки: Gepard / Flakpanzer", hi: ["Gepard"], icon: "t_ui_vendor_gepard.webp" },
      { text: "Транспорт: Lakota, Littlebird, AH-6 (миниганы можно)", hi: ["Lakota", "Littlebird", "AH-6"], icon: "t_ui_vehicle_littlebird_guns_bc.webp" },
      { text: "Humvee, Ural, БТР M113", hi: ["Humvee", "Ural", "M113"], icon: "t_ui_vehicle_ural.webp" },
    ],
  },
  {
    id: 4,
    name: "Этап 4 · Full open",
    title: "FOB #1 · Phase 4 · Full open 50/50",
    from: null,
    until: null,
    summary: "Все оружие и техника доступны. Остаются общие правила: без читов, расизма, чат English.",
    banWeapons: [],
    banVehicles: [],
    allowWeapons: [
      { text: "Всё оружие, включая снайперки, DMR и MGL-40", icon: "t_ui_vendor_wepn_008.webp" },
      { text: "Гранаты, C4, мины, миномёты" },
    ],
    allowVehicles: [
      { text: "Вся техника, включая танки, Gepard, SPH-2, Havoc", icon: "t_ui_vendor_tnk_04.webp" },
      { text: "Транспорт и миниганы на AH-6 / Lakota — тоже можно", icon: "t_ui_vehicle_littlebird_guns_bc.webp" },
    ],
  },
];

function mskDayKey(date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Moscow",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

export function phaseForDate(date = new Date()): RulePhase {
  const day = mskDayKey(date);
  for (const phase of PHASES) {
    if (!phase.from || !phase.until) continue;
    if (day >= phase.from && day <= phase.until) return phase;
  }
  return PHASES[0];
}

export function formatRuRange(from: string | null, until: string | null): string {
  if (!from || !until) return "дата не определена";
  const fmt = (iso: string) => {
    const [y, m, d] = iso.split("-").map(Number);
    return new Intl.DateTimeFormat("ru-RU", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Europe/Moscow",
    }).format(new Date(Date.UTC(y, m - 1, d, 12)));
  };
  if (until.startsWith("2099")) return `с ${fmt(from)} · пока действует`;
  return `${fmt(from)} — ${fmt(until)}`;
}
