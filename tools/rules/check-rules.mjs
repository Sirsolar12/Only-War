#!/usr/bin/env node
/**
 * Проверка соответствия «карточек правил» (rules-spec/) книге правил и коду.
 *
 *   node tools/rules/check-rules.mjs              — проверка, код выхода 1 при ошибках
 *   node tools/rules/check-rules.mjs --coverage   — + отчёт покрытия заметок хранилища карточками (Markdown в stdout)
 *
 * Что проверяется:
 *  1. Формат карточки: обязательные поля, уникальный id, допустимый статус, verified_by для проверенных.
 *  2. КАЖДАЯ цитата (> [!quote] <путь к заметке>) дословно (после нормализации пробелов/разметки/кавычек/тире/ё)
 *     присутствует в указанной заметке хранилища. Выдуманная или «пересказанная» цитата = ошибка.
 *  3. Wiki-ссылки [[…]] в карточке указывают на существующие заметки и заголовки.
 *  4. Для status: implemented — файлы из code:/tests: существуют и содержат `@rule <ID>`/`<ID>`.
 *  5. Каждый `@rule <ID>` в system/ и tests/ ссылается на существующую карточку в статусе verified/implemented
 *     (код по черновику или спорному правилу = ошибка).
 *  6. Каждый export в system/module/{dice,automation,data}/ имеет в JSDoc `@rule <ID>` или `@internal`.
 *  7. Полнота: все заметки обоих хранилищ, содержащие keywords: карточки, процитированы или перечислены в reviewed:
 *     (для verified/implemented — ошибка, для черновиков — предупреждение).
 *
 * Без зависимостей (Node ≥ 18).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// OW_RULES_ROOT — корень для тестов самого скрипта (tests/fixtures/rules-root).
const ROOT = process.env.OW_RULES_ROOT
  ? path.resolve(process.env.OW_RULES_ROOT)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ALL = process.argv.includes("--all"); // полный список непросмотренных заметок
const SPEC_DIR = path.join(ROOT, "rules-spec");
const STATUSES = ["draft", "needs-ruling", "verified", "implemented", "deprecated"];
const TRUSTED = new Set(["verified", "implemented"]);
const MECHANICS_DIRS = ["system/module/dice", "system/module/automation", "system/module/data"];
const RULE_TAG = /@rule\s+(OW-[A-Z0-9-]+)/g;

const errors = [];
const warnings = [];
const err = (file, msg) => errors.push(`✗ ${rel(file)}: ${msg}`);
const warn = (file, msg) => warnings.push(`! ${rel(file)}: ${msg}`);
const rel = f => path.relative(ROOT, f) || f;

/* ---------- утилиты ---------- */

function walk(dir, filter) {
  if (!fs.existsSync(dir)) return [];
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, filter));
    else if (filter(p)) out.push(p);
  }
  return out;
}

