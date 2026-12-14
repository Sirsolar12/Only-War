/**
 * Тесты карточки OW-COMBAT-ORDERS (кейсы 1–29a + п. 0/п. 1): отдача приказа и ограничения,
 * «Огонь!» (гранты, фильтрация по контакту исполнителя D-112 «б», лучший грант D-123 «а»,
 * трассеры Q-161), «В бой!» (outnumberFloor против opponent, B-027), «В укрытие!» (ARMOUR п. 7,
 * D-110 «а»), обстоятельства ([Ц5]–[Ц7], D-110 «в»), задачи ([Ц13][Ц14]), состояния и исцеление
 * ([Ц15][Ц16], D-110 «г»).
 * @rule OW-COMBAT-ORDERS
 */
import test from "node:test";
import assert from "node:assert/strict";

import {
  giveOrder, applicableOrders, fireOrderCount, takeCoverNow, endCoverByMove,
  ratlingHiding, comradeFear, comradeResolveRound, comradeTask, canRun, healWound, repositionOutOfTurn,
  FIRE_ORDER_BONUS, TRACER_BONUS, HEAL_DAYS, MEDICAE_MOD,
} from "../../system/module/data/orders.mjs";
import { inContact, followMove } from "../../system/module/data/contact.mjs";
import { attackTestModifiers } from "../../system/module/data/actions.mjs";
import { circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyComradeHit } from "../../system/module/data/doubles-comrade.mjs";
import { loadSpecialAmmo } from "../../system/module/data/ammo-special.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

/* Фикстуры: гвардеец ДБ/ББ 35, «Командование» 40; обычный товарищ в контакте, бюджет нетронут. */
const comrade = (over = {}) => ({ id: "c1", type: "common", temporary: false, state: "healthy", turn: { actions: [] }, ...over });
const other = (id, over = {}) => ({ id, type: "common", temporary: false, state: "healthy", turn: { actions: [] }, ...over });
const FIRE = { id: "fire", kind: "common" };
const FRAY = { id: "intoTheFray", kind: "common" };
const takeCover = (p) => giveOrder({ ...p, order: { id: "takeCover", kind: "common" }, coverReachable: true, round: p.round ?? 1 });
const bsAttackMods = () => attackTestModifiers({ id: "standardAttack", mode: "ranged" });
const bsTarget = (grants, contacts, testIndex, extra = {}) => {
  const { testModifiers } = applicableOrders({ grants, contacts, testKind: "ranged", testIndex, ...extra });
  return testTarget(35, [...bsAttackMods().map((m) => m.value), ...testModifiers.map((m) => m.value)]).target;
};

test("п. 0: inContact — контакт пары через contact.mjs (5 м включительно)", () => {
  assert.equal(inContact({ distance: 5 }), true);
  assert.equal(inContact({ distance: 6 }), false);
});

test("п. 1.1: gmControlled / недоставляемость / смерть / скрытый ратлинг", () => {
  const c = comrade();
  assert.equal(giveOrder({ order: FIRE, comrade: c, contact: { distance: 2, gmControlled: true }, canDeliver: true }).code, "GM_CONTROLLED"); // CONTACT п. 5
  assert.equal(giveOrder({ order: FIRE, comrade: c, contact: { distance: 2 }, canDeliver: false }).code, "CANNOT_DELIVER"); // [Ц1]
  assert.equal(giveOrder({ order: FIRE, comrade: { ...c, state: "dead" }, contact: { distance: 2 }, canDeliver: true }).code, "COMRADE_DEAD");
  const hiding = { ...c, hiding: "scene" };
  assert.equal(giveOrder({ order: FIRE, comrade: hiding, contact: { distance: 2 }, canDeliver: true }).code, "RATLING_HIDING"); // [Ц23]
});

test("п. 1.2: обычный приказ требует контакта [Ц6]; передвижение — нет (CONTACT п. 4); видпередатчик [Ц15]", () => {
  const c = comrade();
  assert.equal(giveOrder({ order: FIRE, comrade: c, contact: { distance: 8 }, canDeliver: true }).code, "NOT_IN_CONTACT");
  const mv = giveOrder({ order: { id: "move", kind: "common" }, comrade: c, contact: { distance: 8 }, canDeliver: true, round: 1 });
  assert.equal(mv.ok, true); // передвижение по приказу — без требования контакта
  const vox = giveOrder({ order: FIRE, comrade: c, contact: { distance: 8, deliverOutOfContact: true }, canDeliver: true, turnIndex: 0 });
  assert.equal(vox.ok, true);
  assert.equal(vox.outOfContact, true); // донесён видпередатчиком — выгоды только при контакте исполнителя
  assert.equal(vox.grant.bonus, FIRE_ORDER_BONUS);
});

test("п. 1.7: общие приказы действий не требуют [Ц3]", () => {
  const r = giveOrder({ order: { id: "squadFire", kind: "general" }, comrade: comrade(), contact: { distance: 8 }, canDeliver: true });
  assert.equal(r.ok, true);
  assert.equal(r.general, true);
});

test("кейс 1: «Огонь!» до атаки — цель 35 + 10 + 5 = 50 [Ц9], ACTIONS", () => {
  const r = giveOrder({ order: FIRE, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, turnIndex: 0 });
  assert.equal(r.ok, true);
  assert.deepEqual(r.grant, { kind: "fireOrder", bonus: 5, afterIndex: 0, executor: "c1", until: "endOfTurn" });
  assert.deepEqual(r.ordersThisTurn, [{ comrade: "c1", order: "fire", kind: "common" }]);
  assert.equal(bsTarget([r.grant], { c1: { distance: 2 } }, 0), 50);
});

test("кейс 2: атака до приказа — без бонуса (D-110 «б»); грант не используется", () => {
  const r = giveOrder({ order: FIRE, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, turnIndex: 1 });
  assert.equal(r.ok, true);
  assert.equal(bsTarget([r.grant], { c1: { distance: 2 } }, 0), 45); // тест-слот 0 < afterIndex 1
  const out = applicableOrders({ grants: [r.grant], contacts: { c1: { distance: 2 } }, testKind: "ranged", testIndex: 0 });
  assert.deepEqual(out.testModifiers, []);
});

test("кейс 2a: исполнитель вне контакта — 45 (D-112 «б»); следование на 8 м не удаётся", () => {
  const c = comrade();
  const r = giveOrder({ order: FIRE, comrade: c, contact: { distance: 2 }, canDeliver: true, turnIndex: 0 });
  assert.equal(followMove({ moveId: "move", distance: 8, endDistance: 8, comrade: { turn: { actions: [] } } }).code, "NOT_IN_CONTACT"); // [Ц5]
  assert.equal(bsTarget([r.grant], { c1: { distance: 8 } }, 1), 45);
});

test("кейс 2b: товарищ вернулся в контакт («Движение» к персонажу) — 50 (D-112 «б», CONTACT D-109 «б»)", () => {
  const c = comrade();
  const r = giveOrder({ order: FIRE, comrade: c, contact: { distance: 2 }, canDeliver: true, turnIndex: 0 });
  const f = followMove({ moveId: "move", distance: 2, endDistance: 2, comrade: { turn: { actions: [] } } }); // следование п. 3 CONTACT
  assert.equal(f.ok, true);
  assert.equal(bsTarget([r.grant], { c1: { distance: 2 } }, 1), 50);
});

test("кейс 2c: «В бой!» — грант хранится, но не передаётся вне контакта; вернулся — 45 (D-112 «б», Q-101)", () => {
  const c = comrade();
  const r = giveOrder({ order: FRAY, opponent: "К", comrade: c, contact: { distance: 2 }, canDeliver: true });
  assert.equal(r.ok, true);
  const grant = r.grant;
  // парирование атаки К в другом раунде, товарищ в 6 м — грант есть, но не применим
  const far = applicableOrders({ grants: [grant], contacts: { c1: { distance: 6 } }, testKind: "melee", opponent: "К" });
  assert.deepEqual(far.grants, []);
  assert.deepEqual(far.testModifiers, []);
  const t1 = testTarget(35, circumstanceModifiers({ test: "parry", grants: far.grants, numbers: { own: 1, enemy: 1 } }).modifiers.map((m) => m.value)).target;
  assert.equal(t1, 35);
  // вернулся в 5 м до другой атаки К в срок гранта — передан в CIRCUMSTANCES
  const near = applicableOrders({ grants: [grant], contacts: { c1: { distance: 5 } }, testKind: "melee", opponent: "К" });
  assert.deepEqual(near.grants, [grant]);
  const t2 = testTarget(35, circumstanceModifiers({ test: "parry", grants: near.grants, numbers: { own: 1, enemy: 1 } }).modifiers.map((m) => m.value)).target;
  assert.equal(t2, 45);
});

