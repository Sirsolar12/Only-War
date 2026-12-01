import { test } from "node:test";
import assert from "node:assert/strict";
import {
  corruptionDegree,
  evaluateFearTest,
  insanityBuyOff,
  insanityDegree,
  isFearImmuneByInsanity,
  lookupRow,
  psychologyConsequences,
  resolveMalignancyTest,
  resolveMutationTest,
  resolveTraumaTest
} from "../module/helpers/psychology.mjs";

test("Table 9-6: fear modifiers and combat shock (+10 per DoF)", () => {
  // WP 40, Ужас (3) → target 20; roll 55 fails.
  const fear = evaluateFearTest({ wpRoll: 55, targetWP: 40, fearRating: 3, shockRoll: 30 });
  assert.equal(fear.modifier, -20);
  assert.equal(fear.effectiveTarget, 20);
  assert.equal(fear.success, false);
  assert.equal(fear.shockModifier, fear.dof * 10);
  assert.equal(fear.shockTotal, 30 + fear.dof * 10);
  assert.equal(fear.shock.key, lookupRow("shock", fear.shockTotal).key);

  const spook = evaluateFearTest({ wpRoll: 30, targetWP: 35, fearRating: 1 });
  assert.equal(spook.modifier, 0);
  assert.equal(spook.success, true);
  assert.equal(spook.shockTotal, null);
});

test("Fear out of combat: shaken −10, 1d5 IP only on 3+ DoF; no shock roll", () => {
  const minor = evaluateFearTest({ wpRoll: 45, targetWP: 35, fearRating: 1, inCombat: false });
  assert.equal(minor.success, false);
  assert.equal(minor.shaken, true);
  assert.equal(minor.shakenPenalty, -10);
  assert.equal(minor.gainsInsanityDie, null);
  assert.equal(minor.shockTotal, null);

  const bad = evaluateFearTest({ wpRoll: 90, targetWP: 35, fearRating: 2, inCombat: false });
  assert.ok(bad.dof >= 3);
  assert.equal(bad.gainsInsanityDie, "1d5");
});

test("Fear immunity: talents and «Лишь безумец имеет силу процветать…»", () => {
  assert.equal(isFearImmuneByInsanity(39, 2), false);
  assert.equal(isFearImmuneByInsanity(40, 2), true);
  assert.equal(isFearImmuneByInsanity(60, 3), true);
  assert.equal(isFearImmuneByInsanity(79, 4), false);
  assert.equal(evaluateFearTest({ fearRating: 2, insanityPoints: 45 }).immuneReason, "insanity");
  assert.equal(evaluateFearTest({ fearRating: 4, hasFearless: true }).immuneReason, "fearless");
  assert.equal(evaluateFearTest({ fearRating: 4, hasIntoTheJawsOfHell: true }).immune, true);
  assert.equal(evaluateFearTest({ fearRating: 2, hasJaded: true, isMundaneHorror: true }).immuneReason, "jaded");
  // Jaded does not help against the horrors of the Warp.
  assert.equal(evaluateFearTest({ wpRoll: 99, fearRating: 2, hasJaded: true }).immune, false);
  // Resistance (Fear) adds +10.
  assert.equal(evaluateFearTest({ wpRoll: 99, targetWP: 30, fearRating: 2, hasResistanceFear: true }).effectiveTarget, 30);
});

test("Tables 9-7 / 9-10: named degrees and test modifiers", () => {
  assert.deepEqual([0, 9, 10, 39, 40, 59, 60, 79, 80, 99, 100].map(p => insanityDegree(p).key), [
    "stable", "stable", "unsettled", "unsettled", "disturbed", "disturbed", "unhinged", "unhinged", "deranged", "deranged", "insane"
  ]);
  assert.deepEqual([10, 40, 60, 80].map(p => insanityDegree(p).traumaModifier), [10, 0, -10, -20]);
  assert.deepEqual([1, 30, 31, 60, 61, 90, 91, 99, 100].map(p => corruptionDegree(p).key), [
    "tainted", "tainted", "soiled", "soiled", "debased", "debased", "profane", "profane", "damned"
  ]);
  assert.deepEqual([30, 31, 61, 91].map(p => corruptionDegree(p).malignancyModifier), [0, -10, -20, -30]);
});

