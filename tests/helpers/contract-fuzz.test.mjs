/**
 * Собственные тесты контрактного фаззера (D-148/D-150, C-075/C-082): ловит каждую мутацию на
 * модельной функции, уважает `optional`/`nullable`/`union` раздельно по виду мутации, ловит
 * изменение входа. Каждый тест сформулирован так, что «мутант генератора» (пропуск мутации)
 * роняет самотест (Q-272 R3).
 */
import test from "node:test";
import assert from "node:assert/strict";
import { fuzzContract } from "./contract-fuzz.mjs";

const fail = (m) => { throw new RangeError(m); };
const isRec = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** Модельная функция со строгим контрактом: `{ name: string, count?: number, tag?: string|null }`. */
function strict(input) {
  if (!isRec(input)) fail("input — запись");
  if (typeof input.name !== "string" || input.name.length === 0) fail("input.name — непустая строка");
  if (input.count !== undefined && (!Number.isInteger(input.count) || input.count < 0)) fail("input.count — целое ≥ 0");
  if (input.tag !== undefined && input.tag !== null && typeof input.tag !== "string") fail("input.tag — строка или null");
  return { name: input.name, count: input.count ?? 0, tag: input.tag ?? null };
}

const CALLS = [[{ name: "a", count: 2, tag: "t" }], [{ name: "b", tag: null }], [{ name: "c", count: 0 }]];
const OPTIONAL = {
  "0.count": "JSDoc: count?: number, карточка — необязательно",
  "0.tag": "JSDoc: tag?: string|null, карточка — необязательно",
};
const NULLABLE = {
  "0.tag": "JSDoc: tag?: string|null, null объявлен контрактом",
};

test("фаззер: строгая модельная функция проходит все мутации", () => {
  const n = fuzzContract(strict, { name: "strict", calls: CALLS, optional: OPTIONAL, nullable: NULLABLE });
  assert.ok(n >= 20, `мутаций выполнено: ${n}`);
});

test("мутант генератора: boolean → \"yes\" (отдельный вид)", () => {
  // Функция принимает "yes" там, где нужен boolean — если генератор не породит bool-мутацию,
  // fuzzContract пройдёт и этот тест упадёт.
  const laxBool = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.enabled !== "boolean" && input.enabled !== "yes") fail("input.enabled");
    return { enabled: input.enabled === true };
  };
  assert.throws(() => fuzzContract(laxBool, { name: "laxBool", calls: [[{ enabled: true }]] }),
    /путь '0\.enabled', мутация «boolean → "yes"»/);
});

test("мутант генератора: массив → запись (отдельный вид)", () => {
  const laxArray = (input) => {
    if (!isRec(input)) fail("input");
    // принимает и массив, и запись — массив→запись не ловится
    if (!Array.isArray(input.items) && !isRec(input.items)) fail("items");
    return { n: Array.isArray(input.items) ? input.items.length : 0 };
  };
  assert.throws(() => fuzzContract(laxArray, { name: "laxArray", calls: [[{ items: ["a"] }]] }),
    /путь '0\.items', мутация «array → запись»/);
});

test("мутант генератора: запись → декорированный массив (отдельный вид)", () => {
  const laxRecord = (input) => {
    if (!input || typeof input !== "object") fail("input — запись"); // массив проходит
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    return { name: input.name };
  };
  assert.throws(() => fuzzContract(laxRecord, { name: "laxRecord", calls: [[{ name: "a" }]] }),
    /путь '0', мутация «record → декорированный массив»/);
});

test("мутант генератора: число → строка \"1\" (отдельный вид)", () => {
  const laxNum = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.n !== "number" && typeof input.n !== "string") fail("input.n");
    return { n: Number(input.n) };
  };
  assert.throws(() => fuzzContract(laxNum, { name: "laxNum", calls: [[{ n: 3 }]] }),
    /путь '0\.n', мутация «число → строка "1"»/);
});

test("мутант генератора: строка → число 7 (отдельный вид)", () => {
  const laxStr = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" && typeof input.name !== "number") fail("input.name — строка или число");
    return { name: String(input.name) };
  };
  assert.throws(() => fuzzContract(laxStr, { name: "laxStr", calls: [[{ name: "a" }]] }),
    /путь '0\.name', мутация «строка → число 7»/);
});