test("кейс 2d: ACTIONS п. 4 +10 и ORDERS testModifiers +5 → 50; вне контакта — 45 (Q-103)", () => {
  const r = giveOrder({ order: FIRE, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, turnIndex: 0 });
  assert.equal(bsTarget([r.grant], { c1: { distance: 2 } }, 0), 50);
  assert.equal(bsTarget([r.grant], { c1: { distance: 8 } }, 0), 45);
  // testModifiers — не вход attackTestModifiers ACTIONS п. 4: отдельный список
  const { testModifiers } = applicableOrders({ grants: [r.grant], contacts: { c1: { distance: 2 } }, testKind: "ranged", testIndex: 0 });
  assert.deepEqual(testModifiers, [{ source: "fireOrder", value: 5 }]);
});

test("кейсы 3, 3b, 4: лимит D-114 «а» — один «Огонь!» или «В бой!» на товарища; разным — можно (Q-111)", () => {
  const c = comrade();
  const b = other("c2");
  const rA = giveOrder({ order: FIRE, comrade: c, contact: { distance: 2 }, canDeliver: true }); // «Огонь!» A [кейс 4]
  assert.equal(rA.ok, true);
  const rB = giveOrder({ order: FRAY, opponent: "К", comrade: b, ordersThisTurn: rA.ordersThisTurn, contact: { distance: 2 }, canDeliver: true });
  assert.equal(rB.ok, true); // «В бой!» B — разным товарищам оба допустимы (кейс 4, D-114 «а», Q-111)
  assert.equal(giveOrder({ order: FIRE, comrade: c, ordersThisTurn: rB.ordersThisTurn, contact: { distance: 2 }, canDeliver: true }).code, "ORDER_LIMIT"); // кейс 3
  assert.equal(giveOrder({ order: FRAY, opponent: "К", comrade: c, ordersThisTurn: rB.ordersThisTurn, contact: { distance: 2 }, canDeliver: true }).code, "ORDER_LIMIT"); // кейс 3b
});

test("кейс 3a: «Огонь!» трём товарищам — бонус +5 (не +15); «Залп лазганов» — 3 исполнителя [Ц18][Ц30]", () => {
  let ot = [];
  const grants = [];
  for (const id of ["c1", "c2", "c3"]) {
    const r = giveOrder({ order: FIRE, comrade: other(id), ordersThisTurn: ot, contact: { distance: 2 }, canDeliver: true });
    assert.equal(r.ok, true);
    ot = r.ordersThisTurn;
    grants.push(r.grant);
  }
  const out = applicableOrders({ grants, contacts: { c1: { distance: 2 }, c2: { distance: 2 }, c3: { distance: 2 } }, testKind: "ranged", testIndex: 1 });
  assert.deepEqual(out.testModifiers, [{ source: "fireOrder", value: 5 }]); // D-123 «а» — лучший, без сложения
  assert.equal(fireOrderCount(grants), 3); // +3 урона лазерного [Ц30] — данные таланта
});

test("кейс 5: «Огонь!» ветерана — +10 [Ц20]", () => {
  const r = giveOrder({ order: FIRE, comrade: comrade({ type: "veteran" }), contact: { distance: 2 }, canDeliver: true });
  assert.equal(r.grant.bonus, 10);
});

test("кейс 5a: лучший применимый грант целиком — 55 / 50 / 55 / 55 / 60 (D-123 «а», D-112 «б») [Ц20][Ц27]", () => {
  const vet = other("A", { type: "veteran" });
  const common = other("B");
  const gunner = other("S", { type: "servitor", servitorKind: "gunner", praetorian: true }); // добавка +10 — только у корпуса [Ц27], Q-198 B2
  const give = (c, ot) => giveOrder({ order: FIRE, comrade: c, ordersThisTurn: ot, contact: { distance: 2 }, canDeliver: true });
  const rA = give(vet, []);
  const rB = give(common, rA.ordersThisTurn);
  const grants = [rA.grant, rB.grant];
  assert.equal(bsTarget(grants, { A: { distance: 2 }, B: { distance: 2 } }, 1), 55); // оба в контакте: max(10, 5)
  assert.equal(bsTarget(grants, { A: { distance: 8 }, B: { distance: 2 } }, 1), 50); // A вышел — грант B
  assert.equal(bsTarget(grants, { A: { distance: 2 }, B: { distance: 2 } }, 1), 55); // A вернулся
  const rA2 = give(other("A2", { type: "veteran" }), []);
  const rA3 = give(other("A3", { type: "veteran" }), rA2.ordersThisTurn);
  assert.equal(bsTarget([rA2.grant, rA3.grant], { A2: { distance: 2 }, A3: { distance: 2 } }, 1), 55); // два ветерана
  const rS = give(gunner, []);
  assert.equal(bsTarget([rA2.grant, rS.grant], { A2: { distance: 2 }, S: { distance: 2 } }, 1), 60); // ветеран + стрелковый сервитор: max(10, 15)
});

test("кейс 6: трассеры в заряженном магазине +10 → 55; в снаряжении — +5 → 50 (Q-161) [Ц31]", () => {
  const r = giveOrder({ order: FIRE, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, turnIndex: 0 });
  const mag = loadSpecialAmmo({ special: null }, "tracer").mag; // магазин с трассерами
  assert.equal(bsTarget([r.grant], { c1: { distance: 2 } }, 0, { mag }), 55);
  assert.equal(bsTarget([r.grant], { c1: { distance: 2 } }, 0, { mag: { special: null } }), 50); // запасной не считается
  const out = applicableOrders({ grants: [r.grant], contacts: { c1: { distance: 2 } }, testKind: "ranged", testIndex: 0, mag });
  assert.deepEqual(out.testModifiers, [{ source: "fireOrder", value: FIRE_ORDER_BONUS + TRACER_BONUS }]);
});

test("кейс 6a: ветеран + трассеры → +15 (60); ветеран вне контакта — грант B + трассеры → +10 (55) [Ц31][Ц20]", () => {
  const rA = giveOrder({ order: FIRE, comrade: other("A", { type: "veteran" }), contact: { distance: 2 }, canDeliver: true });
  const rB = giveOrder({ order: FIRE, comrade: other("B"), ordersThisTurn: rA.ordersThisTurn, contact: { distance: 2 }, canDeliver: true });
  const grants = [rA.grant, rB.grant];
  const mag = { special: "tracer" };
  assert.equal(bsTarget(grants, { A: { distance: 2 }, B: { distance: 2 } }, 1, { mag }), 60); // 10 + 5
  assert.equal(bsTarget(grants, { A: { distance: 8 }, B: { distance: 2 } }, 1, { mag }), 55); // 5 + 5
});

test("кейс 7: «Огонь!» «Пугнису» / рабочему сервитору — ORDER_NOT_ALLOWED [Ц25][Ц28]", () => {
  assert.equal(giveOrder({ order: FIRE, comrade: comrade({ type: "servitor", servitorKind: "pugnis" }), contact: { distance: 2 }, canDeliver: true }).code, "ORDER_NOT_ALLOWED");
  assert.equal(giveOrder({ order: FIRE, comrade: comrade({ type: "servitor", servitorKind: "labour" }), contact: { distance: 2 }, canDeliver: true }).code, "ORDER_NOT_ALLOWED");
});

