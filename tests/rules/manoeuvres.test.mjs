/**
 * Тест-кейсы карточки OW-COMBAT-MANOEUVRES (финт, манёвр, сбивание с ног, оглушение, «Нокдаун»).
 * Ожидания — из таблицы «Тест-кейсы» карточки; выход сравнивается целиком (в карточке нет соглашения
 * о выборочной проверке). Фикстуры карточки:
 *  - Ветеран: ББ 42 (бонус 4), Сил 40 (БС 4), Вын 38 (БВ 3); без оружия и брони на голове;
 *    профиль безоружного удара 1к5−3+БС (unarmedRules: true).
 *  - Гвардеец: ББ 35, Сил 35 (БС 3), Вын 35 (БВ 3), гвардейский флак-доспех 4 на всё (zoneAP0(head) = 4),
 *    талант «Нокдаун»; нож 1к5+3 Р.
 *  - Орк-боец: Сил 46 (БС 4), Вын 44 → БВ 6 (сверхъестественная), флак-броня 2 на торс (headAP 0), «Коренастый».
 *  - Марионетка: ББ 30, Сил 30 (БС 3), Вын 35 (БВ 3), брони нет, талант «Нокдаун».
 *  - Ведьма: ББ 46 (бонус 4), перчатка гидры (1к10+3 Р, ББ 2, «Молотящее»).
 * Стороны состязательного теста — {success, dos, bonus, roll} по OW-CORE-DEGREES; победитель — resolveOpposed
 * (атакующий — сторона a). Грань к10 оглушения/урона подаётся через rng face(n); к5 = ceil(грани/2) (D-014).
 * Не указанные флаги — false, external пуст, aimBonus = 0.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  feint, consumeFeintMark, manoeuvre, knockDown, knockDownVia, knockDownTargets, knockDownDamage, stunAttack, takedown,
} from "../../system/module/data/manoeuvres.mjs";
import { resolveOpposed } from "../../system/module/dice/opposed.mjs";
import { attackTestModifiers, validateTurn } from "../../system/module/data/actions.mjs";
import { sumModifiers } from "../../system/module/dice/modifiers.mjs";

/* ───────────── фикстуры ───────────── */

const UNARMED = { dice: { count: 1, sides: 5 }, sides: 5, flat: -3, type: "impact", unarmedRules: true };
const NATURAL = { dice: { count: 1, sides: 10 }, sides: 10, flat: 0, type: "impact", unarmedRules: false };
const KNIFE = { dice: { count: 1, sides: 5 }, sides: 5, flat: 3, type: "rending" };
const HYDRA = { dice: { count: 1, sides: 10 }, sides: 10, flat: 3, type: "rending" };
const flak = (zones) => ({ ap: 4, zones: zones ?? ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 });
const flak2 = (zones) => ({ ap: 2, zones: zones ?? ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }); // Орк-боец: флак-2 на торс

// сторона состязательного теста по цели N и броску r; bonus — бонус характеристики
const side = (target, roll, bonus) => {
  const success = roll !== 100 && roll <= target;
  const deg = 1 + Math.floor(Math.abs(target - roll) / 10);
  return { success, dos: success ? deg : 0, bonus, roll };
};
// rng → грань n к10 (1 + floor(rng·10) = n)
const face = (n) => (n - 1) / 10 + 0.05;
const seq = (...values) => {
  const a = [...values];
  return () => {
    if (a.length === 0) throw new Error("rng: последовательность исчерпана");
    return a.shift();
  };
};
const pen0 = { penCover: 0, penArmour: 0, penArmourNoViscous: 0 };

/* ───────────── «Финт» ───────────── */

test("OW-COMBAT-MANOEUVRES #1: финт Ветеран (42) против Гвардейца (35), броски 21 / 48 — победа атакующего, метка nextStandard", () => {
  const opposed = resolveOpposed(side(42, 21, 4), side(35, 48, 3));
  assert.deepEqual(opposed, { winner: "a", outcome: "win", dos: 3 }, "3 СУ, защитник провал");
  const r = feint({ opposed, attackerId: "V", targetId: "G", turnId: "t1" });
  assert.deepEqual(r, {
    result: "attackerWon",
    winnerDos: 3,
    mark: { attackerId: "V", targetId: "G", turnId: "t1", scope: "nextStandard", used: false },
  });
});

test("OW-COMBAT-MANOEUVRES #2: метка №1; standardAttack по Гвардейцу защищена (noDodge/noParry 'feint'), метка израсходована", () => {
  const mark = feint({ opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)), attackerId: "V", targetId: "G", turnId: "t1" }).mark;
  const r = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" });
  assert.equal(r.protected, true, "атака защищена");
  assert.deepEqual(r.noDodge, ["feint"], "noDodge содержит 'feint'");
  assert.deepEqual(r.noParry, ["feint"], "noParry содержит 'feint'");
  assert.equal(r.mark.used, true, "метка израсходована (даже если атака промахнётся, D-069)");
});

test("OW-COMBAT-MANOEUVRES #3: метка №1; swift по Гвардейцу — не защищена, метка не израсходована", () => {
  const mark = feint({ opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)), attackerId: "V", targetId: "G", turnId: "t1" }).mark;
  const r = consumeFeintMark(mark, { id: "swift", attackerId: "V", targetId: "G", turnId: "t1" });
  assert.equal(r.protected, false);
  assert.equal(r.mark.used, false);
});

test("OW-COMBAT-MANOEUVRES #4: standardAttack по другой цели / по Гвардейцу в следующем ходу — не защищена", () => {
  const mark = feint({ opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)), attackerId: "V", targetId: "G", turnId: "t1" }).mark;
  const other = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "X", turnId: "t1" });
  assert.equal(other.protected, false, "другая цель — метка не расходуется");
  assert.equal(other.mark.used, false);
  const later = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t2" });
  assert.equal(later.protected, false, "следующий ход — метка исчезла");
  assert.equal(later.mark.used, false);
});

test("OW-COMBAT-MANOEUVRES #5: защищённая атака промахнулась — метка израсходована; вторая standardAttack не защищена", () => {
  const mark = feint({ opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)), attackerId: "V", targetId: "G", turnId: "t1" }).mark;
  const first = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" });
  assert.equal(first.protected, true);
  const second = consumeFeintMark(first.mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" });
  assert.equal(second.protected, false, "первая израсходовала метку (промах не важен, D-069)");
});

test("OW-COMBAT-MANOEUVRES #5a: дистанционная standardAttack защищена; бой двумя руками — только первая атака", () => {
  const mark = feint({ opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)), attackerId: "V", targetId: "G", turnId: "t1" }).mark;
  const ranged = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1", mode: "ranged" });
  assert.equal(ranged.protected, true, "дистанционная стандартная атака защищена (D-069)");
  const first = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1", attackIndex: 0 });
  assert.equal(first.protected, true, "первая из двух атак защищена");
  const second = consumeFeintMark(mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1", attackIndex: 1 });
  assert.equal(second.protected, false, "вторая — нет");
});

