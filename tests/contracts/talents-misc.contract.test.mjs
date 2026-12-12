/**
 * Контракты экспортов talents-misc.mjs (B-064, D-148, C-075): «Рывок сkýлозубом», допуск огня,
 * «Неубиваемый», «Быстрое выхватывание» (OW-COMBAT-TALENTS-MISC). Списки nullable/union/optional —
 * по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  ripperChargeGrant, ripperChargeMove, ripperChargeShot, fireAdmission, neverDie, quickDrawGrants,
} from "../../system/module/data/talents-misc.mjs";

const FATE = { max: 3, value: 1, temporary: [] };

test("контракт: ripperChargeGrant / ripperChargeMove / ripperChargeShot", () => {
  // форма выхода фиксируется обычным тестом карточки; аргументов нет
  fuzzContract(ripperChargeGrant, { name: "ripperChargeGrant", calls: [[]] });
  fuzzContract(ripperChargeMove, {
    name: "ripperChargeMove",
    calls: [
      [{ metres: 10, B: 4, towardEnemy: true }],
      [{ metres: 50, B: 4, towardEnemy: true }], // TOO_FAR
      [{ metres: 10, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: true } }],
      [{ metres: 10, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: false } }], // fell
    ],
    optional: ["0.towardEnemy", "0.roughTerrain"], // флаги необязательные (JSDoc «?»)
  });
  fuzzContract(ripperChargeShot, {
    name: "ripperChargeShot",
    calls: [[{ endsInEnemyMeleeReach: true }], [{ endsInEnemyMeleeReach: false }]],
    // endsInEnemyMeleeReach — обязательный boolean (JSDoc без «?»): delete предъявляется
  });
});

test("контракт: fireAdmission", () => {
  fuzzContract(fireAdmission, {
    name: "fireAdmission",
    calls: [
      [{ target: { immune: [] }, attack: {} }],
      [{ target: { immune: ["fire"] }, attack: { flame: true } }], // FIRE_IMMUNE
      [{ target: { immune: ["fire"] }, attack: { psychicFire: true } }], // FIRE_IMMUNE
      [{ target: { immune: ["fire"] }, attack: { flame: false, psychicFire: false } }], // допущен
    ],
    optional: ["0.attack.flame", "0.attack.psychicFire", "0.target.immune.0"], // delete → «не иммунен»/флага нет
  });
});

test("контракт: neverDie", () => {
  fuzzContract(neverDie, {
    name: "neverDie",
    calls: [
      [{ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: { ok: true }, fate: FATE }],
      [{ category: "stun", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: { ok: true }, fate: FATE }],
      // actionCheck.ok: false — код ошибки из errors[0].code; fate не читается (не задан)
      [{ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: { ok: false, errors: [{ code: "SURPRISED" }] } }],
    ],
    optional: ["1.active.0", "2.active.0", "2.actionCheck.errors.0.code", // delete → «нет признака»
      "0.fate.temporary", "0.fate.temporary.0"], // temporary — необязательный (JSDoc fate: {max, value, temporary?})
  });
});

test("контракт: quickDrawGrants", () => {
  fuzzContract(quickDrawGrants, {
    name: "quickDrawGrants",
    calls: [
      [{ items: [{ id: "сабля", mode: "melee", oneHanded: true }] }],
      [{ items: [{ id: "лазган", weaponClass: "basic" }] }],
      [{ items: [{ id: "тяжёлый болтер" }] }], // не подходит — грантов нет
    ],
    optional: ["0.items.0.mode", "0.items.0.oneHanded", "0.items.0.weaponClass"], // delete → «не подходит»
  });
});