test("кейс 8: бюджет исчерпан («В укрытие!» полное) — COMRADE_NO_ACTIONS [Ц2]", () => {
  const c = comrade();
  const tc = takeCover({ comrade: c, contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(tc.ok, true);
  assert.deepEqual(tc.comrade.turn.actions, [{ id: "move", type: "full" }]); // полное действие потрачено
  const r = giveOrder({ order: FIRE, comrade: tc.comrade, ordersThisTurn: tc.ordersThisTurn, contact: { distance: 2 }, canDeliver: true });
  assert.equal(r.code, "COMRADE_NO_ACTIONS"); // FULL_PLUS_HALF по ACTIONS
});

test("кейс 9: «В бой!» против К (1:1) — грант outnumberFloor → +10 к ББ против К [Ц10], CIRCUMSTANCES", () => {
  const r = giveOrder({ order: FRAY, opponent: "К", comrade: comrade(), contact: { distance: 2 }, canDeliver: true });
  assert.deepEqual(r.grant, { kind: "outnumberFloor", opponent: "К", executor: "c1", source: "intoTheFray", meleeBonus: 0 });
  const { grants } = applicableOrders({ grants: [r.grant], contacts: { c1: { distance: 2 } }, testKind: "melee", opponent: "К" });
  const cm = circumstanceModifiers({ test: "meleeAttack", grants, numbers: { own: 1, enemy: 1 }, target: {} });
  assert.deepEqual(cm.modifiers, [{ id: "outnumber", value: 10, source: "численное превосходство" }]);
  // тест против другого врага Е — гранта нет (B-027)
  const otherEnemy = applicableOrders({ grants: [r.grant], contacts: { c1: { distance: 2 } }, testKind: "melee", opponent: "Е" });
  assert.deepEqual(otherEnemy.grants, []);
});

test("кейс 10: «В бой!» огрина — +10 (outnumberFloor) и ещё +10 огрина [Ц22]", () => {
  const r = giveOrder({ order: FRAY, opponent: "К", comrade: comrade({ type: "ogryn", state: "healthy" }), contact: { distance: 2 }, canDeliver: true });
  assert.equal(r.ok, true);
  const { grants, testModifiers } = applicableOrders({ grants: [r.grant], contacts: { c1: { distance: 2 } }, testKind: "melee", opponent: "К" });
  const cm = circumstanceModifiers({ test: "meleeAttack", grants, numbers: { own: 1, enemy: 1 }, target: {} });
  const values = [...cm.modifiers.map((m) => m.value), ...testModifiers.map((m) => m.value)];
  assert.deepEqual(values.sort((a, b) => a - b), [10, 10]);
  assert.equal(testTarget(35, values).target, 55);
});

test("кейс 11: «В укрытие!» в раунде 1 — ещё без защиты, попадание переводит в wounded [Ц11]", () => {
  const c = comrade();
  const tc = takeCover({ comrade: c, contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(tc.ok, true);
  assert.equal(tc.comrade.inCover, true);
  assert.equal(tc.comrade.takeCover, false);
  assert.equal(tc.comrade.takeCoverFrom, 2); // со следующего раунда
  const hit = resolveArmourHit({ raw: 8, comrade: { takeCover: takeCoverNow(tc.comrade, 1), K: 3 }, cover: { main: { ap: 8 } }, hit: { penCover: 0 } });
  assert.equal(hit.route, "comrade");
  assert.equal(hit.comradeHit, true); // ARMOUR п. 7 не применяется в раунде приказа
  assert.equal(applyComradeHit("healthy"), "wounded");
});

test("кейс 12: раунд 2, свежее укрытие ОБ 8 — raw 11 не ранит, raw 12 ранит (ARMOUR п. 7)", () => {
  const c = comrade();
  const tc = takeCover({ comrade: c, contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(takeCoverNow(tc.comrade, 2), true);
  const hit11 = resolveArmourHit({ raw: 11, comrade: { takeCover: true, K: 3 }, cover: { main: { ap: 8 } }, hit: { penCover: 0 } });
  assert.equal(hit11.comradeHit, false);
  const hit12 = resolveArmourHit({ raw: 12, comrade: { takeCover: true, K: 3 }, cover: { main: { ap: 8 } }, hit: { penCover: 0 } });
  assert.equal(hit12.comradeHit, true);
  assert.equal(hit12.cover.main.wear, 1); // износ укрытия
});

test("кейс 12a: «Разрывное» ББ 4 → coverAP 8 − 4 = 4; raw 9 > 3 + 4 → ранен (D-041, Q-096)", () => {
  // penCover — готовый вход PENETRATION (route coverOnly); «В укрытие!» только подставляет состояние
  const hit = resolveArmourHit({ raw: 9, comrade: { takeCover: true, K: 3 }, cover: { main: { ap: 8 } }, hit: { penCover: 4 } });
  assert.equal(hit.coverAP, 4);
  assert.equal(hit.comradeHit, true);
});

test("кейс 13: «Огонь!» из укрытия — защита сохранена (D-110 «а»)", () => {
  const c = comrade();
  const tc = takeCover({ comrade: c, contact: { distance: 2 }, canDeliver: true, round: 1 });
  const fire = giveOrder({ order: FIRE, comrade: { ...tc.comrade, turn: { actions: [] } }, ordersThisTurn: tc.ordersThisTurn, contact: { distance: 2 }, canDeliver: true, round: 3 });
  assert.equal(fire.ok, true); // раунд 3 — ход товарища новый, бюджет не при чём
  assert.equal(fire.comrade.inCover, true); // приказ без перемещения защиту сохраняет
  assert.equal(fire.comrade.takeCoverFrom, 2);
  const hit = resolveArmourHit({ raw: 10, comrade: { takeCover: takeCoverNow(fire.comrade, 3), K: 3 }, cover: { main: { ap: 8 } }, hit: { penCover: 0 } });
  assert.equal(hit.comradeHit, false); // 10 ≤ 3 + 8
});

test("кейс 14: перемещение товарища (следование / приказ) — защита снята; новое попадание — wounded (D-110 «а»)", () => {
  const c = comrade({ inCover: true, takeCover: true, takeCoverFrom: 2 });
  const mv = giveOrder({ order: { id: "move", kind: "common" }, comrade: c, contact: { distance: 2 }, canDeliver: true, round: 3 });
  assert.equal(mv.ok, true);
  assert.equal(mv.comrade.inCover, false); // передвижение по приказу снимает
  assert.equal(mv.comrade.takeCover, false);
  const cleared = endCoverByMove({ inCover: true, takeCover: true, takeCoverFrom: 2 }); // следование CONTACT п. 3
  assert.equal(cleared.inCover, false);
  const hit = resolveArmourHit({ raw: 5, comrade: { takeCover: false, K: 3 }, cover: { main: { ap: 8 } }, hit: { penCover: 0 } });
  assert.equal(hit.comradeHit, true);
  assert.equal(applyComradeHit("wounded"), "dead"); // второе попадание обычного товарища
});

test("кейс 15: укрытия в досягаемости нет — NO_COVER, действие не потрачено (п. 4)", () => {
  const c = comrade();
  const r = giveOrder({ order: { id: "takeCover", kind: "common" }, comrade: c, contact: { distance: 2 }, canDeliver: true, coverReachable: false, round: 1 });
  assert.equal(r.code, "NO_COVER");
  assert.deepEqual(r.comrade?.turn?.actions ?? c.turn.actions, []); // действие не потрачено
});

test("кейс 16: «В укрытие!» огрину — Простой (+10) «Командования»: 55 не отдан, 45 отдан [Ц21]", () => {
  const ogryn = () => comrade({ type: "ogryn", state: "healthy" });
  const fail = giveOrder({ order: { id: "takeCover", kind: "common" }, comrade: ogryn(), contact: { distance: 2 }, canDeliver: true, coverReachable: true, commandRoll: 55, commandValue: 40, round: 1 });
  assert.equal(fail.code, "COMMAND_FAILED"); // цель 50 — провал, приказ не отдан
  assert.deepEqual(fail.test, { target: 50, roll: 55, dos: 0, dof: 1 });
  const ok = giveOrder({ order: { id: "takeCover", kind: "common" }, comrade: ogryn(), contact: { distance: 2 }, canDeliver: true, coverReachable: true, commandRoll: 45, commandValue: 40, round: 1 });
  assert.equal(ok.ok, true);
  assert.equal(ok.comrade.inCover, true);
  assert.deepEqual(ok.comrade.turn.actions, [{ id: "move", type: "full" }]);
});

test("кейс 17: раненый ратлинг, «Командование» +10 провалено — hiding 'scene', иные приказы — отказ [Ц23]", () => {
  const r = ratlingHiding({ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 55, commandValue: 40, round: 2 });
  assert.equal(r.hiding, "scene");
  assert.equal(r.inCover, true); // как под «В укрытие!»
  assert.equal(r.takeCoverFrom, 3);
  assert.equal(giveOrder({ order: FIRE, comrade: r, contact: { distance: 2 }, canDeliver: true }).code, "RATLING_HIDING");
  const ok = ratlingHiding({ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 45, commandValue: 40, round: 2 });
  assert.equal(ok.hiding, undefined); // тест пройден — без состояния
  const healthy = ratlingHiding({ comrade: { id: "r", type: "ratling", temporary: false, state: "healthy" }, commandRoll: 55, commandValue: 40, round: 2 });
  assert.equal(healthy.hiding, undefined); // только раненый
});

test("кейс 18: страх — товарищ разделяет результат персонажа; «Шок» всегда 81–00 [Ц5]", () => {
  assert.deepEqual(comradeFear({ pcPassed: true }), { acts: true, panic: false, shockRow: null });
  assert.deepEqual(comradeFear({ pcPassed: false }), { acts: false, panic: true, shockRow: "81-00" });
});

test("кейс 19: невосприимчивый к страху товарищ действует [Ц6]", () => {
  assert.deepEqual(comradeFear({ pcPassed: false, fearImmune: true }), { acts: true, panic: false, shockRow: null });
});

test("кейс 20: 6 безумия + 6 порчи — жив; 10 безумия — мёртв (D-110 «в») [Ц7]", () => {
  assert.deepEqual(comradeResolveRound({ insanity: 6, corruption: 6 }), { dead: false });
  assert.deepEqual(comradeResolveRound({ insanity: 10, corruption: 0 }), { dead: true });
  assert.deepEqual(comradeResolveRound({ insanity: 0, corruption: 10 }), { dead: true }); // раздельно
});

test("кейс 21: задача на 4 раунда, 2 помощника → 2 раунда; 5 → 1 (min 1) [Ц13]; занятость [Ц2]", () => {
  assert.deepEqual(comradeTask({ rounds: 4, helpers: 2 }), { ok: true, rounds: 2 });
  assert.deepEqual(comradeTask({ rounds: 4, helpers: 5 }), { ok: true, rounds: 1 });
  const c = comrade();
  const t = giveOrder({ order: { id: "task", kind: "common" }, comrade: c, contact: { distance: 2 }, canDeliver: true, task: { rounds: 4, helpers: 2 }, round: 2 });
  assert.equal(t.ok, true);
  assert.deepEqual(t.comrade.task, { rounds: 2, startedAt: 2 });
  assert.equal(giveOrder({ order: FIRE, comrade: t.comrade, contact: { distance: 2 }, canDeliver: true, round: 2 }).code, "COMRADE_NO_ACTIONS"); // занят задачей
  assert.equal(giveOrder({ order: FIRE, comrade: { ...t.comrade, turn: { actions: [] } }, contact: { distance: 2 }, canDeliver: true, round: 4 }).ok, true); // по истечении
});

test("кейс 21a: занятый задачей — замена задачи тем же приказом «задача», бюджет решает (Q-191)", () => {
  const busy = { ...comrade(), task: { rounds: 4, startedAt: 3 } }; // занят задачей до раунда 6 включительно
  // приказ «задача» не считается «иным приказом» (п. 1): прежняя задача прерывается, новая начинается сейчас
  const t = giveOrder({ order: { id: "task", kind: "common" }, comrade: busy, contact: { distance: 2 }, canDeliver: true, task: { rounds: 4, helpers: 2 }, round: 4 });
  assert.equal(t.ok, true, "21a: «задача» в раунде 4 при прежней задаче — ok");
  assert.deepEqual(t.comrade.task, { rounds: 2, startedAt: 4 }, "21a: новая задача { rounds: 2, startedAt: 4 } (N = 4, 2 помощника)");
  // тот же приказ, но ход прежней задачи уже потрачен (useSkill — полное) — бюджета нет, приказ не отдаётся
  const noBudget = giveOrder({ order: { id: "task", kind: "common" }, comrade: { ...busy, turn: { actions: [{ id: "useSkill", type: "full" }] } },
    contact: { distance: 2 }, canDeliver: true, task: { rounds: 4, helpers: 2 }, round: 4 });
  assert.equal(noBudget.code, "COMRADE_NO_ACTIONS", "21a: в turn уже useSkill (full) — замена только с действиями в раунде 5");
  const fire = giveOrder({ order: FIRE, comrade: busy, contact: { distance: 2 }, canDeliver: true, round: 4 });
  assert.equal(fire.code, "COMRADE_NO_ACTIONS", "21a: «Огонь!» при занятости задачей — COMRADE_NO_ACTIONS [Ц2]");
});

test("кейс 22: задача требует Среднего (+0) теста — TASK_TOO_HARD [Ц14]", () => {
  assert.equal(comradeTask({ rounds: 4, testMod: 0 }).code, "TASK_TOO_HARD");
  assert.equal(comradeTask({ rounds: 4, testMod: -10 }).code, "TASK_TOO_HARD");
  assert.equal(comradeTask({ rounds: 4, testMod: 10 }).ok, true); // легче Средней — допустимо
  assert.equal(giveOrder({ order: { id: "task", kind: "common" }, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, task: { rounds: 4, testMod: 0 }, round: 1 }).code, "TASK_TOO_HARD");
});

test("кейс 23: раненый товарищ, приказ «Бег» — COMRADE_WOUNDED [Ц15]", () => {
  assert.equal(giveOrder({ order: { id: "run", kind: "common" }, comrade: comrade({ state: "wounded" }), contact: { distance: 2 }, canDeliver: true, round: 1 }).code, "COMRADE_WOUNDED");
  assert.equal(canRun({ state: "healthy" }), true);
  assert.equal(canRun({ state: "wounded" }), false);
});

test("кейс 23a: огрин lightlyWounded бежит; heavilyWounded — COMRADE_WOUNDED (ЩЧ с. 97–98, Q-096)", () => {
  const run = { id: "run", kind: "common" };
  const light = giveOrder({ order: run, comrade: comrade({ type: "ogryn", state: "lightlyWounded" }), contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(light.ok, true);
  assert.deepEqual(light.comrade.turn.actions, [{ id: "run" }]);
  assert.equal(giveOrder({ order: run, comrade: comrade({ type: "ogryn", state: "heavilyWounded" }), contact: { distance: 2 }, canDeliver: true, round: 1 }).code, "COMRADE_WOUNDED");
});

test("кейсы 24–26: «Медики» −10 — один тест на ранение [Ц16], D-110 «г»", () => {
  assert.equal(HEAL_DAYS, 7);
  assert.equal(MEDICAE_MOD, -10);
  const a = healWound({ healDays: 7, dos: 3 });
  assert.equal(a.healDays, 4); // кейс 24
  assert.equal(a.healthy, false);
  const b = healWound({ healDays: 7, dos: 8 });
  assert.equal(b.healthy, true); // кейс 25 — здоров сразу
  assert.equal(b.healDays, 0);
  const fail1 = healWound({ healDays: 7, dos: 0 });
  assert.equal(fail1.healDays, 7); // провал — без изменений
  assert.equal(healWound({ healDays: 7, dos: 2, treated: true }).code, "ALREADY_TREATED"); // кейс 26
  assert.equal(healWound({ healDays: 4, dos: 2, treated: true }).code, "ALREADY_TREATED");
});

test("кейс 27: временному товарищу — только обычные приказы → ORDER_NOT_ALLOWED [Ц19]", () => {
  const r = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: comrade({ temporary: true }), contact: { distance: 2 }, canDeliver: true });
  assert.equal(r.code, "ORDER_NOT_ALLOWED");
  const ok = giveOrder({ order: FIRE, comrade: comrade({ temporary: true }), contact: { distance: 2 }, canDeliver: true });
  assert.equal(ok.ok, true); // обычный — можно
});

test("кейс 28: два приказа специальности за ход — второй ORDER_LIMIT [Ц19]", () => {
  const c = comrade();
  const r1 = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: c, contact: { distance: 2 }, canDeliver: true });
  assert.equal(r1.ok, true); // исполнение и действие — карточка приказа специальности
  assert.deepEqual(r1.ordersThisTurn, [{ comrade: "c1", order: "flameOfFaith", kind: "specialty" }]);
  const r2 = giveOrder({ order: { id: "wordsOfInspiration", kind: "specialty" }, comrade: c, ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true });
  assert.equal(r2.code, "ORDER_LIMIT");
});

test("кейс 29: товарищ не слышит — CANNOT_DELIVER [Ц1]", () => {
  assert.equal(giveOrder({ order: FIRE, comrade: comrade(), contact: { distance: 2 }, canDeliver: false }).code, "CANNOT_DELIVER");
});

test("п. 2: «Огонь!» не применяется к тестам ББ; «В бой!» — meleeBonus только в ББ против opponent", () => {
  const g = { kind: "fireOrder", bonus: 5, afterIndex: 0, executor: "c1", until: "endOfTurn" };
  const f = { kind: "outnumberFloor", opponent: "К", executor: "c2", source: "intoTheFray", meleeBonus: 5 };
  const melee = applicableOrders({ grants: [g, f], contacts: { c1: { distance: 2 }, c2: { distance: 2 } }, testKind: "melee", opponent: "К" });
  assert.deepEqual(melee.testModifiers, [{ source: "intoTheFray", value: 5 }]); // «Огонь!» — только ДБ
  assert.deepEqual(melee.grants, [f]);
  const ranged = applicableOrders({ grants: [g, f], contacts: { c1: { distance: 2 }, c2: { distance: 2 } }, testKind: "ranged", testIndex: 1, opponent: "К" });
  assert.deepEqual(ranged.testModifiers, [{ source: "fireOrder", value: 5 }]);
  assert.deepEqual(ranged.grants, [f]); // для CIRCUMSTANCES (в ДБ п. 4.4 игнорирует)
  const none = applicableOrders({ grants: [g, f], contacts: { c1: { distance: 2 }, c2: { distance: 2 } }, opponent: "К" });
  assert.deepEqual(none.testModifiers, []); // прочие тесты — без модификаторов
});

test("п. 4: ратлинг hiding не снимается перемещением [Ц23]; K ратлинга = 6 (Q-096)", () => {
  const r = ratlingHiding({ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 55, commandValue: 40, round: 1 });
  const moved = endCoverByMove(r);
  assert.equal(moved.hiding, "scene"); // состояние держит владелец
  assert.equal(moved.inCover, true);
  const hit = resolveArmourHit({ raw: 8, comrade: { takeCover: takeCoverNow(r, 2), K: 6 }, cover: { main: { ap: 4 } }, hit: { penCover: 0 } });
  assert.equal(hit.comradeHit, false); // 8 ≤ 6 + 4
});

/* ───────────── кейсы 7, 7a–7g, 23b, 28a: сервиторы, групповой приказ, «Через „не могу“!» (C-040) ───────────── */

const serv = (id, over = {}) => ({ id, type: "servitor", temporary: false, state: "healthy", turn: { actions: [] }, ...over });
const SA_EXEC = { id: "standardAttack" };

test("кейс 7b: состояния и корпус сервитора — RangeError / COMRADE_WOUNDED / допустимо (Q-198 B2)", () => {
  // сервитор без корпуса в состоянии lightlyWounded — набора нет → RangeError
  assert.throws(() => giveOrder({ order: FIRE, comrade: serv("s1", { state: "lightlyWounded" }), contact: { distance: 2 }, canDeliver: true }), RangeError, "7b: без корпуса — {healthy, wounded, dead}");
  // рабочий сервитор с praetorian: true — корпус только боевым и стрелковым → RangeError
  assert.throws(() => giveOrder({ order: FIRE, comrade: serv("s1", { servitorKind: "labour", praetorian: true }), contact: { distance: 2 }, canDeliver: true }), RangeError, "7b: praetorian только у боевых/стрелковых");
  assert.throws(() => giveOrder({ order: FIRE, comrade: serv("s1", { praetorian: true }), contact: { distance: 2 }, canDeliver: true }), RangeError, "7b: praetorian без servitorKind — RangeError");
  // стрелковый без корпуса wounded, «Бег» — COMRADE_WOUNDED
  assert.equal(giveOrder({ order: { id: "run", kind: "common" }, comrade: serv("s1", { servitorKind: "gunner", state: "wounded" }), contact: { distance: 2 }, canDeliver: true, round: 1 }).code, "COMRADE_WOUNDED");
  // стрелковый-преторианец lightlyWounded, «Бег» — допустимо (4 стадии [Ц33])
  const r = giveOrder({ order: { id: "run", kind: "common" }, comrade: serv("s1", { servitorKind: "gunner", praetorian: true, state: "lightlyWounded" }), contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(r.ok, true, "7b: преторианец — 4 стадии");
});

test("кейс 7c: сервитору приказ специальности — order.servitors решает, temporary раньше (Q-198 B1)", () => {
  const spec = { id: "y", kind: "specialty" }; // «Гладиус Ультра» — теперь directive (D-141 «в», кейс 7c2)
  assert.equal(giveOrder({ order: spec, comrade: serv("s1"), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code, "ORDER_NOT_ALLOWED");
  const ok = giveOrder({ order: { ...spec, servitors: true }, comrade: serv("s1"), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  assert.equal(ok.ok, true, "7c: servitors: true — принят, исполнение — exec в бюджете");
  assert.deepEqual(ok.comrade.turn.actions, [SA_EXEC]);
  assert.deepEqual(ok.ordersThisTurn, [{ comrade: "s1", order: "y", kind: "specialty" }]);
  assert.equal(giveOrder({ order: { ...spec, servitors: true }, comrade: serv("s1", { temporary: true }), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code,
    "ORDER_NOT_ALLOWED", "7c: проверка temporary остаётся раньше допуска сервиторов");
});

test("кейсы 7c2–7c3: директива модели и универсальная — допуск по order.servitors (Q-199 B2, Q-200 B4)", () => {
  // «Клипею» базовая директива модели «Гладиус Ультра» (kind 'directive', D-141 «в») — servitors: true
  const ok = giveOrder({ order: { id: "gladiusUltra", kind: "directive", servitors: true }, comrade: serv("s1", { servitorKind: "clypeus" }), contact: { distance: 2 }, canDeliver: true, canHear: true, exec: SA_EXEC });
  assert.equal(ok.ok, true, "7c2: директива модели принята «Клипею»");
  assert.deepEqual(ok.ordersThisTurn, [{ comrade: "s1", order: "gladiusUltra", kind: "directive" }]);
  assert.equal(giveOrder({ order: { id: "wordsOfInspiration", kind: "specialty" }, comrade: serv("s1", { servitorKind: "clypeus" }), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code,
    "ORDER_NOT_ALLOWED", "7c2: посторонний приказ без servitors — нет");
  // многозадачному — купленная универсальная директива (требование «товарищ-сервитор»)
  const bastion = giveOrder({ order: { id: "bastionProtocols", kind: "specialty", servitors: true }, comrade: serv("s1", { servitorKind: "multitask" }), contact: { distance: 2 }, canDeliver: true, exec: { id: "move", type: "half" } });
  assert.equal(bastion.ok, true, "7c3: универсальная директива многозадачному — принята");
  // директива «Процедура устранения преград» требует шахтёрского — владелец не подтверждает
  assert.equal(giveOrder({ order: { id: "obstacleRemoval", kind: "specialty" }, comrade: serv("s1", { servitorKind: "multitask" }), contact: { distance: 2 }, canDeliver: true, exec: { id: "move", type: "half" } }).code,
    "ORDER_NOT_ALLOWED", "7c3: без подтверждения — ORDER_NOT_ALLOWED");
});

test("кейс 7a: добавки только у корпуса — 5 / 15 (Огонь) и 0 / 10 (В бой!) [Ц26][Ц27][Ц32]", () => {
  const fire = (over) => giveOrder({ order: FIRE, comrade: serv("s1", over), contact: { distance: 2 }, canDeliver: true });
  assert.equal(fire({ servitorKind: "gunner" }).grant.bonus, 5, "7a: стрелковый без корпуса — обычный +5");
  assert.equal(fire({ servitorKind: "gunner", praetorian: true }).grant.bonus, 15, "7a: стрелковый-преторианец — +10 [Ц27]");
  const fray = (over) => giveOrder({ order: FRAY, opponent: "К", comrade: serv("s1", over), contact: { distance: 2 }, canDeliver: true });
  assert.equal(fray({ servitorKind: "combat" }).grant.meleeBonus, 0, "7a: боевой без корпуса — +0");
  assert.equal(fray({ servitorKind: "combat", praetorian: true }).grant.meleeBonus, 10, "7a: боевой-преторианец — +10 [Ц26]");
  assert.equal(fray({ servitorKind: "pugnis", praetorian: true }).grant.meleeBonus, 10, "7a: «Пугнис» — боевой");
  assert.equal(fray({ servitorKind: "clypeus", praetorian: true }).grant.meleeBonus, 10, "7a: «Клипей» — боевой");
});

test("кейс 7f: praetorian у multitask/mining — RangeError; многозадачный «Огонь!» — ок; рабочий не атакует (Q-199 B1)", () => {
  assert.throws(() => giveOrder({ order: FIRE, comrade: serv("s1", { servitorKind: "multitask", praetorian: true }), contact: { distance: 2 }, canDeliver: true }), RangeError, "7f: multitask с корпусом");
  assert.throws(() => giveOrder({ order: FIRE, comrade: serv("s1", { servitorKind: "mining", praetorian: true }), contact: { distance: 2 }, canDeliver: true }), RangeError, "7f: mining с корпусом");
  const r = giveOrder({ order: FIRE, comrade: serv("s1", { servitorKind: "multitask" }), contact: { distance: 2 }, canDeliver: true });
  assert.equal(r.grant.bonus, 5, "7f: многозадачный без корпуса «Огонь!» — обычный +5");
  assert.equal(giveOrder({ order: { id: "obstacleRemoval", kind: "specialty", servitors: true }, comrade: serv("s1", { servitorKind: "labour" }), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code,
    "ORDER_NOT_ALLOWED", "7f: рабочий — exec с подтипом attack → ORDER_NOT_ALLOWED");
  // «Огонь!» «Клипею» — не исполняет [Ц34]
  assert.equal(giveOrder({ order: FIRE, comrade: serv("s1", { servitorKind: "clypeus" }), contact: { distance: 2 }, canDeliver: true }).code, "ORDER_NOT_ALLOWED");
});

test("кейс 28a: один приказ специальности за ход всего — второму товарищу ORDER_LIMIT [Ц19]", () => {
  const r1 = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: other("A"), contact: { distance: 2 }, canDeliver: true });
  const r2 = giveOrder({ order: { id: "wordsOfInspiration", kind: "specialty" }, comrade: other("B"), ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true });
  assert.equal(r2.code, "ORDER_LIMIT", "28a: второму товарищу — тоже ORDER_LIMIT");
});

test("кейс 7d: групповой приказ «Властелина машин» — 3 исполнителя, лимиты, журнал (D-130 «а», п. 1.8)", () => {
  const MOM = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 3 } };
  const give = (c, ot) => giveOrder({ order: MOM, comrade: c, ordersThisTurn: ot, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  const s1 = serv("S1"), s2 = serv("S2"), s3 = serv("S3");
  const r1 = give(s1, []);
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.ordersThisTurn[0].group, { instance: "mom1", max: 3 }, "7d: журнал — с group");
  const r2 = give(s2, r1.ordersThisTurn);
  const r3 = give(s3, r2.ordersThisTurn);
  assert.equal(r3.ok, true, "7d: три исполнителя");
  assert.equal(give(serv("S4"), r3.ordersThisTurn).code, "ORDER_LIMIT", "7d: S4 — max исчерпан");
  assert.equal(give(s1, r3.ordersThisTurn).code, "ORDER_LIMIT", "7d: снова S1 — без повторов");
  const b = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: other("B"), ordersThisTurn: r3.ordersThisTurn, contact: { distance: 2 }, canDeliver: true });
  assert.equal(b.code, "ORDER_LIMIT", "7d: specialty другому товарищу после принятого группового — ORDER_LIMIT");
});

test("кейс 7e: отказ исполнителя место в группе не занимает (п. 1.8)", () => {
  const MOM = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 3 } };
  const r1 = giveOrder({ order: MOM, comrade: serv("S1"), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  // S2 не в контакте
  assert.equal(giveOrder({ order: MOM, comrade: serv("S2"), ordersThisTurn: r1.ordersThisTurn, contact: { distance: 7 }, canDeliver: true, exec: SA_EXEC }).code, "NOT_IN_CONTACT");
  // S3 потратил оба частичных действия
  const spent = serv("S3", { turn: { actions: [{ id: "move", type: "half" }, { id: "aim", type: "half" }] } });
  assert.equal(giveOrder({ order: MOM, comrade: spent, ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code, "COMRADE_NO_ACTIONS");
  // место не занято: S2 вернулся в контакт — принят
  const ok = giveOrder({ order: MOM, comrade: serv("S2"), ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  assert.equal(ok.ok, true, "7e: после отказа группа продолжается");
  assert.deepEqual(ok.ordersThisTurn.length, 2, "7e: журнал — только принятые");
});

test("кейс 7g: группа хода неизменяема — RangeError на другой max / другой order.id (Q-199 B3)", () => {
  const MOM = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 1 } };
  const r1 = giveOrder({ order: MOM, comrade: serv("S1"), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  assert.equal(r1.ok, true);
  assert.throws(() => giveOrder({ order: { ...MOM, group: { instance: "mom1", max: 3 } }, comrade: serv("S2"), ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }),
    RangeError, "7g: тот же instance, другой max");
  assert.throws(() => giveOrder({ order: { id: "obstacleRemoval", kind: "specialty", servitors: true, group: { instance: "mom1", max: 1 } }, comrade: serv("S2"), ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }),
    RangeError, "7g: тот же instance, другой order.id");
  assert.equal(giveOrder({ order: MOM, comrade: serv("S2"), ordersThisTurn: r1.ordersThisTurn, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code,
    "ORDER_LIMIT", "7g: тот же приказ, max 1 исчерпан");
  assert.throws(() => giveOrder({ order: { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "", max: 1 } }, comrade: serv("S2"), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }),
    RangeError, "7g: невалидный group — пустой instance");
  assert.throws(() => giveOrder({ order: { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "x", max: 0 } }, comrade: serv("S2"), contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }),
    RangeError, "7g: невалидный group — max 0");
});

test("кейсы OR-01–OR-03 (ревью Q-255): строгая форма group и журнала приказов — ошибки данных", () => {
  const MOM3 = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 3 } };
  const give = (c, ot, order = MOM3) => giveOrder({ order, comrade: c, ordersThisTurn: ot, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  // OR-01: group null — не «приказ без группы»
  assert.throws(() => give(serv("S1"), [], { id: "machineDominion", kind: "specialty", servitors: true, group: null }),
    RangeError, "OR-01: order.group null — RangeError");
  // OR-02: ordersThisTurn null — не «пустой журнал» (история лимита не теряется)
  const a = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: other("A"), contact: { distance: 2 }, canDeliver: true });
  assert.equal(a.ok, true);
  assert.throws(() => giveOrder({ order: { id: "wordsOfInspiration", kind: "specialty" }, comrade: other("B"), ordersThisTurn: null, contact: { distance: 2 }, canDeliver: true }),
    RangeError, "OR-02: ordersThisTurn null — RangeError");
  // OR-02: журнал не массив (регрессия: удаление проверки массива проходило 60/60)
  assert.throws(() => give(serv("S1"), { comrade: "S1", order: "x", kind: "specialty" }), RangeError, "OR-02: ordersThisTurn объект — RangeError");
  // OR-02: элемент журнала — не запись-объект
  for (const bad of [null, ["x"], "entry", 7]) {
    assert.throws(() => give(serv("S1"), [bad]), RangeError, `OR-02: элемент журнала ${JSON.stringify(bad)} — RangeError`);
  }
  // OR-03: противоречивые записи одной группы в сохранённом журнале — RangeError (не только первая сверяется)
  const MOM1 = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 1 } };
  const conflictMax = [
    { comrade: "S1", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 3 } },
    { comrade: "S2", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 1 } },
  ];
  assert.throws(() => give(serv("S3"), conflictMax), RangeError, "OR-03: записи одной группы с разными max — RangeError");
  const conflictOrder = [
    { comrade: "S1", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 3 } },
    { comrade: "S2", order: "obstacleRemoval", kind: "specialty", group: { instance: "mom1", max: 3 } },
  ];
  assert.throws(() => give(serv("S3"), conflictOrder), RangeError, "OR-03: записи одной группы с разными order.id — RangeError");
  // согласованное сохранённое состояние противоречивым не является (OR-03 не ломает 7d)
  const consistent = [
    { comrade: "S1", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 3 } },
    { comrade: "S2", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 3 } },
  ];
  assert.equal(give(serv("S3"), consistent).ok, true, "OR-03: согласованный журнал принимается");
  // max 1 исчерпан по согласованной записи — ORDER_LIMIT (сверка с единственной записью сохранена, 7g)
  assert.equal(giveOrder({ order: MOM1, comrade: serv("S2"),
    ordersThisTurn: [{ comrade: "S1", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 1 } }],
    contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC }).code, "ORDER_LIMIT", "OR-03: max 1 исчерпан — ORDER_LIMIT");
});

test("кейс OR-04 (ревью Q-255): повтор исполнителя при свободных местах — ORDER_LIMIT, до исчерпания max", () => {
  const MOM = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 3 } };
  const give = (c, ot) => giveOrder({ order: MOM, comrade: c, ordersThisTurn: ot, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  const r1 = give(serv("S1"), []);
  assert.equal(r1.ok, true, "OR-04: S1 принят");
  assert.equal(give(serv("S1"), r1.ordersThisTurn).code, "ORDER_LIMIT", "OR-04: тот же S1 при свободных местах — ORDER_LIMIT (уникальность, не max)");
  assert.equal(give(serv("S2"), r1.ordersThisTurn).ok, true, "OR-04: другой исполнитель при свободных местах — принят");
});

test("кейс 23c: canRun — runDespiteWounds 'scene' или поле отсутствует (B-057, Q-202 O2)", () => {
  assert.throws(() => canRun({ state: "wounded", runDespiteWounds: "battle" }), RangeError, "23c: 'battle' — RangeError");
  assert.throws(() => canRun({ state: "healthy", runDespiteWounds: true }), RangeError, "23c: true — RangeError");
  assert.equal(canRun({ state: "wounded" }), false, "23c: без гранта — false");
});

test("кейс OR-05 (ревью Q-255): canRun — state вне набора п. 0 — RangeError, как в checkComrade", () => {
  assert.throws(() => canRun({ state: "bogus" }), RangeError, "OR-05: неизвестное состояние — RangeError");
  assert.throws(() => canRun({}), RangeError, "OR-05: state отсутствует — RangeError");
  assert.throws(() => canRun({ type: "ogryn", state: "wounded" }), RangeError, "OR-05: wounded вне набора четырёх состояний — RangeError");
  assert.equal(canRun({ type: "ogryn", state: "lightlyWounded" }), true, "OR-05: lightlyWounded у огрина — бег разрешён");
});

test("кейс 23b: «Через „не могу“!» — раненый бежит, состояние не меняется [Ц35] (D-130 «б», B-051)", () => {
  const run = { id: "run", kind: "common" };
  const r = giveOrder({ order: run, comrade: comrade({ state: "wounded", runDespiteWounds: "scene" }), contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(r.ok, true, "23b: wounded с грантом бежит");
  assert.equal(r.comrade.state, "wounded", "23b: состояние не меняется");
  const ogryn = giveOrder({ order: run, comrade: comrade({ type: "ogryn", state: "heavilyWounded", runDespiteWounds: "scene" }), contact: { distance: 2 }, canDeliver: true, round: 1 });
  assert.equal(ogryn.ok, true, "23b: огрин heavilyWounded с грантом бежит");
  assert.equal(giveOrder({ order: run, comrade: comrade({ state: "wounded" }), contact: { distance: 2 }, canDeliver: true, round: 1 }).code, "COMRADE_WOUNDED", "23b: без гранта — запрет");
  assert.equal(canRun({ state: "wounded", runDespiteWounds: "scene" }), true, "23b: canRun true");
  assert.equal(canRun({ state: "wounded" }), false, "23b: без гранта — false");
  assert.throws(() => giveOrder({ order: run, comrade: comrade({ state: "healthy", runDespiteWounds: "да" }), contact: { distance: 2 }, canDeliver: true, round: 1 }), RangeError);
});

/* ───────────── п. 1.7: kind 'acquired', tier; «Притворись мёртвым», «Тактическое отступление» (кейсы 30–34) ───────────── */

test("OW-COMBAT-ORDERS п. 1.7 (D-132 «б», кейсы 30a–30d): приобретённые приказы — вид и уровень; «Притворись мёртвым» без контакта, вне бюджета", () => {
  const c = comrade();
  // 30a: принят вне контакта; Исполнитель «Другое действие» (полное), счетчик действий уже потрачен
  const a = giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: c, contact: { distance: 8 }, canDeliver: true, canHear: true });
  assert.deepEqual([a.ok, a.comrade.turn.actions, a.comrade.playingDead], [true, [{ id: "other", type: "full" }], true], "30a");
  // 30b/30c: как не-обычные — временным ORDER_NOT_ALLOWED; veteran исполняет только товарищ-ветеран
  assert.equal(giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: comrade({ temporary: true }), contact: { distance: 2 }, canDeliver: true, canHear: true }).code, "ORDER_NOT_ALLOWED", "30b: временному — отказ (п. 1.5)");
  assert.equal(giveOrder({ order: { id: "playDead", kind: "acquired", tier: "veteran" }, comrade: c, contact: { distance: 2 }, canDeliver: true, canHear: true }).code, "ORDER_NOT_ALLOWED", "30c: veteran обычному товарищу — отказ");
  assert.throws(() => giveOrder({ order: { id: "playDead", kind: "acquired" }, comrade: c, contact: { distance: 2 }, canDeliver: true, canHear: true }), RangeError, "30d: без tier — RangeError");
  // лимиты п. 1.5 для приказов специальности и D-114 «а» на acquired не действуют
  const v2 = giveOrder({ order: { id: "playDead", kind: "acquired", tier: "veteran" }, comrade: comrade({ type: "veteran" }), contact: { distance: 2 }, canDeliver: true, canHear: true });
  assert.equal(v2.ok, true, "30c2: veteran-приказ veteran-товарищу");
  // 30 (4-я часть): в следующем ходу «Огонь!» — притворство снято, приказ исполнен (+5)
  const fired = giveOrder({ order: FIRE, comrade: comrade({ playingDead: true }), contact: { distance: 2 }, canDeliver: true, turnIndex: 0 });
  assert.deepEqual([fired.ok, fired.playingDeadEnded, fired.grant.bonus, fired.comrade.playingDead], [true, true, FIRE_ORDER_BONUS, false], "30: новый приказ снимает притворство");
});

test("OW-COMBAT-ORDERS п. 1.7 (D-132 «б», кейс 32): «Притворись мёртвым» — услышать, не boolean, нет контакта, действий нет, повтор", () => {
  const base = () => comrade({ playingDead: false });
  assert.equal(giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: base(), contact: { distance: 2 }, canDeliver: true, canHear: false }).code, "CANNOT_HEAR", "32a: не услышал");
  assert.throws(() => giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: base(), contact: { distance: 2 }, canDeliver: true, canHear: "yes" }), RangeError, "32b: canHear не boolean — RangeError");
  const nc = giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: base(), contact: { distance: 8 }, canDeliver: false });
  assert.equal(nc.code, "CANNOT_DELIVER", "32c: не донести — приказ не принят");
  const na = giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: comrade({ turn: { actions: [{ id: "standardAttack", type: "half" }, { id: "standardAttack", type: "half" }] } }), contact: { distance: 2 }, canDeliver: true, canHear: true });
  assert.equal(na.code, "COMRADE_NO_ACTIONS", "32d: Исполнитель занят — приказ не принят");
  // 32 (5-я часть): принятый приказ снимает притворство; отказы — не снимают
  const tc = giveOrder({ order: { id: "takeCover", kind: "common" }, comrade: comrade({ playingDead: true }), contact: { distance: 2 }, canDeliver: true, coverReachable: true, round: 1 });
  assert.deepEqual([tc.ok, tc.playingDeadEnded, tc.comrade.playingDead], [true, true, false], "32e: принятый приказ снимает притворство");
  // 33: повторный «Прикинься мёртвым» — playingDeadEnded + новое притворство (учёт тестов «Бдительности» обнулён)
  const pd = comrade({ playingDead: true });
  const again = giveOrder({ order: { id: "playDead", kind: "acquired", tier: "simple" }, comrade: pd, contact: { distance: 2 }, canDeliver: true, canHear: true });
  assert.deepEqual([again.playingDeadEnded, again.comrade.playingDead], [true, true], "33: повторный приказ — Ended + новое притворство");
});

