import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import {
  computeDropRucksackRelief,
  detectBestToolBonusForSkill,
  getUnderbarrelAttachments,
  resolveChemDose,
  resolveGadgetEffect,
  validateWeaponUpgradeAttachment
} from "../module/helpers/inventory-automation.mjs";
import {
  buildSustainedPowerEffect,
  computeForceWeaponBonuses,
  computeIllusionModifier,
  computeOpposedPsychicDefense,
  computePsychometryModifier,
  computeScourgeOfGodParams,
  evaluatePrExpression,
  resolveForceWeaponChannel,
  resolvePsychicAttackHits,
  resolveWarpPhenomenaMitigation
} from "../module/helpers/psykana-automation.mjs";
import {
  classifyTalentSlug,
  computePassiveSurvivabilityModifiers,
  computePassiveTalentAttackModifiers,
  computePassiveTalentDamageModifiers,
  isActorTrainedWithWeapon
} from "../module/helpers/talent-automation.mjs";
import {
  SPECIALTY_ABILITIES,
  buildCompanionActorData,
  buildOrderEffectChanges,
  checkCompanionCohesion,
  computeCohesionAndCommandRadii,
  evaluateCreatureTraitProfile,
  evaluateOgrynClaustrophobia,
  evaluateWarpInstabilityCheck
} from "../module/helpers/trait-order-automation.mjs";

const ROOT = process.cwd();

test("Stage 8: TalentAutomationEngine classifies all 225 compendium talents & computes passive/triggered/contextual bonuses", () => {
  const dir = path.join(ROOT, "packs", "_source", "talents");
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
  assert.equal(files.length, 225);

  const modes = { passive: 0, triggered: 0, contextual: 0 };
  for (const f of files) {
    const doc = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const info = classifyTalentSlug(doc.system.slug);
    assert.ok(info.ruleKey, `Missing ruleKey for talent ${doc.name}`);
    modes[info.mode] += 1;
  }
  assert.ok(modes.passive >= 150);
  assert.ok(modes.triggered >= 20);
  assert.ok(modes.contextual >= 10);

  const mockActor = {
    type: "character",
    system: {
      characteristics: { ws: { bonus: 4 }, bs: { bonus: 5 }, s: { bonus: 4 }, t: { bonus: 4 } }
    },
    items: [
      { type: "talent", system: { slug: "weapon-training-plasma", rank: 1 } },
      { type: "talent", system: { slug: "h-plasma-weapon-expertise", rank: 1 } },
      { type: "talent", system: { slug: "h-plasma-weapon-mastery", rank: 1 } },
      { type: "talent", system: { slug: "marksman", rank: 1 } },
      { type: "talent", system: { slug: "bulging-biceps", rank: 1 } },
      { type: "talent", system: { slug: "mighty-shot", rank: 1 } },
      { type: "talent", system: { slug: "h-tank-hunter", rank: 1 } },
      { type: "talent", system: { slug: "true-grit", rank: 1 } },
      { type: "talent", system: { slug: "sound-constitution", rank: 3 } }
    ],
    hasTalent(slug) {
      return this.items.some(i => i.system.slug === slug);
    }
  };
  const plasmaGun = { system: { weaponClass: "basic", weaponGroup: "plasma", effectiveQualities: {} } };
  assert.equal(isActorTrainedWithWeapon(mockActor, plasmaGun), true);

  const atk = computePassiveTalentAttackModifiers(mockActor, plasmaGun, { rangeBracket: "extreme", isMelee: false });
  assert.equal(atk.untrainedPenalty, 0);
  assert.equal(atk.hitModifier, 10); // Expertise (+5) + Mastery (+5)
  assert.equal(atk.ignoresLongExtremeRange, true);
  assert.equal(atk.autoBraced, true);

  const dmg = computePassiveTalentDamageModifiers(mockActor, plasmaGun, {
    isMelee: false,
    targetActor: { type: "vehicle" },
    eyeOfVengeanceActive: true,
    hitDoS: 3
  });
  // Mighty Shot ceil(5/2)=3 + Mastery 2 + Eye of Vengeance 3 = 8
  assert.equal(dmg.flatDamageBonus, 8);
  // Tank Hunter 5 + Eye of Vengeance 3 = 8
  assert.equal(dmg.penBonus, 8);

  const surv = computePassiveSurvivabilityModifiers(mockActor, { incomingCritical: 6 });
  assert.equal(surv.soundConstitutionWounds, 3);
  assert.equal(surv.reducedCritical, 2); // 6 - TB(4) = 2
});

