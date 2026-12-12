/**
 * Тест-кейсы карточки OW-COMBAT-SUPPRESSION. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстуры карточки: Гвардеец СВ 25 / Лов 35 / Вос 31 («Стальные нервы»), Ветеран СВ 35 / Лов 35 / Вос 38
 * (+товарищ C), Комиссар СВ 45 / Лов 35, Орк СВ 26 / Лов 30 («В куче – сила!»), Криганец СВ 35,
 * Гретчин СВ 22 («В куче – сила!»), Стрелок (автоган 1/3/10), лазган М36 («Надёжное», 1/3/–),
 * лазбластер Станков (подключённое интегрированное, 1/–/4).
 * Осечки огня на подавление — через OW-COMBAT-JAMS (`resolveJam`); признак — событие `jam` с source 'attack'.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pinningTest, pinningRecovery, pinnedState, pinnedDbModifiers, pinnedMove, overwatchOrder, declareAreaAction, suppressionBurstMode,
  overwatchTrigger,
} from "../../system/module/data/suppression.mjs";
import { attackTestModifiers, validateTurn, aimAfter, canReact, actionHits } from "../../system/module/data/actions.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";
import { burstHits } from "../../system/module/data/burst-hits.mjs";

const turn = (actions, o = {}) => validateTurn({ actions, ...o });
const codes = (r) => r.errors.map((e) => e.code);
const ok = (r, msg) => assert.deepEqual(codes(r), [], msg);
const has = (r, code, msg) => assert.ok(codes(r).includes(code), `${msg}: ждали ${code}, есть ${codes(r).join(",") || "—"}`);
const sum = (list) => list.reduce((s, m) => s + m.value, 0);
const mods = (ctx) => sum(attackTestModifiers(ctx));
const SA = (mode = "ranged", extra = {}) => ({ id: "standardAttack", mode, ...extra });
const H = (id, extra = {}) => ({ id, type: "half", ...extra });
/** Товарищ: все пять признаков явно (false не подставляется). */
const comrade = (o = {}) => ({ inArea: false, pinned: false, immune: false, autoPass: false, engaged: false, ...o });
const nerves = [{ kind: "rerollPinning", source: "nervesOfSteel" }];
const iron = [{ kind: "ironDiscipline", source: "ironDiscipline" }];
/** События `resolveJam` для ствола (бросок 95 у очереди — осечка обычного оружия). */
const jamEvents = (weapon, roll = 95) => resolveJam({ kind: "burst", roll, testSuccess: false, weapon }).events;
const autogun = { id: "автоган", damage: null };

test("OW-COMBAT-SUPPRESSION: кейсы 1–2 (огонь на подавление −10/−20, переброс «Стальных нервов»)", () => {
  const r1 = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", rolls: [30, 12], grants: nerves, round: 2, shooterId: "s1" });
  assert.deepEqual([r1.target, r1.rolled, r1.finalRoll, r1.result, r1.self], [15, true, 12, "pass", "pass"], "1: цель 25 − 10 = 15 → провал 30, переброс 12 → pass");
  assert.equal(r1.pinned, null);
  const r2a = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "fullAuto", rolls: [5], grants: nerves, round: 2, shooterId: "s1" });
  assert.deepEqual([r2a.target, r2a.result, r2a.self], [5, "pass", "pass"], "2: цель 25 − 20 = 5, бросок 05 → pass");
  const r2b = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "fullAuto", rolls: [6, 40], grants: nerves, round: 2, shooterId: "s1" });
  assert.deepEqual([r2b.target, r2b.finalRoll, r2b.result, r2b.self], [5, 40, "fail", "fail"], "2: бросок 06 → провал, переброс 40 → fail");
  assert.deepEqual(r2b.pinned, { since: 2, byId: "s1" }, "2: fail → pinned");
});

test("OW-COMBAT-SUPPRESSION: кейсы 10, 11, 11a (криганцы D-074 «в», «В куче – сила!»)", () => {
  const ext = [{ source: "письмена", value: 10 }, { source: "самолёты", value: -10 }];
  const krieg = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "fullAuto", kriegDoctrine: true, external: ext, rolls: [10], round: 1, shooterId: "s" });
  assert.equal(krieg.target, 45, "10: −20 и −10 отброшены, +10 сохранён → 35 + 10");
  const veteran = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "fullAuto", external: ext, rolls: [10], round: 1, shooterId: "s" });
  assert.equal(veteran.target, 15, "10: 35 − 20 − 10 + 10 = 15");
  assert.equal(pinningTest({ wp: 26, source: "suppressingFire", burstMode: "semiAuto", external: [{ source: "waaagh", value: 30 }], rolls: [10], round: 1, shooterId: "s" }).target, 46, "11: 26 − 10 + 30");
  const g11a = pinningTest({ wp: 22, source: "suppressingFire", burstMode: "semiAuto", external: [{ source: "гретчины", value: 20 }], rolls: [25], round: 1, shooterId: "s" });
  assert.deepEqual([g11a.target, g11a.result, g11a.self], [32, "pass", "pass"], "11a: 22 − 10 + 20, бросок 25 → pass");
  const g11a2 = pinningTest({ wp: 22, source: "suppressingFire", burstMode: "semiAuto", rolls: [25], round: 1, shooterId: "s" });
  assert.deepEqual([g11a2.target, g11a2.result, g11a2.self], [12, "fail", "fail"], "11a: орки гретчину бонуса не дают → 12, fail");
});

