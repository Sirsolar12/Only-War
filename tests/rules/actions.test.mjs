/**
 * Тест-кейсы карточки OW-COMBAT-ACTIONS. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстуры по соглашению карточки: grants [], extended null, sustain null, не внезапно, hitMultiplier 1.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  validateTurn, useDelayedAction, effectiveSurprised, canReact, spendReaction, reactionRoundStart, reactionOwnTurnStart,
  attackTestModifiers, aimAfter, canUseAction, actionHits, ACTION_CATALOG, catalogSubtypes, canActOutOfTurn,
} from "../../system/module/data/actions.mjs";

const turn = (actions, o = {}) => validateTurn({ actions, ...o });
const codes = (r) => r.errors.map((e) => e.code);
const ok = (r, msg) => assert.deepEqual(codes(r), [], msg);
const has = (r, code, msg) => assert.ok(codes(r).includes(code), `${msg}: ждали ${code}, есть ${codes(r).join(",") || "—"}`);
const sum = (mods) => mods.reduce((s, m) => s + m.value, 0);
const SA = (mode = "ranged", extra = {}) => ({ id: "standardAttack", mode, ...extra });
const H = (id, extra = {}) => ({ id, type: "half", ...extra });
const mods = (ctx) => sum(attackTestModifiers(ctx));

test("OW-COMBAT-ACTIONS: кейсы 1–14, 40–42, 44 (бюджет, разные частичные, лимиты)", () => {
  ok(turn([H("aim"), SA()]), "1");
  assert.equal(mods({ id: "standardAttack", mode: "ranged", aim: 10 }), 20, "1: +10 +10");
  ok(turn([{ id: "charge" }]), "2");
  assert.equal(mods({ id: "charge" }), 20, "2");
  has(turn([{ id: "charge" }, H("aim")]), "FULL_PLUS_HALF", "3");
  const r4 = turn([SA(), SA()]);
  has(r4, "SAME_HALF", "4"); has(r4, "ATTACK_LIMIT", "4");
  has(turn([H("move"), H("move")]), "SAME_HALF", "5");
  ok(turn([{ id: "ready", item: "lasgun" }, { id: "ready", item: "grenade" }]), "6");
  has(turn([{ id: "ready", item: "lasgun" }, { id: "ready", item: "lasgun" }]), "SAME_HALF", "7");
  has(turn([SA("melee"), { id: "knockDown" }]), "ATTACK_LIMIT", "8");
  has(turn([H("aim"), { id: "guarded", mode: "melee" }]), "CONCENTRATION_LIMIT", "9");
  const r10 = turn([{ id: "guarded", mode: "melee" }, SA("melee")]);
  ok(r10, "10");
  assert.equal(r10.evasionBonus, 10, "10: +10 к избеганию");
  assert.equal(mods({ id: "standardAttack", mode: "melee", guardedThisTurn: true }), 0, "10: +10 −10");
  has(turn([SA(), { id: "guarded", mode: "ranged" }]), "GUARDED_AFTER_ATTACK", "11");
  ok(turn([{ id: "semiAuto" }, H("move")]), "12");
  assert.equal(mods({ id: "semiAuto" }), 0, "12");
  ok(turn([{ id: "fullAuto" }]), "13");
  assert.equal(mods({ id: "fullAuto" }), -10, "13");
  ok(turn([{ id: "calledShot", mode: "ranged" }]), "14");
  assert.deepEqual(attackTestModifiers({ id: "calledShot", mode: "ranged" }), [{ source: "action", value: -20 }], "14: только −20");
  const r40 = turn([{ id: "delay" }, H("aim")]);
  has(r40, "FULL_PLUS_HALF", "40");
  ok(turn([{ id: "jump" }, SA()]), "41");
  ok(turn([H("useSkill"), H("aim")]), "42");
  has(turn([H("useSkill", { concentration: true }), H("aim")]), "CONCENTRATION_LIMIT", "42");
  has(turn([{ id: "overwatch" }, H("aim")]), "FULL_PLUS_HALF", "44");
});

test("OW-COMBAT-ACTIONS: кейсы 15–20, 31–34, 43, 59–61 (модификаторы и прицел)", () => {
  assert.equal(mods({ id: "allOut", aim: 20 }), 30, "15: прицел без бонуса");
  assert.deepEqual(aimAfter({ aim: 20 }, { kind: "action", id: "allOut", attack: true }), { aim: null, overwatch: false, aimApplied: 0 }, "15: расходуется");
  assert.equal(turn([{ id: "allOut" }]).allOut, true);
  assert.equal(canReact({ allOut: true }, { kind: "evasion", skill: "dodge", attackId: "X" }).ok, false, "15: уклонение запрещено");
  assert.equal(mods({ id: "standardAttack", mode: "melee", aim: 20 }), 30, "16");
  let st = aimAfter({ aim: null }, { kind: "aim", value: 10 });
  st = aimAfter(st, { kind: "action", id: "move" });
  assert.equal(st.aim, null, "17: движение сбило прицел");
  assert.equal(mods({ id: "standardAttack", mode: "ranged", aim: st.aim }), 10, "17");
  st = aimAfter(aimAfter({ aim: null }, { kind: "aim", value: 20 }), { kind: "reaction", skill: "dodge" });
  assert.equal(mods({ id: "standardAttack", mode: "ranged", aim: st.aim }), 10, "18: реакция сбила");
  st = aimAfter(aimAfter({ aim: null }, { kind: "aim", value: 10 }), { kind: "action", id: "other", free: true });
  assert.equal(mods({ id: "standardAttack", mode: "ranged", aim: st.aim }), 20, "19: свободное не сбивает");
  ok(turn([H("aim"), { id: "other", type: "free" }, SA()]), "19");
  assert.equal(mods({ id: "suppressingFire", aim: 10 }), -10, "20");
  assert.equal(mods({ id: "standardAttack", mode: "ranged", heavy: true, braced: false }), -20, "31");
  assert.equal(mods({ id: "standardAttack", mode: "ranged", target: { running: true } }), -10, "32: дальний −20");
  assert.equal(mods({ id: "standardAttack", mode: "melee", target: { running: true } }), 30, "32: ближний +20");
  assert.equal(mods({ id: "standardAttack", mode: "melee", target: { defensiveStance: true } }), -10, "33");
  const m34 = attackTestModifiers({ id: "standardAttack", mode: "melee", target: { surprised: true }, attackerSurprised: false });
  assert.deepEqual([sum(m34), m34.some((m) => m.source === "surprise")], [40, true], "34");
  assert.equal(mods({ id: "standardAttack", mode: "melee", target: { surprised: true }, attackerSurprised: true }), 10, "34: захваченный не получает");
  has(turn([SA()], { surprisedThisRound: true }), "SURPRISED", "34: захваченный — действия");
  assert.equal(canReact({ surprisedThisRound: true }, { kind: "evasion", skill: "dodge", attackId: "A", attackMode: "melee" }).code, "SURPRISED", "34: реакции");
  assert.equal(mods({ id: "overwatch", overwatchAction: "fullAuto" }), -10, "43");
  let ow = aimAfter({ aim: null }, { kind: "action", id: "overwatch" });
  assert.equal(aimAfter(ow, { kind: "action", id: "other", free: true }).overwatch, true, "43: разговор не снимает");
  assert.equal(aimAfter(ow, { kind: "reaction", skill: "dodge" }).overwatch, false, "43: реакция снимает");
  ow = aimAfter({ aim: 20 }, { kind: "action", id: "overwatch" });
  assert.deepEqual([ow.aim, ow.overwatch], [20, true], "59: объявление не расходует прицел");
  const fired = aimAfter(ow, { kind: "overwatchFire" });
  assert.equal(mods({ id: "overwatch", overwatchAction: "fullAuto", aim: 20 }), 10, "59: −10 + 20");
  assert.deepEqual([fired.aimApplied, fired.aim, fired.overwatch], [20, null, false], "59");
  assert.deepEqual(aimAfter(ow, { kind: "reaction", skill: "dodge" }), { aim: null, overwatch: false, aimApplied: 0 }, "60: уклонение");
  assert.deepEqual(aimAfter(ow, { kind: "reaction", skill: "dodge" }, { lockOn: true }), { aim: 20, overwatch: true, aimApplied: 0 }, "60: lockOn");
  assert.deepEqual(aimAfter(ow, { kind: "reaction", skill: "parry" }, { lockOn: true }).overwatch, false, "60: lockOn, парирование");
  assert.equal(mods({ id: "standardAttack", mode: "ranged", aim: 10, aimBonusSuppressed: true }), 10, "61: «Неточное»");
  assert.equal(aimAfter({ aim: 10 }, { kind: "action", id: "standardAttack", attack: true }, { aimBonusSuppressed: true }).aim, null, "61: израсходован");
});

test("OW-COMBAT-ACTIONS: кейсы 21–30, 46–49, 62, 63, 67–71a, 53h0, 53q (попадания и требования)", () => {
  assert.equal(actionHits("suppressingFire", { mode: "ranged", rof: 3, success: true, dos: 3, hitMultiplier: 1 }), 2, "21: цель 40, бросок 15");
  assert.deepEqual([1, 2, 4, 8].map((dos) => actionHits("suppressingFire", { mode: "ranged", rof: 3, success: true, dos, hitMultiplier: 1 })), [1, 2, 3, 3], "22");
  assert.equal(actionHits("suppressingFire", { mode: "ranged", rof: 3, success: false, hitMultiplier: 1 }), 0, "23: осечка → forcedMiss → 0");
  assert.deepEqual([1, 3, 5, 9].map((dos) => actionHits("swift", { mode: "melee", wsBonus: 4, success: true, dos, hitMultiplier: 1 })), [1, 2, 3, 4], "24");
  assert.deepEqual([2, 5].map((dos) => actionHits("lightning", { mode: "melee", wsBonus: 3, success: true, dos, hitMultiplier: 1 })), [2, 3], "25");
  const chain = { melee: true, unbalanced: true };
  assert.equal(canUseAction("lightning", { weapon: chain, talents: ["lightningAttack"] }).code, "REQUIREMENT", "26");
  assert.equal(canUseAction("swift", { weapon: { melee: true }, talents: [] }).code, "REQUIREMENT", "27");
  assert.equal(canUseAction("semiAuto", { weapon: { rof: { single: 1, semi: 0, full: 0 } } }).code, "REQUIREMENT", "28");
  assert.equal(canUseAction("suppressingFire", { weapon: { rof: { single: 1, semi: 0, full: 10 } } }).ok, true, "29");
  const ch = (distance) => canUseAction("charge", { weapon: { melee: true }, distance, chargeMax: 12 }).ok;
  assert.deepEqual([ch(3), ch(4), ch(13)], [false, true, false], "30");
  assert.throws(() => actionHits("swift", { mode: "melee", wsBonus: 4, success: true, dos: 0, hitMultiplier: 1 }), RangeError, "46: dos 0");
  assert.throws(() => attackTestModifiers({ id: "standardAttack", mode: "ranged", aim: 15 }), RangeError, "46: aim 15");
  assert.throws(() => actionHits("suppressingFire", { mode: "ranged", rof: -1, success: true, dos: 1, hitMultiplier: 1 }), RangeError, "46: rof −1");
  const stubber = { rof: { single: 0, semi: 0, full: 8 }, heavy: true, braced: false };
  assert.equal(canUseAction("fullAuto", { weapon: stubber }).code, "REQUIREMENT", "47");
  const bb = [{ kind: "heavyBurstUnbraced", source: "bulgingBiceps" }];
  assert.equal(canUseAction("fullAuto", { weapon: stubber, grants: bb }).ok, true, "47: с грантом");
  assert.equal(mods({ id: "fullAuto", heavy: true, braced: false, grants: bb }), -10, "47: без −30");
  const m34 = { rof: { single: 1, semi: 3, full: 0 }, heavy: true, braced: false };
  assert.deepEqual([
    mods({ id: "semiAuto", heavy: true, braced: false, grants: bb }),
    mods({ id: "standardAttack", mode: "ranged", heavy: true, braced: false, grants: bb }),
    mods({ id: "suppressingFire", heavy: true, braced: false, grants: bb }),
  ], [0, -20, -20], "48");
  assert.equal(canUseAction("overwatch", { weapon: m34, overwatchAction: "semiAuto" }).code, "REQUIREMENT", "49");
  assert.equal(canUseAction("suppressingFire", { weapon: m34 }).code, "REQUIREMENT", "49");
  const sw = (dos) => actionHits("swift", { mode: "melee", wsBonus: 4, success: true, dos, hitMultiplier: 2 });
  assert.deepEqual([sw(1), sw(3), sw(5)], [2, 4, 4], "62");
  const sf = (dos) => actionHits("suppressingFire", { mode: "ranged", rof: 4, success: true, dos, hitMultiplier: 2 });
  assert.deepEqual([sf(1), sf(2), sf(4)], [2, 4, 4], "63");
  assert.throws(() => actionHits("swift", { mode: "melee", wsBonus: 4, success: true, dos: 1 }), RangeError, "67");
  const hydra = { mode: "melee", wsBonus: 4, hitMultiplier: 2 };
  assert.deepEqual([
    actionHits("standardAttack", { ...hydra, success: true, dos: 1 }),
    actionHits("charge", { ...hydra, success: true, dos: 1 }),
    actionHits("allOut", { ...hydra, success: false }),
  ], [2, 2, 0], "68");
  assert.equal(actionHits("calledShot", { ...hydra, success: true, dos: 1 }), 2, "69");
  assert.equal(actionHits("standardAttack", { mode: "melee", wsBonus: 1, success: true, dos: 1, hitMultiplier: 2 }), 1, "70");
  const z = { mode: "melee", wsBonus: 0, hitMultiplier: 2, success: true };
  assert.deepEqual([actionHits("standardAttack", { ...z, dos: 2 }), actionHits("swift", { ...z, dos: 3 }), actionHits("lightning", { ...z, dos: 2 })], [1, 1, 1], "70a");
  assert.equal(actionHits("standardAttack", { mode: "ranged", rof: 1, success: true, dos: 3, hitMultiplier: 2 }), 1, "71");
  const n = { wsBonus: 4, dos: 1, hitMultiplier: 2, success: true };
  assert.equal(actionHits("standardAttack", { ...n, mode: "melee" }), 2, "71a");
  assert.equal(actionHits("standardAttack", { ...n, mode: "ranged", rof: 1, wsBonus: undefined }), 1, "71a");
  assert.throws(() => actionHits("standardAttack", { ...n, mode: "melee", rof: 1 }), RangeError, "71a: rof при melee");
  assert.throws(() => actionHits("standardAttack", { ...n, mode: "ranged" }), RangeError, "71a: без rof");
  assert.throws(() => actionHits("standardAttack", { ...n }), RangeError, "71a: без mode");
  assert.throws(() => actionHits("swift", { ...n, mode: "ranged", rof: 1 }), RangeError, "71a: swift ranged");
  assert.throws(() => actionHits("semiAuto", { ...n, mode: "ranged", rof: 2 }), RangeError, "71a: очереди — BURST-HITS");
  assert.equal(actionHits("standardAttack", { ...hydra, whirlwind: true, success: true, dos: 3 }), 1, "53h0");
  assert.equal(actionHits("standardAttack", { ...hydra, success: true, dos: 3 }), 2, "53h0");
  assert.throws(() => actionHits("calledShot", { ...hydra, whirlwind: true, success: true, dos: 3 }), RangeError, "53h0");
  assert.throws(() => attackTestModifiers({ id: "charge", replaceAttack: "knockDown" }), RangeError, "53q");
  assert.throws(() => actionHits("charge", { replaceAttack: "knockDown", mode: "melee", success: true, dos: 2, wsBonus: 3, hitMultiplier: 1 }), RangeError, "53q");
  assert.equal(actionHits("charge", { mode: "melee", success: true, dos: 2, wsBonus: 3, hitMultiplier: 1 }), 1, "53q");
});

test("OW-COMBAT-ACTIONS (Q-143 B2): оглушение — ровно одно попадание при успехе независимо от hitMultiplier (MANOEUVRES п. 4.3, кейс 33, D-069)", () => {
  // MANOEUVRES кейс 33: Ветеран в перчатке гидры («Молотящее»), успех 3 СУ → одно попадание, один бросок оглушения
  assert.equal(actionHits("stun", { mode: "melee", wsBonus: 4, success: true, dos: 3, hitMultiplier: 2 }), 1, "кейс 33: «Молотящее» не удваивает");
  assert.equal(actionHits("stun", { mode: "melee", wsBonus: 4, success: true, dos: 1, hitMultiplier: 1 }), 1);
  assert.equal(actionHits("stun", { mode: "melee", wsBonus: 0, success: true, dos: 2, hitMultiplier: 2 }), 1);
  assert.equal(actionHits("stun", { mode: "melee", wsBonus: 4, success: false, hitMultiplier: 2 }), 0, "провал — 0");
  assert.throws(() => actionHits("stun", { mode: "melee", wsBonus: 4, success: true, dos: 0, hitMultiplier: 2 }), RangeError);
});

test("OW-COMBAT-ACTIONS (Q-143 замечание): при ok:false эффектов хода нет (evasionBonus, allOut, defensiveStance — как delayedHalf)", () => {
  const rb = turn([{ id: "allOut" }, { id: "guarded", mode: "melee" }]);
  assert.equal(rb.ok, false, "отказ: полное + частичное");
  assert.deepEqual({ evasionBonus: rb.evasionBonus, allOut: rb.allOut, defensiveStance: rb.defensiveStance },
    { evasionBonus: 0, allOut: false, defensiveStance: false }, "эффекты ошибочного хода не выдаются");
  const rd = turn([{ id: "defensiveStance" }, H("move")]);
  assert.equal(rd.ok, false, "отказ: стойка + частичное");
  assert.deepEqual({ evasionBonus: rd.evasionBonus, allOut: rd.allOut, defensiveStance: rd.defensiveStance },
    { evasionBonus: 0, allOut: false, defensiveStance: false });
  const re = turn([SA()], { surprisedThisRound: true });
  assert.equal(re.ok, false, "отказ: внезапность");
  assert.deepEqual({ evasionBonus: re.evasionBonus, allOut: re.allOut, defensiveStance: re.defensiveStance },
    { evasionBonus: 0, allOut: false, defensiveStance: false });
  // контраст: при ok:true эффекты выдаются
  const r10 = turn([{ id: "guarded", mode: "melee" }, SA("melee")]);
  ok(r10);
  assert.deepEqual([r10.evasionBonus, r10.allOut, r10.defensiveStance], [10, false, false], "успешный ход — эффекты есть");
  assert.equal(turn([{ id: "allOut" }]).allOut, true);
  assert.equal(turn([{ id: "defensiveStance" }]).defensiveStance, true);
});

test("OW-COMBAT-ACTIONS: кейсы 35–39, 53l, 53t, 53u, 53x, 55–58b (реакции и «Выжидание»)", () => {
  const ev = (attackId, extra = {}) => ({ kind: "evasion", skill: "dodge", attackId, ...extra });
  let s = spendReaction({}, ev("A"));
  assert.equal(canReact(s, ev("B")).code, "REACTION_SPENT", "35");
  s = { defensiveStance: true };
  s = spendReaction(s, ev("A")); s = spendReaction(s, ev("B"));
  assert.equal(canReact(s, { ...ev("C"), skill: "parry" }).code, "REACTION_SPENT", "36: третья — нет");
  s = spendReaction({ defensiveStance: true, ownTurnDone: true }, ev("A"));
  s = reactionRoundStart(s);
  s = spendReaction(s, ev("B"));
  assert.equal(canReact(s, ev("C")).ok, true, "37: в раунде 2 — 2 реакции");
  assert.equal(canReact({ defensiveStance: true, grants: [{ kind: "extraAction", id: "servoArmAttack", type: "reaction", subtypes: ["attack", "melee"], source: "servoArm" }] },
    { kind: "servoArmAttack" }).ok, false, "38: только избегание");
  const r39 = turn([{ id: "delay" }]);
  assert.equal(r39.delayedHalf, true, "39");
  const d1 = useDelayedAction({ delayedHalf: true, turnActions: [{ id: "delay" }], action: SA() });
  assert.equal(d1.ok, true, "39: в чужом ходу");
  assert.equal(useDelayedAction({ delayedHalf: d1.delayedHalf, turnActions: [{ id: "delay" }], action: H("move") }).ok, false, "39: второе — нет");
  has(turn([{ id: "delay" }, { id: "other", type: "free" }]), "AFTER_DELAY", "п. 8");
  // 53l
  let b = { reactionBans: [{ source: "grapple", until: "state" }, { source: "mobileMount" }] };
  b = reactionRoundStart(b);
  assert.deepEqual([b.reactionBans.map((x) => x.source), canReact(b, ev("A")).code], [["grapple"], "REACTION_BANNED"], "53l");
  b = { ...b, reactionBans: b.reactionBans.filter((x) => x.source !== "grapple") };
  assert.equal(canReact(b, ev("A")).ok, true, "53l: захват окончен");
  assert.throws(() => canReact({ reactionBans: [{ source: "x", until: "turn" }] }, ev("A")), RangeError, "53l");
  // 53t
  const two = { surprisedThisRound: true, grants: [{ kind: "surpriseExempt", scope: "meleeReactions", source: "twoAgainstTheOdds" }] };
  assert.equal(canReact(two, ev("A", { attackMode: "melee" })).ok, true, "53t: ближняя");
  assert.equal(effectiveSurprised(two, "melee"), false);
  assert.equal(canReact(two, ev("A", { attackMode: "ranged" })).code, "SURPRISED", "53t: дальняя");
  assert.throws(() => canReact(two, ev("A")), RangeError, "53t: без attackMode");
  has(turn([SA()], two), "SURPRISED", "53t: ход");
  // 53u
  const cover = { kind: "extraEvasion", until: "nextTurn", source: "watchMyBack" };
  let u = { grants: [cover], ownTurnDone: true };
  u = spendReaction(u, ev("A1"));
  assert.equal(canReact(u, ev("A2")).right, "extra:watchMyBack", "53u (1)");
  const u1 = spendReaction(u, ev("A2"));
  let u2 = reactionRoundStart({ grants: [cover], ownTurnDone: true });
  u2 = spendReaction(u2, ev("B1"));
  assert.equal(canReact(u2, ev("B2")).ok, true, "53u (2)");
  let u3 = reactionRoundStart(u1);
  u3 = spendReaction(u3, ev("B1"));
  assert.equal(canReact(u3, ev("B2")).code, "REACTION_SPENT", "53u (3)");
  assert.throws(() => canReact({ grants: [{ ...cover, until: "turn" }] }, ev("A")), RangeError, "53u (4)");
  assert.equal(reactionOwnTurnStart(u).grants.length, 0, "nextTurn сгорает в начале хода");
  // 53x
  const servo = { kind: "extraAction", id: "servoArmAttack", type: "reaction", subtypes: ["attack", "melee"], source: "servoArm" };
  assert.equal(canReact({ ...two, grants: [...two.grants, servo] }, { kind: "servoArmAttack" }).ok, true, "53x");
  assert.equal(canReact({ ...two, grants: [...two.grants, { ...servo, subtypes: ["attack", "ranged"] }] }, { kind: "servoArmAttack" }).code, "SURPRISED", "53x: ranged");
  assert.equal(canReact({ surprisedThisRound: true, grants: [servo] }, { kind: "servoArmAttack" }).code, "SURPRISED", "53x: без «Двух бойцов»");
  assert.equal(mods({ id: "standardAttack", mode: "melee" }) + 35, 45, "53x: 35 + 10");
  // 55
  const step = { grants: [{ kind: "extraEvasion", source: "stepAside" }] };
  let s55 = spendReaction(step, ev("A"));
  assert.equal(canReact(s55, { ...ev("B"), skill: "parry" }).ok, true, "55");
  assert.equal(canReact(s55, { ...ev("A"), skill: "parry" }).code, "SAME_ATTACK", "55");
  s55 = spendReaction(s55, { ...ev("B"), skill: "parry" });
  assert.equal(canReact(s55, ev("C")).code, "REACTION_SPENT", "55: третья");
  // 56, 56a
  const fa = { kind: "furiousAssault", attackId: "A" };
  const st56 = { ownTurn: true, grants: [{ kind: "furiousAssault", source: "furiousAssault" }], lastAttack: { attackId: "A", id: "allOut", success: true }, actionsSinceAttack: 0, allOut: true };
  assert.deepEqual(canReact(st56, fa), { ok: true, right: "normal" }, "56");
  const orig = attackTestModifiers({ id: "allOut" });
  assert.equal(sum(attackTestModifiers({ id: "furiousAssault", originalModifiers: orig })) + 40, 70, "56: +30, цель 70");
  assert.equal(actionHits("furiousAssault", { mode: "melee", wsBonus: 4, success: true, dos: 1, hitMultiplier: 1 }), 1, "56");
  assert.equal(spendReaction(st56, fa).normalUsed, true, "56: обычное право");
  assert.throws(() => canReact({ ...st56, grants: [] }, fa), RangeError, "56a: без гранта");
  assert.equal(canReact({ ...st56, lastAttack: { ...st56.lastAttack, success: false } }, fa).code, "REQUIREMENT", "56a: провал");
  assert.equal(canReact({ ...st56, actionsSinceAttack: 1 }, fa).code, "REQUIREMENT", "56a: move между");
  assert.equal(canReact({ ...st56, normalUsed: true }, fa).code, "REACTION_SPENT", "56a");
  assert.equal(canReact({ ...st56, lastAttack: { ...st56.lastAttack, id: "standardAttack" } }, fa).code, "REQUIREMENT", "56a");
  // 57, 58, 58a, 58b
  ok(turn([SA()], { surprisedThisRound: true, grants: [{ kind: "surpriseExempt", source: "lightningReflexes" }] }), "57");
  has(turn([SA()], { surprisedThisRound: true }), "SURPRISED", "57");
  assert.equal(canReact({ isComrade: true }, ev("A")).code, "NO_REACTION", "58");
  const lafet = { reactionBans: [{ source: "mobileMount" }] };
  assert.equal(canReact(lafet, ev("A")).code, "REACTION_BANNED", "58a");
  assert.equal(canReact(reactionRoundStart(lafet), ev("A")).ok, true, "58a: следующий раунд");
  assert.deepEqual([
    effectiveSurprised({ surprisedThisRound: true }),
    effectiveSurprised({ surprisedThisRound: true, grants: [{ kind: "surpriseExempt" }] }),
    effectiveSurprised({ surprisedThisRound: false }),
  ], [true, false, false], "58b");
  assert.equal(canReact({ ownTurn: true }, ev("A")).code, "OWN_TURN");
});

test("OW-COMBAT-ACTIONS: кейсы 45, 64, 65–65h (длительные действия, поддержание)", () => {
  const exA = { id: "reload", instance: "lascannonA", subtypes: ["misc"], halfActionsLeft: 2 };
  has(turn([SA()], { extended: exA }), "BUSY_EXTENDED", "45");
  has(turn([{ id: "charge" }], { sustain: "half" }), "FULL_PLUS_HALF", "64");
  ok(turn([H("aim")], { sustain: "half" }), "64");
  has(turn([H("aim"), SA()], { sustain: "half" }), "TOO_MANY", "64");
  const start = { id: "reload", type: "extended", halfActions: 4, instance: "lascannonA" };
  const r1 = turn([start]);
  ok(r1, "65: ход 1"); assert.deepEqual(r1.extended, exA, "65: ход 1");
  const r2 = turn([{ id: "reload", instance: "lascannonA", continue: true }], { extended: r1.extended });
  assert.deepEqual([r2.extended, r2.completed], [null, { id: "reload", instance: "lascannonA" }], "65: ход 2");
  has(turn([SA()], { extended: r1.extended }), "BUSY_EXTENDED", "65");
  const r2b = turn([H("move")], { extended: r1.extended, abandonExtended: true });
  assert.deepEqual([r2b.ok, r2b.extended, r2b.completed], [true, null, null], "65: прерывание");
  // 65a
  const gate = { id: "focusPower", type: "extended", halfActions: 6, subtypes: ["concentration"], instance: "gateOfInfinity" };
  const g1 = turn([gate]);
  assert.equal(g1.extended.halfActionsLeft, 4, "65a");
  const gc = { id: "focusPower", instance: "gateOfInfinity", continue: true };
  const g2 = turn([gc], { extended: g1.extended });
  assert.equal(g2.extended.halfActionsLeft, 2, "65a");
  has(turn([gc, { id: "other", type: "free", subtypes: ["concentration"] }], { extended: g1.extended }), "CONCENTRATION_LIMIT", "65a");
  const g3 = turn([gc], { extended: g2.extended });
  assert.deepEqual([g3.extended, g3.completed], [null, { id: "focusPower", instance: "gateOfInfinity" }], "65a");
  // 65b
  assert.throws(() => turn([{ id: "reload", instance: "lascannonA", continue: true, type: "extended" }], { extended: exA }), RangeError, "65b");
  has(turn([start], { extended: exA }), "BUSY_EXTENDED", "65b: повторное начало");
  assert.throws(() => turn([{ id: "useSkill", instance: "lascannonA", continue: true }], { extended: exA }), RangeError, "65b");
  assert.throws(() => turn([{ id: "reload", type: "extended", halfActions: 4 }]), RangeError, "65b: без instance");
  assert.throws(() => turn([{ ...start, halfActions: 2 }]), RangeError, "65b: 2");
  assert.throws(() => turn([{ ...start, halfActions: 2.5 }]), RangeError, "65b: 2.5");
  // 65c
  const exG = { id: "focusPower", instance: "gateOfInfinity", subtypes: ["concentration"], halfActionsLeft: 2 };
  assert.deepEqual(turn([gc], { extended: exG }).completed, { id: "focusPower", instance: "gateOfInfinity" }, "65c");
  assert.throws(() => turn([{ id: "focusPower", instance: "groundShake", continue: true }], { extended: exG }), RangeError, "65c");
  const shake = { id: "focusPower", type: "extended", halfActions: 4, subtypes: ["concentration"], instance: "groundShake" };
  has(turn([shake], { extended: exG }), "BUSY_EXTENDED", "65c");
  const c4 = turn([shake], { extended: exG, abandonExtended: true });
  assert.deepEqual([c4.ok, c4.extended, c4.completed], [true, { id: "focusPower", instance: "groundShake", subtypes: ["concentration"], halfActionsLeft: 2 }, null], "65c");
  // 65d
  assert.throws(() => turn([{ id: "reload", instance: "lascannonB", continue: true }], { extended: exA }), RangeError, "65d");
  assert.deepEqual(turn([{ id: "reload", instance: "lascannonA", continue: true }], { extended: exA }).completed, { id: "reload", instance: "lascannonA" }, "65d");
  // 65e
  const e1 = turn([{ ...start, halfActions: 3 }]);
  assert.equal(e1.extended.halfActionsLeft, 1, "65e: ход 1");
  const cA = { id: "reload", instance: "lascannonA", continue: true };
  const e2 = turn([cA, H("aim")], { extended: e1.extended });
  assert.deepEqual([e2.ok, e2.extended, e2.completed], [true, null, { id: "reload", instance: "lascannonA" }], "65e: продолжение + aim");
  ok(turn([cA, SA()], { extended: e1.extended }), "65e: + атака");
  has(turn([H("aim"), cA], { extended: e1.extended }), "BUSY_EXTENDED", "65e: продолжение не первым");
  has(turn([cA, { id: "aim", type: "full" }], { extended: e1.extended }), "FULL_PLUS_HALF", "65e");
  has(turn([H("aim"), { ...start, halfActions: 3 }]), "FULL_PLUS_HALF", "65e: начало занимает весь ход");
  // 65f
  const f = turn([H("move"), SA()], { extended: { ...exA, halfActionsLeft: 1 }, abandonExtended: true });
  assert.deepEqual([f.ok, f.extended, f.completed], [true, null, null], "65f");
  // 65g
  const rr = [{ kind: "typeOverride", id: "reload", item: "A", type: "extended", source: "rapidReload" }];
  const g65 = turn([{ id: "reload", item: "A", grant: "rapidReload", halfActions: 3, instance: "A" }], { grants: rr });
  assert.deepEqual(g65.extended, { id: "reload", instance: "A", subtypes: ["misc"], halfActionsLeft: 1 }, "65g");
  assert.deepEqual(turn([{ id: "reload", instance: "A", continue: true }, SA()], { extended: g65.extended }).completed, { id: "reload", instance: "A" }, "65g: ход 2");
  assert.throws(() => turn([{ id: "reload", item: "A", grant: "rapidReload", halfActions: 3, instance: "B" }], { grants: rr }), RangeError, "65g: instance ≠ item");
  // 65h
  assert.equal(turn([{ id: "reload", item: "lance", type: "extended", halfActions: 4, instance: "lance" }]).extended.halfActionsLeft, 2, "65h");
  assert.throws(() => turn([{ id: "reload", item: "lance", type: "extended", halfActions: 4, instance: "lance", grant: "rapidReload" }], { grants: rr }), RangeError, "65h: гранта на копьё нет");
});

test("OW-COMBAT-ACTIONS: кейсы 50–54b, 53a–53e, 53i, 53m, 53n, 53r, 66 (гранты)", () => {
  const boxer = [{ kind: "typeOverride", id: "calledShot", type: "half", source: "boxer" }];
  ok(turn([{ id: "calledShot", mode: "melee", grant: "boxer" }, H("move")], { grants: boxer }), "50");
  assert.equal(40 + mods({ id: "calledShot", mode: "melee" }), 20, "50: цель 20");
  assert.throws(() => turn([{ id: "calledShot", type: "half" }]), RangeError, "51");
  assert.throws(() => turn([{ id: "aim", type: "reaction" }]), RangeError, "51");
  assert.throws(() => turn([{ id: "aim", type: "extended" }]), RangeError, "51");
  ok(turn([{ id: "disengage", grant: "acrobatics" }, SA()], { grants: [{ kind: "typeOverride", id: "disengage", type: "half", source: "acrobatics" }] }), "52");
  const holy = [{ kind: "extraAction", id: "clearJam", type: "free", subtypes: ["misc"], source: "holySymbol" }];
  ok(turn([SA(), { id: "clearJam", grant: "holySymbol" }, H("move")], { grants: holy }), "53");
  for (const [a, m] of [
    [[{ id: "clearJam" }], "без ссылки"],
    [[{ id: "clearJam", grant: "holySymbol", type: "half" }], "тип"],
    [[{ id: "clearJam", grant: "holySymbol", subtypes: ["attack"] }], "подтипы"],
    [[{ id: "clearJam", grant: "otherSource" }], "невыданный"],
    [[{ id: "standardAttack", mode: "ranged", grant: "holySymbol" }], "другой id"],
    [[{ id: "clearJam", grant: "holySymbol" }, { id: "clearJam", grant: "holySymbol" }], "повтор"],
  ]) assert.throws(() => turn([SA(), ...a], { grants: holy }), RangeError, `53a: ${m}`);
  assert.throws(() => turn([{ id: "clearJam", grant: "holySymbol" }]), RangeError, "53b");
  assert.throws(() => turn([{ id: "clearJam", grant: "holySymbol" }], { grants: [...holy, ...holy] }), RangeError, "53b: дубликат");
  assert.throws(() => turn([{ id: "clearJam", grant: "holySymbol" }], { grants: [{ kind: "lockOn", source: "holySymbol" }] }), RangeError, "53b: не того вида");
  assert.throws(() => turn([{ id: "clearJam", grant: "holySymbol" }]), RangeError, "53n: осечки нет — гранта нет");
  const x = [{ kind: "extraAction", id: "x", type: "free", subtypes: ["attack"], source: "s" }];
  has(turn([{ id: "x", grant: "s" }, SA()], { grants: x }), "ATTACK_LIMIT", "53c");
  ok(turn([{ id: "x", grant: "s" }, H("aim")], { grants: x }), "53c");
  const rd = [{ kind: "extraAction", id: "ready", type: "free", subtypes: ["misc"], source: "s" }];
  ok(turn([{ id: "ready", item: "grenade", grant: "s" }, SA(), H("move")], { grants: rd }), "53d");
  ok(turn([{ id: "ready", item: "grenade", grant: "s", type: "free" }, SA(), H("move")], { grants: rd }), "53d");
  assert.throws(() => turn([{ id: "ready", grant: "s", type: "half" }], { grants: rd }), RangeError, "53d");
  assert.throws(() => turn([{ id: "ready", grant: "s", subtypes: ["move"] }], { grants: rd }), RangeError, "53d");
  assert.throws(() => turn([{ id: "ready", type: "free" }], { grants: rd }), RangeError, "53d: без grant");
  const g1 = [{ ...rd[0], item: "G1" }];
  ok(turn([{ id: "ready", item: "G1", grant: "s" }, SA(), H("move")], { grants: rd }), "53d2: общий");
  ok(turn([{ id: "ready", item: "G1", grant: "s" }, SA(), H("move")], { grants: g1 }), "53d2: точный");
  assert.throws(() => turn([{ id: "ready", item: "G2", grant: "s" }], { grants: g1 }), RangeError, "53d2: чужой предмет");
  assert.throws(() => turn([{ id: "ready", item: "G1", grant: "s" }, { id: "ready", item: "G1", grant: "s" }], { grants: g1 }), RangeError, "53d2: повтор");
  ok(turn([{ id: "ready", item: "G1", grant: "s" }, { id: "ready", item: "G2", grant: "s" }], { grants: [...rd, ...g1] }), "53d2: точный + общий");
  const rr = ["laspistolA", "laspistolB"].map((item) => ({ kind: "typeOverride", id: "reload", item, type: "free", source: "rapidReload" }));
  const rl = (item) => ({ id: "reload", item, grant: "rapidReload" });
  ok(turn([rl("laspistolA"), rl("laspistolB"), SA(), H("move")], { grants: rr }), "53e");
  assert.throws(() => turn([rl("laspistolA"), rl("laspistolA")], { grants: rr }), RangeError, "53e: дважды");
  assert.throws(() => turn([rl("laspistolC")], { grants: rr }), RangeError, "53e: C");
  assert.throws(() => turn([rl("laspistolA")], { grants: [rr[0], rr[0]] }), RangeError, "53e: дубликат тройки");
  const esc = { kind: "extraAction", id: "move", type: "half", subtypes: ["move"], source: "grappleEscape", outsideBudget: true };
  const grapple = { id: "grapple", type: "full" };
  ok(turn([grapple, { id: "move", grant: "grappleEscape" }], { grants: [esc] }), "53i");
  has(turn([grapple, { id: "move", grant: "grappleEscape" }], { grants: [{ ...esc, outsideBudget: undefined }] }), "FULL_PLUS_HALF", "53i");
  has(turn([grapple, { id: "standardAttack", grant: "grappleEscape" }], { grants: [{ ...esc, id: "standardAttack", subtypes: ["attack", "melee"] }] }), "ATTACK_LIMIT", "53i");
  assert.throws(() => turn([grapple], { grants: [{ ...esc, outsideBudget: "yes" }] }), RangeError, "53i");
  const crit = (instance) => ({ kind: "extraAction", id: "standardAttack", type: "half", subtypes: ["attack", "melee"], item: "ripper", source: "crit-8-17", instance, outsideBudget: true, outsideLimit: true });
  const ca = (instance) => ({ id: "standardAttack", item: "ripper", grant: "crit-8-17", instance });
  const rip = SA("melee", { item: "ripper" });
  ok(turn([rip, ca("c1")], { grants: [crit("c1")] }), "53m");
  ok(turn([rip, ca("c1"), ca("c2")], { grants: [crit("c1"), crit("c2")] }), "53m: c1, c2");
  assert.throws(() => turn([rip, ca("c1"), ca("c1")], { grants: [crit("c1")] }), RangeError, "53m: повтор c1");
  assert.throws(() => turn([rip], { grants: [{ ...crit("c1"), source: "other" }] }), RangeError, "53m: outsideLimit не у crit");
  assert.throws(() => turn([rip], { grants: [{ ...crit("c1"), outsideBudget: undefined }] }), RangeError, "53m: без outsideBudget");
  assert.throws(() => turn([rip], { grants: [{ ...crit("c1"), instance: undefined }] }), RangeError, "53m: без instance");
  assert.throws(() => turn([rip], { grants: [crit("c1"), crit("c1")] }), RangeError, "53m: одинаковый ключ");
  ok(turn([rip, ca("c1")], { grants: [crit("c1"), crit("c2")] }), "53m: c2 не использован");
  // 53n2 (D-129 «а»): доп. атака «Крит. урона» (8-17) внутри серии «Вихря» — только после конца серии
  const wwG = { kind: "whirlwind", source: "whirlwindOfDeath", maxAttacks: 3, engaged: ["E1", "E2", "E3"] };
  const WE = (target) => SA("melee", { whirlwind: true, target, targetEngaged: true });
  const WF = (target) => SA("melee", { whirlwind: true, type: "free", target, targetEngaged: true });
  has(turn([WE("E1"), ca("c1"), WF("E2")], { grants: [wwG, crit("c1")] }), "WHIRLWIND",
    "53n2: крит-атака между атаками серии — WHIRLWIND (вставка в серию запрещена, D-072/D-129 «а»)");
  ok(turn([WE("E1"), WF("E2"), ca("c1")], { grants: [wwG, crit("c1")] }),
    "53n2: крит-атака сразу после конца серии — ok (D-129 «а», серия не расширена)");
  ok(turn([ca("c1"), WE("E1"), WF("E2")], { grants: [wwG, crit("c1")] }),
    "53n2: крит-атака до серии — ok («если серия прервана — сразу», серия сама не нарушена)");
  const gu = { kind: "extraAction", id: "move", type: "half", subtypes: ["move"], source: "guerrilla", outsideBudget: true };
  ok(turn([{ id: "move", grant: "guerrilla" }, H("move"), H("aim")], { grants: [gu] }), "53r");
  has(turn([{ id: "move", grant: "guerrilla" }, H("move")], { grants: [{ ...gu, outsideBudget: undefined }] }), "SAME_HALF", "53r");
  const sniper = [{ kind: "typeOverride", id: "aim", type: "free", source: "deadeye" }];
  ok(turn([{ id: "aim", grant: "deadeye" }, { id: "fullAuto" }], { grants: sniper }), "54");
  assert.equal(mods({ id: "fullAuto", aim: 10 }), 0, "54: −10 + 10");
  has(turn([{ id: "aim", grant: "deadeye" }, { id: "guarded", mode: "ranged" }, SA()], { grants: sniper }), "CONCENTRATION_LIMIT", "54");
  ok(turn([{ id: "aim", type: "free", grant: "deadeye" }, { id: "semiAuto" }], { grants: sniper }), "54a");
  assert.equal(mods({ id: "semiAuto", aim: 10, heavy: true, braced: true }), 10, "54a: +10 + 0");
  assert.throws(() => turn([{ id: "aim", type: "free" }]), RangeError, "54b");
  assert.throws(() => turn([{ id: "aim", type: "free", grant: "boxer" }], { grants: boxer }), RangeError, "54b");
  assert.throws(() => turn([{ id: "aim", type: "half", grant: "deadeye" }], { grants: sniper }), RangeError, "54b");
  assert.throws(() => turn([{ id: "aim", type: "free", grant: "nobody" }], { grants: sniper }), RangeError, "54b");
  ok(turn([{ id: "guarded", mode: "ranged" }, SA()]), "66");
  assert.equal(40 + mods({ id: "standardAttack", mode: "ranged", guardedThisTurn: true }), 40, "66");
});

test("OW-COMBAT-ACTIONS: кейсы 53f–53h, 53j, 53k, 53o, 53p, 53s, 53v–53z1 («Вихрь», приёмы, ограничения, пары)", () => {
  const ww = { kind: "whirlwind", source: "whirlwindOfDeath", maxAttacks: 3, engaged: ["E1", "E2", "E3"] };
  const W = (target, extra = {}) => SA("melee", { whirlwind: true, target, targetEngaged: true, ...extra });
  const F = (target, extra = {}) => W(target, { type: "free", ...extra });
  const wt = (actions, grants = [ww]) => turn(actions, { grants });
  ok(wt([W("E1"), F("E2"), F("E3"), H("move")]), "53f");
  assert.equal(46 + mods({ id: "standardAttack", mode: "melee" }), 56, "53f: цель 56");
  has(wt([F("E2"), W("E1")]), "WHIRLWIND", "53g: дополнительная до первой");
  has(wt([W("E1"), F("E1")]), "WHIRLWIND", "53g: вторая по E1");
  has(wt([W("E1"), F("E2"), F("E3"), F("E1")]), "WHIRLWIND", "53g: четвёртая");
  const r = wt([W("E1"), { id: "swift" }]);
  has(r, "WHIRLWIND", "53g: swift"); has(r, "ATTACK_LIMIT", "53g: swift");
  assert.throws(() => wt([W("E1")], []), RangeError, "53g: без гранта");
  assert.throws(() => wt([W(undefined)]), RangeError, "53g: без target");
  assert.throws(() => wt([{ id: "swift", whirlwind: true, target: "E1", targetEngaged: true }]), RangeError, "53g: swift");
  assert.throws(() => wt([W("E1", { type: "full" })]), RangeError, "53g: full");
  has(wt([W("E1"), F("E2"), F("E4")]), "WHIRLWIND", "53g2: E4");
  assert.throws(() => wt([W("E1")], [{ ...ww, maxAttacks: 4 }]), RangeError, "53g2");
  assert.throws(() => wt([W("E1")], [{ ...ww, engaged: undefined }]), RangeError, "53g2");
  assert.throws(() => wt([W("E1")], [{ ...ww, engaged: [] }]), RangeError, "53g2");
  has(wt([W("E1"), H("move"), F("E4")]), "WHIRLWIND", "53h");
  has(wt([W("E1"), H("move"), F("E2")]), "WHIRLWIND", "53h");
  ok(wt([H("move"), W("E1"), F("E2")]), "53h: движение до");
  ok(wt([W("E1"), F("E2"), H("move")]), "53h: движение после");
  has(wt([W("E1"), F("E2", { targetEngaged: false })]), "WHIRLWIND", "53p");
  ok(wt([W("E1"), F("E3")]), "53p: перенаправлена");
  has(wt([W("E1"), F("E3"), F("E2", { targetEngaged: false })]), "WHIRLWIND", "53p");
  assert.throws(() => wt([W("E1", { targetEngaged: undefined })]), RangeError, "53p");
  // 53j, 53k
  ok(turn([{ id: "charge", replaceAttack: "knockDown" }]), "53j");
  assert.throws(() => turn([{ id: "charge", replaceAttack: "knockDown", takedown: true }]), RangeError, "53j");
  ok(turn([{ id: "charge", takedown: true }]), "53j");
  assert.equal(35 + mods({ id: "charge" }), 55, "53j: ББ 55");
  assert.throws(() => turn([SA("melee", { replaceAttack: "knockDown" })]), RangeError, "53j");
  assert.throws(() => turn([{ id: "charge", replaceAttack: "stun" }]), RangeError, "53j");
  assert.throws(() => turn([{ id: "swift", mode: "melee", takedown: true }]), RangeError, "53j");
  assert.throws(() => turn([SA("ranged", { takedown: true })]), RangeError, "53j");
  ok(turn([{ id: "charge", grapple: true }]), "53k");
  assert.throws(() => turn([SA("melee", { grapple: true, takedown: true })]), RangeError, "53k");
  assert.throws(() => turn([{ id: "charge", replaceAttack: "knockDown", grapple: true }]), RangeError, "53k");
  assert.throws(() => wt([W("E1", { grapple: true })]), RangeError, "53k");
  // 53o, 53s
  const pin = [{ source: "pinned", cap: "oneHalf" }];
  const capped = (actions, actionCaps, grants = []) => turn(actions, { actionCaps, grants });
  ok(capped([SA()], pin), "53o");
  has(capped([SA(), H("aim")], pin), "CAPPED", "53o");
  has(capped([{ id: "suppressingFire" }], pin), "CAPPED", "53o");
  ok(capped([SA(), { id: "other", type: "free" }], pin), "53o: разговор");
  const onlyMove = [{ source: "pinned", cap: "oneHalf", only: ["move"] }];
  has(capped([SA()], onlyMove), "CAPPED", "53o");
  ok(capped([H("move")], onlyMove), "53o");
  has(capped([H("move")], [{ source: "pinned", cap: "none" }]), "CAPPED", "53o");
  assert.throws(() => capped([H("move")], [{ source: "pinned", cap: "twoHalf" }]), RangeError, "53o");
  const gu = { kind: "extraAction", id: "move", type: "half", subtypes: ["move"], source: "guerrilla", outsideBudget: true };
  assert.equal(35 + mods({ id: "standardAttack", mode: "ranged", target: { running: false } }) - 20 + 30, 55, "53s: 35 + 10 − 20 + 30");
  ok(capped([SA(), { id: "move", grant: "guerrilla" }], pin, [gu]), "53s");
  has(capped([{ id: "move", grant: "guerrilla" }], [{ source: "pinned", cap: "none" }], [gu]), "CAPPED", "53s");
  const gu2 = { kind: "extraAction", id: "aim", type: "half", subtypes: ["concentration"], source: "guerrilla2", outsideBudget: true };
  has(capped([{ id: "aim", grant: "guerrilla2" }], onlyMove, [gu2]), "CAPPED", "53s");
  // 53v, 53w
  const tw = (items, modes = ["ranged"]) => ({ kind: "twoWeapon", modes, items, source: "twoWeaponWielder" });
  const off = (item, extra = {}) => ({ id: "standardAttack", item, offhand: true, ...extra });
  ok(turn([SA("ranged", { item: "P1" }), off("P2"), H("move")], { grants: [tw(["P1", "P2"])] }), "53v");
  has(turn([SA("ranged", { item: "P1" }), off("P2")]), "TWO_WEAPON", "53v: без гранта");
  has(turn([H("move"), off("P2")], { grants: [tw(["P1", "P2"])] }), "TWO_WEAPON", "53v: после move");
  has(turn([SA("ranged", { item: "P1" }), off("P1")], { grants: [tw(["P1", "P2"])] }), "TWO_WEAPON", "53v: тот же P1");
  has(turn([SA("ranged", { item: "P1" }), off("P2")], { grants: [tw(["P1", "P2"], ["melee"])] }), "TWO_WEAPON", "53v: modes melee");
  has(turn([SA("ranged", { item: "L1" }), off("L2")], { grants: [tw(["P1", "P2"])] }), "TWO_WEAPON", "53v: лазганы");
  const kk = tw(["K1", "K2"], ["melee"]);
  has(turn([W("E1", { item: "K1" }), off("K2", { target: "E1" })], { grants: [ww, kk] }), "WHIRLWIND", "53w");
  ok(turn([SA("melee", { item: "K1" }), off("K2")], { grants: [kk] }), "53w: пара без «Вихря»");
  has(turn([{ id: "knockDown", item: "K1" }, off("K2")], { grants: [kk] }), "TWO_WEAPON", "53w: knockDown");
  // 53y
  const ss = tw(["S1", "S2"]);
  const sup = { id: "suppressingFire", item: "S1", pairItem: "S2" };
  ok(turn([sup], { grants: [ss] }), "53y");
  has(turn([sup, H("move")], { grants: [ss] }), "FULL_PLUS_HALF", "53y");
  has(turn([sup]), "TWO_WEAPON", "53y: без гранта");
  assert.throws(() => turn([{ id: "standardAttack", item: "S1", pairItem: "S2" }], { grants: [ss] }), RangeError, "53y");
  has(turn([{ id: "suppressingFire", item: "S1" }, off("S2")], { grants: [ss] }), "TWO_WEAPON", "53y");
  // 53z — прицел к обеим атакам пары (исполняемо, протокол п. 4.2: пара — одно событие)
  ok(turn([SA("ranged", { item: "P1" }), off("P2")], { grants: [tw(["P1", "P2"])] }), "53z: пара с грантом");
  has(turn([SA("ranged", { item: "P1" }), off("P2")]), "TWO_WEAPON", "53z: без гранта — вторая атака TWO_WEAPON");
  const aimState = aimAfter({ aim: null }, { kind: "aim", value: 10 });
  const pairEv = aimAfter(aimState, { kind: "action", id: "standardAttack", attack: true, pair: true });
  assert.equal(pairEv.aimApplied, 10, "53z: бонус прицела выдан событию пары (aimApplied 10)");
  assert.equal(pairEv.aim, null, "53z: прицел сброшен после пары");
  // модификаторы пары — по TWO-WEAPON (пара + «Амбидекстрия» → { source: 'twoWeapon', value: −10 } каждой руке); в тесте как входы
  const pairMod = -10;
  const targets = ["P1", "P2"].map(() =>
    35 + mods({ id: "standardAttack", mode: "ranged", aim: pairEv.aimApplied }) + pairMod);
  assert.deepEqual(targets, [45, 45], "53z: каждая цель 35 + 10 + 10 − 10 = 45");
  const owPair = aimAfter({ aim: 20, overwatch: true }, { kind: "overwatchFire", pair: true });
  assert.deepEqual([owPair.aimApplied, owPair.aim, owPair.overwatch], [20, null, false], "53z: контроль сектора с pairItem — одно событие, прицел обеим атакам");
  // 53z1
  const S1 = { rof: { single: 1, semi: 3, full: 5 } }, S2 = { rof: { single: 1, semi: 2, full: 0 } };
  ok(turn([{ id: "overwatch", item: "S1", pairItem: "S2" }], { grants: [ss] }), "53z1");
  assert.equal(canUseAction("overwatch", { weapon: S1, pairWeapon: S2, overwatchAction: "fullAuto" }).ok, true, "53z1");
  assert.equal(canUseAction("overwatch", { weapon: S2, overwatchAction: "fullAuto" }).code, "REQUIREMENT", "53z1: у S1 нет длинной");
  ok(turn([{ id: "overwatch", item: "S1", pairItem: "K" }], { grants: [tw(["S1", "K"], ["melee", "ranged"])] }), "53z1: смешанная пара");
  assert.equal(canUseAction("suppressingFire", { weapon: S1, pairWeapon: { rof: { single: 1, semi: 0, full: 0 } } }).code, "REQUIREMENT", "53z1");
  // B-012: тяжёлое оружие H названо — тяжёлый стаббер «–/–/8» (full > 0); единственная причина REQUIREMENT — нет сошек
  const heavyStubber = { id: "тяжёлый стаббер", rof: { single: 0, semi: 0, full: 8 }, heavy: true, braced: false };
  assert.equal(canUseAction("overwatch", { weapon: heavyStubber, overwatchAction: "fullAuto" }).code, "REQUIREMENT", "53z1: H — тяжёлый стаббер без сошек");
});

test("OW-COMBAT-ACTIONS (Q-143 B4): подтип evasion по умению — dodge → move, parry → melee, без умения — RangeError (кейс 53z2)", () => {
  assert.deepEqual(ACTION_CATALOG.evasion.type, "reaction", "53z2: реакция в каталоге");
  assert.deepEqual(catalogSubtypes("evasion", { skill: "dodge" }), ["move"], "53z2: уклонение — move");
  assert.deepEqual(catalogSubtypes("evasion", { skill: "parry" }), ["melee"], "53z2: парирование — melee");
  assert.throws(() => catalogSubtypes("evasion", {}), RangeError, "53z2: без умения — RangeError");
  assert.throws(() => catalogSubtypes("evasion", { skill: "acrobatics" }), RangeError, "53z2: неизвестное умение — RangeError");
  assert.deepEqual(catalogSubtypes("move", {}), ["move"], "прочие действия — как были");
  assert.deepEqual(catalogSubtypes("standardAttack", { mode: "melee" }), ["attack", "melee"], "«по способу атаки» — как были");
  assert.deepEqual(catalogSubtypes("useSkill", {}), ["misc"], "«по входу» без subtypes — как были");
  ok(turn([{ id: "evasion", type: "reaction", skill: "dodge" }]), "53z2: реакция хода с умением — ok");
  assert.throws(() => turn([{ id: "evasion", type: "reaction" }]), RangeError, "53z2: реакция хода без умения — RangeError");
});

/* ───────────── п. 2a: cap 'all', canActOutOfTurn (кейсы 75, 81, 87) ───────────── */

