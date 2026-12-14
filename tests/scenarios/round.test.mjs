import { test } from "node:test";
import assert from "node:assert/strict";
import { rollInitiative, initiativeOrder, surpriseRoundActors, addParticipant, endOfRound } from "../../system/module/data/initiative.mjs";
import { validateTurn, attackTestModifiers, effectiveSurprised, canReact } from "../../system/module/data/actions.mjs";
import { circumstanceModifiers, rangeBand } from "../../system/module/data/circumstances.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { inContact } from "../../system/module/data/contact.mjs";
import { giveOrder, applicableOrders } from "../../system/module/data/orders.mjs";
import { loadSpecialAmmo, magIsTracer } from "../../system/module/data/ammo-special.mjs";
import { hitLocation } from "../../system/module/data/hit-location.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyDamage } from "../../system/module/data/wounds.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { critRowEffects } from "../../system/module/data/crit-rows.mjs";
import { settleCritEffects } from "../../system/module/data/critical-effects.mjs";
import { hitFlag, orderDie, applyOnHit, snareHit } from "../../system/module/data/quality-onhit.mjs";
import { resolveHit } from "../../system/module/data/quality-damage.mjs";
import { ignite, burningTurn } from "../../system/module/data/fire.mjs";
import { applyFatigue, fatigueModifier } from "../../system/module/data/fatigue.mjs";

// Источники профилей — в расчёте T-005.
const W = (damage = 0, crit = 0) => ({ max: 10, damage, crit });
const flak = [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }];
const pen = (p) => ({ penCover: p, penArmour: p, penArmourNoViscous: p });
const initialOrder = () => initiativeOrder({ actors: [
  { id: "A", ...rollInitiative({ roll: 7, agB: 3 }) },
  { id: "B", ...rollInitiative({ roll: 6, agB: 3 }) },
  { id: "C", ...rollInitiative({ roll: 6, agB: 4 }) },
] });

test("SCN-T-005-1: засада, атака и ничья инициативы", () => {
  const order = initialOrder();
  assert.deepEqual(order.ids, ["C", "A", "B"]);
  assert.deepEqual(order.order.map((x) => [x.init, x.agBInit]), [[10, 4], [10, 3], [9, 3]]);
  const round = surpriseRoundActors({ actors: order.order.map((x) => ({ id: x.id, surprised: x.id === "B" })) });
  assert.deepEqual([round.acts, round.skip], [["C", "A"], ["B"]]);
  assert.equal(effectiveSurprised({ surprisedThisRound: true, grants: [] }), true);
  assert.equal(canReact({ surprisedThisRound: true, grants: [], ownTurn: false, normalUsed: false }, { kind: "evasion", attackMode: "ranged", attackId: "ambush" }).code, "SURPRISED");
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "ranged" }] }).ok, true);
  const action = attackTestModifiers({ id: "standardAttack", mode: "ranged", target: { surprised: true } });
  const circumstances = circumstanceModifiers({ test: "rangedAttack", target: { unaware: true }, range: rangeBand({ distance: 60, range: 100 }), surpriseBonusApplied: round.surpriseBonusApplied });
  assert.ok(action.some((m) => m.source === "surprise" && m.value === 30));
  assert.equal(circumstances.modifiers.some((m) => m.id === "unawareTarget"), false);
  const target = testTarget(35, [...action.map((m) => m.value), ...circumstances.modifiers.map((m) => m.value)]).target;
  assert.deepEqual([target, resolveRolledTest(60, target).success], [75, true]);
  assert.equal(effectiveSurprised({ surprisedThisRound: false, grants: [] }), false);
});

test("SCN-T-005-2: «Огонь!», трассеры и попадание через укрытие", () => {
  // СТЫК: право на двух товарищей — улучшение Героя «Прирождённый лидер»; его выдаёт владелец персонажа.
  const comrades = [
    { id: "normal", type: "common", temporary: false, state: "healthy", turn: { actions: [] } },
    { id: "veteran", type: "veteran", temporary: false, state: "healthy", turn: { actions: [] } },
  ];
  const contacts = { normal: { distance: 3 }, veteran: { distance: 5 } };
  assert.deepEqual(comrades.map((c) => inContact(contacts[c.id])), [true, true]);
  const first = giveOrder({ order: { id: "fire", kind: "common" }, comrade: comrades[0], contact: contacts.normal, canDeliver: true });
  const second = giveOrder({ order: { id: "fire", kind: "common" }, comrade: comrades[1], contact: contacts.veteran, canDeliver: true, ordersThisTurn: first.ordersThisTurn });
  assert.deepEqual([first.ok, second.ok, first.grant.bonus, second.grant.bonus], [true, true, 5, 10]);
  assert.equal(first.comrade.turn.actions.length, 1);
  assert.equal(second.comrade.turn.actions.length, 1);
  const mag = loadSpecialAmmo({ special: null }, "tracer").mag;
  assert.equal(magIsTracer(mag), true);
  const mods = applicableOrders({ grants: [first.grant, second.grant], contacts, testKind: "ranged", testIndex: 0, mag });
  assert.deepEqual(mods.testModifiers, [{ source: "fireOrder", value: 15 }]);
  assert.equal(validateTurn({ actions: [{ id: "standardAttack", mode: "ranged" }] }).ok, true);
  const action = attackTestModifiers({ id: "standardAttack", mode: "ranged" });
  const target = testTarget(35, [...action.map((m) => m.value), ...mods.testModifiers.map((m) => m.value)]).target;
  const shot = resolveRolledTest(43, target);
  assert.deepEqual([target, shot.success, shot.dos], [60, true, 2]);
  const zone = hitLocation({ roll: 43 });
  assert.equal(zone, "body");
  const raw = rawDamage({ dice: [9], flat: 3 }).raw;
  const cover = { main: { ap: 4, wear: 0, zones: ["body"] }, gunShield: null };
  const armour = resolveArmourHit({ zone, raw, tb: 3, pieces: flak, cover, hit: pen(0) });
  assert.deepEqual([raw, armour.coverAP, armour.stoppedByCover, armour.dealtTotal, armour.cover.main.wear], [12, 4, false, 1, 1]);
  assert.deepEqual(applyDamage(W(), armour.dealtTotal), W(1));
});