test("OW-COMBAT-SUPPRESSION: кейсы 3, 3a, 3b, 4 (осечка — тестов нет; интегрированное, высшее качество, «Надёжное»)", () => {
  const jam3 = jamEvents(autogun);
  assert.ok(jam3.some((e) => e.type === "jam" && e.source === "attack"), "3: событие jam (source attack)");
  assert.deepEqual(suppressionBurstMode([{ burstMode: "semiAuto", events: jam3 }]), { tests: false, burstMode: null }, "3: осечка → тестов подавления нет");

  const r3a = resolveJam({ kind: "burst", roll: 95, testSuccess: false, weapon: { id: "лазбластер Станков", integrated: "connected", damage: null } });
  assert.deepEqual([r3a.jammed, r3a.forcedMiss, r3a.fatigue], [false, true, 1], "3a: JAMS — jammed false, forcedMiss, усталость 1");
  assert.ok(r3a.events.some((e) => e.type === "jam" && e.source === "attack"), "3a: событие jam есть");
  assert.deepEqual(suppressionBurstMode([{ burstMode: "fullAuto", events: r3a.events }]), { tests: false, burstMode: null }, "3a: не jammed, но событие jam → тестов нет");

  const r3b = resolveJam({ kind: "burst", roll: 95, testSuccess: false, weapon: { id: "автоган", quality: "best", damage: null } });
  assert.deepEqual([r3b.jammed, r3b.forcedMiss, r3b.events.length], [false, true, 0], "3b: высшее качество — промах без осечки");
  assert.deepEqual(suppressionBurstMode([{ burstMode: "semiAuto", events: r3b.events }]), { tests: true, burstMode: "semiAuto" }, "3b: все в области делают тест −10");
  assert.equal(pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", rolls: [10], round: 1, shooterId: "s" }).target, 15, "3b: Гвардеец 15");

  const r4 = resolveJam({ kind: "burst", roll: 95, testSuccess: false, weapon: { id: "лазган М36", reliable: true, damage: null } });
  assert.deepEqual([r4.jammed, r4.forcedMiss, r4.events.length], [false, false, 0], "4: М36 «Надёжное» — не осечка (защищено)");
  assert.deepEqual(suppressionBurstMode([{ burstMode: "semiAuto", events: r4.events }]), { tests: true, burstMode: "semiAuto" }, "4: все в области делают тест −10");
  const miss4 = burstHits({ mode: "semi", rof: 3, roll: 95, target: 20, reliable: true, unreliable: false });
  assert.deepEqual([miss4.success, miss4.hits, miss4.jammed], [false, 0, false], "4: промах, 0 попаданий");
  assert.equal(pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", rolls: [10], round: 1, shooterId: "s" }).target, 15, "4: Гвардеец 15");
});

test("OW-COMBAT-SUPPRESSION: кейсы 5, 6, 25, 22, 22a (кто бросает; два оружия D-076 «в»)", () => {
  assert.deepEqual(suppressionBurstMode([{ burstMode: "semiAuto", events: [] }]), { tests: true, burstMode: "semiAuto" }, "5: автоган выстрелил без осечки");
  assert.equal(actionHits("suppressingFire", { mode: "ranged", rof: 3, success: true, dos: 1, hitMultiplier: 1 }), 1, "5: 1 СУ → 1 попадание по Ветерану");
  assert.equal(pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [10], round: 1, shooterId: "s" }).target, 25, "5: Ветеран 25");
  assert.equal(pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", rolls: [10], round: 1, shooterId: "s" }).target, 15, "5: Гвардеец 15");
  assert.equal(pinningTest({ wp: 45, source: "suppressingFire", burstMode: "semiAuto", rolls: [10], round: 1, shooterId: "s" }).target, 35, "5: Комиссар 35 (союзник тоже)");

  assert.equal(pinningTest({ wp: 26, source: "overwatch", rolls: [10], round: 1, shooterId: "v" }).target, 26, "6: Орк 26 (контроль +0)");
  assert.equal(pinningTest({ wp: 25, source: "overwatch", rolls: [10], round: 1, shooterId: "v" }).target, 25, "6: Гвардеец 25");

  assert.equal(pinningTest({ wp: 26, source: "other", rolls: [10], round: 1, shooterId: "r" }).target, 26, "25: «Скоординированный огонь» — other, +0 → 26");

  assert.deepEqual(
    suppressionBurstMode([{ burstMode: "semiAuto", events: [] }, { burstMode: "fullAuto", events: [] }]),
    { tests: true, burstMode: "fullAuto" }, "22: оба выстрелили → один тест на персонажа, сложность −20",
  );
  assert.equal(pinningTest({ wp: 25, source: "suppressingFire", burstMode: "fullAuto", rolls: [10], round: 1, shooterId: "s" }).target, 5, "22: Гвардеец 25 − 20 = 5");
  const jamFull = jamEvents(autogun);
  assert.deepEqual(
    suppressionBurstMode([{ burstMode: "fullAuto", events: jamFull }, { burstMode: "semiAuto", events: [] }]),
    { tests: true, burstMode: "semiAuto" }, "22a: длинная дала осечку, короткая выстрелила → сложность −10",
  );
  assert.deepEqual(
    suppressionBurstMode([{ burstMode: "fullAuto", events: jamFull }, { burstMode: "semiAuto", events: jamEvents({ id: "лазган", damage: null }) }]),
    { tests: false, burstMode: null }, "22a: осечка у обоих → тестов нет",
  );
});

test("OW-COMBAT-SUPPRESSION: кейсы 7, 7a (очерёдность контроля: Ловкость, «Неусыпный страж», «Аккатран»)", () => {
  assert.deepEqual(overwatchOrder({ ag: 35 }, { ag: 30 }), { first: "ow", opposed: null }, "7: Лов 35 > Лов 30 — Ветеран первым, выстрел до движения");
  assert.deepEqual(overwatchOrder({ ag: 35 }, { ag: 35 }), { first: null, opposed: { owTarget: 35, otherTarget: 35, outcome: null, winner: null } }, "7: равенство → состязательный тест Ловкости");
  assert.deepEqual(overwatchOrder({ ag: 35, per: 38, vigilant: true }, { ag: 35 }), { first: "ow", opposed: null }, "7a: Восприятие 38 > Лов 35 → Ветеран первым");
  const r7a = overwatchOrder({ ag: 35, accatran: true }, { ag: 35 });
  assert.deepEqual([r7a.first, r7a.opposed.owTarget, r7a.opposed.otherTarget], [null, 45, 35], "7a: цели состязательного 35 + 10 = 45 против 35");
  const r7r = overwatchOrder({ ag: 35, accatran: true, roll: 30 }, { ag: 35, roll: 50 });
  assert.deepEqual([r7r.first, r7r.opposed.outcome, r7r.opposed.winner], ["ow", "win", "ow"], "7a: состязательный разрешён (30 ≤ 45 против 50 > 35)");
});

test("OW-COMBAT-SUPPRESSION: кейсы 8, 9, 24 (отмена и срок контроля; подавление контролирующего)", () => {
  assert.equal(aimAfter({ aim: null, overwatch: true }, { kind: "reaction", skill: "dodge" }).overwatch, false, "8: уклонение снимает контроль");
  assert.equal(aimAfter({ aim: null, overwatch: true }, { kind: "action", id: "talk", free: true }).overwatch, true, "8: свободное действие не снимает");
  assert.equal(aimAfter({ aim: null, overwatch: true }, { kind: "reaction", skill: "dodge" }, { lockOn: true }).overwatch, true, "8: «Несбиваемый прицел» — уклонение не сбивает");
  // 9: срок — до начала следующего хода (учёт раундов — вызывающая сторона, п. 3.2); срабатывает один раз
  const fired = aimAfter({ aim: null, overwatch: true }, { kind: "overwatchFire" });
  assert.deepEqual([fired.overwatch, fired.aim], [false, null], "9: выстрел один раз — контроль окончен");

  const owState = aimAfter({ aim: null }, { kind: "action", id: "overwatch" });
  assert.equal(owState.overwatch, true, "24: контроль объявлен");
  const r24 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 2, shooterId: "e" });
  assert.equal(r24.self, "fail", "24: контролирующего подавили — контроль не отменяется (п. 3.3, это не действие)");
  assert.equal(mods({ id: "overwatch", overwatchAction: "semiAuto" }) + sum(pinnedDbModifiers()), -20, "24: выстрел +0 − 20");
  has(turn([{ id: "overwatch" }], { actionCaps: pinnedState({ inCover: true, coverNearby: true }).actionCaps }), "CAPPED", "24: подавленный новый контроль объявить не может");
});

