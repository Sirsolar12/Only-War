/**
 * Тест-кейсы карточки OW-COMBAT-UNARMED-GRAPPLE (бой без оружия и захват).
 * Ожидания — дословно из таблицы «Тест-кейсы» карточки (снимок 1ce5b7a). Фикстуры карточки:
 *  - Ветеран: ББ 42, Сил 40 (БС 4), Вын 38 (БВ 3), Лов 35 (БЛ 3, halfMove 3 м); «Атлетика» и
 *    «Акробатика» — 1 ранг; размер 4; брони нет; без оружия, руки пусты.
 *  - Гвардеец: ББ 35, Сил 35 (БС 3), Вын 35 (БВ 3), флак-доспех 4 на всё, держит нож — вооружён; размер 4.
 *  - Огрин: ББ 40, Сил 52 (БС 7, «Сверхъестественная Сила (+2)»), Вын 53 (БВ 7), «Размер (Крупный)» (5),
 *    держит дробовик — вооружён.
 *  - Ратлинг: ББ 20, Сил 29 (БС 2), Вын 20 (БВ 2), «Размер (Небольшой)» (3), флак-жилет 3 на торс,
 *    держит нож — вооружён.
 *  - Орк-боец: ББ 37, Сил 46 (БС 4), Лов 30 («Акробатики» нет — ранг 0), Вын 44 (БВ 6), флак-броня 2 на
 *    торс, «Коренастый», держит пуляло (пистолет) — вооружён; размер 4.
 *  - Марионетка: Сил 30, Вын 35 (БВ 3), брони нет.
 * к5 — грань к10 / 2 с округлением вверх (D-014); ступени — OW-CORE-DEGREES; победитель — resolveOpposed.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  unarmedProfile, unarmedAttack, unarmedHitEffects, unarmedFatigue, grappleAttempt, grappleState,
  validateGrappleTurn, attackModifierAgainstGrappled, controllerAction, victimAction, resolveVsComrade,
} from "../../system/module/data/unarmed-grapple.mjs";
import { validateTurn, canReact, reactionRoundStart, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { furyTriggered, resolveFury } from "../../system/module/data/righteous-fury.mjs";
import { knockDownDamage } from "../../system/module/data/manoeuvres.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { shockingHit } from "../../system/module/data/quality-onhit.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { applyComradeHit } from "../../system/module/data/doubles-comrade.mjs";

/* ───────────── фикстуры ───────────── */

const ALL_ZONES = ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"];
const flak = (ap, zones) => ({ ap, zones: zones ?? ALL_ZONES, type: "flak", quality: "common", layer: 0 });
const pen0 = { penCover: 0, penArmour: 0, penArmourNoViscous: 0 };
const face10 = [{ face: 10, origin: "rolled", furyEligible: true }];

const vetProfile = () => unarmedProfile({ sb: 4, ab: 3 });
const ratProfile = () => unarmedProfile({ sb: 2 });

// удар безоружным по профилю п. 1: грань к10 → кость → raw → dealt/dealtTotal по ARMOUR
const unarmedHit = (profile, zone, face, { pieces = [], tb }) => {
  const die = Math.ceil((Math.min(face, profile.primitive ?? 10) * profile.sides) / 10);
  const raw = rawDamage({ dice: [die], flat: profile.flat, addSb: true, sb: profile.bonus }).raw;
  const arm = resolveArmourHit({ zone, raw, tb, hit: pen0, pieces });
  return { die, raw, dealt: arm.dealt, dealtTotal: arm.dealtTotal };
};

const GRAPPLE14 = { controllerId: "vet", victimId: "guard", victimProneByThrow: false };

