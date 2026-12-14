/**
 * Форма входа по JSDoc (D-152, C-086): разбор `@param`/`@typedef` экспорта модуля в типы
 * по грамматике D-152 и структурная проверка значений `conforms`.
 *
 * Грамматика (D-152): примитивы `number, string, boolean, null, undefined`; литералы
 * (`'a'|'b'`, `5`, `true`/`false`); записи `{a: T, b?: T}`; массивы `Array<T>`/`T[]`;
 * `Record<string, T>`; `Set<T>`; функции `(…) => T`; объединения, в том числе тегированные
 * `{kind: 'x', …}|{kind: 'y', …}` (ветка выбирается значением тега); ссылки на `@typedef`
 * модуля и `import('./m.mjs').Name`; необязательные параметры `[name]`/`[name=…]`,
 * необязательные поля — `?`.
 *
 * Запрещено (D-152): `object`, `Object`, `*`, `any`, `{}`, проза в фигурных скобках.
 * Неразбираемый тип, неизвестная ссылка, отсутствие JSDoc или `@param` без типа — ошибка
 * с файлом, функцией и параметром (`JsdocShapeError`).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Корень репозитория: tests/helpers → корень. */
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Ошибка разбора JSDoc: всегда несёт файл, функцию и параметр (D-152). */
export class JsdocShapeError extends Error {
  constructor(message, ctx = {}) {
    const where = ctx.file
      ? `JSDoc ${ctx.file}${ctx.fn ? `:${ctx.fn}` : ""}${ctx.param ? `, параметр ${ctx.param}` : ""}: `
      : "JSDoc: ";
    super(where + message);
    this.name = "JsdocShapeError";
    this.file = ctx.file ?? null;
    this.fn = ctx.fn ?? null;
    this.param = ctx.param ?? null;
  }
}

/* ───────────────────────── кэш модулей и @typedef ───────────────────────── */

/** absPath → { typedefTexts: Map<имя, текст>, source } */
const moduleCache = new Map();

function loadModule(absPath) {
  const cached = moduleCache.get(absPath);
  if (cached) return cached;
  let source;
  try {
    source = fs.readFileSync(absPath, "utf8");
  } catch {
    throw new JsdocShapeError(`файл модуля не читается: ${absPath}`);
  }
  const typedefTexts = collectTypedefTexts(source);
  const entry = { typedefTexts, source, parsed: new Map(), inProgress: new Set() };
  moduleCache.set(absPath, entry);
  return entry;
}

/** Все `@typedef {тип} Имя` файла → Map<имя, текст типа> (сбалансированные скобки). */
function collectTypedefTexts(source) {
  const out = new Map();
  let idx = 0;
  for (;;) {
    const at = source.indexOf("@typedef", idx);
    if (at === -1) break;
    let i = at + "@typedef".length;
    while (i < source.length && /\s/.test(source[i])) i += 1;
    if (source[i] !== "{") { idx = at + 1; continue; }
    const close = matchBrace(source, i);
    if (close === -1) { idx = at + 1; continue; }
    // многострочный @typedef: ведущие «*» строк JSDoc-блока снимаются (D-154 п. 5)
    const typeText = source.slice(i + 1, close).replace(/^\s*\*+\s?/gm, "");
    let j = close + 1;
    while (j < source.length && /\s/.test(source[j])) j += 1;
    const nameMatch = /^[A-Za-z_$][\w$]*/.exec(source.slice(j));
    if (nameMatch) out.set(nameMatch[0], typeText);
    idx = j;
  }
  return out;
}

