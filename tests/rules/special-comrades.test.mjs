/**
 * Тест-кейсы карточки OW-COMBAT-SPECIAL-COMRADES (пп. 0–8, кейсы 1–47). Ожидания — дословно из
 * таблицы «Тест-кейсы» карточки (не подгонять под код). Стыки — живыми импортами существующих
 * модулей: порог укрытия и износ — `resolveArmourHit` (ARMOUR п. 7, `stoppedByCover` = ¬`comradeHit`,
 * ревью Q-224 B1/Q-226 B1), отдача директив — `giveOrder` (ORDERS п. 1), проверка хода персонажа —
 * `validateTurn` (ACTIONS), автопробел и предел ±60 — `resolveRolledTest`/`testTarget`
 * (AUTO-SUCCESS-FAILURE D-014, DIFFICULTY D-016), стандартная атака +10 — `attackTestModifiers`.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hasFourStages, comradeHit, woundTerm, healMedicae, healTick, newBattle, clypeusWS, gladiusUltra,
  interdiction, interdictionTrigger, interdictionExpire, attackOrderCheck, directiveCheck,
  CLYPEUS_WS, CLYPEUS_GLADIUS, ATTACK_ORDER_ACTION, DIRECTIVE_ACTION,
} from "../../system/module/data/special-comrades.mjs";
import { giveOrder } from "../../system/module/data/orders.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { validateTurn, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

/* ───────────── фикстуры (по соглашению таблицы кейсов) ───────────── */

const K = (over = {}) => ({ id: "K", type: "servitor", servitorKind: "clypeus", temporary: false, state: "healthy", ...over });
const OGRYN = (over = {}) => ({ id: "o1", type: "ogryn", temporary: false, state: "healthy", ...over });
const COMMON = (over = {}) => ({ id: "c1", type: "common", temporary: false, state: "healthy", ...over });
const SERV = (kind, over = {}) => ({ id: "s1", type: "servitor", servitorKind: kind, temporary: false, state: "healthy", ...over });
const CONTACT = { distance: 1 };
const GU = (over = {}) => gladiusUltra({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true, canHear: true, targetInReach: true, ...over });
const SANDBAGS = { main: { ap: 8 } }; // свежие мешки ОБ 8

