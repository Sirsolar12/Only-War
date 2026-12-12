/**
 * Тесты слоя Foundry для задачи 3 среза OW-UI-ATTACK-SLICE (D-144): пункт «инициализация»
 * (регистрация классов документов, листов, настройки `righteousFuryScope`) и `startAttack`
 * с подставными `game` / `ui` / `Roll` / `ChatMessage` (без запуска Foundry, как в
 * `tests/system-init.test.mjs`). Пункт «сокет» — задача 4 (C-058).
 */
/* global foundry, game, CONFIG, canvas */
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
        // v14 (ревью Q-252 F-01): первый аргумент — класс документа; строки отклоняются
        registerSheet: (documentClass, scope, sheetClass, options) => {
          if (typeof documentClass !== "function") {
            throw new TypeError("DocumentSheetConfig.registerSheet: ожидается класс документа");
          }
          registeredSheets.push({ documentClass, scope, sheetClass, options });
        },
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
let failCreate = null; // если задано — create бросает (F-07)
const errors = []; // ui.notifications.error
const consoleErrors = []; // console.error
globalThis.ChatMessage = {
  getSpeaker: ({ actor }) => ({ alias: actor.name }),
  create: async (data) => {
    if (failCreate) throw failCreate;
    createdMessages.push(data);
    return { id: "msg1", ...data };
  },
};
globalThis.ui = { notifications: { warn: (t) => warns.push(t), error: (t) => errors.push(t) } };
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
const { defaultDistance, attackFormHTML } = await import("../../system/module/applications/dialogs/attack-dialog.mjs");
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
  name: "Стрелок", uuid: "Actor.S", type: "character", isOwner: true,
  items: { get: (id) => item },
  sliceView: () => attackerView,
  // F-08: токены текущей сцены — getActiveTokens(); свойства Actor.tokens в v14 нет
  getActiveTokens: () => [{ center: { x: 0, y: 0 } }],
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
  getActiveTokens: () => [{ center: { x: 50, y: 0 } }],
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
  errors.length = 0;
  consoleErrors.length = 0;
  createdMessages.length = 0;
  itemUpdates.length = 0;
  rollTotal = 14;
  failCreate = null;
  game.user.targets = new Set([targetToken]);
  mockDialogInput({ distance: 50 });
}

hooks.init();

