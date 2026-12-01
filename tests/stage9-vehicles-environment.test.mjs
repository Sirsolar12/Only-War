import assert from "node:assert/strict";
import test from "node:test";

import {
  computeFallDamage,
  computeGravityEffects,
  computeVisibilityModifiers,
  degradeCoverAp,
  doesRayIntersectCircle,
  evaluateAtmosphericHazard,
  evaluateCoverProtection,
  resolveZoneMortalisBlast
} from "../module/helpers/cover-environment.mjs";
import {
  checkWeaponFiringArc,
  computeAltitudeBandMatrix,
  computeAttackFacing,
  computeCarpetBombChain,
  computeDisembarkPositions,
  computeFormationBonus,
  computeHordeMagnitudeLoss,
  computeMountedCombatModifiers,
  computeVehicleSpeedModifiers,
  evaluateMassBattleTurn,
  lookupOutOfControlTable829,
  resolveGForceTest,
  resolveRamOrTankShock,
  resolveVehicleCriticalHit,
  resolveWatercraftHullBreach
} from "../module/helpers/vehicle-combat.mjs";

test("Stage 9: Vehicle Facing Armour Geometry, Firing Arcs, Speed States, Ramming, Table 8-29 & APC Disembark", () => {
  // Vehicle at (500, 500) facing South (rotation = 0, +Y)
  assert.equal(computeAttackFacing({ x: 500, y: 800 }, { x: 500, y: 500 }, 0), "front");
  assert.equal(computeAttackFacing({ x: 800, y: 500 }, { x: 500, y: 500 }, 0), "side");
  assert.equal(computeAttackFacing({ x: 500, y: 200 }, { x: 500, y: 500 }, 0), "rear");

  // Hull-front weapon arc check
  assert.equal(checkWeaponFiringArc("hullFront", { x: 500, y: 500 }, 0, { x: 520, y: 800 }).inArc, true);
  assert.equal(checkWeaponFiringArc("hullFront", { x: 500, y: 500 }, 0, { x: 500, y: 200 }).inArc, false);

  const cruising = computeVehicleSpeedModifiers("cruising");
  assert.equal(cruising.crewBsMod, -20);
  assert.equal(cruising.enemyHitMod, -10);

  const ram = resolveRamOrTankShock({ frontArmour: 30, metersMoved: 25, vehicleSize: 7, hasReinforcedHull: true });
  assert.equal(ram.damageFormula, "3d10+12");
  assert.equal(ram.penetration, 5);

  // Table 8-29 (d5): 1-2 veer 45° left, 3 straight ahead, 4-5 veer 45° right
  assert.equal(lookupOutOfControlTable829(1).rotationDelta, -45);
  assert.equal(lookupOutOfControlTable829(3).rotationDelta, 0);
  assert.equal(lookupOutOfControlTable829(5).rotationDelta, 45);
  assert.equal(lookupOutOfControlTable829(5).tableNumber, "8-29");

  const rampCoords = computeDisembarkPositions({ x: 500, y: 500 }, 0, 3, 100);
  assert.equal(rampCoords.length, 3);
  assert.ok(rampCoords[1].y < 500); // Behind the vehicle (-Y when facing South +Y)
});