/* ───────────── п. 2: безоружная атака (кейсы 1–4) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 1–4: штраф −20 только у безоружного против вооружённого", () => {
  assert.deepEqual(
    unarmedAttack({ attacker: { weapon: false, natural: false }, defender: { weapon: true, natural: false }, engaged: true }),
    { modifier: -20 }, "1: безоружный Ветеран против Гвардейца с ножом");
  assert.deepEqual(
    unarmedAttack({ attacker: { weapon: false, natural: false }, defender: { weapon: false, natural: false }, engaged: true }),
    { modifier: 0 }, "2: Гвардеец убрал нож — оба безоружны");
  assert.deepEqual(
    unarmedAttack({ attacker: { weapon: false, natural: true }, defender: { weapon: true, natural: false }, engaged: true }),
    { modifier: 0 }, "3: «Кулачный боец» — Ветеран вооружён");
  assert.deepEqual(
    unarmedAttack({ attacker: { weapon: false, natural: false }, defender: { weapon: false, natural: true }, engaged: true }),
    { modifier: -20 }, "4: Гвардеец против Ветерана с «Кулачным бойцом» — цель вооружена");
  assert.deepEqual(unarmedAttack({ attacker: {}, defender: {}, engaged: false }), { code: "NOT_ENGAGED" },
    "не вовлечён — NOT_ENGAGED");
});

/* ───────────── п. 1 + п. 3: профиль и последствия попадания (кейсы 5–10) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 5–6: 1к5−3+БС, усталость по урону после брони и БВ", () => {
  const p = vetProfile();
  assert.deepEqual(p, {
    kind: "unarmed", dice: { count: 1, sides: 5 }, sides: 5, flat: -3, type: "impact", primitive: undefined,
    pen: 0, unarmedRules: true, armed: true, bonus: 4, bonusSource: "sb",
  });
  const h5 = unarmedHit(p, "leftArm", 7, { tb: 2 });
  assert.equal(h5.die, 4, "к5 = 4");
  assert.equal(h5.raw, 5, "5: raw = 4 − 3 + 4 = 5");
  assert.equal(h5.dealt, 3, "5: dealt = 5 − 0 − 2 = 3 (брони на руке нет)");
  assert.equal(unarmedFatigue(p, h5.dealtTotal, 2), true, "5: dealtTotal 3 ≥ БВ 2 → +1 усталость");
  const h6 = unarmedHit(p, "body", 7, { pieces: [flak(3, ["body"])], tb: 2 });
  assert.equal(h6.dealt, 0, "6: dealt = 5 − 3 − 2 = 0");
  assert.equal(unarmedFatigue(p, h6.dealtTotal, 2), false, "6: порог — после брони и БВ → усталости нет");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 7–8: гнев по живой десятке, dealtTotal 0 — усталости нет", () => {
  const p = vetProfile();
  const h7 = unarmedHit(p, "body", 10, { pieces: [flak(3, ["body"])], tb: 2 });
  assert.equal(h7.raw, 6, "7: к5 = 5 → raw = 6");
  assert.equal(h7.dealt, 1, "7: dealt = 6 − 3 − 2 = 1 < 2");
  assert.equal(unarmedFatigue(p, h7.dealtTotal, 2), false, "7: усталости нет");
  assert.equal(furyTriggered({ success: true, faces: face10 }), true, "7: гнев срабатывает (у к5 «10 → 5» не меняет суммы)");
  const h8 = unarmedHit(p, "leftArm", 10, { pieces: [], tb: 6 });
  assert.equal(h8.raw, 6, "8: raw = 6");
  assert.equal(h8.dealt, 0, "8: dealt = max(0, 6 − 0 − 6) = 0");
  assert.deepEqual(resolveFury({ success: true, faces: face10, dealt: 0, critRolls: [3] }),
    { fury: true, write: 1, ignoreArmourAndTB: true, critRoll: null, minionDies: false }, "8: гнев → ARMOUR записывает 1 урон");
  assert.equal(unarmedFatigue(p, h8.dealtTotal, 6), false, "8: dealtTotal 0 < 6 → усталости нет");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 8a: БВ 0 — нужен урон > 0 (D-073)", () => {
  const p = vetProfile();
  const torso = resolveArmourHit({ zone: "body", raw: 1, tb: 0, hit: pen0, pieces: [flak(3, ["body"])] });
  assert.equal(torso.dealtTotal, 0, "8a: raw 1 во флак 3 → dealtTotal 0");
  assert.equal(unarmedFatigue(p, torso.dealtTotal, 0), false, "8a: dealtTotal 0 → усталости нет");
  const arm = resolveArmourHit({ zone: "leftArm", raw: 1, tb: 0, hit: pen0, pieces: [] });
  assert.equal(arm.dealtTotal, 1, "8a: в руку без брони dealtTotal 1");
  assert.equal(unarmedFatigue(p, arm.dealtTotal, 0), true, "8a: dealtTotal 1 ≥ 0 → +1");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 9–10: raw 0 допустим; «Порхай как бабочка…» — бонус Ловкости", () => {
  const p = ratProfile();
  const h9 = unarmedHit(p, "leftArm", 1, { pieces: [], tb: 2 });
  assert.equal(h9.die, 1, "9: к5 = 1");
  assert.equal(h9.raw, 0, "9: raw = 1 − 3 + 2 = 0 — допустимо");
  assert.equal(h9.dealt, 0, "9: dealt = 0");
  const p10 = unarmedProfile({ sb: 4, ab: 3, rabbitPunch: true });
  assert.equal(p10.bonus, 3, "10: бонус Ловкости вместо бонуса Силы");
  assert.equal(p10.bonusSource, "ab");
  const h10 = unarmedHit(p10, "body", 7, { pieces: [], tb: 3 });
  assert.equal(h10.raw, 4, "10: raw = 4 − 3 + 3 = 4 (вместо 5 с БС)");
});

test("OW-COMBAT-UNARMED-GRAPPLE п. 3: unarmedHitEffects и unarmedFatigue", () => {
  const p = vetProfile();
  assert.deepEqual(unarmedHitEffects({ profile: p, dealtTotal: 3, targetTB: 2 }),
    { fatigue: 1, unarmedRules: true });
  assert.deepEqual(unarmedHitEffects({ profile: p, dealtTotal: 0, targetTB: 2 }),
    { fatigue: 0, unarmedRules: true });
  const nat = unarmedProfile({ sb: 4, unarmedWarrior: true });
  assert.deepEqual(unarmedHitEffects({ profile: nat, dealtTotal: 5, targetTB: 3 }),
    { fatigue: 0, unarmedRules: false }, "природное оружие — безоружной усталости нет");
});

/* ───────────── п. 1: природное оружие (кейсы 11–13) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейс 11: «Кулачный боец» — 1к10+БС с «Примитивным (7)», безоружной усталости нет", () => {
  const p = unarmedProfile({ sb: 4, ab: 3, unarmedWarrior: true });
  assert.equal(p.kind, "natural");
  assert.equal(p.sides, 10);
  assert.equal(p.primitive, 7);
  assert.equal(p.unarmedRules, false);
  const h = unarmedHit(p, "body", 9, { pieces: [flak(4, ["body"])], tb: 3 });
  assert.equal(h.die, 7, "11: грань 9 → 7 («Примитивное»)");
  assert.equal(h.raw, 11, "11: raw = 7 + 4 = 11");
  assert.equal(h.dealt, 4, "11: dealt = 11 − 4 − 3 = 4 ≥ 3");
  assert.equal(unarmedFatigue(p, h.dealtTotal, 3), false, "11: unarmedRules = false → усталости нет");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 12: «Мастер кулачного боя» — без «Примитивного», гнев по обычным правилам", () => {
  const p = unarmedProfile({ sb: 4, ab: 3, unarmedWarrior: true, unarmedMaster: true });
  assert.equal(p.primitive, undefined, "12: «Смертоносное природное оружие» — без «Примитивного»");
  const h9 = unarmedHit(p, "body", 9, { pieces: [flak(4, ["body"])], tb: 3 });
  assert.equal(h9.raw, 13, "12: грань 9 → raw = 13");
  const h10 = unarmedHit(p, "body", 10, { pieces: [flak(4, ["body"])], tb: 3 });
  assert.equal(h10.raw, 14, "12: грань 10 → raw = 14 (10 не превращается в 5)");
  assert.equal(furyTriggered({ success: true, faces: face10 }), true, "12: гнев по обычным правилам");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 13: «Кулачный боец», грань 10 → 7 для суммы, гнев срабатывает", () => {
  const p = unarmedProfile({ sb: 4, ab: 3, unarmedWarrior: true });
  const h = unarmedHit(p, "body", 10, { pieces: [flak(4, ["body"])], tb: 3 });
  assert.equal(h.die, 7, "13: 10 → 7 для суммы");
  assert.equal(h.raw, 11);
  assert.equal(furyTriggered({ success: true, faces: face10 }), true, "13: гнев срабатывает");
});

/* ───────────── п. 4.0: попытка захвата (кейсы 14–21) ───────────── */

const grappleCtx = (over = {}) => ({
  attack: { id: "standardAttack", grapple: true },
  ws: 42,
  roll: 30,
  attackerId: "vet",
  defenderId: "guard",
  attacker: { holdsWeapon: false, holdsItem: false, naturalWeapon: false },
  defender: { holdsWeapon: true, naturalWeapon: false, sturdy: false },
  engaged: true,
  ...over,
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 14–16: попытка захвата — цели 32 / 42 / 12", () => {
  const r14 = grappleAttempt(grappleCtx());
  assert.equal(r14.target, 32, "14: 42 + 10 − 20 = 32");
  assert.deepEqual(r14.grapple, { controllerId: "vet", victimId: "guard", victimProneByThrow: false },
    "14: попадание → захват, урона нет");
  const r15 = grappleAttempt(grappleCtx({ attack: { id: "charge", grapple: true }, roll: 40 }));
  assert.equal(r15.target, 42, "15: натиск — 42 + 20 − 20 = 42");
  assert.equal(r15.result, "hit");
  const r16 = grappleAttempt(grappleCtx({ defender: { holdsWeapon: true, naturalWeapon: false, sturdy: true }, roll: 10 }));
  assert.equal(r16.target, 12, "16: против «Коренастого» Орка — 42 + 10 − 20 − 20 = 12");
  assert.equal(r16.result, "hit");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 17–19a: аптечка / лазган / «Кулачный боец» / нож в руках", () => {
  const r17 = grappleAttempt(grappleCtx({ attacker: { holdsWeapon: false, holdsItem: true, naturalWeapon: false } }));
  assert.equal(r17.result, "hit", "17: аптечка (не оружие) при стандартной атаке — разрешено");
  assert.throws(() => grappleAttempt(grappleCtx({
    attack: { id: "charge", grapple: true },
    attacker: { holdsWeapon: false, holdsItem: true, naturalWeapon: false },
  })), RangeError, "17: при натиске в руках не должно быть никакого предмета");
  assert.throws(() => grappleAttempt(grappleCtx({ attacker: { holdsWeapon: true, holdsItem: true, naturalWeapon: false } })),
    RangeError, "18: держит лазган — не безоружен");
  const r19 = grappleAttempt(grappleCtx({
    attacker: { holdsWeapon: false, holdsItem: false, naturalWeapon: true }, roll: 30,
  }));
  assert.equal(r19.target, 52, "19: «Кулачный боец» вооружён → без −20: 42 + 10 = 52");
  assert.equal(r19.result, "hit");
  assert.throws(() => grappleAttempt(grappleCtx({
    attacker: { holdsWeapon: true, holdsItem: true, naturalWeapon: true },
  })), RangeError, "19a: держит нож — RangeError (ревью 2)");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 20–21: парирование снимает захват; дубль при товарище не перенаправляет", () => {
  const r20 = grappleAttempt(grappleCtx({ evaded: true }));
  assert.equal(r20.result, "evaded", "20: Гвардеец парировал — захвата нет");
  assert.equal(r20.grapple, undefined);
  const r21 = grappleAttempt(grappleCtx({ roll: 22 }));
  assert.equal(r21.result, "hit", "21: бросок 22 — дубль, но попытка всегда в исходную цель (D-076 «а»)");
  assert.deepEqual(r21.grapple, { controllerId: "vet", victimId: "guard", victimProneByThrow: false },
    "21: DOUBLES-COMRADE не вызывается, товарищ C не затронут");
});

