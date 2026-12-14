import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, attackTestModifiers, actionHits } from "../../system/module/data/actions.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { inContact, directTarget, followMove } from "../../system/module/data/contact.mjs";
import { resolveDouble, applyComradeHit } from "../../system/module/data/doubles-comrade.mjs";
import { hitLocation } from "../../system/module/data/hit-location.mjs";
import { burstZones } from "../../system/module/data/burst-hits.mjs";
import { declareAreaAction, suppressionBurstMode, pinningTest, pinnedState, pinningRecovery } from "../../system/module/data/suppression.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";
import { resolveAmmoDraw, powerProfile } from "../../system/module/data/ammo.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyDamage } from "../../system/module/data/wounds.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { critRowEffects, rollEffectDice } from "../../system/module/data/crit-rows.mjs";
import { filterCritEffects, settleCritEffects } from "../../system/module/data/critical-effects.mjs";
import { applyCharDamage, currentCharValue } from "../../system/module/data/char-damage.mjs";
import { applyFatigue, fatigueModifier } from "../../system/module/data/fatigue.mjs";
import { limbLossResolve, amputationSide, mergeAmputations, bleedingOfEffect, applyBleeding } from "../../system/module/data/conditions.mjs";
import { burnFate } from "../../system/module/data/fate.mjs";

// Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md
const flak = [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }];
const wounds = (damage = 0, crit = 0) => ({ max: 10, damage, crit });
// Only War — Книга правил/06 Арсенал/09 Стаб-оружие.md
const autogun = { id: "autogun", rof: { single: true, semi: 3, full: 10 }, magSize: 30, reload: "full", accepts: ["autogun"] };
// Only War — Книга правил/06 Арсенал/08 Лазерное оружие.md
const lasgun = { id: "m36", rof: { single: true, semi: 3, full: null }, magSize: 60, reload: "full", powerRegulation: true, accepts: ["lasBasic"] };

function standard(roll) {
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "ranged" }] }).ok, true);
  const mods = attackTestModifiers({ id: "standardAttack", mode: "ranged" });
  const target = testTarget(35, mods.map((m) => m.value)).target;
  const result = resolveRolledTest(roll, target);
  const hits = actionHits("standardAttack", { mode: "ranged", rof: 1, success: result.success, dos: result.dos, hitMultiplier: 1 });
  return { target, result, hits };
}
function resolveArmour(zone, die, flat, pen, suppressing = false, comrade = false) {
  const raw = rawDamage({ dice: [die], flat }).raw;
  const hit = { penCover: pen, penArmour: pen, penArmourNoViscous: pen, suppressing };
  const r = resolveArmourHit({ zone, raw, tb: 3, hit, pieces: flak, cover: null, ...(comrade ? { comrade: { takeCover: false, K: 3 } } : {}) });
  return { raw, r };
}

function attackDouble(roll, distance) {
  const attack = standard(roll);
  assert.deepEqual([attack.target, attack.result.success, attack.hits], [45, true, 1]);
  const contact = inContact({ distance, solidBarrier: false });
  const double = resolveDouble({ roll, target: attack.target, totalHits: attack.hits,
    comrades: [{ inContact: contact, reachable: true, protected: false }], rng: () => 0 });
  return { attack, contact, double };
}

