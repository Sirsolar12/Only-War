import { ONLY_WAR } from "../config.mjs";
import { evaluateD100, expandHitLocations } from "./rules.mjs";

/**
 * Compute Blast / Thrown / Indirect Scatter vector per Only War Diagram 8-1:
 * - Standard scatter distance: `distanceRoll` (e.g. `1d5` meters);
 * - Indirect (X) scatter distance: `Math.max(0, indirectDiceTotal - perceptionBonus - (hasSpotter ? 2 : 0))` meters.
 */
export function computeScatterOffset({
  directionRoll = 1,
  distanceMeters = 3,
  indirectRating = 0,
  indirectDiceTotal = null,
  perceptionBonus = 0,
  hasSpotter = false,
  windDriftDx = 0,
  windDriftDy = 0
} = {}) {
  const clampedDir = Math.max(1, Math.min(10, Math.trunc(Number(directionRoll || 1))));
  const dirMeta = ONLY_WAR.SCATTER_DIRECTIONS[clampedDir] ?? ONLY_WAR.SCATTER_DIRECTIONS[2];

  let finalDist = Math.max(0, Number(distanceMeters ?? 0));
  if (indirectRating > 0 && indirectDiceTotal !== null) {
    const spotterReduction = hasSpotter ? 3 : 0;
    finalDist = Math.max(0, Number(indirectDiceTotal) - Number(perceptionBonus || 0) - spotterReduction);
  }

  const dxMeters = Math.round((dirMeta.dx * finalDist + Number(windDriftDx || 0)) * 10) / 10;
  const dyMeters = Math.round((dirMeta.dy * finalDist + Number(windDriftDy || 0)) * 10) / 10;

  return {
    directionRoll: clampedDir,
    directionLabel: dirMeta.label,
    angleDeg: dirMeta.angleDeg,
    finalDistanceMeters: finalDist,
    dxMeters,
    dyMeters
  };
}

/**
 * Compute Parry skill modifier from parrying weapon qualities & combat/duel stances (Chapter VI & VIII).
 * Returns `{ canParry, modifier }`.
 */
export function computeParryModifier({
  weaponQualities = {},
  stance = "none",
  duelStance = "none",
  attackerWeaponUnwieldy = false,
  attackerWeaponFlexible = false
} = {}) {
  if (attackerWeaponFlexible) {
    return { canParry: false, modifier: 0, reason: "flexibleCannotBeParried" };
  }
  if (weaponQualities.unwieldy) {
    return { canParry: false, modifier: 0, reason: "unwieldyCannotParry" };
  }

  let mod = 0;
  if (weaponQualities.balanced) mod += 10;
  if (weaponQualities.defensive) mod += 15;
  if (weaponQualities.unbalanced) mod -= 10;

  const stanceMeta = ONLY_WAR.COMBAT_STANCES[stance] ?? ONLY_WAR.COMBAT_STANCES.none;
  mod += Number(stanceMeta.defenseMod ?? 0);

  const duelMeta = ONLY_WAR.DUEL_STANCES[duelStance] ?? ONLY_WAR.DUEL_STANCES.none;
  mod += Number(duelMeta.parryMod ?? 0);

  if (attackerWeaponUnwieldy) {
    // Unwieldy weapons cannot parry, and parrying massive blows is standard unless restricted
  }

  return { canParry: true, modifier: mod, reason: null };
}

/**
 * Evaluate Dodge or Parry reaction against an incoming single or multi-hit attack (Core p. 244):
 * Each successful reaction negates `1 + defenderDoS` hits (`dos >= 1` means `dos` total DoS in OW `evaluateD100`, Wait:
 * In our `evaluateD100`, a simple pass (`roll <= target`, 0 tens diff) returns `dos = 1`, +1 per additional 10!
 * Core OW rule: passing Dodge/Parry negates 1 hit, PLUS 1 additional hit per ADDITIONAL Degree of Success => total negated = `defenderDoS`!).
 */
