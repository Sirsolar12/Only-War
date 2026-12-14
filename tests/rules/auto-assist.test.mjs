/**
 * Тест-кейсы карточек: OW-CORE-AUTO-SUCCESS-FAILURE, OW-CORE-ASSIST.
 * Ожидаемые значения — из таблиц «Тест-кейсы» карточек (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { resolveRolledTest, resolveForcedTest } from "../../system/module/dice/auto.mjs";
import { ASSIST_MODIFIER, DEFAULT_MAX_HELPERS, resolveAssistance, applyAssistDegrees } from "../../system/module/dice/assist.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

const pick = r => ({ success: r.success, deg: r.success ? r.dos : r.dof });

test("OW-CORE-AUTO-SUCCESS-FAILURE: тест-кейсы 1–6", () => {
  assert.deepEqual(pick(resolveRolledTest(1, -15)), { success: true, deg: 1 }, "кейс 1");
  assert.deepEqual(pick(resolveRolledTest(100, 130)), { success: false, deg: 1 }, "кейс 2");
  assert.equal(resolveRolledTest(2, -15).success, false, "кейс 3");
  assert.equal(resolveRolledTest(99, 130).success, true, "кейс 4");
  assert.deepEqual(pick(resolveRolledTest(1, 55)), { success: true, deg: 6 }, "кейс 5");
  assert.deepEqual(pick(resolveRolledTest(100, 40)), { success: false, deg: 7 }, "кейс 6");
  assert.equal(resolveRolledTest(1, -15).auto, true);
  assert.equal(resolveRolledTest(1, 55).auto, false, "01 ниже цели — обычный счёт");
  assert.deepEqual(resolveRolledTest(1, -15), { success: true, dos: 1, dof: 0, extra: 0, auto: true });
  assert.deepEqual(resolveRolledTest(100, 100), { success: false, dos: 0, dof: 1, extra: 0, auto: true }, "100 при цели 100");
  for (const bad of [0, 101, 1.5, NaN]) assert.throws(() => resolveRolledTest(bad, 50), RangeError, `roll ${bad}`);
  assert.throws(() => resolveRolledTest(50, NaN), RangeError);
});

test("OW-CORE-AUTO-SUCCESS-FAILURE: тест-кейсы 7–11 (исход без броска, отмена после броска)", () => {
  assert.deepEqual(pick(resolveForcedTest({ success: false })), { success: false, deg: 1 }, "кейс 7: автопровал ГМ");
  assert.deepEqual(resolveForcedTest({ success: true, degrees: 4 }), { success: true, dos: 4, dof: 0, extra: 3, forced: true }, "кейс 8");
  assert.deepEqual(pick(resolveForcedTest({ success: false })), { success: false, deg: 1 }, "кейс 9: Глухота");
  assert.deepEqual(pick(resolveForcedTest({ success: true })), { success: true, deg: 1 }, "кейс 10: D-026");
  assert.deepEqual(pick(resolveRolledTest(1, 40)), { success: true, deg: 4 }, "кейс 11: тест остаётся успешным");
  for (const bad of [{}, { success: "да" }, { success: true, degrees: 0 }, { success: true, degrees: 1.5 }, null]) {
    assert.throws(() => resolveForcedTest(bad), RangeError, JSON.stringify(bad));
  }
});

test("OW-CORE-ASSIST: тест-кейсы 1–10", () => {
  const one = resolveAssistance({ skill: "techUse", action: null }, [{ skillRank: 1 }]);
  assert.deepEqual(one.modifiers, [ASSIST_MODIFIER]);
  assert.equal(testTarget(0, [-40, ...one.modifiers]).total, -30, "кейс 1");

  const c2 = resolveAssistance({}, [{}]);
  const t2 = testTarget(40, [-40, ...c2.modifiers]).target;
  assert.equal(t2, 10, "кейс 2: цель");
  const r2 = applyAssistDegrees({ success: true, dos: 1, dof: 0, extra: 0 }, c2.helpers.length);
  assert.equal(r2.dos, 2, "кейс 2: 1 + 1");

  const c3 = resolveAssistance({ noAssist: true }, [{}]);
  assert.equal(c3.allowed, false, "кейс 3");
  assert.deepEqual(c3.modifiers, []);

  const c4 = resolveAssistance({ skill: "techUse" }, [{ skillRank: 0 }]);
  assert.equal(c4.allowed, false, "кейс 4");
  assert.equal(c4.rejected.length, 1);

  assert.equal(testTarget(0, [60, ...one.modifiers]).total, 60, "кейс 5");

  const c6 = resolveAssistance({}, [{}, {}, {}]);
  assert.equal(c6.helpers.length, DEFAULT_MAX_HELPERS, "кейс 6");
  assert.equal(c6.excess.length, 1);
  assert.equal(resolveAssistance({}, [{}, {}, {}], { maxHelpers: 3 }).helpers.length, 3, "ГМ разрешил больше");

  const c7 = resolveAssistance({}, [{}, {}]);
  const t7 = testTarget(40, [0, ...c7.modifiers]).target;
  assert.equal(t7, 60, "кейс 7: цель");
  assert.equal(applyAssistDegrees({ success: true, dos: 4, dof: 0, extra: 3 }, c7.helpers.length).dos, 5, "кейс 7: +1, не +2");

  const c8 = resolveAssistance({ skill: "techUse", action: "full" }, [{ skillRank: 2 }]);
  assert.equal(c8.helperAction, "full", "кейс 8");

  assert.equal(testTarget(0, [60, -30, ...one.modifiers]).total, 40, "кейс 9");
  assert.equal(testTarget(0, [-60, ...one.modifiers]).total, -50, "кейс 10");
});

test("OW-CORE-ASSIST: реакция/свободное действие, провал, данные", () => {
  for (const action of ["reaction", "free"]) {
    assert.equal(resolveAssistance({ action }, [{}]).allowed, false, action);
  }
  assert.equal(resolveAssistance({ action: "half" }, [{}]).helperAction, "half");
  const fail = { success: false, dos: 0, dof: 2, extra: 1 };
  assert.deepEqual(applyAssistDegrees(fail, 2), fail, "провал не меняется");
  assert.equal(resolveAssistance({ skill: "x" }, [{ skillRank: 0 }, { skillRank: 1 }, { skillRank: 3 }, { skillRank: 2 }]).helpers.length, 2,
    "лимит — среди владеющих умением");
  for (const bad of [-1, 5, 1.5, undefined]) {
    assert.throws(() => resolveAssistance({ skill: "x" }, [{ skillRank: bad }]), RangeError, `rank ${bad}`);
  }
  assert.throws(() => resolveAssistance({}, [], { maxHelpers: -1 }), RangeError);
  assert.equal(resolveAssistance({}, []).allowed, false, "без помощников");
});

// Ревью кода 0f943f0: B1 (валидация) и N1 (полный результат, ветка без помощников).
test("OW-CORE-ASSIST: полный результат и ноль помощников (ревью N1)", () => {
  const ok = { success: true, dos: 1, dof: 0, extra: 0, note: "x" };
  assert.deepEqual(applyAssistDegrees(ok, 1), { success: true, dos: 2, dof: 0, extra: 1, note: "x" }, "+1 dos и +1 extra, прочие поля сохранены");
  assert.deepEqual(applyAssistDegrees(ok, 3), { success: true, dos: 2, dof: 0, extra: 1, note: "x" }, "сколько бы ни было помощников — +1");
  assert.deepEqual(applyAssistDegrees(ok, 0), ok, "0 помощников — успех без изменений");
  assert.deepEqual(ok, { success: true, dos: 1, dof: 0, extra: 0, note: "x" }, "вход не мутирует");
  const fail = { success: false, dos: 0, dof: 2, extra: 1 };
  assert.deepEqual(applyAssistDegrees(fail, 1), fail, "провал не меняется");
  assert.deepEqual(resolveAssistance({}, []), {
    allowed: false, reason: "noHelpers", modifiers: [], helpers: [], rejected: [], excess: [], helperAction: null
  });
});

test("OW-CORE-ASSIST: ошибочные входы — ошибка данных (ревью B1)", () => {
  const ok = { success: true, dos: 1, dof: 0, extra: 0 };
  for (const bad of [NaN, 0.5, -1, undefined, "1", null]) {
    assert.throws(() => applyAssistDegrees(ok, bad), RangeError, `helpersUsed ${String(bad)}`);
  }
  for (const bad of [{ success: true }, {}, null, { success: "true", dos: 1, dof: 0, extra: 0 },
    { success: true, dos: 1, dof: 1, extra: 0 }, { success: false, dos: 1, dof: 1, extra: 0 }, { success: true, dos: NaN, dof: 0, extra: 0 }]) {
    assert.throws(() => applyAssistDegrees(bad, 1), RangeError, JSON.stringify(bad));
  }
  assert.throws(() => resolveAssistance({ action: "teleport" }, [{}]), RangeError, "неизвестное действие");
  assert.throws(() => resolveAssistance(undefined, [{}]), RangeError, "нет объекта теста");
  assert.throws(() => resolveAssistance(null, [{}]), RangeError);
  assert.throws(() => resolveAssistance({}, null), RangeError, "helpers не массив");
  assert.throws(() => resolveAssistance({}, [null]), RangeError, "помощник не объект");
  assert.throws(() => resolveAssistance({ noAssist: "false" }, [{}]), RangeError, "noAssist строкой");
  assert.throws(() => resolveAssistance({ skill: 5 }, [{ skillRank: 1 }]), RangeError, "skill не строка");
  assert.throws(() => resolveAssistance({}, [{}], { maxHelpers: NaN }), RangeError);
  for (const action of ["full", "half", null, undefined]) assert.equal(resolveAssistance({ action }, [{}]).allowed, true, String(action));
});