/* ───────────── п. 4.4: товарищ — жертва захвата (кейсы 21a–21f) ───────────── */

const COMRADE_GRAPPLE = { controllerId: "guard", victimId: "C", victimProneByThrow: false };

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21a: захват товарища — resolveVsComrade, попадание вместо урона", () => {
  const r = grappleAttempt(grappleCtx({
    ws: 35, attackerId: "guard", defenderId: "C",
    attacker: { holdsWeapon: false, holdsItem: false, naturalWeapon: false },
    defender: { holdsWeapon: false, naturalWeapon: false, sturdy: false }, roll: 22,
  }));
  assert.equal(r.target, 45, "21a: 35 + 10 = 45 (товарищ не вооружён)");
  assert.deepEqual(r.grapple, COMRADE_GRAPPLE);
  const win = controllerAction({
    kind: "damage", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 },
  });
  assert.deepEqual(win, { selfTarget: 35, result: "win", winnerDos: 3, comradeHit: true, grapple: COMRADE_GRAPPLE },
    "21a: победа (3 СУ) → C ранен (одно попадание), урона и усталости нет");
  assert.equal(applyComradeHit("healthy"), "wounded", "21a: здоров → ранен (владелец состояний)");
  const again = controllerAction({
    kind: "damage", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 },
  });
  assert.equal(again.comradeHit, true, "21a: повторный damage по раненому");
  assert.equal(applyComradeHit("wounded"), "dead", "21a: ранен → мёртв");
  assert.equal(grappleState(COMRADE_GRAPPLE, { victimDead: true }).ended, "victimDead", "21a: товарищ мёртв — захват окончен");
  const failed = controllerAction({
    kind: "damage", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 50, size: 4 },
  });
  assert.equal(failed.result, "bothFailed", "21a: провал контролирующего → bothFailed, эффекта нет");
  assert.deepEqual(victimAction({ kind: "escape", grapple: COMRADE_GRAPPLE, isComrade: true }), { result: "REQUIREMENT" },
    "21a: C пробует escape — действий жертвы у товарища нет");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21b: товарищ-огрин — по одному попаданию за ход, gmInstantKill", () => {
  const g = { controllerId: "guard", victimId: "ogrynC", victimProneByThrow: false };
  const hit1 = controllerAction({ kind: "damage", grapple: g, vsComrade: true, self: { char: 35, roll: 15, size: 4 } });
  assert.equal(hit1.comradeHit, true, "21b: первое попадание за ход");
  const hit2 = controllerAction({ kind: "damage", grapple: g, vsComrade: true, self: { char: 35, roll: 15, size: 4 } });
  assert.equal(hit2.comradeHit, true, "21b: по одному попаданию за ход");
  assert.equal(grappleState(g).ended, null, "21b: захват продолжается");
  assert.equal(applyComradeHit("healthy", { gmInstantKill: true }), "dead",
    "21b: Мастер решил gmInstantKill → мёртв");
  assert.equal(grappleState(g, { victimDead: true }).ended, "victimDead", "21b: мёртв → захват окончен");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21c: comradeGrappled и actionCaps", () => {
  const s = grappleState(COMRADE_GRAPPLE, { victimComrade: true });
  assert.deepEqual(s.comradeGrappled, { comradeId: "C", by: "guard" }, "21c: выход comradeGrappled");
  assert.deepEqual(s.actionCaps, [{ source: "grapple", cap: "none" }], "21c: в ACTIONS передаётся cap none");
  const v = validateTurn({ actions: [{ id: "aim", type: "half" }], actionCaps: s.actionCaps });
  assert.equal(v.ok, false, "21c: не-свободное действие при cap none");
  assert.deepEqual(v.errors, [{ code: "CAPPED" }], "21c: в ACTIONS — ещё и CAPPED");
  const free = validateTurn({ actions: [{ id: "other", type: "free", subtypes: ["misc"] }], actionCaps: s.actionCaps });
  assert.equal(free.ok, true, "21c: свободное действие cap none закрывает только не-свободные");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21d: throw против товарища — как для обычной жертвы, попадания нет", () => {
  const r = controllerAction({ kind: "throw", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 } });
  assert.deepEqual(r, { selfTarget: 35, result: "win", winnerDos: 3, grapple: { ...COMRADE_GRAPPLE, victimProneByThrow: true } },
    "21d: товарищ сбит с ног (victimProneByThrow = true), попадания по товарищу нет (ревью Q-157)");
  const after = controllerAction({ kind: "damage", grapple: r.grapple, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 } });
  assert.equal(after.selfTarget, 55, "21d: следующим ходом damage — цель 35 + 10 + 10 = 55 (бонусы броска)");
  assert.equal(after.comradeHit, true, "21d: damage даёт попадание по товарищу как обычно");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21e: push против товарища — сдвиг по ступеням, попал/провалился", () => {
  const r = controllerAction({ kind: "push", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 }, halfMove: 3 });
  assert.deepEqual(r, { selfTarget: 35, result: "win", winnerDos: 3, pushMeters: 3, grapple: COMRADE_GRAPPLE },
    "21e: сдвиг min(1 + 3, 3) = 3 м, попадания по товарищу нет");
  const failed = controllerAction({ kind: "push", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 50, size: 4 }, halfMove: 3 });
  assert.deepEqual(failed, { selfTarget: 35, result: "bothFailed", grapple: COMRADE_GRAPPLE },
    "21e: провал → bothFailed, эффекта нет");
  assert.throws(() => controllerAction({ kind: "push", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 } }), RangeError, "push без halfMove — RangeError");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21f: lift против товарища — оба встают, попадания нет", () => {
  const r = controllerAction({ kind: "lift", grapple: { ...COMRADE_GRAPPLE, victimProneByThrow: true },
    vsComrade: true, bothProne: true, self: { char: 35, roll: 15, size: 4 } });
  assert.deepEqual(r, { selfTarget: 55, result: "win", winnerDos: 5,
    bothStand: true, grapple: { ...COMRADE_GRAPPLE, victimProneByThrow: false } },
    "21f: оба встают, victimProneByThrow = false, попадания по товарищу нет; selfTarget 55 = 35 + 10 + 10 (пока лежат), 5 СУ");
  const notProne = controllerAction({ kind: "lift", grapple: COMRADE_GRAPPLE, vsComrade: true,
    self: { char: 35, roll: 15, size: 4 } });
  assert.deepEqual(notProne, { result: "REQUIREMENT" }, "21f: без bothProne — REQUIREMENT (как у обычной жертвы)");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 21g (ревью Q-162): use ножа по товарищу-жертве — ветвь vsComrade не вызывается, попадание даёт стандартная атака", () => {
  // п. 4.4 в редакции Q-162: throw/push/lift/ready сами попаданий не дают, use — обычная атака по п. 4.2
  const r = controllerAction({ kind: "use", grapple: COMRADE_GRAPPLE, vsComrade: true, self: { char: 35, roll: 21, size: 4 } });
  assert.deepEqual(r, { result: "use", attackModifier: 0 }, "21g: без resolveVsComrade и без comradeHit (D-118 «д» — +20 нет)");
  assert.equal("comradeHit" in r, false, "21g: попадание считает стандартная атака, не controllerAction");
  // атака по C вне контакта — по общим правилам: ББ 35 + 10 (стандартная, ACTIONS п. 4) = 45
  const success = resolveRolledTest(21, 45);
  assert.equal(success.success, true, "21g: бросок 21 — атака успешна");
  assert.equal(applyComradeHit("healthy"), "wounded", "21g: одно попадание по C — здоров → ранен (DOUBLES-COMRADE)");
  assert.equal(resolveRolledTest(60, 45).success, false, "21g: бросок 60 — промах, попадания нет");
  assert.equal(grappleState(COMRADE_GRAPPLE).ended, null, "21g: захват продолжается; bothFailed не возникает — это не состязательный тест");
});