/** Индекс закрывающей скобки для открывающей на `open` (с учётом вложенности и кавычек). */
function matchBrace(source, open) {
  let depth = 0;
  let quote = null;
  for (let i = open; i < source.length; i += 1) {
    const c = source[i];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === "{") depth += 1;
    else if (c === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Разрешённый @typedef модуля (лениво, с защитой от циклов). */
function resolveTypedef(entry, name, ctx) {
  if (entry.parsed.has(name)) return entry.parsed.get(name);
  const text = entry.typedefTexts.get(name);
  if (text === undefined) {
    throw new JsdocShapeError(`неизвестный тип «${name}» — нет @typedef в файле`, ctx);
  }
  if (entry.inProgress.has(name)) {
    throw new JsdocShapeError(`цикл в @typedef «${name}»`, ctx);
  }
  entry.inProgress.add(name);
  try {
    const type = parseType(text, { ...ctx, param: `@typedef ${name}` }, entry);
    entry.parsed.set(name, type);
    return type;
  } finally {
    entry.inProgress.delete(name);
  }
}

/* ───────────────────────── разбор типов (рекурсивный спуск) ───────────────────────── */

const PRIMS = new Set(["number", "string", "boolean", "null", "undefined"]);
const FORBIDDEN_ATOMS = new Set(["object", "Object", "any"]);

/**
 * Разбор текста типа по грамматике D-152.
 * @param {string} text текст внутри `{…}` у `@param`/`@typedef`
 * @param {{file?: string, fn?: string, param?: string}} [ctx] для сообщений об ошибках
 * @param {object} [moduleEntry] модуль для ссылок на @typedef и import()
 * @returns {object} дерево типа
 * @throws {JsdocShapeError} запрещённый или неразбираемый тип
 */
export function parseType(text, ctx = {}, moduleEntry = null) {
  if (typeof text !== "string" || text.trim() === "") {
    throw new JsdocShapeError("пустой тип", ctx);
  }
  if (text.includes("`")) {
    throw new JsdocShapeError(
      `запрещённый тип: проза в фигурных скобках (${text.trim()}) — D-152`,
      ctx,
    );
  }
  const state = { s: text, i: 0, ctx, moduleEntry };
  const type = parseUnion(state);
  skipWs(state);
  if (state.i < state.s.length) {
    throw fail(state, `неразбираемый тип: «${text.trim()}» (лишнее «${state.s.slice(state.i)}»)`);
  }
  return type;
}

function fail(state, message) {
  return new JsdocShapeError(message, state.ctx);
}

function skipWs(state) {
  while (state.i < state.s.length && /\s/.test(state.s[state.i])) state.i += 1;
}

function peek(state) {
  skipWs(state);
  return state.s[state.i];
}

function parseUnion(state) {
  const branches = [parsePostfix(state)];
  while (peek(state) === "|") {
    state.i += 1;
    branches.push(parsePostfix(state));
  }
  if (branches.length === 1) return branches[0];
  return detectTaggedUnion(branches);
}

function parsePostfix(state) {
  let type = parseAtom(state);
  for (;;) {
    skipWs(state);
    if (state.s.startsWith("[]", state.i)) {
      state.i += 2;
      type = { kind: "array", elem: type };
    } else break;
  }
  return type;
}

function parseAtom(state) {
  const c = peek(state);
  if (c === undefined) throw fail(state, "неожиданный конец типа");
  if (c === "{") return parseObject(state);
  if (c === "(") return parseFn(state);
  if (c === "'" || c === '"') return parseStringLit(state);
  if (/[0-9]/.test(c)) return parseNumberLit(state);
  if (c === "-" && /[0-9]/.test(state.s[state.i + 1])) return parseNumberLit(state); // отрицательный литерал (D-154 п. 5)
  if (c === "*") throw fail(state, "запрещённый тип «*» (D-152)");
  if (c === "…") throw fail(state, "«…» допустимо только целиком в (…) => T");
  const ident = /^[A-Za-z_$][\w$]*/.exec(state.s.slice(state.i));
  if (!ident) throw fail(state, `неразбираемый тип: «${state.s.slice(state.i)}»`);
  const word = ident[0];
  state.i += word.length;
  if (FORBIDDEN_ATOMS.has(word)) {
    throw fail(state, `запрещённый тип «${word}» (D-152)`);
  }
  if (word === "unknown") {
    // D-153 п. 2: «любое значение» — только вход валидатора в validate.mjs
    if (!state.ctx.file || !String(state.ctx.file).endsWith("system/module/data/validate.mjs")) {
      throw fail(state, "unknown разрешён только в system/module/data/validate.mjs (D-153 п. 2)");
    }
    return { kind: "unknown" };
  }
  if (PRIMS.has(word)) return { kind: "prim", name: word };
  if (word === "true" || word === "false") return { kind: "lit", value: word === "true" };
  if (word === "Array") return parseGeneric(state, "Array");
  if (word === "Set") return parseGeneric(state, "Set");
  if (word === "Record") return parseRecord(state);
  if (word === "import") return parseImport(state);
  // ссылка на @typedef модуля
  if (!state.moduleEntry) {
    throw fail(state, `неизвестный тип «${word}» — нет контекста @typedef (укажите @typedef или import())`);
  }
  return resolveTypedef(state.moduleEntry, word, state.ctx);
}

function parseGeneric(state, word) {
  if (peek(state) !== "<") throw fail(state, `после «${word}» ожидается «<»`);
  state.i += 1;
  const elem = parseUnion(state);
  if (peek(state) !== ">") throw fail(state, `незакрытая «<» у «${word}»`);
  state.i += 1;
  if (word === "Array") return { kind: "array", elem };
  return { kind: "set", elem };
}

function parseRecord(state) {
  if (peek(state) !== "<") throw fail(state, "после «Record» ожидается «<»");
  state.i += 1;
  if (!state.s.startsWith("string", state.i)) throw fail(state, "Record<string, T> — первый аргумент только «string»");
  state.i += "string".length;
  if (peek(state) !== ",") throw fail(state, "Record<string, T> — ожидается «,»");
  state.i += 1;
  const value = parseUnion(state);
  if (peek(state) !== ">") throw fail(state, "незакрытая «<» у «Record»");
  state.i += 1;
  return { kind: "record", value };
}

function parseFn(state) {
  // (…) => T: содержимое скобок разбирается по той же грамматике — запреты действуют и там
  // (D-154 п. 2, Q-277 1.2); «…» целиком и пустой список — любые аргументы (D-152)
  const start = state.i;
  let depth = 0;
  let quote = null;
  let innerEnd = -1;
  for (let j = state.i; j < state.s.length; j += 1) {
    const c = state.s[j];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === "(") depth += 1;
    else if (c === ")") {
      depth -= 1;
      if (depth === 0) { innerEnd = j; break; }
    }
  }
  if (innerEnd === -1) throw fail(state, `незакрытая «(» в функции: «${state.s.slice(start)}»`);
  const inner = state.s.slice(state.i + 1, innerEnd);
  state.i = innerEnd + 1;
  parseFnParams(inner, state);
  skipWs(state);
  if (!state.s.startsWith("=>", state.i)) throw fail(state, "после (…) ожидается «=>»");
  state.i += 2;
  const ret = parseUnion(state);
  return { kind: "fn", ret };
}

/**
 * Параметры сигнатуры `(…)`: пусто, `…` целиком либо список «[имя:] тип» — типы разбираются
 * той же грамматикой, запрещённые атомы отвергаются и здесь (D-154 п. 2, Q-277 1.2).
 * @param {string} inner текст между «(» и «)»
 * @param {object} state состояние разбора (для сообщений и @typedef)
 * @returns {void}
 * @throws {JsdocShapeError} запрещённый или неразбираемый тип параметра
 */
function parseFnParams(inner, state) {
  const trimmed = inner.trim();
  if (trimmed === "" || trimmed === "…") return;
  for (const raw of splitTopLevel(trimmed)) {
    let part = raw.trim();
    if (part === "") throw fail(state, "пустой параметр в сигнатуре (…) => T");
    const colon = topLevelIndex(part, ":");
    if (colon !== -1) {
      const name = part.slice(0, colon).trim();
      if (!/^[A-Za-z_$][\w$]*$/.test(name)) {
        throw fail(state, `нераспознанное имя параметра сигнатуры «${name}»`);
      }
      part = part.slice(colon + 1).trim();
      if (part === "") throw fail(state, `после «${name}:» ожидается тип`);
    }
    const sub = { s: part, i: 0, ctx: state.ctx, moduleEntry: state.moduleEntry };
    parseUnion(sub);
    skipWs(sub);
    if (sub.i < sub.s.length) {
      throw fail(sub, `неразбираемый тип параметра: «${part}» (лишнее «${sub.s.slice(sub.i)}»)`);
    }
  }
}

function parseStringLit(state) {
  const quote = state.s[state.i];
  const end = state.s.indexOf(quote, state.i + 1);
  if (end === -1) throw fail(state, "незакрытая строка-литерал");
  const value = state.s.slice(state.i + 1, end);
  state.i = end + 1;
  return { kind: "lit", value };
}

function parseNumberLit(state) {
  const m = /^-?[0-9]+(\.[0-9]+)?/.exec(state.s.slice(state.i));
  if (!m) throw fail(state, "некорректный числовой литерал");
  state.i += m[0].length;
  return { kind: "lit", value: Number(m[0]) };
}

function parseObject(state) {
  state.i += 1; // {
  const fields = [];
  if (peek(state) === "}") {
    state.i += 1;
    throw fail(state, "запрещённый тип «{}» (D-152)");
  }
  for (;;) {
    skipWs(state);
    const keyMatch = /^(?:[A-Za-z_$][\w$]*|'[^']+'|"[^"]+")/.exec(state.s.slice(state.i));
    if (!keyMatch) throw fail(state, `неразбираемое поле записи: «${state.s.slice(state.i)}»`);
    let name = keyMatch[0];
    if (name[0] === "'" || name[0] === '"') name = name.slice(1, -1);
    state.i += keyMatch[0].length;
    let optional = false;
    if (peek(state) === "?") { optional = true; state.i += 1; }
    if (peek(state) !== ":") throw fail(state, `после поля «${name}» ожидается «:»`);
    state.i += 1;
    const type = parseUnion(state);
    fields.push({ name, optional, type });
    const c = peek(state);
    if (c === ",") { state.i += 1; continue; }
    if (c === "}") { state.i += 1; break; }
    throw fail(state, `в записи ожидаются «,» или «}», получено «${c ?? "конец"}»`);
  }
  return { kind: "object", fields };
}

function parseImport(state) {
  // import('./m.mjs').Name — путь относительно файла, где написан JSDoc
  if (peek(state) !== "(") throw fail(state, "после «import» ожидается «(»");
  state.i += 1;
  const q = peek(state);
  if (q !== "'" && q !== '"') throw fail(state, "import('…') — путь в кавычках");
  const end = state.s.indexOf(q, state.i + 1);
  if (end === -1) throw fail(state, "незакрытый путь import()");
  const rel = state.s.slice(state.i + 1, end);
  state.i = end + 1;
  if (peek(state) !== ")") throw fail(state, "незакрытая «(» у import()");
  state.i += 1;
  if (peek(state) !== ".") throw fail(state, "после import('…') ожидается «.»");
  state.i += 1;
  const nameMatch = /^[A-Za-z_$][\w$]*/.exec(state.s.slice(state.i));
  if (!nameMatch) throw fail(state, "после import('…'). ожидается имя типа");
  state.i += nameMatch[0].length;
  if (!state.ctx.file) throw fail(state, "import() требует файла-владельца JSDoc");
  const abs = path.resolve(path.dirname(path.resolve(ROOT, state.ctx.file)), rel);
  const entry = loadModule(abs);
  return resolveTypedef(entry, nameMatch[0], { ...state.ctx, file: rel });
}

/** Тегированное объединение: общий поле-дискриминатор с попарно непересекающимися литералами. */
function detectTaggedUnion(branches) {
  const allObjects = branches.every((b) => b.kind === "object");
  if (allObjects && branches.length >= 2) {
    const firstNames = new Set(branches[0].fields.map((f) => f.name));
    for (const name of firstNames) {
      // дискриминатор обязан быть необязательным полем во всех ветках (D-154 п. 4, Q-277 5):
      // иначе тегировать нельзя — обычный union по типам веток
      const fields = branches.map((b) => b.fields.find((f) => f.name === name));
      if (fields.some((f) => f === undefined || f.optional)) continue;
      const litSets = branches.map((b) => {
        const f = b.fields.find((x) => x.name === name);
        return litStrings(f.type);
      });
      if (litSets.some((s) => s === null)) continue;
      const seen = new Set();
      let disjoint = true;
      for (const set of litSets) {
        for (const v of set) {
          if (seen.has(v)) { disjoint = false; break; }
          seen.add(v);
        }
        if (!disjoint) break;
      }
      if (!disjoint) continue;
      const byLit = new Map();
      branches.forEach((b, bi) => {
        for (const v of litSets[bi]) byLit.set(v, bi);
      });
      return { kind: "union", branches, tag: name, byLit };
    }
  }
  return { kind: "union", branches };
}

/** Множество строковых литералов типа; null — не только литералы. */
function litStrings(type) {
  if (type.kind === "lit" && typeof type.value === "string") return new Set([type.value]);
  if (type.kind === "union") {
    const out = new Set();
    for (const b of type.branches) {
      const s = litStrings(b);
      if (s === null) return null;
      for (const v of s) out.add(v);
    }
    return out;
  }
  return null;
}

/* ───────────────────────── соответствие значения типу ───────────────────────── */

function isRecord(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Первое расхождение значения с типом; `null` — соответствует.
 * @param {object} type дерево типа из `parseType`
 * @param {*} value проверяемое значение
 * @param {string[]} [path] путь для сообщения
 * @returns {string|null}
 */
export function findMismatch(type, value, path = []) {
  const at = path.join(".");
  const got = value === null ? "null" : Array.isArray(value) ? "массив" : typeof value === "object" ? "запись" : JSON.stringify(value);
  const want = describeType(type);
  const bad = (extra) => `${at ? `${at}: ` : ""}ожидался тип ${want}${extra ? `, ${extra}` : ""}, получено ${got}`;
  switch (type.kind) {
    case "prim": {
      const ok = type.name === "null" ? value === null
        : type.name === "undefined" ? value === undefined
        : type.name === "number" ? typeof value === "number"
        : type.name === "string" ? typeof value === "string"
        : typeof value === "boolean";
      return ok ? null : bad();
    }
    case "unknown":
      return null; // D-153 п. 2: любое значение, включая undefined
    case "lit":
      return Object.is(value, type.value) ? null : bad(`литерал ${JSON.stringify(type.value)}`);
    case "fn":
      return typeof value === "function" ? null : bad();
    case "array": {
      if (!Array.isArray(value)) return bad();
      for (let i = 0; i < value.length; i += 1) {
        const m = findMismatch(type.elem, value[i], [...path, String(i)]);
        if (m) return m;
      }
      return null;
    }
    case "record": {
      if (!isRecord(value)) return bad();
      for (const k of Object.keys(value)) {
        const m = findMismatch(type.value, value[k], [...path, k]);
        if (m) return m;
      }
      return null;
    }
    case "set": {
      if (!(value instanceof Set)) return bad();
      let i = 0;
      for (const v of value) {
        const m = findMismatch(type.elem, v, [...path, `set${i}`]);
        if (m) return m;
        i += 1;
      }
      return null;
    }
    case "object": {
      if (!isRecord(value)) return bad();
      for (const f of type.fields) {
        // присутствие поля — только по собственному ключу: `{value: undefined}` — поле передано
        // (D-154 п. 1, Q-277 1.4); `undefined` проверяется типом ниже
        const present = Object.hasOwn(value, f.name);
        if (!present) {
          if (f.optional) continue;
          return `${at ? `${at}: ` : ""}нет обязательного поля «${f.name}» (тип ${want})`;
        }
        // D-156 п. 2 (Q-281 2.4): у `a?: T` собственный ключ с `undefined` равен отсутствию
        // поля — его не обязано быть в примере; у обязательного поля `undefined` сверяется
        // типом ниже, как и раньше (D-154 п. 1: `{value: undefined}` — поле передано)
        if (f.optional && value[f.name] === undefined) continue;
        const m = findMismatch(f.type, value[f.name], [...path, f.name]);
        if (m) return m;
      }
      return null;
    }
    case "union": {
      if (type.tag !== undefined) {
        if (!isRecord(value)) return bad(`тегированный union ждёт запись с «${type.tag}»`);
        const bi = type.byLit.get(value[type.tag]);
        if (bi === undefined) {
          return `${at ? `${at}: ` : ""}тег «${type.tag}» = ${JSON.stringify(value[type.tag])} вне веток ${want}`;
        }
        return findMismatch(type.branches[bi], value, path);
      }
      for (const b of type.branches) {
        if (findMismatch(b, value, path) === null) return null;
      }
      return bad();
    }
    default:
      return `неизвестный узел типа ${type.kind}`;
  }
}

/** Структурное соответствие: `true`, если значение входит в тип (поля вне документации игнорируются). */
export function conforms(type, value) {
  return findMismatch(type, value) === null;
}

function describeType(type) {
  switch (type.kind) {
    case "prim": return type.name;
    case "unknown": return "unknown";
    case "lit": return JSON.stringify(type.value);
    case "fn": return "(…) => T";
    case "array": return `Array<${describeType(type.elem)}>`;
    case "record": return `Record<string, ${describeType(type.value)}>`;
    case "set": return `Set<${describeType(type.elem)}>`;
    case "object": {
      const inner = type.fields.map((f) => `${f.name}${f.optional ? "?" : ""}: ${describeType(f.type)}`).join(", ");
      return `{${inner}}`;
    }
    case "union": return type.branches.map(describeType).join(" | ");
    default: return type.kind;
  }
}

/* ───────────────────────── параметры экспорта из JSDoc ───────────────────────── */

/**
 * Параметры экспорта из исходника модуля: JSDoc-блок над `export function <fn>` + `@param`.
 * @param {string} source исходник модуля
 * @param {string} file путь к файлу (для сообщений и import())
 * @param {string} fn имя экспорта
 * @returns {Array<{name: string, optional: boolean, type: object, codeDefault: boolean}>}
 * @throws {JsdocShapeError} нет экспорта/JSDoc/@param, запрещённый или неразбираемый тип
 */
export function parseParamsFromSource(source, file, fn) {
  const ctx = { file, fn };
  const exportRe = new RegExp(`export\\s+(?:async\\s+)?function\\s+${fn}\\b|export\\s+const\\s+${fn}\\s*=`);
  const m = exportRe.exec(source);
  if (!m) throw new JsdocShapeError("в файле нет экспорта с таким именем", ctx);
  const block = findJsdocBlock(source, m.index, ctx);
  const codeParams = parseCodeParams(source, m.index, ctx);
  const docParams = parseDocParams(block, ctx);
  const docNames = docParams.map((p) => p.name);
  const codeNames = codeParams.map((p) => p.name);
  if (docNames.join("\u0000") !== codeNames.join("\u0000")) {
    throw new JsdocShapeError(
      `@param ${JSON.stringify(docNames)} не совпадает с параметрами функции ${JSON.stringify(codeNames)}`,
      ctx,
    );
  }
  const entry = { typedefTexts: collectTypedefTexts(source), source, parsed: new Map(), inProgress: new Set() };
  return docParams.map((p, i) => {
    if (codeParams[i].codeDefault && !p.optional) {
      throw new JsdocShapeError(`параметр «${p.name}» имеет умолчание в коде — объявите [${p.name}]`, ctx);
    }
    return {
      name: p.name,
      optional: p.optional,
      codeDefault: codeParams[i].codeDefault,
      type: parseType(p.typeText, { ...ctx, param: p.name }, entry),
    };
  });
}

/**
 * Параметры экспорта модуля (путь к модулю — относительно корня репозитория).
 * @param {string} modulePath например `system/module/data/jams.mjs`
 * @param {string} fn имя экспорта
 * @returns {Array<{name: string, optional: boolean, type: object}>}
 */
export function parseModuleParams(modulePath, fn) {
  const abs = path.resolve(ROOT, modulePath);
  let source;
  try {
    source = fs.readFileSync(abs, "utf8");
  } catch {
    throw new JsdocShapeError(`файл модуля не читается: ${modulePath}`, { file: modulePath, fn });
  }
  return parseParamsFromSource(source, modulePath, fn);
}

function findJsdocBlock(source, exportIndex, ctx) {
  let i = exportIndex;
  while (i > 0 && /\s/.test(source[i - 1])) i -= 1;
  if (source.slice(i - 2, i) !== "*/") {
    throw new JsdocShapeError("нет JSDoc-блока над экспортом", ctx);
  }
  let search = i - 2;
  for (;;) {
    const start = source.lastIndexOf("/**", search);
    if (start === -1) throw new JsdocShapeError("нет открываения /** у JSDoc-блока", ctx);
    const between = source.slice(start + 3, i - 2);
    if (!between.includes("*/")) return source.slice(start, i);
    search = start - 1;
  }
}

/** Параметры из кода: имена и наличие умолчания (деструктуризация не поддерживается). */
function parseCodeParams(source, exportIndex, ctx) {
  const open = source.indexOf("(", exportIndex);
  if (open === -1) throw new JsdocShapeError("не найдена «(» у параметров функции", ctx);
  let depth = 0;
  let close = -1;
  for (let i = open; i < source.length; i += 1) {
    if (source[i] === "(") depth += 1;
    else if (source[i] === ")") {
      depth -= 1;
      if (depth === 0) { close = i; break; }
    }
  }
  if (close === -1) throw new JsdocShapeError("незакрытая «(» у параметров функции", ctx);
  const inner = source.slice(open + 1, close).trim();
  if (inner === "") return [];
  const parts = splitTopLevel(inner);
  return parts.map((raw) => {
    let part = raw.trim();
    if (part.startsWith("{") || part.startsWith("[")) {
      throw new JsdocShapeError(`деструктуризация параметра «${part.slice(0, 20)}…» не поддерживается`, ctx);
    }
    const eq = topLevelIndex(part, "=");
    let codeDefault = false;
    if (eq !== -1) {
      codeDefault = true;
      part = part.slice(0, eq).trim();
    }
    part = part.replace(/^\[/, "").replace(/\]$/, "").trim();
    if (!/^[A-Za-z_$][\w$]*$/.test(part)) {
      throw new JsdocShapeError(`нераспознанный параметр в коде «${part}»`, ctx);
    }
    return { name: part, codeDefault };
  });
}

function splitTopLevel(s) {
  const out = [];
  let depth = 0;
  let start = 0;
  let quote = null;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === "(" || c === "{" || c === "[") depth += 1;
    else if (c === ")" || c === "}" || c === "]") depth -= 1;
    else if (c === "," && depth === 0) {
      out.push(s.slice(start, i));
      start = i + 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

function topLevelIndex(s, ch) {
  let depth = 0;
  let quote = null;
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quote) {
      if (c === quote) quote = null;
      continue;
    }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === "(" || c === "{" || c === "[") depth += 1;
    else if (c === ")" || c === "}" || c === "]") depth -= 1;
    else if (c === ch && depth === 0) return i;
  }
  return -1;
}

