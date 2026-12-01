import { ONLY_WAR } from "../config.mjs";
import {
  evaluateD100,
  expandHitLocations,
  forceFieldOverloadThreshold,
  resolveJamThreshold,
  resolveVehicleHitLocation,
  reverseDigitsToLocation
} from "./rules.mjs";

/**
 * Compute effective attack target number and modifier breakdown (Chapter VIII).
 */
export function computeAttackTarget({
  characteristicTotal = 30,
  attackMode = "standard",
  aim = "none",
  rangeBracket = "normal",
  isMelee = false,
  craftsmanshipHitBonus = 0,
  isTwinLinked = false,
  isAccurate = false,
  isInaccurate = false,
  isScatter = false,
  untrainedPenalty = 0,
  heavyUnbracedPenalty = 0,
  fatiguePenalty = 0,
  targetSizeMod = 0,
  situationalMod = 0
} = {}) {
  const modeMod = ONLY_WAR.ATTACK_MODES[attackMode]?.modifier ?? 0;
  let aimMod = ONLY_WAR.AIM_MODES[aim]?.modifier ?? 0;
  if (isInaccurate) aimMod = 0;
  else if (isAccurate && aim !== "none") aimMod += 10;

  let rangeMod = isMelee ? 0 : (ONLY_WAR.RANGE_BRACKETS[rangeBracket]?.modifier ?? 0);
  if (!isMelee && isScatter && (rangeBracket === "pointBlank" || rangeBracket === "short")) {
    rangeMod += 10;
  }

  const twinLinkedMod = isTwinLinked ? 20 : 0;

  const totalModifier = modeMod
    + aimMod
    + rangeMod
    + craftsmanshipHitBonus
    + twinLinkedMod
    + untrainedPenalty
    + heavyUnbracedPenalty
    + fatiguePenalty
    + targetSizeMod
    + situationalMod;

  const rawTarget = characteristicTotal + totalModifier;
  const effectiveTarget = Math.max(1, Math.min(100, rawTarget));

  return {
    characteristicTotal,
    modeMod,
    aimMod,
    rangeMod,
    craftsmanshipHitBonus,
    twinLinkedMod,
    untrainedPenalty,
    heavyUnbracedPenalty,
    fatiguePenalty,
    targetSizeMod,
    situationalMod,
    totalModifier,
    rawTarget,
    effectiveTarget
  };
}

/**
 * Compute ammunition consumed by an attack action.
 */
export function computeAmmoSpent({
  attackMode = "standard",
  rofSemi = 0,
  rofFull = 0,
  ammoPerShot = 1,
  isStorm = false,
  isTwinLinked = false,
  suppressBurst = ""
} = {}) {
  let baseShots = 1;
  if (attackMode === "semi") baseShots = Math.max(1, rofSemi);
  else if (attackMode === "full") baseShots = Math.max(1, rofFull);
  else if (attackMode === "suppressing") {
    // Suppressing Fire is fired as a semi- or full-auto burst and spends that burst's ammunition.
    const burst = resolveSuppressBurst({ suppressBurst, rofSemi, rofFull });
    baseShots = Math.max(1, burst === "full" ? rofFull : rofSemi);
  }

  const stormMult = isStorm ? 2 : 1;
  const twinMult = isTwinLinked ? 2 : 1;
  return baseShots * ammoPerShot * stormMult * twinMult;
}

/**
 * Which burst a Suppressing Fire action uses: the requested one if the weapon has it, else whichever exists
 * (full auto preferred). Full-auto suppression makes the Pinning test Hard (−20) instead of Difficult (−10).
 */
export function resolveSuppressBurst({ suppressBurst = "", rofSemi = 0, rofFull = 0 } = {}) {
  if (suppressBurst === "full" && rofFull > 0) return "full";
  if (suppressBurst === "semi" && rofSemi > 0) return "semi";
  return rofFull > 0 ? "full" : "semi";
}

/**
 * Compute number of hits scored on a successful attack roll (Core pp. 14–16).
 */
