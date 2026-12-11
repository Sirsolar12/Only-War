/**
 * Тест-кейсы карточки OW-COMBAT-CREATURE-TRAITS (пп. 0–7, кейсы 1–31). Ожидания — дословно из
 * таблицы «Тест-кейсы» карточки (не подгонять под код). Стыки — живыми импортами существующих
 * модулей: серия и переключение фазы — ACTIONS (validateTurn, aimAfter, attackTestModifiers),
 * значения штрафов — TWO-WEAPON п. 2 (перекрёстная проверка), бонус уходит в тест умения — SKILLS,
 * маршрут получателя попадания — DOUBLES-COMRADE и QUALITY-AREA (ревью Q-215 B1: harmAdmission —
 * для фактического получателя), сумма модификаторов — DICE (OW-CORE-DIFFICULTY).
 * @rule OW-COMBAT-CREATURE-TRAITS
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  multiArmAttacks, multiArmGrant, multiArmModifiers, seriesTargetCheck, traitSkillModifiers,
  phaseShiftGrant, harmAdmission, isIncorporeal, autostabilized,
} from "../../system/module/data/creature-traits.mjs";
import { validateTurn, attackTestModifiers, aimAfter, canUseAction } from "../../system/module/data/actions.mjs";
import { twoWeaponGrant, twoWeaponModifiers } from "../../system/module/data/two-weapon.mjs";
import { skillTestTarget } from "../../system/module/data/skills.mjs";
import { resolveDouble, applyComradeHit, blastComrades } from "../../system/module/data/doubles-comrade.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

const turn = (actions, o = {}) => validateTurn({ actions, ...o });
const codes = (r) => r.errors.map((e) => e.code);
const ok = (r, msg) => assert.deepEqual(codes(r), [], msg);
const has = (r, code, msg) => assert.ok(codes(r).includes(code), `${msg}: ждали ${code}, есть ${codes(r).join(",") || "—"}`);
const vals = (mods) => mods.map((m) => m.value); // testTarget и skillTestTarget принимают числа

/* ───────────── фикстуры существ (профили-источники карточки) ───────────── */

const BLADE = (id, balanced = false) => ({ id, mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced } });
const UNARMED = (armId) => ({ id: `unarmed:${armId}`, mode: "melee", unarmed: true, oneHanded: true, weaponClass: null, traits: { balanced: false } });

// Гротеск (ББ 46): «Многорукое (4)» по варианту Мастера, четыре вживлённых клинка B1–B4
const grotesque = (talents = {}, bal = {}, extra = {}) => ({
  traits: { multipleArms: 4 },
  talents,
  arms: { L: BLADE("B1", bal.B1 === true), R: BLADE("B2", bal.B2 === true), L2: BLADE("B3", bal.B3 === true), R2: BLADE("B4", bal.B4 === true) },
  dominantArm: "R",
  ...extra,
});
// Калека (ББ 43): два отравленных клинка K1, K2 в L, R, руки L2, R2 пусты
const cripple = (talents = {}, l2 = null) => ({
  traits: { multipleArms: 4 },
  talents,
  arms: { L: BLADE("K1"), R: BLADE("K2"), L2: l2, R2: null },
  dominantArm: "L",
});
// Кхимера: «Многорукое (4)», «Природное оружие» — пустые руки подаются синтетическими `unarmed:*` (D-127 «м»)
const chimera = (talents = {}, extraTraits = {}, phased = false) => ({
  traits: { multipleArms: 4, naturalWeapon: true, ...extraTraits },
  talents,
  arms: { L: UNARMED("L"), R: UNARMED("R"), L2: UNARMED("L2"), R2: UNARMED("R2") },
  phased,
});
const MUTANT = { traits: { multipleArms: 3 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("N1"), R: BLADE("N2"), T: BLADE("N3") } };

const GUARD = { traits: {} }; // материальный гвардеец
const BROTHER = { traits: { incorporeal: true, harmsMaterial: true } }; // брат по оружию (D-138 «г»)
const SHOOTER = { traits: {} }; // обычный материальный стрелок

