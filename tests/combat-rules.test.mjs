import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  computeAmmoSpent,
  computeAttackHitCount,
  computeAttackTarget,
  computeCreatureDamageApplication,
  computeLogisticsTarget,
  computeVehicleDamageApplication,
  evaluateDamageRollFaces,
  resolveAttackRoll,
  resolvePsychicFocus
} from "../module/helpers/combat-rules.mjs";
import { lookupPerilsOfTheWarp, lookupWarpPhenomena } from "../module/dice/warp-tables.mjs";

describe("Only War Stage 3 Combat, Damage, Psykana & Logistics Math", () => {
  it("computes attack target modifiers, ammo spent, burst hits, and burst jam thresholds (Core pp. 15-16)", () => {
    const target = computeAttackTarget({
      characteristicTotal: 40,
      attackMode: "semi",
      aim: "half",
      rangeBracket: "short",
      isTwinLinked: true,
      fatiguePenalty: -10
    });
    assert.equal(target.effectiveTarget, 70);

    const semiHit = resolveAttackRoll({
      roll: 25,
      effectiveTarget: 70,
      attackMode: "semi",
      rofSemi: 3
    });
    assert.equal(semiHit.success, true);
    assert.equal(semiHit.dos, 5);
    assert.equal(semiHit.hitCount, 3);
    assert.deepEqual(semiHit.hitLocations, ["body", "body", "rightArm"]);

    const burstJam = resolveAttackRoll({
      roll: 94,
      effectiveTarget: 70,
      attackMode: "full",
      rofFull: 6
    });
    assert.equal(burstJam.jammed, true);
    assert.equal(burstJam.success, false);

    const single94 = resolveAttackRoll({
      roll: 94,
      effectiveTarget: 95,
      attackMode: "standard"
    });
    assert.equal(single94.jammed, false);

    assert.equal(computeAmmoSpent({ attackMode: "full", rofFull: 5, isStorm: true }), 10);
  });

  it("evaluates weapon damage dice with Tearing, Proven, Primitive, DoS replacement, and Righteous Fury", () => {
    const dmg = evaluateDamageRollFaces([2, 7], {
      keepCount: 1,
      dieFaces: 10,
      flatBonus: 3,
      hitDoS: 8,
      replaceLowestWithDoS: true,
      tearing: true
    });
    assert.equal(dmg.keptDice[0].effective, 8);
    assert.equal(dmg.keptDice[0].replacedByDoS, true);
    assert.equal(dmg.totalDamage, 11);
    assert.equal(dmg.righteousFury, false);

    const rf = evaluateDamageRollFaces([10], {
      keepCount: 1,
      dieFaces: 10,
      flatBonus: 4,
      hitDoS: 2,
      replaceLowestWithDoS: true
    });
    assert.equal(rf.righteousFury, true);
    assert.equal(rf.totalDamage, 14);
  });

  it("applies creature armour, Razor Sharp, Toughness Bonus soak, and critical overflow", () => {
    const hit = computeCreatureDamageApplication({
      rawDamage: 14,
      penetration: 2,
      hitDoS: 4,
      hasRazorSharp: true,
      locationArmour: 4,
      baseTB: 3,
      currentWounds: 10,
      currentCritical: 0
    });
    assert.equal(hit.effectivePen, 4);
    assert.equal(hit.effectiveAP, 0);
    assert.equal(hit.netDamage, 11);
    assert.equal(hit.newWounds, 0);
    assert.equal(hit.overflowCritical, 1);
    assert.equal(hit.newCritical, 1);
  });

  it("applies vehicle facing armour, Lance halving, penetration, and structural integrity overflow", () => {
    const vehHit = computeVehicleDamageApplication({
      rawDamage: 28,
      penetration: 6,
      facingArmour: 20,
      currentSI: 10,
      currentCritical: 0
    });
    assert.equal(vehHit.netDamage, 14);
    assert.equal(vehHit.newSI, 0);
    assert.equal(vehHit.overflowCritical, 4);
    assert.equal(vehHit.triggersCritical, true);
  });

  it("resolves Chapter VII Focus Power (Table 7-1), 91-100 auto-fail, sustained powers, and Warp tables 7-2/7-3", () => {
    const fettered = resolvePsychicFocus({
      roll: 33,
      characteristicTotal: 45,
      basePsyRating: 4,
      sustainedCount: 1,
      psykerClass: "bound",
      mode: "fettered"
    });
    assert.equal(fettered.effectivePR, 2);
    assert.equal(fettered.effectiveTarget, 55);
    assert.equal(fettered.success, true);
    assert.equal(fettered.triggersPhenomena, false);

    const pushed = resolvePsychicFocus({
      roll: 44,
      characteristicTotal: 50,
      basePsyRating: 4,
      sustainedCount: 2,
      psykerClass: "bound",
      mode: "push",
      pushBonus: 3
    });
    assert.equal(pushed.effectivePR, 5);
    assert.equal(pushed.triggersPhenomena, true);
    assert.equal(pushed.phenomenaModifier, 20);
    assert.equal(pushed.gainsFatigue, 1);

    const autoFail = resolvePsychicFocus({
      roll: 92,
      characteristicTotal: 80,
      basePsyRating: 4,
      psykerClass: "unbound",
      mode: "unfettered"
    });
    assert.equal(autoFail.autoFailed, true);
    assert.equal(autoFail.success, false);

    assert.equal(computeAttackHitCount({ success: true, dos: 5, attackMode: "psychicBarrage", effectivePR: 4 }), 3);
    assert.equal(computeAttackHitCount({ success: true, dos: 5, attackMode: "psychicStorm", effectivePR: 4 }), 4);

    assert.equal(lookupWarpPhenomena(75).triggersPerils, true);
    assert.equal(lookupPerilsOfTheWarp(100).key, "annihilation");
  });

  it("computes Table 6-6 Craftsmanship & Favoured Weapon Logistics modifiers (Core p. 11)", () => {
    const res = computeLogisticsTarget({
      effectiveLogisticsRating: 30,
      availability: "rare",
      craftsmanship: "poor",
      isFavoured: true
    });
    assert.equal(res.availabilityMod, -10);
    assert.equal(res.craftsmanshipMod, 20);
    assert.equal(res.favouredMod, 10);
    assert.equal(res.effectiveTarget, 50);
  });
});
