/**
 * Контрактный фаззер B-064 (D-148, D-150, D-151): по корректному примеру вызова экспорта сам
 * порождает неверные формы входа и требует `RangeError` (не `TypeError`, не успех).
 *
 * Мутации (D-148, Q-272 R1–R2, D-156):
 * - на месте каждого поля (рекурсивно по записям и **всем** элементам массивов и `Set`,
 *   включая верхние аргументы — D-156 п. 3, замена ограничения D-148 «первый элемент»):
 *   `null`; запись → декорированный массив `Object.assign([], v)`; массив → запись;
 *   boolean → `"yes"`; число → строка `"1"`; строка → число `7`;
 * - удаление каждого ключа записи — отказ, кроме путей из `optional`;
 * - в режиме `module` дополнительно: `поле := undefined` для каждого поля примера
 *   (D-156 п. 2: у `a?: T` равен отсутствию), явный `undefined` аргумента и вызов,
 *   обрезанный перед обязательным параметром (D-156 п. 1); лишние аргументы сознательно
 *   не мутируются (D-156 п. 1); возврат колбэка — `Symbol("fuzz")`, которого не принимает
 *   ни один тип грамматики D-152 (D-156 п. 4), для каждого колбэка примера;
 * - верхние аргументы-примитивы и функции тоже получают `null`; функции на входе оборачиваются
 *   копией со скопированными собственными полями и `Object.freeze` — запись в свойства функции
 *   на входе роняет тест (Q-272 R2); заморозка не касается состояния замыкания самой функции.
 *
 * Исключения раздельны по виду мутации (D-150, Q-272 R1) и требуют основания (D-151):
 * - `optional: { путь: основание }` освобождает только удаление;
 * - `nullable: { путь: основание }` освобождает только `null`;
 * - `union: { путь: { types, basis } }` освобождает только перечислённые смены типа
 *   (`recordToArray` | `arrayToRecord` | `bool` | `num` | `str`); `null`/`delete` в `types`
 *   запрещены — для них `nullable`/`optional`;
 * - основание — непустая строка со ссылкой на источник: JSDoc `<файл>:<функция>`, карточка
 *   `OW-…`, решение `D-NNN` или вызывающий/ожидание теста `tests/…mjs`; формулировки
 *   «наблюдаем…», «код принимает», «как есть» запрещены (D-151) — фаззер проверяет это сам;
 * - исключение без реального пути в примерах — ошибка (мёртвое исключение, Q-272 R4);
 * - исключения можно задать на вызов: элемент `calls` вида `{ args, optional?, nullable?, union? }`
 *   (D-150, Q-272 R5) — списки вызова объединяются с глобальными (победа у вызова).
 *
 * Каждый корректный вызов выполняется на глубоко замороженной копии входа: изменение входа
 * (strict-mode присваивание/`push` в замороженный объект) бросает `TypeError` и роняет тест.
 * Путь — строка вида `0.attack.damage.flat` (ведущее число — номер аргумента).
 *
 * @param {Function} fn проверяемый экспорт
 * @param {{name: string, calls: Array, optional?: Record<string, string>,
 *   nullable?: Record<string, string>, union?: Record<string, {types: string[], basis: string}>,
 *   module?: string}} spec
 *   `calls` — корректные вызовы (каждый элемент — массив аргументов либо запись `{ args, … }`);
 *   по каждому экспорту — хотя бы один вызов; в сумме вызовы содержат каждое необязательное поле
 *   и проходят каждую ветку раннего возврата с заполненными необязательными полями (D-148, Q-268 R3–R4).
 *   `module` — путь к модулю относительно корня репозитория: режим JSDoc (D-152) — ожидания
 *   мутаций и покрытие строятся по `@param` экспорта; `optional`/`nullable`/`union` (глобальные
 *   и на вызов) при `module` запрещены — режимы не смешиваются; старый режим без `module` — как раньше.
 * @returns {number} число выполненных мутаций (для отчётов)
 * @throws {Error} понятное сообщение: имя, путь, мутация, что получено; либо ошибка спецификации
 */
import assert from "node:assert/strict";
import { parseModuleParams, optionalPaths, typeAtPath, findMismatch, JsdocShapeError } from "./jsdoc-shape.mjs";

/** Виды смены типа (D-150: `union` — только они; `null`/`delete` — отдельные списки). */
const TYPE_KINDS = new Set(["recordToArray", "arrayToRecord", "bool", "num", "str"]);

/** Ссылка на источник в основании (D-151). */
const BASIS_REF = /[\w-]+\.mjs:\w+|\bOW-[A-Z0-9][A-Z0-9-]*|\bD-\d+\b|tests\/[\w./-]+\.mjs/;
/** Запрещённые формулировки основания (D-151). */
const BASIS_FORBIDDEN = /наблюдаем|код принимает|как есть/i;

