import { ONLY_WAR } from "../config.mjs";

/**
 * Compute derived values for a single Only War characteristic.
 */
export function computeCharacteristic(raw, extraUnnatural = 0) {
  const base = Number(raw?.base ?? 0);
  const advance = Math.max(0, Math.min(4, Math.trunc(Number(raw?.advance ?? 0))));
  const modifier = Number(raw?.modifier ?? 0);
  const damage = Math.max(0, Number(raw?.damage ?? 0));
  const unnatural = Math.max(0, Math.trunc(Number(raw?.unnatural ?? 0) + Number(extraUnnatural ?? 0)));

  const total = Math.max(0, base + advance * 5 + modifier - damage);
  const baseBonus = Math.floor(total / 10);
  const bonus = baseBonus + unnatural;
  const unnaturalDoS = unnatural > 0 ? Math.ceil(unnatural / 2) : 0;

  return { total, baseBonus, bonus, unnatural, unnaturalDoS };
}

/**
 * Count how many aptitudes (`0`, `1`, or `2`) an Actor matches for a pair `(aptitude1, aptitude2)`.
 * In Only War, `"general"` ("Универсальная") is granted to all characters so it naturally matches when present.
 */
export function countMatchingAptitudes(actorAptitudes, aptitude1, aptitude2) {
  const aptSet = actorAptitudes instanceof Set
    ? actorAptitudes
    : new Set(Array.isArray(actorAptitudes) ? actorAptitudes : []);

  let matches = 0;
  if (aptitude1 && aptSet.has(aptitude1)) matches += 1;
  if (aptitude2 && aptitude2 !== aptitude1 && aptSet.has(aptitude2)) matches += 1;
  else if (aptitude2 && aptitude2 === aptitude1 && aptSet.has(aptitude2)) matches += 1;
  return Math.min(2, matches);
}

/**
 * Cost in XP to buy a single Characteristic advance step (`step` 1..4) given `matchingAptitudes` (0..2).
 */
export function characteristicStepXpCost(step, matchingAptitudes) {
  const clampedStep = Math.max(1, Math.min(4, Math.trunc(step)));
  const matches = Math.max(0, Math.min(2, Math.trunc(matchingAptitudes)));
  return ONLY_WAR.CHARACTERISTIC_XP_COSTS[matches][clampedStep - 1];
}

/**
 * Cumulative XP spent across `advance` steps (0..4) of a Characteristic.
 */
export function cumulativeCharacteristicXp(advance, matchingAptitudes, freeSteps = 0) {
  const totalSteps = Math.max(0, Math.min(4, Math.trunc(advance)));
  const paidStart = Math.max(0, Math.min(4, Math.trunc(freeSteps))) + 1;
  let sum = 0;
  for (let step = paidStart; step <= totalSteps; step += 1) {
    sum += characteristicStepXpCost(step, matchingAptitudes);
  }
  return sum;
}

/**
 * Skill rank modifier (Table 4-1): Rank 0 => -20, Rank 1 => +0, Rank 2 => +10, Rank 3 => +20, Rank 4 => +30.
 */
export function skillRankModifier(rank) {
  const r = Math.max(0, Math.min(4, Math.trunc(Number(rank ?? 0))));
  return ONLY_WAR.SKILL_RANKS[r]?.modifier ?? -20;
}

/**
 * Cost in XP to buy a single Skill rank (`rank` 1..4) given `matchingAptitudes` (0..2).
 */
export function skillRankXpCost(rank, matchingAptitudes) {
  const r = Math.max(1, Math.min(4, Math.trunc(rank)));
  const matches = Math.max(0, Math.min(2, Math.trunc(matchingAptitudes)));
  return ONLY_WAR.SKILL_XP_COSTS[matches][r - 1];
}

/**
 * Cumulative XP spent across `rank` (0..4) of a Skill, excluding `freeRanks` granted at creation.
 */
