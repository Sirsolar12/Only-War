import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { installFoundryMock } from "./foundry-mock.mjs";

const { hookCallbacks } = installFoundryMock();
await import("../only-war.mjs");
for (const cb of hookCallbacks.get("init") ?? []) cb();

const {
  TALENT_REGISTRY,
  TALENT_TRIGGERS,
  classifyTalentSlug,
  computePassiveSurvivabilityModifiers,
  computePassiveTalentAttackModifiers,
  computePassiveTalentDamageModifiers,
  evaluateWeaponProficiency
} = await import("../module/helpers/talent-automation.mjs");

test("All 225 Compendium Talents are explicitly registered in TALENT_REGISTRY (0 unmapped fallbacks)", () => {
  const dir = path.resolve("packs/_source/talents");
  const files = fs.readdirSync(dir).filter(f => f.endsWith(".json"));
  assert.equal(files.length, 225);
  assert.equal(Object.keys(TALENT_REGISTRY).length, 225);

  for (const file of files) {
    const doc = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
    const info = classifyTalentSlug(doc.system.slug);
    assert.equal(info.isRegistered, true, `Talent ${doc.system.slug} (${doc.name}) is missing from TALENT_REGISTRY`);
  }
});

test("Derived Sheet Talents: Sound Constitution, Armour-Monger, Flesh is Weak, Combat Sense, Tireless & Preternatural Speed", () => {
  const actor = new CONFIG.Actor.documentClass({
    name: "Ветеран-Технодесантник",
    type: "character",
    system: {
      characteristics: {
        ag: { base: 30, advance: 0, modifier: 0 },
        per: { base: 50, advance: 0, modifier: 0 },
        t: { base: 40, advance: 0, modifier: 0 }
      },
      wounds: { value: 12, max: 12, critical: 0 },
      fatigue: { value: 2, bonus: 0 }
    },
    items: [
      { name: "Крепкое телосложение", type: "talent", system: { slug: "sound-constitution", rank: 3 } },
      { name: "Бронник", type: "talent", system: { slug: "armour-monger", rank: 1 } },
      { name: "Плоть слаба", type: "talent", system: { slug: "h-the-flesh-is-weak", rank: 1 } },
      { name: "Боевое чутьё", type: "talent", system: { slug: "combat-sense", rank: 1 } },
      { name: "Неутомимый", type: "talent", system: { slug: "h-tireless", rank: 1 } },
      { name: "Запредельная скорость", type: "talent", system: { slug: "preternatural-speed", rank: 1 } },
      { name: "Флак-куртка", type: "armour", system: { equipped: true, locations: { body: 4, head: 0, rightArm: 4, leftArm: 4, rightLeg: 4, leftLeg: 4 } } },
      { name: "Био-рука", type: "cybernetic", system: { installed: true, location: "rightArm" } },
      { name: "Био-нога", type: "cybernetic", system: { installed: true, location: "rightLeg" } },
      { name: "Био-сердце", type: "cybernetic", system: { installed: true, location: "internal" } },
      { name: "Био-глаз", type: "cybernetic", system: { installed: true, location: "head" } }
    ]
  });

  // Sound Constitution (+3 max wounds -> 15)
  assert.equal(actor.system.wounds.max, 15);
  // Armour-Monger (+2 AP on worn Flak Body: 4 + 2 = 6)
  assert.equal(actor.system.armour.body.worn, 6);
  // Flesh is Weak (4 bionics -> Machine(2) on uncovered Head)
  assert.equal(actor.system.armour.head.machine, 2);
  assert.equal(actor.system.armour.head.armorPoints, 2);
  // Combat Sense (PerB 5 > AgB 3)
  assert.equal(actor.system.initiative.totalBonus, 5);
  // Tireless (2 Fatigue <= max 4 -> testPenalty = 0)
  assert.equal(actor.system.fatigue.testPenalty, 0);
  // Preternatural Speed (AgB 3 -> Charge = 3*3*2 = 18 m)
  assert.equal(actor.system.movement.charge, 18);
});

