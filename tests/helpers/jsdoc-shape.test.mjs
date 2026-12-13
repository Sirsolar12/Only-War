/**
 * Самотесты разбора JSDoc (D-152, C-086): каждая конструкция грамматики, каждый запрещённый
 * тип, неразбираемые типы с файлом/функцией/параметром, тегированный union (правило 6) и
 * обходы `optionalPaths`/`typeAtPath`.
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  parseType, conforms, findMismatch, parseParamsFromSource, parseModuleParams,
  optionalPaths, typeAtPath, JsdocShapeError,
} from "./jsdoc-shape.mjs";

const CTX = { file: "tests/helpers/fake.mjs", fn: "fake" };

/** Разбор с явным набором @typedef (для ссылок без файла). */
function parse(text, typedefs = new Map()) {
  return parseType(text, CTX, { typedefTexts: typedefs, parsed: new Map(), inProgress: new Set() });
}

test("грамматика: примитивы number/string/boolean/null/undefined", () => {
  assert.ok(conforms(parse("number"), 3));
  assert.ok(!conforms(parse("number"), "3"));
  assert.ok(!conforms(parse("number"), null));
  assert.ok(conforms(parse("string"), "x"));
  assert.ok(!conforms(parse("string"), 7));
  assert.ok(conforms(parse("boolean"), false));
  assert.ok(!conforms(parse("boolean"), "yes"));
  assert.ok(conforms(parse("null"), null));
  assert.ok(!conforms(parse("null"), undefined));
  assert.ok(conforms(parse("undefined"), undefined));
  assert.ok(!conforms(parse("undefined"), null));
});

test("грамматика: литералы строки, числа и boolean в объединении", () => {
  const t = parse("'single'|'burst'|'spray'");
  assert.ok(conforms(t, "single"));
  assert.ok(conforms(t, "burst"));
  assert.ok(!conforms(t, "melee"));
  assert.ok(conforms(parse("5"), 5));
  assert.ok(!conforms(parse("5"), 6));
  const n = parse("'all'|'none'|null");
  assert.ok(conforms(n, "all"));
  assert.ok(conforms(n, null));
  assert.ok(!conforms(n, "other"));
  assert.ok(conforms(parse("true|false"), true));
});

test("грамматика: запись с обязательными и необязательными полями, вложенность", () => {
  const t = parse("{ id: string, count?: number, nested: { flag: boolean } }");
  assert.ok(conforms(t, { id: "a", nested: { flag: true } }));
  assert.ok(conforms(t, { id: "a", count: 2, nested: { flag: false } }));
  assert.ok(!conforms(t, { count: 2, nested: { flag: true } }), "нет обязательного id");
  assert.ok(!conforms(t, { id: "a", count: "2", nested: { flag: true } }), "count — не число");
  assert.ok(!conforms(t, { id: "a", nested: {} }), "нет обязательного flag");
  assert.ok(conforms(t, { id: "a", nested: { flag: true }, extra: 1 }), "поля вне документации не проверяются");
});

test("грамматика: Array<T>, T[], Record<string, T>, Set<T>, (…) => T", () => {
  const arr = parse("Array<number>");
  assert.ok(conforms(arr, [1, 2]));
  assert.ok(!conforms(arr, [1, "2"]));
  assert.ok(!conforms(arr, { 0: 1 }));
  const postfix = parse("string[]");
  assert.ok(conforms(postfix, ["a"]));
  assert.ok(!conforms(postfix, [1]));
  const rec = parse("Record<string, boolean>");
  assert.ok(conforms(rec, { a: true, b: false }));
  assert.ok(!conforms(rec, { a: "true" }));
  assert.ok(!conforms(rec, [true]), "массив не проходит как Record");
  const set = parse("Set<number>");
  assert.ok(conforms(set, new Set([1, 2])));
  assert.ok(!conforms(set, new Set(["1"])));
  assert.ok(!conforms(set, [1]));
  const fn = parse("() => number");
  assert.ok(conforms(fn, () => 1));
  assert.ok(!conforms(fn, 1));
  const fn2 = parse("(…) => boolean");
  assert.ok(conforms(fn2, () => false));
});

test("грамматика: объединение без тега — любая ветка", () => {
  const t = parse("{ a: number } | { b: string } | null");
  assert.ok(conforms(t, { a: 1 }));
  assert.ok(conforms(t, { b: "x" }));
  assert.ok(conforms(t, null));
  assert.ok(!conforms(t, { c: 1 }));
});

