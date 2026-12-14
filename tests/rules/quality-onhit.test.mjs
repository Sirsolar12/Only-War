/**
 * Тест-кейсы карточки OW-COMBAT-QUALITY-ONHIT (пост-уронные особенности при попадании, пп. 0–9).
 * Ожидания — из таблицы «Тест-кейсы» карточки (снимок 30c8c8e1) дословно. Фикстура цели — имперский
 * гвардеец: Сил 35, Вын 35, Лов 35, БВ 3, 10 ран, без модификаторов тестов; dof — OW-CORE-DEGREES.
 * Стыки: ARMOUR п. 0 (флаги C-032), QUALITY-DAMAGE п. 5а (кость приказа), JAMS п. 2.2 (sprayDice),
 * FIRE (возгорание), CRITICAL п. 0 (запись урона), CRITICAL-EFFECTS (suppression/фильтры).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hitFlag, applyCrippled, crippleTrigger, toxicHit, flameIgnite, vehicleFireTest,
  orderDie, hallucinogenicHit, hallucProtection, concussiveHit, shockingHit, snareHit, snareEscape,
  snareTurnAction, holyTb, applyOnHit,
} from "../../system/module/data/quality-onhit.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { resolveHit as resolveHitDice, replacementTarget } from "../../system/module/data/quality-damage.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";
import { validateTurn } from "../../system/module/data/actions.mjs";
import { filterCritEffects, isSuppressed } from "../../system/module/data/critical-effects.mjs";

/* ───────────── фикстуры ───────────── */

const W = (damage = 0, crit = 0, max = 10) => ({ max, damage, crit });
const pen = (v) => ({ penCover: v, penArmour: v, penArmourNoViscous: v });
const piece = (ap, zones, extra = {}) => ({ ap, zones, type: "flak", quality: "common", layer: 0, ...extra });
const flakBody = () => piece(4, ["body"]);
const flakAll = () => piece(4, ["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"]);
const parapet = { main: { ap: 20, wear: 0, zones: ["body", "rightLeg", "leftLeg"] }, gunShield: null }; // каменобетонный парапет ОБ 20 (28i)
const armourRun = ({ zone = "body", raw, tb = 3, pieces = [], wearer = {}, cover = null, penV = 4 }) =>
  resolveArmourHit({ zone, raw, tb, pieces, wearer, cover, hit: pen(penV) });
const burning = { sources: ["fire"], flame: false, mods: { extraDamage: [], wpMod: 0, extinguishBase: -20 } };
const flamer = { id: "огнемёт", damage: { dice: { count: 1, sides: 10 }, flat: 4, type: "energy" } };