/* ───────────── п. 1: число атак (кейс 1) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейс 1 (п. 1, D-138 «а»): 1 + ⌊Х/2⌋", () => {
  assert.deepEqual([multiArmAttacks(2), multiArmAttacks(3), multiArmAttacks(4), multiArmAttacks(6)], [2, 2, 3, 4], "1: Х=2→2 (Х=3 — третья рука лишней атаки не даёт), Х=4→3, Х=6→4 [Ц2]");
  assert.throws(() => multiArmAttacks(1), RangeError, "1: Х < 2 — RangeError");
  assert.throws(() => multiArmAttacks(2.5), RangeError, "1: Х не целое — RangeError");
});

/* ───────────── п. 2: грант серии (кейсы 2–8) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейсы 2–3 (п. 2, D-138 «б»): Гротеск — без «Парного оружия» одна атака, с талантом — серия [Ц2][Ц10][Ц11]", () => {
  assert.deepEqual(multiArmGrant(grotesque()), { grant: null, reason: "NO_TALENT" }, "2: профильные таланты без «Парного оружия» — одна атака");
  assert.deepEqual(multiArmGrant(grotesque({ twoWeaponMelee: true })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["B1", "B2", "B3", "B4"], attacks: 3, source: "multipleArms" }, reason: null,
  }, "3: серия — 1 + ⌊4/2⌋ = 3 атаки, каждый клинок в своей руке (допущение 1)");
});

test("OW-COMBAT-CREATURE-TRAITS кейсы 4–5 (п. 2, допущение 1): Калека — k = 2 ограничивает, дистанционное в серию не входит", () => {
  assert.deepEqual(multiArmGrant(cripple()), { grant: null, reason: "NO_TALENT" }, "4: без таланта — одна атака");
  assert.deepEqual(multiArmGrant(cripple({ twoWeaponMelee: true })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["K1", "K2"], attacks: 2, source: "multipleArms" }, reason: null,
  }, "4: k = 2 ограничивает — пустые руки (null) в серию не входят, природного оружия нет");
  assert.deepEqual(multiArmGrant(cripple({ twoWeaponMelee: true }, { id: "Liquefier", mode: "ranged", oneHanded: false, weaponClass: "basic", traits: { balanced: false } })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["K1", "K2"], attacks: 2, source: "multipleArms" }, reason: null,
  }, "5: разжижитель (основное, не одноручное) в серию не входит — тот же грант");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 6 (п. 2, [Ц12][Ц13], D-127 «м»): Кхимера — руки как оружие", () => {
  assert.deepEqual(multiArmGrant(chimera()), { grant: null, reason: "NO_TALENT" }, "6: без «Парного оружия» — одна атака");
  assert.deepEqual(multiArmGrant(chimera({ twoWeaponMelee: true })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["unarmed:L", "unarmed:R", "unarmed:L2", "unarmed:R2"], attacks: 3, source: "multipleArms" }, reason: null,
  }, "6: четыре синтетических unarmed:* — три атаки");
});

test("OW-COMBAT-CREATURE-TRAITS кейсы 7–8 (п. 1–2, [Ц8]): «Третья рука» — две атаки; ошибки данных", () => {
  assert.deepEqual(multiArmGrant(MUTANT), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["N1", "N2", "N3"], attacks: 2, source: "multipleArms" }, reason: null,
  }, "7: Х = 3 — две атаки любыми двумя ножами");
  assert.throws(() => multiArmGrant({ traits: { multipleArms: 4 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("B1"), R: BLADE("B2"), L2: BLADE("B3") } }),
    RangeError, "8: ключей arms 3 при Х = 4 — RangeError");
  assert.throws(() => multiArmGrant({ traits: {}, talents: { twoWeaponMelee: true }, arms: { L: BLADE("B1"), R: BLADE("B2") } }),
    RangeError, "8: multiArmGrant у существа без «Многорукого» — RangeError");
});

/* ───────────── п. 3: модификаторы рук (кейсы 9–12) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейс 9 (п. 3, D-138 «б»): серия Гротеска — −20 рабочей, −40 прочим", () => {
  const g = grotesque({ twoWeaponMelee: true });
  const group = ["B1", "B2", "B3"];
  const atk = attackTestModifiers({ id: "standardAttack", mode: "melee" }); // ACTIONS п. 4: +10
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B2", group }), [{ source: "twoWeapon", value: -20 }], "9: B2 в рабочей R — штраф пары −20");
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B1", group }), [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }], "9: B1, B3 — плюс нерабочая рука −20");
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B3", group }), [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }]);
  assert.equal(testTarget(46, [...vals(atk), ...vals(multiArmModifiers({ creature: g, item: "B2", group }))]).target, 36, "9: B2: 46 + 10 − 20 = 36");
  assert.equal(testTarget(46, [...vals(atk), ...vals(multiArmModifiers({ creature: g, item: "B1", group }))]).target, 16, "9: B1, B3: 46 + 10 − 20 − 20 = 16");
  assert.equal(testTarget(46, [...vals(atk), ...vals(multiArmModifiers({ creature: g, item: "B3", group }))]).target, 16);
});

test("OW-COMBAT-CREATURE-TRAITS кейс 10 (п. 3, допущение 2, D-079 «г»): «Амбидекстрия», «Танец с саблями»; стык TWO-WEAPON п. 2", () => {
  const group = ["B1", "B2", "B3"];
  const ambi = grotesque({ twoWeaponMelee: true, ambidextrous: true });
  for (const item of ["B1", "B2", "B3"]) {
    assert.deepEqual(multiArmModifiers({ creature: ambi, item, group }), [{ source: "twoWeapon", value: -10 }], `10: «Амбидекстрия» ${item} — −10, нерабочая не штрафуется`);
    assert.equal(testTarget(46, [10, ...vals(multiArmModifiers({ creature: ambi, item, group }))]).target, 46, `10: ${item} → 46`);
  }
  const dance = grotesque({ twoWeaponMelee: true, bladeDancer: true }, { B1: true, B2: true, B3: true });
  assert.deepEqual(multiArmModifiers({ creature: dance, item: "B2", group }), [{ source: "twoWeapon", value: -10 }], "10: «Танец», все сбалансированы — B2 46");
  assert.deepEqual(multiArmModifiers({ creature: dance, item: "B1", group }), [{ source: "twoWeapon", value: -10 }, { source: "offHand", value: -20 }], "10: B1 — −10 и −20");
  assert.equal(testTarget(46, [10, ...vals(multiArmModifiers({ creature: dance, item: "B1", group }))]).target, 26, "10: B1, B3 → 26");
  const both = grotesque({ twoWeaponMelee: true, bladeDancer: true, ambidextrous: true }, { B1: true, B2: true, B3: true });
  for (const item of ["B1", "B2", "B3"]) {
    assert.deepEqual(multiArmModifiers({ creature: both, item, group }), [], "10: «Танец» + «Амбидекстрия» — нулевые не входят, все 56");
    assert.equal(testTarget(46, [10, ...vals(multiArmModifiers({ creature: both, item, group }))]).target, 56, `10: ${item} → 56`);
  }
  const unbal = grotesque({ twoWeaponMelee: true, bladeDancer: true }, { B1: true, B2: true });
  assert.deepEqual(multiArmModifiers({ creature: unbal, item: "B2", group }), [{ source: "twoWeapon", value: -20 }], "10: B3 не сбалансирован — снижения нет, B2 36");
  assert.deepEqual(multiArmModifiers({ creature: unbal, item: "B3", group }), [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }]);
  assert.equal(testTarget(46, [10, ...vals(multiArmModifiers({ creature: unbal, item: "B3", group }))]).target, 16, "10: B1 и B3 → 16");
  // стык: значения — как OW-COMBAT-TWO-WEAPON п. 2 (та же пара талантов и предметов — тот же список)
  const wielder = { dominantHand: "left", talents: { twoWeaponMelee: true, bladeDancer: true } };
  const hands = { left: BLADE("B1", true), right: BLADE("B2", true) };
  assert.deepEqual(twoWeaponGrant(wielder, hands).grant, { kind: "twoWeapon", modes: ["melee"], items: ["B1", "B2"], source: "twoWeaponWielder" }, "10: грант пары TWO-WEAPON п. 1");
  assert.deepEqual(
    multiArmModifiers({ creature: { ...grotesque({ twoWeaponMelee: true, bladeDancer: true }, { B1: true, B2: true }), dominantArm: "L" }, item: "B1", group: ["B1", "B2"] }),
    twoWeaponModifiers({ wielder, hands, item: "B1", pair: true }),
    "10: серия-пара двух рук — те же модификаторы, что у TWO-WEAPON п. 2",
  );
});

test("OW-COMBAT-CREATURE-TRAITS кейс 11 (п. 3, [Ц3]): одиночная атака — offHand вне рабочей руки", () => {
  const g = grotesque({ twoWeaponMelee: true });
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B3", group: null }), [{ source: "offHand", value: -20 }], "11: B3 в L2 без «Амбидекстрии» — −20");
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B2", group: null }), [], "11: B2 в рабочей R — без модификаторов");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 12 (п. 3, «Ошибки данных»): рука, предмет, группа", () => {
  const noDom = { traits: { multipleArms: 4 }, talents: {}, arms: { L: BLADE("B1"), R: BLADE("B2"), L2: BLADE("B3"), R2: BLADE("B4") } };
  assert.throws(() => multiArmModifiers({ creature: noDom, item: "B2", group: ["B1", "B2"] }), RangeError, "12: без dominantArm и без «Амбидекстрии» — RangeError");
  assert.throws(() => multiArmModifiers({ creature: grotesque({ twoWeaponMelee: true }), item: "B9", group: ["B1", "B9"] }), RangeError, "12: item не в arms — RangeError");
  assert.throws(() => multiArmModifiers({ creature: grotesque({ twoWeaponMelee: true }), item: "B1", group: ["B1"] }), RangeError, "12: group короче 2 — RangeError");
});

/* ───────────── ACTIONS п. 3a: серия в ходу (кейсы 13–16) ───────────── */

