/**
 * Тест-кейсы карточки OW-COMBAT-QUALITY-DAMAGE. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстура: к10 1к10, дистанционная одиночная атака класса basic с попаданием, dos 1, цель Вын 40 без
 * сверхъестественной Выносливости; броски костей передаются как исходные к10 (`rolls`), доп. кости «Точного» —
 * `accurateRolls` (форма входа — допущение отчёта C-011). Урон и гнев — через `damage.mjs` / `righteous-fury.mjs`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  resolveHit, accurateTestModifiers, accurateBonusCount, replacementTarget, reduceQualities, clampRating,
} from "../../system/module/data/quality-damage.mjs";
import { rawDamage, dealtDamage } from "../../system/module/data/damage.mjs";
import { resolveFury } from "../../system/module/data/righteous-fury.mjs";
import { critIncrement } from "../../system/module/data/critical.mjs";
import { attackTestModifiers } from "../../system/module/data/actions.mjs";

const sum = (list) => list.reduce((s, m) => s + m.value, 0);
/** Базовый вход попадания; o перекрывает поля. */
const hit = (o = {}) => resolveHit({
  profile: { n: 1, s: 10 }, rolls: [5], ranged: true, aimApplied: false, mode: "single",
  weaponClass: "basic", dos: 1, hit: true, t: 40, ...o,
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 1–5 («Разрывное», «Знаток цепного оружия», гнев по оставшимся)", () => {
  const r1 = hit({ rolls: [3, 8], tearing: true });
  assert.deepEqual([r1.dice, r1.faces.map((f) => f.face)], [[8], [8]], "1: отброшена 3");
  const r2 = hit({ profile: { n: 2, s: 10 }, rolls: [2, 9, 5], tearing: true });
  assert.deepEqual(r2.dice, [9, 5], "2");
  const r3 = hit({ rolls: [4, 7, 1], tearing: true, tearingExtra: 1 });
  assert.deepEqual(r3.dice, [7], "3: отброшены 1 и 4");
  assert.throws(() => hit({ tearingExtra: 1 }), RangeError, "4: tearingExtra без «Разрывного»");
  const r5 = hit({ rolls: [10, 2], tearing: true });
  assert.deepEqual(r5.faces, [{ face: 10, origin: "rolled", furyEligible: true }], "5: в гнев передана 10");
  assert.equal(resolveFury({ success: true, faces: r5.faces, dealt: 3, critRolls: [3] }).fury, true, "5: гнев");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 7a, 7b, 28a, 28c, 28g, 28h (к5 и ничьи: D-097 «а», D-099, D-102)", () => {
  const r7a = hit({ profile: { n: 1, s: 5 }, rolls: [9, 10], tearing: true });
  assert.deepEqual([r7a.dice, r7a.faces], [[5], [{ face: 10, origin: "rolled", furyEligible: true }]], "7a: отброшена 9, в гнев raw 10");
  const r7b1 = hit({ profile: { n: 1, s: 5 }, rolls: [4, 3], tearing: true });
  assert.deepEqual([r7b1.dice, r7b1.faces], [[2], [{ face: 4, origin: "rolled", furyEligible: true }]], "7b: к5 = 2 и 2 — отброшена 3 (raw 4 остаётся)");
  const r7b2 = hit({ profile: { n: 1, s: 5 }, rolls: [2, 5], tearing: true });
  assert.deepEqual([r7b2.dice, r7b2.faces], [[3], [{ face: 5, origin: "rolled", furyEligible: true }]], "7b: к5 = 1 и 3 — отброшена 2");
  const r28a = hit({ rolls: [1, 3], tearing: true, sourceSet: { pool: "weapon", index: 0 } });
  assert.deepEqual([r28a.dice, r28a.faces], [[10], [{ face: 10, origin: "setBySource", furyEligible: true }]], "28a: замена до отбрасывания");
  const r28a0 = hit({ rolls: [1, 3], tearing: true });
  assert.deepEqual(r28a0.dice, [3], "28a: без таланта отброшена 1");
  const r28c = hit({ profile: { n: 1, s: 5 }, rolls: [1, 9], tearing: true, sourceSet: { pool: "weapon", index: 0 } });
  assert.deepEqual([r28c.dice, r28c.faces], [[5], [{ face: 10, origin: "setBySource", furyEligible: true }]], "28c: обе к5 = 5 — отброшена 9 (заменённая считается к10 = 10, D-102)");
  const r28g = hit({ rolls: [1, 10], tearing: true, sourceSet: { pool: "weapon", index: 0 } });
  assert.deepEqual(r28g.faces, [{ face: 10, origin: "setBySource", furyEligible: true }], "28g: face и furyFace равны — отброшена натуральная 10 (originRank 0)");
  assert.equal(dealtDamage({ raw: rawDamage({ dice: r28g.dice, flat: 5 }).raw, pen: 4, armour: 4, tb: 3 }).dealt, 12, "28g: 10 + 5 − 0 − 3 = 12 (ББ 4 ≥ ОБ 4)");
  assert.equal(resolveFury({ success: true, faces: r28g.faces, dealt: 12, critRolls: [3] }).fury, true, "28g: гнев");
  const r28h = hit({ profile: { n: 1, s: 5 }, rolls: [1, 9], tearing: true, sourceSet: { pool: "weapon", index: 0 } });
  const rawH = rawDamage({ dice: r28h.dice, flat: 2 });
  const dealtH = dealtDamage({ raw: rawH.raw, armour: 4, pen: 0, tb: 3 }).dealt;
  assert.equal(dealtH, 0, "28h: 5 + 2 − 4 − 3 = 0");
  const furyH = resolveFury({ success: true, faces: r28h.faces, dealt: dealtH });
  assert.deepEqual([furyH.fury, furyH.write, furyH.ignoreArmourAndTB], [true, 1, true], "28h: минимум урона гнева (FURY), без D-102 осталась бы 9 без гнева");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 6–10, 28e («Проверенное», «Примитивное», порядок D-093 «г»)", () => {
  assert.deepEqual([hit({ rolls: [2], proven: 3 }).dice, hit({ rolls: [1], proven: 3 }).dice, hit({ rolls: [5], proven: 3 }).dice],
    [[3], [3], [5]], "6");
  const r7 = hit({ profile: { n: 1, s: 5 }, rolls: [3], proven: 3 });
  assert.deepEqual([r7.dice, r7.faces], [[3], [{ face: 3, origin: "rolled", furyEligible: true }]], "7: к5 = 2 → 3; в гнев идёт raw 3 (D-014)");
  assert.deepEqual([hit({ rolls: [9], primitive: 7 }).dice, hit({ rolls: [10], primitive: 7 }).faces],
    [[7], [{ face: 10, origin: "rolled", furyEligible: true }]], "8: значение 7, гнев по грани 10");
  assert.deepEqual([hit({ rolls: [2], primitive: 3, proven: 7 }).dice, hit({ rolls: [9], primitive: 3, proven: 7 }).dice],
    [[7], [7]], "9: сначала потолок, затем пол (D-093 «г»)");
  const r10 = hit({ rolls: [2, 4], tearing: true, proven: 5 });
  assert.deepEqual(r10.dice, [5], "10: отброшена 2, оставшаяся 4 → 5");
  const r28e = hit({ rolls: [1], primitive: 7, sourceSet: { pool: "weapon", index: 0 } });
  assert.deepEqual([r28e.dice, r28e.faces], [[7], [{ face: 10, origin: "setBySource", furyEligible: true }]],
    "28e: значение 7 (замена → 10 → «Примитивное»), гнев по furyFace 10");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 11–13, 25, 25a (сведение источников D-093 «в», вычисляемый рейтинг D-097 «б»)", () => {
  assert.deepEqual(reduceQualities({ proven: [2, 3] }), { proven: 3, primitive: null, felling: null }, "11: наибольший, не 5");
  assert.equal(reduceQualities({ felling: [4, 2] }).felling, 4, "12");
  assert.equal(reduceQualities({ primitive: [8, 6] }).primitive, 6, "13: наименьший");
  assert.deepEqual(reduceQualities({}), { proven: null, primitive: null, felling: null });
  assert.throws(() => reduceQualities({ proven: [0] }), RangeError);
  assert.throws(() => reduceQualities({ primitive: [11] }), RangeError);
  assert.throws(() => reduceQualities({ felling: [0] }), RangeError);
  assert.equal(clampRating(10 - 10), 1, "25: «Примитивное (10−X)», ПР 10 → 1");
  assert.equal(clampRating(13), 10, "25: «Проверенное (X)», ПР 13 → 10");
  assert.equal(clampRating(10 - 8), 2, "25a: ограничен итог выражения (2), не clamp(X) = 8");
  assert.equal(clampRating(10 - 9), 1, "25a: ПР 9 → 1");
  assert.equal(clampRating(10 - 13), 1, "25a: ПР 13 → 1");
  assert.throws(() => clampRating(1.5), RangeError);
  assert.deepEqual(hit({ rolls: [7], primitive: clampRating(10 - 10) }).dice, [1], "25: грань 7 → 1");
  assert.deepEqual(hit({ rolls: [2], proven: clampRating(13) }).dice, [10], "25: грань 2 → 10");
  assert.deepEqual(hit({ rolls: [7], primitive: clampRating(10 - 8) }).dice, [2], "25a: грань 7 → 2");
  assert.deepEqual(hit({ rolls: [8], primitive: clampRating(10 - 9) }).dice, [1], "25a: грань 8 → 1");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 14–18, 26, 27 («Точное»: +10 к тесту, доп. кости)", () => {
  assert.deepEqual(accurateTestModifiers({ accurate: true, ranged: true, aimApplied: true }),
    [{ source: "accurate", value: 10 }], "14: +10 «Точного» сверх прицела");
  assert.equal(sum(attackTestModifiers({ id: "standardAttack", mode: "ranged", aim: 10 })) + 10, 30,
    "14: +10 (стандартная) +10 (прицел) +10 («Точное»)");
  const cnt = (o) => accurateBonusCount({ accurate: true, ranged: true, aimApplied: true, mode: "single", weaponClass: "basic", hit: true, ...o });
  assert.deepEqual([1, 3, 5, 8].map((dos) => cnt({ dos })), [0, 1, 2, 2], "15: 0 / 1 / 2 / 2 (максимум 2к10)");
  assert.deepEqual([cnt({ dos: 4, aimApplied: false }), accurateTestModifiers({ accurate: true, ranged: true, aimApplied: false })],
    [0, []], "16: без прицеливания ни +10, ни костей");
  assert.equal(cnt({ dos: 4, mode: "semiAuto" }), 0, "17: короткая очередь — доп. костей нет");
  assert.deepEqual(accurateTestModifiers({ accurate: true, ranged: true, aimApplied: true, mode: "semiAuto" }),
    [{ source: "accurate", value: 10 }], "17: +10 к тесту при любом режиме");
  assert.equal(cnt({ dos: 4, weaponClass: "pistol" }), 0, "18: пистолет — костей нет");
  assert.equal(cnt({ dos: 4, weaponClass: "pistol", accurateAsBasic: true }), 2, "18: «Профессиональный стрелок» — 2к10");
  assert.equal(cnt({ dos: 4, hit: false }), 0, "5.2: промах — костей нет");
  assert.throws(() => accurateBonusCount({ accurate: true, ranged: false, aimApplied: true, mode: "single", weaponClass: "basic", hit: true, dos: 4 }),
    RangeError, "5.2: «Точное» у профиля не дальнобойного");
  assert.throws(() => hit({ accurate: true, ranged: false, aimApplied: true, dos: 2, weaponClass: "basic" }), RangeError,
    "26: профиль ближнего боя класса basic с «Точным» — RangeError");
  const h27a = hit({ rolls: [7], accurate: true, aimApplied: true, dos: 4, accurateRolls: [10, 4] });
  const h27b = hit({ rolls: [7], accurate: true, aimApplied: true, dos: 4, accurateRolls: [2, 9] });
  assert.deepEqual([h27a.accurateDice, h27b.accurateDice], [[10, 4], [2, 9]], "27: каждое попадание — свои 2к10 «Точного»");
  assert.deepEqual(h27a.faces.map((f) => f.furyEligible), [true, false, false], "27: кости «Точного» — furyEligible false");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 19, 20, 28f (кости «Точного» отдельны: D-093 «б»)", () => {
  const r19 = hit({ rolls: [6, 2], tearing: true, proven: 5, accurate: true, aimApplied: true, dos: 4, accurateRolls: [10, 3] });
  assert.deepEqual(r19.dice, [6], "19: отброшена 2; 6 ≥ 5 — «Проверенное» не меняет");
  assert.deepEqual(r19.accurateDice, [10, 3], "19: доп. кости 10 и 3 без изменений и не отбрасываются");
  assert.deepEqual(r19.faces.map((f) => f.furyEligible), [true, false, false], "19: гнев только по грани 6 оружия → нет");
  assert.equal(rawDamage({ dice: r19.dice, flat: 13 }).raw, 19, "19: raw = 6 + 13 + flat");
  assert.deepEqual(replacementTarget(r19, 0), { pool: "weapon", index: 0 });
  assert.throws(() => replacementTarget(r19, 1), RangeError, "20: замена доп. кости «Точного» — ошибка данных");
  assert.throws(() => replacementTarget(r19, 3), RangeError, "20: индекс вне костей");
  const r28f = hit({ rolls: [3], accurate: true, aimApplied: true, dos: 2, accurateRolls: [1], sourceSet: { pool: "accurate", index: 0 } });
  assert.deepEqual([r28f.dice, r28f.accurateDice], [[3], [10]], "28f: доп. кость 10 (furyEligible false)");
  assert.deepEqual(r28f.faces,
    [{ face: 3, origin: "rolled", furyEligible: true }, { face: 10, origin: "setBySource", furyEligible: false }],
    "28f: гнева от доп. кости нет");
  const rawF = rawDamage({ dice: r28f.dice, flat: 4 + 10 });
  assert.equal(dealtDamage({ raw: rawF.raw, pen: 3, armour: 4, tb: 3 }).dealt, 13, "28f: 3 + 10 + 4 = 17 → 17 − (4 − 3) − 3 = 13");
  assert.equal(resolveFury({ success: true, faces: r28f.faces, dealt: 13 }).fury, false, "28f: гнева нет");
  const r28f0 = hit({ rolls: [3], accurate: true, aimApplied: true, dos: 2, accurateRolls: [1] });
  assert.equal(dealtDamage({ raw: rawDamage({ dice: r28f0.dice, flat: 4 + 1 }).raw, pen: 3, armour: 4, tb: 3 }).dealt, 4,
    "28f: без таланта 3 + 1 + 4 − 1 − 3 = 4");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 21, 21a, 22 («Разящее»: tb для DAMAGE и «Каменной стены»)", () => {
  assert.deepEqual([hit({ felling: 4, t: 40, ut: 2 }).tb, hit({ felling: 4, t: 40, ut: 6 }).tb, hit({ felling: 4, t: 40, ut: 0 }).tb],
    [4, 6, 4], "21: уменьшена только сверхъестественная часть");
  assert.equal(hit({ t: 44, ut: 2 }).tb, 6, "21a: без «Разящего» tb 4 + 2 = 6 (не NaN)");
  const r22 = hit({ felling: 2, t: 34, ut: 2 });
  assert.equal(r22.tb, 3, "22: tb 3");
  assert.equal(critIncrement({ overflow: 5, attack: { kind: "melee" }, target: { trueGrit: true, tb: r22.tb } }), 2,
    "22: «Каменная стена» — critAdded max(1, 5 − 3) = 2");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 22o, 22p, 28 (кость приказа D-112 «а», «Смерть служит праведникам»)", () => {
  const r22o = hit({ rolls: [7], orderDie: { raw: 1 }, sourceSet: { pool: "orderBonus", index: 0 } });
  assert.deepEqual([r22o.dice, r22o.dicePools], [[7, 5], ["weapon", "orderBonus"]], "22o: к5 приказа → 5");
  assert.deepEqual(r22o.faces, [
    { face: 7, origin: "rolled", furyEligible: true },
    { face: 10, origin: "setBySource", furyEligible: true },
  ], "22o: гнев по заменённой кости приказа");
  assert.equal(rawDamage({ dice: r22o.dice, dicePools: r22o.dicePools, flat: 3 }).raw, 15, "22o: raw 15");
  assert.equal(dealtDamage({ raw: 15, armour: 4, pen: 6, tb: 3 }).dealt, 12, "22o: ОБ 4 − ББ 6 → 0; БВ 3 → 12");
  assert.equal(resolveFury({ success: true, faces: r22o.faces, dealt: 12, critRolls: [3] }).fury, true, "22o: гнев");
  assert.throws(() => hit({ rolls: [7], orderDie: { raw: 2 }, sourceSet: { pool: "orderBonus", index: 0 } }),
    RangeError, "22p: талант недоступен (raw ≠ 1)");
  const r22p = hit({ rolls: [7], orderDie: { raw: 2 } });
  assert.deepEqual([r22p.dice, r22p.dicePools], [[7, 1], ["weapon", "orderBonus"]], "22p: без замены к5 = 1");
  assert.equal(dealtDamage({ raw: rawDamage({ dice: r22p.dice, flat: 3 }).raw, armour: 4, pen: 6, tb: 3 }).dealt, 8, "22p: raw 11 → 8 урона");
  const r28 = hit({ rolls: [1], sourceSet: { pool: "weapon", index: 0 } });
  assert.deepEqual([r28.dice, r28.faces], [[10], [{ face: 10, origin: "setBySource", furyEligible: true }]], "28: единица → 10");
  assert.equal(dealtDamage({ raw: rawDamage({ dice: r28.dice, flat: 3 }).raw, armour: 4, pen: 0, tb: 3 }).dealt, 6, "28: 10 + 3 − 4 − 3 = 6");
  assert.equal(resolveFury({ success: true, faces: r28.faces, dealt: 6, critRolls: [3] }).fury, true, "28: гнев");
  const r28n = hit({ rolls: [1] });
  assert.deepEqual([r28n.dice, dealtDamage({ raw: rawDamage({ dice: r28n.dice, flat: 3 }).raw, armour: 4, pen: 0, tb: 3 }).dealt],
    [[1], 0], "28: без таланта — [1], урона нет");
  assert.equal(resolveFury({ success: true, faces: r28n.faces, dealt: 0 }).fury, false, "28: гнева нет");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейсы 23, 23a (замена ступенями — стык DAMAGE шаг 1, D-097 «в»)", () => {
  const r23 = hit({ rolls: [4], primitive: 7 });
  const t23 = replacementTarget(r23, 0);
  assert.deepEqual(t23, { pool: "weapon", index: 0 });
  assert.equal(rawDamage({ dice: r23.dice, dos: 9, replaceIndex: t23.index, primitive: r23.primitive, proven: r23.proven }).values[0],
    7, "23: заменённая кость ограничена «Примитивным» → 7");
  const r23a = hit({ rolls: [2], proven: 3 });
  assert.equal(rawDamage({ dice: r23a.dice, dos: 1, replaceIndex: 0, primitive: r23a.primitive, proven: r23a.proven }).values[0],
    3, "23a: dos 1 → «Проверенное (3)» → 3");
  const r23b = hit({ rolls: [2], primitive: 3, proven: 7 });
  assert.equal(rawDamage({ dice: r23b.dice, dos: 2, replaceIndex: 0, primitive: r23b.primitive, proven: r23b.proven }).values[0],
    7, "23a: dos 2 → 7 (побеждает «Проверенное»)");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейс 28b, 28d (замена источником: к5 только к10 = 1; только дистанционная)", () => {
  const r28b = hit({ profile: { n: 1, s: 5 }, rolls: [1], sourceSet: { pool: "weapon", index: 0 } });
  assert.deepEqual([r28b.dice, r28b.faces], [[5], [{ face: 10, origin: "setBySource", furyEligible: true }]],
    "28b: к10 = 1 → к5 значение 5, гнев (setBySource)");
  assert.throws(() => hit({ profile: { n: 1, s: 5 }, rolls: [2], sourceSet: { pool: "weapon", index: 0 } }),
    RangeError, "28b: к5 = 1 от к10 = 2 не подходит (D-099 «б»)");
  assert.throws(() => hit({ rolls: [1], ranged: false, sourceSet: { pool: "weapon", index: 0 } }),
    RangeError, "28d: цепной меч — только дистанционная атака");
  assert.throws(() => hit({ rolls: [4], sourceSet: { pool: "weapon", index: 0 } }),
    RangeError, "28d: лазган, грань 4 — только «1»");
});