test("OW-COMBAT-SUPPRESSION: кейсы 12, 16, 21, 26 (невосприимчивость, уже подавленный, вовлечённый, PINNED_ENGAGE)", () => {
  // 12: «Бесстрашие» / «Неистовство» / «Потустороннее» — владелец передаёт immune
  const r12 = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", immune: true, rolls: [50] });
  assert.deepEqual([r12.rolled, r12.self], [false, "immune"], "12: immune — теста нет");
  assert.equal(pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", immune: true, autoPass: true, rolls: [50] }).self, "immune", "12: immune главнее autoPass");

  assert.deepEqual(pinnedMove({ engagesEnemy: false }), { ok: true }, "16: движение без контакта — можно");
  assert.deepEqual(pinnedMove({ engagesEnemy: true }), { ok: false, code: "PINNED_ENGAGE" }, "16: move в контакт с врагом — PINNED_ENGAGE (сам вступить нельзя; втянут врагом — снято вызывающей стороной)");
  const r16 = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", engaged: true, alreadyPinned: true, rolls: [50] });
  assert.deepEqual([r16.rolled, r16.self], [false, "noChange"], "16: вовлечённый подавленным не становится (п. 1.3)");

  const r21 = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", alreadyPinned: true, rolls: [50] });
  assert.deepEqual([r21.rolled, r21.self], [false, "noChange"], "21: уже подавленный теста не делает; обстрел засчитан — тест снятия в конце хода без укрытия +0");

  const r26 = pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", engaged: true, rolls: [50] });
  assert.deepEqual([r26.rolled, r26.self], [false, "noChange"], "26: персонаж в ближнем бою — noChange, не подавлен");
});

test("OW-COMBAT-SUPPRESSION: кейсы 13, 13a, 14 (состояние подавленного: caps, −20 к ДБ, укрытие)", () => {
  const st13 = pinnedState({ inCover: true, coverNearby: true });
  assert.deepEqual(st13, { constraint: "stayInCover", actionCaps: [{ source: "pinned", cap: "oneHalf" }], moveGoal: null }, "13: в укрытии — одно частичное, из укрытия не выходит (кроме отступления)");
  ok(turn([SA("ranged")], { actionCaps: st13.actionCaps }), "13: standardAttack — ok");
  has(turn([SA("ranged"), H("aim")], { actionCaps: st13.actionCaps }), "CAPPED", "13: второе частичное — CAPPED");
  has(turn([{ id: "suppressingFire" }], { actionCaps: st13.actionCaps }), "CAPPED", "13: огонь на подавление (полное) — CAPPED");
  ok(turn([{ id: "evasion", type: "reaction", skill: "dodge" }], { actionCaps: st13.actionCaps }), "13: реакции — как обычно (вне бюджета)");
  assert.equal(canReact({ ownTurnDone: true }, { kind: "evasion", skill: "dodge", attackId: "A" }).ok, true, "13: уклонение в чужой ход разрешено");
  assert.equal(mods({ id: "standardAttack", mode: "ranged" }) + sum(pinnedDbModifiers()), -10, "13: модификатор +10 − 20 = −10");
  assert.equal(mods({ id: "semiAuto" }) + sum(pinnedDbModifiers()), -20, "13a: +0 − 20 = −20");

  const st14 = pinnedState({ inCover: false, coverNearby: true });
  assert.deepEqual(st14, { constraint: "seekCover", actionCaps: [{ source: "pinned", cap: "oneHalf", only: ["move"] }], moveGoal: "nearestCover" }, "14: не в укрытии — только move к ближайшему");
  has(turn([SA("ranged")], { actionCaps: st14.actionCaps }), "CAPPED", "14: только move");
  ok(turn([H("move")], { actionCaps: st14.actionCaps }), "14: move к укрытию — ok");
  const st14b = pinnedState({ inCover: false, coverNearby: false });
  assert.deepEqual([st14b.constraint, st14b.moveGoal], ["withdraw", "awayFromSuppressor"], "2.3: укрытия нет — прочь от источника подавления (D-118 «в»)");
});

test("OW-COMBAT-SUPPRESSION: кейсы 15, 15a, 15b (снятие тестом в конце хода, +30 одно)", () => {
  const r15a = pinningRecovery({ wp: 25, inCover: true, notFiredUpon: false, rolls: [50], grants: nerves });
  assert.deepEqual([r15a.target, r15a.finalRoll, r15a.result, r15a.removed], [55, 50, "pass", true], "15: в укрытии 55 → снято со следующего хода");
  const r15b = pinningRecovery({ wp: 25, inCover: false, notFiredUpon: false, rolls: [50, 20], grants: nerves });
  assert.deepEqual([r15b.target, r15b.finalRoll, r15b.result, r15b.removed], [25, 20, "pass", true], "15: не в укрытии, стреляли → 25, провал 50, переброс 20 → снято");
  const r15c = pinningRecovery({ wp: 25, inCover: false, notFiredUpon: true, rolls: [50], grants: nerves });
  assert.deepEqual([r15c.target, r15c.result, r15c.removed], [55, "pass", true], "15: не в укрытии, не стреляли → 55, снято");
  assert.equal(pinningRecovery({ wp: 25, inCover: true, notFiredUpon: true, rolls: [50], grants: nerves }).target, 55, "15a: облегчение одно — 25 + 30 = 55 (не +60)");
  const r15d = pinningRecovery({ wp: 25, inCover: false, notFiredUpon: false, rolls: [40, 60], grants: nerves });
  assert.deepEqual([r15d.target, r15d.finalRoll, r15d.result, r15d.removed], [25, 60, "fail", false], "15b: стреляли во время прошлого хода (D-076 «б») → цель 25, переброс 60 → провал");
  const r15e = pinningRecovery({ wp: 25, inCover: false, notFiredUpon: true, rolls: [40], grants: nerves });
  assert.deepEqual([r15e.target, r15e.result, r15e.removed], [55, "pass", true], "15b: стреляли только до начала прошлого хода → notFiredUpon → 55, снято");
});

test("OW-COMBAT-SUPPRESSION: кейсы 17, 17a, 17b, 19 (товарищ: подавление, повторное, снятие, невосприимчивый)", () => {
  const r17 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 3, shooterId: "s", comrade: comrade({ inArea: true }) });
  assert.deepEqual([r17.target, r17.result, r17.self, r17.comrade], [25, "fail", "fail", "fail"], "17: C подавлен из броска персонажа");
  assert.deepEqual(r17.pinned, { since: 3, byId: "s" });
  assert.deepEqual(pinnedState({ inCover: false, coverNearby: true, isComrade: true }),
    { constraint: null, actionCaps: [{ source: "pinned", cap: "oneHalf", only: ["move"] }], moveGoal: "nearestCover" }, "17: C не в укрытии — только move к укрытию");
  assert.deepEqual(pinnedState({ inCover: true, coverNearby: false, isComrade: true }),
    { constraint: null, actionCaps: [{ source: "pinned", cap: "none" }], moveGoal: null }, "17: C в укрытии — не действует");

  const r17a = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [20], comrade: comrade({ inArea: true }) });
  assert.deepEqual([r17a.result, r17a.comrade], ["pass", "pass"], "17a: тест пройден — C не подавлен");
  const r17a2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [20], comrade: comrade({ inArea: true, pinned: true }) });
  assert.deepEqual([r17a2.rolled, r17a2.comrade], [true, "noChange"], "17a: C уже подавлен — успех нового теста старое состояние не снимает (снятие — п. 5.5)");

  const rec17b = pinningRecovery({ wp: 35, inCover: true, notFiredUpon: true, rolls: [20] });
  assert.equal(rec17b.removed, true, "17b: тест снятия успешен — снято у обоих (D-074 «г», состояние товарища повторяет персонажа)");
  // приказ «Встать, трусы!» снимает с C независимо от персонажа (п. 2.6) — pinned C = null на вызывающей стороне

  const r19 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 4, shooterId: "s", comrade: comrade({ inArea: true, immune: true }) });
  assert.deepEqual([r19.self, r19.comrade], ["fail", "immune"], "19: «К демону в пасть» — C не подавлен и действует");
});