/** Запись (не `null`, не массив)? */
function isRecord(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Обёртка функции для входа: собственные поля копируются, обёртка замораживается — запись в
 * свойства переданной функции (Q-272 R2) падает в strict mode; замыкание исходной функции не
 * трогается, вызов работает после заморозки (Q-272 R2).
 */
function wrapFunction(fn) {
  const wrapped = function (...args) {
    return fn.apply(this, args);
  };
  for (const k of Object.keys(fn)) {
    try {
      wrapped[k] = fn[k];
    } catch {
      /* нечитаемое свойство источника — не копируем */
    }
  }
  Object.freeze(wrapped);
  return wrapped;
}

/** Глубокая копия: функции оборачиваются (см. `wrapFunction`). */
function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (v instanceof Set) return new Set([...v].map(clone)); // Set — до isRecord: коллекция, не запись (D-154 п. 3)
  if (isRecord(v)) {
    const out = {};
    for (const k of Object.keys(v)) out[k] = clone(v[k]);
    return out;
  }
  if (typeof v === "function") return wrapFunction(v);
  return v; // примитивы
}

/**
 * Заморозка Set: элементы глубоко замораживаются, собственные `add/delete/clear` блокируются
 * обёртками, бросающими TypeError (D-154 п. 3): фаззер ловит изменение входа как ошибку теста.
 * @param {Set<unknown>} s клонированный Set
 * @returns {Set<unknown>} замороженный Set
 */
function freezeSet(s) {
  for (const m of ["add", "delete", "clear"]) {
    Object.defineProperty(s, m, {
      value: function fuzzFrozenSetMethod() {
        throw new TypeError(`[fuzz] Set.${m}: вход заморожен — изменение входа недопустимо`);
      },
      writable: false,
      configurable: false,
      enumerable: false,
    });
  }
  Object.freeze(s);
  return s;
}

/** Глубокая заморозка входа (функции уже заморожены обёрткой). */
function deepFreeze(v) {
  if (Array.isArray(v)) {
    for (const x of v) deepFreeze(x);
    Object.freeze(v);
    return v;
  }
  if (v instanceof Set) {
    for (const x of v) deepFreeze(x);
    return freezeSet(v); // до isRecord: Set проходит isRecord, но это коллекция (D-154 п. 3)
  }
  if (isRecord(v)) {
    for (const k of Object.keys(v)) deepFreeze(v[k]);
    Object.freeze(v);
  }
  return v;
}

function describe(kind) {
  switch (kind) {
    case "null": return "null";
    case "delete": return "delete";
    case "recordToArray": return "record → декорированный массив";
    case "nullProto": return "объект без прототипа"; // D-157 п. 3
    case "arrayToRecord": return "array → запись";
    case "bool": return 'boolean → "yes"';
    case "num": return "число → строка \"1\"";
    case "str": return "строка → число 7";
    case "dropArg": return "вызов без последнего необязательного аргумента";
    case "fnReturn": return "колбэк возвращает значение не типа T";
    case "undef": return "поле := undefined"; // D-156 п. 2
    case "undefArg": return "явный undefined аргумента"; // D-156 п. 1
    case "truncArg": return "вызов обрезан перед обязательным параметром"; // D-156 п. 1
    default: return kind;
  }
}

/** Значение после мутации `kind` узла `node`. */
function mutatedValue(node, kind) {
  switch (kind) {
    case "null": return null;
    case "recordToArray": return Object.assign([], node);
    case "nullProto": return Object.create(null); // D-157 п. 3: значение любой позиции := пустой объект без прототипа
    case "arrayToRecord": return { ...node };
    case "bool": return "yes";
    case "num": return "1";
    case "str": return 7;
    case "undef": return undefined; // D-156 п. 2: собственный ключ сохраняется, значение — undefined
    default: throw new Error(`неизвестная мутация ${kind}`);
  }
}

/** Все мутации узла и (рекурсивно) его полей/элементов массивов и Set (D-148, Q-272 R1–R2, D-156 п. 3). */
function* mutations(node, path, opts = {}) {
  if (node instanceof Set) {
    // Set — коллекция, не запись: мутации самого значения как раньше + элементы (D-156 п. 3)
    yield { path, kind: "null" };
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
    yield { path, kind: "recordToArray" };
    let si = 0;
    for (const el of node) {
      yield* mutations(el, [...path, `set${si}`], opts);
      si += 1;
    }
  } else if (isRecord(node)) {
    yield { path, kind: "null" };
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
    yield { path, kind: "recordToArray" };
    for (const k of Object.keys(node)) {
      const kp = [...path, k];
      yield { path: kp, kind: "delete" };
      if (opts.undef) yield { path: kp, kind: "undef" }; // D-156 п. 2: каждое поле примера (module)
      yield* mutations(node[k], kp, opts);
    }
  } else if (Array.isArray(node)) {
    yield { path, kind: "null" };
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
    yield { path, kind: "arrayToRecord" };
    // D-156 п. 3: все элементы, не только [0] (замена ограничения D-148)
    for (let i = 0; i < node.length; i += 1) yield* mutations(node[i], [...path, String(i)], opts);
  } else if (typeof node === "boolean") {
    yield { path, kind: "null" }; // null на месте каждого поля и верхнего аргумента (D-148, Q-272 R2)
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
    yield { path, kind: "bool" };
  } else if (typeof node === "number") {
    yield { path, kind: "null" };
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
    yield { path, kind: "num" };
  } else if (typeof node === "string") {
    yield { path, kind: "null" };
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
    yield { path, kind: "str" };
  } else if (typeof node === "function") {
    yield { path, kind: "null" }; // верхний аргумент-функция и поля-функции (Q-272 R2)
    if (opts.nullProto) yield { path, kind: "nullProto" }; // D-157 п. 3: значение позиции := Object.create(null) (только module: старые контракты красные — см. отчёт C-094)
  }
  // `undefined` и `null` (уже nullable-база) — мутаций нет
}

