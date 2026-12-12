/**
 * Тест-кейсы карточки OW-COMBAT-CIRCUMSTANCES (боевые условия: полосы дистанции, допустимость атаки,
 * вовлечённость, модификаторы условий к тестам ББ/ДБ/избегания/«Скрытности», беспомощная цель).
 * Ожидания — из таблицы «Тест-кейсы» карточки дословно. Фикстуры карточки:
 * Йоханссон — ДБ 45, лазган (100 м, «Основное»); Гвардеец — ББ 35 (бонус 3), ДБ 35, Сил 35 (БС 3),
 * лазпистолет (30 м, «Пистолет»), нож (1к5 Р); цель К — культист, флак 4 на торс, БВ 3.
 * Если не сказано иное: флаги условий false, numbers = null, terrain = 'none'.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  rangeBand, attackPermission, engaged, isEngaged, meleeParticipants,
  circumstanceModifiers, resolveOpposedVsHelpless,
} from "../../system/module/data/circumstances.mjs";
import { resolveForcedTest } from "../../system/module/dice/auto.mjs";

/* ───────────── фикстуры ───────────── */

const sum = (ms) => ms.reduce((s, m) => s + m.value, 0);
const val = (ms, id) => ms.find((m) => m.id === id)?.value;
const T = (over = {}) => ({
  unaware: false, stunned: false, prone: false, helpless: false, size: undefined,
  engaged: false, engagedWithSelf: false, meleeHasDisabled: false, obscured: false, dim: false,
  fullyConcealed: false, ...over,
});
const SELF = (over = {}) => ({ prone: false, highGround: false, terrain: "none", hiddenIn: "none", ...over });
const ENV = (over = {}) => ({ darkness: false, weather: false, ...over });
const GRANT = (kind, source, over = {}) => ({ kind, source, ...over });
const RANGE = (band, over = {}) => ({ band, pistolInMelee: false, traitBand: band, shortRange: false, ...over });
const G = (bonus) => ({ wsBonus: bonus });

