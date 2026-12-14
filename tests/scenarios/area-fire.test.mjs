import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, attackTestModifiers, actionHits, canReact, spendReaction } from "../../system/module/data/actions.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { blastTargets, areaDamageBase, areaHitDamage, scatterMissPoint, areaEvasion, sprayHits, resolveSprayDamage } from "../../system/module/data/quality-area.mjs";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "../../system/module/data/evasion.mjs";
import { blastComrades, applyComradeHit } from "../../system/module/data/doubles-comrade.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyDamage } from "../../system/module/data/wounds.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";
import { ignite, burningTurn } from "../../system/module/data/fire.mjs";
import { fatigueModifier } from "../../system/module/data/fatigue.mjs";
import { inContact } from "../../system/module/data/contact.mjs";
import { indirectRating, indirectAttack, scatterImpacts, scatterDirection } from "../../system/module/data/quality-indirect.mjs";
import { resolveAmmoDraw } from "../../system/module/data/ammo.mjs";

// Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md
const flak = [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }];
const wounds = (damage = 0) => ({ max: 10, damage, crit: 0 });
// Only War — Книга правил/06 Арсенал/16 Гранаты, ракеты и мины.md
const frag = { id: "frag", damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" }, pen: 0, blast: 3, traits: [] };
const mine = { id: "mine", damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" }, pen: 3, blast: 5, traits: [] };
// Only War — Книга правил/06 Арсенал/13 Зажигательное оружие.md
const flamer = { id: "flamer", pen: 2, spray: true, range: 20 };
// Only War — Книга правил/06 Арсенал/15 Пусковое оружие.md
const mortar = { id: "mortar", indirect: 2, explosive: "launcher", ammoProfile: mine, rof: { single: true, semi: null, full: null }, magSize: 1, reload: "half", accepts: ["mine"] };

function standard(roll, indirect = null) {
  const actions = [{ id: "standardAttack", mode: "ranged", ...(indirect ? { grant: "indirect" } : {}) }];
  assert.equal(validateTurn({ actions, grants: indirect ? [indirect.grant] : [] }).ok, true);
  const mods = [...attackTestModifiers({ id: "standardAttack", mode: "ranged" }), ...(indirect?.testModifiers ?? [])];
  const target = testTarget(40, mods.map((m) => m.value)).target;
  const result = resolveRolledTest(roll, target);
  const hits = actionHits("standardAttack", { mode: "ranged", success: result.success, dos: result.dos, rof: 1, hitMultiplier: 1 });
  return { target, result, hits };
}

function armour(affected, raw, pen, spray = false, comrade = false) {
  const hit = { blast: !spray, spray, ignoreCover: spray, inBlastCentre: affected.inBlastCentre ?? false,
    penCover: pen, penArmour: pen, penArmourNoViscous: pen };
  return resolveArmourHit({ zone: affected.zone, raw, tb: 3, hit, pieces: flak, cover: null,
    ...(comrade ? { comrade: { takeCover: false, K: 3 } } : {}) });
}

function evade(roll, exitDistance, affected) {
  const attack = { id: "blast", attackerId: "thrower", mode: "ranged", area: true, storm: false,
    hitList: [{ hitId: "h1", target: "self", zone: affected.zone }], noDodge: [], noParry: [] };
  const defender = { characteristics: { ag: 35, ws: 35 }, agB: 3, skills: { dodge: 1, parry: 0 }, meleeWeapons: [], engagedWith: [] };
  const area = { exitDistance, constrained: false };
  const reaction = { kind: "evasion", skill: "dodge", attackId: "blast", attackMode: "ranged" };
  assert.equal(canReact({}, reaction).ok, true);
  const state = spendReaction({}, reaction);
  const option = evasionOptions(attack, defender, area);
  assert.equal(option.dodge.allowed, true);
  const target = evasionTarget(attack, defender, { skill: "dodge" });
  assert.equal(target.value, 35);
  const check = evasionTest(target.value, roll, option.dodge.autoFail);
  const after = applyEvasion(attack, defender, { skill: "dodge" }, check);
  const areaResult = areaEvasion({ exitDistance, agBonus: defender.agB, roll, target: target.value });
  assert.equal(areaResult.escaped, after.remainingIds.length === 0);
  assert.equal(canReact(state, { ...reaction, attackId: "other" }).code, "REACTION_SPENT");
  return areaResult;
}

function comradeHit(affected, base) {
  const comrades = blastComrades({ comrades: [{ inContact: true, reachable: true, protected: false }] });
  assert.deepEqual(comrades.hitIndexes, [0]);
  const r = armour(affected, base.raw, frag.pen, false, true);
  assert.equal(r.comradeHit, true);
  assert.equal(applyComradeHit("healthy"), "wounded");
}

test("SCN-T-003-1: фраг-граната попала, один уклонился, товарищ ранен", () => {
  const a = standard(45);
  const jam = resolveJam({ kind: "single", roll: 45, testSuccess: a.result.success, weapon: { id: "frag", explosive: "grenade", ammoProfile: frag }, shooterId: "S" });
  assert.deepEqual([jam.jammed, jam.dud, jam.forcedMiss], [false, null, false]);
  assert.deepEqual([a.target, a.result.success, a.result.dos, a.hits], [50, true, 1, 1]);
  const targets = blastTargets({ radius: frag.blast, distances: [0, 3, 2] });
  assert.deepEqual(targets.affected.map((x) => [x.zone, x.inBlastCentre]), [["body", true], ["body", false], ["body", false]]);
  const escapedA = evade(100, 3, targets.affected[0]).escaped;
  const escapedB = evade(1, 1, targets.affected[1]).escaped;
  assert.deepEqual([escapedA, escapedB], [false, true]);
  const base = areaDamageBase({ dice: [6, 7] });
  assert.equal(base.raw, 13);
  const hit = areaHitDamage({ ammo: frag, base });
  assert.deepEqual(hit, { raw: 13, noDamage: false });
  const aDamage = escapedA ? null : armour(targets.affected[0], hit.raw, frag.pen);
  const bDamage = escapedB ? null : armour(targets.affected[1], hit.raw, frag.pen);
  assert.equal(bDamage, null);
  assert.equal(aDamage.dealtTotal, 6);
  assert.deepEqual(applyDamage(wounds(), aDamage.dealtTotal), wounds(6));
  assert.deepEqual(applyDamage(wounds(), 0), wounds());
  comradeHit(targets.affected[2], hit);
});

test("SCN-T-003-2: промах гранаты, разброс и взрыв в новой точке", () => {
  const a = standard(80);
  const jam = resolveJam({ kind: "single", roll: 80, testSuccess: a.result.success, weapon: { id: "frag", explosive: "grenade", ammoProfile: frag }, shooterId: "S" });
  assert.deepEqual([jam.jammed, jam.dud, jam.forcedMiss], [false, null, false]);
  assert.deepEqual([a.target, a.result.success, a.hits], [50, false, 0]);
  const point = scatterMissPoint({ directionRoll: 2, distanceRoll: 2 });
  assert.deepEqual(point, { direction: 2, distance: 2 });
  assert.equal(scatterDirection(point.direction).direction, "forward");
  // СТЫК: координаты и расстояния от фактической точки предоставляет карта/Мастер.
  const targets = blastTargets({ radius: frag.blast, distances: [point.distance, 0, 3] });
  assert.deepEqual(targets.affected.map((x) => [x.zone, x.inBlastCentre]), [["body", false], ["body", true], ["body", false]]);
  const escaped = evade(100, 2, targets.affected[0]).escaped;
  assert.equal(escaped, false);
  const base = areaDamageBase({ dice: [6, 7] });
  assert.equal(base.raw, 13);
  const hit = areaHitDamage({ ammo: frag, base });
  const da = escaped ? null : armour(targets.affected[0], hit.raw, frag.pen);
  const db = armour(targets.affected[1], hit.raw, frag.pen);
  assert.deepEqual([da.dealtTotal, db.dealtTotal], [5, 6]);
  assert.deepEqual([applyDamage(wounds(), da.dealtTotal), applyDamage(wounds(), db.dealtTotal)], [wounds(5), wounds(6)]);
  comradeHit(targets.affected[2], hit);
});

function sprayed() {
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "ranged", spray: true }] }).ok, true);
  const r = sprayHits({ length: flamer.range, targets: [{ id: "A", distance: 10, ag: 35, roll: 36 }, { id: "B", distance: 20, ag: 35, roll: 100 }] });
  assert.deepEqual(r.tested, ["A", "B"]);
  assert.deepEqual(r.hits, [{ id: "A", zone: "body" }, { id: "B", zone: "body" }]);
  return r.hits;
}

