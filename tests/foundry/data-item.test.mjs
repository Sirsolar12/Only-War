/**
 * Тесты слоя Foundry для OW-DATA-ITEM (фаза 1, D-147): схемы шести типов предметов, validateKey,
 * weaponProfile(), armourPiece(), syncErased в _preCreate/_preUpdate, _preUpdate с инвариантами,
 * cost таланта; тест-кейсы 8–18, 25–31, 34–35 карточки.
 * Без запуска Foundry: обвязка из tests/helpers/ow-foundry.mjs (как в OW-DATA-ACTOR п. 7) —
 * эмуляция, настоящее поведение ядра подтверждает ручная проверка п. 8 (D-145).
 */
/* global CONFIG */
import { test } from "node:test";
import assert from "node:assert/strict";
import { installFoundry, validateSystem, mergeObject } from "../helpers/ow-foundry.mjs";

installFoundry();
import { OW } from "../../system/module/config.mjs";
globalThis.CONFIG = { OW };

const { ITEM_MODELS } = await import("../../system/module/data/_module.mjs");
const { OnlyWarItem } = await import("../../system/module/documents/item.mjs");
const { zoneArmour } = await import("../../system/module/data/armour.mjs");
const { ammoById } = await import("../../system/module/data/ammo-special.mjs");

const WeaponData = ITEM_MODELS.weapon;
const ArmourData = ITEM_MODELS.armour;
const GearData = ITEM_MODELS.gear;
const AmmoData = ITEM_MODELS.ammo;
const TalentData = ITEM_MODELS.talent;
const TraitData = ITEM_MODELS.trait;

/** Лазган М36 [Ц2]: перезарядка «ПД», «Надежное». */
const lasgunSystem = (over = {}) => ({
  description: "",
  class: "basic", range: 100,
  rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" },
  pen: 0, clip: { value: 60, max: 60 }, jammed: false,
  reload: { type: "full", count: 2 },
  qualities: { reliable: null },
  quantity: 1, weight: 4, availability: "common", craftsmanship: "common", equipped: true,
  rules: [],
  ...over,
});

/** Флак-жилет: ОБ 3, торс, тип flak; слой 1 — D-043 (общий слой с общей зоной запрещён). */
const flakSystem = (over = {}) => ({
  description: "",
  ap: 3, locations: ["body"], type: "flak", layer: 1, equipped: true,
  corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 },
  erased: [],
  quantity: 1, weight: 8, availability: "average", craftsmanship: "common",
  rules: [],
  ...over,
});

/** Звериные шкуры (Таблица 6-17 [Ц6]): ОБ 1, руки+торс, примитивная, слой 0. */
const hidesSystem = (over = {}) => ({
  description: "",
  ap: 1, locations: ["rightArm", "leftArm", "body"], type: "primitive", layer: 0, equipped: true,
  corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 },
  erased: [],
  quantity: 1, weight: 5, availability: "common", craftsmanship: "common",
  rules: [],
  ...over,
});

const gearSystem = (over = {}) => ({
  description: "",
  quantity: 1, weight: 1, availability: "common", craftsmanship: "common", equipped: false,
  rules: [],
  ...over,
});

const ammoSystem = (over = {}) => ({
  description: "",
  quantity: 1, weight: 0.5, availability: "common", craftsmanship: "common", equipped: false,
  catalogId: null,
  rules: [],
  ...over,
});

const talentSystem = (over = {}) => ({
  description: "",
  tier: 1, aptitudes: ["ws", "bs"], prerequisites: "", specialization: "", stackable: false,
  rules: [],
  ...over,
});

const traitSystem = (over = {}) => ({
  description: "",
  category: "creature", value: null,
  rules: [],
  ...over,
});

/** Подставной предмет: прототип OnlyWarItem + system (рантайм) и _source.system (источник). */
const stubItem = (type, system, id = "item-1") => {
  const item = Object.create(OnlyWarItem.prototype);
  item.type = type;
  item.id = id;
  item.system = system;
  item._source = { system: JSON.parse(JSON.stringify(system)) };
  return item;
};

