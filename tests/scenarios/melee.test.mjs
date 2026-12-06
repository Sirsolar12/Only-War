import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, attackTestModifiers, actionHits, canReact, spendReaction } from "../../system/module/data/actions.mjs";
import { engaged, circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { resolveOpposed } from "../../system/module/dice/opposed.mjs";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "../../system/module/data/evasion.mjs";
import { hitLocation } from "../../system/module/data/hit-location.mjs";
import { resolveHit } from "../../system/module/data/quality-damage.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { hitPenetration } from "../../system/module/data/penetration.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyDamage } from "../../system/module/data/wounds.mjs";
import { twoWeaponGrant, twoWeaponModifiers, pairTargetCheck } from "../../system/module/data/two-weapon.mjs";
import { unarmedProfile, unarmedAttack, grappleAttempt, grappleState, validateGrappleTurn, controllerAction, victimAction } from "../../system/module/data/unarmed-grapple.mjs";
import { applyFatigue, fatigueModifier } from "../../system/module/data/fatigue.mjs";
import { knockDownVia, knockDownTargets, knockDown } from "../../system/module/data/manoeuvres.mjs";

// Only War — Книга правил/11 Противники и NPC/NPC/Имперский гвардеец.md
const allZones = ["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"];
const flak = { ap: 4, zones: allZones, type: "flak", quality: "common", layer: 0 };
const guard = {
  characteristics: { ag: 35, ws: 35 }, agB: 3, skills: { dodge: 1, parry: 0 },
  engagedWith: ["vet"], meleeWeapons: [{ id: "guard-knife", traits: {} }],
};
// Only War — Книга правил/06 Арсенал/19 Цепное оружие.md; EVASION, Источники: PDF, с. 181–182.
const sword = { id: "sword", mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced: true } };
// Only War — Книга правил/06 Арсенал/22 Низкотехнологичное оружие.md
const knife = { id: "knife", mode: "melee", oneHanded: true, weaponClass: null, traits: {} };
const wounds = (damage = 0) => ({ max: 10, damage, crit: 0 });

function meeting() {
  const character = { hostile: true, adjacent: true, conscious: true };
  const result = engaged(character, character);
  assert.equal(result, true);
  return result;
}

function attackRoll({ roll, numbers = null, prone = false, extra = [] }) {
  assert.equal(meeting(), true);
  const c = circumstanceModifiers({ test: "meleeAttack", target: { prone }, numbers });
  const action = attackTestModifiers({ id: "standardAttack", mode: "melee" });
  const target = testTarget(42, [...action, ...c.modifiers, ...extra].map((m) => m.value)).target;
  const result = resolveRolledTest(roll, target);
  const hits = actionHits("standardAttack", { mode: "melee", success: result.success, dos: result.dos, wsBonus: 4, hitMultiplier: 1 });
  return { target, result, hits, modifiers: c.modifiers };
}

function evasion({ id, zone, skill, roll }) {
  const attack = { id, attackerId: "vet", mode: "melee", area: false, storm: false,
    hitList: [{ hitId: "h1", target: "self", zone }], attackerWeapon: { id: "sword" }, noDodge: [], noParry: [] };
  const reaction = { kind: "evasion", skill, attackId: id, attackMode: "melee" };
  assert.equal(canReact({}, reaction).ok, true);
  const state = spendReaction({}, reaction);
  const options = evasionOptions(attack, guard);
  assert.equal(options[skill].allowed, true);
  const choice = skill === "parry" ? { skill, weaponId: "guard-knife" } : { skill };
  const target = evasionTarget(attack, guard, choice);
  const result = evasionTest(target.value, roll);
  return { target, result, after: applyEvasion(attack, guard, choice, result), state };
}

function weaponDamage({ zone, rolls, sides, tearing, flat, pen, dos }) {
  const quality = resolveHit({ profile: { n: 1, s: sides }, rolls, tearing, ranged: false, aimApplied: false,
    mode: "single", dos, hit: true, t: 35 });
  const raw = rawDamage({ dice: quality.dice, flat, addSb: true, sb: 4, dos }).raw;
  const p = hitPenetration({ profile: { table: pen }, dos, target: { halvePen: false, zoneViscous: false } });
  // СТЫК: значения PENETRATION упаковываются в поля ARMOUR для данного попадания.
  const hit = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous };
  const armour = resolveArmourHit({ zone, raw, tb: quality.tb, hit, pieces: [flak] });
  return { quality, raw, p, armour };
}

