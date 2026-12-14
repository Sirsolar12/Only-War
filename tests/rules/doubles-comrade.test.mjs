/**
 * Тест-кейсы карточки OW-COMBAT-DOUBLES-COMRADE (дубль при атаке — попадание в товарища цели).
 * Ожидания — из таблицы «Тест-кейсы» карточки; выход сравнивается целиком (в карточке нет
 * соглашения о выборочной проверке). Фикстуры по правилу записи тестов карточки — объекты `comrades[]`
 * всегда полные: «товарищ в контакте» = {inContact: true, reachable: true, protected: false};
 * «не в контакте» = {inContact: false, reachable: true, protected: false};
 * «под „Прячься за меня!“» = {inContact: true, reachable: true, protected: true};
 * «укрыт за стеной» = {inContact: true, reachable: false, protected: false}; «товарища нет» = [].
 * Порядок фильтрации (D-036, D-039): inContact → reachable → случайный выбор → protected;
 * rng вызывается один раз на выбор среди непустого пула кандидатов и не вызывается при пустом (тест 24).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { isDouble, resolveDouble, applyComradeHit, blastComrades } from "../../system/module/data/doubles-comrade.mjs";
import { burstHits } from "../../system/module/data/burst-hits.mjs";

/* ───────────── фикстуры ───────────── */

const inC = { inContact: true, reachable: true, protected: false }; // «товарищ в контакте»
const notC = { inContact: false, reachable: true, protected: false }; // «не в контакте»
const prot = { inContact: true, reachable: true, protected: true }; // «под „Прячься за меня!“»
const wall = { inContact: true, reachable: false, protected: false }; // «укрыт за стеной»

// rng → значение n-й половины [0, 1); бросает при исчерпании — пустая seq() проверяет «rng не вызывается».
const seq = (...values) => {
  const a = [...values];
  return () => {
    if (a.length === 0) throw new Error("rng: последовательность исчерпана (вызов не ожидался)");
    return a.shift();
  };
};

const MISS = { success: false, isDouble: true, comradeHits: 0, comradeIndex: null, characterHits: 0, targetZones: null };
const HIT_CHARACTER = (isDouble) => ({ success: true, isDouble, comradeHits: 0, comradeIndex: null, characterHits: 1, targetZones: null });
const HIT_COMRADE = (index) => ({ success: true, isDouble: true, comradeHits: 1, comradeIndex: index, characterHits: 0, targetZones: null });