test("мутант генератора: удаление обязательного ключа (отдельный вид)", () => {
  const laxDelete = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (input.name !== undefined && (typeof input.name !== "string" || input.name.length === 0)) fail("input.name");
    // отсутствие name принимается — delete не ловится
    return { name: input.name ?? "default" };
  };
  assert.throws(() => fuzzContract(laxDelete, { name: "laxDelete", calls: [[{ name: "a" }]] }),
    /путь '0\.name', мутация «delete»/);
});

test("мутант генератора: null верхнего примитива (D-150/R2)", () => {
  const lax = (value) => {
    if (value !== null && typeof value !== "string") fail("value — строка или null");
    return value ?? "default";
  };
  assert.throws(() => fuzzContract(lax, { name: "topStr", calls: [["hi"]] }),
    /путь '0', мутация «null»/);
});

test("мутант генератора: null верхнего числа (D-150/R2)", () => {
  const lax = (value) => {
    if (value !== null && typeof value !== "number") fail("value — число или null");
    return value ?? 0;
  };
  assert.throws(() => fuzzContract(lax, { name: "topNum", calls: [[5]] }),
    /путь '0', мутация «null»/);
});

test("мутант генератора: null верхней функции (D-150/R2)", () => {
  const lax = (fn) => {
    if (fn !== null && typeof fn !== "function") fail("fn — функция или null");
    return typeof fn === "function" ? fn() : "default";
  };
  assert.throws(() => fuzzContract(lax, { name: "topFn", calls: [[() => 1]] }),
    /путь '0', мутация «null»/);
});

test("мутант генератора: рекурсия в [0] (первый элемент массива)", () => {
  // Функция не проверяет тип первого элемента массива — если генератор не рекурсирует в [0],
  // fuzzContract пройдёт.
  const laxFirst = (items) => {
    if (!Array.isArray(items) || items.length === 0) fail("items — непустой массив");
    if (items[0] === null || items[0] === undefined) fail("items[0] — null/undefined");
    // items[0] type not checked — string->7 slips through
    return items.length;
  };
  assert.throws(() => fuzzContract(laxFirst, { name: "laxFirst", calls: [[["a"]]] }),
    /путь '0\.0', мутация «строка → число 7»/);
});

test("мутант генератора: null вложенного скаляра (рекурсия)", () => {
  const laxNested = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (!isRec(input.attack)) fail("attack — запись");
    if (input.attack.flat !== null && typeof input.attack.flat !== "number") fail("flat");
    return true;
  };
  assert.throws(() => fuzzContract(laxNested, { name: "laxNested", calls: [[{ attack: { flat: 3 } }]] }),
    /путь '0\.attack\.flat', мутация «null»/);
});

test("раздельность union (D-150/R1): union освобождает только перечисленные смены типа, НЕ delete и НЕ null", () => {
  // Поле name — string|number (union). Корректная реализация принимает строку и число,
  // но отклоняет delete и null.
  const acceptsStringOrNumber = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" && typeof input.name !== "number") fail("input.name — строка или число");
    return { name: String(input.name) };
  };
  const calls = [[{ name: "a" }]];
  const union = { "0.name": { types: ["str"], basis: "JSDoc: name: string|number (тестовый пример D-150)" } };

  // С union (тип-изменение str разрешено) — проходит.
  fuzzContract(acceptsStringOrNumber, { name: "u", calls, union });

  // Мутант: функция принимает delete (имя отсутствует) — fuzzContract должен поймать.
  const acceptsMissing = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (input.name !== undefined && typeof input.name !== "string" && typeof input.name !== "number") fail("bad type");
    return { name: String(input.name ?? "default") };
  };
  assert.throws(() => fuzzContract(acceptsMissing, { name: "u-del", calls, union }),
    /путь '0\.name', мутация «delete»/);

  // Мутант: функция принимает null — fuzzContract должен поймать.
  const acceptsNull = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (input.name !== null && typeof input.name !== "string" && typeof input.name !== "number") fail("bad type");
    return { name: String(input.name ?? "default") };
  };
  assert.throws(() => fuzzContract(acceptsNull, { name: "u-null", calls, union }),
    /путь '0\.name', мутация «null»/);

  // Без union — тип-изменение str ловится.
  assert.throws(() => fuzzContract(acceptsStringOrNumber, { name: "u-no", calls }),
    /путь '0\.name', мутация «строка → число 7»/);
});

