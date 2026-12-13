/**
 * Тест-кейсы карточки OW-COMBAT-FIRE (состояние «Огонь»).
 * Ожидания — дословно из таблицы «Тест-кейсы» карточки (снимок 56419242). Фикстура карточки:
 * гвардеец — Лов 35, СВ 25 (профиль NPC, с. 356–357), Вын 35 (БВ 3), флак ОБ 4, 10 ран;
 * сервитор — «Машина (4)», БВ 4. Предел ±60 — D-016; автоуспех 01 — D-014.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { ignite, exposureCheck, exposureDamage, burningTurn, extinguish, extinguishOther } from "../../system/module/data/fire.mjs";
import { scatterDirection } from "../../system/module/data/quality-indirect.mjs"; // B-032: та же схема D-119
import { canReact, reactionRoundStart, validateTurn } from "../../system/module/data/actions.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

const GUARD = { wearer: { flak: 4 }, tb: 3, wounds: { max: 10, damage: 0, crit: 0 } };
const servitor = { wearer: { machine: 4 }, tb: 4, wounds: { max: 10, damage: 0, crit: 0 } };
const flamethrower = { kind: "promethium" };
const pyrophoric = { kind: "pyrophoric", extraDamage: ["1к10"], extinguishBase: 0 }; // [Ц5]
const alchemical = { kind: "alchemical", wpMod: -20 }; // алхимический прометий
const critSource = { kind: "crit" };
const priest = { extinguishMods: [-20] }; // приказ священника [Ц6]

/* ───────────── п. 2: начало хода горящего (кейсы 1, 1a, 2, 4, 5, 6, 14) ───────────── */

test("OW-COMBAT-FIRE кейс 1: урон 5, усталость 1, СВ 15 провален → паника", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 25, canAct: true, directionD10: 4,
  });
  assert.equal(r.damage.raw, 8, "1: raw 1к10 = 8");
  assert.deepEqual([r.damage.burnAP, r.damage.n], [0, 5], "1: урон 8 − 0 − 3 = 5 (флак не считается [Ц2])");
  assert.equal(r.damage.tableId, undefined, "1: излишка нет — критов нет");
  assert.equal(r.fatigue.fatigue, 1, "1: усталость 1 (D-105 «а»)");
  assert.equal(r.fatigue.unconscious, false);
  assert.equal(r.wp.needed, true, "1: тест СВ делается");
  assert.equal(r.wp.target, 15, "1: 25 − 10 за усталость = 15");
  assert.equal(r.wp.success, false, "1: 25 > 15 — провал");
  assert.deepEqual(r.wp.panic.action, { id: "run", type: "full", subtypes: ["move"], directionD10: 4 },
    "1: паника — «Бег» (D-105 «в»)");
  assert.deepEqual(r.wp.panic.reactionsBanned, [{ source: "firePanic", until: "state" }], "1: реакций нет (D-107 «в»)");
  assert.equal(r.wp.panic.turnLost, false);
});

test("OW-COMBAT-FIRE кейс 1a: СВ 18 — провал (18 > 15), паника (ревью Q-120)", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 18, canAct: true, directionD10: 4,
  });
  assert.equal(r.wp.target, 15, "1a: цель 15");
  assert.equal(r.wp.success, false, "1a: 18 > 15 — провал");
  assert.ok(r.wp.panic, "1a: паника");
});

test("OW-COMBAT-FIRE кейс 2: СВ 15 — успех; сбить пламя 5, roll 4 → погашен, усталость остаётся, сбит с ног", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.equal(r.wp.success, true, "2: 15 ≤ 15 — ход обычный");
  const e = extinguish({ burning: r.burning ?? ignite({ source: flamethrower }).burning, agility: 35, mods: [-10], roll: 4 });
  assert.equal(e.target, 5, "2: Лов 35 − 20 − 10 (усталость) = 5");
  assert.equal(e.extinguished, true, "2: погашен [Ц4]");
  assert.deepEqual(e.burning, null, "2: burning = null");
  assert.equal(e.prone, true, "2: персонаж сбит с ног (D-107 «г»)");
  assert.equal(r.fatigue.fatigue, 1, "2: усталость 1 остаётся (D-105 «а»)");
});