/* ───────────── дубль и перенаправление: одиночная атака ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE #1: бросок 33, товарищ в контакте — попадание в товарища [Ц1]", () => {
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [inC], rng: seq(0.9) }), HIT_COMRADE(0));
});

test("OW-COMBAT-DOUBLES-COMRADE #2: бросок 33, товарища нет — попадание в цель [Ц1]", () => {
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [], rng: seq() }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #3: цель 30, бросок 33 — промах, дубль не важен [Ц1][Ц2]", () => {
  assert.deepEqual(resolveDouble({ roll: 33, target: 30, comrades: [inC], rng: seq() }), MISS);
});

test("OW-COMBAT-DOUBLES-COMRADE #4: бросок 34 — не дубль, попадание в цель [Ц1]", () => {
  assert.deepEqual(resolveDouble({ roll: 34, target: 45, comrades: [inC], rng: seq(0.9) }), HIT_CHARACTER(false));
});

test("OW-COMBAT-DOUBLES-COMRADE #6: бросок 100 при цели 120 — не дубль (D-013) и провал по 01/100", () => {
  assert.deepEqual(resolveDouble({ roll: 100, target: 120, comrades: [inC], rng: seq() }),
    { success: false, isDouble: false, comradeHits: 0, comradeIndex: null, characterHits: 0, targetZones: null });
});

test("OW-COMBAT-DOUBLES-COMRADE #8: бросок 05 — не дубль, попадание в цель [Ц1]", () => {
  assert.deepEqual(resolveDouble({ roll: 5, target: 45, comrades: [inC], rng: seq(0.9) }), HIT_CHARACTER(false));
});

test("OW-COMBAT-DOUBLES-COMRADE #9: товарищ в контакте, но укрыт за стеной — попадание в цель [Ц3]", () => {
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [wall], rng: seq() }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #15: товарищ не в контакте — дубль, перенаправления нет [Ц1]", () => {
  assert.deepEqual(resolveDouble({ roll: 44, target: 60, comrades: [notC], rng: seq() }), HIT_CHARACTER(true));
});

/* ───────────── несколько попаданий: товарищу — первое (D-015), серии зон (D-033) ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE #5: длинная очередь 4 попадания, бросок 22 — 1 в товарища, 3 в цель [Ц2]", () => {
  assert.deepEqual(resolveDouble({ roll: 22, target: 60, comrades: [inC], totalHits: 4, rng: seq(0.9, 0.85) }),
    { success: true, isDouble: true, comradeHits: 1, comradeIndex: 0, characterHits: 3, targetZones: ["leftArm", "rightArm", "body"] });
});

test("OW-COMBAT-DOUBLES-COMRADE #7: длинная очередь RoF 3, бросок 22 — 4 ступени → 3 попадания; товарищу 1, по цели 2: leftArm (22 → 22), rightArm [Ц2], D-015, D-033", () => {
  const b = burstHits({ mode: "full", rof: 3, roll: 22, target: 60, reliable: true, unreliable: false });
  assert.equal(b.dos, 4, "4 ступени");
  assert.equal(b.hits, 3, "3 попадания по RoF");
  assert.deepEqual(resolveDouble({ roll: 22, target: 60, comrades: [inC], totalHits: b.hits, rng: seq(0.5, 0.9) }),
    { success: true, isDouble: true, comradeHits: 1, comradeIndex: 0, characterHits: 2, targetZones: ["leftArm", "rightArm"] });
});

/* ───────────── несколько товарищей: случайный выбор [Ц8], защищённый [Ц9] (D-036), недосягаемые (D-039) ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE #10: два товарища в контакте, rng → второй [Ц8]", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [inC, inC], rng: seq(0.75) }), HIT_COMRADE(1));
});

test("OW-COMBAT-DOUBLES-COMRADE #11: единственный товарищ под «Прячься за меня!» — попадание в персонажа [Ц9]", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [prot], rng: seq(0.5) }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #16: rng по [A защищён, B] → A — попадание в персонажа [Ц8][Ц9], D-036", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [prot, inC], rng: seq(0.25) }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #17: rng по [A защищён, B] → B — попадание в B [Ц8], D-036", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [prot, inC], rng: seq(0.75) }), HIT_COMRADE(1));
});

test("OW-COMBAT-DOUBLES-COMRADE #18: A укрыт за стеной, B досягаем — rng только по [B] → попадание в B [Ц3][Ц8], D-039", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [wall, inC], rng: seq(0.5) }), HIT_COMRADE(1));
});

test("OW-COMBAT-DOUBLES-COMRADE #19: единственный товарищ укрыт за стеной — попадание в персонажа [Ц3], D-039", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [wall], rng: seq() }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #20: rng по [B защищён, C] → B — попадание в персонажа [Ц8][Ц9], D-036, D-039", () => {
  assert.deepEqual(resolveDouble({ roll: 11, target: 60, comrades: [wall, prot, inC], rng: seq(0.25) }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #22: A укрыт за стеной, B досягаем — попадание в B (недосягаемость A не перенаправляет в персонажа) [Ц3][Ц8], D-039", () => {
  assert.deepEqual(resolveDouble({ roll: 22, target: 60, comrades: [wall, inC], rng: seq(0.5) }), HIT_COMRADE(1));
});

test("OW-COMBAT-DOUBLES-COMRADE #23: A в контакте, B не в контакте — rng только по [A] → попадание в A [Ц1], D-039", () => {
  assert.deepEqual(resolveDouble({ roll: 44, target: 60, comrades: [inC, notC], rng: seq(0.5) }), HIT_COMRADE(0));
});

test("OW-COMBAT-DOUBLES-COMRADE #24: A не в контакте, B укрыт за стеной — подходящих нет, rng не вызывается [Ц1][Ц3], D-039", () => {
  assert.deepEqual(resolveDouble({ roll: 44, target: 60, comrades: [notC, wall], rng: seq() }), HIT_CHARACTER(true));
});

test("OW-COMBAT-DOUBLES-COMRADE #21: объект товарища без protected / reachable / inContact — ошибка данных, false не подставляется", () => {
  assert.throws(() => resolveDouble({ roll: 33, target: 60, comrades: [{ inContact: true, reachable: true }], rng: seq(0.5) }), RangeError, "нет protected");
  assert.throws(() => resolveDouble({ roll: 33, target: 60, comrades: [{ inContact: true, protected: false }], rng: seq(0.5) }), RangeError, "нет reachable");
  assert.throws(() => resolveDouble({ roll: 33, target: 60, comrades: [{ reachable: true, protected: false }], rng: seq(0.5) }), RangeError, "нет inContact");
});

/* ───────────── «Взрыв» и «Распыляющее»: задевают независимо от дубля, защищённый — нет [Ц4][Ц9] ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE #24a: взрыв накрывает A (защищён) и B — B задет, A не задет, его попадание в персонажа [Ц4][Ц9]", () => {
  assert.deepEqual(blastComrades({ comrades: [prot, inC] }), { hitIndexes: [1], protectedIndexes: [0], redirectedHits: 1 });
});

/* ───────────── состояние товарища после попадания [Ц6][Ц7] ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE #12: здоровый обычный товарищ получил попадание — wounded [Ц6]", () => {
  assert.equal(applyComradeHit("healthy"), "wounded");
});

test("OW-COMBAT-DOUBLES-COMRADE #13: раненый обычный товарищ получил попадание — dead [Ц6]", () => {
  assert.equal(applyComradeHit("wounded"), "dead");
});

test("OW-COMBAT-DOUBLES-COMRADE #14: здоровый товарищ, особо мощное попадание (решение Мастера) — dead [Ц7]", () => {
  assert.equal(applyComradeHit("healthy", { gmInstantKill: true }), "dead");
});

/* ───────────── признак дубля по формализации (11–99 одинаковые цифры; 01–09 и 100 — нет, D-013) ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE формализация: isDouble — 11, 22, …, 99 дубль; 01–09, 10, 90, 100 («00») — нет (D-013)", () => {
  for (const r of [11, 22, 33, 44, 55, 66, 77, 88, 99]) assert.equal(isDouble(r), true, `${r} — дубль`);
  for (const r of [1, 5, 9, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 12, 21, 45, 54]) assert.equal(isDouble(r), false, `${r} — не дубль`);
  assert.throws(() => isDouble(0), RangeError, "0 вне 1–100");
  assert.throws(() => isDouble(101), RangeError, "101 вне 1–100");
  assert.throws(() => isDouble(33.5), RangeError, "не целое");
});

/* ───────────── п. 2: «Прикинься мёртвым» (D-132, B-052, кейсы 25–27) ───────────── */

