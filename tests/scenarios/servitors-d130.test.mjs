import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, attackTestModifiers, actionHits } from "../../system/module/data/actions.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { giveOrder, applicableOrders, canRun } from "../../system/module/data/orders.mjs";
import { inContact, followMove } from "../../system/module/data/contact.mjs";
import { resolveDouble, applyComradeHit } from "../../system/module/data/doubles-comrade.mjs";
import { reloadHalf, loaderReload, loaderReset, reload } from "../../system/module/data/ammo.mjs";
import { blindnessTest } from "../../system/module/data/conditions.mjs";
import { circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { ignite, burningTurn } from "../../system/module/data/fire.mjs";
import { fatigueModifier } from "../../system/module/data/fatigue.mjs";

const servitor = (id, opts = {}) => ({ id, type: "servitor", servitorKind: "gunner", temporary: false, state: "healthy", turn: { actions: [] }, ...opts });
const common = (id, opts = {}) => ({ id, type: "common", temporary: false, state: "healthy", turn: { actions: [] }, ...opts });
const contact = (distance = 3) => ({ distance, solidBarrier: false });
const weapon = () => ({ id: "лазпушка", rof: { single: true, semi: null, full: null }, magSize: 5, reload: 2, accepts: ["laser-heavy"], loadedMag: "A" });
const magazine = (id, ammoId = "laser-heavy", rounds = 5) => ({ id, ammoId, ammoType: "battery", rounds, capacity: 5 });
const action = (type = "half") => ({ id: "reload", item: "лазпушка", type, grant: "loader" });

// СТЫК: владелец событий проверяет бюджет до применения вклада; в ORDERS используются те же бюджеты ACTIONS.
function contribute({ counter, who, turn, type = "half", distance = 3, previous = [] }) {
  const grant = { kind: "typeOverride", id: "reload", item: "лазпушка", type, source: "loader" };
  const a = action(type);
  const budget = validateTurn({ actions: [...previous, a], grants: [grant] });
  if (!budget.ok) return { budget };
  const result = loaderReload({ action: { contributor: who, type }, item: "лазпушка", counter, turn,
    ...(counter === null ? { n: reloadHalf({ weapon: weapon() }).halfActions } : {}),
    ...(who === "comrade" ? { loader: { inContact: inContact(contact(distance)) } } : {}) });
  if (result.ok) assert.deepEqual(result.grant, grant);
  return { budget, result, actions: result.ok ? [...previous, a] : previous };
}

// СТЫК: исполнитель событий хранит экземпляры завершений, расходует каждый единожды и не маршрутизирует вклады как actionResolved.
function dispatchOnce(gun, type) {
  const consumed = new Set();
  return (id, signal, mag) => {
    if (!signal || consumed.has(id)) return { forwarded: false };
    consumed.add(id);
    return { forwarded: true, result: reload({ weapon: gun, mag, type, signal }) };
  };
}

test("SCN-T-007-1: «Властелин машин» и общий лимит", () => {
  const pcActions = [{ id: "useSkill", type: "half" }, { id: "standardAttack", mode: "ranged" }];
  assert.equal(validateTurn({ actions: pcActions }).ok, true);
  const tech = resolveRolledTest(30, 40);
  assert.deepEqual([tech.success, tech.dos], [true, 2]);
  // СТЫК: владелец специальности формирует групповой приказ после успешного теста навыка.
  const order = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 1 + tech.dos } };
  assert.equal(order.group.max, 3);
  let journal = [];
  for (const id of ["S1", "S2", "S3"]) {
    const r = giveOrder({ order, comrade: servitor(id), ordersThisTurn: journal, contact: contact(), canDeliver: true, exec: { id: "standardAttack", mode: "ranged" } });
    assert.equal(r.ok, true);
    assert.equal(r.comrade.turn.actions.length, 1);
    assert.equal(validateTurn({ actions: [...r.comrade.turn.actions, { id: "aim", type: "half" }] }).ok, true);
    journal = r.ordersThisTurn;
  }
  assert.deepEqual(journal.map((entry) => [entry.comrade, entry.group]), [["S1", order.group], ["S2", order.group], ["S3", order.group]]);
  for (const id of ["S4", "S1"]) {
    const r = giveOrder({ order, comrade: servitor(id), ordersThisTurn: journal, contact: contact(), canDeliver: true, exec: { id: "standardAttack", mode: "ranged" } });
    assert.equal(r.code, "ORDER_LIMIT");
    assert.equal(journal.length, 3);
  }
  assert.equal(giveOrder({ order: { id: "anotherSpecialty", kind: "specialty" }, comrade: common("B"), ordersThisTurn: journal, contact: contact(), canDeliver: true }).code, "ORDER_LIMIT");
  const target = testTarget(35, attackTestModifiers({ id: "standardAttack", mode: "ranged" }).map((m) => m.value)).target;
  assert.equal(target, 45);
});