export function computeAttackHitCount({
  success = false,
  dos = 0,
  attackMode = "standard",
  rofSemi = 0,
  rofFull = 0,
  wsBonus = 3,
  effectivePR = 1,
  isStorm = false,
  isTwinLinked = false,
  suppressBurst = ""
} = {}) {
  if (!success || dos <= 0) return 0;

  let hits = 1;
  let cap = 1;

  if (attackMode === "semi") {
    hits = 1 + Math.floor((dos - 1) / 2);
    cap = Math.max(1, rofSemi || 1);
  } else if (attackMode === "suppressing") {
    // Core «Огонь на подавление»: one hit, plus one more (random target) per two DoS,
    // never more than the shots of the burst fired.
    hits = 1 + Math.floor(dos / 2);
    const burst = resolveSuppressBurst({ suppressBurst, rofSemi, rofFull });
    cap = Math.max(1, (burst === "full" ? rofFull : rofSemi) || 1);
  } else if (attackMode === "full") {
    hits = dos;
    cap = Math.max(1, rofFull || 1);
  } else if (attackMode === "swift") {
    hits = 1 + Math.floor((dos - 1) / 2);
    cap = Math.max(1, wsBonus);
  } else if (attackMode === "lightning") {
    hits = dos;
    cap = Math.max(1, wsBonus);
  } else if (attackMode === "psychicBarrage") {
    hits = 1 + Math.floor((dos - 1) / 2);
    cap = Math.max(1, effectivePR);
  } else if (attackMode === "psychicStorm") {
    hits = dos;
    cap = Math.max(1, effectivePR);
  }

  if (isStorm && (attackMode === "standard" || attackMode === "semi" || attackMode === "full" || attackMode === "suppressing")) {
    hits *= 2;
    cap *= 2;
  }

  hits = Math.min(hits, cap);

  if (isTwinLinked && dos >= 2) {
    hits += 1;
  }

  return Math.max(1, hits);
}

/**
 * Evaluate a complete weapon attack roll (d100 + hit count + hit locations + jam check).
 */
export function resolveAttackRoll({
  roll,
  effectiveTarget,
  unnaturalDoS = 0,
  attackMode = "standard",
  calledShotLocation = "body",
  isVehicleTarget = false,
  rofSemi = 0,
  rofFull = 0,
  wsBonus = 3,
  isMelee = false,
  isThrownOrGrenade = false,
  isSpray = false,
  bestCraftsmanship = false,
  reliable = false,
  unreliable = false,
  lasMode = "standard",
  isStorm = false,
  isTwinLinked = false,
  suppressBurst = ""
} = {}) {
  if (isSpray) {
    return {
      autoHit: true,
      success: true,
      dos: 1,
      dof: 0,
      isDouble: false,
      jammed: false,
      hitCount: 1,
      hitLocations: ["body"],
      vehicleLocation: "hull",
      jamThreshold: null
    };
  }

  const jamThreshold = isMelee || isThrownOrGrenade
    ? null
    : resolveJamThreshold({
        spray: false,
        bestCraftsmanship,
        reliable,
        unreliable,
        lasMode,
        fireMode: attackMode,
        suppressingFire: attackMode === "suppressing"
      });

  const outcome = evaluateD100(roll, effectiveTarget, { unnaturalDoS, jamThreshold });
  if (!outcome.success) {
    return {
      autoHit: false,
      ...outcome,
      hitCount: 0,
      hitLocations: [],
      vehicleLocation: null,
      jamThreshold
    };
  }

  const hitCount = computeAttackHitCount({
    success: true,
    dos: outcome.dos,
    attackMode,
    rofSemi,
    rofFull,
    wsBonus,
    isStorm,
    isTwinLinked,
    suppressBurst
  });

  const rev = reverseDigitsToLocation(roll);
  const firstLocation = attackMode === "calledShot" && calledShotLocation
    ? calledShotLocation
    : rev.location;
  const hitLocations = expandHitLocations(firstLocation, hitCount);
  const vehicleLocation = isVehicleTarget ? resolveVehicleHitLocation(rev.reversed) : null;

  return {
    autoHit: false,
    ...outcome,
    reversedDigits: rev.reversed,
    hitCount,
    hitLocations,
    vehicleLocation,
    jamThreshold
  };
}

/**
 * Comrade Hit Redirect rule (Core p. 17):
 * When an attack hits a Guardsman whose Comrade is in Cohesion and the attack roll is Doubles,
 * one hit strikes the Comrade instead (`healthy -> wounded`, `wounded -> dead`).
 */
