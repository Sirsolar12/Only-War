/**
 * Тест-кейсы карточек: OW-SKILL-LIST, OW-SKILL-RANKS.
 * Список умений сверяется с Таблицей 3-17 (сгенерирована из хранилища); расхождения — только задокументированные в карточке.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { OW } from "../../system/module/config.mjs";
import { SKILLS, skillRankModifier, canTestSkill } from "../../system/module/data/skills.mjs";
import { APTITUDE_BY_NAME } from "../../system/module/data/names.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { DIFFICULTIES } from "../../system/module/dice/modifiers.mjs";
import { computeDegrees } from "../../system/module/dice/degrees.mjs";
import table317 from "../../system/module/data/tables/table-3-17.mjs";

test("OW-SKILL-LIST: кейсы 1, 2, 4, 6", () => {
  assert.deepEqual(SKILLS.athletics, { characteristic: "s", aptitudes: ["s", "general"], specialist: false });
  assert.deepEqual(SKILLS.operate, { characteristic: "ag", aptitudes: ["ag", "fieldcraft"], specialist: true });
  assert.deepEqual(SKILLS.linguistics.aptitudes, ["int", "general"]);
  assert.deepEqual(SKILLS.commonLore, { characteristic: "int", aptitudes: ["int", "general"], specialist: true });
});

test("OW-SKILL-LIST: кейс 5 — 28 умений, словари OW", () => {
  assert.deepEqual(Object.keys(SKILLS).sort(), Object.keys(OW.skills).sort());
  for (const [id, s] of Object.entries(SKILLS)) {
    assert.ok(s.characteristic in OW.characteristics, id);
    assert.equal(s.aptitudes.length, 2, id);
    for (const a of s.aptitudes) assert.ok(a in OW.aptitudes, `${id}: ${a}`);
  }
  const specialist = Object.entries(SKILLS).filter(([, s]) => s.specialist).map(([id]) => id).sort();
  assert.deepEqual(specialist, ["commonLore", "forbiddenLore", "linguistics", "navigate", "operate", "scholasticLore", "trade"]);
});

test("OW-SKILL-LIST: совпадение с Таблицей 3-17 (кроме D-018 и опечатки «Обшая»)", () => {
  const order = Object.keys(SKILLS); // порядок карточки = порядок Таблицы 3-17
  assert.equal(table317.rows.length, 28);
  table317.rows.forEach((row, i) => {
    const id = order[i];
    const specialist = row[0].includes("*");
    assert.equal(SKILLS[id].specialist, specialist, `${row[0]}: звёздочка`);
    const apt = [APTITUDE_BY_NAME[row[1]], APTITUDE_BY_NAME[row[2]]];
    if (id === "commonLore") assert.deepEqual(apt, ["int", "knowledge"], "3-17 даёт Знания; D-018 → general");
    else if (id === "linguistics") assert.equal(row[2], "Обшая", "опечатка книги");
    else assert.deepEqual(SKILLS[id].aptitudes, apt, row[0]);
  });
});

test("OW-SKILL-RANKS: тест-кейсы 1–5", () => {
  const k1 = testTarget(32, [skillRankModifier(1)]);
  assert.equal(computeDegrees(27, k1.target).success, true, "кейс 1");
  assert.equal(testTarget(32, [skillRankModifier(0)]).target, 12, "кейс 2");
  assert.equal(testTarget(32, [skillRankModifier(4)]).target, 62, "кейс 3");
  assert.equal(canTestSkill(SKILLS.commonLore, 0), false, "кейс 4");
  assert.equal(canTestSkill(SKILLS.athletics, 0), true);
  assert.equal(canTestSkill(SKILLS.commonLore, 1), true);
  assert.equal(testTarget(0, [skillRankModifier(3), DIFFICULTIES.hard]).total, 0, "кейс 5");
  assert.deepEqual([0, 1, 2, 3, 4].map(skillRankModifier), [-20, 0, 10, 20, 30]);
});