test("SCN-T-004-1: два дубля выводят товарища из строя", () => {
  const first = attackDouble(33, 5);
  assert.equal(first.contact, true);
  assert.equal(directTarget({ inContact: first.contact }).code, "COMRADE_PROTECTED");
  assert.deepEqual([first.double.isDouble, first.double.comradeHits, first.double.characterHits], [true, 1, 0]);
  const firstDamage = resolveArmour(hitLocation({ roll: 33 }), 5, 3, 0, false, true);
  assert.deepEqual([firstDamage.raw, firstDamage.r.comradeHit], [8, true]);
  const state = firstDamage.r.comradeHit ? applyComradeHit("healthy") : "healthy";
  assert.equal(state, "wounded");
  const second = attackDouble(22, 5);
  assert.deepEqual([second.double.isDouble, second.double.comradeHits, second.double.characterHits], [true, 1, 0]);
  const secondDamage = resolveArmour(hitLocation({ roll: 22 }), 8, 3, 0, false, true);
  assert.deepEqual([secondDamage.raw, secondDamage.r.comradeHit], [11, true]);
  assert.equal(secondDamage.r.comradeHit ? applyComradeHit(state) : state, "dead");
  assert.deepEqual(applyDamage(wounds(), 0), wounds());
});

test("SCN-T-004-2: дубль вне контакта не перенаправляется", () => {
  const shot = attackDouble(33, 6);
  assert.equal(shot.contact, false);
  assert.equal(directTarget({ inContact: shot.contact }).canTargetDirectly, true);
  assert.deepEqual([shot.double.isDouble, shot.double.comradeHits, shot.double.characterHits], [true, 0, 1]);
  const zone = hitLocation({ roll: 33 });
  assert.equal(zone, "body");
  const damage = resolveArmour(zone, 8, 3, 0);
  assert.deepEqual([damage.raw, damage.r.dealtTotal], [11, 4]);
  assert.deepEqual(applyDamage(wounds(), damage.r.dealtTotal), wounds(4));
  const comradeState = shot.double.comradeHits ? applyComradeHit("healthy") : "healthy";
  assert.equal(comradeState, "healthy");
});

test("SCN-T-004-3: подавление, два попадания и ограничение действий", () => {
  assert.equal(validateTurn({ actions: [{ id: "suppressingFire", mode: "ranged" }] }).ok, true);
  const area = declareAreaAction({ kind: "suppressingFire", arcDeg: 45 });
  assert.deepEqual(area, { kind: "suppressingFire", arcDeg: 45 });
  const mag = { id: "mag", ammoType: "cartridge", ammoId: "autogun", rounds: 30, capacity: 30 };
  const draw = resolveAmmoDraw({ weapon: autogun, mode: "burst", suppression: true, mag });
  assert.deepEqual([draw.ammoSpent, mag.rounds], [3, 27]);
  const mods = attackTestModifiers({ id: area.kind, mode: "ranged" });
  const target = testTarget(60, mods.map((m) => m.value)).target;
  const roll = resolveRolledTest(15, target);
  assert.deepEqual([target, roll.success, roll.dos], [40, true, 3]);
  const jam = resolveJam({ kind: "burst", roll: 15, testSuccess: roll.success, weapon: autogun, ammoSpent: draw.ammoSpent });
  assert.deepEqual([jam.jammed, jam.forcedMiss], [false, false]);
  const pinMode = suppressionBurstMode([{ burstMode: "semiAuto", events: jam.events }]);
  assert.deepEqual(pinMode, { tests: true, burstMode: "semiAuto" });
  const hits = actionHits(area.kind, { mode: "ranged", rof: draw.ammoSpent, success: roll.success && !jam.forcedMiss, dos: roll.dos, hitMultiplier: 1 });
  assert.equal(hits, 2);
  const first = hitLocation({ roll: 15 });
  const zones = burstZones({ hits, first });
  assert.deepEqual(zones, ["body", "body"]);
  // СТЫК: выбор целей попаданий делает Мастер / интерфейс; для этого сценария заданы A, B.
  const selected = ["A", "B"];
  const hitsByTarget = selected.map((id, i) => ({ id, ...resolveArmour(zones[i], [7, 3][i], 3, 0, true) }));
  assert.deepEqual(hitsByTarget.map((d) => [d.id, d.raw, d.r.dealtTotal]), [["A", 10, 3], ["B", 6, 0]]);
  assert.deepEqual(hitsByTarget.map((d) => applyDamage(wounds(), d.r.dealtTotal)), [wounds(3), wounds()]);
  const common = { wp: 25, source: area.kind, burstMode: pinMode.burstMode, round: 1, shooterId: "S" };
  const a = pinningTest({ ...common, rolls: [30] });
  const b = pinningTest({ ...common, rolls: [1] });
  assert.deepEqual([a.target, a.self, a.pinned, b.target, b.self], [15, "fail", { since: 1, byId: "S" }, 15, "pass"]);
  assert.ok(a.pinned);
  const state = pinnedState({ inCover: false, coverNearby: true });
  assert.deepEqual(state, { constraint: "seekCover", actionCaps: [{ source: "pinned", cap: "oneHalf", only: ["move"] }], moveGoal: "nearestCover" });
  assert.equal(validateTurn({ actions: [{ id: "move", type: "half" }], actionCaps: state.actionCaps }).ok, true);
  for (const actions of [[{ id: "standardAttack", mode: "ranged" }], [{ id: "move", type: "half" }, { id: "aim", type: "half" }]]) {
    assert.ok(validateTurn({ actions, actionCaps: state.actionCaps }).errors.some((e) => e.code === "CAPPED"));
  }
  const recovery = pinningRecovery({ wp: 25, inCover: true, notFiredUpon: false, rolls: [55] });
  assert.deepEqual([recovery.target, recovery.result, recovery.removed], [55, "pass", true]);
});

