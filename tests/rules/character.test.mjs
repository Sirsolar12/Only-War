/**
 * Тест-кейсы карточек: OW-CHAR-ADVANCE, OW-SKILL-COST, OW-TALENT-COST, OW-COMBAT-FATIGUE.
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
  // кейс 4: покупка только следующего ранга — функция принимает текущий ранг, перескок невозможен по сигнатуре
  assert.equal(skillRankCost.length, 2);
});

test("OW-TALENT-COST: тест-кейсы 1–4", () => {
  assert.equal(talentCost(2, 1), 200, "кейс 1");
  assert.equal(talentCost(1, 2), 450, "кейс 2");
  assert.equal(talentCost(0, 3), 1200, "кейс 3");
  assert.equal(talentCost(1, 1), 300, "кейс 4: повторная покупка — полная цена");
  assert.equal(talentCost(1, 4), null);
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
});
