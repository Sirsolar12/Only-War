import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { rangeBand, circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { hitLocation } from "../../system/module/data/hit-location.mjs";
import { burstHits, burstZones } from "../../system/module/data/burst-hits.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { hitPenetration } from "../../system/module/data/penetration.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyFatigue, fatigueModifier } from "../../system/module/data/fatigue.mjs";
import { applyDamage } from "../../system/module/data/wounds.mjs";
import { resolveFury } from "../../system/module/data/righteous-fury.mjs";
import { resolveHitDamage, critTable } from "../../system/module/data/critical.mjs";
import { critRowEffects, rollEffectDice } from "../../system/module/data/crit-rows.mjs";
import { settleCritEffects } from "../../system/module/data/critical-effects.mjs";
import { applyBleeding, bleedingOfEffect } from "../../system/module/data/conditions.mjs";
import { resolveJam, clearJam } from "../../system/module/data/jams.mjs";
import { resolveAmmoDraw, reloadHalf, reload, applyClearJam, powerProfile } from "../../system/module/data/ammo.mjs";

// Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md
const zones = ["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"];
const flak = { ap: 4, zones, type: "flak", quality: "common", layer: 0 };
// Only War — Книга правил/06 Арсенал/08 Лазерное оружие.md, таблица 6-9
const lasgun = { id: "m36", rof: { single: true, semi: 3, full: null }, magSize: 60, reload: "full", powerRegulation: true, accepts: ["lasBasic"] };
// Only War — Книга правил/06 Арсенал/09 Стаб-оружие.md, таблица 6-10
const autogun = { id: "autogun", rof: { single: true, semi: 3, full: 10 }, magSize: 30, reload: "full", accepts: ["autogun"] };
const cannon = { id: "cannon", rof: { single: true, semi: null, full: null }, magSize: 5, reload: 2, accepts: ["cannon"] };
const magazine = (id, ammoId, rounds, capacity) => ({ id, ammoType: "cartridge", ammoId, rounds, capacity });
const face = (n) => ({ face: n, origin: "rolled", furyEligible: true });
const wounds = (damage = 0) => ({ max: 10, damage, crit: 0 });

function attack(id, bs, roll) {
  assert.equal(validateTurn({ actions: [{ id, mode: "ranged" }] }).ok, true);
  const range = rangeBand({ distance: 50, range: 100 });
  assert.deepEqual([range.band, range.shortRange], ["normal", false]);
  const circumstances = circumstanceModifiers({ test: "rangedAttack", range, target: {} });
  const action = attackTestModifiers({ id, mode: "ranged" });
  const modifier = [...action, ...circumstances.modifiers].reduce((sum, m) => sum + m.value, 0);
  const result = resolveRolledTest(roll, bs + modifier);
  return { result, range, target: bs + modifier };
}

function impact({ zone, die, flat, penValue, dos, tb = 3, cover = null }) {
  const { raw } = rawDamage({ dice: [die], flat, dos });
  // СТЫК: выход PENETRATION имеет короткие имена, ARMOUR требует поля penCover/penArmour/penArmourNoViscous.
  const p = hitPenetration({ profile: { table: penValue }, dos, target: { halvePen: false, zoneViscous: false } });
  const hit = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous };
  const result = resolveArmourHit({ zone, raw, tb, hit, pieces: [flak], cover });
  return { raw, p, result };
}

test("SCN-T-001-1: стандартный выстрел М36 наносит четыре раны", () => {
  const a = attack("standardAttack", 35, 14);
  assert.deepEqual([a.target, a.result.success, a.result.dos], [45, true, 4]);
  const zone = hitLocation({ roll: 14 });
  assert.equal(zone, "body");
  const d = impact({ zone, die: 8, flat: 3, penValue: 0, dos: a.result.dos });
  assert.deepEqual([d.raw, d.p.cover, d.p.armour, d.result.dealtTotal], [11, 0, 0, 4]);
  assert.deepEqual(applyDamage(wounds(4), d.result.dealtTotal), wounds(8));
  const mag = magazine("m", "lasBasic", 60, 60);
  assert.equal(resolveAmmoDraw({ weapon: lasgun, mode: "single", mag }).ammoSpent, 1);
  assert.equal(mag.rounds, 59);
});

test("SCN-T-001-2: 01 и поглощённый флаком выстрел", () => {
  const a = attack("standardAttack", 35, 1);
  assert.deepEqual([a.target, a.result.success, a.result.dos], [45, true, 5]);
  const zone = hitLocation({ roll: 1 });
  assert.equal(zone, "head");
  const d = impact({ zone, die: 2, flat: 3, penValue: 0, dos: a.result.dos });
  assert.deepEqual([d.raw, d.p.armour, d.result.dealtTotal], [5, 0, 0]);
  const fury = resolveFury({ success: a.result.success, faces: [face(2)], dealt: d.result.dealtTotal });
  assert.equal(fury.fury, false);
  assert.deepEqual(applyDamage(wounds(4), fury.write), wounds(4));
  const mag = magazine("m", "lasBasic", 60, 60);
  assert.equal(resolveAmmoDraw({ weapon: lasgun, mode: "single", mag }).ammoSpent, 1);
  assert.equal(mag.rounds, 59);
});