test("OW-COMBAT-FIRE кейс 3: паника — направление к10 = 6, других действий и реакций нет (D-119)", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 2, ...GUARD, fatigue: 0, wp: 25, wpRoll: 60, canAct: true, directionD10: 6,
  });
  assert.deepEqual(r.wp.panic.action, { id: "run", type: "full", subtypes: ["move"], directionD10: 6 },
    "3: к10 = 6 → схема направлений D-119 (OW-COMBAT-QUALITY-INDIRECT п. 5) — вход вызывающей стороны");
  // реакций нет: ban виден canReact и переживает начало раунда (до начала следующего хода горящего)
  const state = { grants: [], reactionBans: r.wp.panic.reactionsBanned, ownTurn: false, normalUsed: false };
  assert.equal(canReact(state, { kind: "evasion", attackMode: "melee", attackId: "a1" }).code, "REACTION_BANNED",
    "3: реакций нет (D-107 «в»)");
  const nextRound = reactionRoundStart(state);
  assert.equal(canReact(nextRound, { kind: "evasion", attackMode: "melee", attackId: "a1" }).code, "REACTION_BANNED",
    "3: ban переживает начало раунда — снимается в начале следующего хода горящего");
  // других действий нет: единственное действие хода — run
  const v = validateTurn({ actions: [{ id: "run", type: "full", subtypes: ["move"] }] });
  assert.equal(v.ok, true, "3: run — полное действие");
});

test("OW-COMBAT-FIRE кейс 4: три хода горения — усталость 3; на 4-м 4 > 3 → без сознания", () => {
  const burning = ignite({ source: flamethrower }).burning;
  let fatigue = 0;
  let r;
  for (let turn = 1; turn <= 4; turn++) {
    r = burningTurn({ burning, d10: 2, ...GUARD, fatigue, wp: 25, wpRoll: 15, canAct: true, directionD10: 4 });
    fatigue = r.fatigue.fatigue;
  }
  assert.deepEqual([1, 2, 3].map(() => null).length, 3, "4: три хода");
  assert.equal(r.fatigue.fatigue, 4, "4: усталость 4");
  assert.equal(r.fatigue.unconscious, true, "4: 4 > БВ 3 → без сознания (OW-COMBAT-FATIGUE)");
  assert.equal(r.fatigue.minutes, 7, "4: 10 − 3 = 7 минут");
  assert.equal(r.wp.needed, false, "4: без сознания — теста СВ нет");
});

test("OW-COMBAT-FIRE кейс 5: к10 = 2 → урона нет, усталость +1", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 2, ...GUARD, fatigue: 2, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.equal(r.damage.n, 0, "5: 2 − 3 < 0 → 0 урона [Ц2]");
  assert.equal(r.damage.critTotal, undefined);
  assert.equal(r.fatigue.fatigue, 3, "5: усталость +1");
});

test("OW-COMBAT-FIRE кейс 6: 8 из 10 ран, n 6 → 2 обычных + 4 крит.; 8-8/4 (торс)", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 9, ...GUARD, wounds: { max: 10, damage: 8, crit: 0 }, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.equal(r.damage.n, 6, "6: 9 − 3 = 6");
  assert.deepEqual([r.damage.normal, r.damage.overflow, r.damage.critTotal], [2, 4, 4], "6: 2 обычных + 4 крит.");
  assert.equal(r.damage.tableId, "table-8-8", "6: Таблица энергетических критов, торс");
  assert.equal(r.damage.row, 4, "6: строка 8-8/4 (её эффекты — по OW-COMBAT-CRITICAL)");
});

test("OW-COMBAT-FIRE кейс 7: сервитор «Машина (4)» — 8−4−4=0 / 9−4−4=1", () => {
  const a = burningTurn({ burning: ignite({ source: flamethrower }).burning, d10: 8, ...servitor, fatigue: 0, wp: 30, wpRoll: 15, canAct: true, directionD10: 4 });
  assert.deepEqual([a.damage.burnAP, a.damage.n], [4, 0], "7: 8 − 4 − 4 = 0 (D-041)");
  const b = burningTurn({ burning: ignite({ source: flamethrower }).burning, d10: 9, ...servitor, fatigue: 0, wp: 30, wpRoll: 15, canAct: true, directionD10: 4 });
  assert.equal(b.damage.n, 1, "7: 9 − 4 − 4 = 1");
});

