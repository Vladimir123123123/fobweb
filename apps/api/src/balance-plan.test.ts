import assert from "node:assert/strict";
import { BALANCE_DEFAULTS, planBalance, tagFromName, type BalancePlayer, type BalanceSettings, type BalanceSide } from "./balance-plan.js";

const sides: BalanceSide[] = [
  { key: "lonestar", name: "Lonestar", score: 10 },
  { key: "valkyra", name: "Valkyra", score: 10 },
];

function settings(patch: Partial<BalanceSettings> = {}): BalanceSettings {
  // В юнитах по умолчанию без waitDeath — иначе все старые сценарии «живых» молчат.
  // fieldLockMin высокий — старые кейсы с minutes:20+ не ломаем; отдельные тесты ставят 14.
  return {
    ...BALANCE_DEFAULTS,
    minPlayers: 4,
    sustainSec: 0,
    startGraceMin: 0,
    waitDeath: false,
    fieldLockMin: 99,
    clanOpposeSec: 0,
    skipLead: 0,
    nearCap: 0,
    scoreGap: 20,
    gearSafeMin: 5,
    freshMin: 5,
    eloGap: 50,
    newGraceMin: 8,
    cooldownMin: 20,
    maxMovesPerMatch: 80,
    tagSplitAt: 8,
    smallTagMax: 6,
    tagSlack: 3,
    severeCount: 3,
    severeElo: 150,
    staffUntil: 0,
    refillTo: 0,
    ...patch,
  };
}

function person(index: number, patch: Partial<BalancePlayer> = {}): BalancePlayer {
  return {
    steamId: `7656119${String(index).padStart(10, "0")}`,
    name: `Игрок ${index}`,
    side: "lonestar",
    tag: "",
    elo: 1000,
    games: 10,
    minutes: 30,
    cooled: false,
    ...patch,
  };
}

function fill(count: number, side: string, start: number, patch: Partial<BalancePlayer> = {}) {
  return Array.from({ length: count }, (_, index) => person(start + index, { side, ...patch }));
}

const held = { count: 999, tag: 999, elo: 999 };
const quiet = { count: 0, tag: 0, elo: 0 };

function plan(players: BalancePlayer[], patch: Partial<BalanceSettings> = {}, extra: Partial<Parameters<typeof planBalance>[0]> = {}) {
  return planBalance({
    settings: settings(patch),
    sides,
    players,
    scoreCap: 1000,
    movesThisMatch: 0,
    matchAgeMin: 30,
    held,
    ...extra,
  });
}

const tagOf = (moves: { tag: string; to: string; reason: string }[], reason: string) =>
  moves.filter((move) => move.reason === reason && move.tag).map((move) => move.tag);

assert.equal(tagFromName("  [fob] Волк"), "FOB");
assert.equal(tagFromName("Волк"), "");

{
  const even = [...fill(10, "lonestar", 1), ...fill(10, "valkyra", 20)];
  const result = plan(even);
  assert.equal(result.moves.length, 0);
  assert.match(result.note, /допусках/);
}

{
  // Для людей берём свежих с базы — меньше шанс сжечь закуп.
  const fresh = fill(18, "lonestar", 1, { minutes: 1 });
  const veterans = fill(2, "lonestar", 30, { minutes: 40 });
  const other = fill(14, "valkyra", 40);
  const result = plan([...fresh, ...veterans, ...other], { countGap: 1, maxMovesPerPass: 2, gearSafeMin: 6 });
  assert.equal(result.moves.length, 2);
  assert.equal(result.moves.every((move) => move.reason === "count" && move.to === "valkyra"), true);
  assert.equal(result.moves.every((move) => fresh.some((player) => player.steamId === move.steamId)), true);
}

{
  // Играет с другом (тот же тег) — при мелком перепаде не рвём.
  const duo = [
    person(1, { side: "lonestar", tag: "OPER", minutes: 20 }),
    person(2, { side: "lonestar", tag: "OPER", minutes: 20 }),
  ];
  const solo = person(3, { side: "lonestar", minutes: 2 });
  const rest = fill(18, "lonestar", 10, { minutes: 25 });
  const other = fill(18, "valkyra", 40, { minutes: 20 });
  const result = plan([...duo, solo, ...rest, ...other], {
    countGap: 1,
    severeCount: 5,
    gearSafeMin: 6,
    maxMovesPerPass: 1,
  });
  assert.equal(result.moves.length, 1);
  assert.equal(result.moves[0].steamId, solo.steamId);
}

{
  // Мелкий перепад — одетых с поля не трогаем, только «на базе».
  const field = fill(22, "lonestar", 1, { minutes: 25 });
  const other = fill(20, "valkyra", 40, { minutes: 25 });
  const result = plan([...field, ...other], { countGap: 1, severeCount: 5, gearSafeMin: 6, maxMovesPerPass: 4 });
  assert.equal(result.moves.length, 0);
}