/* ───────────── схемы и validateKey ───────────── */

test("OW-DATA-ITEM пп. 2–6: ключи схем шести типов (поля среза + additions, п. 1 physical)", () => {
  assert.deepEqual(Object.keys(WeaponData.defineSchema()),
    ["description", "class", "range", "rof", "damage", "pen", "clip", "jammed",
      "reload", "qualities", "quantity", "weight", "availability", "craftsmanship", "equipped", "rules"]);
  assert.deepEqual(Object.keys(ArmourData.defineSchema()),
    ["description", "ap", "locations", "type", "layer", "quantity", "weight", "availability", "craftsmanship", "equipped", "corrosion", "erased", "rules"]);
  assert.deepEqual(Object.keys(GearData.defineSchema()),
    ["description", "quantity", "weight", "availability", "craftsmanship", "equipped", "rules"]);
  assert.deepEqual(Object.keys(AmmoData.defineSchema()),
    ["description", "quantity", "weight", "availability", "craftsmanship", "equipped", "catalogId", "rules"]);
  assert.deepEqual(Object.keys(TalentData.defineSchema()),
    ["description", "tier", "aptitudes", "prerequisites", "specialization", "stackable", "rules"]);
  assert.deepEqual(Object.keys(TraitData.defineSchema()),
    ["description", "category", "value", "rules"]);
});

test("OW-DATA-ITEM п. 1: physical — у брони equipped true, у прочих false; weight не integer", () => {
  assert.equal(ArmourData.defineSchema().equipped.options.initial, true);
  assert.equal(GearData.defineSchema().equipped.options.initial, false);
  const weight = GearData.defineSchema().weight.options;
  assert.equal(weight.required, true, "weight required: true явно (NumberField v14 по умолчанию не обязателен)");
  assert.equal(weight.nullable, false);
  assert.equal(weight.min, 0);
  assert.equal(weight.integer, undefined, "дробное допустимо");
});

test("OW-DATA-ITEM п. 8: корректные system всех шести типов проходят схему и validateJoint", () => {
  validateSystem(WeaponData, lasgunSystem());
  validateSystem(ArmourData, flakSystem());
  validateSystem(ArmourData, hidesSystem());
  validateSystem(GearData, gearSystem());
  validateSystem(AmmoData, ammoSystem());
  validateSystem(TalentData, talentSystem());
  validateSystem(TraitData, traitSystem());
});

test("OW-DATA-ITEM п. 2: validateKey у qualities бросает RangeError, не возвращает false (Q-262 B1)", () => {
  const validateKey = WeaponData.defineSchema().qualities.options.validateKey;
  validateKey("reliable"); // известный ключ — ок
  assert.throws(() => validateKey("notAQuality"), /неизвестная особенность оружия/);
  assert.throws(() => validateKey("daemonic"), /неизвестная особенность оружия/); // признаки существ — не в реестре
});

/* ───────────── кейсы 8–11: weaponProfile и qualities ───────────── */

test("OW-DATA-ITEM кейс 8: Лазган М36 — reload «full», traits {reliable: true}, quality «common»", () => {
  const item = stubItem("weapon", lasgunSystem(), "lasgun");
  const profile = item.weaponProfile();
  assert.equal(profile.reload, "full");
  assert.deepEqual(profile.traits, { reliable: true });
  assert.equal(profile.quality, "common");
  // все поля weaponView() среза без изменений (B-066)
  assert.deepEqual({ ...profile, reload: undefined, quality: undefined, traits: undefined },
    { ...item.weaponView(), reload: undefined, quality: undefined, traits: undefined });
});

test("OW-DATA-ITEM кейс 9: reload multiFull → count, none → «-», half → «half»", () => {
  assert.equal(stubItem("weapon", lasgunSystem({ reload: { type: "multiFull", count: 2 } })).weaponProfile().reload, 2);
  assert.equal(stubItem("weapon", lasgunSystem({ reload: { type: "none", count: 2 } })).weaponProfile().reload, "-");
  assert.equal(stubItem("weapon", lasgunSystem({ reload: { type: "half", count: 2 } })).weaponProfile().reload, "half");
  assert.throws(() => stubItem("weapon", lasgunSystem({ reload: { type: "junk", count: 2 } })).weaponProfile(), RangeError);
});