test("раздельность union: type-change не освобождает другие type-change", () => {
  // union разрешает только "num" (число->строка), но поле boolean и получает "bool" мутацию.
  const acceptsBoolOrString = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.flag !== "boolean" && typeof input.flag !== "string") fail("flag");
    return true;
  };
  const unionOnlyNum = { "0.flag": { types: ["num"], basis: "тест: разрешён только num" } };
  // bool мутация должна всё равно ловиться (union разрешает num, а не bool)
  assert.throws(() => fuzzContract(acceptsBoolOrString, { name: "u-bool", calls: [[{ flag: true }]], union: unionOnlyNum }),
    /путь '0\.flag', мутация «boolean → "yes"»/);
});

test("optional освобождает только delete (D-150): null всё ещё ловится", () => {
  const lax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    // count не проверяется вовсе
    return { name: input.name };
  };
  // без optional — delete ловится
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a", count: 2 }]] }),
    /путь '0\.count', мутация «delete»/);
  // с optional — delete освобождён, но null ловится
  assert.throws(() => fuzzContract(lax, {
    name: "lax",
    calls: [[{ name: "a", count: 2 }]],
    optional: { "0.count": "JSDoc: count?: number" },
  }), /путь '0\.count', мутация «null»/);
});

test("nullable освобождает только null (D-150): delete и type-change всё ещё ловятся", () => {
  const noteMayBeNull = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    // note: принимает undefined и null, но НЕ принимает число/строку-не-строку? принимает string|null
    if (input.note !== undefined && input.note !== null && typeof input.note !== "string") fail("input.note — строка или null");
    return { name: input.name };
  };
  const calls = [[{ name: "a", note: "x" }]];
  const optional = { "0.note": "JSDoc: note?: string|null — необязательное" };
  // без nullable — null ловится
  assert.throws(() => fuzzContract(noteMayBeNull, { name: "t", calls, optional }),
    /путь '0\.note', мутация «null»/);
  // с nullable — null освобождён
  const n = fuzzContract(noteMayBeNull, { name: "t", calls, optional, nullable: { "0.note": "JSDoc: note?: string|null — null объявлен" } });
  assert.ok(n >= 2);
  // но delete по-прежнему разрешён только optional; type-change ловится
  const laxType = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    // принимает число вместо строки
    if (input.note !== undefined && input.note !== null && typeof input.note !== "string" && typeof input.note !== "number") fail("bad");
    return { name: input.name };
  };
  assert.throws(() => fuzzContract(laxType, { name: "t2", calls, optional, nullable: { "0.note": "JSDoc: note?: string|null" } }),
    /путь '0\.note', мутация «строка → число 7»/);
});

test("исключения на вызов (D-150/R5): per-call объединяется с глобальными", () => {
  // поле tag required только в режиме "strict" (вызов 1), в режиме "loose" (вызов 0) — необязательно
  const fn = (mode, payload) => {
    if (mode !== "loose" && mode !== "strict") fail("mode");
    if (!isRec(payload)) fail("payload");
    if (mode === "strict") {
      if (typeof payload.tag !== "string") fail("tag required in strict");
    } else {
      if (payload.tag !== undefined && typeof payload.tag !== "string") fail("tag type");
    }
    return true;
  };
  // глобально tag не optional; per-call для loose-вызова — optional
  const n = fuzzContract(fn, {
    name: "perCall",
    calls: [
      { args: ["loose", { tag: "x" }], optional: { "1.tag": "карточка: tag необязателен в loose-режиме" } },
      ["strict", { tag: "x" }],
    ],
  });
  assert.ok(n >= 4);
  // если забыть per-call optional, loose-вызов падает на delete (функция примет отсутствие tag)
  assert.throws(() => fuzzContract(fn, { name: "perCall-bad", calls: [["loose", { tag: "x" }], ["strict", { tag: "x" }]] }),
    /вызов 0, путь '1\.tag', мутация «delete»/);
});