test("OW-COMBAT-ACTIONS п. 2a (D-133, B-049): cap 'all' — никаких действий, включая свободные, и sustain ≠ null (кейс 75, 81)", () => {
  const caps = [{ source: "guardian", cap: "all" }];
  ok(turn([], { actionCaps: caps }), "75: пустой ход — ok");
  has(turn([{ id: "other", type: "free" }], { actionCaps: caps }), "CAPPED", "75: свободное «Другое действие» — CAPPED");
  has(turn([H("move")], { actionCaps: caps }), "CAPPED", "75: move half — CAPPED");
  has(turn([], { actionCaps: caps, sustain: "free" }), "CAPPED", "81: sustain 'free' без действий — CAPPED");
  has(turn([H("move")], { actionCaps: [{ source: "guardian", cap: "all" }, { source: "pinned", cap: "oneHalf" }] }), "CAPPED", "all сильнее прочих элементов");
  // вне хода: canActOutOfTurn читает только 'all' (прочие cap и only — только на собственный ход)
  assert.deepEqual(canActOutOfTurn({ actionCaps: caps }), { ok: false, code: "CAPPED" }, "81: долг «Спасителя» — CAPPED");
  assert.deepEqual(canActOutOfTurn({ actionCaps: [{ source: "pinned", cap: "oneHalf" }] }), { ok: true }, "81: без элемента all — ok");
  assert.deepEqual(canActOutOfTurn({}), { ok: true }, "81: без actionCaps — ok");
  assert.throws(() => canActOutOfTurn({ actionCaps: [{ source: "s1", cap: "half" }] }), RangeError, "81: cap 'half' — RangeError ('all' — допустимое значение, неизвестное — ошибка)");
  assert.throws(() => turn([H("move")], { actionCaps: [{ source: "s1" }] }), RangeError, "элемент без cap — RangeError");
});

