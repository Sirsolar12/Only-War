/**
 * Тесты `assertItemSystem` (OW-DATA-ITEM п. 8; тест-кейсы 13, 32 в слое инвариантов).
 * Минимальный мок `foundry.data.fields` — model-checks.mjs импортирует rules.mjs.
 */
import { test } from "node:test";
import assert from "node:assert/strict";

globalThis.foundry = {
  data: { fields: { ArrayField: class {}, NumberField: class {}, ObjectField: class {}, SchemaField: class {}, StringField: class {} } },
};
const { OW } = await import("../../system/module/config.mjs");
globalThis.CONFIG = { OW };
const { assertItemSystem } = await import("../../system/module/data/model-checks.mjs");

test("OW-DATA-ITEM п. 8: корректные system шести типов проходят", () => {
  assertItemSystem("weapon", { rules: [] });
  assertItemSystem("armour", { locations: ["body", "head"], erased: ["head"], rules: [] });
  assertItemSystem("gear", {});
  assertItemSystem("ammo", {});
  assertItemSystem("talent", { aptitudes: ["ws", "bs"] });
  assertItemSystem("trait", {});
});

test("OW-DATA-ITEM кейс 32: erased [notAZone] / aptitudes [ws, notAnAptitude] — отказ, элемент не отброшен молча", () => {
  assert.throws(() => assertItemSystem("armour", { locations: ["body"], erased: ["notAZone"] }), /вне system.locations/);
  assert.throws(() => assertItemSystem("armour", { locations: ["body"], erased: ["head"] }), /вне system.locations/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["ws", "notAnAptitude"] }), /неизвестная склонность/);
  // erased как Set (рантайм SetField) — та же проверка
  assertItemSystem("armour", { locations: ["body", "head"], erased: new Set(["head"]) });
  assert.throws(() => assertItemSystem("armour", { locations: ["body"], erased: new Set(["head"]) }), /вне system.locations/);
});

test("OW-DATA-ITEM п. 6: у таланта ровно две склонности", () => {
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["ws"] }), /ровно две склонности/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: [] }), /ровно две склонности/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["ws", "bs", "ag"] }), /ровно две склонности/);
  assert.throws(() => assertItemSystem("talent", {}), /ровно две склонности/); // aptitudes отсутствуют → [] → 0 ≠ 2
});

test("OW-DATA-ITEM п. 7: каждый элемент rules — через validateRule", () => {
  assertItemSystem("gear", { rules: [{ type: "note", label: "OW.Note.X", value: null }] });
  assert.throws(() => assertItemSystem("gear", { rules: [{ type: "handler", key: "x" }] }), /rule\.type/);
  assert.throws(() => assertItemSystem("weapon", { rules: [{ type: "modifier", selector: "skill:dodge", value: null }] }), /rule\.value/);
  assert.throws(() => assertItemSystem("weapon", { rules: "x" }), /должен быть массивом/);
  assert.throws(() => assertItemSystem("weapon", { rules: null }), /должен быть массивом/); // null — не «нет правил» (B-064)
});

test("OW-DATA-ITEM п. 8 (Q-263): верхние аргументы assertItemSystem — отказ", () => {
  assert.throws(() => assertItemSystem("psy"), /неизвестный тип предмета/); // психосилы — фаза 9 (D-147)
  assert.throws(() => assertItemSystem("regiment"), /неизвестный тип предмета/); // полк — фаза 7 (D-147)
  assert.throws(() => assertItemSystem("gear", null), /должен быть объектом/);
  assert.throws(() => assertItemSystem("gear", [1]), /должен быть объектом/);
  assert.throws(() => assertItemSystem("gear", "x"), /должен быть объектом/);
});
