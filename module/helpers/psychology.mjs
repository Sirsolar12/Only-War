import { RULEBOOK_TABLES } from "../data/tables/rulebook-tables.mjs";
import { evaluateD100 } from "./rules.mjs";

/**
 * Chapter IX «Страх и проклятие» (Core Rulebook): fear, insanity and corruption.
 * Pure rules; Foundry-facing rolls live in `dice/rolls.mjs`.
 */

/** Table 9-6 «Степени страха»: modifier to the Fear test (Willpower) by Fear rating. */
export const FEAR_MODIFIERS = Object.freeze({ 1: 0, 2: -10, 3: -20, 4: -30 });

/**
 * Table 9-7 «Степени безумия». A disorder is gained on reaching 40 (minor), 60 (severe) and
 * 80 (acute) points; at 100 the character is removed from play.
 */
export const INSANITY_DEGREES = Object.freeze([
  { min: 0, max: 9, key: "stable", traumaModifier: null },
  { min: 10, max: 39, key: "unsettled", traumaModifier: 10 },
  { min: 40, max: 59, key: "disturbed", traumaModifier: 0 },
  { min: 60, max: 79, key: "unhinged", traumaModifier: -10 },
  { min: 80, max: 99, key: "deranged", traumaModifier: -20 },
  { min: 100, max: Infinity, key: "insane", traumaModifier: null }
]);

export const DISORDER_THRESHOLDS = Object.freeze([
  { points: 40, severity: "minor" },
  { points: 60, severity: "severe" },
  { points: 80, severity: "acute" }
]);

/**
 * Table 9-10 «Степени порчи». A malignancy test is due every 10 points; every 30 points calls
 * for a mutation test; at 100 the character is removed from play.
 */
export const CORRUPTION_DEGREES = Object.freeze([
  { min: 0, max: 30, key: "tainted", malignancyModifier: 0 },
  { min: 31, max: 60, key: "soiled", malignancyModifier: -10 },
  { min: 61, max: 90, key: "debased", malignancyModifier: -20 },
  { min: 91, max: 99, key: "profane", malignancyModifier: -30 },
  { min: 100, max: Infinity, key: "damned", malignancyModifier: null }
]);

const band = (table, points) => {
  const n = Math.max(0, Math.trunc(Number(points) || 0));
  return table.find(d => n >= d.min && n <= d.max) ?? table.at(-1);
};

export const insanityDegree = points => band(INSANITY_DEGREES, points);
export const corruptionDegree = points => band(CORRUPTION_DEGREES, points);

/**
 * «Лишь безумец имеет силу процветать…»: a source of fear has no effect (and needs no test) when
 * the tens of the character's Insanity Points are at least twice its Fear rating.
 */
export function isFearImmuneByInsanity(insanityPoints = 0, fearRating = 1) {
  const tens = Math.floor(Math.max(0, Number(insanityPoints) || 0) / 10);
  return fearRating > 0 && tens >= 2 * fearRating;
}

/**
 * Fear test (Willpower + Table 9-6).
 * In combat a failure means a Table 9-5 «Шок» roll with +10 per DoF. Out of combat the character is
 * shaken (−10 to tests needing concentration while near the source) and gains 1d5 Insanity Points on
 * 3+ DoF.
 * Immunity: «Бесстрашие», «К демону в пасть» (aura), «Страдалец» against mundane horrors, or enough
 * Insanity Points (see `isFearImmuneByInsanity`). «Сопротивляемость (страх)» gives +10.
 */
export function evaluateFearTest({
  wpRoll = 60,
  targetWP = 35,
  fearRating = 1,
  inCombat = true,
  isMundaneHorror = false,
  insanityPoints = 0,
  hasJaded = false,
  hasFearless = false,
  hasIntoTheJawsOfHell = false,
  hasResistanceFear = false,
  shockRoll = 45
} = {}) {
  const rating = Math.max(0, Math.min(4, Math.trunc(Number(fearRating || 0))));
  let immuneReason = null;
  if (rating <= 0) immuneReason = "noFear";
  else if (hasFearless) immuneReason = "fearless";
  else if (hasIntoTheJawsOfHell) immuneReason = "intoTheJawsOfHell";
  else if (hasJaded && isMundaneHorror) immuneReason = "jaded";
  else if (isFearImmuneByInsanity(insanityPoints, rating)) immuneReason = "insanity";
  if (immuneReason) {
    return { immune: true, immuneReason, success: true, dos: 0, dof: 0, shockTotal: null };
  }

  const modifier = FEAR_MODIFIERS[rating] + (hasResistanceFear ? 10 : 0);
  const effectiveTarget = Math.max(1, Math.min(100, targetWP + modifier));
  const out = evaluateD100(wpRoll, effectiveTarget);
  const base = { immune: false, immuneReason: null, ...out, modifier, effectiveTarget, inCombat };
  if (out.success) return { ...base, shockTotal: null };

  if (!inCombat) {
    return {
      ...base,
      shockTotal: null,
      shaken: true,
      shakenPenalty: -10,
      gainsInsanityDie: out.dof >= 3 ? "1d5" : null
    };
  }
  const shockModifier = out.dof * 10;
  const shockTotal = Number(shockRoll || 50) + shockModifier;
  return { ...base, shockModifier, shockTotal, shock: lookupRow("shock", shockTotal) };
}

