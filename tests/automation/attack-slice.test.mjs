/**
 * Тест-кейсы карточки OW-UI-ATTACK-SLICE (п. 2, чистый модуль `attack-slice.mjs`).
 * Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстуры по соглашению карточки: ActorView — `named false`, `unnatural { ws: 0, bs: 0, ag: 0, t: 0 }`,
 * `fatigue 0`, `size 4`, `wounds { max: 10, damage: 0, crit: 0 }`, `skills { dodge: 0, parry: 0 }`,
 * `armour []`, `meleeWeapons []`; WeaponView — `jammed false`, `clip.max = clip.value`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attackActions, checkAttack, resolveAttack, switchSide, evasionChoices, resolveEvasion,
  resolveDamage, critText, canUndo,
} from "../../system/module/automation/attack-slice.mjs";
import table8_8 from "../../system/module/data/tables/table-8-8.mjs";
import table8_22 from "../../system/module/data/tables/table-8-22.mjs";

/* Фикстуры карточки */

// Стрелок С (isPC: true): ББ 40, ДБ 35, С 35 (БС 3), В 30, Лв 35; бонусы { ws: 4, s: 3, t: 3, ag: 3 }
const S = (over = {}) => ({
  id: "S", isPC: true, named: false,
  ch: { ws: 40, bs: 35, s: 35, t: 30, ag: 35, per: 30 },
  bonus: { ws: 4, s: 3, t: 3, ag: 3 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4, wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 0, parry: 0 }, armour: [], meleeWeapons: [],
  ...over,
});

// Цель Ц (isPC: false): ББ 35, ДБ 30, С 30, В 30 (БВ 3), Лв 40; «Уклонение» 1, «Парирование» 1;
// флак на торс, нож
const C = (over = {}) => ({
  id: "C", isPC: false, named: false,
  ch: { ws: 35, bs: 30, s: 30, t: 30, ag: 40, per: 35 },
  bonus: { ws: 3, s: 3, t: 3, ag: 4 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4, wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 1 },
  armour: [{ ap: 4, zones: ["body"], type: "flak", layer: 0 }],
  meleeWeapons: [{ id: "knife", traits: {} }],
  ...over,
});

const L = (over = {}) => ({ id: "L", class: "basic", range: 100, rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { max: 60, value: 60 }, jammed: false, ...over });
const A = (over = {}) => ({ id: "A", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 1, s: 10, flat: 3, type: "impact" }, pen: 0, clip: { max: 30, value: 30 }, jammed: false, ...over });
const M = (over = {}) => ({ id: "M", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 10, flat: 0, type: "rending" }, pen: 0, clip: { max: 0, value: 0 }, jammed: false, ...over });
const P = (over = {}) => ({ id: "P", class: "pistol", range: 30, rof: { single: true, semi: 2, full: 0 },
  damage: { n: 1, s: 10, flat: 2, type: "energy" }, pen: 0, clip: { max: 30, value: 30 }, jammed: false, ...over });
const T = (over = {}) => ({ id: "T", class: "heavy", range: 120, rof: { single: false, semi: 0, full: 10 },
  damage: { n: 1, s: 10, flat: 4, type: "impact" }, pen: 3, clip: { max: 200, value: 200 }, jammed: false, ...over });
// Т′ — Т с rof { true, 3, 10 } (условный профиль для проверки требований)
const T1 = (over = {}) => T({ rof: { single: true, semi: 3, full: 10 }, ...over });
const K = (over = {}) => ({ id: "K", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 5, flat: 0, type: "rending" }, pen: 0, clip: { max: 0, value: 0 }, jammed: false, ...over });
const D = (over = {}) => ({ id: "D", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 2, s: 10, flat: 0, type: "impact" }, pen: 0, clip: { max: 30, value: 30 }, jammed: false, ...over });

// Ввод по умолчанию; distance — в каждом кейсе
const inp = (over = {}) => ({ action: "standardAttack", aim: 0, braced: false, engagedWithTarget: false,
  engagedOther: false, otherModifier: 0, ...over });

const dmg = (result, weapon, attacker, defender, hitIds, rolls, furyScope = "all") =>
  resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope });

test("OW-UI-ATTACK-SLICE кейс 1: стандартная атака лазганом, цель 45, одно попадание в торс", () => {
  const attacker = S(), defender = C(), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  assert.equal(r.ok, true, "ok");
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }], "modifiers");
  assert.equal(r.target, 45, "цель 45");
  assert.equal(r.success, true, "успех");
  assert.equal(r.dos, 4, "dos 4");
  assert.equal(r.hits, 1, "hits 1");
  assert.deepEqual(r.hitList, [{ hitId: "h1", zone: "body" }], "hitList");
  assert.equal(r.ammoSpent, 1, "ammoSpent 1");
  assert.equal(r.clipAfter, 59, "clipAfter 59");
  assert.equal(r.jammed, false, "jammed false");
});