test("OW-COMBAT-ACTIONS п. 8 (D-134 «б», кейс 87): отложенное действие при cap 'all' — CAPPED, право сохранено", () => {
  const r = useDelayedAction({
    delayedHalf: true, turnActions: [{ id: "delay" }], action: H("aim"),
    actionCaps: [{ source: "guardian", cap: "all" }],
  });
  assert.deepEqual([r.ok, codes(r), r.delayedHalf], [false, ["CAPPED"], true], "87: выстрела нет, право сохранено (истекает как обычно)");
  const r2 = useDelayedAction({ delayedHalf: true, turnActions: [{ id: "delay" }], action: H("aim") });
  assert.deepEqual([r2.ok, r2.delayedHalf], [true, false], "87: без долга — действует, право потрачено");
});

/* ───────────── п. 3: «Спаситель» и «Контрольный выстрел» (кейсы 76, 77, 82) ───────────── */

test("OW-COMBAT-ACTIONS п. 3 (D-132 «а», D-136 «в», кейс 76): «Спаситель» — четыре ветви права реакции", () => {
  const grant = { kind: "extraAction", id: "guardian", type: "reaction", subtypes: ["misc"], source: "guardian" };
  const state = { ownTurn: false, grants: [grant], normalUsed: false };
  const r = canReact(state, { kind: "guardian", attackId: "a1" });
  assert.deepEqual([r.ok, r.right], [true, "normal"], "76: обычное право свободно, не свой ход — ok");
  const s2 = spendReaction(state, { kind: "guardian", attackId: "a1" });
  assert.equal(s2.normalUsed, true, "76: обычное право израсходовано");
  // обычное право потрачено, есть доп. право избегания (грант extraEvasion «Шаг в сторону») → REACTION_SPENT
  const st = { ownTurn: false, grants: [grant, { kind: "extraEvasion", source: "sidestep" }], normalUsed: true };
  assert.equal(canReact(st, { kind: "guardian", attackId: "a1" }).code, "REACTION_SPENT", "76: доп. права избегания — только избегание");
  // обычное право потрачено, персонаж в «Защитной стойке» → REQUIREMENT (stanceEvasionOnly — раньше обычного права, как кейс 38)
  const ds = canReact({ ownTurn: false, grants: [grant], normalUsed: true, defensiveStance: true }, { kind: "guardian", attackId: "a1" });
  assert.deepEqual([ds.ok, ds.code, ds.reason], [false, "REQUIREMENT", "stanceEvasionOnly"], "76: стойка — REQUIREMENT раньше REACTION_SPENT");
  // в свой ход
  assert.equal(canReact({ ownTurn: true, grants: [grant], normalUsed: false }, { kind: "guardian", attackId: "a1" }).code, "OWN_TURN", "76: в свой ход — OWN_TURN");
});

