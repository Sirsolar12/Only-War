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

test("OW-DATA-ITEM п. 6: у таланта 0 или 2 различные склонности (D-155)", () => {
  // D-155: [] — «склонности не заданы», начальное значение пустого Create Item; раньше [] был
  // отказом и талант нельзя было создать через интерфейс (кейс 39)
  assertItemSystem("talent", { aptitudes: [] });
  assertItemSystem("talent", {}); // aptitudes отсутствуют → [] → 0 — допустимо (D-155)
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["ws"] }), /ровно две склонности/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["ws", "bs", "ag"] }), /ровно две склонности/);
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

/* ───────────── OW-DATA-ACTOR п. 6: assertActorSystem ───────────── */

const { assertActorSystem } = await import("../../system/module/data/model-checks.mjs");

test("OW-DATA-ACTOR п. 6: корректные system character/npc проходят assertActorSystem", () => {
  assertActorSystem("character", { wounds: { max: 10, damage: 8, crit: 0 }, size: 4, skills: {}, fate: { max: 2, value: 2, temporary: [] }, aptitudes: ["general", "ag"] });
  assertActorSystem("npc", { wounds: { max: 10, damage: 10, crit: 1 }, size: 10, skills: {}, armour: { body: 3 } });
});

test("OW-DATA-ACTOR п. 6 (Q-263): верхние аргументы assertActorSystem — отказ", () => {
  assert.throws(() => assertActorSystem("comrade", {}), /неизвестный тип актёра/); // товарищ — фаза 8 (D-147)
  assert.throws(() => assertActorSystem("vehicle", {}), /неизвестный тип актёра/); // техника — фаза 12 (D-147)
  assert.throws(() => assertActorSystem("character", null), /должен быть объектом/);
  assert.throws(() => assertActorSystem("npc", [1]), /должен быть объектом/);
});

test("OW-DATA-ACTOR кейс 11: wounds.damage > wounds.max — отказ (D-022); частичные wounds — пропуск", () => {
  assert.throws(() => assertActorSystem("character", { wounds: { max: 10, damage: 11, crit: 0 } }), RangeError);
  assertActorSystem("character", {}); // wounds отсутствуют — схеме поля, инвариант не применим
  assertActorSystem("npc", { wounds: { max: 10, damage: 10, crit: 5 } }); // damage ≤ max, crit любой
});

test("OW-DATA-ACTOR кейс 24: size вне 1–10 / не целое — отказ (п. 0, D-147)", () => {
  assert.throws(() => assertActorSystem("character", { size: 0 }), RangeError);
  assert.throws(() => assertActorSystem("npc", { size: 11 }), RangeError);
  assert.throws(() => assertActorSystem("npc", { size: 4.5 }), RangeError);
  assertActorSystem("npc", { size: 1 });
});

test("OW-DATA-ACTOR п. 6: специализированное умение с рангом на корне — отказ; неизвестное умение — отказ", () => {
  assert.throws(() => assertActorSystem("character", { skills: { commonLore: { rank: 1, specialities: {} } } }), /ранг на корне специализированного/);
  assertActorSystem("character", { skills: { commonLore: { rank: 0, specialities: { imperialGuard: { rank: 2 } } } } });
  assert.throws(() => assertActorSystem("npc", { skills: { notASkill: { rank: 1 } } }), /неизвестное умение/);
});

test("OW-DATA-ACTOR кейсы 18–19: fate value > max / max > FATE_MAX_LIMIT — отказ (D-027)", () => {
  assert.throws(() => assertActorSystem("character", { fate: { max: 2, value: 3, temporary: [] } }), /больше fate\.max/);
  assert.throws(() => assertActorSystem("character", { fate: { max: 6, value: 0, temporary: [] } }), /0…5/);
  assertActorSystem("character", { fate: { max: 5, value: 5, temporary: [] } });
});

test("OW-DATA-ACTOR п. 6: fate temporary с burnable !== false — отказ (D-027); не у npc", () => {
  assert.throws(() => assertActorSystem("character", { fate: { max: 2, value: 1, temporary: [{ source: "x", expires: "scene", burnable: true }] } }), /burnable должен быть false/);
  assertActorSystem("character", { fate: { max: 2, value: 1, temporary: [{ source: "x", expires: "session", burnable: false }] } });
  assertActorSystem("npc", { fate: { max: 99 } }); // у npc fate нет — блок пропускается
});

test("OW-DATA-ACTOR кейс 31: aptitudes с неизвестной склонностью — отказ (элемент не отброшен молча, Q-265)", () => {
  assert.throws(() => assertActorSystem("character", { aptitudes: ["general", "notAnAptitude"] }), /неизвестная склонность/);
  assertActorSystem("character", { aptitudes: ["general", "finesse"] });
  assertActorSystem("npc", { aptitudes: ["notAnAptitude"] }); // у npc aptitudes нет — блок пропускается
});