test("OW-COMBAT-ORDERS п. 1.9 (D-132 «б», кейс 31): «Тактическое отступление» — тест «Командования», грант disengage free", () => {
  const cv = 40;
  const good = giveOrder({ order: { id: "tacticalRepositioning", kind: "general" }, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, commandValue: cv, commandRoll: 25 });
  assert.deepEqual([good.ok, good.grant, good.test.target], [true, { kind: "typeOverride", id: "disengage", type: "free", source: "tacticalRepositioning" }, testTarget(cv, [0]).target], "31a: успех — грант, СУ по [0]");
  const bad = giveOrder({ order: { id: "tacticalRepositioning", kind: "general" }, comrade: comrade(), contact: { distance: 2 }, canDeliver: true, commandValue: cv, commandRoll: 85 });
  assert.deepEqual([bad.ok, bad.code, bad.test.dof > 0], [false, "COMMAND_FAILED", true], "31b: провал — гранта нет, есть dof");
  assert.throws(() => giveOrder({ order: { id: "tacticalRepositioning", kind: "general" }, comrade: comrade(), contact: { distance: 2 }, canDeliver: true }), RangeError, "31: без commandValue — RangeError");
});

test("OW-COMBAT-ORDERS п. 1.7 (D-134 «б», кейс 34): repositionOutOfTurn — только в чужой ход, CAPPED, nextTurnCaps", () => {
  const r = repositionOutOfTurn({ actionCaps: [{ source: "s1", cap: "all" }] });
  assert.deepEqual(r, { ok: false, code: "CAPPED" }, "34a: нет права на действие — приказ не принят");
  const ok = repositionOutOfTurn({});
  assert.deepEqual(ok, { ok: true, nextTurnCaps: [{ source: "tacticalRepositioning", cap: "oneHalf" }] }, "34b: половина действий в СЛЕДУЮЩИЙ ход");
});