test("OW-UI-ATTACK-SLICE кейс 2: урон кейса 1 — пример книги 11 − 3 − 4 = 4", () => {
  const attacker = S(), defender = C(), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  const d = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [8], critD10: 1 } });
  const h = d.hits[0];
  assert.equal(h.replaceIndex, null, "замены нет (4 < 8)");
  assert.equal(h.raw, 11, "raw 11");
  assert.equal(h.tb, 3, "tb 3");
  assert.equal(h.dealt, 4, "dealt 4");
  assert.equal(h.fury, false, "гнева нет");
  assert.equal(h.write, 4, "write 4");
  assert.equal(h.critEffect, null, "critEffect null");
  assert.equal(h.furyEffect, null, "furyEffect null");
  assert.deepEqual(d.woundsBefore, { max: 10, damage: 0, crit: 0 }, "раны до");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 4, crit: 0 }, "раны 0 → 4");
});

test("OW-UI-ATTACK-SLICE кейс 3: провал — dof 2, попаданий нет, боезапас списывается [Ц1], D-101 «г»", () => {
  const attacker = S(), defender = C(), weapon = L();
  const chk = checkAttack({ attacker, weapon, defender, input: inp({ distance: 50 }) });
  assert.equal(chk.ok, true, "checkAttack выдаёт ok");
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 60 });
  assert.equal(r.ok, true, "ok");
  assert.equal(r.success, false, "провал");
  assert.equal(r.dof, 2, "dof 2");
  assert.equal(r.hits, 0, "hits 0");
  assert.deepEqual(r.hitList, [], "hitList []");
  assert.equal(r.ammoSpent, 1, "ammoSpent 1");
  assert.equal(r.clipAfter, 59, "clipAfter 59 (списание при любом исходе)");
});

test("OW-UI-ATTACK-SLICE кейс 4: осечка одиночного 96–00 — промах и заклинивание", () => {
  const attacker = S({ ch: { ws: 40, bs: 90, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 96 });
  assert.equal(r.ok, true, "ok");
  assert.equal(r.success, true, "успех dos 1");
  assert.equal(r.dos, 1, "dos 1");
  assert.equal(r.jammed, true, "jammed true");
  assert.equal(r.weaponJammed, true, "weaponJammed true");
  assert.equal(r.hits, 0, "hits 0");
  assert.equal(r.clipAfter, 59, "clipAfter 59");
});

test("OW-UI-ATTACK-SLICE кейс 5: осечённое оружие не стреляет — JAMMED до броска и списания", () => {
  const attacker = S(), defender = C(), weapon = L({ jammed: true });
  const chk = checkAttack({ attacker, weapon, defender, input: inp({ distance: 50 }) });
  assert.deepEqual(chk, { ok: false, code: "JAMMED" }, "checkAttack");
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  assert.deepEqual(r, { ok: false, code: "JAMMED" }, "resolveAttack — без броска и списания");
});

test("OW-UI-ATTACK-SLICE кейс 6: полуавтомат 2 попадания, зоны [body, body]", () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = A();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ action: "semiAuto", distance: 50 }), roll: 14, rng: () => 0.9 });
  assert.equal(r.ok, true, "ok");
  assert.deepEqual(r.modifiers, [{ source: "action", value: 0 }], "modifiers (сумма 0)");
  assert.equal(r.target, 50, "цель 50");
  assert.equal(r.dos, 4, "dos 4");
  assert.equal(r.hits, 2, "hits 2 (1 + ⌊(4 − 1) / 2⌋)");
  assert.deepEqual(r.hitList.map((h) => h.zone), ["body", "body"], "зоны");
  assert.equal(r.ammoSpent, 3, "ammoSpent 3");
  assert.equal(r.clipAfter, 27, "clipAfter 27");
});

test("OW-UI-ATTACK-SLICE кейс 7: полная очередь 3 попадания, зоны [body, body, leftArm], D-016", () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = A();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ action: "fullAuto", distance: 50 }), roll: 14, rng: () => 0.1 });
  assert.equal(r.ok, true, "ok");
  assert.deepEqual(r.modifiers, [{ source: "action", value: -10 }], "modifiers");
  assert.equal(r.target, 40, "цель 40");
  assert.equal(r.dos, 3, "dos 3");
  assert.equal(r.hits, 3, "hits 3 (по попаданию на ступень)");
  assert.deepEqual(r.hitList, [
    { hitId: "h1", zone: "body" }, { hitId: "h2", zone: "body" }, { hitId: "h3", zone: "leftArm" },
  ], "hitList");
  assert.equal(r.ammoSpent, 10, "ammoSpent 10");
  assert.equal(r.clipAfter, 20, "clipAfter 20");
});

const case7 = () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = A();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ action: "fullAuto", distance: 50 }), roll: 14, rng: () => 0.1 });
  return { attacker, defender, weapon, r };
};

test("OW-UI-ATTACK-SLICE кейс 8: уклонение снимает последнее попадание [Ц7]", () => {
  const { r } = case7();
  const e = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false,
    choice: { skill: "dodge" }, roll: 35 });
  assert.equal(e.ok, true, "ok");
  assert.equal(e.target, 40, "цель 40");
  assert.equal(e.dos, 1, "dos 1");
  assert.deepEqual(e.negatedIds, ["h3"], "negatedIds [h3]");
  assert.deepEqual(e.remainingIds, ["h1", "h2"], "remainingIds [h1, h2]");
});

