/**
 * Тест-кейсы карточки OW-COMBAT-HIT-LOCATION. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { reverseRoll, zoneForNumber, hitLocation } from "../../system/module/data/hit-location.mjs";

test("OW-COMBAT-HIT-LOCATION: кейсы 1–10, 15, 16, 19 (перестановка и Таблица 8-3)", () => {
  const cases = [
    [1, 14, 41, "body"], [2, 32, 23, "leftArm"], [3, 20, 2, "head"], [4, 100, 100, "leftLeg"], [5, 10, 1, "head"],
    [6, 58, 85, "rightLeg"], [7, 68, 86, "leftLeg"], [8, 1, 10, "head"], [9, 7, 70, "body"], [10, 3, 30, "leftArm"],
    [15, 31, 13, "rightArm"], [16, 18, 81, "rightLeg"], [19, 21, 12, "rightArm"],
  ];
  for (const [n, roll, reversed, zone] of cases) {
    assert.equal(reverseRoll(roll), reversed, `${n}: перестановка ${roll}`);
    assert.equal(hitLocation({ roll }), zone, `${n}: зона`);
  }
});

test("OW-COMBAT-HIT-LOCATION: кейсы 11, 12, 14, 17, 20 (объявленный, случайная зона, распыление, готовое число)", () => {
  assert.equal(hitLocation({ roll: 14, calledZone: "rightLeg" }), "rightLeg", "11: объявленный выстрел");
  assert.equal(zoneForNumber(41), "body", "12: случайная зона без перестановки");
  assert.equal(hitLocation({ spray: true }), "body", "14: «Распыляющее»");
  assert.equal(hitLocation({ locationNumber: 21 }), "leftArm", "17: 02 → 20 → талант 21, без перестановки");
  assert.equal(hitLocation({ spray: true }), "body", "20: «Чем больше шкаф…» к распылению не применяется (D-038)");
});

test("OW-COMBAT-HIT-LOCATION: кейсы 13, 18, 21 (ошибки данных)", () => {
  for (const roll of [0, 101, 14.5, "14", null]) assert.throws(() => hitLocation({ roll }), RangeError, `13: roll ${roll}`);
  assert.throws(() => reverseRoll(0), RangeError);
  assert.throws(() => zoneForNumber(101), RangeError);
  assert.throws(() => hitLocation({ roll: 14, locationNumber: 41 }), RangeError, "18");
  assert.throws(() => hitLocation({ spray: true, locationNumber: 14 }), RangeError, "21");
  assert.throws(() => hitLocation({}), RangeError, "ни одного входа");
  assert.throws(() => hitLocation({ calledZone: "constructor" }), RangeError);
  assert.throws(() => hitLocation({ calledZone: "head", locationNumber: 5 }), RangeError);
  assert.throws(() => hitLocation({ spray: true, calledZone: "head" }), RangeError);
});