/**
 * Все мутации корректного вызова (для самотестов и инструментов; @internal).
 * @param {Array} args аргументы одного вызова
 * @param {{undef?: boolean, nullProto?: boolean}} [opts] `undef` — мутации `поле := undefined` (D-156 п. 2, режим module);
 *   `nullProto` — значение любой позиции := пустой `Object.create(null)` (D-157 п. 3, режим
 *   module: старые контракты на ней красные — «ожидался RangeError, получено: успех»)
 * @returns {Array<{path: string[], kind: string}>}
 */
export function listMutations(args, opts = {}) {
  const out = [];
  for (const argIndex of args.keys()) out.push(...mutations(args[argIndex], [String(argIndex)], opts));
  return out;
}

/**
 * Новая копия вызова с мутацией (для самотестов и инструментов; @internal).
 * Удаление выполняется в родителе последнего сегмента пути.
 * @param {Array} args аргументы вызова
 * @param {{path: string[], kind: string}} mut
 * @returns {Array}
 */
export function mutateArgs(args, mut) {
  const { path, kind } = mut;
  if (kind === "dropArg") {
    // D-154 п. 1 (Q-277 2.2): вызов без последнего необязательного аргумента
    return args.filter((_, i) => i !== Number(path[0]));
  }
  if (kind === "truncArg") return args.slice(0, Number(path[0])); // D-156 п. 1: обрезка перед обязательным
  if (kind === "undefArg") return spliceCopy(args, Number(path[0]), undefined); // D-156 п. 1
  if (kind === "delete") {
    const parentPath = path.slice(0, -1);
    const key = path[path.length - 1];
    const rec = (node, i) => {
      if (i === parentPath.length) {
        const copy = { ...node };
        delete copy[key];
        return copy;
      }
      const child = rec(childOf(node, path[i]), i + 1);
      return withChild(node, path[i], child);
    };
    return rec(args, 0);
  }
  const rec = (node, i) => {
    if (i === path.length) return mutatedValue(node, kind);
    const child = rec(childOf(node, path[i]), i + 1);
    return withChild(node, path[i], child);
  };
  return rec(args, 0);
}

/** Сегмент — элемент Set (`set{i}`, D-156 п. 3). */
function isSetSeg(node, seg) {
  return node instanceof Set && /^set\d+$/.test(seg);
}

/** Значение по сегменту пути: для Set — элемент по индексу. */
function childOf(node, seg) {
  return isSetSeg(node, seg) ? [...node][Number(seg.slice(3))] : node[seg];
}

/** Родительская копия с подставленным ребёнком: для Set коллекция пересобирается (D-156 п. 3). */
function withChild(node, seg, child) {
  if (isSetSeg(node, seg)) {
    const arr = [...node];
    arr[Number(seg.slice(3))] = child;
    return new Set(arr);
  }
  return Array.isArray(node) ? spliceCopy(node, seg, child) : { ...node, [seg]: child };
}

function spliceCopy(arr, index, value) {
  const copy = arr.slice();
  copy[index] = value;
  return copy;
}

const pathKey = (path) => path.join(".");

/**
 * basis-map для `optional`/`nullable`: `{ путь: основание }` (D-150, D-151).
 * @param {string} basis основание со ссылкой на источник
 * @param {string[]} paths пути исключения
 * @returns {Record<string, string>}
 */
export function ex(basis, paths) {
  const out = {};
  for (const p of paths) out[p] = basis;
  return out;
}

/**
 * basis-map для `union`: `{ путь: { types, basis } }` (D-150, D-151).
 * @param {string} basis основание со ссылкой на источник
 * @param {string[]} types виды смены типа (⊆ `recordToArray|arrayToRecord|bool|num|str`)
 * @param {string[]} paths пути исключения
 * @returns {Record<string, {types: string[], basis: string}>}
 */
export function un(basis, types, paths) {
  const out = {};
  for (const p of paths) out[p] = { types, basis };
  return out;
}

/** Основание исключения обязано ссылаться на источник и не содержать запрещённых слов (D-151). */
function assertBasis(name, kind, path, basis) {
  if (typeof basis !== "string" || basis.trim() === "") {
    throw new Error(`[fuzz] ${name}: ${kind}['${path}'] — основание обязательно (непустая строка, D-151)`);
  }
  if (!BASIS_REF.test(basis)) {
    throw new Error(`[fuzz] ${name}: ${kind}['${path}'] — основание без ссылки на источник (JSDoc <файл>:<функция>, OW-…, D-NNN или tests/…mjs): «${basis}»`);
  }
  if (BASIS_FORBIDDEN.test(basis)) {
    throw new Error(`[fuzz] ${name}: ${kind}['${path}'] — запрещённая формулировка основания (D-151): «${basis}»`);
  }
}

