/**
 * Собственные тесты контрактного фаззера (D-148, D-150, D-151, C-084): ловят каждую из мутаций
 * на модельной функции, раздельность исключений по виду мутации (Q-272 R1), основания (D-151),
 * исключения на вызов (Q-272 R5), мёртвые пути (Q-272 R4) и изменение входа.
 *
 * Каждый вид мутации закреплён отдельным проверками пары «путь/вид» и поведенческим тестом с
 * точным сообщением: мутант генератора (пропуск вида) роняет самотест (Q-272 R3).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { fuzzContract, listMutations, ex, un } from "./contract-fuzz.mjs";

const fail = (m) => { throw new RangeError(m); };

const isRec = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Основание для самотестов: ссылка на источник (D-151). */
const B = "tests/helpers/contract-fuzz.test.mjs — модельный контракт";

/** Модельная функция со строгим контрактом: `{ name: string, count?: number, tag?: string|null }`. */
function strict(input) {
  if (!isRec(input)) fail("input — запись");
  if (typeof input.name !== "string" || input.name.length === 0) fail("input.name — непустая строка");
  if (input.count !== undefined && (!Number.isInteger(input.count) || input.count < 0)) fail("input.count — целое ≥ 0");
  if (input.tag !== undefined && input.tag !== null && typeof input.tag !== "string") fail("input.tag — строка или null");
  return { name: input.name, count: input.count ?? 0, tag: input.tag ?? null };
}

const CALLS = [[{ name: "a", count: 2, tag: "t" }], [{ name: "b", tag: null }], [{ name: "c", count: 0 }]];
const OPTIONAL = ex(B, ["0.count", "0.tag"]);
const NULLABLE = ex(B, ["0.tag"]);

const hasMut = (ms, path, kind) => ms.some((m) => m.path.join(".") === path && m.kind === kind);

test("самотест: генератор порождает каждую мутацию — точные пары путь/вид (Q-272 R3, D-156 п. 3)", () => {
  const args = [{ flag: true, n: 1, s: "x", rec: { a: 1 }, arr: ["y", "z"], fn: () => 0 }];
  const ms = listMutations(args);
  assert.ok(hasMut(ms, "0", "null"), "null верхнего аргумента-записи");
  assert.ok(hasMut(ms, "0", "recordToArray"), "запись → декорированный массив");
  assert.ok(hasMut(ms, "0.flag", "delete"), "удаление ключа");
  assert.ok(hasMut(ms, "0.flag", "null"), "null на месте поля");
  assert.ok(hasMut(ms, "0.flag", "bool"), 'boolean → "yes"');
  assert.ok(hasMut(ms, "0.n", "num"), 'число → строка "1"');
  assert.ok(hasMut(ms, "0.s", "str"), "строка → число 7");
  assert.ok(hasMut(ms, "0.rec", "recordToArray"), "вложенная запись → массив");
  assert.ok(hasMut(ms, "0.arr", "arrayToRecord"), "массив → запись");
  assert.ok(hasMut(ms, "0.arr.0", "null"), "null первого элемента массива");
  assert.ok(hasMut(ms, "0.arr.0", "str"), "рекурсия в [0]: строка → число");
  assert.ok(hasMut(ms, "0.fn", "null"), "null поля-функции");
  // D-156 п. 3 (Q-281 2.5): все элементы массива, не только [0]
  assert.ok(hasMut(ms, "0.arr.1", "null"), "второй элемент массива: null");
  assert.ok(hasMut(ms, "0.arr.1", "str"), "второй элемент массива: строка → число (D-156 п. 3)");
  assert.ok(!hasMut(ms, "0", "delete"), "у корня-аргумента нет delete (только null/смена)");
  assert.ok(hasMut(listMutations(["s"]), "0", "null"), "null верхнего примитива (Q-272 R2)");
  assert.ok(hasMut(listMutations([() => 0]), "0", "null"), "null верхнего аргумента-функции (Q-272 R2)");
  // D-156 п. 3: элементы Set — сегменты set{i} (Q-281 2.5)
  const setMs = listMutations([new Set([1, 2])]);
  assert.ok(hasMut(setMs, "0.set1", "null"), "второй элемент Set: null (D-156 п. 3)");
  assert.ok(hasMut(setMs, "0.set1", "num"), "второй элемент Set: число → строка (D-156 п. 3)");
  // D-156 п. 2: поле := undefined порождается только в режиме module (opts.undef)
  const undefMs = listMutations([{ a: 1 }], { undef: true });
  assert.ok(hasMut(undefMs, "0.a", "undef"), "поле := undefined (D-156 п. 2)");
  assert.ok(!hasMut(listMutations([{ a: 1 }]), "0.a", "undef"), "старый режим без undef");
});

test("фаззер: строгая модельная функция проходит все мутации", () => {
  const n = fuzzContract(strict, { name: "strict", calls: CALLS, optional: OPTIONAL, nullable: NULLABLE });
  assert.ok(n > 0, `мутаций выполнено: ${n}`);
});

