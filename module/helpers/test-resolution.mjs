import { ONLY_WAR } from "../config.mjs";
import { evaluateD100 } from "./rules.mjs";

/**
 * Resolve an Opposed d100 Test between an initiator (attacker) and responder (defender) per Core Chapter I.
 * - Both fail -> nobody wins (`winner: "none"`), or least DoF if tie-breaker needed by caller;
 * - One succeeds, one fails -> succeeding party wins with their full `dos`;
 * - Both succeed -> higher `dos` wins with `netDoS = Math.max(1, winnerDoS - loserDoS)` (or difference + 1? Core OW p. 25: net DoS = winner DoS - loser DoS, minimum 1 on win; tie on DoS goes to higher Characteristic Bonus!).
 */
export function resolveOpposedTest(
  attackerOutcome,
  defenderOutcome,
  { attackerCharBonus = 0, defenderCharBonus = 0 } = {}
) {
  const atkSucc = Boolean(attackerOutcome?.success);
  const defSucc = Boolean(defenderOutcome?.success);
  const atkDoS = Number(attackerOutcome?.dos ?? 0);
  const defDoS = Number(defenderOutcome?.dos ?? 0);

  if (!atkSucc && !defSucc) {
    return {
      winner: "none",
      netDoS: 0,
      attackerDoS: 0,
      defenderDoS: 0,
      tieBrokenByBonus: false
    };
  }

  if (atkSucc && !defSucc) {
    return {
      winner: "attacker",
      netDoS: Math.max(1, atkDoS),
      attackerDoS: atkDoS,
      defenderDoS: 0,
      tieBrokenByBonus: false
    };
  }

  if (!atkSucc && defSucc) {
    return {
      winner: "defender",
      netDoS: Math.max(1, defDoS),
      attackerDoS: 0,
      defenderDoS: defDoS,
      tieBrokenByBonus: false
    };
  }

  // Both succeeded: compare Degrees of Success
  if (atkDoS > defDoS) {
    return {
      winner: "attacker",
      netDoS: atkDoS - defDoS,
      attackerDoS: atkDoS,
      defenderDoS: defDoS,
      tieBrokenByBonus: false
    };
  }
  if (defDoS > atkDoS) {
    return {
      winner: "defender",
      netDoS: defDoS - atkDoS,
      attackerDoS: atkDoS,
      defenderDoS: defDoS,
      tieBrokenByBonus: false
    };
  }

  // Equal DoS: tie-break by Characteristic Bonus (Core Chapter I)
  if (attackerCharBonus > defenderCharBonus) {
    return {
      winner: "attacker",
      netDoS: 1,
      attackerDoS: atkDoS,
      defenderDoS: defDoS,
      tieBrokenByBonus: true
    };
  }
  if (defenderCharBonus > attackerCharBonus) {
    return {
      winner: "defender",
      netDoS: 1,
      attackerDoS: atkDoS,
      defenderDoS: defDoS,
      tieBrokenByBonus: true
    };
  }

  return {
    winner: "tie",
    netDoS: 0,
    attackerDoS: atkDoS,
    defenderDoS: defDoS,
    tieBrokenByBonus: false
  };
}

/**
 * Create initial state for an Extended Test (Core Chapter I).
 */
export function createExtendedTestState({
  title = "",
  skillKey = "techUse",
  difficulty = "challenging",
  requiredDoS = 10,
  maxAttempts = 5,
  timeUnit = "1 раунд"
} = {}) {
  return {
    kind: "extendedTest",
    title,
    skillKey,
    difficulty,
    requiredDoS: Math.max(1, Math.trunc(Number(requiredDoS || 10))),
    accumulatedDoS: 0,
    attemptsUsed: 0,
    maxAttempts: Math.max(1, Math.trunc(Number(maxAttempts || 5))),
    timeUnit,
    completed: false,
    failed: false,
    mishap: false
  };
}

/**
 * Advance an Extended Test by one roll outcome.
 * Failing by 4+ DoF triggers a setback (`-setbackLoss` DoS, minimum 0, and `mishap: true`).
 */