/** Проверка формата списков исключений спецификации (D-150, D-151). */
function validateExemptions(name, { optional = {}, nullable = {}, union = {} }) {
  for (const [kind, map] of [["optional", optional], ["nullable", nullable]]) {
    if (!isRecord(map)) throw new Error(`[fuzz] ${name}: ${kind} — карта { путь: основание } (D-150)`);
    for (const [p, basis] of Object.entries(map)) assertBasis(name, kind, p, basis);
  }
  if (!isRecord(union)) throw new Error(`[fuzz] ${name}: union — карта { путь: { types, basis } } (D-150)`);
  for (const [p, entry] of Object.entries(union)) {
    if (!isRecord(entry) || !Array.isArray(entry.types) || typeof entry.basis !== "string") {
      throw new Error(`[fuzz] ${name}: union['${p}'] — { types: [...], basis } (D-150)`);
    }
    assertBasis(name, "union", p, entry.basis);
    if (entry.types.length === 0) {
      throw new Error(`[fuzz] ${name}: union['${p}'] — types не пуст (укажите смены типа или снимите исключение)`);
    }
    for (const t of entry.types) {
      if (t === "null" || t === "delete") {
        throw new Error(`[fuzz] ${name}: union['${p}'] — «${t}» не смена типа: используйте ${t === "null" ? "nullable" : "optional"} (D-150)`);
      }
      if (!TYPE_KINDS.has(t)) {
        throw new Error(`[fuzz] ${name}: union['${p}'] — неизвестный вид мутации «${t}» (допустимы: ${[...TYPE_KINDS].join(", ")})`);
      }
    }
  }
}

/** Структурные пути вызова (те, что может породить генератор мутаций): все индексы массивов
 * и элементы Set (D-157 п. 1, согласовано с D-156 п. 3 — лишний ключ записи в любом элементе
 * должен находить «недокументированную ветку»). */
function collectPaths(args) {
  const set = new Set();
  const visit = (node, path) => {
    set.add(path.join("."));
    if (node instanceof Set) {
      let i = 0;
      for (const el of node) {
        visit(el, [...path, `set${i}`]);
        i += 1;
      }
    } else if (isRecord(node)) {
      for (const k of Object.keys(node)) visit(node[k], [...path, k]);
    } else if (Array.isArray(node)) {
      for (let i = 0; i < node.length; i += 1) visit(node[i], [...path, String(i)]);
    }
  };
  for (const [i, a] of args.entries()) visit(a, [String(i)]);
  return set;
}

/**
 * Путь мутации проверяем старым режимом (D-156 п. 3): генератор D-148 порождал мутации
 * полей только через элемент `[0]`, и формат карт исключений (collectPaths — тоже только
 * `[0]`) не позволяет ни записать исключение для поля внутри элемента с индексом ≠ 0,
 * ни для поля внутри `Set` (assertPathsExist отверг бы такой ключ как мёртвый).
 * Поэтому в старом режиме мутации ПОЛЕЙ за первым элементом массива/внутри Set не
 * проверяются (как и до D-156 — генератор их просто не порождал), а мутации самих
 * элементов (`0.1`, `0.zones.1`, `0.set1`) проверяются наравне с остальными.
 * Ключ, проходящий по индексу «0» и записям, — старый словарь, проверяется как раньше.
 * @param {string} key путь через «.»
 * @param {Array} args аргументы текущего вызова
 * @returns {boolean} false — путь вне словаря старого режима, мутация пропускается
 */
function enforceOldPath(key, args) {
  const segs = key.split(".");
  const i0 = Number(segs[0]);
  if (!Number.isInteger(i0) || i0 < 0 || i0 >= args.length) return false;
  let node = args[i0];
  for (let i = 1; i < segs.length; i += 1) {
    const seg = segs[i];
    const last = i === segs.length - 1;
    if (Array.isArray(node)) {
      if (seg !== "0") return last; // индекс ≠ 0: элемент (last) — проверяем, поле — нет
      node = node[0];
    } else if (node instanceof Set) {
      return last; // элемент Set — проверяем, поле внутри него — нет
    } else if (node !== null && typeof node === "object") {
      if (!Object.hasOwn(node, seg)) return false;
      node = node[seg];
    } else return false;
  }
  return true;
}

/** Исключение без реального пути в примерах — мёртвое, ошибка (Q-272 R4, D-150). */
function assertPathsExist(name, kind, map, existing, scope) {
  for (const p of Object.keys(map)) {
    if (!existing.has(p)) {
      throw new Error(`[fuzz] ${name}: ${kind}['${p}'] — путь не найден${scope} (мёртвое исключение, Q-272 R4)`);
    }
  }
}

/** Нормализация элемента `calls`: массив аргументов либо запись `{ args, … }` (D-150 R5). */
function normalizeCall(entry) {
  if (Array.isArray(entry)) return { args: entry, optional: {}, nullable: {}, union: {} };
  if (isRecord(entry) && Array.isArray(entry.args)) {
    return {
      args: entry.args,
      optional: entry.optional ?? {},
      nullable: entry.nullable ?? {},
      union: entry.union ?? {},
    };
  }
  throw new Error(`[fuzz]: вызов — массив аргументов или { args, optional?, nullable?, union? } (D-150)`);
}

/** Исключение действует только для своего вида мутации (D-150, Q-272 R1). */
function isExempt(kind, key, optional, nullable, union) {
  if (kind === "delete" && Object.hasOwn(optional, key)) return true;
  if (kind === "null" && Object.hasOwn(nullable, key)) return true;
  const u = union[key];
  return kind !== "delete" && kind !== "null" && u !== undefined && u.types.includes(kind);
}

/**
 * Прогнать все мутации по всем корректным вызовам (см. заголовок модуля).
 * @returns {number} число выполненных мутаций (для отчётов)
 */