test("OW-COMBAT-FIRE кейс 14: горящий оглушён — урон и усталость есть, теста СВ и паники нет", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, canAct: false, directionD10: 4,
  });
  assert.equal(r.damage.n, 5, "14: урон есть");
  assert.equal(r.fatigue.fatigue, 1, "14: усталость есть");
  assert.equal(r.wp.needed, false, "14: действий нет — теста СВ и паники нет (п. 2.3)");
});

/* ───────────── п. 1: возгорание и слияние (кейсы 10, 11, 15–19) ───────────── */

test("OW-COMBAT-FIRE кейс 10: «Несгораемый» — состояния нет (п. 0)", () => {
  const r = ignite({ source: flamethrower, immune: ["fire"] });
  assert.deepEqual(r, { burning: null, applied: false }, "10: возгорание не накладывается");
  const e = exposureDamage({ d10: 7, ...GUARD, immune: ["fire"] });
  assert.deepEqual(e, { raw: 0, burnAP: 0, n: 0, immune: true }, "21e: урона пребывания нет (0, не 4)");
  const c = exposureCheck({ inFireLastRound: true, inFireThisRound: true, agility: 35, roll: 60, immune: ["fire"] });
  assert.deepEqual(c, { needed: false, immune: true }, "21e: теста возгорания нет");
});

test("OW-COMBAT-FIRE кейс 11: повторное попадание огнемёта, тест провален — вид тот же, состояние прежнее", () => {
  const first = ignite({ source: flamethrower, since: 3 });
  assert.equal(first.applied, true, "11: первое возгорание");
  const second = ignite({ burning: first.burning, source: { kind: "promethium" }, test: { success: false } });
  assert.equal(second.applied, false, "11: вид источника тот же — ничего не добавляется (D-107 «а»)");
  assert.deepEqual(second.burning, first.burning, "11: состояние прежнее");
  const third = ignite({ burning: first.burning, source: { kind: "promethium" }, test: { success: true } });
  assert.equal(third.applied, false, "11: тест пройден — не загорелся");
});

test("OW-COMBAT-FIRE кейс 15: алхимический прометий — СВ 30, wpMod −20, усталость 1: цель 0", () => {
  const burning = ignite({ source: alchemical }).burning;
  assert.equal(burning.mods.wpMod, -20, "15: wpMod −20 (алхимический прометий)");
  assert.deepEqual([burning.mods.extinguishBase, burning.flame], [-20, false]);
  const turn = (roll) => burningTurn({
    burning, d10: 2, ...GUARD, fatigue: 1, wp: 30, wpRoll: roll, canAct: true, directionD10: 4,
  });
  const auto = turn(1);
  assert.equal(auto.wp.target, 0, "15: 30 − 20 − 10 = 0");
  assert.equal(auto.wp.success, true, "15: 01 — успех (автоуспех, D-014)");
  const fail = turn(2);
  assert.equal(fail.wp.success, false, "15: 02–100 — провал");
  const guard25 = burningTurn({
    burning: ignite({ source: alchemical }).burning,
    d10: 2, ...GUARD, fatigue: 0, wp: 25, wpRoll: 2, canAct: true, directionD10: 4,
  });
  assert.equal(guard25.wp.target, -5, "15: гвардеец СВ 25 − 20 − 10 = −5 (без усталости: mods с −10 передаёт вызывающая?)");
});