test("Threshold consequences: trauma/malignancy per 10, disorders at 40/60/80, mutation per 30, removal at 100", () => {
  const a = psychologyConsequences({ previousInsanity: 8, newInsanity: 12, previousCorruption: 28, newCorruption: 31 });
  assert.equal(a.traumaTests, 1);
  assert.equal(a.malignancyTests, 1);
  assert.equal(a.mutationTests, 1);
  assert.deepEqual(a.disordersGained, []);

  // 10-band crossings that are not multiples of 30 never call for mutation.
  const b = psychologyConsequences({ previousCorruption: 38, newCorruption: 45 });
  assert.equal(b.malignancyTests, 1);
  assert.equal(b.mutationTests, 0);

  const c = psychologyConsequences({ previousInsanity: 35, newInsanity: 64 });
  assert.equal(c.traumaTests, 3);
  assert.deepEqual(c.disordersGained, ["minor", "severe"]);

  const d = psychologyConsequences({ previousInsanity: 95, newInsanity: 101, previousCorruption: 99, newCorruption: 100 });
  assert.equal(d.insanityRemoved, true);
  assert.equal(d.corruptionRemoved, true);
  assert.equal(d.traumaTests, 0);
  assert.equal(d.malignancyTests, 0);

  const none = psychologyConsequences({ previousInsanity: 12, newInsanity: 18 });
  assert.equal(none.traumaTests, 0);
});

test("Trauma test: WP + Table 9-7, failure → Table 9-8 at +10/DoF", () => {
  const pass = resolveTraumaTest({ roll: 40, wpTotal: 35, insanityPoints: 12 });
  assert.equal(pass.modifier, 10);
  assert.equal(pass.effectiveTarget, 45);
  assert.equal(pass.success, true);
  assert.equal(pass.trauma, null);

  const fail = resolveTraumaTest({ roll: 80, wpTotal: 35, insanityPoints: 62, traumaRoll: 50 });
  assert.equal(fail.modifier, -10);
  assert.equal(fail.success, false);
  assert.equal(fail.traumaTotal, 50 + fail.dof * 10);
  assert.ok(fail.trauma.text.length > 0);
  // The Russian edition lacks the 121-130 row: read as the row below it.
  assert.equal(lookupRow("mental-trauma", 125).key, "101-120");
  assert.equal(lookupRow("mental-trauma", 250).key, "171+");
});

test("Malignancy test: WP + Table 9-10; owned malignancies are rerolled", () => {
  const fail = resolveMalignancyTest({ roll: 90, wpTotal: 40, corruptionPoints: 40, malignancyRolls: [5, 12], ownedKeys: ["01-10"] });
  assert.equal(fail.modifier, -10);
  assert.equal(fail.success, false);
  assert.equal(fail.rerolls, 1);
  assert.equal(fail.malignancy.key, "11-15");
  assert.equal(fail.malignancyRoll, 12);

  const pending = resolveMalignancyTest({ roll: 90, wpTotal: 40, corruptionPoints: 10, malignancyRolls: [3], ownedKeys: ["01-10"] });
  assert.equal(pending.needsMoreRolls, true);
});

test("Mutation test: two characteristics; mutation when the tests fail", () => {
  const resisted = resolveMutationTest([{ key: "t", target: 40, roll: 20 }, { key: "wp", target: 35, roll: 90 }]);
  assert.equal(resisted.failures, 1);
  assert.equal(resisted.mutation, false);
  const mutated = resolveMutationTest([{ key: "t", target: 40, roll: 70 }, { key: "wp", target: 35, roll: 90 }]);
  assert.equal(mutated.mutation, true);
});

test("Insanity buy-off: 100 XP per point, never below the degree; confession doubles", () => {
  assert.deepEqual(insanityBuyOff({ insanityPoints: 47, xp: 1000 }), { points: 7, xp: 700 });
  assert.deepEqual(insanityBuyOff({ insanityPoints: 47, xp: 300 }), { points: 3, xp: 300 });
  assert.deepEqual(insanityBuyOff({ insanityPoints: 47, xp: 300, confession: true }), { points: 6, xp: 300 });
  assert.deepEqual(insanityBuyOff({ insanityPoints: 47, xp: 1000, confession: true }), { points: 7, xp: 400 });
  assert.deepEqual(insanityBuyOff({ insanityPoints: 40, xp: 500 }), { points: 0, xp: 0 });
  assert.deepEqual(insanityBuyOff({ insanityPoints: 15, xp: 50 }), { points: 0, xp: 0 });
});