test("OW-UI-ATTACK-SLICE кейс 9: уклонение dos 3 снимает все три попадания", () => {
  const { r } = case7();
  const e = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false,
    choice: { skill: "dodge" }, roll: 15 });
  assert.equal(e.dos, 3, "dos 3");
  assert.deepEqual(e.negatedIds, ["h1", "h2", "h3"], "сняты все");
  assert.deepEqual(e.remainingIds, [], "remainingIds []");
});

test("OW-UI-ATTACK-SLICE кейс 10: провал уклонения — остаются все три попадания [Ц2]", () => {
  const { r } = case7();
  const e = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false,
    choice: { skill: "dodge" }, roll: 41 });
  assert.equal(e.success, false, "провал");
  assert.deepEqual(e.negatedIds, [], "negatedIds []");
  assert.deepEqual(e.remainingIds, ["h1", "h2", "h3"], "остаются все три");
});

test("OW-UI-ATTACK-SLICE кейс 11: урон после кейса 8 — гнев по ударному торсу, таблица 8-16", () => {
  const { r } = case7();
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = A();
  const d = dmg(r, weapon, attacker, defender, ["h1", "h2"],
    { h1: { dice: [5], critD10: 3 }, h2: { dice: [10], critD10: 7 } });
  const [h1, h2] = d.hits;
  assert.equal(h1.replaceIndex, null, "h1: замены нет (3 меньше обеих костей)");
  assert.equal(h1.raw, 8, "h1: raw 8");
  assert.equal(h1.dealt, 1, "h1: dealt 1");
  assert.equal(h1.fury, false, "h1: гнева нет");
  assert.deepEqual(h1.woundsAfter, { max: 10, damage: 1, crit: 0 }, "h1: раны 0 → 1");
  assert.equal(h2.replaceIndex, null, "h2: замены нет");
  assert.equal(h2.raw, 13, "h2: raw 13");
  assert.equal(h2.dealt, 6, "h2: dealt 6");
  assert.equal(h2.fury, true, "h2: гнев");
  assert.equal(h2.write, 6, "h2: write 6");
  assert.deepEqual(h2.furyEffect, { tableId: "table-8-16", row: 4 }, "h2: furyEffect (critRoll ⌈7 / 2⌉ = 4)");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 7, crit: 0 }, "раны 1 → 7");
});

test("OW-UI-ATTACK-SLICE кейс 12: ближняя атака мечом — цель 50, зона leftArm, без боезапаса", () => {
  const attacker = S(), defender = C(), weapon = M();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ engagedWithTarget: true }), roll: 32 });
  assert.equal(r.ok, true, "ok");
  assert.equal(r.target, 50, "цель 50");
  assert.equal(r.dos, 2, "dos 2");
  assert.equal(r.hits, 1, "hits 1");
  assert.deepEqual(r.hitList, [{ hitId: "h1", zone: "leftArm" }], "зона leftArm (32 → 23)");
  assert.equal(r.ammoSpent, null, "ammoSpent null");
  assert.equal(r.clipAfter, null, "clipAfter null");
});

test("OW-UI-ATTACK-SLICE кейс 13: урон кейса 12 — бонус Силы в ближнем бою, D-035", () => {
  const attacker = S(), defender = C(), weapon = M();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ engagedWithTarget: true }), roll: 32 });
  const d = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [6], critD10: 2 } });
  const h = d.hits[0];
  assert.equal(h.replaceIndex, null, "замены нет (2 < 6)");
  assert.equal(h.raw, 9, "raw 9 (6 + 0 + БС 3)");
  assert.equal(h.dealt, 6, "dealt 6 — брони на руке нет");
  assert.equal(h.fury, false, "гнева нет");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 6, crit: 0 }, "раны 0 → 6");
});

test("OW-UI-ATTACK-SLICE кейс 14: парирование ножом снимает попадание [Ц6]", () => {
  const attacker = S(), defender = C(), weapon = M();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ engagedWithTarget: true }), roll: 32 });
  const choices = evasionChoices(r, "S", "M", C(), true);
  assert.equal(choices.parry.allowed, true, "parry.allowed true");
  const e = resolveEvasion({ result: r, attackerId: "S", weaponId: "M", defender: C(), engagedWithTarget: true,
    choice: { skill: "parry", weaponId: "knife" }, roll: 20 });
  assert.equal(e.ok, true, "ok");
  assert.equal(e.target, 35, "цель 35");
  assert.equal(e.dos, 2, "dos 2");
  assert.deepEqual(e.negatedIds, ["h1"], "снято [h1]");
});

test("OW-UI-ATTACK-SLICE кейс 15: против дальней атаки парирование запрещено — RANGED", () => {
  const attacker = S(), defender = C(), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  const choices = evasionChoices(r, "S", "L", C(), false);
  assert.equal(choices.dodge.allowed, true, "dodge.allowed true");
  assert.equal(choices.parry.allowed, false, "parry.allowed false");
  assert.equal(choices.parry.reason, "RANGED", "reason RANGED");
});