/* ───────────── п. 4.1: состояние захвата (кейсы 22–24c) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейс 22: реакций нет у обоих участников", () => {
  const s = grappleState(GRAPPLE14);
  assert.deepEqual(s.reactionBans, [{ source: "grapple", until: "state" }]);
  const state = { grants: [], reactionBans: s.reactionBans, ownTurn: false, normalUsed: false };
  assert.equal(canReact(state, { kind: "evasion", attackMode: "melee", attackId: "a1" }).code, "REACTION_BANNED",
    "22: Гвардеец хочет evasion против третьего бойца");
  assert.equal(canReact(state, { kind: "evasion", attackMode: "melee", attackId: "a1" }).code, "REACTION_BANNED",
    "22: любой участник хочет evasion");
  assert.equal(s.ended, null);
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 22a: запрет переживает смену раунда; после освобождения реакция доступна", () => {
  const s1 = reactionRoundStart({ grants: [], reactionBans: [{ source: "grapple", until: "state" }], normalUsed: true, evadedAttacks: [], usedExtra: [] });
  assert.deepEqual(s1.reactionBans, [{ source: "grapple", until: "state" }], "22a: запрет until 'state' пережил смену раунда");
  assert.equal(canReact({ ...s1, ownTurn: false }, { kind: "evasion", attackMode: "melee", attackId: "a1" }).code,
    "REACTION_BANNED", "22a: в раунде 2 до хода — REACTION_BANNED");
  const s2 = grappleState(GRAPPLE14, { escaped: true });
  assert.deepEqual(s2.reactionBans, [], "22a: элемент grapple снят при окончании захвата");
  assert.equal(canReact({ grants: [], reactionBans: s2.reactionBans, ownTurn: false, normalUsed: false, evadedAttacks: [] },
    { kind: "evasion", attackMode: "melee", attackId: "a1" }).ok, true, "22a: после освобождения реакция разрешена");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 23: ход Гвардейца — только «Захват»", () => {
  const v = validateGrappleTurn({ actions: [{ id: "standardAttack", mode: "melee" }], ownTurn: true }, "victim");
  assert.equal(v.ok, false, "23: standardAttack ножом");
  assert.deepEqual(v.errors, [{ code: "GRAPPLE_ONLY", index: 0 }]);
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 24: +20 атакующим со стороны", () => {
  assert.equal(attackModifierAgainstGrappled(GRAPPLE14, "ally", { mode: "melee" }), 20, "24: союзник Ветерана — ближний бой");
  assert.equal(attackModifierAgainstGrappled(GRAPPLE14, "ally", { mode: "ranged" }), 0, "24: лазган — без +20 (только ближний бой)");
  assert.equal(attackModifierAgainstGrappled(GRAPPLE14, "enemy"), 20, "24: враг атакует Ветерана — он тоже «в захвате»");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 24a–24b: «Использование» — как вне захвата, контролирующему +20 нет", () => {
  const use = controllerAction({ kind: "use", grapple: GRAPPLE14, item: "нож" });
  assert.deepEqual(use, { result: "use", attackModifier: 0 }, "24a: без +20 (D-118 «д»), других действий нет");
  assert.deepEqual(attackTestModifiers({ id: "standardAttack", mode: "melee" }), [{ source: "action", value: 10 }]);
  const target24b = testTarget(42, [...attackTestModifiers({ id: "standardAttack", mode: "melee" }), { source: "grappled", value: 0 }].map((m) => m.value)).target;
  assert.equal(target24b, 52, "24b: 42 + 10 + 0 = 52 (бросок 60 — провал)");
  const targetAlly = testTarget(35, [...attackTestModifiers({ id: "standardAttack", mode: "melee" }), { source: "grappled", value: 20 }].map((m) => m.value)).target;
  assert.equal(targetAlly, 65, "24b: сторонний союзник 35 + 10 + 20 = 65");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 24c: захват бессознательной жертвы не прекращается (D-122)", () => {
  const s = grappleState(GRAPPLE14, { victimUnconscious: true });
  assert.equal(s.ended, null, "24c: захват продолжается (ended нет)");
  assert.equal(s.engaged, false, "24c: Ветеран и Гвардеец не вовлечены");
});

/* ───────────── п. 4.1: ход участников (кейсы 25–27) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 25–27: обязанность «Захвата», release, ошибки", () => {
  const r25 = validateGrappleTurn({ actions: [{ id: "aim", type: "half" }], ownTurn: true }, "controller");
  assert.deepEqual(r25, { ok: true, ended: "noAction" }, "25: первое действие aim — захват прекращён до него");
  const r26 = validateGrappleTurn({
    actions: [{ id: "release", type: "free" }, { id: "standardAttack", mode: "melee" }], ownTurn: true,
  }, "controller");
  assert.deepEqual(r26, { ok: true, ended: "released" }, "26: release свободным, затем обычный ход");
  const r27 = validateGrappleTurn({ actions: [{ id: "release", type: "free" }], ownTurn: false }, "controller");
  assert.equal(r27.ok, false, "27: прервать можно только в своём ходу");
  assert.deepEqual(r27.errors, [{ code: "REQUIREMENT" }]);
  assert.throws(() => validateGrappleTurn({ actions: [{ id: "grapple", type: "half" }], ownTurn: true }, "controller"),
    RangeError, "27: «Захват» с type half — ошибка данных (у обоих участников — полное)");
  const victimOk = validateGrappleTurn({ actions: [{ id: "grapple", type: "full" }], ownTurn: true }, "victim");
  assert.deepEqual(victimOk, { ok: true, ended: null }, "жертва: «Захват» полным действием");
});

/* ───────────── п. 4.2: действия контролирующего (кейсы 28–41) ───────────── */

const RAT_G = { controllerId: "vet", victimId: "rat", victimProneByThrow: false };