test("OW-COMBAT-QUALITY-DAMAGE: кейс 24 и ошибки данных п. 0 (RangeError)", () => {
  assert.throws(() => hit({ proven: 0 }), RangeError, "24: «Проверенное (0)»");
  assert.throws(() => hit({ felling: -1 }), RangeError, "24: «Разящее (−1)»");
  assert.throws(() => hit({ profile: { n: 0, s: 10 }, rolls: [] }), RangeError, "24: n 0");
  assert.throws(() => hit({ profile: { n: 1.5, s: 10 }, rolls: [5] }), RangeError, "24: n 1.5");
  assert.throws(() => hit({ proven: 11 }), RangeError, "рейтинг вне 1–10");
  assert.throws(() => hit({ primitive: 0 }), RangeError, "рейтинг вне 1–10");
  assert.throws(() => hit({ rolls: [0] }), RangeError, "raw вне 1–10");
  assert.throws(() => hit({ rolls: [1, 2] }), RangeError, "rolls: длина ≠ k");
  assert.throws(() => hit({ rolls: [1], accurate: true, aimApplied: true, dos: 2, accurateRolls: [3, 4] }), RangeError,
    "accurateRolls: длина ≠ m");
  assert.throws(() => hit({ rolls: [1], accurate: true, aimApplied: true, dos: 2 }), RangeError, "m > 0 без accurateRolls");
  assert.throws(() => hit({ accurateRolls: [5] }), RangeError, "accurateRolls без прав на доп. кости");
  assert.throws(() => hit({ tearing: true, tearingExtra: 2, rolls: [1, 2, 2] }), RangeError, "tearingExtra вне {0, 1}");
  assert.throws(() => hit({ sourceSet: { pool: "grenade", index: 0 } }), RangeError, "pool вне списка");
  assert.throws(() => hit({ rolls: [1], sourceSet: { pool: "weapon", index: 1 } }), RangeError, "index вне костей");
  assert.throws(() => hit({ rolls: [1], sourceSet: { pool: "orderBonus", index: 0 } }), RangeError, "orderBonus без orderDie");
  assert.throws(() => hit({ rolls: [1], orderDie: { raw: 1 }, sourceSet: { pool: "orderBonus", index: 1 } }), RangeError,
    "index ≠ 0 у кости приказа");
  assert.throws(() => hit({ rolls: [1], orderDie: { raw: 1 }, sourceSet: { pool: "orderBonus", index: 0 }, ranged: false }),
    RangeError, "sourceSet при ranged = false");
  assert.throws(() => hit({ rolls: [1], accurate: true, aimApplied: true, dos: 2, accurateRolls: [1], sourceSet: { pool: "accurate", index: 1 } }),
    RangeError, "index вне доп. костей «Точного»");
});