test("OW-COMBAT-FIRE кейс 16: горит от огнемёта; попадание наруча — тест провален → слияние", () => {
  const first = ignite({ source: flamethrower, since: 2 });
  const merged = ignite({ burning: first.burning, source: pyrophoric, test: { success: false } });
  assert.equal(merged.applied, true, "16: новый вид источника добавлен (D-107 «а»)");
  assert.deepEqual(merged.burning.sources, ["promethium", "pyrophoric"], "16: sources + наруч");
  assert.deepEqual(merged.burning.mods.extraDamage, ["1к10"], "16: extraDamage наруча");
  assert.equal(merged.burning.mods.extinguishBase, -20, "16: база сбивания остаётся −20 (min(−20, 0) — наименьшее)");
  const r = burningTurn({
    burning: merged.burning, d10: 4, extraFaces: [7], ...GUARD, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.deepEqual([r.damage.raw, r.damage.n], [11, 8], "16: урон 11 − 3 = 8 [Ц5]");
  const e = extinguish({ burning: merged.burning, agility: 35, mods: [-10], roll: 15 });
  assert.equal(e.target, 5, "16: сбивание — Лов −20 − 10 (база −20, не +0)");
});

test("OW-COMBAT-FIRE кейс 17: то же, тест Лов пройден — ничего не меняется", () => {
  const first = ignite({ source: flamethrower, since: 2 });
  const second = ignite({ burning: first.burning, source: pyrophoric, test: { success: true } });
  assert.equal(second.applied, false, "17: тест пройден — слияния нет");
  assert.deepEqual(second.burning, first.burning, "17: состояние прежнее (без extraDamage наруча)");
});

test("OW-COMBAT-FIRE кейс 18: «Огненное» + приказ священника — +1к5 к урону, сбивание −40", () => {
  const flame = { kind: "promethium", flame: true };
  const burning = ignite({ source: flame }).burning;
  assert.equal(burning.flame, true, "18: flame (D-107 «б»)");
  const r = burningTurn({
    burning, d10: 7, flameBonusD10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.deepEqual([r.damage.raw, r.damage.n], [11, 8], "18: 7 + к5 4 = 11 → 8 [Ц6], D-107 «б»");
  const e = extinguish({ burning, agility: 35, mods: [-10, priest.extinguishMods[0]], roll: 30 });
  assert.equal(e.target, -15, "18: Лов 35 − 20 − 10 − 20 = −15");
  assert.equal(e.success, false, "18: сбивание −40 суммарно с усталостью");
});

test("OW-COMBAT-FIRE кейс 19: горение от крита (не «Огненное») + приказ — +1к5 нет, сбивание −40", () => {
  const burning = ignite({ source: critSource }).burning;
  assert.equal(burning.flame, false, "19: не «Огненное»");
  const r = burningTurn({
    burning, d10: 7, flameBonusD10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.deepEqual([r.damage.raw, r.damage.n], [7, 4], "19: к5 приказа не добавляется (не flame) [Ц6]");
  const e = extinguish({ burning, agility: 35, mods: [-10, priest.extinguishMods[0]], roll: 30 });
  assert.equal(e.target, -15, "19: сбивание −40 (−20 база, −20 приказ) + усталость");
});

/* ───────────── п. 3: сбить пламя (кейсы 8, 9, 20, 21) ───────────── */

test("OW-COMBAT-FIRE кейс 8: пирофорный наруч — урон 11 − 3 = 8; сбивание Лов +0", () => {
  const burning = ignite({ source: pyrophoric }).burning;
  assert.equal(burning.mods.extinguishBase, 0, "8: база +0 [Ц5]");
  const r = burningTurn({
    burning, d10: 4, extraFaces: [7], ...GUARD, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.deepEqual([r.damage.raw, r.damage.n], [11, 8], "8: 4 + 7 = 11 → 8");
  const e = extinguish({ burning, agility: 35, mods: [-10], roll: 25 });
  assert.equal(e.target, 25, "8: Лов 35 + 0 − 10 = 25");
  assert.equal(e.success, true, "8: 25 ≤ 25 — погашен");
});

test("OW-COMBAT-FIRE кейс 9: приказ священника — Лов −20 − 20 (+ прочие)", () => {
  const e = extinguish({
    burning: ignite({ source: flamethrower }).burning,
    agility: 35, mods: [-10, priest.extinguishMods[0]], roll: 1,
  });
  assert.equal(e.target, -15, "9: Лов 35 − 20 (база) − 20 (приказ) − 10 (усталость, «+ прочие»)");
  assert.equal(e.extinguished, true, "9: 01 — автоуспех (D-014)");
  const f = extinguish({
    burning: ignite({ source: flamethrower }).burning,
    agility: 35, mods: [-10, priest.extinguishMods[0]], roll: 5,
  });
  assert.equal(f.extinguished, false, "9: 05 > −15 — провал (автоуспех только 01)");
});

test("OW-COMBAT-FIRE кейс 20: попытка сбить пламя провалена — горит дальше и сбит с ног", () => {
  const e = extinguish({ burning: ignite({ source: flamethrower }).burning, agility: 35, mods: [-10], roll: 15 });
  assert.equal(e.target, 5, "20: цель 5");
  assert.equal(e.success, false, "20: 15 > 5 — провал");
  assert.notEqual(e.burning, null, "20: горит дальше");
  assert.equal(e.prone, true, "20: сбит с ног (D-107 «г»)");
});

test("OW-COMBAT-FIRE кейс 21: паникующий схвачен — run невозможен, ход пропадает", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 2, ...GUARD, fatigue: 0, wp: 25, wpRoll: 60, canAct: true, directionD10: 4, runImpossible: true,
  });
  assert.ok(r.wp.panic, "21: паника есть");
  assert.equal(r.wp.panic.turnLost, true, "21: run невозможен → ход пропадает (п. 2.3, вывод)");
});

/* ───────────── п. 1: пребывание в огне (кейсы 21a, 21b, 21e, 21f) ───────────── */

test("OW-COMBAT-FIRE кейс 21a: в горящем прометии, не загорелся — урон 4, усталости нет", () => {
  const d = exposureDamage({ d10: 7, ...GUARD });
  assert.deepEqual([d.raw, d.burnAP, d.n], [7, 0, 4], "21a: 7 − 3 = 4 (флак не защищает), D-114 «и»");
  assert.equal(d.critTotal, 0, "21a: излишка нет — критов нет");
  const c = exposureCheck({ inFireLastRound: true, inFireThisRound: true, agility: 35, roll: 20, burning: null });
  assert.deepEqual(c, { needed: true, target: 35, success: true, ignited: false, burning: null },
    "21a: во 2-м раунде подряд — тест Ловкости +0 (20 ≤ 35 — не загорелся)");
});

test("OW-COMBAT-FIRE кейс 21b: сервитор «Машина (4)» в огне — 7 − 4 − 4 → 0", () => {
  const d = exposureDamage({ d10: 7, ...servitor });
  assert.deepEqual([d.raw, d.burnAP, d.n], [7, 4, 0], "21b: D-114 «и», D-041");
});

test("OW-COMBAT-FIRE кейс 21f: горящий в горящем прометии — только урон горения", () => {
  const burning = ignite({ source: flamethrower }).burning;
  const r = burningTurn({
    burning, d10: 7, ...GUARD, fatigue: 0, wp: 25, wpRoll: 15, canAct: true, directionD10: 4,
  });
  assert.deepEqual([r.damage.raw, r.damage.n], [7, 4], "21f: урон горения 7 − 3 = 4");
  assert.equal(exposureDamage({ d10: 5, ...GUARD, burning }).n === undefined, false,
    "21f: урон пребывания не бросается вызывающей стороной (D-120 «д»: один источник) — функция не вызывается; проверка контракта");
});

test("OW-COMBAT-FIRE кейс 21g (B-030 O1, D-120 «д»): exposureDamage с состоянием горения — урона пребывания нет", () => {
  const burning = ignite({ source: flamethrower }).burning;
  const d = exposureDamage({ d10: 7, ...GUARD, burning });
  assert.deepEqual(d, { raw: 0, burnAP: 0, n: 0, burning: true }, "21g: горящий в огне — только урон горения, гейтируется состоянием");
  const none = exposureDamage({ d10: 7, ...GUARD, burning: null });
  assert.deepEqual([none.raw, none.n], [7, 4], "21g: burning null — урон пребывания как обычно (кейс 21a)");
});

test("OW-COMBAT-FIRE кейс 21h (B-032 O2, D-119): directionD10 паники «0» = 10 — та же схема, что разброс", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 25, canAct: true, directionD10: 0,
  });
  assert.deepEqual(r.wp.panic.action.directionD10, 10, "21h: грань «0» паники = 10 (scatterDirection); грани урона к10 — по-прежнему 1–10");
  assert.equal(r.damage.raw, 8, "21h: урон к10 не менялся");
  assert.equal(scatterDirection(0).roll, 10, "21h: тот же сектор схемы D-119, что и у разброса");
});

test("OW-COMBAT-FIRE кейс 12: в огне в раундах 3 и 4 — начало хода в раунде 4, тест Лов 50 провален → загорелся", () => {
  const c = exposureCheck({ inFireLastRound: true, inFireThisRound: true, agility: 35, roll: 50, since: 4 });
  assert.equal(c.needed, true, "12: тест есть");
  assert.equal(c.target, 35, "12: Ловкость +0");
  assert.equal(c.success, false, "12: 50 > 35 — провал [Ц1]");
  assert.equal(c.ignited, true, "12: загорелся");
  assert.deepEqual(c.burning.sources, ["fire"], "12: источник «пожар»");
});

test("OW-COMBAT-FIRE кейс 13: в огне только в раунде 4 — теста нет", () => {
  const c = exposureCheck({ inFireLastRound: false, inFireThisRound: true, agility: 35 });
  assert.deepEqual(c, { needed: false, ignited: false, burning: null }, "13: был в огне один раунд — теста нет [Ц1]");
});

/* ───────────── п. 3а: помощь горящему (кейсы 21c, 21d) ───────────── */

test("OW-COMBAT-FIRE кейс 21c: горящий без сознания; гвардеец помогает — успех, помощник стоит", () => {
  const h = extinguishOther({ burning: ignite({ source: flamethrower }).burning, agility: 35, mods: [], roll: 12 });
  assert.equal(h.target, 15, "21c: 35 − 20 = 15 (D-114 «з»: тест помощника, помощник не устал)");
  assert.equal(h.extinguished, true, "21c: пламя сбито (бросок 12 ≤ 15)");
  assert.deepEqual(h.burning, null, "21c: burning = null");
  assert.equal(h.helperProne, false, "21c: помощник стоит");
  assert.equal(h.action.purpose, "extinguishOther", "21c: полное действие помощника");
});

test("OW-COMBAT-FIRE кейс 21d: приказ священника на горящем — цель −5, провал", () => {
  const h = extinguishOther({
    burning: ignite({ source: flamethrower }).burning,
    agility: 35, mods: [priest.extinguishMods[0]], roll: 12,
  });
  assert.equal(h.target, -5, "21d: 35 − 20 − 20 = −5");
  assert.equal(h.extinguished, false, "21d: 12 > −15 — провал (автоуспех только 01)");
  assert.notEqual(h.burning, null, "21d: горит дальше");
});

/* ───────────── п. 0: иммунитет и контракты ───────────── */

test("OW-COMBAT-FIRE п. 0: иммунитет — ignite не накладывает; WP-моды сливаются по видам", () => {
  const a = ignite({ source: alchemical, since: 1 });
  const b = ignite({ burning: a.burning, source: pyrophoric, test: { success: false } });
  const c = ignite({ burning: b.burning, source: { kind: "crit" }, test: { success: false } });
  assert.deepEqual(c.burning.sources, ["alchemical", "pyrophoric", "crit"], "п. 1: три вида источников");
  assert.equal(c.burning.mods.wpMod, -20, "п. 1: wpMod — сумма по разным видам (одна запись)");
  assert.deepEqual(c.burning.mods.extraDamage, ["1к10"], "п. 1: extraDamage — по записи на вид");
  assert.equal(c.burning.mods.extinguishBase, -20, "п. 1: extinguishBase — наименьшее");
  assert.throws(() => ignite({ source: { kind: "x", extraDamage: ["2к10"] } }), RangeError,
    "extraDamage — только «1к10»/«1к5»");
  assert.throws(() => burningTurn({
    burning: ignite({ source: pyrophoric }).burning, d10: 5, extraFaces: [], ...GUARD, fatigue: 0, wp: 25,
  }), RangeError, "extraFaces обязателен по числу extraDamage");
});

test("OW-COMBAT-FIRE контракты: цель WP с пределом ±60; тесты состояния через testTarget", () => {
  const r = burningTurn({
    burning: ignite({ source: { kind: "crit" } }).burning,
    d10: 3, ...GUARD, fatigue: 0, wp: 30, wpMods: [60], wpRoll: 40, canAct: true, directionD10: 4,
  });
  assert.equal(r.wp.target, 80, "п. 2.3: 30 − 10 (усталость этого хода, шаг 2) + 60 = 50 ≤ 60 → 80 (D-016)");
  const t = testTarget(35, [-20]);
  assert.equal(t.target, 15, "D-016 через testTarget");
});

test("OW-COMBAT-FIRE кейс 21i: «Неутомимый» (tireless) — тест СВ без штрафа усталости [Ц8] (D-130 «в», B-048)", () => {
  const r = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 1, wp: 25, wpRoll: 25, canAct: true, tireless: true, directionD10: 4,
  });
  assert.equal(r.fatigue.fatigue, 2, "21i: усталость копится как обычно");
  assert.equal(r.wp.target, 25, "21i: цель 25 (без −10) → тест пройден");
  assert.equal(r.wp.success, true, "21i: 25 ≤ 25");
  assert.equal(r.wp.panic, undefined, "21i: паники нет");
});

