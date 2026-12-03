/**
 * Тест-кейсы карточек: OW-CORE-OPPOSED, OW-CORE-EXTENDED (результаты сторон считаются через OW-CORE-DEGREES).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeDegrees } from "../../system/module/dice/degrees.mjs";
import { characteristicBonus } from "../../system/module/data/characteristics.mjs";
import { resolveOpposed } from "../../system/module/dice/opposed.mjs";
import { startExtendedTest, advanceExtendedTest } from "../../system/module/dice/extended.mjs";

/** Сторона состязательного теста: характеристика = цель (без модификаторов). */
const side = (target, roll, characteristic = target) =>
  ({ ...computeDegrees(roll, target), bonus: characteristicBonus(characteristic), roll });

test("OW-CORE-OPPOSED: тест-кейсы 1–9", () => {
  assert.equal(resolveOpposed(side(36, 34), side(45, 13)).winner, "b", "кейс 1");
  assert.equal(resolveOpposed(side(34, 11), side(29, 28)).winner, "a", "кейс 2");
  assert.equal(resolveOpposed(side(40, 35), side(60, 65)).winner, "a", "кейс 3");
  assert.equal(resolveOpposed(side(42, 38), side(35, 31)).winner, "a", "кейс 4");
  assert.equal(resolveOpposed(side(42, 40), side(47, 45)).winner, "a", "кейс 5");
  assert.deepEqual(resolveOpposed(side(30, 50), side(30, 70)), { winner: null, outcome: "bothFailed" }, "кейс 6: решает ГМ");
  const k7 = resolveOpposed(side(50, 10), side(40, 35));
  assert.deepEqual([k7.winner, k7.dos], ["a", 5], "кейс 7: свои ступени, не разница");
  assert.deepEqual(resolveOpposed(side(40, 25), side(40, 25)), { winner: null, outcome: "reroll" }, "кейс 9");
  const a = side(45, 20);
  const crowd = [side(30, 25), side(30, 40), side(50, 15)].map(b => resolveOpposed(a, b).winner);
  assert.deepEqual(crowd, ["a", "a", "b"], "кейс 8: толпа — сравнение с каждым");
});

test("OW-CORE-EXTENDED: тест-кейсы 1–3", () => {
  const run = (goal, results) => results.reduce((s, r) => advanceExtendedTest(s, r), startExtendedTest(goal));
  const ok = dos => ({ success: true, dos, dof: 0 });
  const fail = dof => ({ success: false, dos: 0, dof });
  const k1 = run(4, [ok(1), fail(2), ok(1), ok(2)]);
  assert.deepEqual([k1.accumulated, k1.rolls, k1.done], [4, 4, true], "кейс 1");
  const k2 = run(4, [ok(4)]);
  assert.deepEqual([k2.rolls, k2.done], [1, true], "кейс 2");
  const k3 = run(7, [ok(3), fail(1), ok(2), ok(3)]);
  assert.deepEqual([k3.accumulated, k3.rolls, k3.done], [8, 4, true], "кейс 3");
  const partial = run(7, [ok(3), fail(1)]);
  assert.deepEqual([partial.accumulated, partial.rolls, partial.done], [3, 2, false], "провал ничего не отнимает");
});
