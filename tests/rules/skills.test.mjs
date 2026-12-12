/**
 * Тест-кейсы карточек: OW-SKILL-LIST, OW-SKILL-RANKS, OW-SKILL-COST (покупка ранга, специализации).
 * Независимый источник списка умений — таблица «Формализации» карточки OW-SKILL-LIST (читается из markdown),
 * а не объект SKILLS; Таблица 3-17 сверяется по названиям строк.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { OW } from "../../system/module/config.mjs";
import {
  SKILLS, skillRankModifier, canTestSkill, skillTestTarget, getSkillRank, purchaseSkillRank
} from "../../system/module/data/skills.mjs";
import { APTITUDE_BY_NAME, SKILL_ID_BY_NAME } from "../../system/module/data/names.mjs";
import { DIFFICULTIES, SKILL_RANK_IN_CAP, testTarget } from "../../system/module/dice/modifiers.mjs";
import { computeDegrees } from "../../system/module/dice/degrees.mjs";
import table317 from "../../system/module/data/tables/table-3-17.mjs";

/** Таблица умений из «Формализации» карточки: название → {id, characteristic, aptitudes, specialist}. */
function cardSkillTable() {
  const md = fs.readFileSync(new URL("../../rules-spec/04-skills/OW-SKILL-LIST.md", import.meta.url), "utf8");
  const rows = md.split("\n").filter(l => /^\| [^|]+ \| `\w+` \|/.test(l));
  return Object.fromEntries(rows.map(l => {
    const [name, id, ch, apt, spec] = l.split("|").slice(1, 6).map(c => c.trim());
    return [name, { id: id.replace(/`/g, ""), characteristic: ch.replace(/`/g, ""),
      aptitudes: apt.replace(/`/g, "").split(/,\s*/), specialist: spec === "да" }];
  }));
}

test("OW-SKILL-LIST: кейсы 1, 2, 4, 6", () => {
  assert.deepEqual(SKILLS.athletics, { characteristic: "s", aptitudes: ["s", "general"], specialist: false });
  assert.deepEqual(SKILLS.operate, { characteristic: "ag", aptitudes: ["ag", "fieldcraft"], specialist: true });
  assert.deepEqual(SKILLS.linguistics.aptitudes, ["int", "general"]);
  assert.deepEqual(SKILLS.commonLore, { characteristic: "int", aptitudes: ["int", "general"], specialist: true });
});

test("OW-SKILL-LIST: кейс 3 — специализации независимы", () => {
  const skills = { commonLore: { rank: 0, specialities: {
    imperialGuard: { label: "Имперская Гвардия", rank: 2 }, imperium: { label: "Империум", rank: 0 } } } };
  assert.equal(getSkillRank(skills, "commonLore", "imperialGuard"), 2);
  assert.equal(getSkillRank(skills, "commonLore", "imperium"), 0);
  assert.equal(getSkillRank(skills, "commonLore", "adeptusMechanicus"), 0, "не изученная специализация — ранг 0");
  assert.equal(canTestSkill(SKILLS.commonLore, getSkillRank(skills, "commonLore", "imperialGuard")), true);
  assert.equal(canTestSkill(SKILLS.commonLore, getSkillRank(skills, "commonLore", "imperium")), false);
  const snapshot = structuredClone(skills);
  const r = purchaseSkillRank(skills, ["int", "general"], { id: "commonLore", speciality: "imperium", toRank: 1 });
  assert.equal(r.ok, true);
  assert.equal(r.cost, 100, "n = 2, ранг 1 — Таблица 3-16");
  assert.equal(getSkillRank(r.skills, "commonLore", "imperium"), 1);
  assert.equal(getSkillRank(r.skills, "commonLore", "imperialGuard"), 2, "другая специализация не меняется");
  assert.deepEqual(skills, snapshot, "исходное состояние не мутируется");
  assert.throws(() => getSkillRank(skills, "commonLore"), RangeError, "специализированное умение без специализации");
});

test("OW-SKILL-LIST: кейс 5 — 28 умений, словари OW, таблица карточки", () => {
  const card = cardSkillTable();
  assert.equal(Object.keys(card).length, 28);
  assert.deepEqual(Object.keys(SKILLS).sort(), Object.keys(OW.skills).sort());
  for (const [name, row] of Object.entries(card)) {
    assert.equal(SKILL_ID_BY_NAME[name], row.id, `${name}: id`);
    assert.deepEqual(SKILLS[row.id], { characteristic: row.characteristic, aptitudes: row.aptitudes, specialist: row.specialist }, name);
    assert.ok(row.characteristic in OW.characteristics, name);
    for (const a of row.aptitudes) assert.ok(a in OW.aptitudes, `${name}: ${a}`);
  }
});

test("OW-SKILL-LIST: совпадение с Таблицей 3-17 по названиям (кроме D-018 и опечатки «Обшая»)", () => {
  assert.equal(table317.rows.length, 28);
  const seen = new Set();
  for (const row of table317.rows) {
    const name = row[0].replace("*", "").trim();
    const id = SKILL_ID_BY_NAME[name];
    assert.ok(id, `нет id для «${name}»`);
    seen.add(id);
    assert.equal(SKILLS[id].specialist, row[0].includes("*"), `${name}: звёздочка`);
    const apt = [APTITUDE_BY_NAME[row[1]], APTITUDE_BY_NAME[row[2]]];
    if (id === "commonLore") assert.deepEqual(apt, ["int", "knowledge"], "3-17 даёт Знания; D-018 → general");
    else if (id === "linguistics") assert.equal(row[2], "Обшая", "опечатка книги");
    else assert.deepEqual(SKILLS[id].aptitudes, apt, name);
  }
  assert.equal(seen.size, 28);
});

test("OW-SKILL-RANKS: тест-кейсы 1–5", () => {
  const k1 = testTarget(32, [skillRankModifier(1)]);
  assert.equal(computeDegrees(27, k1.target).success, true, "кейс 1");
  assert.equal(skillTestTarget(32, 1).target, 32, "кейс 1 через skillTestTarget");
  assert.equal(skillTestTarget(32, 0).target, 12, "кейс 2");
  assert.equal(skillTestTarget(32, 4).target, 62, "кейс 3");
  assert.equal(canTestSkill(SKILLS.commonLore, 0), false, "кейс 4");
  assert.equal(canTestSkill(SKILLS.athletics, 0), true);
  assert.equal(canTestSkill(SKILLS.commonLore, 1), true);
  assert.equal(skillTestTarget(0, 3, [DIFFICULTIES.hard]).total, 0, "кейс 5");
  assert.deepEqual([0, 1, 2, 3, 4].map(skillRankModifier), [-20, 0, 10, 20, 30]);
});

test("OW-SKILL-RANKS: D-017 — ранг и −20 внутри предела ±60", () => {
  assert.equal(SKILL_RANK_IN_CAP, true, "текущее решение D-017");
  assert.equal(skillTestTarget(30, 4, [50]).target, 90, "+30 + 50 → предел +60");
  assert.equal(skillTestTarget(30, 0, [-50]).target, -30, "−20 − 50 → предел −60");
  assert.equal(skillTestTarget(30, 4, [50]).capped, true);
  // Альтернатива D-017 (ранг вне предела) — проверка ветки, а не текущего правила.
  assert.equal(skillTestTarget(30, 4, [50], { rankInCap: false }).target, 110);
  assert.equal(skillTestTarget(30, 0, [-50], { rankInCap: false }).target, -40);
});

test("OW-SKILL-RANKS: ранг вне 0…4 или дробный — ошибка данных", () => {
  for (const bad of [-1, 5, 1.5, NaN, "2", undefined]) {
    assert.throws(() => skillRankModifier(bad), RangeError, String(bad));
    assert.throws(() => canTestSkill(SKILLS.commonLore, bad), RangeError, String(bad));
    assert.throws(() => skillTestTarget(32, bad), RangeError, String(bad));
  }
});

test("OW-SKILL-COST: кейсы 1–4 через покупку ранга", () => {
  const k1 = purchaseSkillRank({ techUse: { rank: 1 } }, ["int", "tech"], { id: "techUse", toRank: 2 });
  assert.deepEqual([k1.ok, k1.cost, getSkillRank(k1.skills, "techUse")], [true, 200, 2], "кейс 1");
  const p1 = purchaseSkillRank({ parry: { rank: 0 } }, [], { id: "parry", toRank: 1 });
  const p2 = purchaseSkillRank(p1.skills, [], { id: "parry", toRank: 2 });
  assert.deepEqual([p1.cost, p2.cost, getSkillRank(p2.skills, "parry")], [300, 600, 2], "кейс 2");
  const k3 = purchaseSkillRank({ dodge: { rank: 3 } }, ["ag"], { id: "dodge", toRank: 4 });
  assert.equal(k3.cost, 800, "кейс 3");
  const start = { parry: { rank: 0 } };
  const k4 = purchaseSkillRank(start, [], { id: "parry", toRank: 2 });
  assert.equal(k4.ok, false, "кейс 4: 0 → 2 одной покупкой запрещено");
  assert.equal(k4.reason, "notNextRank");
  assert.equal(k4.skills, start, "при отказе состояние прежнее");
  assert.equal(getSkillRank(k4.skills, "parry"), 0);
  const max = purchaseSkillRank({ dodge: { rank: 4 } }, [], { id: "dodge", toRank: 5 });
  assert.deepEqual([max.ok, max.reason], [false, "maxRank"]);
  const noSpec = purchaseSkillRank({}, [], { id: "trade", toRank: 1 });
  assert.deepEqual([noSpec.ok, noSpec.reason], [false, "specialityRequired"]);
});

test("OW-SKILL-COST: сохранённый или целевой ранг вне домена — отказ без результата покупки", () => {
  for (const bad of [-1, 0.5, 5, NaN, "1"]) {
    const plain = { parry: { rank: bad } };
    const spec = { commonLore: { specialities: { imperium: { label: "Империум", rank: bad } } } };
    const snapPlain = structuredClone(plain), snapSpec = structuredClone(spec);
    assert.throws(() => getSkillRank(plain, "parry"), RangeError, `getSkillRank ${bad}`);
    assert.throws(() => purchaseSkillRank(plain, [], { id: "parry", toRank: 1 }), RangeError, `обычное ${bad}`);
    assert.throws(() => purchaseSkillRank(spec, [], { id: "commonLore", speciality: "imperium", toRank: 1 }),
      RangeError, `специализация ${bad}`);
    assert.deepEqual(plain, snapPlain, "вход не меняется");
    assert.deepEqual(spec, snapSpec, "вход не меняется");
  }
  for (const badTarget of [1.5, "1", NaN, -1]) {
    assert.throws(() => purchaseSkillRank({ parry: { rank: 0 } }, [], { id: "parry", toRank: badTarget }),
      RangeError, `целевой ранг ${badTarget}`);
  }
  // Ни один корректный путь не даёт ok: true без числовой цены.
  for (const id of Object.keys(SKILLS)) {
    for (let rank = 0; rank < 4; rank++) {
      const skills = SKILLS[id].specialist
        ? { [id]: { specialities: { x: { label: "x", rank } } } } : { [id]: { rank } };
      const r = purchaseSkillRank(skills, [], { id, speciality: "x", toRank: rank + 1 });
      assert.equal(r.ok, true, `${id} ${rank}`);
      assert.equal(typeof r.cost, "number", `${id} ${rank}: цена — число`);
    }
  }
});

// B-064 C-069 (критерии Q-263): skills/флаги/opts — null/чужие формы — RangeError
test("OW-SKILL-LIST B-064/C-069: skills, purchase, opts.rankInCap, modifiers — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { "awareness": { rank: 1 } }), "skills", 7]) {
    assert.throws(() => getSkillRank(bad, "awareness"), RangeError, `getSkillRank ${String(typeof bad)} — RangeError`);
    assert.throws(() => purchaseSkillRank(bad, ["t"], { id: "awareness", toRank: 1 }), RangeError, `purchaseSkillRank ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => purchaseSkillRank({}, ["t"], null), RangeError, "purchase null — RangeError");
  assert.throws(() => purchaseSkillRank({}, ["t"], Object.assign([], { id: "awareness", toRank: 1 })), RangeError, "purchase-массив — RangeError");
  assert.throws(() => skillTestTarget(30, 1, null), RangeError, "modifiers null — RangeError (мутация «вернуть []» падает)");
  assert.throws(() => skillTestTarget(30, 1, [], null), RangeError, "opts null — RangeError");
  assert.throws(() => skillTestTarget(30, 1, [], { rankInCap: "да" }), RangeError, "rankInCap строка — RangeError");
  assert.throws(() => canTestSkill(null, 1), RangeError, "skillData null — RangeError");
  assert.throws(() => canTestSkill({ specialist: "да" }, 1), RangeError, "specialist строка — RangeError");
  assert.equal(getSkillRank({}, "awareness"), 0, "не изученное — прежнее поведение");
  assert.deepEqual(skillTestTarget(30, 1).target, 30, "корректный вход — прежнее поведение");
});