test("фаззер: мутация «строка → 7» ловится, если функция принимает число как имя", () => {
  const lax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" && typeof input.name !== "number") fail("input.name — строка или число");
    return { name: String(input.name) }; // число принимается наравне со строкой — нарушение
  };
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a" }]] }),
    /путь '0\.name', мутация «строка → число 7»/);
});

test("фаззер: декорированный массив вместо записи ловится", () => {
  const lax = (input) => {
    if (!input || typeof input !== "object") fail("input — запись"); // массив проходит
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    return { name: input.name };
  };
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a" }]] }),
    /путь '0', мутация «record → декорированный массив»/);
});

test("фаззер: `null` на месте верхнего аргумента-примитива ловится (не нормализация)", () => {
  const lax = (input) => ({ name: typeof input?.name === "string" ? input.name : "default" });
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a" }]] }),
    /путь '0', мутация «null»/);
});

test("фаззер: `null` на месте верхнего аргумента-функции ловится (Q-272 R2)", () => {
  // мутант генератора без null для функций: мутаций нет вовсе — самотест падает здесь
  const lax = (cb) => {
    if (cb !== null && typeof cb !== "function") fail("cb — функция или null");
    return typeof cb === "function" ? cb() : 0;
  };
  assert.throws(() => fuzzContract(lax, { name: "tf", calls: [[() => 1]] }),
    /путь '0', мутация «null»/);
});

test("фаззер: boolean → «yes» ловится (Q-272 R3, мутант генератора)", () => {
  const lax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (input.flag !== undefined && typeof input.flag !== "boolean" && input.flag !== "yes") fail("input.flag");
    return 1; // «yes» принимается — нарушение
  };
  assert.throws(() => fuzzContract(lax, { name: "bl", calls: [[{ flag: true }]], optional: ex(B, ["0.flag"]) }),
    /путь '0\.flag', мутация «boolean → "yes"»/);
});

test("фаззер: массив → запись ловится (Q-272 R3, мутант генератора)", () => {
  const lax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string") fail("input.name");
    if (input.tags !== undefined && input.tags !== null && typeof input.tags !== "object") fail("input.tags");
    return 1; // запись вместо массива проходит — нарушение
  };
  assert.throws(() => fuzzContract(lax, { name: "ar", calls: [[{ name: "a", tags: ["x"] }]],
    optional: ex(B, ["0.tags"]), nullable: ex(B, ["0.tags"]) }),
    /путь '0\.tags', мутация «array → запись»/);
});

test("фаззер: рекурсия в [0] ловится (Q-272 R3, мутант генератора)", () => {
  const lax = (items) => {
    if (!Array.isArray(items) || items.length === 0) fail("items — непустой массив");
    if (typeof items[0] !== "string" && typeof items[0] !== "number") fail("items[0] — строка");
    return 1; // число на первом элементе проходит — нарушение
  };
  assert.throws(() => fuzzContract(lax, { name: "fe", calls: [[["a"]]] }),
    /путь '0\.0', мутация «строка → число 7»/);
  // D-156 п. 3 (Q-281 2.5): каждый элемент массива, не только [0]
  const ms = listMutations([["a", "b"]]);
  assert.ok(hasMut(ms, "0.1", "str"), "второй элемент мутируется (D-156 п. 3)");
});

test("фаззер: удаление обязательного ключа ловится; optional освобождает только удаление (Q-272 R1)", () => {
  const lax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    return { name: input.name }; // count не проверяется вовсе
  };
  const calls = [[{ name: "a", count: 2 }]];
  assert.throws(() => fuzzContract(lax, { name: "lax", calls }),
    /путь '0\.count', мутация «delete»/);
  // с optional удаление не предъявляется, но null — предъявляется
  assert.throws(() => fuzzContract(lax, { name: "lax", calls, optional: ex(B, ["0.count"]) }),
    /путь '0\.count', мутация «null»/);
});

test("фаззер: nullable освобождает только null — удаление предъявляется (Q-272 R1)", () => {
  const noteMayBeNull = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    if (input.note !== undefined && input.note !== null && typeof input.note !== "string") fail("input.note — строка или null");
    return { name: input.name };
  };
  const calls = [[{ name: "a", note: "x" }]];
  assert.throws(() => fuzzContract(noteMayBeNull, { name: "t", calls, nullable: ex(B, ["0.note"]) }),
    /путь '0\.note', мутация «delete»/);
  // nullable + optional — законное сочетание для объявленного необязательного null-поля
  fuzzContract(noteMayBeNull, { name: "t", calls, optional: ex(B, ["0.note"]), nullable: ex(B, ["0.note"]) });
});

