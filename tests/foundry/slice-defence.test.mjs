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
      renderTemplate: async (path, data) =>
        `<div data-path="${path}" data-hits="${data.hits?.length ?? 0}" data-state="${data.state ?? ""}" data-undone="${data.undone ?? ""}"></div>`,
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
globalThis.Handlebars = { registerHelper: () => {} };

// Подставной fromUuid (глобальный в v14)
const actorRegistry = new Map();
globalThis.fromUuid = async (uuid) => actorRegistry.get(uuid) ?? null;

const hooks = {};
const settings = new Map();
let socketBound = null;
globalThis.CONFIG = { Actor: { dataModels: {} }, Item: { dataModels: {} } };
globalThis.game = {
  user: { isActiveGM: true, id: "gm1" },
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

const { handleDefence, undoDamage } = await import("../../system/module/automation/socket.mjs");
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