/** `@param {тип} [имя=…] описание` → { name, optional, typeText } (поддержка однострочных блоков). */
function parseDocParams(block, ctx) {
  const out = [];
  const body = block.replace(/^\/\*\*/, "").replace(/\*\/$/, "");
  const lines = body.split("\n");
  for (let li = 0; li < lines.length; li += 1) {
    const line = lines[li].replace(/^\s*\*+\s?/, "").replace(/^\s+/, "");
    const m = /^@param\b/.exec(line);
    if (!m) continue;
    let rest = line.slice("@param".length).trim();
    if (rest[0] !== "{") {
      throw new JsdocShapeError("@param без типа в {…} (D-152 требует тип)", ctx);
    }
    // многострочный тип: накапливаем продолжения до сбалансированной «}» (D-154 п. 5, Q-277 1.1);
    // продолжение — строка JSDoc-блока со снятым ведущим «*»
    let close = matchBrace(rest, 0);
    while (close === -1) {
      li += 1;
      if (li >= lines.length) {
        throw new JsdocShapeError("незакрытая «{» у типа @param (конец JSDoc-блока)", ctx);
      }
      rest += `\n${lines[li].replace(/^\s*\*+\s?/, "").trim()}`;
      close = matchBrace(rest, 0);
    }
    const typeText = rest.slice(1, close);
    const after = rest.slice(close + 1).trim();
    let optional = false;
    let name;
    if (after[0] === "[") {
      const end = after.indexOf("]");
      if (end === -1) throw new JsdocShapeError("незакрытая «[» у необязательного параметра", ctx);
      optional = true;
      name = after.slice(1, end).trim();
    } else {
      const nm = /^[A-Za-z_$][\w$]*/.exec(after);
      if (!nm) throw new JsdocShapeError(`@param без имени: «${after.slice(0, 30)}»`, ctx);
      name = nm[0];
    }
    const eq = name.indexOf("=");
    if (eq !== -1) name = name.slice(0, eq).trim();
    if (!/^[A-Za-z_$][\w$]*$/.test(name)) {
      throw new JsdocShapeError(`некорректное имя параметра «${name}»`, ctx);
    }
    out.push({ name, optional, typeText });
  }
  if (out.length === 0) {
    throw new JsdocShapeError("в JSDoc нет ни одного @param", ctx);
  }
  return out;
}

