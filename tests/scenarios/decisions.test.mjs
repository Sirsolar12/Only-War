import { test } from "node:test";
import assert from "node:assert/strict";
import { circumstanceModifiers, resolveOpposedVsHelpless } from "../../system/module/data/circumstances.mjs";
import { feint, consumeFeintMark } from "../../system/module/data/manoeuvres.mjs";
import { validateTurn, attackTestModifiers, actionHits, canUseAction } from "../../system/module/data/actions.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { critRowEffects } from "../../system/module/data/crit-rows.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { resolveAmmoDraw, reloadHalf, reload, applyClearJam } from "../../system/module/data/ammo.mjs";
import { resolveJam, clearJam } from "../../system/module/data/jams.mjs";
import { hitLocation } from "../../system/module/data/hit-location.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { inContact, followMove } from "../../system/module/data/contact.mjs";
import { canRun, giveOrder } from "../../system/module/data/orders.mjs";
import { resolveDouble, applyComradeHit } from "../../system/module/data/doubles-comrade.mjs";
import { indirectRating, indirectAttack, scatterImpacts } from "../../system/module/data/quality-indirect.mjs";
import { declareAreaAction, suppressionBurstMode } from "../../system/module/data/suppression.mjs";

const W = (damage = 0, crit = 0) => ({ max: 10, damage, crit });
const flak = [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }];
const pen = (n) => ({ penCover: n, penArmour: n, penArmourNoViscous: n });
const autogun = { id: "autogun", rof: { single: true, semi: 3, full: 10 }, magSize: 30, reload: "full", accepts: ["autogun"] };
const stubber = { id: "heavy-stubber", rof: { single: false, semi: null, full: 8 }, magSize: 75, reload: 2, accepts: ["stubber"], stub: true };
const mortar = { id: "Аккатран Mk III", indirect: true, rof: { single: true, semi: null, full: 5 }, magSize: 5, reload: 4, accepts: ["mortar"] };
const mag = (id, ammoId, rounds, capacity) => ({ id, ammoType: "cartridge", ammoId, rounds, capacity });

test("SCN-T-006-1: автоуспех побеждает при ничьей; два автоуспеха — Мастер", () => {
  assert.equal(validateTurn({ actions: [{ id: "feint" }, { id: "standardAttack", mode: "melee" }] }).ok, true);
  const cm = circumstanceModifiers({ test: "meleeOpposed", target: { helpless: true }, attacker: { wsBonus: 3 } });
  assert.deepEqual(cm.forced, { success: true, degrees: 3 });
  const other = resolveRolledTest(15, 35);
  assert.deepEqual([other.success, other.dos], [true, 3]);
  const result = resolveOpposedVsHelpless({ auto: { dos: cm.forced.degrees, bonus: 3 }, other: { ...other, bonus: 3, roll: 15 } });
  assert.deepEqual(result, { winner: "a", outcome: "win", dos: 3 });
  const f = feint({ opposed: result, attackerId: "A", targetId: "B", turnId: "T1" });
  assert.deepEqual([f.result, f.winnerDos, f.mark.scope], ["attackerWon", 3, "nextStandard"]);
  const protectedHit = consumeFeintMark(f.mark, { id: "standardAttack", attackerId: "A", targetId: "B", turnId: "T1" });
  assert.deepEqual([protectedHit.protected, protectedHit.noDodge, protectedHit.noParry, protectedHit.mark.used], [true, ["feint"], ["feint"], true]);
  const both = resolveOpposedVsHelpless({ auto: { dos: cm.forced.degrees, bonus: 3 }, other: { auto: true, success: true, dos: 3, bonus: 3 } });
  assert.deepEqual(both, { winner: null, outcome: "gmDecision" });
  // СТЫК: приём не вызывается до выбора Мастера; выбор оформляется как результат состязания.
  const choice = { winner: "b", outcome: "win", dos: 3 };
  const lost = feint({ opposed: choice, attackerId: "A", targetId: "B", turnId: "T1" });
  assert.deepEqual([lost.result, lost.mark], ["defenderWon", undefined]);
});