test("правило 6: тегированный union выбирает ветку по тегу", () => {
  const t = parse("{ kind: 'remove', trait: 'reliable'|'unreliable' } | { kind: 'degrade' }");
  assert.ok(conforms(t, { kind: "remove", trait: "reliable" }));
  assert.ok(conforms(t, { kind: "degrade" }));
  assert.ok(!conforms(t, { kind: "remove" }), "ветка remove требует trait");
  assert.ok(!conforms(t, { kind: "other" }), "тег вне веток");
  assert.ok(conforms(t, { kind: "degrade", trait: "reliable" }), "поля вне выбранной ветки не проверяются");
  // мутант «проверяет все ветки/первая ветка»: ветка по тегу обязана побеждать
  const wrong = findMismatch(t, { kind: "degrade" });
  assert.equal(wrong, null, `мутант с проверкой первой ветки обязан ловиться: ${wrong}`);
});

test("грамматика: @typedef модуля и import('./m.mjs').Name", () => {
  const source = `
/** @typedef {{ dice: { count: number, sides: number }, flat: number }} Profile */
/** @typedef {Profile|null} MaybeProfile */
/**
 * @param {Profile} p
 * @param {MaybeProfile} [m]
 * @param {import('../../system/module/data/validate.mjs').TestResult} r
 */
export function fake(p, m, r) {}
`;
  const params = parseParamsFromSource(source, "tests/helpers/jsdoc-shape.test.mjs", "fake");
  assert.equal(params.length, 3);
  assert.ok(conforms(params[0].type, { dice: { count: 1, sides: 6 }, flat: 0 }));
  assert.ok(conforms(params[1].type, null));
  assert.ok(conforms(params[1].type, { dice: { count: 1, sides: 6 }, flat: 0 }));
  assert.equal(params[1].optional, true);
  assert.ok(conforms(params[2].type, { success: true, dos: 1, dof: 0, extra: 0 }));
  assert.ok(!conforms(params[2].type, { success: true }), "TestResult из validate.mjs — обязательные поля");
});

test("запрещено: object, Object, *, any, {}, проза в скобках", () => {
  for (const bad of ["object", "Object", "*", "any", "{}", "{ a: object }", "{ x: number, y: any }"]) {
    assert.throws(() => parse(bad), JsdocShapeError, `должен падать: ${bad}`);
  }
  assert.throws(() => parse("object"), /запрещённый тип «object» \(D-152\)/);
  assert.throws(() => parse("{ a: object }"), /запрещённый тип «object»/);
  assert.throws(() => parse("*"), /запрещённый тип «\*»/);
  assert.throws(() => parse("any"), /запрещённый тип «any»/);
  assert.throws(() => parse("{}"), /запрещённый тип «\{\}»/);
  assert.throws(() => parse("{ data: `{ roll, kind }` }"), /проза в фигурных скобках/);
});

test("неразбираемый тип и неизвестная ссылка — ошибка", () => {
  assert.throws(() => parse("Foo<"), JsdocShapeError);
  assert.throws(() => parse("{ a: }"), JsdocShapeError);
  assert.throws(() => parse("number|string extra"), /не разобран|лишнее/);
  assert.throws(() => parse("Unknown"), /неизвестный тип «Unknown»/);
  assert.throws(() => parse("Array<number"), /незакрытая/);
  assert.throws(() => parse("Record<boolean, number>"), /Record<string, T>/);
});

test("ошибка несёт файл, функцию и параметр", () => {
  const source = `
/**
 * @param {object} ctx описание
 * @param {number} roll
 */
export function broken(ctx, roll) {}
`;
  try {
    parseParamsFromSource(source, "system/module/data/broken.mjs", "broken");
    assert.fail("ожидался JsdocShapeError");
  } catch (err) {
    assert.ok(err instanceof JsdocShapeError, err.message);
    assert.match(err.message, /JSDoc system\/module\/data\/broken\.mjs:broken/);
    assert.match(err.message, /параметр ctx/);
    assert.match(err.message, /запрещённый тип «object»/);
    assert.equal(err.file, "system/module/data/broken.mjs");
    assert.equal(err.fn, "broken");
    assert.equal(err.param, "ctx");
  }
});

