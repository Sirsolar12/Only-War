import { ONLY_WAR } from "../config.mjs";
import {
  characteristicStepXpCost,
  countMatchingAptitudes,
  skillRankXpCost,
  talentXpCost
} from "./rules.mjs";

/**
 * Evaluate a Regiment Creation build (Chapter II: 12 Creation Points + 30 Standard Kit Points).
 *
 * @param {object} params
 * @param {number} [params.baseBudget=12]
 * @param {number} [params.bonusPoints=0]
 * @param {object[]} [params.selectedOptions=[]] - Array of RegimentOption `system` (or `{ name, system }`) objects
 * @param {Record<string, number>} [params.chosenCharBonuses={}] - Extra bonuses chosen from `characteristicChoices`
 * @param {object[]} [params.selectedKitItems=[]] - Array of `{ cost, quantity, name }` kit selections
 * @param {boolean} [params.convertRemainingToKit=true] - Convert unspent creation points (x2) into Kit Points
 * @returns {object}
 */
export function evaluateRegimentBuild({
  baseBudget = 12,
  bonusPoints = 0,
  selectedOptions = [],
  chosenCharBonuses = {},
  selectedKitItems = [],
  convertRemainingToKit = true
} = {}) {
  let creationSpent = 0;
  let drawbackBonus = 0;
  let kitPointsBonusFromOptions = 0;
  let woundsModifier = 0;
  let isHighborn = false;

  const characteristicModifiers = Object.fromEntries(
    ONLY_WAR.CHARACTERISTIC_KEYS.map(k => [k, Number(chosenCharBonuses[k] ?? 0)])
  );
  const aptitudes = [];
  const skills = [];
  const talents = [];
  const traits = [];
  const grantedKitNames = [];

  for (const raw of selectedOptions) {
    const sys = raw?.system ?? raw;
    if (!sys) continue;
    const slug = sys.slug ?? "";
    if (slug === "highborn") isHighborn = true;

    const cost = Number(sys.cost ?? 0);
    if (sys.optionType === "drawback" || cost < 0) {
      drawbackBonus += Math.abs(cost);
    } else {
      creationSpent += cost;
    }

    kitPointsBonusFromOptions += Number(sys.kitPointsBonus ?? 0);
    woundsModifier += Number(sys.woundsModifier ?? 0);

    for (const k of ONLY_WAR.CHARACTERISTIC_KEYS) {
      characteristicModifiers[k] += Number(sys.characteristicModifiers?.[k] ?? 0);
    }

    if (sys.aptitude) aptitudes.push(sys.aptitude);
    for (const s of sys.skills ?? []) skills.push(s);
    for (const t of sys.talents ?? []) talents.push(t);
    for (const tr of sys.traits ?? []) traits.push(tr);
    for (const ki of sys.kitItems ?? []) grantedKitNames.push(ki);
  }

  const totalCreationBudget = Number(baseBudget) + Number(bonusPoints) + drawbackBonus;
  const creationRemaining = totalCreationBudget - creationSpent;
  const convertedKitPoints = convertRemainingToKit && creationRemaining > 0 ? creationRemaining * 2 : 0;

  let kitSpent = 0;
  for (const entry of selectedKitItems) {
    const unitCost = Math.max(0, Number(entry.cost ?? entry.kitPointCost ?? 0));
    const qty = Math.max(1, Number(entry.quantity ?? 1));
    kitSpent += unitCost * qty;
  }

  const totalKitBudget = Math.max(0, 30 + kitPointsBonusFromOptions + convertedKitPoints);
  const kitRemaining = totalKitBudget - kitSpent;
  const baseLogistics = isHighborn ? 20 : 10;

  return {
    totalCreationBudget,
    drawbackBonus,
    creationSpent,
    creationRemaining,
    convertedKitPoints,
    kitPointsBonusFromOptions,
    totalKitBudget,
    kitSpent,
    kitRemaining,
    characteristicModifiers,
    woundsModifier,
    baseLogistics,
    aptitudes,
    skills,
    talents,
    traits,
    grantedKitNames,
    isValid: creationRemaining >= 0 && kitRemaining >= 0
  };
}

/**
 * Resolve starting Fate Points from a 1d10 roll per Table 3-13 (Core p. 99):
 * 1-7 => 1, 8-9 => 2, 10 => 3.
 *
 * @param {number} rollTotal
 * @returns {number}
 */
export function resolveFateFromRoll(rollTotal) {
  const n = Math.trunc(Number(rollTotal ?? 1));
  if (n >= 10) return 3;
  if (n >= 8) return 2;
  return 1;
}