/* ───────────── п. 1: полоса дистанции (кейсы 3, 4, 5, 5a, 5b, 30) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #3: полосы лазгана 100 м — границы; в упор +30, не +40; 401 м → OUT_OF_RANGE", () => {
  const bands = [2, 3, 49.9, 50, 200, 200.5, 300, 301, 400, 401].map((d) => rangeBand({ distance: d, range: 100 }).band);
  assert.deepEqual(bands,
    ["pointBlank", "short", "short", "normal", "normal", "long", "long", "extreme", "extreme", "outOfRange"],
    "3: pointBlank/short/short/normal/normal/long/long/extreme/extreme/outOfRange");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: RANGE("pointBlank"), target: T() }).modifiers.find((m) => m.id === "range").value, 30,
    "3: в упор +30, не +40 (D-080 «а»)");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: false, pistol: false, band: "outOfRange" }),
    { ok: false, code: "OUT_OF_RANGE" }, "3: 401 м → OUT_OF_RANGE");
});

test("OW-COMBAT-CIRCUMSTANCES #4: условное оружие 4 м (pbLimit 1): 1 / 1,5 / 2 / 8 / 8,5", () => {
  const bands = [1, 1.5, 2, 8, 8.5].map((d) => rangeBand({ distance: d, range: 4 }).band);
  assert.deepEqual(bands, ["pointBlank", "short", "normal", "normal", "long"], "4: pointBlank/short/normal/normal/long");
});

test("OW-COMBAT-CIRCUMSTANCES #5: условное оружие 6 м (pbLimit 2): 2 / 2,5 / 3", () => {
  const bands = [2, 2.5, 3].map((d) => rangeBand({ distance: d, range: 6 }).band);
  assert.deepEqual(bands, ["pointBlank", "short", "normal"], "5: pointBlank/short/normal");
});

test("OW-COMBAT-CIRCUMSTANCES #5b: лазерный резак 2 м (pbLimit 1): 0,9 → shortRange true; 1 → shortRange false; +30 в обоих", () => {
  const r09 = rangeBand({ distance: 0.9, range: 2 });
  assert.deepEqual([r09.band, r09.shortRange], ["pointBlank", true], "5b: 0,9 м — pointBlank, shortRange true");
  const r1 = rangeBand({ distance: 1, range: 2 });
  assert.deepEqual([r1.band, r1.shortRange], ["pointBlank", false], "5b: ровно 1 м — pointBlank, shortRange false (ревью 2)");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: r09, target: T() }).modifiers.find((m) => m.id === "range").value, 30,
    "5b: модификатор упора +30");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: r1, target: T() }).modifiers.find((m) => m.id === "range").value, 30,
    "5b: и на ровно 1 м +30");
});

test("OW-COMBAT-CIRCUMSTANCES #5a: мельтаган 20 м: 2 / 9,9 / 10 — band и shortRange (PEN по геометрии, не traitBand)", () => {
  const r2 = rangeBand({ distance: 2, range: 20 });
  assert.deepEqual([r2.band, r2.shortRange], ["pointBlank", true], "5a: 2 м — pointBlank, shortRange true");
  const r99 = rangeBand({ distance: 9.9, range: 20 });
  assert.deepEqual([r99.band, r99.shortRange], ["short", true], "5a: 9,9 м — short, true");
  const r10 = rangeBand({ distance: 10, range: 20 });
  assert.deepEqual([r10.band, r10.shortRange], ["normal", false], "5a: 10 м — normal, false (ББ по PEN: 24 / 24 / 12)");
});

test("OW-COMBAT-CIRCUMSTANCES #30: приказ ратлингов (rangeShift), лазган: 350 / 450 / 250 → long / extreme / long", () => {
  const grants = [GRANT("rangeShift", "ratlingOrder")];
  assert.deepEqual(rangeBand({ distance: 350, range: 100, grants }).band, "long", "30: 350 → long");
  assert.deepEqual(rangeBand({ distance: 450, range: 100, grants }).band, "extreme", "30: 450 → extreme, стрелять можно");
  assert.deepEqual(rangeBand({ distance: 250, range: 100, grants }).band, "long", "30: 250 → long");
  assert.deepEqual(rangeBand({ distance: 450, range: 100 }).band, "outOfRange", "30: без гранта 450 → outOfRange");
});

/* ───────────── п. 2: допустимость атаки (кейсы 6–10b) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #6: Гвардеец вовлечён с К, лазпистолет, distance 1 — ok, без модификатора дистанции и без −20", () => {
  const rb = rangeBand({ distance: 1, range: 30, attackerEngaged: true, pistol: true });
  assert.deepEqual([rb.band, rb.pistolInMelee, rb.traitBand], ["pointBlank", true, "pointBlank"], "6: band/traitBand pointBlank");
  const cm = circumstanceModifiers({ test: "rangedAttack", range: rb, target: T({ engaged: true, engagedWithSelf: true }) });
  assert.deepEqual(cm.modifiers, [], "6: модификатора дистанции нет (pistolInMelee); −20 нет (engagedWithSelf, D-080 «д»)");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: true, band: rb.band }), { ok: true }, "6: стрельба из пистолета в ближнем бою разрешена");
});

test("OW-COMBAT-CIRCUMSTANCES #7: из лазпистолета по не вовлечённой Ф: 20 м — ok, band normal; 121 м — OUT_OF_RANGE", () => {
  const rb = rangeBand({ distance: 20, range: 30, attackerEngaged: true, pistol: true });
  assert.deepEqual(rb.band, "normal", "7: band normal");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: true, band: rb.band }), { ok: true }, "7: ok, модификатора дистанции нет");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: true, band: "outOfRange" }),
    { ok: false, code: "OUT_OF_RANGE" }, "7: 121 > 4 × 30");
});

test("OW-COMBAT-CIRCUMSTANCES #8: Гвардеец вовлечён: лазган → ENGAGED_RANGED; фраг-граната → ENGAGED_RANGED; «Бич Божий» → ok", () => {
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: false, band: "normal" }),
    { ok: false, code: "ENGAGED_RANGED" }, "8: лазган из ближнего боя");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: false, band: "normal", grants: [] }),
    { ok: false, code: "ENGAGED_RANGED" }, "8: бросок фраг-гранаты — не пистолет");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: false, band: "normal", grants: [GRANT("rangedWhileEngaged", "scourgeOfGod")] }),
    { ok: true }, "8: грант rangedWhileEngaged [Ц38]");
});

test("OW-COMBAT-CIRCUMSTANCES #9: Гвардеец не вовлечён с К: атака ножом → NOT_ENGAGED", () => {
  assert.deepEqual(attackPermission({ kind: "melee", attackerEngaged: false, engagedWithTarget: false, targetAdjacentUnconscious: false }),
    { ok: false, code: "NOT_ENGAGED" }, "9: атака ножом без вовлечённости");
});

test("OW-COMBAT-CIRCUMSTANCES #10a: рядом только враг без сознания — не вовлечён (выстрел разрешён); в сознании — вовлечён", () => {
  const unconscious = { hostile: true, adjacent: true, conscious: false };
  const conscious = { hostile: true, adjacent: true, conscious: true };
  const guard = { hostile: true, adjacent: true, conscious: true };
  assert.deepEqual(engaged(guard, unconscious), false, "10a: D-118 «г» — без сознания не вовлекает");
  assert.deepEqual(isEngaged(guard, [unconscious]), false, "10a: Гвардеец не вовлечён");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: false, pistol: false, band: "normal" }), { ok: true },
    "10a: выстрел из лазгана по другой цели разрешён");
  assert.deepEqual(isEngaged(guard, [conscious]), true, "10a: тот же враг в сознании — вовлечён");
  assert.deepEqual(attackPermission({ kind: "ranged", attackerEngaged: true, pistol: false, band: "normal" }),
    { ok: false, code: "ENGAGED_RANGED" }, "10a: ограничения стрельбы вовлечённого");
});

test("OW-COMBAT-CIRCUMSTANCES #10b: атака ножом по врагу без сознания рядом — разрешена; беспомощная цель — автоуспех, 3 СУ", () => {
  assert.deepEqual(attackPermission({ kind: "melee", attackerEngaged: false, engagedWithTarget: false, targetAdjacentUnconscious: true }),
    { ok: true }, "10b: canMeleeTarget (ревью Q-119, D-118 «г»)");
  const cm = circumstanceModifiers({ test: "meleeAttack", target: T({ helpless: true }), attacker: G(3) });
  assert.deepEqual(cm.forced, { success: true, degrees: 3 }, "10b: автоуспех, 3 СУ (п. 5)");
  assert.deepEqual(cm.damageRolls, 2, "10b: два броска урона (D-080 «е»)");
});

/* ───────────── п. 3: вовлечённость (кейс 21, выходы для других карточек) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES п. 3: engaged/isEngaged/meleeParticipants — выходы для других карточек", () => {
  const g = { hostile: true, adjacent: true, conscious: true };
  const k = { hostile: true, adjacent: true, conscious: true };
  const ally = { hostile: false, adjacent: true, conscious: true };
  assert.deepEqual(engaged(g, k), true, "враждебны и рядом — вовлечены");
  assert.deepEqual(engaged(g, ally), false, "союзник не вовлекает");
  assert.deepEqual(isEngaged(k, [g, ally]), true, "engaged(x) — существует враг");
  assert.deepEqual(meleeParticipants(k, [g, ally]), [k, g], "meleeParticipants — цель и все, кто с ней вовлечён");
});

/* ───────────── п. 4.1–4.2: дистанция и условия цели (кейсы 1, 2, 10–15, 22) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #1: пример книги — short +10, obscured −20; итог 45 + 10 + 10 + 10 − 20 = 55", () => {
  const rb = rangeBand({ distance: 30, range: 100 });
  assert.deepEqual([rb.band, rb.shortRange], ["short", true], "1: п. 1 — short");
  const cm = circumstanceModifiers({ test: "rangedAttack", range: rb, target: T({ obscured: true }) });
  assert.deepEqual([val(cm.modifiers, "range"), val(cm.modifiers, "targetObscured")], [10, -20], "1: shortRange +10, obscured −20");
  assert.equal(45 + 10 + 10 + sum(cm.modifiers), 55, "1: итог 55");
});

test("OW-COMBAT-CIRCUMSTANCES #2: FAQ — normal, сбита с ног и в тумане: proneTarget −10, obscured −20; сумма с действиями −10", () => {
  const cm = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ prone: true, obscured: true }) });
  assert.deepEqual([val(cm.modifiers, "proneTarget"), val(cm.modifiers, "targetObscured")], [-10, -20], "2: −10 и −20");
  assert.equal(sum(cm.modifiers) + 10 + 10, -10, "2: сумма с действиями −10");
});

test("OW-COMBAT-CIRCUMSTANCES #10: стрельба по участнику ближнего боя: −20 / А оглушён → нет / «Выбор цели» → нет", () => {
  const cm = circumstanceModifiers({ test: "rangedAttack", range: RANGE("short"), target: T({ engaged: true }) });
  assert.deepEqual([val(cm.modifiers, "range"), val(cm.modifiers, "shootingIntoMelee")], [10, -20], "10: short +10, −20 → −10");
  const cm2 = circumstanceModifiers({ test: "rangedAttack", range: RANGE("short"), target: T({ engaged: true, meleeHasDisabled: true }) });
  assert.deepEqual(cm2.modifiers.find((m) => m.id === "range").value, 10, "10: только +10 (meleeHasDisabled)");
  const cm3 = circumstanceModifiers({ test: "rangedAttack", range: RANGE("short"), target: T({ engaged: true }), grants: [GRANT("ignoreShootingIntoMelee", "targetSelection")] });
  assert.deepEqual(val(cm3.modifiers, "shootingIntoMelee"), undefined, "10: только +10 («Выбор цели» [Ц34])");
});

test("OW-COMBAT-CIRCUMSTANCES #11: пистолет с «Разбросом» в ближнем бою, К сбита с ног: +30 нет, traitBand pointBlank, −10 нет", () => {
  const rb = rangeBand({ distance: 1, range: 30, attackerEngaged: true, pistol: true, scatter: true });
  assert.deepEqual([rb.band, rb.pistolInMelee, rb.traitBand], ["pointBlank", true, "pointBlank"], "11: traitBand = pointBlank («Разброс» +10 и +3 урона — карточка особенности)");
  const cm = circumstanceModifiers({ test: "rangedAttack", range: rb, target: T({ prone: true, engaged: true, engagedWithSelf: true }) });
  assert.deepEqual(cm.modifiers, [], "11: +30 нет (pistolInMelee); −10 за сбитого нет (в упор [Ц6])");
});

test("OW-COMBAT-CIRCUMSTANCES #12: лазган по сбитой с ног: 2 м (pointBlank) → +30, −10 нет; 10 м (short) → +10 −10 = 0", () => {
  const cm = circumstanceModifiers({ test: "rangedAttack", range: RANGE("pointBlank"), target: T({ prone: true }) });
  assert.deepEqual([val(cm.modifiers, "range"), val(cm.modifiers, "proneTarget")], [30, undefined], "12: +30, −10 нет");
  const cm2 = circumstanceModifiers({ test: "rangedAttack", range: RANGE("short"), target: T({ prone: true }) });
  assert.deepEqual([val(cm2.modifiers, "range"), val(cm2.modifiers, "proneTarget")], [10, -10], "12: +10 −10 = 0");
});

test("OW-COMBAT-CIRCUMSTANCES #13: беззаботная К: +30; захвачена внезапностью (surpriseBonusApplied) → беззаботность 0", () => {
  const cm = circumstanceModifiers({ test: "meleeAttack", target: T({ unaware: true }), surpriseBonusApplied: false });
  assert.deepEqual(val(cm.modifiers, "unawareTarget"), 30, "13: +30");
  const cm2 = circumstanceModifiers({ test: "meleeAttack", target: T({ unaware: true }), surpriseBonusApplied: true });
  assert.deepEqual(val(cm2.modifiers, "unawareTarget"), undefined, "13: беззаботность 0 (итого +30 от ACTIONS, не +60; D-080 «в»)");
});

test("OW-COMBAT-CIRCUMSTANCES #13a: ревью Q-136 — реакция беззаботному не даёт внезапности: false → +30; true → 0 (+30 от ACTIONS)", () => {
  const cm = circumstanceModifiers({ test: "meleeAttack", target: T({ unaware: true }), surpriseBonusApplied: false });
  assert.equal(35 + 10 + sum(cm.modifiers), 75, "13a: цель 35 + 10 + 30 = 75, к100 = 60 — успех");
  const cm2 = circumstanceModifiers({ test: "meleeAttack", target: T({ unaware: true }), surpriseBonusApplied: true });
  assert.equal(35 + 10 + 30 + sum(cm2.modifiers), 75, "13a: беззаботность 0, +30 от ACTIONS → тоже 75, не 105");
});

test("OW-COMBAT-CIRCUMSTANCES #14: К оглушена: нож +20 / выстрел +20 / финт +20", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T({ stunned: true }) }).modifiers, "stunnedTarget"), 20, "14: атака ножом");
  assert.deepEqual(val(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ stunned: true }) }).modifiers, "stunnedTarget"), 20, "14: выстрел");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeOpposed", target: T({ stunned: true }) }).modifiers, "stunnedTarget"), 20, "14: финт");
});

test("OW-COMBAT-CIRCUMSTANCES #15: К сбита с ног: нож +10 / финт +10", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T({ prone: true }) }).modifiers, "proneTarget"), 10, "15: атака ножом");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeOpposed", target: T({ prone: true }) }).modifiers, "proneTarget"), 10, "15: финт");
});

test("OW-COMBAT-CIRCUMSTANCES #22: размер цели: 6 ножом +20 / 2 лазганом −20 / 4 → 0 / финт по 6 → 0 / размер 11 → RangeError", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T({ size: 6 }) }).modifiers, "size"), 20, "22: ножом по размеру 6");
  assert.deepEqual(val(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ size: 2 }) }).modifiers, "size"), -20, "22: лазганом по размеру 2");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T({ size: 4 }) }).modifiers, "size"), undefined, "22: размер 4 — 0 (записи нет)");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeOpposed", target: T({ size: 6 }) }).modifiers, "size"), undefined, "22: финт размер не получает (D-080 «б»)");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", target: T({ size: 11 }) }), RangeError, "22: размер 11 — ошибка данных");
});

/* ───────────── п. 4.3: окружение и собственное положение (кейсы 16, 17, 23, 24, 25, 26, 27, 34, 35a–c) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #16: Гвардеец сбит с ног: нож −10 / «Парирование» −30 / «Уклонение» −20", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", self: SELF({ prone: true }), target: T() }).modifiers, "selfProne"), -10, "16: атака ножом");
  const parry = circumstanceModifiers({ test: "parry", self: SELF({ prone: true }) });
  assert.equal(sum(parry.modifiers), -30, "16: парирование −10 −20 = −30 (D-080 «г»)");
  assert.deepEqual(val(circumstanceModifiers({ test: "dodge", self: SELF({ prone: true }) }).modifiers, "avoidProne"), -20, "16: уклонение −20");
});

test("OW-COMBAT-CIRCUMSTANCES #17: Гвардеец на возвышении: нож +10 / «Парирование» +10 / выстрел 0", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", self: SELF({ highGround: true }), target: T() }).modifiers, "highGround"), 10, "17: атака ножом");
  assert.deepEqual(val(circumstanceModifiers({ test: "parry", self: SELF({ highGround: true }) }).modifiers, "highGround"), 10, "17: парирование");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), self: SELF({ highGround: true }), target: T() }).modifiers, [], "17: выстрел 0");
});

test("OW-COMBAT-CIRCUMSTANCES #23: темнота: нож −20 / парирование −20 / выстрел −30 / снятие осечки −30 / уклонение 0", () => {
  assert.equal(sum(circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), target: T() }).modifiers), -20, "23: атака ножом");
  assert.equal(sum(circumstanceModifiers({ test: "parry", env: ENV({ darkness: true }) }).modifiers), -20, "23: парирование");
  assert.equal(sum(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), env: ENV({ darkness: true }), target: T() }).modifiers), -30, "23: выстрел");
  assert.equal(sum(circumstanceModifiers({ test: "rangedOther", env: ENV({ darkness: true }) }).modifiers), -30, "23: снятие осечки (rangedOther)");
  assert.deepEqual(circumstanceModifiers({ test: "dodge", env: ENV({ darkness: true }) }).modifiers, [], "23: уклонение 0");
});

test("OW-COMBAT-CIRCUMSTANCES #24: К в полутьме −20 / полутьма и дым −20 (одно условие) / темнота и туман −50", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ dim: true }) }).modifiers, "targetObscured"), -20, "24: полутьма");
  const both = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ dim: true, obscured: true }) });
  assert.deepEqual(both.modifiers.filter((m) => m.id === "targetObscured").length, 1, "24: одно условие");
  assert.deepEqual(val(both.modifiers, "targetObscured"), -20, "24: −20");
  assert.equal(sum(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), env: ENV({ darkness: true }), target: T({ obscured: true }) }).modifiers), -50,
    "24: −30 −20 = −50 (предел ±60 — DIFFICULTY, не здесь)");
});

test("OW-COMBAT-CIRCUMSTANCES #25: К полностью скрыта, выстрел → −30", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ fullyConcealed: true }) }).modifiers, "fullyConcealed"), -30, "25");
});

test("OW-COMBAT-CIRCUMSTANCES #26: погода (по умолчанию): нож −20 / парирование −20 / выстрел −20 / уклонение 0 / weatherValue −10 → −10", () => {
  assert.equal(sum(circumstanceModifiers({ test: "meleeAttack", env: ENV({ weather: true }), target: T() }).modifiers), -20, "26: атака ножом");
  assert.equal(sum(circumstanceModifiers({ test: "parry", env: ENV({ weather: true }) }).modifiers), -20, "26: парирование");
  assert.equal(sum(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), env: ENV({ weather: true }), target: T() }).modifiers), -20, "26: выстрел");
  assert.deepEqual(circumstanceModifiers({ test: "dodge", env: ENV({ weather: true }) }).modifiers, [], "26: уклонение 0");
  assert.equal(sum(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T(), env: ENV({ weather: true, weatherValue: -10 }) }).modifiers), -10, "26: weatherValue −10");
});

test("OW-COMBAT-CIRCUMSTANCES #27: пересечённая местность: нож −10 / уклонение −10 / парирование −10 (один раз) / снег, уклонение −30", () => {
  assert.equal(sum(circumstanceModifiers({ test: "meleeAttack", self: SELF({ terrain: "difficult" }), target: T() }).modifiers), -10, "27: атака ножом");
  assert.equal(sum(circumstanceModifiers({ test: "dodge", self: SELF({ terrain: "difficult" }) }).modifiers), -10, "27: уклонение");
  const parry = circumstanceModifiers({ test: "parry", self: SELF({ terrain: "difficult" }) });
  assert.deepEqual(parry.modifiers.filter((m) => m.id === "terrain").length, 1, "27: одно условие на тест");
  assert.equal(sum(parry.modifiers), -10, "27: парирование −10 (один раз)");
  assert.equal(sum(circumstanceModifiers({ test: "dodge", self: SELF({ terrain: "veryDifficult" }) }).modifiers), -30, "27: глубокий снег −30");
});

test("OW-COMBAT-CIRCUMSTANCES #28: огонь на подавление (rangedArea) — модификаторов условий нет", () => {
  const cm = circumstanceModifiers({
    test: "rangedArea", range: RANGE("long"), env: ENV({ darkness: true, weather: true }),
    self: SELF({ terrain: "difficult" }), target: T({ engaged: true, obscured: true }),
  });
  assert.deepEqual(cm.modifiers, [], "28: ни дистанции, ни окружения, ни условий целей (D-081 «в»)");
});

test("OW-COMBAT-CIRCUMSTANCES #29: «Меткий стрелок» и оптический прицел — long/extreme без штрафа", () => {
  const cm = circumstanceModifiers({ test: "rangedAttack", range: RANGE("extreme"), target: T(), grants: [GRANT("ignoreLongRange", "marksman")] });
  assert.deepEqual(val(cm.modifiers, "range"), undefined, "29: extreme → 0 [Ц35]");
  const cm2 = circumstanceModifiers({ test: "rangedAttack", range: RANGE("long"), target: T(), grants: [GRANT("ignoreLongRange", "telescopicSight")] });
  assert.deepEqual(val(cm2.modifiers, "range"), undefined, "29: long → 0 [Ц36]");
});

test("OW-COMBAT-CIRCUMSTANCES #34: «Скрытность»: скрыт во тьме +20 / в дыму +10", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "stealth", self: SELF({ hiddenIn: "darkness" }) }).modifiers, "hiddenDarkness"), 20, "34: тьма [Ц28]");
  assert.deepEqual(val(circumstanceModifiers({ test: "stealth", self: SELF({ hiddenIn: "obscured" }) }).modifiers, "hiddenObscured"), 10, "34: дым [Ц29]");
});

test("OW-COMBAT-CIRCUMSTANCES #35a: «Ночное зрение» (ignoreDim): нож в темноте 0 / выстрел по К в полутьме 0 / по К в дыму −20", () => {
  const grants = [GRANT("ignoreDim", "darkSight")];
  assert.deepEqual(circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), target: T(), grants }).modifiers, [], "35a: темнота, атака ножом 0 [Ц40]");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ dim: true }), grants }).modifiers, [], "35a: полутьма не учитывается");
  assert.deepEqual(val(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ obscured: true }), grants }).modifiers, "targetObscured"), -20,
    "35a: туман/дым остаётся −20");
});

test("OW-COMBAT-CIRCUMSTANCES #35b: тепловизор (ignoreDarkness): нож 0 / выстрел 0 / по К в полутьме −20", () => {
  const grants = [GRANT("ignoreDarkness", "photoVisor")];
  assert.deepEqual(circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), target: T(), grants }).modifiers, [], "35b: темнота, атака ножом 0 [Ц41]");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), env: ENV({ darkness: true }), target: T(), grants }).modifiers, [], "35b: выстрел 0");
  assert.deepEqual(val(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ dim: true }), grants }).modifiers, "targetObscured"), -20,
    "35b: полутьма — не темнота, −20 остаётся");
});

test("OW-COMBAT-CIRCUMSTANCES #35c: «Бой вслепую»: темнота, нож −10 / парирование −20 / выстрел −30", () => {
  const grants = [GRANT("blindFighting", "blindFighting")];
  assert.equal(sum(circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), target: T(), grants }).modifiers), -10, "35c: ополовинивание с округлением вверх [Ц39]");
  assert.equal(sum(circumstanceModifiers({ test: "parry", env: ENV({ darkness: true }), grants }).modifiers), -20, "35c: парированию не применяется");
  assert.equal(sum(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), env: ENV({ darkness: true }), target: T(), grants }).modifiers), -30, "35c: дальним атакам не применяется");
});

/* ───────────── п. 4.4: численное превосходство (кейсы 18, 19, 20, 21, 21a) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #18: numbers 2:1 +10 / 3:1 +20 / 5:2 +10 / 3:2 0 / 6:2 +20", () => {
  const out = (own, enemy) => sum(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own, enemy } }).modifiers);
  assert.deepEqual([out(2, 1), out(3, 1), out(5, 2), out(3, 2), out(6, 2)], [10, 20, 10, 0, 20], "18: [Ц21]");
});

test("OW-COMBAT-CIRCUMSTANCES #19: «Мастер рукопашной» → 0 / «Два бойца» → 0 / «Парирование» при 2:1 → +10", () => {
  const deny = (source) => circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 2, enemy: 1 }, opponentGrants: [GRANT("denyOutnumber", source)] });
  assert.deepEqual(val(deny("combatMaster").modifiers, "outnumber"), undefined, "19: отмена «Мастером рукопашной» [Ц22]");
  assert.deepEqual(val(deny("twoSoldiers").modifiers, "outnumber"), undefined, "19: отмена «Двумя бойцами» [Ц23]");
  assert.deepEqual(val(circumstanceModifiers({ test: "parry", numbers: { own: 2, enemy: 1 } }).modifiers, "outnumber"), 10, "19: парирование при 2:1 +10 (D-080 «г»)");
});

test("OW-COMBAT-CIRCUMSTANCES #20: «В бой!» (outnumberFloor) против К: 1:1 +10 / 3:1 +20 / 1:1 с «Мастером» 0 / против Е без гранта 0", () => {
  const floor = [GRANT("outnumberFloor", "intoTheFray", { opponent: "K" })];
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 1, enemy: 1 }, grants: floor }).modifiers, "outnumber"), 10,
    "20: минимум превосходства вдвое [Ц24]");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 3, enemy: 1 }, grants: floor }).modifiers, "outnumber"), 20,
    "20: +20 по числам сохраняется");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 1, enemy: 1 }, grants: floor, opponentGrants: [GRANT("denyOutnumber", "combatMaster")] }).modifiers, "outnumber"),
    undefined, "20: отмена — 0, в том числе от outnumberFloor");
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T({ engaged: true }), numbers: { own: 1, enemy: 1 } }).modifiers, "outnumber"),
    undefined, "20: тест против Е (грант не передан) — 0");
});

test("OW-COMBAT-CIRCUMSTANCES #21: товарищ в той же схватке → numbers 2:1 → +10 (товарищ считается, D-081 «б»)", () => {
  assert.deepEqual(val(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 2, enemy: 1 } }).modifiers, "outnumber"), 10, "21");
});

test("OW-COMBAT-CIRCUMSTANCES #21a: признак outnumbered: 3:2 false / 2:1 true / 2:1 с «Мастером» false / 1:1 с «В бой!» true", () => {
  assert.deepEqual(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 3, enemy: 2 } }).outnumbered, false, "21a: бонус 0 → false (D-082 «а»)");
  assert.deepEqual(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 2, enemy: 1 } }).outnumbered, true, "21a: превосходство вдвое → true");
  assert.deepEqual(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 2, enemy: 1 }, opponentGrants: [GRANT("denyOutnumber", "combatMaster")] }).outnumbered,
    false, "21a: отменено → false");
  assert.deepEqual(circumstanceModifiers({ test: "meleeAttack", target: T(), numbers: { own: 1, enemy: 1 }, grants: [GRANT("outnumberFloor", "intoTheFray", { opponent: "K" })] }).outnumbered,
    true, "21a: минимум по outnumberFloor → true");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T(), numbers: { own: 2, enemy: 1 } }).outnumbered, false,
    "21a: вне тестов ББ — false");
});

/* ───────────── п. 5: беспомощная цель (кейсы 31, 32, 32a, 32b, 32c, 33) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #31: Гвардеец бьёт спящую К: forced {3 СУ} → dos 3; damageRolls 2; raw 13, dealt 6", () => {
  const cm = circumstanceModifiers({ test: "meleeAttack", target: T({ helpless: true }), attacker: G(3) });
  assert.deepEqual(cm.forced, { success: true, degrees: 3 }, "31: ступени = бонусу ББ [Ц17]");
  const ft = resolveForcedTest(cm.forced);
  assert.deepEqual([ft.success, ft.dos], [true, 3], "31: resolveForcedTest → dos 3");
  assert.deepEqual(cm.damageRolls, 2, "31: два броска урона (D-080 «е»)");
  // кости 4 и 2, 3 СУ, игрок заменяет вторую кость ступенями: raw = (4 + 3) + (3 + 3) = 13; dealt = 13 − 3 (БВ) − 4 (флак) = 6
  const raw = (4 + 3) + (3 + 3);
  assert.deepEqual([raw, raw - 3 - 4], [13, 6], "31: raw 13, dealt 6 (DAMAGE шаги 1–2, вычеты один раз)");
});

test("OW-COMBAT-CIRCUMSTANCES #32: финт против беспомощной К → forced {3}; выстрел по беспомощной → forced null, damageRolls 1", () => {
  const cm = circumstanceModifiers({ test: "meleeOpposed", target: T({ helpless: true }), attacker: G(3) });
  assert.deepEqual(cm.forced, { success: true, degrees: 3 }, "32: состязание — адаптером п. 5, не вызовом resolveOpposed без roll (ревью 2)");
  const cm2 = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ helpless: true }) });
  assert.deepEqual([cm2.forced, cm2.damageRolls], [null, 1], "32: дальняя атака — обычный тест");
});

test("OW-COMBAT-CIRCUMSTANCES #32a: ББ-бонус 0 → degrees 1 (D-082 «б»); без attacker → RangeError", () => {
  const cm = circumstanceModifiers({ test: "meleeAttack", target: T({ helpless: true }), attacker: G(0) });
  assert.deepEqual(cm.forced, { success: true, degrees: 1 }, "32a: успех без дополнительных ступеней");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", target: T({ helpless: true }) }), RangeError, "32a: attacker обязателен (ревью 1)");
});

test("OW-COMBAT-CIRCUMSTANCES #32b: адаптер п. 5: B провал → A dos 3 / B dos 2 → A / B dos 3, бонус 4 → B / ничья → gmDecision", () => {
  const auto = { dos: 3, bonus: 3 };
  assert.deepEqual(resolveOpposedVsHelpless({ auto, other: { success: false, dos: 0, bonus: 0, roll: 80 } }),
    { winner: "a", outcome: "win", dos: 3 }, "32b: другая сторона провалилась — ступени автоуспеха");
  assert.deepEqual(resolveOpposedVsHelpless({ auto, other: { success: true, dos: 2, bonus: 3, roll: 20 } }),
    { winner: "a", outcome: "win", dos: 3 }, "32b: больше dos у A");
  assert.deepEqual(resolveOpposedVsHelpless({ auto, other: { success: true, dos: 3, bonus: 4, roll: 15 } }),
    { winner: "b", outcome: "win", dos: 3 }, "32b: равные dos — больше bonus у B (dos — собственные ступени победителя, п. 5)");
  assert.deepEqual(resolveOpposedVsHelpless({ auto, other: { success: true, dos: 3, bonus: 3, roll: 10 } }),
    { winner: "a", outcome: "win", dos: 3 }, "32b: полная ничья dos и bonus — побеждает сторона с автоуспехом (шаг 4, D-127 «г»; бросок B не сравнивается)");
  assert.deepEqual(resolveOpposedVsHelpless({ auto: { dos: 2, bonus: 2 }, other: { success: true, dos: 2, bonus: 2, roll: 55 } }),
    { winner: "a", outcome: "win", dos: 2 }, "32b: ничья — автоуспех у A, даже при меньших dos (шаг 4, D-127 «г»)");
});

test("OW-COMBAT-CIRCUMSTANCES #32d: ничья dos и bonus — победа автоуспеха; обе стороны с автоуспехом — gmDecision (D-127 «г»)", () => {
  assert.deepEqual(resolveOpposedVsHelpless({ auto: { dos: 3, bonus: 3 }, other: { success: true, dos: 3, bonus: 3, roll: 20 } }),
    { winner: "a", outcome: "win", dos: 3 }, "32d: автоуспех у A — побеждает Гвардеец");
  assert.deepEqual(resolveOpposedVsHelpless({ auto: { dos: 3, bonus: 3 }, other: { auto: true, success: true, dos: 3, bonus: 3 } }),
    { winner: null, outcome: "gmDecision" }, "32d: обе стороны с автоуспехом, равные dos и bonus — Мастер");
  assert.deepEqual(resolveOpposedVsHelpless({ auto: { dos: 2, bonus: 3 }, other: { auto: true, success: true, dos: 3, bonus: 3 } }),
    { winner: "b", outcome: "win", dos: 3 }, "32d: обе авто — dos решает как обычно");
  assert.throws(() => resolveOpposedVsHelpless({ auto: { dos: 3 }, other: { auto: true, success: false, dos: 3 } }), RangeError, "32d: auto — только с success: true");
  assert.throws(() => resolveOpposedVsHelpless({ auto: { dos: 3 }, other: { auto: true, success: true, dos: 0 } }), RangeError, "32d: dos автоуспеха ≥ 1");
});

test("OW-COMBAT-CIRCUMSTANCES #32e: тень (dim) — −20, ignoreDim снимает; дым (obscured) — −20 и с ignoreDim (D-127 «д»)", () => {
  const dim = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ dim: true }) });
  assert.deepEqual(val(dim.modifiers, "targetObscured"), -20, "32e: тень/полутьма — −20");
  const dimIgnored = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ dim: true }), grants: [{ kind: "ignoreDim", source: "darkSight" }] });
  assert.deepEqual(dimIgnored.modifiers, [], "32e: «Ночное зрение» снимает тень");
  const smoke = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), target: T({ obscured: true }), grants: [{ kind: "ignoreDim", source: "darkSight" }] });
  assert.deepEqual(val(smoke.modifiers, "targetObscured"), -20, "32e: дым — туман/дымка/дым, ignoreDim не снимает (D-127 «д»)");
});

test("OW-COMBAT-CIRCUMSTANCES #32c: передача в MANOEUVRES: B dos 2 → {winner a, win, dos 3}; ничья — до решения Мастера не передаётся", () => {
  const win = resolveOpposedVsHelpless({ auto: { dos: 3, bonus: 3 }, other: { success: true, dos: 2, bonus: 3, roll: 20 } });
  assert.deepEqual(win, { winner: "a", outcome: "win", dos: 3 }, "32c: форма resolveOpposed → attackerWon у MANOEUVRES");
  const gm = resolveOpposedVsHelpless({ auto: { dos: 3, bonus: 3 }, other: { auto: true, success: true, dos: 3, bonus: 3 } });
  assert.deepEqual(gm, { winner: null, outcome: "gmDecision" }, "32c: gmDecision владельцу приёма не передаётся; выбор Мастера → {winner, win, dos} (обе с автоуспехом, D-127 «г»)");
});

test("OW-COMBAT-CIRCUMSTANCES #33: оглушённая (не беспомощная) К: +20; forced null, damageRolls 1", () => {
  const cm = circumstanceModifiers({ test: "meleeAttack", target: T({ stunned: true }) });
  assert.deepEqual([val(cm.modifiers, "stunnedTarget"), cm.forced, cm.damageRolls], [20, null, 1], "33: [Ц16][Ц15]");
});

/* ───────────── кейс 35: ошибки данных ───────────── */

