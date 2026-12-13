/**
 * Контракты экспортов talents-misc.mjs (B-064, D-148/D-150, C-075/C-082): «Рывок сколозубом»,
 * допуск огня, «Неубиваемый», «Быстрое выхватывание» (OW-COMBAT-TALENTS-MISC).
 * Исключения — раздельно по виду мутации, каждое с основанием (D-150).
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
    optional: {
      "0.towardEnemy": "JSDoc: towardEnemy?: boolean (карточка п. 1.2 — подтверждает вызывающая сторона)",
      "0.roughTerrain": "JSDoc: roughTerrain?: boolean (пересечённая местность, D-141 «е»)",
      // agilityTest: условно обязателен при roughTerrain: true (R5/D-150). В вызовах с roughTerrain
      // он присутствует и НЕ optional; в вызовах без roughTerrain его нет.
    },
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
    optional: {
      "0.attack.flame": "JSDoc: flame?: boolean (огненное оружие/боеприпас; отсутствие = false)",
      "0.attack.psychicFire": "JSDoc: psychicFire?: boolean (огненная психосила; отсутствие = false)",
    },
    // target.immune обязателен (карточка п. 2, кейс 13; D-150) — не optional/nullable.
  });
});

test("контракт: neverDie", () => {
  fuzzContract(neverDie, {
    name: "neverDie",
    calls: [
      // нормальный успех
      [{ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: { ok: true }, fate: FATE, pool: "permanent", index: 0, thresholds: [10], d10: 5 }],
      // ранняя ветка: already active
      [{ category: "stun", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: { ok: true }, fate: FATE, pool: "permanent", index: 0, thresholds: [10], d10: 5 }],
      // ранняя ветка: actionCheck.ok false — R4 (D-150): pool/index/thresholds/d10 заполнены до семантического возврата
      [{ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: { ok: false, errors: [{ code: "SURPRISED" }] }, fate: FATE, pool: "permanent", index: 0, thresholds: [10], d10: 5 }],
    ],
    optional: {
      "0.fate.temporary": "JSDoc: fate.temporary? — разовые очки (assertFate default [])",
      "0.pool": "JSDoc: pool?: 'permanent'|'temporary' (default permanent; форма проверяется до возвратов, D-149)",
      "0.index": "JSDoc: index?: number (default 0; форма проверяется до возвратов, D-149)",
      "0.thresholds": "JSDoc: thresholds?: number[] (форма проверяется до возвратов, D-149)",
      "0.d10": "JSDoc: d10?: number (нужен при непустых thresholds; форма проверяется до возвратов, D-149)",
      "0.actionCheck.errors": "JSDoc: errors? — массив ошибок ACTIONS (optionalArray default [])",
      "0.actionCheck.errors.0.code": "JSDoc: code? — код ошибки (может отсутствовать; code берётся из chk.code)",
      "0.actionCheck.code": "JSDoc/код: chk.code? — запасной код ошибки (необязательное поле)",
    },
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
    optional: {
      "0.items.0.mode": "JSDoc: mode?: string (неполное описание предмета)",
      "0.items.0.oneHanded": "JSDoc: oneHanded?: boolean (неполное описание предмета)",
      "0.items.0.weaponClass": "JSDoc: weaponClass?: string (неполное описание предмета)",
    },
  });
});
