/**
 * Тесты слоя Foundry для задачи 3 среза OW-UI-ATTACK-SLICE (D-144): пункт «инициализация»
 * (регистрация классов документов, листов, настройки `righteousFuryScope`) и `startAttack`
 * с подставными `game` / `ui` / `Roll` / `ChatMessage` (без запуска Foundry, как в
 * `tests/system-init.test.mjs`). Пункт «сокет» — задача 4 (C-058).
 */
/* global foundry, game, CONFIG */
import { test } from "node:test";
import assert from "node:assert/strict";

class Field { constructor(options) { this.options = options; } }

const registeredSheets = [];
const loadedTemplates = [];
const warns = [];
const createdMessages = [];
const itemUpdates = [];

// Настраиваемый бросок: total задаёт тест
let rollTotal = 14;
class MockRoll {
  constructor(formula) { this.formula = formula; this.total = null; }
  async evaluate() { this.total = rollTotal; return this; }
}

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
  abstract: { TypeDataModel: class TypeDataModel {} },
  documents: { Actor: class Actor {}, Item: class Item {} },
  applications: {
    api: {
      HandlebarsApplicationMixin: (Base) => class extends Base {},
      DialogV2: { wait: async () => null },
    },
    sheets: { ActorSheetV2: class ActorSheetV2 {}, ItemSheetV2: class ItemSheetV2 {} },
    apps: {
      DocumentSheetConfig: {
        registerSheet: (docName, scope, sheetClass, options) => registeredSheets.push({ docName, scope, sheetClass, options }),
      }
    },
    handlebars: {
      loadTemplates: (paths) => loadedTemplates.push(...paths),
      renderTemplate: async (path, data) => `<div data-path="${path}">${data.attack?.hitList?.length ?? 0}</div>`,
    },
  },
};
globalThis.Handlebars = { registerHelper: () => {} };
globalThis.Roll = MockRoll;
globalThis.ChatMessage = {
  getSpeaker: ({ actor }) => ({ alias: actor.name }),
  create: async (data) => { createdMessages.push(data); return { id: "msg1", ...data }; },
};
globalThis.ui = { notifications: { warn: (t) => warns.push(t), error: (t) => warns.push(t) } };
globalThis.canvas = { scene: { id: "scene1" }, grid: { measurePath: () => ({ distance: 50 }) } };

// Подставной FormData: в браузере new FormData(HTMLFormElement) читает форму,
// здесь — источник `entries` подставной формы
class MockFormData {
  constructor(source) { this._m = new Map(source?.entries ?? []); }
  append(k, v) { this._m.set(k, String(v)); }
  get(k) { return this._m.has(k) ? this._m.get(k) : null; }
}
globalThis.FormData = MockFormData;

const hooks = {};
const settings = new Map();
globalThis.Hooks = { once: (name, fn) => { hooks[name] = fn; }, on: () => {} };
globalThis.CONFIG = {
  Actor: { dataModels: {} }, Item: { dataModels: {} },
  Dice: { randomUniform: () => 0.9 },
};
globalThis.game = {
  user: { isActiveGM: true, id: "user1", targets: new Set() },
  system: { version: "0.1.0" },
  i18n: { localize: (key, data) => `${key} ${JSON.stringify(data ?? {})}` },
  settings: {
    register: (ns, key, cfg) => settings.set(`${ns}.${key}`, { ...cfg, value: cfg.default }),
    get: (ns, key) => settings.get(`${ns}.${key}`).value,
  },
};

const { startAttack } = await import("../../system/module/automation/attack-flow.mjs");
await import("../../system/only-war.mjs");

// Фикстуры: атакующий С, цель Ц, лазган Л — как в кейсах карточки (п. 2.1)
const attackerView = {
  id: "Actor.S", isPC: true, named: false,
  ch: { ws: 40, bs: 35, s: 35, t: 30, ag: 35 },
  bonus: { ws: 4, s: 3, t: 3, ag: 3 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4, wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 0, parry: 0 }, armour: [], meleeWeapons: [],
};
const defenderView = {
  id: "Actor.C", isPC: false, named: false,
  ch: { ws: 35, bs: 30, s: 30, t: 30, ag: 40 },
  bonus: { ws: 3, s: 3, t: 3, ag: 4 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4, wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 1 },
  armour: [{ ap: 4, zones: ["body"], type: "flak", layer: 0 }],
  meleeWeapons: [{ id: "knife", traits: {} }],
};
const weaponView = {
  id: "itemL", class: "basic", range: 100,
  rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" },
  pen: 0, clip: { value: 60, max: 60 }, jammed: false,
};

