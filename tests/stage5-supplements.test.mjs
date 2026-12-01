import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { installFoundryMock } from "./foundry-mock.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

installFoundryMock();

function readPackDocs(packName) {
  const dir = path.join(ROOT, "packs", "_source", packName);
  return fs
    .readdirSync(dir)
    .filter(f => f.endsWith(".json"))
    .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}

describe("Stage 5 (v0.5.0): Hammer of the Emperor & Shield of Humanity Supplements", () => {
  let wizardLogic;

  before(async () => {
    wizardLogic = await import("../module/helpers/wizard-logic.mjs");
  });

  it("includes all 66 Stage 5 Regiment Options with exact wounds modifiers and drawback kit penalties", () => {
    const options = readPackDocs("regiment-options");
    const hammerOpts = options.filter(d => d.system.source.book === "hammer");
    const shieldOpts = options.filter(d => d.system.source.book === "shield");
    assert.equal(hammerOpts.length + shieldOpts.length, 66);

    const ogrynWorld = shieldOpts.find(d => d.system.slug === "ogryn-world");
    assert.ok(ogrynWorld);
    assert.equal(ogrynWorld.system.woundsModifier, 15);

    const ratlingWorld = shieldOpts.find(d => d.system.slug === "ratling-world");
    assert.ok(ratlingWorld);
    assert.equal(ratlingWorld.system.woundsModifier, -3);

    const poorlySupplied = hammerOpts.find(d => d.system.slug === "poorly-provisioned");
    assert.ok(poorlySupplied);
    assert.equal(poorlySupplied.system.cost, -4);
    assert.equal(poorlySupplied.system.kitPointsBonus, -10);

    const evalRes = wizardLogic.evaluateRegimentBuild({
      selectedOptions: [ogrynWorld, poorlySupplied],
      convertRemainingToKit: false
    });
    assert.equal(evalRes.drawbackBonus, 4);
    assert.equal(evalRes.kitPointsBonusFromOptions, -10);
    assert.equal(evalRes.totalKitBudget, 20);
    assert.equal(evalRes.woundsModifier, 15);
  });

  it("includes all 22 Advanced Specialties (9 Hammer + 13 Shield) and resolves compatibility & compound grants", () => {
    const specs = readPackDocs("specialties");
    const advSpecs = specs.filter(
      d => d.system.tier === "advanced" && ["hammer", "shield"].includes(d.system.source.book)
    );
    assert.equal(advSpecs.length, 22);
    assert.equal(advSpecs.filter(d => d.system.source.book === "hammer").length, 9);
    assert.equal(advSpecs.filter(d => d.system.source.book === "shield").length, 13);

    const brawler = advSpecs.find(d => d.system.slug === "adv-brawler");
    const crimsonExemplar = advSpecs.find(d => d.system.slug === "adv-crimson-exemplar");
    const boneEad = advSpecs.find(d => d.system.slug === "adv-bone-ead");
    const fixer = advSpecs.find(d => d.system.slug === "adv-fixer");
    const prelate = advSpecs.find(d => d.system.slug === "adv-prelate-at-arms");
    const coreMedic = specs.find(d => d.system.slug === "medic");

    // Guardsman ("Оружейник") can transition into Hammer Advanced Specialties or lateral Core Specialties, NOT Shield Support Advanced
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(brawler, "Оружейник"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(coreMedic, "Оружейник"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(crimsonExemplar, "Оружейник"), false);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(boneEad, "Оружейник"), false);

    // Support Specialists match only their exact Shield Advanced Specialty branch
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(crimsonExemplar, "Техножрец-Машиновед"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(brawler, "Техножрец-Машиновед"), false);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(boneEad, "Огрин"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(fixer, "Ратлинг"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(prelate, "Священник Министорума"), true);

    // Even after entering an Advanced Specialty at 2,500 XP, root specialty lineage works at 5,000 XP
    const architectus = advSpecs.find(d => d.system.slug === "adv-architectus-magna");
    assert.equal(
      wizardLogic.isSpecialtyCompatibleWithActor(architectus, "Багряный идеал", "Техножрец-Машиновед"),
      true
    );

    // Compound choiceGroup splitting ("Амбидекстрия и Уличный боец")
    assert.deepEqual(
      wizardLogic.splitCompoundGrantString("Амбидекстрия и Уличный боец"),
      ["Амбидекстрия", "Уличный боец"]
    );
  });

  it("computes 2,500 XP Specialty Milestones and preserves historical spent XP across Aptitude changes", () => {
    const m0 = wizardLogic.computeSpecialtyMilestones(2450, []);
    assert.equal(m0.hasPendingMilestone, false);
    assert.equal(m0.nextMilestoneAt, 2500);

    const m1 = wizardLogic.computeSpecialtyMilestones(2600, []);
    assert.equal(m1.hasPendingMilestone, true);
    assert.equal(m1.currentMilestone, 2500);
    assert.deepEqual(m1.pendingThresholds, [2500]);

    const m2 = wizardLogic.computeSpecialtyMilestones(5200, [2500]);
    assert.equal(m2.hasPendingMilestone, true);
    assert.equal(m2.currentMilestone, 5000);
    assert.equal(m2.nextMilestoneAt, 7500);

    // Suppose a character spent 2,100 XP before transitioning, and after changing aptitudes
    // dynamic recalculation would compute 2,750 XP with old manualAdjustment = 0:
    const newAdj = wizardLogic.computeSpentXpPreservationAdjustment({
      currentManualAdjustment: 0,
      spentBefore: 2100,
      recalculatedSpentWithOldAdjustment: 2750,
      transitionCost: 0
    });
    assert.equal(newAdj, -650);
    assert.equal(2750 + newAdj, 2100);
  });

  it("includes all 89 Stage 5 Talents, 101 Stage 5 Orders/Directives, 23 Shield Vehicles, 10 Mounts, 8 Servitors, and 1d5 Gear Flaws Table", () => {
    const talents = readPackDocs("talents");
    const s5Talents = talents.filter(t => t.system.source.book === "hammer" || t.system.source.book === "shield");
    assert.equal(s5Talents.length, 89);

    const orders = readPackDocs("orders");
    const s5Orders = orders.filter(o => o.system.source.book === "hammer" || o.system.source.book === "shield");
    assert.equal(s5Orders.length, 101);
    const servitorDirectives = s5Orders.filter(o => o.system.orderType === "servitorDirective");
    assert.ok(servitorDirectives.length >= 12);

    // Aptitude-based vs fixed-cost order pricing in computeAdvanceCandidateCost
    const aptSet = new Set(["general", "fel", "leadership"]);
    const veteranOrderCost = wizardLogic.computeAdvanceCandidateCost(aptSet, {
      kind: "order",
      tier: 2,
      xpCost: 0,
      aptitude1: "fel",
      aptitude2: "leadership"
    });
    assert.deepEqual(veteranOrderCost, { matches: 2, cost: 400 });

    const fixedAdvanceCost = wizardLogic.computeAdvanceCandidateCost(aptSet, {
      kind: "order",
      tier: 0,
      xpCost: 500,
      aptitude1: "ws",
      aptitude2: "offence"
    });
    assert.deepEqual(fixedAdvanceCost, { matches: 0, cost: 500 });

    const actors = readPackDocs("bestiary-vehicles");
    const shieldVehicles = actors.filter(a => a.type === "vehicle" && a.system.source.book === "shield");
    assert.equal(shieldVehicles.length, 23);
    const mounts = actors.filter(a => a.type === "npc" && a.system.classification === "mount");
    assert.equal(mounts.length, 10);
    const servitors = actors.filter(a => a.type === "npc" && a.name.toLowerCase().includes("сервитор"));
    assert.ok(servitors.length >= 8);

    const tables = readPackDocs("tables");
    const gearFlaws = tables.find(t => t.flags?.["only-war"]?.rulebookTable === "model-gear-flaws");
    assert.equal(gearFlaws.name, "Таблица 3-23 «Недостатки разных моделей снаряжения» (Молот Императора)");
    assert.ok(gearFlaws);
    assert.equal(gearFlaws.formula, "1d5");
    assert.equal(gearFlaws.results.length, 5);
  });
});
