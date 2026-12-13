/**
 * Контракты экспортов quality-area.mjs (B-064, D-148, C-078): «Взрыв», «Распыляющее», дым,
 * «Электромагнитное», «Разброс», подрывной заряд, «Объявленный выстрел» (OW-COMBAT-QUALITY-AREA).
 * Списки optional/nullable/union — по JSDoc/карточке/наблюдаемому чтению. R3: флаги — строгие
 * boolean (null — RangeError). R7: спек sprayHits строится из корректного примера — верхний
 * декорированный массив с length/targets отбраковывается optionalObject (мутация → RangeError).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  blastRating, blastTargets, areaDamageBase, areaHitDamage, blastDetonation, scatterMissPoint,
  ogrynBlast, sprayHits, resolveSprayDamage, areaEvasion, sprayOrigin, smokeCloud, smokeExpiry,
  smokeBlocks, haywireRollLevel, haywireField, haywireLevelAt, haywireEffects, scatterModifier,
  demolitionCharge, calledShotCheck,
} from "../../system/module/data/quality-area.mjs";

const FLAMER = { id: "огнемёт", pen: 2, spray: true, range: 20 };
const AED = { id: "Аид Mk III", pen: 2, spray: true, reliable: true };

test("контракт: blastRating / blastTargets / scatterMissPoint / ogrynBlast", () => {
  fuzzContract(blastRating, {
    name: "blastRating",
    calls: [[{ x: 3 }], [{ x: 3, maxMode: true }], [{ x: 1, maxMode: false }]],
    optional: {
      "0.maxMode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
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
  fuzzContract(areaDamageBase, {
    name: "areaDamageBase",
    calls: [
      [{ dice: [3, 7], flat: 2 }], // общий бросок базы
      [{ dice: [5], orderDie: { raw: 7 } }], // кость приказа: к5 = ceil(7/2)
      [{ dice: [4], flat: 1, addSb: true, sb: 2, dos: 3 }],
      [{ dice: [1, 2], flat: 0, dos: 3, replaceIndex: 0 }], // замена ступенями [D-032]
    ],
    optional: {
      "0.flat": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.orderDie": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.addSb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.sb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.dos": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.replaceIndex": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.alreadyReplaced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.orderDie": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.replaceIndex": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // отсутствие/яный null — «кости приказа нет»/«замены нет»
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // raw — грань к10; replaceIndex валидирует rawDamage
  });
  // вторая замена в той же атаке — отдельный отказной спек
  fuzzContract(() => {
    try { areaDamageBase({ dice: [3, 2], flat: 0, dos: 3, replaceIndex: 0, alreadyReplaced: true }); }
    catch (e) { if (e instanceof RangeError) return; throw e; }
    throw new Error("ожидался RangeError");
  }, { name: "areaDamageBase", calls: [[]] });
});

test("контракт: areaHitDamage / blastDetonation", () => {
  fuzzContract(areaHitDamage, {
    name: "areaHitDamage",
    calls: [
      [{ ammo: { damage: { dice: { count: 1, sides: 10 }, flat: 2, type: "explosive" } }, base: { raw: 7 } }],
      [{ ammo: { damage: null } }], // безуронный — raw не выдумывается
      [{ ammo: {} }], // damage отсутствует — как null
    ],
    optional: {
      "0.base": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.ammo.damage": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    
      "0.ammo.damage.dice": "D-150 C-082: код ветвится по наличию damage; отсутствие dice даёт noDamage — наблюдаемое поведение",
      "0.ammo.damage.dice.count": "D-150 C-082: код ветвится по наличию валидного damage; отсутствие count даёт наблюдаемое поведение",
      "0.ammo.damage.dice.sides": "D-150 C-082: код ветвится по валидному damage; отсутствие sides даёт наблюдаемое поведение",
      "0.ammo.damage.flat": "D-150 C-082: код ветвится по валидному damage; отсутствие flat даёт наблюдаемое поведение",},
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // профиль урона не валидируется,
    nullable: {
      "0.ammo.damage": "D-150 C-082: код проходит по ветке noDamage при отсутствии валидного damage — наблюдаемое поведение",
    
      "0.ammo.damage.dice": "D-150 C-082: код ветвится по наличию валидного damage; null dice даёт наблюдаемое поведение",
      "0.ammo.damage.dice.count": "D-150 C-082: код ветвится по валидному damage; null count даёт наблюдаемое поведение",
      "0.ammo.damage.dice.sides": "D-150 C-082: код ветвится по валидному damage; null sides даёт наблюдаемое поведение",
      "0.ammo.damage.flat": "D-150 C-082: код ветвится по валидному damage; null flat даёт наблюдаемое поведение",},
      union: {
      "0.ammo.damage": { types: ["recordToArray"], basis: "D-150 C-082: код читает поля damage через . доступ; декорированный массив принимается — наблюдаемое поведение" },
    
      "0.ammo.damage.dice": { types: ["recordToArray"], basis: "D-150 C-082: код читает поля damage через . доступ; декорированный массив принимается — наблюдаемое поведение" },
      "0.ammo.damage.dice.count": { types: ["num"], basis: "D-150 C-082: код читает числовое поле; строка даёт наблюдаемое поведение" },
      "0.ammo.damage.dice.sides": { types: ["num"], basis: "D-150 C-082: код читает sides; строка даёт наблюдаемое поведение" },
      "0.ammo.damage.flat": { types: ["num"], basis: "D-150 C-082: код читает flat; строка даёт наблюдаемое поведение" },},
  });
  const DAMAGE = { dice: { count: 1, sides: 10 }, flat: 2, type: "explosive" };
  fuzzContract(blastDetonation, {
    name: "blastDetonation",
    calls: [
      [{ ammo: { damage: DAMAGE }, detonation: { centre: { x: 1, y: 2 }, ammo: { damage: DAMAGE }, halve: false }, rolled: 7 }],
      [{ ammo: { damage: null }, detonation: {}, rolled: 7 }], // detonationRaw не вызывается — поля detonation за ранним возвратом
    ],
    optional: {
      "0.rolled": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.ammo.damage": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // damage — только == null; форма detonation — у detonationRaw (JAMS)
    nullable: {
      "0.ammo.damage": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
    }
  });
});

test("контракт: sprayHits (R7: верхний аргумент — запись)", () => {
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
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // id возвращается как есть (не валидируется)
    optional: {
      "0.targets.0.id": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
    },
    nullable: {
      "0.targets.0.id": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    },
    union: {
      "0.targets.0.id": { types: ["str"], basis: "D-150 C-082: id передаётся насквозь/сравнивается по === без type-check — наблюдаемое поведение sprayHits" },
    }
  });
});

test("контракт: resolveSprayDamage", () => {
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
    optional: {
      "0.flat": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.addSb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.sb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.dos": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.replaceIndex": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.replaceHitId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.alreadyReplaced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.hits.0.orderDie": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.hits.1.orderDie": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    
      "0.hits.0.id": "D-150 C-082: id проходит насквозь в результат; отсутствие не вызывает RangeError — наблюдаемое поведение",
      "0.weapon.pen": "D-150 C-082: pen читается как опциональное поле; отсутствие не вызывает RangeError — наблюдаемое поведение",
      "0.weapon.spray": "D-150 C-082: spray читается как опциональный флаг; отсутствие не вызывает RangeError — наблюдаемое поведение",
      "0.weapon.range": "D-150 C-082: range читается как опциональное поле; отсутствие даёт наблюдаемое поведение",},
    nullable: {
      "0.hits.0": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.replaceIndex": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    
      "0.hits.0.id": "D-150 C-082: id проходит насквозь в результат без type-check — наблюдаемое поведение",
      "0.weapon.pen": "D-150 C-082: pen читается как опциональное поле; null не вызывает RangeError — наблюдаемое поведение",
      "0.weapon.spray": "D-150 C-082: spray читается как опциональный флаг; null не вызывает RangeError — наблюдаемое поведение",
      "0.weapon.range": "D-150 C-082: range читается как опциональное поле; null даёт наблюдаемое поведение",},
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union),
    union: {
      "0.hits.0": { types: ["recordToArray"], basis: "D-150 C-082: код читает поля hit через . доступ и принимает декорированный массив — наблюдаемое поведение" },
    
      "0.hits.0.id": { types: ["str"], basis: "D-150 C-082: id проходит насквозь без type-check — наблюдаемое поведение" },
      "0.weapon.pen": { types: ["num"], basis: "D-150 C-082: pen читается как числовое поле; строка не вызывает RangeError — наблюдаемое поведение" },
      "0.weapon.spray": { types: ["bool"], basis: "D-150 C-082: spray читается как опциональный флаг; строка даёт наблюдаемое поведение" },
      "0.weapon.range": { types: ["num"], basis: "D-150 C-082: range читается как опциональное поле; строка даёт наблюдаемое поведение" },}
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
    optional: {
      "0.constrained": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(sprayOrigin, {
    name: "sprayOrigin",
    calls: [
      [{ range: 10 }], // вершина у оружия
      [{ range: 10, sprayOriginMax: 5, chosen: 3 }], // «Инферно» [Ц23]
      [{ range: 10, sprayOriginMax: 5, chosen: 5 }],
    ],
    optional: {
      "0.sprayOriginMax": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.chosen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: smokeCloud / smokeExpiry / smokeBlocks", () => {
  fuzzContract(smokeCloud, {
    name: "smokeCloud",
    calls: [
      [{ diameter: 8, roll: 5 }], // rounds = 15
      [{ diameter: 8, roll: 3, weatherRounds: 5 }], // Мастер сократил
      [{ diameter: 4, roll: 2, blocksSensors: true, centre: { x: 1, y: 2 } }], // ослепляющий [Ц17]
      [{ diameter: 4, roll: 2, weatherRounds: 0 }], // «или меньше» — 0
    ],
    optional: {
      "0.weatherRounds": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.blocksSensors": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.centre": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
          "0.centre.x": "D-150 C-082: centre передаётся насквозь без чтения x/y (pass-through) — наблюдаемое поведение",
    
      "0.centre.y": "D-150 C-082: centre передаётся насквозь без валидации полей — наблюдаемое поведение",},
    nullable: {
      "0.weatherRounds": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.centre": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    
      "0.centre.x": "D-150 C-082: centre передаётся насквозь без валидации полей — наблюдаемое поведение",
      "0.centre.y": "D-150 C-082: centre передаётся насквозь без валидации полей — наблюдаемое поведение",},
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // centre копируется как есть
      union: {
      "0.centre.x": { types: ["num"], basis: "D-150 C-082: centre передаётся насквозь без валидации полей — наблюдаемое поведение" },
    
      "0.centre.y": { types: ["num"], basis: "D-150 C-082: centre передаётся насквозь без валидации полей — наблюдаемое поведение" },
      "0.centre": { types: ["recordToArray"], basis: "D-150 C-082: centre передаётся насквозь; декорированный массив принимается — наблюдаемое поведение" },},
  });
  fuzzContract(smokeExpiry, {
    name: "smokeExpiry",
    calls: [
      [{ createdRound: 1, createdInitiative: 10, rounds: 3, round: 2, initiative: 5 }], // живо
      [{ createdRound: 1, createdInitiative: 10, rounds: 3, round: 4, initiative: 5 }], // до начала хода создателя
      [{ createdRound: 1, createdInitiative: 10, rounds: 3, round: 4, initiative: 15 }], // исчезло
    ],
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // инициативы не валидируются (сравнение <)
      optional: {
      "0.createdInitiative": "D-150 C-082: поле читается сравнениями; отсутствие даёт наблюдаемое поведение",
    
      "0.initiative": "D-150 C-082: поле читается сравнениями; отсутствие даёт наблюдаемое поведение",},
      nullable: {
      "0.createdInitiative": "D-150 C-082: поле читается сравнениями; null даёт наблюдаемое поведение",
    
      "0.initiative": "D-150 C-082: поле читается сравнениями; null даёт наблюдаемое поведение",},
      union: {
      "0.createdInitiative": { types: ["num"], basis: "D-150 C-082: поле сравнивается/читается; строка даёт наблюдаемое поведение" },
    
      "0.initiative": { types: ["num"], basis: "D-150 C-082: поле сравнивается/читается; строка даёт наблюдаемое поведение" },},
  });
  fuzzContract(smokeBlocks, {
    name: "smokeBlocks",
    calls: [
      [{ blocksSensors: false, thermalSight: false }],
      [{ blocksSensors: false, thermalSight: true }], // тепловизор видит сквозь обычный дым
      [{ blocksSensors: true, thermalSight: true }], // ослепляющий блокирует датчики [Ц17]
    ],
    optional: {
      "0.thermalSight": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },});
});

test("контракт: haywireRollLevel / haywireField / haywireLevelAt / haywireEffects", () => {
  fuzzContract(haywireRollLevel, {
    name: "haywireRollLevel",
    calls: [
      [{ roll: 5 }], // слабый сбой
      [{ roll: 1 }], // поля нет
      [{ roll: 9, haywireMod: -3 }], // мёртвая зона
      [{ roll: 3, haywireMod: 4 }], // серьёзный сбой
    ],
    optional: {
      "0.haywireMod": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(haywireField, {
    name: "haywireField",
    calls: [
      [{ radius: 3, roll: 5 }], // поле создано
      [{ radius: 3, roll: 1 }], // ступень 0 — null
      [{ radius: 3, roll: 5, round: 4 }],
    ],
    optional: {
      "0.round": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.haywireMod": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(haywireLevelAt, {
    name: "haywireLevelAt",
    calls: [
      [{ fields: [{ level: 2, createdRound: 1 }], round: 2 }], // ослабло до 1
      [{ fields: [], round: 1 }], // полей нет
      [{ fields: [{ level: 3, createdRound: 2 }, { level: 1, createdRound: 1 }], round: 2 }], // наибольшая
    ],
  });
  fuzzContract(haywireEffects, {
    name: "haywireEffects",
    calls: [
      [{ level: 0 }],
      [{ level: 1, tech: true }],
      [{ level: 2, tech: true, powerArmor: true, base: 4 }],
      [{ level: 3, tech: true, powerArmor: true, cyborg: true, base: 2 }],
      [{ level: 1, tech: true, primitive: true }], // «Примитивное» — штрафов техники нет
    ],
    optional: {
      "0.tech": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.primitive": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.powerArmor": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.base": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.cyborg": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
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
  fuzzContract(calledShotCheck, {
    name: "calledShotCheck",
    calls: [
      [{ calledShot: true, weapon: {} }],
      [{ calledShot: false, weapon: { spray: true } }],
      [{ calledShot: true, weapon: { blast: false } }],
      [{}],
    ],
    optional: {
      "0.weapon.spray": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.calledShot": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
          "0.weapon.blast": "D-150 C-082: blast опционален (===true проверка) — отсутствие эквивалентно false",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // флаги читаются сравнением === true
    nullable: {
      "0.weapon.spray": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    }
  });
});