test("ошибка: нет JSDoc, нет @param, несовпадение имён, умолчание без [ ]", () => {
  assert.throws(() => parseParamsFromSource("export function a(x) {}", "f.mjs", "a"), /нет JSDoc-блока/);
  assert.throws(
    () => parseParamsFromSource("/** описание */\nexport function a(x) {}", "f.mjs", "a"),
    /нет ни одного @param/,
  );
  assert.throws(
    () => parseParamsFromSource("/** @param {number} y */\nexport function a(x) {}", "f.mjs", "a"),
    /не совпадает/,
  );
  assert.throws(
    () => parseParamsFromSource("/** @param {object} opts */\nexport function a(opts = {}) {}", "f.mjs", "a"),
    /имеет умолчание в коде/,
  );
  assert.throws(
    () => parseParamsFromSource("/** @param {number} [opts] */\nexport function a(opts = {}, extra) {}", "f.mjs", "a"),
    /не совпадает/,
  );
});

test("parseModuleParams: реальный экспорт jams.mjs", () => {
  const params = parseModuleParams("system/module/data/jams.mjs", "canAttackWith");
  assert.deepEqual(params.map((p) => p.name), ["weapon", "round"]);
  assert.equal(params[0].optional, false);
  assert.ok(conforms(params[0].type, { id: "автоган" }));
  assert.ok(conforms(params[0].type, { id: "автоган", cannotAttackUntilRound: 2 }));
  assert.ok(!conforms(params[0].type, { id: "автоган", cannotAttackUntilRound: "2" }));
  assert.ok(!conforms(params[0].type, { cannotAttackUntilRound: 2 }), "нет обязательного id");
});

test("optionalPaths: параметры и поля, элементы массивов по «0»", () => {
  const source = `
/**
 * @param {{ a: number, b?: string, c: { d?: boolean, e: boolean } }} ctx
 * @param {Array<{tag?: string}>} [xs]
 * @param {number} need
 */
export function fake(ctx, xs, need) {}
`;
  const params = parseParamsFromSource(source, "tests/helpers/jsdoc-shape.test.mjs", "fake");
  const paths = optionalPaths(params).map((p) => p.join("."));
  assert.ok(paths.includes("1"), "необязательный параметр xs");
  assert.ok(paths.includes("0.b"), "необязательное поле b");
  assert.ok(paths.includes("0.c.d"), "необязательное поле глубже");
  assert.ok(paths.includes("1.0.tag"), "необязательное поле элемента массива — путь по «0»");
  assert.ok(!paths.includes("0.a"), "обязательное поле не в покрытии");
  assert.ok(!paths.includes("0.c.e"), "обязательное поле не в покрытии");
  assert.ok(!paths.includes("2"), "обязательный параметр need не в покрытии");
  assert.ok(!paths.includes("1.0"), "элемент массива обязателен при наличии массива — вне покрытия");
});

test("typeAtPath: путь существует только в документации", () => {
  const source = `
/**
 * @param {{ a: { b: number }, rec: Record<string, boolean>, u: { x: number }|{ y: string } }} ctx
 * @param {number} n
 */
export function fake(ctx, n) {}
`;
  const params = parseParamsFromSource(source, "tests/helpers/jsdoc-shape.test.mjs", "fake");
  assert.ok(typeAtPath(params, ["0", "rec", "любой-ключ"]), "Record пропускает любой ключ");
  assert.ok(typeAtPath(params, ["0", "u", "x"]), "union: ветка с полем");
  assert.ok(typeAtPath(params, ["0", "u", "y"]), "union: другая ветка");
  assert.equal(typeAtPath(params, ["0", "a", "z"]), null, "поля нет в документации");
  assert.equal(typeAtPath(params, ["0", "a", "b", "deep"]), null, "глубже типа нет");
  assert.equal(typeAtPath(params, ["5", "a"]), null, "нет пятого параметра");
  assert.equal(typeAtPath(params, ["1", "x"]), null, "у number нет полей");
});

test("findMismatch: понятное сообщение с путём", () => {
  const t = parse("{ dice: { count: number } }");
  const m = findMismatch(t, { dice: { count: "2" } });
  assert.match(m, /dice\.count/);
  assert.match(m, /number/);
  assert.match(m, /"2"/);
});