const GRANT3 = { kind: "twoWeapon", modes: ["melee"], items: ["B1", "B2", "B3", "B4"], attacks: 3, source: "multipleArms" };
const SA = (item, extra = {}) => ({ id: "standardAttack", mode: "melee", item, ...extra });
const OFF = (item, extra = {}) => ({ id: "standardAttack", item, offhand: true, ...extra });

test("OW-COMBAT-CREATURE-TRAITS кейсы 13, 15 (п. 2; ACTIONS п. 3a): серия — одно частичное действие; ошибки гранта", () => {
  ok(turn([SA("B1"), OFF("B2"), { id: "swift", item: "B3", offhand: true }, { id: "move", type: "half" }], { grants: [GRANT3] }),
    "13: ok — серия из 3 атак одно частичное действие и одна атака, затем move (ACTIONS п. 3a)");
  assert.throws(() => turn([SA("B1")], { grants: [{ ...GRANT3, attacks: 5 }] }), RangeError, "15: attacks 5 > |items| 4 — RangeError");
  assert.throws(() => turn([SA("B1")], { grants: [{ ...GRANT3, attacks: 1 }] }), RangeError, "15: attacks 1 < 2 — RangeError");
  assert.throws(() => turn([SA("B1")], { grants: [GRANT3, { kind: "twoWeapon", modes: ["melee"], items: ["P1", "P2"], source: "twoWeaponWielder" }] }),
    RangeError, "15: два гранта twoWeapon в одном ходу — RangeError (выбор — контроллер хода)");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 14 (п. 2; ACTIONS п. 3a, п. 4): нарушения серии", () => {
  has(turn([SA("B1"), OFF("B2"), { id: "swift", item: "B3", offhand: true }, OFF("B4")], { grants: [GRANT3] }),
    "TWO_WEAPON", "14: четвёртая атака offhand подряд — больше N − 1 = 2");
  has(turn([SA("B1"), OFF("B1")], { grants: [GRANT3] }), "TWO_WEAPON", "14: offhand повтором B1 — item в серии различны");
  has(turn([SA("B1"), OFF("B9")], { grants: [GRANT3] }), "TWO_WEAPON", "14: offhand предметом не из items");
  has(turn([SA("B1"), OFF("B2", { mode: "ranged" })], { grants: [GRANT3] }), "TWO_WEAPON", "14: offhand с mode ranged — серия только melee");
  const r = turn([SA("B1"), OFF("B2"), { id: "swift", item: "B3", offhand: true }, SA("B4")], { grants: [GRANT3] });
  has(r, "ATTACK_LIMIT", "14: после серии ещё standardAttack — серия одна атака в лимите п. 4");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 16 (п. 2, D-079 «е»): прицел перед серией — каждой атаке (протокол aimAfter п. 4.2)", () => {
  const applied = aimAfter({ aim: 10 }, { kind: "action", attack: true, pair: true, id: "standardAttack" }); // серия — одно событие пары
  assert.equal(applied.aimApplied, 10, "16: прицел прошлого хода применён к серии одним событием");
  assert.equal(applied.aim, null, "16: прицел сбрасывается после события");
  const ambi = grotesque({ twoWeaponMelee: true, ambidextrous: true });
  for (const item of ["B1", "B2", "B3"]) {
    const mods = [...attackTestModifiers({ id: "standardAttack", mode: "melee", aim: applied.aimApplied }), ...multiArmModifiers({ creature: ambi, item, group: ["B1", "B2", "B3"] })];
    assert.equal(testTarget(46, vals(mods)).target, 56, "16: 46 + 10 (прицел) + 10 (атака) − 10 («Амбидекстрия») = 56 каждой из трёх атак");
  }
});

