export const CLASSES = [
  { id: "assault", name: "Штурмовик" },
  { id: "rifle", name: "Стрелок" },
  { id: "mg", name: "Пулемётчик" },
  { id: "support", name: "Поддержка" },
  { id: "medic", name: "Медик" },
  { id: "recon", name: "Разведчик" },
  { id: "marksman", name: "Марксман" },
  { id: "sniper", name: "Снайпер" },
  { id: "at", name: "Гранатомётчик" },
  { id: "engineer", name: "Инженер" },
] as const;

const names = new Map(CLASSES.map((item) => [item.id, item.name]));

export function className(id: string) {
  return names.get(id as (typeof CLASSES)[number]["id"]) || "";
}

export function classIds(values: readonly string[]) {
  const wanted = new Set(CLASSES.map((item) => item.id as string));
  const picked: string[] = [];
  for (const value of values) {
    if (!wanted.has(value) || picked.includes(value)) continue;
    picked.push(value);
    if (picked.length === 3) break;
  }
  return picked;
}