test("OW-UI-ATTACK-SLICE кейс 16: замена кости — raw 7, dealt 4, гнева нет [Ц3], ⚙️ A1", () => {
  const attacker = S(), defender = C({ armour: [] }), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  const d = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [2], critD10: 1 } });
  const h = d.hits[0];
  assert.equal(h.replaceIndex, 0, "replaceIndex 0");
  assert.equal(h.raw, 7, "raw 7 (4 + 3)");
  assert.equal(h.dealt, 4, "dealt 4");
  assert.equal(h.fury, false, "гнева нет (выпала грань 2)");
});

test("OW-UI-ATTACK-SLICE кейс 17: грань 10 — гнев write 10, таблица 8-8, critEffect null", () => {
  const attacker = S(), defender = C({ armour: [] }), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  const d = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [10], critD10: 5 } });
  const h = d.hits[0];
  assert.equal(h.replaceIndex, null, "замены нет (4 < 10)");
  assert.equal(h.raw, 13, "raw 13");
  assert.equal(h.dealt, 10, "dealt 10");
  assert.equal(h.fury, true, "гнев");
  assert.equal(h.write, 10, "write 10");
  assert.deepEqual(h.furyEffect, { tableId: "table-8-8", row: 3 }, "furyEffect (critRoll ⌈5 / 2⌉ = 3)");
  assert.equal(h.critEffect, null, "critEffect null");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 10, crit: 0 }, "раны 0 → 10");
});

test("OW-UI-ATTACK-SLICE кейс 18: гнев без пробития — 1 урон, без таблицы; короткая дистанция", () => {
  const attacker = S(), weapon = P();
  const defender = C({
    ch: { ws: 35, bs: 30, s: 30, t: 40, ag: 40, per: 35 },
    bonus: { ws: 3, s: 3, t: 4, ag: 4 },
    armour: [{ ap: 8, zones: ["body"], type: "carapace", layer: 0 }],
  });
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 10 }), roll: 14 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }, { source: "range", value: 10 }],
    "modifiers (короткая: 10 < 15)");
  assert.equal(r.target, 55, "цель 55");
  assert.equal(r.dos, 5, "dos 5");
  const d = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [10], critD10: 6 } });
  const h = d.hits[0];
  assert.equal(h.replaceIndex, null, "замены нет");
  assert.equal(h.raw, 12, "raw 12");
  assert.equal(h.dealt, 0, "dealt 0");
  assert.equal(h.fury, true, "гнев");
  assert.equal(h.write, 1, "write 1");
  assert.equal(h.furyEffect, null, "furyEffect null — без таблицы");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 1, crit: 0 }, "раны 0 → 1");
});

const case19Result = () => ({ mode: "ranged", action: "standardAttack", aim: 0, dos: 4,
  hitList: [{ hitId: "h1", zone: "body" }] });

test("OW-UI-ATTACK-SLICE кейс 19: критический урон при заполненных ранах [Ц5]", () => {
  const attacker = S(), defender = C({ wounds: { max: 10, damage: 8, crit: 0 } }), weapon = L();
  const d = dmg(case19Result(), weapon, attacker, defender, ["h1"], { h1: { dice: [9], critD10: 1 } });
  const h = d.hits[0];
  assert.equal(h.raw, 12, "raw 12");
  assert.equal(h.dealt, 5, "dealt 5");
  assert.equal(h.normal, 2, "normal 2");
  assert.equal(h.critAdded, 3, "critAdded 3");
  assert.deepEqual(h.critEffect, { tableId: "table-8-8", row: 3 }, "critEffect");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 10, crit: 3 }, "woundsAfter { 10, 10, 3 }");
});

test("OW-UI-ATTACK-SLICE кейс 20: critText берёт заголовок и строку модуля таблицы", () => {
  const t = critText({ tableId: "table-8-8", row: 3 });
  assert.equal(t.title, table8_8.title, "title — заголовок таблицы 8-8");
  assert.equal(t.text, table8_8.rows.find((r) => r[0] === "3")[1], "text — строка «3»");
});

test("OW-UI-ATTACK-SLICE кейс 21: отказы checkAttack — коды по порядку проверок", () => {
  const attacker = S(), defender = C();
  assert.equal(checkAttack({ attacker, weapon: M(), defender, input: inp({}) }).code, "NOT_ENGAGED", "М без вовлечённости");
  assert.equal(checkAttack({ attacker, weapon: L(), defender, input: inp({ distance: 50, engagedOther: true }) }).code,
    "ENGAGED_RANGED", "Л, занят другим противником");
  assert.equal(checkAttack({ attacker, weapon: P(), defender, input: inp({ distance: 1, engagedWithTarget: true }) }).ok,
    true, "П, дистанция 1, в контакте — ok");
  assert.equal(checkAttack({ attacker, weapon: L(), defender, input: inp({ distance: 450 }) }).code,
    "OUT_OF_RANGE", "Л, 450 м");
  assert.equal(checkAttack({ attacker, weapon: A({ clip: { max: 30, value: 2 } }), defender,
    input: inp({ action: "semiAuto", distance: 50 }) }).code, "NO_AMMO", "А с обоймой 2, очередь 3");
  assert.equal(checkAttack({ attacker, weapon: L(), defender, input: inp({ action: "fullAuto", distance: 50 }) }).code,
    "MODE", "Л без режима очереди");
});

