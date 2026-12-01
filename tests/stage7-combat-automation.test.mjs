import assert from "node:assert/strict";
import test from "node:test";

import {
  computeAssistanceModifiers,
  computeDemolitionsPlacement,
  computeJumpAndFall,
  computeMedicaeFirstAid,
  computeSmartRangeBracket,
  computeTargetConditionModifiers,
  createExtendedTestState,
  evaluateCombatFeint,
  evaluateExtendedTestStep,
  measureTokenDistanceMeters,
  resolveOpposedTest
} from "../module/helpers/test-resolution.mjs";
import { evaluateFearTest, psychologyConsequences } from "../module/helpers/psychology.mjs";
import {
  computeAntiAirModifier,
  computeCombatTurnStartTick,
  computeDuelStanceModifiers,
  computeGraviticBonus,
  computeIntegratedBonus,
  computeOgrynWeaponPenalty,
  computeParryModifier,
  computeSanctifiedTaintedModifiers,
  computeScatterOffset,
  computeTwoWeaponPenalties,
  evaluateReactionDefense,
  resolveConcussiveHit,
  resolveCorrosiveShred,
  resolveCripplingEffect,
  resolveCriticalTableLookup,
  resolveFlameHit,
  resolveGrappleAction,
  resolveHallucinogenicHit,
  resolveHaywireField,
  resolvePlasmaOverheat,
  resolvePowerFieldWeaponBreak,
  resolveShockingHit,
  resolveSnareHit,
  resolveToxicHit
} from "../module/helpers/weapon-qualities.mjs";

test("Stage 7: Opposed, Extended, and Assisted d100 Resolution", () => {
  // Opposed test with Characteristic Bonus tie-break
  const tieBreak = resolveOpposedTest(
    { success: true, dos: 2, dof: 0 },
    { success: true, dos: 2, dof: 0 },
    { attackerCharBonus: 5, defenderCharBonus: 3 }
  );
  assert.equal(tieBreak.winner, "attacker");
  assert.equal(tieBreak.tieBrokenByBonus, true);

  // Extended test progress & mishap setback on 4+ DoF
  let ext = createExtendedTestState({ requiredDoS: 5, maxAttempts: 4 });
  ext = evaluateExtendedTestStep(ext, { success: true, dos: 3, dof: 0 });
  assert.equal(ext.accumulatedDoS, 3);
  assert.equal(ext.completed, false);

  ext = evaluateExtendedTestStep(ext, { success: false, dos: 0, dof: 4 });
  assert.equal(ext.mishap, true);
  assert.equal(ext.accumulatedDoS, 1);

  ext = evaluateExtendedTestStep(ext, { success: true, dos: 4, dof: 0 });
  assert.equal(ext.accumulatedDoS, 5);
  assert.equal(ext.completed, true);

  // Assistance (+10 and +1..+2 DoS)
  const assist = computeAssistanceModifiers({ hasComradeAssist: true, alliedAssistants: 2 });
  assert.equal(assist.targetBonus, 10);
  assert.equal(assist.extraDoS, 2);
});

test("Stage 7: Smart Range Brackets, Token Distance, Situational Modifiers & Applied Skills", () => {
  const dist = measureTokenDistanceMeters({ x: 0, y: 0 }, { x: 300, y: 400 }, {
    measurePath: () => ({ distance: 25 })
  });
  assert.equal(dist, 25);

  assert.equal(computeSmartRangeBracket(1.5, 100).bracket, "pointBlank");
  assert.equal(computeSmartRangeBracket(35, 100).bracket, "short");
  assert.equal(computeSmartRangeBracket(120, 100).bracket, "normal");
  assert.equal(computeSmartRangeBracket(250, 100).bracket, "long");
  assert.equal(computeSmartRangeBracket(380, 100).bracket, "extreme");
  assert.equal(computeSmartRangeBracket(450, 100).outOfRange, true);

  // Target conditions: Stunned (+20) + Prone ranged (-10) + High ground (+10) = +20
  const cond = computeTargetConditionModifiers({
    attacker: { system: { combatState: { stance: "none" } } },
    target: { statuses: new Set(["prone", "stunned"]), system: { combatState: { stance: "none" } } },
    isMelee: false,
    attackerElevation: 5,
    targetElevation: 0
  });
  assert.equal(cond.modifier, 20);

  // Medicae First Aid: Lightly vs Heavily damaged
  const lightHeal = computeMedicaeFirstAid({
    woundsValue: 8,
    woundsMax: 12,
    targetTB: 3,
    healerIntB: 4,
    success: true,
    dos: 2
  });
  assert.equal(lightHeal.heavilyDamaged, false);
  assert.equal(lightHeal.woundsHealed, 4); // capped at 12 max

  const heavyHeal = computeMedicaeFirstAid({
    woundsValue: 1,
    woundsMax: 12,
    criticalDamage: 2,
    targetTB: 3,
    healerIntB: 4,
    success: true,
    dos: 3,
    hasMasterChirurgeon: true
  });
  assert.equal(heavyHeal.heavilyDamaged, true);
  assert.equal(heavyHeal.woundsHealed, 4);

  // Jump & Fall with Catfall
  const jf = computeJumpAndFall({ strengthBonus: 4, agilityBonus: 4, fallMeters: 10, hasCatfall: true });
  assert.equal(jf.effectiveFallMeters, 6);
  assert.equal(jf.fallDamageFormula, "1d10+6");

  // Demolitions structural placement
  const demo = computeDemolitionsPlacement({ baseDamageBonus: 4, basePenetration: 6, techUseSuccess: true, techUseDoS: 3, structuralPlacement: true });
  assert.equal(demo.totalDamageBonus, 10);
  assert.equal(demo.effectivePenetration, 12);

  // Combat Feint
  const feint = evaluateCombatFeint(20, 50, 70, 40);
  assert.equal(feint.feintSucceeded, true);
});