test("OW-COMBAT-ACTIONS п. 3 (D-132, B-050, кейс 77): «Контрольный выстрел» — ownTurn-грант, требования lastAttack/ДБ/успех", () => {
  const grant = { kind: "extraAction", id: "overkill", type: "reaction", subtypes: ["misc"], source: "overkill", ownTurn: true };
  const st = (lastAttack, extra = {}) => ({ ownTurn: true, grants: [grant], normalUsed: false, lastAttack, actionsSinceAttack: 0, ...extra });
  const r = canReact(st({ attackId: "a1", mode: "ranged", success: true }), { kind: "overkill", attackId: "a1" });
  assert.deepEqual([r.ok, r.right], [true, "normal"], "77: ok, обычное право");
  assert.equal(canReact(st({ attackId: "a1", mode: "ranged", success: true }, { actionsSinceAttack: 1 }), { kind: "overkill", attackId: "a1" }).code, "REQUIREMENT", "77: было другое действие");
  assert.equal(canReact(st({ attackId: "a1", mode: "melee", success: true }), { kind: "overkill", attackId: "a1" }).code, "REQUIREMENT", "77: атака не дистанционная");
  assert.equal(canReact(st({ attackId: "a1", mode: "ranged", success: false }), { kind: "overkill", attackId: "a1" }).code, "REQUIREMENT", "77: тест атаки провален");
  assert.equal(canReact({ ownTurn: true, grants: [{ ...grant, ownTurn: undefined }], normalUsed: false, lastAttack: { attackId: "a1", mode: "ranged", success: true }, actionsSinceAttack: 0 }, { kind: "overkill", attackId: "a1" }).code, "OWN_TURN", "77: тот же грант без ownTurn — OWN_TURN");
  assert.equal(canReact(st({ attackId: "a1", mode: "ranged", success: true }, { normalUsed: true }), { kind: "overkill", attackId: "a1" }).code, "REACTION_SPENT", "77: обычное право потрачено");
  assert.equal(canReact(st({ attackId: "a1", mode: "ranged", success: true }, { defensiveStance: true }), { kind: "overkill", attackId: "a1" }).reason, "stanceEvasionOnly", "77: стойка — только избегание");
  assert.throws(() => canReact({ ownTurn: true, grants: [{ kind: "extraAction", id: "overkill", type: "half", subtypes: ["misc"], source: "overkill", ownTurn: true }], normalUsed: false }, { kind: "overkill", attackId: "a1" }), RangeError, "ownTurn у гранта не type 'reaction' — RangeError");
  assert.throws(() => canReact({ ownTurn: true, grants: [{ kind: "extraAction", id: "overkill", type: "reaction", subtypes: ["misc"], source: "overkill", ownTurn: "yes" }], normalUsed: false }, { kind: "overkill", attackId: "a1" }), RangeError, "ownTurn не boolean — RangeError");
});