test("OW-UI-ATTACK-SLICE кейс 22: пистолет в ближнем бою — модификатора дистанции нет", () => {
  const attacker = S(), defender = C(), weapon = P();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 1, engagedWithTarget: true }), roll: 14 });
  assert.equal(r.ok, true, "ok");
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }], "только действие (+10)");
});

test("OW-UI-ATTACK-SLICE кейс 23: усталость 1 — штраф −10 отдельным слагаемым", () => {
  const attacker = S({ fatigue: 1 }), defender = C(), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }, { source: "fatigue", value: -10 }], "modifiers");
  assert.equal(r.target, 35, "цель 35");
});

test("OW-UI-ATTACK-SLICE кейс 24: тяжёлая очередь без установки — REQUIREMENT; с установкой — ок", () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = T();
  const input = inp({ action: "fullAuto", distance: 100 });
  const chk = checkAttack({ attacker, weapon, defender, input });
  assert.deepEqual(chk, { ok: false, code: "REQUIREMENT" }, "braced false — REQUIREMENT");
  const r = resolveAttack({ attacker, weapon, defender, input, roll: 14 });
  assert.deepEqual(r, { ok: false, code: "REQUIREMENT" }, "resolveAttack — без броска, clip не меняется");
  assert.equal(weapon.clip.value, 200, "clip не изменился");
  const ok = resolveAttack({ attacker, weapon, defender,
    input: inp({ action: "fullAuto", distance: 100, braced: true }), roll: 14, rng: () => 0.5 });
  assert.equal(ok.ok, true, "braced true — ok");
  assert.deepEqual(ok.modifiers, [{ source: "action", value: -10 }], "modifiers");
  assert.equal(ok.target, 40, "цель 40");
});

test("OW-UI-ATTACK-SLICE кейс 25: предел модификаторов ±60 — цель 95 (35 + 60)", () => {
  const attacker = S(), defender = C(), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender,
    input: inp({ distance: 2, aim: 20, otherModifier: 20 }), roll: 14 });
  assert.deepEqual(r.modifiers.map((m) => m.value), [10, 20, 30, 20], "слагаемые +10, +20, +30 (в упор), +20");
  assert.equal(r.modifiers.reduce((s, m) => s + m.value, 0), 80, "raw 80");
  assert.equal(r.capped, true, "capped true");
  assert.equal(r.target, 95, "цель 95");
});

test("OW-UI-ATTACK-SLICE кейс 26: размер цели 5 — модификатор размера +10 (Таблица 5-6)", () => {
  const attacker = S(), defender = C({ size: 5 }), weapon = L();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }, { source: "size", value: 10 }], "modifiers");
});

test("OW-UI-ATTACK-SLICE кейс 27: attackActions по классам оружия", () => {
  assert.deepEqual(attackActions(L()), ["standardAttack", "semiAuto"], "Л");
  assert.deepEqual(attackActions(A()), ["standardAttack", "semiAuto", "fullAuto"], "А");
  assert.deepEqual(attackActions(T()), ["fullAuto"], "Т");
  assert.deepEqual(attackActions(M()), ["standardAttack"], "М");
  assert.deepEqual(attackActions({ id: "G", class: "thrown", range: 10, damage: { n: 1, s: 10, flat: 0, type: "impact" } }),
    [], "thrown — вне среза");
});

test("OW-UI-ATTACK-SLICE кейс 28: настройка righteousFuryScope pcAndNamed [Ц4], D-035", () => {
  const defender = C(), weapon = L();
  const rolls = { h1: { dice: [10], critD10: 3 } };
  const noName = dmg(case19Result(), weapon, S({ isPC: false }), defender, ["h1"], rolls, "pcAndNamed");
  assert.equal(noName.hits[0].dealt, 6, "безымянный NPC: dealt 6");
  assert.equal(noName.hits[0].fury, false, "безымянный NPC: гнева нет");
  assert.equal(noName.hits[0].write, 6, "безымянный NPC: write 6");
  assert.equal(noName.hits[0].furyEffect, null, "безымянный NPC: furyEffect null");
  const named = dmg(case19Result(), weapon, S({ isPC: false, named: true }), defender, ["h1"], rolls, "pcAndNamed");
  assert.equal(named.hits[0].fury, true, "важный NPC: гнев");
  assert.equal(named.hits[0].write, 6, "важный NPC: write 6");
  assert.deepEqual(named.hits[0].furyEffect, { tableId: "table-8-8", row: 2 }, "важный NPC: furyEffect (critRoll ⌈3 / 2⌉ = 2)");
  const pc = dmg(case19Result(), weapon, S(), defender, ["h1"], rolls, "pcAndNamed");
  assert.equal(pc.hits[0].fury, true, "ИП: гнев");
  assert.deepEqual(pc.hits[0].furyEffect, { tableId: "table-8-8", row: 2 }, "ИП: furyEffect");
});

