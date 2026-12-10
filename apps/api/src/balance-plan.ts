/** Кого переводить между сторонами. Без базы и без сервера — так правила можно прогнать отдельно.
 *
 * До staffUntil людей — только число на сторонах, и только кто ещё без закупа.
 * Дальше молодых докидываем на меньшую сторону, пока на ней меньше refillTo.
 * Люди (±countGap): сторона не выше sideCap. Сироты тегов / друзья — только если перепад людей
 * не разъедется; иначе встречный обмен. Никогда не тянем к своим «через» 50/50.
 * waitDeath: одетых с поля (не на базе) не трогаем без смерти — и для count тоже.
 * Катастрофа (≥8 людей) — можно двигать только свежих < freshMin без смерти.
 * Старт (startGrace): ровняем людей при крупном перепаде и сводим средний ELO среди тех, кто ещё на базе.
 * Кланы: через clanOpposeSec после старта, если на одной стороне клан A больше клана B —
 * весь B уходит на другую сторону (и так по всем парам). Потолок sideCap уважаем.
 * Счёт/обмен опытом mid-match — только после смерти; слабого на сторону лидера не шлём без deadOk.
 * VIP/пачку mid-match не пилим без крайней нужды (кроме clan-oppose целиком).
 */

export type PlayableSide = "lonestar" | "valkyra" | "manticore";

export type BalanceSettings = {
  enabled: boolean;
  /** Ровно две играбельные стороны. Пусто — автовыбор как раньше. */
  playable: PlayableSide[];
  minPlayers: number;
  /** Допустимый перепад людей между играбельными сторонами (±). */
  countGap: number;
  /** Потолок людей на одной играбельной стороне. */
  sideCap: number;
  /** Допустимый отрыв очков матча (±). Больше — меняем опытных. */
  scoreGap: number;
  /** Минут после старта матча без переводов — успевают загрузиться и закупиться. */
  startGraceMin: number;
  /** До стольких минут в матче считаем «на базе» — таких двигаем раньше одетых. */
  gearSafeMin: number;
  /** Зашли недавно — основной пул для выравнивания людей (±). */
  freshMin: number;
  /** Столько минут в матче и больше — mid-match не переводим (кроме увода с 3-й стороны). */
  fieldLockMin: number;
  /** Не переводить живых: только после смерти (пока deadOk). */
  waitDeath: boolean;
  /** Сколько секунд после смерти можно перевести (пока на экране смерти / до респа). */
  deathWindowSec: number;
  sustainSec: number;
  eloGap: number;
  newGraceMin: number;
  cooldownMin: number;
  maxMovesPerPass: number;
  maxMovesPerMatch: number;
  tagSplitAt: number;
  smallTagMax: number;
  tagSlack: number;
  severeCount: number;
  severeElo: number;
  skipLead: number;
  nearCap: number;
  /** Минут без убийств/смертей/очков → кик. 0 — выключено. */
  afkKickMin: number;
  /**
   * Пока на сервере меньше стольких людей — стадия набора.
   * Ровняем только число на сторонах и только тех, кто ещё без закупа.
   * 0 — выкл, работают обычные правила.
   */
  staffUntil: number;
  /**
   * После набора молодых без закупа докидываем на меньшую сторону,
   * пока на ней меньше стольких. 0 — выкл.
   */
  refillTo: number;
  /**
   * Секунд после старта матча: если на одной стороне клан A больше клана B —
   * весь B переводим на другую сторону. 0 — выключено.
   */
  clanOpposeSec: number;
  whisper: string;
};

export const BALANCE_DEFAULTS: BalanceSettings = {
  enabled: false,
  playable: ["lonestar", "valkyra"],
  minPlayers: 20,
  countGap: 1,
  sideCap: 50,
  scoreGap: 50,
  startGraceMin: 0,
  gearSafeMin: 2,
  freshMin: 1,
  fieldLockMin: 15,
  waitDeath: true,
  deathWindowSec: 20,
  sustainSec: 10,
  eloGap: 200,
  newGraceMin: 20,
  cooldownMin: 30,
  maxMovesPerPass: 4,
  maxMovesPerMatch: 100,
  tagSplitAt: 4,
  smallTagMax: 1,
  tagSlack: 0,
  severeCount: 2,
  severeElo: 400,
  skipLead: 1,
  nearCap: 1,
  afkKickMin: 8,
  staffUntil: 90,
  refillTo: 60,
  clanOpposeSec: 30,
  whisper: "FOB: переведены на {team} ради баланса. Назад нельзя — 1× вернём, 2× кик.",
};

export const PLAYABLE_OPTIONS: Array<{ key: PlayableSide; name: string }> = [
  { key: "lonestar", name: "Lonestar" },
  { key: "valkyra", name: "Valkyra" },
  { key: "manticore", name: "Manticore" },
];

export type BalanceSide = { key: string; name: string; score: number };

export type BalancePlayer = {
  steamId: string;
  name: string;
  side: string;
  tag: string;
  elo: number;
  games: number;
  minutes: number;
  cooled: boolean;
  /** Недавно умер — можно перевести без сжигания закупа. */
  deadOk?: boolean;
  /** Уже выдан боту/RCON перевод — не дублируем, пока висит. */
  pending?: boolean;
  /** Личный/клановый VIP (резерв слота) — не трогаем без крайней нужды. */
  vip?: boolean;
};

export type BalanceReason = "count" | "tag" | "elo" | "side" | "score" | "return";

export type BalanceMove = {
  steamId: string;
  name: string;
  tag: string;
  from: string;
  to: string;
  fromName: string;
  toName: string;
  reason: BalanceReason;
  detail: string;
  elo: number;
};