test("Stage 7: Scatter Diagram, Dodge/Parry Multi-Hit Defense & All Triggered Weapon Qualities", () => {
  const scatter = computeScatterOffset({ directionRoll: 1, distanceMeters: 5 });
  assert.equal(scatter.finalDistanceMeters, 5);
  assert.ok(scatter.dxMeters < 0 && scatter.dyMeters < 0);

  // Indirect hit at an unseen target: distance = the same diagram roll − BS bonus (min 0).
  const indirect = computeScatterOffset({ directionRoll: 7, indirectHit: true, ballisticBonus: 4 });
  assert.equal(indirect.finalDistanceMeters, 3);
  assert.equal(computeScatterOffset({ directionRoll: 3, indirectHit: true, ballisticBonus: 4 }).finalDistanceMeters, 0);

  // Parry modifier & Flexible restriction
  assert.equal(computeParryModifier({ attackerWeaponFlexible: true }).canParry, false);
  assert.equal(computeParryModifier({ weaponQualities: { defensive: {}, balanced: {} } }).modifier, 25);

  // Reaction defense reducing burst hits
  const def = evaluateReactionDefense({ incomingHits: 4, firstHitLocation: "body", defenderSuccess: true, defenderDoS: 2 });
  assert.equal(def.hitsNegated, 2);
  assert.equal(def.remainingHits, 2);
  assert.equal(def.remainingLocations.length, 2);

  // Overheats: weapon damage, Pen 0, to the arm; wrappings −1d10; dropping the weapon avoids it.
  const plasma = resolvePlasmaOverheat({ attackRoll: 96, hasOverheats: true, rawOverheatDamage: 16, armArmour: 4, toughnessBonus: 3, wrappingsReduction: 5 });
  assert.equal(plasma.overheated, true);
  assert.equal(plasma.netWounds, 4); // 16 − 5 − (4 + 3)
  assert.equal(plasma.droppedWeapon, false);
  const dropped = resolvePlasmaOverheat({ attackRoll: 91, hasOverheats: true, rawOverheatDamage: 20, dropWeapon: true });
  assert.equal(dropped.netWounds, 0);
  assert.equal(dropped.droppedWeapon, true);
  assert.equal(resolvePlasmaOverheat({ attackRoll: 90, hasOverheats: true }).overheated, false);

  // Flame, Shocking, Concussive, Toxic, Snare, Hallucinogenic, Crippling, Corrosive, Haywire, Power Field
  assert.equal(resolveFlameHit({ agRoll: 80, targetAg: 40 }).catchesFire, true);
  const shock = resolveShockingHit({ netWounds: 3, tRoll: 85, targetT: 35 });
  assert.equal(shock.stunned, true);
  assert.equal(shock.stunRounds, 6); // Ordinary (+0) test, rounds = DoF (8 − 3 + 1)
  assert.equal(resolveShockingHit({ netWounds: 3, tRoll: 30, targetT: 35 }).stunned, false);
  const conc = resolveConcussiveHit({ tRoll: 75, targetT: 40, concussiveRating: 2, rawDamage: 12, targetSB: 4 });
  assert.equal(conc.stunned, true);
  assert.equal(conc.knockedProne, true);
  assert.equal(resolveToxicHit({ netWounds: 2, tRoll: 80, targetT: 40, toxicRating: 2, bonusDamageRoll: 7 }).extraUnsoakedWounds, 7);
  assert.equal(resolveSnareHit({ agRoll: 70, targetAg: 35, snareRating: 1 }).snared, true);
  assert.equal(resolveHallucinogenicHit({ tRoll: 80, targetT: 35, rating: 2, delusionRoll: 6 }).hallucinating, true);
  assert.equal(resolveCripplingEffect({ netWounds: 2, cripplingRating: 3, tookMoreThanHalfAction: true }).triggeredDamage, 3);

  const shred = resolveCorrosiveShred({ shredRoll: 7, currentLocationAp: 4, currentLocationDamage: 1 });
  assert.equal(shred.shreddedAp, 4);
  assert.equal(shred.nextLocationDamage, 5);
  assert.equal(shred.overflowAcidWounds, 3);

  assert.equal(resolveHaywireField({ roll: 6, haywireRating: 2 }).disablesTech, true);
  assert.equal(resolvePowerFieldWeaponBreak({ attackerHasPowerField: true, defenderHasPowerField: false, breakRoll: 50 }).destroyed, true);

  const st = computeSanctifiedTaintedModifiers({ qualities: { sanctified: {}, tainted: {} }, targetDaemonicBonus: 4, attackerCorruptionBonus: 3 });
  assert.equal(st.ignoreDaemonicTB, true);
  assert.equal(st.doubleDaemonCrit, true);
  assert.equal(st.extraDamage, 3);

  assert.equal(computeAntiAirModifier({ attackerIsAircraft: false, targetIsAircraft: true, hasAntiAirQuality: false }), -20);
  assert.equal(computeGraviticBonus({ hasGravitic: true, targetLocationAp: 8 }).bonusDamage, 4);
  assert.equal(computeIntegratedBonus({ hasIntegrated: true, hasMechanicusImplants: true }).penBonus, 2);
  assert.equal(computeOgrynWeaponPenalty({ isOgryn: true, hasOgrynProof: false, isMelee: false }).hitPenalty, -20);
});