test("Stage 8: TraitAutomationEngine (83 traits), OrderAutomationEngine (166 orders), Specialties & Live Companions", () => {
  const traitDir = path.join(ROOT, "packs", "_source", "traits");
  assert.equal(fs.readdirSync(traitDir).filter(f => f.endsWith(".json")).length, 83);

  const orderDir = path.join(ROOT, "packs", "_source", "orders");
  const orderFiles = fs.readdirSync(orderDir).filter(f => f.endsWith(".json"));
  assert.equal(orderFiles.length, 166);

  for (const f of orderFiles) {
    const ord = JSON.parse(fs.readFileSync(path.join(orderDir, f), "utf8"));
    const changes = buildOrderEffectChanges(ord);
    assert.ok(Array.isArray(changes) && changes.length >= 1);
  }

  const daemon = {
    items: [
      { type: "trait", system: { slug: "warp-instability", rating: 0 } },
      { type: "trait", system: { slug: "brutal-charge", rating: 4 } }
    ]
  };
  const prof = evaluateCreatureTraitProfile(daemon);
  assert.equal(prof.hasWarpInstability, true);
  assert.equal(prof.brutalChargeBonus, 4);

  const banish = evaluateWarpInstabilityCheck({ wpRoll: 85, wpTotal: 35, currentWounds: 5 });
  assert.equal(banish.passed, false);
  assert.equal(banish.banished, true);

  assert.equal(evaluateOgrynClaustrophobia({ wpRoll: 60, wpTotal: 30, hasLittleUnBossNearby: false }).refusesToEnter, true);

  const radii = computeCohesionAndCommandRadii({
    system: { characteristics: { fel: { bonus: 4 } } },
    items: [{ name: "Вокс-передатчик", type: "gear", system: { equipped: true } }]
  });
  assert.equal(radii.cohesionMeters, 10);
  assert.equal(radii.commandMeters, 80);

  assert.ok(Object.keys(SPECIALTY_ABILITIES).length >= 35);
  assert.equal(checkCompanionCohesion({ distanceMeters: 8, comradeState: "healthy" }).inCohesion, true);
  const compData = buildCompanionActorData({ companionType: "servitor", name: "Боевой сервитор 77" });
  assert.equal(compData.type, "npc");
  assert.equal(compData.system.wounds.max, 14);
});

