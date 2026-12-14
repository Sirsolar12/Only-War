/**
 * Тесты слоя Foundry для OW-DATA-ACTOR (фаза 1, D-147): схемы character/npc (поля, пределы,
 * начальные значения), validateKey, производные пп. 5.1–5.6 (функции движка), armourPieces()
 * с перенумерацией слоёв и псевдодоспехом NPC (п. 5.7), броня по зонам (п. 5.8), sliceView
 * (п. 5.9), _preUpdate с инвариантами и оператором удаления v14; тест-кейсы 1–7, 10, 12–17,
 * 20–28, 30, 31 карточки. Обвязка — tests/helpers/ow-foundry.mjs (OW-DATA-ACTOR п. 7); это
 * эмуляция, настоящее поведение ядра подтверждает ручная проверка п. 8 (D-145).
 */
/* global CONFIG */
import { test } from "node:test";
import assert from "node:assert/strict";
import { installFoundry, validateSystem, mergeObject } from "../helpers/ow-foundry.mjs";

installFoundry();
import { OW } from "../../system/module/config.mjs";
globalThis.CONFIG = { OW };

const { ACTOR_MODELS } = await import("../../system/module/data/_module.mjs");
const { OnlyWarActor } = await import("../../system/module/documents/actor.mjs");
const { SKILLS } = await import("../../system/module/data/skills.mjs");

const CharacterData = ACTOR_MODELS.character;
const NpcData = ACTOR_MODELS.npc;

/** Полный system персонажа (п. 2–3): база 25, ранги 0, склонности из кейса 12. */
const charSystem = (over = {}) => ({
  biography: "", notes: "",
  characteristics: Object.fromEntries(Object.keys(CONFIG.OW.characteristics)
    .map((k) => [k, { base: 25, advance: 0, modifier: 0, unnatural: 0 }])),
  wounds: { max: 10, damage: 0, crit: 0 },
  fatigue: 0,
  size: 4,
  skills: {},
  experience: { total: 0, spent: 0 },
  aptitudes: ["general", "ag", "finesse"],
  fate: { max: 0, value: 0, temporary: [] },
  insanity: 0,
  corruption: 0,
  ...over,
});

const npcSystem = (over = {}) => ({
  biography: "", notes: "",
  characteristics: Object.fromEntries(Object.keys(CONFIG.OW.characteristics)
    .map((k) => [k, { base: 25, advance: 0, modifier: 0, unnatural: 0 }])),
  wounds: { max: 10, damage: 0, crit: 0 },
  fatigue: 0,
  size: 4,
  skills: {},
  named: false,
  armour: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 },
  ...over,
});

/** Модель персонажа для производных пп. 5.1–5.6 (как в slice-models — инертные поля мока). */
const charModel = (over = {}) => {
  const m = new CharacterData();
  Object.assign(m, charSystem({}));
  m.skills = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, { rank: 0, modifier: 0, specialities: {} }]));
  Object.assign(m, over);
  return m;
};

const npcModel = (over = {}) => {
  const m = new NpcData();
  Object.assign(m, npcSystem({}));
  m.skills = Object.fromEntries(Object.keys(SKILLS).map((id) => [id, { rank: 0, modifier: 0, specialities: {} }]));
  Object.assign(m, over);
  return m;
};

/** Подставной актёр: прототип OnlyWarActor + system (рантайм) и _source.system (источник). */
const stubActor = (type, system, items = [], name = "Actor-1") => {
  const actor = Object.create(OnlyWarActor.prototype);
  actor.type = type;
  actor.id = "actor-1";
  actor.name = name;
  actor.uuid = `Actor.${type}`;
  actor.system = system;
  actor.items = items;
  actor._source = { system: JSON.parse(JSON.stringify(system)) };
  return actor;
};

const armourItem = (id, over = {}) => ({ type: "armour", id, system: { equipped: true, locations: ["body"], ap: 0, type: "flak", layer: 0, craftsmanship: "common", ...over } });

/* ───────────── схема (п. 2–4) ───────────── */