test("кейс 35 (D-139, SPECIAL-COMRADES п. 7): «Гладиус Ультра» вне контакта — решает canHear", () => {
  const base = { order: { id: "gladiusUltra", kind: "directive", servitors: true }, comrade: serv("s1", { servitorKind: "clypeus" }), contact: { distance: 20 }, canDeliver: true, exec: SA_EXEC };
  assert.equal(giveOrder({ ...base, canHear: true }).ok, true, "35: принят — контакт не нужен (исключение п. 1.2)");
  assert.equal(giveOrder({ ...base, canHear: false }).code, "CANNOT_HEAR", "35: canHear false — CANNOT_HEAR");
  assert.throws(() => giveOrder(base), RangeError, "35: canHear не задан — RangeError");
});

test("кейс 36 (D-139, SPECIAL-COMRADES п. 0): поле fourStages — состояния и ошибки данных", () => {
  assert.equal(giveOrder({ order: FIRE, comrade: comrade({ fourStages: "zealot", state: "lightlyWounded" }), contact: { distance: 2 }, canDeliver: true }).ok,
    true, "36: lightlyWounded допустим у товарища с четырьмя состояниями");
  assert.throws(() => giveOrder({ order: FIRE, comrade: comrade({ fourStages: "zealot", state: "wounded" }), contact: { distance: 2 }, canDeliver: true }),
    RangeError, "36: wounded вне набора четырёх состояний — RangeError");
  assert.throws(() => giveOrder({ order: FIRE, comrade: comrade({ fourStages: "hardy" }), contact: { distance: 2 }, canDeliver: true }),
    RangeError, "36: fourStages 'hardy' — RangeError");
});

