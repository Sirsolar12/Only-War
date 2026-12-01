import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { installFoundryMock } from "./foundry-mock.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const { hookCallbacks } = installFoundryMock();

function readPackDocs(packName) {
  const dir = path.join(ROOT, "packs", "_source", packName);
  return fs
    .readdirSync(dir)
    .filter(f => f.endsWith(".json"))
    .map(f => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));
}

describe("Stage 6 (v0.6.0): Brothers in Arms & Aeronautica Imperialis", () => {
  let ONLY_WAR;
  let wizardLogic;
  let VehicleSheet;
  let CharacterSheet;

  before(async () => {
    await import("../only-war.mjs");
    for (const cb of hookCallbacks.get("init") ?? []) {
      cb();
    }
    ({ ONLY_WAR } = await import("../module/config.mjs"));
    wizardLogic = await import("../module/helpers/wizard-logic.mjs");
    ({ default: VehicleSheet } = await import("../module/applications/actor/vehicle-sheet.mjs"));
    ({ default: CharacterSheet } = await import("../module/applications/actor/character-sheet.mjs"));
  });

  it("registers all Stage 6 ONLY_WAR enums, Eschatology discipline, Bomb quality, Watercraft, and 8 Aerial Manoeuvres", () => {
    assert.ok(ONLY_WAR.WEAPON_QUALITIES.bomb);
    assert.equal(ONLY_WAR.WEAPON_QUALITIES.bomb.parametric, false);
    assert.ok(ONLY_WAR.PSYCHIC_DISCIPLINES.eschatology);
    assert.ok(ONLY_WAR.LOCOMOTION_TYPES.watercraft);
    assert.ok(ONLY_WAR.SOURCE_BOOKS.brothers);
    assert.ok(ONLY_WAR.SPECIALTY_TIERS.aeronautica);
    assert.ok(ONLY_WAR.ORDER_TYPES.duelStance);
    assert.ok(ONLY_WAR.ORDER_TYPES.aerialManoeuvre);

    for (const ct of ["mystic", "warden", "sanctionedPsyker", "disciple", "zealot", "brotherInArms"]) {
      assert.ok(ONLY_WAR.COMRADE_TYPES[ct], `Missing Psyker Comrade type: ${ct}`);
    }

    const manoeuvreKeys = Object.keys(ONLY_WAR.AERIAL_MANOEUVRES);
    assert.equal(manoeuvreKeys.length, 8);
  });

  it("includes all 11 Regiment Options, 14 Specialties, and Milestone compatibility for Commissar, Psyker, Storm Trooper & Aeronautica", () => {
    const regOpts = readPackDocs("regiment-options").filter(d => d.system.source.book === "brothers");
    assert.equal(regOpts.length, 11);
    assert.equal(regOpts.filter(d => d.system.optionType === "commandingOfficer").length, 8);
    assert.ok(regOpts.some(d => d.name === "Полк химической защиты"));
    assert.ok(regOpts.some(d => d.name === "Имперский Флот" && d.system.woundsModifier === -1));

    const specs = readPackDocs("specialties");
    const s6Specs = specs.filter(d => d.system.source.book === "brothers");
    assert.equal(s6Specs.length, 14);

    const remembrancer = s6Specs.find(d => d.system.slug === "remembrancer");
    assert.ok(remembrancer);
    assert.equal(remembrancer.system.tier, "support");
    assert.equal(remembrancer.system.startingXpBudget, 0);

    const aeroSpecs = s6Specs.filter(d => d.system.tier === "aeronautica");
    assert.equal(aeroSpecs.length, 4);
    assert.equal(aeroSpecs.find(d => d.system.slug === "aero-fighter-pilot").system.startingXpBudget, 600);
    assert.equal(aeroSpecs.find(d => d.system.slug === "aero-enginseer").system.startingXpBudget, 300);

    const vigil = s6Specs.find(d => d.system.slug === "adv-vigil");
    const eschatologist = s6Specs.find(d => d.system.slug === "adv-eschatologist");
    const saboteur = s6Specs.find(d => d.system.slug === "adv-saboteur");
    const pilot = s6Specs.find(d => d.system.slug === "aero-fighter-pilot");
    const sqLeader = s6Specs.find(d => d.system.slug === "aero-squadron-leader");
    const crimsonExemplar = specs.find(d => d.system.slug === "adv-crimson-exemplar");

    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(vigil, "Комиссар"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(vigil, "Оружейник"), false);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(eschatologist, "Санкционированный псайкер"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(saboteur, "Штурмовик"), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(sqLeader, pilot.name), true);
    assert.equal(wizardLogic.isSpecialtyCompatibleWithActor(crimsonExemplar, "Техножрец-авиатехник"), true);
  });

  it("includes all 23 Psychic Powers (incl. 7 Eschatology + Psy-Swordmaster), 21 Table 3-8 Mutations, and 36 Stage 6 Orders/Stances/Manoeuvres", () => {
    const powers = readPackDocs("psychic-powers").filter(d => d.system.source.book === "brothers");
    assert.equal(powers.length, 23);
    assert.equal(powers.filter(d => d.system.discipline === "eschatology").length, 7);
    assert.ok(powers.some(d => d.name === "Пси-меченосец" && d.system.xpCost === 900));
    assert.ok(powers.some(d => d.name === "Левитация (Вознесение)" && d.system.discipline === "telekinesis"));

    const mutations = readPackDocs("injuries-mutations").filter(d => d.system.source.book === "brothers");
    assert.equal(mutations.length, 21);
    assert.ok(mutations.every(d => d.system.injuryType === "mutation"));
    assert.ok(mutations.some(d => d.name === "Аквила Хаоса"));
    assert.ok(mutations.some(d => d.name === "Не видящий зла, не слышащий зла, не говорящий зла"));

    const orders = readPackDocs("orders").filter(d => d.system.source.book === "brothers");
    assert.equal(orders.length, 36);
    assert.equal(orders.filter(d => d.system.orderType === "duelStance").length, 2);
    assert.equal(orders.filter(d => d.system.orderType === "aerialManoeuvre").length, 8);
  });

  it("includes all 75 Armoury items (7 Bombs, 19 Aircraft Upgrades), 48 Actors (15 Fortifications, 19 Aircraft, 6 AA, Watercraft), and 16 rulebook RollTables", () => {
    const armoury = readPackDocs("armoury").filter(d => d.system.source.book === "brothers");
    assert.equal(armoury.length, 75);
    const bombs = armoury.filter(d => d.type === "weapon" && d.system.weaponClass === "bomb");
    assert.equal(bombs.length, 7);
    assert.ok(bombs.every(b => "bomb" in b.system.qualities));
    assert.ok(bombs.some(b => b.name === "Бомба «Колосс»"));

    const airUpgrades = armoury.filter(d => d.type === "modification" && d.system.targetType === "aircraft");
    assert.equal(airUpgrades.length, 19);
    assert.ok(armoury.some(d => d.name === "Танковый полог"));
    assert.ok(armoury.some(d => d.name === "Закрытый флак-шлем"));
    assert.ok(armoury.some(d => d.type === "gear" && d.system.isTrophy === true));

    const actors = readPackDocs("bestiary-vehicles");
    const s6Npcs = actors.filter(d => d.type === "npc" && d.items.some(i => i.system?.source?.book === "brothers"));
    const s6Vehicles = actors.filter(d => d.type === "vehicle" && d.system.source.book === "brothers");
    assert.equal(s6Npcs.length, 6);
    assert.equal(s6Vehicles.length, 42);

    const forts = s6Vehicles.filter(v => v.system.category === "fortification" && v.name !== "Зенитная платформа «Гидра»" && !v.name.includes("платформа") && !v.name.includes("лазпушка") && !v.name.includes("автопушка") && !v.name.includes("зенитка") && !v.name.includes("Тянучая"));
    assert.equal(forts.length, 15);
    assert.ok(forts.every(f => f.system.fortification.criticalLimit === 15));

    const aircraft = s6Vehicles.filter(v => v.system.category === "aircraft");
    assert.equal(aircraft.length, 19);
    assert.ok(s6Vehicles.some(v => v.name === "Моторная лодка" && v.system.locomotion === "watercraft"));
    assert.ok(s6Vehicles.some(v => v.name === "Грузовой автопоезд «Макрофургон»"));

    const tables = readPackDocs("tables");
    assert.equal(tables.filter(t => t.flags?.["only-war"]?.book === "brothers").length, 16);
    const byId = id => tables.find(t => t.flags?.["only-war"]?.rulebookTable === id);
    assert.equal(byId("mutations").name, "Таблица 3-8 «Мутации» (Братья по оружию)");
    assert.equal(byId("mutations").results.length, 21);
    assert.equal(byId("enemy-aces").results.length, 10);
    assert.equal(byId("enemy-ace-aircraft").results.length, 10);
    assert.equal(byId("crit-fortification").results.length, 15);
    for (const id of ["trophies-severan", "trophies-lost-and-damned", "trophies-orks", "trophies-kroot", "trophies-dark-eldar"]) {
      assert.equal(byId(id).results.length, 100, id);
    }
  });

  it("prepares VehicleSheet (Aircraft & Fortification panels) and CharacterSheet (Pay & Service Record) contexts cleanly", async () => {
    const vehicles = readPackDocs("bestiary-vehicles");
    const valkyrieDoc = vehicles.find(d => d.name === "Штурмовой десантный самолёт «Валькирия»");
    const bastionDoc = vehicles.find(d => d.name === "Бастион");

    const valkyrie = new CONFIG.Actor.documentClass(structuredClone(valkyrieDoc));
    const valkSheet = new VehicleSheet({ document: valkyrie });
    const valkCtx = await valkSheet._prepareContext({});
    assert.equal(valkCtx.system.isAircraft, true);
    assert.equal(valkCtx.system.isFortification, false);
    assert.equal(Object.keys(valkCtx.config.AERIAL_MANOEUVRES).length, 8);
    assert.equal(valkCtx.crewRows.length, 2);
    assert.equal(valkCtx.crewRows[0].label, "Пилот");

    const bastion = new CONFIG.Actor.documentClass(structuredClone(bastionDoc));
    const bastionSheet = new VehicleSheet({ document: bastion });
    const bastionCtx = await bastionSheet._prepareContext({});
    assert.equal(bastionCtx.system.isFortification, true);
    assert.equal(bastionCtx.system.fortification.criticalLimit, 15);
    assert.equal(bastionCtx.system.fortification.buildSuccesses.max, 25);

    const charActor = new CONFIG.Actor.documentClass({
      name: "Хронист Векс",
      type: "character",
      system: {
        pay: { thrones: 112, scrip: 25 },
        serviceRecord: {
          rank: "Летописец II ранга",
          medals: ["Печать чистоты Серены"],
          punishments: ["Выговор за потерю вокс-катушки"],
          fallenComrades: [{ name: "Рядовой Корвус", causeOfDeath: "Пал под стенами Бастиона-4", mission: "Оборона Серены" }]
        }
      }
    });
    const charSheet = new CharacterSheet({ document: charActor });
    const charCtx = await charSheet._prepareContext({});
    assert.equal(charCtx.system.pay.thrones, 112);
    assert.equal(charCtx.system.serviceRecord.medals.length, 1);
    assert.equal(charCtx.system.serviceRecord.fallenComrades.length, 1);
  });
});