export function fuzzContract(fn, spec) {
  if (spec !== null && typeof spec === "object" && spec.module !== undefined && spec.module !== null) {
    return fuzzContractModule(fn, spec);
  }
  const { name, calls } = spec;
  assert.equal(typeof fn, "function", `[fuzz] ${name}: fn должен быть функцией`);
  assert.ok(Array.isArray(calls) && calls.length > 0, `[fuzz] ${name}: нужен хотя бы один корректный вызов`);
  const globalEx = { optional: spec.optional ?? {}, nullable: spec.nullable ?? {}, union: spec.union ?? {} };
  validateExemptions(name, globalEx);
  const normalized = calls.map(normalizeCall);
  for (const c of normalized) validateExemptions(name, { optional: c.optional, nullable: c.nullable, union: c.union });
  const globalPaths = new Set();
  for (const c of normalized) for (const p of collectPaths(c.args)) globalPaths.add(p);
  assertPathsExist(name, "optional", globalEx.optional, globalPaths, " ни в одном корректном вызове");
  assertPathsExist(name, "nullable", globalEx.nullable, globalPaths, " ни в одном корректном вызове");
  assertPathsExist(name, "union", globalEx.union, globalPaths, " ни в одном корректном вызове");
  for (const [ci, c] of normalized.entries()) {
    const own = collectPaths(c.args);
    assertPathsExist(name, "optional", c.optional, own, ` в вызове ${ci}`);
    assertPathsExist(name, "nullable", c.nullable, own, ` в вызове ${ci}`);
    assertPathsExist(name, "union", c.union, own, ` в вызове ${ci}`);
  }
  let count = 0;
  for (const [ci, c] of normalized.entries()) {
    const { args } = c;
    const optional = { ...globalEx.optional, ...c.optional };
    const nullable = { ...globalEx.nullable, ...c.nullable };
    const union = { ...globalEx.union, ...c.union };
    // 1) корректный вызов на глубоко замороженной копии — без броска; вход не изменён
    const frozen = deepFreeze(clone(args));
    try {
      fn(...frozen);
    } catch (err) {
      throw new Error(`[fuzz] ${name}: корректный вызов ${ci} бросил ${err.constructor.name}: ${err.message}\n  args: ${JSON.stringify(cleanArgs(args))}`, { cause: err });
    }
    checkUnchanged(name, ci, frozen, args);
    // 2) мутации; поля за первым элементом массива/внутри Set старый режим не проверяет —
    // словарь исключений их не выразит (D-156 п. 3, см. enforceOldPath)
    for (const mut of listMutations(args)) {
      const key = pathKey(mut.path);
      if (!enforceOldPath(key, args)) continue;
      if (isExempt(mut.kind, key, optional, nullable, union)) continue;
      const mutated = mutateArgs(clone(args), mut);
      const frozenMutated = deepFreeze(mutated);
      let outcome;
      try {
        const r = fn(...frozenMutated);
        outcome = `успех: ${JSON.stringify(cleanValue(r))}`;
      } catch (err) {
        outcome = err instanceof RangeError ? null : `${err.constructor.name}: ${err.message}`;
      }
      if (outcome !== null) {
        throw new Error(
          `[fuzz] ${name}: вызов ${ci}, путь '${key}', мутация «${describe(mut.kind)}» — ожидался RangeError, получено: ${outcome}\n  args: ${JSON.stringify(cleanArgs(mutated))}`,
        );
      }
      count += 1;
    }
  }
  return count;
}

/** Значение для сообщений: функции заменяются на «ƒ», глубина ограничена. */
function cleanValue(v, depth = 0) {
  if (typeof v === "function") return "ƒ";
  if (v === null || typeof v !== "object") return v;
  if (depth > 3) return Array.isArray(v) ? "[…]" : "{…}";
  if (v instanceof Set) return { "#Set": cleanValue([...v], depth + 1) }; // контент Set — для сообщений и сравнения (D-154 п. 3)
  const out = Array.isArray(v) ? [] : {};
  for (const k of Object.keys(v)) out[k] = cleanValue(v[k], depth + 1);
  return out;
}

const cleanArgs = (args) => args.map((a) => cleanValue(a));

/** Вход должен остаться глубоко замороженным и неизменным (D-148, Q-269 R1 — applyBleeding). */
function checkUnchanged(name, ci, frozen, original) {
  const walk = (f, o, path) => {
    if (typeof f === "function") {
      // собственные поля функции заморожены (Q-272 R2): запись падала бы во время вызова
      assert.ok(Object.isFrozen(f), `[fuzz] ${name}: вызов ${ci} функция по пути '${path.join(".")}' не заморожена`);
      return;
    }
    if (f === null || typeof f !== "object") {
      assert.deepEqual(f, o, `[fuzz] ${name}: вызов ${ci} изменил вход по пути '${path.join(".")}'`);
      return;
    }
    if (f instanceof Set) {
      // содержимое Set сравнивается через чистое значение: обёртки add/delete/clear обходят
      // несобственный вызов (Set.prototype.add.call), заморозка такой путь не блокирует (D-154 п. 3)
      assert.ok(Object.isFrozen(f), `[fuzz] ${name}: вызов ${ci} вернул незамороженный Set по пути '${path.join(".")}' (заморозка снята?)`);
      assert.deepEqual(cleanValue([...f]), cleanValue([...o]), `[fuzz] ${name}: вызов ${ci} изменил Set по пути '${path.join(".")}'`);
      for (const x of f) {
        if (x !== null && typeof x === "object") {
          assert.ok(Object.isFrozen(x), `[fuzz] ${name}: вызов ${ci} не заморозил элемент Set по пути '${path.join(".")}'`);
        }
      }
      return;
    }
    assert.ok(Object.isFrozen(f), `[fuzz] ${name}: вызов ${ci} вернул незамороженный вход по пути '${path.join(".")}' (заморозка снята?)`);
    const keys = new Set([...Object.keys(f), ...Object.keys(o)]);
    for (const k of keys) walk(f[k], o[k], [...path, k]);
  };
  for (const [i] of frozen.entries()) walk(frozen[i], original[i], [String(i)]);
}