test("SCN-T-001-3: очередь, порог укрытия и последовательный износ", () => {
  const a = attack("fullAuto", 50, 14);
  assert.deepEqual([a.target, a.result.success, a.result.dos], [40, true, 3]);
  const b = burstHits({ mode: "full", rof: 10, roll: 14, target: a.target });
  assert.deepEqual([b.success, b.jammed, b.hits], [true, false, 3]);
  const first = hitLocation({ roll: 14 });
  const locations = burstZones({ hits: b.hits, first, sideOverride: { 3: "right" } });
  assert.deepEqual(locations, ["body", "body", "rightArm"]);
  let cover = { main: { ap: 4, wear: 0, zones: ["body", "rightArm"] }, gunShield: null };
  let w = wounds();
  const actual = [];
  for (const [i, die] of [1, 3, 8].entries()) {
    const d = impact({ zone: locations[i], die, flat: 3, penValue: 0, dos: b.dos, cover });
    cover = d.result.cover;
    // СТЫК: ARMOUR не задаёт форму признака «не остановлено»; отсутствие трактуем как false.
    actual.push([d.raw, d.result.coverAP, Boolean(d.result.stoppedByCover), d.result.dealtTotal, cover.main.wear]);
    w = applyDamage(w, d.result.dealtTotal);
  }
  assert.deepEqual(actual, [[4, 4, true, 0, 0], [6, 4, false, 0, 1], [11, 3, false, 1, 2]]);
  assert.deepEqual(w, wounds(1));
  const mag = magazine("m", "autogun", 30, 30);
  assert.equal(resolveAmmoDraw({ weapon: autogun, mode: "full", mag }).ammoSpent, 10);
  assert.equal(mag.rounds, 20);
});

test("SCN-T-001-4: гнев и критическое ранение ноги", () => {
  const a = attack("standardAttack", 35, 18);
  assert.deepEqual([a.target, a.result.success, a.result.dos], [45, true, 3]);
  const zone = hitLocation({ roll: 18 });
  assert.equal(zone, "rightLeg");
  const power = powerProfile({ weapon: lasgun, power: "high" });
  assert.deepEqual([power.perShot, power.damageFlatBonus, power.penBonus], [4, 2, 2]);
  const d = impact({ zone, die: 10, flat: 3 + power.damageFlatBonus, penValue: power.penBonus, dos: a.result.dos });
  assert.deepEqual([d.raw, d.p.armour, d.result.dealtTotal], [15, 2, 10]);
  const fury = resolveFury({ success: a.result.success, faces: [face(10)], dealt: d.result.dealtTotal, critRolls: [2] });
  assert.deepEqual([fury.fury, fury.write, fury.critRoll], [true, 10, 2]);
  const r = resolveHitDamage({ wounds: wounds(8), n: fury.write, attack: { kind: "ranged", damageType: "energy", zone } });
  assert.deepEqual([r.normal, r.overflow, r.critAdded, r.wounds], [2, 8, 8, { max: 10, damage: 10, crit: 8 }]);
  assert.deepEqual(r.effect, { tableId: "table-8-10", row: 8 });
  const rows = critRowEffects({ ...r.effect, applicationId: "hit-4" }, { zone });
  const failedT = resolveRolledTest(80, 35);
  assert.equal(failedT.success, false);
  const settled = settleCritEffects(rows, () => ({ success: failedT.success }), (effect) => rollEffectDice(effect, () => 4));
  assert.deepEqual(settled.map((e) => e.kind), ["stun", "bleeding", "fatigue", "amputation"]);
  assert.equal(settled.find((e) => e.kind === "fatigue").amount, 4);
  const bleeding = settled.find((e) => e.kind === "bleeding");
  const amp = settled.find((e) => e.kind === "amputation");
  const first = applyBleeding({ effect: bleeding });
  const again = applyBleeding({ instances: first.instances, effect: bleedingOfEffect(amp) });
  assert.deepEqual([first.applied, again.applied, again.instances.length], [true, false, 1]);
  assert.equal(again.instances[0].origin.applicationId, "hit-4");
  const pick = critTable({ damageType: "energy", zone, total: fury.critRoll });
  assert.deepEqual(pick, { tableId: "table-8-10", row: 2 });
  // СТЫК: эффект fatigue передаётся модулю усталости, его штраф — цели следующего теста.
  const fatigue = applyFatigue(3, 0, settled.find((e) => e.kind === "fatigue").amount);
  assert.deepEqual(fatigue, { fatigue: 4, unconscious: true, minutes: 7, wakeFatigue: 3 });
  assert.equal(fatigueModifier(fatigue.fatigue), -10);
  const furyT = resolveRolledTest(20, 35 + fatigueModifier(fatigue.fatigue));
  assert.equal(furyT.success, true);
  assert.deepEqual(settleCritEffects(critRowEffects({ ...pick, applicationId: "fury-4" }, { zone }), () => ({ success: furyT.success }), () => {}), []);
  const mag = magazine("m", "lasBasic", 60, 60);
  assert.equal(resolveAmmoDraw({ weapon: lasgun, mode: "single", power: "high", mag }).ammoSpent, 4);
  assert.equal(mag.rounds, 56);
});

