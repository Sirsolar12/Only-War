/**
 * Тест-кейсы карточек: OW-CHAR-WOUNDS, OW-CHAR-FATE.
 * Ожидаемые значения — из таблиц «Тест-кейсы» карточек (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  d5FromD10, startingWounds, assertWounds, isCriticallyWounded, applyDamage, healNormalDamage,
  splitDamage, commitDamage
} from "../../system/module/data/wounds.mjs";
import {
  FATE_MAX_LIMIT, FATE_TEST_BONUS, FATE_INITIATIVE_ROLL, startingFate, assertFate, availableFate, spendFate,
  burnFate, rewardFate, addTemporaryFate, endSceneFate, resetSessionFate, canFateReroll, fateExtraDegree,
  fateHeal, fateClearFatigue
} from "../../system/module/data/fate.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

const W = (max, damage, crit = 0) => ({ max, damage, crit });

test("OW-CHAR-WOUNDS: тест-кейсы 1–6", () => {
  assert.equal(startingWounds(6, 7, -1), 9, "кейс 1");
  const c2 = applyDamage(W(10, 4), 3);
  assert.deepEqual(c2, W(10, 7), "кейс 2");
  assert.equal(isCriticallyWounded(c2), false, "кейс 2");
  assert.equal(isCriticallyWounded(W(10, 10)), false, "кейс 3");
  assert.deepEqual(applyDamage(W(10, 9), 1), W(10, 10), "ровно до максимума — не крит");
  const c4 = applyDamage(W(10, 8), 5);
  assert.deepEqual(c4, W(10, 10, 3), "кейс 4");
  assert.equal(isCriticallyWounded(c4), true, "кейс 4");
  assert.deepEqual(applyDamage(W(10, 10, 3), 2), W(10, 10, 5), "кейс 5");
  const healed = healNormalDamage(W(10, 10, 3), 4);
  assert.deepEqual(healed, W(10, 6, 3), "кейс 6: лечение очком");
  assert.equal(isCriticallyWounded(healed), true, "кейс 6: crit > 0, хотя 6 + 3 ≤ 10");
  assert.deepEqual(applyDamage(healed, 3), W(10, 6, 6), "кейс 6: удар целиком в crit");
});

test("OW-CHAR-WOUNDS: 1к5 и данные", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(d5FromD10), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
  for (const bad of [0, 11, 2.5]) assert.throws(() => d5FromD10(bad), RangeError, `d10 ${bad}`);
  assert.throws(() => assertWounds(W(10, 11)), RangeError, "damage > max");
  assert.throws(() => assertWounds(W(10, -1)), RangeError);
  assert.throws(() => assertWounds(W(10, 0, -1)), RangeError);
  assert.throws(() => applyDamage(W(10, 0), -2), RangeError, "отрицательный урон");
  assert.throws(() => healNormalDamage(W(10, 5), 1.5), RangeError);
  assert.throws(() => startingWounds(6, 7, 0.5), RangeError);
  assert.deepEqual(applyDamage(W(10, 3), 0), W(10, 3));
});

const F = (max, value, temporary = []) => ({ max, value, temporary });
const gm = { source: "gm", expires: "session", burnable: false };
const priest = { source: "priest", expires: "scene", burnable: false };

test("OW-CHAR-FATE: тест-кейсы 1–11", () => {
  assert.deepEqual([7, 8, 10].map(startingFate), [1, 2, 3], "кейс 1");
  assert.deepEqual([1, 9].map(startingFate), [1, 2]);
  const failed = { success: false, dos: 0, dof: 1, extra: 0 };
  assert.equal(canFateReroll(failed), true, "кейс 2: первый переброс");
  assert.equal(canFateReroll(failed, { rerolledByFate: true }), false, "кейс 2: второй запрещён");
  assert.equal(canFateReroll({ success: true, dos: 1, dof: 0, extra: 0 }), false, "кейс 3");
  assert.deepEqual(burnFate(F(2, 0)), F(2 - 1, 0), "кейс 4");
  assert.deepEqual(fateHeal(W(10, 7), 5).wounds, W(10, 4), "кейс 5");
  assert.equal(fateExtraDegree(failed), null, "кейс 6");
  assert.equal(fateExtraDegree({ success: true, dos: 2, dof: 0, extra: 1 }).dos, 3, "кейс 7");
  const c8 = rewardFate(F(2, 2), "temporary");
  assert.equal(availableFate(c8), 3, "кейс 8");
  assert.equal(availableFate(resetSessionFate(c8)), 2, "кейс 8: новая сессия");
  assert.deepEqual(rewardFate(F(2, 1), "permanent"), F(3, 2), "кейс 9");
  assert.deepEqual(fateHeal(W(10, 10, 3), 7).wounds, W(10, 6, 3), "кейс 10");
  assert.equal(burnFate(F(0, 0)), null, "кейс 11");
});

test("OW-CHAR-FATE: тест-кейсы 12–20", () => {
  let p = addTemporaryFate(F(1, 1), { source: "priest", expires: "scene" });
  const spent = spendFate(p, { pool: "temporary", index: 0 });
  assert.equal(spent.deducted, true, "кейс 12: трата временного очка");
  assert.equal(testTarget(30, [FATE_TEST_BONUS]).target, 40, "кейс 12: +10");
  assert.deepEqual(burnFate(p).temporary, p.temporary, "кейс 12: временное не сжигается");
  assert.deepEqual(endSceneFate(p), F(1, 1), "кейс 12: конец сцены — теряется");
  const c13 = fateHeal(W(10, 7), 5, { aidingResilience: true, toughnessBonus: 4, fatigue: 2 });
  assert.deepEqual(c13, { wounds: W(10, 0), fatigue: 1 }, "кейс 13");
  // Кейсы 14 и 17 (порядок перебросов по Таблице 7-2) — карточка психосил; общий запрет повторного переброса:
  assert.equal(canFateReroll(failed(), { rerolledByFate: true }), false, "кейс 14: после переброса за очко — окончательно");
  const c15 = burnFate(F(2, 2, [gm]));
  assert.deepEqual(c15, F(1, 1, [gm]), "кейс 15");
  assert.equal(availableFate(c15), 2, "кейс 15: доступно 2");
  assert.deepEqual(burnFate(F(2, 1)), F(1, 1), "кейс 16");
  assert.equal(rewardFate(F(5, 5), "permanent"), null, "кейс 18");
  assert.equal(availableFate(rewardFate(F(5, 5), "temporary")), 6, "кейс 19");
  assert.deepEqual(rewardFate(F(4, 2), "permanent"), F(5, 3), "кейс 20");
});

function failed() { return { success: false, dos: 0, dof: 1, extra: 0 }; }

test("OW-CHAR-FATE: тест-кейсы 21–26 (трата без расхода, D-030)", () => {
  const c21 = spendFate(F(1, 1), { thresholds: [9], d10: 10 });
  assert.deepEqual([c21.state.value, c21.deducted, c21.rolled], [1, false, true], "кейс 21");
  const c22 = spendFate(F(1, 1), { thresholds: [9], d10: 8 });
  assert.deepEqual([c22.state.value, c22.deducted], [0, true], "кейс 22");
  assert.deepEqual(burnFate(F(2, 2)), F(1, 1), "кейс 23: сжигание без к10");
  const first = spendFate(F(2, 2), { thresholds: [10], d10: 10 });
  assert.equal(first.state.value, 2, "кейс 24: первая трата не списана");
  const second = spendFate(first.state);
  assert.deepEqual([second.state.value, second.rolled], [1, false], "кейс 24: вторая — обычная, без броска");
  const c25 = spendFate(F(1, 1), { thresholds: [9, 10], d10: 9 });
  assert.deepEqual([c25.state.value, c25.deducted, c25.rolled], [1, false, true], "кейс 25: один к10, порог 9");
  const c26 = spendFate(F(1, 0, [priest]), { pool: "temporary", index: 0, thresholds: [9], d10: 9 });
  assert.deepEqual(c26.state.temporary, [priest], "кейс 26: временное очко остаётся");
  const c26b = spendFate(F(1, 0, [priest]), { pool: "temporary", index: 0, thresholds: [9], d10: 3 });
  assert.deepEqual(c26b.state.temporary, [], "временное очко потрачено на 3");
});

test("OW-CHAR-FATE: прочие траты, границы и данные", () => {
  assert.equal(FATE_INITIATIVE_ROLL, 10);
  assert.equal(fateClearFatigue(), 0);
  assert.equal(testTarget(50, [60, FATE_TEST_BONUS]).target, 110, "+10 входит в предел ±60");
  assert.equal(FATE_MAX_LIMIT, 5);
  assert.equal(spendFate(F(1, 0)), null, "нечего тратить");
  assert.equal(spendFate(F(1, 1), { pool: "temporary", index: 0 }), null, "нет разового очка");
  assert.deepEqual(spendFate(F(2, 2, [gm])).state, F(2, 1, [gm]), "игрок выбрал постоянное");
  assert.deepEqual(burnFate(F(1, 0, [gm])), F(0, 0, [gm]), "D-027: разовое сохраняется");
  assert.equal(availableFate(rewardFate(F(5, 0), "temporary")), 1, "D-028");
  assert.equal(rewardFate(F(5, 0), "permanent"), null, "D-028");
  assert.deepEqual(resetSessionFate(F(3, 0, [gm, priest])), F(3, 3), "сброс сессии");
  assert.deepEqual(endSceneFate(F(3, 0, [gm, priest])), F(3, 0, [gm]), "конец сцены — только сценовые");
  assert.equal(fateHeal(W(10, 10, 3), 7, { fatigue: 2 }).fatigue, 2, "без таланта усталость не меняется");
  assert.throws(() => spendFate(F(1, 1), { thresholds: [9] }), RangeError, "нет к10");
  assert.throws(() => spendFate(F(1, 1), { thresholds: [11], d10: 5 }), RangeError);
  assert.throws(() => spendFate(F(1, 1), { pool: "x" }), RangeError);
  assert.throws(() => rewardFate(F(1, 1), "x"), RangeError);
  for (const bad of [F(6, 0), F(2, 3), F(-1, 0), F(1.5, 1), { max: 1, value: 1, temporary: [{ source: "gm", expires: "day" }] }]) {
    assert.throws(() => assertFate(bad), RangeError, JSON.stringify(bad));
  }
  for (const bad of [0, 11, 1.5]) assert.throws(() => startingFate(bad), RangeError, `d10 ${bad}`);
  assert.throws(() => fateHeal(W(10, 5), 5, { fatigue: -1 }), RangeError);
  // D-150 (Q-272 вне группы): заданный toughnessBonus проверяется всегда, не только при aidingResilience
  assert.throws(() => fateHeal(W(10, 5), 5, { toughnessBonus: "bad" }), RangeError, "toughnessBonus строка — RangeError");
  assert.throws(() => fateHeal(W(10, 5), 5, { aidingResilience: false, toughnessBonus: -1 }), RangeError, "toughnessBonus −1 — RangeError");
});

// Ревью кода 0f943f0: B4, B5, N1, N3.
test("OW-CHAR-WOUNDS: отрицательные стартовые раны — ошибка данных (ревью B4)", () => {
  assert.throws(() => startingWounds(6, 1, -10), RangeError, "6 + 1 − 10 = −3");
  assert.equal(startingWounds(6, 1, -7), 0, "итог 0 допустим (D-022: max ≥ 0), без обрезания");
  assert.equal(startingWounds(8, 2, -1), 8, "−1 аристократа законен");
});

test("OW-CHAR-FATE: валидация результата, индекса и разовых очков (ревью B5, N3)", () => {
  for (const bad of [{}, { success: undefined }, null, { success: "false", dos: 0, dof: 1, extra: 0 }]) {
    assert.throws(() => canFateReroll(bad), RangeError, `canFateReroll ${JSON.stringify(bad)}`);
  }
  const fail = { success: false, dos: 0, dof: 1, extra: 0 };
  assert.equal(canFateReroll(fail), true);
  assert.equal(canFateReroll(fail, { rerolledByFate: true }), false);
  assert.throws(() => canFateReroll(fail, { rerolledByFate: "true" }), RangeError);
  assert.throws(() => fateExtraDegree({ success: true }), RangeError, "неполный результат");
  const withGm = F(1, 1, [gm]);
  for (const bad of [0.5, NaN, -1, "0"]) {
    assert.throws(() => spendFate(withGm, { pool: "temporary", index: bad }), RangeError, `index ${String(bad)}`);
  }
  assert.throws(() => spendFate(withGm, { pool: "temporary", index: 1 }), RangeError, "за пределами непустого пула");
  assert.equal(spendFate(F(1, 1), { pool: "temporary", index: 0 }), null, "пустой пул — нечего тратить");
  assert.throws(() => spendFate(withGm, { thresholds: 9, d10: 9 }), RangeError, "пороги не массив");
  assert.throws(() => assertFate(F(1, 1, [{ source: "gm", expires: "session", burnable: true }])), RangeError, "N3: burnable true");
  assert.throws(() => assertFate(F(1, 1, [{ source: "gm", expires: "session" }])), RangeError, "N3: нет burnable");
  assert.throws(() => fateHeal(W(10, 5), 5, { aidingResilience: "yes", toughnessBonus: 3 }), RangeError);
});

test("OW-CHAR-FATE: полный результат +1 ступени (ревью N1)", () => {
  const ok = { success: true, dos: 3, dof: 0, extra: 2, note: "x" };
  assert.deepEqual(fateExtraDegree(ok), { success: true, dos: 4, dof: 0, extra: 3, note: "x" });
  assert.deepEqual(ok, { success: true, dos: 3, dof: 0, extra: 2, note: "x" }, "вход не мутирует");
  assert.equal(fateExtraDegree({ success: false, dos: 0, dof: 2, extra: 1 }), null);
});

test("OW-CHAR-WOUNDS: тест-кейсы 7–10 (splitDamage / commitDamage, OW-COMBAT-CRITICAL п. 0, кейс 31)", () => {
  const W = (max, damage, crit = 0) => ({ max, damage, crit });
  const w = W(10, 8);
  const split = splitDamage(w, 4);
  assert.deepEqual(split, { normal: 2, overflow: 2 }, "кейс 7: {2, 2}");
  assert.deepEqual(w, W(10, 8), "splitDamage не меняет состояние");
  assert.deepEqual(commitDamage(w, split.normal, 4), W(10, 10, 4), "кейс 8: «Калечащий выстрел» critAdded 4 → crit 4");
  assert.deepEqual(commitDamage(w, split.normal, split.overflow), applyDamage(w, 4), "кейс 8: без талантов = applyDamage");
  assert.deepEqual(commitDamage(w, split.normal, split.overflow), W(10, 10, 2));
  assert.deepEqual(splitDamage(W(10, 10, 3), 5), { normal: 0, overflow: 5 }, "кейс 9: crit > 0 — всё в превышение");
  assert.deepEqual(splitDamage(W(10, 6, 3), 2), { normal: 0, overflow: 2 }, "кейс 9: после лечения обычного урона");
  assert.deepEqual(splitDamage(W(10, 3), 4), { normal: 4, overflow: 0 });
  assert.deepEqual(splitDamage(W(10, 3), 0), { normal: 0, overflow: 0 });
  for (const [ww, n] of [[W(10, 4), 3], [W(10, 8), 5], [W(10, 10, 3), 2], [W(10, 6, 3), 3], [W(10, 9), 1], [W(0, 0), 2]]) {
    const s2 = splitDamage(ww, n);
    assert.deepEqual(commitDamage(ww, s2.normal, s2.overflow), applyDamage(ww, n), `эквивалентность ${JSON.stringify(ww)} + ${n}`);
  }
  // кейс 10: ошибки данных
  assert.throws(() => commitDamage(W(10, 8), 3, 0), RangeError, "damage > max");
  assert.throws(() => commitDamage(W(10, 10, 2), 1, 0), RangeError, "обычный урон при crit > 0");
  assert.throws(() => commitDamage(W(10, 5), 2, 1), RangeError, "крит. урон при незаполненных ранах");
  assert.throws(() => commitDamage(W(10, 5), -1, 0), RangeError);
  assert.throws(() => commitDamage(W(10, 5), 0, 1.5), RangeError);
  assert.throws(() => splitDamage(W(10, 5), -1), RangeError);
  assert.throws(() => splitDamage(W(10, 11), 1), RangeError, "неверное состояние");
});

// B-064 C-069 (критерии Q-263): состояния ран/судьбы и opts — null/чужие формы — RangeError
test("OW-CHAR-WOUNDS/FATE B-064/C-069: wounds/fate — записи; opts spendFate/addTemporaryFate/canFateReroll/fateHeal — null и чужие формы — RangeError", () => {
  const w = { max: 12, damage: 5, crit: 0 };
  for (const bad of [null, Object.assign([], w), "w", 7]) {
    assert.throws(() => assertWounds(bad), RangeError, `assertWounds ${String(typeof bad)} — RangeError`);
    assert.throws(() => splitDamage(bad, 3), RangeError, `splitDamage ${String(typeof bad)} — RangeError`);
    assert.throws(() => applyDamage(bad, 3), RangeError, `applyDamage ${String(typeof bad)} — RangeError`);
    assert.throws(() => assertFate(bad), RangeError, `assertFate ${String(typeof bad)} — RangeError`);
  }
  const f = { max: 3, value: 2, temporary: [] };
  assert.throws(() => spendFate(f, null), RangeError, "spendFate opts null — RangeError");
  assert.throws(() => spendFate(f, { thresholds: null }), RangeError, "thresholds null — RangeError (мутация «вернуть []» падает)");
  assert.throws(() => addTemporaryFate(f, null), RangeError, "addTemporaryFate opts null — RangeError");
  assert.throws(() => addTemporaryFate(f, { source: 7 }), RangeError, "source не строка — RangeError");
  assert.throws(() => canFateReroll({ success: false, dos: 0, dof: 2, extra: 0 }, null), RangeError, "canFateReroll opts null — RangeError");
  assert.throws(() => canFateReroll({ success: false, dos: 0, dof: 2, extra: 0 }, { rerolledByFate: null }), RangeError, "rerolledByFate null — RangeError");
  assert.throws(() => fateHeal(w, 7, null), RangeError, "fateHeal opts null — RangeError");
  assert.throws(() => assertFate({ max: 3, value: 2, temporary: [Object.assign([], { source: "s", expires: "scene", burnable: false })] }), RangeError, "temporary[]-элемент-массив — RangeError");
  assert.equal(spendFate(f, {}).deducted, true, "корректный вход — прежнее поведение");
  assert.equal(fateHeal(w, 9).wounds.damage, 0, "1к5 (9 → 5) — 5 → 0, не ниже 0 — прежнее поведение");
});
