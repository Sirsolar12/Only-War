/**
 * Дымовой тест точки входа без Foundry: подменяем минимальные глобальные объекты,
 * импортируем only-war.mjs и проверяем, что init/ready регистрируют модели и настройки.
 * Это не заменяет проверку в настоящем Foundry v14 (TESTING.md), но ловит ошибки импорта и опечатки.
 */
/* global CONFIG, game */
import { test } from "node:test";
import assert from "node:assert/strict";

const hooks = {};
const settings = new Map();
class Field { constructor(options) { this.options = options; } }

globalThis.foundry = {
  data: {
    fields: {
      HTMLField: class HTMLField extends Field {},
      SchemaField: class SchemaField extends Field {},
      NumberField: class NumberField extends Field {},
      StringField: class StringField extends Field {},
      BooleanField: class BooleanField extends Field {},
      ArrayField: class ArrayField extends Field {},
    }
  },
  abstract: { TypeDataModel: class TypeDataModel {} }
};
globalThis.Hooks = { once: (name, fn) => { hooks[name] = fn; } };
globalThis.CONFIG = { Actor: { dataModels: {} }, Item: { dataModels: {} } };
globalThis.game = {
  user: { isActiveGM: true },
  system: { version: "0.1.0" },
  i18n: { localize: (key, data) => `${key} ${JSON.stringify(data ?? {})}` },
  settings: {
    register: (ns, key, cfg) => settings.set(`${ns}.${key}`, { ...cfg, value: cfg.default }),
    get: (ns, key) => settings.get(`${ns}.${key}`).value,
    set: async (ns, key, value) => { settings.get(`${ns}.${key}`).value = value; }
  }
};

await import("../system/only-war.mjs");

test("init регистрирует CONFIG.OW, модели и настройки", () => {
  hooks.init();
  assert.ok(CONFIG.OW.characteristics.ws);
  assert.deepEqual(Object.keys(CONFIG.Actor.dataModels).sort(), ["character", "npc"]);
  assert.deepEqual(Object.keys(CONFIG.Item.dataModels).sort(), ["armour", "gear", "talent", "trait", "weapon"]);
  assert.ok(settings.has("only-war.systemMigrationVersion"));
});

test("схемы моделей строятся", () => {
  assert.deepEqual(Object.keys(CONFIG.Actor.dataModels.character.defineSchema()),
    ["biography", "notes", "characteristics", "wounds", "fatigue", "size", "skills"]);
  assert.deepEqual(Object.keys(CONFIG.Item.dataModels.weapon.defineSchema()),
    ["description", "class", "range", "rof", "damage", "pen", "clip", "jammed"]);
});

test("ready у ГМа записывает версию миграции", async () => {
  await hooks.ready();
  assert.equal(game.settings.get("only-war", "systemMigrationVersion"), "0.1.0");
});
