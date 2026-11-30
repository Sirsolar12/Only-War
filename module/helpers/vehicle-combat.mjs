/**
 * Stage 9 — Combined Arms Engine (`vehicle-combat.mjs`):
 * Ground Vehicles, APCs & Embark/Disembark, Facing Armour & Firing Arcs, Speed States,
 * Ramming / Tank Shock, Table 8-23 Out of Control, Walkers, Skimmers, Watercraft Sinking,
 * Vehicle Critical Hits, Hordes, Cavalry, Aeronautica Dogfights, Fortifications, Formations & Mass Battles.
 */

const DEG_TO_RAD = Math.PI / 180;
const RAD_TO_DEG = 180 / Math.PI;

/**
 * Normalize an angle in degrees into `[-180, 180]`.
 */
export function normalizeAngleSigned(deg) {
  let a = ((Number(deg) || 0) % 360 + 360) % 360;
  if (a > 180) a -= 360;
  return a;
}

/**
 * Compute Vehicle Facing Armour zone (`front`, `side`, `rear`) from attacker position, vehicle position,
 * and `vehicleRotationDeg` (in Foundry VTT, `rotation = 0` faces South `+Y`, `90` faces West `-X`, `180` faces North `-Y`, `270` faces East `+X`).
 */
export function computeAttackFacing(attackerPos, vehiclePos, vehicleRotationDeg = 0) {
  if (!attackerPos || !vehiclePos) return "front";
  const dx = attackerPos.x - vehiclePos.x;
  const dy = attackerPos.y - vehiclePos.y;
  if (dx === 0 && dy === 0) return "front";

  // Angle from vehicle center to attacker in Foundry screen space (0° = +Y South, clockwise)
  const bearingFromSouth = Math.atan2(-dx, dy) * RAD_TO_DEG;
  const rel = Math.abs(normalizeAngleSigned(bearingFromSouth - vehicleRotationDeg));

  if (rel <= 45) return "front";
  if (rel <= 135) return "side";
  return "rear";
}

/**
 * Check whether a target position falls within a mounted weapon's firing arc (`360°` turret, `45°` hullFront,
 * `90°` left/right sponson, `45°` hullRear, `180°` pintle).
 */
export function checkWeaponFiringArc(arcKey = "allRound", vehiclePos, vehicleRotationDeg = 0, targetPos) {
  if (!vehiclePos || !targetPos || arcKey === "allRound" || arcKey === "turret" || arcKey === "pintle") {
    return { inArc: true, relativeAngle: 0 };
  }
  const dx = targetPos.x - vehiclePos.x;
  const dy = targetPos.y - vehiclePos.y;
  const bearingFromSouth = Math.atan2(-dx, dy) * RAD_TO_DEG;
  const rel = normalizeAngleSigned(bearingFromSouth - vehicleRotationDeg);

  if (arcKey === "front" || arcKey === "hullFront" || arcKey === "fixedForward") {
    return { inArc: Math.abs(rel) <= 45, relativeAngle: rel };
  }
  if (arcKey === "left" || arcKey === "sponsonLeft") {
    // Port side is -90° relative to forward vector in clockwise screen coordinates (-135° .. -45°)
    return { inArc: rel <= -15 && rel >= -135, relativeAngle: rel };
  }
  if (arcKey === "right" || arcKey === "sponsonRight") {
    return { inArc: rel >= 15 && rel <= 135, relativeAngle: rel };
  }
  if (arcKey === "rear" || arcKey === "hullRear") {
    return { inArc: Math.abs(rel) >= 135, relativeAngle: rel };
  }

  return { inArc: true, relativeAngle: rel };
}

/**
 * Compute Vehicle Speed State modifiers to Crew Gunnery and Enemy Hit Rolls (Core Chapter VIII).
 */
export function computeVehicleSpeedModifiers(speedState = "stationary", { hasPonderous = false } = {}) {
  switch (speedState) {
    case "stationary":
      return { crewBsMod: 0, enemyHitMod: 0, canFireWeapons: true };
    case "tactical":
      return { crewBsMod: hasPonderous ? -20 : -10, enemyHitMod: 0, canFireWeapons: true };
    case "cruising":
      return { crewBsMod: -20, enemyHitMod: -10, canFireWeapons: !hasPonderous };
    case "full":
    case "flatOut":
      return { crewBsMod: -30, enemyHitMod: -20, canFireWeapons: false };
    default:
      return { crewBsMod: 0, enemyHitMod: 0, canFireWeapons: true };
  }
}

