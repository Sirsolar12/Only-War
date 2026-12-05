/**
 * Тест-кейсы карточки OW-COMBAT-CRITICAL, п. 8 (урон характеристикам, потери, Таблица 8-6).
 * Ожидаемые значения — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assertCharState, currentCharValue, currentCharBonus, applyCharDamage, applyCharLoss,
  recoverCharDamage, applyPermanentCharSet, zeroCharEffect
} from "../../system/module/data/char-damage.mjs";

const C = (base, permLoss = 0, damage = 0) => ({ base, permLoss, damage });

test("OW-COMBAT-CRITICAL: кейсы 22, 23 (временный урон и восстановление)", () => {
  const t = applyCharDamage(C(35), 7);
  assert.equal(currentCharValue(t), 28);
  assert.equal(currentCharBonus(t), 2);
  const t3 = recoverCharDamage(t, 3);
  assert.equal(currentCharValue(t3), 31, "22: через 3 часа");
  assert.equal(currentCharBonus(t3), 3);

  let s = applyCharDamage(C(30), 3), ag = applyCharDamage(C(35), 3);
  s = recoverCharDamage(s, 1); ag = recoverCharDamage(ag, 1);
  assert.deepEqual([s.damage, ag.damage], [2, 2], "23: через час по 2");
  assert.deepEqual([recoverCharDamage(s, 2).damage, recoverCharDamage(ag, 2).damage], [0, 0], "23: всё снято через 3 часа");
});

test("OW-COMBAT-CRITICAL: кейсы 24, 25, 34 (до нуля, D-085, D-083 «з», «л»)", () => {
  const ag = applyCharDamage(C(12), 15);
  assert.deepEqual(ag, C(12, 0, 12));
  assert.equal(currentCharValue(ag), 0);
  assert.deepEqual(zeroCharEffect("ag", 0), { paralysed: true, helpless: true, noActions: true }, "24");
  const ag1 = recoverCharDamage(ag, 1);
  assert.equal(currentCharValue(ag1), 1);
  assert.equal(zeroCharEffect("ag", currentCharValue(ag1)), null, "24: эффект снят");

  const t = applyCharLoss(C(8), 9);
  assert.deepEqual(t, C(8, 8, 0));
  assert.deepEqual(zeroCharEffect("t", currentCharValue(t)), { death: true }, "25: смерть");

  const ag34 = applyCharLoss(C(35, 0, 34), 5);
  assert.deepEqual(ag34, C(35, 5, 30), "34: потеря целиком, урон обрезан");
  assert.equal(currentCharValue(ag34), 0);
  assert.equal(currentCharValue(recoverCharDamage(ag34, 30)), 30, "34: через 30 часов");
});

test("OW-COMBAT-CRITICAL: кейсы 26, 35 (Таблица 8-6, charSet permanent D-086 «а»)", () => {
  assert.deepEqual(zeroCharEffect("per", 0), { senseless: true, testPenalty: { value: -30, except: ["t"] } });
  assert.deepEqual(zeroCharEffect("wp", 0), { unconscious: true });
  assert.deepEqual(zeroCharEffect("ws", 0), { testsBanned: "ws" });
  assert.deepEqual(zeroCharEffect("s", 0), { unconscious: true });
  assert.deepEqual(zeroCharEffect("int", 0), { coma: true, helpless: true });
  assert.deepEqual(zeroCharEffect("fel", 0), { catatonia: true, testsBanned: "fel" });
  assert.equal(zeroCharEffect("per", 5), null);
  assert.throws(() => zeroCharEffect("luck", 0), RangeError);

  const r1 = applyPermanentCharSet(C(35, 0, 15), 6, { op: ">", value: 10 });
  assert.equal(r1.applied, true);
  assert.deepEqual(r1.state, C(35, 29, 0), "35: permLoss 29, damage 0");
  assert.equal(currentCharValue(r1.state), 6);
  assert.equal(currentCharValue(recoverCharDamage(r1.state, 5)), 6, "35: после восстановления 6");
  const r2 = applyPermanentCharSet(C(30, 0, 20), 6, { op: ">", value: 10 });
  assert.equal(r2.applied, false, "35: условие не выполнено");
  assert.deepEqual(r2.state, C(30, 0, 20));
});

test("OW-COMBAT-CRITICAL: charHalve (D-114 «к»), временный charSet, ошибки данных", () => {
  assert.equal(currentCharValue(C(35, 0, 4), { halved: true }), 16, "(35 − 4) / 2 = 15,5 → 16");
  assert.equal(currentCharValue(C(35, 29, 0), { halved: true }), 3, "charHalve поверх постоянного charSet");
  assert.equal(currentCharValue(C(40), { setValue: 10 }), 10);
  assert.throws(() => currentCharValue(C(40), { halved: true, setValue: 10 }), RangeError);
  assert.throws(() => assertCharState(C(10, 11, 0)), RangeError);
  assert.throws(() => assertCharState(C(10, 5, 6)), RangeError);
  assert.throws(() => applyCharDamage(C(10), -1), RangeError);
  assert.throws(() => applyPermanentCharSet(C(10), 11), RangeError);
  assert.deepEqual(applyCharDamage(C(10, 4, 0), 99), C(10, 4, 6), "урон не ниже 0");
});