test("OW-COMBAT-ACTIONS п. 3 (D-132, кейс 82): «Контрольный выстрел» вне своего хода — OWN_TURN не проверяется", () => {
  const grant = { kind: "extraAction", id: "overkill", type: "reaction", subtypes: ["misc"], source: "overkill", ownTurn: true };
  const st = { ownTurn: false, grants: [grant], normalUsed: false, lastAttack: { attackId: "a2", mode: "ranged", success: true }, actionsSinceAttack: 0 };
  const r = canReact(st, { kind: "overkill", attackId: "a2" }); // выстрел контроля сектора
  assert.deepEqual([r.ok, r.right], [true, "normal"], "82: OWN_TURN не проверяется вне хода");
  assert.equal(canReact({ ...st, lastAttack: { attackId: "a1", mode: "ranged", success: true } }, { kind: "overkill", attackId: "a2" }).code, "REQUIREMENT", "82: attackId не тот");
  const s2 = spendReaction(st, { kind: "overkill", attackId: "a2" });
  assert.equal(s2.normalUsed, true, "82: провал теста Восприятия (итог владельца) — право реакции потрачено, dos без изменений");
});

/* ───────────── п. 12: принуждение галлюцинации (кейсы 72–74, 78–80, 83–92) ───────────── */

test("OW-COMBAT-ACTIONS п. 12 (D-132 «д», D-133): строка 0 «Червь!», held ranged — любой режим; первым; остаток обычный (кейс 72)", () => {
  const comp = { row: 0, held: "ranged" };
  ok(turn([SA("ranged", { compelled: true }), H("move")], { compulsion: comp }), "72: остаток бюджета — обычный");
  has(turn([H("move"), SA("ranged", { compelled: true })], { compulsion: comp }), "COMPULSION", "72: не первое");
  has(turn([H("move"), H("aim")], { compulsion: comp }), "COMPULSION", "72: нет обязательного");
  ok(turn([SA("melee", { compelled: true })], { compulsion: comp }), "72: «стреляет … или бьёт» — удар подручным");
});