test("OW-COMBAT-DOUBLES-COMRADE кейс 25: притворяющийся мёртвым — попадание по нему только при «11», иначе в персонажа", () => {
  const pd = { inContact: true, reachable: true, protected: false, playingDead: true };
  assert.deepEqual(resolveDouble({ roll: 11, target: 45, comrades: [pd], rng: seq(0.9) }), HIT_COMRADE(0), "25: «11» — по товарищу");
  assert.deepEqual(resolveDouble({ roll: 22, target: 45, comrades: [pd], rng: seq(0.9) }), HIT_CHARACTER(true), "25: «22» — дубль есть, но в персонажа");
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [pd], rng: seq(0.9) }), HIT_CHARACTER(true), "25: «33» — дубль есть, но в персонажа");
});

test("OW-COMBAT-DOUBLES-COMRADE кейс 26: два товарища (A обычный, B притворяется) — «33» по выбранному, «11» по B; притворяющийся в пуле наравне", () => {
  const A = { inContact: true, reachable: true, protected: false };
  const B = { inContact: true, reachable: true, protected: false, playingDead: true };
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [A, B], rng: seq(0.9) }), HIT_CHARACTER(true), "26: «33», rng выбрал B — притворство, в персонажа");
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [A, B], rng: seq(0.1) }), HIT_COMRADE(0), "26: «33», rng выбрал A");
  assert.deepEqual(resolveDouble({ roll: 11, target: 45, comrades: [A, B], rng: seq(0.9) }), HIT_COMRADE(1), "26: «11», выбран B — по B");
  assert.deepEqual(resolveDouble({ roll: 11, target: 45, comrades: [A, B], rng: seq(0.1) }), HIT_COMRADE(0), "26: «11», выбран A — по A");
  assert.throws(() => resolveDouble({ roll: 33, target: 45, comrades: [{ ...A, playingDead: "yes" }], rng: seq(0.1) }), RangeError, "26: playingDead не boolean — RangeError");
});

test("OW-COMBAT-DOUBLES-COMRADE кейс 27: protected сильнее притворства — персонаж при любом дубле", () => {
  const P = { inContact: true, reachable: true, protected: true, playingDead: true };
  assert.deepEqual(resolveDouble({ roll: 11, target: 45, comrades: [P], rng: seq(0.9) }), HIT_CHARACTER(true), "27: «11» при protected — в персонажа");
  assert.deepEqual(resolveDouble({ roll: 33, target: 45, comrades: [P], rng: seq(0.9) }), HIT_CHARACTER(true), "27: «33» — в персонажа");
});

// B-064 C-069 (критерии Q-263): верхние записи и opts — null/чужие формы — RangeError;
// comrades: undefined — «товарищей нет» — прежнее поведение
test("OW-COMBAT-DOUBLES-COMRADE B-064/C-069: верхние записи, applyComradeHit.opts — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { roll: 11 }), "ctx", 7]) {
    assert.throws(() => resolveDouble(bad), RangeError, `resolveDouble ${String(typeof bad)} — RangeError`);
    assert.throws(() => blastComrades(bad), RangeError, `blastComrades ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => resolveDouble({ roll: 11, target: 30, comrades: null }), RangeError, "comrades null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => applyComradeHit("healthy", null), RangeError, "applyComradeHit opts null — RangeError");
  assert.throws(() => applyComradeHit("healthy", { gmInstantKill: null }), RangeError, "gmInstantKill null — RangeError");
  assert.throws(() => blastComrades({ comrades: null }), RangeError, "blastComrades comrades null — RangeError");
  assert.deepEqual(resolveDouble({ roll: 11, target: 30 }).comradeHits, 0, "без comrades — прежнее поведение (попадание в персонажа)");
  assert.equal(applyComradeHit("wounded", {}), "dead", "корректный вход — прежнее поведение");
});