export type BalanceGaps = { count: number; elo: number; tag: number; score: number };

export type BalancePlan = {
  moves: BalanceMove[];
  note: string;
  gaps: BalanceGaps;
};

const REASON_TEXT: Record<BalanceReason, string> = {
  count: "стороны разошлись по людям",
  tag: "тег собран на одной стороне",
  elo: "средний рейтинг сторон разошёлся",
  side: "сторона неиграбельна в этом матче",
  score: "по очкам матча сторона ушла в отрыв",
  return: "возврат после перевода баланса",
};

export function reasonText(reason: BalanceReason) {
  return REASON_TEXT[reason];
}

export function tagFromName(name: string) {
  const found = String(name || "").match(/\[\s*([A-Za-zА-Яа-яЁё0-9]{2,8})\s*\]/);
  return found ? found[1].toUpperCase() : "";
}

function clampInt(value: unknown, min: number, max: number, fallback: number) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(min, Math.min(max, Math.round(parsed)));
}

function normalizePlayable(raw: unknown): PlayableSide[] {
  const allowed = new Set<PlayableSide>(["lonestar", "valkyra", "manticore"]);
  if (!Array.isArray(raw)) return [];
  const keys = [...new Set(
    raw.map((item) => String(item || "").toLowerCase().trim()).filter((key): key is PlayableSide => allowed.has(key as PlayableSide)),
  )];
  return keys.length === 2 ? keys : [];
}

export function normalizeSettings(raw: unknown): BalanceSettings {
  const body = raw && typeof raw === "object" ? raw as Record<string, unknown> : {};
  const base = BALANCE_DEFAULTS;
  const tagSplitAt = clampInt(body.tagSplitAt, 4, 40, base.tagSplitAt);
  let smallTagMax = clampInt(body.smallTagMax, 1, 20, base.smallTagMax);
  if (smallTagMax >= tagSplitAt) smallTagMax = tagSplitAt - 1;
  const whisper = String(body.whisper ?? base.whisper).replace(/\s+/g, " ").trim().slice(0, 180);
  return {
    enabled: body.enabled === true,
    playable: Array.isArray(body.playable) ? normalizePlayable(body.playable) : base.playable,
    minPlayers: clampInt(body.minPlayers, 0, 120, base.minPlayers),
    countGap: clampInt(body.countGap, 0, 40, base.countGap),
    sideCap: clampInt(body.sideCap, 8, 64, base.sideCap),
    scoreGap: clampInt(body.scoreGap, 5, 500, base.scoreGap),
    startGraceMin: clampInt(body.startGraceMin, 0, 30, base.startGraceMin),
    gearSafeMin: clampInt(body.gearSafeMin, 0, 30, base.gearSafeMin),
    freshMin: clampInt(body.freshMin, 0, 30, base.freshMin),
    fieldLockMin: clampInt(body.fieldLockMin, 1, 120, base.fieldLockMin),
    waitDeath: body.waitDeath !== false,
    deathWindowSec: clampInt(body.deathWindowSec, 20, 300, base.deathWindowSec),
    sustainSec: clampInt(body.sustainSec, 0, 600, base.sustainSec),
    eloGap: clampInt(body.eloGap, 10, 400, base.eloGap),
    newGraceMin: clampInt(body.newGraceMin, 0, 60, base.newGraceMin),
    cooldownMin: clampInt(body.cooldownMin, 0, 180, base.cooldownMin),
    maxMovesPerPass: clampInt(body.maxMovesPerPass, 1, 30, base.maxMovesPerPass),
    maxMovesPerMatch: clampInt(body.maxMovesPerMatch, 1, 200, base.maxMovesPerMatch),
    tagSplitAt,
    smallTagMax,
    tagSlack: clampInt(body.tagSlack, 0, 20, base.tagSlack),
    severeCount: clampInt(body.severeCount, 2, 50, base.severeCount),
    severeElo: clampInt(body.severeElo, 40, 500, base.severeElo),
    skipLead: clampInt(body.skipLead, 0, 5000, base.skipLead),
    nearCap: clampInt(body.nearCap, 0, 500, base.nearCap),
    afkKickMin: clampInt(body.afkKickMin, 0, 120, base.afkKickMin),
    staffUntil: clampInt(body.staffUntil, 0, 200, base.staffUntil),
    refillTo: clampInt(body.refillTo, 0, 80, base.refillTo),
    clanOpposeSec: clampInt(body.clanOpposeSec, 0, 600, base.clanOpposeSec),
    whisper: whisper || base.whisper,
  };
}

function average(list: BalancePlayer[]) {
  if (!list.length) return 0;
  return list.reduce((sum, player) => sum + player.elo, 0) / list.length;
}

function spread(values: number[]) {
  if (!values.length) return 0;
  return Math.max(...values) - Math.min(...values);
}

export function balanceGaps(sides: BalanceSide[], players: BalancePlayer[], settings: BalanceSettings): BalanceGaps {
  if (sides.length < 2) return { count: 0, elo: 0, tag: 0, score: 0 };
  const on = (key: string) => players.filter((player) => player.side === key);
  const counts = sides.map((side) => on(side.key).length);
  const elos = sides.flatMap((side, index) => counts[index] > 0 ? [average(on(side.key))] : []);
  const masses = sides.map((side) => on(side.key).filter((player) => player.tag).length);
  const scores = sides.map((side) => side.score);
  return {
    count: spread(counts),
    elo: Math.round(spread(elos)),
    tag: spread(masses),
    score: spread(scores),
  };
}

