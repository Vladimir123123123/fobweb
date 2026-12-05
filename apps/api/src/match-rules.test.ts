import assert from "node:assert/strict";
import {
  factionAfterLateAb,
  matchResult,
  shouldRotateMatchSegment,
} from "./match-rules.js";

assert.equal(matchResult("Lonestar", "Lonestar", false, 20), "win");
assert.equal(matchResult("Valkyra", "Lonestar", false, 20), "loss");
assert.equal(matchResult("Lonestar", "Lonestar", true, 5), "leave");
assert.equal(matchResult("Lonestar", "Lonestar", false, 5), "");

assert.equal(
  factionAfterLateAb("Lonestar", "Lonestar", { from: "Valkyra", to: "Lonestar" }),
  "Valkyra",
);
assert.equal(
  factionAfterLateAb("Valkyra", "Lonestar", { from: "Lonestar", to: "Valkyra" }),
  "Lonestar",
);
assert.equal(
  factionAfterLateAb("Lonestar", "Lonestar", { from: "Lonestar", to: "Valkyra" }),
  "Lonestar",
);
assert.equal(factionAfterLateAb("Lonestar", "Lonestar", null), "Lonestar");

assert.equal(
  shouldRotateMatchSegment({
    hasSegment: false,
    segmentGameId: "",
    segmentMap: "",
    lastMaxScore: 0,
    gameId: "abc",
    map: "Bakurani",
    maxScore: 0,
  }),
  true,
);
assert.equal(
  shouldRotateMatchSegment({
    hasSegment: true,
    segmentGameId: "abc",
    segmentMap: "Bakurani",
    lastMaxScore: 40,
    gameId: "abc",
    map: "Bakurani",
    maxScore: 45,
  }),
  false,
);
assert.equal(
  shouldRotateMatchSegment({
    hasSegment: true,
    segmentGameId: "abc",
    segmentMap: "Bakurani",
    lastMaxScore: 40,
    gameId: "abc",
    map: "Zestafona",
    maxScore: 0,
  }),
  true,
);
assert.equal(
  shouldRotateMatchSegment({
    hasSegment: true,
    segmentGameId: "abc",
    segmentMap: "Bakurani",
    lastMaxScore: 40,
    gameId: "abc",
    map: "Bakurani",
    maxScore: 1,
  }),
  true,
);
assert.equal(
  shouldRotateMatchSegment({
    hasSegment: true,
    segmentGameId: "abc",
    segmentMap: "Bakurani",
    lastMaxScore: 40,
    gameId: "abc",
    map: "Russia",
    maxScore: 40,
    theater: true,
  }),
  false,
);

console.log("match-rules.test.ts ok");