export function resolveComradeRedirect({
  success = false,
  isDouble = false,
  inCohesion = false,
  comradeState = "healthy",
  hits = 1
} = {}) {
  if (!success || !isDouble || !inCohesion || comradeState === "dead" || hits <= 0) {
    return { redirected: false, remainingCharacterHits: hits, nextComradeState: comradeState };
  }
  const nextComradeState = comradeState === "healthy" ? "wounded" : "dead";
  return {
    redirected: true,
    remainingCharacterHits: Math.max(0, hits - 1),
    nextComradeState
  };
}

/**
 * Parse a damage formula like `"2d10+4"` or `"1d5-3"` into `{ diceCount, dieFaces, flatBonus }`.
 */
export function parseDamageFormula(formula = "1d10", extraFlatBonus = 0) {
  const cleaned = String(formula ?? "1d10").replace(/\s+/g, "");
  const diceMatch = cleaned.match(/(\d+)d(\d+)/i);
  const diceCount = diceMatch ? Math.max(1, parseInt(diceMatch[1], 10)) : 1;
  const dieFaces = diceMatch ? Math.max(2, parseInt(diceMatch[2], 10)) : 10;

  const rest = diceMatch ? cleaned.replace(diceMatch[0], "") : cleaned;
  let parsedFlat = 0;
  for (const m of rest.matchAll(/([+-]?\d+)/g)) {
    parsedFlat += parseInt(m[1], 10);
  }

  return {
    diceCount,
    dieFaces,
    flatBonus: parsedFlat + Number(extraFlatBonus ?? 0)
  };
}

/**
 * Evaluate rolled damage die faces with Only War special rules (Core p. 16):
 * - Tearing: roll `diceCount + 1` and drop lowest die;
 * - Righteous Fury: triggered on natural `10` (or `>= vengefulThreshold` for `Vengeful (X)`) on any kept die BEFORE Primitive/Proven clamping;
 * - Primitive (X): caps each kept die to `X`;
 * - Proven (X): raises each kept die to at least `X`;
 * - Replace with DoS: for melee/ranged hit rolls, replaces lowest kept d10 with `Math.min(dieFaces, hitDoS)` if higher;
 * - Accurate extra dice: `+1d10` per 2 additional DoS beyond 1st (max `+2d10`) on single aimed shot.
 */
export function evaluateDamageRollFaces(
  rolledFaces,
  {
    keepCount = rolledFaces.length,
    dieFaces = 10,
    flatBonus = 0,
    tearing = false,
    primitiveRating = null,
    provenRating = null,
    vengefulThreshold = 10,
    hitDoS = 0,
    replaceLowestWithDoS = false
  } = {}
) {
  const indexed = rolledFaces.map((face, idx) => ({ idx, raw: Number(face) }));

  // Drop lowest if Tearing / extra dice rolled
  const sortedAsc = [...indexed].sort((a, b) => a.raw - b.raw);
  const dropCount = tearing ? Math.max(0, indexed.length - keepCount) : 0;
  const droppedIndices = new Set(sortedAsc.slice(0, dropCount).map(d => d.idx));

  const kept = indexed
    .filter(d => !droppedIndices.has(d.idx))
    .map(d => ({ ...d, effective: d.raw, replacedByDoS: false }));

  // Righteous Fury checks natural faces on kept dice BEFORE Primitive/Proven!
  const rfTrigger = vengefulThreshold && vengefulThreshold > 0 ? vengefulThreshold : dieFaces;
  const righteousFury = kept.some(d => d.raw >= rfTrigger);

  // Apply Primitive (X) & Proven (X)
  for (const die of kept) {
    if (primitiveRating !== null && primitiveRating !== undefined && primitiveRating > 0) {
      die.effective = Math.min(die.effective, primitiveRating);
    }
    if (provenRating !== null && provenRating !== undefined && provenRating > 0) {
      die.effective = Math.max(die.effective, provenRating);
    }
  }

  // Replace lowest kept die with hitDoS (capped at dieFaces, e.g. 10) if enabled and beneficial
  if (replaceLowestWithDoS && hitDoS > 0 && kept.length > 0) {
    const cappedDoS = Math.min(dieFaces, Math.trunc(hitDoS));
    let minDie = kept[0];
    for (const d of kept) {
      if (d.effective < minDie.effective) minDie = d;
    }
    if (cappedDoS > minDie.effective) {
      minDie.effective = cappedDoS;
      minDie.replacedByDoS = true;
    }
  }

  const diceTotal = kept.reduce((sum, d) => sum + d.effective, 0);
  const totalDamage = Math.max(0, diceTotal + Number(flatBonus ?? 0));

  return {
    rolledFaces: [...rolledFaces],
    keptDice: kept,
    droppedCount: dropCount,
    diceTotal,
    flatBonus: Number(flatBonus ?? 0),
    totalDamage,
    righteousFury
  };
}

