/**
 * Тесты слоя Foundry для задачи 4 среза OW-UI-ATTACK-SLICE (D-144): пункт «сокет» —
 * `handleDefence` игнорирует сообщение с `state !== 'awaitingDefence'` и запрос пользователя
 * без прав (подставные `game.messages` и `fromUuid`); успешная защита «без защиты», откат
 * `state` при исключении, отмена урона (`canUndo` true/false). Без запуска Foundry,
 * как в `tests/system-init.test.mjs`.
 */
/* global game */
import { test } from "node:test";
import assert from "node:assert/strict";
import HandlebarsLib from "handlebars";

class Field { constructor(options) { this.options = options; } }

const registeredSheets = [];
const warns = [];
const errors = [];
const createdMessages = [];

class MockRoll {
  constructor(formula) {
    this.formula = formula;
    this.total = null;
    this.dice = [];
  }
  async evaluate() {
    const m = /^(\d+)d10$/.exec(this.formula); // кости урона и к10 гнева
    if (m) {
      const n = Number(m[1]);
      const values = diceQueue.splice(0, n);
      while (values.length < n) values.push(1);
      this.dice = [{ results: values.map((v) => ({ result: v, active: true })) }];
      this.total = values.reduce((a, b) => a + b, 0);
      return this;
    }
    this.total = rollQueue.length ? rollQueue.shift() : 14; // к100 защиты
    return this;
  }
}
let rollQueue = []; // броски к100 по очереди
let diceQueue = []; // кости к10 по очереди

globalThis.foundry = {
  data: {
    fields: {
      HTMLField: class HTMLField extends Field {}, SchemaField: class SchemaField extends Field {},
      NumberField: class NumberField extends Field {}, StringField: class StringField extends Field {},
      BooleanField: class BooleanField extends Field {}, ArrayField: class ArrayField extends Field {},
    }
  },
  abstract: { TypeDataModel: class TypeDataModel {} },
  documents: { Actor: class Actor {}, Item: class Item {} },
  applications: {
    api: { HandlebarsApplicationMixin: (Base) => class extends Base {} },
    sheets: { ActorSheetV2: class ActorSheetV2 {}, ItemSheetV2: class ItemSheetV2 {} },
    apps: {
      DocumentSheetConfig: {
        registerSheet: (docName, scope, sheetClass, options) => registeredSheets.push({ docName, scope, sheetClass, options }),
      }
    },
    handlebars: {
      loadTemplates: () => {},
      // Реальный Handlebars (ревью Q-252 F-10): шаблоны среза рендерятся по-настоящему,
      // а не заглушкой — replaced-кость и state failed проверяются по HTML
      renderTemplate: async (path, data) => {
        const { readFileSync } = await import("node:fs");
        // Foundry-путь `systems/only-war/X` → физический `system/X` репозитория
        const file = path.replace(/^systems\/only-war\//, "system/");
        const src = readFileSync(new URL(`../../${file}`, import.meta.url), "utf-8");
        const html = HandlebarsLib.compile(src)(data);
        return `<div data-path="${path}" data-hits="${data.hits?.length ?? 0}" data-state="${data.state ?? ""}" data-undone="${data.undone ?? ""}">${html}</div>`;
      },
    },
  },
};
globalThis.Roll = MockRoll;
globalThis.ChatMessage = {
  getSpeaker: ({ actor }) => ({ alias: actor?.name ?? "" }),
  create: async (data) => { const m = { id: `msg${createdMessages.length + 1}`, ...data }; createdMessages.push(m); return m; },
};
globalThis.ui = { notifications: { warn: (t) => warns.push(t), error: (t) => errors.push(t) } };
globalThis.Hooks = { once: (name, fn) => { hooks[name] = fn; }, on: () => {} };
globalThis.Handlebars = {
  registerHelper: (name, fn) => HandlebarsLib.registerHelper(name, fn), // хелперы only-war — в реальный Handlebars
};
// Хелперы ядра Foundry, которых нет без запуска Foundry
HandlebarsLib.registerHelper("localize", (key, opts) => game.i18n.localize(key, opts?.hash ?? {}));
HandlebarsLib.registerHelper("concat", (...args) => args.slice(0, -1).join(""));
HandlebarsLib.registerHelper("not", (v) => !v);
HandlebarsLib.registerHelper("eq", (a, b) => a === b);
HandlebarsLib.registerHelper("gt", (a, b) => a > b);
HandlebarsLib.registerHelper("checked", (v) => (v ? "checked" : ""));


// Подставной fromUuid (глобальный в v14)
const actorRegistry = new Map();
globalThis.fromUuid = async (uuid) => actorRegistry.get(uuid) ?? null;

const hooks = {};
const settings = new Map();
let socketBound = null;
globalThis.CONFIG = { Actor: { dataModels: {} }, Item: { dataModels: {} } };
globalThis.game = {
  user: { isGM: true, isActiveGM: true, id: "gm1" },
  users: new Map([["gm1", { id: "gm1", isGM: true }], ["owner1", { id: "owner1", isGM: false }], ["other1", { id: "other1", isGM: false }]]),
  system: { version: "0.1.0" },
  i18n: { localize: (key, data) => `${key} ${JSON.stringify(data ?? {})}` },
  settings: {
    register: (ns, key, cfg) => settings.set(`${ns}.${key}`, { ...cfg, value: cfg.default }),
    get: (ns, key) => settings.get(`${ns}.${key}`).value,
    set: async (ns, key, value) => {},
  },
  messages: new Map(),
  socket: { on: (channel, fn) => { socketBound = { channel, fn }; }, emit: () => {} },
};

// Фикстуры: result кейса 7 (два попадания остались после защиты — h1, h2; dos 3), Ц с бронёй
const defenderView = {
  id: "Actor.C", isPC: false, named: false,
  ch: { ws: 35, bs: 30, s: 30, t: 30, ag: 40 }, bonus: { ws: 3, s: 3, t: 3, ag: 4 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 }, fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 }, skills: { dodge: 1, parry: 1 },
  armour: [{ ap: 4, zones: ["body"], type: "flak", layer: 0 }], meleeWeapons: [{ id: "knife", traits: {} }],
};
const weaponView = {
  id: "itemA", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 1, s: 10, flat: 3, type: "impact" }, pen: 0, clip: { value: 20, max: 30 }, jammed: false,
};
const attackerView = {
  id: "Actor.S", isPC: true, named: false,
  ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35 }, bonus: { ws: 4, s: 3, t: 3, ag: 3 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 }, fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 }, skills: { dodge: 0, parry: 0 }, armour: [], meleeWeapons: [],
};