test("OW-COMBAT-CIRCUMSTANCES #35: ошибки данных — RangeError во всех случаях", () => {
  assert.throws(() => rangeBand({ distance: 5, range: 0 }), RangeError, "35: range 0");
  assert.throws(() => rangeBand({ distance: -1, range: 100 }), RangeError, "35: distance −1");
  assert.throws(() => circumstanceModifiers({ test: "rangedAttack", target: T() }), RangeError, "35: rangedAttack без range");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", target: T(), env: ENV({ weather: true, weatherValue: 10 }) }), RangeError, "35: weatherValue 10");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", target: T(), env: ENV(), numbers: { own: 2, enemy: 0 } }), RangeError, "35: numbers с нулём");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", target: T({ unaware: true }) }), RangeError, "35: surpriseBonusApplied обязателен при unaware");
});

test("OW-COMBAT-CIRCUMSTANCES кейс 35d: слепому (self.blind) штраф темноты не применяется (D-131 «б»)", () => {
  const blind = circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), self: { blind: true }, target: T() });
  assert.deepEqual(blind.modifiers, [], "35d: штрафа темноты нет — действует только штраф слепоты (CONDITIONS п. 2)");
  const blindRanged = circumstanceModifiers({ test: "rangedAttack", range: RANGE("normal"), env: ENV({ darkness: true }), self: { blind: true }, target: T() });
  assert.deepEqual(blindRanged.modifiers, [], "35d: и ДБ — темнота не складывается со слепотой (D-131 «б»)");
  const sighted = circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), target: T() });
  assert.equal(sum(sighted.modifiers), -20, "35d: без слепоты — −20");
  // кейс 2h CONDITIONS: слепой с «Боем вслепую» в темноте — темнота (−10 с талантом) не добавляется
  const h = circumstanceModifiers({ test: "meleeAttack", env: ENV({ darkness: true }), self: { blind: true }, grants: [{ kind: "blindFighting", source: "talent" }], target: T() });
  assert.deepEqual(h.modifiers, [], "2h: темнота −10 не добавляется (самоополовинивание не нужно — темноты нет)");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", self: { blind: "да" }, target: T() }), RangeError, "35d: self.blind — bool");
});

