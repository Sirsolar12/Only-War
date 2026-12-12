/**
 * Собственные тесты контрактного фаззера (D-148, C-075): ловит каждую из мутаций на модельной
 * функции, уважает `optional`/`nullable`/`union`, ловит изменение входа.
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
const OPTIONAL = ["0.count", "0.tag"];

test("фаззер: строгая модельная функция проходит все мутации", () => {
  const n = fuzzContract(strict, { name: "strict", calls: CALLS, optional: OPTIONAL, nullable: ["0.tag"] });
  assert.ok(n > 10, `мутаций выполнено: ${n}`);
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

test("фаззер: `null` на месте верхнего аргумента ловится (не нормализация)", () => {
  const lax = (input) => ({ name: typeof input?.name === "string" ? input.name : "default" });
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a" }]] }),
    /путь '0', мутация «null»/);
});

test("фаззер: удаление обязательного ключа ловится; optional — уважается", () => {
  const lax = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    return { name: input.name }; // count не проверяется вовсе
  };
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a", count: 2 }]] }),
    /путь '0\.count', мутация «delete»/);
  // с optional — удаление не предъявляется, остальные мутации продолжают предъявляться
  assert.throws(() => fuzzContract(lax, { name: "lax", calls: [[{ name: "a", count: 2 }]], optional: ["0.count"] }),
    /путь '0\.count', мутация «null»/);
});

test("фаззер: nullable — уважается; без списка — ловится", () => {
  const noteMayBeNull = (input) => {
    if (!isRec(input)) fail("input — запись");
    if (typeof input.name !== "string" || input.name.length === 0) fail("input.name");
    if (input.note !== undefined && input.note !== null && typeof input.note !== "string") fail("input.note — строка или null");
    return { name: input.name };
  };
  const calls = [[{ name: "a", note: "x" }]];
  const optional = ["0.note"]; // поле необязательное (удаление законно)
  assert.throws(() => fuzzContract(noteMayBeNull, { name: "t", calls, optional }),
    /путь '0\.note', мутация «null»/);
  fuzzContract(noteMayBeNull, { name: "t", calls, optional, nullable: ["0.note"] });
});

test("фаззер: union — уважается (поле object|string не предъявляется)", () => {
  const laxNumberName = (input) => {
    if (!isRec(input)) fail("input — запись");
    // нарушение: число принимается наравне со строкой (как если бы JSDoc объявил object|string)
    if (typeof input.name !== "string" && typeof input.name !== "number") fail("input.name");
    return { name: String(input.name) };
  };
  // union объявлен с основанием (JSDoc «object|string») — подстановки типов не предъявляются
  fuzzContract(laxNumberName, { name: "u", calls: [[{ name: "a" }]], union: ["0.name"], optional: ["0.name"] });
  // без union — подстановка «строка → число 7» ловится
  assert.throws(() => fuzzContract(laxNumberName, { name: "u", calls: [[{ name: "a" }]], optional: ["0.name"] }),
    /путь '0\.name', мутация «строка → число 7»/);
});

test("фаззер: первый элемент массива мутируется, остальные — нет", () => {
  const firstOnly = (items) => {
    if (!Array.isArray(items) || items.length === 0) fail("items — непустой массив");
    if (typeof items[0] !== "string") fail("items[0] — строка"); // проверяется только первый
    return items.length;
  };
  assert.equal(fuzzContract(firstOnly, { name: "f", calls: [[["a", 7]]] }) >= 1, true);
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