const defender = {
  name: "Культист", uuid: "Actor.C", type: "npc",
  system: { wounds: { max: 10, damage: 0, crit: 0 } },
  updates: [],
  items: { get: (id) => ({ id, name: "Нож" }) },
  sliceView: () => defenderView,
  testUserPermission: (user, permission) => user.id === "owner1",
  update: async (data) => { defender.updates.push(data); Object.assign(defender.system.wounds, data["system.wounds"]); },
};
actorRegistry.set("Actor.C", defender);

const attackFlag = {
  v: 1, type: "attack", attackerUuid: "Actor.S", attackerName: "Стрелок",
  defenderUuid: "Actor.C", defenderName: "Культист", weaponId: "itemA", weaponName: "Автомат",
  attacker: attackerView, weapon: weaponView,
  input: { action: "fullAuto", aim: 0, braced: false, engagedWithTarget: false, engagedOther: false, otherModifier: 0, distance: 50 },
  result: { ok: true, mode: "ranged", action: "fullAuto", aim: 0, modifiers: [{ source: "action", value: -10 }],
    target: 40, capped: false, roll: 14, success: true, dos: 3, dof: null, jammed: false, weaponJammed: false,
    hits: 3, hitList: [{ hitId: "h1", zone: "body" }, { hitId: "h2", zone: "body" }, { hitId: "h3", zone: "leftArm" }] },
  state: "awaitingDefence", evasion: null, damageMessageId: null,
};

// Сообщение атаки: update применяет пути flags.only-war.* к флагам
function makeMessage(flag) {
  const updates = [];
  const msg = {
    id: "attackMsg", flags: { "only-war": JSON.parse(JSON.stringify(flag)) },
    update: async (data) => {
      updates.push(data);
      for (const [path, value] of Object.entries(data)) {
        if (path === "content") { msg.content = value; continue; }
        const keys = path.split(".");
        let node = msg;
        for (let i = 0; i < keys.length - 1; i++) node = node[keys[i]];
        node[keys[keys.length - 1]] = value;
      }
      return msg;
    },
  };
  msg.updates = updates;
  return msg;
}

const { handleDefence, undoDamage, renderDamageHTML, renderAttackHTML, isDefenceInFlight } =
  await import("../../system/module/automation/socket.mjs");
await import("../../system/only-war.mjs");

function reset(message) {
  game.messages.clear();
  game.messages.set(message.id, message);
  defender.system.wounds = { max: 10, damage: 0, crit: 0 };
  defender.updates.length = 0;
  createdMessages.length = 0;
  warns.length = 0;
  errors.length = 0;
  rollQueue = [];
  diceQueue = [];
}

hooks.init();
game.settings.get("only-war", "righteousFuryScope"); // умолчание all

test("OW-UI-ATTACK-SLICE сокет: обработчик регистрируется в ready на канале system.only-war", () => {
  hooks.ready();
  assert.ok(socketBound, "socket.on зарегистрирован");
  assert.equal(socketBound.channel, "system.only-war", "канал system.only-war");
});

test("OW-UI-ATTACK-SLICE handleDefence: state !== awaitingDefence — запрос игнорируется", async () => {
  const message = makeMessage({ ...attackFlag, state: "resolved" });
  reset(message);
  const r = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  assert.equal(r, null, "игнор");
  assert.equal(message.updates.length, 0, "state не менялся");
  assert.equal(defender.updates.length, 0, "раны не менялись");
});

test("OW-UI-ATTACK-SLICE handleDefence: пользователь без прав — запрос игнорируется", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  // other1 — не Мастер и не владелец цели (testUserPermission false)
  const r = await handleDefence({ messageId: "attackMsg", userId: "other1", choice: { skill: null } });
  assert.equal(r, null, "игнор");
  assert.equal(message.updates.length, 0, "state не менялся");
  assert.equal(defender.updates.length, 0, "раны не менялись");
  // владелец цели — пропускается дальше (проверка прав пройдена)
  assert.equal(game.messages.get("attackMsg").flags["only-war"].state, "awaitingDefence", "осталось awaitingDefence");
});