export function planBalance(input: {
  settings: BalanceSettings;
  sides: BalanceSide[];
  players: BalancePlayer[];
  scoreCap: number;
  movesThisMatch: number;
  /** Уже сделанные в этом матче переводы reason=score (включая встречные). */
  scoreMovesThisMatch?: number;
  /** Сколько минут идёт матч (по match_clock / сеансу). */
  matchAgeMin?: number;
  /** Точнее секунд с старта сеанса АБ (для clanOpposeSec). */
  matchAgeSec?: number;
  held: { count: number; tag: number; elo: number };
}): BalancePlan {
  const settings = input.settings;
  const sides = input.sides;
  const players = input.players.map((player) => ({ ...player }));
  const gaps = balanceGaps(sides, players, settings);
  const empty = (note: string): BalancePlan => ({ moves: [], note, gaps });
  if (sides.length < 2) return empty("В матче меньше двух сторон.");
  const playableKeys = new Set(sides.map((side) => side.key));
  /** Только Lonestar/Valkyra/Manticore. White и прочее — слот выбора, с него не переносим (ломает смену команды). */
  const factionKeys = new Set<string>(PLAYABLE_OPTIONS.map((row) => row.key));
  const onPlayable = players.filter((player) => playableKeys.has(player.side));
  const exilePool = players.filter((player) => factionKeys.has(player.side) && !playableKeys.has(player.side));
  if (onPlayable.length + exilePool.length < settings.minPlayers) return empty("На сторонах мало людей, баланс ждёт.");
  const matchAge = Math.max(0, Number(input.matchAgeMin) || 0);
  const matchAgeSec = Math.max(
    0,
    Number.isFinite(Number(input.matchAgeSec)) ? Number(input.matchAgeSec) : matchAge * 60,
  );
  const scores = sides.map((side) => side.score);
  const lead = spread(scores);
  const inGrace = settings.startGraceMin > 0 && matchAge < settings.startGraceMin;
  // Пауза старта: мелкий перекос терпим (загрузка), крупный 21 vs 44 всё же ровняем.
  // С Manticore уводим даже в паузе — третья сторона неиграбельна.
  const graceCountFloor = Math.max(8, settings.severeCount * 2);
  // Пауза старта: без массовых score/tag; count при катастрофе и ELO среди «на базе» — можно.
  const softOnly = inGrace;
  const clanOpposeReady = settings.clanOpposeSec > 0 && matchAgeSec >= settings.clanOpposeSec;
  if (
    inGrace
    && gaps.count < graceCountFloor
    && !exilePool.length
    && gaps.elo < settings.eloGap
    && !clanOpposeReady
  ) {
    const left = Math.max(1, Math.ceil(settings.startGraceMin - matchAge));
    return empty(`Матч только начался, переводы через ${left} мин — успейте загрузиться.`);
  }
  const freezeBalance = (settings.skipLead > 0 && lead >= settings.skipLead)
    || (settings.nearCap > 0 && input.scoreCap > 0 && Math.max(...scores) >= input.scoreCap - settings.nearCap);
  const shaping = settings.staffUntil > 0 && (input.players.length < settings.staffUntil || settings.refillTo > 0);
  if (freezeBalance && !exilePool.length && !shaping) {
    return empty(settings.skipLead > 0 && lead >= settings.skipLead
      ? "Счёт разошёлся, людей не трогаем."
      : "Матч близок к концу, людей не трогаем.");
  }
  // Лимит матча режет только count/tag/elo. С неиграбельной стороны (зелёные и т.п.) уводим всегда.
  const room = settings.maxMovesPerMatch - Math.max(0, input.movesThisMatch);
  // Большой перепад людей — больше за проход (настройка maxMovesPerPass — мягкий режим).
  // Катастрофа по людям — пачка за проход, но не «пылесос» на 20+ (ломало 50/50 и жгло закуп).
  const passCap = gaps.count >= graceCountFloor
    ? Math.max(settings.maxMovesPerPass, Math.min(12, Math.ceil(gaps.count / 2)))
    : settings.maxMovesPerPass;

  const placed = new Map(players.map((player) => [player.steamId, player.side]));
  const taken = new Set<string>();
  const moves: BalanceMove[] = [];
  let budget = passCap;
  const nameOf = (key: string) => sides.find((side) => side.key === key)?.name || key;
  const on = (key: string) => players.filter((player) => placed.get(player.steamId) === key);
  const countGapNow = () => spread(sides.map((side) => on(side.key).length));
  const mass = (key: string) => on(key).filter((player) => player.tag).length;
  const tagSize = (tag: string) => (tag ? players.filter((player) => player.tag === tag).length : 0);
  const capOf = (size: number) => Math.max(1, Math.ceil(size / sides.length));
  const atomic = (player: BalancePlayer) => {
    const size = tagSize(player.tag);
    return size >= 2 && size <= settings.smallTagMax;
  };
  /** Сколько соклановцев с тем же тегом сейчас на его стороне (без него). */
  const matesOnSide = (player: BalancePlayer) => {
    if (!player.tag) return 0;
    const side = placed.get(player.steamId) || player.side;
    return on(side).filter((row) => row.tag === player.tag && row.steamId !== player.steamId).length;
  };
  const withFriend = (player: BalancePlayer) => matesOnSide(player) >= 1;
  const atBase = (player: BalancePlayer) => player.minutes < settings.gearSafeMin;

  function movable(player: BalancePlayer, reason: BalanceReason) {
    if (taken.has(player.steamId) || player.pending) return false;
    // 3-я сторона (Manticore) уводим сразу — там играть нельзя, ждать смерть не нужно.
    if (reason === "side") {
      if (!player.cooled) return true;
      return player.minutes < 3;
    }
    // Уже давно в матче — не трогаем (закуп/игра). 3-ю сторону выше уже пропустили.
    if (player.minutes >= settings.fieldLockMin) return false;
    const catastrophic = gaps.count >= graceCountFloor;
    // waitDeath: одетых с поля не жжём — и для count тоже. Без смерти: база, либо свежие при катастрофе.
    if (settings.waitDeath && !player.deadOk) {
      if (reason === "count") {
        if (!(atBase(player) || (catastrophic && player.minutes < settings.freshMin))) return false;
      } else if (atBase(player) && (reason === "elo" || reason === "tag")) {
        // На базе ещё нет закупа: ELO на старте и встречные для сведения друзей — ок.
      } else {
        return false;
      }
    }
    // Недавний перевод: трогаем только при крупном перепаде людей (иначе снова теряют закуп).
    // Сироту тега возвращаем к своим только если не разъедем 50/50 (см. reunite).
    if (player.cooled) {
      if (reason === "tag") return atBase(player) || Boolean(player.deadOk) || !settings.waitDeath;
      return reason === "count" && gaps.count >= settings.severeCount;
    }
    // VIP mid-match не трогаем ради тегов/очков/ELO. Пачку для score/elo не рвём;
    // мелкий тег целиком (withFriend) для массы тегов можно — крупный клан уже не пилим.
    if (player.vip && (reason === "tag" || reason === "score" || reason === "elo")) return false;
    if ((reason === "score" || reason === "elo") && withFriend(player)) return false;
    // Для людей VIP и пачку — только при крупном перепаде и если некого ещё (см. preferCountMove).
    if (reason === "count" && (player.vip || withFriend(player))) {
      if (gaps.count < settings.severeCount) return false;
    }
    if (reason === "count" && withFriend(player) && gaps.count <= settings.countGap) return false;
    // Мелкий перепад людей — только «на базе», не одетых с поля.
    if (reason === "count" && gaps.count < settings.severeCount && !atBase(player)) return false;
    if ((reason === "elo" || reason === "score") && player.games <= 0) return false;
    if (player.minutes >= settings.newGraceMin) return true;
    // Новичков матча для выравнивания людей всё же берём — у них обычно ещё нет закупа.
    if (reason === "count" && gaps.count > settings.countGap) return true;
    if (reason === "elo" && gaps.elo >= settings.severeElo) return true;
    if (reason === "score" && lead > settings.scoreGap) return true;
    if (reason === "tag") return true;
    return false;
  }

  /** Насколько разъедется средний ELO сторон после перевода. */
  function eloGapAfter(from: string, to: string, mover: BalancePlayer) {
    const avgOf = (list: BalancePlayer[]) => (
      list.length ? list.reduce((sum, row) => sum + row.elo, 0) / list.length : 0
    );
    const left = on(from).filter((row) => row.steamId !== mover.steamId);
    const right = [...on(to), mover];
    return Math.abs(avgOf(left) - avgOf(right));
  }

  /**
   * Кого увести: сначала < freshMin, без ELO — просто; с ELO — кто лучше выравнивает средние.
   * VIP/пачка — в конце. Старше fieldLockMin сюда не попадают (movable).
   */
  function preferCountMove(pool: BalancePlayer[], from?: string, to?: string) {
    if (!pool.length) return null;
    const fresh = pool.filter((player) => player.minutes < settings.freshMin);
    const use = fresh.length ? fresh : pool;
    const bandOf = (player: BalancePlayer) => {
      const mates = matesOnSide(player);
      const size = tagSize(player.tag);
      if (player.vip) return 20_000;
      if (!player.tag) return 0;
      if (mates < 1) return 1_000;
      return 9_000 + mates * 100 + size;
    };
    const rankList = (list: BalancePlayer[]) => {
      if (!list.length) return null;
      return [...list].sort((left, right) => {
        const byBand = bandOf(left) - bandOf(right);
        if (byBand) return byBand;
        if (from && to && left.games > 0 && right.games > 0) {
          const byElo = eloGapAfter(from, to, left) - eloGapAfter(from, to, right);
          if (byElo) return byElo;
        }
        return left.minutes - right.minutes || left.steamId.localeCompare(right.steamId);
      })[0];
    };
    // Без рейтинга — просто перекинуть; с ELO — подровнять средние сторон.
    const noElo = use.filter((player) => player.games <= 0);
    const withElo = use.filter((player) => player.games > 0);
    return rankList(noElo) || rankList(withElo) || rankList(use);
  }

  /** Свежие с базы раньше (для score/elo возвратов). */
  function preferBase(pool: BalancePlayer[]) {
    if (!pool.length) return null;
    return [...pool].sort((left, right) => {
      const byMin = left.minutes - right.minutes;
      return byMin || left.steamId.localeCompare(right.steamId);
    })[0];
  }

  /** С неиграбельной стороны — на более слабую из двух; при ничьей чередуем, чтобы не забивать Lonestar. */
  function pickPlayableHome() {
    const ranked = [...sides].sort((left, right) => {
      const byCount = on(left.key).length - on(right.key).length;
      return byCount || left.key.localeCompare(right.key);
    });
    const light = ranked[0];
    const heavy = ranked[1] || ranked[0];
    if (!light) return null;
    if (on(light.key).length >= settings.sideCap) {
      if (heavy && on(heavy.key).length < settings.sideCap) return heavy;
      return null;
    }
    if (!heavy || on(light.key).length < on(heavy.key).length) return light;
    const toLight = moves.filter((move) => move.reason === "side" && move.to === light.key).length;
    const toHeavy = moves.filter((move) => move.reason === "side" && move.to === heavy.key).length;
    if (toLight <= toHeavy && on(light.key).length < settings.sideCap) return light;
    if (on(heavy.key).length < settings.sideCap) return heavy;
    return on(light.key).length < settings.sideCap ? light : null;
  }

  function sendOrder(from: string, to: string) {
    const highLeaves = average(on(from)) >= average(on(to));
    return (left: BalancePlayer, right: BalancePlayer) => {
      const byElo = highLeaves ? right.elo - left.elo : left.elo - right.elo;
      return byElo || left.steamId.localeCompare(right.steamId);
    };
  }

  function apply(player: BalancePlayer, to: string, reason: BalanceReason, detail: string) {
    const from = placed.get(player.steamId) || player.side;
    placed.set(player.steamId, to);
    taken.add(player.steamId);
    budget -= 1;
    moves.push({
      steamId: player.steamId,
      name: player.name,
      tag: player.tag,
      from,
      to,
      fromName: nameOf(from) || from || "вне сторон",
      toName: nameOf(to),
      reason,
      detail,
      elo: player.elo,
    });
  }

  for (const player of exilePool) {
    if (budget < 1) break;
    if (!movable(player, "side")) continue;
    const home = pickPlayableHome();
    if (!home) break;
    const fromLabel = nameOf(player.side) || player.side || "вне сторон";
    apply(player, home.key, "side", `${fromLabel} → ${nameOf(home.key)}, перевес сторон ≤ 1`);
  }
  // До 90 человек — только число на сторонах, и только кто ещё без закупа.
  // Дальше дырку закрывают тоже только молодые, и только пока на меньшей стороне меньше 60.
  // Уже закупившегося не тащим: смена стороны сжигает деньги. Повторно не берём.
  if (shaping) {
    const staffing = input.players.length < settings.staffUntil;
    const youngLimit = settings.gearSafeMin > 0 ? settings.gearSafeMin : 3;
    const withoutKit = (player: BalancePlayer) => (
      !taken.has(player.steamId)
      && !player.pending
      && !player.cooled
      && player.minutes < youngLimit
    );
    const heaviest = () => [...sides].sort((left, right) => (
      on(right.key).length - on(left.key).length || left.key.localeCompare(right.key)
    ))[0];
    const lightest = () => [...sides].sort((left, right) => (
      on(left.key).length - on(right.key).length || left.key.localeCompare(right.key)
    ))[0];
    const destinationCap = staffing ? settings.sideCap : settings.refillTo;
    let guard = 0;
    let heldNote = "";
    while (guard < 24 && budget > 0 && countGapNow() > settings.countGap) {
      guard += 1;
      const heavy = heaviest();
      const light = lightest();
      if (!heavy || !light || heavy.key === light.key) break;
      if (!light || on(light.key).length >= destinationCap) break;
      const person = preferCountMove(on(heavy.key).filter(withoutKit), heavy.key, light.key);
      if (!person) {
        heldNote = staffing
          ? "Набор до 90: кто уже закупился, остаётся на своей стороне."
          : "После набора двигаем только молодых без закупа.";
        break;
      }
      const detail = staffing
        ? `набор, людей ${on(heavy.key).length} против ${on(light.key).length}`
        : `молодые на меньшую сторону, сейчас ${on(light.key).length} из ${destinationCap}`;
      apply(person, light.key, "count", detail);
    }
    if (moves.length) return { moves, note: `К переводу ${moves.length}.`, gaps };
    if (heldNote) return empty(heldNote);
    return empty(staffing
      ? "Набор: по людям уже ровно, закуп не трогаем."
      : "Стороны ровные, либо меньшая уже набрана молодыми.");
  }
  if (freezeBalance) {
    if (moves.length) return { moves, note: `К переводу ${moves.length} с неиграбельной стороны.`, gaps };
    return empty(settings.skipLead > 0 && lead >= settings.skipLead
      ? "Счёт разошёлся, людей не трогаем."
      : "Матч близок к концу, людей не трогаем.");
  }
  const usedExile = moves.length;
  const needCount = gaps.count > settings.countGap;
  // Выравнивание ±N по людям тоже не режется матчевым лимитом — иначе 24 vs 20 зависает после 12 переводов.
  budget = Math.max(0, passCap - usedExile);
  if (!needCount) {
    budget = Math.min(budget, Math.max(0, room));
    if (budget <= 0 && !clanOpposeReady) {
      if (moves.length) return { moves, note: `К переводу ${moves.length} с неиграбельной стороны.`, gaps };
      return empty("Лимит переводов на этот матч исчерпан.");
    }
  }

  /**
   * Кланы друг против друга: на одной стороне A > B → весь B на другую.
   * Ждём clanOpposeSec после старта (выбор сторон), потом каждый тик пока есть такие пары.
   * Не режем waitDeath — это разовая расстановка пачек, не mid-fight пил.
   */
  if (clanOpposeReady && sides.length >= 2) {
    const opposeBudget = Math.max(budget, Math.min(40, settings.maxMovesPerPass * 6));
    budget = Math.max(budget, opposeBudget);
    let guard = 0;
    while (budget > 0 && guard < 12) {
      guard += 1;
      let moved = false;
      for (const home of sides) {
        const away = sides.find((side) => side.key !== home.key);
        if (!away) continue;
        const buckets = new Map<string, BalancePlayer[]>();
        for (const player of on(home.key)) {
          if (!player.tag || taken.has(player.steamId) || player.pending) continue;
          const list = buckets.get(player.tag) ?? [];
          list.push(player);
          buckets.set(player.tag, list);
        }
        const ranked = [...buckets.entries()]
          .map(([tag, group]) => ({ tag, group, n: group.length }))
          .filter((row) => row.n >= 1)
          .sort((left, right) => right.n - left.n || left.tag.localeCompare(right.tag));
        if (ranked.length < 2) continue;
        const leader = ranked[0];
        for (const smaller of ranked.slice(1)) {
          if (leader.n <= smaller.n) continue;
          // Весь клан B: и тех, кто уже на home, и случайных на away не трогаем повторно.
          const whole = players.filter((player) => (
            player.tag === smaller.tag
            && !taken.has(player.steamId)
            && !player.pending
            && (placed.get(player.steamId) || player.side) === home.key
          ));
          if (!whole.length) continue;
          if (on(away.key).length + whole.length > settings.sideCap) continue;
          if (budget < whole.length) continue;
          const detail = (
            `кланы: [${leader.tag}] ${leader.n} > [${smaller.tag}] ${smaller.n} на ${nameOf(home.key)}`
            + ` → [${smaller.tag}] целиком на ${nameOf(away.key)}`
          );
          for (const player of whole) apply(player, away.key, "tag", detail);
          moved = true;
          break;
        }
        if (moved) break;
      }
      if (!moved) break;
    }
  }

  function pickReturnees(side: string, count: number, reason: BalanceReason, join: string) {
    // Встречными не берём VIP и пачку клана — иначе FOB уезжают «встречкой», сироты тянут обратно.
    const pool = on(side)
      .filter((player) => (
        movable(player, reason)
        && !atomic(player)
        && !player.vip
        && !withFriend(player)
        && (reason !== "tag" || !player.tag)
      ))
      .sort((left, right) => {
        const byTag = (left.tag ? 1 : 0) - (right.tag ? 1 : 0);
        if (byTag) return byTag;
        return sendOrder(side, join)(left, right);
      });
    if (pool.length < count) return null;
    return pool.slice(0, count);
  }

  /** Целый мелкий тег. Крупный, который можно делить, сюда не попадает. */
  function wholeSmallTags(side: string) {
    const buckets = new Map<string, BalancePlayer[]>();
    for (const player of on(side)) {
      if (!atomic(player)) continue;
      const list = buckets.get(player.tag) ?? [];
      list.push(player);
      buckets.set(player.tag, list);
    }
    return [...buckets.values()]
      .filter((group) => group.length === tagSize(group[0].tag))
      .sort((left, right) => left.length - right.length || left[0].tag.localeCompare(right[0].tag));
  }

  function moveGroup(group: BalancePlayer[], to: string, reason: BalanceReason, detail: string, backs?: BalancePlayer[]) {
    const from = placed.get(group[0].steamId) || group[0].side;
    if (from === to) return false;
    if (on(to).length + group.length > settings.sideCap) return false;
    const oldGap = countGapNow();
    const nextCounts = sides.map((side) => {
      let count = on(side.key).length;
      if (side.key === from) count -= group.length;
      if (side.key === to) count += group.length;
      return count;
    });
    const oneWay = spread(nextCounts) < oldGap;
    if (oneWay) {
      if (budget < group.length) return false;
      for (const player of group) apply(player, to, reason, detail);
      return true;
    }
    // По людям своп бессмысленен: число на сторонах то же, только месим кланы (FOB туда-сюда).
    if (reason === "count" && !backs) return false;
    const returning = backs ?? pickReturnees(to, group.length, reason, from);
    if (!returning || returning.length !== group.length || budget < group.length * 2) return false;
    for (const player of group) apply(player, to, reason, detail);
    for (const player of returning) apply(player, from, reason, "встречный перевод, чтобы число людей не разъехалось");
    return true;
  }

  const fullest = () => [...sides].sort((left, right) => on(right.key).length - on(left.key).length || left.key.localeCompare(right.key))[0];
  const emptiest = () => [...sides].sort((left, right) => on(left.key).length - on(right.key).length || left.key.localeCompare(right.key))[0];
  const tagHeavy = () => [...sides].sort((left, right) => mass(right.key) - mass(left.key) || left.key.localeCompare(right.key))[0];
  const tagLight = () => [...sides].sort((left, right) => mass(left.key) - mass(right.key) || left.key.localeCompare(right.key))[0];
  const massGap = () => mass(tagHeavy().key) - mass(tagLight().key);

  let waited = "";
  const countReady = needCount && (gaps.count >= settings.severeCount || input.held.count >= settings.sustainSec || settings.sustainSec <= 0);
  if (countReady) {
    while (budget > 0 && countGapNow() > settings.countGap) {
      const heavy = fullest();
      const light = emptiest();
      if (on(light.key).length >= settings.sideCap) break;
      const detail = `людей ${on(heavy.key).length} против ${on(light.key).length}`;
      // 1) Мелкий тег целиком — держим вместе, не пилим по одному.
      const chunk = wholeSmallTags(heavy.key).find((group) => (
        group.length <= budget
        && on(light.key).length + group.length <= settings.sideCap
        && group.every((player) => movable(player, "count"))
        // Перевод целиком не должен раздувать разрыв людей.
        && spread([
          on(heavy.key).length - group.length,
          on(light.key).length + group.length,
        ]) <= countGapNow()
      ));
      if (chunk && moveGroup(chunk, light.key, "count", `${detail}, тег [${chunk[0].tag}] целиком`)) continue;
      // 2) Без тега / не VIP. 3) VIP и пачку — только если некого и перепад крупный.
      const ready = on(heavy.key).filter((player) => (
        movable(player, "count") && !atomic(player) && !player.vip && !withFriend(player)
      ));
      const lastResort = gaps.count >= settings.severeCount
        ? on(heavy.key).filter((player) => movable(player, "count"))
        : [];
      const person = preferCountMove(ready, heavy.key, light.key)
        || preferCountMove(lastResort, heavy.key, light.key);
      if (!person || !moveGroup([person], light.key, "count", detail)) break;
    }
  } else if (needCount) {
    waited = `По людям разрыв ${gaps.count}, ждём ещё ${Math.max(0, Math.ceil(settings.sustainSec - input.held.count))} с.`;
  }

  const needScore = !softOnly && lead > settings.scoreGap;
  if (!needCount || !countReady) {
    if (needScore) {
      budget = Math.max(0, passCap - moves.length);
    } else {
      budget = Math.min(budget, Math.max(0, room - Math.max(0, moves.length - usedExile)));
    }
  }

  if (needScore && budget >= 2) {
    const ranked = [...sides].sort((left, right) => right.score - left.score || left.key.localeCompare(right.key));
    const winning = ranked[0];
    const losing = ranked[ranked.length - 1];
    // Пока отрыв большой — по одной паре за проход. Повтор тех же людей режет cooldownMin, не «ступени» матча:
    // счёт от обменов не падает, и старый потолок ступеней навсегда глушил досчёт (71–34 после 9 пар).
    if (winning && losing && winning.key !== losing.key && on(losing.key).length < settings.sideCap) {
      if (countGapNow() <= settings.countGap + 1) {
        const minDelta = Math.max(40, Math.min(80, settings.eloGap));
        const strongPool = on(winning.key).filter((player) => movable(player, "score") && !atomic(player));
        const weakPool = on(losing.key).filter((player) => movable(player, "score") && !atomic(player));
        // Не «пиво на пиво»: нужна заметная разница ELO; среди сильных раньше свежие с базы.
        let best: { strong: BalancePlayer; weak: BalancePlayer; delta: number } | null = null;
        for (const strong of strongPool) {
          for (const weak of weakPool) {
            const delta = strong.elo - weak.elo;
            if (delta < minDelta) continue;
            if (!best || delta > best.delta
              || (delta === best.delta && (atBase(strong) && !atBase(best.strong)
                || strong.minutes < best.strong.minutes))) {
              best = { strong, weak, delta };
            }
          }
        }
        if (best) {
          const detail = `счёт ${winning.score} против ${losing.score}, опыт ${best.strong.elo} ↔ ${best.weak.elo}`;
          if (!moveGroup([best.strong], losing.key, "score", detail, [best.weak]) && !waited) {
            waited = `По очкам отрыв ${lead}, но обмен опытом сейчас не сходится.`;
          }
        } else if (!waited) {
          waited = `По очкам отрыв ${lead}, но обмен опытом сейчас не сходится.`;
        }
      }
    }
  } else if (needScore && !waited && !moves.length) {
    waited = `По очкам отрыв ${lead}, ждём слот на обмен опытом.`;
  }

  // Друзья / сироты тега: к своим только если ±countGap и sideCap держатся.
  // Раньше сирот тянули apply() в обход — так и получалось 60/40 «к победителям».
  if (!softOnly && budget > 0) {
    const gapAfter = (from: string, to: string) => spread(sides.map((side) => {
      let count = on(side.key).length;
      if (side.key === from) count -= 1;
      if (side.key === to) count += 1;
      return count;
    }));
    const reuniteSafe = (mover: BalancePlayer, from: string, to: string, detail: string) => {
      if (budget < 1 || from === to || on(to).length >= settings.sideCap) return false;
      if (placed.get(mover.steamId) !== from || taken.has(mover.steamId) || mover.pending) return false;
      if (!movable(mover, "tag")) return false;
      const oldGap = countGapNow();
      const nextGap = gapAfter(from, to);
      // Не раздуваем перепад людей и не ломаем уже нормальный ±countGap.
      if (nextGap <= settings.countGap && (oldGap > settings.countGap || nextGap <= oldGap)) {
        apply(mover, to, "tag", detail);
        return true;
      }
      if (nextGap < oldGap && nextGap <= settings.countGap + 1) {
        apply(mover, to, "tag", detail);
        return true;
      }
      if (budget < 2) return false;
      const back = preferCountMove(
        on(to).filter((row) => (
          movable(row, "tag")
          && !withFriend(row)
          && !row.vip
          && row.steamId !== mover.steamId
        )),
        to,
        from,
      );
      if (!back) return false;
      // Встречный тоже не должен сажать сторону выше потолка.
      if (on(from).length >= settings.sideCap) return false;
      apply(mover, to, "tag", detail);
      apply(back, from, "tag", "встречный, чтобы свести друзей и не разъехать 50/50");
      return true;
    };

    const tags = [...new Set(players.map((player) => player.tag).filter(Boolean))];
    for (const tag of tags.sort((left, right) => left.localeCompare(right))) {
      if (budget < 1) break;
      const bySide = sides.map((side) => ({
        key: side.key,
        people: on(side.key).filter((player) => player.tag === tag),
      })).sort((left, right) => right.people.length - left.people.length || left.key.localeCompare(right.key));
      const home = bySide[0];
      const away = bySide.find((row) => row.key !== home?.key && row.people.length > 0);
      if (!home || !away) continue;
      const majority = home.people.length;
      const orphans = away.people.length;
      const total = tagSize(tag);

      // Крупные сироты: 1–2 против ≥3.
      if (majority >= 3 && orphans >= 1 && orphans <= 2 && majority >= orphans * 2) {
        const stray = away.people
          .filter((row) => !taken.has(row.steamId) && !row.pending)
          .sort((left, right) => left.steamId.localeCompare(right.steamId));
        for (const person of stray) {
          if (budget < 1) break;
          reuniteSafe(
            person,
            away.key,
            home.key,
            `тег [${tag}] ${orphans} сирот против ${majority}, тянем к своим без ломки 50/50`,
          );
        }
        continue;
      }

      // Мелкий тег 2..smallTagMax: 1↔1 / 2↔1.
      if (total < 2 || total > settings.smallTagMax) continue;
      if (home.people.length >= 3) continue;
      if (away.people.length !== 1 && home.people.length !== 1) continue;

      if (home.people.length === 1 && away.people.length === 1) {
        const lighter = on(home.key).length <= on(away.key).length ? home.key : away.key;
        const heavier = lighter === home.key ? away.key : home.key;
        const mover = (heavier === home.key ? home.people : away.people)
          .filter((row) => !taken.has(row.steamId) && !row.pending)
          .sort((left, right) => left.steamId.localeCompare(right.steamId))[0];
        if (mover) reuniteSafe(mover, heavier, lighter, `тег [${tag}] друзей держим вместе`);
        continue;
      }

      const dest = home.people.length >= 2 ? home : away;
      const src = dest.key === home.key ? away : home;
      if (src.people.length !== 1 || dest.people.length < 2) continue;
      const mover = src.people
        .filter((row) => !taken.has(row.steamId) && !row.pending)
        .sort((left, right) => left.steamId.localeCompare(right.steamId))[0];
      if (mover) reuniteSafe(mover, src.key, dest.key, `тег [${tag}] друзей держим вместе`);
    }
  }

  // Масса тегов: только целые мелкие теги без VIP. Крупный клан (FOB…) mid-match не пилим —
  // перекос людей ловит count, вход на сторону режет лок игры.
  const tagReady = !softOnly && gaps.tag > settings.tagSlack && input.held.tag >= settings.sustainSec;
  if (tagReady && budget > 0 && massGap() > settings.tagSlack) {
    const counter = wholeSmallTags(tagHeavy().key).filter((group) => (
      mass(tagHeavy().key) - group.length > mass(tagLight().key)
      && group.every((player) => !player.vip)
    ));
    for (const group of counter) {
      if (massGap() <= settings.tagSlack || budget < 1) break;
      if (!group.every((player) => movable(player, "tag"))) continue;
      moveGroup(group, tagLight().key, "tag", `мелкий тег [${group[0].tag}] на сторону с меньшей массой тегов`);
    }
  } else if (gaps.tag > settings.tagSlack && !waited) {
    waited = `По тегам разрыв ${gaps.tag}, ждём ещё ${Math.max(0, Math.ceil(settings.sustainSec - input.held.tag))} с.`;
  }

  // На старте тоже сводим ELO (только «на базе» через movable). Mid-match — после sustain.
  const eloReady = gaps.elo >= settings.eloGap && (softOnly || input.held.elo >= settings.sustainSec);
  if (eloReady && budget >= 2) {
    const ranked = [...sides].filter((side) => on(side.key).length).sort((left, right) => average(on(right.key)) - average(on(left.key)));
    const high = ranked[0];
    const low = ranked[ranked.length - 1];
    if (high && low && high.key !== low.key) {
      const before = Math.abs(average(on(high.key)) - average(on(low.key)));
      let best: { high: BalancePlayer; low: BalancePlayer; gap: number } | null = null;
      for (const left of on(high.key)) {
        if (!movable(left, "elo") || atomic(left)) continue;
        for (const right of on(low.key)) {
          if (!movable(right, "elo") || atomic(right) || left.steamId === right.steamId) continue;
          const highList = on(high.key).map((player) => player.steamId === left.steamId ? right : player);
          const lowList = on(low.key).map((player) => player.steamId === right.steamId ? left : player);
          const gap = Math.abs(average(highList) - average(lowList));
          if (gap >= before - 0.5) continue;
          if (!best || gap < best.gap) best = { high: left, low: right, gap };
        }
      }
      if (best) {
        const detail = `средний ELO ${Math.round(average(on(high.key)))} против ${Math.round(average(on(low.key)))}`;
        moveGroup([best.high], low.key, "elo", detail, [best.low]);
      }
    }
  } else if (gaps.elo >= settings.eloGap && !waited && !moves.length) {
    waited = `По ELO разрыв ${gaps.elo}, ждём ещё ${Math.max(0, Math.ceil(settings.sustainSec - input.held.elo))} с.`;
  }

  if (moves.length) return { moves, note: `К переводу ${moves.length}.`, gaps };
  if (waited) return empty(waited);
  if (
    gaps.count > settings.countGap
    || gaps.tag > settings.tagSlack
    || gaps.elo >= settings.eloGap
    || gaps.score > settings.scoreGap
    || exilePool.length
  ) {
    if (settings.waitDeath) {
      return empty("Разрыв есть — ждём смерти на переполненной стороне. Живых с закупом не переводим.");
    }
    return empty("Разрыв есть, но переводить некого без реальной причины: новички матча, недавний перевод или мелкий тег нельзя делить.");
  }
  return empty("Стороны в допусках.");
}