export function evaluateReactionDefense({
  incomingHits = 1,
  firstHitLocation = "body",
  defenderSuccess = false,
  defenderDoS = 0
} = {}) {
  if (!defenderSuccess || defenderDoS <= 0) {
    return {
      hitsNegated: 0,
      remainingHits: incomingHits,
      fullyEvaded: false,
      remainingLocations: expandHitLocations(firstHitLocation, incomingHits)
    };
  }

  const hitsNegated = Math.min(incomingHits, Math.max(1, Math.trunc(defenderDoS)));
  const remainingHits = Math.max(0, incomingHits - hitsNegated);
  return {
    hitsNegated,
    remainingHits,
    fullyEvaded: remainingHits === 0,
    remainingLocations: remainingHits > 0 ? expandHitLocations(firstHitLocation, remainingHits) : []
  };
}

/**
 * 1. Overheats (`Перегревающееся` — Plasma `91+`):
 * Deals weapon's base energy damage with Pen 0 to wielder's firing arm; WP test (+0) or drop weapon.
 * Mitigated by `Обмотки плазмомётчика` (Plasmagunner's Wrappings: halves overheat damage & +20 WP) or `Благословение пламени` (immune!).
 */
export function resolvePlasmaOverheat({
  attackRoll = 95,
  hasOverheats = false,
  rawOverheatDamage = 10,
  armArmour = 4,
  toughnessBonus = 3,
  hasWrappings = false,
  hasBlessedFlame = false,
  wpRoll = 50,
  shooterWP = 35
} = {}) {
  if (!hasOverheats || attackRoll < 91 || hasBlessedFlame) {
    return { overheated: false, netWounds: 0, droppedWeapon: false };
  }
  const scaledRaw = hasWrappings ? Math.floor(rawOverheatDamage / 2) : rawOverheatDamage;
  const netWounds = Math.max(0, scaledRaw - (Number(armArmour || 0) + Number(toughnessBonus || 0)));
  const wpOutcome = evaluateD100(wpRoll, shooterWP + (hasWrappings ? 20 : 0));
  return {
    overheated: true,
    netWounds,
    droppedWeapon: !wpOutcome.success
  };
}

/**
 * 2. Flame (`Огненное`): Target rolls Agility (+0) or catches fire (`onFire`).
 */
export function resolveFlameHit({ agRoll = 55, targetAg = 35 } = {}) {
  const out = evaluateD100(agRoll, targetAg);
  return { ...out, catchesFire: !out.success };
}

/**
 * 3. Shocking (`Шоковое`): When dealing >= 1 net damage (or on hit per Core: if causes >=1 damage),
 * Target rolls Toughness (`+10 * locationArmour`) or is Stunned for `Math.ceil(dof / 2)` / `dof` rounds and gains 1 Fatigue.
 */
export function resolveShockingHit({ netWounds = 1, tRoll = 65, targetT = 35, locationArmour = 0 } = {}) {
  if (netWounds <= 0) {
    return { triggered: false, stunned: false, stunRounds: 0, fatigueGained: 0 };
  }
  const effectiveTarget = Math.max(1, Math.min(100, targetT + Number(locationArmour || 0) * 10));
  const out = evaluateD100(tRoll, effectiveTarget);
  if (out.success) {
    return { triggered: true, stunned: false, stunRounds: 0, fatigueGained: 0 };
  }
  return {
    triggered: true,
    stunned: true,
    stunRounds: Math.max(1, out.dof),
    fatigueGained: 1
  };
}

/**
 * 4. Concussive (X) (`Оглушающее (X)`):
 * Target rolls Toughness (`-10 * X`) or is Stunned for `1` round per DoF;
 * If raw damage > Target Strength Bonus, target is automatically knocked Prone!
 */
export function resolveConcussiveHit({
  tRoll = 60,
  targetT = 40,
  concussiveRating = 1,
  rawDamage = 10,
  targetSB = 3
} = {}) {
  const penalty = -10 * Math.max(0, Number(concussiveRating || 0));
  const effectiveTarget = Math.max(1, Math.min(100, targetT + penalty));
  const out = evaluateD100(tRoll, effectiveTarget);
  const knockedProne = Number(rawDamage || 0) > Number(targetSB || 0);
  return {
    stunned: !out.success,
    stunRounds: out.success ? 0 : Math.max(1, out.dof),
    knockedProne
  };
}