/* ───────────── п. 4: цели серии (кейс 17) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейс 17 (п. 4, [Ц6]): цели вовлечены, могут повторяться", () => {
  assert.deepEqual(seriesTargetCheck([
    { item: "B1", target: "E1", engagedWithTarget: true },
    { item: "B2", target: "E2", engagedWithTarget: true },
    { item: "B3", target: "E1", engagedWithTarget: true },
  ]), { result: "ok" }, "17: E1, E2, E1 — все вовлечены с существом, цели разные и повторяются");
  assert.deepEqual(seriesTargetCheck([
    { item: "B1", target: "E1", engagedWithTarget: true },
    { item: "B2", target: "E3", engagedWithTarget: false },
  ]), { result: "TWO_WEAPON_TARGET" }, "17: E3 не вовлечён — TWO_WEAPON_TARGET");
});

/* ───────────── п. 5: бонусы к умениям (кейс 18) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейс 18 (п. 5, [Ц1][Ц15][Ц19], допущение 4): «Атлетика» и «Скрытность»; стык SKILLS", () => {
  const multi = { traits: { multipleArms: 3 } };
  const incorp = { traits: { incorporeal: true } };
  const phasedOff = { traits: { phase: true }, phased: false };
  const phasedOn = { traits: { phase: true }, phased: true };
  assert.deepEqual(traitSkillModifiers({ creature: multi, skill: "athletics" }), [{ source: "multipleArms", value: 10 }], "18: многорукое — «Атлетика» +10 (и плавание, и лазание) [Ц1]");
  assert.deepEqual(traitSkillModifiers({ creature: incorp, skill: "stealth" }), [{ source: "incorporeal", value: 30 }], "18: бестелесное — «Скрытность» +30 [Ц15][Ц19]");
  assert.deepEqual(traitSkillModifiers({ creature: phasedOff, skill: "stealth" }), [], "18: фазовое, phased: false — без бонуса");
  assert.deepEqual(traitSkillModifiers({ creature: phasedOn, skill: "stealth" }), [{ source: "incorporeal", value: 30 }], "18: фазовое в бесплотном состоянии — +30");
  assert.deepEqual(traitSkillModifiers({ creature: { traits: { incorporeal: true, phase: true }, phased: true }, skill: "stealth" }), [{ source: "incorporeal", value: 30 }], "18: бестелесное с «Фазовым» — один бонус +30 (допущение 4)");
  assert.equal(skillTestTarget(40, 1, vals(traitSkillModifiers({ creature: multi, skill: "athletics" }))).target, 50, "18: бонус — во внешний тест умения (SKILLS): 40 + 0 (ранг 1) + 10");
  assert.deepEqual(isIncorporeal(phasedOn), true, "п. 0: фазовое в бесплотном состоянии бесплотно");
  assert.deepEqual(isIncorporeal(phasedOff), false, "п. 0: фазовое без переключения — материально");
});

/* ───────────── п. 6: переключение фазы (кейс 19) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейс 19 (п. 6, [Ц18], допущение 5): phaseShift — грант half/misc; стык ACTIONS", () => {
  const grant = phaseShiftGrant(chimera({}, { phase: true }));
  assert.deepEqual(grant, { kind: "extraAction", id: "phaseShift", type: "half", subtypes: ["misc"], source: "phase" }, "19: грант переключения фазы");
  ok(turn([{ id: "phaseShift", grant: "phase" }, { id: "standardAttack", mode: "melee" }], { grants: [grant] }),
    "19: ok — переключение (half, misc) + стандартная атака; после действия владелец ставит phased: true (допущение 10)");
  assert.throws(() => turn([{ id: "phaseShift", grant: "phase" }, { id: "phaseShift", grant: "phase" }], { grants: [grant] }),
    RangeError, "19: phaseShift дважды — повторная ссылка на грант (два переключения вернули бы исходное состояние)");
  assert.deepEqual(phaseShiftGrant({ traits: { multipleArms: 2 } }), null, "19: существо без «Фазового» — null");
});

/* ───────────── п. 7: допуск урона (кейсы 20–29) ───────────── */