{
  // 24 vs 20 при countGap=1 → уводим до ±1 (22/22), даже если все новички.
  const fresh = fill(24, "lonestar", 1, { minutes: 1 });
  const other = fill(20, "valkyra", 40);
  const result = plan([...fresh, ...other], { countGap: 1, maxMovesPerPass: 10 });
  assert.equal(result.moves.length, 2);
  assert.equal(result.moves.every((move) => move.reason === "count" && move.to === "valkyra"), true);
}

{
  const cooled = person(1, { side: "lonestar", cooled: true, minutes: 40 });
  const ready = person(2, { side: "lonestar", minutes: 5 });
  const other = fill(18, "valkyra", 10, { minutes: 40 });
  const rest = fill(20, "lonestar", 40, { minutes: 40 });
  const result = plan([cooled, ready, ...rest, ...other], { maxMovesPerPass: 1, countGap: 1 });
  assert.equal(result.moves.length, 1);
  assert.equal(result.moves[0].steamId, ready.steamId);
}

{
  // Недавно переведённых при мелком перепаде людей не трогаем — закуп.
  const cooled = fill(22, "lonestar", 1, { cooled: true, minutes: 30 });
  const other = fill(20, "valkyra", 40, { minutes: 30 });
  const result = plan([...cooled, ...other], { countGap: 1, severeCount: 3, maxMovesPerPass: 4 });
  assert.equal(result.moves.length, 0);
}

{
  // Крупный перепад — кулдаун обходим, иначе 30 vs 20 зависает.
  const cooled = fill(30, "lonestar", 1, { cooled: true, minutes: 30 });
  const other = fill(20, "valkyra", 40, { minutes: 30 });
  const result = plan([...cooled, ...other], { countGap: 1, severeCount: 3, maxMovesPerPass: 4 });
  assert.ok(result.moves.length >= 1);
  assert.equal(result.moves.every((move) => move.reason === "count"), true);
}

{
  // Лимит матча не мешает выровнять людей до ±1.
  const stacked = [...fill(24, "lonestar", 1), ...fill(20, "valkyra", 40)];
  const result = plan(stacked, { countGap: 1, maxMovesPerPass: 10, maxMovesPerMatch: 12 }, { movesThisMatch: 12 });
  assert.equal(result.moves.length, 2);
  assert.equal(result.moves.every((move) => move.reason === "count"), true);
}

{
  const big = fill(15, "lonestar", 1, { tag: "BIG" });
  const small = [
    ...fill(2, "lonestar", 20, { tag: "AA" }),
    ...fill(2, "lonestar", 22, { tag: "BB" }),
    ...fill(2, "lonestar", 24, { tag: "CC" }),
  ];
  const other = fill(21, "valkyra", 40);
  const first = plan([...big, ...small, ...other], { maxMovesPerPass: 12, tagSlack: 3, tagSplitAt: 8, smallTagMax: 6 });
  const sent = first.moves.filter((move) => move.reason === "tag" && move.to === "valkyra");
  assert.deepEqual(tagOf(sent, "tag").sort(), ["AA", "AA", "BB", "BB", "CC", "CC"]);
  assert.equal(first.moves.some((move) => move.tag === "BIG"), false);
  assert.equal(first.moves.filter((move) => move.detail.startsWith("встречный")).length, 6);

  const placed = new Map([...big, ...small, ...other].map((player) => [player.steamId, player.side]));
  for (const move of first.moves) placed.set(move.steamId, move.to);
  const secondPlayers = [...big, ...small, ...other].map((player) => ({ ...player, side: placed.get(player.steamId) || player.side }));
  const second = plan(secondPlayers, { maxMovesPerPass: 4, tagSlack: 3, tagSplitAt: 8, smallTagMax: 6 });
  // Крупный клан mid-match больше не пилим ради массы тегов.
  assert.equal(second.moves.filter((move) => move.tag === "BIG").length, 0);
}

{
  const big = fill(15, "lonestar", 1, { tag: "BIG" });
  const restA = fill(5, "lonestar", 20);
  const restB = fill(20, "valkyra", 40);
  const result = plan([...big, ...restA, ...restB], { maxMovesPerPass: 4, tagSplitAt: 8, tagSlack: 3 });
  assert.equal(result.moves.filter((move) => move.tag === "BIG").length, 0);
}

{
  const clanA = fill(15, "lonestar", 1, { tag: "BIG" });
  const clanB = fill(15, "valkyra", 20, { tag: "FOX" });
  const result = plan([...clanA, ...clanB], { tagSlack: 3, tagSplitAt: 8, maxMovesPerPass: 8 });
  assert.equal(result.moves.length, 0);
  assert.match(result.note, /допусках/);
}