test("фаззер: union освобождает только перечисленные смены типа — delete и null предъявляются (Q-272 R1)", () => {
  const unionLax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (input.value !== undefined && input.value !== null && typeof input.value !== "string" && typeof input.value !== "number") fail("input.value");
    return 1; // удаление, null и число проходят — требуют отдельных исключений
  };
  const calls = [[{ value: "x" }]];
  const optional = ex(B, ["0.value"]);
  const nullable = ex(B, ["0.value"]);
  const union = un(B, ["str"], ["0.value"]);
  // полное исключение по видам — проходит
  fuzzContract(unionLax, { name: "u", calls, optional, nullable, union });
  // без optional — удаление ловится (union его не покрывает)
  assert.throws(() => fuzzContract(unionLax, { name: "u", calls, nullable, union }),
    /путь '0\.value', мутация «delete»/);
  // без nullable — null ловится (union его не покрывает)
  assert.throws(() => fuzzContract(unionLax, { name: "u", calls, optional, union }),
    /путь '0\.value', мутация «null»/);
  // без union — смена типа ловится
  assert.throws(() => fuzzContract(unionLax, { name: "u", calls, optional, nullable }),
    /путь '0\.value', мутация «строка → число 7»/);
});

test("фаззер: union требует { types, basis }; null/delete — из nullable/optional (D-150)", () => {
  assert.throws(() => fuzzContract(strict, { name: "uf", calls: CALLS, union: { "0.count": { types: ["null"], basis: B } } }),
    /«null» не смена типа: используйте nullable/);
  assert.throws(() => fuzzContract(strict, { name: "uf", calls: CALLS, union: { "0.count": { types: ["delete"], basis: B } } }),
    /«delete» не смена типа: используйте optional/);
  assert.throws(() => fuzzContract(strict, { name: "uf", calls: CALLS, union: { "0.count": { types: [], basis: B } } }),
    /types не пуст/);
  assert.throws(() => fuzzContract(strict, { name: "uf", calls: CALLS, union: { "0.count": { types: ["maybe"], basis: B } } }),
    /неизвестный вид мутации/);
  assert.throws(() => fuzzContract(strict, { name: "uf", calls: CALLS, union: { "0.count": { types: ["num"] } } }),
    /union\['0\.count'\] — \{ types: \[\.\.\.\], basis \}/);
});

test("фаззер: основание обязано ссылаться на источник (D-151)", () => {
  assert.throws(() => fuzzContract(strict, { name: "bs", calls: CALLS, optional: { "0.count": "просто так" } }),
    /без ссылки на источник/);
  assert.throws(() => fuzzContract(strict, { name: "bs", calls: CALLS, optional: { "0.count": "" } }),
    /основание обязательно/);
  // запрещённые формулировки — ошибка даже при наличии ссылки (D-151)
  for (const bad of [
    "tests/helpers/contract-fuzz.test.mjs — код принимает",
    "OW-COMBAT-JAMS — как есть",
    "D-150 — наблюдаемое поведение",
  ]) {
    assert.throws(() => fuzzContract(strict, { name: "bs", calls: CALLS, optional: { "0.count": bad } }),
      /запрещённая формулировка основания/, bad);
  }
});

test("фаззер: исключение без реального пути — мёртвое, ошибка (Q-272 R4)", () => {
  assert.throws(() => fuzzContract(strict, { name: "dp", calls: CALLS, optional: ex(B, ["0.nope"]) }),
    /optional\['0\.nope'\] — путь не найден ни в одном корректном вызове/);
  assert.throws(() => fuzzContract(strict, { name: "dp", calls: CALLS, nullable: ex(B, ["9.tag"]) }),
    /nullable\['9\.tag'\] — путь не найден/);
});

test("фаззер: исключения на вызов — только для своего вызова (D-150, Q-272 R5)", () => {
  const laxCount = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string") fail("input.name");
    if (input.count !== undefined && (!Number.isInteger(input.count) || input.count < 0)) fail("input.count — целое ≥ 0");
    return input.name; // отсутствие count законно, удаление — не проверяется вовсе
  };
  // оба вызова с исключением на вызов — проходит
  fuzzContract(laxCount, {
    name: "pc",
    calls: [
      { args: [{ name: "a", count: 2 }], optional: ex(B, ["0.count"]) },
      { args: [{ name: "b", count: 3 }], optional: ex(B, ["0.count"]) },
    ],
  });
  // вызов 1 без исключения — удаление в нём ловится
  assert.throws(() => fuzzContract(laxCount, {
    name: "pc",
    calls: [
      { args: [{ name: "a", count: 2 }], optional: ex(B, ["0.count"]) },
      { args: [{ name: "b", count: 3 }] },
    ],
  }), /вызов 1, путь '0\.count', мутация «delete»/);
  // исключение на вызов с путём, которого нет в этом вызове, — ошибка
  assert.throws(() => fuzzContract(laxCount, {
    name: "pc",
    calls: [{ args: [{ name: "a" }], optional: ex(B, ["0.count"]) }],
  }), /optional\['0\.count'\] — путь не найден в вызове 0/);
});

