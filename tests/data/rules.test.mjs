/**
 * Тесты `validateRule` (OW-DATA-ITEM п. 7; тест-кейсы 19–24). Минимальный мок `foundry.data.fields`
 * — rules.mjs разбирает поля при загрузке; проверяется только чистая функция.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.foundry = {
  data: { fields: { ArrayField: class {}, NumberField: class {}, ObjectField: class {}, SchemaField: class { constructor(schema) { this.schema = schema; } }, StringField: class {} } },
};
const { OW } = await import("../../system/module/config.mjs");
globalThis.CONFIG = { OW };
const { validateRule, ruleField } = await import("../../system/module/data/rules.mjs");

const modifier = (over = {}) => ({ type: "modifier", selector: "skill:dodge", value: 10, mode: "always", ...over });

test("OW-DATA-ITEM кейс 19: rule modifier skill:dodge value 10 always — принят", () => {
  validateRule(modifier());
});

test("OW-DATA-ITEM кейс 20: rule modifier value null — отклонено", () => {
  assert.throws(() => validateRule(modifier({ value: null })), RangeError);
  assert.throws(() => validateRule(modifier({ value: undefined })), RangeError);
  assert.throws(() => validateRule(modifier({ value: 1.5 })), RangeError);
});

test("OW-DATA-ITEM кейс 21: rule situational mode always — отклонено (mode)", () => {
  assert.throws(() => validateRule({ type: "situational", selector: "characteristic:wp", value: 10, mode: "always" }), /toggle или prompt/);
  validateRule({ type: "situational", selector: "characteristic:wp", value: 10, mode: "toggle" });
  validateRule({ type: "situational", selector: "characteristic:wp", value: 10, mode: "prompt", predicate: { testTag: "fear" } });
});

test("OW-DATA-ITEM кейс 22: note с value null — принят; note с пустым label — отклонено", () => {
  validateRule({ type: "note", label: "OW.Note.X", value: null });
  validateRule({ type: "note", label: "OW.Note.X" }); // value отсутствует — схема даёт null
  assert.throws(() => validateRule({ type: "note", label: "", value: null }), RangeError);
  assert.throws(() => validateRule({ type: "note", label: "OW.Note.X", value: 5 }), RangeError);
});

test("OW-DATA-ITEM кейс 23: грамматика селектора фазы 1", () => {
  validateRule(modifier({ selector: "skill:commonLore:imperialGuard" })); // commonLore — специализированное
  assert.throws(() => validateRule(modifier({ selector: "skill:dodge:x" })), RangeError); // dodge не специализированное
  assert.throws(() => validateRule(modifier({ selector: "skill:nope" })), RangeError); // нет в SKILLS
  assert.throws(() => validateRule(modifier({ selector: "weapon:group:las" })), RangeError); // не в фазе 1
  for (const s of ["test", "attack", "attack:melee", "attack:ranged", "initiative"]) {
    validateRule(modifier({ selector: s }));
  }
  validateRule(modifier({ selector: "characteristic:wp" }));
  validateRule(modifier({ selector: "weapon:class:basic" }));
  validateRule(modifier({ selector: "weapon:quality:reliable" }));
  assert.throws(() => validateRule(modifier({ selector: "characteristic:xxx" })), RangeError);
  assert.throws(() => validateRule(modifier({ selector: "weapon:class:nope" })), RangeError);
  assert.throws(() => validateRule(modifier({ selector: "weapon:quality:notAQuality" })), RangeError);
  assert.throws(() => validateRule(modifier({ selector: "" })), RangeError); // пустой селектор
});

test("OW-DATA-ITEM кейс 24: type handler — отклонено (тип не в реестре фазы 1)", () => {
  assert.throws(() => validateRule({ type: "handler", key: "talent.hatred" }), RangeError);
  assert.throws(() => validateRule({ type: "damage", selector: "attack", formula: "+1" }), RangeError);
  assert.throws(() => validateRule({ type: null }), RangeError);
});

test("OW-DATA-ITEM п. 7 (Q-263, B-064): верхний аргумент и predicate/options — объекты", () => {
  assert.throws(() => validateRule(null), /должен быть объектом/); // requireRecord
  assert.throws(() => validateRule([modifier()]), /должен быть объектом/);
  assert.throws(() => validateRule(modifier({ predicate: null })), RangeError); // не null
  assert.throws(() => validateRule(modifier({ predicate: [] })), RangeError); // не массив
  assert.throws(() => validateRule(modifier({ options: "x" })), RangeError);
  assert.throws(() => validateRule(modifier({ predicate: "x" })), RangeError);
});

test("OW-DATA-ITEM п. 7: ruleField — схема элемента §5.9 без изменений полей", () => {
  const schema = ruleField();
  assert.deepEqual(Object.keys(schema.schema ?? schema.options),
    ["type", "selector", "stage", "value", "formula", "predicate", "mode", "label", "key", "options"]);
});