test("OW-COMBAT-ACTIONS п. 12 (D-133): строка 3 — full + attack по режиму held; строка 4 — одно перемещающее full (кейс 73)", () => {
  ok(turn([{ id: "suppressingFire", compelled: true }], { compulsion: { row: 3, held: "ranged" } }), "73: обстрел");
  has(turn([{ id: "fullAuto", compelled: true }], { compulsion: { row: 3, held: "ranged" } }), "COMPULSION", "73: очередь — частичное");
  has(turn([SA("ranged", { compelled: true })], { compulsion: { row: 3, held: "ranged" } }), "COMPULSION", "73: стандартная — частичное");
  has(turn([{ id: "allOut", compelled: true }], { compulsion: { row: 3, held: "ranged" } }), "COMPULSION", "73: ближний бой при дистанционном в руках");
  ok(turn([{ id: "move", type: "full", compelled: true }], { compulsion: { row: 4 } }), "73: move полным");
  ok(turn([{ id: "run", compelled: true }], { compulsion: { row: 4 } }), "73: бег");
  has(turn([{ id: "move", type: "half", compelled: true }, H("move")], { compulsion: { row: 4 } }), "COMPULSION", "73: нужно одно полное");
  // реакции при строке 4 разрешены (п. 3 без изменений) — уклонение в чужой ход, обычный canReact
  const st = { ownTurn: false, normalUsed: false, grants: [] };
  assert.equal(canReact(st, { kind: "evasion", skill: "dodge", attackId: "a1", attackMode: "ranged" }).ok, true, "73: реакция разрешена");
});

test("OW-COMBAT-ACTIONS п. 12 (D-133): строка 6 — перемещающее; inCover — требования нет; «Невозможность»; RangeError (кейс 74)", () => {
  ok(turn([{ id: "move", type: "half", compelled: true }, SA("ranged")], { compulsion: { row: 6 } }), "74: move half — перемещающее любого типа");
  ok(turn([SA("ranged")], { compulsion: { row: 6, inCover: true } }), "74: жертва в укрытии — обязательного нет");
  ok(turn([H("move")], { compulsion: { row: 3, held: "ranged" }, actionCaps: [{ source: "pinned", cap: "oneHalf" }] }), "74: oneHalf без грантов — full-атак нет, требование не действует");
  assert.throws(() => turn([H("move", { compelled: true }), H("aim", { compelled: true })], { compulsion: { row: 6 } }), RangeError, "74: compelled у двух действий");
  assert.throws(() => turn([H("move", { compelled: true })]), RangeError, "74: compelled без compulsion");
});

test("OW-COMBAT-ACTIONS п. 12 (D-133 «б»): строка 3, held melee/none; без held — RangeError (кейс 78)", () => {
  ok(turn([{ id: "allOut", compelled: true }], { compulsion: { row: 3, held: "melee" } }), "78");
  ok(turn([{ id: "calledShot", mode: "melee", compelled: true }], { compulsion: { row: 3, held: "melee" } }), "78: объявленный удар ближний");
  has(turn([{ id: "stun", compelled: true }], { compulsion: { row: 3, held: "melee" } }), "COMPULSION", "78: оглушение — безуронный приём");
  has(turn([{ id: "suppressingFire", compelled: true }], { compulsion: { row: 3, held: "melee" } }), "COMPULSION", "78: режим не тот");
  ok(turn([{ id: "allOut", compelled: true }], { compulsion: { row: 3, held: "none" } }), "78: без оружия — D-133 «б»");
  assert.throws(() => turn([{ id: "allOut", compelled: true }], { compulsion: { row: 3 } }), RangeError, "78: без held — RangeError");
});

test("OW-COMBAT-ACTIONS п. 12 (D-133 «а»): строка 0, held none/melee — безоружная melee первой, «Подготовка» после (кейс 79)", () => {
  const comp = { row: 0, held: "none" };
  ok(turn([SA("melee", { compelled: true }), { id: "ready", item: "lasgun" }], { compulsion: comp }), "79: безоружная атака первой, остаток — обычный");
  has(turn([{ id: "ready", item: "lasgun" }, SA("melee", { compelled: true })], { compulsion: comp }), "COMPULSION", "79: не первое");
  has(turn([SA("ranged", { compelled: true })], { compulsion: comp }), "COMPULSION", "79: режим");
  has(turn([{ id: "knockDown", compelled: true }], { compulsion: comp }), "COMPULSION", "79: без обычного урона");
  ok(turn([{ id: "swift", mode: "melee", compelled: true }], { compulsion: { row: 0, held: "melee" } }), "79: swift melee");
  assert.throws(() => turn([{ id: "standardAttack", compelled: true }], { compulsion: { row: 0, held: "melee" } }), RangeError, "79: byMode без mode — RangeError");
});

test("OW-COMBAT-ACTIONS п. 12 (D-134): строка 6 — перемещающие id; inCover не boolean; «Невозможность» по actionCaps (кейс 80)", () => {
  ok(turn([{ id: "run", compelled: true }], { compulsion: { row: 6 } }), "80: бег к укрытию");
  has(turn([{ id: "charge", compelled: true }], { compulsion: { row: 6 } }), "COMPULSION", "80: атака — не перемещающее");
  assert.throws(() => turn([H("move")], { compulsion: { row: 6, inCover: "yes" } }), RangeError, "80: inCover не boolean");
  const caps = [{ source: "pinned", cap: "oneHalf" }];
  ok(turn([H("move")], { compulsion: { row: 4 }, actionCaps: caps }), "80: строка 4 — full-передвижений под oneHalf нет, не действует");
  ok(turn([H("move")], { compulsion: { row: 3, held: "ranged" }, actionCaps: caps }), "80: строка 3 — не действует");
  ok(turn([SA("melee", { compelled: true })], { compulsion: { row: 0, held: "melee" }, actionCaps: caps }), "80: строка 0 — действует (стандартная half), выполнено");
  ok(turn([{ id: "move", type: "half", compelled: true }], { compulsion: { row: 6 }, actionCaps: caps }), "80: строка 6 — действует, выполнено");
  // only с cap: CAPPED раньше COMPULSION, требование действует (move half допустим)
  const r = turn([H("aim")], { compulsion: { row: 6 }, actionCaps: [{ source: "s1", cap: "oneHalf", only: ["move"] }] });
  has(r, "CAPPED", "80: п. 2a раньше п. 12");
  has(r, "COMPULSION", "80: требование действует (move half допустим), обязательного нет");
});