test("Stage 7: Two-Weapon, Grapple, Duel Stances, Critical Lookup, Turn-Start Ticks & Psychology", () => {
  const tw = computeTwoWeaponPenalties({ isMelee: false, hasTwoWeaponBallistic: true, hasAmbidextrous: true });
  assert.equal(tw.mainHandMod, -10);

  const grap = resolveGrappleAction({ action: "damage", controllerRoll: 20, controllerTarget: 50, controllerSB: 5, defenderRoll: 70, defenderTarget: 40, defenderTB: 3 });
  assert.equal(grap.success, true);
  assert.ok(grap.woundsDealt > 0);

  assert.equal(computeDuelStanceModifiers("defensive").parryMod, 15);

  const crit = resolveCriticalTableLookup({ targetType: "character", damageType: "rending", hitLocation: "rightArm", criticalTotal: 8 });
  assert.equal(crit.seversLimb, true);
  assert.equal(crit.inflictsBleeding, true);

  const tick = computeCombatTurnStartTick({
    currentWounds: 8,
    maxWounds: 12,
    toughnessBonus: 3,
    stunRounds: 2,
    stance: "allOut",
    isOnFire: true,
    fireDamageRoll: 7
  });
  assert.equal(tick.nextWounds, 4); // 8 - (7 - 3)
  assert.equal(tick.nextStunRounds, 1);
  assert.equal(tick.nextStance, "none");
  assert.equal(tick.reactionsUsed, 0);

  const fear = evaluateFearTest({ wpRoll: 75, targetWP: 35, fearRating: 3, shockRoll: 60 });
  assert.equal(fear.success, false);
  assert.ok(fear.shockTotal >= 100);

  const psych = psychologyConsequences({ previousInsanity: 8, newInsanity: 12, previousCorruption: 28, newCorruption: 31 });
  assert.equal(psych.traumaTests, 1);
  assert.equal(psych.malignancyTests, 1);
  assert.equal(psych.mutationTests, 1);
});

test("Suppressing Fire: 1 hit + 1 per 2 DoS, capped by the burst fired; ammo follows the burst", async () => {
  const { computeAttackHitCount, computeAmmoSpent, resolveSuppressBurst } = await import("../module/helpers/combat-rules.mjs");
  assert.equal(computeAttackHitCount({ success: true, dos: 1, attackMode: "suppressing", rofSemi: 3, rofFull: 10 }), 1);
  assert.equal(computeAttackHitCount({ success: true, dos: 2, attackMode: "suppressing", rofSemi: 3, rofFull: 10 }), 2);
  assert.equal(computeAttackHitCount({ success: true, dos: 9, attackMode: "suppressing", rofSemi: 3, rofFull: 10, suppressBurst: "semi" }), 3);
  assert.equal(computeAttackHitCount({ success: true, dos: 9, attackMode: "suppressing", rofSemi: 3, rofFull: 10, suppressBurst: "full" }), 5);
  assert.equal(computeAmmoSpent({ attackMode: "suppressing", rofSemi: 3, rofFull: 10, suppressBurst: "semi" }), 3);
  assert.equal(computeAmmoSpent({ attackMode: "suppressing", rofSemi: 3, rofFull: 10 }), 10);
  assert.equal(resolveSuppressBurst({ suppressBurst: "full", rofSemi: 3, rofFull: 0 }), "semi");
  // Semi-auto keeps «one extra hit per two DoS beyond the first».
  assert.equal(computeAttackHitCount({ success: true, dos: 2, attackMode: "semi", rofSemi: 3 }), 1);
});