const actor = {
  name: "Стрелок", uuid: "Actor.S", type: "character",
  items: { get: (id) => item },
  sliceView: () => attackerView,
  tokens: [{ scene: { id: "scene1" }, x: 0, y: 0 }],
};
const item = {
  name: "Лазган", id: "itemL", type: "weapon",
  system: { clip: { value: 60, max: 60 }, jammed: false },
  weaponView: () => weaponView,
  update: async (data) => itemUpdates.push(data),
};
const defenderActor = {
  name: "Культист", uuid: "Actor.C", type: "npc",
  sliceView: () => defenderView,
  tokens: [{ scene: { id: "scene1" }, x: 50, y: 0 }],
};
const targetToken = { actor: defenderActor };

// Диалог: подставная форма (записи читает MockFormData); callback кнопки attack разбирает её
function mockDialogInput(over = {}) {
  const entries = [
    ["action", over.action ?? "standardAttack"],
    ["aim", String(over.aim ?? 0)],
    ["otherModifier", String(over.otherModifier ?? 0)],
  ];
  if (over.distance !== undefined) entries.push(["distance", String(over.distance)]);
  if (over.braced) entries.push(["braced", "on"]);
  if (over.engagedWithTarget) entries.push(["engagedWithTarget", "on"]);
  if (over.engagedOther) entries.push(["engagedOther", "on"]);
  foundry.applications.api.DialogV2.wait = async (cfg) => {
    const button = cfg.buttons.find((b) => b.action === "attack");
    return await button.callback(null, { form: { entries } });
  };
}

function reset() {
  warns.length = 0;
  createdMessages.length = 0;
  itemUpdates.length = 0;
  rollTotal = 14;
  game.user.targets = new Set([targetToken]);
  mockDialogInput({ distance: 50 });
}

hooks.init();

test("OW-UI-ATTACK-SLICE инициализация: классы документов, листы, настройка righteousFuryScope, шаблоны", () => {
  assert.equal(CONFIG.Actor.documentClass.name, "OnlyWarActor", "documentClass актёра");
  assert.equal(CONFIG.Item.documentClass.name, "OnlyWarItem", "documentClass предмета");
  const actorSheet = registeredSheets.find((r) => r.docName === "Actor");
  assert.ok(actorSheet, "лист актёра зарегистрирован");
  assert.equal(actorSheet.scope, "only-war", "scope");
  assert.deepEqual(actorSheet.options.types, ["character", "npc"], "типы character и npc");
  assert.equal(actorSheet.options.makeDefault, true, "makeDefault true");
  const itemSheet = registeredSheets.find((r) => r.docName === "Item");
  assert.ok(itemSheet, "лист предмета зарегистрирован");
  assert.deepEqual(itemSheet.options.types, ["weapon", "armour"], "типы weapon и armour");
  assert.equal(itemSheet.options.makeDefault, true, "makeDefault true (предмет)");
  assert.ok(settings.has("only-war.righteousFuryScope"), "настройка зарегистрирована");
  assert.equal(game.settings.get("only-war", "righteousFuryScope"), "all", "по умолчанию all");
  const cfg = settings.get("only-war.righteousFuryScope");
  assert.equal(cfg.scope, "world", "мир");
  assert.equal(cfg.config, true, "config: true");
  assert.deepEqual(cfg.choices, { all: "OW.Setting.righteousFuryScope.all", pcAndNamed: "OW.Setting.righteousFuryScope.pcAndNamed" });
  assert.deepEqual(loadedTemplates, [
    "systems/only-war/templates/actor/debug-sheet.hbs",
    "systems/only-war/templates/item/debug-sheet.hbs",
    "systems/only-war/templates/chat/attack.hbs",
  ], "шаблоны среза предзагружены");
});

test("OW-UI-ATTACK-SLICE startAttack: нет цели — предупреждение, сообщения нет", async () => {
  reset();
  game.user.targets = new Set();
  const r = await startAttack(actor, item);
  assert.equal(r, null, "выход без сообщения");
  assert.equal(warns.length, 1, "одно предупреждение");
  assert.ok(warns[0].startsWith("OW.Slice.noSingleTarget"), "локализованный текст");
  assert.equal(createdMessages.length, 0, "сообщения нет");
  assert.equal(itemUpdates.length, 0, "обойма не менялась");
});