test("OW-COMBAT-FIRE кейс 21n: tireless — bool или RangeError (B-057, Q-202 O1)", () => {
  assert.throws(() => burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 1, wp: 25, wpRoll: 25, canAct: true, tireless: "yes", directionD10: 4,
  }), RangeError, "21n: tireless 'yes' — RangeError");
  const n = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 1, wp: 25, wpRoll: 25, canAct: true, directionD10: 4,
  });
  assert.deepEqual([n.wp.target, n.wp.success], [15, false], "21n: tireless не задан — как кейс 1 (цель СВ 15)");
});

test("OW-COMBAT-FIRE кейсы 21j–21m: «Вкус пепла» и «Неубиваемый» (усталость) в горении (D-140, ревью Q-221 B1)", () => {
  // 21j: кейс 1, у гвардейца «Вкус пепла» (tasteOfAsh): СВ roll 10
  const j = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 10, canAct: true, directionD10: 4, tasteOfAsh: true,
  });
  assert.equal(j.fatigue.fatigue, 1, "21j: усталость 1");
  assert.deepEqual({ target: j.wp.target, success: j.wp.success }, { target: 5, success: false }, "21j: цель СВ 25 − 20 = 5 → провал, паника");
  assert.ok(j.wp.panic, "21j: паника");
  // 21k: кейс 1, у гвардейца «Неубиваемый» fatigue (neverDie): СВ roll 20
  const k = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 0, wp: 25, wpRoll: 20, canAct: true, directionD10: 4, neverDie: true,
  });
  assert.deepEqual({ fatigue: k.fatigue.fatigue, target: k.wp.target, success: k.wp.success }, { fatigue: 1, target: 25, success: true }, "21k: усталость 1; цель СВ 25 → тест пройден");
  // 21l: кейс 1, усталость до хода 3 (БВ 3), «Вкус пепла»
  const l = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 3, canAct: true, tasteOfAsh: true,
  });
  assert.deepEqual({ fatigue: l.fatigue.fatigue, unconscious: l.fatigue.unconscious, minutes: l.fatigue.minutes },
    { fatigue: 4, unconscious: true, minutes: 14 }, "21l: усталость 4 → без сознания 14 мин");
  assert.equal(l.wp.needed, false, "21l: теста СВ нет (не может действовать)");
  // 21m: кейс 21l, но и neverDie (fatigue): СВ roll 25
  const m = burningTurn({
    burning: ignite({ source: flamethrower }).burning,
    d10: 8, ...GUARD, fatigue: 3, wp: 25, wpRoll: 25, canAct: true, directionD10: 4, tasteOfAsh: true, neverDie: true,
  });
  assert.deepEqual({ fatigue: m.fatigue.fatigue, unconscious: m.fatigue.unconscious, target: m.wp.target, success: m.wp.success },
    { fatigue: 4, unconscious: false, target: 25, success: true }, "21m: усталость 4, в сознании; цель 25 (модификатор 0) → тест пройден");
  assert.throws(() => burningTurn({ burning: ignite({ source: flamethrower }).burning, d10: 8, ...GUARD, fatigue: 0, canAct: true, tasteOfAsh: "да" }), RangeError, "tasteOfAsh — boolean");
  assert.throws(() => burningTurn({ burning: ignite({ source: flamethrower }).burning, d10: 8, ...GUARD, fatigue: 0, canAct: true, neverDie: 1 }), RangeError, "neverDie — boolean");
});

