import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildRulebookRollTableDocs, allRulebookTables, snippet } from "../tools/data/rulebook-rolltables.mjs";

const docs = buildRulebookRollTableDocs();
const tables = allRulebookTables();
const DIE_MAX = { "1d5": 5, "1d10": 10, "1d100": 100 };

describe("tables compendium (verbatim rulebook tables)", () => {
  it("builds one RollTable per extracted table with unique ids and names", () => {
    assert.equal(docs.length, Object.keys(tables).length);
    assert.equal(new Set(docs.map(d => d._id)).size, docs.length);
    assert.equal(new Set(docs.map(d => d.name)).size, docs.length);
  });

  it("keeps legacy document ids for tables that already existed", () => {
    const byId = id => docs.find(d => d.flags["only-war"].rulebookTable === id);
    // ids of the pre-existing pack documents (deterministicId("tables:<legacy slug>"))
    assert.equal(byId("crit-energy-head")._id, "QKc7Pz2geCXkf7SP");
    assert.equal(byId("crit-mount")._id, "yxTHvdQ1CeGzPprs");
    assert.equal(byId("enemy-aces")._id, "Pufb2EgillWncSwt");
  });

  it("covers the whole die range of every random table without gaps", () => {
    for (const doc of docs) {
      const id = doc.flags["only-war"].rulebookTable;
      const t = tables[id];
      const ranges = doc.results.map(r => r.range);
      for (const [a, b] of ranges) assert.ok(a <= b, `${id}: ${a}>${b}`);
      for (let i = 1; i < ranges.length; i++) {
        const gap = ranges[i][0] - ranges[i - 1][1];
        if (id === "mental-trauma" && ranges[i][0] === 131) continue; // row 121-130 is missing from the Russian edition
        assert.equal(gap, 1, `${id}: gap/overlap before ${doc.results[i].name}`);
      }
      const max = t.die === "КУ" ? 10 : DIE_MAX[t.die];
      assert.ok(max, `${id}: unknown die ${t.die}`);
      assert.equal(doc.formula, t.die === "КУ" ? "1d10" : t.die);
      assert.ok(ranges[0][0] <= 1, `${id}: does not start at 1`);
      assert.ok(ranges.at(-1)[1] >= max, `${id}: does not reach ${max}`);
    }
  });

  it("documents the missing Mental Trauma row instead of inventing one", () => {
    const t = tables["mental-trauma"];
    assert.ok(!t.rows.some(r => r.min === 121));
    assert.ok(t.notes.some(n => n.includes("121-130")));
  });

  it("copies row text verbatim (spot checks against the books)", () => {
    const gear = tables["random-gear"];
    assert.equal(gear.rows[0].key, "<0");
    assert.equal(gear.rows[0].text, "Вещмешок, набитый отчаянно грязной униформой");
    assert.equal(tables["hit-locations"].rows.map(r => r.text).join("|"), "Голова|Правая рука|Левая рука|Торс|Правая нога|Левая нога");
    assert.equal(tables["comrade-personality"].rows.length, 50);
    assert.equal(tables["comrade-personality"].rows[5].label, "Ворчун");
    assert.equal(tables["mutations"].rows.at(-1).min, 100);
    assert.equal(tables["toxin-radiation-exposure"].rows[0].key, "0");
    assert.equal(tables["toxin-radiation-exposure"].rows[0].label, "Закалка");
    assert.equal(tables["servitor-deviations"].rows[4].label, "Логически-кортикальная нестабильность");
    assert.equal(tables["model-modification-count"].rows[0].text, "Количество достоинств: 1; Количество недостатков: 2");
  });

  it("names long results with their opening words and keeps the full text in the description", () => {
    const crit = docs.find(d => d.flags["only-war"].rulebookTable === "crit-energy-arm");
    const r1 = crit.results[0];
    assert.match(r1.name, /^КУ 1: Попадание в руку персонажа/);
    assert.ok(r1.name.endsWith("…"));
    assert.ok(r1.description.includes(tables["crit-energy-arm"].rows[0].text.slice(0, 120)));
    assert.equal(snippet("коротко"), "коротко");
  });
});