/**
 * Special racial characteristic modifiers for Abhuman Support Specialists (Chapter III pp. 88, 90).
 * Note: Specialty `characteristicBonus` (+10 S for Ogryn, +10 Per for Ratling) is stored on the Specialty item,
 * while secondary racial modifiers are returned here so CharacterWizard applies exact Core Rulebook totals.
 *
 * @param {string} specialtySlug
 * @returns {Record<string, number>}
 */
export function getSpecialtySecondaryModifiers(specialtySlug) {
  const base = Object.fromEntries(ONLY_WAR.CHARACTERISTIC_KEYS.map(k => [k, 0]));
  if (specialtySlug === "ogryn") {
    // Ogryn total: +10 S (primary), +10 T, -15 Int, -10 Ag
    base.t = 10;
    base.int = -15;
    base.ag = -10;
  } else if (specialtySlug === "ratling") {
    // Ratling total: +10 Per (primary), +10 Fel, -10 T, -5 S
    base.fel = 10;
    base.t = -10;
    base.s = -5;
  }
  return base;
}

/**
 * Validate Only War Point-Buy allocation (Chapter III p. 69):
 * Start at 20 in all 9 characteristics, allocate 100 points, each characteristic between 23 and 40 (3..20 allocated).
 *
 * @param {Record<string, number>} baseScores - Map of `ws`..`fel` => base score (expected 23..40)
 * @param {number} [budget=100]
 * @returns {{ spent: number, remaining: number, outOfRange: string[], isValid: boolean }}
 */
export function validatePointBuy(baseScores, budget = 100) {
  let spent = 0;
  const outOfRange = [];
  for (const key of ONLY_WAR.CHARACTERISTIC_KEYS) {
    const val = Math.trunc(Number(baseScores?.[key] ?? 20));
    spent += val - 20;
    if (val < 23 || val > 40) outOfRange.push(key);
  }
  const remaining = budget - spent;
  return {
    spent,
    remaining,
    outOfRange,
    isValid: remaining === 0 && outOfRange.length === 0
  };
}

/**
 * Resolve Character Aptitudes, detecting duplicates granted by Specialty + Regiment Doctrines
 * and applying player-selected Characteristic Aptitude replacements (Core p. 99).
 *
 * @param {object} params
 * @param {Iterable<string>} [params.specialtyAptitudes=[]]
 * @param {Iterable<string>} [params.regimentAptitudes=[]]
 * @param {string[]} [params.duplicateReplacements=[]] - Characteristic keys (`ws`..`fel`) chosen for duplicates
 * @returns {{ aptitudes: string[], duplicateCount: number, duplicates: string[] }}
 */
export function resolveCharacterAptitudes({
  specialtyAptitudes = [],
  regimentAptitudes = [],
  duplicateReplacements = []
} = {}) {
  const finalSet = new Set(["general"]);
  const duplicates = [];

  for (const apt of [...specialtyAptitudes, ...regimentAptitudes]) {
    if (!apt) continue;
    if (finalSet.has(apt)) {
      duplicates.push(apt);
    } else {
      finalSet.add(apt);
    }
  }

  for (const rep of duplicateReplacements) {
    if (ONLY_WAR.CHARACTERISTIC_KEYS.includes(rep) && !finalSet.has(rep)) {
      finalSet.add(rep);
    }
  }

  return {
    aptitudes: [...finalSet],
    duplicateCount: duplicates.length,
    duplicates
  };
}

/**
 * Compute XP cost to increase Psy Rating to `nextRating` (`200 * nextRating`, Chapter VII p. 218).
 *
 * @param {number} nextRating
 * @returns {number}
 */
export function computePsyRatingXpCost(nextRating) {
  const r = Math.max(1, Math.trunc(Number(nextRating ?? 1)));
  return r * 200;
}

/**
 * Compute XP cost for an Advancement Manager purchase candidate.
 */
export function computeAdvanceCandidateCost(actorAptitudes, candidate) {
  if (candidate.kind === "characteristic") {
    const meta = ONLY_WAR.CHARACTERISTICS[candidate.key];
    const matches = countMatchingAptitudes(actorAptitudes, meta.aptitude1, meta.aptitude2);
    return { matches, cost: characteristicStepXpCost(candidate.nextStep, matches) };
  }
  if (candidate.kind === "skill") {
    const matches = countMatchingAptitudes(actorAptitudes, candidate.aptitude1, candidate.aptitude2);
    return { matches, cost: skillRankXpCost(candidate.nextRank, matches) };
  }
  if (candidate.kind === "talent") {
    const matches = countMatchingAptitudes(actorAptitudes, candidate.aptitude1, candidate.aptitude2);
    return { matches, cost: talentXpCost(candidate.tier, matches) };
  }
  if (candidate.kind === "psyRating") {
    return { matches: 2, cost: computePsyRatingXpCost(candidate.nextRating) };
  }
  return { matches: 0, cost: Math.max(0, Number(candidate.xpCost ?? 0)) };
}