/**
 * 5. Toxic (X) (`Токсичное (X)`):
 * On >= 1 net wound after soak, Target rolls Toughness (`-10 * X`) or suffers `bonusDamageRoll` (`1d10`) unsoaked wounds immediately.
 */
export function resolveToxicHit({
  netWounds = 1,
  tRoll = 70,
  targetT = 40,
  toxicRating = 1,
  bonusDamageRoll = 6
} = {}) {
  if (netWounds <= 0) {
    return { triggered: false, poisoned: false, extraUnsoakedWounds: 0 };
  }
  const effectiveTarget = Math.max(1, Math.min(100, targetT - 10 * Math.max(0, Number(toxicRating || 0))));
  const out = evaluateD100(tRoll, effectiveTarget);
  return {
    triggered: true,
    poisoned: !out.success,
    extraUnsoakedWounds: out.success ? 0 : Math.max(1, Number(bonusDamageRoll || 0))
  };
}

/**
 * 6. Snare (X) (`Опутывающее (X)`):
 * Target rolls Agility (`-10 * X`) or becomes Immobilised (`snared`), requiring Strength or Agility (`-10 * X`) to break free.
 */
export function resolveSnareHit({ agRoll = 60, targetAg = 35, snareRating = 1 } = {}) {
  const penalty = -10 * Math.max(0, Number(snareRating || 0));
  const out = evaluateD100(agRoll, Math.max(1, Math.min(100, targetAg + penalty)));
  return {
    snared: !out.success,
    breakoutPenalty: penalty
  };
}

/**
 * 7. Hallucinogenic (X) (`Галлюциногенное (X)`):
 * Target rolls Toughness (`-10 * X`, `+20` with Respirator, immune if Sealed Suit) or suffers delusion (`1d10`) for `dof` rounds.
 */
export function resolveHallucinogenicHit({
  tRoll = 65,
  targetT = 35,
  rating = 1,
  hasRespirator = false,
  isSealedArmour = false,
  delusionRoll = 5
} = {}) {
  if (isSealedArmour) {
    return { hallucinating: false, durationRounds: 0, delusionIndex: null };
  }
  const mod = -10 * Math.max(0, Number(rating || 0)) + (hasRespirator ? 20 : 0);
  const out = evaluateD100(tRoll, Math.max(1, Math.min(100, targetT + mod)));
  if (out.success) {
    return { hallucinating: false, durationRounds: 0, delusionIndex: null };
  }
  return {
    hallucinating: true,
    durationRounds: Math.max(1, out.dof),
    delusionIndex: Math.max(1, Math.min(10, Math.trunc(Number(delusionRoll || 1))))
  };
}

/**
 * 8. Crippling (X) (`Калечащее (X)`):
 * Once wounded (`netWounds >= 1`), taking more than a Half Action in a turn inflicts `X` unsoaked wounds.
 */
export function resolveCripplingEffect({ netWounds = 1, cripplingRating = 2, tookMoreThanHalfAction = false } = {}) {
  const appliedRating = netWounds >= 1 ? Math.max(0, Number(cripplingRating || 0)) : 0;
  const triggeredDamage = tookMoreThanHalfAction ? appliedRating : 0;
  return { crippledRating: appliedRating, triggeredDamage };
}

/**
 * 9. Corrosive (`Едкое`):
 * Shreds `1d10` AP permanently (until repaired) from the struck location of worn armour; excess shred after AP reaches 0 becomes direct unsoaked wounds!
 */
export function resolveCorrosiveShred({
  shredRoll = 5,
  currentLocationAp = 4,
  currentLocationDamage = 0
} = {}) {
  const shred = Math.max(0, Math.trunc(Number(shredRoll || 0)));
  const absorbedByArmour = Math.min(currentLocationAp, shred);
  const overflowAcidWounds = Math.max(0, shred - currentLocationAp);
  return {
    shreddedAp: absorbedByArmour,
    nextLocationDamage: Number(currentLocationDamage || 0) + absorbedByArmour,
    overflowAcidWounds
  };
}