/* ───────────── п. 1: четыре состояния (кейс 1) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейс 1 (п. 1, [Ц4]–[Ц7]): огрин, преторианец, фанатик, «Малыш»", () => {
  assert.deepEqual([
    hasFourStages({ type: "ogryn", temporary: false }),
    hasFourStages({ type: "servitor", servitorKind: "combat", praetorian: true, temporary: false }),
    hasFourStages({ type: "servitor", servitorKind: "combat", temporary: false }),
    hasFourStages({ type: "common", fourStages: "zealot", temporary: false }),
    hasFourStages({ type: "common", fourStages: "littleUn", temporary: false }),
    hasFourStages({ type: "common", temporary: false }),
  ], [true, true, false, true, true, false], "1: огрин/преторианец/фанатик/«Малыш» — четыре; сервитор без корпуса и обычный — три");
  assert.throws(() => hasFourStages({ type: "common", fourStages: "hardy", temporary: false }), RangeError, "1: fourStages 'hardy' — RangeError");
});

/* ───────────── п. 2: попадание по товарищу (кейсы 2–5, 13–18) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейсы 2–4 (п. 2.4–2.5, [Ц4][Ц2][Ц1]): стадии огрина, мгновенное убийство, обычный", () => {
  let c = comradeHit(OGRYN(), {}).comrade;
  assert.deepEqual([c.state, c.heal], ["lightlyWounded", { days: 7, wounds: 1, tests: 0 }], "2: первое ранение — легко ранен, heal {7, 1, 0}");
  c = comradeHit(c, {}).comrade;
  assert.deepEqual([c.state, c.heal], ["heavilyWounded", { days: 7, wounds: 2, tests: 0 }], "2: второе — тяжело ранен, heal {7, 2, 0}");
  c = comradeHit(c, {}).comrade;
  assert.deepEqual([c.state, c.heal], ["dead", undefined], "2: третье — мёртв, heal удалён");
  const gm = comradeHit(OGRYN(), { gmInstantKill: true });
  assert.deepEqual([gm.comrade.state, gm.comrade.heal, gm.absorbed], ["dead", undefined, false], "3: мгновенное убийство — dead, heal нет");
  let c4 = comradeHit(COMMON(), {}).comrade;
  assert.deepEqual([c4.state, c4.heal], ["wounded", undefined], "4: обычный — wounded, heal не заводится");
  c4 = comradeHit(c4, {}).comrade;
  assert.deepEqual([c4.state, c4.heal], ["dead", undefined], "4: ещё раз — dead");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 5 (п. 1, п. 2, [Ц6]): фанатик — четыре состояния, `wounded` недопустим", () => {
  const z = comradeHit(COMMON({ fourStages: "zealot" }), {}).comrade;
  assert.deepEqual([z.state, z.heal], ["lightlyWounded", { days: 7, wounds: 1, tests: 0 }], "5: фанатик — lightlyWounded");
  assert.throws(() => comradeHit(COMMON({ fourStages: "zealot", state: "wounded" }), {}), RangeError, "5: wounded вне набора четырёх состояний — RangeError");
});

/* ───────────── п. 3: исцеление (кейсы 6–12, 44) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейсы 6, 10–11 (п. 3.2, D-110 «г»): «Медики» — тест на ранение", () => {
  const wounded = OGRYN({ state: "lightlyWounded", heal: { days: 7, wounds: 1, tests: 0 } });
  const r = healMedicae({ comrade: wounded, dos: 3 });
  assert.deepEqual(r.comrade.heal, { days: 4, wounds: 1, tests: 1 }, "6: dos 3 — heal {4, 1, 1}");
  const again = healMedicae({ comrade: r.comrade, dos: 2 });
  assert.deepEqual([again.ok, again.code], [false, "ALREADY_TREATED"], "6: повторный тест — ALREADY_TREATED");
  assert.deepEqual(healMedicae({ comrade: OGRYN({ state: "heavilyWounded", heal: { days: 3, wounds: 2, tests: 2 } }), dos: 4 }).code,
    "ALREADY_TREATED", "10: два ранения — два теста, третий запрещён");
  assert.throws(() => healMedicae({ comrade: COMMON({ state: "wounded" }), dos: 2 }), RangeError, "11: обычный wounded — RangeError (healWound ORDERS)");
  assert.throws(() => healMedicae({ comrade: OGRYN({ state: "healthy" }), dos: 2 }), RangeError, "11: здоровый огрин — RangeError");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 7, 44 (п. 3.1, D-141 «б», D-139 «а»): новое ранение перезапускает срок, тесты остаются", () => {
  let c = OGRYN({ state: "lightlyWounded", heal: { days: 7, wounds: 1, tests: 0 } });
  c = healMedicae({ comrade: c, dos: 3 }).comrade;
  assert.deepEqual(c.heal, { days: 4, wounds: 1, tests: 1 }, "44: ранение, тест 3 СУ → {4, 1, 1}");
  c = healTick({ comrade: c, days: 2 });
  assert.deepEqual(c.heal, { days: 2, wounds: 1, tests: 1 }, "7: healTick 2 дня → heal {2, 1, 1}");
  c = comradeHit(c, {}).comrade;
  assert.deepEqual([c.state, c.heal], ["heavilyWounded", { days: 7, wounds: 2, tests: 1 }], "7: новое ранение — срок заново, тест учтён");
  c = healMedicae({ comrade: c, dos: 2 }).comrade;
  assert.deepEqual(c.heal, { days: 5, wounds: 2, tests: 2 }, "44: второй тест 2 СУ → {5, 2, 2}");
  assert.deepEqual(healMedicae({ comrade: c, dos: 1 }).code, "ALREADY_TREATED", "44: третий тест — ALREADY_TREATED");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 8–9 (п. 3.2–3.3, D-139 «а»): провал, выздоровление с тяжёлой стадии", () => {
  const pr = healMedicae({ comrade: { ...SERV("combat", { praetorian: true }), state: "heavilyWounded", heal: { days: 7, wounds: 2, tests: 0 } }, dos: 0 });
  assert.deepEqual(pr.comrade.heal, { days: 7, wounds: 2, tests: 1 }, "9: провал (dos 0) — heal {7, 2, 1}, тест истрачен");
  const ok = healMedicae({ comrade: pr.comrade, dos: 7 });
  assert.deepEqual([ok.comrade.state, ok.comrade.heal], ["healthy", undefined], "9: dos 7 → healthy, heal удалён");
  const c = healMedicae({ comrade: { ...SERV("combat", { praetorian: true }), state: "heavilyWounded", heal: { days: 7, wounds: 2, tests: 0 } }, dos: 2 }).comrade;
  assert.deepEqual(c.heal, { days: 5, wounds: 2, tests: 1 }, "8: dos 2 → heal {5, 2, 2}");
  const done = healTick({ comrade: c, days: 5 });
  assert.deepEqual([done.state, done.heal], ["healthy", undefined], "8: healTick 5 → healthy сразу с тяжёлой стадии, heal удалён");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 12 (п. 3.3, [Ц3]): healTick 7 — здоров", () => {
  const r = healTick({ comrade: OGRYN({ state: "lightlyWounded", heal: { days: 7, wounds: 1, tests: 0 } }), days: 7 });
  assert.deepEqual([r.state, r.heal], ["healthy", undefined], "12: общий срок — healthy, heal удалён");
});

test("OW-COMBAT-SPECIAL-COMRADES B5 (п. 0, ревью Q-253/Q-254): heal вне раненого состояния — RangeError", () => {
  // healTick: dead с heal — ошибка данных, а не «без изменений»/выздоровление
  assert.throws(() => healTick({ comrade: { id: "o1", type: "ogryn", temporary: false, state: "dead",
    heal: { days: 1, wounds: 1, tests: 0 } }, days: 1 }), RangeError, "B5: healTick dead с heal — RangeError");
  // healMedicae: healthy с heal — ошибка, а не успешное лечение
  assert.throws(() => healMedicae({ comrade: { id: "o1", type: "ogryn", temporary: false, state: "healthy",
    heal: { days: 3, wounds: 1, tests: 0 } }, dos: 5 }), RangeError, "B5: healMedicae healthy с heal — RangeError");
  // comradeHit: товарищ без четырёх состояний с heal — ошибка; и до ранних выходов (dead с heal)
  assert.throws(() => comradeHit(COMMON({ heal: { days: 3, wounds: 1, tests: 0 } }), { stoppedByCover: false }),
    RangeError, "B5: heal у обычного товарища (без четырёх состояний) — RangeError");
  assert.throws(() => comradeHit(OGRYN({ state: "dead", heal: { days: 1, wounds: 1, tests: 0 } })),
    RangeError, "B5: comradeHit dead с heal — RangeError до раннего выхода п. 2.1");
  // здоровый огрин с heal в healTick — тоже несогласованное состояние
  assert.throws(() => healTick({ comrade: OGRYN({ heal: { days: 2, wounds: 1, tests: 0 } }), days: 1 }),
    RangeError, "B5: healTick healthy (четыре состояния) с heal — RangeError");
});

test("OW-COMBAT-SPECIAL-COMRADES п. 3.1: woundTerm — перезапуск срока (D-141 «б»)", () => {
  assert.deepEqual(woundTerm({ days: 2, wounds: 1, tests: 1 }), { days: 7, wounds: 2, tests: 1 }, "3.1: срок с 7, тесты учтены, wounds + 1");
  assert.deepEqual(woundTerm(undefined), { days: 7, wounds: 1, tests: 0 }, "3.1: первое ранение — {7, 1, 0}");
});

/* ───────────── п. 4: защитное поле «Клипея» (кейсы 13–18) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейсы 13–14 (п. 2.2, п. 4.1, [Ц9], D-139 «б»): поле — первое попадание боя", () => {
  let c = comradeHit(K({ fieldSpent: false }), {}).comrade;
  assert.deepEqual([c.state, c.fieldSpent], ["healthy", true], "13: поглощено, состояние не меняется");
  assert.deepEqual(comradeHit(c, {}).comrade.state, "wounded", "13: второе — ранен (поле потрачено)");
  assert.deepEqual(comradeHit(comradeHit(c, {}).comrade, {}).comrade.state, "dead", "13: третье — мёртв");
  const pr = comradeHit(K({ praetorian: true, fieldSpent: false }), {});
  assert.deepEqual([pr.absorbed, pr.comrade.state], [true, "healthy"], "14: преторианец — поле, затем четыре стадии");
  const pr2 = comradeHit(pr.comrade, {}).comrade;
  assert.deepEqual([pr2.state, pr2.heal], ["lightlyWounded", { days: 7, wounds: 1, tests: 0 }], "14: преторианец — lightlyWounded");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 15–17 (п. 4.2–4.3, D-139 «б»): мгновенное убийство, мёртвый, новый бой", () => {
  const gm = comradeHit(K({ fieldSpent: false }), { gmInstantKill: true });
  assert.deepEqual([gm.comrade.state, gm.absorbed, gm.comrade.fieldSpent], ["dead", false, false], "15: поле мгновенное убийство не останавливает и не тратится");
  const dead = comradeHit(K({ state: "dead", fieldSpent: false }), {});
  assert.deepEqual([dead.comrade.state, dead.absorbed, dead.comrade.fieldSpent], ["dead", false, false], "16: мёртв — без изменений, поле не тратится");
  const fresh = newBattle(K({ fieldSpent: true }));
  assert.deepEqual(fresh.fieldSpent, false, "17: newBattle — fieldSpent false");
  const hit = comradeHit(fresh, {});
  assert.deepEqual([hit.absorbed, hit.comrade.state], [true, "healthy"], "17: в новом бою поле снова останавливает (область «Взрыва» — тоже)");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 18 (п. 2.2): поле только у «Клипея»", () => {
  const r = comradeHit(OGRYN({ fieldSpent: false }), {});
  assert.deepEqual([r.absorbed, r.comrade.state], [false, "lightlyWounded"], "18: огрин — не «Клипей», поле не читается");
});

/* ───────────── п. 5–7: «Гладиус Ультра» (кейсы 19–28) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейс 19 (п. 7, [Ц12][Ц13], D-139 «в»): базовая директива в контакте", () => {
  const r = GU();
  assert.deepEqual([r.ok, r.attack.ws, r.attack.testModifiers], [true, 40, [{ source: "gladiusUltra", value: 10 }]], "19: ws 40, +10 контакта");
  assert.deepEqual(r.attack.weapon, CLYPEUS_GLADIUS, "19: электрогладий 1к10+10 Э, БП 5, без бонуса Силы");
  assert.deepEqual(r.pcAction, { id: "other", type: "free", subtypes: ["attack"] }, "19: pcAction other/free/[attack]");
  assert.deepEqual(r.ordersThisTurn, [{ comrade: "K", order: "gladiusUltra", kind: "directive" }], "19: журнал директивы (D-141 «в»)");
  assert.deepEqual(r.comrade.turn.actions, [{ id: "standardAttack", mode: "melee" }], "19: товарищ тратит standardAttack (частичное)");
  const total = testTarget(r.attack.ws, [
    ...attackTestModifiers({ id: "standardAttack", mode: "melee" }).map((m) => m.value),
    ...r.attack.testModifiers.map((m) => m.value),
  ]).target;
  assert.equal(total, 60, "19: итог с +10 стандартной атаки ACTIONS — 60");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 20–21 (п. 5, п. 7.4–7.5): преторианец 55; вне контакта — без +10", () => {
  const r = GU({ comrade: K({ praetorian: true, state: "heavilyWounded", heal: { days: 7, wounds: 2, tests: 0 } }) });
  assert.deepEqual([r.attack.ws, r.attack.testModifiers.length], [55, 1], "20: ws 55 — ранение ББ не меняет (п. 1)");
  const total = testTarget(r.attack.ws, [10, ...r.attack.testModifiers.map((m) => m.value)]).target;
  assert.equal(total, 75, "20: итог 75");
  const out = GU({ contact: { distance: 20 } });
  assert.deepEqual([out.ok, out.attack.ws, out.attack.testModifiers], [true, 40, []], "21: вне контакта — testModifiers [], итог 50");
  assert.equal(testTarget(out.attack.ws, attackTestModifiers({ id: "standardAttack", mode: "melee" }).map((m) => m.value)).target, 50, "21: итог 50");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 22, 25–26 (п. 7.1–7.4): слух, допуск модели, цель", () => {
  assert.deepEqual(GU({ canHear: false }).code, "CANNOT_HEAR", "22: canHear false — CANNOT_HEAR");
  assert.throws(() => gladiusUltra({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true, targetInReach: true }),
    RangeError, "22: canHear не задан — RangeError");
  assert.deepEqual(GU({ comrade: K({ servitorKind: "pugnis" }) }).code, "ORDER_NOT_ALLOWED", "25: «Пугнис» — не «Клипей»");
  assert.deepEqual(GU({ comrade: OGRYN() }).code, "ORDER_NOT_ALLOWED", "25: огрин — не сервитор");
  assert.deepEqual(GU({ targetInReach: false }).code, "NO_TARGET", "26: враг вне зоны поражения — NO_TARGET, действие не тратится");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 23–24 (п. 6.1, [Ц17]): персонаж уже атаковал", () => {
  const r = GU({ pcTurn: { actions: [{ id: "standardAttack", mode: "melee" }] } });
  assert.deepEqual([r.ok, r.code], [false, "ATTACK_LIMIT"], "23: ATTACK_LIMIT, бюджет и журнал «Клипея» не тронуты");
  assert.equal(r.comrade, undefined, "23: бюджета товарища нет в отказе");
  const pcAction = ATTACK_ORDER_ACTION;
  const after = validateTurn({ actions: [pcAction, { id: "standardAttack", mode: "ranged" }] });
  assert.deepEqual(after.errors.map((e) => e.code), ["ATTACK_LIMIT"], "24: последующая атака персонажа — ATTACK_LIMIT (ACTIONS)");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 27 (п. 7.4, D-141 «в», ревью Q-224 B2/Q-226): директива не расходует квоту specialty", () => {
  const B = SERV("multitask", { id: "B" });
  const specB = (ordersThisTurn) => giveOrder({
    order: { id: "y", kind: "specialty", servitors: true }, comrade: B, contact: CONTACT, canDeliver: true,
    ordersThisTurn, exec: { id: "move", type: "half" },
  });
  const gu = GU();
  assert.equal(gu.ok, true, "27а: директива принята");
  assert.equal(specB(gu.ordersThisTurn).ok, true, "27а: затем неатакующий приказ специальности B — ok (directive не в лимите)");
  const withSpec = gladiusUltra({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true, canHear: true, targetInReach: true,
    ordersThisTurn: [{ comrade: "A", order: "x", kind: "specialty" }] });
  assert.equal(withSpec.ok, true, "27б: директива ok при принятом specialty A");
  assert.deepEqual(specB(withSpec.ordersThisTurn).code, "ORDER_LIMIT", "27б: второй приказ специальности — ORDER_LIMIT (квота израсходована)");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 28 (п. 6.3, [Ц18]): модификаторы атаки складывает вызывающая сторона", () => {
  const r = GU();
  assert.deepEqual(r.attack.testModifiers, [{ source: "gladiusUltra", value: 10 }], "28: выход тот же, превосходства в нём нет");
  const total = testTarget(r.attack.ws, [
    ...attackTestModifiers({ id: "standardAttack", mode: "melee" }).map((m) => m.value),
    ...r.attack.testModifiers.map((m) => m.value),
    10,
  ]).target;
  assert.equal(total, 70, "28: 40 + 10 + 10 + 10 = 70");
});

/* ───────────── п. 8: «Перехват» (кейсы 29–36, 42–43) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейс 29 (п. 8.1, [Ц14][Ц16]): приём директивы — контакт и бюджет", () => {
  const r = interdiction({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true });
  assert.deepEqual([r.ok, r.comrade.interdiction], [true, { spent: false }], "29: ok, interdiction { spent: false }");
  assert.deepEqual(r.comrade.turn.actions, [{ id: "other", type: "full", subtypes: [] }], "29: товарищ тратит полное other");
  assert.deepEqual(r.pcAction, { id: "other", type: "free", subtypes: [] }, "29: pcAction other/free/[]");
  assert.deepEqual(interdiction({ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 20 }, canDeliver: true }).code,
    "NOT_IN_CONTACT", "29: вне контакта — NOT_IN_CONTACT (общее правило)");
  assert.deepEqual(interdiction({ comrade: K({ turn: { actions: [{ id: "move", type: "half" }] } }), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true }).code,
    "COMRADE_NO_ACTIONS", "29: после частичного действия полное не помещается в бюджет");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 30–31 (п. 8.2, [Ц15], D-139 «в»–«д»): тест перехвата и перенаправление", () => {
  const active = interdiction({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true }).comrade;
  const t = interdictionTrigger({ comrade: active, roll: 35, charge: false });
  assert.deepEqual([t.triggered, t.success, t.hit.hits, t.comrade.interdiction.spent, t.redirect],
    [true, true, 1, true, undefined], "30: успех — hit { hits: 1, электрогладий }, spent, redirect нет");
  assert.deepEqual(t.hit.weapon, CLYPEUS_GLADIUS, "30: попадание электрогладием");
  const t2 = interdictionTrigger({ comrade: active, roll: 50, charge: true });
  assert.deepEqual([t2.triggered, t2.success, t2.hit, t2.redirect], [true, false, null, { to: "K" }], "31: провал — hit null, «Натиск» перенаправлен независимо от теста");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 32 (п. 8.2, D-139 «г»): один перехват на директиву", () => {
  const active = interdiction({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true }).comrade;
  const first = interdictionTrigger({ comrade: active, roll: 35, charge: false });
  const second = interdictionTrigger({ comrade: first.comrade, roll: 50, charge: true });
  assert.deepEqual(second, { triggered: false }, "32: директива исчерпана — «Натиск» E2 уходит в персонажа");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 33 (п. 8.2, D-014): цель и автопробел", () => {
  const pr = K({ praetorian: true, interdiction: { spent: false } });
  assert.deepEqual([interdictionTrigger({ comrade: pr, roll: 50, charge: false }).success,
    interdictionTrigger({ comrade: pr, roll: 97, charge: false }).success], [true, false], "33: преторианец — цель 55: 50 успех, 97 провал");
  const plain = K({ interdiction: { spent: false } });
  assert.deepEqual([interdictionTrigger({ comrade: plain, roll: 45, charge: false }).success,
    interdictionTrigger({ comrade: plain, roll: 2, charge: false }).success], [false, true], "33: без корпуса — цель 40: 45 провал, 02 успех");
  // B3 (ревью Q-253): границы D-014 закреплены тестом — 01 при цели ≤ 0 успех, 100 при цели ≥ 100 провал
  const down = K({ interdiction: { spent: false } });
  assert.deepEqual([interdictionTrigger({ comrade: down, roll: 1, charge: false,
    testModifiers: [{ source: "circumstance", value: -60 }] }).success,
    interdictionTrigger({ comrade: down, roll: 2, charge: false,
    testModifiers: [{ source: "circumstance", value: -60 }] }).success], [true, false],
    "33 (B3): цель −20 (ББ 40 − 60): бросок 01 — успех по D-014, 02 — провал");
  const up = K({ interdiction: { spent: false } });
  assert.deepEqual([interdictionTrigger({ comrade: up, roll: 99, charge: false,
    testModifiers: [{ source: "circumstance", value: 60 }] }).success,
    interdictionTrigger({ comrade: up, roll: 100, charge: false,
    testModifiers: [{ source: "circumstance", value: 60 }] }).success], [true, false],
    "33 (B3): цель 100 (ББ 40 + 60): 99 — успех, бросок 100 — провал по D-014");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 34 (п. 8.2–8.3): мёртвый сервитор и истечение директивы", () => {
  assert.deepEqual(interdictionTrigger({ comrade: K({ state: "dead", interdiction: { spent: false } }), roll: 35, charge: false }), { triggered: false }, "34: dead — не срабатывает");
  const expired = interdictionExpire(K({ interdiction: { spent: false } }));
  assert.deepEqual(expired.interdiction, undefined, "8.3: interdiction удалена");
  assert.deepEqual(interdictionTrigger({ comrade: expired, roll: 35, charge: false }), { triggered: false }, "34: после expire — не срабатывает");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 35 (п. 8.2, п. 4, D-139 «б»): перенаправленный «Натиск» — поле останавливает", () => {
  const t = interdictionTrigger({ comrade: K({ interdiction: { spent: false } }), roll: 50, charge: true });
  const hit = comradeHit(t.comrade, {}); // попадание «Натиска» по сервитору — единая точка п. 2
  assert.deepEqual([hit.absorbed, hit.comrade.state, hit.comrade.fieldSpent], [true, "healthy", true], "35: поле остановило перенаправленный «Натиск»");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 36 (п. 8.2): ошибки данных", () => {
  const active = K({ interdiction: { spent: false } });
  assert.throws(() => interdictionTrigger({ comrade: active, roll: 0, charge: false }), RangeError, "36: roll 0 — RangeError");
  assert.throws(() => interdictionTrigger({ comrade: active, roll: 35, charge: "yes" }), RangeError, "36: charge 'yes' — RangeError");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 43 (п. 8.2, D-141 «г», T-011): темнота действует, источники 'action'/'gladiusUltra' исключены", () => {
  const active = K({ interdiction: { spent: false } });
  assert.equal(interdictionTrigger({ comrade: active, roll: 30, charge: false, testModifiers: [{ source: "darkness", value: -20 }] }).success, false, "43: цель 20 — 30 провал");
  assert.equal(interdictionTrigger({ comrade: active, roll: 15, charge: false, testModifiers: [{ source: "darkness", value: -20 }] }).success, true, "43: 15 ≤ 20 — успех");
  assert.throws(() => interdictionTrigger({ comrade: active, roll: 35, charge: false, testModifiers: [{ source: "action", value: 10 }] }),
    RangeError, "43: source 'action' (модификатор действия, ACTIONS п. 4.1) — RangeError");
  assert.throws(() => interdictionTrigger({ comrade: active, roll: 35, charge: false, testModifiers: [{ source: "gladiusUltra", value: 10 }] }),
    RangeError, "43: source 'gladiusUltra' (+10 контакта, п. 7.5) — RangeError");
  // граница (T-011, ревью Q-232): 'action' — любое значение; обстоятельства не подпадают
  assert.throws(() => interdictionTrigger({ comrade: active, roll: 35, charge: false, testModifiers: [{ source: "action", value: 0 }] }),
    RangeError, "43: source 'action', value 0 — тоже RangeError");
  assert.equal(interdictionTrigger({ comrade: active, roll: 35, charge: false, testModifiers: [{ source: "surprise", value: 30 }] }).success, true,
    "43: source 'surprise' (обстоятельство) — допустим, 35 ≤ 70");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 42 (п. 6.1a, п. 8.1, ревью Q-217 B2): directiveCheck и CAPPED", () => {
  assert.deepEqual(interdiction({ comrade: K(), pcTurn: { actions: [], actionCaps: [{ source: "guardian", cap: "all" }] }, contact: CONTACT, canDeliver: true }).code,
    "CAPPED", "42: долг «Спасителя» — CAPPED, товарищ действие не тратит");
  const ok = interdiction({ comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true });
  assert.deepEqual([ok.ok, ok.pcAction], [true, { id: "other", type: "free", subtypes: [] }], "42: без ограничений — ok");
});

/* ───────────── п. 2.1a: укрытие раньше поля (кейсы 37–40, 45–47, D-141 «а») ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейсы 37, 45 (п. 2.1a, D-141 «а», ревью Q-217 B1/Q-224 B1): сквозной ARMOUR п. 7 → п. 2", () => {
  const raw10 = resolveArmourHit({ raw: 10, hit: { penCover: 0 }, comrade: { takeCover: true, K: 3 }, cover: SANDBAGS });
  assert.deepEqual([raw10.coverAP, raw10.comradeHit], [8, false], "37: raw 10 ≤ K 3 + ОБ 8 — укрытие остановило, comradeHit false");
  assert.equal(raw10.cover.main.wear, 1, "37: износ укрытия — 8 → 7 (ARMOUR)");
  const stop = comradeHit(K({ fieldSpent: false, takeCover: true }), { stoppedByCover: raw10.comradeHit === false });
  assert.deepEqual([stop.comrade.state, stop.absorbed, stop.comrade.fieldSpent], ["healthy", false, false], "37: поле не тратится — попадание до поля не дошло");
  const raw11 = resolveArmourHit({ raw: 11, hit: { penCover: 0 }, comrade: { takeCover: true, K: 3 }, cover: { main: { ap: 8 } } });
  assert.deepEqual([raw11.comradeHit, raw11.cover.main.wear], [false, 1], "45: raw 11 ≤ 11 — comradeHit false, мешки 8 → 7");
  const stop11 = comradeHit(K({ fieldSpent: false, takeCover: true }), { stoppedByCover: true });
  assert.deepEqual([stop11.comrade.state, stop11.absorbed, stop11.comrade.fieldSpent], ["healthy", false, false], "45: 11 — без изменений, поле цело");
  const raw12 = resolveArmourHit({ raw: 12, hit: { penCover: 0 }, comrade: { takeCover: true, K: 3 }, cover: { main: { ap: 8 } } });
  assert.deepEqual([raw12.comradeHit, raw12.cover.main.wear], [true, 1], "45: raw 12 > 11 — comradeHit true, мешки 8 → 7");
  const hit12 = comradeHit(K({ fieldSpent: false, takeCover: true }), { stoppedByCover: false });
  assert.deepEqual([hit12.absorbed, hit12.comrade.state, hit12.comrade.fieldSpent], [true, "healthy", true], "45: 12 — поле остановило");
});

test("OW-COMBAT-SPECIAL-COMRADES кейсы 38–39 (п. 2, D-141 «а»): после поля — ранение; преторианец — стадии", () => {
  const spent = K({ fieldSpent: true, takeCover: true });
  assert.deepEqual(comradeHit(spent, { stoppedByCover: true }).comrade.state, "healthy", "39: укрытие и при потраченном поле — без изменений");
  assert.deepEqual(comradeHit(spent, { stoppedByCover: false }).comrade.state, "wounded", "39: stoppedByCover false — wounded");
  const pr = comradeHit(K({ praetorian: true, fieldSpent: true, takeCover: true }), { stoppedByCover: false }).comrade;
  assert.deepEqual([pr.state, pr.heal], ["lightlyWounded", { days: 7, wounds: 1, tests: 0 }], "39: преторианец — lightlyWounded, heal {7, 1, 0}");
  const raw12 = resolveArmourHit({ raw: 12, hit: { penCover: 0 }, comrade: { takeCover: true, K: 3 }, cover: { main: { ap: 8 } } });
  const first = comradeHit(K({ fieldSpent: false, takeCover: true }), { stoppedByCover: raw12.comradeHit === false });
  const second = comradeHit(first.comrade, { stoppedByCover: false });
  assert.deepEqual([first.absorbed, second.comrade.state], [true, "wounded"], "38: raw 12 — поле остановило, затем ещё попадание — wounded");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 40 (п. 2.1a, допущение 7): мгновенное убийство и укрытие", () => {
  const c = K({ fieldSpent: false, takeCover: true });
  assert.deepEqual(comradeHit(c, { gmInstantKill: true, stoppedByCover: true }).comrade.state, "healthy", "40: укрытие раньше мгновенного убийства");
  const gm = comradeHit(c, { gmInstantKill: true, stoppedByCover: false });
  assert.deepEqual([gm.comrade.state, gm.comrade.fieldSpent], ["dead", false], "40: не прошедшее порог — dead, поле не тратится");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 46 (п. 2.1a, ревью Q-224 B1): условная обязательность stoppedByCover", () => {
  assert.throws(() => comradeHit(K({ takeCover: true, fieldSpent: false }), {}), RangeError, "46: takeCover true без входа — RangeError (без молчаливого false)");
  const noCover = comradeHit(K({ takeCover: false, fieldSpent: false }), {});
  assert.deepEqual([noCover.absorbed, noCover.comrade.fieldSpent], [true, true], "46: takeCover false, входа нет — как false, поле тратится");
});

test("OW-COMBAT-SPECIAL-COMRADES кейс 47 (п. 2.1a, ARMOUR п. 7, ревью Q-226 B1–B2): явный false принимается", () => {
  assert.throws(() => resolveArmourHit({ raw: 10, comrade: { takeCover: true, K: 3 }, cover: SANDBAGS }), RangeError, "47: ARMOUR кейс 68d — без hit.penCover RangeError");
  const r = comradeHit(K({ takeCover: true, fieldSpent: false }), { stoppedByCover: false });
  assert.deepEqual([r.absorbed, r.comrade.state], [true, "healthy"], "47: явный false принят — поле тратится");
});

/* ───────────── п. 6: проверка хода персонажа (кейс 41) ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES кейс 41 (п. 6.1, ACTIONS п. 2a, ревью Q-217 B2): CAPPED и SURPRISED", () => {
  assert.deepEqual(GU({ pcTurn: { actions: [], actionCaps: [{ source: "guardian", cap: "all" }] } }).code, "CAPPED", "41: долг «Спасителя» — CAPPED");
  assert.deepEqual(GU({ pcTurn: { actions: [], surprisedThisRound: true } }).code, "SURPRISED", "41: раунд внезапности (захвачен) — SURPRISED");
});

/* ───────────── п. 6: attackOrderCheck / directiveCheck напрямую ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES п. 6.1/6.1a: attackOrderCheck и directiveCheck", () => {
  assert.deepEqual(attackOrderCheck({ actions: [] }), { ok: true, pcAction: ATTACK_ORDER_ACTION }, "6.1: чистый ход — ok");
  assert.deepEqual(attackOrderCheck({ actions: [{ id: "standardAttack", mode: "melee" }] }).code, "ATTACK_LIMIT", "6.1: персонаж атаковал");
  assert.deepEqual(directiveCheck({ actions: [] }), { ok: true, pcAction: DIRECTIVE_ACTION }, "6.1a: чистый ход — ok");
  assert.equal(attackOrderCheck({ actions: [] }).pcAction.subtypes.includes("attack"), true, "6.1: подтип «Атака» появляется у персонажа");
  assert.deepEqual(directiveCheck({ actions: [] }).pcAction.subtypes, [], "6.1a: директива без подтипов — «Атаки» нет");
  assert.throws(() => attackOrderCheck({}), RangeError, "6.1: pcTurn без actions — RangeError");
});

/* ───────────── п. 5: данные «Клипея» ───────────── */