test("фаззер: запись в свойства функции на входе ловится (Q-272 R2)", () => {
  const writes = (cb) => {
    cb.calls = (cb.calls ?? 0) + 1; // модуль пишет в переданную функцию — нарушение
    return cb();
  };
  assert.throws(() => fuzzContract(writes, { name: "w", calls: [[() => 1]] }), /бросил TypeError/);
});

test("фаззер: собственные поля входной функции читаются (обёртка с копией полей)", () => {
  const cb = Object.assign(() => 7, { calls: 0 });
  const reads = (f) => {
    if (typeof f !== "function") fail("f — функция");
    if (f.calls !== 0) fail(`f.calls — 0, получено ${String(f.calls)}`);
    return f();
  };
  fuzzContract(reads, { name: "rd", calls: [[cb]] });
  assert.equal(cb.calls, 0, "исходная функция не изменена");
});

test("фаззер: изменение входа ловится (Q-269 R1 — applyBleeding)", () => {
  const mutates = (items) => {
    if (!Array.isArray(items)) fail("items — массив");
    items.push("extra"); // изменение замороженного входа — TypeError в strict mode
    return items.length;
  };
  assert.throws(() => fuzzContract(mutates, { name: "m", calls: [[["a"]]] }),
    /TypeError|изменил вход|незамороженный/);
});

test("фаззер: TypeError вместо RangeError — падение с сообщением", () => {
  const throwsType = (input) => {
    if (!isRec(input)) throw new TypeError("input — запись"); // неверный тип исключения
    if (typeof input.name !== "string") fail("input.name");
    return { name: input.name };
  };
  assert.throws(() => fuzzContract(throwsType, { name: "tt", calls: [[{ name: "a" }]] }),
    /получено: TypeError/);
});

test("фаззер: некорректный пример (бросок на корректном вызове) — падение с путём примера", () => {
  const broken = () => fail("всегда");
  assert.throws(() => fuzzContract(broken, { name: "b", calls: [[1]] }),
    /корректный вызов 0 бросил RangeError/);
});

test("фаззер: рекурсия — вложенная запись и все элементы вложенного массива мутируются (D-156 п. 3)", () => {
  const deep = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (!isRec(input.attack)) fail("attack — запись");
    if (!Array.isArray(input.attack.zones) || input.attack.zones.length === 0) fail("attack.zones — массив");
    for (const z of input.attack.zones) if (typeof z !== "string") fail("attack.zones[i] — строка"); // все элементы (D-156 п. 3)
    if (!isRec(input.attack.damage) || typeof input.attack.damage.flat !== "number") fail("attack.damage.flat — число");
    return true;
  };
  const calls = [[{ attack: { zones: ["body", "limb"], damage: { flat: 3 } } }]];
  const ms = listMutations(calls[0]);
  assert.ok(hasMut(ms, "0.attack.damage.flat", "num"), "глубокое поле — число → строка");
  assert.ok(hasMut(ms, "0.attack.zones.0", "str"), "первый элемент вложенного массива");
  // D-156 п. 3 (Q-281 2.5): вложенный массив — тоже все элементы
  assert.ok(hasMut(ms, "0.attack.zones.1", "str"), "второй элемент вложенного массива (D-156 п. 3)");
  const n = fuzzContract(deep, { name: "deep", calls });
  assert.ok(n > 0, `мутаций выполнено: ${n}`);
});

/* ─────────── режим module: ожидания из JSDoc (D-152, C-086) ─────────── */

import { canAttackWith, effectiveJamTraits, jamConsequences } from "../../system/module/data/jams.mjs";

/** JSDoc canAttackWith: `{ id: string, cannotAttackUntilRound?: number }`, round: number. */
const MOD = "system/module/data/jams.mjs";
const MCALLS = [[{ id: "автоган" }, 3], [{ id: "автоган", cannotAttackUntilRound: 2 }, 3]];
const ms = (extra = {}) => ({ name: "canAttackWith", module: MOD, calls: MCALLS, ...extra });

test("модуль: корректный вызов по JSDoc проходит и считает мутации", () => {
  const n = fuzzContract(canAttackWith, ms());
  assert.ok(n > 0, `мутаций выполнено: ${n}`);
});

test("модуль: `module` вместе с optional/nullable/union — ошибка (режимы не смешиваются)", () => {
  for (const kind of ["optional", "nullable", "union"]) {
    assert.throws(() => fuzzContract(canAttackWith, ms({ [kind]: {} })),
      new RegExp(`spec\\.${kind} запрещён в режиме module`), kind);
    assert.throws(
      () => fuzzContract(canAttackWith, {
        name: "canAttackWith", module: MOD,
        calls: [{ args: [{ id: "а" }, 1], [kind]: {} }],
      }),
      new RegExp(`${kind} запрещён в режиме module`), `на вызове: ${kind}`,
    );
  }
});

test("модуль (правило a): мутация вне JSDoc без RangeError ловится", () => {
  // мутант: id-число принимается — вне { id: string } функция обязана ронять RangeError
  const lax = (w, r) => {
    if (!w || typeof w !== "object") throw new RangeError("w");
    if (typeof w.id !== "string" && typeof w.id !== "number") throw new RangeError("id");
    return true;
  };
  assert.throws(() => fuzzContract(lax, ms()), /вне JSDoc .* ожидался RangeError/);
});