/**
 * 10. Haywire (X) (`Электромагнитное (X)`):
 * Rolls `1d10 + X`:
 * 1–2: Insignificant; 3–4: Minor (-10 tech/power armour); 5–6: Major (-20, halves vehicle speed, power armour unpowered);
 * 7–8: Deadened (tech disabled, vehicles stalled); 9+: Haywire Overload (disabled for 1d5 rounds + reboot Tech-Use).
 */
export function resolveHaywireField({ roll = 5, haywireRating = 1 } = {}) {
  const total = Math.max(1, Number(roll || 1) + Math.max(0, Number(haywireRating || 0)));
  if (total <= 2) {
    return { total, intensityKey: "insignificant", penalty: 0, halvesVehicleSpeed: false, disablesTech: false };
  }
  if (total <= 4) {
    return { total, intensityKey: "minor", penalty: -10, halvesVehicleSpeed: false, disablesTech: false };
  }
  if (total <= 6) {
    return { total, intensityKey: "major", penalty: -20, halvesVehicleSpeed: true, disablesTech: false };
  }
  if (total <= 8) {
    return { total, intensityKey: "deadened", penalty: -30, halvesVehicleSpeed: true, disablesTech: true };
  }
  return { total, intensityKey: "overload", penalty: -40, halvesVehicleSpeed: true, disablesTech: true };
}

/**
 * 11. Power Field (`Силовое поле` — 75% weapon destruction on Parry):
 * Whenever a Power Field weapon parries or is parried by a weapon WITHOUT Power Field, Force, Warp, or Natural Weapon,
 * roll `1d100`: on `<= 75`, the mundane weapon is destroyed!
 */
export function resolvePowerFieldWeaponBreak({
  attackerHasPowerField = false,
  defenderHasPowerField = false,
  otherWeaponProtected = false,
  breakRoll = 50
} = {}) {
  const oneHasPower = Boolean(attackerHasPowerField) !== Boolean(defenderHasPowerField);
  if (!oneHasPower || otherWeaponProtected) {
    return { checkRequired: false, destroyed: false };
  }
  return {
    checkRequired: true,
    destroyed: Number(breakRoll) <= 75
  };
}

/**
 * 12. Sanctified (`Освящённое`), Tainted (`Осквернённое`), and Warp Weapon (`Варп-оружие`).
 */
export function computeSanctifiedTaintedModifiers({
  qualities = {},
  isWarpDamage = false,
  targetDaemonicBonus = 0,
  attackerCorruptionBonus = 0,
  attackerDaemonicBonus = 0
} = {}) {
  const hasSanctified = Boolean(qualities.sanctified);
  const hasTainted = Boolean(qualities.tainted);
  const hasWarp = Boolean(qualities.warpWeapon) || isWarpDamage;

  return {
    ignoreDaemonicTB: hasSanctified || Boolean(qualities.force),
    doubleDaemonCrit: hasSanctified && targetDaemonicBonus > 0,
    extraDamage: hasTainted ? Math.max(attackerCorruptionBonus, attackerDaemonicBonus) : 0,
    ignoreMundaneArmour: hasWarp
  };
}

/**
 * 13. Anti-Air (`Зенитное`) ground <-> aircraft penalty (`-20` without Anti-Air / Predatory Sight).
 */
export function computeAntiAirModifier({
  attackerIsAircraft = false,
  targetIsAircraft = false,
  hasAntiAirQuality = false,
  hasTargeterOrSight = false
} = {}) {
  if (attackerIsAircraft === targetIsAircraft) return 0;
  if (hasAntiAirQuality || hasTargeterOrSight) return 0;
  return -20;
}

/**
 * 14. Gravitic (`Гравитационное`), Integrated (`Интегрированное`), and Ogryn-Proof (`Для огринов`).
 */