test("OW-UI-ATTACK-SLICE инициализация: классы документов, листы, настройка righteousFuryScope, шаблоны", () => {
  assert.equal(CONFIG.Actor.documentClass.name, "OnlyWarActor", "documentClass актёра");
  assert.equal(CONFIG.Item.documentClass.name, "OnlyWarItem", "documentClass предмета");
  const actorSheet = registeredSheets.find((r) => r.scope === "only-war" && r.documentClass.name === "Actor");
  assert.ok(actorSheet, "лист актёра зарегистрирован классом foundry.documents.Actor");
  assert.equal(actorSheet.scope, "only-war", "scope");
  assert.deepEqual(actorSheet.options.types, ["character", "npc"], "типы character и npc");
  assert.equal(actorSheet.options.makeDefault, true, "makeDefault true");
  const itemSheet = registeredSheets.find((r) => r.scope === "only-war" && r.documentClass.name === "Item");
  assert.ok(itemSheet, "лист предмета зарегистрирован классом foundry.documents.Item");
  assert.deepEqual(itemSheet.options.types, ["weapon", "armour", "gear", "ammo", "talent", "trait"], "типы — все шесть предметов фазы 1 (OW-DATA-ITEM п. 8)");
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

test("OW-UI-ATTACK-SLICE startAttack: не владелец (F-04) — предупреждение, без броска и списания", async () => {
  reset();
  actor.isOwner = false;
  try {
    const r = await startAttack(actor, item);
    assert.equal(r, null, "выход без сообщения");
    assert.equal(warns.length, 1, "одно предупреждение");
    assert.ok(warns[0].startsWith("OW.Slice.notOwner"), "локализованный текст notOwner");
    assert.equal(createdMessages.length, 0, "сообщения нет");
    assert.equal(itemUpdates.length, 0, "обойма не менялась");
  } finally {
    actor.isOwner = true;
  }
});

test("OW-UI-ATTACK-SLICE startAttack: два одновременных вызова (F-06) — второй заблокирован, обойма −1", async () => {
  reset();
  // По образцу C-059: два вызова без await — блокировка item.uuid берётся синхронно
  const first = startAttack(actor, item);
  const second = startAttack(actor, item);
  assert.equal(await second, null, "второй вызов вышел без сообщения");
  assert.ok(await first, "первый создал сообщение");
  assert.equal(createdMessages.length, 1, "одно сообщение");
  assert.deepEqual(itemUpdates, [{ "system.clip.value": 59, "system.jammed": false }], "обойма списана один раз");
  assert.equal(warns.length, 0, "без предупреждений — тихий выход");
});

test("OW-UI-ATTACK-SLICE startAttack: сбой создания сообщения (F-07) — error, обойма не возвращается", async () => {
  reset();
  failCreate = new Error("сокет недоступен");
  const originalError = console.error;
  console.error = (...args) => consoleErrors.push(args);
  try {
    const r = await startAttack(actor, item);
    assert.equal(r, null, "выход без сообщения");
    assert.equal(errors.length, 1, "ui.notifications.error у атакующего");
    assert.ok(errors[0].startsWith("OW.Slice.attackError"), "локализованный текст attackError");
    assert.ok(consoleErrors.length >= 1, "console.error с результатом");
    assert.ok(consoleErrors[0].join(" ").includes("обойма уже списана"), "журнал упоминает списание");
    assert.deepEqual(itemUpdates, [{ "system.clip.value": 59, "system.jammed": false }],
      "боезапас не возвращается — его правит Мастер (⚙️ A8, A9)");
  } finally {
    console.error = originalError;
  }
});

test("OW-UI-ATTACK-SLICE defaultDistance (F-08): getActiveTokens().center через measurePath", () => {
  reset();
  assert.equal(defaultDistance(actor, defenderActor), 50, "расстояние из measurePath");
  const measured = [];
  canvas.grid.measurePath = (points) => { measured.push(points); return { distance: 42 }; };
  try {
    assert.equal(defaultDistance(actor, defenderActor), 42, "новое значение measurePath");
    assert.deepEqual(measured[0], [{ x: 0, y: 0 }, { x: 50, y: 0 }], "центры обоих токенов");
  } finally {
    canvas.grid.measurePath = () => ({ distance: 50 });
  }
  // Свойство tokens не читается: актёр без getActiveTokens → null (в v14 Actor.tokens нет)
  const without = { ...actor, getActiveTokens: undefined };
  assert.equal(defaultDistance(without, defenderActor), null, "без токенов — null, поле пустое и обязательное");
});

test("OW-UI-ATTACK-SLICE attackFormHTML (п. 9): корень div.ow-attack-dialog, без вложенного <form>", () => {
  const html = attackFormHTML({
    weapon: { class: "basic" }, mode: "ranged",
    actions: ["standardAttack", "calledShot"], distance: 50,
  });
  assert.ok(!html.includes("<form"), "внешнюю форму создаёт DialogV2 — вложенного <form> нет");
  assert.ok(html.startsWith('<div class="only-war ow-attack-dialog">'), "корень — div.ow-attack-dialog");
  assert.ok(html.includes('name="action"') && html.includes('name="distance"') && html.includes('name="otherModifier"'),
    "поля AttackInput на месте");
  assert.ok(html.endsWith("</div>"), "закрывается тем же div");
  const melee = attackFormHTML({
    weapon: { class: "melee" }, mode: "melee", actions: ["standardAttack"], distance: null,
  });
  assert.ok(!melee.includes('name="distance"'), "у ближнего боя поля расстояния нет");
  assert.ok(melee.includes('name="engagedWithTarget" checked'), "вовлечённость по умолчанию для ближнего боя");
});

test("OW-UI-ATTACK-SLICE F-11 (C-063): обработчики reload/toggleJammed — только Мастер (поведение, не шаблон)", async () => {
  // Лист из регистрации init (registeredSheets); обработчики — приватные статики через DEFAULT_OPTIONS.actions
  const actorSheet = registeredSheets.find((r) => r.scope === "only-war" && r.documentClass.name === "Actor");
  const actions = actorSheet.sheetClass.DEFAULT_OPTIONS.actions;
  assert.equal(typeof actions.reload, "function", "action reload зарегистрирован");
  assert.equal(typeof actions.toggleJammed, "function", "action toggleJammed зарегистрирован");
  const itemUpdates = [];
  const weaponItem = {
    id: "w1", type: "weapon", system: { clip: { value: 0, max: 60 }, jammed: false },
    update: async (data) => itemUpdates.push(data),
  };
  const fakeThis = { actor: { items: { get: (id) => (id === "w1" ? weaponItem : null) } } };
  const button = { dataset: { itemId: "w1" } };
  const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };
  // Не Мастер: item.update не вызван
  game.user.isGM = false;
  try {
    actions.reload.call(fakeThis, {}, button);
    actions.toggleJammed.call(fakeThis, {}, button);
    await flush();
    assert.equal(itemUpdates.length, 0, "не Мастер — item.update не вызван (мутация guard-ов падает здесь)");
    // Мастер: reload — полная обойма; toggleJammed — jammed true/false
    game.user.isGM = true;
    actions.reload.call(fakeThis, {}, button);
    await flush();
    assert.deepEqual(itemUpdates.at(-1), { "system.clip.value": 60 }, "Мастер — reload списывает полную обойму");
    // флажок «Заклинило» — checkbox: обработчик читает button.checked (не состояние предмета)
    actions.toggleJammed.call(fakeThis, {}, { ...button, checked: true });
    await flush();
    assert.deepEqual(itemUpdates.at(-1), { "system.jammed": true }, "Мастер — toggleJammed checked → true");
    actions.toggleJammed.call(fakeThis, {}, { ...button, checked: false });
    await flush();
    assert.deepEqual(itemUpdates.at(-1), { "system.jammed": false }, "Мастер — toggleJammed unchecked → false");
    assert.equal(itemUpdates.length, 3, "ровно три update от Мастера");
  } finally {
    delete game.user.isGM; // вернуть mock к состоянию без isGM
  }
});

test("OW-UI-ATTACK-SLICE C-064 (п. 5): RangeError из видов — «Ошибка данных», без броска и списания", async () => {
  reset();
  const badItem = {
    name: "Поломанный", id: "itemB", type: "weapon",
    system: { clip: { value: 60, max: 60 }, jammed: false },
    weaponView: () => { throw new RangeError("range — число > 0: 0"); },
    update: async (data) => itemUpdates.push(data),
  };
  const r = await startAttack(actor, badItem);
  assert.equal(r, null, "выход без сообщения");
  assert.equal(errors.length, 1, "ui.notifications.error");
  assert.ok(errors[0].startsWith("OW.Slice.dataError"), "новый ключ dataError");
  assert.ok(errors[0].includes("range — число > 0: 0"), "текст «Ошибка данных: <сообщение>»");
  assert.equal(itemUpdates.length, 0, "обойма не списана");
  assert.equal(createdMessages.length, 0, "сообщения нет");
  // Иные исключения — как раньше (необработанные): startAttack отклоняется
  const crashItem = {
    name: "Крах", id: "itemC", type: "weapon",
    system: { clip: { value: 60, max: 60 }, jammed: false },
    weaponView: () => { throw new TypeError("не объект"); },
    update: async (data) => itemUpdates.push(data),
  };
  await assert.rejects(() => startAttack(actor, crashItem), TypeError, "не RangeError — как раньше");
  assert.equal(itemUpdates.length, 0, "и при крахе обойма не тронута");
});

test("OW-UI-ATTACK-SLICE прогон 2: «Отмена» в диалоге по семантике v14 (null → идентификатор кнопки) — тихий выход", async () => {
  reset();
  // v14 DialogV2.wait: результат обработчика ?? action кнопки (декларация OneButtonReturnType)
  foundry.applications.api.DialogV2.wait = async (cfg) => {
    const button = cfg.buttons.find((b) => b.action === "cancel");
    return (await button.callback(null, { form: { entries: [] } })) ?? button.action;
  };
  const r = await startAttack(actor, item);
  assert.equal(r, null, "выход без сообщения");
  assert.equal(warns.length, 0, "без предупреждений");
  assert.equal(errors.length, 0, "без «Ошибка данных»");
  assert.equal(consoleErrors.length, 0, "без console.error");
  assert.equal(createdMessages.length, 0, "сообщения нет");
  assert.equal(itemUpdates.length, 0, "обойма не менялась");
  // повторная атака после отмены не заблокирована
  mockDialogInput({ distance: 50 });
  assert.ok(await startAttack(actor, item), "следующая атака проходит");
});

test("OW-UI-ATTACK-SLICE Q257-1: item.update бросает RangeError после броска — не dataError, lock снят", async () => {
  reset();
  const failingItem = {
    name: "Поломанный обоймой", id: "itemF", type: "weapon",
    system: { clip: { value: 60, max: 60 }, jammed: false },
    weaponView: () => weaponView,
    update: async () => { throw new RangeError("update rejected"); },
  };
  const rolls = [];
  const originalRoll = globalThis.Roll;
  globalThis.Roll = class extends originalRoll { async evaluate() { rolls.push(this.formula); return super.evaluate(); } };
  try {
    // Шаг 7 вне перехвата ошибок данных: исключение обрабатывается как раньше (startAttack отклоняется)
    await assert.rejects(() => startAttack(actor, failingItem), RangeError, "не маскируется");
    assert.ok(rolls.includes("1d100"), "бросок уже был");
    assert.equal(errors.length, 0, "нет ui.notifications.error «Ошибка данных» (мутация: вернуть update под try — тест падает)");
    assert.equal(createdMessages.length, 0, "сообщения нет");
    // Блокировка item.uuid снята внешним finally: следующая атака проходит
    const r = await startAttack(actor, item);
    assert.ok(r, "следующая атака тем же оружием проходит — attacksInFlight снят");
    assert.equal(createdMessages.length, 1, "одно сообщение от второй атаки");
    assert.deepEqual(itemUpdates, [{ "system.clip.value": 59, "system.jammed": false }], "обойма второй атаки списана");
  } finally {
    globalThis.Roll = originalRoll;
  }
});

test("OW-UI-ATTACK-SLICE Q260-1 (C-070): item.update → undefined (отмена _preUpdate) — атака остановлена как при ошибке, lock снят", async () => {
  reset();
  const cancelledItem = {
    name: "Отменённый", id: "itemX", type: "weapon",
    system: { clip: { value: 60, max: 60 }, jammed: false },
    weaponView: () => weaponView,
    update: async () => undefined, // v14 Document.update → Promise<this | undefined>
  };
  const rolls = [];
  const originalRoll = globalThis.Roll;
  globalThis.Roll = class extends originalRoll { async evaluate() { rolls.push(this.formula); return super.evaluate(); } };
  try {
    const r = await startAttack(actor, cancelledItem);
    assert.equal(r, null, "атака остановлена: сообщение не создаётся");
    assert.ok(rolls.includes("1d100"), "бросок уже был (отмена — после шага 6)");
    assert.equal(errors.length, 1, "ui.notifications.error «Ошибка данных» (мутация: убрать проверку undefined — тест падает)");
    assert.equal(createdMessages.length, 0, "карточка атаки не создана");
    assert.deepEqual(itemUpdates, [], "обойма не списана повторно");
    // Блокировка снята внешним finally: следующая атака тем же оружием проходит
    const r2 = await startAttack(actor, item);
    assert.ok(r2, "следующая атака проходит — attacksInFlight снят");
    assert.equal(createdMessages.length, 1, "одно сообщение от второй атаки");
  } finally {
    globalThis.Roll = originalRoll;
  }
});
