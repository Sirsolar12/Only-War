import assert from "node:assert/strict";
import test from "node:test";

import {
  IMPERIAL_MEDALS,
  computeAfterActionDebrief,
  evaluateMunitorumRequisition,
  evaluateSupportRequest,
  garbleVoxTransmission,
  generateOperationalOrder,
  generateReplacementComrade,
  resolveAmmoModification,
  resolveDailyMarch,
  resolveInfirmaryCare,
  resolveNightWatchAndRest,
  resolveTrenchGamblingRound,
  shiftSocialDisposition
} from "../module/helpers/regiment-logistics.mjs";

test("Stage 10: Munitorum Requisition (Tables 6-4/6-5/6-6), Barter, Mishaps, Medals & Comrade Replacement", () => {
  // Winning front (+10), veteran (+20), Quartermaster +10 (+5), Favoured (+10), Scarce (0), 2 barter (+10) -> 20 + 55 = 75
  const req = evaluateMunitorumRequisition({
    baseLogistics: 20,
    frontConditionKey: "winning",
    timeAtFrontKey: "overYearVeteran",
    quartermasterStanding: 10,
    availability: "scarce",
    craftsmanship: "common",
    isFavouredWeapon: true,
    barterCount: 2,
    d100Roll: 25
  });
  assert.equal(req.effectiveTarget, 75);
  assert.equal(req.success, true);
  assert.ok(req.quantityIssued >= 3);

  // Failed doubles triggers Munitorum Bureaucratic Mishap!
  const mishapReq = evaluateMunitorumRequisition({
    baseLogistics: 15,
    availability: "veryRare",
    d100Roll: 77
  });
  assert.equal(mishapReq.success, false);
  assert.ok(mishapReq.mishap);

  assert.equal(Object.keys(IMPERIAL_MEDALS).length, 5);
  const rep = generateReplacementComrade({ fallenName: "Рядовой Локен", indexSeed: 3 });
  assert.equal(rep.casualtyEntry.name, "Рядовой Локен");
  assert.equal(rep.replacement.state, "healthy");
});

test("Stage 10: Trench Gambling, Daily/Forced March, Night Watch & Ratling Kitchen, Infirmary, Ammo Crafting & Social Disposition", () => {
  const gamble = resolveTrenchGamblingRound({
    playerTarget: 45,
    playerRoll: 20,
    houseTarget: 40,
    houseRoll: 65,
    stakeScrip: 15,
    usingCheatingGear: true,
    sentryAwarenessRoll: 80,
    sentryAwarenessTarget: 35
  });
  assert.equal(gamble.won, true);
  assert.equal(gamble.scripDelta, 15);

  const march = resolveDailyMarch({
    hoursMarched: 10,
    baseAgBonus: 3,
    currentRationsDays: 5,
    toughnessRoll: 80,
    toughnessTotal: 35
  });
  assert.equal(march.isForcedMarch, true);
  assert.equal(march.nextRationsDays, 4);
  assert.equal(march.fatigueInflicted, 2);

  const rest = resolveNightWatchAndRest({ sentryTarget: 45, sentryRoll: 22, hasRatlingChef: true, chefSuccess: true });
  assert.equal(rest.ambushSpotted, true);
  assert.equal(rest.fatigueRecovered, 2);
  assert.equal(rest.moraleBonus, 5);

  assert.equal(resolveInfirmaryCare({ daysRested: 2, medicaeSuccess: true, medicaeDoS: 3, intBonus: 4 }).woundsHealed, 10);
  assert.equal(resolveAmmoModification({ armourerSuccess: true, dos: 2, availableStandardClips: 4 }).convertedClips, 2);
  assert.equal(shiftSocialDisposition("neutral", 2).next, "aligned");
});

test("Stage 10: Operation Architect, Vox-Dispatch Interference, High Command Support & After-Action Debrief", () => {
  const op = generateOperationalOrder({ operationType: "sabotage", recipientRole: "techPriest", seed: 1 });
  assert.equal(op.operationType, "sabotage");
  assert.ok(op.secretDirective.includes("ОМНИССИИ"));

  const garbled = garbleVoxTransmission("Вражеская танковая колонна пересекла квадрат Бета Семь немедленно открыть огонь", 50);
  assert.ok(garbled.includes("[ПОМЕХИ ВОКС-КАНАЛА]"));

  const sup = evaluateSupportRequest({
    supportKey: "earthshakerBarrage",
    commanderStanding: 20,
    commandTarget: 45,
    hasVoxCaster: true,
    d100Roll: 30
  });
  assert.equal(sup.approved, true);
  assert.ok(sup.arrivalRounds >= 1);

  const deb = computeAfterActionDebrief({
    primaryCompleted: true,
    secondaryCompleted: true,
    secretCompleted: true,
    casualtiesCount: 1,
    vehiclesLost: 0,
    reportTone: "honest"
  });
  assert.equal(deb.xpAward, 500);
  assert.equal(deb.scripAward, 40);
  assert.equal(deb.commanderDelta, 13);
});