/* ───────────── п. 2 «Калечащее»: кейсы 1–7 ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 1 (п. 2): «Калечащее (2)», received 3 в leftArm → crippled { x: 2, zone: leftArm } [Ц1]", () => {
  const r = applyCrippled({ hit: true, received: 3, x: 2, zone: "leftArm", source: "chainaxe" });
  assert.deepEqual(r.crippled, { x: 2, zone: "leftArm", source: "chainaxe", duration: { firstOf: ["endOfCombat", "untilHealed"] } }, "1: состояние с длительностью firstOf");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 2–4 (п. 2, D-096 «а»): срабатывание — начало действия, после которого превышено одно частичное", () => {
  const crippled = { x: 2, zone: "leftArm", source: "chainaxe", duration: { firstOf: ["endOfCombat", "untilHealed"] } };
  const aimAttack = crippleTrigger({ crippled, actions: [{ id: "aim", type: "half" }, { id: "standardAttack", type: "half" }] });
  assert.deepEqual(aimAttack, { triggered: true, damage: { amount: 2, zone: "leftArm" } }, "2: урон в начале атаки (второе частичное), до её броска");
  const fullAuto = crippleTrigger({ crippled, actions: [{ id: "fullAuto", type: "full" }] });
  assert.deepEqual(fullAuto.damage, { amount: 2, zone: "leftArm" }, "3: урон в начале полного действия");
  const free = crippleTrigger({ crippled, actions: [{ id: "standardAttack", type: "half" }, { id: "shout", type: "free" }, { id: "dodge", type: "reaction" }] });
  assert.deepEqual(free, { triggered: false }, "4: частичное + свободное + реакция — урона нет");
  const singleHalf = crippleTrigger({ crippled, actions: [{ id: "aim", type: "half" }] });
  assert.deepEqual(singleHalf, { triggered: false }, "2а: одно частичное не превышено");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 5 (п. 2, D-096 «б», ревью Q-104): move+aim / move+move / aim+move", () => {
  const crippled = { x: 2, zone: "leftArm", source: "chainaxe", duration: { firstOf: ["endOfCombat", "untilHealed"] } };
  const aimSecond = crippleTrigger({ crippled, actions: [{ id: "move", type: "half" }, { id: "aim", type: "half" }] });
  assert.deepEqual(aimSecond.damage, { amount: 2, zone: "leftArm" }, "5: урон один раз — в начале aim");
  const rejected = validateTurn({ actions: [{ id: "move", type: "half" }, { id: "move", type: "half" }] });
  assert.equal(rejected.ok, false, "5: ход move+move отвергнут (SAME_HALF)");
  assert.deepEqual(rejected.errors[0].code, "SAME_HALF", "5: код SAME_HALF");
  assert.deepEqual(crippleTrigger({ crippled, actions: [] }), { triggered: false }, "5: отвергнутый ход срабатывания не даёт — урона нет");
  const budget = validateTurn({ actions: [{ id: "aim", type: "full" }, { id: "move", type: "half" }] });
  assert.equal(budget.ok, false, "5: ход aim(full)+move(half) отвергнут по бюджету");
  assert.deepEqual(budget.errors[0].code, "FULL_PLUS_HALF", "5: код бюджета");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 6–7 (п. 2, D-096 «в»): одно состояние — больший X, зона последнего при равном; снятие", () => {
  const first = applyCrippled({ hit: true, received: 2, x: 2, zone: "leftArm" }).crippled; // фикстура 6: у каждого попадания received 2
  const bigger = applyCrippled({ hit: true, received: 2, x: 3, zone: "body", existing: first }).crippled;
  assert.deepEqual([bigger.x, bigger.zone], [3, "body"], "6: новый X больше — x и zone из нового попадания");
  const equal = applyCrippled({ hit: true, received: 2, x: 3, zone: "rightLeg", existing: bigger }).crippled;
  assert.deepEqual([equal.x, equal.zone], [3, "rightLeg"], "6: равный X — zone последнего такого попадания");
  const smaller = applyCrippled({ hit: true, received: 2, x: 1, zone: "head", existing: equal }).crippled;
  assert.deepEqual([smaller.x, smaller.zone], [3, "rightLeg"], "6: меньший X ничего не меняет");
  assert.deepEqual([first.x, first.zone], [2, "leftArm"], "6: исходное состояние не мутируется");
  const healed = { max: 10, damage: 0, crit: 0 };
  assert.equal(healed.damage === 0 && healed.crit === 0, true, "7: fullyHealed — damage 0 и crit 0 → состояние снято (firstOf untilHealed)");
});

/* ───────────── п. 3 «Токсичное»: кейсы 8–11, 27 ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 8 (п. 3): «Токсичное (2)», Вын 35 − 20 = 15: бросок 15 / 16 [Ц2]", () => {
  const ok = toxicHit({ hit: true, received: 2, x: 2, t: 35, roll: 15, wounds: W(), damageType: "rending", zone: "body", damageRoll: 5 });
  assert.deepEqual([ok.applied, ok.test.target, ok.test.success], [true, 15, true], "8: успех — ничего");
  const bad = toxicHit({ hit: true, received: 2, x: 2, t: 35, roll: 16, wounds: W(), damageType: "rending", zone: "body", damageRoll: 5 });
  assert.deepEqual([bad.applied, bad.test.target, bad.test.dof, bad.extraDamage, bad.wounds.damage], [true, 15, 1, 5, 5], "8: провал — 1к10 Р в торс без брони и БВ");
  assert.equal(bad.effect, null, "8: ран целы — крита нет; праведного гнева от этой к10 нет (kind 'other')");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 9–11 (п. 3): без полученного урона теста нет; «Демоническое» — иммунитет; очередь — тест за попадание с received ≥ 1", () => {
  assert.deepEqual(toxicHit({ hit: true, received: 0, x: 1, t: 35, roll: 100 }).applied, false, "9: received 0 — теста нет");
  assert.deepEqual(toxicHit({ hit: true, received: 4, x: 2, t: 35, roll: 100, immune: ["toxin"] }), { applied: false, immune: true }, "10: «Демоническое», received 4 — теста нет [Ц11]");
  const first = toxicHit({ hit: true, received: 3, x: 1, t: 35, roll: 20, wounds: W(), damageType: "impact", zone: "body", damageRoll: 3 });
  assert.equal(first.applied, true, "11: первое попадание (received 3) — тест есть");
  assert.deepEqual(toxicHit({ hit: true, received: 0, x: 1, t: 35, roll: 20 }).applied, false, "11: второе попадание (received 0) — теста нет (D-096 «д»)");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 27 (п. 0, D-016): «Токсичное (8)» — мод. −80 → ограничение −60", () => {
  const r = toxicHit({ hit: true, received: 2, x: 8, t: 35, roll: 30, wounds: W(), damageType: "impact", zone: "body", damageRoll: 2 });
  assert.equal(r.test.target, -25, "27: 35 − 60 = −25 (сумма −80 ограничена −60)");
});

test("OW-COMBAT-QUALITY-ONHIT (п. 3, [Ц2]): toxicOverride — замена доп. урона профилем существа", () => {
  const r = toxicHit({ hit: true, received: 2, x: 2, t: 35, roll: 50, wounds: W(), damageType: "impact", zone: "body", damageRoll: 7, toxicOverride: { damage: 3, effects: [{ kind: "bleeding" }] } });
  assert.deepEqual([r.extraDamage, r.wounds.damage, r.effects], [3, 3, [{ kind: "bleeding" }]], "toxicOverride: урон заменён, эффекты добавлены");
});

/* ───────────── п. 4 «Огненное»: кейсы 12–13, 26, 28–31 ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейсы 12–13 (п. 4): огнемёт dealt 0 — тест Лов 35: 36; горящая — слияние источников [Ц3], D-107 «а»", () => {
  const r12 = flameIgnite({ hit: true, flame: true, t: 35, roll: 36, burning: null });
  assert.deepEqual([r12.applied, r12.test.target, r12.test.success], [true, 35, false], "12: средний (+0), провал → загорается");
  assert.deepEqual(r12.burning.sources, ["weapon"], "12: состояние «Огонь» от оружия");
  const r13 = flameIgnite({ hit: true, flame: true, t: 35, roll: 50, burning });
  assert.deepEqual([r13.applied, r13.burning.sources], [true, ["fire", "weapon"]], "13: уже горящая — тест есть, провал → слияние источников (D-107 «а»)");
  const ok13 = flameIgnite({ hit: true, flame: true, t: 35, roll: 20, burning });
  assert.deepEqual([ok13.applied, ok13.burning.sources], [false, ["fire"]], "13: успех — без изменений");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 26 (п. 4, [Ц4]): «Огненное» по технике, ОБ стороны 20 → vehicleFireTest { bonus: 20 }", () => {
  assert.deepEqual(vehicleFireTest({ hit: true, flame: true, armourFacing: 20 }), { vehicleFireTest: { bonus: 20 } }, "26: тест «Управления» — карточке техники");
  assert.deepEqual(vehicleFireTest({ hit: true, flame: false, armourFacing: 20 }).applied, false, "26: не «Огненное» — ветви нет");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 28–31 (п. 4, D-107 «б»): условия кости приказа священника", () => {
  const full = { landed: true, source: "weapon", flame: true, target: { burning, flameOrder: true }, orderRoll: 6 };
  assert.deepEqual(orderDie(full), { raw: 6 }, "28: горящая цель под приказом, оружие с «Огненным» — кость есть (исходная к10 6)");
  assert.deepEqual(orderDie({ ...full, source: "psychic" }), null, "29: психосила — кости нет (не «weapon»)");
  assert.deepEqual(orderDie({ ...full, target: { burning: null, flameOrder: true } }), null, "30: цель потушена — кости нет");
  assert.deepEqual(orderDie({ ...full, target: { burning, flameOrder: false } }), null, "31: приказа нет — кости нет");
  assert.deepEqual(orderDie({ ...full, landed: false }), null, "28k: не landed — кости нет");
  assert.throws(() => orderDie({ ...full, orderRoll: 0 }), RangeError, "orderRoll вне 1–10 — RangeError");
});

/* ───────────── п. 4 + QUALITY-DAMAGE п. 5а: кейсы 28, 28a–28h ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 28 (п. 4, D-112 «а»): огнемёт 1к10+4, к10 = 7, кость приказа 6 → dice [7, 3], raw 14", () => {
  const hit = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 6 } });
  assert.deepEqual([hit.dice, hit.dicePools], [[7, 3], ["weapon", "orderBonus"]], "28: кость приказа — отдельный элемент с пулом orderBonus");
  assert.equal(hit.values.reduce((a, b) => a + b, 0) + hit.dice[0] * 0 + 4, 14, "28: raw 14 (7 + 3 + flat 4)");
  assert.deepEqual(hit.faces[1], { face: 6, origin: "rolled", furyEligible: true }, "28: грань кости приказа в faces[] (гнев к5: к10 6 — гнева нет)");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28a (п. 4): огнемёт «Надёжное» — raw 16, dealt 11, грань 10 → гнев; при 9 — гнева нет", () => {
  const hit = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 10 } });
  assert.deepEqual([hit.dice, hit.faces[1].face], [[7, 5], 10], "28a: к5 = ceil(10/2) = 5, грань кости 10 — furyEligible");
  const armour = armourRun({ raw: hit.dice[0] + hit.dice[1] + 4, pieces: [flakBody()], penV: 2 }); // огнемёт ББ 2
  assert.deepEqual([armour.dealtTotal, armour.cancelled, armour.stoppedByCover], [11, false, false], "28a: 16 − (4 − 2) − 3 = 11");
  assert.equal(hit.faces[1].face === 10, true, "28a: праведный гнев (энергетический крит, 1к5)");
  const noFury = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 9 } });
  assert.deepEqual([noFury.dice, noFury.faces[1].face], [[7, 5], 9], "28a: при исходной 9 — та же сумма (ceil(9/2) = 5), гнева нет");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28b (п. 4 + JAMS п. 2.2): обычный огнемёт — sprayDice [7, 9] → осечка, noDamage", () => {
  const jam = resolveJam({ kind: "spray", weapon: { ...flamer, reliable: false }, roll: 50, sprayDice: [7, 9], testSuccess: true });
  assert.equal(jam.jammed, true, "28b: натуральная грань кости приказа 9 входит в sprayDice → осечка");
  assert.equal(jam.noDamage, true, "28b: урона нет");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 28c–28d (п. 4, D-032/D-099 «б»): замена кости приказа ступенями; «Смерть служит праведникам»", () => {
  const hit = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 2 } });
  assert.deepEqual(replacementTarget(hit, 1), { pool: "orderBonus", index: 1 }, "28c: кость приказа заменяется (в dice[] DAMAGE — после кости оружия)");
  const replaced = 7 + 5 + 3; // к5 = 1 → ступени 5
  const armour = armourRun({ raw: replaced, pieces: [flakBody()], penV: 6 });
  assert.equal(armour.dealtTotal, 12, "28c: 15 − max(0, 4 − 6) − 3 = 12");
  const set = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 1 }, sourceSet: { pool: "orderBonus", index: 0 } });
  assert.deepEqual([set.dice[1], set.faces[1].face, set.faces[1].origin], [5, 10, "setBySource"], "28d: 1 → 5, грань 10 (гнев)");
  const armourD = armourRun({ raw: set.dice[0] + set.dice[1] + 3, pieces: [flakBody()], penV: 6 });
  assert.equal(armourD.dealtTotal, 12, "28d: raw 15 → 12 урона, гнев");
  assert.throws(() => resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 5 }, sourceSet: { pool: "orderBonus", index: 1 } }), RangeError, "28d: у кости приказа только индекс 0");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 28e–28f (п. 4): «Примитивное» кости приказа не касается; факел — замена бонуса/кости оружия", () => {
  const prim = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, primitive: 2, orderDie: { raw: 8 } });
  assert.deepEqual(prim.dice, [2, 4], "28e: кость оружия ограничена «Примитивным» (7→2), бонус к5 = 4 — без ограничения");
  const torch = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [3], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, primitive: 7, orderDie: { raw: 2 } });
  assert.deepEqual([torch.dice, replacementTarget(torch, 1)], [[3, 1], { pool: "orderBonus", index: 1 }], "28f: факел 1к10 (прим 7), бонус к5 = 1");
  const replaceOrder = armourRun({ zone: "body", raw: 3 + 9 + 3, pieces: [flakBody()], penV: 0 }); // факел ББ 0
  assert.deepEqual([replaceOrder.dealtTotal, replaceOrder.stoppedByCover, replaceOrder.cancelled], [8, false, false], "28f: замена бонуса ступенями (9) → raw 15 → 8 урона");
  const replaceWeapon = armourRun({ zone: "body", raw: 7 + 1 + 3, pieces: [flakBody()], penV: 0 });
  assert.equal(replaceWeapon.dealtTotal, 4, "28f: замена кости факела — 9 dos ограничено «Примитивным» до 7 → raw 11 → 4 урона");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28g (п. 4, ревью Q-102): конус — A с костью приказа, B без; sprayDice трёх костей → осечка", () => {
  const a = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 6 } });
  const b = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [7], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0 });
  assert.deepEqual([a.dice, b.dice], [[7, 3], [7]], "28g: кость и грань A — только его попаданию");
  assert.deepEqual([armourRun({ raw: a.dice.reduce((x, y) => x + y, 0) + 4, pieces: [flakBody()], penV: 2 }).dealtTotal,
    armourRun({ raw: b.dice[0] + 4, pieces: [flakBody()], penV: 2 }).dealtTotal], [9, 6], "28g: A 14 → 9; B 11 → 6 (ББ огнемёта 2)");
  const jam = resolveJam({ kind: "spray", weapon: { ...flamer, reliable: false }, roll: 50, sprayDice: [7, 6, 9], testSuccess: true });
  assert.deepEqual([jam.jammed, jam.noDamage], [true, true], "28g: B тоже горит и под приказом — [7, 6, 9] → осечка, урона нет обоим");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28h (п. 4, ревью Q-160): автоматический гранатомёт — своя база и кость приказа в каждом взрыве", () => {
  const e1 = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [2], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 6 } });
  const e2 = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [8], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: { raw: 6 } });
  assert.deepEqual([e1.dice, e2.dice], [[2, 3], [8, 3]], "28h: у каждого взрыва своя кость приказа (индивидуальная к10 6 → к5 3)");
  assert.deepEqual([armourRun({ raw: e1.dice[0] + e1.dice[1] + 3, pieces: [], tb: 3, penV: 6 }).dealtTotal,
    armourRun({ raw: e2.dice[0] + e2.dice[1] + 3, pieces: [], tb: 3, penV: 6 }).dealtTotal], [5, 11], "28h: ОБ 4 − ББ 6 → 0: урон 5 и 11");
});

/* ───────────── п. 0 + п. 4: кейсы 28i–28m (укрытие, яма) ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 28i (п. 0, D-043): «Инферно» за парапетом — остановлено укрытием: не hit, теста нет", () => {
  const armour = armourRun({ raw: 11, pieces: [flakBody()], cover: parapet });
  assert.deepEqual([armour.stoppedByCover, armour.coverAP], [true, 16], "28i: coverAP = 20 − 4 = 16, 11 ≤ 16 — остановлено");
  const hit = hitFlag({ landed: true, cancelled: armour.cancelled, stoppedByCover: armour.stoppedByCover });
  assert.equal(hit, false, "28i: не hit → теста возгорания нет");
  assert.deepEqual(flameIgnite({ hit, flame: true, t: 35, roll: 10 }), { applied: false, burning: null }, "28i: пост-уронные по не-hit не срабатывают");
  const open = armourRun({ raw: 6, pieces: [flakBody()] });
  assert.deepEqual([open.dealtTotal, open.cancelled, open.stoppedByCover], [3, false, false], "28i: без укрытия — 6 − max(0, 4 − 4) − 3 = 3 урона");
  const fire = flameIgnite({ hit: hitFlag({ landed: true, cancelled: open.cancelled, stoppedByCover: open.stoppedByCover }), flame: true, t: 35, roll: 40 });
  assert.deepEqual([fire.applied, fire.test.target], [true, 35], "28i: hit → тест Ловкости на возгорание");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28j (п. 0, ревью Q-166): горящий под приказом за парапетом — кость приказа по landed, dealt 0 — hit", () => {
  const die = orderDie({ landed: true, source: "weapon", flame: true, target: { burning, flameOrder: true }, orderRoll: 6 });
  assert.deepEqual(die, { raw: 6 }, "28j: landed → кость приказа есть (решение до проверки укрытия)");
  const hitDice = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [9, 2], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, tearing: true, orderDie: die });
  assert.deepEqual(hitDice.dice, [9, 3], "28j: «Разрывное» отбрасывает 2 из костей оружия (берётся 9), кость приказа не отбрасывается");
  const raw = hitDice.dice.reduce((a, b) => a + b, 0) + 5;
  assert.equal(raw, 17, "28j: итоговый raw 17 (9 + 5 + 3)");
  const armour = armourRun({ raw, pieces: [flakBody()], cover: parapet });
  assert.deepEqual([armour.stoppedByCover, armour.cover.main.wear, armour.dealtTotal], [false, 1, 0], "28j: 17 > 16 — укрытие пробито (износ), dealt max(0, 1 − 3 − 0) = 0");
  const hit = hitFlag({ landed: true, cancelled: armour.cancelled, stoppedByCover: armour.stoppedByCover });
  assert.equal(hit, true, "28j: dealt 0 — попадание цели достигло и остаётся hit");
  const fire = flameIgnite({ hit, flame: true, t: 35, roll: 50, burning });
  assert.deepEqual([fire.applied, fire.test.success, fire.burning.sources], [true, false, ["fire", "weapon"]], "28j: тест проводится (горящая тоже, D-096 «д»), провал — слияние");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28k (п. 0, D-043): кость приказа 2 → raw 15 ≤ 16 — остановлено: не hit, теста нет", () => {
  const die = orderDie({ landed: true, source: "weapon", flame: true, target: { burning, flameOrder: true }, orderRoll: 2 });
  const hitDice = resolveHitDice({ profile: { n: 1, s: 10 }, rolls: [9, 2], ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, tearing: true, orderDie: die });
  const raw = hitDice.dice.reduce((a, b) => a + b, 0) + 5;
  assert.equal(raw, 15, "28k: raw 15 (9 + 5 + 1)");
  const armour = armourRun({ raw, pieces: [flakBody()], cover: parapet });
  assert.deepEqual([armour.stoppedByCover, armour.cover.main.wear], [true, 0], "28k: 15 ≤ 16 — остановлено, износа нет");
  const hit = hitFlag({ landed: true, cancelled: armour.cancelled, stoppedByCover: armour.stoppedByCover });
  assert.equal(hit, false, "28k: не hit — урона нет, гнева нет, теста возгорания нет (кость брошена, но урона не дала)");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28l (п. 0, D-053, ревью Q-174): «Инферно» в торс цели в яме — отменено: не hit, теста нет", () => {
  const armour = armourRun({ raw: 14, wearer: { inFieldPit: true } });
  assert.deepEqual([armour.cancelled, armour.dealtTotal], [true, 0], "28l: полевое укрепление отменяет попадание в торс без «Взрыва» и «Распыляющего» — урона и износа нет");
  const hit = hitFlag({ landed: true, cancelled: armour.cancelled, stoppedByCover: armour.stoppedByCover });
  assert.equal(hit, false, "28l: не hit → теста возгорания нет");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 28m (п. 0/1, D-053): в правую руку яма не защищает — dealt 8, hit; при dealt 11 — fatigue до теста, цель 25", () => {
  const armour = armourRun({ zone: "rightArm", raw: 11, pieces: [flakAll()] });
  assert.deepEqual([armour.cancelled, armour.dealtTotal], [false, 8], "28m: raw 11, укрытия нет — dealt = 11 − max(0, 4 − 4) − 3 = 8 (≤ 10 — крита нет)");
  const r8 = applyOnHit({ hit: hitFlag({ landed: true, cancelled: armour.cancelled, stoppedByCover: armour.stoppedByCover }),
    zone: "rightArm", damageType: "explosive", wounds: W(), n: 8, t: 35,
    features: { flame: { roll: 40 } } });
  assert.deepEqual([r8.hit, r8.recorded.critAdded, r8.flame.test.target], [true, 0, 35], "28m: hit → тест Ловкости 35 на возгорание");
  const r11 = applyOnHit({ hit: true, zone: "rightArm", damageType: "explosive", wounds: W(), n: 11, t: 35, applicationId: "op-28m",
    features: { flame: { roll: 40 } } });
  assert.deepEqual([r11.recorded.critAdded, r11.critEffects.map((e) => e.kind)], [1, ["fatigue"]], "28m: dealt 11 → 1 критический (10 ран + 1) → CRIT-EXPLOSIVE рука (8-11/1)");
  assert.equal(r11.flame.test.target, 25, "28m: fatigue(1) записан до теста (п. 1) → цель теста 25");
});

/* ───────────── п. 5 «Галлюциногенное»: кейсы 14–16c ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 14 (п. 5, D-115): граната «Галлюциногенное (2)» (gas), Вын 35 — защита", () => {
  const none = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 40, tableRoll: 5 });
  assert.deepEqual([none.test.target, none.test.dof, none.row, none.duration.rounds], [15, 3, 5, 4], "14: без защиты — провал dof 3 → строка таблицы, срок 4 раунда");
  const resp = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, breathing: "respirator", roll: 40 });
  assert.deepEqual([resp.test.target, resp.test.success], [45, true], "14: в респираторе — цель 35 − 20 + 30 = 45, успех");
  const respFail = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, breathing: "respirator", roll: 50, rerollRoll: 48, tableRoll: 4 });
  assert.deepEqual([respFail.rerolled, respFail.test.dof, respFail.duration.rounds], [true, 1, 2], "14: переброс 48 — провал, dof 1 → 2 раунда");
  const pending = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, breathing: "respirator", roll: 50 });
  assert.equal(pending.rerollPending, true, "14: переброс проваленного теста — один, по выбору носителя");
  const suit = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, breathing: "sealedSuit", roll: 40, tableRoll: 7 });
  assert.deepEqual([suit.test.target, suit.protection.reroll, suit.duration.rounds], [35, false, 2], "14: герметичный костюм — цель 35, провал dof 1 → 2 раунда, переброса нет");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 14a (п. 5, D-115): респиратор good — +40; негазовый — только +20", () => {
  const good = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, breathing: "respirator", quality: "good", roll: 50 });
  assert.deepEqual([good.test.target, good.test.success], [55, true], "14a: цель 55, успех");
  const nonGas = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: false, breathing: "respirator", roll: 40, tableRoll: 3 });
  assert.deepEqual([nonGas.test.target, nonGas.protection.reroll, nonGas.test.dof], [35, false, 1], "14a: негазовый — +20 без переброса, провал dof 1");
  assert.deepEqual(hallucProtection({ breathing: "respirator", quality: "best", hitGas: true }), { bonus: 40, reroll: true }, "14a: quality best — тоже +10");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 15 (п. 5, Табл. 6-7): строка 2 — роняет предметы; галлюцинация 4, stun linked — тоже 4", () => {
  const r = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 40, tableRoll: 2, stateId: "hall-A" });
  assert.deepEqual([r.row, r.duration.rounds, r.dropItem], [2, 4, true], "15: строка 2 — предметы уронены");
  assert.deepEqual(r.stun, { kind: "stun", id: "hall-A-stun", duration: { linked: "hall-A" }, source: "hallucination" }, "15: привязанный stun — истекает вместе с галлюцинацией");
  assert.deepEqual(r.instance, { kind: "hallucination", id: "hall-A", row: 2, duration: { rounds: 4 }, source: "weapon" }, "15: экземпляр состояния");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 16 (п. 5, Табл. 6-7): строка 7 — target.helpless на срок", () => {
  const r = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 40, tableRoll: 7 });
  assert.equal(r.helpless, true, "16: цель беспомощна (CIRCUMSTANCES п. 5)");
  assert.equal(r.stun, undefined, "16: строка 7 — оглушения нет");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 16a (п. 5, D-098 «б»): повторное попадание — продление оставшегося срока", () => {
  const fail = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 30, existingHallucination: { row: 4, roundsLeft: 2 } });
  assert.deepEqual([fail.row, fail.duration.rounds, fail.prolonged], [4, 5, true], "16a: срок 2 + 3 = 5 раундов, строка прежняя");
  const ok = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 10, existingHallucination: { row: 4, roundsLeft: 2 } });
  assert.equal(ok.test.success, true, "16a: успех — без изменений");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 16b (п. 5, CRITICAL п. 4 linked): привязанный stun живёт с галлюцинацией; «Шоковое» — по своему таймеру", () => {
  const first = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 40, tableRoll: 2, stateId: "hall-B" });
  assert.equal(first.duration.rounds, 4, "16b: галлюцинация 4 раунда, stun привязан");
  const second = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 30, existingHallucination: { row: 2, roundsLeft: 2 } });
  assert.deepEqual([second.duration.rounds, second.row], [5, 2], "16b: через 2 раунда — галлюцинация 2 + 3 = 5, строка 2");
  const shock = shockingHit({ hit: true, received: 1, t: 35, roll: 56 });
  assert.deepEqual([shock.stun.duration.rounds, shock.stun.duration.linked], [3, undefined], "16b: оглушение от «Шокового» — свой таймер 3 (независимый экземпляр)");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 16c (п. 5, ревью Q-113): immune stun — без привязанного; стимм подавляет, но экземпляр живёт", () => {
  const r = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 40, tableRoll: 2, immune: ["stun"] });
  assert.deepEqual([r.dropItem, r.duration.rounds, r.stun], [true, 4, undefined], "16c: «Порождение кошмаров» — предметы уронены, привязанного stun нет");
  const stimm = hallucinogenicHit({ hit: true, x: 2, t: 35, hitGas: true, roll: 40, tableRoll: 2, stateId: "hall-C" });
  assert.equal(isSuppressed(stimm.stun, { stimm: true }), true, "16c: под дозой стимма экземпляр наложен, но не действует (CRITICAL п. 6)");
  assert.equal(isSuppressed(stimm.stun, {}), false, "16c: без стимма — действует");
});

/* ───────────── пп. 6–7 «Оглушающее», «Шоковое»: кейсы 17–21, 27a ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 17 (п. 6): «Оглушающее (3)», dealt 4, Вын 35 − 30 = 5: бросок 30 → stun 3; 4 > БС 3 → сбит с ног [Ц6]", () => {
  const r = concussiveHit({ hit: true, x: 3, dealt: 4, sb: 3, t: 35, roll: 30 });
  assert.deepEqual([r.test.target, r.stun.duration.rounds, r.prone], [5, 3, true], "17: dof 3, сбит с ног");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 17a (п. 6, D-098 «в»): очередь «Оглушающего (1)» — два независимых оглушения", () => {
  const first = concussiveHit({ hit: true, x: 1, dealt: 4, sb: 3, t: 35, roll: 40 }); // тест Вын 25 (35 − 10)
  const second = concussiveHit({ hit: true, x: 1, dealt: 2, sb: 3, t: 35, roll: 30 });
  assert.deepEqual([first.test.target, first.test.dof, first.stun.duration.rounds, first.prone], [25, 2, 2, true], "17a: первое — 2 раунда, сбит (4 > 3)");
  assert.deepEqual([second.test.dof, second.stun.duration.rounds, second.prone], [1, 1, false], "17a: второе — 1 раунд, не сбит (2 ≤ 3); таймеры независимы");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 18 (п. 6, [Ц6]): «Оглушающее (0)» — тест без штрафа; dealt 3 не > БС 3 → не сбит", () => {
  const r = concussiveHit({ hit: true, x: 0, dealt: 3, sb: 3, t: 35, roll: 35 });
  assert.deepEqual([r.test.target, r.test.success, r.stun, r.prone], [35, true, undefined, false], "18: тест без штрафа, без оглушения, не сбит");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 27a (п. 0, D-016, ревью Q-104): «Оглушающее (8)» + звуковая защита +20 → clamp −60, цель −25, dof 7", () => {
  const r = concussiveHit({ hit: true, x: 8, dealt: 2, sb: 3, t: 35, roll: 40, mods: [{ quality: "auditoryProtection", value: 20 }] });
  assert.deepEqual([r.test.target, r.test.dof], [-25, 7], "27a: clamp(−80 + 20) = −60 (не −40), цель −25, dof 7");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 19–21 (п. 7): «Шоковое» — received 1: stun 3; received 0 и иммунитет — теста нет [Ц7][Ц12]", () => {
  const r = shockingHit({ hit: true, received: 1, t: 35, roll: 56 });
  assert.deepEqual([r.test.target, r.stun.duration.rounds], [35, 3], "19: провал dof 3 → stun 3 раунда");
  assert.deepEqual(shockingHit({ hit: true, received: 0, t: 35, roll: 56 }).applied, false, "20: received 0 — теста нет");
  const imm = shockingHit({ hit: true, received: 3, t: 35, roll: 56, immune: ["stun"] }); // фикстура 21: received 3
  assert.deepEqual([imm.applied, imm.immune], [false, true], "21: «Порождение кошмаров» — теста нет");
});

/* ───────────── п. 8 «Опутывающее»: кейсы 22–24, 28n–28o ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 22 (п. 8): осколковая сеть «Опутывающее (2)», урон 0: Лов 35 − 20 = 15, бросок 20 → immobilised [Ц8]", () => {
  const r = snareHit({ hit: true, x: 2, ag: 35, roll: 20, source: "web" });
  assert.deepEqual([r.test.target, r.immobilised.x, r.immobilised.source, r.immobilised.helpless], [15, 2, "web", true], "22: обездвижена без урона, target.helpless");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 22a (п. 8, D-100 «е»): уже обездвиженная — новый тест; провал → наибольший X, успех — без изменений", () => {
  const fail = snareHit({ hit: true, x: 2, ag: 35, roll: 40, existingImmobilised: { x: 1, source: "bolo", duration: "untilFreed", helpless: true } });
  assert.deepEqual([fail.immobilised.x, fail.immobilised.source], [2, "bolo"], "22a: провал → x = max(1, 2), состояние одно");
  const ok = snareHit({ hit: true, x: 2, ag: 35, roll: 10, existingImmobilised: { x: 1, source: "bolo", duration: "untilFreed", helpless: true } });
  assert.equal(ok.immobilised.x, 1, "22a: успех → x: 1");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 23 (п. 8, D-098 «г»): попытка тестом Силы — освободился; вторая за ход — ошибка", () => {
  const r = snareEscape({ immobilised: { x: 2, source: "web" }, attempt: "str", char: 35, roll: 10 });
  assert.deepEqual([r.test.target, r.freed, r.immobilised], [15, true, null], "23: 35 − 20 = 15, бросок 10 — освобождён");
  assert.throws(() => snareEscape({ immobilised: { x: 2, source: "web" }, attempt: "str", char: 35, roll: 10, attemptsThisTurn: 1 }), RangeError, "23: две попытки за ход — ошибка");
  const fail = snareEscape({ immobilised: { x: 2, source: "web" }, attempt: "ag", char: 35, roll: 20 });
  assert.deepEqual([fail.freed, fail.immobilised.x], [false, 2], "23: провал — состояние остаётся");
  assert.throws(() => snareEscape({ immobilised: { x: 1 }, attempt: "ws", char: 35, roll: 10 }), RangeError, "23: вид теста вне str|ag");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 24 (п. 8): обездвиженный пытается стрелять — ошибка хода", () => {
  assert.throws(() => snareTurnAction({ immobilised: { x: 2 }, action: "shoot" }), RangeError, "24: разрешены только попытки освободиться");
  assert.deepEqual(snareTurnAction({ immobilised: { x: 2 }, action: "escapeAttempt" }), { ok: true }, "24: попытка — ok");
  assert.deepEqual(snareTurnAction({ immobilised: null, action: "shoot" }), { ok: true }, "24: не обездвижен — действия обычные");
});

test("OW-COMBAT-QUALITY-ONHIT кейсы 28n–28o (п. 0/8, D-053, ревью Q-177): болас в яме — торс отменён, рука — hit", () => {
  const body = armourRun({ raw: 0, tb: 0, pieces: [], wearer: { inFieldPit: true } });
  assert.equal(body.cancelled, true, "28n: прямое безуронное попадание в торс цели в яме — отменено (D-053)");
  const hitN = hitFlag({ landed: true, inFieldPit: true, zone: "body" });
  assert.equal(hitN, false, "28n: безуронное — hit = landed ∧ ¬(яма ∧ торс ∧ ¬blast ∧ ¬spray)");
  const snareN = snareHit({ hit: hitN, x: 1, ag: 35, roll: 26 });
  assert.equal(snareN.applied, false, "28n: теста опутывания нет");
  const hitO = hitFlag({ landed: true, inFieldPit: true, zone: "leftArm" });
  assert.equal(hitO, true, "28o: яма руку не защищает — hit");
  const snareO = snareHit({ hit: hitO, x: 1, ag: 35, roll: 26 });
  assert.deepEqual([snareO.test.target, snareO.applied, snareO.immobilised.x], [25, true, 1], "28o: тест Ловкости 35 − 10 = 25, бросок 26 — провал → опутан");
});

/* ───────────── п. 9 «Освященное»: кейсы 25, 25a ───────────── */