export function cumulativeSkillXp(rank, matchingAptitudes, freeRanks = 0) {
  const targetRank = Math.max(0, Math.min(4, Math.trunc(rank)));
  const startRank = Math.max(0, Math.min(4, Math.trunc(freeRanks))) + 1;
  let sum = 0;
  for (let r = startRank; r <= targetRank; r += 1) {
    sum += skillRankXpCost(r, matchingAptitudes);
  }
  return sum;
}

/**
 * Cost in XP for a Talent of `tier` (1..3) given `matchingAptitudes` (0..2) (Table 3-18).
 */
export function talentXpCost(tier, matchingAptitudes) {
  const t = Math.max(1, Math.min(3, Math.trunc(Number(tier ?? 1))));
  const matches = Math.max(0, Math.min(2, Math.trunc(matchingAptitudes)));
  return ONLY_WAR.TALENT_XP_COSTS[t][matches];
}

/**
 * Cost in XP for an Order of `tier` (1 простой, 2 ветеранский) given `matchingAptitudes` (0..2)
 * (Supplements Table 3-4).
 */
export function orderXpCost(tier, matchingAptitudes) {
  const t = Math.max(1, Math.min(2, Math.trunc(Number(tier ?? 1))));
  const matches = Math.max(0, Math.min(2, Math.trunc(matchingAptitudes)));
  return ONLY_WAR.ORDER_XP_COSTS[t][matches];
}

/**
 * Tactical Movement speeds in meters (Tables 1-4 & 5-6 + Quadruped trait).
 */
export function computeTacticalMovement(agBonus, { size = 4, bonus = 0, isQuadruped = false, overloaded = false } = {}) {
  const clampedSize = Math.max(1, Math.min(10, Math.trunc(Number(size ?? 4))));
  const sizeDelta = ONLY_WAR.SIZES[clampedSize]?.movementDelta ?? 0;
  let effectiveAgB = Math.max(0, Math.trunc(Number(agBonus ?? 0)) + sizeDelta + Math.trunc(Number(bonus ?? 0)));
  if (isQuadruped) effectiveAgB *= 2;
  if (overloaded) effectiveAgB = Math.max(0, effectiveAgB - 1);

  if (effectiveAgB <= 0) {
    return { effectiveAgB: 0, half: 0.5, full: 1, charge: 2, run: 3 };
  }

  return {
    effectiveAgB,
    half: effectiveAgB,
    full: effectiveAgB * 2,
    charge: effectiveAgB * 3,
    run: effectiveAgB * 6
  };
}

/**
 * Narrative Movement speeds (Table 1-5) from effective Agility Bonus.
 */
export function computeNarrativeMovement(effectiveAgB) {
  const key = Math.max(0, Math.min(10, Math.trunc(Number(effectiveAgB ?? 0))));
  return { ...ONLY_WAR.NARRATIVE_MOVEMENT[key] };
}

/**
 * Carrying, Lifting, and Pushing limits in kg (Table 1-7) from `SB + TB`.
 */
export function computeCarryingCapacity(sbPlusTb) {
  const clamped = Math.max(0, Math.min(20, Math.trunc(Number(sbPlusTb ?? 0))));
  return { ...ONLY_WAR.CARRYING_WEIGHTS[clamped] };
}

/**
 * Evaluate a d100 roll against an effective target (Core Rulebook pp. 2, 10, 14).
 */
export function evaluateD100(roll, effectiveTarget, { unnaturalDoS = 0, jamThreshold = null, autoFailThreshold = null } = {}) {
  const clampedTarget = Math.max(1, Math.min(100, Math.trunc(Number(effectiveTarget ?? 1))));
  const r = Math.max(1, Math.min(100, Math.trunc(Number(roll ?? 100))));
  const isDouble = r < 100 && Math.floor(r / 10) === (r % 10);
  const jammed = jamThreshold !== null && r >= jamThreshold;
  const autoFailed = autoFailThreshold !== null && r >= autoFailThreshold;

  if (jammed || autoFailed || r > clampedTarget) {
    const dof = 1 + Math.max(0, Math.floor((r - clampedTarget) / 10));
    return {
      success: false,
      dos: 0,
      dof,
      isDouble,
      jammed,
      autoFailed,
      effectiveTarget: clampedTarget
    };
  }

  const dos = 1 + Math.floor((clampedTarget - r) / 10) + Math.max(0, Math.trunc(unnaturalDoS));
  return {
    success: true,
    dos,
    dof: 0,
    isDouble,
    jammed: false,
    autoFailed: false,
    effectiveTarget: clampedTarget
  };
}

