import { test } from "node:test";
import assert from "node:assert/strict";
import { extractTable } from "../../tools/rules/extract-tables.mjs";

const note = `---
source: "Книга, с. 1"
---
> [!info] **Таблица 9-9 «Пример»**
> | А | Б |
> |---|---|
> | 1 | +10 |
> | 2 | -20 |
> ^table-9-9

Текст после.
`;

test("извлекает таблицу внутри callout по block id", () => {
  const t = extractTable(note, "table-9-9");
  assert.equal(t.title, "Таблица 9-9 «Пример»");
  assert.deepEqual(t.headers, ["А", "Б"]);
  assert.deepEqual(t.rows, [["1", "+10"], ["2", "-20"]]);
});

test("нет block id — ошибка", () => {
  assert.throws(() => extractTable(note, "table-1-1"), /нет block id/);
});

test("сгенерированные таблицы актуальны и совпадают с утверждёнными значениями", async () => {
  const t316 = (await import("../../system/module/data/tables/table-3-16.mjs")).default;
  assert.deepEqual(t316.rows.map(r => r.slice(1)), [
    ["100 ОО", "200 ОО", "300 ОО", "400 ОО"],
    ["200 ОО", "400 ОО", "600 ОО", "800 ОО"],
    ["300 ОО", "600 ОО", "900 ОО", "1200 ОО"]
  ]);
  const t318 = (await import("../../system/module/data/tables/table-3-18.mjs")).default;
  assert.deepEqual(t318.rows.map(r => r.slice(1)), [
    ["200 ОО", "300 ОО", "400 ОО"],
    ["300 ОО", "450 ОО", "600 ОО"],
    ["600 ОО", "900 ОО", "1200 ОО"]
  ]);
  const t83 = (await import("../../system/module/data/tables/table-8-3.mjs")).default;
  assert.deepEqual(t83.rows.map(r => r[0]), ["01-10", "11-20", "21-30", "31-70", "71-85", "86-00"]);
});