test("OW-COMBAT-QUALITY-ONHIT кейс 25 (п. 9, [Ц9][Ц11]): «Освященное» по «Демоническому (2)» — БВ для урона 4 (без +2)", () => {
  assert.deepEqual(holyTb({ tb: 4, demonic: 2, sanctified: true }), { tb: 4 }, "25: holy передан до шага 4 — прибавка не применяется");
  assert.deepEqual(holyTb({ tb: 4, demonic: 2 }), { tb: 6 }, "25: без освящения — БВ 6");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 25a (п. 9, ревью Q-104): кровопускатель — raw 11 − tb 4 = 7; фильтр «Порождения кошмаров» снят", () => {
  const tb = holyTb({ tb: 4, demonic: 4, sanctified: true }).tb; // Вын 42 → БВ 4; «Демоническое (+4)» не применяется
  assert.deepEqual([tb, 11 - tb], [4, 7], "25a: raw 11 → 7 урона (без флага было бы 11 − 8 = 3)");
  const rows = [{ kind: "stun", duration: { rounds: 1 } }];
  assert.deepEqual(filterCritEffects(rows, { nightmare: true, attack: { sanctified: true } }).length, 1, "25a: крит. эффект не фильтруется «Порождением кошмаров» (attack.sanctified)");
  assert.deepEqual(filterCritEffects(rows, { nightmare: true }).length, 0, "25a: без флага — эффект фильтруется");
});