/** Нормализация для сравнения цитат: разметка, кавычки, тире, ё, пробелы, переносы. */
export function normalize(text) {
  return text
    .replace(/^>\s?/gm, "")                 // callout-префиксы
    .replace(/\[\[([^\]|]*\|)?([^\]]*)\]\]/g, "$2") // wiki-ссылки → текст
    .replace(/[*_`]/g, "")                  // курсив/жирный/код
    .replace(/[«»“”„"]/g, '"')
    .replace(/[‐‑‒–—−]/g, "-")
    .replace(/[ёЁ]/g, m => (m === "ё" ? "е" : "Е"))
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function resolveNote(link) {
  const [p] = link.split("#");
  const candidates = [p, `${p}.md`].map(x => path.join(ROOT, x.trim()));
  return candidates.find(c => fs.existsSync(c) && fs.statSync(c).isFile()) ?? null;
}

const noteCache = new Map();
function readNote(file) {
  if (!noteCache.has(file)) {
    const raw = fs.readFileSync(file, "utf8");
    noteCache.set(file, { raw, norm: normalize(raw) });
  }
  return noteCache.get(file);
}

/** Мини-парсер YAML-frontmatter: `key: value`, `key: [a, b]`, списки `- item`. */
function parseFrontmatter(src) {
  const m = src.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) return { data: null, body: src };
  const data = {};
  let listKey = null;
  for (const line of m[1].split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) { data[listKey].push(unquote(item[1])); continue; }
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (!kv) continue;
    const [, k, vRaw] = kv;
    const v = vRaw.replace(/\s+#.*$/, "").trim();
    if (v === "") { data[k] = []; listKey = k; continue; }
    listKey = null;
    if (v.startsWith("[") && v.endsWith("]")) data[k] = v.slice(1, -1).split(",").map(s => unquote(s.trim())).filter(Boolean);
    else data[k] = unquote(v);
  }
  return { data, body: src.slice(m[0].length) };
}
const unquote = s => s.replace(/^["']|["']$/g, "");

/** Цитаты: блок `> [!quote] <путь>` + последующие строки `> …`. */
function parseQuotes(body) {
  const lines = body.split("\n");
  const quotes = [];
  for (let i = 0; i < lines.length; i++) {
    const h = lines[i].match(/^>\s*\[!quote\][-+]?\s+(.+?)\s*$/);
    if (!h) continue;
    const buf = [];
    let j = i + 1;
    for (; j < lines.length && /^>/.test(lines[j]); j++) buf.push(lines[j].replace(/^>\s?/, ""));
    quotes.push({ source: h[1].replace(/^\[\[|\]\]$/g, "").split("|")[0], text: buf.join(" "), line: i + 1 });
    i = j - 1;
  }
  return quotes;
}

let vaultNotesCache = null;
function allVaultNotes() {
  vaultNotesCache ??= ["Only War — Книга правил", "Only War — Дополнения"]
    .flatMap(v => walk(path.join(ROOT, v), p => p.endsWith(".md")))
    .filter(p => !/Указатель таблиц|Оглавление|Only War — (Книга правил|Дополнения)\.md$/.test(p));
  return vaultNotesCache;
}

/* ---------- 1–4: карточки ---------- */

const cards = new Map();
const citedNotes = new Map(); // note → [ids]
const reviewedNotes = new Map(); // note → [ids] (перечислена в reviewed:)

// служебные файлы: _README, _TEMPLATE, сводки digests/ и overrides таблиц — не карточки
const isCard = p => p.endsWith(".md") && !path.basename(p).startsWith("_") && !/(^|[\\/])(digests|tables)[\\/]/.test(path.relative(SPEC_DIR, p));
for (const file of walk(SPEC_DIR, isCard)) {
  const src = fs.readFileSync(file, "utf8");
  const { data, body } = parseFrontmatter(src);
  if (!data) { err(file, "нет frontmatter"); continue; }
  for (const k of ["id", "title", "status"]) if (!data[k]) err(file, `нет поля «${k}»`);
  if (!data.id) continue;
  if (!/^OW-[A-Z0-9-]+$/.test(data.id)) err(file, `id «${data.id}» должен соответствовать OW-[A-Z0-9-]+`);
  if (cards.has(data.id)) err(file, `повтор id ${data.id} (уже в ${rel(cards.get(data.id).file)})`);
  if (!STATUSES.includes(data.status)) err(file, `статус «${data.status}» не из ${STATUSES.join("/")}`);
  if (TRUSTED.has(data.status) && !data.verified_by) err(file, "статус verified/implemented требует verified_by");

  const quotes = parseQuotes(body);
  if (!quotes.length) err(file, "нет ни одной цитаты (> [!quote] <заметка>) — нет цитаты, нет правила");
  for (const q of quotes) {
    const note = resolveNote(q.source);
    if (!note) { err(file, `строка ${q.line}: заметка не найдена: ${q.source}`); continue; }
    const needle = normalize(q.text.replace(/\s*\[…\]\s*|\s*\[\.\.\.\]\s*/g, " … "));
    const parts = needle.split("…").map(s => s.trim()).filter(Boolean); // «[…]» — разрешённый пропуск
    const hay = readNote(note).norm;
    let pos = 0;
    for (const part of parts) {
      const at = hay.indexOf(part, pos);
      if (at === -1) { err(file, `строка ${q.line}: цитата не найдена дословно в «${rel(note)}»: «${part.slice(0, 90)}…»`); break; }
      pos = at + part.length;
    }
    const list = citedNotes.get(note) ?? [];
    list.push(data.id);
    citedNotes.set(note, list);
  }

  for (const m of body.matchAll(/\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/g)) {
    const [target, heading] = m[1].split("#");
    const note = resolveNote(target);
    if (!note) { err(file, `ссылка на несуществующую заметку [[${m[1]}]]`); continue; }
    if (heading) {
      const raw = readNote(note).raw;
      const h = heading.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (!new RegExp(`^#{1,6}\\s+${h}\\s*$`, "m").test(raw)) err(file, `в «${rel(note)}» нет заголовка «${heading}»`);
    }
  }

  const arr = v => (Array.isArray(v) ? v : v ? [v] : []);
  if (data.status === "implemented") {
    const code = arr(data.code), tests = arr(data.tests);
    if (!code.length) err(file, "implemented без code:");
    if (!tests.length) err(file, "implemented без tests:");
    for (const c of code) {
      const f = path.join(ROOT, c.split("#")[0]);
      if (!fs.existsSync(f)) err(file, `code: нет файла ${c}`);
      else if (!fs.readFileSync(f, "utf8").includes(`@rule ${data.id}`)) err(file, `code: в ${c} нет «@rule ${data.id}»`);
    }
    for (const t of tests) {
      const f = path.join(ROOT, t);
      if (!fs.existsSync(f)) err(file, `tests: нет файла ${t}`);
      else if (!fs.readFileSync(f, "utf8").includes(data.id)) err(file, `tests: в ${t} не упомянут ${data.id}`);
    }
  }
  if (data.status === "verified" && !/##\s+Тест-кейсы/.test(body)) warn(file, "нет раздела «## Тест-кейсы»");

  // Полнота: каждая заметка обоих хранилищ, где встречается ключевое слово, должна быть процитирована
  // или явно перечислена в reviewed: (просмотрена, к механике не относится / учтена).
  const keywords = arr(data.keywords);
  if (!keywords.length && data.status !== "deprecated") warn(file, "нет keywords: — полнота поиска по хранилищам не проверяется");
  const cited = new Set(quotes.map(q => resolveNote(q.source)).filter(Boolean));
  const reviewed = new Set(arr(data.reviewed).map(r => resolveNote(r)).filter(Boolean));
  for (const r of arr(data.reviewed)) if (!resolveNote(r)) err(file, `reviewed: заметка не найдена: ${r}`);
  for (const note of reviewed) reviewedNotes.set(note, [...(reviewedNotes.get(note) ?? []), data.id]);
  const missed = [];
  for (const note of allVaultNotes()) {
    if (cited.has(note) || reviewed.has(note)) continue;
    const norm = readNote(note).norm;
    const hit = keywords.find(k => norm.includes(normalize(k)));
    if (hit) missed.push(`${rel(note)} [«${hit}»]`);
  }
  if (missed.length) {
    const msg = `не просмотрено заметок с ключевыми словами: ${missed.length}\n    ${(ALL ? missed : missed.slice(0, 15)).join("\n    ")}${!ALL && missed.length > 15 ? "\n    … (полный список: --all)" : ""}`;
    TRUSTED.has(data.status) ? err(file, msg) : warn(file, msg);
  }
  cards.set(data.id, { file, data });
}