test("OW-DATA-ITEM кейс 10: qualities {notAQuality: null} — отклонено (ключ не отброшен молча)", () => {
  assert.throws(() => validateSystem(WeaponData, lasgunSystem({ qualities: { notAQuality: null } })),
    /неизвестная особенность оружия/);
});

test("OW-DATA-ITEM кейс 11: qualities {blast: 3} — traits {blast: 3} (X особенности [Ц4])", () => {
  const profile = stubItem("weapon", lasgunSystem({ qualities: { blast: 3 } })).weaponProfile();
  assert.deepEqual(profile.traits, { blast: 3 });
});

test("OW-DATA-ITEM п. 2: prepareDerivedData кладёт damage.formula («1к10+3», компонент записи [Ц2])", () => {
  const model = new WeaponData();
  model.damage = { n: 1, s: 10, flat: 3 };
  model.prepareDerivedData();
  assert.equal(model.damage.formula, "1к10+3");
});

test("OW-DATA-ITEM пп. 2–3: weaponProfile/armourPiece — только у своего типа", () => {
  assert.throws(() => stubItem("armour", flakSystem()).weaponProfile(), RangeError);
  assert.throws(() => stubItem("weapon", lasgunSystem()).armourPiece(), RangeError);
});

/* ───────────── кейсы 12–13: armourPiece и инвариант erased ⊆ locations ───────────── */

test("OW-DATA-ITEM кейс 12: звериные шкуры — armourPiece без коррозии и стирания", () => {
  const piece = stubItem("armour", hidesSystem()).armourPiece();
  assert.deepEqual(piece, {
    ap: 1,
    zones: ["rightArm", "leftArm", "body"],
    type: "primitive",
    layer: 0,
    quality: "common",
    corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 },
    erased: [],
  });
});

test("OW-DATA-ITEM кейс 13: erased [head] при locations [body] — отклонено", () => {
  assert.throws(() => validateSystem(ArmourData, flakSystem({ locations: ["body"], erased: ["head"] })),
    /вне system\.locations/);
  assert.throws(() => validateSystem(ArmourData, flakSystem({ locations: ["body"], erased: ["notAZone"] })),
    RangeError); // неизвестная зона — тоже отказ (элемент не отброшен молча)
});

test("OW-DATA-ITEM п. 3: corrosion — zoneIntsField по CONFIG.OW.hitLocations", () => {
  const corrosion = ArmourData.defineSchema().corrosion;
  assert.deepEqual(Object.keys(corrosion.schema), Object.keys(CONFIG.OW.hitLocations));
});

/* ───────────── кейс 14, 30: ammo.catalogId ───────────── */

test("OW-DATA-ITEM кейс 14: catalogId «flash» / null — принято, «xyz» — отклонено", () => {
  validateSystem(AmmoData, ammoSystem({ catalogId: "flash" }));
  validateSystem(AmmoData, ammoSystem({ catalogId: null }));
  assert.throws(() => validateSystem(AmmoData, ammoSystem({ catalogId: "xyz" })), RangeError);
});

// Кейс 30 карточки (catalogId null — код не вызывает ammoById) отложен до фазы 4 (B-066,
// D-149): потребителя catalogId в фазе 1 нет. Здесь — проверка самой функции каталога.
test("OW-DATA-ITEM: ammoById — функция каталога боеприпасов: null/неизвестный id — RangeError", () => {
  assert.throws(() => ammoById(null), RangeError);
  assert.throws(() => ammoById("notInCatalog"), RangeError);
});

/* ───────────── кейсы 15–18: talent cost и инварианты ───────────── */

const talentOn = (aptitudes, tier = 1) => {
  const model = new TalentData();
  model.parent = aptitudes === null ? undefined : { actor: { type: "character", system: { aptitudes } } };
  model.aptitudes = ["ws", "bs"];
  model.tier = tier;
  return model;
};