test("SCN-T-007-2: попадания в сервиторов, бег и бонусы огня", () => {
  function redirect() {
    const hit = resolveRolledTest(33, 45);
    const count = actionHits("standardAttack", { mode: "ranged", rof: 1, success: hit.success, dos: hit.dos, hitMultiplier: 1 });
    const result = resolveDouble({ roll: 33, target: 45, totalHits: count, comrades: [{ inContact: inContact(contact()), reachable: true, protected: false }], rng: () => 0 });
    assert.deepEqual([count, result.comradeHits, result.characterHits], [1, 1, 0]);
    return result.comradeHits;
  }
  const normal = servitor("N", { state: redirect() ? applyComradeHit("healthy") : "healthy" });
  // СТЫК: четырёхступенчатый переход преторианца принадлежит модели, DOUBLES-COMRADE возвращает попадание, не состояние.
  const praetorian = servitor("P", { praetorian: true, state: redirect() ? "lightlyWounded" : "healthy" });
  assert.deepEqual([normal.state, praetorian.state, canRun(normal), canRun(praetorian)], ["wounded", "lightlyWounded", false, true]);
  const run = { id: "run", kind: "common" };
  assert.equal(giveOrder({ order: run, comrade: normal, contact: contact(), canDeliver: true, round: 1 }).code, "COMRADE_WOUNDED");
  assert.equal(giveOrder({ order: run, comrade: praetorian, contact: contact(), canDeliver: true, round: 1 }).ok, true);
  assert.equal(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: normal }).code, "COMRADE_WOUNDED");
  assert.equal(followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: praetorian }).ok, true);
  const fire = { id: "fire", kind: "common" };
  const f1 = giveOrder({ order: fire, comrade: normal, contact: contact(), canDeliver: true, turnIndex: 0 });
  const f2 = giveOrder({ order: fire, comrade: praetorian, ordersThisTurn: f1.ordersThisTurn, contact: contact(), canDeliver: true, turnIndex: 0 });
  assert.deepEqual([f1.ok, f1.grant.bonus, f2.ok, f2.grant.bonus], [true, 5, true, 15]);
  const calculate = (grants) => {
    const m = applicableOrders({ grants, contacts: { N: contact(), P: contact() }, testKind: "ranged", testIndex: 1 }).testModifiers;
    return testTarget(35, [...attackTestModifiers({ id: "standardAttack", mode: "ranged" }).map((v) => v.value), ...m.map((v) => v.value)]).target;
  };
  assert.deepEqual([calculate([f1.grant]), calculate([f2.grant]), calculate([f1.grant, f2.grant])], [50, 60, 60]);
});

test("SCN-T-007-3: «Через не могу» разрешает бег только выбранному", () => {
  assert.equal(validateTurn({ actions: [{ id: "useSkill", type: "half" }] }).ok, true);
  const skill = resolveRolledTest(45, testTarget(35, [20]).target);
  assert.deepEqual([skill.success, skill.dos], [true, 2]);
  assert.equal(inContact(contact()), true);
  // СТЫК: владелец ветеранского приказа проверяет талант, контакт и тест и выдаёт грант до конца сцены.
  const a = common("A", { state: "wounded", ...(skill.success ? { runDespiteWounds: "scene" } : {}) });
  const b = common("B", { state: "wounded" });
  const heavy = servitor("H", { praetorian: true, state: "heavilyWounded", runDespiteWounds: "scene" });
  assert.deepEqual([a.state, canRun(a), canRun(b), canRun(heavy)], ["wounded", true, false, true]);
  const run = { id: "run", kind: "common" };
  const give = (c) => giveOrder({ order: run, comrade: c, contact: contact(), canDeliver: true, round: 2 });
  assert.deepEqual([give(a).ok, give(b).code, give(heavy).ok], [true, "COMRADE_WOUNDED", true]);
  assert.deepEqual([followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: a }).ok,
    followMove({ moveId: "run", distance: 3, endDistance: 5, comrade: b }).code], [true, "COMRADE_WOUNDED"]);
  assert.deepEqual(b.turn.actions, []);
});