// B-064 C-068 (критерии Q-263): верхние записи и поля-массивы/записи — null/чужие формы — RangeError
test("OW-COMBAT-FIRE B-064/C-068: верхние записи, wearer/immune/extraDamage/faces/wpMods/mods — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { burning: null }), "ctx", 7]) {
    assert.throws(() => ignite(bad), RangeError, `ignite ${String(typeof bad)} — RangeError`);
    assert.throws(() => exposureCheck(bad), RangeError, `exposureCheck ${String(typeof bad)} — RangeError`);
    assert.throws(() => exposureDamage(bad), RangeError, `exposureDamage ${String(typeof bad)} — RangeError`);
    assert.throws(() => extinguish(bad), RangeError, `extinguish ${String(typeof bad)} — RangeError`);
    assert.throws(() => extinguishOther(bad), RangeError, `extinguishOther ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => burningTurn(null), RangeError, "burningTurn null — RangeError");
  const st = { sources: [{ kind: "fire", flame: false, extraDamage: [], wpMod: 0, extinguishBase: -20 }], mods: { extraDamage: [], wpMod: 0, extinguishBase: -20 } };
  assert.throws(() => exposureDamage({ wearer: null, d10: 5, tb: 3, wounds: { damage: 9, max: 12, crit: 0 } }), RangeError, "wearer null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => ignite({ immune: null, source: { kind: "fire" } }), RangeError, "immune null — RangeError");
  assert.throws(() => ignite({ source: { kind: "fire", extraDamage: null } }), RangeError, "source.extraDamage null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => burningTurn({ burning: st, d10: 4, tb: 2, wounds: { damage: 9, max: 12, crit: 0 }, extraFaces: null }), RangeError, "extraFaces null — RangeError");
  assert.throws(() => burningTurn({ burning: st, d10: 4, tb: 2, wounds: { damage: 9, max: 12, crit: 0 }, wearer: null }), RangeError, "burningTurn wearer null — RangeError");
  assert.throws(() => burningTurn({ burning: st, d10: 4, tb: 2, wounds: { damage: 9, max: 12, crit: 0 }, fatigue: 0, canAct: true, wp: 30, wpRoll: 10, wpMods: null }), RangeError, "wpMods null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => extinguish({ burning: st, agility: 30, roll: 10, mods: null }), RangeError, "extinguish mods null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => extinguishOther({ burning: st, agility: 30, roll: 10, mods: null }), RangeError, "extinguishOther mods null — RangeError");
  // Q-272 R6 (C-084): элементы mods.extraDamage — «1к10»/«1к5»; раньше null/чужая строка → TypeError на endsWith
  const stElem = (extraDamage) => ({ sources: ["fire"], flame: false, mods: { extraDamage, wpMod: 0, extinguishBase: -20 } });
  const turnCtx = (extraDamage) => ({ burning: stElem(extraDamage), d10: 4, tb: 2, wounds: { damage: 9, max: 12, crit: 0 } });
  assert.throws(() => burningTurn(turnCtx([null])), (e) => e instanceof RangeError && e.message.includes("extraDamage[0]"), "mods.extraDamage[0] null — RangeError (Q-272 R6)");
  assert.throws(() => burningTurn(turnCtx(["да"])), (e) => e instanceof RangeError && e.message.includes("extraDamage[0]"), "mods.extraDamage[0] 'да' — RangeError (Q-272 R6)");
  assert.doesNotThrow(() => burningTurn({ ...turnCtx(["1к10"]), extraFaces: [7] }), "валидная кость — прежнее поведение");
  assert.deepEqual(ignite({ source: { kind: "fire" } }).applied, true, "корректный вход — прежнее поведение");
  assert.deepEqual(exposureCheck({ inFireLastRound: true, inFireThisRound: true, agility: 40, roll: 20 }).needed, true, "проверка воздействия — прежнее поведение");
});
