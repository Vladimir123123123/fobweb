/** Постоянные правила FOB #1. Этапы сезона больше не меняются. */

export type RuleItem = { text: string; hi?: string[]; icon?: string };

export type ServerRules = {
  title: string;
  summary: string;
  modePlay: string;
  modeSeed: string;
  banWeapons: RuleItem[];
  banVehicles: RuleItem[];
  allowWeapons: RuleItem[];
  allowVehicles: RuleItem[];
};

export const RULES: ServerRules = {
  title: "FOB #1 · INFANTRY ONLY",
  summary: "Только пехота и транспорт. Без снайперок, MGL и всей ударной техники. Эти правила постоянные.",
  modePlay: "Только пехотный режим (Infantry). Без MIX, без стандарта и хардкора.",
  modeSeed: "На сидинге: пехотный + Limited. Когда сервер рассижен — снова только пехотный.",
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
    { text: "C4, мины, гранаты" },
  ],
  allowVehicles: [
    { text: "Только транспорт: Humvee, Ural, БТР / APCs", hi: ["Humvee", "Ural"], icon: "t_ui_vehicle_transport_humvee_temp_512x512.webp" },
    { text: "Безоружные вертолёты (unarmed helis)", hi: ["unarmed"], icon: "t_ui_vendoricon_rot_4.webp" },
  ],
};

/** Совместимость со старыми импортами главной. */
export function phaseForDate(_date = new Date()) {
  return {
    id: 1 as const,
    name: "Infantry Only",
    title: RULES.title,
    from: null,
    until: null,
    summary: RULES.summary,
    banWeapons: RULES.banWeapons,
    banVehicles: RULES.banVehicles,
    allowWeapons: RULES.allowWeapons,
    allowVehicles: RULES.allowVehicles,
  };
}