test("SCN-T-006-2: крит головы — после серии и вне своего хода", () => {
  const row = critRowEffects({ tableId: "table-8-17", row: 10, applicationId: "c1" });
  assert.ok(row.some((e) => e.kind === "death"));
  const extra = row.find((e) => e.kind === "extraAttack");
  assert.deepEqual([extra.id, extra.grantSource, extra.origin.applicationId, extra.outsideBudget, extra.outsideLimit], ["standardAttack", "crit-8-17", "c1", true, true]);
  // СТЫК: вызывающая сторона привязывает эффект крита к оружию и режиму действия в ACTIONS.
  const grant = { kind: "extraAction", id: extra.id, type: extra.type, subtypes: ["attack", "melee"], item: "ripper", source: extra.grantSource, instance: extra.origin.applicationId, outsideBudget: extra.outsideBudget, outsideLimit: extra.outsideLimit };
  const ww = { kind: "whirlwind", source: "whirlwindOfDeath", maxAttacks: 2, engaged: ["E1", "E2"] };
  const a = { id: "standardAttack", mode: "melee", whirlwind: true, target: "E1", targetEngaged: true };
  const b = { id: "standardAttack", mode: "melee", whirlwind: true, target: "E2", targetEngaged: true, type: "free" };
  const c = { id: "standardAttack", mode: "melee", item: "ripper", grant: "crit-8-17", instance: "c1", target: "E3" };
  const mid = validateTurn({ actions: [a, c, b], grants: [ww, grant] });
  assert.ok(mid.errors.some((e) => e.code === "WHIRLWIND"));
  assert.equal(validateTurn({ actions: [a, b, c], grants: [ww, grant] }).ok, true);
  const overwatch = declareAreaAction({ kind: "overwatch", arcDeg: 45, action: "standardAttack", condition: "target enters" });
  assert.deepEqual([overwatch.kind, overwatch.action], ["overwatch", "standardAttack"]);
  assert.equal(canUseAction(overwatch.kind, { weapon: autogun, overwatchAction: overwatch.action }).ok, true);
  const ammo = mag("M", "autogun", 30, 30);
  const first = resolveAmmoDraw({ weapon: autogun, mode: "single", mag: ammo });
  const roll = resolveRolledTest(10, 45);
  const zone = hitLocation({ roll: 10 });
  assert.deepEqual([first.ammoSpent, ammo.rounds, roll.success, zone], [1, 29, true, "head"]);
  const raw = rawDamage({ dice: [9], flat: 3 }).raw;
  const damage = resolveArmourHit({ zone, raw, tb: 3, pieces: flak, hit: pen(0) });
  const critical = resolveHitDamage({ wounds: W(10, 5), n: damage.dealtTotal, attack: { kind: "ranged", damageType: "impact", zone } });
  assert.deepEqual([raw, damage.dealtTotal, critical.wounds, critical.effect], [12, 5, W(10, 10), { tableId: "table-8-17", row: 10 }]);
  const rangedEffect = critRowEffects({ ...critical.effect, applicationId: "overwatch-c1" }).find((e) => e.kind === "extraAttack");
  assert.deepEqual([rangedEffect.rangedMode, rangedEffect.sameWeapon, rangedEffect.noMove], ["single", true, true]);
  // СТЫК: вне хода планировщик выполняет дополнительный выстрел без validateTurn, выбрав другую цель за первой.
  const second = resolveAmmoDraw({ weapon: autogun, mode: rangedEffect.rangedMode, mag: ammo });
  assert.deepEqual([second.ok, second.ammoSpent, ammo.rounds], [true, 1, 28]);
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "ranged" }, { id: "aim", type: "half" }] }).ok, true);
});

test("SCN-T-006-3: раненый товарищ не следует за бегом", () => {
  const success = resolveRolledTest(33, 45);
  const contact = inContact({ distance: 3 });
  const redirected = resolveDouble({ roll: 33, target: 45, totalHits: 1, comrades: [{ inContact: contact, reachable: true, protected: false }], rng: () => 0 });
  assert.deepEqual([success.success, redirected.comradeHits, redirected.characterHits], [true, 1, 0]);
  const state = redirected.comradeHits === 1 ? applyComradeHit("healthy") : "healthy";
  const comrade = { id: "C", type: "common", temporary: false, state, turn: { actions: [] } };
  assert.deepEqual([state, canRun(comrade)], ["wounded", false]);
  assert.equal(validateTurn({ actions: [{ id: "run" }] }).ok, true);
  const failed = followMove({ moveId: "run", distance: 3, endDistance: 21, comrade });
  assert.deepEqual(failed, { ok: false, code: "COMRADE_WOUNDED" });
  assert.deepEqual(comrade.turn.actions, []);
  // СТЫК: карту и геометрию после отказа ведёт вызывающая сторона: бег строго прочь 3 + 18 = 21 м.
  assert.equal(inContact({ distance: 21 }), false);
  assert.equal(giveOrder({ order: { id: "run", kind: "common" }, comrade, contact: { distance: 3 }, canDeliver: true }).code, "COMRADE_WOUNDED");
  assert.equal(validateTurn({ actions: [{ id: "move", type: "full" }] }).ok, true);
  const followed = followMove({ moveId: "move", distance: 3, endDistance: 4, comrade });
  assert.deepEqual(followed, { ok: true, action: { id: "followMove", type: "half" } });
  assert.equal(inContact({ distance: 4 }), true);
});