test("OW-UI-ATTACK-SLICE защита «без защиты»: раны обновлены, сообщение урона, state resolved", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  // кости урона по очереди: h1, h2, h3 (по одному к10 на попадание — weapon.damage.n = 1), затем к10 гнева
  diceQueue = [5, 5, 6, 3, 3, 3];
  const r = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  assert.ok(r, "сообщение обработано");
  assert.equal(message.flags["only-war"].state, "resolved", "state resolved");
  assert.equal(message.flags["only-war"].evasion, null, "без защиты — evasion null");
  assert.equal(message.flags["only-war"].damageMessageId, "msg1", "damageMessageId");
  assert.deepEqual(defender.updates, [{ "system.wounds": { max: 10, damage: 6, crit: 0 } }],
    "раны обновлены автоматически (D-144 «б»): 1 + 2 + 3 (кости 5/6/3: торс во флаке, торс во флаке, рука без брони)");
  assert.equal(createdMessages.length, 1, "одно сообщение урона");
  const dmg = createdMessages[0];
  assert.equal(dmg.flags["only-war"].type, "damage", "type damage");
  assert.equal(dmg.flags["only-war"].attackMessageId, "attackMsg", "attackMessageId");
  assert.equal(dmg.flags["only-war"].defenderUuid, "Actor.C", "defenderUuid");
  assert.equal(dmg.flags["only-war"].hits.length, 3, "все три попадания (без защиты)");
  assert.deepEqual(dmg.flags["only-war"].woundsBefore, { max: 10, damage: 0, crit: 0 }, "woundsBefore");
  assert.deepEqual(dmg.flags["only-war"].woundsAfter, { max: 10, damage: 6, crit: 0 }, "woundsAfter");
  assert.equal(dmg.flags["only-war"].undone, false, "undone false");
  assert.ok(dmg.content.includes("templates/chat/damage.hbs"), "content из шаблона урона");
  assert.ok(message.content.includes("templates/chat/attack.hbs"), "карточка атаки перерисована");
});

test("OW-UI-ATTACK-SLICE защита уклонением: снимаются попадания по ступеням, урон по оставшимся", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  rollQueue = [35]; // кейс 8: dos 1 → снято h3, остаются h1, h2
  diceQueue = [5, 5, 3, 3];
  const r = await handleDefence({ messageId: "attackMsg", userId: "owner1", choice: { skill: "dodge" } });
  assert.ok(r, "владелец цели может защищаться");
  const flag = message.flags["only-war"];
  assert.equal(flag.evasion.ok, true, "evasion в флагах");
  assert.equal(flag.evasion.skill, "dodge", "навык уклонение");
  assert.equal(flag.evasion.target, 40, "цель 40");
  assert.equal(flag.evasion.dos, 1, "dos 1");
  assert.deepEqual(flag.evasion.negatedIds, ["h3"], "снято h3");
  assert.deepEqual(flag.evasion.remainingIds, ["h1", "h2"], "остались h1, h2");
  assert.equal(flag.damageMessageId, "msg1", "урон по оставшимся");
  assert.deepEqual(defender.updates, [{ "system.wounds": { max: 10, damage: 1, crit: 0 } }], "раны по двум попаданиям: 1 (кость 5) + 0 (кость 3 меньше БВ+ББ)");
});

test("OW-UI-ATTACK-SLICE handleDefence: исключение — state откат в awaitingDefence и error Мастеру", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  rollQueue = [35];
  const originalSlice = defender.sliceView;
  defender.sliceView = () => { throw new RangeError("фейковая ошибка формы"); };
  const r = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: "dodge" } });
  assert.equal(r, null, "null при исключении");
  assert.equal(message.flags["only-war"].state, "awaitingDefence", "state восстановлен");
  assert.ok(errors.length >= 1, "ui.notifications.error Мастеру");
  assert.ok(message.updates.some((u) => u["flags.only-war.state"] === "resolving"), "был шаг resolving");
  defender.sliceView = originalSlice;
});

test("OW-UI-ATTACK-SLICE отмена урона: canUndo true — раны woundsBefore, undone true", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 3];
  await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const dmgFlag = createdMessages[0].flags["only-war"];
  const dmgMessage = { id: "msg1", flags: { "only-war": JSON.parse(JSON.stringify(dmgFlag)) }, updates: [],
    update: async (data) => { dmgMessage.updates.push(data); return dmgMessage; } };
  // раны не менялись после урона — canUndo true
  const r = await undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
  assert.ok(r, "отмена выполнена");
  assert.deepEqual(defender.updates.at(-1), { "system.wounds": { max: 10, damage: 0, crit: 0 } },
    "раны откачены на woundsBefore");
  assert.equal(dmgMessage.updates.some((u) => u["flags.only-war.undone"] === true), true, "undone true");
  assert.ok(dmgMessage.updates.at(-1).content.includes("templates/chat/damage.hbs"), "карточка перерисована");
});