const ADMIT = { admitted: true, reason: null };
const NO_TARGET = { admitted: false, reason: "INCORPOREAL_TARGET" };
const NO_ATTACKER = { admitted: false, reason: "INCORPOREAL_ATTACKER" };
const PLAIN = { psychic: false, force: false };

test("OW-COMBAT-CREATURE-TRAITS кейс 20 (п. 7, [Ц16][Ц23], D-138 «г»): выстрел по брату — недопуск, конвейер не вызывается", () => {
  assert.deepEqual(harmAdmission({ attacker: GUARD, target: BROTHER, source: PLAIN }), NO_TARGET, "20: гвардеец с лазганом по брату по оружию — INCORPOREAL_TARGET");
  // недопущенное попадание: ни HIT-LOCATION, ни ARMOUR п. 0, ни состояние товарища, ни праведный гнев,
  // ни крит, ни эффекты при попадании, ни воспламенение не вызываются; сама атака совершена
  // (действие и боеприпасы потрачены) — вызывающая сторона проверяет admitted до конвейера
});

test("OW-COMBAT-CREATURE-TRAITS кейсы 21–22 (п. 7, [Ц16][Ц17][Ц20]): демон и фазовая Кхимера", () => {
  const daemon = { traits: { daemonic: true } }; // п. 0 (B6): «Демоническое (Х)» → bool у вызывающей стороны
  assert.deepEqual(harmAdmission({ attacker: daemon, target: BROTHER, source: PLAIN }), ADMIT, "21: демон («Демоническое (Х)») когтями по брату — допуск");
  const phasedChimera = chimera({}, { phase: true }, true);
  assert.deepEqual(harmAdmission({ attacker: phasedChimera, target: BROTHER, source: PLAIN }), ADMIT, "21: Кхимера в бесплотном состоянии по брату — допуск (оба бесплотны)");
  assert.deepEqual(harmAdmission({ attacker: phasedChimera, target: GUARD, source: PLAIN }), NO_ATTACKER, "22: бесплотная Кхимера по гвардейцу — INCORPOREAL_ATTACKER");
  assert.deepEqual(harmAdmission({ attacker: chimera({}, { phase: true }, false), target: GUARD, source: PLAIN }), ADMIT, "22: материальная Кхимера по гвардейцу — допуск");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 23 (п. 7, [Ц20][Ц21][Ц22], D-138 «в»): по бесплотной Кхимере — только список книги", () => {
  const chim = chimera({}, { phase: true }, true);
  assert.deepEqual(harmAdmission({ attacker: { traits: { psyker: true } }, target: chim, source: { psychic: false, force: true } }), ADMIT, "23: псайкер психосиловым мечом (force) — допуск");
  assert.deepEqual(harmAdmission({ attacker: { traits: {} }, target: chim, source: { psychic: false, force: true } }), NO_TARGET, "23: не-псайкер тем же мечом — в его руках оно обычное [Ц21]");
  assert.deepEqual(harmAdmission({ attacker: { traits: {} }, target: chim, source: { psychic: true, force: false } }), ADMIT, "23: урон психосилы — допуск");
  assert.deepEqual(harmAdmission({ attacker: GUARD, target: chim, source: PLAIN }), NO_TARGET, "23: освящённый болтер — освящённость допуска не даёт [Ц22]");
  assert.deepEqual(harmAdmission({ attacker: { traits: {} }, target: chim, source: PLAIN }), NO_TARGET, "23: существо только с «Варп-оружием» — не в списке книги");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 24 (п. 7, [Ц17][Ц25][Ц26], D-138 «г»): брат по оружию ранит материальных", () => {
  const ork = { traits: {} };
  assert.deepEqual(harmAdmission({ attacker: BROTHER, target: ork, source: PLAIN }), ADMIT, "24: по приказу «Смерть врагам!» (атака с меткой sanctified владельца приказа) — допуск");
  assert.deepEqual(harmAdmission({ attacker: BROTHER, target: ork, source: PLAIN }), ADMIT, "24: иная атака брата (не sanctified) — допуск тот же, harmAdmission метки не читает");
  assert.deepEqual(harmAdmission({ attacker: { traits: { incorporeal: true } }, target: GUARD, source: PLAIN }), NO_ATTACKER, "24: бестелесное без harmsMaterial по гвардейцу — INCORPOREAL_ATTACKER");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 25 (п. 7 «Порядок», D-138 «г»): осколочная граната — стык QUALITY-AREA и DOUBLES-COMRADE", () => {
  const area = blastComrades({ comrades: [{ inContact: true, reachable: true, protected: false }] });
  assert.deepEqual([area.hitIndexes, area.redirectedHits], [[0], 0], "25: брат в области — механически задет (QUALITY-AREA/DOUBLES-COMRADE)");
  assert.deepEqual(harmAdmission({ attacker: GUARD, target: BROTHER, source: PLAIN }), NO_TARGET, "25: брат по оружию областью не задет — недопуск получателя");
  assert.deepEqual(harmAdmission({ attacker: GUARD, target: { traits: {} }, source: PLAIN }), ADMIT, "25: гвардеец в той же области — по обычным правилам");
});