test("модуль (правило b): TypeError вместо RangeError ловится", () => {
  const t = (w) => {
    if (typeof w?.id !== "string") throw new TypeError("id — строка");
    return true;
  };
  assert.throws(() => fuzzContract(t, ms()), /TypeError/);
});

test("модуль (правило c): недокументированная ветка в вызове — ошибка", () => {
  assert.throws(
    () => fuzzContract(canAttackWith, { name: "canAttackWith", module: MOD, calls: [[{ id: "а", bogus: 1 }, 1]] }),
    /путь '0\.bogus' не описан в JSDoc .* недокументированная ветка/,
  );
});

test("модуль (правило d): необязательное поле JSDoc без единого вызова — ошибка", () => {
  assert.throws(
    () => fuzzContract(canAttackWith, { name: "canAttackWith", module: MOD, calls: [[{ id: "а" }, 1]] }),
    /'0\.cannotAttackUntilRound' из JSDoc .* не встречается ни в одном вызове/,
  );
});

test("модуль (правило e): мутация в пределах JSDoc не требует RangeError", () => {
  // удаление необязательного cannotAttackUntilRound соответствует JSDoc: успех допустим,
  // требование RangeError здесь — мутант логики ожиданий, самотест обязан его ловить
  assert.doesNotThrow(() => fuzzContract(canAttackWith, ms()));
  // соответствие + RangeError реализации — тоже допустимый исход (например, round убран)
  const roundRangeError = (w, r) => {
    if (!w || typeof w !== "object" || Array.isArray(w)) throw new RangeError("w — запись");
    if (typeof w.id !== "string") throw new RangeError("id");
    if (w.cannotAttackUntilRound !== undefined && !Number.isInteger(w.cannotAttackUntilRound)) throw new RangeError("until");
    if (!Number.isInteger(r)) throw new RangeError("round — целое");
    return true;
  };
  assert.doesNotThrow(() => fuzzContract(roundRangeError, ms()));
});

test("D-157 п. 1 (Q-283 2.7): лишний ключ записи в элементе массива — недокументированная ветка", () => {
  // collectPaths обходит все индексы массива (не только [0]) и typeAtPath принимает любой
  // цифровой сегмент — раньше «undocumented» в элементе 1 не находился вовсе
  assert.throws(
    () => fuzzContract(effectiveJamTraits, {
      name: "effectiveJamTraits",
      module: MOD,
      calls: [[{}, {}, [
        { op: "remove", trait: "reliable", source: "first" },
        { op: "add", trait: "unreliable", source: "second", undocumented: true },
      ]]],
    }),
    /путь '2\.1\.undocumented' не описан в JSDoc .* недокументированная ветка/,
  );
});

test("D-157 п. 2 (Q-283 2.8): сбойная диагностика jams даёт RangeError, а не TypeError", () => {
  const bad = { toString: "not callable" };
  // значение с несуществующим toString в fallbackProfile — сообщение через show(), не String()
  assert.throws(
    () => jamConsequences({ id: "x", fallbackProfile: { bad } }, "single"),
    RangeError,
  );
  // rng вернул значение с несуществующим toString — die() собирает сообщение через show()
  assert.throws(
    () => jamConsequences({ id: "x", sensitive: true }, "single", () => bad),
    RangeError,
  );
  // объект без прототипа как значение записи — String() бросил бы TypeError
  assert.throws(
    () => jamConsequences({ id: "x", fallbackProfile: { np: Object.assign(Object.create(null), { a: 1 }) } }, "single"),
    RangeError,
  );
});

test("D-157 п. 3 (C-088 шаг 0): nullProto заменяет значение ЛЮБОЙ позиции, только режим module", () => {
  const rec = { id: "а" };
  assert.ok(!hasMut(listMutations([rec]), "0", "nullProto"), "старый режим: nullProto не порождается");
  const opts = { nullProto: true };
  assert.ok(hasMut(listMutations([rec], opts), "0", "nullProto"), "запись");
  assert.ok(hasMut(listMutations([5], opts), "0", "nullProto"), "number-позиция");
  assert.ok(hasMut(listMutations(["s"], opts), "0", "nullProto"), "string-позиция");
  assert.ok(hasMut(listMutations([true], opts), "0", "nullProto"), "boolean-позиция");
  assert.ok(hasMut(listMutations([() => 0], opts), "0", "nullProto"), "позиция-функция");
  assert.ok(hasMut(listMutations([[1, 2]], opts), "0.1", "nullProto"), "элемент массива");
  // D-157 п. 3: тип записи допускает пустой объект — успех в пределах JSDoc допустим
  assert.doesNotThrow(() => fuzzContract(canAttackWith, ms()), "nullProto в пределах JSDoc — успех допустим");
});