test("OW-COMBAT-ACTIONS п. 12 (D-134): поля приёмов у обязательной атаки строк 3/0 (кейс 83)", () => {
  has(turn([SA("melee", { grapple: true, compelled: true })], { compulsion: { row: 0, held: "none" } }), "COMPULSION", "83: захват — не удар по ноге");
  has(turn([SA("melee", { takedown: true, compelled: true })], { compulsion: { row: 0, held: "none" } }), "COMPULSION", "83: нокдаун");
  ok(turn([SA("melee", { compelled: true })], { compulsion: { row: 0, held: "none" } }), "83: чистая атака");
  has(turn([{ id: "charge", grapple: true, compelled: true }], { compulsion: { row: 3, held: "melee" } }), "COMPULSION", "83: захват натиском");
  has(turn([{ id: "charge", replaceAttack: "knockDown", compelled: true }], { compulsion: { row: 3, held: "melee" } }), "COMPULSION", "83: сбивание вместо атаки");
  ok(turn([{ id: "charge", compelled: true }], { compulsion: { row: 3, held: "melee" } }), "83: натиск");
});

test("OW-COMBAT-ACTIONS п. 12 (D-134 «г»): строки 4/6 — только перемещающие; standUp не перемещает (кейс 84)", () => {
  has(turn([{ id: "standUp", compelled: true }], { compulsion: { row: 6 } }), "COMPULSION", "84: не лежит — подъём не перемещение");
  has(turn([{ id: "manoeuvre", compelled: true }], { compulsion: { row: 6 } }), "COMPULSION", "84: манёвр двигает противника");
  ok(turn([{ id: "jump", compelled: true }], { compulsion: { row: 6 } }), "84: прыжок");
  ok(turn([{ id: "tacticalAdvance", compelled: true }], { compulsion: { row: 4 } }), "84");
  ok(turn([{ id: "disengage", compelled: true }], { compulsion: { row: 4 } }), "84: перемещение подтверждает владелец");
});

test("OW-COMBAT-ACTIONS п. 12 (D-134 «г»): prone — строка 6 standUp + движение, строка 4 — только подъём (кейс 85)", () => {
  ok(turn([{ id: "standUp", compelled: true }, H("move")], { compulsion: { row: 6, prone: true } }), "85: подъём, затем движение");
  has(turn([{ id: "standUp", compelled: true }, H("aim")], { compulsion: { row: 6, prone: true } }), "COMPULSION", "85: после подъёма — движение");
  has(turn([{ id: "move", type: "half", compelled: true }], { compulsion: { row: 6, prone: true } }), "COMPULSION", "85: сначала подъём");
  ok(turn([{ id: "standUp", compelled: true }, H("aim")], { compulsion: { row: 4, prone: true } }), "85: строка 4 — остаток обычный");
  ok(turn([{ id: "standUp", compelled: true }], { compulsion: { row: 4, prone: true } }), "85: только подъём");
  assert.throws(() => turn([{ id: "standUp", compelled: true }], { compulsion: { row: 6, prone: 1 } }), RangeError, "85: prone не boolean");
});

test("OW-COMBAT-ACTIONS п. 12 (D-134): «Невозможность» — перебор кандидатов каталога и грантов (кейс 86)", () => {
  const caps = [{ source: "s1", cap: "none" }];
  ok(turn([], { compulsion: { row: 0, held: "melee" }, actionCaps: caps }), "86: без грантов — не действует");
  const g1 = { kind: "typeOverride", id: "standardAttack", type: "free", source: "g1" };
  has(turn([], { compulsion: { row: 0, held: "melee" }, actionCaps: caps, grants: [g1] }), "COMPULSION", "86: кандидат есть (свободная атака по гранту), обязательного нет");
  ok(turn([SA("melee", { grant: "g1", compelled: true })], { compulsion: { row: 0, held: "melee" }, actionCaps: caps, grants: [g1] }), "86: обязательное по гранту");
  assert.throws(() => turn([{ ...SA("melee"), type: "free", compelled: true }], { compulsion: { row: 0, held: "melee" }, actionCaps: caps, grants: [g1] }), RangeError, "86: type ≠ каталожного без ссылки на грант");
  const g2 = { kind: "extraAction", id: "suppressingFire", type: "full", subtypes: ["attack", "ranged"], outsideBudget: true, source: "g2" };
  const oc = [{ source: "pinned", cap: "oneHalf" }];
  has(turn([H("move")], { compulsion: { row: 3, held: "ranged" }, actionCaps: oc, grants: [g2] }), "COMPULSION", "86: внебюджетный обстрел допустим — требование действует");
  ok(turn([{ id: "suppressingFire", grant: "g2", compelled: true }, H("move")], { compulsion: { row: 3, held: "ranged" }, actionCaps: oc, grants: [g2] }), "86: обязательное — по гранту, вне бюджета");
});

test("OW-COMBAT-ACTIONS п. 12 (D-135 «а»): строка 6, prone в укрытии — обязательного нет, compelled не проверяется (кейс 88)", () => {
  const comp = { row: 6, prone: true, inCover: true };
  ok(turn([], { compulsion: comp }), "88: обязательного нет");
  ok(turn([{ id: "standUp", compelled: true }], { compulsion: comp }), "88: подъём по выбору, compelled не нарушает");
  ok(turn([H("aim")], { compulsion: comp }), "88: остаться лёжа");
});

test("OW-COMBAT-ACTIONS п. 12 (D-135): строка 6 prone вне укрытия — движение, только если ещё допустимо (кейс 89)", () => {
  has(turn([{ id: "standUp", compelled: true }], { compulsion: { row: 6, prone: true } }), "COMPULSION", "89: движение ещё допустимо");
  ok(turn([{ id: "standUp", compelled: true }], { compulsion: { row: 6, prone: true }, actionCaps: [{ source: "pinned", cap: "oneHalf" }] }), "89: oneHalf без грантов — достаточно подъёма");
  const r = turn([{ id: "standUp", compelled: true }, H("move")], { compulsion: { row: 6, prone: true }, actionCaps: [{ source: "pinned", cap: "oneHalf" }] });
  has(r, "CAPPED", "89: ход [standUp, move] сам нарушает oneHalf");
  ok(turn([H("move")], { compulsion: { row: 6, prone: true }, actionCaps: [{ source: "s1", cap: "oneHalf", only: ["move"] }] }), "89: подъём недопустим (only) — требование не действует");
  const g3 = { kind: "extraAction", id: "move", type: "half", subtypes: ["move"], outsideBudget: true, source: "g3" };
  has(turn([{ id: "standUp", compelled: true }], { compulsion: { row: 6, prone: true }, actionCaps: [{ source: "pinned", cap: "oneHalf" }], grants: [g3] }), "COMPULSION", "89: внебюджетное движение допустимо");
  ok(turn([{ id: "standUp", compelled: true }, { id: "move", grant: "g3" }], { compulsion: { row: 6, prone: true }, actionCaps: [{ source: "pinned", cap: "oneHalf" }], grants: [g3] }), "89: движение по гранту");
});

test("OW-COMBAT-ACTIONS п. 12 (D-135): серия «Вихря» — COMPULSION; флаги приёмов false — приёма нет (кейс 90, 91)", () => {
  const ww = { kind: "whirlwind", source: "w1", maxAttacks: 2, engaged: ["e1", "e2"] };
  const comp = { row: 0, held: "melee" };
  has(turn([SA("melee", { whirlwind: true, target: "e1", targetEngaged: true, compelled: true })], { compulsion: comp, grants: [ww] }), "COMPULSION", "90: серия «Вихря» — не удар по ноге");
  ok(turn([SA("melee", { grapple: false, compelled: true })], { compulsion: comp, grants: [ww] }), "90: false — приёма нет");
  ok(turn([SA("melee", { takedown: false, compelled: true })], { compulsion: comp }), "91: takedown false");
  ok(turn([SA("melee", { whirlwind: false, compelled: true })], { compulsion: comp }), "91: whirlwind false");
  assert.throws(() => turn([{ id: "charge", replaceAttack: false, compelled: true }], { compulsion: { row: 3, held: "melee" } }), RangeError, "91: replaceAttack false — RangeError (п. 2.11)");
  assert.throws(() => turn([H("move")], { compulsion: { row: 0, held: "melee" }, actionCaps: [{ source: "s1", only: ["move"] }] }), RangeError, "91: элемент без cap — RangeError");
});

test("OW-COMBAT-ACTIONS п. 12 (D-135): строка 6 prone, подъём по гранту — движение ещё допустимо (кейс 92)", () => {
  const caps = [{ source: "pinned", cap: "oneHalf" }];
  ok(turn([{ id: "standUp", compelled: true }], { compulsion: { row: 6, prone: true }, actionCaps: caps }), "92: обычный подъём half исчерпал остаток");
  const g4 = { kind: "typeOverride", id: "standUp", type: "free", source: "g4" };
  has(turn([{ id: "standUp", grant: "g4", compelled: true }], { compulsion: { row: 6, prone: true }, actionCaps: caps, grants: [g4] }), "COMPULSION", "92: подъём свободный — move half ещё допустим");
  ok(turn([{ id: "standUp", grant: "g4", compelled: true }, H("move")], { compulsion: { row: 6, prone: true }, actionCaps: caps, grants: [g4] }), "92: подъём по гранту + движение");
});

test("OW-COMBAT-ACTIONS п. 12: внезапность — требование не проверяется; CAPPED при внезапности по п. 1", () => {
  const comp = { row: 3, held: "ranged" };
  ok(turn([], { compulsion: comp, surprisedThisRound: true }), "внезапный пустой ход — требования нет");
  assert.deepEqual(codes(turn([H("aim")], { compulsion: comp, surprisedThisRound: true })), ["SURPRISED"], "внезапность — п. 1 раньше п. 12");
});

test("OW-COMBAT-ACTIONS п. 12 + п. 6 (D-136 «а»/«б», кейс 93): длительное действие под принуждением", () => {
  const ext = { id: "other", instance: "e1", subtypes: [], halfActionsLeft: 4 };
  const g4 = { kind: "typeOverride", id: "standUp", type: "free", source: "g4" };
  const caps = [{ source: "pinned", cap: "oneHalf" }];
  const SUA = [{ id: "standUp", grant: "g4", compelled: true }, { id: "move", type: "half" }];
  const SUO = { compulsion: { row: 6, prone: true }, actionCaps: caps, grants: [g4], extended: ext };
  // (а) строка 6, лежащий вне укрытия, oneHalf, подъём по гранту: п. 6 критерий кандидата не отменяет
  has(turn([{ id: "standUp", grant: "g4", compelled: true }], SUO),
    "COMPULSION", "93а1: по пп. 2/2a move half ещё допустим — движение обязательно (п. 6 не учитывается)");
  has(turn(SUA, SUO), "BUSY_EXTENDED", "93а2: обязательное не-свободное без abandonExtended — BUSY_EXTENDED");
  const r = turn(SUA, { ...SUO, abandonExtended: true });
  ok(r, "93а3: с abandonExtended — ok");
  assert.deepEqual([r.extended, r.completed], [null, null], "93а3: прогресс длительного потерян");
  // (б) строка 3, held melee, без ограничений
  has(turn([{ id: "allOut", compelled: true }], { compulsion: { row: 3, held: "melee" }, extended: ext }),
    "BUSY_EXTENDED", "93б4: обязательное не-свободное — BUSY_EXTENDED");
  const r2 = turn([{ id: "allOut", compelled: true }], { compulsion: { row: 3, held: "melee" }, extended: ext, abandonExtended: true });
  ok(r2, "93б5: с abandonExtended — ok");
  assert.deepEqual([r2.extended, r2.completed], [null, null], "93б5: прогресс потерян");
  // продолжение длительного — не обязательное действие строки 3
  has(turn([{ id: "other", instance: "e1", continue: true }], { compulsion: { row: 3, held: "melee" }, extended: { ...ext, halfActionsLeft: 2 } }),
    "COMPULSION", "93б6: continue не соответствует строке — COMPULSION");
});

