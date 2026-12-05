import { sideKeyOf } from "./sides.js";

/** Минимум минут игрока в матче, чтобы строка попала в историю / винрейт / ELO. */
export const MIN_PLAY_MINUTES = 15;
/** Размер поля больше не режет статистику и ELO. Константы оставлены для старых вызовов. */
export const MIN_FIELD_HISTORY = 2;
export const MIN_FIELD_WINRATE = 0;
/** Поздний АБ-перевод в конце катки не должен дарить win/loss. */
export const LATE_AB_RESULT_MIN = 12;

/** Победа или поражение. От 15 минут в матче — результат по стороне, даже если вышел раньше. */
export function matchResult(faction: string, winner: string, left: boolean, playMinutes: number | null = null) {
  const mine = sideKeyOf(faction);
  const won = sideKeyOf(winner);
  const enough = playMinutes != null && playMinutes >= MIN_PLAY_MINUTES;
  if (!enough) return left ? "leave" : "";
  if (!mine || !won) return "";
  return mine === won ? "win" : "loss";
}

/**
 * Если в последние минуты АБ перекинул на победителей (или с победителей) —
 * для W/L берём сторону «до» перевода.
 */
export function factionAfterLateAb(
  faction: string,
  winner: string,
  lastMove: { from: string; to: string } | null,
): string {
  if (!lastMove) return faction;
  const won = sideKeyOf(winner);
  const from = sideKeyOf(lastMove.from);
  const to = sideKeyOf(lastMove.to);
  if (!won || !from || !to || from === to) return faction;
  if (to === won || from === won) return lastMove.from;
  return faction;
}

/** Нужен новый сегмент матча: другая карта или обнуление счёта (игра часто не меняет matchId). */
export function shouldRotateMatchSegment(input: {
  hasSegment: boolean;
  segmentGameId: string;
  segmentMap: string;
  lastMaxScore: number;
  gameId: string;
  map: string;
  maxScore: number;
  theater?: boolean;
}) {
  if (!input.hasSegment) return true;
  if (input.gameId && input.segmentGameId && input.gameId !== input.segmentGameId) return true;
  if (input.map && input.segmentMap && input.map !== input.segmentMap && !input.theater) return true;
  if (input.lastMaxScore >= 15 && input.maxScore <= 3) return true;
  return false;
}

/** Сколько минут игрок реально был в матче (first_seen → left_at / конец). */
export function playMinutesOf(
  firstSeen: Date | null,
  leftAt: Date | null,
  started: Date | null,
  endedAt: Date | null,
  left: boolean,
) {
  const from = firstSeen || started;
  const to = leftAt || endedAt;
  if (from && to && to.getTime() >= from.getTime()) {
    return Math.max(0, Math.round((to.getTime() - from.getTime()) / 60000));
  }
  if (!left && started && endedAt && endedAt.getTime() >= started.getTime()) {
    return Math.max(0, Math.round((endedAt.getTime() - started.getTime()) / 60000));
  }
  return null;
}