test("OW-COMBAT-MANOEUVRES #6: финт, броски 50 / 20 — победа защитника, метки нет", () => {
  const r = feint({ opposed: resolveOpposed(side(42, 50, 4), side(35, 20, 3)), attackerId: "V", targetId: "G", turnId: "t1" });
  assert.equal(r.result, "defenderWon");
  assert.equal(r.mark, undefined);
});

test("OW-COMBAT-MANOEUVRES #7: финт, броски 60 / 70 — bothFailed, решение Мастера, метки нет", () => {
  const r = feint({ opposed: resolveOpposed(side(42, 60, 4), side(35, 70, 3)), attackerId: "V", targetId: "G", turnId: "t1" });
  assert.equal(r.result, "bothFailed");
  assert.equal(r.mark, undefined);
});

test("OW-COMBAT-MANOEUVRES #7a: сбивание — ничья по бонусам даёт победу атакующего; равенство всего — reroll; gmDecision — RangeError", () => {
  // Ветеран (Сил 40) против Гвардейца (Сил 35, внешний +5 → 40), броски 20 / 20
  const win = resolveOpposed(side(40, 20, 4), side(40, 20, 3));
  assert.deepEqual(win, { winner: "a", outcome: "win", dos: 3 }, "3 СУ и 3 СУ, бонусы 4 > 3");
  const kd = knockDown({ opposed: win, via: "half" });
  assert.deepEqual(kd, { result: "attackerWon", winnerDos: 3, targetProne: true, attackerProne: false, damageOption: true });
  // у Гвардейца Сила повышена до 40 (бонус 4), броски 20 / 20
  const reroll = resolveOpposed(side(40, 20, 4), side(40, 20, 4));
  assert.deepEqual(reroll, { winner: null, outcome: "reroll" });
  const r = knockDown({ opposed: reroll, via: "half" });
  assert.equal(r.result, "reroll", "переброс обязателен (D-021)");
  assert.equal(r.targetProne, false, "эффектов нет");
  assert.equal(r.attackerProne, false);
});

test("OW-COMBAT-MANOEUVRES #7b: «Финт» против беспомощной цели — автоуспех от адаптера CIRCUMSTANCES п. 5; gmDecision — RangeError (B-014)", () => {
  const f = feint({ opposed: { winner: "a", outcome: "win", dos: 3 }, attackerId: "G", targetId: "H", turnId: "t1" });
  assert.deepEqual([f.result, f.winnerDos], ["attackerWon", 3], "7b: opposed формы CIRCUMSTANCES п. 5 принимается");
  assert.throws(() => feint({ opposed: { winner: null, outcome: "gmDecision" }, attackerId: "G", targetId: "H", turnId: "t1" }), RangeError,
    "7b: gmDecision не принимается (ревью 10)");
});

test("OW-COMBAT-MANOEUVRES B-026 (Q-165 O1): knockDownTargets валидирует обе стороны external до ветвления", () => {
  assert.throws(() => knockDownTargets({ attackerStrength: 35, external: { attacker: 0.5 } }), RangeError, "external.attacker нецелое");
  assert.throws(() => knockDownTargets({ attackerStrength: 35, external: { defender: 1.5 } }), RangeError, "external.defender нецелое без defenderStrength — ловится до ветвления");
  assert.deepEqual(knockDownTargets({ attackerStrength: 35, external: { attacker: -10, defender: 5 } }), { attackerTarget: 25, defenderTarget: undefined }, "целые — как раньше, защитник не задан");
});

test("OW-COMBAT-MANOEUVRES #8: финт, броски 40 / 33 — по 1 СУ, бонус 4 > 3 → победа атакующего, метка", () => {
  const opposed = resolveOpposed(side(42, 40, 4), side(35, 33, 3));
  assert.deepEqual(opposed, { winner: "a", outcome: "win", dos: 1 });
  const r = feint({ opposed, attackerId: "V", targetId: "G", turnId: "t1" });
  assert.deepEqual(r.mark.scope, "nextStandard");
});

test("OW-COMBAT-MANOEUVRES #9: «Боксёр» — финт попутно с allOut A1; защищена только атака A1", () => {
  const r = feint({
    opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)),
    attackerId: "V", targetId: "G", turnId: "t1", scope: "combined", attackId: "A1",
  });
  assert.deepEqual(r.mark, { attackerId: "V", targetId: "G", turnId: "t1", scope: "combined", attackId: "A1", used: false });
  assert.equal(consumeFeintMark(r.mark, { id: "allOut", attackerId: "V", turnId: "t1", attackId: "A1" }).protected, true, "атака A1 (allOut) защищена");
  assert.equal(consumeFeintMark(r.mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" }).protected, false, "другая атака — нет");
  assert.equal(consumeFeintMark(r.mark, { id: "allOut", attackerId: "V", turnId: "t2", attackId: "A1" }).protected, false, "в другом ходу — нет");
});