/**
 * Evaluate Force Field protection roll (Tables 6-18 & 6-19).
 */
export function evaluateForceFieldRoll(roll, { rating = 0, craftsmanship = "common", overloadOverride = null } = {}) {
  const r = Math.max(1, Math.min(100, Math.trunc(Number(roll ?? 100))));
  const overloadThreshold = forceFieldOverloadThreshold(craftsmanship, overloadOverride);
  const blocked = r <= rating;
  const overloaded = r <= overloadThreshold;
  return { roll: r, rating, overloadThreshold, blocked, overloaded };
}

/**
 * Compute Net Damage, Wounds remaining, and Critical Damage overflow against a Creature (Chapter VIII).
 */
export function computeCreatureDamageApplication({
  rawDamage = 0,
  penetration = 0,
  locationArmour = 0,
  baseTB = 0,
  unnaturalTB = 0,
  daemonicTB = 0,
  fellingRating = 0,
  hasRazorSharp = false,
  hitDoS = 0,
  isMeltaShortRange = false,
  isIgnoreArmour = false,
  currentWounds = 10,
  currentCritical = 0,
  righteousFury = false
} = {}) {
  let effectivePen = Math.max(0, Number(penetration ?? 0));
  if (hasRazorSharp && hitDoS >= 3) effectivePen *= 2;
  if (isMeltaShortRange) effectivePen *= 2;

  const effectiveAP = isIgnoreArmour ? 0 : Math.max(0, Number(locationArmour ?? 0) - effectivePen);
  const reducedUnnaturalTB = Math.max(0, Number(unnaturalTB ?? 0) - Math.max(0, Number(fellingRating ?? 0)));
  const effectiveTB = Math.max(0, Number(baseTB ?? 0) + reducedUnnaturalTB + Number(daemonicTB ?? 0));

  const totalSoak = effectiveAP + effectiveTB;
  const penetratingDamage = Math.max(0, Math.trunc(Number(rawDamage ?? 0)) - totalSoak);
  // Righteous Fury (Core p. 247): if the hit dealt damage through AP + TB, roll 1d5 on the Critical Effects
  // table (not counted as Critical Damage). Otherwise it simply deals 1 damage that ignores AP and TB.
  const triggersRighteousFuryCrit = Boolean(righteousFury) && penetratingDamage >= 1;
  const righteousFuryChip = Boolean(righteousFury) && penetratingDamage === 0;
  const netDamage = righteousFuryChip ? 1 : penetratingDamage;

  const remainingWounds = Math.max(0, currentWounds - netDamage);
  const overflowCritical = Math.max(0, netDamage - currentWounds);
  const newCritical = currentCritical + overflowCritical;

  return {
    effectivePen,
    effectiveAP,
    effectiveTB,
    totalSoak,
    netDamage,
    previousWounds: currentWounds,
    newWounds: remainingWounds,
    overflowCritical,
    newCritical,
    triggersOverflowCrit: overflowCritical > 0,
    triggersRighteousFuryCrit,
    righteousFuryChip
  };
}

/**
 * Compute Net Damage & Structural Integrity loss against a Vehicle / Aircraft / Fortification (Chapter VIII).
 */