/**
 * Reverse the tens and ones digits of a 1..100 roll and resolve the Creature Hit Location (Table 8-3).
 */
export function reverseDigitsToLocation(roll) {
  const r = Math.max(1, Math.min(100, Math.trunc(Number(roll ?? 100))));
  let reversed;
  if (r === 100) {
    reversed = 100;
  } else {
    const tens = Math.floor(r / 10);
    const ones = r % 10;
    const swapped = ones * 10 + tens;
    reversed = swapped === 0 ? 100 : swapped;
  }

  for (const [key, loc] of Object.entries(ONLY_WAR.HIT_LOCATIONS)) {
    if (reversed >= loc.min && reversed <= loc.max) {
      return { reversed, location: key, group: loc.group };
    }
  }
  return { reversed, location: "body", group: "body" };
}

/**
 * Expand multiple hits from a burst/storm attack into concrete hit locations (Table 8-2).
 */
export function expandHitLocations(firstLocation, hitCount) {
  const totalHits = Math.max(1, Math.trunc(Number(hitCount ?? 1)));
  const firstMeta = ONLY_WAR.HIT_LOCATIONS[firstLocation] ?? ONLY_WAR.HIT_LOCATIONS.body;
  const chain = ONLY_WAR.MULTIPLE_HIT_CHAINS[firstMeta.group] ?? ONLY_WAR.MULTIPLE_HIT_CHAINS.body;

  const armSide = firstLocation === "leftArm" ? "leftArm" : "rightArm";
  const legSide = firstLocation === "leftLeg" ? "leftLeg" : "rightLeg";

  const results = [];
  for (let i = 0; i < totalHits; i += 1) {
    const group = chain[Math.min(i, chain.length - 1)];
    if (group === "head") results.push("head");
    else if (group === "body") results.push("body");
    else if (group === "arm") results.push(armSide);
    else if (group === "leg") results.push(legSide);
  }
  return results;
}

/**
 * Resolve Vehicle Hit Location from a 1..100 reversed roll (Table 8-24).
 */
export function resolveVehicleHitLocation(reversedRoll) {
  const r = Math.max(1, Math.min(100, Math.trunc(Number(reversedRoll ?? 50))));
  for (const [key, loc] of Object.entries(ONLY_WAR.VEHICLE_HIT_LOCATIONS)) {
    if (r >= loc.min && r <= loc.max) return key;
  }
  return "hull";
}

/**
 * Determine ranged weapon Jam threshold (`null` if weapon never jams).
 * Per Core Rulebook p. 15, Semi-Auto Burst, Full-Auto Burst, and Suppressing Fire jam on 94–00.
 */
export function resolveJamThreshold({
  spray = false,
  bestCraftsmanship = false,
  reliable = false,
  unreliable = false,
  lasMode = "standard",
  fireMode = "standard",
  suppressingFire = false
} = {}) {
  if (spray || bestCraftsmanship) return null;
  const isOverload = lasMode === "overload";
  // Overload loses Reliable and gains Unreliable
  const effectiveReliable = reliable && !isOverload && !unreliable;
  const effectiveUnreliable = isOverload || (unreliable && !reliable);

  if (effectiveUnreliable) return 91;
  if (effectiveReliable) return 100;
  if (suppressingFire || fireMode === "semi" || fireMode === "full" || fireMode === "suppressing") return 94;
  return 96;
}

/**
 * Determine Force Field overload threshold (Table 6-18) unless overridden on the item.
 */
export function forceFieldOverloadThreshold(craftsmanship = "common", override = null) {
  if (override !== null && override !== undefined && Number(override) > 0) {
    return Math.trunc(Number(override));
  }
  return ONLY_WAR.CRAFTSMANSHIP[craftsmanship]?.forceFieldOverload ?? 10;
}
