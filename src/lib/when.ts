/** Дата в московском времени: 2026-12-20 19:00 или 20.12.2026 19:00. */
export function parseWhen(input: string) {
  const iso = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?$/);
  const ru = input.trim().match(/^(\d{2})\.(\d{2})\.(\d{4})(?:[ T](\d{2}):(\d{2}))?$/);
  const parts = iso
    ? [Number(iso[1]), Number(iso[2]), Number(iso[3]), Number(iso[4] || 0), Number(iso[5] || 0)]
    : ru
      ? [Number(ru[3]), Number(ru[2]), Number(ru[1]), Number(ru[4] || 0), Number(ru[5] || 0)]
      : null;
  if (!parts) return 0;
  const [year, month, day, hour, minute] = parts;
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return 0;
  const stamp = Date.UTC(year, month - 1, day, hour - 3, minute);
  return Number.isFinite(stamp) ? stamp : 0;
}