test("OW-COMBAT-SPECIAL-COMRADES п. 5 (D-139 «е» [Ц8]): данные ББ и электрогладия", () => {
  assert.deepEqual(CLYPEUS_WS, { base: 40, praetorian: 55 }, "5: ББ 40 / 55");
  assert.deepEqual([clypeusWS(K()), clypeusWS(K({ praetorian: true })), clypeusWS(K({ praetorian: true, state: "heavilyWounded" }))], [40, 55, 55], "5: ранение ББ не меняет");
  assert.deepEqual(CLYPEUS_GLADIUS, { id: "clypeusGladius", mode: "melee", damage: { dice: 1, faces: 10, flat: 10, addSb: false }, damageType: "energy", pen: 5, traits: { powerField: true, shocking: true } }, "5: 1к10+10 Э без бонуса Силы, БП 5, «Силовое поле», «Шоковое»");
});

test("OW-COMBAT-SPECIAL-COMRADES B-064/B5 (Q-258): heal null/массив/примитив — RangeError во всех трёх функциях", () => {
  const badHeal = [null, [], "heal", 5];
  for (const heal of badHeal) {
    assert.throws(() => healTick({ comrade: OGRYN({ state: "lightlyWounded", heal }), days: 1 }), RangeError,
      `B5: healTick heal ${JSON.stringify(heal)} — RangeError`);
    assert.throws(() => comradeHit(OGRYN({ state: "lightlyWounded", heal }), { stoppedByCover: false }), RangeError,
      `B5: comradeHit heal ${JSON.stringify(heal)} — RangeError`);
    assert.throws(() => healMedicae({ comrade: OGRYN({ state: "lightlyWounded", heal }), dos: 5 }), RangeError,
      `B5: healMedicae heal ${JSON.stringify(heal)} — RangeError`);
  }
  // woundTerm: null/массив — RangeError; отсутствие — первое ранение { days: 7, wounds: 1, tests: 0 }
  assert.throws(() => woundTerm(null), RangeError, "B5: woundTerm null — RangeError");
  assert.throws(() => woundTerm([]), RangeError, "B5: woundTerm массив — RangeError");
  assert.deepEqual(woundTerm(), { days: 7, wounds: 1, tests: 0 }, "B5: woundTerm() без счётчика — первое ранение");
  // testModifiers null/запись — RangeError (раньше null молча давал пустой список)
  const pr = K({ interdiction: { spent: false } });
  assert.throws(() => interdictionTrigger({ comrade: pr, roll: 35, charge: false, testModifiers: null }), RangeError, "B5: testModifiers null");
  assert.throws(() => interdictionTrigger({ comrade: pr, roll: 35, charge: false, testModifiers: {} }), RangeError, "B5: testModifiers запись");
});

