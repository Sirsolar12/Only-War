/**
 * Контракты экспортов quality-area.mjs (B-064, D-148, C-078): «Взрыв», «Распыляющее», дым,
 * «Электромагнитное», «Разброс», подрывной заряд, «Объявленный выстрел» (OW-COMBAT-QUALITY-AREA).
 * Списки optional/nullable/union — по JSDoc/карточке/наблюдаемому чтению. R3: флаги — строгие
 * boolean (null — RangeError). R7: спек sprayHits строится из корректного примера — верхний
 * декорированный массив с length/targets отбраковывается optionalObject (мутация → RangeError).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  blastRating, blastTargets, areaDamageBase, areaHitDamage, blastDetonation, scatterMissPoint,
  ogrynBlast, sprayHits, resolveSprayDamage, areaEvasion, sprayOrigin, smokeCloud, smokeExpiry,
  smokeBlocks, haywireRollLevel, haywireField, haywireLevelAt, haywireEffects, scatterModifier,
  demolitionCharge, calledShotCheck,
} from "../../system/module/data/quality-area.mjs";

const FLAMER = { id: "огнемёт", pen: 2, spray: true, range: 20 };
const AED = { id: "Аид Mk III", pen: 2, spray: true, reliable: true };

test("контракт: blastRating / blastTargets / scatterMissPoint / ogrynBlast", () => {
    const FB0_0 = "JSDoc quality-area.mjs:blastRating";
  fuzzContract(blastRating, {
    name: "blastRating",
    calls: [[{ x: 3 }], [{ x: 3, maxMode: true }], [{ x: 1, maxMode: false }]],
    optional: { ...ex(FB0_0, ["0.maxMode"]) },
  });
  fuzzContract(blastTargets, {
    name: "blastTargets",
    calls: [
      [{ radius: 3, distances: [0, 1, 3, 3.5] }], // ровно X — задет [Ц1]; центр — расстояние 0
      [{ radius: 2, distances: [] }],
    ],
  });
  fuzzContract(scatterMissPoint, {
    name: "scatterMissPoint",
    calls: [[{ directionRoll: 4, distanceRoll: 3 }], [{ directionRoll: 10, distanceRoll: 1 }]],
  });
  fuzzContract(ogrynBlast, {
    name: "ogrynBlast",
    calls: [
      [{ ogrynInArea: true, comradeInArea: false, comradeProtected: false }],
      [{ ogrynInArea: true, comradeInArea: true, comradeProtected: false }],
      [{ ogrynInArea: false, comradeInArea: true, comradeProtected: false }], // замена [D-116]
      [{ ogrynInArea: false, comradeInArea: true, comradeProtected: true }],
      [{ ogrynInArea: true, comradeInArea: true, comradeProtected: true }], // защищённый не задет [Ц9]
    ],
  });
});

test("контракт: areaDamageBase", () => {
    const FB4_0 = "JSDoc quality-area.mjs:areaDamageBase — отсутствие/яный null — «кости приказа нет»/«замены нет»";
  const FB4_1 = "JSDoc quality-area.mjs:areaDamageBase";
  fuzzContract(areaDamageBase, {
    name: "areaDamageBase",
    calls: [
      [{ dice: [3, 7], flat: 2 }], // общий бросок базы
      [{ dice: [5], orderDie: { raw: 7 } }], // кость приказа: к5 = ceil(7/2)
      [{ dice: [4], flat: 1, addSb: true, sb: 2, dos: 3 }],
      [{ dice: [1, 2], flat: 0, dos: 3, replaceIndex: 0 }], // замена ступенями [D-032]
    ],
    optional: { ...ex(FB4_1, ["0.flat", "0.orderDie", "0.addSb", "0.sb", "0.dos", "0.replaceIndex"]) },
    nullable: { ...ex(FB4_0, ["0.orderDie", "0.replaceIndex"]) }, // отсутствие/яный null — «кости приказа нет»/«замены нет»
     // raw — грань к10; replaceIndex валидирует rawDamage
  });
  // вторая замена в той же атаке — отдельный отказной спек
  fuzzContract(() => {
    try { areaDamageBase({ dice: [3, 2], flat: 0, dos: 3, replaceIndex: 0, alreadyReplaced: true }); }
    catch (e) { if (e instanceof RangeError) return; throw e; }
    throw new Error("ожидался RangeError");
  }, { name: "areaDamageBase", calls: [[]] });
});

test("контракт: areaHitDamage / blastDetonation", () => {
    const FB6_0 = "JSDoc quality-area.mjs:areaHitDamage — профиль урона не валидируется";
  const FB6_1 = "JSDoc quality-area.mjs:areaHitDamage";
  const FB6_2 = "JSDoc quality-area.mjs:areaHitDamage — null = отсутствие";
  fuzzContract(areaHitDamage, {
    name: "areaHitDamage",
    calls: [
      [{ ammo: { damage: { dice: { count: 1, sides: 10 }, flat: 2, type: "explosive" } }, base: { raw: 7 } }],
      [{ ammo: { damage: null } }], // безуронный — raw не выдумывается
      [{ ammo: {} }], // damage отсутствует — как null
    ],
    nullable: { ...ex(FB6_2, ["0.base.raw", "0.ammo.damage", "0.ammo.damage.dice", "0.ammo.damage.flat", "0.ammo.damage.type", "0.ammo.damage.dice.count", "0.ammo.damage.dice.sides"]) },
    optional: { ...ex(FB6_1, ["0.base", "0.ammo.damage"]), ...ex(FB6_1, ["0.base.raw", "0.ammo.damage.dice", "0.ammo.damage.flat", "0.ammo.damage.type", "0.ammo.damage.dice.count", "0.ammo.damage.dice.sides"]) },
    union: {
      "0.base.raw": { types: ["num"], basis: FB6_0 }, // base читается только при уроне; damage — только == null,
      "0.ammo.damage": { types: ["recordToArray"], basis: FB6_0 }, // base читается только при уроне; damage — только == null,
      "0.ammo.damage.dice": { types: ["recordToArray"], basis: FB6_0 },
      "0.ammo.damage.flat": { types: ["num"], basis: FB6_0 },
      "0.ammo.damage.type": { types: ["str"], basis: FB6_0 },
      "0.ammo.damage.dice.count": { types: ["num"], basis: FB6_0 },
      "0.ammo.damage.dice.sides": { types: ["num"], basis: FB6_0 }
    }, // профиль урона не валидируется
  });
  const DAMAGE = { dice: { count: 1, sides: 10 }, flat: 2, type: "explosive" };
    const FB7_0 = "JSDoc quality-area.mjs:blastDetonation — damage — только == null; форма detonation — у detonationRaw (JAMS)";
  const FB7_1 = "JSDoc quality-area.mjs:blastDetonation";
  const FB7_2 = "JSDoc quality-area.mjs:blastDetonation — null = отсутствие";
  fuzzContract(blastDetonation, {
    name: "blastDetonation",
    calls: [
      [{ ammo: { damage: DAMAGE }, detonation: { centre: { x: 1, y: 2 }, ammo: { damage: DAMAGE }, halve: false }, rolled: 7 }],
      [{ ammo: { damage: null }, detonation: {}, rolled: 7 }], // detonationRaw не вызывается — поля detonation за ранним возвратом
    ],
    nullable: { ...ex(FB7_2, ["0.detonation.centre", "0.detonation.centre.x", "0.detonation.centre.y", "0.rolled", "0.ammo.damage", "0.ammo.damage.dice", "0.ammo.damage.flat", "0.ammo.damage.type", "0.ammo.damage.dice.count", "0.ammo.damage.dice.sides"]) },
    optional: { ...ex(FB7_1, ["0.rolled", "0.ammo.damage"]), ...ex(FB7_1, ["0.detonation.centre", "0.detonation.centre.x", "0.detonation.centre.y", "0.ammo.damage.dice", "0.ammo.damage.flat", "0.ammo.damage.type", "0.ammo.damage.dice.count", "0.ammo.damage.dice.sides"]) },
    union: {
      "0.detonation.centre": { types: ["recordToArray"], basis: FB7_0 },
      "0.detonation.centre.x": { types: ["num"], basis: FB7_0 },
      "0.detonation.centre.y": { types: ["num"], basis: FB7_0 },
      "0.rolled": { types: ["num"], basis: FB7_0 },
      "0.ammo.damage": { types: ["recordToArray"], basis: FB7_0 },
      "0.ammo.damage.dice": { types: ["recordToArray"], basis: FB7_0 },
      "0.ammo.damage.flat": { types: ["num"], basis: FB7_0 },
      "0.ammo.damage.type": { types: ["str"], basis: FB7_0 },
      "0.ammo.damage.dice.count": { types: ["num"], basis: FB7_0 },
      "0.ammo.damage.dice.sides": { types: ["num"], basis: FB7_0 }
    }, // damage — только == null; форма detonation — у detonationRaw (JAMS)
  });
});

test("контракт: sprayHits (R7: верхний аргумент — запись)", () => {
    const FB8_0 = "JSDoc quality-area.mjs:sprayHits";
  const FB8_1 = "JSDoc quality-area.mjs:sprayHits — поля «?» модели";
  const FB8_2 = "JSDoc quality-area.mjs:sprayHits — null = отсутствие";
  fuzzContract(sprayHits, {
    name: "sprayHits",
    calls: [
      [{ length: 10, targets: [
        { id: "т1", distance: 5, roll: 60, ag: 10 }, // провал — задет
        { id: "т2", distance: 3, roll: 10, ag: 10 }, // успех — не задет
        { id: "т3", distance: 12 }, // вне конуса — roll/ag не читаются
        { id: "т4", distance: 4, comrade: true }, // товарищ — автоматически
        { id: "т5", fullyHidden: true }, // полностью скрыт — исключён (distance не читается)
      ] }],
      [{ length: 2, targets: [{ id: "т6", distance: 1, roll: 50, ag: 10 }] }],
    ],
    nullable: { ...ex(FB8_2, ["0.targets.0.id"]) },
    optional: { ...ex(FB8_1, ["0.targets.0.id"]) },
    union: {
      "0.targets.0.id": { types: ["str"], basis: FB8_0 }
    }, // id возвращается как есть (не валидируется)
  });
});

test("контракт: resolveSprayDamage", () => {
    const FB9_0 = "JSDoc quality-area.mjs:resolveSprayDamage";
  fuzzContract(resolveSprayDamage, {
    name: "resolveSprayDamage",
    calls: [
      [{ hits: [{ id: "A" }], baseDice: [6], flat: 4, weapon: FLAMER, grants: {} }], // без осечки
      [{ hits: [], baseDice: [6], flat: 4 }], // noHits — weapon/grants за ранним возвратом (D-149)
      [{ hits: [{ id: "A", orderDie: { raw: 6 } }, { id: "B" }], baseDice: [7], flat: 4, weapon: FLAMER, grants: {} }],
      [{ hits: [{ id: "A" }, { id: "B" }], baseDice: [6], flat: 4, weapon: FLAMER, grants: {}, dos: 5, replaceIndex: 0 }],
      [{ hits: [{ id: "A", orderDie: { raw: 6 } }, { id: "B" }], baseDice: [6], flat: 4, weapon: FLAMER, grants: {}, dos: 5, replaceIndex: 1 }],
      [{ hits: [{ id: "A" }], baseDice: [9], flat: 4, weapon: AED, grants: {} }], // «Надёжное»
    ],
    optional: { ...ex(FB9_0, ["0.flat",   "0.dos", "0.replaceIndex", 
       "0.grants", "0.hits.0.orderDie"]), ...ex(FB9_0, ["0.hits.0.id", "0.weapon.pen", "0.weapon.spray", "0.weapon.range", "0.weapon.reliable"]) },
    nullable: { ...ex(FB9_0, ["0.replaceIndex"]), ...ex(FB9_0, ["0.hits.0.id", "0.weapon.pen", "0.weapon.spray", "0.weapon.range"]) },
    union: {
      "0.hits.0": { types: ["recordToArray"], basis: FB9_0 },
      "0.hits.0.id": { types: ["str"], basis: FB9_0 },
      "0.weapon.pen": { types: ["num"], basis: FB9_0 },
      "0.weapon.spray": { types: ["bool"], basis: FB9_0 },
      "0.weapon.range": { types: ["num"], basis: FB9_0 }
    },
  });
});

test("контракт: areaEvasion / sprayOrigin", () => {
  fuzzContract(areaEvasion, {
    name: "areaEvasion",
    calls: [
      [{ exitDistance: 2, agBonus: 3, roll: 20, target: 35 }], // успех, вышел — escaped [Ц18]
      [{ exitDistance: 5, agBonus: 3, roll: 20, target: 35 }], // успех, не вышел
      [{ exitDistance: 2, agBonus: 3, roll: 50, target: 35 }], // провал
      [{ exitDistance: 2, agBonus: 3, target: 35, constrained: true }], // коридор — автопровал, roll не читается
    ],
    
  });
    const FB11_0 = "JSDoc quality-area.mjs:sprayOrigin";
  fuzzContract(sprayOrigin, {
    name: "sprayOrigin",
    calls: [
      [{ range: 10 }], // вершина у оружия
      [{ range: 10, sprayOriginMax: 5, chosen: 3 }], // «Инферно» [Ц23]
      [{ range: 10, sprayOriginMax: 5, chosen: 5 }],
    ],
    optional: { ...ex(FB11_0, [ "0.chosen"]) },
  });
});

test("контракт: smokeCloud / smokeExpiry / smokeBlocks", () => {
    const FB12_0 = "JSDoc quality-area.mjs:smokeCloud";
  fuzzContract(smokeCloud, {
    name: "smokeCloud",
    calls: [
      [{ diameter: 8, roll: 5 }], // rounds = 15
      [{ diameter: 8, roll: 3, weatherRounds: 5 }], // Мастер сократил
      [{ diameter: 4, roll: 2, blocksSensors: true, centre: { x: 1, y: 2 } }], // ослепляющий [Ц17]
      [{ diameter: 4, roll: 2, weatherRounds: 0 }], // «или меньше» — 0
    ],
    optional: { ...ex(FB12_0, ["0.weatherRounds", "0.blocksSensors", "0.centre"]), ...ex(FB12_0, ["0.centre.x", "0.centre.y"]) },
    nullable: { ...ex(FB12_0, ["0.weatherRounds", "0.centre"]), ...ex(FB12_0, ["0.centre.x", "0.centre.y"]) },
    union: {
      "0.centre": { types: ["recordToArray"], basis: FB12_0 },
      "0.centre.x": { types: ["num"], basis: FB12_0 },
      "0.centre.y": { types: ["num"], basis: FB12_0 }
    }, // centre копируется как есть
  });
    const FB13_0 = "JSDoc quality-area.mjs:smokeExpiry — инициативы не валидируются (сравнение <)";
  const FB13_1 = "JSDoc quality-area.mjs:smokeExpiry — поля «?» модели";
  const FB13_2 = "JSDoc quality-area.mjs:smokeExpiry — null = отсутствие";
  fuzzContract(smokeExpiry, {
    name: "smokeExpiry",
    calls: [
      [{ createdRound: 1, createdInitiative: 10, rounds: 3, round: 2, initiative: 5 }], // живо
      [{ createdRound: 1, createdInitiative: 10, rounds: 3, round: 4, initiative: 5 }], // до начала хода создателя
      [{ createdRound: 1, createdInitiative: 10, rounds: 3, round: 4, initiative: 15 }], // исчезло
    ],
    nullable: { ...ex(FB13_2, ["0.createdInitiative", "0.initiative"]) },
    optional: { ...ex(FB13_1, ["0.createdInitiative", "0.initiative"]) },
    union: {
      "0.createdInitiative": { types: ["num"], basis: FB13_0 },
      "0.initiative": { types: ["num"], basis: FB13_0 }
    }, // инициативы не валидируются (сравнение <)
  });
    const FB14_0 = "JSDoc quality-area.mjs:smokeBlocks";
  fuzzContract(smokeBlocks, {
    name: "smokeBlocks",
    calls: [
      [{ blocksSensors: false, thermalSight: false }],
      [{ blocksSensors: false, thermalSight: true }], // тепловизор видит сквозь обычный дым
      [{ blocksSensors: true, thermalSight: true }], // ослепляющий блокирует датчики [Ц17]
    ],
    optional: { ...ex(FB14_0, ["0.thermalSight"]) },
  });
});

test("контракт: haywireRollLevel / haywireField / haywireLevelAt / haywireEffects", () => {
    const FB15_0 = "JSDoc quality-area.mjs:haywireRollLevel";
  fuzzContract(haywireRollLevel, {
    name: "haywireRollLevel",
    calls: [
      [{ roll: 5 }], // слабый сбой
      [{ roll: 1 }], // поля нет
      [{ roll: 9, haywireMod: -3 }], // мёртвая зона
      [{ roll: 3, haywireMod: 4 }], // серьёзный сбой
    ],
    optional: { ...ex(FB15_0, ["0.haywireMod"]) },
  });
    const FB16_0 = "JSDoc quality-area.mjs:haywireField";
  fuzzContract(haywireField, {
    name: "haywireField",
    calls: [
      [{ radius: 3, roll: 5 }], // поле создано
      [{ radius: 3, roll: 1 }], // ступень 0 — null
      [{ radius: 3, roll: 5, round: 4 }],
    ],
    optional: { ...ex(FB16_0, ["0.round"]) },
  });
  fuzzContract(haywireLevelAt, {
    name: "haywireLevelAt",
    calls: [
      [{ fields: [{ level: 2, createdRound: 1 }], round: 2 }], // ослабло до 1
      [{ fields: [], round: 1 }], // полей нет
      [{ fields: [{ level: 3, createdRound: 2 }, { level: 1, createdRound: 1 }], round: 2 }], // наибольшая
    ],
  });
    const FB18_0 = "JSDoc quality-area.mjs:haywireEffects";
  fuzzContract(haywireEffects, {
    name: "haywireEffects",
    calls: [
      [{ level: 0 }],
      [{ level: 1, tech: true }],
      [{ level: 2, tech: true, powerArmor: true, base: 4 }],
      [{ level: 3, tech: true, powerArmor: true, cyborg: true, base: 2 }],
      [{ level: 1, tech: true, primitive: true }], // «Примитивное» — штрафов техники нет
    ],
    optional: { ...ex(FB18_0, ["0.tech", "0.primitive", "0.powerArmor", "0.base", "0.cyborg"]) },
  });
});

test("контракт: scatterModifier / demolitionCharge / calledShotCheck", () => {
  fuzzContract(scatterModifier, {
    name: "scatterModifier",
    calls: [["pointBlank"], ["short"], ["normal"], ["long"], ["extreme"]], // [Ц10]
  });
  fuzzContract(demolitionCharge, {
    name: "demolitionCharge",
    calls: [[{ kg: 2 }], [{ kg: 1 }]], // [Ц21]
  });
    const FB21_0 = "JSDoc quality-area.mjs:calledShotCheck — флаги читаются сравнением === true";
  const FB21_1 = "JSDoc quality-area.mjs:calledShotCheck";
  const FB21_2 = "JSDoc quality-area.mjs:calledShotCheck — null = отсутствие";
  fuzzContract(calledShotCheck, {
    name: "calledShotCheck",
    calls: [
      [{ calledShot: true, weapon: {} }],
      [{ calledShot: false, weapon: { spray: true } }],
      [{ calledShot: true, weapon: { blast: false } }],
      [{}],
    ],
    nullable: { ...ex(FB21_2, ["0.weapon.spray", "0.weapon.blast"]) },
    optional: { ...ex(FB21_1, ["0.calledShot", "0.weapon"]), ...ex(FB21_1, ["0.weapon.spray", "0.weapon.blast"]) },
    union: {
      "0.weapon.spray": { types: ["bool"], basis: FB21_0 },
      "0.weapon.blast": { types: ["bool"], basis: FB21_0 }
    }, // флаги читаются сравнением === true
  });
});
