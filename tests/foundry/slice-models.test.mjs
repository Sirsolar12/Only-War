/**
 * Тесты слоя Foundry для задачи 1 среза OW-UI-ATTACK-SLICE (D-144): модели (ключи схем п. 1),
 * производные значения, виды `sliceView` / `weaponView` по подставным документам.
 * Без запуска Foundry: глобальные объекты подменяются, как в `tests/system-init.test.mjs`.
 * Пункты «инициализация» и «сокет» — задачи 3 и 4.
 */
/* global CONFIG, CONST */
import { test } from "node:test";
import assert from "node:assert/strict";

class Field { constructor(options) { this.options = options; } }
class SchemaField extends Field {}
class NumberField extends Field {}
class StringField extends Field {}
class BooleanField extends Field {}
class ArrayField extends Field {}
class SetField extends Field {}
class ObjectField extends Field {}
class TypedObjectField extends Field {}
class HTMLField extends Field {}

globalThis.foundry = {
  data: { fields: { SchemaField, NumberField, StringField, BooleanField, ArrayField, SetField, ObjectField, TypedObjectField, HTMLField } },
  abstract: { TypeDataModel: class TypeDataModel {} },
  documents: { Actor: class Actor {
    async _preCreate() { return undefined; }
    updateSource(patch) { (this.patches ??= []).push(patch); }
  }, Item: class Item {} },
  utils: { getProperty: (o, p) => p.split(".").reduce((v, k) => (v == null ? undefined : v[k]), o) },
};
globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1 } };
import { OW } from "../../system/module/config.mjs";
globalThis.CONFIG = { OW };

const { ACTOR_MODELS, ITEM_MODELS } = await import("../../system/module/data/_module.mjs");
const { OnlyWarActor } = await import("../../system/module/documents/actor.mjs");
const { OnlyWarItem } = await import("../../system/module/documents/item.mjs");

const CharacterData = ACTOR_MODELS.character;
const NpcData = ACTOR_MODELS.npc;
const WeaponData = ITEM_MODELS.weapon;
const ArmourData = ITEM_MODELS.armour;

const CHAR_KEYS = ["biography", "notes", "characteristics", "wounds", "fatigue", "size", "skills"];

test("OW-UI-ATTACK-SLICE модели: ключи схем п. 1 (актёры)", () => {
  // Базовые поля среза без изменений; фаза 1 (OW-DATA-ACTOR пп. 2–4): character + опыт/склонности/
  // судьба/безумие/развращённость, npc + named/броня статблока (D-147)
  assert.deepEqual(Object.keys(CharacterData.defineSchema()),
    [...CHAR_KEYS, "experience", "aptitudes", "fate", "insanity", "corruption"], "CharacterData");
  assert.deepEqual(Object.keys(NpcData.defineSchema()), [...CHAR_KEYS, "named", "armour"], "NpcData");
});

test("OW-UI-ATTACK-SLICE модели: named есть только у NpcData", () => {
  assert.ok(!("named" in CharacterData.defineSchema()), "у CharacterData нет named");
  assert.ok("named" in NpcData.defineSchema(), "у NpcData есть named");
});

test("OW-UI-ATTACK-SLICE модели: ключи схем п. 1 (предметы)", () => {
  // Фаза 1 (OW-DATA-ITEM пп. 1–2, D-147): поля среза без изменений + reload, qualities, physical, rules
  assert.deepEqual(Object.keys(WeaponData.defineSchema()),
    ["description", "class", "range", "rof", "damage", "pen", "clip", "jammed",
      "reload", "qualities", "quantity", "weight", "availability", "craftsmanship", "equipped", "rules"], "WeaponData");
  // Фаза 1 (OW-DATA-ITEM п. 3): поля среза без изменений + corrosion, erased, physical, rules
  assert.deepEqual(Object.keys(ArmourData.defineSchema()),
    ["description", "ap", "locations", "type", "layer", "quantity", "weight", "availability", "craftsmanship", "equipped", "corrosion", "erased", "rules"], "ArmourData");
});

test("OW-UI-ATTACK-SLICE производные: base 35, advance 2, modifier −5, unnatural 1 → total 40, bonus 5", () => {
  const model = new CharacterData();
  model.characteristics = {};
  for (const k of Object.keys(CONFIG.OW.characteristics)) {
    model.characteristics[k] = { base: 25, advance: 0, modifier: 0, unnatural: 0 };
  }
  model.characteristics.ws = { base: 35, advance: 2, modifier: -5, unnatural: 1 };
  model.prepareDerivedData();
  assert.equal(model.characteristics.ws.total, 40, "total 40");
  assert.equal(model.characteristics.ws.bonus, 5, "bonus 5");
});