test("OW-DATA-ITEM кейс 15: tier 1, [ws,bs] на character [general,ag,finesse] — cost 600", () => {
  const model = talentOn(["general", "ag", "finesse"]);
  model.prepareDerivedData();
  assert.equal(model.cost, 600); // Таблица 3-18, совпадений 0 (universal general учтён всегда)
});

test("OW-DATA-ITEM кейс 16: тот же talent на character [general,ws,finesse] — cost 300", () => {
  const model = talentOn(["general", "ws", "finesse"]);
  model.prepareDerivedData();
  assert.equal(model.cost, 300); // совпадение 1
});

test("OW-DATA-ITEM кейс 17: talent без актёра / на npc — cost null", () => {
  const alone = talentOn(null);
  alone.prepareDerivedData();
  assert.equal(alone.cost, null);
  const npc = new TalentData();
  npc.parent = { actor: { type: "npc", system: { aptitudes: ["general", "ws"] } } };
  npc.aptitudes = ["ws", "bs"];
  npc.tier = 1;
  npc.prepareDerivedData();
  assert.equal(npc.cost, null);
});

test("OW-DATA-ITEM кейс 18: aptitudes [ws] / tier 4 — отклонено", () => {
  assert.throws(() => validateSystem(TalentData, talentSystem({ aptitudes: ["ws"] })), RangeError);
  assert.throws(() => validateSystem(TalentData, talentSystem({ tier: 4 })), RangeError);
});

/* ───────────── кейс 39: пустой system — создан через интерфейс (D-155) ───────────── */

test("OW-DATA-ITEM кейс 39: все 6 типов с пустым system — начальные значения проходят (D-155)", () => {
  // интерфейс Create Item: данные формы без введённых полей → initial по схеме, не отказ (D-155)
  for (const Model of [WeaponData, ArmourData, GearData, AmmoData, TalentData, TraitData]) {
    validateSystem(Model, {});
  }
  // у таланта начальные aptitudes [] — «склонности не заданы», не отказ
  validateSystem(TalentData, {});
});

test("OW-DATA-ITEM кейс 39: талант без system (вне актёра) — aptitudes [], cost null (D-155)", () => {
  // Create Item создаёт мировый талант без владельца: [] — начальное значение (D-155),
  // cost null — вне актёра (кейс 17, talent.mjs prepareDerivedData)
  const m = new TalentData();
  m.aptitudes = []; // initial ArrayField без min (D-155)
  m.tier = 1;
  m.prepareDerivedData();
  assert.equal(m.cost, null);
});

/* ───────────── кейс 25: physical — строгий вход ───────────── */

test("OW-DATA-ITEM кейс 25: weight -1 / quantity 1.5 / weight null — отклонено, не обрезка", () => {
  assert.throws(() => validateSystem(GearData, gearSystem({ weight: -1 })), /≥ 0/);
  assert.throws(() => validateSystem(GearData, gearSystem({ quantity: 1.5 })), /целым/);
  assert.throws(() => validateSystem(GearData, gearSystem({ weight: null })), /не может быть null/);
});

/* ───────────── кейс 26: syncErased в _preUpdate (Q-261 B3, D-049) ───────────── */

test("OW-DATA-ITEM кейс 26: best → common фиксирует erased [body] в том же обновлении; best — остаётся", async () => {
  // флак-жилет ОБ 3 (торс), качество best, коррозия торса 3
  const item = stubItem("armour", flakSystem({ corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 }, craftsmanship: "best" }));
  const changes = { system: { craftsmanship: "common" } };
  // после первого обновления: permAP = 3 − 3 = 0 → торс в erased, полный список в changes
  await item._preUpdate(changes, {}, null);
  assert.deepEqual(changes.system.erased, ["body"]);
  const merged1 = mergeObject(item._source.system, changes.system, { applyOperators: true });
  validateSystem(ArmourData, merged1); // итог будущего состояния проходит схему и инварианты

  // после второго обновления (craftsmanship снова best): стёртая зона не восстанавливается
  const persisted = JSON.parse(JSON.stringify(item._source.system));
  persisted.craftsmanship = "common";
  persisted.erased = ["body"];
  const item2 = stubItem("armour", persisted);
  const changes2 = { system: { craftsmanship: "best" } };
  await item2._preUpdate(changes2, {}, null);
  assert.equal(changes2.system.erased, undefined, "новых стираний нет — список в changes не перезаписывается");
  const merged2 = mergeObject(item2._source.system, changes2.system, { applyOperators: true });
  assert.deepEqual(merged2.erased, ["body"], "torс остаётся в erased");
  validateSystem(ArmourData, merged2);
});