test("OW-COMBAT-UNARMED-GRAPPLE кейс 28: damage Ветеран против Ратлинга — победа, торс, fatigue 1, гнев", () => {
  const r = controllerAction({
    kind: "damage", grapple: RAT_G,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 29, roll: 40, size: 3 },
    profile: vetProfile(), tb: 2, pieces: [flak(3, ["body"])], face: 10,
  });
  assert.equal(r.result, "attackerWon", "28: Ветеран 3 СУ + 1 (размер 4 − 3) = 4, Ратлинг провал");
  assert.equal(r.winnerDos, 4);
  assert.equal(r.selfTarget, 40);
  assert.equal(r.otherTarget, 29);
  assert.deepEqual({ zone: r.hit.zone, raw: r.hit.raw, dealt: r.hit.dealt, dealtTotal: r.hit.dealtTotal },
    { zone: "body", raw: 6, dealt: 1, dealtTotal: 1 }, "28: грань 10 → к5 5 → raw 6; dealt = 6 − 3 − 2 = 1");
  assert.equal(r.hit.fury, true, "28: гнев срабатывает");
  assert.equal(r.hit.fatigue, 1, "28: усталость 1 + 0 = 1");
  assert.deepEqual(r.grapple, RAT_G, "28: захват без изменений");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 29: «Борец» — + winnerDos к урону, fatigue 2", () => {
  const r = controllerAction({
    kind: "damage", grapple: RAT_G,
    self: { char: 40, roll: 18, size: 4, athleteRank: 1, wrestler: true },
    other: { char: 29, roll: 40, size: 3 },
    profile: vetProfile(), tb: 2, pieces: [flak(3, ["body"])], face: 10,
  });
  assert.equal(r.selfTarget, 40, "29: тест «Атлетики», цель 40");
  assert.equal(r.winnerDos, 4, "29: winnerDos = 4");
  assert.equal(r.hit.raw, 10, "29: raw = 6 + 4 = 10");
  assert.equal(r.hit.dealt, 5, "29: dealt = 10 − 3 − 2 = 5 ≥ 2");
  assert.equal(r.hit.fatigue, 2, "29: усталость 1 + 1 = 2");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 30: двое помогают Ратлингу — победа жертвы, урона нет", () => {
  const r = controllerAction({
    kind: "damage", grapple: RAT_G,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 29, roll: 5, size: 3, assistants: 2 },
    profile: vetProfile(), tb: 2, pieces: [flak(3, ["body"])], face: 10,
  });
  assert.equal(r.otherTarget, 49, "30: цель 29 + 20 = 49");
  assert.equal(r.result, "defenderWon", "30: Ратлинг 5 СУ + 1 (помощь) = 6 > 4 → победа жертвы");
  assert.equal(r.hit, undefined, "30: урона нет, захват сохраняется");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 31: трое помощников — ошибка данных", () => {
  assert.throws(() => controllerAction({
    kind: "damage", grapple: RAT_G,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 29, roll: 5, size: 3, assistants: 3 },
    profile: vetProfile(), tb: 2, face: 10,
  }), RangeError, "31: не больше двух без разрешения Мастера (OW-CORE-ASSIST)");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 32: «Кулачный боец» в захвате — «Примитивное (7)», усталость только 1", () => {
  const r = controllerAction({
    kind: "damage", grapple: RAT_G,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 29, roll: 40, size: 3 },
    profile: unarmedProfile({ sb: 4, unarmedWarrior: true }), tb: 2, pieces: [flak(3, ["body"])], face: 9,
  });
  assert.equal(r.hit.raw, 11, "32: грань 9 → 7, raw = 7 + 4 = 11");
  assert.equal(r.hit.dealt, 6, "32: dealt = 11 − 3 − 2 = 6");
  assert.equal(r.hit.fatigue, 1, "32: безоружного правила нет → только 1");
  assert.equal(r.hit.fury, false);
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 33: Огрин — сверхъестественная Сила и размер в ступенях, fatigue 2", () => {
  const g = { controllerId: "ogr", victimId: "vet", victimProneByThrow: false };
  const r = controllerAction({
    kind: "damage", grapple: g,
    self: { char: 52, roll: 30, size: 5, unnaturalX: 2 },
    other: { char: 40, roll: 20, size: 4 },
    profile: unarmedProfile({ sb: 7 }), tb: 3, pieces: [], face: 6,
  });
  assert.equal(r.result, "attackerWon", "33: Огрин 3 СУ + 1 (сверхъест.) + 1 (размер 5 − 4) = 5; Ветеран 3 СУ");
  assert.equal(r.winnerDos, 5);
  assert.equal(r.hit.raw, 7, "33: грань 6 → к5 3 → raw = 3 − 3 + 7 = 7");
  assert.equal(r.hit.dealt, 4, "33: dealt = 7 − 0 − 3 = 4 ≥ 3");
  assert.equal(r.hit.fatigue, 2, "33: усталость 1 + 1 = 2");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 34–35: «Коренастый» Орк +20; ничья по ступеням и бонусу — меньший бросок", () => {
  const ORK_G = { controllerId: "vet", victimId: "ork", victimProneByThrow: false };
  const r34 = controllerAction({
    kind: "damage", grapple: ORK_G,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 46, roll: 30, size: 4, sturdy: true },
    profile: vetProfile(), tb: 6, pieces: [flak(2, ["body"])], face: 4,
  });
  assert.equal(r34.otherTarget, 66, "34: Сил 46 + 20 («Коренастый») = 66");
  assert.equal(r34.result, "defenderWon", "34: 3 СУ против 4 СУ → победа Орка (урона нет)");
  const r35 = controllerAction({
    kind: "damage", grapple: ORK_G,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 46, roll: 40, size: 4, sturdy: true },
    profile: vetProfile(), tb: 6, pieces: [flak(2, ["body"])], face: 4,
  });
  assert.equal(r35.result, "attackerWon", "35: 3 против 3; бонус Силы 4 = 4; меньший бросок 18 → победа Ветерана");
  assert.equal(r35.hit.dealt, 0, "35: raw 3 → dealt 0");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 36–37: бросок — жертва сбита с ног, дальше +10 +10", () => {
  const r36 = controllerAction({
    kind: "throw", grapple: GRAPPLE14,
    self: { char: 40, roll: 18, size: 4 },
    other: { char: 35, roll: 40, size: 4 },
  });
  assert.equal(r36.result, "attackerWon", "36: победа → Гвардеец prone");
  assert.deepEqual(r36.grapple, { controllerId: "vet", victimId: "guard", victimProneByThrow: true },
    "36: victimProneByThrow = true; захват продолжается");
  const r37 = controllerAction({
    kind: "damage", grapple: r36.grapple,
    self: { char: 40, roll: 10, size: 4 },
    other: { char: 35, roll: 20, size: 4 },
    profile: vetProfile(), tb: 3, pieces: [flak(4, ["body"])], face: 4,
  });
  assert.equal(r37.selfTarget, 60, "37: цель 40 + 10 + 10 = 60 (бросок + сбит с ног)");
  assert.equal(r37.otherTarget, 35, "37: защитник без изменений");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 38–39: подъём — оба должны лежать; победа поднимает обоих", () => {
  const prone = { controllerId: "vet", victimId: "guard", victimProneByThrow: true };
  assert.deepEqual(controllerAction({
    kind: "lift", grapple: prone, bothProne: false,
    self: { char: 40, roll: 10, size: 4 }, other: { char: 35, roll: 50, size: 4 },
  }), { result: "REQUIREMENT" }, "38: Ветеран стоит — REQUIREMENT (оба должны лежать)");
  const r39 = controllerAction({
    kind: "lift", grapple: prone, bothProne: true,
    self: { char: 40, roll: 10, size: 4 }, other: { char: 35, roll: 50, size: 4 },
  });
  assert.equal(r39.result, "attackerWon", "39: lift выигран");
  assert.equal(r39.bothStand, true, "39: оба встают");
  assert.deepEqual(r39.grapple, { controllerId: "vet", victimId: "guard", victimProneByThrow: false },
    "39: бонусы +10 +10 пропадают");
  const after = controllerAction({
    kind: "damage", grapple: r39.grapple,
    self: { char: 40, roll: 10, size: 4 },
    other: { char: 35, roll: 50, size: 4 },
    profile: vetProfile(), tb: 3, pieces: [flak(4, ["body"])], face: 4,
  });
  assert.equal(after.selfTarget, 40, "39: после подъёма цель снова 40");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 40: толчок — min(1 + СУ, halfMove)", () => {
  const r3 = controllerAction({
    kind: "push", grapple: GRAPPLE14,
    self: { char: 40, roll: 18, size: 4 }, other: { char: 35, roll: 50, size: 4 }, halfMove: 3,
  });
  assert.equal(r3.pushMeters, 3, "40: min(1 + 3, 3) = 3 м");
  const r1 = controllerAction({
    kind: "push", grapple: GRAPPLE14,
    self: { char: 40, roll: 35, size: 4 }, other: { char: 35, roll: 40, size: 4 }, halfMove: 3,
  });
  assert.equal(r1.winnerDos, 1, "40: победа с 1 СУ");
  assert.equal(r1.pushMeters, 2, "40: 2 м");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 41: подготовка своего предмета / предмета жертвы", () => {
  assert.deepEqual(controllerAction({ kind: "ready", grapple: GRAPPLE14, item: "пистолет" }),
    { result: "ok", item: "пистолет" }, "41: своего пистолета — ok");
  assert.deepEqual(controllerAction({ kind: "ready", grapple: GRAPPLE14, victimItem: "нож", gmAllowsVictimItem: false }),
    { result: "REQUIREMENT" }, "41: нож Гвардейца без разрешения Мастера — REQUIREMENT");
});