test("OW-COMBAT-SUPPRESSION: кейсы 18, 21a («Железная дисциплина» — провал товарища только на дубле)", () => {
  const r18a = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [47], grants: iron, round: 2, shooterId: "s", comrade: comrade({ inArea: true }) });
  assert.deepEqual([r18a.result, r18a.comrade], ["fail", "pass"], "18: провал 47, не дубль — C не подавлен");
  const r18b = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [44], grants: iron, round: 2, shooterId: "s", comrade: comrade({ inArea: true }) });
  assert.deepEqual([r18b.result, r18b.comrade], ["fail", "fail"], "18: провал 44 — дубль, C подавлен");
  const r18c = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [100], grants: iron, round: 2, shooterId: "s", comrade: comrade({ inArea: true }) });
  assert.deepEqual([r18c.result, r18c.comrade], ["fail", "pass"], "18: 100 — провал (D-014), но не дубль (D-013) — C не подавлен");

  const r21a1 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", alreadyPinned: true, rolls: [44], grants: iron, comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21a1.rolled, r21a1.target, r21a1.self, r21a1.comrade], [true, 25, "noChange", "fail"], "21a: Ветеран остаётся подавленным; 44 — дубль → C подавлен");
  const r21a2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", alreadyPinned: true, rolls: [47], grants: iron, comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21a2.self, r21a2.comrade], ["noChange", "pass"], "21a: 47 — не дубль → C свободен");
});