test("OW-UI-ATTACK-SLICE C-059: два вызова handleDefence подряд — урон один раз, набор освобождён в finally", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  // Два вызова без await между ними: второй должен попасть в окно до смены флага и быть игнорирован
  const first = handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const second = handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const [r1, r2] = await Promise.all([first, second]);
  assert.ok(r1, "первый запрос обработан");
  assert.equal(r2, null, "второй запрос игнорирован (messageId в обработке)");
  assert.deepEqual(defender.updates, [{ "system.wounds": { max: 10, damage: 6, crit: 0 } }],
    "раны обновлены ровно один раз");
  assert.equal(createdMessages.length, 1, "сообщение урона ровно одно");
  assert.equal(message.flags["only-war"].state, "resolved", "state resolved");
  // Набор пуст после завершения: исключение в первом шаге позволяет обработать сообщение заново
  const message2 = makeMessage({ ...attackFlag, state: "resolved" });
  reset(message2);
  const r3 = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  assert.equal(r3, null, "resolved — игнор по шагу 4.1, не по набору");
  const originalSlice = defender.sliceView;
  defender.sliceView = () => { throw new RangeError("фейковая ошибка"); }; // первый вызов упадёт
  const m3 = makeMessage(attackFlag);
  game.messages.set("attackMsg", m3);
  const p1 = handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const p2 = handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const [e1, e2] = await Promise.all([p1, p2]);
  assert.equal(e1, null, "первый упал и откатил state");
  assert.equal(e2, null, "второй был в наборе — игнор");
  assert.equal(m3.flags["only-war"].state, "awaitingDefence", "state откатан в awaitingDefence");
  defender.sliceView = originalSlice;
  diceQueue = [5, 5, 6, 3, 3, 3];
  const r4 = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  assert.ok(r4, "третий вызов после отката обрабатывается — набор был освобождён в finally");
  assert.equal(createdMessages.length, 1, "урон после повторной обработки создан");
});

test("OW-UI-ATTACK-SLICE C-059: неизвестный userId — запрос игнорируется", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  const r = await handleDefence({ messageId: "attackMsg", userId: "ghost1", choice: { skill: null } });
  assert.equal(r, null, "игнор");
  assert.equal(message.updates.length, 0, "state не менялся");
  assert.equal(defender.updates.length, 0, "раны не менялись");
});

test("OW-UI-ATTACK-SLICE C-059: клик вне [data-undo] не откатывает раны, клик по кнопке — откатывает", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const dmgFlag = createdMessages[0].flags["only-war"];
  const dmgMessage = { id: "msg1", flags: { "only-war": JSON.parse(JSON.stringify(dmgFlag)) }, updates: [],
    update: async (data) => { dmgMessage.updates.push(data); return dmgMessage; } };
  // Подставной html с обработчиками addEventListener и closest по data-атрибутам
  const handlers = {};
  const button = { dataset: { undo: "1" }, remove: () => {} };
  const html = {
    querySelector: (sel) => (sel === "[data-undo]" ? button : null),
    addEventListener: (kind, fn) => { handlers[kind] = fn; },
  };
  // prepareCard вызывается через хук renderChatMessageHTML — проверяем сам обработчик карточки урона
  const { registerChatCards } = await import("../../system/module/applications/chat/attack-cards.mjs");
  const hookFns = [];
  globalThis.Hooks.on = (name, fn) => hookFns.push(fn);
  registerChatCards();
  await hookFns[0](dmgMessage, html);
  assert.ok(handlers.click, "обработчик клика установлен");
  defender.updates.length = 0; // обновление ран от handleDefence не учитываем — проверяем только клики
  // Клик по тексту карточки (target — обычный элемент без data-undo)
  handlers.click({ target: { closest: () => null } });
  assert.equal(defender.updates.length, 0, "клик вне кнопки — раны не менялись");
  assert.equal(dmgMessage.updates.length, 0, "флаги не менялись");
  // Клик по кнопке (target внутри [data-undo])
  handlers.click({ target: { closest: (sel) => (sel === "[data-undo]" ? button : null) } });
  await new Promise((resolve) => setImmediate(resolve)); // undoDamage асинхронный
  assert.deepEqual(defender.updates.at(-1), { "system.wounds": { max: 10, damage: 0, crit: 0 } },
    "клик по кнопке откатил раны");
});

test("OW-UI-ATTACK-SLICE C-059: не-активный Мастер (isGM true, isActiveGM false) видит кнопки", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  game.user = { isGM: true, isActiveGM: false, id: "gm2" };
  game.users.set("gm2", { id: "gm2", isGM: true });
  // handleDefence при isGM без isActiveGM не запускается — запрос уходит сокетом (проверяем только видимость кнопок)
  const hookFns2 = [];
  globalThis.Hooks.on = (name, fn) => hookFns2.push(fn);
  const { registerChatCards } = await import("../../system/module/applications/chat/attack-cards.mjs");
  registerChatCards();
  const mkButton = (attrs) => {
    const el = { dataset: attrs, removed: false, remove: () => { el.removed = true; } };
    return el;
  };
  const buttons = {
    dodge: mkButton({ defence: "dodge" }), parry: mkButton({ defence: "parry" }), take: mkButton({ defence: "take" }),
    side: mkButton({ side: "1", hitId: "h3" }), h1side: mkButton({ side: "1", hitId: "h1" }), h2side: mkButton({ side: "1", hitId: "h2" }),
  };
  const html = {
    querySelectorAll: (sel) => (sel === "[data-defence]" ? [buttons.dodge, buttons.parry, buttons.take]
      : sel === "[data-side]" ? [buttons.h1side, buttons.h2side, buttons.side] : []),
    querySelector: () => null,
    addEventListener: () => {},
  };
  await hookFns2[0](message, html);
  assert.equal(buttons.dodge.removed, false, "«Уклонение» видна не-активному Мастеру");
  assert.equal(buttons.parry.removed, false, "«Парирование» видна");
  assert.equal(buttons.take.removed, false, "«Без защиты» видна");
  assert.equal(buttons.side.removed, false, "«⇄» у h3 (рука, n=3) видна Мастеру");
  assert.equal(buttons.h1side.removed, true, "«⇄» у h1 (первое попадание) удалена");
  assert.equal(buttons.h2side.removed, true, "«⇄» у h2 (торс) удалена");
  game.user = { isGM: true, isActiveGM: true, id: "gm1" }; // восстановить
  reset(message);
});