// Q-263 №3 (C-071): gladiusUltra — contact-запись и верхний p; woundTerm — wounds/tests: undefined → 0, null → RangeError
test("OW-COMBAT-SPECIAL-COMRADES B-064/Q-263 (C-071): gladiusUltra contact/p, woundTerm heal.wounds/tests", () => {
  assert.throws(() => gladiusUltra({ comrade: K(), pcTurn: { actions: [] }, canDeliver: true, canHear: true, targetInReach: true,
    contact: Object.assign([], { distance: 1 }) }), RangeError, "gladiusUltra contact-массив — RangeError (Q-263 №3)");
  assert.throws(() => gladiusUltra(Object.assign([], { comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 },
    canDeliver: true, canHear: true, targetInReach: true })), RangeError, "gladiusUltra p-массив — RangeError");
  assert.throws(() => gladiusUltra(null), RangeError, "gladiusUltra(null) — RangeError (не TypeError)");
  // корректный контакт — прежний путь: бонус +10 при контакте
  const ok = gladiusUltra({ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true });
  assert.deepEqual(ok.attack.testModifiers, [{ source: "gladiusUltra", value: 10 }], "контакт в 1 м — бонус +10");
  // woundTerm: отсутствие счётчиков — 0 (первое ранение), явный null — RangeError (ruling аналитика)
  assert.deepEqual(woundTerm(undefined), { days: 7, wounds: 1, tests: 0 }, "без heal — прежнее поведение");
  assert.deepEqual(woundTerm({ days: 2, wounds: 1, tests: 1 }), { days: 7, wounds: 2, tests: 1 }, "с heal — прежнее поведение");
  assert.throws(() => woundTerm({ wounds: null }), RangeError, "heal.wounds null — RangeError (мутация «вернуть ?? 0» падает)");
  assert.throws(() => woundTerm({ tests: null }), RangeError, "heal.tests null — RangeError");
  assert.deepEqual(woundTerm({}), { days: 7, wounds: 1, tests: 0 }, "пустой heal — счётчики отсутствуют → 0");
});

