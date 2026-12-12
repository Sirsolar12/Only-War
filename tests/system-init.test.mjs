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
      SetField: class SetField extends Field {},
      ObjectField: class ObjectField extends Field {},
      TypedObjectField: class TypedObjectField extends Field {},
    }
  },
  abstract: { TypeDataModel: class TypeDataModel {} },
  documents: { Actor: class Actor {}, Item: class Item {} },
  applications: {
    api: { HandlebarsApplicationMixin: (Base) => class extends Base {} },
    sheets: { ActorSheetV2: class ActorSheetV2 {}, ItemSheetV2: class ItemSheetV2 {} },
    apps: {
      DocumentSheetConfig: {
        // v14 (ревью Q-252 F-01): первый аргумент — класс документа; строки отклоняются
        registerSheet: (documentClass, scope, sheetClass, options) => {
          if (typeof documentClass !== "function") {
            throw new TypeError("DocumentSheetConfig.registerSheet: ожидается класс документа");
          }
          (globalThis.__registeredSheets ??= []).push({ documentClass, scope, sheetClass, options });
        }
      }
    },
    handlebars: {
      loadTemplates: (paths) => { (globalThis.__loadedTemplates ??= []).push(...paths); },
      renderTemplate: async () => "<div></div>"
    },
  }
};
globalThis.Handlebars = { registerHelper: () => {} };
globalThis.Hooks = { once: (name, fn) => { hooks[name] = fn; }, on: () => {} };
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
  assert.deepEqual(Object.keys(CONFIG.Item.dataModels).sort(),
    ["ammo", "armour", "gear", "talent", "trait", "weapon"]); // шесть типов фазы 1 (D-147)
  assert.ok(settings.has("only-war.systemMigrationVersion"));
  assert.ok(settings.has("only-war.righteousFuryScope"));
  assert.equal(game.settings.get("only-war", "righteousFuryScope"), "all");
});

test("registerSheet получает классы foundry.documents, не строки (Q-252 F-01)", () => {
  const sheets = globalThis.__registeredSheets;
  assert.deepEqual(sheets.map((r) => r.documentClass.name), ["Actor", "Item"]);
  for (const { documentClass, sheetClass } of sheets) {
    assert.equal(typeof documentClass, "function");
    assert.equal(typeof sheetClass, "function");
  }
  assert.equal(globalThis.foundry.documents.Actor, sheets[0].documentClass);
  assert.equal(globalThis.foundry.documents.Item, sheets[1].documentClass);
  // строка вместо класса отклоняется моком, как в v14
  assert.throws(() => globalThis.foundry.applications.apps.DocumentSheetConfig.registerSheet("Actor", "only-war", class {}, {}));
});

test("схемы моделей строятся", () => {
  // Фаза 1 (OW-DATA-ACTOR пп. 2–3): базовые поля среза + опыт/склонности/судьба/безумие/развращённость
  assert.deepEqual(Object.keys(CONFIG.Actor.dataModels.character.defineSchema()),
    ["biography", "notes", "characteristics", "wounds", "fatigue", "size", "skills",
      "experience", "aptitudes", "fate", "insanity", "corruption"]);
  // Фаза 1 (OW-DATA-ITEM п. 2): поля среза + reload, qualities, physical, rules
  assert.deepEqual(Object.keys(CONFIG.Item.dataModels.weapon.defineSchema()),
    ["description", "class", "range", "rof", "damage", "pen", "clip", "jammed",
      "reload", "qualities", "quantity", "weight", "availability", "craftsmanship", "equipped", "rules"]);
});

test("ready у ГМа записывает версию миграции", async () => {
  await hooks.ready();
  assert.equal(game.settings.get("only-war", "systemMigrationVersion"), "0.1.0");
});
