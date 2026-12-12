/**
 * Тест-кейсы карточек: OW-CORE-MOVEMENT, OW-CORE-UNNATURAL.
 * Ожидаемые значения — из таблиц «Тест-кейсы» карточек (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { sizeMovementModifier, movementBase, movementRates, isDifficultTerrain } from "../../system/module/data/movement.mjs";
import { unnaturalValue, unnaturalBonus, applyUnnaturalDegrees } from "../../system/module/data/unnatural.mjs";
import { characteristicBonus } from "../../system/module/data/characteristics.mjs";

const m = (r) => [r.half, r.full, r.charge, r.run];

test("OW-CORE-MOVEMENT: тест-кейсы 1–11", () => {
  assert.deepEqual(m(movementRates(movementBase(characteristicBonus(35)))), [3, 6, 9, 18], "кейс 1");
  assert.deepEqual(m(movementRates(movementBase(characteristicBonus(7)))), [0.5, 1, 2, 3], "кейс 2");
  assert.equal(movementBase(4, 5), 5, "кейс 3: B");
  assert.deepEqual(m(movementRates(movementBase(4, 5))), [5, 10, 15, 30], "кейс 3");
  const c4 = movementRates(movementBase(3), { difficultTerrain: true });
  assert.deepEqual(m(c4), [1.5, 3, 4.5, 9], "кейс 4");
  assert.equal(movementBase(1, 2), -1, "кейс 6: B = −1");
  assert.deepEqual(m(movementRates(-1)), [0.5, 1, 2, 3], "кейс 6");
  assert.deepEqual(m(movementRates(movementBase(characteristicBonus(42) + 8))), [12, 24, 36, 72], "кейс 5");
  assert.equal(c4.run, 9, "кейс 7: бег 9 м");
  assert.deepEqual(c4.chargeRunTest, { characteristic: "ag", difficulty: 0, onFailure: "fall" }, "кейс 7: тест Ловкости");
  assert.equal(movementRates(3).chargeRunTest, null, "без пересечённой местности теста нет");
  assert.equal(movementBase(3, 5, { quadrupedLegs: 4 }), 8, "кейс 8");
  assert.deepEqual(m(movementRates(8)), [8, 16, 24, 48], "кейс 8");
  assert.equal(movementBase(3, 4, { quadrupedLegs: 6 }), 8, "кейс 9");
  assert.equal(movementBase(3, 4, { quadrupedLegs: 8 }), 10, "8 ног: B×2+4");
  assert.equal(movementBase(3, 1), 0, "кейс 10: B = 0");
  assert.deepEqual(m(movementRates(0)), [0.5, 1, 2, 3], "кейс 10");
  const hive = isDifficultTerrain({ difficult: true, crowdOnly: true, crowdImmune: true });
  assert.equal(hive, false, "кейс 11");
  assert.equal(movementRates(3, { difficultTerrain: hive }).run, 18, "кейс 11: 18 м");
  assert.equal(isDifficultTerrain({ difficult: true, crowdOnly: true }), true, "не ульевик — толпа пересечённая");
  assert.equal(isDifficultTerrain({ difficult: true, crowdImmune: true }), true, "исключение только для толпы");
  assert.equal(isDifficultTerrain({}), false);
});

test("OW-CORE-MOVEMENT: Таблица 5-6, строки 1–10 Таблицы 1-4, данные", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(sizeMovementModifier), [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6]);
  for (let b = 1; b <= 10; b++) assert.deepEqual(m(movementRates(b)), [b, 2 * b, 3 * b, 6 * b], `B ${b}`);
  assert.deepEqual(m(movementRates(11)), [11, 22, 33, 66], "B > 10: D-022");
  for (const bad of [0, 11, 4.5]) assert.throws(() => sizeMovementModifier(bad), RangeError, `size ${bad}`);
  for (const legs of [2, 5, 4.5]) assert.throws(() => movementBase(3, 4, { quadrupedLegs: legs }), RangeError, `legs ${legs}`);
  assert.throws(() => movementBase(-1), RangeError);
  assert.throws(() => movementRates(1.5), RangeError);
});

const src = (characteristic, x, extra = {}) => ({ characteristic, x, ...extra });
const rage = (x, extra = {}) => src("s", x, { stacks: true, cap: 8, ...extra });

test("OW-CORE-UNNATURAL: тест-кейсы 1–10", () => {
  assert.equal(unnaturalBonus(41, 3), 7, "кейс 1");
  const ok = dos => ({ success: true, dos, dof: 0, extra: dos - 1 });
  assert.equal(applyUnnaturalDegrees(ok(2), 4).dos, 4, "кейс 2");
  assert.equal(applyUnnaturalDegrees(ok(2), 3).dos, 4, "кейс 3: округление вверх");
  const fail = { success: false, dos: 0, dof: 3, extra: 2 };
  assert.deepEqual(applyUnnaturalDegrees(fail, 4), fail, "кейс 4");
  assert.equal(applyUnnaturalDegrees(ok(1), 2).dos, 2, "кейс 5");
  assert.equal(applyUnnaturalDegrees(ok(1), 3).dos, 3, "кейс 6");
  const c7 = unnaturalValue([src("s", 2), src("s", 1, { stacks: true })], "s");
  assert.equal(c7, 3, "кейс 7");
  assert.equal(unnaturalBonus(45, c7), 7, "кейс 7: СБ = floor(Сил/10) + 3");
  const boost = src("s", 1, { stacks: true });
  assert.equal(unnaturalValue([src("s", 3), boost], "s"), 4, "кейс 8");
  assert.equal(unnaturalValue([src("s", 3), { ...boost, active: false }], "s"), 3, "кейс 8: талант кончился");
  assert.equal(unnaturalValue([src("s", 2), src("s", 3)], "s"), 3, "кейс 9");
  const t = unnaturalValue([src("t", 1, { stacks: true })], "t");
  assert.equal(unnaturalBonus(34, t), 4, "кейс 10: БВ для поглощения");
  assert.equal(characteristicBonus(34), 3, "кейс 10: тяжесть ранения — по исходному БВ");
});

test("OW-CORE-UNNATURAL: тест-кейсы 11–16 (D-026, предел источника)", () => {
  const ogryn = [src("s", 2), src("s", 2, { stacks: true }), src("per", 2, { stacks: true }), src("s", 1, { stacks: true })];
  assert.equal(unnaturalValue(ogryn, "s"), 5, "кейс 11: Сила");
  assert.equal(unnaturalValue(ogryn, "per"), 2, "кейс 11: Восприятие");
  const noArmour = [ogryn[0], ogryn[3]];
  assert.equal(unnaturalValue(noArmour, "s"), 3, "кейс 12: доспех снят");
  assert.equal(unnaturalValue([ogryn[0]], "s"), 2, "кейс 12: ранение вылечено");
  assert.equal(unnaturalValue(noArmour, "per"), 0, "кейс 12: Восприятие");
  const c13 = [src("s", 1), src("s", 2), src("ag", 1, { stacks: true })];
  assert.equal(unnaturalValue(c13, "s"), 2, "кейс 13: Сила");
  assert.equal(unnaturalValue(c13, "ag"), 1, "кейс 13: Ловкость");
  assert.equal(unnaturalValue([src("s", 7), rage(2)], "s"), 8, "кейс 14");
  assert.equal(unnaturalValue([src("s", 8), rage(1)], "s"), 8, "кейс 15");
  assert.equal(unnaturalValue([src("s", 9), rage(1)], "s"), 9, "кейс 16");
});

test("OW-CORE-UNNATURAL: тест-кейсы 17–21 (D-029)", () => {
  const feat = src("s", 2, { stacks: true });
  assert.equal(unnaturalValue([src("s", 7), rage(1), feat], "s"), 9, "кейс 17: «Силач» после гнева");
  assert.equal(unnaturalValue([src("s", 7), rage(1), { ...feat, active: false }], "s"), 8, "кейс 17: ход кончился");
  const armour = src("s", 2, { stacks: true });
  assert.equal(unnaturalValue([src("s", 6), armour, rage(1)], "s"), 8, "кейс 18: гнев дал 0");
  assert.equal(unnaturalValue([src("s", 6), rage(1)], "s"), 7, "кейс 18: доспех снят");
  assert.equal(unnaturalValue([src("s", 6), rage(3)], "s"), 8, "кейс 19");
  assert.equal(unnaturalValue([src("s", 6), rage(3, { active: false })], "s"), 6, "кейс 19: конец сцены");
  assert.equal(unnaturalValue([feat, rage(1), src("s", 7)], "s"), 9, "кейс 20: обратный порядок");
  assert.throws(() => unnaturalValue([rage(1), rage(2)], "s"), RangeError, "кейс 21");
  assert.equal(unnaturalValue([rage(1), src("t", 1, { stacks: true, cap: 8 })], "s"), 1, "предел на другой характеристике не мешает");
});

test("OW-CORE-UNNATURAL: данные источников", () => {
  assert.equal(unnaturalValue([], "s"), 0);
  for (const x of [-1, 1.5, NaN]) assert.throws(() => unnaturalValue([src("s", x)], "s"), RangeError, `x ${x}`);
  assert.throws(() => unnaturalValue([src("s", 1, { cap: 8 })], "s"), RangeError, "предел без права сложения");
  assert.throws(() => unnaturalValue([src("s", 1, { stacks: true, cap: -1 })], "s"), RangeError);
  assert.throws(() => unnaturalBonus(40, -1), RangeError);
  assert.throws(() => applyUnnaturalDegrees({ success: true, dos: 1, dof: 0, extra: 0 }, 1.5), RangeError);
});

// Ревью кода 0f943f0: B2, B3 (валидация) и N1 (полный результат).
test("OW-CORE-MOVEMENT: флаги местности — только boolean (ревью B2)", () => {
  for (const bad of ["false", "true", 1, 0, null, NaN]) {
    assert.throws(() => movementRates(3, { difficultTerrain: bad }), RangeError, `difficultTerrain ${String(bad)}`);
    assert.throws(() => isDifficultTerrain({ difficult: bad }), RangeError, `difficult ${String(bad)}`);
    assert.throws(() => isDifficultTerrain({ difficult: true, crowdOnly: bad }), RangeError, `crowdOnly ${String(bad)}`);
    assert.throws(() => isDifficultTerrain({ difficult: true, crowdOnly: true, crowdImmune: bad }), RangeError, `crowdImmune ${String(bad)}`);
  }
  assert.deepEqual(m(movementRates(3)), m(movementRates(3, { difficultTerrain: false })), "по умолчанию — обычная местность");
  assert.equal(isDifficultTerrain(), false);
  assert.equal(isDifficultTerrain({ difficult: true }), true);
  assert.equal(isDifficultTerrain({ difficult: true, crowdOnly: true, crowdImmune: true }), false);
});

test("OW-CORE-UNNATURAL: валидация значения, источников и результата (ревью B3)", () => {
  for (const bad of [NaN, undefined, "41", -1, 4.5, null]) {
    assert.throws(() => unnaturalBonus(bad, 3), RangeError, `value ${String(bad)}`);
  }
  assert.throws(() => unnaturalValue([{ characteristic: "s", x: 2 }, { characteristic: "s", x: 3, stacks: "false" }], "s"), RangeError, "stacks строкой");
  assert.throws(() => unnaturalValue([{ characteristic: "s", x: 2, active: "no" }], "s"), RangeError, "active строкой");
  assert.throws(() => unnaturalValue([{ x: 3 }], "s"), RangeError, "нет characteristic");
  assert.throws(() => unnaturalValue([{ characteristic: "t", x: NaN }], "s"), RangeError, "чужой источник тоже проверяется");
  assert.throws(() => unnaturalValue([null], "s"), RangeError);
  assert.throws(() => unnaturalValue(null, "s"), RangeError);
  assert.throws(() => unnaturalValue([], ""), RangeError);
  assert.throws(() => applyUnnaturalDegrees({ success: true }, 3), RangeError, "неполный результат");
  assert.throws(() => applyUnnaturalDegrees({ success: true, dos: 1, dof: 0, extra: 0 }, NaN), RangeError);
  assert.equal(unnaturalValue([{ characteristic: "s", x: 2, stacks: false, active: true, cap: null }], "s"), 2, "явные корректные флаги");
});

test("OW-CORE-UNNATURAL: полный результат +ceil(X/2) (ревью N1)", () => {
  const ok = { success: true, dos: 2, dof: 0, extra: 1, note: "x" };
  assert.deepEqual(applyUnnaturalDegrees(ok, 3), { success: true, dos: 4, dof: 0, extra: 3, note: "x" }, "X 3 → +2 dos и +2 extra");
  assert.deepEqual(applyUnnaturalDegrees(ok, 0), ok, "X 0 — без изменений");
  assert.deepEqual(ok, { success: true, dos: 2, dof: 0, extra: 1, note: "x" }, "вход не мутирует");
  const fail = { success: false, dos: 0, dof: 1, extra: 0 };
  assert.deepEqual(applyUnnaturalDegrees(fail, 4), fail, "провал не меняется");
});

// B-064 C-069 (критерии Q-263): верхние записи-опции — null/массив/строка — RangeError;
// quadrupedLegs: null — «не четвероногое» (JSDoc number|null) — прежнее поведение
test("OW-CORE-MOVEMENT/UNNATURAL B-064/C-069: opts-записи (quadrupedLegs, difficultTerrain, флаги) — null и чужие формы — RangeError", () => {
  assert.throws(() => movementBase(3, 4, null), RangeError, "movementBase opts null — RangeError");
  assert.throws(() => movementBase(3, 4, Object.assign([], { quadrupedLegs: 6 })), RangeError, "movementBase opts-массив — RangeError");
  assert.throws(() => movementRates(3, null), RangeError, "movementRates opts null — RangeError");
  assert.throws(() => movementRates(3, { difficultTerrain: null }), RangeError, "difficultTerrain null — RangeError");
  assert.throws(() => isDifficultTerrain(null), RangeError, "isDifficultTerrain null — RangeError");
  assert.throws(() => isDifficultTerrain(Object.assign([], { difficult: true })), RangeError, "isDifficultTerrain-массив — RangeError");
  assert.throws(() => isDifficultTerrain({ difficult: "да" }), RangeError, "difficult строка — RangeError");
  assert.equal(movementBase(3).quadrupedLegs === undefined || typeof movementBase(3) === "number", true, "без opts — прежнее поведение");
  assert.equal(movementBase(3, 4, { quadrupedLegs: null }), 3, "quadrupedLegs: null — прежнее поведение (БЛ 3, размер 4 → +0)");
  assert.deepEqual(movementRates(4, { difficultTerrain: true }).half, 2, "пересечённая — прежнее поведение");
  assert.throws(() => applyUnnaturalDegrees(null, 2), RangeError, "applyUnnaturalDegrees null — RangeError");
  assert.throws(() => unnaturalValue(null, "s"), RangeError, "unnaturalValue sources null — RangeError");
});