test("кейс 37 (D-141 «в»): directive не расходует квоту specialty; servitors и temporary обязательны", () => {
  const journal = [{ comrade: "A", order: "x", kind: "specialty" }];
  const gu = giveOrder({ order: { id: "gladiusUltra", kind: "directive", servitors: true }, comrade: serv("s1", { servitorKind: "clypeus" }), contact: { distance: 2 }, canDeliver: true, canHear: true, ordersThisTurn: journal, exec: SA_EXEC });
  assert.equal(gu.ok, true, "37: directive принят при принятом приказе специальности");
  const specB = giveOrder({ order: { id: "y", kind: "specialty", servitors: true }, comrade: serv("B", { servitorKind: "multitask" }), contact: { distance: 2 }, canDeliver: true, ordersThisTurn: gu.ordersThisTurn, exec: { id: "move", type: "half" } });
  assert.equal(specB.code, "ORDER_LIMIT", "37: одна specialty уже есть, directive не в счёт");
  assert.equal(giveOrder({ order: { id: "gladiusUltra", kind: "directive" }, comrade: serv("s1", { servitorKind: "clypeus" }), contact: { distance: 2 }, canDeliver: true, canHear: true, exec: SA_EXEC }).code,
    "ORDER_NOT_ALLOWED", "37: directive без servitors — ORDER_NOT_ALLOWED");
  assert.equal(giveOrder({ order: { id: "gladiusUltra", kind: "directive", servitors: true }, comrade: serv("s1", { servitorKind: "clypeus", temporary: true }), contact: { distance: 2 }, canDeliver: true, canHear: true, exec: SA_EXEC }).code,
    "ORDER_NOT_ALLOWED", "37: directive временному сервитору — ORDER_NOT_ALLOWED");
});