{
  const high = [1400, 1300, 1100, 1000].map((elo, index) => person(index + 1, { side: "lonestar", elo, games: 10 }));
  const newbie = person(9, { side: "lonestar", elo: 1700, games: 0 });
  const low = [900, 950, 1000, 1050].map((elo, index) => person(index + 20, { side: "valkyra", elo, games: 10 }));
  const result = plan([...high, newbie, ...low], { eloGap: 50, maxMovesPerPass: 2 });
  assert.equal(result.moves.length, 2);
  assert.equal(result.moves[0].steamId, high[0].steamId);
  assert.equal(result.moves[1].steamId, low[0].steamId);
  assert.equal(result.moves.every((move) => move.reason === "elo"), true);
}

{
  const high = fill(4, "lonestar", 1, { elo: 1100 });
  const low = fill(4, "valkyra", 10, { elo: 1080 });
  const result = plan([...high, ...low], { eloGap: 50 });
  assert.equal(result.moves.length, 0);
}

{
  const stacked = [...fill(20, "lonestar", 1), ...fill(10, "valkyra", 30)];
  const lead = plan(stacked, { skipLead: 50 }, { sides: [
    { key: "lonestar", name: "Lonestar", score: 400 },
    { key: "valkyra", name: "Valkyra", score: 100 },
  ] });
  assert.equal(lead.moves.length, 0);
  assert.match(lead.note, /Счёт/);
  const late = plan(stacked, { nearCap: 40, skipLead: 0 }, { scoreCap: 500, sides: [
    { key: "lonestar", name: "Lonestar", score: 470 },
    { key: "valkyra", name: "Valkyra", score: 200 },
  ] });
  assert.equal(late.moves.length, 0);
  assert.match(late.note, /концу/);
}

{
  // Лимит матча больше не стопорит выравнивание по людям.
  const stacked = [...fill(20, "lonestar", 1), ...fill(10, "valkyra", 30)];
  const result = plan(stacked, { countGap: 1, maxMovesPerPass: 10, maxMovesPerMatch: 2 }, { movesThisMatch: 2 });
  assert.ok(result.moves.length >= 4);
  assert.equal(result.moves.every((move) => move.reason === "count"), true);
}

{
  const stacked = [...fill(20, "lonestar", 1), ...fill(10, "valkyra", 30)];
  const result = plan(stacked, { sustainSec: 60, countGap: 3, severeCount: 50 }, { held: quiet });
  assert.equal(result.moves.length, 0);
  assert.match(result.note, /ждём/);
}