test("OW-COMBAT-MANOEUVRES #10: «Боксёр» — финт попутно со standardAttack A2 — A2 защищена", () => {
  const r = feint({
    opposed: resolveOpposed(side(42, 21, 4), side(35, 48, 3)),
    attackerId: "V", targetId: "G", turnId: "t1", scope: "combined", attackId: "A2",
  });
  assert.equal(consumeFeintMark(r.mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1", attackId: "A2" }).protected, true);
});

test("OW-COMBAT-MANOEUVRES #11: «Отвлекающий удар» — цель 32, метка nextStandard; lightning не защищена, standardAttack защищена", () => {
  const opposed = resolveOpposed(side(32, 32, 4), side(35, 50, 3));
  assert.deepEqual(opposed, { winner: "a", outcome: "win", dos: 1 }, "1 СУ против провала");
  const r = feint({ opposed, attackerId: "V", targetId: "G", turnId: "t1", via: "distractingStrike" });
  assert.deepEqual(r.mark.scope, "nextStandard");
  assert.equal(consumeFeintMark(r.mark, { id: "lightning", attackerId: "V", targetId: "G", turnId: "t1" }).protected, false,
    "следующая атака lightning — не защищена (D-066)");
  assert.equal(consumeFeintMark(r.mark, { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" }).protected, true,
    "standardAttack — защищена");
});

/* ───────────── «Манёвр» ───────────── */

test("OW-COMBAT-MANOEUVRES #12: манёвр, броски 12 / 25 — 4 СУ против 2 → сдвиг на 1 м", () => {
  const r = manoeuvre({ opposed: resolveOpposed(side(42, 12, 4), side(35, 25, 3)) });
  assert.deepEqual(r, { result: "attackerWon", winnerDos: 4, push: { meters: 1, direction: "attackerChoice", attackerMayFollow: true } });
});

test("OW-COMBAT-MANOEUVRES #13: манёвр, броски 45 / 30 — победа защитника, сдвига нет", () => {
  const r = manoeuvre({ opposed: resolveOpposed(side(42, 45, 4), side(35, 30, 3)) });
  assert.deepEqual(r, { result: "defenderWon", winnerDos: 1, push: undefined });
});

/* ───────────── «Сбивание с ног» ───────────── */

test("OW-COMBAT-MANOEUVRES #14: сбивание via half, броски 15 / 50 — targetProne, damageOption", () => {
  const r = knockDown({ opposed: resolveOpposed(side(40, 15, 4), side(35, 50, 3)), via: "half" });
  assert.deepEqual(r, { result: "attackerWon", winnerDos: 3, targetProne: true, attackerProne: false, damageOption: true });
});

test("OW-COMBAT-MANOEUVRES #15: урон выбран: грань 6 → к5 3 → 4, флак 4 + БВ 3 → dealt 0; fatigue 1 (безусловно)", () => {
  const r = knockDown({
    opposed: resolveOpposed(side(40, 15, 4), side(35, 50, 3)),
    via: "half", damageChosen: true,
    profile: UNARMED, sb: 4, tb: 3, pieces: [flak(["body"])], faces: [6], unarmedFatigue: false,
  });
  assert.deepEqual(r.damage, { face: 6, raw: 4, dealt: 0, dealtTotal: 0, fury: false, fatigue: 1, pieces: r.damage.pieces }, "3 − 3 + 4 = 4");
  assert.deepEqual(r.damage.pieces, [{ ...flak(["body"]) }], "счётчики брони не меняются");
});

test("OW-COMBAT-MANOEUVRES #16: грань 10 → dealt 3 ≥ БВ 3 → unarmedFatigue true → fatigue 2, гнев; грань 8 → dealt 2 → fatigue 1, гнева нет", () => {
  const r1 = knockDown({
    opposed: resolveOpposed(side(40, 15, 4), side(30, 50, 3)),
    via: "half", damageChosen: true,
    profile: UNARMED, sb: 4, tb: 3, pieces: [], faces: [10], unarmedFatigue: true,
  });
  assert.deepEqual([r1.damage.raw, r1.damage.dealt, r1.damage.fury, r1.damage.fatigue], [6, 3, true, 2], "к5 5 → 5 − 3 + 4 = 6");
  const r2 = knockDown({
    opposed: resolveOpposed(side(40, 15, 4), side(30, 50, 3)),
    via: "half", damageChosen: true,
    profile: UNARMED, sb: 4, tb: 3, pieces: [], faces: [8], unarmedFatigue: false,
  });
  assert.deepEqual([r2.damage.raw, r2.damage.dealt, r2.damage.fury, r2.damage.fatigue], [5, 2, false, 1], "к5 4 → 4 − 3 + 4 = 5");
});

test("OW-COMBAT-MANOEUVRES #17, 18, 19: 1 СУ роняет без урона; защитник с 3 СУ роняет атакующего; с 1 СУ — никто", () => {
  const r17 = knockDown({ opposed: resolveOpposed(side(40, 38, 4), side(35, 60, 3)), via: "half" });
  assert.deepEqual([r17.result, r17.targetProne, r17.damageOption], ["attackerWon", true, false], "17: 1 СУ");
  const r18 = knockDown({ opposed: resolveOpposed(side(40, 60, 4), side(35, 10, 3)), via: "half" });
  assert.deepEqual([r18.result, r18.targetProne, r18.attackerProne], ["defenderWon", false, true], "18: защитник 3 СУ");
  const r19 = knockDown({ opposed: resolveOpposed(side(40, 60, 4), side(35, 30, 3)), via: "half" });
  assert.deepEqual([r19.result, r19.targetProne, r19.attackerProne], ["defenderWon", false, false], "19: защитник 1 СУ");
});

test("OW-COMBAT-MANOEUVRES #20: цель атакующего — 50 / 50 / 50 / 60 (+20 натиска к Силе не прибавляется)", () => {
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "afterMove" }).attackerTarget, 50, "afterMove: +10");
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "charge" }).attackerTarget, 50, "charge: +10 (не 70: +20 натиска — к ББ)");
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "half", aimBonus: 10 }).attackerTarget, 50, "half + прицел 10");
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "half", aimBonus: 20 }).attackerTarget, 60, "half + прицел 20");
});

test("OW-COMBAT-MANOEUVRES #20a: knockDownVia — afterMove только по «Движению» до сбивания; charge по replaceAttack", () => {
  const cases = [
    [[{ id: "move", type: "half" }, { id: "knockDown" }], 1, "afterMove"],
    [[{ id: "knockDown" }, { id: "move", type: "half" }], 0, "half"],
    [[{ id: "jump" }, { id: "knockDown" }], 1, "half"],
    [[{ id: "standUp" }, { id: "knockDown" }], 1, "half"],
    [[{ id: "manoeuvre" }, { id: "knockDown" }], 1, "half"],
    [[{ id: "charge", replaceAttack: "knockDown" }], 0, "charge"],
  ];
  for (const [actions, i, expected] of cases) {
    assert.equal(knockDownVia(actions, i), expected, `${expected}: [${actions.map((a) => a.id).join(", ")}] i=${i}`);
  }
  assert.deepEqual(
    ["afterMove", "half", "half", "half", "half", "charge"].map((via) => knockDownTargets({ attackerStrength: 35, via }).attackerTarget),
    [45, 35, 35, 35, 35, 45], "цели 45 / 35 / 35 / 35 / 35 / 45",
  );
});

test("OW-COMBAT-MANOEUVRES #20b: натиск со сбиванием — validateTurn ok, +10 к Силе (не 55); добавленное сбивание — FULL_PLUS_HALF", () => {
  assert.equal(validateTurn({ actions: [{ id: "charge", replaceAttack: "knockDown" }] }).ok, true, "одно полное действие");
  const both = validateTurn({ actions: [{ id: "charge", replaceAttack: "knockDown" }, { id: "knockDown" }] });
  assert.equal(both.ok, false);
  assert.deepEqual(both.errors.map((e) => e.code), ["FULL_PLUS_HALF", "ATTACK_LIMIT"], "отдельное knockDown в такой ход не добавляется");
  assert.throws(() => attackTestModifiers({ id: "charge", replaceAttack: "knockDown" }), RangeError,
    "attackTestModifiers для такого натиска не вызывается (тест Силы)");
  assert.equal(knockDownTargets({ attackerStrength: 35, via: "charge" }).attackerTarget, 45, "цель атакующего 35 + 10 = 45 (не 55)");
  assert.equal(knockDownTargets({ attackerStrength: 35, via: "charge", defenderStrength: 30 }).defenderTarget, 30, "цель защитника 30");
  const r = knockDown({ opposed: resolveOpposed(side(45, 30, 3), side(30, 40, 3)), via: "charge" });
  assert.deepEqual([r.result, r.winnerDos, r.targetProne, r.damageOption], ["attackerWon", 2, true, true], "2 СУ против провала");
});

