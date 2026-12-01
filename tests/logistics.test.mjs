import { test } from "node:test";
import assert from "node:assert/strict";
import {
  acquiredMagazines,
  availabilityModifier,
  computeAcquisitionTest,
  computeRequisitionTest,
  lookupRandomGear,
  munitorumInfluenceSurcharge,
  requisitionResult,
  resolveAcquisition,
  resolveRequisition
} from "../module/helpers/logistics.mjs";

test("Table 6-2 availability columns", () => {
  assert.deepEqual(availabilityModifier("ubiquitous", "company"), { automatic: false, gmDecides: false, modifier: 30 });
  assert.equal(availabilityModifier("ubiquitous", "regiment").automatic, true);
  assert.equal(availabilityModifier("abundant", "several").automatic, true);
  assert.equal(availabilityModifier("abundant", "regiment").modifier, 30);
  assert.equal(availabilityModifier("common", "several").modifier, 20);
  assert.equal(availabilityModifier("scarce", "regiment").modifier, -10);
  assert.equal(availabilityModifier("veryRare", "several").modifier, -20);
  assert.equal(availabilityModifier("nearUnique", "company").modifier, -60);
  assert.equal(availabilityModifier("unique", "company").gmDecides, true);
  assert.equal(availabilityModifier("unique", "several").modifier, -50);
});

test("Core p. 158 example: plasma gun, five other regiments → Ordinary (+10)", () => {
  // −20 (very rare, several) −10 (just arrived) +30 (warzone > 5 years… a century) −10 (stalemate) +20 (nearby kit)
  const t = computeAcquisitionTest({
    rating: 10,
    availability: "veryRare",
    forceSize: "several",
    regimentTime: "under3Months",
    warzoneAge: "over5Years",
    frontSituation: "stalemate",
    inNearbyKit: true
  });
  assert.equal(t.totalModifier, 10);
  assert.equal(t.effectiveTarget, 20);
});

test("Craftsmanship (Table 6-6) and favoured weapons", () => {
  const t = computeAcquisitionTest({
    rating: 30, availability: "rare", forceSize: "several", craftsmanship: "best",
    regimentTime: "months3to6", warzoneAge: "months3to6", frontSituation: "nearlyWinning", isFavoured: true
  });
  // −10 −50 +0 +0 +10 +10
  assert.equal(t.totalModifier, -40);
  assert.equal(t.effectiveTarget, 1);
  assert.equal(computeAcquisitionTest({ rating: 10, craftsmanship: "poor", forceSize: "company", frontSituation: "respite", regimentTime: "months3to6" }).totalModifier, 50);
  const auto = resolveAcquisition({ availability: "ubiquitous", forceSize: "several" }, 99);
  assert.equal(auto.success, true);
  assert.equal(auto.rolled, false);
});

test("Magazines issued with acquired weapons and ammunition", () => {
  assert.equal(acquiredMagazines({ dos: 1 }), 1);
  assert.equal(acquiredMagazines({ dos: 3 }), 3);
  assert.equal(acquiredMagazines({ dos: 1, isAmmunition: true }), 2);
  assert.equal(acquiredMagazines({ dos: 4, isAmmunition: true }), 5);
  assert.equal(acquiredMagazines({ dos: 4, usesAmmunition: false }), 0);
});

test("Requisition test (Table 6-3) and results (Table 6-4)", () => {
  // Core p. 161 example: stalemate −10, high importance +10 → Ordinary (+10)
  const t = computeRequisitionTest({ rating: 10, frontSituation: "stalemate", missionImportance: "high" });
  assert.equal(t.totalModifier, 10);
  assert.equal(t.effectiveTarget, 20);
  assert.deepEqual(requisitionResult({ success: false, dof: 5 }).surrenderKitItem, true);
  assert.equal(requisitionResult({ success: false, dof: 3 }).randomModifier, -20);
  assert.equal(requisitionResult({ success: false, dof: 3 }).randomRolls, 3);
  assert.equal(requisitionResult({ success: false, dof: 2 }).withheld, 2);
  assert.equal(requisitionResult({ success: false, dof: 1 }).randomModifier, 0);
  assert.equal(requisitionResult({ success: true, dos: 1 }).row, "dos1");
  assert.equal(requisitionResult({ success: true, dos: 2 }).extraCopy, true);
  assert.equal(requisitionResult({ success: true, dos: 3 }).randomModifier, 10);
  assert.equal(requisitionResult({ success: true, dos: 6 }).randomModifier, 20);
});

test("Core p. 161 example: 2 DoF, Table 6-5 rolls 56 and 84 at −10", () => {
  // target 20; a roll of 35 is 2 DoF (35 − 20 = 15 → 1 + 1)
  const res = resolveRequisition({ rating: 10, frontSituation: "stalemate", missionImportance: "high" }, 35, [56, 84]);
  assert.equal(res.success, false);
  assert.equal(res.dof, 2);
  assert.equal(res.randomGear.length, 2);
  assert.match(res.randomGear[0].row.text, /батареями/);
  assert.match(res.randomGear[1].row.text, /орбитальными снимками/);
});

test("Table 6-5 edges and Munitorum Influence surcharge", () => {
  assert.match(lookupRandomGear(-15).text, /Вещмешок/);
  assert.match(lookupRandomGear(0).text, /огринов/);
  assert.match(lookupRandomGear(130).text, /чрезвычайно редкого/);
  assert.equal(munitorumInfluenceSurcharge(15), 75);
});