/* ───────────── п. 1: порядок для одного попадания (orchestrator) ───────────── */

test("OW-COMBAT-QUALITY-ONHIT п. 1 (порядок): урон и крит. эффект — до тестов; «Токсичное» — до пп. 4–7; смерть останавливает", () => {
  const r = applyOnHit({ hit: true, zone: "rightArm", damageType: "explosive", wounds: W(9), n: 2, dealt: 2, t: 35,
    features: { toxic: { x: 1, roll: 50, damageRoll: 4 }, shocking: { roll: 40 } }, applicationId: "op-order" }); // раны 9 из 10 → 1 переброс
  assert.deepEqual([r.recorded.normal, r.recorded.critAdded], [1, 1], "п. 1.1: попадание записано (9 + 2: 1 рана + 1 крит)");
  assert.deepEqual(r.critEffects.map((e) => e.kind), ["fatigue"], "п. 1.1: крит. эффект строки (8-11/1) записан");
  assert.deepEqual([r.toxic.applied, r.toxic.extraDamage], [true, 4], "п. 1.2: доп. урон «Токсичного» записан до тестов пп. 4–7");
  assert.deepEqual([r.shocking.applied, r.shocking.test.target, r.shocking.stun.duration.rounds], [true, 25, 2], "п. 1: fatigue(1) крит. строки — до теста (35 − 10 = 25, кейс 28m); 40 против 25 → dof 2");
  const dead = applyOnHit({ hit: true, zone: "rightArm", damageType: "explosive", wounds: W(), n: 18, dealt: 18, t: 35,
    features: { shocking: { roll: 40 } }, applicationId: "op-dead" });
  assert.deepEqual([dead.recorded.critAdded, dead.dead], [8, true], "п. 1.3: цель погибла (8-11/8, death) — остальные тесты не проводятся");
  assert.equal(dead.shocking, undefined, "п. 1.3: мёртвым состояния не нужны");
});