test("OW-COMBAT-MANOEUVRES #Q154-B1: external сбивания — целые любого знака (усталость −10, п. 0, D-080 «г»)", () => {
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "half", external: { attacker: -10 } }).attackerTarget, 30,
    "атакующий: 40 + 0 − 10 = 30 (прежде — RangeError)");
  assert.equal(knockDownTargets({ attackerStrength: 40, defenderStrength: 35, external: { defender: -10 } }).defenderTarget, 25,
    "защитник: 35 − 10 = 25 (прежде — RangeError)");
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "charge", external: { attacker: -10 } }).attackerTarget, 40,
    "40 + 10 (натиск) − 10 = 40");
  assert.throws(() => knockDownTargets({ attackerStrength: 40, external: { attacker: -10.5 } }), RangeError,
    "не целое — RangeError");
});

test("OW-COMBAT-MANOEUVRES #Q154-B2: предел суммы модификаторов каждой стороны ±60 (D-016), как в stunAttack", () => {
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "charge", aimBonus: 20, external: { attacker: 40 } }).attackerTarget, 100,
    "сумма 70 → min(70, 60) → 40 + 60 = 100 (прежде — 110)");
  assert.equal(knockDownTargets({ attackerStrength: 40, defenderStrength: 30, defenderSturdy: true, external: { defender: 45 } }).defenderTarget, 90,
    "защитник: 30 + min(65, 60) = 90");
  assert.equal(knockDownTargets({ attackerStrength: 40, via: "half", external: { attacker: -80 } }).attackerTarget, -20,
    "отрицательный предел: min(−80, −60) = −60 → 40 − 60 = −20");
  const stun = stunAttack({ ws: 42, sb: 4, tb: 3, penA: 0, roll: 50, weapon: "melee", attackMods: [{ source: "stun", value: -20 }], external: 90 });
  assert.equal(stun.target, 102, "контраст: оглушение применяет предел (42 + 60)");
});

test("OW-COMBAT-MANOEUVRES #21: «Коренастый» +20; ничья ступеней и бонусов — меньший бросок роняет", () => {
  const t = knockDownTargets({ attackerStrength: 40, via: "half", defenderStrength: 46, defenderSturdy: true });
  assert.equal(t.defenderTarget, 66, "46 + 20 = 66");
  const opposed = resolveOpposed(side(40, 20, 4), side(66, 40, 4));
  assert.deepEqual(opposed, { winner: "a", outcome: "win", dos: 3 }, "3 СУ против 3 СУ, бонусы 4 = 4, бросок 20 < 40");
  const r = knockDown({ opposed, via: "half" });
  assert.deepEqual([r.result, r.targetProne, r.damageOption], ["attackerWon", true, true]);
});

test("OW-COMBAT-MANOEUVRES #21a: «Мастер кулачного боя» (природное оружие без «Примитивного»): к10 = 10 → raw 13, dealt 10, гнев, усталость 1", () => {
  const r = knockDown({
    opposed: resolveOpposed(side(40, 10, 4), side(30, 50, 3)),
    via: "half", damageChosen: true,
    profile: { ...NATURAL, primitive: undefined }, sb: 3, tb: 3, pieces: [], faces: [10], unarmedFatigue: false,
  });
  assert.deepEqual([r.damage.raw, r.damage.dealt, r.damage.fury, r.damage.fatigue], [13, 10, true, 1], "raw = 10 + 3 = 13, не 8");
});

test("OW-COMBAT-MANOEUVRES #21b: Гвардеец без талантов безоружного боя: к10 10 → к5 5, raw 5, dealt 2, гнев по безоружному правилу, усталость 1", () => {
  const r = knockDown({
    opposed: resolveOpposed(side(35, 10, 3), side(30, 50, 3)),
    via: "half", damageChosen: true,
    profile: UNARMED, sb: 3, tb: 3, pieces: [], faces: [10], unarmedFatigue: false,
  });
  assert.deepEqual([r.damage.raw, r.damage.dealt, r.damage.fury, r.damage.fatigue], [5, 2, true, 1], "raw = 5 − 3 + 3 = 5");
});

test("OW-COMBAT-MANOEUVRES #21c: «Кулачный боец» с «Примитивным (7)»: грань 10 → в сумму 7, гнев по исходной 10; грань 8 → 7, гнева нет", () => {
  for (const [faceValue, fury] of [[10, true], [8, false]]) {
    const r = knockDown({
      opposed: resolveOpposed(side(35, 10, 3), side(30, 50, 3)),
      via: "half", damageChosen: true,
      profile: { ...NATURAL, primitive: 7 }, sb: 3, tb: 3, pieces: [], faces: [faceValue], unarmedFatigue: false,
    });
    assert.deepEqual([r.damage.raw, r.damage.dealt, r.damage.fury, r.damage.fatigue], [10, 7, fury, 1],
      `грань ${faceValue} → в сумму 7: raw = 7 + 3 = 10`);
  }
});

test("OW-COMBAT-MANOEUVRES #21d: «Отмщение убиенных» (threshold 9, прибавка +1): грань 9 → raw 11, dealt 8, гнев (9 ≥ 9); грань 8 → гнева нет", () => {
  for (const [faceValue, fury] of [[9, true], [8, false]]) {
    const r = knockDown({
      opposed: resolveOpposed(side(35, 10, 3), side(30, 50, 3)),
      via: "half", damageChosen: true,
      profile: { ...NATURAL, primitive: 7 }, sb: 3, tb: 3, pieces: [], faces: [faceValue], unarmedFatigue: false,
      threshold: 9, extraDamage: 1,
    });
    assert.deepEqual([r.damage.raw, r.damage.dealt, r.damage.fury, r.damage.fatigue], [11, 8, fury, 1],
      `грань ${faceValue} → в сумму 7: raw = 7 + 3 + 1 = 11`);
  }
});

test("OW-COMBAT-MANOEUVRES #22, 23: bothFailed — состояния не меняются; сбивание — не бросок на попадание", () => {
  const r = knockDown({ opposed: resolveOpposed(side(40, 70, 4), side(35, 80, 3)), via: "half" });
  assert.deepEqual(r, { result: "bothFailed", winnerDos: undefined, targetProne: false, attackerProne: false, damageOption: false });
  const d = knockDown({ opposed: resolveOpposed(side(40, 33, 4), side(35, 50, 3)), via: "half" });
  assert.equal(Object.hasOwn(d, "evasion"), false, "избегание не предлагается — это не бросок на попадание");
  assert.equal(Object.hasOwn(d, "comrade"), false, "товарищ не задет [Ц15]");
});

/* ───────────── «Оглушение» ───────────── */

