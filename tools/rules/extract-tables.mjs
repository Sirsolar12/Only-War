#!/usr/bin/env node
/**
 * Генерация таблиц правил из хранилища (RULES_VERIFICATION.md §4: «никакого ручного набора»).
 *
 *   node tools/rules/extract-tables.mjs           — записать system/module/data/tables/*.mjs
 *   node tools/rules/extract-tables.mjs --check   — проверить, что файлы актуальны (CI); код выхода 1 при расхождении
 *
 * Список таблиц — rules-spec/tables/_tables.json: [{ "id": "table-1-3", "note": "<путь к заметке>" }, ...].
 * Таблица ищется в заметке по block id `^table-N-M` (в том числе внутри callout «> »).
 * Повреждённые конвертером таблицы исправляются файлом rules-spec/tables/overrides/<id>.json:
 *   { "reason": "...", "pdf_page": 123, "confirmed_by": "user (D-xxx)", "headers": [...], "rows": [[...], ...] }
 * Без поля confirmed_by override не применяется (ошибка).
 *
 * Результат — «сырые» таблицы (строки как в книге). Разбор чисел делает код в module/data с тегом @rule.
 * Без зависимостей (Node ≥ 18).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = process.env.OW_RULES_ROOT
  ? path.resolve(process.env.OW_RULES_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LIST = path.join(ROOT, "rules-spec/tables/_tables.json");
const OVERRIDES = path.join(ROOT, "rules-spec/tables/overrides");
const OUT = path.join(ROOT, "system/module/data/tables");

const splitRow = line => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(c => c.trim());

/** Найти таблицу по block id в тексте заметки. */
export function extractTable(text, id) {
  const lines = text.split("\n").map(l => l.replace(/^>\s?/, ""));
  const anchor = lines.findIndex(l => l.trim() === `^${id}`);
  if (anchor < 0) throw new Error(`нет block id ^${id}`);
  let end = anchor - 1;
  while (end >= 0 && !lines[end].trim().startsWith("|")) end--;
  let start = end;
  while (start > 0 && lines[start - 1].trim().startsWith("|")) start--;
  const rows = lines.slice(start, end + 1).map(splitRow);
  if (rows.length < 2 || !rows[1].every(c => /^:?-{3,}:?$/.test(c))) throw new Error(`^${id}: не похоже на Markdown-таблицу`);
  let title = "";
  for (let k = start - 1; k >= Math.max(0, start - 4); k--) {
    const m = lines[k].match(/Таблица\s+\d+-\d+[^*]*/);
    if (m) { title = m[0].replace(/\*+/g, "").trim(); break; }
  }
  return { title, headers: rows[0], rows: rows.slice(2) };
}

function pageOf(text) {
  return text.match(/^source:\s*"?([^"\n]+)"?/m)?.[1] ?? "";
}

export function buildAll() {
  const list = JSON.parse(fs.readFileSync(LIST, "utf8"));
  const out = new Map();
  const errors = [];
  for (const { id, note } of list) {
    try {
      const text = fs.readFileSync(path.join(ROOT, note), "utf8");
      const table = { id, ...extractTable(text, id), source: { note, anchor: `^${id}`, book: pageOf(text) } };
      const ovFile = path.join(OVERRIDES, `${id}.json`);
      if (fs.existsSync(ovFile)) {
        const ov = JSON.parse(fs.readFileSync(ovFile, "utf8"));
        if (!ov.confirmed_by) throw new Error(`override ${id} без confirmed_by — не применяется`);
        Object.assign(table, { headers: ov.headers ?? table.headers, rows: ov.rows ?? table.rows });
        table.override = { reason: ov.reason, pdf_page: ov.pdf_page, confirmed_by: ov.confirmed_by };
      }
      const name = id.replace(/^table-/, "table-");
      const body = `/**\n * ${table.title || id}\n * СГЕНЕРИРОВАНО tools/rules/extract-tables.mjs из «${note}». Не править руками.\n * @internal данные книги без логики; разбор — в модулях с @rule\n */\nexport default ${JSON.stringify(table, null, 2)};\n`;
      out.set(`${name}.mjs`, body);
    } catch (e) {
      errors.push(`${id}: ${e.message}`);
    }
  }
  return { out, errors };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const check = process.argv.includes("--check");
  const { out, errors } = buildAll();
  let stale = 0;
  if (!check) fs.mkdirSync(OUT, { recursive: true });
  for (const [file, body] of out) {
    const p = path.join(OUT, file);
    const current = fs.existsSync(p) ? fs.readFileSync(p, "utf8") : null;
    if (current === body) continue;
    if (check) { stale++; console.error(`✗ ${path.relative(ROOT, p)} устарел или отсутствует — запустите npm run tables:build`); }
    else { fs.writeFileSync(p, body); console.error(`записано: ${path.relative(ROOT, p)}`); }
  }
  if (fs.existsSync(OUT)) for (const f of fs.readdirSync(OUT)) {
    if (f.endsWith(".mjs") && !out.has(f)) {
      if (check) { stale++; console.error(`✗ лишний файл ${f} (нет в _tables.json)`); }
      else { fs.rmSync(path.join(OUT, f)); console.error(`удалено: ${f}`); }
    }
  }
  for (const e of errors) console.error(`✗ ${e}`);
  if (errors.length || stale) process.exit(1);
  console.error(`tables: OK (${out.size})`);
}