/* ───────────── п. 4.3: действия жертвы (кейсы 42–48) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейс 42: освобождение — победа и грант extraAction", () => {
  const r = victimAction({
    kind: "escape", grapple: GRAPPLE14,
    self: { char: 35, roll: 10, size: 4 },
    other: { char: 40, roll: 50, size: 4 },
    chosen: { id: "move" },
  });
  assert.equal(r.result, "attackerWon", "42: Гвардеец 3 СУ, Ветеран провал → победа");
  assert.equal(r.winnerDos, 3);
  assert.deepEqual(r.grant, {
    kind: "extraAction", source: "grappleEscape", id: "move", type: "half", subtypes: ["move"], outsideBudget: true,
  }, "42: грант дополнительного частичного действия");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 43: дополнительное действие — move ok, атака ATTACK_LIMIT (D-072)", () => {
  const grantMove = { kind: "extraAction", source: "grappleEscape", id: "move", type: "half", subtypes: ["move"], outsideBudget: true };
  const moveTurn = validateTurn({
    actions: [{ id: "grapple", type: "full" }, { id: "move", type: "half", grant: "grappleEscape" }],
    grants: [grantMove],
  });
  assert.equal(moveTurn.ok, true, "43: move — грант outsideBudget, не FULL_PLUS_HALF");
  const grantAtk = { kind: "extraAction", source: "grappleEscape", id: "standardAttack", type: "half", subtypes: ["attack", "melee"], outsideBudget: true };
  const atkTurn = validateTurn({
    actions: [{ id: "grapple", type: "full" }, { id: "standardAttack", mode: "melee", grant: "grappleEscape" }],
    grants: [grantAtk],
  });
  assert.equal(atkTurn.ok, false, "43: «Захват» уже использовал подтип «Атака» в этом ходу");
  assert.deepEqual(atkTurn.errors, [{ code: "ATTACK_LIMIT" }], "43: D-072 — атаковать дополнительным действием нельзя");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейсы 44–44a: escape против Огрина", () => {
  const g = { controllerId: "ogr", victimId: "vet", victimProneByThrow: false };
  const r = victimAction({
    kind: "escape", grapple: g,
    self: { char: 40, roll: 5, size: 4 },
    other: { char: 52, roll: 50, size: 5, unnaturalX: 2 },
    chosen: { id: "move" },
  });
  assert.equal(r.result, "attackerWon", "44: Ветеран 4 СУ; Огрин 1 + 1 (сверхъест.) + 1 (размер) = 3");
  assert.equal(r.winnerDos, 4);
  assert.notEqual(r.grant, undefined);
  const ra = victimAction({
    kind: "escape", grapple: g,
    self: { char: 40, roll: 15, size: 4 },
    other: { char: 52, roll: 50, size: 5, unnaturalX: 2 },
    chosen: { id: "move" },
  });
  assert.equal(ra.result, "defenderWon", "44a: Ветеран 3 СУ, Огрин 3 СУ; бонус Силы 4 < 7 → победа Огрина");
  assert.equal(ra.grant, undefined, "44a: захват продолжается — гранта нет");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 44b: escape тестом «Акробатики» — RangeError", () => {
  assert.throws(() => victimAction({
    kind: "escape", grapple: GRAPPLE14, skill: "acrobatics",
    self: { char: 35, roll: 10, size: 4 }, other: { char: 40, roll: 50, size: 4 },
  }), RangeError, "44b: «Акробатика» — только slip (D-073)");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 45: ускользание — средний тест «Акробатики»", () => {
  const r = victimAction({
    kind: "slip", grapple: GRAPPLE14,
    self: { ag: 35, rank: 1, roll: 30 },
    chosen: { id: "move" },
  });
  assert.equal(r.target, 35, "45: Лов 35 + 0 (ранг 1) — не состязательный, размер не важен");
  assert.equal(r.result, "win", "45: успех → захват прекращён");
  assert.notEqual(r.grant, undefined, "45: грант дополнительного частичного действия");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 46: необученная «Акробатика» Орка; «Коренастое» контролирующему не помогает", () => {
  const orkSlip = victimAction({
    kind: "slip", grapple: { controllerId: "vet", victimId: "ork", victimProneByThrow: false },
    self: { ag: 30, rank: 0, sturdy: true, roll: 40 },
  });
  assert.equal(orkSlip.target, 30, "46: Лов 30 − 20 (необученная) + 20 («Коренастый») = 30");
  assert.equal(orkSlip.result, "fail", "46: бросок 40 — провал");
  const vetSlip = victimAction({
    kind: "slip", grapple: { controllerId: "ork", victimId: "vet", victimProneByThrow: false },
    self: { ag: 35, rank: 1, roll: 30 },
    chosen: { id: "move" },
  });
  assert.equal(vetSlip.target, 35, "46: Ветеран — без бонуса (контролирующему «Коренастое» ничего не даёт)");
  assert.equal(vetSlip.result, "win");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 47: перехват контроля — роли меняются, немедленное действие, без гранта", () => {
  const r = victimAction({
    kind: "reverse", grapple: GRAPPLE14,
    self: { char: 35, roll: 10, size: 4 },
    other: { char: 40, roll: 50, size: 4 },
    immediate: {
      kind: "throw",
      self: { char: 35, roll: 10, size: 4 },
      other: { char: 40, roll: 50, size: 4 },
    },
  });
  assert.equal(r.result, "attackerWon", "47: Гвардеец 3 СУ, Ветеран провал");
  assert.deepEqual(r.grapple, { controllerId: "guard", victimId: "vet", victimProneByThrow: true },
    "47: роли меняются; немедленный throw Гвардейца — Ветеран prone");
  assert.equal(r.grant, undefined, "47: дополнительного частичного действия нет");
  assert.equal(r.immediate.result, "attackerWon", "47: throw со своим состязательным тестом");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 48: «Борец» — тест «Атлетики» вместо Силы", () => {
  const r = victimAction({
    kind: "escape", grapple: { controllerId: "ogr", victimId: "vet", victimProneByThrow: false },
    self: { char: 40, athleteRank: 1, roll: 5, size: 4 },
    other: { char: 52, roll: 50, size: 5, unnaturalX: 2 },
    chosen: { id: "move" },
  });
  assert.equal(r.selfTarget, 40, "48: тест «Атлетики» вместо Силы (цель 40)");
  assert.equal(r.result, "attackerWon", "48: Ветеран 4 СУ против 3");
});

/* ───────────── кейсы 49–50 + ошибки данных ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейс 49: урон «Сбивания с ног» — профиль п. 1, unarmedFatigue, гнев", () => {
  const p = vetProfile();
  const kn10 = knockDownDamage({ profile: p, sb: 4, tb: 3, pieces: [], faces: [10] });
  assert.deepEqual({ raw: kn10.raw, dealtTotal: kn10.dealtTotal, fury: kn10.fury },
    { raw: 6, dealtTotal: 3, fury: true }, "49: к5 5 → raw 6; dealtTotal 3 ≥ БВ 3; гнев");
  assert.equal(unarmedFatigue(p, kn10.dealtTotal, 3), true, "49: unarmedFatigue → усталость 1 + 1 = 2");
  const kn7 = knockDownDamage({ profile: p, sb: 4, tb: 3, pieces: [], faces: [7] });
  assert.deepEqual({ raw: kn7.raw, dealtTotal: kn7.dealtTotal }, { raw: 5, dealtTotal: 2 }, "49: к5 4 → raw 5; 2 < 3");
  assert.equal(unarmedFatigue(p, kn7.dealtTotal, 3), false, "49: усталость 1");
  const knRat = knockDownDamage({ profile: p, sb: 4, tb: 2, pieces: [flak(3, ["body"])], faces: [7] });
  assert.deepEqual({ raw: knRat.raw, dealtTotal: knRat.dealtTotal }, { raw: 5, dealtTotal: 0 }, "49: max(0, 5 − 3 − 2) = 0");
  assert.equal(unarmedFatigue(p, knRat.dealtTotal, 2), false, "49: усталость 1");
  const kn10f = knockDownDamage({ profile: p, sb: 4, tb: 3, pieces: [], faces: [10], unarmedFatigue: unarmedFatigue(p, kn10.dealtTotal, 3) });
  assert.equal(kn10f.fatigue, 2, "49: fatigue = 1 + unarmedFatigue = 2");
  const kn7f = knockDownDamage({ profile: p, sb: 4, tb: 3, pieces: [], faces: [7], unarmedFatigue: unarmedFatigue(p, kn7.dealtTotal, 3) });
  assert.equal(kn7f.fatigue, 1, "49: fatigue = 1 + 0 = 1");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 50: оба провалились — bothFailed, эффекта нет", () => {
  const r = controllerAction({
    kind: "damage", grapple: RAT_G,
    self: { char: 40, roll: 80, size: 4 },
    other: { char: 29, roll: 80, size: 3 },
    profile: vetProfile(), tb: 2, face: 10,
  });
  assert.equal(r.result, "bothFailed", "50: решение Мастера (D-025), до решения эффекта нет");
  assert.equal(r.hit, undefined);
});

test("OW-COMBAT-UNARMED-GRAPPLE ошибки данных (п. 4.0, п. 4.1, п. 0, п. 3)", () => {
  assert.throws(() => grappleAttempt(grappleCtx({ attack: { id: "calledShot", grapple: true } })), RangeError,
    "grapple у действия, отличного от standardAttack/charge");
  assert.throws(() => grappleAttempt(grappleCtx({ attack: { id: "standardAttack" } })), RangeError,
    "нет флага grapple: true на атаке");
  assert.throws(() => grappleAttempt(grappleCtx({ attack: { id: "standardAttack", grapple: true, calledShot: true } })), RangeError,
    "вместе с calledShot");
  assert.throws(() => grappleAttempt(grappleCtx({ attack: { id: "standardAttack", grapple: true, takedown: true } })), RangeError,
    "вместе с takedown");
  assert.throws(() => grappleAttempt(grappleCtx({ attack: { id: "standardAttack", grapple: true, stun: true } })), RangeError,
    "вместе с оглушением");
  assert.deepEqual(grappleAttempt(grappleCtx({ alreadyGrappled: true })), { result: "ALREADY_GRAPPLED" },
    "цель или атакующий уже в захвате");
  assert.deepEqual(grappleAttempt(grappleCtx({ engaged: false })), { result: "NOT_ENGAGED" },
    "атакующий не вовлечён (право — canMeleeTarget вызывающего)");
  assert.throws(() => controllerAction({ kind: "shove", grapple: RAT_G }), RangeError,
    "действие контролирующего вне damage|throw|push|ready|lift|use");
  assert.throws(() => controllerAction({ kind: "damage", self: { char: 40, roll: 10, size: 4 }, other: { char: 29, roll: 10, size: 3 } }), RangeError,
    "действие «Захват» вне захвата");
  assert.throws(() => victimAction({ kind: "attack", grapple: RAT_G }), RangeError,
    "действие жертвы вне escape|slip|reverse");
  assert.throws(() => controllerAction({
    kind: "throw", grapple: RAT_G,
    self: { char: 40, roll: 10, size: 11 }, other: { char: 29, roll: 10, size: 3 },
  }), RangeError, "size вне 1…10");
  assert.throws(() => unarmedFatigue(vetProfile(), -1, 2), RangeError, "dealtTotal — целое ≥ 0");
  assert.throws(() => unarmedFatigue(vetProfile(), 3, -1), RangeError, "targetTB — целое ≥ 0");
  assert.throws(() => unarmedFatigue({}, 1, 1), RangeError, "profile.unarmedRules — boolean");
  assert.throws(() => resolveVsComrade({ success: true, dos: 0, roll: 10 }), RangeError,
    "успех требует dos ≥ 1");
  assert.throws(() => resolveVsComrade({ success: "yes", dos: 2, roll: 10 }), RangeError,
    "a.success — boolean");
  assert.deepEqual(resolveVsComrade({ success: true, dos: 3, bonus: 3, roll: 15 }),
    { winner: "a", outcome: "win", dos: 3 }, "resolveVsComrade: победа — ступени победителя");
  assert.deepEqual(resolveVsComrade({ success: false, dos: 0, bonus: 3, roll: 50 }),
    { winner: null, outcome: "bothFailed" }, "resolveVsComrade: провал — bothFailed, ничьей не бывает");
});

/* ───────────── сценарии T-002 №4 (C-034): external сторон теста захвата (п. 0) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE #50a (T-002): escape усталой жертвы — self.external −10 → цель 25, 2 СУ; контролирующий 60, 1 СУ; захват прекращён, грант", () => {
  const g = { controllerId: "vet", victimId: "guard", victimProneByThrow: false };
  const escaped = victimAction({ kind: "escape", grapple: g,
    self: { char: 35, roll: 12, size: 4, external: -10 }, // гвардеец — жертва, усталость 2 (−10)
    other: { char: 60, roll: 55, size: 4, external: 0 }, chosen: { id: "move" } });
  assert.deepEqual([escaped.selfTarget, escaped.otherTarget], [25, 60], "50a: цель жертвы 35 − 10 = 25, контролирующего 60");
  assert.deepEqual([escaped.result, escaped.winnerDos, escaped.ended], ["attackerWon", 2, "escaped"], "50a: 2 СУ против 1 СУ — жертва освободилась");
  assert.deepEqual(escaped.grant, { kind: "extraAction", source: "grappleEscape", id: "move", type: "half", subtypes: ["move"], outsideBudget: true }, "50a: грант частичного действия");
});

test("OW-COMBAT-UNARMED-GRAPPLE T-002: external — по умолчанию 0, в обеих сторонах controllerAction и slip; нецелое — RangeError; предел ±60 (D-016)", () => {
  const g = { controllerId: "vet", victimId: "guard", victimProneByThrow: false };
  const noExt = victimAction({ kind: "escape", grapple: g,
    self: { char: 35, roll: 12, size: 4 }, other: { char: 60, roll: 55, size: 4 }, chosen: { id: "move" } });
  assert.deepEqual([noExt.selfTarget, noExt.otherTarget], [35, 60], "external по умолчанию 0 — цели чистые");
  const ctrl = controllerAction({ kind: "throw", grapple: g,
    self: { char: 60, roll: 20, size: 4, external: 10 }, other: { char: 35, roll: 45, size: 4, external: -20 } });
  assert.deepEqual([ctrl.selfTarget, ctrl.otherTarget], [70, 15], "controllerAction: external обеих сторон — в том числе сопротивление жертвы");
  const slip = victimAction({ kind: "slip", grapple: g,
    self: { ag: 35, rank: 1, roll: 8, external: -10 }, chosen: { id: "move" } });
  assert.deepEqual([slip.target, slip.result, slip.ended], [25, "win", "escaped"], "slip: self.external −10 → цель 25, успех");
  assert.throws(() => victimAction({ kind: "escape", grapple: g,
    self: { char: 35, roll: 12, size: 4, external: -10.5 }, other: { char: 60, roll: 55, size: 4 } }), RangeError, "нецелое self.external — RangeError");
  assert.throws(() => controllerAction({ kind: "damage", grapple: g,
    self: { char: 60, roll: 20, size: 4 }, other: { char: 35, roll: 45, size: 4, external: "устал" } }), RangeError, "other.external не число — RangeError");
  assert.throws(() => victimAction({ kind: "slip", grapple: g, self: { ag: 35, rank: 0, roll: 8, external: 1.5 } }), RangeError, "slip: нецелое external — RangeError");
  const capped = victimAction({ kind: "escape", grapple: g,
    self: { char: 35, roll: 50, size: 4, external: -70 }, other: { char: 60, roll: 55, size: 4 }, chosen: { id: "move" } });
  assert.deepEqual(capped.selfTarget, -25, "предел ±60 (D-016): сумма −70 → −60, цель 35 − 60 = −25");
});

/* ───────────── п. 1/п. 4.2: «Светоносный удар» (D-132 «е», B-043, кейсы 51–52) ───────────── */