test("D-157 п. 3: nullProto раскрывает небезопасную диагностику («объект без прототипа»)", () => {
  // мутант: шаблонная интерполяция `${w}` вызывает toString — на пустом объекте без
  // прототипа TypeError (значение позиции := Object.create(null), поля не сохраняются)
  const unsafe = (w) => {
    if (!w || typeof w !== "object" || Array.isArray(w)) throw new RangeError("w");
    return `${w}`;
  };
  assert.throws(
    () => fuzzContract(unsafe, ms()),
    /мутация «объект без прототипа».*TypeError/,
  );
});

test("D-157 п. 3 (C-088 шаг 0): fail(`${v}`) на позиции number поймана", () => {
  // позиция round (number) получает пустой объект без прототипа: проверка typeof ловит его
  // RangeError'ем, но подстановка `${r}` в сообщении бросает TypeError — нарушение D-152
  const unsafeNum = (w, r) => {
    if (!w || typeof w !== "object" || Array.isArray(w)) throw new RangeError("w");
    if (typeof w.id !== "string") throw new RangeError("id");
    if (typeof r !== "number") fail(`round: ${r}`);
    return true;
  };
  assert.throws(() => fuzzContract(unsafeNum, ms()), /мутация «объект без прототипа»/);
});

test("модуль: некорректный корректный вызов (не соответствует JSDoc) — ошибка с параметром", () => {
  // until во втором вызове — покрытие необязательного поля (D-152), чтобы дойти до базовой проверки
  const calls = (a, b) => [[a, 1], [b, 1]];
  assert.throws(
    () => fuzzContract(canAttackWith, { name: "canAttackWith", module: MOD, calls: calls({ id: 7 }, { id: "а", cannotAttackUntilRound: 1 }) }),
    /не соответствует JSDoc: параметр «weapon»/,
  );
  assert.throws(
    () => fuzzContract(canAttackWith, {
      name: "canAttackWith", module: MOD,
      calls: [[{ id: "а", cannotAttackUntilRound: 1 }, "3"], [{ id: "б", cannotAttackUntilRound: 1 }, 2]],
    }),
    /не соответствует JSDoc: параметр «round»/,
  );
});

/* ───────── D-154 (Q-277): регрессионные самотесты C-090 ─────────
   Фикстуры с JSDoc живут здесь же: parseModuleParams читает файл с диска. */

/**
 * @param {undefined} value
 * @returns {undefined}
 */
export function fixtureUndefinedParam(value) {
  // D-156 п. 1: вызов, обрезанный перед обязательным параметром, — вне JSDoc → RangeError
  if (arguments.length === 0) throw new RangeError("value обязателен");
  return value;
}

/**
 * @param {number} [value]
 * @returns {number}
 */
export function fixtureDrop(value) {
  // воспроизведение Q-277 2.2: TypeError только при arguments.length === 0
  if (arguments.length === 0) throw new TypeError("fixtureDrop: без аргумента (по факту обязателен)");
  if (value !== undefined && typeof value !== "number") throw new RangeError("value — число");
  return value;
}

/**
 * @param {number} [value]
 * @returns {number}
 */
export function fixtureOptionalOk(value) {
  if (arguments.length > 1) throw new RangeError("лишний аргумент");
  if (value !== undefined && typeof value !== "number") throw new RangeError("value — число");
  return value ?? 0;
}

/**
 * @param {() => number} rng
 * @param {number} base
 * @returns {number}
 */
export function fixtureNoValidate(rng, base) {
  if (typeof rng !== "function") throw new RangeError("rng — функция");
  if (typeof base !== "number") throw new RangeError("base — число");
  return base + rng(); // результат не проверяется — колбэк со строкой даёт успех
}

/**
 * @param {() => number} rng
 * @param {number} base
 * @returns {number}
 */
export function fixtureValidates(rng, base) {
  if (typeof rng !== "function") throw new RangeError("rng — функция");
  if (typeof base !== "number") throw new RangeError("base — число");
  const x = rng();
  if (typeof x !== "number" || !Number.isFinite(x)) throw new RangeError("rng() — конечное число");
  return base + x;
}

/**
 * @param {() => number} rng
 * @param {boolean} use
 * @returns {number}
 */
export function fixtureNeverCalls(rng, use) {
  if (typeof rng !== "function") throw new RangeError("rng — функция");
  if (use !== true && use !== false) throw new RangeError("use — boolean");
  return use === true ? rng() : 0;
}

/**
 * @param {Set<number>} xs
 * @returns {number}
 */
export function fixtureSet(xs) {
  if (!(xs instanceof Set)) throw new RangeError("xs — Set");
  for (const x of xs) if (typeof x !== "number") throw new RangeError("элемент — число"); // D-156 п. 3
  return xs.size;
}

test("D-154 1.4 (модуль): явный undefined у параметра — присутствует, тип обязателен", () => {
  // на снимке aabda78f: undefined считался отсутствием → «не передан обязательный параметр»
  assert.doesNotThrow(() => fuzzContract(fixtureUndefinedParam, {
    name: "fixtureUndefinedParam",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[undefined]],
  }));
});