/* ---------- 5–6: код ---------- */

const codeFiles = [...walk(path.join(ROOT, "system"), p => p.endsWith(".mjs")), ...walk(path.join(ROOT, "tests"), p => p.endsWith(".mjs"))];
for (const f of codeFiles) {
  const src = fs.readFileSync(f, "utf8");
  for (const m of src.matchAll(RULE_TAG)) {
    const card = cards.get(m[1]);
    if (!card) err(f, `@rule ${m[1]} — такой карточки нет в rules-spec/`);
    else if (!TRUSTED.has(card.data.status)) err(f, `@rule ${m[1]} — карточка в статусе «${card.data.status}», код по непроверенному правилу запрещён`);
  }
}
for (const dir of MECHANICS_DIRS) {
  for (const f of walk(path.join(ROOT, dir), p => p.endsWith(".mjs") && !p.endsWith("_module.mjs"))) {
    const lines = fs.readFileSync(f, "utf8").split("\n");
    lines.forEach((line, i) => {
      if (!/^export\s+(default\s+)?(async\s+)?(function|class|const)\s/.test(line)) return;
      let j = i - 1;
      while (j >= 0 && lines[j].trim() === "") j--;
      if (j < 0 || !lines[j].trim().endsWith("*/")) { err(f, `строка ${i + 1}: export без JSDoc с @rule/@internal`); return; }
      let k = j;
      while (k >= 0 && !lines[k].includes("/**")) k--;
      const doc = lines.slice(Math.max(k, 0), j + 1).join("\n");
      if (!/@rule\s+OW-|@internal/.test(doc)) err(f, `строка ${i + 1}: export без @rule <ID> или @internal`);
    });
  }
}

/* ---------- отчёт ---------- */

const byStatus = Object.fromEntries(STATUSES.map(s => [s, 0]));
for (const { data } of cards.values()) byStatus[data.status] = (byStatus[data.status] ?? 0) + 1;
console.error(`Карточек: ${cards.size} (${Object.entries(byStatus).filter(([, n]) => n).map(([s, n]) => `${s}: ${n}`).join(", ") || "—"})`);
console.error(`Файлов кода/тестов просмотрено: ${codeFiles.length}`);
for (const w of warnings) console.error(w);
for (const e of errors) console.error(e);

if (process.argv.includes("--coverage")) {
  const vaults = ["Only War — Книга правил", "Only War — Дополнения"];
  const ruleDirs = /\/(01 Игровой процесс|03 Создание персонажа|04 Умения|05 Таланты и особенности|06 Арсенал|07 Психосилы|08 Бой|09 Мастер)\//;
  const rows = [];
  for (const v of vaults) for (const f of walk(path.join(ROOT, v), p => p.endsWith(".md"))) {
    if (v.endsWith("Книга правил") && !ruleDirs.test(f)) continue;
    rows.push([rel(f), citedNotes.get(f) ?? [], reviewedNotes.get(f) ?? []]);
  }
  const covered = rows.filter(r => r[1].length || r[2].length).length;
  console.log(`# Покрытие заметок карточками правил\n\nПокрыто: ${covered} из ${rows.length}\n\n| Заметка | Карточки |\n|---|---|`);
  // процитирована — id; только в reviewed: — id (reviewed); ни то ни другое — «—» (D-052, ревью Q-195)
  for (const [n, ids, rev] of rows) {
    const c = [...new Set(ids)];
    const r = [...new Set(rev)].filter(id => !c.includes(id)).map(id => `${id} (reviewed)`);
    console.log(`| ${n} | ${[...c, ...r].join(", ") || "—"} |`);
  }
}

if (errors.length) { console.error(`\nОшибок: ${errors.length}`); process.exit(1); }
console.error("OK");
