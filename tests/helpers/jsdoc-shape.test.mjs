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

test("typeAtPath: D-157 п. 1 — любой индекс массива и элементы Set", () => {
  const source = `
/**
 * @param {Array<{ tag: string }>} xs
 * @param {Set<{ tag: string }>} ys
 */
export function fake(xs, ys) {}
`;
  const params = parseParamsFromSource(source, "tests/helpers/jsdoc-shape.test.mjs", "fake");
  assert.ok(typeAtPath(params, ["0", "0", "tag"]), "индекс 0");
  assert.ok(typeAtPath(params, ["0", "1", "tag"]), "индекс 1 — раньше был null (Q-283 2.7)");
  assert.ok(typeAtPath(params, ["0", "42", "tag"]), "любой цифровой индекс");
  assert.equal(typeAtPath(params, ["0", "1", "bogus"]), null, "поля нет в элементе");
  assert.ok(typeAtPath(params, ["1", "set0", "tag"]), "элемент Set set0");
  assert.ok(typeAtPath(params, ["1", "set7", "tag"]), "сегмент set{i} типовой, без привязки к длине");
  assert.equal(typeAtPath(params, ["1", "set0", "bogus"]), null, "поля нет в элементе Set");
  assert.equal(typeAtPath(params, ["1", "0", "tag"]), null, "цифровой сегмент для Set не проходит");
});

test("unknown: только validate.mjs и принимает любое значение (D-153 п. 2)", () => {
  const source = `
/**
 * @param {unknown} [v]
 * @param {string} name
 */
export function fake(v, name) {}
`;
  const params = parseParamsFromSource(source, "system/module/data/validate.mjs", "fake");
  assert.equal(params[0].type.kind, "unknown", "unknown разбирается в validate.mjs");
  assert.ok(params[0].optional, "[v] необязательный");
  for (const val of [undefined, null, 1, "s", true, {}, [], Object.create(null), Symbol("x"), () => 0]) {
    assert.equal(findMismatch(params[0].type, val), null, `unknown принимает ${String(typeof val)}`);
  }
  assert.throws(
    () => parseParamsFromSource(source, "system/module/data/conditions.mjs", "fake"),
    /unknown разрешён только в system\/module\/data\/validate\.mjs/,
    "в других модулях unknown запрещён",
  );
});

test("findMismatch: понятное сообщение с путём", () => {
  const t = parse("{ dice: { count: number } }");
  const m = findMismatch(t, { dice: { count: "2" } });
  assert.match(m, /dice\.count/);
  assert.match(m, /number/);
  assert.match(m, /"2"/);
});

/* ───────── D-154 (Q-277): регрессионные самотесты C-090 ─────────
   Каждый тест падает на снимке aabda78f (код до исправлений) и проходит после. */

test("D-154 1.1: многострочный тип @param накапливается до сбалансированной «}»", () => {
  const source = `
/**
 * @param {{
 *   id: string,
 *   count?: number
 * }} input
 * @param {number} n
 */
export function fake(input, n) {}
`;
  const params = parseParamsFromSource(source, "tests/helpers/jsdoc-shape.test.mjs", "fake");
  assert.equal(params.length, 2, "оба @param разобраны, многострочный не оборвал блок");
  assert.ok(conforms(params[0].type, { id: "a" }), "многострочный record: только обязательные поля");
  assert.ok(conforms(params[0].type, { id: "a", count: 2 }), "многострочный record: с необязательным полем");
  assert.ok(!conforms(params[0].type, { count: 2 }), "нет обязательного id");
});

test("D-154 1.1: многострочный @typedef (D-154 п. 5: ведущие «*» снимаются)", () => {
  const source = `
/** @typedef {{
 *   id: string
 * }} Wide */
/**
 * @param {Wide} w
 */
export function fake(w) {}
`;
  const params = parseParamsFromSource(source, "tests/helpers/jsdoc-shape.test.mjs", "fake");
  assert.ok(conforms(params[0].type, { id: "x" }), "многострочный typedef разобран");
});

