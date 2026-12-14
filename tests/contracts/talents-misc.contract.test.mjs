/**
 * Контракты экспортов talents-misc.mjs (B-064, D-148, C-075): «Рывок сkýлозубом», допуск огня,
 * «Неубиваемый», «Быстрое выхватывание» (OW-COMBAT-TALENTS-MISC). Списки nullable/union/optional —
 * по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  ripperChargeGrant, ripperChargeMove, ripperChargeShot, fireAdmission, neverDie, quickDrawGrants,
} from "../../system/module/data/talents-misc.mjs";

const FATE = { max: 3, value: 1, temporary: [] };

test("контракт: ripperChargeGrant / ripperChargeMove / ripperChargeShot", () => {
  // форма выхода фиксируется обычным тестом карточки; аргументов нет
  fuzzContract(ripperChargeGrant, { name: "ripperChargeGrant", calls: [[]] });
    const FB1_0 = "JSDoc talents-misc.mjs:ripperChargeMove — towardEnemy?, roughTerrain? — JSDoc";
  fuzzContract(ripperChargeMove, {
    name: "ripperChargeMove",
    calls: [
      [{ metres: 10, B: 4, towardEnemy: true }],
      [{ metres: 50, B: 4, towardEnemy: true }], // TOO_FAR
      [{ metres: 10, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: true } }],
      [{ metres: 10, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: false } }], // fell
    ],
    optional: { ...ex(FB1_0, ["0.towardEnemy", "0.roughTerrain"]) }, // towardEnemy?, roughTerrain? — JSDoc
  });
  fuzzContract(ripperChargeShot, {
    name: "ripperChargeShot",
    calls: [[{ endsInEnemyMeleeReach: true }], [{ endsInEnemyMeleeReach: false }]],
    // endsInEnemyMeleeReach — обязательный boolean (JSDoc без «?»): delete предъявляется
  });
});

test("контракт: fireAdmission", () => {
    const FB3_0 = "JSDoc talents-misc.mjs:fireAdmission — flame?, psychicFire? — JSDoc; immune обязателен (карточка п. 2, кейс 13; JSDoc без «?», C-084)";
  fuzzContract(fireAdmission, {
    name: "fireAdmission",
    calls: [
      [{ target: { immune: [] }, attack: {} }],
      [{ target: { immune: ["fire"] }, attack: { flame: true } }], // FIRE_IMMUNE
      [{ target: { immune: ["fire"] }, attack: { psychicFire: true } }], // FIRE_IMMUNE
      [{ target: { immune: ["fire"] }, attack: { flame: false, psychicFire: false } }], // допущен
    ],
    optional: { ...ex(FB3_0, ["0.attack.flame", "0.attack.psychicFire"]) }, // flame?, psychicFire? — JSDoc; immune обязателен (карточка п. 2, кейс 13; JSDoc без «?», C-084)
  });
});

test("контракт: neverDie", () => {
    const FB4_0 = "JSDoc talents-misc.mjs:neverDie — temporary? — JSDoc fate {max, value, temporary?}";
  fuzzContract(neverDie, {
    name: "neverDie",
    calls: [
      // Q-272 R4: pool/index/thresholds/d10 заполнены — форма optional-полей предъявляется до
      // семантических возвратов (JSDoc «?»); мёртвые пути 1.active.0/2.* удалены (один аргумент)
      [{ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: { ok: true }, fate: FATE, pool: "permanent", index: 0, thresholds: [5], d10: 7 }],
      [{ category: "stun", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: { ok: true }, fate: FATE, pool: "temporary", index: 1, thresholds: [10], d10: 3 }],
      // actionCheck.ok: false — код ошибки из errors[0].code; fate обязателен (JSDoc) и проверяется
      // до семантических возвратов (D-149, C-080)
      [{ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: { ok: false, errors: [{ code: "SURPRISED" }] }, fate: FATE, pool: "permanent", index: 0, thresholds: [2], d10: 9 }],
    ],
    optional: { ...ex(FB4_0, ["0.pool", "0.index", "0.thresholds",  // pool?/index?/thresholds?/d10? — JSDoc neverDie (Q-272 R4)
      "0.fate.temporary"]) }, // temporary? — JSDoc fate {max, value, temporary?}
  });
});

test("контракт: quickDrawGrants", () => {
    const FB5_0 = "JSDoc talents-misc.mjs:quickDrawGrants — mode?/oneHanded?/weaponClass? — JSDoc (неполные описания предметов)";
  fuzzContract(quickDrawGrants, {
    name: "quickDrawGrants",
    calls: [
      [{ items: [{ id: "сабля", mode: "melee", oneHanded: true }] }],
      [{ items: [{ id: "лазган", weaponClass: "basic" }] }],
      [{ items: [{ id: "тяжёлый болтер" }] }], // не подходит — грантов нет
    ],
    optional: { ...ex(FB5_0, ["0.items.0.mode", "0.items.0.oneHanded", "0.items.0.weaponClass"]) }, // mode?/oneHanded?/weaponClass? — JSDoc (неполные описания предметов)
  });
});