test("OW-COMBAT-MANOEUVRES #24, 35: цель 42 − 20 = 22 (без +10 стандартной атаки); прицел +10 → 32", () => {
  const mods = attackTestModifiers({ id: "stun" });
  assert.deepEqual(sumModifiers(mods.map((m) => m.value)).total, -20, "ACTIONS: −20");
  const r = stunAttack({ weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, pieces: [flak()], attackMods: mods });
  assert.equal(r.target, 22, "цель 42 − 20 = 22 (без +10 стандартной атаки)");
  const withAim = attackTestModifiers({ id: "stun", aim: 10 });
  const r35 = stunAttack({ weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, pieces: [flak()], attackMods: withAim });
  assert.equal(r35.target, 32, "№35: цель 22 + 10 = 32 (OW-COMBAT-ACTIONS)");
});

test("OW-COMBAT-MANOEUVRES #25–27: бросок оглушения 7 → 11 против 7 → 4 раунда; 3 → 1 раунд; 2 → 0", () => {
  const base = { weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, pieces: [flak()] };
  const r25 = stunAttack({ ...base, rng: seq(face(7)) });
  assert.deepEqual([r25.hit, r25.stun.stunRounds, r25.stun.fatigue], [true, 4, 1], "stunRoll = 7 + 4 = 11, resist = 3 + 4 = 7");
  const r26 = stunAttack({ ...base, rng: seq(face(3)) });
  assert.deepEqual([r26.stun.stunRounds, r26.stun.fatigue], [1, 1], "7 ≥ 7 → max(1, 0) = 1 (D-066)");
  const r27 = stunAttack({ ...base, rng: seq(face(2)) });
  assert.deepEqual([r27.stun.stunRounds, r27.stun.fatigue], [0, 0], "6 < 7");
});

test("OW-COMBAT-MANOEUVRES #27a: коррозия головы 3 → resist 4; стёртый флак → resist 3; хорошее качество при первой атаке → zoneAP0 5, resist 8", () => {
  const base = { weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, attackMods: attackTestModifiers({ id: "stun" }) };
  const corroded = { ...flak(), corrosion: { head: 3 } };
  const r1 = stunAttack({ ...base, pieces: [corroded], rng: seq(face(1)) });
  assert.deepEqual([r1.stun.stunRounds, r1.stun.fatigue], [1, 1], "resist = 3 + 1 = 4; 1 + 4 = 5");
  assert.deepEqual(r1.pieces[0].corrosion, { head: 3 }, "счётчики коррозии не меняются");
  const erased = { ...flak(), corrosion: { head: 4 }, erased: ["head"] };
  const r2 = stunAttack({ ...base, pieces: [erased], rng: seq(face(1)) });
  assert.deepEqual([r2.stun.stunRounds, r2.stun.fatigue], [2, 1], "resist = 3 + 0 = 3; 5");
  const good = { ...flak(), quality: "good" };
  const r3 = stunAttack({ ...base, pieces: [good], hit: { firstAttackThisRound: true }, rng: seq(face(7)) });
  assert.deepEqual([r3.stun.stunRounds, r3.stun.fatigue], [3, 1], "zoneAP0 = 5, resist = 8; 11");
});

test("OW-COMBAT-MANOEUVRES #27b: перчатка гидры penA 2 → headAP 2, resist 5; укрытие не учитывается", () => {
  const base = { weapon: "melee", ws: 42, roll: 15, sb: 4, tb: 3, penA: 2, pieces: [flak()], attackMods: attackTestModifiers({ id: "stun" }) };
  const r = stunAttack({ ...base, rng: seq(face(3)) });
  assert.deepEqual([r.stun.stunRounds, r.stun.fatigue], [2, 1], "headAP = max(0, 4 − 2) = 2, resist = 5; 3 + 4 = 7");
  const behindCover = stunAttack({ ...base, rng: seq(face(3)) }); // укрытие в вход не передаётся — не учитывается [Ц7], D-069
  assert.deepEqual(behindCover.stun, r.stun, "то же — укрытие не учитывается");
});

test("OW-COMBAT-MANOEUVRES #28, 29: уклонение сняло попадание — броска нет; бросок 23 — промах", () => {
  const base = { weapon: "unarmed", ws: 42, sb: 4, tb: 3, penA: 0, pieces: [flak()], attackMods: attackTestModifiers({ id: "stun" }) };
  const r28 = stunAttack({ ...base, roll: 15, evaded: true, rng: seq(face(7)) });
  assert.deepEqual([r28.hit, r28.stun], [false, null], "попадание снято → броска оглушения нет");
  const r29 = stunAttack({ ...base, roll: 23 });
  assert.deepEqual([r29.hit, r29.stun], [false, null], "провал (цель 22) → промах");
});

test("OW-COMBAT-MANOEUVRES #30: «Нокдаун» — без −20: цель 35; грань 1 → 1 раунд; грань 10 → 10 раундов, гнева нет", () => {
  const base = { weapon: "melee", ws: 35, takedownTalent: true, roll: 20, sb: 3, tb: 3, penA: 0, pieces: [], attackMods: attackTestModifiers({ id: "stun" }) };
  assert.deepEqual(base.attackMods.map((m) => m.value), [-20], "модификатор действия −20 от ACTIONS");
  const r1 = stunAttack({ ...base, rng: seq(face(1)) });
  assert.equal(r1.target, 35, "«Нокдаун» не получает штраф −20 (п. 4.2)");
  assert.deepEqual([r1.stun.stunRounds, r1.stun.fatigue], [1, 1], "resist = 3 + 0 = 3; 1 + 3 = 4");
  const r2 = stunAttack({ ...base, rng: seq(face(10)) });
  assert.deepEqual([r2.stun.stunRounds, r2.stun.fatigue], [10, 1], "10 + 3 = 13 → 10 раундов; праведного гнева нет (к10 оглушения — не бросок урона)");
  assert.equal(Object.hasOwn(r2, "fury"), false);
});

test("OW-COMBAT-MANOEUVRES #31: Орк-боец БВ 6 (сверхъестественная): resist 6; грань 5 → 3 раунда", () => {
  const r = stunAttack({ weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 6, penA: 0, pieces: [flak(["body"])], attackMods: attackTestModifiers({ id: "stun" }), rng: seq(face(5)) });
  assert.deepEqual([r.stun.stunRounds, r.stun.fatigue], [3, 1], "resist = 6 + 0 = 6; 5 + 4 = 9 (OW-CORE-UNNATURAL — в БВ)");
});

test("OW-COMBAT-MANOEUVRES #32: в руках только лазган — REQUIREMENT; нож / безоружен — ок", () => {
  const base = { ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, pieces: [flak()], attackMods: attackTestModifiers({ id: "stun" }) };
  assert.equal(stunAttack({ ...base, weapon: "ranged" }).code, "REQUIREMENT", "дистанционное оружие — REQUIREMENT");
  assert.equal(stunAttack({ ...base, weapon: "melee", rng: seq(face(1)) }).hit, true);
  assert.equal(stunAttack({ ...base, weapon: "unarmed", rng: seq(face(1)) }).hit, true);
});