test("Stage 8: InventoryAutomationEngine (384 items) — Auto-Tools, Chems, Drop Rucksack, Upgrades & Gadgets", () => {
  const armDir = path.join(ROOT, "packs", "_source", "armoury");
  assert.equal(fs.readdirSync(armDir).filter(f => f.endsWith(".json")).length, 384);

  const medicActor = {
    items: [
      { id: "1", name: "Улучшенный меднабор", type: "gear", system: { equipped: true, stowed: false, craftsmanship: "good" } },
      { id: "2", name: "Спальный мешок", type: "gear", system: { stowed: true, quantity: 1, weight: 4 } },
      { id: "3", name: "Сухой паёк", type: "gear", system: { stowed: true, quantity: 5, weight: 0.5 } }
    ]
  };
  const tool = detectBestToolBonusForSkill(medicActor, "medicae");
  assert.equal(tool.toolBonus, 25); // +20 base + 5 good craftsmanship

  const relief = computeDropRucksackRelief(medicActor.items);
  assert.equal(relief.droppedCount, 2);
  assert.equal(relief.relievedWeightKg, 6.5);

  const slaught = resolveChemDose({ name: "Бойня (Slaught)" }, { toughnessRoll: 85, actorToughness: 35, sideEffectD10: 9 });
  assert.equal(slaught.isChem, true);
  assert.equal(slaught.sideEffect.key, "neuralShock");

  const wpn = { id: "w1", name: "Лазган М36", type: "weapon", system: { upgrades: ["u1", "u2"] } };
  const actorWithMods = {
    items: new Map([
      ["u1", { id: "u1", name: "Экстерминатор", type: "modification", system: { slug: "exterminator", slot: "underbarrel" } }],
      ["u2", { id: "u2", name: "Цепной штык", type: "modification", system: { slug: "melee-attachment-chain", slot: "barrel" } }]
    ])
  };
  const under = getUnderbarrelAttachments(wpn, actorWithMods);
  assert.equal(under.length, 2);
  assert.equal(validateWeaponUpgradeAttachment(wpn, { id: "u3", type: "modification", system: { slot: "underbarrel" } }, [...actorWithMods.items.values()]).allowed, false);
  assert.equal(resolveGadgetEffect({ name: "Светосфера" }).gadgetType, "tokenLight");
});

test("Stage 8: PsykanaAutomationEngine (59 powers) — @pr, Barrage/Storm, Opposed Defense, Sustained, Force Weapons & Tables 2-1..2-4", () => {
  const psyDir = path.join(ROOT, "packs", "_source", "psychic-powers");
  assert.equal(fs.readdirSync(psyDir).filter(f => f.endsWith(".json")).length, 59);

  assert.equal(evaluatePrExpression("20 * @pr", 4), 80);
  assert.equal(resolvePsychicAttackHits({ castMode: "storm", success: true, dos: 5, effectivePR: 3 }).hitCount, 3);

  const def = computeOpposedPsychicDefense({
    defender: {
      system: { psy: { rating: 3 } },
      hasTalent: slug => slug === "bastion-of-iron-will" || slug === "resistance"
    },
    baseCharacteristicTotal: 40
  });
  assert.equal(def.effectiveTarget, 65); // 40 + 10 (Resistance) + 15 (Bastion 5*3)

  const sust = buildSustainedPowerEffect({ id: "p1", name: "Предвидение", system: { slug: "prescience" } }, 3);
  assert.equal(sust.system.changes[0].value, 12);

  const fw = computeForceWeaponBonuses({ psyRating: 4, hasForceQuality: true });
  assert.equal(fw.damageBonus, 4);
  assert.equal(fw.penBonus, 4);

  const ch = resolveForceWeaponChannel({ psykerRoll: 15, psykerWP: 55, psykerWPB: 5, targetRoll: 70, targetWP: 35, targetWPB: 3, d10Results: [8, 7, 6, 5, 9] });
  assert.equal(ch.channeled, true);
  assert.ok(ch.extraUnsoakedWounds >= 20);

  assert.equal(computePsychometryModifier({ timeKey: "hours", emotionKey: "massacreOrWarp" }), 40);
  assert.equal(computeIllusionModifier({ scaleMeters: 5, movingAndSpeaking: true, affectsMultipleSenses: true }), -30);
  assert.equal(computeScourgeOfGodParams({ effectivePR: 4, extraPush: 2 }).radiusMeters, 12);

  const warpMit = resolveWarpPhenomenaMitigation({ roll1: 88, roll2: 24, baseModifier: 20, hasFavouredByTheWarp: true });
  assert.equal(warpMit.chosenRoll, 24);
  assert.equal(warpMit.finalTotal, 44); // 24 + 20; «Благосклонность Варпа» picks a result, it never lowers it
  assert.equal(resolveWarpPhenomenaMitigation({ roll1: 70, baseModifier: 10 }).finalTotal, 80);
  assert.equal(resolveWarpPhenomenaMitigation({ roll1: 70, useWarpLock: true }).negatedByWarpLock, true);
});