test("OW-UI-ATTACK-SLICE отмена урона: раны изменились — предупреждение, ничего не меняется", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 3];
  await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const dmgFlag = createdMessages[0].flags["only-war"];
  const dmgMessage = { id: "msg1", flags: { "only-war": JSON.parse(JSON.stringify(dmgFlag)) }, updates: [],
    update: async (data) => { dmgMessage.updates.push(data); return dmgMessage; } };
  defender.system.wounds.damage = 9; // раны изменились вручную после урона (⚙️ A9)
  defender.updates.length = 0;
  const r = await undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
  assert.equal(r, null, "отмена невозможна");
  assert.equal(warns.length, 1, "одно предупреждение");
  assert.ok(warns[0].startsWith("OW.Slice.undoBlocked"), "локализованный текст");
  assert.equal(defender.updates.length, 0, "раны не менялись");
  assert.equal(dmgMessage.updates.length, 0, "флаги не менялись");
});

test("OW-UI-ATTACK-SLICE F-03: сбой после записи ран — state failed, повторного урона нет", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  const originalCreate = globalThis.ChatMessage.create;
  const consoleErrors = [];
  const originalError = console.error;
  console.error = (...args) => consoleErrors.push(args);
  globalThis.ChatMessage.create = async () => { throw new Error("сокет недоступен"); };
  try {
    const r = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
    assert.equal(r, null, "null при исключении");
    assert.equal(message.flags["only-war"].state, "failed", "failed после успешной записи ран");
    assert.deepEqual(defender.updates, [{ "system.wounds": { max: 10, damage: 6, crit: 0 } }],
      "раны записаны один раз до сбоя");
    assert.ok(errors.some((e) => e.startsWith("OW.Slice.defenceFailed")), "уведомление failed Мастеру");
    const logged = consoleErrors.find((a) => a[2]?.woundsBefore !== undefined);
    assert.ok(logged, "console.error с woundsBefore/woundsAfter/id сообщения урона");
    assert.deepEqual(logged[2], {
      woundsBefore: { max: 10, damage: 0, crit: 0 },
      woundsAfter: { max: 10, damage: 6, crit: 0 },
      damageMessageId: null, // сообщение урона не создано
    }, "данные для журнала сбоя");
    // Карточка атаки: текст failed, кнопок защиты нет
    assert.ok(message.content.includes("OW.Slice.card.failed"), "текст failed в карточке");
    assert.ok(!message.content.includes("data-defence"), "кнопок защиты при failed нет");
    // Повторный handleDefence ничего не делает
    globalThis.ChatMessage.create = originalCreate;
    const r2 = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
    assert.equal(r2, null, "failed игнорируется по шагу 4.1");
    assert.equal(defender.updates.length, 1, "defender.update ровно один раз");
    assert.equal(createdMessages.length, 0, "сообщение урона не создано повторно");
  } finally {
    console.error = originalError;
    globalThis.ChatMessage.create = originalCreate;
  }
});

test("OW-UI-ATTACK-SLICE F-03: сбой восстановления state не выходит из handleDefence", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  const consoleErrors = [];
  const originalError = console.error;
  console.error = (...args) => consoleErrors.push(args);
  const originalUpdate = message.update;
  message.update = async (data) => { throw new Error("база недоступна"); }; // падает любое обновление
  try {
    const r = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
    assert.equal(r, null, "handleDefence завершился null, не исключением");
    assert.ok(consoleErrors.some((a) => a.join(" ").includes("не удалось восстановить")),
      "ошибка восстановления записана в журнал");
    assert.ok(errors.some((e) => e.startsWith("OW.Slice.defenceError")), "то же уведомление Мастеру");
  } finally {
    console.error = originalError;
    message.update = originalUpdate;
  }
});