// B-064 C-068 (критерии Q-263): верхние записи и поля — null/чужие формы — RangeError;
// felling/proven/primitive: null — «рейтинга нет» (выход reduceQualities) — прежнее поведение
test("OW-COMBAT-QUALITY-DAMAGE B-064/C-068: верхние записи, profile/rolls/accurateRolls/sourceSet/orderDie — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { proven: [3] }), "sources", 7]) {
    assert.throws(() => reduceQualities(bad), RangeError, `reduceQualities ${String(typeof bad)} — RangeError`);
    assert.throws(() => accurateTestModifiers(bad), RangeError, `accurateTestModifiers ${String(typeof bad)} — RangeError`);
    assert.throws(() => accurateBonusCount(bad), RangeError, `accurateBonusCount ${String(typeof bad)} — RangeError`);
    assert.throws(() => resolveHit(bad), RangeError, `resolveHit ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => replacementTarget(null, 0), RangeError, "replacementTarget hit null — RangeError");
  assert.throws(() => replacementTarget(Object.assign([], { pools: [], values: [] }), 0), RangeError, "replacementTarget hit-массив — RangeError");
  assert.throws(() => resolveHit({ profile: null, rolls: [5] }), (e) => e instanceof RangeError && e.message.includes("ctx.profile должен быть"), "profile null — RangeError формы (мутация «вернуть ?? {}» даёт другой отказ — падает)");
  assert.throws(() => resolveHit({ profile: { n: 1, s: 10 }, rolls: [5], tearingExtra: null }), RangeError, "tearingExtra null — RangeError");
  assert.throws(() => resolveHit({ profile: { n: 1, s: 10 }, rolls: [5], accurateRolls: null, accurate: true, ranged: true, aimApplied: true, mode: "single", hit: true, dos: 4 }), RangeError, "accurateRolls null — RangeError");
  assert.throws(() => resolveHit({ profile: { n: 1, s: 10 }, rolls: [5], sourceSet: null }), RangeError, "sourceSet null — RangeError");
  assert.throws(() => resolveHit({ profile: { n: 1, s: 10 }, rolls: [5], orderDie: null }), RangeError, "orderDie null — RangeError");
  assert.throws(() => reduceQualities({ proven: null }), RangeError, "sources.proven null — RangeError (мутация «вернуть ?? []» падает)");
  const hit = resolveHit({ profile: { n: 1, s: 10 }, rolls: [7], ranged: false, aimApplied: false, hit: true, mode: "single", t: 4 });
  assert.deepEqual(replacementTarget(hit, 0), { pool: "weapon", index: 0 }, "корректный вход — прежнее поведение");
  assert.deepEqual(reduceQualities({}), { proven: null, primitive: null, felling: null }, "пустые источники — прежнее поведение (null = «рейтинга нет» на выходе)");
  assert.deepEqual(reduceQualities({ proven: [2, 5] }).proven, 5, "сведение источников — прежнее поведение");
});
