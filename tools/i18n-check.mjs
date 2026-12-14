#!/usr/bin/env node
/**
 * Проверка локализации:
 *  1. ключи system/lang/ru.json и en.json совпадают 1:1, значения не пустые;
 *  2. каждый ключ `OW.…`/`TYPES.…`, упомянутый в system/ (mjs, hbs, json), есть в ru.json;
 *  3. для каждого подтипа из system.json есть TYPES.<Doc>.<type>.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SYS = path.join(ROOT, "system");
const errors = [];

export function flatten(obj, prefix = "") {
  return Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? flatten(v, `${prefix}${k}.`) : [[`${prefix}${k}`, v]]);
}

const load = l => new Map(flatten(JSON.parse(fs.readFileSync(path.join(SYS, "lang", `${l}.json`), "utf8"))));
const ru = load("ru");
const en = load("en");

for (const [k, v] of ru) {
  if (!en.has(k)) errors.push(`нет в en.json: ${k}`);
  if (typeof v !== "string" || !v.trim()) errors.push(`пустое значение в ru.json: ${k}`);
}
for (const [k, v] of en) {
  if (!ru.has(k)) errors.push(`нет в ru.json: ${k}`);
  if (typeof v !== "string" || !v.trim()) errors.push(`пустое значение в en.json: ${k}`);
}

// 2. ключи, используемые в коде. Шаблонные ключи (`OW.${prefix}.${id}.label`) проверяются через config ниже.
function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return ["lang", "packs"].includes(e.name) ? [] : walk(p);
    return /\.(mjs|hbs|json)$/.test(e.name) ? [p] : [];
  });
}
// префиксы (LOCALIZATION_PREFIXES) допустимы, если под ними есть ключи
const isPrefix = k => [...ru.keys()].some(x => x.startsWith(`${k}.`));
const KEY = /["'`]((?:OW|TYPES)\.[A-Za-z0-9_.]+[A-Za-z0-9_])["'`]/g;
for (const f of walk(SYS)) {
  const text = fs.readFileSync(f, "utf8");
  for (const m of text.matchAll(KEY)) if (!ru.has(m[1]) && !isPrefix(m[1])) errors.push(`${path.relative(ROOT, f)}: ключ ${m[1]} отсутствует в ru.json`);
}

// 3. подтипы документов
const manifest = JSON.parse(fs.readFileSync(path.join(SYS, "system.json"), "utf8"));
for (const [doc, types] of Object.entries(manifest.documentTypes ?? {})) for (const t of Object.keys(types)) {
  if (!ru.has(`TYPES.${doc}.${t}`)) errors.push(`нет названия подтипа TYPES.${doc}.${t}`);
}

// 4. словари config.mjs: все label/abbr существуют (config — чистый модуль без Foundry, импортируется напрямую)
const { OW } = await import(path.join(SYS, "module/config.mjs"));
for (const [group, entries] of Object.entries(OW)) for (const [id, e] of Object.entries(entries)) {
  for (const key of Object.values(e)) if (!ru.has(key)) errors.push(`config ${group}.${id}: ключ ${key} отсутствует в ru.json`);
}

for (const e of errors) console.error(`✗ ${e}`);
if (errors.length) { console.error(`\nОшибок локализации: ${errors.length}`); process.exit(1); }
console.error(`i18n: OK (${ru.size} ключей)`);