test("OW-COMBAT-UNARMED-GRAPPLE кейс 51 (п. 1, 2, D-132 «е»): «Светоносный удар» — профиль-замена, без −20, урон 1к10+БСВ Э «Шоковое», тест Вын владельца", () => {
  const p = unarmedProfile({ luminen: true, wpb: 4 });
  assert.deepEqual([p.kind, p.dice, p.flat, p.bonus, p.bonusSource, p.type, p.pen, p.unarmedRules, p.features.shocking],
    ["luminen", { count: 1, sides: 10 }, 0, 4, "wpb", "energy", 0, false, true], "51: профиль 1к10 + БСВ, Э, ББ 0, «Шоковое», не безоружный");
  // атака ББ без оружия по гвардейцу с ножом: штрафа −20 нет (заявлен «Светоносный удар»)
  const u = unarmedAttack({ attacker: { weapon: false, natural: false }, defender: { weapon: true, natural: false }, engaged: true, luminen: true });
  assert.deepEqual(u, { modifier: 0 }, "51: без −20");
  // цель 35 + 10 = 45 (стандартная +10, ACTIONS п. 4; external от unarmedAttack = 0)
  const mods = attackTestModifiers({ id: "standardAttack", mode: "melee", external: u.modifier });
  assert.deepEqual([35 + mods.reduce((s, m) => s + m.value, 0), mods.some((m) => m.value === -20)], [45, false], "51: цель 45 (без −20)");
  // урон к10 = 6 → raw 10 энергетический; «Шоковое» — по QUALITY-ONHIT п. 7 (порог received ≥ 1)
  const raw = rawDamage({ dice: [6], flat: p.flat, addSb: true, sb: p.bonus });
  assert.deepEqual([raw.raw, p.type], [10, "energy"], "51: raw 10");
  const shock = shockingHit({ hit: true, received: 1, t: 35, roll: 50 });
  assert.deepEqual([shock.applied, shock.test.target], [true, testTarget(35, [0]).target], "51: «Шоковое» — средний (+0) тест Вын");
  // тест Вын владельца провален → +1 усталость владельцу (OW-COMBAT-FATIGUE); выход из конвейера
  const g = { controllerId: "a", victimId: "b" };
  const atk = controllerAction({ kind: "damage", grapple: g, self: { char: 40, roll: 12, size: 4 }, other: { char: 35, roll: 60, size: 4 },
    profile: p, tb: 3, face: 6, pieces: [] });
  assert.deepEqual(atk.hit.ownerToughnessTest, { char: "t", mod: 0 }, "51: тест Вын владельца — Средний (+0)");
});