test("SCN-T-007-4: две последовательные общие перезарядки и одноразовые сигналы", () => {
  const gun = weapon();
  const timing = reloadHalf({ weapon: gun });
  assert.deepEqual([timing.halfActions, timing.type], [4, "extended"]);
  const send = dispatchOnce(gun, timing.type);
  function sharedReload(startTurn, id, newMag) {
    let r = contribute({ counter: null, who: "pc", turn: startTurn });
    assert.deepEqual([r.result.ok, r.result.counter.left, r.result.signal, gun.loadedMag], [true, 3, null, startTurn === 1 ? "A" : "B"]);
    assert.deepEqual(send(id, r.result.signal, newMag), { forwarded: false });
    r = contribute({ counter: r.result.counter, who: "comrade", turn: startTurn });
    assert.deepEqual([r.result.counter.left, r.result.signal], [2, null]);
    // Бюджет товарища учтён и в ORDERS: ещё одно полное действие ему недоступно.
    const loader = common("loader", { turn: { actions: r.actions, grants: [r.result.grant] } });
    assert.equal(giveOrder({ order: { id: "run", kind: "common" }, comrade: loader, contact: contact(), canDeliver: true, round: startTurn }).code, "COMRADE_NO_ACTIONS");
    const end = loaderReset({ counter: r.result.counter, trigger: "turnEnd", turn: startTurn });
    assert.equal(end.reset, false);
    r = contribute({ counter: end.counter, who: "pc", turn: startTurn + 1 });
    assert.deepEqual([r.result.counter.left, r.result.counter.pcTurn], [1, startTurn + 1]);
    r = contribute({ counter: r.result.counter, who: "comrade", turn: startTurn + 1 });
    assert.deepEqual([r.result.counter, r.result.signal], [null, { kind: "sharedCompleted", item: gun.id }]);
    const signal = r.result.signal;
    const done = send(id, signal, newMag);
    assert.equal(done.forwarded, true);
    assert.equal(done.result.ok, true);
    assert.equal(gun.loadedMag, newMag.id);
    return signal;
  }
  const first = sharedReload(1, "reload-1", magazine("B"));
  const second = sharedReload(3, "reload-2", magazine("C"));
  assert.deepEqual(first, second); // сигналы формы одинаковы, экземпляры различны
  assert.deepEqual(send("reload-1", first, magazine("B")), { forwarded: false });
  assert.equal(gun.loadedMag, "C");
});

test("SCN-T-007-4a: границы контакта, текущего вклада и прерывания", () => {
  const pc = contribute({ counter: null, who: "pc", turn: 1 });
  const out = contribute({ counter: pc.result.counter, who: "comrade", turn: 1, distance: 7 });
  assert.deepEqual(out.result, { ok: false, code: "NOT_IN_CONTACT" });
  assert.deepEqual([pc.result.counter.left, out.actions], [3, []]);
  const returned = contribute({ counter: pc.result.counter, who: "comrade", turn: 1, distance: 5, type: "full" });
  assert.deepEqual(returned.result.counter, { item: "лазпушка", left: 1, pcTurn: 1 });
  const noPc = contribute({ counter: returned.result.counter, who: "comrade", turn: 2 });
  assert.deepEqual(noPc.result, { ok: false, code: "PC_CONTRIBUTION_REQUIRED" });
  assert.deepEqual([returned.result.counter.left, noPc.actions], [1, []]);
  const resetAtEnd = loaderReset({ counter: returned.result.counter, trigger: "turnEnd", turn: 2 });
  assert.deepEqual(resetAtEnd, { reset: true, counter: null });
  const finished = contribute({ counter: returned.result.counter, who: "pc", turn: 2 });
  assert.deepEqual([finished.result.counter, finished.result.signal.kind], [null, "sharedCompleted"]);
  assert.equal(validateTurn({ actions: [...pc.actions, { id: "move", type: "half" }], grants: [pc.result.grant] }).ok, true);
  const interrupted = loaderReset({ counter: returned.result.counter, trigger: "pcAction" });
  assert.deepEqual(interrupted, { reset: true, counter: null });
  assert.equal(contribute({ counter: interrupted.counter, who: "pc", turn: 2 }).result.counter.left, 3);
});