for (const [number, parryRoll, succeeds] of [[1, 10, true], [2, 100, false]]) {
  test(`SCN-T-002-${number}: цепной меч и ${succeeds ? "успешное" : "неуспешное"} парирование`, () => {
    assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "melee" }] }).ok, true);
    const a = attackRoll({ roll: 32, numbers: { own: 2, enemy: 1 } });
    assert.deepEqual([a.target, a.result.success, a.result.dos, a.hits], [62, true, 4, 1]);
    assert.equal(a.modifiers.reduce((s, m) => s + m.value, 0), 10);
    const zone = hitLocation({ roll: 32 });
    assert.equal(zone, "leftArm");
    const e = evasion({ id: "attack", zone, skill: "parry", roll: parryRoll });
    assert.equal(e.target.value, 15);
    assert.equal(e.result.success, succeeds);
    assert.deepEqual(e.after.remainingIds, succeeds ? [] : ["h1"]);
    assert.equal(canReact(e.state, { kind: "evasion", skill: "parry", attackId: "another", attackMode: "melee" }).code, "REACTION_SPENT");
    if (succeeds) {
      assert.deepEqual(applyDamage(wounds(), 0), wounds());
    } else {
      const d = weaponDamage({ zone, rolls: [3, 8], sides: 10, tearing: true, flat: 2, pen: 2, dos: a.result.dos });
      assert.deepEqual([d.quality.dice, d.quality.tb, d.raw, d.p.armour, d.armour.dealtTotal], [[8], 3, 14, 2, 9]);
      assert.deepEqual(applyDamage(wounds(), d.armour.dealtTotal), wounds(9));
    }
  });
}

test("SCN-T-002-3: парное оружие, уклонение от первого удара", () => {
  const wielder = { dominantHand: "right", talents: { twoWeaponMelee: true, ambidextrous: true } };
  const hands = { left: knife, right: sword };
  const { grant, reason } = twoWeaponGrant(wielder, hands);
  assert.equal(reason, null);
  assert.deepEqual(grant, { kind: "twoWeapon", modes: ["melee"], items: ["knife", "sword"], source: "twoWeaponWielder" });
  const actions = [{ id: "standardAttack", mode: "melee", item: "sword" }, { id: "standardAttack", mode: "melee", item: "knife", offhand: true }];
  assert.equal(validateTurn({ actions, grants: [grant] }).ok, true);
  const first = { mode: "melee", item: "sword", target: "guard", engagedWithTarget: meeting() };
  const second = { mode: "melee", item: "knife", target: "guard", engagedWithTarget: true };
  assert.equal(pairTargetCheck({ wielder, hands, first, second, attackerEngaged: true }).result, "ok");
  const m1 = twoWeaponModifiers({ wielder, hands, item: "sword", pair: true });
  const m2 = twoWeaponModifiers({ wielder, hands, item: "knife", pair: true });
  assert.deepEqual([m1, m2], [[{ source: "twoWeapon", value: -10 }], [{ source: "twoWeapon", value: -10 }]]);
  const a1 = attackRoll({ roll: 11, extra: m1 });
  assert.deepEqual([a1.target, a1.result.dos, a1.hits, hitLocation({ roll: 11 })], [42, 4, 1, "rightArm"]);
  const e = evasion({ id: "first", zone: "rightArm", skill: "dodge", roll: 1 });
  assert.deepEqual([e.target.value, e.result.success, e.result.dos, e.after.remainingIds], [35, true, 4, []]);
  assert.equal(canReact(e.state, { kind: "evasion", skill: "dodge", attackId: "second", attackMode: "melee" }).code, "REACTION_SPENT");
  const a2 = attackRoll({ roll: 21, extra: m2 });
  assert.deepEqual([a2.target, a2.result.dos, a2.hits], [42, 3, 1]);
  const zone = hitLocation({ roll: 21 });
  assert.equal(zone, "rightArm");
  const d = weaponDamage({ zone, rolls: [8], sides: 5, tearing: false, flat: 0, pen: 0, dos: a2.result.dos });
  assert.deepEqual([d.quality.dice, d.raw, d.p.armour, d.armour.dealtTotal], [[4], 8, 0, 1]);
  assert.deepEqual(applyDamage(wounds(), d.armour.dealtTotal), wounds(1));
});