test("OW-DATA-ITEM п. 3: _preCreate у брони фиксирует стирание через updateSource (wearer {} — ⚙️ A17)", async () => {
  const item = Object.create(OnlyWarItem.prototype);
  item.type = "armour";
  item._source = { system: flakSystem({ corrosion: { head: 0, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 }, craftsmanship: "common" }) };
  await item._preCreate({}, {}, null);
  assert.deepEqual(item.__patches, [{ "system.erased": ["body"] }]);
  // без коррозии — updateSource не вызывается
  const clean = Object.create(OnlyWarItem.prototype);
  clean.type = "armour";
  clean._source = { system: flakSystem() };
  await clean._preCreate({}, {}, null);
  assert.equal(clean.__patches, undefined);
});

/* ───────────── кейсы 27–28: _preUpdate с инвариантами ───────────── */

test("OW-DATA-ITEM кейс 27: обновление aptitudes [ws] — отказ, склонности прежние", async () => {
  const item = stubItem("talent", talentSystem());
  const changes = { system: { aptitudes: ["ws"] } };
  await assert.rejects(item._preUpdate(changes, {}, null), /ровно две склонности/);
  assert.deepEqual(item._source.system.aptitudes, ["ws", "bs"], "источник не изменился");
});

test("OW-DATA-ITEM кейс 28: locations [body,head], erased [head]; обновление locations [body] — отказ", async () => {
  const item = stubItem("armour", flakSystem({ locations: ["body", "head"], erased: ["head"] }));
  const changes = { system: { locations: ["body"] } };
  await assert.rejects(item._preUpdate(changes, {}, null), RangeError);
});

test("OW-DATA-ITEM п. 8: _preUpdate — неверный элемент правила отклоняет обновление", async () => {
  const item = stubItem("gear", gearSystem({ rules: [{ type: "note", label: "OW.Note.X", value: null }] }));
  const changes = { system: { rules: [{ type: "note", label: "", value: null }] } };
  await assert.rejects(item._preUpdate(changes, {}, null), /rule\.label/);
});

test("OW-DATA-ITEM п. 8 (Q-262 B2): _preUpdate обрабатывает оператор удаления ключа v14", async () => {
  const item = stubItem("trait", traitSystem({ value: 3 }));
  const changes = { system: { "-=value": null } }; // оператор удаления ключа v14 (applyOperators)
  await item._preUpdate(changes, {}, null); // value удалён — nullable, инвариантов нет
  const merged = mergeObject(item._source.system, changes.system, { applyOperators: true });
  assert.equal("value" in merged, false, "ключ удалён, а не остался null в источнике");
});

/* ───────────── кейс 29: qualities.notAQuality при обновлении ───────────── */

test("OW-DATA-ITEM кейс 29: qualities.notAQuality при обновлении — ошибка, ключ не удалён молча", () => {
  const item = stubItem("weapon", lasgunSystem());
  const changes = { system: { qualities: { notAQuality: null } } };
  const merged = mergeObject(item._source.system, changes.system, { applyOperators: true });
  assert.deepEqual(Object.keys(merged.qualities), ["reliable", "notAQuality"], "ключи не отброшены молча");
  assert.throws(() => validateSystem(WeaponData, merged), /неизвестная особенность оружия/); // обновление отвергается
});

/* ───────────── кейсы 31, 34, 35: zoneArmour на armourPiece() ───────────── */

const hidesPiece = stubItem("armour", hidesSystem()).armourPiece();
const flakPiece = stubItem("armour", flakSystem({ layer: 1 })).armourPiece();