test("OW-COMBAT-ACTIONS п. 12 + п. 2/2a (D-136 «а», «д», кейс 94): поддержание психосил принуждению не мешает и не освобождает", () => {
  const base = { compulsion: { row: 3, held: "melee" } };
  // (а) sustain 'full': требования действует — кандидат allOut проходит п. 2a (D-134: только п. 2a)
  has(turn([], { ...base, sustain: "full" }), "COMPULSION", "94а1: пустой ход — COMPULSION (кандидат есть, поддержание не освобождает)");
  has(turn([{ id: "allOut", compelled: true }], { ...base, sustain: "full" }), "TOO_MANY", "94а2: полное + поддержание full — TOO_MANY (п. 2)");
  const r = turn([{ id: "aim", type: "half" }], { ...base, sustain: "full" });
  assert.deepEqual(codes(r), ["FULL_PLUS_HALF", "COMPULSION"], "94а3: FULL_PLUS_HALF и COMPULSION (обязательного нет)");
  // (б) поддержание прекращено — обязательное помещается
  ok(turn([{ id: "allOut", compelled: true }], { ...base, sustain: null }), "94б: sustain null — ok (подчиниться, прекратив поддержание)");
  // (в) sustain 'half': обязательное есть — COMPULSION нет; allOut + поддержание half — FULL_PLUS_HALF
  assert.deepEqual(codes(turn([{ id: "allOut", compelled: true }], { ...base, sustain: "half" })), ["FULL_PLUS_HALF"], "94в: FULL_PLUS_HALF");
});

test("OW-COMBAT-ACTIONS п. 12 + п. 2a (D-136 «д», ревью Q-210 B1/B2, Q-211 B1, кейс 95): текущий sustain входит в критерий «Невозможности»", () => {
  const caps = [{ source: "s1", cap: "oneHalf" }];
  const base = { compulsion: { row: 0, held: "melee" } };
  const SA = { id: "standardAttack", mode: "melee", compelled: true };
  // (а) oneHalf + sustain 'half': кандидат вместе с поддержанием нарушает п. 2a — требование не действует
  ok(turn([], { ...base, actionCaps: caps, sustain: "half" }), "95а1: ok — требования нет (half + sustain half > oneHalf)");
  has(turn([SA], { ...base, actionCaps: caps, sustain: "half" }), "CAPPED", "95а2: CAPPED (п. 2a раньше п. 12)");
  // (б) поддержание прекращено — требование действует и выполнимо
  has(turn([], { ...base, actionCaps: caps, sustain: null }), "COMPULSION", "95б1: COMPULSION (кандидат проходит п. 2a)");
  ok(turn([SA], { ...base, actionCaps: caps, sustain: null }), "95б2: ok");
  // (в) без ограничений: полное поддержание несовместимо с обязательным; уменьшенное — два частичных
  has(turn([SA], { ...base, actionCaps: [], sustain: "full" }), "FULL_PLUS_HALF", "95в1: FULL_PLUS_HALF");
  ok(turn([SA], { ...base, actionCaps: [], sustain: "half" }), "95в2: ok — поддержание уменьшено (не обязательно null)");
  // (г) как (а), но выдан грант typeOverride standardAttack free: свободный кандидат проходит п. 2a — требование действует
  const g1 = { kind: "typeOverride", id: "standardAttack", type: "free", source: "g1" };
  has(turn([], { ...base, actionCaps: caps, sustain: "half", grants: [g1] }),
    "COMPULSION", "95г1: COMPULSION (свободный кандидат по гранту проходит п. 2a вместе с поддержанием)");
  ok(turn([{ id: "standardAttack", mode: "melee", grant: "g1", compelled: true }], { ...base, actionCaps: caps, sustain: "half", grants: [g1] }),
    "95г2: ok — обязательное по гранту");
});

test("OW-COMBAT-ACTIONS п. 12 + п. 2 (D-136 «а», ревью Q-211, кейс 96): движение после подъёма не требуется, если остатка нет", () => {
  const o = { compulsion: { row: 6, prone: true }, sustain: "half" };
  ok(turn([{ id: "standUp", compelled: true }], o),
    "96: подъём half + поддержание half исчерпали бюджет п. 2 — движение после подъёма не требуется (D-135)");
  has(turn([{ id: "standUp", compelled: true }, { id: "move", type: "half" }], o),
    "TOO_MANY", "96: три частичных вместе с поддержанием (п. 2)");
});

test("OW-COMBAT-ACTIONS п. 3a «Серия многорукого» (D-138 «а», «б»; CREATURE-TRAITS кейсы 13–16, кейс 97 (а)–(к))", () => {
  const grant = { kind: "twoWeapon", modes: ["melee"], items: ["B1", "B2", "B3", "B4"], attacks: 3, source: "multipleArms" };
  const sa = (item, extra = {}) => ({ id: "standardAttack", mode: "melee", item, ...extra });
  const off = (item, extra = {}) => ({ id: "standardAttack", item, offhand: true, ...extra });
  ok(turn([sa("B1"), off("B2"), { id: "swift", item: "B3", offhand: true }, H("move")], { grants: [grant] }),
    "97а: ok — серия из трёх атак одно частичное действие и одна атака, затем move (half)");
  ok(turn([sa("B1"), { id: "swift", item: "B4", offhand: true }], { grants: [grant] }),
    "97б: ok — серия только из B1 + B4 (offhand), items серии ⊆ items гранта");
  has(turn([sa("B1"), off("B2"), { id: "swift", item: "B3", offhand: true }, off("B4")], { grants: [grant] }),
    "TWO_WEAPON", "97в: четвёртая offhand подряд — больше N − 1 = 2");
  has(turn([sa("B1"), off("B1")], { grants: [grant] }), "TWO_WEAPON", "97г: offhand повтором B1 — item серии различны");
  has(turn([sa("B1"), off("B9")], { grants: [grant] }), "TWO_WEAPON", "97д: offhand предметом B9 — вне items гранта");
  has(turn([sa("B1"), off("B2"), { id: "swift", item: "B3", offhand: true }, sa("B4")], { grants: [grant] }),
    "ATTACK_LIMIT", "97е: после серии ещё standardAttack (B4, без offhand) — серия одна атака в лимите п. 4");
  assert.throws(() => turn([sa("B1")], { grants: [{ ...grant, attacks: 5 }] }), RangeError, "97ж: attacks 5 > |items| 4 — RangeError");
  assert.throws(() => turn([sa("B1")], { grants: [{ ...grant, attacks: 1 }] }), RangeError, "97з: attacks 1 < 2 — RangeError");
  assert.throws(() => turn([sa("B1")], { grants: [{ ...grant, source: "twoWeaponWielder" }] }), RangeError,
    "97и: attacks у гранта source 'twoWeaponWielder' — RangeError (только серия многорукого)");
  assert.throws(() => turn([sa("B1")], { grants: [grant, { kind: "twoWeapon", modes: ["melee"], items: ["P1", "P2"], source: "twoWeaponWielder" }] }),
    RangeError, "97к: два гранта twoWeapon в ходу — RangeError (выбор пары или серии — контроллер хода)");
});

test("OW-COMBAT-ACTIONS кейс 98: «Огневой натиск» — поле гранта testMod и вход grantTestMod (D-140 «а», B-004)", () => {
  const rc = { kind: "extraAction", id: "ripperCharge", type: "full", subtypes: ["move"], source: "ripperCharge" };
  const fa = { kind: "extraAction", id: "fullAuto", type: "free", subtypes: ["attack", "ranged"], source: "ripperChargeShot", testMod: 0 };
  // (а) ход [ripperCharge, fullAuto (grant)]
  const t = turn([{ id: "ripperCharge", grant: "ripperCharge" }, { id: "fullAuto", grant: "ripperChargeShot" }], { grants: [rc, fa] });
  ok(t, "98а: ход [ripperCharge (full), fullAuto (free)] ok");
  // (б) attackTestModifiers с grantTestMod 0
  assert.deepEqual(attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: 0 }), [{ source: "action", value: 0 }], "98б: [{ action: 0 }]");
  // (в) без grantTestMod — каталожное −10
  assert.deepEqual(attackTestModifiers({ id: "fullAuto", mode: "ranged" }), [{ source: "action", value: -10 }], "98в: [{ action: −10 }]");
  // (г) grantTestMod 0 + тяжёлое не установлено с грантом heavyBurstUnbraced — без −30
  const g = attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: 0, heavy: true, braced: false, grants: [{ kind: "heavyBurstUnbraced" }] });
  assert.deepEqual(g, [{ source: "action", value: 0 }], "98г: [{ action: 0 }] — без −30");
  // (д) grantTestMod не целое; (е) testMod у гранта без подтипа attack
  assert.throws(() => attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: "0" }), RangeError, "98д");
  assert.throws(() => turn([{ id: "move", grant: "x" }], { grants: [{ kind: "extraAction", id: "fullAuto", type: "free", subtypes: ["move"], source: "x", testMod: 0 }] }), RangeError, "98е");
});

// B-064 C-067 (D-146): формы входа state/ctx — null/массив/строка вместо записи/массива — RangeError; отсутствие — прежнее поведение
test("B-064 C-067: реакции и состояние — state null/[]/строка, grants/reactionBans/usedExtra/evadedAttacks null — RangeError", () => {
  const reaction = { kind: "evasion", attackId: "a1", attackMode: "ranged" };
  for (const bad of [null, [], "state", 7]) {
    assert.throws(() => canReact(bad, reaction), RangeError, `canReact state ${String(bad)} — RangeError`);
    assert.throws(() => reactionRoundStart(bad), RangeError, `reactionRoundStart ${String(bad)} — RangeError`);
    assert.throws(() => reactionOwnTurnStart(bad), RangeError, `reactionOwnTurnStart ${String(bad)} — RangeError`);
    assert.throws(() => effectiveSurprised(bad), RangeError, `effectiveSurprised ${String(bad)} — RangeError`);
  }
  assert.throws(() => canReact({ grants: null }, reaction), RangeError, "state.grants null — RangeError");
  assert.throws(() => canReact({ reactionBans: null }, reaction), RangeError, "state.reactionBans null — RangeError");
  assert.throws(() => canReact({ reactionBans: "x" }, reaction), RangeError, "state.reactionBans строка — RangeError");
  assert.throws(() => spendReaction({ grants: null }, reaction), RangeError, "spendReaction grants null — RangeError");
  assert.throws(() => spendReaction({ evadedAttacks: null }, reaction), RangeError, "state.evadedAttacks null — RangeError");
  assert.throws(() => reactionRoundStart({ usedExtra: null }), RangeError, "state.usedExtra null — RangeError");
  // отсутствие — прежнее поведение
  assert.deepEqual(canReact({}, reaction), { ok: true, right: "normal" }, "без необязательных полей — прежний путь");
});

test("B-064 C-067: attackTestModifiers/aimAfter/canUseAction — ctx.grants/target/weapon/talents: null и чужие формы — RangeError", () => {
  assert.throws(() => attackTestModifiers({ id: "semiAuto", mode: "ranged", heavy: true, grants: null }), RangeError, "ctx.grants null — RangeError");
  assert.throws(() => attackTestModifiers({ id: "standardAttack", mode: "ranged", target: null }), RangeError, "ctx.target null — RangeError");
  assert.throws(() => attackTestModifiers({ id: "standardAttack", mode: "ranged", target: [] }), RangeError, "ctx.target массив — RangeError");
  assert.throws(() => aimAfter(null, {}), RangeError, "aimAfter st null — RangeError");
  assert.deepEqual(aimAfter({ aim: null }, { kind: "action", id: "move" }), { aim: null, overwatch: false, aimApplied: 0 }, "aimAfter без overwatch — прежнее поведение");
  assert.throws(() => canUseAction("standardAttack", null), RangeError, "canUseAction ctx null — RangeError");
  assert.throws(() => canUseAction("standardAttack", { weapon: null }), RangeError, "ctx.weapon null — RangeError");
  assert.throws(() => canUseAction("swift", { talents: null, unarmed: true }), RangeError, "ctx.talents null — RangeError");
  assert.deepEqual(canUseAction("standardAttack"), { ok: true }, "canUseAction без ctx — прежнее поведение");
});