/**
 * Resolve Ramming & Tank Shock (Core p. 274):
 * Base `1d10` per `10m` moved (min `1d10`, max `5d10`) + `floor(frontArmour / 5)` + Reinforced Hull bonus!
 */
export function resolveRamOrTankShock({
  frontArmour = 25,
  metersMoved = 15,
  vehicleSize = 7,
  hasReinforcedHull = false,
  isWalker = false
} = {}) {
  const diceCount = Math.max(1, Math.min(6, Math.ceil(metersMoved / 10)));
  const flatBonus = Math.floor(frontArmour / 5) + Math.max(0, vehicleSize - 5) + (hasReinforcedHull ? 4 : 0);
  return {
    damageFormula: `${diceCount}d10+${flatBonus}`,
    penetration: Math.floor(frontArmour / 6),
    selfDamageDice: hasReinforcedHull || isWalker ? Math.max(1, diceCount - 1) : diceCount,
    infantryDodgeMod: vehicleSize >= 7 ? -10 : 0
  };
}

/**
 * Canonical Table 8-23: Out of Control (`Потеря управления`, Core p. 273).
 */
export function lookupOutOfControlTable823(d10Roll = 5) {
  const r = Math.max(1, Math.min(10, Math.trunc(Number(d10Roll))));
  if (r <= 2) {
    return {
      key: "spin",
      title: "Разворот",
      rotationDelta: 90,
      immobilised: false,
      crewStunned: false
    };
  }
  if (r <= 5) {
    return {
      key: "skid",
      title: "Занос",
      rotationDelta: 45,
      immobilised: false,
      crewStunned: false
    };
  }
  if (r <= 7) {
    return {
      key: "stall",
      title: "Заглохший двигатель",
      rotationDelta: 0,
      nextSpeedState: "stationary",
      immobilised: false,
      crewStunned: false
    };
  }
  if (r <= 9) {
    return {
      key: "careen",
      title: "Неуправляемый рывок",
      rotationDelta: 45,
      crewStunned: true,
      immobilised: false
    };
  }
  return {
    key: "rollOver",
    title: "Опрокидывание",
    rotationDelta: 180,
    immobilised: true,
    crewStunned: true,
    hullDamageFormula: "2d10"
  };
}

/**
 * Compute APC Rear-Ramp Disembark Token Positions behind the vehicle (`rotation + 180°`).
 */
export function computeDisembarkPositions(vehiclePos, vehicleRotationDeg = 0, passengerCount = 1, gridSize = 100) {
  const aftRad = (vehicleRotationDeg + 180) * DEG_TO_RAD;
  const backDx = -Math.sin(aftRad) * gridSize * 1.5;
  const backDy = Math.cos(aftRad) * gridSize * 1.5;
  const sideDx = Math.cos(aftRad) * gridSize * 0.85;
  const sideDy = Math.sin(aftRad) * gridSize * 0.85;

  const positions = [];
  for (let i = 0; i < passengerCount; i += 1) {
    const spread = (i - (passengerCount - 1) / 2);
    positions.push({
      x: Math.round(vehiclePos.x + backDx + sideDx * spread),
      y: Math.round(vehiclePos.y + backDy + sideDy * spread)
    });
  }
  return positions;
}

/**
 * Resolve Vehicle Critical Hit effects across Motive, Hull, Weapon, and Turret zones (Core Tables 8-18..8-21).
 */
export function resolveVehicleCriticalHit({ hitLocation = "hull", critTotal = 4 } = {}) {
  const sev = Math.max(1, Math.trunc(Number(critTotal)));
  if (hitLocation === "motive") {
    return {
      zone: "motive",
      immobilised: sev >= 5,
      manoeuvrabilityPenalty: sev >= 3 ? -10 : 0,
      exploded: false
    };
  }
  if (hitLocation === "weapon") {
    return {
      zone: "weapon",
      weaponJammed: sev < 5,
      weaponDestroyed: sev >= 5,
      exploded: false
    };
  }
  if (hitLocation === "turret") {
    return {
      zone: "turret",
      turretLocked: sev >= 4,
      onFire: sev >= 7,
      exploded: sev >= 10
    };
  }
  // Hull
  return {
    zone: "hull",
    onFire: sev >= 5,
    outOfControl: sev >= 4,
    crewHitDamage: sev >= 6 ? "1d10" : null,
    exploded: sev >= 9
  };
}