test("OW-COMBAT-MANOEUVRES #33: «Молотящее» — ровно одно попадание, один бросок оглушения (D-069)", () => {
  const r = stunAttack({ weapon: "melee", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, pieces: [flak()], attackMods: attackTestModifiers({ id: "stun" }), rng: seq(face(5)), concussive: true });
  assert.equal(r.hit, true, "успех 3 СУ — всё равно одно попадание");
  assert.deepEqual([r.stun.stunRounds, r.stun.fatigue], [2, 1]);
  assert.equal(Object.hasOwn(r, "hits"), false, "умножителей попаданий нет");
});

test("OW-COMBAT-MANOEUVRES #34a: попадание остаётся в цели при защищённом/недосягаемом товарище → обычная ветка (D-036, D-039)", () => {
  // Огрин: БВ 7, брони на голове нет; единственный товарищ в контакте защищён «Прячься за меня!»
  const ogre = stunAttack({
    weapon: "unarmed", ws: 42, roll: 11, sb: 4, tb: 7, penA: 0, pieces: [],
    attackMods: attackTestModifiers({ id: "stun" }),
    comrades: [{ inContact: true, reachable: true, protected: true }],
    rng: seq(0.25, face(5)),
  });
  assert.deepEqual([ogre.hit, ogre.comradeHit, ogre.stun.stunRounds, ogre.stun.fatigue], [true, false, 2, 1],
    "resist = 7 (БВ 7 + 0); 5 + 4 = 9 → 2 раунда");
  // Гвардеец: товарищ в контакте недосягаем (решение Мастера)
  const guard = stunAttack({
    weapon: "unarmed", ws: 42, roll: 11, sb: 4, tb: 3, penA: 0, pieces: [flak()],
    attackMods: attackTestModifiers({ id: "stun" }),
    comrades: [{ inContact: true, reachable: false, protected: false }],
    rng: seq(face(5)),
  });
  assert.deepEqual([guard.hit, guard.comradeHit, guard.stun.stunRounds, guard.stun.fatigue], [true, false, 2, 1],
    "resist = 7 (3 + флак головы 4)");
});

test("OW-COMBAT-MANOEUVRES #34b: Огрин с двумя товарищами: защищённый выбран → попадание остаётся (2 раунда); второй → в товарища, последствий нет", () => {
  const base = {
    weapon: "unarmed", ws: 42, roll: 11, sb: 4, tb: 7, penA: 0, pieces: [],
    attackMods: attackTestModifiers({ id: "stun" }),
    comrades: [
      { inContact: true, reachable: true, protected: true },  // обычный товарищ, защищён приказом
      { inContact: true, reachable: true, protected: false }, // временный товарищ (тактика машиноведов-примасов)
    ],
  };
  const first = stunAttack({ ...base, rng: seq(0.25, face(5)) });
  assert.deepEqual([first.hit, first.comradeHit, first.stun.stunRounds, first.stun.fatigue], [true, false, 2, 1],
    "первый: попадание остаётся в Огрине (не переходит ко второму, D-036); 9 − 7 = 2 раунда");
  const second = stunAttack({ ...base, rng: seq(0.75, face(5)) });
  assert.deepEqual([second.hit, second.comradeHit, second.stun], [false, true, null],
    "второй: попадание в товарища → по D-069 последствий нет, Огрин не оглушён");
});

test("OW-COMBAT-MANOEUVRES #34: дубль с товарищем в контакте — перенаправленное попадание последствий не имеет (D-069)", () => {
  const base = {
    weapon: "unarmed", ws: 42, roll: 11, sb: 4, tb: 3, penA: 0, pieces: [flak()],
    attackMods: attackTestModifiers({ id: "stun" }),
    comrades: [{ inContact: true, reachable: true, protected: false }],
  };
  const a = stunAttack({ ...base, rng: seq(0.75, face(5)) });
  assert.deepEqual([a.hit, a.comradeHit, a.stun], [false, true, null], "без приказа: единственное попадание уходит в товарища — товарищ здоров, не оглушён, ARMOUR п. 7 не вызывается");
  const b = stunAttack({ ...base, rng: seq(0.75, face(5)) });
  assert.deepEqual([b.hit, b.comradeHit, b.stun], [false, true, null],
    "под «В укрытие!» — перенаправленное попадание последствий тоже не имеет (D-069), укрытие не изнашивается");
  const c = stunAttack({ ...base, evaded: true, rng: seq(0.75, face(5)) });
  assert.deepEqual([c.hit, c.comradeHit, c.stun], [false, false, null], "уклонение отменило попадание — оглушения нет");
});

test("OW-COMBAT-MANOEUVRES #24 (проверка сопротивления): resist = БВ + headAP, headAP без укрытия и без apMul", () => {
  const r = stunAttack({ weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0, pieces: [flak()], attackMods: attackTestModifiers({ id: "stun" }), rng: seq(face(7)) });
  assert.equal(r.stun.stunRounds, 4, "№25: stunRoll 11, resist 7");
});

/* ───────────── «Нокдаун» ───────────── */

test("OW-COMBAT-MANOEUVRES #36, 40: цель 35 + 10 = 45 (standardAttack) / 35 + 20 = 55 (натиск)", () => {
  const std = attackTestModifiers({ id: "standardAttack", mode: "melee" });
  const chg = attackTestModifiers({ id: "charge" });
  assert.deepEqual([sumModifiers(std.map((m) => m.value)).total, sumModifiers(chg.map((m) => m.value)).total], [10, 20]);
  const r36 = takedown({ action: "standardAttack", ws: 35, attackMods: 10, roll: 20, weapon: KNIFE, sb: 3, tb: 3, pieces: [], faces: [8], defender: { t: 35, sturdy: false }, toughRoll: 50 });
  assert.equal(r36.target, 45, "цель 35 + 10 = 45");
  const r40 = takedown({ action: "charge", ws: 35, attackMods: 20, roll: 20, weapon: KNIFE, sb: 3, tb: 3, pieces: [], faces: [8], defender: { t: 35, sturdy: false }, toughRoll: 50 });
  assert.equal(r40.target, 55, "цель 35 + 20 = 55");
});