test("SCN-T-002-4: захват, урон и освобождение усталой жертвы", { todo: "T-002/4: стык усталости — цель 35 и 3 СУ вместо 25 и 2 СУ, см. отчёт" }, () => {
  assert.equal(meeting(), true);
  const actions = [{ id: "standardAttack", mode: "melee", grapple: true }];
  assert.equal(validateTurn({ actions }).ok, true);
  const penalty = unarmedAttack({ attacker: { weapon: false }, defender: { weapon: true }, engaged: true });
  assert.equal(penalty.modifier, -20);
  const result = grappleAttempt({ attack: actions[0], ws: 42, roll: 22, attackerId: "vet", defenderId: "guard",
    attacker: { holdsWeapon: false, holdsItem: false }, defender: { holdsWeapon: true }, engaged: true, evaded: false });
  assert.deepEqual([result.result, result.target, result.grapple], ["hit", 32, { controllerId: "vet", victimId: "guard", victimProneByThrow: false }]);
  assert.equal(resolveRolledTest(22, result.target).dos, 2);
  const state = grappleState(result.grapple);
  assert.equal(state.ended, null);
  const reaction = { kind: "evasion", skill: "dodge", attackId: "x", attackMode: "melee" };
  assert.equal(canReact({ reactionBans: state.reactionBans }, reaction).code, "REACTION_BANNED");
  const grappleAction = [{ id: "grapple", type: "full" }];
  assert.equal(validateTurn({ actions: grappleAction }).ok, true);
  assert.equal(validateGrappleTurn({ actions: grappleAction, ownTurn: true }, "controller").ok, true);
  const sideA = resolveRolledTest(20, 60);
  const sideB = resolveRolledTest(45, 35);
  const opposed = resolveOpposed({ ...sideA, bonus: 6, roll: 20 }, { ...sideB, bonus: 3, roll: 45 });
  assert.deepEqual(opposed, { winner: "a", outcome: "win", dos: 5 });
  const profile = unarmedProfile({ sb: 6 });
  assert.deepEqual([profile.sides, profile.flat, profile.bonus, profile.unarmedRules], [5, -3, 6, true]);
  const damage = controllerAction({ kind: "damage", grapple: result.grapple,
    self: { char: 60, roll: 20, size: 4, athleteRank: 1, wrestler: true },
    other: { char: 35, roll: 45, size: 4 }, profile, tb: 3, pieces: [flak], face: 8 });
  assert.deepEqual([damage.result, damage.winnerDos, damage.selfTarget, damage.otherTarget], ["attackerWon", 5, 60, 35]);
  assert.deepEqual([damage.hit.zone, damage.hit.raw, damage.hit.dealtTotal, damage.hit.fatigue], ["body", 12, 5, 2]);
  assert.deepEqual(applyDamage(wounds(), damage.hit.dealtTotal), wounds(5));
  const fatigue = applyFatigue(3, 0, damage.hit.fatigue);
  assert.deepEqual(fatigue, { fatigue: 2, unconscious: false });
  const fatiguePenalty = fatigueModifier(fatigue.fatigue);
  assert.equal(fatiguePenalty, -10);
  assert.equal(validateGrappleTurn({ actions: grappleAction, ownTurn: true }, "victim").ok, true);
  const victimRoll = resolveRolledTest(12, 35 + fatiguePenalty);
  const controllerRoll = resolveRolledTest(55, 60);
  const escapeOpposed = resolveOpposed({ ...victimRoll, bonus: 3, roll: 12 }, { ...controllerRoll, bonus: 6, roll: 55 });
  assert.deepEqual(escapeOpposed, { winner: "a", outcome: "win", dos: 2 });
  // СТЫК: карточка требует external для усталости, но не задаёт форму поля стороны; передаём self.external.
  const escaped = victimAction({ kind: "escape", grapple: damage.grapple,
    self: { char: 35, roll: 12, size: 4, external: fatiguePenalty },
    other: { char: 60, roll: 55, size: 4 }, chosen: { id: "move" } });
  assert.deepEqual([escaped.result, escaped.ended], ["attackerWon", "escaped"]);
  assert.deepEqual(escaped.grant, { kind: "extraAction", source: "grappleEscape", id: "move", type: "half", subtypes: ["move"], outsideBudget: true });
  assert.equal(validateTurn({ actions: [...grappleAction, { id: "move", type: "half", grant: "grappleEscape" }], grants: [escaped.grant] }).ok, true);
  const released = grappleState(damage.grapple, { escaped: true });
  assert.equal(canReact({ reactionBans: released.reactionBans }, reaction).ok, true);
  assert.deepEqual([escaped.selfTarget, escaped.winnerDos], [25, 2]);
});

test("SCN-T-002-5: сбивание после движения и удар по лежащему", () => {
  const actions = [{ id: "move", type: "half" }, { id: "knockDown" }];
  assert.equal(validateTurn({ actions }).ok, true);
  const via = knockDownVia(actions, 1);
  assert.equal(via, "afterMove");
  const targets = knockDownTargets({ attackerStrength: 40, defenderStrength: 35, via });
  assert.deepEqual(targets, { attackerTarget: 50, defenderTarget: 35 });
  const a = resolveRolledTest(20, targets.attackerTarget);
  const b = resolveRolledTest(50, targets.defenderTarget);
  assert.deepEqual([a.dos, b.success], [4, false]);
  const opposed = resolveOpposed({ ...a, bonus: 4, roll: 20 }, { ...b, bonus: 3, roll: 50 });
  assert.deepEqual(opposed, { winner: "a", outcome: "win", dos: 4 });
  const kd = knockDown({ opposed, via, damageChosen: false });
  assert.deepEqual([kd.result, kd.targetProne, kd.attackerProne, kd.damageOption], ["attackerWon", true, false, true]);
  // СТЫК: MANOEUVRES возвращает targetProne; CIRCUMSTANCES принимает target.prone.
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "melee" }] }).ok, true);
  const follow = attackRoll({ roll: 14, prone: kd.targetProne });
  assert.deepEqual([follow.target, follow.result.success, follow.result.dos, follow.hits], [62, true, 5, 1]);
  const zone = hitLocation({ roll: 14 });
  assert.equal(zone, "body");
  const d = weaponDamage({ zone, rolls: [2, 7], sides: 10, tearing: true, flat: 2, pen: 2, dos: follow.result.dos });
  assert.deepEqual([d.quality.dice, d.raw, d.p.armour, d.armour.dealtTotal], [[7], 13, 2, 8]);
  assert.deepEqual(applyDamage(wounds(), d.armour.dealtTotal), wounds(8));
});