test("SCN-T-003-3: огнемёт, возгорание и начало хода", () => {
  const hits = sprayed();
  const shot = resolveSprayDamage({ hits, baseDice: [5], flat: 4, weapon: flamer });
  assert.deepEqual([shot.sprayDice, shot.jam.jammed, shot.jam.noDamage], [[5], false, false]);
  assert.deepEqual(shot.raws.map((x) => [x.id, x.raw]), [["A", 9], ["B", 9]]);
  const da = armour(hits[0], shot.raws[0].raw, flamer.pen, true);
  const db = armour(hits[1], shot.raws[1].raw, flamer.pen, true);
  assert.deepEqual([da.dealtTotal, db.dealtTotal], [4, 4]);
  const wa = applyDamage(wounds(), da.dealtTotal);
  const wb = applyDamage(wounds(), db.dealtTotal);
  assert.deepEqual([wa, wb], [wounds(4), wounds(4)]);
  // СТЫК: ONHIT без кода: событие ignite и тест Ловкости передаются данными по карточке ONHIT п. 4.
  const igniteEffect = { test: { char: "ag", mod: 0 } };
  const ar = resolveRolledTest(40, 35 + igniteEffect.test.mod);
  const br = resolveRolledTest(1, 35 + igniteEffect.test.mod);
  assert.deepEqual([ar.success, br.success], [false, true]);
  const burning = ignite({ source: { kind: "promethium", flame: true }, test: ar, since: 1 });
  const safe = ignite({ source: { kind: "promethium", flame: true }, test: br, since: 1 });
  assert.equal(burning.applied, true);
  assert.equal(safe.burning, null);
  const turn = burningTurn({ burning: burning.burning, d10: 8, wearer: { flak: 4 }, tb: 3, wounds: wa,
    fatigue: 0, wp: 25, wpRoll: 25, canAct: true, directionD10: 6 });
  assert.deepEqual([turn.damage.raw, turn.damage.burnAP, turn.damage.n], [8, 0, 5]);
  assert.deepEqual(applyDamage(wa, turn.damage.n), wounds(9));
  assert.deepEqual([turn.fatigue.fatigue, turn.fatigue.unconscious, fatigueModifier(turn.fatigue.fatigue)], [1, false, -10]);
  assert.deepEqual([turn.wp.target, turn.wp.success], [15, false]);
  assert.deepEqual(turn.wp.panic.action, { id: "run", type: "full", subtypes: ["move"], directionD10: 6 });
  assert.equal(scatterDirection(turn.wp.panic.action.directionD10).direction, "backLeft");
  assert.equal(validateTurn({ actions: [turn.wp.panic.action] }).ok, true);
  assert.equal(canReact({ reactionBans: turn.wp.panic.reactionsBanned }, { kind: "evasion", skill: "dodge", attackId: "x", attackMode: "ranged" }).code, "REACTION_BANNED");
});