test("SCN-T-007-4b: неподходящий магазин после завершения и сброс прогресса", () => {
  const gun = weapon();
  const send = dispatchOnce(gun, "extended");
  const pc = contribute({ counter: null, who: "pc", turn: 1 });
  const comrade = contribute({ counter: pc.result.counter, who: "comrade", turn: 1, type: "full" });
  const end = contribute({ counter: comrade.result.counter, who: "pc", turn: 2 });
  assert.equal(end.result.counter, null);
  const reject = send("bad", end.result.signal, magazine("wrong", "autogun"));
  assert.deepEqual([reject.result.code, gun.loadedMag], ["AMMO_TYPE", "A"]);
  assert.deepEqual(send("bad", end.result.signal, magazine("B")), { forwarded: false });
  assert.equal(gun.loadedMag, "A");
  const restart = contribute({ counter: end.result.counter, who: "pc", turn: 3 });
  assert.equal(restart.result.counter.left, 3);
  // Одновременно несовместимый и пустой: порядок причин не проверяется.
  const multi = send("multiple", { kind: "sharedCompleted", item: gun.id }, magazine("bad2", "autogun", 0));
  assert.equal(multi.result.ok, false);
  assert.equal(gun.loadedMag, "A");
});

test("SCN-T-007-5: слепой с талантом в темноте", () => {
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "melee" }] }).ok, true);
  const mods = attackTestModifiers({ id: "standardAttack", mode: "melee" });
  const conditions = circumstanceModifiers({ test: "meleeAttack", self: { blind: true }, env: { darkness: true }, target: {}, grants: [{ kind: "blindFighting", source: "talent" }] });
  assert.deepEqual(conditions.modifiers, []);
  const base = testTarget(35, [...mods.map((m) => m.value), ...conditions.modifiers.map((m) => m.value)]).target;
  const blind = blindnessTest({ kind: "melee", tag: null, base, blindFighting: true, meleeAttack: true });
  assert.deepEqual([base, blind.target], [45, 30]);
  const result = resolveRolledTest(30, blind.target);
  assert.deepEqual([result.success, result.dos], [true, 1]);
  assert.equal(blindnessTest({ kind: "melee", tag: null, base }).target, 15);
  assert.equal(blindnessTest({ kind: "melee", tag: null, base: 35, blindFighting: true }).target, 5);
  assert.equal(blindnessTest({ kind: "ranged", tag: null, base: 45, blindFighting: true, meleeAttack: true }).autoFail, true);
});

test("SCN-T-007-6: неутомимый горит, усталость накапливается и выводит из сознания", () => {
  const start = ignite({ source: { kind: "promethium", flame: true } });
  assert.equal(start.applied, true);
  let fatigue = 0;
  const wounds = { max: 10, damage: 0, crit: 0 };
  for (const [i, die] of [1, 2, 3, 3].entries()) {
    const r = burningTurn({ burning: start.burning, d10: die, wearer: { pieces: [{ ap: 4, type: "flak", zones: ["body"] }] }, tb: 3, wounds, fatigue, wp: 25, wpRoll: 25, canAct: true, tireless: true });
    assert.deepEqual([r.damage.raw, r.damage.burnAP, r.damage.n], [die, 0, 0]);
    fatigue = r.fatigue.fatigue;
    assert.equal(fatigue, i + 1);
    assert.equal(fatigueModifier(fatigue, { tireless: true }), 0);
    if (i < 3) assert.deepEqual([r.fatigue.unconscious, r.wp.target, r.wp.success], [false, 25, true]);
    else assert.deepEqual([r.fatigue.unconscious, r.fatigue.minutes, r.wp.needed], [true, 7, false]);
  }
  const ordinary = burningTurn({ burning: start.burning, d10: 1, tb: 3, wounds, fatigue: 0, wp: 25, wpRoll: 25, canAct: true, directionD10: 2 });
  assert.deepEqual([ordinary.wp.target, ordinary.wp.success], [15, false]);
  assert.equal(start.burning !== null, true);
});