test("D-154 2.1: Set проходит клон и заморозку (старый режим)", () => {
  const usesSet = (s) => {
    if (!(s instanceof Set)) throw new RangeError("s — Set");
    for (const x of s) if (typeof x !== "number") throw new RangeError("элемент — число"); // D-156 п. 3
    if (!s.has(1)) throw new RangeError("s.has(1)");
    return s.size;
  };
  // на снимке: clone разбивал Set → TypeError/RangeError на корректном вызове
  assert.doesNotThrow(() => fuzzContract(usesSet, { name: "usesSet", calls: [[new Set([1, 2])]] }));
  // модификация через Set.prototype.add.call обходит заморозку свойств — ловится сравнением содержимого
  const sneaky = (s) => {
    if (!(s instanceof Set)) throw new RangeError("s — Set");
    Set.prototype.add.call(s, 99);
    return s.size;
  };
  assert.throws(() => fuzzContract(sneaky, { name: "sneaky", calls: [[new Set([1])]] }), /изменил Set/);
  // собственные add/delete/clear заморожены обёрткой с понятным сообщением
  const blocked = (s) => {
    s.add(3);
    return s.size;
  };
  assert.throws(() => fuzzContract(blocked, { name: "blocked", calls: [[new Set([1])]] }), /вход заморожен/);
});

test("D-154 2.1 (модуль): Set-параметр по JSDoc", () => {
  // на снимке: clone → {} → «корректный вызов не соответствует JSDoc»
  assert.doesNotThrow(() => fuzzContract(fixtureSet, {
    name: "fixtureSet",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[new Set([1, 2])]],
  }));
});

test("D-154 2.2 (модуль): вызов без последнего необязательного аргумента", () => {
  // реализация с умолчанием: успех в пределах JSDoc допустим
  assert.doesNotThrow(() => fuzzContract(fixtureOptionalOk, {
    name: "fixtureOptionalOk",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[5]],
  }));
  // фикстура с TypeError при arguments.length === 0: мутация обязана поймать нарушение
  // (на снимке dropArg-мутации не было → fuzzContract проходил)
  assert.throws(() => fuzzContract(fixtureDrop, {
    name: "fixtureDrop",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[5]],
  }), /недопустимый исход.*TypeError/);
});

test("D-154 2.3 (модуль): колбэк возвращает значение не типа T", () => {
  // без проверки результата: колбэк вызван, успех → нарушение, нужен RangeError
  // (на снимке fnReturn-мутации не было → fuzzContract проходил)
  assert.throws(() => fuzzContract(fixtureNoValidate, {
    name: "fixtureNoValidate",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[() => 1, 1]],
  }), /колбэк вызван, ожидался RangeError/);
  // с проверкой результата: RangeError — штатный исход мутации
  assert.doesNotThrow(() => fuzzContract(fixtureValidates, {
    name: "fixtureValidates",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[() => 1, 1]],
  }));
  // колбэк не вызывается (ветка use=false) — успех допустим
  assert.doesNotThrow(() => fuzzContract(fixtureNeverCalls, {
    name: "fixtureNeverCalls",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[() => 1, false]],
  }));
});

/* ───────── D-156 (Q-281 2.4–2.6): регрессионные самотесты C-092 ─────────
   Фикстуры с JSDoc живут здесь же: parseModuleParams читает файл с диска. */

/**
 * Воспроизведение Q-281 2.4(a): мутант принимает явный undefined обязательного параметра.
 * @param {number} value
 * @returns {number}
 */
export function fixtureReqNumber(value) {
  if (value === undefined) return 0; // нарушение: undefined вне JSDoc {number}
  if (typeof value !== "number") throw new RangeError("value — число");
  return value;
}

/**
 * Воспроизведение Q-281 2.4(b): мутант принимает вызов без обязательного параметра.
 * @param {number} value
 * @returns {number}
 */
export function fixtureReqNoArgs(value) {
  if (arguments.length === 0) return 0; // нарушение: параметр обязателен по JSDoc
  if (typeof value !== "number") throw new RangeError("value — число");
  return value;
}

/**
 * Воспроизведение Q-281 2.4(c): JS-функция молча принимает лишние аргументы;
 * D-156 п. 1 сознательно не мутирует лишние аргументы — если бы мутация появилась,
 * фикстура приняла бы вызов вне JSDoc и fuzzContract упал бы.
 * @param {number} value
 * @returns {number}
 */
export function fixtureExtraArg(value) {
  if (value === undefined) throw new RangeError("value обязателен");
  if (typeof value !== "number") throw new RangeError("value — число");
  return value;
}

/**
 * Воспроизведение Q-281 2.4(d): необязательный параметр со значением undefined;
 * TypeError мутанта ловится ожиданием «в пределах JSDoc — успех или RangeError».
 * @param {number} [value]
 * @returns {number}
 */