{
  const home = [...fill(5, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const exile = fill(3, "manticore", 40);
  const result = plan([...home, ...exile], { maxMovesPerPass: 4, minPlayers: 4 });
  assert.equal(result.moves.length, 3);
  assert.equal(result.moves.every((move) => move.reason === "side"), true);
  assert.equal(result.moves.every((move) => move.to === "lonestar" || move.to === "valkyra"), true);
  const after = { lonestar: 5, valkyra: 5 };
  for (const move of result.moves) after[move.to as "lonestar" | "valkyra"] += 1;
  assert.equal(Math.abs(after.lonestar - after.valkyra) <= 1, true);
}

{
  const home = [...fill(8, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const exile = [person(40, { side: "manticore" })];
  // countGap большой — проверяем только изгнание на более пустую сторону.
  const result = plan([...home, ...exile], { maxMovesPerPass: 2, minPlayers: 4, countGap: 10 });
  assert.equal(result.moves.length, 1);
  assert.equal(result.moves[0].to, "valkyra");
  assert.equal(result.moves[0].reason, "side");
}

{
  // Уже переводили и сидит в матче одетый — с 3-й стороны не дёргаем.
  const home = [...fill(4, "lonestar", 1), ...fill(4, "valkyra", 20)];
  const exile = [person(40, { side: "manticore", cooled: true, minutes: 20 })];
  const result = plan([...home, ...exile], { maxMovesPerPass: 2, minPlayers: 4 });
  assert.equal(result.moves.length, 0);
}

{
  // Только что сел на 3-ю после перевода — уводим, закупа ещё нет.
  const home = [...fill(4, "lonestar", 1), ...fill(4, "valkyra", 20)];
  const exile = [person(40, { side: "manticore", cooled: true, minutes: 1 })];
  const result = plan([...home, ...exile], { maxMovesPerPass: 2, minPlayers: 4 });
  assert.equal(result.moves.length, 1);
  assert.equal(result.moves[0].reason, "side");
}

{
  const home = [...fill(4, "lonestar", 1), ...fill(4, "valkyra", 20)];
  const exile = [person(40, { side: "manticore", pending: true })];
  const result = plan([...home, ...exile], { maxMovesPerPass: 2, minPlayers: 4 });
  assert.equal(result.moves.length, 0);
}

{
  const home = [...fill(4, "lonestar", 1), ...fill(4, "valkyra", 20)];
  const white = [person(40, { side: "white" }), person(41, { side: "other" })];
  const exile = [person(42, { side: "manticore" })];
  const result = plan([...home, ...white, ...exile], { maxMovesPerPass: 4, minPlayers: 4 });
  assert.equal(result.moves.length, 1);
  assert.equal(result.moves[0].steamId, exile[0].steamId);
  assert.equal(result.moves[0].reason, "side");
}

{
  // Лимит матча не должен оставлять людей на неиграбельной стороне.
  const home = [...fill(5, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const exile = fill(3, "manticore", 40);
  const result = plan([...home, ...exile], { maxMovesPerPass: 4, maxMovesPerMatch: 12, minPlayers: 4 }, { movesThisMatch: 12 });
  assert.equal(result.moves.length, 3);
  assert.equal(result.moves.every((move) => move.reason === "side"), true);
}

{
  // При ничьей изгнание чередует стороны, а не забивает Lonestar.
  const home = [...fill(5, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const exile = fill(4, "manticore", 40);
  const result = plan([...home, ...exile], { maxMovesPerPass: 4, minPlayers: 4 });
  const toLs = result.moves.filter((move) => move.to === "lonestar").length;
  const toVk = result.moves.filter((move) => move.to === "valkyra").length;
  assert.equal(result.moves.length, 4);
  assert.equal(Math.abs(toLs - toVk) <= 1, true);
}

{
  // Люди равны, счёт 57 vs 15 → одна пара за проход, людей не ломаем.
  const strong = [1600, 1500, 1400, 1300, 1200, 1100].map((elo, index) =>
    person(index + 1, { side: "lonestar", elo, games: 20 }),
  );
  const weak = [900, 920, 940, 960, 980, 1000].map((elo, index) =>
    person(index + 20, { side: "valkyra", elo, games: 20 }),
  );
  const result = plan([...strong, ...weak], { scoreGap: 20, eloGap: 500, maxMovesPerPass: 6 }, {
    sides: [
      { key: "lonestar", name: "Lonestar", score: 57 },
      { key: "valkyra", name: "Valkyra", score: 15 },
    ],
  });
  assert.equal(result.moves.length, 2);
  assert.equal(result.moves.every((move) => move.reason === "score"), true);
  assert.equal(result.moves[0].steamId, strong[0].steamId);
  assert.equal(result.moves[0].to, "valkyra");
  assert.equal(result.moves[1].steamId, weak[0].steamId);
  assert.equal(result.moves[1].to, "lonestar");
}

{
  // Недавно переведённых по счёту не трогаем — иначе теряют закуп.
  const strong = [
    person(1, { side: "lonestar", elo: 1600, games: 20, cooled: true }),
    person(2, { side: "lonestar", elo: 1500, games: 20 }),
  ];
  const weak = [
    person(20, { side: "valkyra", elo: 900, games: 20, cooled: true }),
    person(21, { side: "valkyra", elo: 920, games: 20 }),
  ];
  const rest = [...fill(4, "lonestar", 3, { elo: 1200, games: 10 }), ...fill(4, "valkyra", 30, { elo: 1000, games: 10 })];
  const result = plan([...strong, ...weak, ...rest], { scoreGap: 20, eloGap: 500 }, {
    sides: [
      { key: "lonestar", name: "Lonestar", score: 79 },
      { key: "valkyra", name: "Valkyra", score: 15 },
    ],
  });
  assert.equal(result.moves.some((move) => move.steamId === strong[0].steamId || move.steamId === weak[0].steamId), false);
  assert.equal(result.moves[0]?.steamId, strong[1].steamId);
  assert.equal(result.moves[1]?.steamId, weak[1].steamId);
}

{
  // Даже после многих обменов в матче отрыв по очкам всё ещё даёт одну пару (кулдаун режет повтор людей).
  const strong = fill(6, "lonestar", 1, { elo: 1500, games: 20 });
  const weak = fill(6, "valkyra", 20, { elo: 900, games: 20 });
  const result = plan([...strong, ...weak], { scoreGap: 20, eloGap: 9999 }, {
    sides: [
      { key: "lonestar", name: "Lonestar", score: 71 },
      { key: "valkyra", name: "Valkyra", score: 34 },
    ],
    scoreMovesThisMatch: 18,
  });
  assert.equal(result.moves.length, 2);
  assert.equal(result.moves.every((move) => move.reason === "score"), true);
}

{
  // Отрыв в пределах scoreGap — опытом не трогаем.
  const left = fill(6, "lonestar", 1, { elo: 1400 });
  const right = fill(6, "valkyra", 20, { elo: 900 });
  const result = plan([...left, ...right], { scoreGap: 20 }, {
    sides: [
      { key: "lonestar", name: "Lonestar", score: 30 },
      { key: "valkyra", name: "Valkyra", score: 15 },
    ],
  });
  assert.equal(result.moves.filter((move) => move.reason === "score").length, 0);
}

{
  // Сирота тега: 5 FOB на Valkyra, 1 на Lonestar → тянем к своим.
  const pack = fill(5, "valkyra", 1, { tag: "FOB", elo: 1100 });
  const orphan = person(20, { side: "lonestar", tag: "FOB", elo: 1050 });
  const rest = [...fill(10, "lonestar", 30), ...fill(10, "valkyra", 50)];
  const result = plan([...pack, orphan, ...rest], { maxMovesPerPass: 4, tagSlack: 3, eloGap: 9999 });
  const jabba = result.moves.find((move) => move.steamId === orphan.steamId);
  assert.ok(jabba);
  assert.equal(jabba?.reason, "tag");
  assert.equal(jabba?.to, "valkyra");
  assert.match(jabba?.detail || "", /сирот|своим/);
}

{
  // Ровный сплит тега 4/4 — сиротой не считаем.
  const left = fill(4, "lonestar", 1, { tag: "FOB" });
  const right = fill(4, "valkyra", 20, { tag: "FOB" });
  const rest = [...fill(8, "lonestar", 40), ...fill(8, "valkyra", 60)];
  const result = plan([...left, ...right, ...rest], { maxMovesPerPass: 4, tagSlack: 20, eloGap: 9999 });
  assert.equal(result.moves.filter((move) => move.reason === "tag" && move.detail.includes("сирот")).length, 0);
}

{
  // Первые минуты матча — людей на LS/VK не трогаем, с Manticore уводим.
  const home = [...fill(5, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const exile = fill(3, "manticore", 40);
  const result = plan([...home, ...exile], { startGraceMin: 4, maxMovesPerPass: 4, minPlayers: 4 }, {
    matchAgeMin: 1,
  });
  assert.equal(result.moves.length, 3);
  assert.equal(result.moves.every((move) => move.reason === "side"), true);
}

{
  // Пауза старта без третьей стороны — ждём загрузку.
  const home = [...fill(5, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const result = plan(home, { startGraceMin: 4, maxMovesPerPass: 4, minPlayers: 4 }, {
    matchAgeMin: 1,
  });
  assert.equal(result.moves.length, 0);
  assert.match(result.note, /только начался|через/);
}

{
  // После паузы старта — изгнание снова работает.
  const home = [...fill(5, "lonestar", 1), ...fill(5, "valkyra", 20)];
  const exile = fill(3, "manticore", 40);
  const result = plan([...home, ...exile], { startGraceMin: 4, maxMovesPerPass: 4, minPlayers: 4 }, {
    matchAgeMin: 5,
  });
  assert.equal(result.moves.length, 3);
  assert.equal(result.moves.every((move) => move.reason === "side"), true);
}

{
  // Старт матча, но 21 vs 44 — не ждём паузу, ровняем людей пачкой.
  const stacked = [
    ...fill(21, "lonestar", 1, { minutes: 2, deadOk: true }),
    ...fill(44, "valkyra", 40, { minutes: 2, deadOk: true }),
  ];
  const result = plan(stacked, {
    startGraceMin: 5,
    maxMovesPerPass: 4,
    countGap: 1,
    severeCount: 3,
    minPlayers: 4,
    waitDeath: true,
  }, { matchAgeMin: 1 });
  assert.ok(result.moves.length >= 8, `expected fat pass, got ${result.moves.length}`);
  assert.equal(result.moves.every((move) => move.reason === "count"), true);
  assert.equal(result.moves.every((move) => move.to === "lonestar"), true);
}

{
  // Катастрофа по людям: без смерти двигаем только свежих / на базе — не одетых с поля.
  const geared = [...fill(21, "lonestar", 1, { minutes: 20 }), ...fill(44, "valkyra", 40, { minutes: 20 })];
  const blocked = plan(geared, {
    waitDeath: true,
    maxMovesPerPass: 4,
    countGap: 1,
    severeCount: 3,
    minPlayers: 4,
  });
  assert.equal(blocked.moves.filter((move) => move.reason === "count").length, 0);

  const fresh = [...fill(21, "lonestar", 1, { minutes: 2 }), ...fill(44, "valkyra", 40, { minutes: 2 })];
  const result = plan(fresh, {
    waitDeath: true,
    maxMovesPerPass: 4,
    countGap: 1,
    severeCount: 3,
    minPlayers: 4,
    freshMin: 5,
    gearSafeMin: 5,
  });
  assert.ok(result.moves.length >= 1);
  assert.equal(result.moves.every((move) => move.reason === "count"), true);
}

{
  // score/elo при waitDeath без deadOk — не трогаем.
  const stacked = [
    ...fill(10, "lonestar", 1, { elo: 1200, games: 20 }),
    ...fill(10, "valkyra", 40, { elo: 900, games: 20 }),
  ];
  const sidesScore = [
    { key: "lonestar", name: "Lonestar", score: 80 },
    { key: "valkyra", name: "Valkyra", score: 20 },
  ];
  const result = planBalance({
    settings: settings({ waitDeath: true, scoreGap: 20, maxMovesPerPass: 4, minPlayers: 4 }),
    sides: sidesScore,
    players: stacked,
    scoreCap: 1000,
    movesThisMatch: 0,
    matchAgeMin: 30,
    held,
  });
  assert.equal(result.moves.filter((move) => move.reason === "score").length, 0);
}

{
  // По людям при перекосе двигаем пачкой на слабую сторону (deadOk / база).
  const stacked = [
    ...fill(21, "lonestar", 1, { minutes: 2 }),
    ...fill(40, "valkyra", 40, { minutes: 20 }),
    ...fill(4, "valkyra", 100, { deadOk: true, minutes: 20 }),
  ];
  const result = plan(stacked, {
    waitDeath: true,
    maxMovesPerPass: 4,
    countGap: 1,
    severeCount: 3,
    minPlayers: 4,
  });
  assert.ok(result.moves.length >= 4);
  assert.equal(result.moves.every((move) => move.reason === "count" && move.to === "lonestar"), true);
}

{
  // Сирота KRIG: к своим, но не ценой ломки 50/50. Смерть / база / встречный.
  const pack = fill(5, "valkyra", 1, { tag: "KRIG", minutes: 3, deadOk: true });
  const orphan = person(20, { side: "lonestar", tag: "KRIG", minutes: 3, cooled: true, deadOk: true });
  // LS легче: сироту можно тянуть на VK без раздувания перепада.
  const rest = [...fill(22, "lonestar", 30, { minutes: 3 }), ...fill(16, "valkyra", 60, { minutes: 3 })];
  const result = plan([...pack, orphan, ...rest], {
    waitDeath: true,
    maxMovesPerPass: 4,
    countGap: 1,
    tagSlack: 3,
    eloGap: 9999,
    scoreGap: 9999,
    minPlayers: 4,
    fieldLockMin: 99,
  });
  const moved = result.moves.find((move) => move.steamId === orphan.steamId);
  assert.ok(moved, "orphan should move");
  assert.equal(moved?.to, "valkyra");
  assert.equal(moved?.reason, "tag");
}

{
  // Сирота на более лёгкой стороне: нельзя утащить на тяжёлую и сделать 60/40.
  const pack = fill(8, "valkyra", 1, { tag: "KRIG", minutes: 3, deadOk: true });
  const orphan = person(20, { side: "lonestar", tag: "KRIG", minutes: 3, deadOk: true });
  const rest = [...fill(18, "lonestar", 30, { minutes: 3 }), ...fill(30, "valkyra", 60, { minutes: 3 })];
  const result = plan([...pack, orphan, ...rest], {
    waitDeath: true,
    maxMovesPerPass: 6,
    countGap: 1,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
    minPlayers: 4,
    fieldLockMin: 99,
  });
  const moved = result.moves.find((move) => move.steamId === orphan.steamId && move.to === "valkyra");
  if (moved) {
    // Допустим только со встречным — число людей не разъезжается.
    assert.ok(result.moves.some((row) => row.reason === "tag" && row.to === "lonestar"));
  }
}

{
  // При count сначала без тега / чужие, пачку FOB не рвём пока есть одиночки.
  const pack = fill(6, "lonestar", 1, { tag: "FOB", minutes: 20 });
  const soloTag = person(20, { side: "lonestar", tag: "NOR", minutes: 20 });
  const noTag = person(21, { side: "lonestar", minutes: 3 });
  const rest = fill(14, "lonestar", 30, { minutes: 25 });
  const other = fill(18, "valkyra", 50, { minutes: 20 });
  const result = plan([...pack, soloTag, noTag, ...rest, ...other], {
    countGap: 1,
    severeCount: 5,
    gearSafeMin: 6,
    maxMovesPerPass: 2,
  });
  assert.ok(result.moves.length >= 1);
  assert.equal(result.moves.every((move) => move.reason === "count" && move.to === "valkyra"), true);
  assert.equal(result.moves.some((move) => move.tag === "FOB"), false);
  assert.equal(result.moves[0].steamId, noTag.steamId);
}

{
  // Некого кроме пачки и перепад крупный — тогда можно рвать FOB ради людей.
  const pack = fill(8, "lonestar", 1, { tag: "FOB", minutes: 2 });
  const other = fill(4, "valkyra", 20, { minutes: 2 });
  const result = plan([...pack, ...other], {
    countGap: 1,
    severeCount: 3,
    gearSafeMin: 6,
    maxMovesPerPass: 4,
    minPlayers: 4,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
  });
  const peeled = result.moves.filter((move) => move.reason === "count" && move.tag === "FOB");
  assert.ok(peeled.length >= 1, "should peel FOB for severe count");
  assert.equal(peeled.every((move) => move.to === "valkyra"), true);
}

{
  // VIP не трогаем при мелком перепаде, даже если он «свежий».
  const vip = person(1, { side: "lonestar", minutes: 2, vip: true });
  const rest = fill(21, "lonestar", 10, { minutes: 25 });
  const other = fill(20, "valkyra", 40, { minutes: 25 });
  const result = plan([vip, ...rest, ...other], {
    countGap: 1,
    severeCount: 5,
    gearSafeMin: 6,
    maxMovesPerPass: 2,
  });
  assert.equal(result.moves.some((move) => move.steamId === vip.steamId), false);
}

{
  // Друзья [BCE] 1↔1: после плана оба на одной стороне (свести в рамках баланса).
  const buddyA = person(1, { side: "lonestar", tag: "BCE", minutes: 20 });
  const buddyB = person(2, { side: "valkyra", tag: "BCE", minutes: 20 });
  const heavy = fill(20, "lonestar", 10, { minutes: 25 });
  const light = fill(16, "valkyra", 40, { minutes: 25 });
  const result = plan([buddyA, buddyB, ...heavy, ...light], {
    countGap: 1,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
    maxMovesPerPass: 4,
    gearSafeMin: 0,
  });
  const reunited = result.moves.filter((move) => move.tag === "BCE" && /друз/i.test(move.detail));
  assert.ok(reunited.length >= 1, "BCE friends should reunite");
  const sideOf = (id: string, start: string) => {
    const last = [...result.moves].reverse().find((move) => move.steamId === id);
    return last?.to || start;
  };
  assert.equal(sideOf(buddyA.steamId, "lonestar"), sideOf(buddyB.steamId, "valkyra"));
}

{
  // 1↔1 при равных сторонах: обмен на безтегового, оба BCE вместе, люди ±1.
  const buddyA = person(1, { side: "lonestar", tag: "BCE", minutes: 10 });
  const buddyB = person(2, { side: "valkyra", tag: "BCE", minutes: 10 });
  const left = fill(10, "lonestar", 10, { minutes: 5 });
  const right = fill(10, "valkyra", 30, { minutes: 5 });
  const result = plan([buddyA, buddyB, ...left, ...right], {
    countGap: 1,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
    maxMovesPerPass: 4,
    gearSafeMin: 0,
  });
  const friendMove = result.moves.find((move) => move.tag === "BCE" && /друз/i.test(move.detail));
  assert.ok(friendMove, "should reunite BCE via swap");
  assert.ok(result.moves.some((move) => /встречн/i.test(move.detail)), "needs returnee");
}

{
  // Count: берём свежих (<5), старше 14 не трогаем.
  const fresh = person(1, { side: "lonestar", minutes: 2, elo: 1000, games: 5 });
  const veteran = person(2, { side: "lonestar", minutes: 20, elo: 1400, games: 20 });
  const rest = fill(20, "lonestar", 10, { minutes: 25, elo: 1000 });
  const other = fill(18, "valkyra", 40, { minutes: 20, elo: 1000 });
  const result = plan([fresh, veteran, ...rest, ...other], {
    countGap: 1,
    severeCount: 5,
    freshMin: 5,
    fieldLockMin: 14,
    gearSafeMin: 5,
    maxMovesPerPass: 2,
  });
  assert.ok(result.moves.length >= 1);
  assert.equal(result.moves[0].steamId, fresh.steamId);
  assert.equal(result.moves.every((move) => move.steamId !== veteran.steamId), true);
}

{
  // Среди свежих с ELO — кого перенос лучше ровняет средние сторон.
  const strong = person(1, { side: "lonestar", minutes: 2, elo: 1400, games: 20 });
  const weak = person(2, { side: "lonestar", minutes: 2, elo: 900, games: 20 });
  const rest = fill(20, "lonestar", 10, { minutes: 20, elo: 1100, games: 10 });
  const other = fill(18, "valkyra", 40, { minutes: 20, elo: 1000, games: 10 });
  const result = plan([strong, weak, ...rest, ...other], {
    countGap: 1,
    severeCount: 5,
    freshMin: 5,
    fieldLockMin: 14,
    gearSafeMin: 5,
    maxMovesPerPass: 1,
  });
  assert.equal(result.moves.length, 1);
  assert.equal(result.moves[0].steamId, strong.steamId);
}

{
  // Без ELO (games=0) — просто перекидываем свежего, не ждём «идеальный» рейтинг.
  const noElo = person(1, { side: "lonestar", minutes: 1, elo: 1000, games: 0 });
  const rated = person(2, { side: "lonestar", minutes: 1, elo: 1500, games: 30 });
  const rest = fill(20, "lonestar", 10, { minutes: 20 });
  const other = fill(18, "valkyra", 40, { minutes: 20 });
  const result = plan([noElo, rated, ...rest, ...other], {
    countGap: 1,
    severeCount: 5,
    freshMin: 5,
    fieldLockMin: 14,
    gearSafeMin: 5,
    maxMovesPerPass: 1,
  });
  assert.equal(result.moves[0].steamId, noElo.steamId);
}

{
  // Count не делает встречный своп и не выдёргивает пачку FOB «просто так».
  const pack = fill(7, "lonestar", 1, { tag: "FOB", minutes: 3 });
  const solo = person(20, { side: "valkyra", minutes: 2, elo: 1000, games: 5 });
  const heavy = fill(20, "valkyra", 30, { minutes: 2 });
  const rest = fill(12, "lonestar", 60, { minutes: 2 });
  const result = plan([...pack, solo, ...heavy, ...rest], {
    countGap: 1,
    severeCount: 3,
    freshMin: 5,
    fieldLockMin: 14,
    gearSafeMin: 5,
    maxMovesPerPass: 4,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
  });
  assert.equal(result.moves.some((move) => /встречн/i.test(move.detail) && move.reason === "count"), false);
  assert.equal(result.moves.filter((move) => move.tag === "FOB" && move.reason === "count").length, 0);
  assert.ok(result.moves.some((move) => move.reason === "count" && move.to === "lonestar"));
}

{
  // Через 30 с: на одной стороне FOB > KRIG → весь KRIG на другую.
  const fob = fill(6, "lonestar", 1, { tag: "FOB", minutes: 1 });
  const krig = fill(3, "lonestar", 20, { tag: "KRIG", minutes: 1 });
  const rest = [
    ...fill(10, "lonestar", 40, { minutes: 1 }),
    ...fill(18, "valkyra", 60, { minutes: 1 }),
  ];
  const early = plan([...fob, ...krig, ...rest], {
    clanOpposeSec: 30,
    countGap: 40,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
    maxMovesPerPass: 4,
  }, { matchAgeSec: 10, matchAgeMin: 0, held: quiet });
  assert.equal(early.moves.filter((move) => move.tag === "KRIG").length, 0);

  const ready = plan([...fob, ...krig, ...rest], {
    clanOpposeSec: 30,
    countGap: 40,
    tagSlack: 99,
    eloGap: 9999,
    scoreGap: 9999,
    maxMovesPerPass: 4,
  }, { matchAgeSec: 35, matchAgeMin: 0.5, held: quiet });
  const moved = ready.moves.filter((move) => move.tag === "KRIG");
  assert.equal(moved.length, 3);
  assert.ok(moved.every((move) => move.to === "valkyra" && move.reason === "tag"));
}

{
  // До 90 человек ровняем число, но не тех, кто уже закупился. Деньги на смене стороны сгорают.
  const geared = [
    ...fill(8, "valkyra", 1, { minutes: 8, elo: 1400, games: 20 }),
    ...fill(4, "lonestar", 20, { minutes: 8, elo: 900, games: 20 }),
  ];
  const young = fill(2, "valkyra", 40, { minutes: 1, elo: 1000, games: 0 });
  const result = plan([...geared, ...young], {
    staffUntil: 90,
    refillTo: 60,
    gearSafeMin: 2,
    countGap: 1,
  });
  assert.equal(result.moves.length, 2);
  assert.ok(result.moves.every((move) => young.some((player) => player.steamId === move.steamId)));
  assert.ok(result.moves.every((move) => move.to === "lonestar" && move.reason === "count"));
}

{
  const cooled = person(1, { side: "valkyra", minutes: 1, cooled: true });
  const rest = [
    ...fill(6, "valkyra", 10, { minutes: 12 }),
    ...fill(3, "lonestar", 30, { minutes: 12 }),
  ];
  const result = plan([cooled, ...rest], {
    staffUntil: 90,
    refillTo: 60,
    gearSafeMin: 2,
    countGap: 1,
  });
  assert.equal(result.moves.length, 0);
  assert.match(result.note, /закуп/);
}

{
  // 52 против 48 при потолке 50. Уходят двое только что зашедших, ветераны остаются. Итог 50 на 50.
  const extras = fill(2, "valkyra", 1, { minutes: 0 });
  const blue = fill(50, "valkyra", 10, { minutes: 20, elo: 1400, games: 30 });
  const red = fill(48, "lonestar", 200, { minutes: 20, elo: 900, games: 30 });
  const result = plan([...extras, ...blue, ...red], {
    staffUntil: 90,
    sideCap: 50,
    gearSafeMin: 2,
    countGap: 1,
    eloGap: 50,
  });
  assert.equal(result.moves.length, 2);
  assert.ok(result.moves.every((move) => extras.some((player) => player.steamId === move.steamId)));
  assert.ok(result.moves.every((move) => move.to === "lonestar"));
}

{
  // Перевес на 1, но все уже в игре — выбор закрыт, закуп не сжигаем.
  const big = fill(26, "valkyra", 1, { minutes: 10 });
  const small = fill(25, "lonestar", 40, { minutes: 10 });
  const held = plan([...big, ...small], { staffUntil: 90, sideCap: 50, gearSafeMin: 2, countGap: 1 });
  assert.equal(held.moves.length, 0);
  const joiner = person(99, { side: "valkyra", minutes: 0 });
  const moved = plan([...big, ...small, joiner], { staffUntil: 90, sideCap: 50, gearSafeMin: 2, countGap: 1 });
  assert.equal(moved.moves.length, 1);
  assert.equal(moved.moves[0]?.steamId, joiner.steamId);
  assert.equal(moved.moves[0]?.to, "lonestar");
}

console.log("balance-plan: ok");