test("OW-COMBAT-SUPPRESSION: кейсы 20, 20a, 20b, 20c (сервитор: autoPass, followsController)", () => {
  const r20 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 2, shooterId: "m", comrade: comrade({ inArea: true, autoPass: true }) });
  assert.deepEqual([r20.target, r20.rolled, r20.finalRoll, r20.result, r20.self, r20.comrade, r20.followsController], [25, true, 60, "fail", "fail", "pass", true], "20: сервитор не подавлен, но следует за подавленным хозяином");

  const r20a = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, comrade: comrade({ inArea: true, autoPass: true }) });
  assert.deepEqual([r20a.rolled, r20a.self, r20a.comrade, r20a.followsController], [false, null, "pass", false], "20a: машиновед вне области, не подавлен");
  const r20a2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, alreadyPinned: true, comrade: comrade({ inArea: true, autoPass: true }) });
  assert.deepEqual([r20a2.rolled, r20a2.self, r20a2.comrade, r20a2.followsController], [false, null, "pass", true], "20a: машиновед вне области, уже подавлен — сервитор следует");

  const r20b = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 2, shooterId: "m", comrade: comrade({ inArea: false, autoPass: true }) });
  assert.deepEqual([r20b.target, r20b.self, r20b.comrade, r20b.followsController], [25, "fail", null, true], "20b: сервитор вне области — исхода нет, следование есть");

  const r20c = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", alreadyPinned: true, immune: true, comrade: comrade({ inArea: true, autoPass: true }) });
  assert.deepEqual([r20c.rolled, r20c.self, r20c.comrade, r20c.followsController], [false, "immune", "pass", false], "20c: наступило «Неистовство» — подавление снято, следования нет");
});