test("OW-UI-ATTACK-SLICE кейс 29: canUndo — совпадение по max, damage, crit", () => {
  const w = { max: 10, damage: 4, crit: 0 };
  assert.equal(canUndo({ current: w, after: { max: 10, damage: 4, crit: 0 } }), true, "равны — true");
  assert.equal(canUndo({ current: w, after: { max: 10, damage: 5, crit: 0 } }), false, "damage отличается — false");
});

test("OW-UI-ATTACK-SLICE кейс 30: одна замена на атаку — выбирается h3 по приросту write [Ц3], D-032", () => {
  const { r } = case7();
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = A();
  const d = dmg(r, weapon, attacker, defender, ["h1", "h2", "h3"],
    { h1: { dice: [1], critD10: 1 }, h2: { dice: [2], critD10: 1 }, h3: { dice: [2], critD10: 1 } });
  const [h1, h2, h3] = d.hits;
  assert.equal(h1.replaceIndex, null, "h1: replaceIndex null");
  assert.equal(h1.raw, 4, "h1: raw 4");
  assert.equal(h1.dealt, 0, "h1: dealt 0");
  assert.equal(h2.replaceIndex, null, "h2: replaceIndex null");
  assert.equal(h2.raw, 5, "h2: raw 5");
  assert.equal(h2.dealt, 0, "h2: dealt 0");
  assert.equal(h3.replaceIndex, 0, "h3: replaceIndex 0 — замена только у h3");
  assert.equal(h3.raw, 6, "h3: raw 6");
  assert.equal(h3.dealt, 3, "h3: dealt 3 — брони на руке нет");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 3, crit: 0 }, "woundsAfter { 10, 3, 0 }");
});

test("OW-UI-ATTACK-SLICE кейс 31: замена грани 10 у к5 — гнев сохраняется, таблица 8-20 [Ц3], D-031", () => {
  const attacker = S({ ch: { ws: 70, bs: 35, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = K();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ engagedWithTarget: true }), roll: 14 });
  assert.equal(r.target, 80, "цель 80");
  assert.equal(r.dos, 7, "dos 7");
  assert.deepEqual(r.hitList, [{ hitId: "h1", zone: "body" }], "зона body");
  const d = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [10], critD10: 5 } });
  const h = d.hits[0];
  assert.deepEqual(h.dice, [5], "кость к5 = 5 (10 / 2 с округлением вверх)");
  assert.deepEqual(h.d10, [10], "к5: исходная грань к10 сохранена (карточка урона, прогон 3)");
  const h9 = dmg(r, weapon, attacker, defender, ["h1"], { h1: { dice: [9], critD10: 5 } }).hits[0];
  assert.deepEqual([h9.dice, h9.d10, h9.fury], [[5], [9], false], "грань 9: к5 = 5, но гнева нет (D-014)");
  assert.equal(h.replaceIndex, 0, "замена выгодна (7 > 5)");
  assert.equal(h.raw, 10, "raw 10 (7 + 0 + БС 3)");
  assert.equal(h.dealt, 3, "dealt 3 (10 − 3 − 4)");
  assert.equal(h.fury, true, "гнев сохраняется (выпала грань 10)");
  assert.equal(h.write, 3, "write 3");
  assert.deepEqual(h.furyEffect, { tableId: "table-8-20", row: 3 }, "furyEffect (critRoll ⌈5 / 2⌉ = 3)");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 3, crit: 0 }, "раны 0 → 3");
});

test("OW-UI-ATTACK-SLICE кейс 32: тяжёлое одиночное без установки — heavyUnbraced −30", () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = T1();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 100 }), roll: 14 });
  assert.equal(r.ok, true, "ok");
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }, { source: "heavyUnbraced", value: -30 }], "modifiers");
  assert.equal(r.target, 30, "цель 30");
  assert.equal(r.dos, 2, "dos 2");
  assert.equal(r.hits, 1, "hits 1");
  assert.equal(r.clipAfter, 199, "clipAfter 199");
});

test("OW-UI-ATTACK-SLICE кейс 33: требование установки проверяется раньше осечки (п. 2.3, шаг 2)", () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C();
  const input = inp({ action: "semiAuto", distance: 100 });
  assert.deepEqual(checkAttack({ attacker, weapon: T1(), defender, input }), { ok: false, code: "REQUIREMENT" },
    "checkAttack: jammed false");
  assert.deepEqual(resolveAttack({ attacker, weapon: T1(), defender, input, roll: 14 }),
    { ok: false, code: "REQUIREMENT" }, "resolveAttack: бросок не используется, списания нет");
  assert.deepEqual(checkAttack({ attacker, weapon: T1({ jammed: true }), defender, input }),
    { ok: false, code: "REQUIREMENT" }, "checkAttack: jammed true — всё ещё REQUIREMENT");
  assert.deepEqual(resolveAttack({ attacker, weapon: T1({ jammed: true }), defender, input, roll: 14 }),
    { ok: false, code: "REQUIREMENT" }, "resolveAttack: jammed true — всё ещё REQUIREMENT");
});