/* ───────────────────────── обходы дерева типов ───────────────────────── */

/**
 * Пути необязательных полей/параметров (D-152: покрытие — каждое встречается в вызовах).
 * Элементы массивов — по индексу «0» (как у мутаций); открытые ключи Record/Set не перечисляются.
 * @param {Array<{name: string, optional: boolean, type: object}>} params
 * @returns {Array<string[]>}
 */
export function optionalPaths(params) {
  const out = [];
  const walk = (type, p) => {
    switch (type.kind) {
      case "object":
        for (const f of type.fields) {
          if (f.optional) out.push([...p, f.name]);
          walk(f.type, [...p, f.name]);
        }
        break;
      case "array":
        walk(type.elem, [...p, "0"]);
        break;
      case "union":
        for (const b of type.branches) walk(b, p);
        break;
      default:
        break;
    }
  };
  params.forEach((p, i) => {
    if (p.optional) out.push([String(i)]);
    walk(p.type, [String(i)]);
  });
  return out;
}

/**
 * Тип по структурному пути вызова (сегменты как у мутаций); `null` — пути нет в документации.
 * @param {Array<{name: string, optional: boolean, type: object}>} params
 * @param {string[]} segments путь, первый сегмент — номер аргумента
 * @returns {object|null}
 */
export function typeAtPath(params, segments) {
  const argIndex = Number(segments[0]);
  if (!Number.isInteger(argIndex) || argIndex < 0 || argIndex >= params.length) return null;
  let type = params[argIndex].type;
  for (let i = 1; i < segments.length; i += 1) {
    const seg = segments[i];
    switch (type.kind) {
      case "object": {
        const f = type.fields.find((x) => x.name === seg);
        if (!f) return null;
        type = f.type;
        break;
      }
      case "array":
        // D-157 п. 1: любой индекс элемента (согласовано с D-156 п. 3)
        if (!/^\d+$/.test(seg)) return null;
        type = type.elem;
        break;
      case "set":
        // D-157 п. 1: элементы Set — сегменты set{i} (как в findMismatch/collectPaths)
        if (!/^set\d+$/.test(seg)) return null;
        type = type.elem;
        break;
      case "record":
        type = type.value;
        break;
      case "union": {
        // остаток пути целиком проходится внутри ветки — иначе сегменты списываются дважды
        for (const b of type.branches) {
          const t = typeAtPath([ { name: "", optional: false, type: b } ], [ "0", ...segments.slice(i) ]);
          if (t !== null) return t;
        }
        return null;
      }
      default:
        return null;
    }
  }
  return type;
}