// Подставной документ актёра: снимок системы по п. 1.1 + предметы
const npcSystem = (over = {}) => ({
  named: false,
  characteristics: {
    ws: { total: 35, bonus: 3, unnatural: 0 }, bs: { total: 30, bonus: 3, unnatural: 0 },
    s: { total: 30, bonus: 3, unnatural: 0 }, t: { total: 30, bonus: 3, unnatural: 0 },
    ag: { total: 40, bonus: 4, unnatural: 0 }, int: { total: 25, bonus: 2, unnatural: 0 },
    per: { total: 35, bonus: 3, unnatural: 0 }, wp: { total: 30, bonus: 3, unnatural: 0 },
    fel: { total: 30, bonus: 3, unnatural: 0 },
  },
  wounds: { max: 10, damage: 0, crit: 0 },
  fatigue: 0, size: 4,
  skills: { dodge: { rank: 1 }, parry: { rank: 1 } },
  ...over,
});

const actorItems = [
  { type: "armour", id: "flak1", system: { equipped: true, locations: ["body"], ap: 4, type: "flak", layer: 0 } },
  { type: "armour", id: "off", system: { equipped: false, locations: ["body"], ap: 8, type: "carapace", layer: 0 } },
  { type: "armour", id: "noZones", system: { equipped: true, locations: [], ap: 2, type: "primitive", layer: 0 } },
  { type: "armour", id: "dup", system: { equipped: true, locations: ["body", "body", "leftArm"], ap: 6, type: "flak", layer: 1 } },
  { type: "weapon", id: "sword", system: { class: "melee" } },
  { type: "weapon", id: "lasgun", system: { class: "basic" } },
];

test("OW-UI-ATTACK-SLICE виды: sliceView NPC — named, фильтр брони, зоны без повторов, meleeWeapons", () => {
  const doc = Object.create(OnlyWarActor.prototype);
  Object.assign(doc, {
    uuid: "Actor.npc1", type: "npc",
    system: npcSystem({ named: true }),
    items: actorItems,
  });
  const v = doc.sliceView();
  assert.equal(v.id, "Actor.npc1", "id — uuid");
  assert.equal(v.isPC, false, "npc — не ИП");
  assert.equal(v.named, true, "named из system.named");
  assert.deepEqual(v.ch, { ws: 35, bs: 30, s: 30, t: 30, ag: 40 }, "ch — total");
  assert.deepEqual(v.bonus, { ws: 3, s: 3, t: 3, ag: 4 }, "bonus");
  assert.deepEqual(v.unnatural, { ws: 0, bs: 0, ag: 0, t: 0 }, "unnatural");
  assert.deepEqual(v.wounds, { max: 10, damage: 0, crit: 0 }, "wounds — копия");
  assert.deepEqual(v.skills, { dodge: 1, parry: 1 }, "skills — ранги");
  assert.deepEqual(v.armour, [
    { ap: 4, zones: ["body"], type: "flak", layer: 0, corrosion: {}, erased: [] },
    { ap: 6, zones: ["body", "leftArm"], type: "flak", layer: 1, corrosion: {}, erased: [] },
  ], "armour: только надетые с зонами; повтор body снят; форма п. 5.7 (слои перенумерованы, Q-261 B1)");
  assert.deepEqual(v.meleeWeapons, [{ id: "sword", traits: {} }], "meleeWeapons — только class melee");
});

test("OW-UI-ATTACK-SLICE виды: sliceView character — isPC true, named false (п. 2.1)", () => {
  const doc = Object.create(OnlyWarActor.prototype);
  Object.assign(doc, {
    uuid: "Actor.pc1", type: "character",
    system: npcSystem({ named: true }), // даже при named: true в system — у character named false
    items: [],
  });
  const v = doc.sliceView();
  assert.equal(v.isPC, true, "character — ИП");
  assert.equal(v.named, false, "named false у character");
  assert.deepEqual(v.armour, [], "без брони");
  assert.deepEqual(v.meleeWeapons, [], "без оружия ближнего боя");
});