test("OW-DATA-ITEM кейс 31: «Взрыв» вне центра по торсу отдельно — шкуры ОБ 1, флак ОБ 4", () => {
  const hit = { blast: true, inBlastCentre: false };
  assert.equal(zoneArmour({ zone: "body", pieces: [hidesPiece], hit }).worn, 1);
  assert.equal(zoneArmour({ zone: "body", pieces: [flakPiece], hit }).worn, 4); // +1 только у флака (Q-264 B2)
});

test("OW-DATA-ITEM кейс 34: «Взрыв» в центре и попадание без «Взрыва» — 1 и 3 в обоих случаях", () => {
  assert.equal(zoneArmour({ zone: "body", pieces: [hidesPiece], hit: { blast: true, inBlastCentre: true } }).worn, 1);
  assert.equal(zoneArmour({ zone: "body", pieces: [flakPiece], hit: { blast: true, inBlastCentre: true } }).worn, 3);
  assert.equal(zoneArmour({ zone: "body", pieces: [hidesPiece], hit: {} }).worn, 1);
  assert.equal(zoneArmour({ zone: "body", pieces: [flakPiece], hit: {} }).worn, 3);
});

test("OW-DATA-ITEM кейс 35: шкуры и флак вместе, «Взрыв» вне центра — торс max(1, 3+1) = 4 (не 5); рука 1", () => {
  const hit = { blast: true, inBlastCentre: false };
  assert.equal(zoneArmour({ zone: "body", pieces: [hidesPiece, flakPiece], hit }).worn, 4);
  assert.equal(zoneArmour({ zone: "rightArm", pieces: [hidesPiece, flakPiece], hit }).worn, 1);
});

/* ───────────── C-079: R1 (D-149 — реестры по собственному ключу), R2, кейсы 36–37, интеграция 15–17 ───────────── */

const { validateRule } = await import("../../system/module/data/rules.mjs");
const { assertItemSystem } = await import("../../system/module/data/model-checks.mjs");
const { ACTOR_MODELS } = await import("../../system/module/data/_module.mjs");
const CharacterData = ACTOR_MODELS.character;
const NpcData = ACTOR_MODELS.npc;
const { parseDamage, formatDamage } = await import("../../system/module/data/item-damage.mjs");

/** system персонажа для интеграции стоимости таланта (кейсы 15–17 на модели C-074). */
const charActorSystem = (aptitudes) => ({
  characteristics: Object.fromEntries(Object.keys(CONFIG.OW.characteristics)
    .map((k) => [k, { base: 25, advance: 0, modifier: 0, unnatural: 0 }])),
  wounds: { max: 10, damage: 0, crit: 0 },
  fatigue: 0,
  size: 4,
  skills: {},
  experience: { total: 0, spent: 0 },
  aptitudes,
  fate: { max: 0, value: 0, temporary: [] },
  insanity: 0,
  corruption: 0,
});

// R1 (Q-270, D-149): наследуемые имена объектов не проходят как id реестров — ITEM кейс 38
test("OW-DATA-ITEM кейс 38: toString/constructor не проходят как id реестров (R1, D-149)", () => {
  const validateKey = WeaponData.defineSchema().qualities.options.validateKey;
  assert.throws(() => validateKey("toString"), /неизвестная особенность/);
  assert.throws(() => validateKey("constructor"), /неизвестная особенность/);
  validateKey("reliable"); // собственный ключ — по-прежнему ок
  // особенности оружия
  assert.throws(() => validateSystem(WeaponData, lasgunSystem({ qualities: { toString: null } })), /неизвестная особенность/);
  // тип правила
  assert.throws(() => validateRule({ type: "toString", selector: "test", value: 1, mode: "always" }), RangeError);
  assert.throws(() => validateRule({ type: "modifier", selector: "test", value: 1, mode: "not-a-mode" }), RangeError);
  // селекторы
  assert.throws(() => validateRule({ type: "modifier", selector: "characteristic:toString", value: 1, mode: "always" }), /неизвестная характеристика/);
  assert.throws(() => validateRule({ type: "modifier", selector: "skill:constructor", value: 1, mode: "always" }), /неизвестное умение/);
  assert.throws(() => validateRule({ type: "modifier", selector: "weapon:class:toString", value: 1, mode: "always" }), RangeError);
  assert.throws(() => validateRule({ type: "modifier", selector: "weapon:quality:constructor", value: 1, mode: "always" }), RangeError);
  // зоны брони и склонности таланта
  assert.throws(() => assertItemSystem("armour", { locations: ["toString"], erased: [] }), /неизвестная зона/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["constructor", "ws"], rules: [] }), /неизвестная склонность/);
});