test("OW-COMBAT-ORDERS B-064/OR-03 (Q-258): вложенный group записи журнала — запись { instance, max }", () => {
  const MOM = { id: "machineDominion", kind: "specialty", servitors: true, group: { instance: "mom1", max: 3 } };
  const give = (c, ot) => giveOrder({ order: MOM, comrade: c, ordersThisTurn: ot, contact: { distance: 2 }, canDeliver: true, exec: SA_EXEC });
  const badGroup = [null, [], "mom1", 3, {}];
  for (const group of badGroup) {
    assert.throws(() => give(serv("S1"), [{ comrade: "S1", order: "machineDominion", kind: "specialty", group }]),
      RangeError, `OR-03: group записи журнала ${JSON.stringify(group)} — RangeError`);
  }
  assert.throws(() => give(serv("S1"), [{ comrade: "S1", order: "machineDominion", kind: "specialty", group: { instance: "", max: 3 } }]),
    RangeError, "OR-03: пустой instance — RangeError");
  assert.throws(() => give(serv("S1"), [{ comrade: "S1", order: "machineDominion", kind: "specialty", group: { instance: "mom1", max: 0 } }]),
    RangeError, "OR-03: max 0 — RangeError");
  // корректная запись группы принимается
  assert.equal(give(serv("S1"), []).ok, true, "OR-03: корректный group проходит");
});