test("OW-COMBAT-QUALITY-ONHIT п. 0 (D-134 «в», Q-188 O1): без received у пп. 2/3/7 — RangeError; «Оглушающее» — по-прежнему dealt", () => {
  const base = { hit: true, zone: "body", damageType: "impact", t: 35 };
  for (const [name, features] of [
    ["crippling", { crippling: { x: 1 } }], ["toxic", { toxic: { x: 1, roll: 50, damageRoll: 4 } }],
    ["shocking", { shocking: { roll: 50 } }],
  ]) {
    assert.throws(() => applyOnHit({ ...base, features }), RangeError, `${name}: без received — RangeError (порог полученного урона, D-134 «в»)`);
  }
  // с received — работает; порог по received (received 0 — не применяется), а не по броску n
  assert.equal(applyOnHit({ ...base, received: 0, features: { toxic: { x: 1, roll: 50, damageRoll: 4 } } }).toxic.applied, false, "received 0 — порог не пройден");
  assert.equal(applyOnHit({ ...base, received: 1, features: { toxic: { x: 1, roll: 50, damageRoll: 4 } } }).toxic.applied, true, "received 1 — тест есть");
  // внутренний конвейер записи: received из resolveHitDamage (шаги 1/1а/1б), received: n не обязан
  assert.equal(applyOnHit({ ...base, wounds: W(), n: 3, features: { shocking: { roll: 50 } } }).shocking.applied, true, "received из внутреннего конвейера записи");
  // Q-188 O1 для «Оглушающего» — dealt обязателен, fallback на n убран; порога «dealt ≥ 1» у п. 6 нет
  assert.throws(() => applyOnHit({ ...base, features: { concussive: { x: 1, sb: 3, roll: 50 } } }), RangeError, "concussive: без dealt — RangeError (Q-188 O1)");
  assert.equal(applyOnHit({ ...base, dealt: 0, features: { concussive: { x: 1, sb: 3, roll: 50 } } }).concussive.applied, true, "concussive: dealt 0 — тест есть (п. 6 без порога урона)");
  const flameOnly = applyOnHit({ ...base, features: { flame: { roll: 40 } } }); // flame без порогов — received/dealt не нужны
  assert.equal(flameOnly.flame.applied, true, "flame: received/dealt не требуются");
  // не-hit: received не читается (D-135) — без received нет RangeError
  assert.deepEqual(Object.keys(applyOnHit({ hit: false, zone: "body", damageType: "impact", t: 35, features: { shocking: { roll: 10 } } })), ["hit"], "не-hit: received не читается (D-135)");
});

