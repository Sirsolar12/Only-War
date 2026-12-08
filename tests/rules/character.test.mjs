/**
 * Тест-кейсы карточек: OW-CHAR-ADVANCE, OW-SKILL-COST (цены), OW-TALENT-COST, OW-COMBAT-FATIGUE.
 * Покупка ранга (запрет перескока, специализации) — в skills.test.mjs.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CHARACTERISTIC_APTITUDES, countMatchingAptitudes, characteristicAdvanceCost,
  characteristicTotal, skillRankCost, talentCost
} from "../../system/module/data/advancement.mjs";
import {
  fatigueModifier, applyFatigue, unconsciousMinutes, restFatigue
} from "../../system/module/data/fatigue.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

test("OW-CHAR-ADVANCE: тест-кейсы 1–7", () => {
  assert.equal(characteristicAdvanceCost(2, 0), 100, "кейс 1");
  assert.deepEqual([0, 1, 2, 3].map(a => characteristicAdvanceCost(1, a)), [250, 500, 750, 1000], "кейс 2");
  assert.equal(characteristicAdvanceCost(1, 0) + characteristicAdvanceCost(1, 1), 750, "кейс 3");
  assert.equal(characteristicAdvanceCost(0, 3), 2500, "кейс 4");
  assert.equal(characteristicAdvanceCost(0, 4), null, "кейс 5: уровней четыре");
  assert.equal(characteristicTotal(30, 2), 40, "кейс 6");
  assert.deepEqual(CHARACTERISTIC_APTITUDES.ag, ["ag", "finesse"]);
  assert.equal(countMatchingAptitudes(CHARACTERISTIC_APTITUDES.ag, ["ag", "defence"]), 1, "кейс 7");
  for (const n of [-1, 3, 0.5]) assert.equal(characteristicAdvanceCost(n, 0), null, `n = ${n}`);
  for (const bad of [-1, 5, 1.5]) assert.throws(() => characteristicTotal(30, bad), RangeError, `advance ${bad}`);
});

test("OW-CHAR-ADVANCE: пары склонностей Таблицы 3-15", () => {
  assert.deepEqual(CHARACTERISTIC_APTITUDES, {
    ws: ["ws", "offence"], bs: ["bs", "finesse"], s: ["s", "offence"], t: ["t", "defence"],
    ag: ["ag", "finesse"], int: ["int", "knowledge"], per: ["per", "fieldcraft"],
    wp: ["wp", "psyker"], fel: ["fel", "social"]
  });
});

test("OW-SKILL-COST: тест-кейсы 1–4", () => {
  assert.equal(skillRankCost(2, 1), 200, "кейс 1: ранг 1 → 2");
  assert.deepEqual([skillRankCost(0, 0), skillRankCost(0, 1)], [300, 600], "кейс 2");
  assert.equal(skillRankCost(1, 3), 800, "кейс 3");
  assert.equal(skillRankCost(1, 4), null, "ранг 4 — последний");
  for (const n of [-1, 3, 0.5]) assert.equal(skillRankCost(n, 0), null, `n = ${n}`);
});

test("OW-TALENT-COST: тест-кейсы 1–4", () => {
  assert.equal(talentCost(2, 1), 200, "кейс 1");
  assert.equal(talentCost(1, 2), 450, "кейс 2");
  assert.equal(talentCost(0, 3), 1200, "кейс 3");
  assert.equal(talentCost(1, 1), 300, "кейс 4: повторная покупка — полная цена");
  assert.equal(talentCost(1, 4), null);
  for (const n of [-1, 3, 0.5]) assert.equal(talentCost(n, 1), null, `n = ${n}`);
});

test("OW-COMBAT-FATIGUE: тест-кейсы 1–7", () => {
  assert.equal(testTarget(40, [fatigueModifier(1)]).target, 30, "кейс 1");
  assert.equal(fatigueModifier(0), 0);
  assert.equal(fatigueModifier(5), -10, "штраф не растёт");
  assert.deepEqual(applyFatigue(3, 0, 3), { fatigue: 3, unconscious: false }, "кейс 2");
  assert.deepEqual(applyFatigue(3, 3, 1), { fatigue: 4, unconscious: true, minutes: 7, wakeFatigue: 3 }, "кейс 3");
  assert.deepEqual(applyFatigue(3, 2, 3), { fatigue: 5, unconscious: true, minutes: 7, wakeFatigue: 3 }, "кейс 4");
  assert.equal(restFatigue(4, 6, { consecutive: true }), 0, "кейс 5");
  assert.equal(restFatigue(4, 2), 2, "1 уровень за час");
  assert.equal(restFatigue(4, 2, { forcedMarch: true }), 3, "форсированный марш: 1 за 2 часа");
  assert.equal(testTarget(40, [fatigueModifier(3)]).target, 30, "кейс 6");
  assert.equal(unconsciousMinutes(12), 1, "кейс 7: минимум 1 минута");
  assert.deepEqual(applyFatigue(12, 12, 1), { fatigue: 13, unconscious: true, minutes: 1, wakeFatigue: 12 }, "кейс 7");
  assert.equal(unconsciousMinutes(10), 1, "БВ 10 → минимум 1 минута");
  assert.deepEqual(applyFatigue(0, 0, 0), { fatigue: 0, unconscious: false }, "усталость 0");
});

test("OW-COMBAT-FATIGUE: тест-кейсы 8–9 (D-024) и границы отдыха", () => {
  assert.equal(restFatigue(8, 6, { consecutive: true, forcedMarch: true }), 0, "кейс 8: 6 часов подряд снимают и маршевую");
  assert.equal(restFatigue(8, 4, { forcedMarch: true }), 6, "кейс 9");
  assert.equal(restFatigue(8, 4, { consecutive: true, forcedMarch: true }), 6, "подряд, но меньше 6 часов — темп марша");
  assert.equal(restFatigue(8, 6), 2, "6 часов не подряд — по часу");
  for (const bad of [-1, 1.5, NaN]) assert.throws(() => restFatigue(4, bad), RangeError, `hours ${bad}`);
  assert.throws(() => restFatigue(-1, 1), RangeError, "отрицательная усталость");
});

test("OW-COMBAT-FATIGUE кейсы 10–11: «Неутомимый» (tireless) — модификатор 0 [Ц8] (D-130 «в», B-048)", () => {
  assert.equal(fatigueModifier(1, { tireless: true }), 0, "10: fatigue 1 → цель ДБ 40");
  assert.equal(testTarget(40, [fatigueModifier(3, { tireless: true })]).target, 40, "10: fatigue 3 (= БВ) → цель 40");
  assert.equal(fatigueModifier(5, { tireless: true }), 0, "10: штраф −10 снят");
  assert.equal(unconsciousMinutes(3), 7, "11: БВ 3, fatigue 3 → без сознания 7 минут — талант не мешает");
  assert.equal(fatigueModifier(1), -10, "10: без гранта — обычный −10");
  assert.throws(() => fatigueModifier(1, { tireless: "да" }), RangeError, "10: tireless — boolean");
});

test("OW-COMBAT-FATIGUE кейсы 12–14: «Вкус пепла» и «Неубиваемый» (усталость) — входы tasteOfAsh/neverDie (D-140 «в», «д»)", () => {
  assert.equal(fatigueModifier(1, { tasteOfAsh: true }), -20, "12: fatigue 1 → −20 (вместо −10)");
  assert.equal(fatigueModifier(0, { tasteOfAsh: true }), 0, "12: fatigue 0 → 0");
  assert.equal(fatigueModifier(2, { tasteOfAsh: true, tireless: true }), 0, "12: + «Неутомимый» — 0");
  const a = applyFatigue(3, 3, 1, { tasteOfAsh: true }); // 13: БВ 3, fatigue 3 → +1
  assert.deepEqual({ unconscious: a.unconscious, minutes: a.minutes, wakeFatigue: a.wakeFatigue }, { unconscious: true, minutes: 14, wakeFatigue: 3 }, "13: без сознания 14 минут, затем fatigue 3");
  const b = applyFatigue(10, 10, 1, { tasteOfAsh: true }); // 13: БВ 10, fatigue 10 → +1
  assert.equal(b.minutes, 2, "13: 2 минуты (2 × max(1, 10 − 10))");
  const c = applyFatigue(3, 2, 1, { tasteOfAsh: true }); // 13: БВ 3, fatigue 2 → +1
  assert.deepEqual({ fatigue: c.fatigue, unconscious: c.unconscious }, { fatigue: 3, unconscious: false }, "13: в сознании, fatigue 3");
  const d = applyFatigue(3, 4, 1, { neverDie: true }); // 14: БВ 3, fatigue 4 → +1
  assert.deepEqual({ fatigue: d.fatigue, unconscious: d.unconscious }, { fatigue: 5, unconscious: false }, "14: модификатор 0, в сознании, fatigue 5");
  assert.equal(fatigueModifier(5, { neverDie: true }), 0, "14: модификатор 0");
  const e = applyFatigue(3, 4, 1, { tasteOfAsh: true, neverDie: true }); // 14: то же с tasteOfAsh
  assert.deepEqual({ fatigue: e.fatigue, unconscious: e.unconscious }, { fatigue: 5, unconscious: false }, "14: то же с tasteOfAsh");
  assert.throws(() => fatigueModifier(1, { tasteOfAsh: "да" }), RangeError, "tasteOfAsh — boolean");
  assert.throws(() => fatigueModifier(1, { neverDie: 1 }), RangeError, "neverDie — boolean");
  assert.throws(() => unconsciousMinutes(3, { tasteOfAsh: 2 }), RangeError, "unconsciousMinutes: tasteOfAsh — boolean");
  assert.throws(() => applyFatigue(3, 0, 1, { neverDie: "нет" }), RangeError, "applyFatigue: neverDie — boolean");
});