/* ───────────────────── режим module: ожидания из JSDoc (D-152, C-086) ───────────────────── */

/**
 * `module` + списки исключений — режимы не смешиваются (D-152): и глобальные, и на вызов
 * (само наличие ключа в элементе calls — уже смешение, даже с пустой картой).
 */
function assertNoExemptions(name, spec) {
  for (const kind of ["optional", "nullable", "union"]) {
    if (spec[kind] !== undefined) {
      throw new Error(
        `[fuzz] ${name}: spec.${kind} запрещён в режиме module (D-152) — допустимость строится по JSDoc, режимы не смешиваются`,
      );
    }
  }
  (spec.calls ?? []).forEach((entry, i) => {
    if (!isRecord(entry)) return;
    for (const kind of ["optional", "nullable", "union"]) {
      if (Object.hasOwn(entry, kind)) {
        throw new Error(
          `[fuzz] ${name}: вызов ${i}: ${kind} запрещён в режиме module (D-152) — режимы не смешиваются`,
        );
      }
    }
  });
}

/** Путь присутствует в вызове (навигация как у структурных путей). */
function hasCallPath(args, path) {
  const i = Number(path[0]);
  if (!Number.isInteger(i) || i < 0 || i >= args.length || args[i] === undefined) return false;
  let node = args[i];
  for (let k = 1; k < path.length; k += 1) {
    const seg = path[k];
    if (Array.isArray(node)) {
      if (seg !== "0" || node.length === 0) return false;
      node = node[0];
    } else if (isRecord(node)) {
      if (!Object.hasOwn(node, seg)) return false;
      node = node[seg];
    } else return false;
    if (node === undefined) return false;
  }
  return true;
}

/** Аргументы соответствуют @param; строка-расхождение или null. */
function argsMismatch(params, args) {
  const n = Math.max(args.length, params.length);
  for (let i = 0; i < n; i += 1) {
    const p = params[i];
    // присутствие — по индексу (D-154 п. 1, Q-277 1.4): аргумент с явным `undefined` передан;
    // явный `undefined` у необязательного [name] равен отсутствию
    const present = i < args.length;
    if (p === undefined) {
      if (present) return `аргумент ${i} не описан в JSDoc (недокументированная ветка)`;
      continue;
    }
    if (!present) {
      if (!p.optional) return `не передан обязательный параметр «${p.name}»`;
      continue;
    }
    if (args[i] === undefined && p.optional) continue; // [name] без значения = не передан (D-154 п. 1)
    const m = findMismatch(p.type, args[i], [String(i)]);
    if (m) return `параметр «${p.name}»: ${m}`;
  }
  return null;
}

/**
 * Ядро режима module: документированность путей, покрытие необязательных, корректность
 * примеров и ожидания мутаций по JSDoc (D-152). В collect-режиме не бросает — возвращает
 * список нарушений (для переписи census и отчётов).
 * @param {Function} fn проверяемый экспорт
 * @param {{name: string, calls: Array, module: string}} spec
 * @param {{collect?: boolean}} [opts] collect — копить нарушения вместо первого броска
 * @returns {{count: number, violations: string[]}}
 */
/**
 * Значение «не того типа» для мутации возврата колбэка (D-154 п. 2, D-156 п. 4): первое из
 * кандидатов, которое `findMismatch(ret)` отвергает. Первый кандидат — `Symbol("fuzz")`:
 * грамматика D-152 не знает `symbol`, поэтому мутация находится для любого объявленного типа
 * (Q-281 2.6: раньше «принимал всё» не ловилось, когда все кандидаты D-148 входили в тип).
 * Символ-кандидат отвергается любым типом грамматики, поэтому мутация генерируется всегда;
 * `undefined` («кандидата нет») практически недостижим.
 * @param {object} type возвращаемый тип JSDoc колбэка
 * @returns {*|undefined} подставленное значение
 */
function wrongReturnFor(type) {
  const candidates = [Symbol("fuzz"), "fuzz-wrong-return", 7, true, null, {}, []];
  for (const c of candidates) if (findMismatch(type, c) !== null) return c;
  return undefined;
}

/**
 * Пути к колбэкам D-154 (п. 2), D-156 п. 3/4: значение аргумента — функция, тип JSDoc — `fn`
 * (в том числе в union-ветке). Обход — те же ветви, что у findMismatch: объект, массив (все
 * элементы), Set (все элементы, `set{i}`), запись, union.
 * @param {Array} params параметры JSDoc
 * @param {Array} args аргументы вызова
 * @returns {Array<{path: Array<string>, kind: string, ret: object}>} мутации
 */