test("OW-UI-ATTACK-SLICE виды: weaponView — снимок полей оружия", () => {
  const doc = Object.create(OnlyWarItem.prototype);
  Object.assign(doc, {
    id: "itemL", type: "weapon",
    system: {
      class: "basic", range: 100,
      rof: { single: true, semi: 3, full: 0 },
      damage: { n: 1, s: 10, flat: 3, type: "energy" },
      pen: 0, clip: { value: 58, max: 60 }, jammed: false,
    },
  });
  assert.deepEqual(doc.weaponView(), {
    id: "itemL", class: "basic", range: 100,
    rof: { single: true, semi: 3, full: 0 },
    damage: { n: 1, s: 10, flat: 3, type: "energy" },
    pen: 0, clip: { value: 58, max: 60 }, jammed: false,
  }, "WeaponView п. 2.1");
});

test("OW-UI-ATTACK-SLICE виды: weaponView у не-оружия — RangeError", () => {
  const doc = Object.create(OnlyWarItem.prototype);
  Object.assign(doc, { id: "arm", type: "armour", system: {} });
  assert.throws(() => doc.weaponView(), RangeError, "armour не даёт WeaponView");
});

test("OW-UI-ATTACK-SLICE A15 (прогон 2): прототип токена нового character — зрение, связь, дружественный", async () => {
  const pc = Object.assign(new OnlyWarActor(), { type: "character" });
  await pc._preCreate({ name: "Стрелок", type: "character" }, {}, {});
  assert.deepEqual(pc.patches, [{ "prototypeToken.sight.enabled": true, "prototypeToken.actorLink": true,
    "prototypeToken.disposition": 1 }]);
  const given = Object.assign(new OnlyWarActor(), { type: "character" });
  await given._preCreate({ prototypeToken: { sight: { enabled: false }, actorLink: false, disposition: -1 } }, {}, {});
  assert.equal(given.patches, undefined, "явно переданные поля не перезаписываются");
  const npc = Object.assign(new OnlyWarActor(), { type: "npc" });
  await npc._preCreate({ name: "Культист", type: "npc" }, {}, {});
  assert.equal(npc.patches, undefined, "у npc — умолчания Foundry");
});

// Q-259 (C-070, только тесты): частичный prototypeToken — заданное false сохраняется, добавляются только недостающие;
// родительский _preCreate, вернувший false, отменяет создание без patch (мутации «проверять лишь корень prototypeToken»
// и «удалить обработку super._preCreate === false» роняют тест)
test("OW-UI-ATTACK-SLICE Q-259 (C-070): _preCreate character — частичный prototypeToken и вето родителя", async () => {
  const partial = Object.assign(new OnlyWarActor(), { type: "character" });
  await partial._preCreate({ prototypeToken: { sight: { enabled: false } } }, {}, {});
  assert.deepEqual(partial.patches, [
    { "prototypeToken.actorLink": true, "prototypeToken.disposition": CONST.TOKEN_DISPOSITIONS.FRIENDLY },
  ], "sight.enabled: false сохранён, добавлены только недостающие (мутация: patch корневого prototypeToken — тест падает)");
  assert.equal("prototypeToken.sight.enabled" in partial.patches[0], false, "sight.enabled: false не перезаписывается");

  const vetoed = Object.assign(new OnlyWarActor(), { type: "character" });
  const parent = Object.getPrototypeOf(Object.getPrototypeOf(vetoed)); // foundry.documents.Actor (подставной)
  const original = parent._preCreate;
  parent._preCreate = async () => false;
  try {
    const r = await vetoed._preCreate({}, {}, {});
    assert.equal(r, false, "создание отменено (вето родителя)");
    assert.equal(vetoed.patches, undefined, "без patch при вето (мутация: убрать проверку false — тест падает)");
  } finally {
    parent._preCreate = original;
  }
});

// Q260-2 (C-070): путь разбора формы листа — в v14 строка из <select> приводится NumberField схемы
// WeaponData (integer, choices [5, 10]) к числу; оффлайн-моки полей инертны — фиксируем контракт схемы
test("OW-UI-ATTACK-SLICE Q260-2 (C-070): damage.s — NumberField (integer, choices [5,10]): строка «5»/«10» из формы → число", () => {
  const sField = WeaponData.defineSchema().damage.options.s; // в моках SchemaField хранит поля в options
  assert.ok(sField instanceof NumberField, "damage.s — NumberField (путь разбора submit листа)");
  assert.equal(sField.options.integer, true, "integer: true — «5» → 5, не 5.0");
  assert.equal(sField.options.nullable, false, "nullable: false — пустая форма не даёт null");
  assert.deepEqual(sField.options.choices, [5, 10], "допустимы только 5 и 10");
  assert.equal(sField.options.initial, 10, "умолчание к10");
});