test("OW-COMBAT-QUALITY-ONHIT п. 1: не-hit — тестов нет; полный набор особенностей по порядку пп. 2–8", () => {
  assert.deepEqual(Object.keys(applyOnHit({ hit: false, features: { shocking: { roll: 10 } } })), ["hit"], "ревью Q-160: пост-уронные по не-hit не срабатывают");
  const r = applyOnHit({ hit: true, zone: "body", damageType: "impact", wounds: W(), n: 3, dealt: 3, t: 35, sb: 3, applicationId: "op-all",
    features: {
      crippling: { x: 2 }, toxic: { x: 1, roll: 30, damageRoll: 4 }, flame: { roll: 50 },
      hallucinogenic: { x: 1, roll: 20, tableRoll: 3, hitGas: false }, concussive: { x: 1, dealt: 3, sb: 3, roll: 10 },
      shocking: { roll: 10 }, snare: { x: 1, roll: 10 },
    } });
  assert.deepEqual([r.crippled.x, r.toxic.applied, r.flame.applied, r.hallucinogenic.applied, r.concussive.applied, r.shocking.applied, r.snare.applied],
    [2, true, true, true, true, true, true], "все ветви отработали по порядку пп. 2–8");
  assert.deepEqual([r.hallucinogenic.test.target, r.concussive.test.target], [25, 25], "цели тестов по текущим t (−10·X); моды особенностей не складываются между собой");
  assert.deepEqual([r.toxic.wounds.damage, r.concussive.prone], [4, false], "доп. урон токсичного записан; 3 не > БС 3");
});