// B-064 C-072 (ответ аналитика C-068): comrade — явный null не «товарища нет» (модуль уже требовал запись — правило зафиксировано тестом)
test("OW-COMBAT-SPECIAL-COMRADES C-072: comrade null/массив — RangeError (comradeHit), корректный вход — прежнее поведение", () => {
  assert.throws(() => comradeHit(null), (e) => e instanceof RangeError && e.message.includes("comrade должен быть объектом"), "comrade null — RangeError формы");
  assert.throws(() => comradeHit(Object.assign([], { state: "healthy" })), RangeError, "comrade-массив — RangeError");
  const r = comradeHit(OGRYN(), {});
  assert.equal(r.comrade.state, "lightlyWounded", "корректный вход — прежнее поведение (огрин: healthy → lightlyWounded)");
});

// B-064 C-075 (мутационная защита interdiction): форма входа проверяется ДО ранних отказов —
// декорированный массив вместо p и массив-контакт не «тихо» дают код отказа (CAPPED)
test("OW-COMBAT-SPECIAL-COMRADES C-075: interdiction — форма p и contact до CAPPED", () => {
  // декорированный массив вместо верхнего аргумента — RangeError (guard requireRecord)
  assert.throws(() => interdiction(Object.assign([], { comrade: K(), pcTurn: { actions: [] }, contact: CONTACT, canDeliver: true })),
    (e) => e instanceof RangeError && e.message.includes("interdiction"), "p-массив — RangeError формы");
  // массив-контакт + ход под долгом 'all' — RangeError формы контакта до CAPPED
  assert.throws(() => interdiction({ comrade: K(), pcTurn: { actions: [], actionCaps: [{ source: "surprised", cap: "all" }] }, contact: [], canDeliver: true }),
    (e) => e instanceof RangeError && e.message.includes("contact"), "contact-массив — RangeError до CAPPED");
  // прежний путь: корректный контакт с долгом 'all' — отказ CAPPED (не RangeError)
  assert.equal(interdiction({ comrade: K(), pcTurn: { actions: [], actionCaps: [{ source: "surprised", cap: "all" }] }, contact: CONTACT, canDeliver: true }).code, "CAPPED");
});