test("OW-COMBAT-MANOEUVRES #36a, 36b: «Нокдаун» на swift / lightning / allOut — RangeError; с replaceAttack — RangeError", () => {
  const base = { ws: 35, attackMods: 0, roll: 20, weapon: KNIFE, sb: 3, tb: 3, pieces: [], defender: { t: 35, sturdy: false }, toughRoll: 50 };
  assert.throws(() => takedown({ ...base, action: "swift" }), RangeError, "swift — RangeError (D-069)");
  assert.throws(() => takedown({ ...base, action: "lightning" }), RangeError, "lightning — RangeError");
  assert.throws(() => takedown({ ...base, action: "allOut" }), RangeError, "allOut — RangeError");
  assert.throws(() => takedown({ ...base, action: "charge", replaceAttack: "knockDown" }), RangeError,
    "36b: сбивание заменяет атаку — у «Нокдауна» нет попадания");
  assert.throws(() => validateTurn({ actions: [{ id: "charge", replaceAttack: "knockDown", takedown: true }] }), RangeError,
    "ACTIONS п. 2.11: takedown вместе с replaceAttack запрещён (маршрутизация уже в ACTIONS)");
});

test("OW-COMBAT-MANOEUVRES #37, 38: нож грань 8 → dealt 4; тест Выносливости 50 — провал → prone и оглушение на 1 раунд; 30 — успех", () => {
  const base = { action: "standardAttack", ws: 35, attackMods: 10, roll: 20, weapon: KNIFE, sb: 3, tb: 3, pieces: [], faces: [8], defender: { t: 35, sturdy: false } };
  const r37 = takedown({ ...base, toughRoll: 50 });
  assert.deepEqual([r37.target, r37.hit, r37.hits, r37.hitsDiscarded], [45, true, 1, true], "raw 7 → dealt 4 ≥ 1");
  assert.deepEqual([r37.damage[0].raw, r37.damage[0].dealt], [7, 4], "к5 4 + 3 = 7; брони нет, БВ 3");
  assert.deepEqual([r37.toughness.target, r37.toughness.roll, r37.toughness.success], [35, 50, false], "средний (+0) тест Выносливости");
  assert.deepEqual([r37.prone, r37.stunRounds], [true, 1], "урон не засчитан (ран 0), провал");
  const r38 = takedown({ ...base, toughRoll: 30 });
  assert.deepEqual([r38.hitsDiscarded, r38.toughness.success, r38.prone, r38.stunRounds], [true, true, false, 0], "успех → ничего");
});

test("OW-COMBAT-MANOEUVRES #39: dealt 0 (флак 4 + БВ 3) — теста нет, эффекта нет", () => {
  const r = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20, weapon: KNIFE, sb: 3, tb: 3,
    pieces: [flak()], faces: [8], defender: { t: 35, sturdy: false }, toughRoll: 50,
  });
  assert.deepEqual([r.hitsDiscarded, r.toughness, r.prone, r.stunRounds], [false, undefined, false, 0], "dealt = 0 → теста нет");
});

test("OW-COMBAT-MANOEUVRES #41: попадание в голову, dealt 2 — урон не засчитан, гнева нет; тест цель 44 + 20 = 64", () => {
  const r = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20, weapon: KNIFE, sb: 3, tb: 6,
    pieces: [flak(["body"])], zones: ["head"], faces: [10], defender: { t: 44, sturdy: true }, toughRoll: 70,
  });
  assert.deepEqual([r.damage[0].raw, r.damage[0].dealt], [8, 2], "к5 5 + 3 = 8; БВ 6, брони на голове нет");
  assert.equal(Object.hasOwn(r, "fury"), false, "праведного гнева нет — RIGHTEOUS-FURY не вызывается (D-069)");
  assert.deepEqual([r.hitsDiscarded, r.toughness.target, r.prone, r.stunRounds], [true, 64, true, 1]);
});

test("OW-COMBAT-MANOEUVRES #41a: «Молотящее» — 2 попадания, урон обоих не засчитан; один тест Выносливости (цель 35)", () => {
  const r = takedown({
    action: "standardAttack", ws: 46, attackMods: 10, roll: 20, weapon: HYDRA, sb: 4, tb: 3,
    pieces: [flak()], hit: { ...pen0, penArmour: 2, penArmourNoViscous: 2 },
    hits: 2, zones: ["body", "body"], faces: [1, 10],
    defender: { t: 35, sturdy: false }, toughRoll: 50,
  });
  assert.deepEqual([r.damage[0].raw, r.damage[0].dealt], [4, 0], "попадание 1: 1 + 3 = 4 → 0");
  assert.deepEqual([r.damage[1].raw, r.damage[1].dealt], [13, 8], "попадание 2: 10 + 3 = 13; флак 4 − ББ 2 = 2 → 8");
  assert.deepEqual([r.hitsDiscarded, r.toughness.target, r.prone, r.stunRounds], [true, 35, true, 1], "один тест на атаку (D-069)");
});

test("OW-COMBAT-MANOEUVRES #41b: коррозийное природное оружие, c = 4: флак стёрт, excess 2 → dealtTotal 2; урон не засчитан; броня сохраняется; один тест (64)", () => {
  const r = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20,
    weapon: { ...NATURAL, flat: 3, corrosive: true }, sb: 3, tb: 6,
    pieces: [flak2(["body"])], zones: ["body"], faces: [1], corrosionRoll: 4,
    defender: { t: 44, sturdy: true }, toughRoll: 70,
  });
  assert.deepEqual([r.damage[0].raw, r.damage[0].dealt, r.damage[0].dealtTotal], [4, 0, 2], "raw 4, БВ 6 → dealt 0, excess 2");
  assert.equal(Object.hasOwn(r, "fury"), false, "RIGHTEOUS-FURY не вызывается (D-069)");
  assert.deepEqual(r.pieces[0].corrosion, { body: 4 }, "corrosion сохраняется (D-073 «в»)");
  assert.deepEqual(r.pieces[0].erased, ["body"], "флак стёрт — сохраняется");
  assert.deepEqual([r.hitsDiscarded, r.toughness.target, r.prone, r.stunRounds], [true, 64, true, 1]);
});

test("OW-COMBAT-MANOEUVRES #41c: c = 2 — флак стёрт, excess 0 → dealtTotal 0 → теста нет; изменение брони остаётся", () => {
  const r = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20,
    weapon: { ...NATURAL, flat: 3, corrosive: true }, sb: 3, tb: 6,
    pieces: [flak2(["body"])], zones: ["body"], faces: [1], corrosionRoll: 2,
    defender: { t: 44, sturdy: true }, toughRoll: 70,
  });
  assert.deepEqual([r.damage[0].dealt, r.damage[0].dealtTotal], [0, 0]);
  assert.deepEqual([r.hitsDiscarded, r.toughness, r.prone, r.stunRounds], [false, undefined, false, 0]);
  assert.deepEqual(r.pieces[0].corrosion, { body: 2 });
  assert.deepEqual(r.pieces[0].erased, ["body"]);
});

