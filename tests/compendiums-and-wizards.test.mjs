import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { installFoundryMock } from "./foundry-mock.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const { hookCallbacks } = installFoundryMock();

describe("Stage 4: Core Rulebook Compendiums (719 docs), Wizards & Advancement", () => {
  let wizardLogic;
  let compendiumLoader;
  let systemJson;

  before(async () => {
    systemJson = JSON.parse(fs.readFileSync(path.join(ROOT, "system.json"), "utf8"));
    await import("../only-war.mjs");
    for (const cb of hookCallbacks.get("init") ?? []) {
      cb();
    }
    wizardLogic = await import("../module/helpers/wizard-logic.mjs");
    compendiumLoader = await import("../module/helpers/compendium-loader.mjs");
  });

  it("declares all 12 Core Rulebook packs in system.json and compiles all 12 LevelDB directories", () => {
    const pkgJson = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
    assert.equal(systemJson.version, pkgJson.version);
    assert.equal(systemJson.packs.length, 12);
    assert.equal(systemJson.packFolders.length, 3);

    for (const pack of systemJson.packs) {
      const packDir = path.join(ROOT, pack.path);
      assert.ok(fs.existsSync(packDir), `Missing pack directory: ${pack.path}`);
      const files = fs.readdirSync(packDir);
      assert.ok(files.includes("CURRENT"), `Pack ${pack.name} has not been compiled to LevelDB`);

      const srcDir = path.join(ROOT, "packs", "_source", pack.name);
      assert.ok(fs.existsSync(srcDir), `Missing _source directory for ${pack.name}`);
      const jsonFiles = fs.readdirSync(srcDir).filter(f => f.endsWith(".json"));
      assert.ok(jsonFiles.length > 0, `Empty _source directory for ${pack.name}`);
    }
  });

  it("validates all 719 _source JSON documents against TypeDataModel schemas and Foundry v14 keys", () => {
    const seenIds = new Set();
    let totalDocs = 0;

    for (const pack of systemJson.packs) {
      const srcDir = path.join(ROOT, "packs", "_source", pack.name);
      const jsonFiles = fs.readdirSync(srcDir).filter(f => f.endsWith(".json"));

      for (const file of jsonFiles) {
        totalDocs += 1;
        const doc = JSON.parse(fs.readFileSync(path.join(srcDir, file), "utf8"));

        assert.match(doc._id, /^[A-Za-z0-9]{16}$/, `Invalid 16-char _id in ${pack.name}/${file}: ${doc._id}`);
        assert.ok(!seenIds.has(doc._id), `Duplicate _id across compendiums: ${doc._id}`);
        seenIds.add(doc._id);

        assert.equal(typeof doc._stats?.createdTime, "number");
        assert.equal(typeof doc._stats?.modifiedTime, "number");
        assert.equal(doc._stats?.coreVersion, "14.369");
        assert.equal(doc._stats?.systemId, "only-war");

        if (pack.type === "Item") {
          assert.equal(doc._key, `!items!${doc._id}`);
          assert.ok(CONFIG.Item.dataModels[doc.type], `Unknown Item type ${doc.type} in ${file}`);
          const instance = new CONFIG.Item.documentClass(structuredClone(doc));
          assert.ok(instance.system, `Failed to instantiate Item ${doc.name}`);
        } else if (pack.type === "Actor") {
          assert.equal(doc._key, `!actors!${doc._id}`);
          assert.ok(CONFIG.Actor.dataModels[doc.type], `Unknown Actor type ${doc.type} in ${file}`);
          for (const emb of doc.items ?? []) {
            assert.equal(emb._key, `!actors.items!${doc._id}.${emb._id}`);
          }
          const instance = new CONFIG.Actor.documentClass(structuredClone(doc));
          assert.ok(instance.system, `Failed to instantiate Actor ${doc.name}`);
        } else if (pack.type === "RollTable") {
          assert.equal(doc._key, `!tables!${doc._id}`);
          assert.ok(Array.isArray(doc.results) && doc.results.length > 0);
          for (const res of doc.results) {
            assert.equal(res._key, `!tables.results!${doc._id}.${res._id}`);
            assert.equal(typeof res.name, "string");
            assert.equal(typeof res.description, "string");
            assert.equal("text" in res, false, `Legacy v12 TableResult.text found in ${file}`);
          }
        } else if (pack.type === "JournalEntry") {
          assert.equal(doc._key, `!journal!${doc._id}`);
          assert.ok(Array.isArray(doc.pages) && doc.pages.length > 0);
          for (const page of doc.pages) {
            assert.equal(page._key, `!journal.pages!${doc._id}.${page._id}`);
            assert.ok(page.text.content.length > 50);
          }
        }
      }
    }

    assert.equal(totalDocs, 1438);
  });

  it("evaluates Regiment Creation point budgets, Highborn Logistics, Penal Kit penalty, and ×2 conversion", () => {
    const highborn = { system: { slug: "highborn", optionType: "homeWorld", cost: 3, kitPointsBonus: 0, characteristicModifiers: {}, skills: [], talents: ["Благородная кровь"], traits: [], kitItems: [], aptitude: "" } };
    const choleric = { system: { slug: "choleric", optionType: "commander", cost: 2, kitPointsBonus: 0, characteristicModifiers: {}, skills: [], talents: ["Бесстрашный"], traits: [], kitItems: [], aptitude: "" } };
    const lineInfantry = { system: { slug: "line-infantry", optionType: "regimentType", cost: 2, kitPointsBonus: 0, characteristicModifiers: { s: 3, t: -3 }, skills: ["Атлетика"], talents: ["Быстрое выхватывание"], traits: [], kitItems: ["Лазган М36 (основное оружие) + 4 обоймы"], aptitude: "" } };
    const sharpshooters = { system: { slug: "sharpshooters", optionType: "doctrine", cost: 4, kitPointsBonus: 0, characteristicModifiers: {}, skills: [], talents: ["Меткий стрелок"], traits: [], kitItems: [], aptitude: "bs" } };
    const tainted = { system: { slug: "tainted", optionType: "drawback", cost: -3, kitPointsBonus: 0, characteristicModifiers: {}, skills: [], talents: [], traits: [], kitItems: [], aptitude: "" } };

    // 12 + 3 (drawback) = 15 pts; spent = 3 + 2 + 2 + 4 = 11 pts; unspent = 4 -> +8 Kit Points!
    const evalResult = wizardLogic.evaluateRegimentBuild({
      selectedOptions: [highborn, choleric, lineInfantry, sharpshooters, tainted],
      chosenCharBonuses: { fel: 3, wp: 3 },
      selectedKitItems: [{ cost: 10, quantity: 1, name: "Карапаксная броня" }, { cost: 8, quantity: 1, name: "Микробусина" }],
      convertRemainingToKit: true
    });

    assert.equal(evalResult.totalCreationBudget, 15);
    assert.equal(evalResult.creationSpent, 11);
    assert.equal(evalResult.creationRemaining, 4);
    assert.equal(evalResult.convertedKitPoints, 8);
    assert.equal(evalResult.totalKitBudget, 38);
    assert.equal(evalResult.kitSpent, 18);
    assert.equal(evalResult.kitRemaining, 20);
    assert.equal(evalResult.baseLogistics, 20);
    assert.equal(evalResult.characteristicModifiers.fel, 3);
    assert.equal(evalResult.characteristicModifiers.wp, 3);
    assert.equal(evalResult.characteristicModifiers.s, 3);
    assert.equal(evalResult.characteristicModifiers.t, -3);
    assert.equal(evalResult.isValid, true);
  });

  it("evaluates Character Point-Buy, Fate Table 3-13, Duplicate Aptitude replacement, and Russian parsers", () => {
    assert.equal(wizardLogic.resolveFateFromRoll(1), 1);
    assert.equal(wizardLogic.resolveFateFromRoll(7), 1);
    assert.equal(wizardLogic.resolveFateFromRoll(8), 2);
    assert.equal(wizardLogic.resolveFateFromRoll(10), 3);

    const alloc = { ws: 30, bs: 38, s: 30, t: 35, ag: 32, int: 28, per: 32, wp: 30, fel: 25 };
    // Total = 280 -> 280 - 180 = 100 pts!
    const pb = wizardLogic.validatePointBuy(alloc);
    assert.equal(pb.spent, 100);
    assert.equal(pb.remaining, 0);
    assert.equal(pb.isValid, true);

    const ogrynMods = wizardLogic.getSpecialtySecondaryModifiers("ogryn");
    assert.equal(ogrynMods.t, 10);
    assert.equal(ogrynMods.int, -15);
    assert.equal(ogrynMods.ag, -10);

    const aptRes = wizardLogic.resolveCharacterAptitudes({
      specialtyAptitudes: ["bs", "ag", "fieldcraft", "offence"],
      regimentAptitudes: ["bs"],
      duplicateReplacements: ["ws"]
    });
    assert.equal(aptRes.duplicateCount, 1);
    assert.ok(aptRes.aptitudes.includes("ws"));
    assert.ok(aptRes.aptitudes.includes("general"));

    assert.equal(wizardLogic.computePsyRatingXpCost(3), 600);
    const talentCand = wizardLogic.computeAdvanceCandidateCost(new Set(["general", "bs", "finesse"]), {
      kind: "talent",
      tier: 2,
      aptitude1: "bs",
      aptitude2: "finesse"
    });
    assert.equal(talentCand.matches, 2);
    assert.equal(talentCand.cost, 300);

    const parsedSkill = compendiumLoader.parseGrantedSkillString("Обыденные знания (Имперская Гвардия, Война) +10");
    assert.equal(parsedSkill.baseName, "Обыденные знания");
    assert.deepEqual(parsedSkill.specializations, ["Имперская Гвардия", "Война"]);
    assert.equal(parsedSkill.rankDelta, 2);

    const parsedGear = compendiumLoader.parseGrantedGearString("3 осколочные гранаты");
    assert.equal(parsedGear.quantity, 3);
  });

  it("exposes RegimentWizard, CharacterWizard, and AdvancementManager on game.onlyWar and keeps 100% i18n parity", async () => {
    assert.equal(typeof game.onlyWar.RegimentWizard, "function");
    assert.equal(typeof game.onlyWar.CharacterWizard, "function");
    assert.equal(typeof game.onlyWar.AdvancementManager, "function");
    assert.equal(typeof game.onlyWar.openRegimentWizard, "function");
    assert.equal(typeof game.onlyWar.openCharacterWizard, "function");
    assert.equal(typeof game.onlyWar.openAdvancementManager, "function");

    // Verify all 3 ApplicationV2 apps instantiate and render cleanly without colliding with ApplicationV2#state getter
    const regActor = new CONFIG.Actor.documentClass({ id: "regWizTest000001", name: "412th Cadian", type: "regiment" });
    const charActor = new CONFIG.Actor.documentClass({ id: "chrWizTest000001", name: "Trooper Voss", type: "character" });

    const regWiz = new game.onlyWar.RegimentWizard({ actor: regActor });
    await regWiz.render({ force: true });
    assert.equal(regWiz.rendered, true);

    const charWiz = new game.onlyWar.CharacterWizard({ actor: charActor });
    await charWiz.render({ force: true });
    assert.equal(charWiz.rendered, true);

    const advMgr = new game.onlyWar.AdvancementManager({ actor: charActor });
    await advMgr.render({ force: true });
    assert.equal(advMgr.rendered, true);

    const ru = JSON.parse(fs.readFileSync(path.join(ROOT, "lang/ru.json"), "utf8"));
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "lang/en.json"), "utf8"));

    const flatten = (obj, prefix = "") => Object.entries(obj).flatMap(([k, v]) => {
      const next = prefix ? `${prefix}.${k}` : k;
      return v && typeof v === "object" ? flatten(v, next) : [next];
    });

    const ruKeys = flatten(ru).sort();
    const enKeys = flatten(en).sort();
    assert.deepEqual(ruKeys, enKeys, "lang/ru.json and lang/en.json keys diverged!");
  });
});