test("SCN-T-004-4: следование на границе и бюджет товарища", () => {
  assert.equal(validateTurn({ actions: [{ id: "move", type: "half" }] }).ok, true);
  assert.equal(inContact({ distance: 3 }), true);
  const free = { actions: [] };
  const first = followMove({ moveId: "move", distance: 3, endDistance: 5, comrade: { turn: free } });
  assert.deepEqual(first, { ok: true, action: { id: "followMove", type: "half" } });
  // СТЫК: грант «Партизанская война» задаёт владелец полка после успешной атаки по беззаботной цели.
  const grant = { kind: "extraAction", id: "move", type: "half", subtypes: ["move"], source: "guerrilla", outsideBudget: true };
  const attackTarget = testTarget(35, [...attackTestModifiers({ id: "standardAttack", mode: "ranged" }).map((m) => m.value), 30]).target;
  assert.deepEqual([attackTarget, resolveRolledTest(20, attackTarget).success], [75, true]);
  assert.equal(validateTurn({ actions: [{ id: "move", type: "half" }, { id: "standardAttack", mode: "ranged" }, { id: "move", grant: "guerrilla" }], grants: [grant] }).ok, true);
  const spent = { actions: [first.action] };
  assert.equal(validateTurn({ actions: [...spent.actions, { id: "move", type: "half" }] }).ok, true);
  assert.deepEqual(followMove({ moveId: "move", distance: 5, endDistance: 5, comrade: { turn: spent } }), { ok: false, code: "SAME_HALF" });
  const far = followMove({ moveId: "move", distance: 3, endDistance: 6, comrade: { turn: free } });
  assert.deepEqual(far, { ok: false, code: "FOLLOW_END_OUT_OF_RANGE" });
  assert.deepEqual(free.actions, []);
  const full = { actions: [{ id: "move", type: "full" }] };
  assert.equal(validateTurn(full).ok, true);
  assert.deepEqual(followMove({ moveId: "move", distance: 3, endDistance: 5, comrade: { turn: full } }), { ok: false, code: "COMRADE_NO_ACTIONS" });
});