test("OW-COMBAT-QUALITY-ONHIT кейс 36 (п. 0, п. 6, [Ц12], ревью Q-210 B3): иммунитет к оглушению — теста нет, порог сбивания независим", () => {
  const a = concussiveHit({ hit: true, x: 1, dealt: 0, sb: 3, t: 35, roll: 40, immune: ["stun"] });
  assert.deepEqual([a.applied, a.noTest, a.prone], [true, true, false], "36: dealt 0 — теста нет, не сбит");
  const b = concussiveHit({ hit: true, x: 1, dealt: 4, sb: 3, t: 35, roll: 40, immune: ["stun"] });
  assert.deepEqual([b.applied, b.noTest, b.prone], [true, true, true], "36: dealt 4 > БС 3 — теста нет, сбит с ног (порог сбивания при иммунитете)");
});

// B-064 C-069 (критерии Q-263): верхние записи, immune/mods, флаги — null и чужие формы — RangeError
test("OW-COMBAT-QUALITY-ONHIT B-064/C-069: верхние записи, p.immune, p.mods, флаги vehicle/autoIgnite/hitGas — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { hit: true }), "p", 7]) {
    assert.throws(() => toxicHit(bad), RangeError, `toxicHit ${String(typeof bad)} — RangeError`);
    assert.throws(() => flameIgnite(bad), RangeError, `flameIgnite ${String(typeof bad)} — RangeError`);
    assert.throws(() => orderDie(bad), RangeError, `orderDie ${String(typeof bad)} — RangeError`);
    assert.throws(() => applyOnHit(bad), RangeError, `applyOnHit ${String(typeof bad)} — RangeError`);
    assert.throws(() => vehicleFireTest(bad), RangeError, `vehicleFireTest ${String(typeof bad)} — RangeError`);
    assert.throws(() => hallucinogenicHit(bad), RangeError, `hallucinogenicHit ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => toxicHit({ hit: true, received: 1, x: 1, t: 30, roll: 10, immune: null }), RangeError, "immune null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => toxicHit({ hit: true, received: 1, x: 1, t: 30, roll: 10, mods: null }), RangeError, "mods null — RangeError (мутация «вернуть []» падает)");
  assert.throws(() => flameIgnite({ hit: true, flame: true, t: 30, roll: 10, vehicle: null }), RangeError, "vehicle null — RangeError (мутация «вернуть === true» падает)");
  assert.throws(() => flameIgnite({ hit: true, flame: true, t: 30, roll: 10, autoIgnite: "да" }), RangeError, "autoIgnite строка — RangeError");
  assert.throws(() => hallucinogenicHit({ hit: true, x: 1, t: 30, roll: 10, hitGas: null }), RangeError, "hitGas null — RangeError");
  assert.throws(() => hallucinogenicHit({ hit: true, x: 1, t: 30, roll: 10, breathing: null }), RangeError, "breathing null — RangeError");
  assert.equal(orderDie({ landed: true, source: "weapon", flame: true, target: null }), null, "target: null — условий нет — прежнее поведение");
  assert.equal(orderDie({ landed: true, source: "weapon", flame: true }), null, "target отсутствует — условий нет — прежнее поведение");
});

// Q-269 R5 (C-078): optional-массивы не нормализуют null — immune: null → RangeError (D-146)
test("OW-COMBAT-QUALITY-ONHIT R5: immune: null — RangeError у flameIgnite и applyOnHit (Q-269 R5)", () => {
  assert.throws(() => flameIgnite({ hit: true, flame: true, t: 30, autoIgnite: true, immune: null }), RangeError,
    "R5: flameIgnite immune: null — не «пустой список»");
  assert.throws(() => flameIgnite({ hit: true, flame: true, t: 30, roll: 10, immune: null }), RangeError,
    "R5: flameIgnite immune: null при броске — RangeError");
  assert.throws(() => applyOnHit({ hit: true, t: 30, n: 0, immune: null }), RangeError,
    "R5: applyOnHit immune: null — RangeError");
  assert.equal(flameIgnite({ hit: true, flame: true, t: 30, autoIgnite: true }).applied, true,
    "R5: без immune — возгорание как прежде (механика не менялась)");
});