test("OW-COMBAT-SUPPRESSION: кейсы 21b, 21c, 21d, 21e, 21f (раздельные исходы self и comrade)", () => {
  const r21b1 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", immune: true, rolls: [44], comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21b1.rolled, r21b1.target, r21b1.self, r21b1.comrade], [true, 25, "immune", "fail"], "21b: сержант невосприимчив, C подавлен из его броска");
  const r21b2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", immune: true });
  assert.deepEqual([r21b2.rolled, r21b2.self, r21b2.comrade], [false, "immune", null], "21b: без C — броска нет");

  const r21c = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", engaged: true, rolls: [20], comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21c.result, r21c.self, r21c.comrade], ["pass", "noChange", "pass"], "21c: Ветеран вовлечён — noChange; C не подавлен");

  const r21d1 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, rolls: [60], comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21d1.rolled, r21d1.self, r21d1.comrade], [true, null, "fail"], "21d: Ветеран вне области — исхода нет; C подавлен");
  assert.equal(r21d1.pinned, null, "21d: только self меняет состояние персонажа");
  const r21d2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, comrade: comrade({ inArea: true, pinned: true }) });
  assert.deepEqual([r21d2.rolled, r21d2.comrade], [false, "noChange"], "21d: C уже подавлен — броска нет");

  const r21e1 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, comrade: comrade({ inArea: true, engaged: true }) });
  assert.deepEqual([r21e1.rolled, r21e1.self, r21e1.comrade], [false, null, "noChange"], "21e: вовлечённый C не тестируемый и не подавляется");
  const r21e2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 2, shooterId: "x", comrade: comrade({ inArea: true, engaged: true }) });
  assert.deepEqual([r21e2.target, r21e2.self, r21e2.comrade], [25, "fail", "noChange"], "21e: Ветеран в области — подавлен, C вовлечён — нет");

  const r21f1 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, rolls: [60], comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21f1.rolled, r21f1.target, r21f1.self, r21f1.comrade], [true, 25, null, "fail"], "21f: бросок за C — провал 60 → C подавлен");
  const r21f2 = pinningTest({ wp: 35, source: "suppressingFire", burstMode: "semiAuto", inArea: false, rolls: [25], comrade: comrade({ inArea: true }) });
  assert.deepEqual([r21f2.rolled, r21f2.comrade], [true, "pass"], "21f: бросок 25 → C свободен");
});

test("OW-COMBAT-SUPPRESSION: кейс 23 (страж в контакте — сектор 90°)", () => {
  assert.deepEqual(declareAreaAction({ kind: "overwatch", arcDeg: 90, action: "standardAttack" }), { kind: "overwatch", arcDeg: 90, action: "standardAttack" }, "23: контроль сектора 90°");
  assert.deepEqual(declareAreaAction({ kind: "suppressingFire", arcDeg: 90 }), { kind: "suppressingFire", arcDeg: 90 }, "23: огонь на подавление 90°");
  assert.deepEqual(declareAreaAction({ kind: "overwatch", arcDeg: 45, action: "semiAuto", condition: "враг в коридоре" }),
    { kind: "overwatch", arcDeg: 45, action: "semiAuto", condition: "враг в коридоре" }, "3.1: действие и условие срабатывания");
});