// R2 (Q-270, D-149): вход без description/erased — проходит, начальные значения как в v14
test("OW-DATA-ITEM R2: вход без description/erased проходит, начальные — как в v14 (HTMLField \"\", SetField Set)", () => {
  const w = validateSystem(WeaponData, { ...lasgunSystem(), description: undefined });
  assert.equal(w.description, ""); // v14 HTMLField InitialValue ""
  const a = validateSystem(ArmourData, { ...flakSystem(), description: undefined, erased: undefined });
  assert.equal(a.description, "");
  assert.ok(a.erased instanceof Set, "v14 SetField: инициализированное значение — Set");
  assert.equal(a.erased.size, 0);
  validateSystem(GearData, { ...gearSystem(), description: undefined });
  validateSystem(AmmoData, { ...ammoSystem(), description: undefined });
  validateSystem(TraitData, { ...traitSystem(), description: undefined });
  validateSystem(TalentData, { ...talentSystem(), description: undefined });
});

// кейс 36 (D-149): склонности таланта — две различные (повтор удвоил бы совпадение и скидку)
test("OW-DATA-ITEM кейс 36: aptitudes [ws, ws] — отклонено (две различные склонности, D-149)", () => {
  assert.throws(() => validateSystem(TalentData, talentSystem({ aptitudes: ["ws", "ws"] })), /две различные/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["bs", "bs"], rules: [] }), /две различные/);
  assert.throws(() => assertItemSystem("talent", { aptitudes: ["ws", "ws", "bs"], rules: [] }), /ровно две/);
});

// кейс 37 (D-149): parseDamage — безопасные целые, n ≥ 1
test("OW-DATA-ITEM кейс 37: parseDamage — n ≥ 1 и безопасные целые; formatDamage — без 1e+42", () => {
  assert.throws(() => parseDamage("0к10 Э"), /целым ≥ 1|≥ 1/);
  assert.throws(() => parseDamage("9007199254740993к10+5 Э"), /безопасных целых/);
  assert.throws(() => parseDamage("1к10+9007199254740993 Э"), /безопасных целых/);
  assert.deepEqual(parseDamage("9007199254740991к10 Э").n, 9007199254740991); // граница — допустима
  assert.throws(() => formatDamage({ n: 1, s: 10, flat: 1e42 }), /безопасным целым/);
  assert.equal(formatDamage({ n: 1, s: 10, flat: 3 }), "1к10+3");
});

// кейсы 15–17 на настоящей модели актёра C-074 (Q-270, D-149): талант как вложенный предмет
test("OW-DATA-ITEM кейсы 15–17 (интеграция C-074): cost таланта на модели CharacterData/NpcData", () => {
  // 15: character [general, ag, finesse] — совпадений 0 → 600 ОО
  const char = validateSystem(CharacterData, charActorSystem(["general", "ag", "finesse"]));
  const t1 = new TalentData();
  t1.parent = { actor: { type: "character", system: char } };
  t1.aptitudes = ["ws", "bs"];
  t1.tier = 1;
  t1.prepareDerivedData();
  assert.equal(t1.cost, 600);
  // 16: тот же талант на character [general, ws, finesse] — совпадение 1 → 300 ОО
  const char2 = validateSystem(CharacterData, charActorSystem(["general", "ws", "finesse"]));
  const t2 = new TalentData();
  t2.parent = { actor: { type: "character", system: char2 } };
  t2.aptitudes = ["ws", "bs"];
  t2.tier = 1;
  t2.prepareDerivedData();
  assert.equal(t2.cost, 300);
  // 17: npc — null; без актёра — null
  const npc = validateSystem(NpcData, {});
  const t3 = new TalentData();
  t3.parent = { actor: { type: "npc", system: npc } };
  t3.aptitudes = ["ws", "bs"];
  t3.tier = 1;
  t3.prepareDerivedData();
  assert.equal(t3.cost, null);
  const t4 = new TalentData();
  t4.aptitudes = ["ws", "bs"];
  t4.tier = 1;
  t4.prepareDerivedData();
  assert.equal(t4.cost, null);
});