test("OW-UI-ATTACK-SLICE кейс 34: накопленный крит ≥ 10 — строка «10+» таблицы 8-8 [Ц5]", () => {
  const attacker = S(), defender = C({ wounds: { max: 10, damage: 10, crit: 8 } }), weapon = L();
  const d = dmg(case19Result(), weapon, attacker, defender, ["h1"], { h1: { dice: [9], critD10: 1 } });
  const h = d.hits[0];
  assert.equal(h.raw, 12, "raw 12");
  assert.equal(h.dealt, 5, "dealt 5");
  assert.equal(h.normal, 0, "normal 0");
  assert.equal(h.critAdded, 5, "critAdded 5");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 10, crit: 13 }, "woundsAfter { 10, 10, 13 }");
  assert.deepEqual(h.critEffect, { tableId: "table-8-8", row: 10 }, "critEffect row 10");
  const t = critText(h.critEffect);
  assert.equal(t.text, table8_8.rows.find((r) => r[0] === "10+")[1], "critText берёт строку 10+");
});

test("OW-UI-ATTACK-SLICE кейс 35: резаный урон в ногу — таблица 8-22", () => {
  const attacker = S(), defender = C({ wounds: { max: 10, damage: 9, crit: 0 } }), weapon = M();
  const result = { mode: "melee", action: "standardAttack", aim: 0, dos: 2,
    hitList: [{ hitId: "h1", zone: "rightLeg" }] };
  const d = dmg(result, weapon, attacker, defender, ["h1"], { h1: { dice: [7], critD10: 1 } });
  const h = d.hits[0];
  assert.equal(h.raw, 10, "raw 10 (7 + 0 + БС 3)");
  assert.equal(h.dealt, 7, "dealt 7 — брони на ноге нет");
  assert.equal(h.normal, 1, "normal 1");
  assert.equal(h.critAdded, 6, "critAdded 6");
  assert.deepEqual(h.critEffect, { tableId: "table-8-22", row: 6 }, "critEffect");
  const t = critText(h.critEffect);
  assert.equal(t.title, table8_22.title, "title — заголовок таблицы 8-22");
  assert.ok(t.title.includes("8-22"), "title содержит 8-22");
  assert.equal(t.text, table8_22.rows.find((r) => r[0] === "6")[1], "text — строка «6»");
});

test("OW-UI-ATTACK-SLICE кейс 36: critText вне набора таблиц и с несуществующей строкой — RangeError", () => {
  assert.throws(() => critText({ tableId: "table-8-6", row: 1 }), RangeError, "8-6 — не таблица эффектов");
  assert.throws(() => critText({ tableId: "table-8-8", row: 0 }), RangeError, "строки «0» нет");
});

test("OW-UI-ATTACK-SLICE кейс 37: сверхъестественный ДБ — dos + ⌈X / 2⌉, провал не меняется (D-019)", () => {
  const attacker = S({ unnatural: { ws: 0, bs: 3, ag: 0, t: 0 } }), defender = C(), weapon = L();
  const ok = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 14 });
  assert.equal(ok.target, 45, "цель 45 (X цель не меняет)");
  assert.equal(ok.dos, 6, "dos 6 (4 + ⌈3 / 2⌉)");
  const fail = resolveAttack({ attacker, weapon, defender, input: inp({ distance: 50 }), roll: 60 });
  assert.equal(fail.success, false, "провал");
  assert.equal(fail.dof, 2, "dof 2 без изменений");
});

test("OW-UI-ATTACK-SLICE кейс 38: сверхъестественность в очереди — dosBonus ⌈X / 2⌉ (D-019)", () => {
  const defender = C(), weapon = A();
  const input = inp({ action: "semiAuto", distance: 50 });
  const withUn = resolveAttack({
    attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 }, unnatural: { ws: 0, bs: 2, ag: 0, t: 0 } }),
    weapon, defender, input, roll: 35, rng: () => 0.9,
  });
  assert.equal(withUn.dos, 3, "dos 3");
  assert.equal(withUn.hits, 2, "hits 2");
  assert.deepEqual(withUn.hitList.map((h) => h.zone), ["body", "body"], "зоны [body, body]");
  const without = resolveAttack({
    attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }),
    weapon, defender, input, roll: 35, rng: () => 0.9,
  });
  assert.equal(without.dos, 2, "без unnatural: dos 2");
  assert.equal(without.hits, 1, "без unnatural: hits 1");
});

test("OW-UI-ATTACK-SLICE кейс 39: сверхъестественное уклонение — dos + ⌈X / 2⌉ [Ц7], D-019", () => {
  const { r } = case7();
  const defender = C({ unnatural: { ws: 0, bs: 0, ag: 2, t: 0 } });
  const ok = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender, engagedWithTarget: false,
    choice: { skill: "dodge" }, roll: 35 });
  assert.equal(ok.target, 40, "цель 40");
  assert.equal(ok.dos, 2, "dos 2 (1 + 1)");
  assert.deepEqual(ok.negatedIds, ["h2", "h3"], "negatedIds [h2, h3]");
  assert.deepEqual(ok.remainingIds, ["h1"], "remainingIds [h1]");
  const fail = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender, engagedWithTarget: false,
    choice: { skill: "dodge" }, roll: 41 });
  assert.equal(fail.success, false, "провал");
  assert.deepEqual(fail.negatedIds, [], "сняты []");
});