test("D-154 1.2: содержимое сигнатуры (…) => T разбирается — запреты действуют внутри", () => {
  // воспроизведение Q-277 1.2: запрещённые типы внутри скобок не отвергались
  assert.throws(() => parse("(any) => number"), /запрещённый тип «any»/);
  assert.throws(() => parse("(*) => number"), /запрещённый тип «\*»/);
  assert.throws(() => parse("({}) => number"), /запрещённый тип «\{\}»/);
  assert.throws(() => parse("(object) => number"), /запрещённый тип «object»/);
  assert.throws(() => parse("(number, any) => number"), /запрещённый тип «any»/);
  assert.throws(() => parse("(effect: any) => number"), /запрещённый тип «any»/, "именованный параметр — тоже");
  assert.throws(() => parse("{ x: (any) => number }"), /запрещённый тип «any»/, "внутри объекта");
  // корректные формы остаются разбираемыми
  assert.ok(conforms(parse("() => number"), () => 1));
  assert.ok(conforms(parse("(…) => boolean"), () => false), "«…» целиком — любые аргументы");
  assert.ok(conforms(parse("(number) => string"), (x) => String(x)));
  assert.ok(conforms(parse("(a: number, b: string) => boolean"), () => true), "именованные параметры");
  assert.throws(() => parse("(number) => void"), /неизвестный тип «void»/, "возвращаемый тип по-прежнему разбирается");
});

test("D-154 1.3: отрицательные числовые литералы", () => {
  assert.ok(conforms(parse("-1"), -1), "-1 — валидный литерал");
  assert.ok(!conforms(parse("-1"), 1), "-1 не принимает 1");
  assert.ok(conforms(parse("-2.5"), -2.5));
  assert.ok(conforms(parse("{ n: -3 }"), { n: -3 }), "внутри record");
  assert.ok(conforms(parse("Array<-5>"), [-5]), "внутри generic");
});

test("D-154 1.4: поле присутствует по собственному ключу; undefined — значение, не отсутствие", () => {
  // воспроизведение Q-277 1.4: {value: undefined} не соответствовало {value: undefined}
  assert.ok(conforms(parse("{ value: undefined }"), { value: undefined }), "собственный ключ с undefined — поле передано");
  assert.ok(!conforms(parse("{ value: number }"), { value: undefined }), "undefined не соответствует number");
  // D-156 п. 2 (Q-281 2.4): a?: T — собственный ключ с undefined равен отсутствию поля
  assert.ok(conforms(parse("{ value?: number }"), { value: undefined }), "необязательное поле: undefined равен отсутствию (D-156 п. 2)");
  assert.ok(conforms(parse("{ value?: number|undefined }"), { value: undefined }), "тип включает undefined");
  assert.ok(!conforms(parse("{ value: undefined }"), {}), "отсутствие ключа — не то же, что undefined");
});

test("D-154 5: размеченный union — только поле, необязательное во всех ветках", () => {
  // воспроизведение Q-277 5: необязательный kind помечал union тегом и {value: 1} отвергался
  const t = parse("{ kind?: 'a', value: number } | { kind: 'b', label: string }");
  assert.ok(conforms(t, { value: 1 }), "kind необязателен в первой ветке — обычный union");
  assert.ok(conforms(t, { kind: "b", label: "x" }), "вторая ветка — по типам");
  // первый общий литеральный кандидат необязателен — дискриминатором становится более позднее обязательное поле
  const t2 = parse("{ kind?: 'a', mode: 'x', value: number } | { kind: 'b', mode: 'y', label: string }");
  assert.ok(conforms(t2, { mode: "x", value: 1 }), "тег по обязательному mode в обеих ветках");
  assert.ok(!conforms(t2, { mode: "y", value: 1 }), "режим y требует label");
  // обязательное во всех ветках — тег работает как раньше
  const t3 = parse("{ kind: 'a', value: number } | { kind: 'b', label: string }");
  assert.ok(conforms(t3, { kind: "a", value: 1 }));
  assert.ok(!conforms(t3, { kind: "a" }), "ветка a требует value");
  assert.ok(!conforms(t3, { kind: "c" }), "тег вне веток");
});
