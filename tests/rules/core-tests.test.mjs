/**
 * Тест-кейсы карточек: OW-CORE-DEGREES, OW-CORE-CHAR-BONUS, OW-CORE-DIFFICULTY.
 * Ожидаемые значения — из таблиц «Тест-кейсы» карточек (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDegrees } from "../../system/module/dice/degrees.mjs";
import { characteristicBonus, effectiveCharacteristic } from "../../system/module/data/characteristics.mjs";
import { DIFFICULTIES, MODIFIER_CAP, sumModifiers, testTarget } from "../../system/module/dice/modifiers.mjs";

test("OW-CORE-DEGREES: тест-кейсы 1–7", () => {
  const cases = [
    [12, 55, true, 5], [55, 55, true, 1], [46, 55, true, 1], [45, 55, true, 2],
    [56, 55, false, 1], [75, 55, false, 3]
  ];
  for (const [roll, target, success, deg] of cases) {
    const r = computeDegrees(roll, target);
    assert.equal(r.success, success, `${roll}/${target}`);
    assert.equal(success ? r.dos : r.dof, deg, `${roll}/${target}`);
    assert.equal(success ? r.dof : r.dos, 0, `${roll}/${target}: ровно одно из dos/dof > 0`);
  }
  const r7 = computeDegrees(12, 55);
  assert.equal(r7.extra, 4, "кейс 7: дополнительные ступени = dos − 1");
});

test("OW-CORE-DEGREES: цель вне шкалы 1–100 (без механики 01/100)", () => {
  assert.deepEqual(computeDegrees(50, -20), { success: false, dos: 0, dof: 8, extra: 7 });
  assert.deepEqual(computeDegrees(50, 130), { success: true, dos: 9, dof: 0, extra: 8 });
});

test("OW-CORE-CHAR-BONUS: тест-кейсы 1–8", () => {
  for (const [v, b] of [[42, 4], [40, 4], [39, 3], [9, 0], [100, 10], [41, 4]]) {
    assert.equal(characteristicBonus(v), b, `value ${v}`);
  }
  assert.equal(effectiveCharacteristic(34, 5), 29);
  assert.equal(characteristicBonus(effectiveCharacteristic(34, 5)), 2);
  assert.equal(effectiveCharacteristic(4, 10), 0, "не ниже нуля");
  assert.equal(characteristicBonus(effectiveCharacteristic(4, 10)), 0);
  assert.equal(characteristicBonus(125), 12, "без верхнего предела");
});

test("OW-CORE-DIFFICULTY: 13 уровней Таблицы 1-3", () => {
  assert.equal(Object.keys(DIFFICULTIES).length, 13);
  assert.equal(DIFFICULTIES.trivial, 60);
  assert.equal(DIFFICULTIES.challenging, 0);
  assert.equal(DIFFICULTIES.hard, -20);
  assert.equal(DIFFICULTIES.hellish, -60);
  assert.equal(MODIFIER_CAP, 60);
});

test("OW-CORE-DIFFICULTY: тест-кейсы 1–7", () => {
  assert.equal(testTarget(38, [DIFFICULTIES.hard]).target, 18, "кейс 1: Инт 38, сложный");
  assert.equal(sumModifiers([60, 20]).total, 60, "кейс 2");
  assert.equal(sumModifiers([60, 20]).capped, true);
  assert.equal(sumModifiers([-60, -30]).total, -60, "кейс 3");
  assert.equal(sumModifiers([30, -20]).total, 10, "кейс 4");
  assert.equal(sumModifiers([30, -20]).capped, false);
  const k5 = testTarget(40, [30, 10, 30]);
  assert.deepEqual([k5.total, k5.target], [60, 100], "кейс 5");
  const k6 = testTarget(30, [30, DIFFICULTIES.elementary]);
  assert.deepEqual([k6.total, k6.target], [60, 90], "кейс 6 (D-017: ранг в пределе)");
  assert.equal(sumModifiers([-20, DIFFICULTIES.punishing]).total, -60, "кейс 7");
  assert.equal(testTarget(20, [-60]).target, -40, "цель не ограничена снизу");
  assert.equal(testTarget(80, [60]).target, 140, "цель не ограничена сверху");
  assert.deepEqual(sumModifiers([60, 20]), { raw: 80, total: 60, capped: true }, "данные для показа слагаемых");
});