export function computeGraviticBonus({ hasGravitic = false, targetLocationAp = 0 } = {}) {
  if (!hasGravitic) return { bonusDamage: 0, triggersConcussive: false };
  return {
    bonusDamage: Math.floor(Math.max(0, Number(targetLocationAp || 0)) / 2),
    triggersConcussive: Number(targetLocationAp || 0) >= 6
  };
}

export function computeIntegratedBonus({ hasIntegrated = false, hasMechanicusImplants = false } = {}) {
  if (!hasIntegrated) return { usable: true, damageBonus: 0, penBonus: 0 };
  if (!hasMechanicusImplants) return { usable: false, damageBonus: 0, penBonus: 0 };
  return { usable: true, damageBonus: 2, penBonus: 2 };
}

export function computeOgrynWeaponPenalty({ isOgryn = false, hasOgrynProof = false, isMelee = false } = {}) {
  if (!isOgryn || hasOgrynProof) return { hitPenalty: 0, breaksOnJamOrFumble: false };
  return {
    hitPenalty: isMelee ? -10 : -20,
    breaksOnJamOrFumble: true
  };
}

/**
 * Two-Weapon Fighting (`Бой и стрельба с двух рук`, Core p. 246):
 * Base `-20` main hand / `-20` off-hand (`-30` off-hand without Ambidextrous? Core OW: `-20` to both attacks; Ambidextrous + Two-Weapon Wielder reduces penalty to `-10` each; Gunslinger / Blademaster mastery reduces to `0`).
 */
export function computeTwoWeaponPenalties({
  isMelee = false,
  hasTwoWeaponMelee = false,
  hasTwoWeaponBallistic = false,
  hasAmbidextrous = false,
  hasSidearmMastery = false
} = {}) {
  const hasMatchingTalent = isMelee ? hasTwoWeaponMelee : hasTwoWeaponBallistic;
  if (!hasMatchingTalent) {
    return { allowed: false, mainHandMod: -20, offHandMod: hasAmbidextrous ? -20 : -30 };
  }
  if (hasSidearmMastery && hasAmbidextrous) {
    return { allowed: true, mainHandMod: 0, offHandMod: 0 };
  }
  if (hasAmbidextrous) {
    return { allowed: true, mainHandMod: -10, offHandMod: -10 };
  }
  return { allowed: true, mainHandMod: -20, offHandMod: -20 };
}

/**
 * Grapple (`Захват`, Core p. 245) Opposed Strength / Agility resolution.
 */
export function resolveGrappleAction({
  action = "damage",
  controllerRoll = 30,
  controllerTarget = 45,
  controllerSB = 4,
  defenderRoll = 55,
  defenderTarget = 40,
  defenderTB = 3
} = {}) {
  const ctrl = evaluateD100(controllerRoll, controllerTarget);
  const def = evaluateD100(defenderRoll, defenderTarget);
  const ctrlWins = ctrl.success && (!def.success || ctrl.dos >= def.dos);

  if (!ctrlWins) {
    return {
      success: false,
      action,
      brokenFree: action === "breakFree",
      fatigueDealt: 0,
      woundsDealt: 0,
      knockedProne: false,
      disarmed: false,
      pushedMeters: 0
    };
  }

  const netDoS = Math.max(1, ctrl.dos - (def.success ? def.dos : 0));
  if (action === "damage") {
    const raw = controllerSB + netDoS;
    return {
      success: true,
      action,
      brokenFree: false,
      fatigueDealt: 1,
      woundsDealt: Math.max(0, raw - defenderTB),
      knockedProne: false,
      disarmed: false,
      pushedMeters: 0
    };
  }
  if (action === "knockProne") {
    return { success: true, action, brokenFree: false, fatigueDealt: 0, woundsDealt: 0, knockedProne: true, disarmed: false, pushedMeters: 0 };
  }
  if (action === "disarm") {
    return { success: true, action, brokenFree: false, fatigueDealt: 0, woundsDealt: 0, knockedProne: false, disarmed: true, pushedMeters: 0 };
  }
  if (action === "push") {
    return { success: true, action, brokenFree: false, fatigueDealt: 0, woundsDealt: 0, knockedProne: netDoS >= 2, disarmed: false, pushedMeters: netDoS };
  }
  return { success: true, action, brokenFree: true, fatigueDealt: 0, woundsDealt: 0, knockedProne: false, disarmed: false, pushedMeters: 0 };
}