test("OW-COMBAT-CREATURE-TRAITS кейсы 26–27 (п. 7, D-138 «г», допущение 8): эффектов на брата нет", () => {
  for (const what of ["шоковая дубинка («Шоковое»)", "огнемёт", "сеть («Опутывающее»)"]) {
    assert.deepEqual(harmAdmission({ attacker: GUARD, target: BROTHER, source: PLAIN }), NO_TARGET,
      `26: ${what} — недопуск: ни теста «Шокового», ни воспламенения, ни опутывания (QUALITY-ONHIT/FIRE не вызываются)`);
  }
  assert.deepEqual(harmAdmission({ attacker: GUARD, target: BROTHER, source: PLAIN }), NO_TARGET, "27: захват гвардейца по брату — приём без эффекта (допущение 8)");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 28 (п. 6, допущение 10): состояние на момент попадания", () => {
  const chim = chimera({}, { phase: true }, false); // после phaseShift — материальна
  assert.deepEqual(harmAdmission({ attacker: GUARD, target: chim, source: PLAIN }), ADMIT, "28: выстрел контроля сектора после переключения — допуск");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 29 (п. 7, «Ошибки данных»): source обязателен и boolean", () => {
  assert.throws(() => harmAdmission({ attacker: GUARD, target: BROTHER }), RangeError, "29: без source — RangeError");
  assert.throws(() => harmAdmission({ attacker: GUARD, target: BROTHER, source: { psychic: "yes", force: false } }), RangeError, "29: psychic не boolean — RangeError");
  // B4 (ревью Q-253): потеря проверки source.force ловится тестом
  assert.throws(() => harmAdmission({ attacker: { traits: {} }, target: BROTHER, source: { psychic: false, force: "yes" } }), RangeError, "29 (B4): force не boolean — RangeError");
  // B6 (ревью Q-253): заданный не-boolean признак traits — ошибка данных, а не «есть признак»
  assert.throws(() => harmAdmission({ attacker: { traits: { daemonic: "no" } }, target: BROTHER, source: PLAIN }), RangeError, "29 (B6): daemonic строкой — RangeError");
  assert.throws(() => harmAdmission({ attacker: { traits: { psyker: "no" } }, target: BROTHER, source: { psychic: false, force: true } }), RangeError, "29 (B6): psyker строкой — RangeError");
  assert.throws(() => phaseShiftGrant({ traits: { phase: "yes" } }), RangeError, "29 (B6): phase строкой в phaseShiftGrant — RangeError");
});

/* ───────────── п. 7 «Порядок»: маршрут получателя (кейсы 30–31, ревью Q-215 B1) ───────────── */

