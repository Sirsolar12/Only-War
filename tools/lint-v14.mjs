#!/usr/bin/env node
/**
 * Проверка кода system/ на устаревшие и удалённые в Foundry v14 API (AGENTS.md §4, колонка «Нельзя»).
 * Каждое вхождение — ошибка. Исключение для строки: комментарий `// lint-v14-allow: <причина>`.
 *
 *   node tools/lint-v14.mjs [dir=system]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/** [регулярка, что не так, чем заменить] */
export const FORBIDDEN = [
  [/\btemplate\.json\b/, "template.json устарел (14.352)", "system.json → documentTypes + TypeDataModel"],
  [/\.data\.data\b/, "API v9", "document.system"],
  [/\bsystemDataModels\b/, "старое имя", "CONFIG.<Doc>.dataModels"],
  [/\bgetData\s*\(/, "AppV1", "_prepareContext(options)"],
  [/\bactivateListeners\s*\(/, "AppV1", "static DEFAULT_OPTIONS.actions + data-action"],
  [/\bhtml\.find\s*\(|\$\(/, "jQuery", "нативный DOM"],
  [/\b(Actors|Items)\.(registerSheet|unregisterSheet)\b/, "устаревшая регистрация листов", "foundry.applications.apps.DocumentSheetConfig.registerSheet"],
  [/\bnew\s+Dialog\s*\(|\bDialog\.(confirm|prompt)\b/, "AppV1 Dialog", "foundry.applications.api.DialogV2"],
  [/\brollMode\b|DICE_ROLL_MODES/, "rollMode устарел", "messageMode / ChatMessage.applyMode"],
  [/["']renderChatMessage["']/, "jQuery-хук", "renderChatMessageHTML"],
  [/ACTIVE_EFFECT_MODES|legacyTransferral/, "AE v1 / удалено в v14", "effect.system.changes, type: \"add\" …"],
  [/\b(effect|ae)\.changes\b/, "AE v1", "effect.system.changes"],
  [/["'][\w.]*-=\w+["']\s*:/, "устаревшее удаление ключей", "foundry.data.operators._del"],
  [/\bgame\.i18n\.format\s*\(/, "слито в localize", "game.i18n.localize(key, data)"],
  [/\bMeasuredTemplate\b|canvas\.templates\b/, "MeasuredTemplate удалён", "Regions"],
  [/statusEffects\.push\s*\(/, "statusEffects — объект", "CONFIG.statusEffects.<id> = {...}"],
  [/(?<!\.)\bTextEditor\.enrichHTML\b/, "глобальный TextEditor", "foundry.applications.ux.TextEditor.implementation.enrichHTML"],
  [/(?<![.\w])loadTemplates\s*\(/, "глобальный loadTemplates", "foundry.applications.handlebars.loadTemplates"],
  [/(?<![.\w])renderTemplate\s*\(/, "глобальный renderTemplate", "foundry.applications.handlebars.renderTemplate"],
  [/(?<![.\w])(mergeObject|duplicate|getProperty|setProperty|randomID)\s*\(/, "глобальные алиасы утилит", "foundry.utils.*"],
  [/\beval\s*\(|new\s+Function\s*\(/, "выполнение кода из данных запрещено (D-011)", "декларативные system.rules"]
];

function walk(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "packs" ? [] : walk(p);
    return /\.(mjs|js|hbs)$/.test(e.name) ? [p] : [];
  });
}

export function lintText(text) {
  const out = [];
  text.split("\n").forEach((line, i) => {
    if (/lint-v14-allow:/.test(line)) return;
    const code = line.replace(/\/\/.*$/, "");           // комментарии строки не проверяем
    for (const [re, why, fix] of FORBIDDEN) if (re.test(code)) out.push({ line: i + 1, why, fix, text: line.trim() });
  });
  return out;
}

/** Помощники Handlebars ядра v14 (PITFALLS §5, проверены в Foundry пользователем 2026-12-10) + встроенные. */
export const CORE_HELPERS = new Set([
  "localize", "checked", "disabled", "concat", "ifThen", "numberFormat", "numberInput",
  "object", "radioBoxes", "selectOptions", "formInput", "formGroup", "filePicker", "rangePicker",
  "editor", "eq", "ne", "lt", "lte", "gt", "gte", "and", "or", "not",
  "if", "unless", "each", "with", "lookup", "log",
]);

/** Встроенные блочные формы ядра — блок без аргументов (`{{#if}}`) сам по себе не помощник (Q-257-3). */
const CORE_BLOCKS = new Set(["if", "unless", "each", "with"]);

/** Помощники, зарегистрированные системой (`Handlebars.registerHelper("имя", …)` в исходнике). */
export function systemHelpers(onlyWarSource) {
  return new Set([...onlyWarSource.matchAll(/Handlebars\.registerHelper\(\s*["']([\w-]+)["']/g)].map((m) => m[1]));
}

/**
 * Проверка шаблона (прогон 1 п. 6): каждый используемый помощник — `{{name …}}`, `{{#name …}}`,
 * `(name …)` — должен быть в перечне ядра v14 (PITFALLS §5) или зарегистрирован системой; иначе
 * в настоящем Foundry шаблон падает с `Missing helper`. Переменные контекста (`{{w.name}}`,
 * `{{a}}`) помощниками не считаются: без аргументов и/или точечный путь.
 * @returns {Array<{line: number, helper: string}>}
 */
export function lintTemplate(text, allowed = CORE_HELPERS) {
  const out = [];
  const cleaned = text // комментарии — пробелами (нумерация строк сохраняется)
    .replace(/\{\{!--[\s\S]*?--\}\}/g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/\{\{![^}]*\}\}/g, (m) => m.replace(/[^\n]/g, " "));
  cleaned.split("\n").forEach((line, i) => {
    // и обычный {{expr}}, и raw-output {{{expr}}} (Q-257-3: handlebars бросает Missing helper и на тройных)
    for (const m of line.matchAll(/\{\{{?\s*([^{}]+?)\s*\}\}\}?/g)) {
      let expr = m[1];
      // подвыражения: (name …)
      for (const sub of expr.matchAll(/\(([\w-]+)\b/g)) {
        if (!allowed.has(sub[1])) out.push({ line: i + 1, helper: sub[1] });
      }
      // ветка {{else}} / {{else if b}} / {{else unless x}} / {{else each item}} (Q-257-4):
      // имя после else проверяется по перечню как обычный вызов
      const elseMatch = /^(else\b)\s*([\s\S]*)$/.exec(expr);
      if (elseMatch && elseMatch[2].trim() === "") continue; // {{else}} — не помощник
      if (elseMatch) expr = elseMatch[2];
      // блок {{#name}} / {{^name}}; закрывающий {{/name}} — не помощник
      const blockMatch = /^([#^])\s*([\s\S]+)$/.exec(expr);
      const isBlock = Boolean(blockMatch);
      if (isBlock) expr = blockMatch[2];
      const headMatch = /^([A-Za-z_$][\w$.-]*)/.exec(expr);
      if (!headMatch) continue;
      const head = headMatch[1];
      if (head.startsWith("@")) continue; // {{@index}}, {{@last}}, {{@root.x}}
      if (head.includes(".")) continue; // путь контекста: {{w.name}}, {{system.x}}, {{this.x}}
      if (head === "this") continue; // {{this}} — контекст, не помощник
      const hasArgs = Boolean(expr.slice(headMatch[0].length).trim());
      // Стратегия для блока без аргументов (Q-257-3): {{#unknown}} — помощник, если имя не
      // встроенная блочная форма ядра (if/unless/each/with); блок по пути контекста (`{{#list}}`)
      // в шаблонах среза не используется — такие имена считаются помощником (детерминированно
      // ловит Missing helper; путь-блок нужно писать как `{{#each list}}`)
      if (isBlock && !hasArgs && CORE_BLOCKS.has(head)) continue;
      if (!hasArgs && !isBlock) continue; // переменная контекста: {{a}}, {{else}}
      if (!allowed.has(head)) out.push({ line: i + 1, helper: head });
    }
  });
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const dir = path.resolve(ROOT, process.argv[2] ?? "system");
  const allowed = new Set([
    ...CORE_HELPERS,
    ...systemHelpers(fs.readFileSync(path.join(ROOT, "system", "only-war.mjs"), "utf8")),
  ]);
  let n = 0;
  for (const f of walk(dir)) {
    const text = fs.readFileSync(f, "utf8");
    for (const p of lintText(text)) {
      n++;
      console.error(`✗ ${path.relative(ROOT, f)}:${p.line}: ${p.why} → ${p.fix}\n    ${p.text}`);
    }
    if (f.endsWith(".hbs")) for (const p of lintTemplate(text, allowed)) {
      n++;
      console.error(`✗ ${path.relative(ROOT, f)}:${p.line}: помощник "${p.helper}" отсутствует в ядре v14 и не зарегистрирован системой → selectOptions или подготовка в _prepareContext (PITFALLS §5)`);
    }
  }
  if (n) { console.error(`\nНарушений v14: ${n}`); process.exit(1); }
  console.error("lint-v14: OK");
}