test("OW-UI-ATTACK-SLICE startAttack: две цели — предупреждение, сообщения нет", async () => {
  reset();
  game.user.targets = new Set([targetToken, { actor: defenderActor }]);
  const r = await startAttack(actor, item);
  assert.equal(r, null, "выход без сообщения");
  assert.equal(warns.length, 1, "одно предупреждение");
  assert.equal(createdMessages.length, 0, "сообщения нет");
});

test("OW-UI-ATTACK-SLICE startAttack: отказ checkAttack (NOT_ENGAGED) — без броска и item.update", async () => {
  reset();
  // Ближний меч без вовлечённости — melee NOT_ENGAGED (кейс 21)
  const meleeItem = {
    name: "Меч", id: "itemM", type: "weapon",
    system: { clip: { value: 0, max: 0 }, jammed: false },
    weaponView: () => ({ id: "itemM", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
      damage: { n: 1, s: 10, flat: 0, type: "rending" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false }),
    update: async (data) => itemUpdates.push(data),
  };
  mockDialogInput({ action: "standardAttack" }); // engagedWithTarget не отмечен
  const r = await startAttack(actor, meleeItem);
  assert.equal(r, null, "выход без сообщения");
  assert.equal(warns.length, 1, "одно предупреждение");
  assert.ok(warns[0].startsWith("OW.Slice.code.NOT_ENGAGED"), "локализованный код отказа");
  assert.equal(itemUpdates.length, 0, "обойма не списывается");
  assert.equal(createdMessages.length, 0, "сообщения нет");
});

test("OW-UI-ATTACK-SLICE startAttack: успех — item.update с clipAfter/weaponJammed и флаги п. 3.4", async () => {
  reset();
  const msg = await startAttack(actor, item);
  assert.ok(msg, "сообщение создано");
  assert.equal(warns.length, 0, "без предупреждений");
  assert.deepEqual(itemUpdates, [{ "system.clip.value": 59, "system.jammed": false }],
    "обойма −1 (clipAfter 59), осечки нет");
  assert.equal(createdMessages.length, 1, "одно сообщение");
  const data = createdMessages[0];
  assert.equal(data.speaker.alias, "Стрелок", "speaker атакующего");
  assert.equal(data.rolls.length, 1, "бросок передан в rolls");
  assert.equal(data.rolls[0].total, 14, "бросок 14");
  assert.ok(data.content.includes("systems/only-war/templates/chat/attack.hbs"), "content из шаблона атаки");
  const flags = data.flags["only-war"];
  assert.equal(flags.type, "attack", "type attack");
  assert.equal(flags.state, "awaitingDefence", "hits > 0 → awaitingDefence");
  assert.equal(flags.v, 1, "v 1");
  assert.equal(flags.attackerUuid, "Actor.S", "attackerUuid");
  assert.equal(flags.defenderUuid, "Actor.C", "defenderUuid");
  assert.equal(flags.weaponId, "itemL", "weaponId");
  assert.deepEqual(flags.input, { action: "standardAttack", aim: 0, braced: false,
    engagedWithTarget: false, engagedOther: false, otherModifier: 0, distance: 50 }, "input — AttackInput");
  assert.deepEqual(flags.attacker, attackerView, "аттакующий — снимок ActorView");
  assert.deepEqual(flags.weapon, weaponView, "оружие — снимок WeaponView");
  assert.equal(flags.result.ok, true, "result — выход resolveAttack");
  assert.equal(flags.result.hits, 1, "одно попадание");
  assert.deepEqual(flags.result.hitList, [{ hitId: "h1", zone: "body" }], "hitList кейса 1");
  assert.equal(flags.evasion, null, "evasion null");
  assert.equal(flags.damageMessageId, null, "damageMessageId null");
});

test("OW-UI-ATTACK-SLICE startAttack: провал — state resolved, без кнопок защиты", async () => {
  reset();
  rollTotal = 60; // кейс 3: провал, hits 0
  await startAttack(actor, item);
  const flags = createdMessages[0].flags["only-war"];
  assert.equal(flags.state, "resolved", "hits 0 → resolved");
  assert.deepEqual(flags.result.hitList, [], "hitList пуст");
  assert.deepEqual(itemUpdates, [{ "system.clip.value": 59, "system.jammed": false }],
    "списание при любом исходе (D-101 «г»)");
});