test("OW-COMBAT-SUPPRESSION: кейс 27 (ошибки данных — RangeError ×7)", () => {
  assert.throws(() => pinningTest({ wp: 25, source: "artillery", rolls: [50] }), RangeError, "source вне списка");
  assert.throws(() => pinningTest({ wp: 25, source: "suppressingFire", rolls: [50] }), RangeError, "suppressingFire без burstMode");
  assert.throws(() => pinningTest({ wp: 25, source: "suppressingFire", burstMode: "single", rolls: [50] }), RangeError, "burstMode вне списка");
  assert.throws(() => pinningTest({ wp: 25, source: "overwatch", difficulty: -10, rolls: [50] }), RangeError, "difficulty при overwatch");
  assert.throws(() => pinningTest({ wp: 25, source: "suppressingFire", burstMode: "semiAuto", difficulty: -10, rolls: [50] }), RangeError, "difficulty при suppressingFire");
  assert.throws(() => pinningTest({ wp: 25, source: "other", difficulty: 15, rolls: [50] }), RangeError, "difficulty не кратна 10");
  assert.throws(() => pinningTest({ wp: 25, source: "other", difficulty: 70, rolls: [50] }), RangeError, "difficulty вне −60…+60");
  assert.throws(() => pinningTest({ wp: 25, source: "other", external: [{ source: "x", value: "10" }], rolls: [50] }), RangeError, "нечисловой external.value");
  assert.throws(() => pinningTest({ wp: 101, source: "overwatch", rolls: [50] }), RangeError, "wp вне 0…100");
  assert.throws(() => declareAreaAction({ kind: "overwatch", arcDeg: 45, action: "allOut" }), RangeError, "контроль с выбранным allOut");
  assert.throws(() => declareAreaAction({ kind: "overwatch", arcDeg: 60, action: "standardAttack" }), RangeError, "arcDeg 60");
  assert.throws(() => declareAreaAction({ kind: "artillery", arcDeg: 45, action: "standardAttack" }), RangeError, "kind вне списка");
  assert.throws(() => pinningTest({ wp: 25, source: "other", rolls: [30, 12, 55], grants: nerves }), RangeError, "второй переброс одного теста");
  // смежные ошибки данных: бросок обязателен, переброс по гранту обязателен
  assert.throws(() => pinningTest({ wp: 25, source: "other" }), RangeError, "тестируемый есть — броска нет");
  assert.throws(() => pinningTest({ wp: 25, source: "other", rolls: [50], grants: nerves }), RangeError, "провал при гранте переброса без rolls[1]");
  assert.throws(() => pinningTest({ wp: 25, source: "other", rolls: [50] }), RangeError);
  assert.throws(() => overwatchOrder({ ag: 35, vigilant: true }, { ag: 35 }), RangeError, "«Неусыпный страж» без Восприятия");
  assert.throws(() => overwatchOrder({ ag: 35, roll: 30 }, { ag: 35 }), RangeError, "брошена только одна сторона");
  assert.throws(() => suppressionBurstMode([]), RangeError, "пустой список выстрелов");
  assert.throws(() => suppressionBurstMode([{ burstMode: "single", events: [] }]), RangeError, "burstMode вне списка");
});

/* ───────────── п. 3.2: срабатывание при долге «Спасителя» (D-134 «б», кейс 28) ───────────── */

test("OW-COMBAT-SUPPRESSION кейс 28 (п. 3.2, D-134 «б»): срабатывание контроля при долге «Спасителя» — CAPPED, контроль сохранён, истекает обычно", () => {
  // Раунд N: реакция «Спасителя» вне хода, затем в свой ход — объявление контроля
  const declared = aimAfter({ overwatch: false }, { kind: "action", id: "overwatch" });
  assert.deepEqual([declared.aim, declared.overwatch], [null, true], "28: контроль объявлен");
  // Раунд N+1, долг «Спасителя»: враг входит в сектор до хода Ветерана → canActOutOfTurn → CAPPED
  const ow = { aim: null, overwatch: true };
  const caps = [{ source: "guardian", cap: "all" }];
  const r = overwatchTrigger({ actionCaps: caps });
  assert.deepEqual(r, { ok: false, code: "CAPPED" }, "28: выстрела нет");
  assert.deepEqual(ow, { aim: null, overwatch: true }, "28: контроль НЕ снят (не срабатывание — aimAfter не вызывается)");
  // …истекает как обычно в начале следующего хода персонажа (срок — до начала следующего хода); снятие — вызывающая сторона
  // без долга — выстрел разрешён: срабатывание, aimAfter { kind: 'overwatchFire' } снимает контроль
  assert.deepEqual(overwatchTrigger({}), { ok: true }, "28: без долга — выстрел");
  assert.deepEqual(aimAfter(ow, { kind: "overwatchFire" }), { aim: null, overwatch: false, aimApplied: 0 }, "28: выстрел снимает контроль");
  // иной порядок (раунд N): контроль объявлен, затем в том же раунде реакция «Спасителя» — снята реакцией сразу (п. 3.3)
  assert.deepEqual(aimAfter({ aim: null, overwatch: true }, { kind: "reaction" }), { aim: null, overwatch: false, aimApplied: 0 }, "28: реакция снимает контроль сразу");
  assert.throws(() => overwatchTrigger({ actionCaps: [{ source: "s1", cap: "half" }] }), RangeError, "28: чужой cap вне хода не передаётся как 'all' — контракт п. 2a");
});