/**
 * Resolve Watercraft Hull Breach & Sinking progress (*Brothers in Arms* / Naval Warfare).
 */
export function resolveWatercraftHullBreach({
  currentSinkingProgress = 0,
  hullBreached = true,
  damageControlSuccess = false
} = {}) {
  let next = Math.max(0, Number(currentSinkingProgress || 0));
  if (damageControlSuccess) {
    next = Math.max(0, next - 1);
  } else if (hullBreached) {
    next += 1;
  }
  return {
    sinkingProgress: next,
    speedPenalty: next * -10,
    sunk: next >= 3
  };
}

/**
 * Horde Magnitude Loss & Rout Check Engine (Core & Enemies):
 * - Normal hit dealing >= 1 net wound: `1` Magnitude + `+1` if Power Field + `+1` per Righteous Fury die + `+1` if Explosive;
 * - Blast (X): hits `X` times;
 * - Flame / Spray: hits `1d5 + floor(range / 4)` times;
 * - Rout Test triggered at `25%` or `50%` Magnitude lost!
 */
export function computeHordeMagnitudeLoss({
  baseHitsDealingDamage = 1,
  blastRating = 0,
  isFlameOrSpray = false,
  weaponRange = 20,
  flameD5Roll = 3,
  isExplosive = false,
  hasPowerField = false,
  righteousFuryTriggers = 0,
  currentMagnitude = 30,
  maxMagnitude = 30
} = {}) {
  let effectiveHits = baseHitsDealingDamage;
  if (blastRating > 0) {
    effectiveHits = Math.max(effectiveHits, blastRating);
  } else if (isFlameOrSpray) {
    effectiveHits = Math.max(1, flameD5Roll + Math.floor(weaponRange / 4));
  }

  const bonusPerHit = (isExplosive ? 1 : 0) + (hasPowerField ? 1 : 0);
  const totalLoss = Math.max(0, effectiveHits * (1 + bonusPerHit) + righteousFuryTriggers);
  const nextMagnitude = Math.max(0, currentMagnitude - totalLoss);
  const lostFraction = maxMagnitude > 0 ? (maxMagnitude - nextMagnitude) / maxMagnitude : 0;

  return {
    magnitudeLost: totalLoss,
    nextMagnitude,
    triggersRoutTest: lostFraction >= 0.25,
    majorRoutPenalty: lostFraction >= 0.5 ? -20 : 0
  };
}

/**
 * Cavalry Mounted Combat (*Hammer of the Emperor*):
 * Replaces Rider's SB with Mount's SB on Mounted Charge with Cavalry Spear / Hunting Lance,
 * applies Saddle bonus, Hit Allocation (`1-70` Mount, `71-100` Rider), and Fall Survival check.
 */
export function computeMountedCombatModifiers({
  riderSB = 3,
  mountSB = 5,
  isCharge = false,
  weaponName = "",
  hasCavalrySaddle = true,
  hitAllocationRoll = 45
} = {}) {
  const isLance = /пик|копь|lance|spear/i.test(weaponName);
  const isHuntingLance = /охотнич.*копь|взрывн.*пик|hunting lance/i.test(weaponName);
  const effectiveSB = isCharge && isLance ? Math.max(riderSB, mountSB) : riderSB;
  const extraLanceDamage = isCharge && isHuntingLance ? mountSB : 0;

  return {
    effectiveSB,
    extraDamageBonus: (effectiveSB - riderSB) + extraLanceDamage,
    operateBonus: hasCavalrySaddle ? 10 : 0,
    hitTarget: hitAllocationRoll <= 70 ? "mount" : "rider"
  };
}

/**
 * Aeronautica Imperialis Altitude Band Matrix (`grounded` -> `orbital`, *Brothers in Arms* Ch. IV).
 */
export const ALTITUDE_RANK = Object.freeze({
  grounded: 0,
  skimmer: 1,
  low: 2,
  combat: 3,
  high: 4,
  orbital: 5
});