// B-064 C-067 (остатки C-066, ответ аналитика в отчёте C-066): contact/task — необязательные записи
test("B-064 C-067: contact/task — явный null/массив/примитив — RangeError, отсутствие — прежнее поведение", () => {
  const c = serv("S1");
  for (const bad of [null, [], "contact", 7]) {
    assert.throws(() => giveOrder({ order: FIRE, comrade: c, contact: bad, canDeliver: true }),
      (e) => e instanceof RangeError && /contact/.test(e.message), `contact ${String(bad)} — RangeError`);
    assert.throws(() => giveOrder({ order: { id: "task", kind: "common" }, comrade: c, contact: { distance: 2 }, canDeliver: true, task: bad }),
      (e) => e instanceof RangeError && /task/.test(e.message), `task ${String(bad)} — RangeError`);
  }
  // отсутствие — прежнее поведение: срабатывают прежние проверки contact.mjs / comradeTask
  assert.throws(() => giveOrder({ order: FIRE, comrade: c, canDeliver: true }),
    (e) => e instanceof RangeError && /distance/.test(e.message), "без contact — прежний путь (inContact)");
  assert.throws(() => giveOrder({ order: { id: "task", kind: "common" }, comrade: c, contact: { distance: 2 }, canDeliver: true }),
    (e) => e instanceof RangeError && /rounds/.test(e.message), "без task — прежний путь (comradeTask.rounds)");
});

// Q-263 №6 (C-071): все пункты замечания — воспроизведения ревью дают RangeError
test("OW-COMBAT-ORDERS B-064/Q-263 (C-071): order/contact/task-записи, булевы флаги, обязательные grants/contacts/insanity/corruption", () => {
  const com = { id: "C", type: "common", temporary: false, state: "healthy", turn: { actions: [] } };
  assert.throws(() => giveOrder({ order: Object.assign([], { id: "fire", kind: "common" }), comrade: com, contact: { distance: 2 }, canDeliver: true }),
    RangeError, "order-массив — RangeError (Q-263 №6)");
  assert.throws(() => giveOrder({ order: { id: "fire", kind: "common" }, comrade: com, contact: Object.assign([], { distance: 2 }), canDeliver: true }),
    RangeError, "contact-массив — RangeError");
  assert.throws(() => giveOrder({ order: { id: "other", kind: "general" }, comrade: com, contact: null, canDeliver: true }),
    RangeError, "contact null на общем приказе — RangeError (не ok:true)");
  assert.throws(() => giveOrder(null), RangeError, "giveOrder(null) — RangeError (не TypeError)");
  assert.throws(() => giveOrder(Object.assign([], { order: { id: "fire", kind: "common" }, comrade: com, contact: { distance: 2 }, canDeliver: true })),
    RangeError, "giveOrder p-массив — RangeError");
  assert.throws(() => giveOrder({ order: { id: "task", kind: "common" }, comrade: com, contact: { distance: 2 }, canDeliver: true, task: Object.assign([], { rounds: 4 }) }),
    RangeError, "task-массив — RangeError");
  assert.throws(() => giveOrder({ order: { id: "fire", kind: "common" }, comrade: com, contact: { distance: 2 }, canDeliver: true, task: null }),
    RangeError, "task null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => giveOrder({ order: { id: "fire", kind: "common" }, comrade: com, contact: { distance: 2 }, canDeliver: true, turnIndex: null }),
    RangeError, "turnIndex null — RangeError (не 0)");
  assert.throws(() => giveOrder({ order: { id: "fire", kind: "common" }, comrade: com, contact: { distance: 2, gmControlled: "yes" }, canDeliver: true }),
    RangeError, "contact.gmControlled строка — RangeError");
  assert.equal(giveOrder({ order: { id: "fire", kind: "specialty" }, comrade: { ...com, type: "servitor", servitorKind: "combat" }, contact: { distance: 2 }, canDeliver: true, round: 1 }).code,
    "ORDER_NOT_ALLOWED", "сервитор без servitors — прежний путь (код, не бросок)");
  assert.throws(() => giveOrder({ order: { id: "fire", kind: "specialty", servitors: "yes" }, comrade: { ...com, type: "servitor", servitorKind: "combat" }, contact: { distance: 2 }, canDeliver: true, round: 1 }),
    RangeError, "order.servitors строка — RangeError");
  assert.throws(() => giveOrder({ order: { id: "takeCover", kind: "common" }, comrade: com, contact: { distance: 2 }, canDeliver: true, coverReachable: "yes", round: 1 }),
    RangeError, "coverReachable строка — RangeError (не NO_COVER)");
  assert.throws(() => comradeTask({ rounds: 4, helpers: null }), RangeError, "helpers null — RangeError (не 0)");
  assert.throws(() => comradeTask(Object.assign([], { rounds: 4 })), RangeError, "comradeTask p-массив — RangeError");
  assert.throws(() => comradeFear({ pcPassed: false, fearImmune: null }), RangeError, "fearImmune null — RangeError (не false)");
  assert.deepEqual(comradeFear({ pcPassed: false }), { acts: false, panic: true, shockRow: "81-00" }, "без fearImmune — прежнее поведение");
  assert.throws(() => comradeResolveRound({}), RangeError, "insanity/corruption отсутствуют — RangeError (обязательные)");
  assert.deepEqual(comradeResolveRound({ insanity: 6, corruption: 6 }), { dead: false }, "с полями — прежнее поведение");
  assert.throws(() => applicableOrders({ contacts: {} }), RangeError, "grants отсутствуют — RangeError (обязательные)");
  assert.throws(() => applicableOrders({ grants: [] }), RangeError, "contacts отсутствуют — RangeError (обязательные)");
  assert.throws(() => applicableOrders({ grants: null, contacts: {} }), RangeError, "grants null — RangeError");
  assert.throws(() => applicableOrders({ grants: [Object.assign([], { kind: "fireOrder" })], contacts: { C: { distance: 2 } }, testKind: "ranged" }),
    RangeError, "grant-массив — RangeError");
  assert.throws(() => applicableOrders({ grants: [], contacts: { C: Object.assign([], { distance: 2 }) } }), RangeError, "contacts.C-массив — RangeError");
  const foGrant = { kind: "fireOrder", bonus: 5, afterIndex: 0, executor: "C", until: "endOfTurn" };
  assert.throws(() => applicableOrders({ grants: [foGrant], contacts: { C: { distance: 2 } }, testKind: "ranged", testIndex: 0, tracer: "yes" }),
    RangeError, "tracer строка — RangeError (не false)");
  assert.throws(() => applicableOrders({ grants: [foGrant], contacts: { C: Object.assign([], { distance: 2 }) }, testKind: "ranged", testIndex: 0 }),
    RangeError, "contacts.C-массив (используемый исполнитель) — RangeError");
  assert.throws(() => applicableOrders(null), RangeError, "applicableOrders(null) — RangeError");
  assert.throws(() => applicableOrders(Object.assign([], { grants: [], contacts: {} })), RangeError, "applicableOrders p-массив — RangeError");
  assert.deepEqual(applicableOrders({ grants: [], contacts: {} }).testModifiers, [], "пустые grants/contacts — прежний результат");
  assert.throws(() => takeCoverNow(Object.assign([], { takeCover: true }), 1), RangeError, "takeCoverNow comrade-массив — RangeError");
  assert.throws(() => fireOrderCount([Object.assign([], { kind: "fireOrder" })]), RangeError, "fireOrderCount элемент-массив — RangeError");
});