/* ───────────── п. 2: запрет выбора цели от владельца (D-132 «г», кейсы 36–37) ───────────── */

test("OW-COMBAT-CIRCUMSTANCES кейс 36 (D-132 «г», B-056): attackBans — «Безобидный», проверка первой, until только turn/state", () => {
  const base = { kind: "ranged", attackerEngaged: false, pistol: false, band: "normal" };
  assert.deepEqual(attackPermission({ ...base, attackBans: [{ source: "overlooked", until: "turn" }] }),
    { ok: false, code: "TARGET_DETERRED" }, "36: есть запрет — атака по носителю не выбор цели");
  assert.deepEqual(attackPermission({ ...base, attackBans: [] }), { ok: true }, "36: без запретов — ok");
  // 36 (бросок 45, следующий ход): запрета нет — атака разрешена
  assert.deepEqual(attackPermission({ ...base }), { ok: true }, "36: запрет истёк — ok");
  assert.throws(() => attackPermission({ ...base, attackBans: [{ source: "overlooked", until: "round" }] }), RangeError, "36: until 'round' — RangeError");
  assert.throws(() => attackPermission({ ...base, attackBans: [{ source: "playDead" }] }), RangeError, "36: без until — RangeError");
});

test("OW-COMBAT-CIRCUMSTANCES кейс 37 (D-132 «г», D-133): запреты по парам — списки независимы; снятие одного запрета", () => {
  const base = { kind: "melee", attackerEngaged: true, engagedWithTarget: true, targetAdjacentUnconscious: false };
  // E1 → N: пара E1–N имеет [{ overlooked, turn }] → TARGET_DETERRED
  assert.deepEqual(attackPermission({ ...base, attackBans: [{ source: "overlooked", until: "turn" }] }),
    { ok: false, code: "TARGET_DETERRED" }, "37: E1 → N запрещён");
  // E2 → N: у пары E2–N [] → ok
  assert.deepEqual(attackPermission({ ...base, attackBans: [] }), { ok: true }, "37: E2 → N разрешён");
  // огрин дальше 5 м — владелец запрет не выдаёт: у пары [] → ok
  assert.deepEqual(attackPermission({ ...base, attackBans: [] }), { ok: true }, "37: условия нет — запретов нет");
  // у пары [{ overlooked, turn }, { playDead, state }], снят только playDead → TARGET_DETERRED
  assert.deepEqual(attackPermission({ ...base, attackBans: [{ source: "overlooked", until: "turn" }, { source: "playDead", until: "state" }] }),
    { ok: false, code: "TARGET_DETERRED" }, "37: остался overlooked — TARGET_DETERRED");
});

