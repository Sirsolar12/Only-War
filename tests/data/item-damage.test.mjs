/**
 * Тесты `parseDamage`/`formatDamage` (OW-DATA-ITEM п. 2; тест-кейсы 1–7, 33 карточки).
 * Чистые функции без Foundry.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

const { parseDamage, formatDamage } = await import("../../system/module/data/item-damage.mjs");

test("OW-DATA-ITEM кейс 1: parseDamage «1к10+3 Э» → 1к10+3 energy", () => {
  assert.deepEqual(parseDamage("1к10+3 Э"), { n: 1, s: 10, flat: 3, type: "energy", footnote: false });
});

test("OW-DATA-ITEM кейс 2: parseDamage «2к10 В» → 2к10 explosive", () => {
  assert.deepEqual(parseDamage("2к10 В"), { n: 2, s: 10, flat: 0, type: "explosive", footnote: false });
});

test("OW-DATA-ITEM кейс 3: parseDamage «1к5+2 У» → к5 impact (D-014)", () => {
  assert.deepEqual(parseDamage("1к5+2 У"), { n: 1, s: 5, flat: 2, type: "impact", footnote: false });
});

test("OW-DATA-ITEM кейс 4: «1к10-2 У» → flat −2; «1к10-2» без буквы типа → RangeError", () => {
  assert.deepEqual(parseDamage("1к10-2 У"), { n: 1, s: 10, flat: -2, type: "impact", footnote: false });
  assert.throws(() => parseDamage("1к10-2"), RangeError); // буква типа обязательна (ревью Q-261 B4)
});

test("OW-DATA-ITEM кейс 5: «3к10 Э *» → footnote true", () => {
  assert.deepEqual(parseDamage("3к10 Э *"), { n: 3, s: 10, flat: 0, type: "energy", footnote: true });
});

test("OW-DATA-ITEM кейс 6: к6, «Взрыв (10+1к10)», пустая, «*», «-» → RangeError", () => {
  assert.throws(() => parseDamage("1к6+1 Э"), RangeError); // только к5/к10 (D-014)
  assert.throws(() => parseDamage("Взрыв (10+1к10)"), RangeError); // рейтинг особенности
  assert.throws(() => parseDamage(""), RangeError);
  assert.throws(() => parseDamage("*"), RangeError); // урон от боеприпаса (B-065)
  assert.throws(() => parseDamage("-"), RangeError); // урона нет (B-065)
});

test("OW-DATA-ITEM кейс 7: formatDamage — «1к10+3», «2к10», «1к10-2»", () => {
  assert.equal(formatDamage({ n: 1, s: 10, flat: 3 }), "1к10+3");
  assert.equal(formatDamage({ n: 2, s: 10, flat: 0 }), "2к10");
  assert.equal(formatDamage({ n: 1, s: 10, flat: -2 }), "1к10-2");
});

test("OW-DATA-ITEM кейс 33: пробелы вокруг знака и перед буквой; без буквы — RangeError", () => {
  assert.deepEqual(parseDamage("1к10+3Э"), { n: 1, s: 10, flat: 3, type: "energy", footnote: false });
  assert.deepEqual(parseDamage("1к10 + 3 Э"), { n: 1, s: 10, flat: 3, type: "energy", footnote: false });
  assert.throws(() => parseDamage("1к10+3"), RangeError);
});

test("OW-DATA-ITEM п. 2 (Q-263, B-064): верхние аргументы parseDamage/formatDamage — отказ", () => {
  assert.throws(() => parseDamage(null), RangeError);
  assert.throws(() => parseDamage(10), RangeError);
  assert.throws(() => formatDamage(null), RangeError); // верхняя запись → requireRecord
  assert.throws(() => formatDamage({ n: 1, s: 6, flat: 0 }), RangeError); // кость только к5/к10
  assert.throws(() => formatDamage({ n: 0, s: 10, flat: 0 }), RangeError);
});

test("OW-DATA-ITEM п. 2: сноска и «Р» — резаный", () => {
  assert.deepEqual(parseDamage("2к10 Р"), { n: 2, s: 10, flat: 0, type: "rending", footnote: false });
  assert.deepEqual(parseDamage("2к10 Э*"), { n: 2, s: 10, flat: 0, type: "energy", footnote: true });
});
