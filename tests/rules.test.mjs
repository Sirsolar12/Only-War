import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  characteristicStepXpCost,
  computeCarryingCapacity,
  computeCharacteristic,
  computeNarrativeMovement,
  computeTacticalMovement,
  countMatchingAptitudes,
  cumulativeCharacteristicXp,
  cumulativeSkillXp,
  evaluateD100,
  expandHitLocations,
  forceFieldOverloadThreshold,
  orderXpCost,
  resolveJamThreshold,
  resolveVehicleHitLocation,
  reverseDigitsToLocation,
  skillRankModifier,
  talentXpCost
} from "../module/helpers/rules.mjs";

describe("Only War Core Rules Math (module/helpers/rules.mjs)", () => {
  it("computes characteristic totals, bonuses, damage, and Unnatural (X) DoS", () => {
    const ogrynStr = computeCharacteristic({ base: 52, advance: 0, modifier: 0, damage: 0 }, 2);
    assert.equal(ogrynStr.total, 52);
    assert.equal(ogrynStr.baseBonus, 5);
    assert.equal(ogrynStr.bonus, 7);
    assert.equal(ogrynStr.unnaturalDoS, 1);

    const daemonStr = computeCharacteristic({ base: 42 }, 3);
    assert.equal(daemonStr.bonus, 7);
    assert.equal(daemonStr.unnaturalDoS, 2);

    const damaged = computeCharacteristic({ base: 35, advance: 2, modifier: 0, damage: 12 }, 0);
    assert.equal(damaged.total, 33);
    assert.equal(damaged.bonus, 3);
  });

  it("matches aptitudes and computes XP tables 3-14, 3-16, 3-18, and 3-4", () => {
    const apts = new Set(["general", "bs", "finesse", "fieldcraft"]);
    assert.equal(countMatchingAptitudes(apts, "bs", "finesse"), 2);
    assert.equal(countMatchingAptitudes(apts, "ws", "offence"), 0);
    assert.equal(countMatchingAptitudes(apts, "per", "fieldcraft"), 1);

    assert.equal(characteristicStepXpCost(1, 2), 100);
    assert.equal(characteristicStepXpCost(4, 0), 2500);
    assert.equal(cumulativeCharacteristicXp(3, 2), 100 + 250 + 500);

    assert.equal(skillRankModifier(0), -20);
    assert.equal(skillRankModifier(1), 0);
    assert.equal(skillRankModifier(4), 30);
    assert.equal(cumulativeSkillXp(3, 2, 1), 200 + 300);

    // Table 3-18: rows = matching aptitudes (2/1/0), columns = tier 1/2/3
    assert.equal(talentXpCost(1, 2), 200);
    assert.equal(talentXpCost(1, 1), 300);
    assert.equal(talentXpCost(1, 0), 600);
    assert.equal(talentXpCost(2, 2), 300);
    assert.equal(talentXpCost(2, 1), 450);
    assert.equal(talentXpCost(2, 0), 900);
    assert.equal(talentXpCost(3, 2), 400);
    assert.equal(talentXpCost(3, 1), 600);
    assert.equal(talentXpCost(3, 0), 1200);

    assert.equal(orderXpCost(1, 2), 300);
    assert.equal(orderXpCost(1, 1), 450);
    assert.equal(orderXpCost(1, 0), 900);
    assert.equal(orderXpCost(2, 2), 400);
    assert.equal(orderXpCost(2, 1), 600);
    assert.equal(orderXpCost(2, 0), 1200);
    // Supplements Table 3-4 has only простой / ветеранский columns
    assert.equal(orderXpCost(3, 2), 400);
    assert.equal(orderXpCost(3, 0), 1200);
  });

  it("computes tactical & narrative movement (Tables 1-4, 1-5, 5-6) and Carrying Capacity (Table 1-7)", () => {
    const bruteMove = computeTacticalMovement(3, { size: 5 });
    assert.deepEqual(bruteMove, { effectiveAgB: 4, half: 4, full: 8, charge: 12, run: 24 });

    const zeroMove = computeTacticalMovement(0, { size: 4 });
    assert.deepEqual(zeroMove, { effectiveAgB: 0, half: 0.5, full: 1, charge: 2, run: 3 });

    const mountMove = computeTacticalMovement(4, { size: 5, isQuadruped: true });
    assert.equal(mountMove.effectiveAgB, 10);
    assert.equal(mountMove.run, 60);

    assert.deepEqual(computeNarrativeMovement(3), { minute: 72, hour: 4, day: 40 });
    assert.deepEqual(computeNarrativeMovement(10), { minute: 240, hour: 14, day: 140 });
    assert.deepEqual(computeCarryingCapacity(6), { carry: 36, lift: 72, push: 144 });
    assert.deepEqual(computeCarryingCapacity(8), { carry: 56, lift: 112, push: 224 });
    assert.deepEqual(computeCarryingCapacity(9), { carry: 67, lift: 134, push: 268 });
    assert.deepEqual(computeCarryingCapacity(10), { carry: 78, lift: 156, push: 312 });
    assert.deepEqual(computeCarryingCapacity(12), { carry: 112, lift: 224, push: 448 });
    assert.deepEqual(computeCarryingCapacity(14), { carry: 337, lift: 674, push: 1348 });
  });

  it("evaluates d100 DoS/DoF (Core p. 2 example: BS 55, roll 12 -> 5 DoS)", () => {
    const darius = evaluateD100(12, 55);
    assert.equal(darius.success, true);
    assert.equal(darius.dos, 5);
    assert.equal(darius.dof, 0);
    assert.equal(darius.isDouble, false);

    const exact = evaluateD100(44, 44);
    assert.equal(exact.success, true);
    assert.equal(exact.dos, 1);
    assert.equal(exact.isDouble, true);

    const fail = evaluateD100(63, 40);
    assert.equal(fail.success, false);
    assert.equal(fail.dof, 3);

    const jammed = evaluateD100(96, 98, { jamThreshold: 96 });
    assert.equal(jammed.success, false);
    assert.equal(jammed.jammed, true);
  });

  it("reverses hit location digits (Table 8-3), expands multiple hits (Table 8-2), and resolves vehicle hits", () => {
    assert.deepEqual(reverseDigitsToLocation(14), { reversed: 41, location: "body", group: "body" });
    assert.deepEqual(reverseDigitsToLocation(70), { reversed: 7, location: "head", group: "head" });
    assert.deepEqual(reverseDigitsToLocation(100), { reversed: 100, location: "leftLeg", group: "leg" });

    assert.deepEqual(
      expandHitLocations("leftArm", 4),
      ["leftArm", "leftArm", "body", "head"]
    );

    assert.equal(resolveVehicleHitLocation(15), "motiveSystems");
    assert.equal(resolveVehicleHitLocation(45), "hull");
    assert.equal(resolveVehicleHitLocation(75), "weapon");
    assert.equal(resolveVehicleHitLocation(90), "turret");
  });

  it("computes weapon jam thresholds and force field overload thresholds", () => {
    assert.equal(resolveJamThreshold({}), 96);
    assert.equal(resolveJamThreshold({ suppressingFire: true }), 94);
    assert.equal(resolveJamThreshold({ reliable: true }), 100);
    assert.equal(resolveJamThreshold({ unreliable: true }), 91);
    assert.equal(resolveJamThreshold({ reliable: true, lasMode: "overload" }), 91);
    assert.equal(resolveJamThreshold({ spray: true }), null);
    assert.equal(resolveJamThreshold({ bestCraftsmanship: true }), null);

    assert.equal(forceFieldOverloadThreshold("poor"), 15);
    assert.equal(forceFieldOverloadThreshold("common"), 10);
    assert.equal(forceFieldOverloadThreshold("good"), 5);
    assert.equal(forceFieldOverloadThreshold("best"), 1);
  });
});