/** Row of a verbatim rulebook table for a total; totals above the table read as its last row. */
export function lookupRow(tableId, total) {
  const rows = RULEBOOK_TABLES[tableId].rows;
  const n = Math.trunc(Number(total));
  const exact = rows.find(r => n >= r.min && n <= r.max);
  if (exact) return exact;
  if (n < rows[0].min) return rows[0];
  // Table 9-8 has no 121-130 row in the Russian edition: read the gap as the row below it.
  return [...rows].reverse().find(r => r.max < n) ?? rows.at(-1);
}

const countCrossed = (prev, next, step) =>
  Math.max(0, Math.floor(Math.max(0, next) / step) - Math.floor(Math.max(0, prev) / step));

/**
 * What a change of Insanity / Corruption Points calls for.
 * - Trauma test for every 10 Insanity Points reached; disorders at 40 / 60 / 80; removal at 100.
 * - Malignancy test for every 10 Corruption Points; mutation test for every 30; removal at 100.
 */
export function psychologyConsequences({
  previousInsanity = 0,
  newInsanity = 0,
  previousCorruption = 0,
  newCorruption = 0
} = {}) {
  const insanityRemoved = previousInsanity < 100 && newInsanity >= 100;
  const corruptionRemoved = previousCorruption < 100 && newCorruption >= 100;
  return {
    traumaTests: insanityRemoved ? 0 : countCrossed(previousInsanity, newInsanity, 10),
    disordersGained: DISORDER_THRESHOLDS
      .filter(t => previousInsanity < t.points && newInsanity >= t.points && newInsanity < 100)
      .map(t => t.severity),
    insanityRemoved,
    malignancyTests: corruptionRemoved ? 0 : countCrossed(previousCorruption, newCorruption, 10),
    mutationTests: corruptionRemoved ? 0 : countCrossed(previousCorruption, newCorruption, 30),
    corruptionRemoved
  };
}

/**
 * Trauma test: Willpower modified by Table 9-7; on failure roll Table 9-8 with +10 per DoF.
 * The result takes effect after the scene in which the points were gained.
 */
export function resolveTraumaTest({ roll, wpTotal, insanityPoints, traumaRoll = 50 }) {
  const modifier = insanityDegree(insanityPoints).traumaModifier ?? 0;
  const effectiveTarget = Math.max(1, Math.min(100, wpTotal + modifier));
  const out = evaluateD100(roll, effectiveTarget);
  if (out.success) return { ...out, modifier, effectiveTarget, trauma: null };
  const traumaTotal = Number(traumaRoll) + out.dof * 10;
  return { ...out, modifier, effectiveTarget, traumaTotal, trauma: lookupRow("mental-trauma", traumaTotal) };
}

/**
 * Malignancy test: Willpower modified by Table 9-10; on failure roll Table 9-9. A malignancy the
 * character already has is rerolled.
 * @param {number[]} malignancyRolls  d100 results to use in order (the first that gives a new row wins).
 * @param {string[]} ownedKeys        Table 9-9 row keys the character already has.
 */
export function resolveMalignancyTest({ roll, wpTotal, corruptionPoints, malignancyRolls = [], ownedKeys = [] }) {
  const modifier = corruptionDegree(corruptionPoints).malignancyModifier ?? 0;
  const effectiveTarget = Math.max(1, Math.min(100, wpTotal + modifier));
  const out = evaluateD100(roll, effectiveTarget);
  if (out.success) return { ...out, modifier, effectiveTarget, malignancy: null, rerolls: 0 };
  const owned = new Set(ownedKeys);
  let rerolls = 0;
  for (const r of malignancyRolls) {
    const row = lookupRow("malignancies", r);
    if (!owned.has(row.key)) return { ...out, modifier, effectiveTarget, malignancy: row, malignancyRoll: r, rerolls };
    rerolls += 1;
  }
  return { ...out, modifier, effectiveTarget, malignancy: null, rerolls, needsMoreRolls: true };
}

/**
 * Mutation test (every 30 Corruption Points): the player tests two characteristics of their choice,
 * never one already used against mutation. Read literally, the minor mutation comes «в случае провала
 * которых» — on failing those tests, i.e. both of them; the card shows each result for the GM.
 * @param {{key:string, target:number, roll:number}[]} tests
 */
export function resolveMutationTest(tests = []) {
  const results = tests.map(t => ({ ...t, ...evaluateD100(t.roll, Math.max(1, Math.min(100, t.target))) }));
  const failures = results.filter(r => !r.success).length;
  return { results, failures, mutation: results.length > 0 && failures === results.length };
}

/**
 * «Избавление от очков безумия»: with the GM's permission, 100 XP removes 1 Insanity Point; the
 * degree already reached (and its disorder) stays. Confession (Дополнения, «Духовное утешение»,
 * talent «Исповедник») removes one extra point per 100 XP.
 * @returns {{points:number, xp:number}} points removed and XP actually spent.
 */
export const XP_PER_INSANITY_POINT = 100;

export function insanityBuyOff({ insanityPoints = 0, xp = 0, confession = false } = {}) {
  const perHundred = confession ? 2 : 1;
  const removable = Math.max(0, insanityPoints - insanityDegree(insanityPoints).min);
  const hundreds = Math.floor(Math.max(0, xp) / XP_PER_INSANITY_POINT);
  const points = Math.min(removable, hundreds * perHundred);
  return { points, xp: Math.ceil(points / perHundred) * XP_PER_INSANITY_POINT };
}