test("SCN-T-001-5: гнев при нулевом уроне записывает одну рану", () => {
  const d = impact({ zone: "body", die: 10, flat: 3, penValue: 0, dos: 1, tb: 10 });
  assert.deepEqual([d.raw, d.p.armour, d.result.dealtTotal], [13, 0, 0]);
  const fury = resolveFury({ success: true, faces: [face(10)], dealt: d.result.dealtTotal });
  assert.deepEqual([fury.fury, fury.write, fury.critRoll], [true, 1, null]);
  assert.deepEqual(applyDamage(wounds(), fury.write), wounds(1));
});

test("SCN-T-001-6: осечка ручной пушки и завершение длительной перезарядки", () => {
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "ranged" }] }).ok, true);
  const roll = resolveRolledTest(100, 45);
  assert.equal(roll.success, false);
  const mag = magazine("old", "cannon", 5, 5);
  const draw = resolveAmmoDraw({ weapon: cannon, mode: "single", mag });
  assert.deepEqual([draw.ammoSpent, mag.rounds], [1, 4]);
  const jam = resolveJam({ kind: "single", roll: 100, testSuccess: roll.success, weapon: cannon, shooterId: "S", ammoSpent: draw.ammoSpent });
  assert.deepEqual([jam.jammed, jam.forcedMiss, jam.jam.ammoLossOnClear], [true, true, "all"]);
  assert.equal(validateTurn({ actions: [{ id: "other", type: "full", subtypes: ["misc"] }] }).ok, true);
  const clearTest = resolveRolledTest(20, 35);
  assert.equal(clearTest.success, true);
  const cleared = clearJam({ method: "standard", weapon: { ...cannon, jammed: jam.jammed, jam: jam.jam, loaded: mag.rounds }, grants: {}, turnState: {}, testSuccess: clearTest.success });
  const lost = applyClearJam({ mag, jam: jam.jam, clear: cleared });
  assert.deepEqual([cleared.jammed, cleared.needsReload, lost.rounds, mag.rounds], [false, true, 0, 0]);
  const time = reloadHalf({ weapon: cannon });
  assert.deepEqual([time.halfActions, time.type], [4, "extended"]);
  const start = validateTurn({ actions: [{ id: "reload", type: time.type, halfActions: time.halfActions, instance: cannon.id }] });
  assert.deepEqual([start.ok, start.extended.halfActionsLeft, start.completed], [true, 2, null]);
  const fresh = magazine("new", "cannon", 5, 5);
  const gun = { ...cannon, loadedMag: "old" };
  assert.equal(reload({ weapon: gun, mag: fresh, type: time.type, signal: null }).code, "NOT_COMPLETED");
  const end = validateTurn({ actions: [{ id: "reload", instance: cannon.id, continue: true }], extended: start.extended });
  assert.deepEqual([end.ok, end.extended, end.completed], [true, null, { id: "reload", instance: cannon.id }]);
  // СТЫК: сигнал AMMO добавляет kind к completed из ACTIONS.
  const loaded = reload({ weapon: gun, mag: fresh, type: time.type, signal: { kind: "completed", instance: end.completed.instance } });
  assert.deepEqual([loaded.ok, loaded.loadedMag], [true, "new"]);
  const shot = resolveRolledTest(14, 45);
  assert.deepEqual([shot.success, shot.dos], [true, 4]);
  const zone = hitLocation({ roll: 14 });
  assert.equal(zone, "body");
  const d = impact({ zone, die: 5, flat: 4, penValue: 2, dos: shot.dos });
  assert.deepEqual([d.raw, d.p.armour, d.result.dealtTotal], [9, 2, 4]);
  assert.deepEqual(applyDamage(wounds(), d.result.dealtTotal), wounds(4));
  assert.equal(resolveAmmoDraw({ weapon: gun, mode: "single", mag: fresh }).ammoSpent, 1);
  assert.equal(fresh.rounds, 4);
});
