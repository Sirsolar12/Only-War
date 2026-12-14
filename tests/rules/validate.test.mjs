/**
 * Общие проверки входных данных (system/module/data/validate.mjs) — без игровых правил.
 * Результат теста — по OW-CORE-DEGREES: extra = dos − 1 (успех) или dof − 1 (провал).
 * Публичные пути через карточки: OW-CORE-ASSIST, OW-CORE-UNNATURAL, OW-CHAR-FATE.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { optionalBool, requireObject, requireInt, assertTestResult, requireRecord, optionalObject, optionalArray, requireArray, requireBool, show } from "../../system/module/data/validate.mjs";
import { applyAssistDegrees, resolveAssistance } from "../../system/module/dice/assist.mjs";
import { applyUnnaturalDegrees, unnaturalValue } from "../../system/module/data/unnatural.mjs";
import { fateExtraDegree, canFateReroll } from "../../system/module/data/fate.mjs";

test("show: не вызывает пользовательское преобразование значения (D-157 п. 2, Q-283 2.8)", () => {
  const throwingToPrimitive = { [Symbol.toPrimitive]() { throw new TypeError("toPrimitive вызван"); } };
  const throwingToString = { toString() { throw new TypeError("toString вызван"); } };
  const throwingValueOf = { valueOf() { throw new TypeError("valueOf вызван"); } };
  // объекты: всегда литерал, без обращения к прототипу и без вызова пользовательских хуков
  assert.equal(show(Object.create(null)), "[object]");
  assert.equal(show({ toString: "not callable" }), "[object]");
  assert.equal(show(throwingToPrimitive), "[object]");
  assert.equal(show(throwingToString), "[object]");
  assert.equal(show(throwingValueOf), "[object]");
  assert.equal(show([1, 2]), "[array]");
  assert.equal(show(() => 0), "[function]");
  // Symbol — через .description, примитивы — через typeof (пользовательского кода нет)
  assert.equal(show(Symbol("s")), "Symbol(s)");
  assert.equal(show(Symbol.for("s")), "Symbol(s)");
  assert.equal(show(Symbol()), "Symbol()");
  assert.equal(show(null), "null");
  assert.equal(show(undefined), "undefined");
  assert.equal(show(42), "42");
  assert.equal(show(true), "true");
  assert.equal(show(false), "false");
  assert.equal(show(10n), "10");
  assert.equal(show("текст"), '"текст"');
});

test("show: сообщения валидаторов — RangeError, а не TypeError (Q-283 2.8)", () => {
  const bad = { toString: "not callable" };
  assert.throws(() => requireBool(bad, "флаг"), RangeError);
  assert.throws(() => requireArray(bad, "список"), RangeError);
  assert.throws(() => requireInt(bad, "число", 0), RangeError);
  assert.throws(() => optionalBool(bad, "флаг"), RangeError);
  const throwingToPrimitive = { [Symbol.toPrimitive]() { throw new TypeError("toPrimitive"); } };
  assert.throws(() => requireInt(throwingToPrimitive, "число", 0), RangeError);
  assert.throws(() => requireBool(Object.create(null), "флаг"), RangeError);
});

test("assertTestResult: корректные результаты проходят", () => {
  for (const ok of [
    { success: true, dos: 1, dof: 0, extra: 0 }, { success: true, dos: 5, dof: 0, extra: 4 },
    { success: false, dos: 0, dof: 1, extra: 0 }, { success: false, dos: 0, dof: 3, extra: 2 }
  ]) assert.equal(assertTestResult(ok), ok);
});

test("assertTestResult: каждое поле и каждый инвариант по отдельности (ревью N4, R1)", () => {
  const bad = [
    [{ success: true, dos: 1, dof: 0, extra: 99 }, "R1: extra ≠ dos − 1"],
    [{ success: false, dos: 0, dof: 1, extra: 99 }, "R1: extra ≠ dof − 1"],
    [{ success: true, dos: 3, dof: 0, extra: 0 }, "extra меньше"],
    [{ success: false, dos: 0, dof: NaN, extra: 0 }, "dof NaN"],
    [{ success: false, dos: 0, extra: 0 }, "нет dof"],
    [{ success: false, dos: 0, dof: 1.5, extra: 0 }, "dof дробь"],
    [{ success: true, dos: 1, dof: 0 }, "нет extra"],
    [{ success: true, dos: 1, dof: 0, extra: NaN }, "extra NaN"],
    [{ success: true, dos: 0, dof: 0, extra: 0 }, "успех без ступеней"],
    [{ success: false, dos: 0, dof: 0, extra: 0 }, "провал без ступеней"],
    [{ success: true, dos: 1, dof: 1, extra: 0 }, "успех с dof"],
    [{ success: false, dos: 1, dof: 1, extra: 0 }, "провал с dos"],
    [{ success: 1, dos: 1, dof: 0, extra: 0 }, "success не boolean"],
    [[], "массив"], [null, "null"], ["x", "строка"]
  ];
  for (const [r, why] of bad) assert.throws(() => assertTestResult(r), RangeError, why);
});

test("N4-rest: dos/dof строкой или boolean отвергаются (третье ревью кода)", () => {
  // Остальные поля согласованы: без requireInt такие объекты прошли бы сравнения через приведение типов.
  const bad = [
    [{ success: true, dos: "1", dof: 0, extra: 0 }, "dos строка"],
    [{ success: true, dos: true, dof: 0, extra: 0 }, "dos boolean"],
    [{ success: false, dos: 0, dof: "1", extra: 0 }, "dof строка"],
    [{ success: false, dos: 0, dof: true, extra: 0 }, "dof boolean"]
  ];
  for (const [r, why] of bad) {
    assert.throws(() => assertTestResult(r), RangeError, why);
    assert.throws(() => applyAssistDegrees(r, 1), RangeError, `ASSIST: ${why}`);
    assert.throws(() => applyUnnaturalDegrees(r, 3), RangeError, `UNNATURAL: ${why}`);
    assert.throws(() => canFateReroll(r), RangeError, `FATE переброс: ${why}`);
  }
  assert.throws(() => fateExtraDegree(bad[0][0]), RangeError, "FATE: dos строка");
});

test("R1 через публичные пути: противоречивый extra отвергается", () => {
  const bad = { success: true, dos: 1, dof: 0, extra: 99 };
  assert.throws(() => applyAssistDegrees(bad, 1), RangeError, "ASSIST");
  assert.throws(() => applyUnnaturalDegrees(bad, 3), RangeError, "UNNATURAL");
  assert.throws(() => fateExtraDegree(bad), RangeError, "FATE");
  assert.throws(() => canFateReroll({ success: false, dos: 0, dof: 1, extra: 99 }), RangeError, "FATE переброс");
});

test("R2: rerolledByFate проверяется при любом исходе", () => {
  const ok = { success: true, dos: 1, dof: 0, extra: 0 };
  const fail = { success: false, dos: 0, dof: 1, extra: 0 };
  for (const bad of ["true", "false", NaN, null, 1]) {
    assert.throws(() => canFateReroll(ok, { rerolledByFate: bad }), RangeError, `успех, ${String(bad)}`);
    assert.throws(() => canFateReroll(fail, { rerolledByFate: bad }), RangeError, `провал, ${String(bad)}`);
  }
  assert.equal(canFateReroll(ok), false);
  assert.equal(canFateReroll(ok, { rerolledByFate: false }), false);
  assert.equal(canFateReroll(fail), true);
  assert.equal(canFateReroll(fail, { rerolledByFate: true }), false);
});

test("requireObject / requireInt / optionalBool (ревью N4)", () => {
  for (const bad of [[], null, undefined, 5, "x"]) assert.throws(() => requireObject(bad, "v"), RangeError, String(bad));
  assert.deepEqual(requireObject({ a: 1 }, "v"), { a: 1 });
  assert.throws(() => resolveAssistance([], []), RangeError, "массив вместо теста");
  assert.throws(() => resolveAssistance({}, [[]]), RangeError, "массив вместо помощника");
  assert.throws(() => unnaturalValue([[]], "s"), RangeError, "массив вместо источника");
  assert.throws(() => applyAssistDegrees([], 1), RangeError, "массив вместо результата");
  for (const bad of [NaN, -1, 1.5, "1", null, undefined]) assert.throws(() => requireInt(bad, "v"), RangeError, String(bad));
  assert.equal(requireInt(0, "v"), 0);
  assert.equal(requireInt(-3, "v", -5), -3);
  for (const bad of ["true", 0, 1, null, NaN]) assert.throws(() => optionalBool(bad, "v"), RangeError, String(bad));
  assert.equal(optionalBool(undefined, "v"), false);
  assert.equal(optionalBool(undefined, "v", true), true);
  assert.equal(optionalBool(true, "v"), true);
  assert.equal(optionalBool(false, "v", true), false);
});

// B-064 (C-066): новые помощники; тесты выше восстановлены аналитиком — C-066 их ошибочно удалила.
test("B-064 C-066: requireRecord — объект-запись, не null и не массив (синоним requireObject)", () => {
  const rec = { a: 1 };
  assert.equal(requireRecord(rec, "x"), rec, "синоним requireObject: возвращает тот же объект");
  assert.deepEqual(requireRecord({ a: 1 }, "x"), { a: 1 });
  for (const bad of [null, [], "rec", 7, undefined]) {
    assert.throws(() => requireRecord(bad, "x"), RangeError, `requireRecord ${String(bad)} — RangeError`);
  }
});

test("B-064 C-066: optionalObject — undefined → fallback; null/массив/примитив — RangeError", () => {
  assert.deepEqual(optionalObject(undefined, "x"), {}, "отсутствие → {}");
  assert.deepEqual(optionalObject(undefined, "x", { days: 7 }), { days: 7 }, "отсутствие → fallback");
  assert.deepEqual(optionalObject({ a: 1 }, "x"), { a: 1 }, "запись проходит");
  for (const bad of [null, [], "rec", 7]) {
    assert.throws(() => optionalObject(bad, "x"), RangeError, `optionalObject ${String(bad)} — RangeError`);
  }
});

test("B-064 C-066: optionalArray — undefined → fallback; null/запись/примитив — RangeError", () => {
  assert.deepEqual(optionalArray(undefined, "x"), [], "отсутствие → []");
  assert.deepEqual(optionalArray(undefined, "x", [1]), [1], "отсутствие → fallback");
  assert.deepEqual(optionalArray([1], "x"), [1], "массив проходит");
  for (const bad of [null, {}, "list", 7]) {
    assert.throws(() => optionalArray(bad, "x"), RangeError, `optionalArray ${String(bad)} — RangeError`);
  }
});

test("B-064 C-067: requireArray — обязательный массив; undefined/null/запись/примитив — RangeError", () => {
  const arr = [1, 2];
  assert.equal(requireArray(arr, "x"), arr, "массив возвращается как есть");
  assert.deepEqual(requireArray([], "x"), [], "пустой массив проходит");
  for (const bad of [undefined, null, {}, "list", 7]) {
    assert.throws(() => requireArray(bad, "x"), RangeError, `requireArray ${String(bad)} — RangeError`);
  }
});

test("B-064 C-071: requireBool — строго true/false; undefined/null/строка/число — RangeError", () => {
  assert.equal(requireBool(true, "x"), true, "true проходит");
  assert.equal(requireBool(false, "x"), false, "false проходит");
  for (const bad of [undefined, null, "true", 1, 0]) {
    assert.throws(() => requireBool(bad, "x"), RangeError, `requireBool ${String(bad)} — RangeError`);
  }
});