test("OW-COMBAT-CREATURE-TRAITS кейс 30 (п. 7, DOUBLES-COMRADE, D-138 «г»): дубль 22 — брату без эффекта, псайкеру конвейер", () => {
  const psyker = { traits: { psyker: true } }; // материальный псайкер — изначальная цель
  const route = resolveDouble({ roll: 22, target: 40, comrades: [{ inContact: true, reachable: true, protected: false }], totalHits: 2, rng: () => 0 });
  assert.deepEqual([route.comradeHits, route.comradeIndex, route.characterHits], [1, 0, 1], "30: попадание 1 — досягаемому товарищу, попадание 2 — изначальной цели");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: { traits: { incorporeal: true } }, source: PLAIN }), NO_TARGET,
    "30: попадание 1 брату — INCORPOREAL_TARGET: состояние брата не меняется, applyComradeHit и конвейер не вызываются");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: psyker, source: PLAIN }), ADMIT,
    "30: попадание 2 псайкеру — допуск, обычный конвейер (недопуск одного попадания не отменяет остальных)");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 31 (п. 7, DOUBLES-COMRADE [Ц9 там]): фазовый персонаж и обычный товарищ", () => {
  const phased = { traits: { phase: true }, phased: true };
  let route = resolveDouble({ roll: 33, target: 40, comrades: [{ inContact: true, reachable: true, protected: false }], totalHits: 2, rng: () => 0 });
  assert.deepEqual([route.comradeHits, route.characterHits], [1, 1], "31: попадание 1 — товарищу, попадание 2 — персонажу");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: { traits: {} }, source: PLAIN }), ADMIT, "31: попадание 1 товарищу — допуск");
  assert.equal(applyComradeHit("healthy"), "wounded", "31: товарищ ранен (первое попадание не теряется)");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: phased, source: PLAIN }), NO_TARGET, "31: попадание 2 персонажу — INCORPOREAL_TARGET");
  route = resolveDouble({ roll: 33, target: 40, comrades: [{ inContact: true, reachable: true, protected: true }], totalHits: 2, rng: () => 0 });
  assert.deepEqual([route.comradeHits, route.characterHits], [0, 2], "31: «Прячься за меня!» — оба попадания перенаправлены в персонажа");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: phased, source: PLAIN }), NO_TARGET, "31: оба попадания персонажу — INCORPOREAL_TARGET");
});

/* ───────────── п. 8: «Автостабилизация» [Ц27][Ц28] (D-143, B-059, кейсы 32–36, 35a) ───────────── */

const ogrynA = { traits: { autostabilized: true } };
const guardA = { traits: {} };
const mutantA = { traits: { multipleArms: 3, thirdArm: true } }; // «Третья рука» [Ц9]

test("OW-COMBAT-CREATURE-TRAITS кейс 32: особенность — тяжёлое true, не тяжёлое false; без особенности false", () => {
  assert.equal(autostabilized({ creature: ogrynA, weapon: { id: "HS", weaponClass: "heavy" } }), true, "32: огрин, тяжёлый стаббер");
  assert.equal(autostabilized({ creature: ogrynA, weapon: { id: "R", weaponClass: "basic" } }), false, "32: «Потрошитель» — не тяжёлое");
  assert.equal(autostabilized({ creature: guardA, weapon: { id: "HS", weaponClass: "heavy" } }), false, "32: гвардеец без особенности");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 33: тяжёлый стаббер огрина — braced || autostabilized → ход ok, −10 без −30 (D-143 «а», «б»)", () => {
  const hs = { id: "HS", weaponClass: "heavy" };
  // вызывающая сторона (D-143 «б»): braced: braced || autostabilized(…) — здесь braced false
  const braced = autostabilized({ creature: ogrynA, weapon: hs });
  assert.equal(braced, true, "33: автостабилизация вместо «Установки»");
  // ACTIONS-форма оружия: heavy + braced; ход [move (half), fullAuto] — перемещение «установку» не снимает
  const stabber = { rof: { single: 0, semi: 0, full: 8 }, heavy: true, braced };
  ok(turn([{ id: "move", type: "half" }, { id: "fullAuto" }]), "33: ход [move (half), fullAuto] ok");
  assert.deepEqual(canUseAction("fullAuto", { weapon: stabber }), { ok: true }, "33: REQUIREMENT очередей нет (ACTIONS п. 5)");
  assert.deepEqual(attackTestModifiers({ id: "fullAuto", mode: "ranged", heavy: true, braced }), [{ source: "action", value: -10 }],
    "33: −10 (длинная очередь), без −30 (ACTIONS п. 4.4)");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 34: гравиподвес — только своё оружие [Ц28]", () => {
  assert.equal(autostabilized({ creature: guardA, weapon: { id: "AC", weaponClass: "heavy", gravSuspensor: true } }), true, "34: автопушка М34 с гравиподвесом");
  assert.equal(autostabilized({ creature: guardA, weapon: { id: "HS", weaponClass: "heavy" } }), false, "34: тяжёлый стаббер без подвеса");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 35: «Третья рука» — все руки на оружии true/false; не тяжёлое — флаг не читается", () => {
  assert.equal(autostabilized({ creature: mutantA, weapon: { id: "HS", weaponClass: "heavy" }, allHandsOnWeapon: true }), true, "35: все руки на стаббере [Ц9]");
  assert.equal(autostabilized({ creature: mutantA, weapon: { id: "HS", weaponClass: "heavy" }, allHandsOnWeapon: false }), false, "35: не все руки");
  assert.equal(autostabilized({ creature: mutantA, weapon: { id: "LG", weaponClass: "basic" } }), false, "35: лазган — не тяжёлое, allHandsOnWeapon не читается");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 35a: синтетическая рука weaponClass null — false, не RangeError (Q-240)", () => {
  assert.equal(autostabilized({ creature: ogrynA, weapon: { id: "unarmed:L", mode: "melee", weaponClass: null } }), false, "35a: не тяжёлое");
});