export function fixtureOptUndefined(value) {
  if (arguments.length === 1 && value === undefined) throw new TypeError("явный undefined (мутант)");
  if (value !== undefined && typeof value !== "number") throw new RangeError("value — число");
  return value ?? 0;
}

/**
 * Воспроизведение Q-281 2.5(a): мутант не проверяет элементы Set.
 * @param {Set<number>} xs
 * @returns {number}
 */
export function fixtureSetBad(xs) {
  if (!(xs instanceof Set)) throw new RangeError("xs — Set");
  return xs.size; // нарушение: элементы не проверяются
}

/**
 * Воспроизведение Q-281 2.5(b): мутант проверяет только первый элемент массива.
 * @param {Array<number>} xs
 * @returns {number}
 */
export function fixtureArraySecond(xs) {
  if (!Array.isArray(xs)) throw new RangeError("xs — массив");
  if (typeof xs[0] !== "number") throw new RangeError("xs[0] — число");
  return xs.length; // xs[1] не проверяется — нарушение
}

/**
 * Воспроизведение Q-281 2.6: union возвращаемого значения колбэка принимает все
 * кандидаты D-148, но не Symbol; функция не проверяет результат вовсе.
 * @param {() => string|number|boolean|null|undefined|Array<number>|Record<string, number>|{x?: number}} cb
 */
export function fixtureSymbolCallback(cb) {
  if (typeof cb !== "function") throw new RangeError("cb — функция");
  cb(); // результат не проверяется — нарушение: Symbol принимается
  return Symbol("own");
}

/**
 * Воспроизведение Q-281 2.6: результат второго callback не проверяется.
 * @param {Array<() => number>} fns
 * @returns {number}
 */
export function fixtureFnArraySecond(fns) {
  if (!Array.isArray(fns)) throw new RangeError("fns — массив");
  if (fns.some((f) => typeof f !== "function")) throw new RangeError("элемент — функция");
  const results = fns.map((f) => f());
  if (typeof results[0] !== "number") throw new RangeError("results[0] — число"); // только [0] — нарушение
  return results.length;
}

test("D-156 п. 1 (Q-281 2.4a): явный undefined обязательного параметра ловится", () => {
  assert.throws(() => fuzzContract(fixtureReqNumber, {
    name: "fixtureReqNumber",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[5]],
  }), /явный undefined аргумента.*вне JSDoc/);
});

test("D-156 п. 1 (Q-281 2.4b): вызов, обрезанный перед обязательным параметром, ловится", () => {
  assert.throws(() => fuzzContract(fixtureReqNoArgs, {
    name: "fixtureReqNoArgs",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[5]],
  }), /вызов обрезан перед обязательным параметром.*вне JSDoc/);
});

test("D-156 п. 1 (Q-281 2.4c): лишний аргумент не мутируется", () => {
  // поведенческая защита: лишний аргумент в примерах породил бы мутацию вне JSDoc,
  // которую фикстура (принимающая лишний аргумент) приняла бы с успехом — упала бы здесь
  const n = fuzzContract(fixtureExtraArg, {
    name: "fixtureExtraArg",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[5]],
  });
  assert.ok(n > 0, `мутаций выполнено: ${n}`);
  // структурная защита: ни одна порождённая мутация не адресует индекс вне примера
  const ms = listMutations([[5]]);
  assert.ok(ms.every((m) => Number(m.path[0]) < 1), "пути мутаций — только внутри примера");
});

test("D-156 п. 1/2 (Q-281 2.4d): необязательный параметр и явный undefined — TypeError ловится", () => {
  assert.throws(() => fuzzContract(fixtureOptUndefined, {
    name: "fixtureOptUndefined",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[5]],
  }), /недопустимый исход.*TypeError/);
});

test("D-156 п. 3 (Q-281 2.5a): мутация элемента Set ловится", () => {
  assert.throws(() => fuzzContract(fixtureSetBad, {
    name: "fixtureSetBad",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[new Set([1])]],
  }), /путь '0\.set0'/);
});

test("D-156 п. 3 (Q-281 2.5b): мутация второго элемента массива ловится", () => {
  assert.throws(() => fuzzContract(fixtureArraySecond, {
    name: "fixtureArraySecond",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[[1, 2]]],
  }), /путь '0\.1'/);
});

test("D-156 п. 4 (Q-281 2.6): возврат Symbol из колбэка ловится", () => {
  assert.throws(() => fuzzContract(fixtureSymbolCallback, {
    name: "fixtureSymbolCallback",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[() => 0]],
  }), /колбэк вызван, ожидался RangeError/);
});

test("D-156 п. 3/4 (Q-281 2.6): мутация второго callback в массиве ловится", () => {
  assert.throws(() => fuzzContract(fixtureFnArraySecond, {
    name: "fixtureFnArraySecond",
    module: "tests/helpers/contract-fuzz.test.mjs",
    calls: [[[( ) => 1, () => 2]]],
  }), /путь '0\.1', мутация «колбэк возвращает значение не типа T»/);
});