// B-064 C-069 (критерии Q-263): верхние записи и поля — null/чужие формы — RangeError
test("OW-COMBAT-CIRCUMSTANCES B-064/C-069: верхние записи, bans/grants/enemies, self/env, bonus — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { distance: 2 }), "p", 7]) {
    assert.throws(() => rangeBand(bad), RangeError, `rangeBand ${String(typeof bad)} — RangeError`);
    assert.throws(() => attackPermission(bad), RangeError, `attackPermission ${String(typeof bad)} — RangeError`);
    assert.throws(() => resolveOpposedVsHelpless(bad), RangeError, `resolveOpposedVsHelpless ${String(typeof bad)} — RangeError`);
    assert.throws(() => circumstanceModifiers(bad), RangeError, `circumstanceModifiers ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => attackPermission({ kind: "ranged", attackBans: null }), RangeError, "attackBans null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => attackPermission({ kind: "ranged", grants: null }), RangeError, "grants null — RangeError");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", self: null }), RangeError, "self null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", env: null }), RangeError, "env null — RangeError");
  assert.throws(() => circumstanceModifiers({ test: "meleeAttack", env: { weatherValue: null } }), RangeError, "weatherValue null — RangeError (мутация «вернуть ?? -20» падает)");
  assert.throws(() => resolveOpposedVsHelpless({ auto: { dos: 2 }, other: { success: false, dos: 0, bonus: null } }), RangeError, "other.bonus null — RangeError (мутация «вернуть ?? 0» падает)");
  assert.throws(() => isEngaged({ hostile: true }, null), RangeError, "enemies null — RangeError (мутация «вернуть ?? []» падает)");
  const r = resolveOpposedVsHelpless({ auto: { dos: 2 }, other: { success: false, dos: 0 } });
  assert.deepEqual(r, { winner: "a", outcome: "win", dos: 2 }, "корректный вход — прежнее поведение");
  assert.deepEqual(rangeBand({ distance: 1, range: 10 }).band, "pointBlank", "в упор — прежнее поведение");
});