test("OW-COMBAT-CREATURE-TRAITS кейс 36: ошибки данных — RangeError", () => {
  assert.throws(() => autostabilized({ creature: ogrynA, weapon: { weaponClass: "heavy" } }), RangeError, "36: weapon без id");
  assert.throws(() => autostabilized({ creature: ogrynA, weapon: { id: "X", weaponClass: 5 } }), RangeError, "36: weaponClass 5");
  assert.throws(() => autostabilized({ creature: { traits: { autostabilized: "yes" } }, weapon: { id: "HS", weaponClass: "heavy" } }), RangeError, "36: autostabilized 'yes'");
  assert.throws(() => autostabilized({ creature: guardA, weapon: { id: "AC", weaponClass: "heavy", gravSuspensor: 1 } }), RangeError, "36: gravSuspensor 1");
  assert.throws(() => autostabilized({ creature: mutantA, weapon: { id: "HS", weaponClass: "heavy" } }), RangeError, "36: thirdArm + тяжёлое без allHandsOnWeapon");
});

test("OW-COMBAT-CREATURE-TRAITS B-064/B6 (Q-258): isIncorporeal — traits null/массив и числа — RangeError", () => {
  assert.throws(() => isIncorporeal({ traits: null }), RangeError, "B6: traits null — RangeError");
  assert.throws(() => isIncorporeal({ traits: [] }), RangeError, "B6: traits массив — RangeError");
  assert.throws(() => isIncorporeal({ traits: "incorporeal" }), RangeError, "B6: traits строка — RangeError");
  assert.throws(() => isIncorporeal({ traits: { daemonic: 3 } }), RangeError, "B6: daemonic числом — RangeError");
  assert.throws(() => isIncorporeal({ traits: { psyker: 4 } }), RangeError, "B6: psyker числом — RangeError");
  assert.equal(isIncorporeal({ traits: { incorporeal: true } }), true, "B6: bool-признаки работают");
  assert.equal(isIncorporeal({ traits: {} }), false, "B6: без признаков — false");
  // harmAdmission по-прежнему ловит числа в daemonic/psyker (проверка Q-253 B6 на месте)
  assert.throws(() => harmAdmission({ attacker: { traits: { daemonic: 3 } }, target: BROTHER, source: PLAIN }), RangeError, "B6: harmAdmission — daemonic числом");
});

// Q-263 №4 (C-071): запись существа/флаги/group/элементы — по воспроизведениям ревью
test("OW-COMBAT-CREATURE-TRAITS B-064/Q-263 (C-071): c/phased/talents/arms/group/seriesTargetCheck — RangeError", () => {
  assert.throws(() => isIncorporeal(null), RangeError, "isIncorporeal(null) — RangeError (не false)");
  assert.throws(() => isIncorporeal([]), RangeError, "isIncorporeal([]) — RangeError");
  assert.throws(() => isIncorporeal({ traits: { phase: true }, phased: "yes" }), RangeError, "phased строка — RangeError");
  assert.throws(() => isIncorporeal({ traits: { phase: true }, phased: null }), RangeError, "phased null — RangeError");
  assert.equal(isIncorporeal({ traits: { phase: true }, phased: true }), true, "phased true — прежний путь");
  assert.equal(isIncorporeal({ traits: { incorporeal: true } }), true, "без phased — прежний путь");
  const g = { traits: { multipleArms: 2 }, arms: { L: { id: "A", mode: "melee", oneHanded: true }, R: { id: "B", mode: "melee", oneHanded: true } }, dominantArm: "R" };
  assert.throws(() => multiArmGrant({ ...g, talents: null }), RangeError, "talents null — RangeError (не NO_TALENT)");
  assert.throws(() => multiArmGrant({ ...g, talents: Object.assign([], { twoWeaponMelee: true }) }), RangeError, "talents-массив — RangeError");
  assert.throws(() => multiArmGrant({ ...g, talents: { twoWeaponMelee: "yes" } }), RangeError, "twoWeaponMelee строка — RangeError");
  assert.deepEqual(multiArmGrant(g), { grant: null, reason: "NO_TALENT" }, "без talents — прежнее поведение");
  assert.throws(() => multiArmModifiers({ creature: { traits: {}, arms: Object.assign([], { L: { id: "A", mode: "melee", oneHanded: true }, R: { id: "B", mode: "melee", oneHanded: true } }), dominantArm: "R" }, item: "A", group: null }),
    RangeError, "arms-массив у немногорукого — RangeError (Q-263 №4)");
  assert.throws(() => multiArmModifiers({ creature: { traits: { multipleArms: 2 }, arms: g.arms, dominantArm: "R" }, item: "A" }),
    RangeError, "group отсутствует — RangeError (обязательное; null разрешён)");
  assert.throws(() => multiArmModifiers(Object.assign([], { creature: g, item: "A", group: null })), RangeError, "ctx-массив — RangeError");
  assert.throws(() => multiArmModifiers({ creature: { ...g, talents: { ambidextrous: "yes" } }, item: "A", group: null }),
    RangeError, "ambidextrous строка — RangeError");
  assert.throws(() => seriesTargetCheck([Object.assign([], { item: "A", target: "T", engagedWithTarget: true })]),
    RangeError, "attacks[] декорированный массив — RangeError");
  assert.equal(seriesTargetCheck([{ item: "A", target: "T", engagedWithTarget: true }]).result, "ok", "запись — прежний путь");
});