export function computeAltitudeBandMatrix(attackerBand = "combat", targetBand = "low", { isSkyfireWeapon = false } = {}) {
  const aRank = ALTITUDE_RANK[attackerBand] ?? 0;
  const tRank = ALTITUDE_RANK[targetBand] ?? 0;
  const diff = aRank - tRank;

  // Ground fire against High/Orbital without Skyfire/AA
  if (aRank === 0 && tRank >= 4 && !isSkyfireWeapon) {
    return { canReach: false, hitModifier: -60, altitudeDiff: diff };
  }
  if (Math.abs(diff) >= 3 && !isSkyfireWeapon) {
    return { canReach: false, hitModifier: -40, altitudeDiff: diff };
  }

  let hitModifier = 0;
  if (diff === 1) hitModifier = 10; // Diving advantage from one band above!
  else if (diff === -1) hitModifier = -10; // Climbing shot penalty
  else if (Math.abs(diff) === 2) hitModifier = -20;

  return {
    canReach: true,
    hitModifier,
    altitudeDiff: diff
  };
}

/**
 * Resolve Pilot G-Force Toughness Test after High-G Aerial Manoeuvres (*Brothers in Arms* p. 119).
 */
export function resolveGForceTest({ toughnessTotal = 40, gForcePenalty = -10, rollTotal = 55 } = {}) {
  const target = Math.max(1, Math.min(100, toughnessTotal + gForcePenalty));
  const passed = rollTotal <= target;
  const dof = passed ? 0 : 1 + Math.floor((rollTotal - target) / 10);
  return {
    passed,
    fatigueInflicted: passed ? 0 : 1,
    pilotBlackout: dof >= 3
  };
}

/**
 * Compute sequential Carpet Bombing Blast Region coordinates along an Aircraft's flight vector!
 */
export function computeCarpetBombChain({
  startPos = { x: 500, y: 500 },
  headingDeg = 0,
  bombCount = 4,
  spacingPixels = 150
} = {}) {
  const rad = headingDeg * DEG_TO_RAD;
  const stepX = -Math.sin(rad) * spacingPixels;
  const stepY = Math.cos(rad) * spacingPixels;
  const points = [];
  for (let i = 0; i < bombCount; i += 1) {
    points.push({
      x: Math.round(startPos.x + stepX * i),
      y: Math.round(startPos.y + stepY * i)
    });
  }
  return points;
}

/**
 * Vehicle & Cavalry Formations (*Hammer of the Emperor* Ch. III).
 */
export function computeFormationBonus(formationType = "none", memberCount = 1) {
  if (memberCount < 2 || formationType === "none") {
    return { active: false, bsBonus: 0, ramChargeBonus: 0, coverApBonus: 0, awarenessBonus: 0 };
  }
  switch (formationType) {
    case "spearhead":
      return { active: true, bsBonus: 0, ramChargeBonus: 10, coverApBonus: 0, awarenessBonus: 0 };
    case "wedge":
      return { active: true, bsBonus: 5, ramChargeBonus: 5, coverApBonus: 0, awarenessBonus: 0 };
    case "lineAbreast":
      return { active: true, bsBonus: 10, ramChargeBonus: 0, coverApBonus: 0, awarenessBonus: 0 };
    case "echelon":
      return { active: true, bsBonus: 0, ramChargeBonus: 0, coverApBonus: 0, awarenessBonus: 10 };
    case "laager":
      return { active: true, bsBonus: 0, ramChargeBonus: 0, coverApBonus: 4, awarenessBonus: 10 };
    default:
      return { active: false, bsBonus: 0, ramChargeBonus: 0, coverApBonus: 0, awarenessBonus: 0 };
  }
}

/**
 * Mass Battle Advantage Tracker (*Hammer of the Emperor* Chapter III):
 * Clamped `[-100, +100]`; shifts by Squad Flashpoint Objectives, Commander Strategy DoS, and Enemy Counterattacks.
 */
export function evaluateMassBattleTurn({
  currentAdvantage = 0,
  squadObjectivesCompleted = 0,
  commanderCommandDoS = 0,
  enemyCounterDoS = 0
} = {}) {
  const delta = squadObjectivesCompleted * 15 + commanderCommandDoS * 5 - enemyCounterDoS * 5;
  const nextAdvantage = Math.max(-100, Math.min(100, currentAdvantage + delta));
  let battleState = "contested";
  if (nextAdvantage >= 75) battleState = "decisiveImperialVictory";
  else if (nextAdvantage >= 30) battleState = "imperialAdvance";
  else if (nextAdvantage <= -75) battleState = "imperialRout";
  else if (nextAdvantage <= -30) battleState = "enemyBreakthrough";

  return {
    delta,
    nextAdvantage,
    battleState
  };
}