function collectFnReturnMuts(params, args) {
  const out = [];
  const seen = new Set();
  const walk = (type, value, path) => {
    if (value === undefined) return;
    const fnType = type.kind === "fn" ? type
      : type.kind === "union" ? type.branches.find((b) => b.kind === "fn") : null;
    if (typeof value === "function") {
      if (fnType === null) return;
      const key = path.join(".");
      if (seen.has(key)) return;
      if (wrongReturnFor(fnType.ret) === undefined) return;
      seen.add(key);
      out.push({ path: [...path], kind: "fnReturn", ret: fnType.ret });
      return;
    }
    switch (type.kind) {
      case "object":
        if (isRecord(value)) {
          for (const f of type.fields) {
            if (Object.hasOwn(value, f.name)) walk(f.type, value[f.name], [...path, f.name]);
          }
        }
        break;
      case "array":
        // D-156 п. 3/4: каждый элемент массива, не только [0]
        if (Array.isArray(value)) {
          for (let i = 0; i < value.length; i += 1) walk(type.elem, value[i], [...path, String(i)]);
        }
        break;
      case "set":
        // D-156 п. 4: каждый элемент Set (сегменты `set{i}` — как в findMismatch)
        if (value instanceof Set) {
          let si = 0;
          for (const el of value) {
            walk(type.elem, el, [...path, `set${si}`]);
            si += 1;
          }
        }
        break;
      case "record":
        if (isRecord(value)) {
          for (const k of Object.keys(value)) walk(type.value, value[k], [...path, k]);
        }
        break;
      case "union":
        for (const b of type.branches) walk(b, value, path);
        break;
      default:
        break;
    }
  };
  params.forEach((p, i) => {
    if (i < args.length) walk(p.type, args[i], [String(i)]);
  });
  return out;
}

/** Замена значения по пути в клоне (мутация fnReturn): родители пересобираются, как в mutateArgs. */
function replaceAtPath(args, path, value) {
  const rec = (node, i) => {
    if (i === path.length - 1) {
      const seg = path[i];
      if (isSetSeg(node, seg)) {
        const arr = [...node];
        arr[Number(seg.slice(3))] = value;
        return new Set(arr);
      }
      if (Array.isArray(node)) {
        const c = node.slice();
        c[seg] = value;
        return c;
      }
      return { ...node, [seg]: value };
    }
    const child = rec(childOf(node, path[i]), i + 1);
    return withChild(node, path[i], child);
  };
  return rec(args, 0);
}