export function evaluateExtendedTestStep(state, rollOutcome, { setbackLoss = 2 } = {}) {
  const next = globalThis.foundry?.utils?.deepClone
    ? globalThis.foundry.utils.deepClone(state)
    : JSON.parse(JSON.stringify(state));
  if (next.completed || next.failed) return next;

  next.attemptsUsed += 1;
  next.mishap = false;

  if (rollOutcome.success) {
    next.accumulatedDoS += Math.max(1, Number(rollOutcome.dos ?? 1));
  } else if ((rollOutcome.dof ?? 0) >= 4) {
    next.mishap = true;
    next.accumulatedDoS = Math.max(0, next.accumulatedDoS - Math.max(1, Number(setbackLoss || 2)));
  }

  if (next.accumulatedDoS >= next.requiredDoS) {
    next.completed = true;
  } else if (next.attemptsUsed >= next.maxAttempts) {
    next.failed = true;
  }

  next.progressPercent = Math.min(100, Math.round((next.accumulatedDoS / next.requiredDoS) * 100));
  return next;
}

/**
 * Compute Assistance bonus from Comrade in Cohesion or 1–2 trained allies (Core Chapter I):
 * - Any valid assistant grants `+10` to the test target;
 * - On success, grants `+1` bonus DoS per assistant (up to `+2`).
 */
export function computeAssistanceModifiers({ hasComradeAssist = false, alliedAssistants = 0 } = {}) {
  const count = Math.min(2, (hasComradeAssist ? 1 : 0) + Math.max(0, Math.trunc(Number(alliedAssistants || 0))));
  if (count <= 0) {
    return { targetBonus: 0, extraDoS: 0, assistantsCount: 0 };
  }
  return {
    targetBonus: 10,
    extraDoS: count,
    assistantsCount: count
  };
}

/**
 * Measure distance in meters between two Token placeables/documents using Foundry v14 `canvas.grid.measurePath`
 * with a clean Euclidean fallback for unit tests or gridless scenes.
 */
export function measureTokenDistanceMeters(attackerToken, targetToken, gridOverride = null) {
  if (!attackerToken || !targetToken) return null;

  const p1 = attackerToken.center ?? { x: Number(attackerToken.x ?? 0), y: Number(attackerToken.y ?? 0) };
  const p2 = targetToken.center ?? { x: Number(targetToken.x ?? 0), y: Number(targetToken.y ?? 0) };

  const grid = gridOverride || globalThis.canvas?.grid;
  if (grid?.measurePath) {
    const measured = grid.measurePath([p1, p2]);
    const horiz = Number(measured?.distance ?? 0);
    const dz = Math.abs(Number(attackerToken.document?.elevation ?? attackerToken.elevation ?? 0)
      - Number(targetToken.document?.elevation ?? targetToken.elevation ?? 0));
    return Math.round(Math.hypot(horiz, dz) * 10) / 10;
  }

  const sizePx = Number(globalThis.canvas?.dimensions?.size ?? 100) || 100;
  const distPerSquare = Number(globalThis.canvas?.dimensions?.distance ?? 1) || 1;
  const horizMeters = (Math.hypot(p2.x - p1.x, p2.y - p1.y) / sizePx) * distPerSquare;
  const dz = Math.abs(Number(attackerToken.elevation ?? 0) - Number(targetToken.elevation ?? 0));
  return Math.round(Math.hypot(horizMeters, dz) * 10) / 10;
}

/**
 * Determine Only War Ranged Attack Range Bracket from measured meters and weapon effective range (Table 8-5):
 * - Point-Blank: <= 2 m (+30)
 * - Short: < 0.5 * range (+10)
 * - Normal: <= 2 * range (+0)
 * - Long: <= 3 * range (-10)
 * - Extreme: <= 4 * range (-30)
 * - Beyond 4 * range: outOfRange = true
 */