test("OW-DATA-ACTOR пп. 2–4: ключи схем, начальные значения, пределы", () => {
  const base = CharacterData.defineSchema();
  assert.deepEqual(Object.keys(base.skills.options.initial), Object.keys(SKILLS),
    "начальное skills — запись для каждого id из SKILLS");
  assert.deepEqual(Object.values(base.skills.options.initial)[0], { rank: 0, modifier: 0, specialities: {} });
  assert.equal(base.size.options.min, 1);
  assert.equal(base.size.options.max, 10);
  assert.equal(base.wounds.schema.max.options.initial, 10);
  assert.equal(base.fatigue.options.initial, 0);
  assert.equal(CharacterData.defineSchema().aptitudes.options.initial[0], "general"); // [Ц3]
  assert.equal(NpcData.defineSchema().named.options.initial, false); // D-035
  assert.deepEqual(Object.keys(NpcData.defineSchema().armour.schema), Object.keys(CONFIG.OW.hitLocations));
  const fate = CharacterData.defineSchema().fate;
  assert.equal(fate.schema.max.options.max, 5, "FATE_MAX_LIMIT (D-027)");
  assert.equal(fate.schema.value.options.max, 5);
});

test("OW-DATA-ACTOR п. 2: validateKey у skills бросает RangeError, не возвращает false (Q-262 B1)", () => {
  const validateKey = CharacterData.defineSchema().skills.options.validateKey;
  validateKey("dodge");
  assert.throws(() => validateKey("notASkill"), /неизвестное умение/);
});

test("OW-DATA-ACTOR пп. 2–4: корректные system character и npc проходят схему и validateJoint", () => {
  validateSystem(CharacterData, charSystem());
  validateSystem(NpcData, npcSystem());
});

test("OW-DATA-ACTOR кейс 24: size 0 / 11 / 4.5 — отклонено, не обрезка", () => {
  assert.throws(() => validateSystem(CharacterData, charSystem({ size: 0 })), RangeError);
  assert.throws(() => validateSystem(CharacterData, charSystem({ size: 11 })), RangeError);
  assert.throws(() => validateSystem(CharacterData, charSystem({ size: 4.5 })), /целым/);
});

test("OW-DATA-ACTOR кейс 8: skills.commonLore.rank = 1 — создание отклонено (корень специализированного)", () => {
  const bad = charSystem();
  bad.skills = { commonLore: { rank: 1, modifier: 0, specialities: {} } };
  assert.throws(() => validateSystem(CharacterData, bad), /ранг на корне специализированного/);
});

test("OW-DATA-ACTOR кейс 9: skills.unknownSkill — создание отклонено (validateKey)", () => {
  const bad = charSystem();
  bad.skills = { unknownSkill: { rank: 1, modifier: 0, specialities: {} } };
  assert.throws(() => validateSystem(CharacterData, bad), /неизвестное умение/);
});

test("OW-DATA-ACTOR кейс 11: wounds damage 11 при max 10 — отклонено (D-022)", () => {
  assert.throws(() => validateSystem(CharacterData, charSystem({ wounds: { max: 10, damage: 11, crit: 0 } })), /больше wounds\.max/);
});

test("OW-DATA-ACTOR кейс 18: fate max 2, value 3 — отклонено", () => {
  const bad = charSystem({ fate: { max: 2, value: 3, temporary: [] } });
  assert.throws(() => validateSystem(CharacterData, bad), /больше fate\.max/);
});

test("OW-DATA-ACTOR кейс 19: fate.max 6 — отклонено (D-027, предел 5)", () => {
  const bad = charSystem({ fate: { max: 6, value: 0, temporary: [] } });
  assert.throws(() => validateSystem(CharacterData, bad), RangeError);
});

test("OW-DATA-ACTOR п. 6: fate temporary с burnable true — отклонено (D-027)", () => {
  const bad = charSystem({ fate: { max: 2, value: 0, temporary: [{ source: "x", expires: "scene", burnable: true }] } });
  assert.throws(() => validateSystem(CharacterData, bad), /burnable должен быть false/);
});

test("OW-DATA-ACTOR кейс 31: aptitudes [general, notAnAptitude] при создании — отказ, элемент не отброшен молча", () => {
  const merged = { ...charSystem(), aptitudes: ["general", "notAnAptitude"] };
  assert.throws(() => validateSystem(CharacterData, merged), RangeError); // выборы SetField (не обрезка)
  assert.deepEqual(Object.keys(merged.aptitudes), ["0", "1"], "массив при проверке не изменился");
});