function runModuleMode(fn, spec, opts = {}) {
  const collect = opts.collect === true;
  const { name, calls } = spec;
  const violations = [];
  const violate = (message) => {
    if (collect) { violations.push(message); return false; }
    throw new Error(message);
  };
  assertNoExemptions(name, spec); // форма спецификации — до разбора JSDoc
  const normalized = calls.map(normalizeCall);
  const params = parseModuleParams(spec.module, spec.name);
  // 1) каждая структурная ветка вызова описана в JSDoc (D-152)
  for (const [ci, c] of normalized.entries()) {
    for (const p of collectPaths(c.args)) {
      if (typeAtPath(params, p.split(".")) === null) {
        violate(
          `[fuzz] ${name}: вызов ${ci}, путь '${p}' не описан в JSDoc ${spec.module}:${spec.name} — недокументированная ветка (D-152)`,
        );
      }
    }
  }
  // 2) покрытие: каждое необязательное поле/параметр JSDoc встречается хотя бы в одном вызове
  for (const op of optionalPaths(params)) {
    const key = op.join(".");
    if (!normalized.some((c) => hasCallPath(c.args, op))) {
      violate(
        `[fuzz] ${name}: необязательное поле/параметр '${key}' из JSDoc ${spec.module}:${spec.name} не встречается ни в одном вызове (D-152)`,
      );
    }
  }
  let count = 0;
  for (const [ci, c] of normalized.entries()) {
    const { args } = c;
    // 3) корректный пример: форма по JSDoc и без броска, вход не изменён
    const baseMismatch = argsMismatch(params, args);
    if (baseMismatch) {
      violate(
        `[fuzz] ${name}: корректный вызов ${ci} не соответствует JSDoc: ${baseMismatch}\n  args: ${JSON.stringify(cleanArgs(args))}`,
      );
      continue;
    }
    const frozen = deepFreeze(clone(args));
    try {
      fn(...frozen);
    } catch (err) {
      violate(
        `[fuzz] ${name}: корректный вызов ${ci} бросил ${err.constructor.name}: ${err.message}\n  args: ${JSON.stringify(cleanArgs(args))}`,
        { cause: err },
      );
      continue;
    }
    checkUnchanged(name, ci, frozen, args);
    // 4) мутации: вне JSDoc — только RangeError; в пределах JSDoc — успех или RangeError (D-152).
    //    D-154 (Q-277 2.2/2.3): вызов без последнего необязательного аргумента; подмена
    //    колбэка на возвращающий значение не типа T — колбэк обязан бросать RangeError,
    //    если был вызван (TypeError — нарушение всегда)
    const extraMuts = [];
    const lastParam = params[params.length - 1];
    if (lastParam?.optional && args.length === params.length && args.length > 0) {
      extraMuts.push({ path: [String(args.length - 1)], kind: "dropArg" });
    }
    // D-156 п. 1: явный undefined каждого аргумента и вызов, обрезанный перед обязательным
    // параметром (обязательный без значения — вне JSDoc: ожидается RangeError, а не успех;
    // лишние аргументы сознательно не мутируются — D-156 п. 1)
    params.forEach((p, i) => {
      if (i < args.length) extraMuts.push({ path: [String(i)], kind: "undefArg" });
      if (!p.optional && i < args.length) extraMuts.push({ path: [String(i)], kind: "truncArg" });
    });
    extraMuts.push(...collectFnReturnMuts(params, args));
    for (const mut of [...listMutations(args, { undef: true, nullProto: true }), ...extraMuts]) {
      const key = pathKey(mut.path);
      let box = null;
      let mutated;
      if (mut.kind === "fnReturn") {
        const wrong = wrongReturnFor(mut.ret);
        if (wrong === undefined) continue; // нет кандидата «не того типа» — нечего подменять
        box = { called: false };
        const wrongFn = function fuzzWrongReturn() {
          box.called = true;
          return wrong;
        };
        Object.freeze(wrongFn);
        mutated = replaceAtPath(clone(args), mut.path, wrongFn);
      } else {
        mutated = mutateArgs(clone(args), mut);
      }
      const inDoc = argsMismatch(params, mutated) === null;
      const frozenMutated = deepFreeze(mutated);
      // null — RangeError; "ok" — успех; иное — недопустимый исход (TypeError и пр.)
      let outcome;
      try {
        fn(...frozenMutated);
        outcome = "ok";
      } catch (err) {
        outcome = err instanceof RangeError ? null : `${err.constructor.name}: ${err.message}`;
      }
      if (mut.kind === "fnReturn") {
        if (box.called && outcome !== null) {
          violate(
            `[fuzz] ${name}: вызов ${ci}, путь '${key}', мутация «${describe(mut.kind)}» — колбэк вызван, ожидался RangeError (D-154), получено: ${outcome === "ok" ? "успех" : outcome}\n  args: ${JSON.stringify(cleanArgs(mutated))}`,
          );
        } else if (!box.called && outcome !== "ok" && outcome !== null) {
          violate(
            `[fuzz] ${name}: вызов ${ci}, путь '${key}', мутация «${describe(mut.kind)}» — колбэк не вызван, недопустимый исход: ${outcome}\n  args: ${JSON.stringify(cleanArgs(mutated))}`,
          );
        }
        count += 1;
        continue;
      }
      if (!inDoc && outcome !== null) {
        violate(
          `[fuzz] ${name}: вызов ${ci}, путь '${key}', мутация «${describe(mut.kind)}» — вне JSDoc ${spec.module}:${spec.name}, ожидался RangeError, получено: ${outcome === "ok" ? "успех" : outcome}\n  args: ${JSON.stringify(cleanArgs(mutated))}`,
        );
      } else if (inDoc && outcome !== null && outcome !== "ok") {
        violate(
          `[fuzz] ${name}: вызов ${ci}, путь '${key}', мутация «${describe(mut.kind)}» — значение в пределах JSDoc ${spec.module}:${spec.name}, недопустимый исход (ни успех, ни RangeError): ${outcome}\n  args: ${JSON.stringify(cleanArgs(mutated))}`,
        );
      }
      count += 1;
    }
  }
  return { count, violations };
}

/** Режим module (D-152): первый нарушенный шаг — ошибка с путём и мутацией. */
function fuzzContractModule(fn, spec) {
  assert.equal(typeof fn, "function", `[fuzz] ${spec.name}: fn должен быть функцией`);
  assert.ok(typeof spec.module === "string" && spec.module.length > 0,
    `[fuzz] ${spec.name}: spec.module — непустой путь к модулю относительно корня репозитория`);
  assert.ok(Array.isArray(spec.calls) && spec.calls.length > 0,
    `[fuzz] ${spec.name}: нужен хотя бы один корректный вызов`);
  const { count } = runModuleMode(fn, spec, { collect: false });
  return count;
}

/**
 * Аудит контракта по JSDoc без бросков (D-152, для переписи census и отчётов C-086).
 * @param {Function} fn экспорт (для атрибуции)
 * @param {{name: string, calls: Array, module?: string}} spec спецификация из контракта
 * @param {string} [modulePath] модуль для JSDoc (по умолчанию spec.module) — старый режим
 *   аудируется по модулю экспорта
 * @returns {{parseable: boolean, reason?: string, count: number, violations: string[]}}
 */
export function auditJsdocSpec(fn, spec, modulePath) {
  const module = modulePath ?? spec.module;
  if (typeof module !== "string" || module.length === 0) {
    return { parseable: false, reason: "нет пути к модулю для JSDoc", count: 0, violations: [] };
  }
  try {
    // старые списки исключений не участвуют: аудит отвечает на вопрос «что сломалось бы
    // в режиме module при этом JSDoc» (D-152), поэтому спецификация чистится до module-вида
    const clean = { name: spec.name, calls: spec.calls ?? [], module };
    const { count, violations } = runModuleMode(fn, clean, { collect: true });
    return { parseable: true, count, violations };
  } catch (err) {
    if (err instanceof JsdocShapeError) {
      return { parseable: false, reason: err.message, count: 0, violations: [] };
    }
    return { parseable: true, count: 0, violations: [err.message] };
  }
}