test("OW-COMBAT-UNARMED-GRAPPLE кейс 52 (п. 4.2, D-132 «е», D-133 «д»): «Светоносный удар» в захвате — урон профиля + «Борец», усталость жертвы 1", () => {
  const g = { controllerId: "a", victimId: "b" };
  const p = unarmedProfile({ luminen: true, wpb: 3 });
  const atk = controllerAction({ kind: "damage", grapple: g, self: { char: 40, roll: 21, size: 4, wrestler: true }, other: { char: 35, roll: 44, size: 4 },
    profile: p, tb: 3, face: 5, pieces: [{ ap: 4, zones: ["body"], type: "flak", quality: "common", layer: 0 }] });
  assert.deepEqual([atk.hit.raw, atk.hit.dealt, atk.hit.dealtTotal, atk.hit.type ?? p.type], [10, 3, 3, "energy"], "52: raw 10 = 5 + 3 + 2 «Борца», dealt 3");
  assert.deepEqual(atk.hit.fatigue, 1, "52: безусловная усталость жертвы 1, второй нет");
  assert.deepEqual(atk.hit.ownerToughnessTest, { char: "t", mod: 0 }, "52: тест Вын владельца — отдельно");
  // без «Борца» тот же удар: raw 8
  const noWrestler = controllerAction({ kind: "damage", grapple: g, self: { char: 40, roll: 21, size: 4 }, other: { char: 35, roll: 44, size: 4 },
    profile: p, tb: 3, face: 5, pieces: [] });
  assert.deepEqual(noWrestler.hit.raw, 8, "52: без «Борца» — 5 + 3");
});

// B-064 C-068 (критерии Q-263): верхние записи и вложенные записи — null/декорированный массив — RangeError
test("OW-COMBAT-UNARMED-GRAPPLE B-064/C-068: верхние записи, стороны, naturalProfile, pieces — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { engaged: true }), "ctx", 7]) {
    assert.throws(() => unarmedAttack(bad), RangeError, `unarmedAttack ${String(typeof bad)} — RangeError`);
    assert.throws(() => grappleAttempt(bad), RangeError, `grappleAttempt ${String(typeof bad)} — RangeError`);
    assert.throws(() => controllerAction(bad), RangeError, `controllerAction ${String(typeof bad)} — RangeError`);
    assert.throws(() => victimAction(bad), RangeError, `victimAction ${String(typeof bad)} — RangeError`);
    assert.throws(() => unarmedProfile(bad), RangeError, `unarmedProfile ${String(typeof bad)} — RangeError`);
    assert.throws(() => unarmedHitEffects(bad), RangeError, `unarmedHitEffects ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => unarmedAttack({ engaged: true, attacker: null, defender: { weapon: true } }), RangeError, "attacker null — RangeError");
  assert.throws(() => unarmedAttack({ engaged: true, attacker: {}, defender: [] }), RangeError, "defender-массив — RangeError");
  assert.throws(() => unarmedProfile({ naturalWeapon: true, naturalProfile: null }), RangeError, "naturalProfile null — RangeError");
  assert.throws(() => unarmedProfile({ naturalWeapon: true, naturalProfile: Object.assign([], { sides: 10, flat: 0 }) }), RangeError, "naturalProfile-массив — RangeError");
  assert.throws(() => grappleAttempt({ engaged: true, ws: 30, roll: 50, attack: null }), (e) => e instanceof RangeError && e.message.includes("ctx.attack должен быть"), "attack null — RangeError формы (мутация «вернуть ?? {}» даёт другой отказ — падает)");
  assert.throws(() => unarmedFatigue(null, 3, 4), RangeError, "unarmedFatigue profile null — RangeError");
  assert.throws(() => grappleState({}, null), RangeError, "grappleState flags null — RangeError");
  assert.throws(() => attackModifierAgainstGrappled({ controllerId: "A", victimId: "B" }, "B", null), RangeError, "opts null — RangeError");
  assert.throws(() => validateGrappleTurn(null, "controller"), RangeError, "validateGrappleTurn turn null — RangeError");
  assert.throws(() => controllerAction({ self: null, grapple: {} }), RangeError, "controllerAction self null — RangeError");
  // Q-272 R6 (C-084): other обязателен в escape/reverse (как resolveVsComrade); раньше — TypeError на .size
  assert.throws(() => victimAction({ kind: "escape", grapple: { controllerId: "C", victimId: "V" }, self: { char: 35, roll: 15, size: 4 } }), (e) => e instanceof RangeError && e.message.includes("other"), "escape без other — RangeError (Q-272 R6)");
  assert.throws(() => victimAction({ kind: "reverse", grapple: { controllerId: "C", victimId: "V" }, self: { char: 35, roll: 15, size: 4 }, other: null }), (e) => e instanceof RangeError && e.message.includes("other"), "reverse other: null — RangeError (Q-272 R6)");
  assert.equal(unarmedAttack({ engaged: true, attacker: { weapon: true }, defender: {} }).modifier, 0, "корректный вход — прежнее поведение");
});

/* ───────────── C-077: Q-269 R4 — флаги grappleState — boolean при заданном ───────────── */

test("Q-269 R4 (C-077): grappleState flags не-boolean — RangeError, не truthy-обработка", () => {
  const g = { controllerId: "C", victimId: "V" };
  assert.throws(() => grappleState(g, { released: "yes" }), RangeError, "released 'yes' — RangeError (R4)");
  assert.throws(() => grappleState(g, { victimComrade: null }), RangeError, "victimComrade null — RangeError");
  assert.equal(grappleState(g).ended, null, "без флагов — прежнее поведение");
  assert.equal(grappleState(g, { released: true }).ended, "released", "true — прежнее поведение");
});