/**
 * Duel Stance modifiers (*Brothers in Arms*, Chapter I).
 */
export function computeDuelStanceModifiers(stanceKey = "none") {
  return ONLY_WAR.DUEL_STANCES[stanceKey] ?? ONLY_WAR.DUEL_STANCES.none;
}

/**
 * Resolve canonical Critical Damage Table name & severity effects for Creatures, Mounts, Ground Vehicles, Fortifications & Aircraft.
 */
export function resolveCriticalTableLookup({
  targetType = "character",
  isMount = false,
  vehicleCategory = "ground",
  damageType = "impact",
  hitLocation = "body",
  vehicleLocation = "hull",
  criticalTotal = 1
} = {}) {
  const clampedCrit = Math.max(1, Math.min(10, Math.trunc(Number(criticalTotal || 1))));

  if (targetType === "vehicle") {
    if (vehicleCategory === "fortification") {
      return { tableNameMatch: "Критический урон укреплений", clampedCrit };
    }
    if (vehicleCategory === "aircraft") {
      const airMap = {
        motiveSystems: "Двигатели",
        hull: "Фюзеляж",
        weapon: "Крылья",
        turret: "Авионика"
      };
      return { tableNameMatch: `Критический урон самолёта: ${airMap[vehicleLocation] || "Фюзеляж"}`, clampedCrit };
    }
    const vehMap = {
      motiveSystems: "Ходовая часть",
      hull: "Корпус",
      weapon: "Орудие",
      turret: "Башня"
    };
    return { tableNameMatch: `Критический урон техники: ${vehMap[vehicleLocation] || "Корпус"}`, clampedCrit };
  }

  if (isMount) {
    return { tableNameMatch: "Критические повреждения боевого скакуна", clampedCrit };
  }

  const dmgMap = {
    energy: "Энергетический",
    impact: "Ударный",
    rending: "Разрывной",
    explosive: "Взрывной",
    warp: "Энергетический"
  };
  const locGroup = ONLY_WAR.HIT_LOCATIONS[hitLocation]?.group ?? "body";
  const locMap = {
    head: "Голова",
    arm: "Рука",
    body: "Корпус",
    leg: "Нога"
  };

  const dmgRu = dmgMap[damageType] || "Ударный";
  const locRu = locMap[locGroup] || "Корпус";

  const isLimb = locGroup === "arm" || locGroup === "leg";
  const disablesLimb = isLimb && clampedCrit >= 5 && clampedCrit < 8;
  const seversLimb = isLimb && clampedCrit >= 8;
  const inflictsBleeding = (damageType === "rending" || damageType === "explosive") && clampedCrit >= 4;
  const inflictsStun = clampedCrit >= 3 ? Math.min(3, Math.floor(clampedCrit / 3)) : 0;
  const instantDeath = clampedCrit >= 9 && (locGroup === "head" || locGroup === "body");

  return {
    tableNameMatch: `Критический урон: ${dmgRu} — ${locRu}`,
    clampedCrit,
    location: hitLocation,
    disablesLimb,
    seversLimb,
    inflictsBleeding,
    inflictsStun,
    instantDeath
  };
}

/**
 * Execute start-of-turn Combat lifecycle effects for a Creature Actor:
 * - Resets `reactionsUsed = 0`, `actionsUsed = { half: 0, full: false, free: 0 }`;
 * - Clears single-turn stances (`allOut`, `guarded`, `defensive`, `charge`, `run`);
 * - Ticks `stunRounds` down by 1;
 * - Ticks `onFire` (`1d10` Energy ignoring armour, only TB applies; WP check or panicked);
 * - Ticks `bleeding` (`10%` death check on `0` wounds or `+1` Fatigue, rerollable with *Die Hard*);
 * - Ticks `Regeneration (X)` (`+X` wounds on Toughness test).
 */