test("OW-UI-ATTACK-SLICE F-09: isDefenceInFlight; «⇄» в окне обработки игнорируется", async () => {
  // Сообщение с задержкой update: state в флагах ещё awaitingDefence, когда стоит блокировка
  const flagCopy = JSON.parse(JSON.stringify(attackFlag));
  const updates = [];
  const message = {
    id: "attackMsg", flags: { "only-war": flagCopy },
    update: async (data) => {
      await new Promise((resolve) => setImmediate(resolve)); // окно: state ещё не сменён
      updates.push(data);
      for (const [path, value] of Object.entries(data)) {
        if (path === "content") { message.content = value; continue; }
        const keys = path.split(".");
        let node = message;
        for (let i = 0; i < keys.length - 1; i++) node = node[keys[i]];
        node[keys[keys.length - 1]] = value;
      }
      return message;
    },
  };
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  // Подготовка карточки: кнопка «⇄» у h3 (рука, n=3)
  const hookFns = [];
  globalThis.Hooks.on = (name, fn) => hookFns.push(fn);
  const { registerChatCards } = await import("../../system/module/applications/chat/attack-cards.mjs");
  registerChatCards();
  const sideButton = { dataset: { side: "1", hitId: "h3" }, removed: false, remove: () => { sideButton.removed = true; } };
  const html = {
    querySelectorAll: (sel) => (sel === "[data-defence]" ? [] : sel === "[data-side]" ? [sideButton] : []),
    querySelector: () => null,
    addEventListener: (kind, fn) => { html[kind] = fn; },
  };
  await hookFns[0](message, html);
  assert.ok(html.click, "обработчик клика установлен");
  // Запуск защиты: state в флагах ещё awaitingDefence, но блокировка уже стоит
  const flight = handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  assert.equal(isDefenceInFlight("attackMsg"), true, "блокировка видна сразу после вызова");
  assert.equal(message.flags["only-war"].state, "awaitingDefence", "state ещё не сменён (update отложен)");
  html.click({ target: { closest: (sel) => (sel === "[data-side]" ? sideButton : null) } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(message.flags["only-war"].result.hitList[2].zone, "leftArm", "зона h3 не сменилась в окне блокировки");
  await flight;
  assert.equal(isDefenceInFlight("attackMsg"), false, "блокировка снята в finally");
  assert.equal(message.flags["only-war"].state, "resolved", "защита завершилась resolved");
});

test("OW-UI-ATTACK-SLICE F-09: «⇄» по state resolved игнорируется, при awaitingDefence — смена зоны", async () => {
  const hookFns = [];
  globalThis.Hooks.on = (name, fn) => hookFns.push(fn);
  const { registerChatCards } = await import("../../system/module/applications/chat/attack-cards.mjs");
  registerChatCards();
  const mkHtml = (message) => {
    const sideButton = { dataset: { side: "1", hitId: "h3" }, removed: false, remove: () => { sideButton.removed = true; } };
    const html = {
      querySelectorAll: (sel) => (sel === "[data-defence]" ? [] : sel === "[data-side]" ? [sideButton] : []),
      querySelector: () => null,
      button: sideButton,
      addEventListener: (kind, fn) => { html[kind] = fn; },
    };
    return html;
  };
  // state resolved: хук удаляет кнопки и не ставит обработчик — зоны защищены
  const resolved = makeMessage({ ...attackFlag, state: "resolved" });
  reset(resolved);
  const htmlR = mkHtml(resolved);
  await hookFns[0](resolved, htmlR);
  assert.equal(htmlR.click, undefined, "обработчик клика при resolved не установлен");
  assert.equal(htmlR.button.removed, true, "кнопка «⇄» удалена");
  assert.equal(resolved.updates.length, 0, "по resolved «⇄» не меняет зоны");
  // state awaitingDefence: зона h3 сменилась, флаг result обновлён
  const message = makeMessage(attackFlag);
  reset(message);
  const html = mkHtml(message);
  await hookFns[0](message, html);
  html.click({ target: { closest: (sel) => (sel === "[data-side]" ? html.button : null) } });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(message.flags["only-war"].result.hitList[2].zone, "rightArm", "leftArm → rightArm");
  assert.ok(message.updates.some((u) => u["flags.only-war.result"] !== undefined), "флаг result обновлён");
  assert.ok(message.updates.some((u) => typeof u.content === "string"), "content перерисован");
});

test("OW-UI-ATTACK-SLICE F-05: две параллельные отмены — откат один раз", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const dmgFlag = JSON.parse(JSON.stringify(createdMessages[0].flags["only-war"]));
  const dmgMessage = { id: "msg1", flags: { "only-war": dmgFlag }, updates: [],
    update: async (data) => { dmgMessage.updates.push(data); return dmgMessage; } };
  defender.updates.length = 0;
  // Два вызова без await: блокировка messageId берётся синхронно
  const first = undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
  const second = undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
  const [r1, r2] = await Promise.all([first, second]);
  assert.ok(r1, "первая отмена выполнена");
  assert.equal(r2, null, "вторая отмена игнорируется (messageId в обработке)");
  assert.deepEqual(defender.updates, [{ "system.wounds": { max: 10, damage: 0, crit: 0 } }], "откат ровно один");
  assert.equal(dmgMessage.updates.length, 1, "сообщение обновлено один раз");
});

test("OW-UI-ATTACK-SLICE F-05: сбой обновления сообщения — раны уже возвращены, журнал и уведомление", async () => {
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const dmgFlag = JSON.parse(JSON.stringify(createdMessages[0].flags["only-war"]));
  const consoleErrors = [];
  const originalError = console.error;
  console.error = (...args) => consoleErrors.push(args);
  const dmgMessage = { id: "msg1", flags: { "only-war": dmgFlag }, updates: [],
    update: async () => { throw new Error("сообщение недоступно"); } };
  defender.updates.length = 0;
  try {
    const r = await undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
    assert.ok(r, "отмена завершается сообщением, не исключением");
    assert.deepEqual(defender.updates, [{ "system.wounds": { max: 10, damage: 0, crit: 0 } }],
      "раны уже возвращены");
    assert.ok(consoleErrors.some((a) => a.join(" ").includes("сообщение не обновлено")), "console.error");
    assert.ok(errors.some((e) => e.startsWith("OW.Slice.undoUpdateError")), "ui.notifications.error");
    // Повторная отмена: раны уже 0, woundsAfter 6 — предупреждение canUndo
    errors.length = 0;
    const goodMessage = { id: "msg1", flags: { "only-war": dmgFlag }, updates: [],
      update: async (data) => { goodMessage.updates.push(data); return goodMessage; } };
    const r2 = await undoDamage(goodMessage, goodMessage.flags["only-war"]);
    assert.equal(r2, null, "повторная отмена невозможна");
    assert.ok(warns.some((w) => w.startsWith("OW.Slice.undoBlocked")), "предупреждение canUndo");
    assert.equal(defender.updates.length, 1, "раны не тронуты второй раз");
  } finally {
    console.error = originalError;
  }
});

test("OW-UI-ATTACK-SLICE F-10: replaced-кость при индексе 0 отмечается в карточке урона", async () => {
  const flag = {
    defenderName: "Культист", undone: false,
    woundsBefore: { max: 10, damage: 0, crit: 0 }, woundsAfter: { max: 10, damage: 9, crit: 0 },
    hits: [{ zone: "body", dice: [10, 2], replaceIndex: 0, raw: 12, pen: 0, tb: 3, dealt: 9,
      fury: true, write: 9, critAdded: 0, critEffect: null, furyEffect: null }],
  };
  const html = await renderDamageHTML(flag);
  assert.ok(html.includes('<span class="ow-die ow-die-replaced">10</span>'),
    "первая кость (индекс 0) помечена replaced");
  assert.ok(html.includes('<span class="ow-die">2</span>'), "вторая кость без пометки");
  assert.equal((html.match(/ow-die-replaced/g) ?? []).length, 1, "помечена ровно одна кость");
  // Без замены — пометок нет
  const plain = await renderDamageHTML({ ...flag, hits: [{ ...flag.hits[0], replaceIndex: null, fury: false, furyEffect: null }] });
  assert.ok(!plain.includes("ow-die-replaced"), "replaceIndex null — пометок нет");
  // Замена в середине: индекс 1 из двух
  const mid = await renderDamageHTML({ ...flag, hits: [{ ...flag.hits[0], replaceIndex: 1 }] });
  assert.ok(mid.includes('<span class="ow-die ow-die-replaced">2</span>'), "индекс 1 помечен");
  assert.ok(!mid.includes('<span class="ow-die ow-die-replaced">10</span>'), "первая кость чиста");
  // Прогон 3: у к5 рядом исходная грань к10 (по ней гнев, D-014); у к10 — нет
  const d5 = await renderDamageHTML({ ...flag, hits: [{ ...flag.hits[0], dice: [5], d10: [9], replaceIndex: null }] });
  assert.ok(d5.includes('ow-d10'), "к5: грань к10 показана");
  assert.ok(/>5 <small class="ow-d10">\([^)]*9[^)]*\)<\/small>/.test(d5), "к5 = 5, исходная грань 9");
  assert.ok(!html.includes("ow-d10"), "к10: грани не дублируются");
});