test("Stage 9: Vehicle Criticals, Watercraft Sinking, Horde Magnitude & Rout, Cavalry, Dogfights, Formations & Mass Battles", () => {
  // Table 8-26 row 6: «Ходовая часть сломана»; row 8: «Ходовая часть уничтожена» (immobilised)
  const motive6 = resolveVehicleCriticalHit({ hitLocation: "motive", critTotal: 6 });
  assert.equal(motive6.tableNumber, "8-26");
  assert.deepEqual(motive6.faults, ["motiveCrippled"]);
  assert.equal(motive6.immobilised, false);
  assert.equal(resolveVehicleCriticalHit({ hitLocation: "motiveSystems", critTotal: 8 }).immobilised, true);
  assert.equal(resolveVehicleCriticalHit({ hitLocation: "hull", critTotal: 12 }).exploded, true);
  // Aircraft: turret criticals count as hull (Дополнения, Аэронавтика)
  assert.equal(resolveVehicleCriticalHit({ hitLocation: "turret", critTotal: 4, vehicleCategory: "aircraft" }).tableNumber, "8-28");

  const sink1 = resolveWatercraftHullBreach({ currentSinkingProgress: 2, hullBreached: true });
  assert.equal(sink1.sinkingProgress, 3);
  assert.equal(sink1.sunk, true);

  // Horde Magnitude Loss: Blast (5) + Explosive (+1 per hit) = 10 Magnitude lost -> triggers Rout Test!
  const horde = computeHordeMagnitudeLoss({
    baseHitsDealingDamage: 1,
    blastRating: 5,
    isExplosive: true,
    currentMagnitude: 30,
    maxMagnitude: 30
  });
  assert.equal(horde.magnitudeLost, 10);
  assert.equal(horde.nextMagnitude, 20);
  assert.equal(horde.triggersRoutTest, true);

  // Cavalry Mounted Charge with Hunting Lance
  const cav = computeMountedCombatModifiers({
    riderSB: 3,
    mountSB: 5,
    isCharge: true,
    weaponName: "Охотничье копьё",
    hasCavalrySaddle: true,
    hitAllocationRoll: 40
  });
  assert.equal(cav.effectiveSB, 5);
  assert.equal(cav.extraDamageBonus, 7);
  assert.equal(cav.hitTarget, "mount");

  // Aeronautica Altitude Matrix & G-Force & Carpet Bombing
  assert.equal(computeAltitudeBandMatrix("high", "combat").hitModifier, 10);
  assert.equal(computeAltitudeBandMatrix("grounded", "orbital", { isSkyfireWeapon: false }).canReach, false);
  assert.equal(resolveGForceTest({ toughnessTotal: 35, gForcePenalty: -10, rollTotal: 60 }).pilotBlackout, true);
  assert.equal(computeCarpetBombChain({ startPos: { x: 100, y: 100 }, headingDeg: 0, bombCount: 4 }).length, 4);

  // Formations & Mass Battles
  assert.equal(computeFormationBonus("lineAbreast", 3).bsBonus, 10);
  const mb = evaluateMassBattleTurn({ currentAdvantage: 20, squadObjectivesCompleted: 1, commanderCommandDoS: 2, enemyCounterDoS: 1 });
  assert.equal(mb.nextAdvantage, 40);
  assert.equal(mb.battleState, "imperialAdvance");
});

test("Stage 9: Dual-Mode Destructible Cover, Darkness/Smoke, Gravity, Atmospheric Hazards & Zone Mortalis", () => {
  assert.equal(doesRayIntersectCircle({ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 5 }, 10), true);

  // Partial Sandbags (8 AP): protects Body & Legs, NOT Head
  assert.equal(evaluateCoverProtection({ coverAp: 8, coverage: "partial", hitLocation: "body" }).effectiveCoverAp, 8);
  assert.equal(evaluateCoverProtection({ coverAp: 8, coverage: "partial", hitLocation: "head" }).effectiveCoverAp, 0);

  // Cover degradation: Explosive hit degrades Sandbags by 2 AP -> 6 AP
  const deg = degradeCoverAp({ currentCoverAp: 8, rawDamage: 12, penetration: 2, isExplosive: true });
  assert.equal(deg.nextCoverAp, 6);
  assert.equal(deg.degradedBy, 2);

  // Visibility & Gravity
  assert.equal(computeVisibilityModifiers({ darknessLevel: 0.9, ignoresDarkness: false, intersectsSmoke: true }).totalModifier, -50);
  assert.equal(computeGravityEffects("low").rangeMultiplier, 1.5);
  assert.equal(computeFallDamage({ metersFallen: 10, gravityMultiplier: 0.5 }).formula, "1d10+5");

  // Atmospheric Hazard auto-immunity from Sealed Void Suit
  const voidTrooper = { items: [{ name: "Пустотный скафандр", system: { equipped: true } }] };
  assert.equal(evaluateAtmosphericHazard(voidTrooper, "vacuum").protected, true);

  // Zone Mortalis confined blast & bulkhead breach
  const zm = resolveZoneMortalisBlast({ basePenetration: 2, baseBlastRadius: 3, rawDamage: 16, bulkheadArmour: 18, complicationD10: 9 });
  assert.equal(zm.effectivePenetration, 4);
  assert.equal(zm.breachedBulkhead, true);
  assert.equal(zm.complicationKey, "hullDecompression");
});