export function computeCombatTurnStartTick({
  currentWounds = 8,
  maxWounds = 12,
  toughnessBonus = 3,
  stunRounds = 0,
  stance = "none",
  isOnFire = false,
  isBleeding = false,
  regenerationRating = 0,
  hasDieHard = false,
  fireDamageRoll = 6,
  bleedDeathRoll = 50,
  bleedReroll = 50,
  regenToughnessSuccess = true
} = {}) {
  let nextWounds = currentWounds;
  const events = [];

  if (isOnFire) {
    const fireNet = Math.max(1, Number(fireDamageRoll || 1) - Number(toughnessBonus || 0));
    nextWounds = Math.max(0, nextWounds - fireNet);
    events.push({ type: "onFire", damage: fireNet });
  }

  let bledOut = false;
  if (isBleeding) {
    const failedFirst = Number(bleedDeathRoll) > 90;
    const failedSecond = hasDieHard ? Number(bleedReroll) > 90 : true;
    if (nextWounds <= 0 && failedFirst && failedSecond) {
      bledOut = true;
    }
    events.push({ type: "bleeding", bledOut });
  }

  if (regenerationRating > 0 && regenToughnessSuccess && nextWounds < maxWounds && !isOnFire) {
    const healed = Math.min(maxWounds - nextWounds, regenerationRating);
    nextWounds += healed;
    events.push({ type: "regeneration", healed });
  }

  const transientStances = new Set(["allOut", "guarded", "defensive", "charge", "run"]);
  const nextStance = transientStances.has(stance) ? "none" : stance;
  const nextStunRounds = Math.max(0, Number(stunRounds || 0) - 1);

  return {
    nextWounds,
    nextStunRounds,
    nextStance,
    reactionsUsed: 0,
    bledOut,
    events
  };
}

/**
 * Evaluate Fear (`1–4`) Willpower test & Table 9-5 Shock modifier (`+10 * dof`) per Core Chapter IX.
 */
export function evaluateFearTest({
  wpRoll = 60,
  targetWP = 35,
  fearRating = 1,
  isMundaneHorror = false,
  hasJaded = false,
  hasFearless = false,
  hasIntoTheJawsOfHell = false,
  shockRoll = 45
} = {}) {
  const clampedFear = Math.max(0, Math.min(4, Math.trunc(Number(fearRating || 0))));
  if (clampedFear <= 0 || hasFearless || hasIntoTheJawsOfHell || (hasJaded && isMundaneHorror)) {
    return { immune: true, success: true, dof: 0, shockTotal: null };
  }

  const penalty = -(clampedFear - 1) * 10;
  const effectiveTarget = Math.max(1, Math.min(100, targetWP + penalty));
  const out = evaluateD100(wpRoll, effectiveTarget);
  if (out.success) {
    return { immune: false, ...out, effectiveTarget, shockTotal: null };
  }

  const shockTotal = Number(shockRoll || 50) + out.dof * 10;
  return {
    immune: false,
    ...out,
    effectiveTarget,
    shockModifier: out.dof * 10,
    shockTotal
  };
}

/**
 * Detect crossing 10-point thresholds of Insanity (Table 9-8 Mental Trauma) or Corruption (Table 9-9 Malignancy / Table 3-8 Mutation).
 */
export function checkPsychologyThresholds({
  previousInsanity = 0,
  newInsanity = 0,
  previousCorruption = 0,
  newCorruption = 0
} = {}) {
  const prevInsBand = Math.floor(Math.max(0, previousInsanity) / 10);
  const newInsBand = Math.floor(Math.max(0, newInsanity) / 10);
  const prevCorBand = Math.floor(Math.max(0, previousCorruption) / 10);
  const newCorBand = Math.floor(Math.max(0, newCorruption) / 10);

  return {
    triggersMentalTrauma: newInsBand > prevInsBand && newInsBand >= 1,
    insanityThresholdReached: newInsBand * 10,
    triggersCorruptionTest: newCorBand > prevCorBand && newCorBand >= 1,
    corruptionThresholdReached: newCorBand * 10,
    triggersWarpMutation: newCorBand > prevCorBand && newCorBand >= 3
  };
}
