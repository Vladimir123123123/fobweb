import assert from "node:assert/strict";
import { eloShare } from "./elo.js";

assert.deepEqual(eloShare("win", true, false), { score: 1, weight: 1, outcome: "win" });
assert.deepEqual(eloShare("loss", false, true), { score: 0, weight: 1, outcome: "loss" });
assert.deepEqual(eloShare("leave", true, false), { score: 1, weight: 0.5, outcome: "leave" });
assert.deepEqual(eloShare("leave", false, true), { score: 0, weight: 0.5, outcome: "leave" });
assert.deepEqual(eloShare("leave", false, false), { score: 0, weight: 0.5, outcome: "leave" });

console.log("elo-share.test.ts ok");