export function computeVehicleDamageApplication({
  rawDamage = 0,
  penetration = 0,
  facingArmour = 20,
  isMeltaShortRange = false,
  isLance = false,
  currentSI = 30,
  currentCritical = 0,
  righteousFury = false
} = {}) {
  const effectivePen = Math.max(0, Number(penetration ?? 0)) * (isMeltaShortRange ? 2 : 1);
  // Lance quality halves vehicle armour!
  const effectiveArmour = isLance ? Math.ceil(Number(facingArmour ?? 0) / 2) : Number(facingArmour ?? 0);
  const netArmour = Math.max(0, effectiveArmour - effectivePen);
  const netDamage = Math.max(0, Math.trunc(Number(rawDamage ?? 0)) - netArmour);

  const newSI = Math.max(0, currentSI - netDamage);
  const overflowCritical = Math.max(0, netDamage - currentSI);
  const newCritical = currentCritical + overflowCritical;
  // Righteous Fury against vehicles only counts if the hit already damaged the vehicle (Core p. 272).
  const triggersRighteousFuryCrit = Boolean(righteousFury) && netDamage >= 1;
  const triggersCritical = overflowCritical > 0 || triggersRighteousFuryCrit;

  return {
    effectivePen,
    effectiveArmour,
    netArmour,
    netDamage,
    previousSI: currentSI,
    newSI,
    overflowCritical,
    newCritical,
    triggersCritical,
    triggersRighteousFuryCrit
  };
}

/**
 * Compute Focus Power parameters & Warp Phenomena trigger per Table 7-1 «Уровни психической мощи»
 * and «Поддержание психосил» (Core ch. VII): with 2+ sustained powers PR drops by their number and
 * Table 7-2 gets +10 for each sustained power beyond the first.
 */
export function resolvePsychicFocus({
  roll,
  characteristicTotal = 35,
  difficultyMod = 0,
  situationalMod = 0,
  fatiguePenalty = 0,
  unnaturalDoS = 0,
  basePsyRating = 2,
  sustainedCount = 0,
  psykerClass = "bound",
  mode = "unfettered",
  pushBonus = 1
} = {}) {
  // Daemonic psykers cannot use Fettered mode (Table 7-1)
  const effectiveMode = psykerClass === "daemonic" && mode === "fettered" ? "unfettered" : mode;
  const prAfterSustained = sustainedCount >= 2 ? Math.max(1, basePsyRating - sustainedCount) : Math.max(1, basePsyRating);

  const maxPush = psykerClass === "bound" ? 3 : (psykerClass === "unbound" ? 5 : 4);
  const clampedPush = Math.max(1, Math.min(maxPush, Math.trunc(Number(pushBonus ?? 1))));

  let effectivePR = prAfterSustained;
  if (effectiveMode === "fettered") {
    effectivePR = Math.max(1, Math.ceil(prAfterSustained / 2));
  } else if (effectiveMode === "push") {
    effectivePR = prAfterSustained + clampedPush;
  }

  const prBonus = effectivePR * 5;
  const rawTarget = characteristicTotal + difficultyMod + prBonus + fatiguePenalty + situationalMod;
  const effectiveTarget = Math.max(1, Math.min(100, rawTarget));

  // A roll of 91+ always fails a Focus Power test (Core ch. VII)
  const outcome = evaluateD100(roll, effectiveTarget, {
    unnaturalDoS,
    autoFailThreshold: 91
  });

  // Warp Phenomena & Push Fatigue (Table 7-1)
  let triggersPhenomena = false;
  let phenomenaModifier = sustainedCount >= 2 ? (sustainedCount - 1) * 10 : 0;
  let gainsFatigue = 0;

  if (effectiveMode === "unfettered" && outcome.isDouble) {
    triggersPhenomena = true;
    if (psykerClass === "unbound" || psykerClass === "daemonic") {
      phenomenaModifier += 10;
    }
  } else if (effectiveMode === "push") {
    triggersPhenomena = true;
    if (psykerClass === "bound") {
      phenomenaModifier += 10;
    } else if (psykerClass === "unbound") {
      phenomenaModifier += Math.min(25, clampedPush * 5);
    } else if (psykerClass === "daemonic") {
      phenomenaModifier += Math.min(40, clampedPush * 10);
    }
    if (outcome.isDouble) {
      gainsFatigue = 1;
    }
  }

  return {
    ...outcome,
    mode: effectiveMode,
    effectivePR,
    prBonus,
    rawTarget,
    triggersPhenomena,
    phenomenaModifier,
    gainsFatigue
  };
}

