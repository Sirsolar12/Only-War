/**
 * Перепись JSDoc (D-152, C-086): для каждого `system/module/data/*.mjs` × экспорта, у которого
 * есть контракт в `tests/contracts/*.contract.test.mjs` — разбирается ли JSDoc (а если нет,
 * почему) и сколько мутаций нарушили бы D-152 при текущем коде. Только отчёт, без правок;
 * остаток модулей аналитик делит по этой таблице.
 *
 * Механика: `node:module.registerHooks` перехватывает `node:test` (тест-колбэк прогоняется,
 * результат проглатывается — TAP не нужен) и загрузку `contract-fuzz.mjs` (`fuzzContract`
 * записывает спецификацию в вместо прогона). Контрактные файлы импортируются целиком,
 * затем каждый записанный экспорт сверяется со своим JSDoc через `auditJsdocSpec`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// node:module.registerHooks появился в Node 22.15 (D-154 п. 6): на старой версии —
// понятная ошибка вместо «property registerHooks is not a function»
const [nodeMajor, nodeMinor] = process.versions.node.split(".").map(Number);
if (nodeMajor < 22 || (nodeMajor === 22 && nodeMinor < 15)) {
  console.error(`jsdoc-census: нужен Node ≥ 22.15 (node:module.registerHooks), текущая версия ${process.version}`);
  process.exit(1);
}
const { registerHooks } = await import("node:module");

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

const MOCK_TEST = `
export function test(name, fn) { if (typeof fn === "function") return fn({ name }); }
export function describe(name, fn) { if (typeof fn === "function") return fn({ name }); }
export function it(name, fn) { if (typeof fn === "function") return fn({ name }); }
export function before(fn) { if (typeof fn === "function") return fn({}); }
export function after(fn) { if (typeof fn === "function") return fn({}); }
export function beforeEach(fn) { if (typeof fn === "function") return fn({}); }
export function afterEach(fn) { if (typeof fn === "function") return fn({}); }
export default test;
`;

const FUZZ_MARKER = "export function fuzzContract(fn, spec) {";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "node:test" && context.parentURL && context.parentURL.includes("/tests/contracts/")) {
      return { url: "ow-census:node-test", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url === "ow-census:node-test") {
      return { format: "module", source: MOCK_TEST, shortCircuit: true };
    }
    if (url.endsWith("/tests/helpers/contract-fuzz.mjs")) {
      const src = fs.readFileSync(fileURLToPath(url), "utf8");
      if (!src.includes(FUZZ_MARKER)) {
        throw new Error("census: маркер fuzzContract не найден — обновите инструмент");
      }
      const transformed = src.replace(FUZZ_MARKER, "function fuzzContractImpl(fn, spec) {")
        + "\nexport function fuzzContract(fn, spec) { (globalThis.__OW_CENSUS__ ??= []).push({ fn, spec }); return 0; }\n";
      return { format: "module", source: transformed, shortCircuit: true };
    }
    return nextLoad(url, context);
  },
});

const { auditJsdocSpec } = await import(pathToFileURL(path.join(ROOT, "tests/helpers/contract-fuzz.mjs")).href);

/** Все контрактные файлы. */
const contractsDir = path.join(ROOT, "tests", "contracts");
const contractFiles = fs.readdirSync(contractsDir).filter((f) => f.endsWith(".contract.test.mjs")).sort();

/** Записанные { file, fn, spec } по мере импорта контрактов. */
const recorded = [];
globalThis.__OW_CENSUS__ = [];
const importErrors = [];
for (const f of contractFiles) {
  const before = globalThis.__OW_CENSUS__.length;
  try {
    await import(pathToFileURL(path.join(contractsDir, f)).href);
  } catch (err) {
    importErrors.push(`${f}: ${err.message}`);
  }
  for (const entry of globalThis.__OW_CENSUS__.slice(before)) {
    recorded.push({ file: f, ...entry });
  }
}

/** Модули data/ и их экспорты. */
const dataDir = path.join(ROOT, "system", "module", "data");
const dataFiles = fs.readdirSync(dataDir).filter((f) => f.endsWith(".mjs")).sort();
const modules = new Map(); // relPath → { exports, error? }
for (const f of dataFiles) {
  const rel = `system/module/data/${f}`;
  try {
    modules.set(rel, { exports: await import(pathToFileURL(path.join(dataDir, f)).href) });
  } catch (err) {
    modules.set(rel, { exports: null, error: err.message });
  }
}

/** Сопоставление спецификаций с экспортами: fn обязан совпасть по ссылке. */
const rows = [];
const unmatched = [];
const seen = new Set();
for (const rec of recorded) {
  let matched = false;
  for (const [rel, mod] of modules) {
    if (!mod.exports) continue;
    for (const [exportName, value] of Object.entries(mod.exports)) {
      if (value === rec.fn && rec.spec && rec.spec.name === exportName) {
        matched = true;
        const key = `${rel}::${exportName}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const audit = auditJsdocSpec(rec.fn, rec.spec, rel);
        rows.push({ module: rel, export: exportName, contract: rec.file, ...audit });
      }
    }
  }
  if (!matched) unmatched.push(`${rec.file}: ${rec.spec?.name ?? "?"}`);
}

rows.sort((a, b) => a.module.localeCompare(b.module) || a.export.localeCompare(b.export));

/** Печать таблицы и деталей. */
const out = [];
out.push("## Перепись JSDoc (D-152, C-086)");
out.push("");
out.push("| модуль | экспорт | контракт | JSDoc разбирается | нарушений D-152 |");
out.push("|---|---|---|---|---|");
for (const r of rows) {
  const parseable = r.parseable ? "да" : `нет: ${r.reason}`;
  const viol = r.parseable ? String(r.violations.length) : "—";
  out.push(`| ${r.module.replace("system/module/data/", "")} | ${r.export} | ${r.contract} | ${parseable} | ${viol} |`);
}
out.push("");
const withViol = rows.filter((r) => r.parseable && r.violations.length > 0);
if (withViol.length > 0) {
  out.push("### Нарушения по экспортам");
  out.push("");
  for (const r of withViol) {
    out.push(`- **${r.module}:${r.export}** — ${r.violations.length}:`);
    for (const v of r.violations) out.push(`  - ${v.split("\n")[0]}`);
  }
  out.push("");
}
if (unmatched.length > 0) {
  out.push(`### Вне system/module/data/ (не в таблице): ${unmatched.length}`);
  for (const u of [...new Set(unmatched)]) out.push(`- ${u}`);
  out.push("");
}
if (importErrors.length > 0) {
  out.push("### Ошибки импорта контрактов");
  for (const e of importErrors) out.push(`- ${e}`);
  out.push("");
}
const modErrors = [...modules.entries()].filter(([, m]) => m.error);
if (modErrors.length > 0) {
  out.push("### Ошибки импорта модулей data/");
  for (const [rel, m] of modErrors) out.push(`- ${rel}: ${m.error}`);
  out.push("");
}
console.log(out.join("\n"));