test("SCN-T-005-3: приказ священника, крит и возгорание", () => {
  const before = ignite({ source: { kind: "fire", flame: false }, since: 1 }).burning;
  const bonus = orderDie({ landed: true, source: "weapon", flame: true, target: { burning: before, flameOrder: true }, orderRoll: 2 });
  assert.deepEqual(bonus, { raw: 2 });
  const rolled = resolveHit({ profile: { n: 1, s: 10 }, rolls: [4, 2], tearing: true, ranged: true, aimApplied: false, hit: true, t: 35, ut: 0, orderDie: bonus });
  assert.deepEqual([rolled.dice, rolled.dicePools], [[4, 1], ["weapon", "orderBonus"]]);
  const raw = rawDamage({ dice: rolled.dice, dicePools: rolled.dicePools, flat: 5 }).raw;
  const armour = resolveArmourHit({ zone: "rightArm", raw, tb: rolled.tb, pieces: flak, hit: pen(4) });
  const hit = hitFlag({ landed: true, cancelled: armour.cancelled, stoppedByCover: armour.stoppedByCover });
  assert.deepEqual([raw, armour.dealtTotal, hit], [10, 7, true]);
  const result = applyOnHit({ hit, zone: "rightArm", damageType: "explosive", wounds: W(4), n: armour.dealtTotal, t: 35,
    features: { flame: { roll: 30, burning: before, source: { kind: "weapon", flame: true } } }, applicationId: "T005-bolter" });
  assert.deepEqual([result.recorded.normal, result.recorded.critAdded, result.wounds], [6, 1, W(10, 1)]);
  assert.deepEqual(result.critEffects.map((e) => [e.kind, e.amount]), [["fatigue", 1]]);
  assert.deepEqual([result.flame.test.target, result.flame.test.success, result.flame.burning.sources], [25, false, ["fire", "weapon"]]);
  const fatigue = applyFatigue(3, 0, result.critEffects[0].amount);
  assert.equal(fatigue.fatigue, 1);
  // СТЫК: срок приказа священника хранит владелец приказа; здесь он ещё действует в ходе цели.
  const turn = burningTurn({ burning: result.flame.burning, d10: 3, flameBonusD10: 2, tb: 3, wounds: result.wounds,
    fatigue: fatigue.fatigue, wp: 25, wpRoll: 10, canAct: true });
  assert.deepEqual([turn.damage.raw, turn.damage.n, turn.damage.critTotal, turn.damage.tableId, turn.fatigue.fatigue, turn.wp.target, turn.wp.success], [4, 1, 2, "table-8-8", 2, 15, true]);
  const fireWounds = resolveHitDamage({ wounds: result.wounds, n: turn.damage.n, attack: { kind: "other", damageType: "energy", zone: "body" } });
  assert.deepEqual(fireWounds.wounds, W(10, 2));
  // СТЫК: FIRE возвращает строку крита, вызывающая сторона разрешает её до последующих эффектов горения.
  const fireEffects = critRowEffects({ ...fireWounds.effect, applicationId: "T005-burn" });
  const toughness = testTarget(35, [fatigueModifier(fatigue.fatigue)]).target;
  assert.deepEqual([toughness, resolveRolledTest(20, toughness).success], [25, true]);
  const settled = settleCritEffects(fireEffects, () => resolveRolledTest(20, toughness), (effect) => effect);
  assert.equal(settled.some((e) => e.kind === "prone" && !e.skipped), false);
});

test("SCN-T-005-4: ячейка отменяет опутывание торса, но не руки", () => {
  const bodyRoute = resolveArmourHit({ zone: "body", raw: 0, tb: 0, wearer: { inFieldPit: true }, hit: pen(0) });
  assert.equal(bodyRoute.cancelled, true);
  const body = hitFlag({ landed: true, inFieldPit: true, zone: "body" });
  const leftArm = hitFlag({ landed: true, inFieldPit: true, zone: "leftArm" });
  assert.deepEqual([body, leftArm], [false, true]);
  assert.equal(snareHit({ hit: body, x: 1, ag: 35, roll: 26 }).applied, false);
  const result = snareHit({ hit: leftArm, x: 1, ag: 35, roll: 26, source: "bolas" });
  assert.deepEqual([result.test.target, result.test.success, result.immobilised.x], [25, false, 1]);
});

test("SCN-T-005-5: подкрепление и снятие эффектов в конце раунда", () => {
  const order = initialOrder();
  const incoming = rollInitiative({ roll: 8, agB: 3 });
  const joined = addParticipant({ actors: order.order, participant: { id: "D", ...incoming }, currentInit: 9, round: 1 });
  assert.deepEqual([incoming.init, joined.ids, joined.firstTurnRound], [11, ["D", "C", "A", "B"], 2]);
  const effects = [{ id: "temporary", expire: "endOfRound" }, { id: "buff", expire: "endOfCombat" }, { id: "burning" }, { id: "fatigue" }];
  const end = endOfRound({ effects });
  assert.deepEqual(end.expired.map((e) => e.id), ["temporary"]);
  assert.deepEqual(end.effects.map((e) => e.id), ["buff", "burning", "fatigue"]);
});