export function computeSmartRangeBracket(distanceMeters, weaponRange) {
  const dist = Math.max(0, Number(distanceMeters ?? 0));
  const rng = Math.max(1, Number(weaponRange ?? 100));

  if (dist <= 2) {
    return { bracket: "pointBlank", modifier: ONLY_WAR.RANGE_BRACKETS.pointBlank.modifier, outOfRange: false, distance: dist };
  }
  if (dist < rng * 0.5) {
    return { bracket: "short", modifier: ONLY_WAR.RANGE_BRACKETS.short.modifier, outOfRange: false, distance: dist };
  }
  if (dist <= rng * 2) {
    return { bracket: "normal", modifier: ONLY_WAR.RANGE_BRACKETS.normal.modifier, outOfRange: false, distance: dist };
  }
  if (dist <= rng * 3) {
    return { bracket: "long", modifier: ONLY_WAR.RANGE_BRACKETS.long.modifier, outOfRange: false, distance: dist };
  }
  if (dist <= rng * 4) {
    return { bracket: "extreme", modifier: ONLY_WAR.RANGE_BRACKETS.extreme.modifier, outOfRange: false, distance: dist };
  }
  return { bracket: "extreme", modifier: ONLY_WAR.RANGE_BRACKETS.extreme.modifier, outOfRange: true, distance: dist };
}

/**
 * Compute automatic situational hit modifiers from attacker/target combat states & statuses (Chapter VIII).
 */
export function computeTargetConditionModifiers({
  attacker = null,
  target = null,
  isMelee = false,
  attackerElevation = 0,
  targetElevation = 0,
  shootingIntoMelee = false,
  hasTargetSelection = false
} = {}) {
  let mod = 0;
  const notes = [];

  const atkStanceKey = attacker?.system?.combatState?.stance ?? "none";
  const atkStance = ONLY_WAR.COMBAT_STANCES[atkStanceKey] ?? ONLY_WAR.COMBAT_STANCES.none;
  if (atkStance.attackMod !== 0 && (isMelee || atkStanceKey === "guarded")) {
    mod += atkStance.attackMod;
    notes.push({ key: `stance:${atkStanceKey}`, value: atkStance.attackMod });
  }

  const targetStatuses = target?.statuses ?? new Set();
  const tgtStanceKey = target?.system?.combatState?.stance ?? "none";
  const tgtStance = ONLY_WAR.COMBAT_STANCES[tgtStanceKey] ?? ONLY_WAR.COMBAT_STANCES.none;

  if (isMelee && tgtStance.enemyWsMod !== 0) {
    mod += tgtStance.enemyWsMod;
    notes.push({ key: `targetStance:${tgtStanceKey}`, value: tgtStance.enemyWsMod });
  } else if (!isMelee && tgtStance.enemyBsMod !== 0) {
    mod += tgtStance.enemyBsMod;
    notes.push({ key: `targetStance:${tgtStanceKey}`, value: tgtStance.enemyBsMod });
  }

  if (targetStatuses.has("prone")) {
    const proneDelta = isMelee ? 10 : -10;
    mod += proneDelta;
    notes.push({ key: "targetProne", value: proneDelta });
  }

  if (targetStatuses.has("stunned") || (target?.system?.combatState?.stunRounds ?? 0) > 0) {
    mod += 20;
    notes.push({ key: "targetStunned", value: 20 });
  }

  if (targetStatuses.has("unconscious")) {
    mod += 30;
    notes.push({ key: "targetHelpless", value: 30 });
  }

  if (!isMelee && shootingIntoMelee && !hasTargetSelection) {
    mod -= 20;
    notes.push({ key: "shootingIntoMelee", value: -20 });
  }

  if (!isMelee && Number(attackerElevation) > Number(targetElevation) + 1) {
    mod += 10;
    notes.push({ key: "highGround", value: 10 });
  }

  return { modifier: mod, notes };
}

/**
 * Medicae First Aid calculator (Core Chapter IV):
 * - Lightly Damaged (`woundsTaken <= 2 * TB` and `critical === 0`): heals `IntB + extraDoS` wounds (`dos - 1` extra DoS, or `IntB + dos` per Core: IntB + 1 per DoS);
 * - Heavily Damaged (`woundsTaken > 2 * TB` or `critical > 0`): test suffers `-10 * critical` penalty, heals `1` wound (or `IntB` with Master Chirurgeon);
 * - Cannot receive First Aid again until taking fresh damage (`alreadyTreated`).
 */