test("перечень значений строки — не union (D-150): union по значениям строки маскирует баг", () => {
  // имитация zeroCharEffect: char — строка из фиксированного набора
  const charEffect = (input) => {
    if (!isRec(input)) fail("input");
    const allowed = new Set(["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"]);
    if (!allowed.has(input.char)) fail("char — одна из характеристик");
    return true;
  };
  // правильная функция, без union — фаззер проходит (str->7 отклоняется функцией)
  fuzzContract(charEffect, { name: "charEffect", calls: [[{ char: "ws" }]] });

  // баг: функция принимает число там, где допустима только строка из перечня
  const laxChar = (input) => {
    if (!isRec(input)) fail("input");
    if (typeof input.char !== "string" && typeof input.char !== "number") fail("char type");
    return true;
  };
  // без union фаззер ловит баг
  assert.throws(() => fuzzContract(laxChar, { name: "laxChar", calls: [[{ char: "ws" }]] }),
    /путь '0\.char', мутация «строка → число 7»/);
});

test("фаззер: заморозка функции ловит запись в свойство (D-150/R2)", () => {
  const mutatesFn = (fn) => {
    if (typeof fn !== "function") fail("fn");
    fn.calls = (fn.calls ?? 0) + 1; // мутация входа
    return fn.calls;
  };
  assert.throws(() => fuzzContract(mutatesFn, { name: "mutFn", calls: [[() => 1]] }),
    /TypeError|изменил вход|незамороженн/);
});

test("фаззер: изменение входа ловится (Q-269 R1 — applyBleeding)", () => {
  const mutates = (items) => {
    if (!Array.isArray(items)) fail("items — массив");
    items.push("extra");
    return items.length;
  };
  assert.throws(() => fuzzContract(mutates, { name: "m", calls: [[['a']]] }),
    /TypeError|изменил вход|незамороженн/);
});

test("фаззер: TypeError вместо RangeError — падение с сообщением", () => {
  const throwsType = (input) => {
    if (!isRec(input)) throw new TypeError("input — запись");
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

test("фаззер: рекурсия — вложенная запись и первый элемент вложенного массива мутируются", () => {
  const deep = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (!isRec(input.attack)) fail("attack — запись");
    if (!Array.isArray(input.attack.zones) || input.attack.zones.length === 0) fail("attack.zones — массив");
    if (typeof input.attack.zones[0] !== "string") fail("attack.zones[0] — строка");
    if (!isRec(input.attack.damage) || typeof input.attack.damage.flat !== "number") fail("attack.damage.flat — число");
    return true;
  };
  const n = fuzzContract(deep, { name: "deep", calls: [[{ attack: { zones: ["body"], damage: { flat: 3 } } }]] });
  assert.ok(n > 10);
});

test("фаззер: формат API (D-150) — старый массив optional/nullable/union отклоняется", () => {
  const fn = (input) => {
    if (!isRec(input) || typeof input.name !== "string") fail("bad");
    return true;
  };
  assert.throws(() => fuzzContract(fn, { name: "old", calls: [[{ name: "a" }]], optional: ["0.name"] }),
    /optional должен быть объектом/);
  assert.throws(() => fuzzContract(fn, { name: "old", calls: [[{ name: "a" }]], nullable: ["0.name"] }),
    /nullable должен быть объектом/);
  assert.throws(() => fuzzContract(fn, { name: "old", calls: [[{ name: "a" }]], union: ["0.name"] }),
    /union должен быть объектом/);
});

test("фаззер: union.types не принимает delete/null (D-150)", () => {
  const fn = (input) => {
    if (!isRec(input) || typeof input.name !== "string") fail("bad");
    return true;
  };
  assert.throws(() => fuzzContract(fn, {
    name: "badUnion",
    calls: [[{ name: "a" }]],
    union: { "0.name": { types: ["null"], basis: "плохо" } },
  }), /допустимы только/);
});