/* ───────────── производные пп. 5.1–5.5 (кейсы 1–7, 10) ───────────── */

test("OW-DATA-ACTOR кейс 1: Ловкость base 34, advance 1 → total 39, bonus 3 [Ц1][Ц2]", () => {
  const m = charModel();
  m.characteristics.ag = { base: 34, advance: 1, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.equal(m.characteristics.ag.total, 39);
  assert.equal(m.characteristics.ag.bonus, 3);
});

test("OW-DATA-ACTOR кейс 2: Ловкость 39, size 4 → movement 3 / 6 / 9 / 18", () => {
  const m = charModel();
  m.characteristics.ag = { base: 39, advance: 0, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.deepEqual(m.movement, { half: 3, full: 6, charge: 9, run: 18 });
});

test("OW-DATA-ACTOR кейс 3: Ловкость 39, size 10 → movement 9 / 18 / 27 / 54 (Таблица 5-6)", () => {
  const m = charModel({ size: 10 });
  m.characteristics.ag = { base: 39, advance: 0, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.deepEqual(m.movement, { half: 9, full: 18, charge: 27, run: 54 });
});

test("OW-DATA-ACTOR кейс 4: Ловкость 5 (bonus 0), size 1 → movement ½ / 1 / 2 / 3 (D-019)", () => {
  const m = charModel({ size: 1 });
  m.characteristics.ag = { base: 5, advance: 0, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.deepEqual(m.movement, { half: 0.5, full: 1, charge: 2, run: 3 });
});

test("OW-DATA-ACTOR кейс 5: Выносливость 35; fatigue 0 / 1 / 3 → threshold 3; penalty 0 / −10 / −10 [Ц7][Ц8]", () => {
  const m = charModel();
  m.characteristics.t = { base: 35, advance: 0, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.equal(m.fatigueThreshold, 3);
  assert.equal(m.fatiguePenalty, 0);
  m.fatigue = 1;
  m.prepareDerivedData();
  assert.equal(m.fatiguePenalty, -10);
  m.fatigue = 3;
  m.prepareDerivedData();
  assert.equal(m.fatiguePenalty, -10, "штраф −10 не зависит от числа уровней [Ц8]");
});

test("OW-DATA-ACTOR кейс 6: dodge rank 0 / rank 2 → target 19 / 49, canTest true [Ц5]", () => {
  const m = charModel();
  m.characteristics.ag = { base: 39, advance: 0, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.deepEqual({ target: m.skills.dodge.target, canTest: m.skills.dodge.canTest }, { target: 19, canTest: true });
  m.skills.dodge.rank = 2;
  m.prepareDerivedData();
  assert.deepEqual({ target: m.skills.dodge.target, canTest: m.skills.dodge.canTest }, { target: 49, canTest: true });
});

test("OW-DATA-ACTOR кейс 7: commonLore — корень target null, canTest false; специализация rank 1 → target 30, canTest true [Ц5]", () => {
  const m = charModel();
  m.characteristics.int = { base: 30, advance: 0, modifier: 0, unnatural: 0 };
  m.skills.commonLore = { rank: 0, modifier: 0, specialities: {} };
  m.prepareDerivedData();
  assert.equal(m.skills.commonLore.target, null);
  assert.equal(m.skills.commonLore.canTest, false);
  m.skills.commonLore.specialities = { imperialGuard: { label: "Имперская Гвардия", rank: 1, modifier: 0 } };
  m.prepareDerivedData();
  assert.equal(m.skills.commonLore.specialities.imperialGuard.target, 30);
  assert.equal(m.skills.commonLore.specialities.imperialGuard.canTest, true);
});

test("OW-DATA-ACTOR кейс 10: wounds max 10, damage 10, crit 0 / crit 1 → criticallyWounded false / true", () => {
  const m = charModel({ wounds: { max: 10, damage: 10, crit: 0 } });
  m.prepareDerivedData();
  assert.equal(m.wounds.criticallyWounded, false);
  m.wounds.crit = 1;
  m.prepareDerivedData();
  assert.equal(m.wounds.criticallyWounded, true);
});

/* ───────────── производные п. 5.6 — только character (кейсы 12–17) ───────────── */

test("OW-DATA-ACTOR кейс 12: advanceCost Ловкости 250, Выносливости 500 (Таблица 3-14, 3-15)", () => {
  const m = charModel();
  m.characteristics.ag = { base: 25, advance: 1, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.equal(m.characteristics.ag.advanceCost, 250); // совпадений 2 (ag + finesse), второй уровень
  assert.equal(m.characteristics.t.advanceCost, 500); // совпадений 0 (pair t + defence), первый уровень
});

test("OW-DATA-ACTOR кейс 13: любая характеристика с advance 4 → advanceCost null", () => {
  const m = charModel();
  m.characteristics.ag = { base: 25, advance: 4, modifier: 0, unnatural: 0 };
  m.prepareDerivedData();
  assert.equal(m.characteristics.ag.advanceCost, null);
});

test("OW-DATA-ACTOR кейс 14: nextCost dodge 600; commonLore специализация rank 0 — 200; корень — null", () => {
  const m = charModel();
  m.skills.dodge.rank = 2;
  m.skills.commonLore.specialities = { imperialGuard: { label: "Имперская Гвардия", rank: 0, modifier: 0 } };
  m.prepareDerivedData();
  assert.equal(m.skills.dodge.nextCost, 600); // совпадение 1, ранг 2 (Таблица 3-16, 3-17)
  assert.equal(m.skills.commonLore.nextCost, null); // у корня специализированного — null (п. 5.6)
  assert.equal(m.skills.commonLore.specialities.imperialGuard.nextCost, 200);
});

test("OW-DATA-ACTOR кейс 15: aptitudes [] — nextCost 200 (general учитывается всегда → 1 совпадение) [Ц3]", () => {
  const m = charModel({ aptitudes: [] });
  m.skills.commonLore.specialities = { imperialGuard: { label: "Имперская Гвардия", rank: 0, modifier: 0 } };
  m.prepareDerivedData();
  assert.equal(m.skills.commonLore.specialities.imperialGuard.nextCost, 200);
});

test("OW-DATA-ACTOR кейс 16: experience total 600, spent 250 → available 350 [Ц4]", () => {
  const m = charModel({ experience: { total: 600, spent: 250 } });
  m.prepareDerivedData();
  assert.equal(m.experience.available, 350);
});

test("OW-DATA-ACTOR кейс 17: fate max 2, value 1, разовое {source, expires, burnable: false} → available 2 [Ц11]", () => {
  const m = charModel({ fate: { max: 2, value: 1, temporary: [{ source: "x", expires: "scene", burnable: false }] } });
  m.prepareDerivedData();
  assert.equal(m.fate.available, 2);
});

test("OW-DATA-ACTOR п. 5.6: у npc нет производных 5.6 (fate/experience/advanceCost)", () => {
  const m = npcModel();
  m.prepareDerivedData();
  assert.equal(m.skills.dodge.nextCost, undefined);
  assert.equal(m.fate, undefined);
  assert.equal(m.characteristics.ag.advanceCost, undefined);
});

/* ───────────── п. 5.7–5.8: armourPieces() и броня по зонам (кейсы 20–26) ───────────── */

test("OW-DATA-ACTOR кейс 20: флак body 3 (layer 0) + панцирь body+leftArm 4 (layer 1); шлем не надет → AP body 4, leftArm 4, head 0", () => {
  const items = [
    armourItem("flak1", { locations: ["body"], ap: 3, type: "flak", layer: 0 }),
    armourItem("cara", { locations: ["body", "leftArm"], ap: 4, type: "carapace", layer: 1 }),
    armourItem("helm", { locations: ["head"], ap: 2, type: "flak", layer: 0, equipped: false }), // не надет
  ];
  const actor = stubActor("character", charSystem(), items);
  actor.prepareDerivedData();
  assert.deepEqual(actor.system.armourAP, {
    head: 0, rightArm: 0, leftArm: 4, body: 4, rightLeg: 0, leftLeg: 0,
  });
  const pieces = actor.armourPieces();
  assert.deepEqual(pieces.map((p) => p.layer), [0, 1], "слои перенумерованы (Q-261 B1)");
  assert.deepEqual(pieces.map((p) => p.type), ["flak", "carapace"]);
});

test("OW-DATA-ACTOR кейс 21: npc статблок body 3, head 0 + шлем head+body 2 → armourAP body 3, head 2 [Ц10]", () => {
  const items = [armourItem("helm", { locations: ["head", "body"], ap: 2, type: "flak", layer: 0 })];
  const actor = stubActor("npc", npcSystem({ armour: { head: 0, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 } }), items);
  actor.prepareDerivedData();
  assert.deepEqual(actor.system.armourAP, {
    head: 2, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0,
  });
});

test("OW-DATA-ACTOR кейс 22: npc статблок все зоны 4, предметов нет → AP все 4; sliceView — один псевдодоспех layer −1", () => {
  const actor = stubActor("npc", npcSystem({ armour: { head: 4, rightArm: 4, leftArm: 4, body: 4, rightLeg: 4, leftLeg: 4 } }));
  actor.prepareDerivedData();
  assert.deepEqual(actor.system.armourAP, { head: 4, rightArm: 4, leftArm: 4, body: 4, rightLeg: 4, leftLeg: 4 });
  const armour = actor.sliceView().armour;
  assert.equal(armour.length, 1);
  assert.equal(armour[0].layer, -1);
  assert.equal(armour[0].type, "other");
});

test("OW-DATA-ACTOR кейс 23: npc статблок все 0, предметов нет → AP все 0; sliceView.armour пуст", () => {
  const actor = stubActor("npc", npcSystem());
  actor.prepareDerivedData();
  assert.deepEqual(actor.system.armourAP, { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 });
  assert.deepEqual(actor.sliceView().armour, []);
});

test("OW-DATA-ACTOR кейс 26: npc статблок body 3 → псевдодоспех {ap:{body:3}, zones:[body], type other, layer −1} — без ключа head (Q-261 B2)", () => {
  const actor = stubActor("npc", npcSystem({ armour: { head: 0, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 } }));
  const pieces = actor.armourPieces();
  assert.equal(pieces.length, 1);
  assert.deepEqual(pieces[0], { ap: { body: 3 }, zones: ["body"], type: "other", layer: -1, corrosion: {}, erased: [] });
});

test("OW-DATA-ACTOR кейс 25: шкуры и флак, оба хранимый layer 0, Item.sort 100/200 при обратном порядке id → слои 0 и 1; AP body 3, руки 1 (Q-261 B1, Q-271 R2)", () => {
  const items = [
    // Q-271 R2: sort — документное поле Item (v14), не system; порядок id обратен порядку sort
    { ...armourItem("a-flak", { locations: ["body"], ap: 3, type: "flak", layer: 0 }), sort: 200 },
    { ...armourItem("z-hides", { locations: ["rightArm", "leftArm", "body"], ap: 1, type: "primitive", layer: 0 }), sort: 100 },
  ];
  const actor = stubActor("character", charSystem(), items);
  const pieces = actor.armourPieces();
  assert.deepEqual(pieces.map((p) => p.type), ["primitive", "flak"], "порядок по Item.sort: z-hides (100) внутренний, a-flak (200) внешний");
  assert.deepEqual(pieces.map((p) => p.layer), [0, 1], "одинаковый хранимый слой законен — перенумерация 0, 1");
  actor.prepareDerivedData();
  assert.equal(actor.system.armourAP.body, 3);
  assert.equal(actor.system.armourAP.rightArm, 1);
  assert.equal(actor.system.armourAP.leftArm, 1);
  assert.deepEqual(actor.sliceView().armour.map((p) => p.layer), [0, 1], "слои sliceView().armour — как в armourPieces");
});

test("OW-DATA-ACTOR п. 5.7: форма доспеха предмета — OW-DATA-ITEM п. 3 (quality, corrosion, erased)", () => {
  const items = [armourItem("a1", { locations: ["body"], ap: 3, craftsmanship: "best", corrosion: { body: 1 }, erased: [] })];
  const actor = stubActor("character", charSystem(), items);
  const [piece] = actor.armourPieces();
  assert.deepEqual(piece, { ap: 3, zones: ["body"], type: "flak", layer: 0, quality: "best", corrosion: { body: 1 }, erased: [] });
});

test("OW-DATA-ACTOR п. 5.9: sliceView — ранги через getSkillRank, доспех из armourPieces(); остальное без изменений", () => {
  const sys = charSystem({
    skills: { dodge: { rank: 2, modifier: 0, specialities: {} }, parry: { rank: 1, modifier: 0, specialities: {} } },
  });
  const items = [
    armourItem("flak1", { locations: ["body"], ap: 4, type: "flak", layer: 0 }),
    { type: "weapon", id: "sword", system: { class: "melee" } },
  ];
  const actor = stubActor("character", sys, items);
  const v = actor.sliceView();
  assert.deepEqual(v.skills, { dodge: 2, parry: 1 });
  assert.deepEqual(v.armour, [{ ap: 4, zones: ["body"], type: "flak", layer: 0, quality: "common", corrosion: {}, erased: [] }]);
  assert.deepEqual(v.meleeWeapons, [{ id: "sword", traits: {} }]);
  assert.equal(v.isPC, true);
});

test("OW-DATA-ACTOR п. 6: prepareDerivedData при испорченных данных — console.error, null в производных, без броска", () => {
  const errors = [];
  const origError = console.error;
  console.error = (...args) => errors.push(args);
  try {
    const items = [armourItem("bad", { locations: ["body"], ap: "junk" })]; // ap не число — checkPiece бросит
    const actor = stubActor("character", charSystem(), items);
    actor.prepareDerivedData(); // не бросает
    assert.equal(actor.system.armourAP, null, "null в производных этого актёра");
    assert.equal(actor.system.movement, null);
    assert.equal(errors.length, 1);
    assert.match(String(errors[0][0]), /only-war \| prepareDerivedData/);
  } finally {
    console.error = origError;
  }
});

/* ───────────── п. 6: _preUpdate — инварианты на слиянии (кейсы 27–31) ───────────── */

test("OW-DATA-ACTOR кейс 27: wounds.damage 8; обновление только wounds.max 5 — бросает, max прежний", async () => {
  const actor = stubActor("character", charSystem({ wounds: { max: 10, damage: 8, crit: 0 } }));
  await assert.rejects(actor._preUpdate({ system: { wounds: { max: 5 } } }, {}, null), /больше wounds\.max/);
  assert.equal(actor._source.system.wounds.max, 10, "источник не изменился");
});

test("OW-DATA-ACTOR кейс 28: fate {max 2, value 2}; обновление только fate.max 1 — бросает", async () => {
  const actor = stubActor("character", charSystem({ fate: { max: 2, value: 2, temporary: [] } }));
  await assert.rejects(actor._preUpdate({ system: { fate: { max: 1 } } }, {}, null), /больше fate\.max/);
});

test("OW-DATA-ACTOR кейс 29: skills.notASkill при обновлении — ошибка, ключ не удалён молча", async () => {
  const actor = stubActor("character", charSystem());
  await assert.rejects(actor._preUpdate({ system: { skills: { notASkill: { rank: 1, modifier: 0, specialities: {} } } } }, {}, null),
    /неизвестное умение/);
  const merged = mergeObject(actor._source.system, { skills: { notASkill: { rank: 1, modifier: 0, specialities: {} } } });
  assert.ok("notASkill" in merged.skills, "ключи не отброшены молча — итог проверяется assertActorSystem");
});

test("OW-DATA-ACTOR кейс 30: удаление специализации оператором v14 — итог без ключа, обновление принято (Q-265)", async () => {
  const sys = charSystem();
  sys.skills.commonLore = { rank: 0, modifier: 0, specialities: {} };
  sys.skills.commonLore.specialities.imperialGuard = { label: "Имперская Гвардия", rank: 1, modifier: 0 };
  const actor = stubActor("character", sys);
  const changes = { system: { skills: { commonLore: { specialities: { "-=imperialGuard": null } } } } };
  await actor._preUpdate(changes, {}, null); // не бросает
  const merged = mergeObject(actor._source.system, changes.system, { applyOperators: true });
  assert.ok(!("imperialGuard" in merged.skills.commonLore.specialities), "ключ удалён, а не остался в источнике");
});

test("OW-DATA-ACTOR (Q-271, C-081): замена вложенного значения оператором '==' — specialities заменяется целиком, а не сливается", async () => {
  const sys = charSystem();
  sys.skills.commonLore = { rank: 0, modifier: 0, specialities: {} };
  sys.skills.commonLore.specialities.imperialGuard = { label: "Имперская Гвардия", rank: 1, modifier: 0 };
  const actor = stubActor("character", sys);
  const changes = {
    system: {
      skills: {
        commonLore: { "==specialities": { imperialCult: { label: "Имперский культ", rank: 1, modifier: 0 } } },
      },
    },
  };
  await actor._preUpdate(changes, {}, null); // не бросает — итог (замена) валиден для модели
  const merged = mergeObject(actor._source.system, changes.system, { applyOperators: true });
  assert.deepEqual(merged.skills.commonLore.specialities,
    { imperialCult: { label: "Имперский культ", rank: 1, modifier: 0 } },
    "ForcedReplacement: ключ заменён целиком — прежний imperialGuard исчез (слияние сохранило бы его)");
  // без оператора обычное слияние сохраняло бы прежнюю специализацию — разница форм
  const plain = mergeObject(actor._source.system, { system: { skills: { commonLore: { specialities: { imperialCult: { label: "Имперский культ", rank: 1, modifier: 0 } } } } } });
  assert.ok("imperialGuard" in plain.skills.commonLore.specialities, "обычное слияние — imperialGuard остаётся");
  assert.deepEqual(actor._source.system.skills.commonLore.specialities,
    { imperialGuard: { label: "Имперская Гвардия", rank: 1, modifier: 0 } }, "_source не изменён (кейс 27)");
});

test("OW-DATA-ACTOR кейс 31: aptitudes [general, notAnAptitude] при обновлении — отказ (элемент не отброшен молча)", async () => {
  const actor = stubActor("character", charSystem());
  const changes = { system: { aptitudes: ["general", "notAnAptitude"] } };
  await assert.rejects(actor._preUpdate(changes, {}, null), /неизвестная склонность/);
});

test("OW-DATA-ACTOR (Q-271 R1, C-081): aptitudes — форма листа (массив multi-checkbox) и рантайм-форма SetField (Set) валидны", async () => {
  // сохранение формы: <multi-checkbox name="system.aptitudes"> отдаёт массив значений — _preUpdate принимает
  const actor = stubActor("character", charSystem());
  await actor._preUpdate({ system: { aptitudes: ["general", "ws"] } }, {}, null); // не бросает
  // рантайм-форма SetField — Set: перебор и проверка реестра работают и на нём
  assert.doesNotThrow(() => assertActorSystem("character", { ...charSystem(), aptitudes: new Set(["general", "ws"]) }),
    "Set (рантайм SetField) проходит assertActorSystem");
  assert.doesNotThrow(() => assertActorSystem("character", { ...charSystem(), aptitudes: ["general", "ws"] }),
    "массив (форма листа) проходит assertActorSystem");
});

test("OW-DATA-ACTOR п. 6: npc — aptitudes/fate не проверяются, wounds/skills проверяются", async () => {
  const actor = stubActor("npc", npcSystem({ wounds: { max: 10, damage: 11, crit: 0 } }));
  await assert.rejects(actor._preUpdate({ system: { wounds: { max: 5 } } }, {}, null), /больше wounds\.max/);
  const ok = stubActor("npc", npcSystem());
  await ok._preUpdate({ system: { fatigue: 2 } }, {}, null); // принято
});

/* ───────────── C-079: R1 (D-149 — реестры по собственному ключу) и R2 ───────────── */

const { assertActorSystem } = await import("../../system/module/data/model-checks.mjs");
const { getSkillRank } = await import("../../system/module/data/skills.mjs");

// ACTOR кейс 32 (Q-270 R1, D-149): наследуемые имена объектов не проходят как id реестров
test("OW-DATA-ACTOR кейс 32: toString/constructor не проходят как id умений и склонностей (R1, D-149)", () => {
  const validateKey = CharacterData.defineSchema().skills.options.validateKey;
  assert.throws(() => validateKey("toString"), /неизвестное умение/);
  assert.throws(() => validateKey("constructor"), /неизвестное умение/);
  validateKey("dodge"); // собственный ключ — по-прежнему ок
  // инвариант актёра: ключи skills и элементы aptitudes — по собственному ключу
  assert.throws(() => assertActorSystem("character", charSystem({ skills: { toString: { rank: 1, modifier: 0, specialities: {} } } })),
    /неизвестное умение/);
  assert.throws(() => assertActorSystem("character", { ...charSystem(), aptitudes: ["constructor", "ws"] }), /неизвестная склонность/);
  assert.throws(() => assertActorSystem("npc", npcSystem({ skills: { constructor: { rank: 0, modifier: 0, specialities: {} } } })),
    /неизвестное умение/);
  // слои движка поверх SKILLS: getSkillRank/purchaseSkillRank — тоже по собственному ключу
  assert.throws(() => getSkillRank({}, "toString"), /неизвестное умение/);
  // создание через схему — validateKey (RangeError, ключ не появляется)
  assert.throws(() => validateSystem(CharacterData, charSystem({ skills: { toString: { rank: 1, modifier: 0, specialities: {} } } })), RangeError);
});

// R2 (Q-270, D-149): вход без biography/notes — проходит, начальные HTMLField "" как в v14
test("OW-DATA-ACTOR R2: вход без biography/notes проходит, начальные — как в v14 (HTMLField \"\")", () => {
  const c = validateSystem(CharacterData, { ...charSystem(), biography: undefined, notes: undefined });
  assert.equal(c.biography, "");
  assert.equal(c.notes, "");
  const n = validateSystem(NpcData, { ...npcSystem(), biography: undefined, notes: undefined });
  assert.equal(n.biography, "");
  assert.equal(n.notes, "");
});

/* ───────────── C-085 R1 (D-149): nextCost не глотает унаследованные ключи skills ─────────────
 * Прямой вызов `CharacterData.prepareDerivedData()` на модели (без документного try/catch) — раньше
 * `SKILLS["toString"]` возвращал унаследованную функцию, цикл расчёта nextCost падал на
 * `required.filter` внутри countMatchingAptitudes. Теперь ключ пропускается по собственному ключу
 * реестра (rules-spec/digests/2026-12-11-code-rereview-phase1-C-079-C-081.md, R1). */

test("OW-DATA-ACTOR R1 (C-085, D-149): prepareDerivedData пропускает унаследованные ключи skills (toString/constructor) без броска", () => {
  for (const inherited of ["toString", "constructor"]) {
    const m = charModel();
    m.skills = { [inherited]: { rank: 0, modifier: 0, specialities: {} } };
    assert.doesNotThrow(() => m.prepareDerivedData(), `skills.${inherited} пропущен без броска`);
    assert.equal(m.skills[inherited].nextCost, undefined, `skills.${inherited} не тронут (nextCost не присвоен)`);
  }
});

/* ───────────── C-085 R3 (D-151): character.aptitudes (SetField choices) отвергает унаследуемые имена ───────────── */

test("OW-DATA-ACTOR R3 (C-085, D-151): character.aptitudes отвергает унаследуемые имена toString/constructor", () => {
  for (const inherited of ["toString", "constructor"]) {
    assert.throws(() => validateSystem(CharacterData, charSystem({ aptitudes: [inherited, "ws"] })),
      RangeError, `character.aptitudes=${inherited}`);
  }
  // корректные склонности по-прежнему принимаются — механика не меняется (D-146)
  validateSystem(CharacterData, charSystem({ aptitudes: ["general", "ws"] }));
});

/* ───────────── OW-DATA-ACTOR кейс 39 (D-155): интерфейсное создание — пустой system ───────────── */

test("OW-DATA-ACTOR кейс 39: character и npc с пустым system — начальные значения проходят (D-155)", () => {
  // Create Actor через интерфейс: данные формы без введённых полей → initial по схеме, не отказ
  // (кейс 39: оба типа актёров; у таланта-предмета раньше блокировал min ArrayField — D-155)
  validateSystem(CharacterData, {});
  validateSystem(NpcData, {});
});