test("SCN-T-004-5: накопление ран и критов, ампутация и сожжённая судьба", () => {
  const power = powerProfile({ weapon: lasgun, power: "high" });
  assert.deepEqual([power.perShot, power.damageFlatBonus, power.penBonus], [4, 2, 2]);
  let w = wounds();
  let crit6;
  for (const [i, die] of [1, 4, 5, 6].entries()) {
    const impact = resolveArmour("rightArm", die, 3 + power.damageFlatBonus, power.penBonus);
    assert.equal(impact.r.dealtTotal, die);
    const result = resolveHitDamage({ wounds: w, n: impact.r.dealtTotal, attack: { kind: "ranged", damageType: "energy", zone: "rightArm" } });
    w = result.wounds;
    assert.deepEqual(w, [wounds(1), wounds(5), wounds(10), wounds(10, 6), wounds(10, 10)][i]);
    if (i === 3) crit6 = result;
  }
  assert.deepEqual(crit6.effect, { tableId: "table-8-7", row: 6 });
  const effects = critRowEffects({ ...crit6.effect, applicationId: "hit4" }, { zone: "rightArm" });
  const initial = () => ({ base: 35, permLoss: 0, damage: 0 });
  let ws = initial(); let bs = initial(); let fatigue = 0; let limb;
  const dice = [6, 8, 2, 4];
  const resolved = settleCritEffects(filterCritEffects(effects), (effect) => {
    limb = limbLossResolve({ effect, toughness: 35, modifiers: [fatigueModifier(fatigue)], roll: 20, weeksD10: 4 });
    assert.equal(limb.target, 25);
    return { success: limb.outcome === "limbUseless" };
  }, (effect) => {
    const e = rollEffectDice(effect, () => dice.shift());
    if (e.kind === "charDamage" && e.char === "ws") ws = applyCharDamage(ws, e.amount);
    if (e.kind === "charDamage" && e.char === "bs") bs = applyCharDamage(bs, e.amount);
    if (e.kind === "fatigue") fatigue = applyFatigue(3, fatigue, e.amount).fatigue;
    return e;
  });
  assert.deepEqual([currentCharValue(ws), currentCharValue(bs), fatigue], [32, 31, 1]);
  assert.deepEqual([limb.outcome, limb.instance.part, limb.instance.limb, limb.instance.duration], ["limbUseless", "hand", "rightArm", { weeks: 3 }]);
  const injured = resolved.find((e) => e.kind === "limbUseless");
  assert.deepEqual([injured.part, injured.limb, injured.duration], ["hand", "rightArm", { weeks: 3 }]);
  assert.equal(dice.length, 0);
  const finalImpact = resolveArmour("rightArm", 4, 3 + power.damageFlatBonus, power.penBonus);
  assert.equal(finalImpact.r.dealtTotal, 4);
  const crit10 = resolveHitDamage({ wounds: w, n: finalImpact.r.dealtTotal, attack: { kind: "ranged", damageType: "energy", zone: "rightArm" } });
  w = crit10.wounds;
  assert.deepEqual(w, wounds(10, 10));
  assert.deepEqual(crit10.effect, { tableId: "table-8-7", row: 10 });
  const fatal = settleCritEffects(filterCritEffects(critRowEffects({ ...crit10.effect, applicationId: "hit5" }, { zone: "rightArm" })), () => { throw new Error("нет условных эффектов"); }, (e) => e);
  assert.deepEqual(fatal.map((e) => e.kind), ["amputation", "death"]);
  const amp = fatal[0];
  const parts = mergeAmputations([], { part: amp.part, side: amputationSide(amp) });
  assert.deepEqual(parts, [{ part: "arm", side: "right" }]);
  const bleeding = applyBleeding({ effect: bleedingOfEffect(amp) });
  assert.equal(bleeding.applied, true);
  assert.equal(bleeding.instances[0].origin.applicationId, "hit5");
  const fate = burnFate({ max: 2, value: 2, temporary: [] });
  assert.deepEqual(fate, { max: 1, value: 1, temporary: [] });
  // СТЫК: FATE возвращает новый запас, но состояние «жив после сжигания» и сохранение ран/эффектов ведёт вызывающая сторона.
  assert.equal(fatal.some((e) => e.kind === "death") && fate !== null, true);
  assert.deepEqual(w, wounds(10, 10));
});