export function computeMedicaeFirstAid({
  woundsValue = 5,
  woundsMax = 12,
  criticalDamage = 0,
  targetTB = 3,
  healerIntB = 3,
  success = true,
  dos = 1,
  hasMasterChirurgeon = false,
  alreadyTreated = false
} = {}) {
  const woundsTaken = Math.max(0, woundsMax - woundsValue);
  const heavilyDamaged = woundsTaken > 2 * targetTB || criticalDamage > 0;
  const testPenalty = (heavilyDamaged ? -10 : 0) - (criticalDamage * 10) + (hasMasterChirurgeon ? 10 : 0);

  if (alreadyTreated || woundsTaken <= 0 || !success) {
    return {
      canHeal: !alreadyTreated && woundsTaken > 0,
      heavilyDamaged,
      testPenalty,
      woundsHealed: 0,
      newWounds: woundsValue
    };
  }

  let healed = 0;
  if (heavilyDamaged) {
    healed = hasMasterChirurgeon ? Math.max(1, healerIntB) : 1;
  } else {
    healed = Math.max(1, healerIntB + Math.max(0, dos));
  }

  const newWounds = Math.min(woundsMax, woundsValue + healed);
  return {
    canHeal: true,
    heavilyDamaged,
    testPenalty,
    woundsHealed: newWounds - woundsValue,
    newWounds
  };
}

/**
 * Athletics / Acrobatics Jump & Falling Damage calculator (Core Chapters IV & VIII).
 */
export function computeJumpAndFall({
  strengthBonus = 3,
  agilityBonus = 3,
  athleticsDoS = 0,
  acrobaticsDoS = 0,
  fallMeters = 0,
  hasCatfall = false,
  gravityMultiplier = 1
} = {}) {
  const g = Math.max(0, Number(gravityMultiplier ?? 1));
  const invG = g > 0 ? 1 / g : 4;
  const standingJumpMeters = Math.round((strengthBonus * 0.75 + athleticsDoS * 0.5) * invG * 10) / 10;
  const runningJumpMeters = Math.round((strengthBonus * 1.5 + athleticsDoS * 1) * invG * 10) / 10;
  const verticalJumpMeters = Math.round((strengthBonus * 0.3 + athleticsDoS * 0.2) * invG * 10) / 10;

  let effectiveFallMeters = Math.max(0, Number(fallMeters ?? 0));
  if (hasCatfall) {
    effectiveFallMeters = Math.max(0, effectiveFallMeters - agilityBonus);
  }
  effectiveFallMeters = Math.max(0, effectiveFallMeters - acrobaticsDoS * 2);

  const fallDamageBonus = Math.round(effectiveFallMeters * g);
  const dealsFallDamage = effectiveFallMeters >= 2 && g > 0;

  return {
    standingJumpMeters,
    runningJumpMeters,
    verticalJumpMeters,
    effectiveFallMeters,
    dealsFallDamage,
    fallDamageFormula: dealsFallDamage ? `1d10+${fallDamageBonus}` : "0"
  };
}

/**
 * Tech-Use Demolitions placement calculator (Core Chapter IV & Brothers in Arms Fortifications):
 * - Each DoS on Tech-Use adds `+2` damage to the explosive charge;
 * - Structural placement directly onto a wall/fortification doubles Penetration (`×2`).
 */
export function computeDemolitionsPlacement({
  baseDamageBonus = 0,
  basePenetration = 4,
  techUseSuccess = true,
  techUseDoS = 1,
  structuralPlacement = false
} = {}) {
  const extraDamage = techUseSuccess ? Math.max(0, techUseDoS) * 2 : 0;
  const effectivePenetration = structuralPlacement ? basePenetration * 2 : basePenetration;
  return {
    extraDamage,
    totalDamageBonus: baseDamageBonus + extraDamage,
    effectivePenetration
  };
}

/**
 * Combat Feint (Opposed Deceive vs Scrutiny / WS in Melee):
 * When attacker wins, their next melee attack against this target cannot be Dodged or Parried.
 */
export function evaluateCombatFeint(attackerRoll, attackerTarget, defenderRoll, defenderTarget, bonuses = {}) {
  const atk = evaluateD100(attackerRoll, attackerTarget);
  const def = evaluateD100(defenderRoll, defenderTarget);
  const opposed = resolveOpposedTest(atk, def, bonuses);
  return {
    ...opposed,
    feintSucceeded: opposed.winner === "attacker"
  };
}