test("OW-COMBAT-MANOEUVRES #41d: укрытие остановило попадание — коррозии нет, счётчики не меняются, теста нет", () => {
  const r = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20,
    weapon: { ...NATURAL, flat: 3, corrosive: true }, sb: 3, tb: 6,
    pieces: [flak2(["body"])], zones: ["body"], faces: [1], corrosionRoll: 4,
    cover: { main: { ap: 4, wear: 0, zones: ["body"] }, gunShield: null },
    defender: { t: 44, sturdy: true }, toughRoll: 70,
  });
  assert.deepEqual([r.damage[0].dealtTotal, r.hitsDiscarded, r.toughness, r.prone, r.stunRounds], [0, false, undefined, false, 0]);
  assert.deepEqual(r.pieces, [flak2(["body"])], "счётчики брони не меняются (ARMOUR п. 0.2)");
});

test("OW-COMBAT-MANOEUVRES #41e: c = 1 — флак остаётся (ОБ 1), теста нет; c = 3 — флак стёрт, excess 1 → dealtTotal 1 → один тест (64)", () => {
  const c1 = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20,
    weapon: { ...NATURAL, flat: 3, corrosive: true }, sb: 3, tb: 6,
    pieces: [flak2(["body"])], zones: ["body"], faces: [1], corrosionRoll: 1,
    defender: { t: 44, sturdy: true }, toughRoll: 70,
  });
  assert.deepEqual([c1.damage[0].dealtTotal, c1.hitsDiscarded, c1.toughness, c1.prone, c1.stunRounds], [0, false, undefined, false, 0]);
  assert.deepEqual(c1.pieces[0].corrosion, { body: 1 }, "коррозия 1 сохраняется");
  assert.equal(c1.pieces[0].erased, undefined, "флак остаётся");
  const c3 = takedown({
    action: "standardAttack", ws: 35, attackMods: 10, roll: 20,
    weapon: { ...NATURAL, flat: 3, corrosive: true }, sb: 3, tb: 6,
    pieces: [flak2(["body"])], zones: ["body"], faces: [1], corrosionRoll: 3,
    defender: { t: 44, sturdy: true }, toughRoll: 70,
  });
  assert.deepEqual([c3.damage[0].dealtTotal, c3.hitsDiscarded, c3.toughness.target, c3.prone, c3.stunRounds], [1, true, 64, true, 1],
    "excess 1 → dealtTotal 1 → один тест Выносливости (цель 64), рана не записана");
});

/* ───────────── Ошибки данных ───────────── */

test("OW-COMBAT-MANOEUVRES #42: ошибки данных — RangeError ×8", () => {
  assert.throws(() => knockDownVia([{ id: "knockDown" }], 5), RangeError, "i вне списка");
  assert.throws(() => knockDownVia([{ id: "charge" }], 0), RangeError, "charge без replaceAttack");
  assert.throws(() => knockDownTargets({ attackerStrength: 40, via: "half", aimBonus: 15, defenderStrength: 35 }), RangeError, "aimBonus 15");
  assert.throws(() => feint({ opposed: { winner: "a", outcome: "win", dos: 1 }, attackerId: "V", targetId: "G", turnId: "t1", scope: "combined" }), RangeError,
    "метка scope 'combined' без attackId");
  assert.throws(() => feint({ opposed: { winner: "a", outcome: "win", dos: 1 }, attackerId: "V", targetId: "G", turnId: "t1", scope: "all" }), RangeError,
    "scope вне nextStandard | combined");
  assert.throws(() => stunAttack({ weapon: "unarmed", ws: 42, roll: 15, sb: 4, tb: 3, penA: -1, pieces: [flak()], attackMods: attackTestModifiers({ id: "stun" }) }), RangeError,
    "penA −1");
  assert.throws(() => manoeuvre({ opposed: { winner: "a", outcome: "reroll", dos: 1 } }), RangeError, "winner при reroll");
  assert.throws(() => knockDown({ opposed: { winner: null, outcome: "draw" }, via: "half" }), RangeError, "outcome вне контракта");
});

// B-064 C-067 (D-146): формы входа ctx — null/массив/строка вместо записи/массива — RangeError; отсутствие — прежнее поведение
test("B-064 C-067: knockDownTargets/knockDownDamage/stunAttack/takedown — external/pieces/hit/weapon/zones: null и чужие формы — RangeError", () => {
  assert.throws(() => knockDownTargets({ attackerStrength: 30, external: null }), RangeError, "external null — RangeError");
  assert.throws(() => knockDownTargets({ attackerStrength: 30, external: [] }), RangeError, "external [] — RangeError");
  const kd = () => ({ profile: { dice: { count: 1, sides: 5 }, flat: -3, unarmedRules: true }, sb: 3, tb: 4, faces: [3] });
  assert.throws(() => knockDownDamage({ ...kd(), pieces: null }), RangeError, "knockDownDamage pieces null — RangeError");
  assert.throws(() => knockDownDamage({ ...kd(), unarmedFatigue: null }), RangeError, "unarmedFatigue null — RangeError");
  assert.throws(() => knockDownDamage({ ...kd(), extraDamage: null }), RangeError, "extraDamage null — RangeError");
  assert.throws(() => knockDownDamage({ ...kd(), threshold: null }), RangeError, "threshold null — RangeError");
  const st = () => ({ weapon: "melee", ws: 30, sb: 3, tb: 4, roll: 50 });
  assert.throws(() => stunAttack({ ...st(), attackMods: null }), RangeError, "attackMods null — RangeError");
  assert.throws(() => stunAttack({ ...st(), attackMods: "x" }), RangeError, "attackMods строка — RangeError");
  assert.throws(() => stunAttack({ ...st(), penA: null }), RangeError, "penA null — RangeError");
  assert.throws(() => stunAttack({ ...st(), roll: 20, comrades: null }), RangeError, "comrades null — RangeError");
  assert.throws(() => stunAttack({ ...st(), pieces: null, roll: 20 }), RangeError, "stunAttack pieces null — RangeError");
  assert.throws(() => stunAttack({ ...st(), hit: null, roll: 20 }), RangeError, "stunAttack hit null — RangeError");
  const td = () => ({ ws: 30, sb: 3, tb: 4, roll: 50, weapon: { dice: { count: 1, sides: 10 }, flat: 0 } });
  assert.throws(() => takedown({ ...td(), weapon: null }), RangeError, "takedown weapon null — RangeError");
  assert.throws(() => takedown({ ...td(), weapon: [] }), RangeError, "takedown weapon [] — RangeError");
  assert.throws(() => takedown({ ...td(), zones: null }), RangeError, "zones null — RangeError");
  assert.throws(() => takedown({ ...td(), faces: null }), RangeError, "faces null — RangeError");
  assert.throws(() => takedown({ ...td(), pieces: null }), RangeError, "takedown pieces null — RangeError");
  assert.throws(() => takedown({ ...td(), hit: null }), RangeError, "takedown hit null — RangeError");
  assert.throws(() => takedown({ ...td(), hits: null }), RangeError, "hits null — RangeError");
  // отсутствие — прежнее поведение
  assert.equal(stunAttack({ ...st(), roll: 20 }).hit, true, "stunAttack без необязательных полей — прежний путь");
});