test("SCN-T-003-4: осечка огнемёта отменяет урон всему конусу", () => {
  const shot = resolveSprayDamage({ hits: sprayed(), baseDice: [9], flat: 4, weapon: flamer });
  assert.deepEqual([shot.sprayDice, shot.jam.jammed, shot.jam.noDamage, shot.raws, shot.reason], [[9], true, true, null, "noDamage"]);
  const after = [wounds(), wounds()];
  if (shot.raws) shot.raws.forEach((r, i) => { after[i] = applyDamage(after[i], armour({ zone: "body" }, r.raw, flamer.pen, true).dealtTotal); });
  assert.deepEqual(after, [wounds(0), wounds(0)]);
});

test("SCN-T-003-5: миномёт, товарищ-корректировщик и взрыв смещённой мины", () => {
  const contact = inContact({ distance: 5, solidBarrier: false });
  assert.equal(contact, true);
  const indirect = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, comradeAssist: contact });
  assert.deepEqual([indirect.ok, indirect.actionType, indirect.testModifiers], [true, "full", []]);
  const a = standard(80, indirect);
  assert.deepEqual([a.target, a.result.success, a.hits], [50, false, 0]);
  const mag = { id: "m", ammoType: "cartridge", ammoId: "mine", rounds: 1, capacity: 1 };
  const draw = resolveAmmoDraw({ weapon: mortar, mode: "single", mag });
  assert.equal(draw.ammoSpent, 1);
  const jam = resolveJam({ kind: "single", roll: 80, testSuccess: a.result.success, weapon: mortar, shooterId: "S", ammoSpent: draw.ammoSpent });
  assert.deepEqual([jam.jammed, jam.dud, jam.forcedMiss], [false, null, false]);
  const x = indirectRating({ profile: mortar });
  assert.equal(x, 2);
  const impacts = scatterImpacts({ jam, shotsFired: draw.ammoSpent, hitList: [], primaryAim: "A", indirect: x, bsBonus: 4, comradeAssist: contact,
    hitRolls: [], missDirectionRolls: [2], missDistanceRolls: [[1, 2]] });
  assert.deepEqual([impacts.jammed, impacts.misses], [false, 1]);
  assert.deepEqual(impacts.impacts.map((i) => [i.kind, i.direction, i.distance]), [["miss", "forward", 3]]);
  // СТЫК: карта преобразует направление и расстояние смещения в расстояния целей от фактической точки.
  const targets = blastTargets({ radius: mine.blast, distances: [impacts.impacts[0].distance, 0] });
  assert.deepEqual(targets.affected.map((t) => [t.zone, t.inBlastCentre]), [["body", false], ["body", true]]);
  const base = areaDamageBase({ dice: [6, 6] });
  assert.equal(base.raw, 12);
  const hit = areaHitDamage({ ammo: mine, base });
  const da = armour(targets.affected[0], hit.raw, mine.pen);
  const db = armour(targets.affected[1], hit.raw, mine.pen);
  assert.deepEqual([da.dealtTotal, db.dealtTotal], [7, 8]);
  assert.deepEqual([applyDamage(wounds(), da.dealtTotal), applyDamage(wounds(), db.dealtTotal)], [wounds(7), wounds(8)]);
});