test("Skill, Weapon Proficiency, Mastery, Fire-Proof, Deflect Shot & Triggered Talent Mechanics", async () => {
  const actor = new CONFIG.Actor.documentClass({
    name: " Гвардеец-Специалист",
    type: "character",
    system: {
      characteristics: {
        ws: { base: 40 },
        bs: { base: 45 },
        ag: { base: 40 },
        int: { base: 40 },
        t: { base: 40 },
        wp: { base: 40 }
      },
      wounds: { value: 10, max: 14, critical: 0 }
    },
    items: [
      { name: "Универсальный солдат", type: "talent", system: { slug: "weapons-master" } },
      { name: "Меткий выстрел", type: "talent", system: { slug: "deadeye-shot" } },
      { name: "Снайпер", type: "talent", system: { slug: "deadeye-sniper" } },
      { name: "Знаток цепного оружия", type: "talent", system: { slug: "h-chain-weapon-expertise" } },
      { name: "Священное пламя", type: "talent", system: { slug: "h-holy-promethium" } },
      { name: "Несгораемый", type: "talent", system: { slug: "b-fire-proof" } },
      { name: "Отразить стрелу", type: "talent", system: { slug: "deflect-shot" } },
      { name: "Это просто царапина", type: "talent", system: { slug: "true-grit" } },
      { name: "Каменная стена", type: "talent", system: { slug: "iron-faith" } },
      { name: "Вложенные знания", type: "talent", system: { slug: "infused-knowledge" } },
      { name: "Ас", type: "talent", system: { slug: "hotshot-pilot" } },
      { name: "Полиглот", type: "talent", system: { slug: "polyglot" } },
      { name: "Мастер-хирургеон", type: "talent", system: { slug: "master-chirurgeon" } },
      { name: "Ритуал освобождения", type: "talent", system: { slug: "technical-knock" } },
      { name: "Цепной меч", type: "weapon", system: { weaponClass: "melee", weaponGroup: "chain", equipped: true } },
      { name: "Заклинивший болтер", type: "weapon", system: { weaponClass: "basic", weaponGroup: "bolt", jammed: true } }
    ]
  });

  // Weapons Master reduces untrained Bolt penalty from -20 to -10
  const bolter = actor.items.find(i => i.system.weaponGroup === "bolt");
  const prof = evaluateWeaponProficiency(actor, bolter);
  assert.equal(prof.untrainedPenalty, -10);

  // Deadeye Shot + Deadeye Sniper completely negate (-20 -> +20) Called Shot penalty
  const atk = computePassiveTalentAttackModifiers(actor, bolter, { attackMode: "calledShot", isMelee: false });
  assert.equal(atk.calledShotBonus, 20);

  // Chain Weapon Expertise (+1 extra Tearing die) & Holy Promethium (RF on 9)
  const chainsword = actor.items.find(i => i.system.weaponGroup === "chain");
  const chainDmg = computePassiveTalentDamageModifiers(actor, chainsword, { isMelee: true });
  assert.equal(chainDmg.extraTearingDice, 1);
  const flamerDmg = computePassiveTalentDamageModifiers(actor, { system: { weaponGroup: "flame" } }, { isMelee: false });
  assert.equal(flamerDmg.vengefulOverride, 9);

  // Survivability: Fire-Proof, Deflect Shot (+WSB = +4 AP), True Grit (-4) + Iron Faith (-2) on Crit 9 -> 3
  const surv = computePassiveSurvivabilityModifiers(actor, {
    incomingCritical: 9,
    damageType: "flame",
    isPrimitiveOrThrownRanged: true
  });
  assert.equal(surv.immuneToFire, true);
  assert.equal(surv.deflectShotApBonus, 4);
  assert.equal(surv.reducedCritical, 3);

  // Skill talents: Infused Knowledge (+0 instead of -20), Hotshot Pilot (+0), Polyglot (-10), Master Chirurgeon (+10)
  assert.equal(actor.getSkillTarget("scholasticLore").target, 40);
  assert.equal(actor.getSkillTarget("operate").target, 40);
  assert.equal(actor.getSkillTarget("linguistics").target, 30);
  assert.equal(actor.getSkillTarget("medicae").target, 30); // untrained -20 + Master Chirurgeon +10 = -10 -> 30

  // Triggered Technical Knock unjams jammed weapon; All 41 TALENT_TRIGGERS exist
  assert.equal(Object.keys(TALENT_TRIGGERS).length, 41);
  await actor.triggerTalentAction("technical-knock");
  assert.equal(bolter.system.jammed, false);
});