test("OW-UI-ATTACK-SLICE F-05 (C-063): две отмены без await с отложенным update — defender.update ровно один раз", async () => {
  // Раны применяются mock-ом только на следующем тике: без undoInFlight обе отмены проходят
  // canUndo до применения (воспроизведение Q-256, мутант if (false) роняет тест)
  const message = makeMessage(attackFlag);
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  const dmgFlag = JSON.parse(JSON.stringify(createdMessages[0].flags["only-war"]));
  const dmgMessage = { id: "msg1", flags: { "only-war": dmgFlag }, updates: [],
    update: async (data) => { dmgMessage.updates.push(data); return dmgMessage; } };
  const originalUpdate = defender.update;
  defender.update = async (data) => {
    await new Promise((resolve) => setImmediate(resolve)); // отложенное применение ран
    defender.updates.push(data);
    Object.assign(defender.system.wounds, data["system.wounds"]);
  };
  defender.updates.length = 0;
  try {
    const first = undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
    const second = undoDamage(dmgMessage, dmgMessage.flags["only-war"]);
    const [r1, r2] = await Promise.all([first, second]);
    for (let i = 0; i < 3; i++) await new Promise((resolve) => setImmediate(resolve)); // применить update
    assert.ok(r1, "первая отмена выполнена");
    assert.equal(r2, null, "вторая отмена игнорируется по undoInFlight (мутация if (false) — две записи)");
    assert.equal(defender.updates.length, 1, "defender.update вызван ровно один раз");
    assert.deepEqual(defender.updates[0], { "system.wounds": { max: 10, damage: 0, crit: 0 } }, "откат на woundsBefore");
  } finally {
    defender.update = originalUpdate;
  }
});