test("SCN-T-006-4: осечка и мгновенная длительная перезарядка", () => {
  const gun = { ...stubber, loadedMag: "A" };
  const old = mag("A", "stubber", 30, 75);
  assert.equal(validateTurn({ actions: [{ id: "fullAuto" }] }).ok, true);
  const mods = attackTestModifiers({ id: "fullAuto", mode: "ranged", heavy: true, braced: true });
  const target = testTarget(35, mods.map((m) => m.value)).target;
  const roll = resolveRolledTest(94, target);
  assert.deepEqual([target, roll.success], [25, false]);
  const draw = resolveAmmoDraw({ weapon: gun, mode: "full", mag: old });
  assert.deepEqual([draw.ammoSpent, old.rounds], [8, 22]);
  const jam = resolveJam({ kind: "burst", roll: 94, testSuccess: roll.success, weapon: gun, ammoSpent: draw.ammoSpent });
  assert.equal(jam.jammed, true);
  const clearTest = resolveRolledTest(20, 35);
  const clear = clearJam({ method: "symbol", weapon: { ...gun, jammed: jam.jammed, jam: jam.jam, seized: jam.seized, loaded: old.rounds }, grants: { symbolOfSanctity: true, stubExpertise: true }, turnState: {}, atJamMoment: true, testSuccess: clearTest.success });
  assert.deepEqual([clear.ok, clear.jammed, clear.freeReload, clear.loaded], [true, false, true, 21]);
  const applied = applyClearJam({ mag: old, jam: jam.jam, clear });
  assert.deepEqual([applied.rounds, applied.freeReload, old.rounds], [21, true, 21]);
  const timing = reloadHalf({ weapon: gun });
  assert.deepEqual([timing.halfActions, timing.type], [4, "extended"]);
  // СТЫК: игрок принимает свободную перезарядку; вызывающий код переводит freeReload в сигнал AMMO.
  const replacement = mag("B", "stubber", 75, 75);
  const loaded = reload({ weapon: gun, mag: replacement, type: timing.type, signal: { kind: "jamFreeReload" } });
  assert.deepEqual([loaded.ok, loaded.loadedMag, loaded.previousId, gun.loadedMag, old.rounds], [true, "B", "A", "B", 21]);
});

test("SCN-T-006-5: навесное подавление и пять промахов", () => {
  assert.equal(indirectRating({ profile: mortar }), 2);
  const area = declareAreaAction({ kind: "suppressingFire", arcDeg: 45 });
  const indirect = indirectAttack({ action: area.kind, seesTarget: false, knownLocation: true });
  assert.deepEqual([indirect.ok, indirect.testModifiers, indirect.actionType, indirect.grant], [true, [{ source: "indirect", value: -10 }], null, null]);
  const assisted = indirectAttack({ action: area.kind, seesTarget: false, knownLocation: true, comradeAssist: true });
  assert.deepEqual([assisted.testModifiers, assisted.actionType, assisted.grant], [[], null, null]);
  const bomber = indirectAttack({ action: area.kind, seesTarget: false, knownLocation: true, bombardier: true });
  assert.deepEqual([bomber.actionType, bomber.testModifiers], [null, [{ source: "indirect", value: -10 }]]);
  assert.equal(validateTurn({ actions: [{ id: area.kind, mode: "ranged" }] }).ok, true);
  const requirements = canUseAction("suppressingFire", { weapon: { heavy: true, braced: true, rof: mortar.rof } });
  assert.equal(requirements.ok, true);
  const ammo = mag("m", "mortar", 5, 5);
  const draw = resolveAmmoDraw({ weapon: mortar, mode: "full", suppression: true, mag: ammo });
  assert.deepEqual([draw.ammoSpent, ammo.rounds], [5, 0]);
  const mods = attackTestModifiers({ id: area.kind, mode: "ranged" });
  const target = testTarget(35, [...mods.map((m) => m.value), ...indirect.testModifiers.map((m) => m.value)]).target;
  const attack = resolveRolledTest(60, target);
  assert.deepEqual([target, attack.success], [5, false]);
  const jam = resolveJam({ kind: "burst", roll: 60, testSuccess: attack.success, weapon: mortar, ammoSpent: draw.ammoSpent });
  assert.deepEqual([jam.jammed, jam.forcedMiss], [false, false]);
  const hits = actionHits(area.kind, { mode: "ranged", rof: draw.ammoSpent, success: attack.success && !jam.forcedMiss, dos: attack.dos, hitMultiplier: 1 });
  assert.equal(hits, 0);
  const pin = suppressionBurstMode([{ burstMode: "fullAuto", events: jam.events }]);
  assert.deepEqual(pin, { tests: true, burstMode: "fullAuto" });
  const impacts = scatterImpacts({ jam, shotsFired: draw.ammoSpent, hitList: [], primaryAim: "A", indirect: 2, bsBonus: 3, hitRolls: [],
    missDirectionRolls: [2, 8, 5, 1, 3], missDistanceRolls: [[2, 3], [4, 5], [1, 1], [7, 3], [8, 8]] });
  assert.equal(impacts.misses, 5);
  assert.deepEqual(impacts.impacts.map((p) => [p.kind, p.direction, p.distance]), [["miss", "forward", 5], ["miss", "back", 9], ["miss", "right", 2], ["miss", "forwardLeft", 10], ["miss", "forwardRight", 16]]);
});