/* ───────────── C-085 R3 (D-151): словарные choices отвергают унаследуемые имена ─────────────
 * Мок `StringField` эмулирует худший случай рантайма v14 — `_isValidChoice` как `value in choices`
 * (rules-spec/digests/2026-12-11-code-rereview-phase1-C-079-C-081.md, R3; D-151). Регистры
 * `CONFIG.OW.*` построены без прототипа (config.mjs `dict`), поэтому унаследованные имена
 * `toString`/`constructor` НЕ являются собственными ключами и отвергаются при любой реализации
 * `_isValidChoice`. Регрессия на каждое словарное `choices` фазы 1. */

test("OW-DATA-ITEM R3 (C-085, D-151): словарные choices отвергают унаследуемые имена toString/constructor", () => {
  for (const inherited of ["toString", "constructor"]) {
    // weapon.class (п. 2)
    assert.throws(() => validateSystem(WeaponData, lasgunSystem({ class: inherited })),
      RangeError, `weapon.class=${inherited}`);
    // weapon.damage.type (п. 2)
    assert.throws(() => validateSystem(WeaponData, lasgunSystem({ damage: { n: 1, s: 10, flat: 3, type: inherited } })),
      RangeError, `weapon.damage.type=${inherited}`);
    // armour.type (п. 3)
    assert.throws(() => validateSystem(ArmourData, flakSystem({ type: inherited })),
      RangeError, `armour.type=${inherited}`);
    // physical.availability (п. 1)
    assert.throws(() => validateSystem(GearData, gearSystem({ availability: inherited })),
      RangeError, `gear.availability=${inherited}`);
    // physical.craftsmanship (п. 1)
    assert.throws(() => validateSystem(GearData, gearSystem({ craftsmanship: inherited })),
      RangeError, `gear.craftsmanship=${inherited}`);
    // armour.locations → hitLocations (п. 3)
    assert.throws(() => validateSystem(ArmourData, flakSystem({ locations: [inherited] })),
      RangeError, `armour.locations=${inherited}`);
    // armour.erased → hitLocations (п. 3)
    assert.throws(() => validateSystem(ArmourData, flakSystem({ erased: [inherited] })),
      RangeError, `armour.erased=${inherited}`);
    // talent.aptitudes → CONFIG.OW.aptitudes (п. 6)
    assert.throws(() => validateSystem(TalentData, talentSystem({ aptitudes: [inherited, "bs"] })),
      RangeError, `talent.aptitudes=${inherited}`);
    // system.rules[].type → CONFIG.OW.ruleTypes (п. 7)
    assert.throws(() => validateSystem(GearData, gearSystem({ rules: [{ type: inherited, selector: "", stage: "test", mode: "always" }] })),
      RangeError, `rules[].type=${inherited}`);
  }
  // корректные значения по-прежнему принимаются — механика не меняется (D-146)
  validateSystem(WeaponData, lasgunSystem({ class: "basic", damage: { n: 1, s: 10, flat: 3, type: "energy" } }));
  validateSystem(ArmourData, flakSystem({ type: "flak", locations: ["body"], erased: [] }));
  validateSystem(GearData, gearSystem({ availability: "common", craftsmanship: "common" }));
  validateSystem(TalentData, talentSystem({ aptitudes: ["ws", "bs"] }));
  validateSystem(GearData, gearSystem({ rules: [{ type: "modifier", selector: "test", stage: "test", value: 1, mode: "always" }] }));
});