test("OW-UI-ATTACK-SLICE F-09 (C-063): «⇄» при обработке защиты — после завершения всех обещаний result не изменился", async () => {
  // message.update отложен: state и content применяются после тика; тест дожидается
  // и защиты, и очереди обновлений (мутация state/isDefenceInFlight-check в onSideButton роняет тест)
  const flagCopy = JSON.parse(JSON.stringify(attackFlag));
  const message = {
    id: "attackMsg", flags: { "only-war": flagCopy },
    update: async (data) => {
      await new Promise((resolve) => setImmediate(resolve));
      for (const [path, value] of Object.entries(data)) {
        if (path === "content") { message.content = value; continue; }
        const keys = path.split(".");
        let node = message;
        for (let i = 0; i < keys.length - 1; i++) node = node[keys[i]];
        node[keys[keys.length - 1]] = value;
      }
      return message;
    },
  };
  reset(message);
  diceQueue = [5, 5, 6, 3, 3, 3];
  const hookFns = [];
  globalThis.Hooks.on = (name, fn) => hookFns.push(fn);
  const { registerChatCards } = await import("../../system/module/applications/chat/attack-cards.mjs");
  registerChatCards();
  const sideButton = { dataset: { side: "1", hitId: "h3" }, removed: false, remove: () => { sideButton.removed = true; } };
  const html = {
    querySelectorAll: (sel) => (sel === "[data-defence]" ? [] : sel === "[data-side]" ? [sideButton] : []),
    querySelector: () => null,
    addEventListener: (kind, fn) => { html[kind] = fn; },
  };
  await hookFns[0](message, html);
  const flight = handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  html.click({ target: { closest: (sel) => (sel === "[data-side]" ? sideButton : null) } }); // клик в окне обработки
  await flight; // защита завершена
  for (let i = 0; i < 4; i++) await new Promise((resolve) => setImmediate(resolve)); // все отложенные update применены
  assert.equal(message.flags["only-war"].state, "resolved", "защита завершилась");
  assert.equal(message.flags["only-war"].result.hitList[2].zone, "leftArm",
    "flags.only-war.result не изменился — зоны фиксируются с началом обработки защиты");
  assert.equal(message.flags["only-war"].result.hitList[2].hitId, "h3", "список попаданий тот же");
});

test("OW-UI-ATTACK-SLICE F-03 (C-063): failed после хука renderChatMessageHTML — нет data-defence и нет data-side", async () => {
  const flag = { ...attackFlag, state: "failed" };
  const message = makeMessage(flag);
  reset(message);
  message.content = await renderAttackHTML(message.flags["only-war"]); // реальный Handlebars
  // Шаблон при failed не рендерит блок защиты, но разметку «⇄» у вторичного попадания в конечность —
  // рендерит: из отрисованной карточки её убирает именно хук (Q-256)
  assert.ok(!message.content.includes("data-defence"), "шаблон failed без блока защиты");
  assert.ok(message.content.includes("data-side"), "шаблон failed содержит разметку «⇄» у h3");
  const hookFns = [];
  globalThis.Hooks.on = (name, fn) => hookFns.push(fn);
  const { registerChatCards } = await import("../../system/module/applications/chat/attack-cards.mjs");
  registerChatCards();
  const mkButton = (attrs) => {
    const el = { dataset: attrs, removed: false, remove: () => { el.removed = true; } };
    return el;
  };
  const buttons = {
    dodge: mkButton({ defence: "dodge" }), parry: mkButton({ defence: "parry" }), take: mkButton({ defence: "take" }),
    side: mkButton({ side: "1", hitId: "h3" }), h1side: mkButton({ side: "1", hitId: "h1" }), h2side: mkButton({ side: "1", hitId: "h2" }),
  };
  const html = {
    querySelectorAll: (sel) => (sel === "[data-defence]" ? [buttons.dodge, buttons.parry, buttons.take]
      : sel === "[data-side]" ? [buttons.h1side, buttons.h2side, buttons.side] : []),
    querySelector: () => null,
    addEventListener: () => {},
  };
  await hookFns[0](message, html);
  for (const [name, b] of Object.entries(buttons)) {
    assert.equal(b.removed, true, `failed: кнопка ${name} удалена из DOM`);
  }
  assert.ok(!html.click, "failed: обработчик клика не установлен");
});

// Q-259 (а, C-070): к5 с двумя и более костями — порядок d10 совпадает с dice по индексам
// (мутация «развернуть массив d10» в resolveDamage роняет тест)
test("OW-UI-ATTACK-SLICE Q-259 (C-070): к5, 2 кости — d10 по индексам совпадает с dice (гнев по исходной грани, D-014)", async () => {
  const k5Weapon = { ...weaponView, id: "itemK5", damage: { n: 2, s: 5, flat: 0, type: "impact" } };
  const flag = { ...attackFlag, weapon: k5Weapon,
    result: { ...attackFlag.result, action: "standardAttack", hits: 1, hitList: [{ hitId: "h1", zone: "body" }] } };
  const message = makeMessage(flag);
  reset(message);
  // h1: 2 кости урона (7, 3) + к10 гнева (9)
  diceQueue = [7, 3, 9];
  const r = await handleDefence({ messageId: "attackMsg", userId: "gm1", choice: { skill: null } });
  assert.ok(r, "сообщение обработано");
  const hits = createdMessages[0].flags["only-war"].hits;
  assert.equal(hits.length, 1, "одно попадание");
  assert.ok(Array.isArray(hits[0].d10), "у к5 d10 — массив исходных граней к10");
  assert.deepEqual(hits[0].d10, [7, 3], "d10 — исходные грани к10 в порядке броска костей (мутация: reverse d10 — тест падает)");
  assert.equal(hits[0].d10.length, hits[0].dice.length, "d10 по индексам соответствует dice: d10[i] — исходная грань к10 i-й кости");
  for (let i = 0; i < hits[0].dice.length; i++) {
    if (i !== hits[0].replaceIndex) {
      // к5 (D-014): грань урона — половина исходной к10; d10[i] ∈ {2·dice[i]−1, 2·dice[i]} — тот же индекс
      assert.ok(hits[0].d10[i] === 2 * hits[0].dice[i] || hits[0].d10[i] === 2 * hits[0].dice[i] - 1,
        `d10[${i}]=${hits[0].d10[i]} — исходная к10 грани dice[${i}]=${hits[0].dice[i]} (порядок по индексам)`);
    }
  }
});