// B-064 C-068 (критерии Q-263): верхние записи и массивы-поля — null/чужие формы — RangeError
test("OW-COMBAT-SUPPRESSION B-064/C-068: верхние записи, grants/external/rolls/events — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { source: "overwatch" }), "ctx", 7]) {
    assert.throws(() => pinningTest(bad), RangeError, `pinningTest ${String(typeof bad)} — RangeError`);
    assert.throws(() => pinningRecovery(bad), RangeError, `pinningRecovery ${String(typeof bad)} — RangeError`);
    assert.throws(() => declareAreaAction(bad), RangeError, `declareAreaAction ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => overwatchOrder(null, { ag: 30 }), RangeError, "overwatchOrder ow null — RangeError");
  assert.throws(() => overwatchOrder({ ag: 30 }, null), RangeError, "overwatchOrder other null — RangeError");
  assert.throws(() => overwatchOrder(Object.assign([], { ag: 30 }), { ag: 30 }), RangeError, "ow-массив — RangeError");
  assert.throws(() => pinnedState(null), RangeError, "pinnedState null — RangeError");
  assert.throws(() => pinnedState(Object.assign([], { inCover: true, coverNearby: false })), RangeError, "pinnedState-массив — RangeError");
  assert.throws(() => overwatchTrigger(null), RangeError, "overwatchTrigger null — RangeError");
  assert.throws(() => pinningTest({ source: "overwatch", wp: 40, rolls: null }), (e) => e instanceof RangeError && e.message.includes("ctx.rolls должен быть"), "rolls null — RangeError формы (мутация «вернуть ?? []» даёт другой отказ — падает)");
  assert.throws(() => pinningTest({ source: "overwatch", wp: 40, grants: null }), RangeError, "grants null — RangeError");
  assert.throws(() => pinningRecovery({ wp: 40, inCover: true, notFiredUpon: true, external: null }), RangeError, "external null — RangeError");
  assert.throws(() => pinningRecovery({ wp: 40, inCover: true, notFiredUpon: true, rolls: null }), RangeError, "recovery rolls null — RangeError");
  assert.throws(() => suppressionBurstMode([{ burstMode: "fullAuto", events: null }]), RangeError, "events null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => pinningTest({ source: "overwatch", wp: 40 }), RangeError, "без rolls — прежнее поведение (нужен бросок)");
  assert.deepEqual(pinnedState({ inCover: true, coverNearby: true }).constraint, "stayInCover", "корректный вход — прежнее поведение");
});

// B-064 C-072 (ответ аналитика C-068): comrade — отсутствие поля = «товарища нет», явный null — RangeError
test("OW-COMBAT-SUPPRESSION C-072: comrade undefined — «товарища нет»; comrade null/массив — RangeError (pinningTest)", () => {
  const r = pinningTest({ wp: 40, source: "suppressingFire", burstMode: "semiAuto", rolls: [30] });
  assert.equal(r.comrade, null, "comrade отсутствует — «товарища нет» (null) — прежнее поведение");
  assert.throws(() => pinningTest({ wp: 40, source: "suppressingFire", burstMode: "semiAuto", rolls: [30], comrade: null }),
    (e) => e instanceof RangeError && e.message.includes("comrade должен быть объектом"), "comrade null — RangeError формы (мутация «вернуть null-толерантность» падает)");
  assert.throws(() => pinningTest({ wp: 40, source: "suppressingFire", burstMode: "semiAuto", rolls: [30], comrade: [] }),
    RangeError, "comrade-массив — RangeError");
  assert.throws(() => pinningTest({ wp: 40, source: "suppressingFire", burstMode: "semiAuto", rolls: [30], comrade: Object.assign([], { inArea: true }) }),
    RangeError, "декорированный массив — RangeError");
});

/* ───────────── C-077: Q-269 R4 — флаги overwatchOrder — boolean при заданном ───────────── */

test("Q-269 R4 (C-077): overwatchOrder vigilant/accatran null — RangeError (не ?? false)", () => {
  assert.throws(() => overwatchOrder({ ag: 30, vigilant: null, accatran: null }, { ag: 20 }), RangeError, "null-флаги — RangeError (R4)");
  assert.deepEqual(overwatchOrder({ ag: 30 }, { ag: 20 }).first, "ow", "без флагов — прежнее поведение");
  assert.deepEqual(overwatchOrder({ ag: 20, vigilant: true, per: 45 }, { ag: 20 }).first, "ow", "vigilant true — прежнее поведение");
});