test("OW-UI-ATTACK-SLICE кейс 39а: провал уклонения на 2 ступени — dof 2 без изменений, ошибки формы нет", () => {
  const { r } = case7();
  const e = resolveEvasion({ result: r, attackerId: "S", weaponId: "A",
    defender: C({ unnatural: { ws: 0, bs: 0, ag: 2, t: 0 } }), engagedWithTarget: false,
    choice: { skill: "dodge" }, roll: 55 });
  assert.equal(e.success, false, "провал");
  assert.equal(e.dof, 2, "dof 2 без изменений (extra = dof − 1)");
  assert.deepEqual(e.negatedIds, [], "сняты []");
});

test("OW-UI-ATTACK-SLICE кейс 40: switchSide — только вторичное попадание в руку/ногу, D-016", () => {
  const { r } = case7();
  const before = JSON.parse(JSON.stringify(r.hitList));
  const sw = switchSide(r, "h3");
  assert.deepEqual(sw.hitList.map((h) => h.zone), ["body", "body", "rightArm"], "зоны [body, body, rightArm]");
  assert.deepEqual(sw.hitList.map((h) => h.hitId), ["h1", "h2", "h3"], "hitId те же");
  assert.deepEqual(r.hitList, before, "исходный result не изменён");
  assert.throws(() => switchSide(r, "h1"), RangeError, "первое попадание не переключается");
  assert.throws(() => switchSide(r, "h2"), RangeError, "торс не переключается");
});

test("OW-UI-ATTACK-SLICE кейс 41: изолированный resolveDamage — одна замена по write, гнев без пробития", () => {
  const attacker = S(), weapon = D();
  const defender = C({ armour: [
    { ap: 11, zones: ["body"], type: "carapace", layer: 0 },
    { ap: 5, zones: ["leftArm"], type: "flak", layer: 0 },
  ] });
  const result = { mode: "ranged", action: "fullAuto", aim: 0, dos: 5,
    hitList: [{ hitId: "h1", zone: "body" }, { hitId: "h2", zone: "leftArm" }] };
  const d = dmg(result, weapon, attacker, defender, ["h1", "h2"],
    { h1: { dice: [10, 1], critD10: 3 }, h2: { dice: [4, 4], critD10: 1 } });
  const [h1, h2] = d.hits;
  assert.equal(h1.replaceIndex, null, "h1: replaceIndex null — write 1 → 1, прироста нет");
  assert.equal(h1.raw, 11, "h1: raw 11");
  assert.equal(h1.dealt, 0, "h1: dealt 0");
  assert.equal(h1.fury, true, "h1: гнев");
  assert.equal(h1.write, 1, "h1: write 1");
  assert.equal(h1.furyEffect, null, "h1: furyEffect null");
  assert.equal(h2.replaceIndex, 0, "h2: replaceIndex 0 — замена у h2");
  assert.equal(h2.raw, 9, "h2: raw 9");
  assert.equal(h2.dealt, 1, "h2: dealt 1");
  assert.equal(h2.write, 1, "h2: write 1");
  assert.deepEqual(d.woundsAfter, { max: 10, damage: 2, crit: 0 }, "woundsAfter { 10, 2, 0 } (при замене у h1 было бы 1)");
});

// B-064 C-069 (критерии Q-263): верхние записи checkAttack/resolveAttack — null/чужие формы — RangeError;
// поведение среза (D-145) не меняется — отказы форм не задевают существующие сценарии
test("OW-UI-ATTACK-SLICE B-064/C-069: checkAttack/resolveAttack — null, массив, строка — RangeError", () => {
  for (const bad of [null, Object.assign([], { attacker: {}, weapon: { class: "basic" } }), "p", 7]) {
    assert.throws(() => checkAttack(bad), RangeError, `checkAttack ${String(typeof bad)} — RangeError`);
    assert.throws(() => resolveAttack(bad), RangeError, `resolveAttack ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => checkAttack({ attacker: null, weapon: { class: "basic" }, input: {} }), RangeError, "attacker null — RangeError");
  assert.throws(() => checkAttack({ attacker: {}, weapon: { class: "basic" }, defender: null, input: {} }), RangeError, "defender null — RangeError");
  assert.throws(() => checkAttack({ attacker: {}, weapon: { class: "basic" }, input: null }), RangeError, "input null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.deepEqual(checkAttack({ attacker: {}, defender: {}, weapon: { class: "melee", damage: { dice: { count: 1, sides: 10 } } }, input: { action: "standardAttack" } }), { ok: false, code: "NOT_ENGAGED" }, "корректный вход — прежнее поведение (не вовлечён)");
});
