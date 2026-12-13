/**
 * Контрактный фаззер B-064 (D-148, D-150, D-151): по корректному примеру вызова экспорта сам
 * порождает неверные формы входа и требует `RangeError` (не `TypeError`, не успех).
 *
 * Мутации (D-148, Q-272 R1–R2):
 * - на месте каждого поля (рекурсивно по записям и первому элементу массивов, включая верхние
 *   аргументы): `null`; запись → декорированный массив `Object.assign([], v)`; массив → запись;
 *   boolean → `"yes"`; число → строка `"1"`; строка → число `7`;
 * - удаление каждого ключа записи — отказ, кроме путей из `optional`;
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
 *   nullable?: Record<string, string>, union?: Record<string, {types: string[], basis: string}>}} spec
 *   `calls` — корректные вызовы (каждый элемент — массив аргументов либо запись `{ args, … }`);
 *   по каждому экспорту — хотя бы один вызов; в сумме вызовы содержат каждое необязательное поле
 *   и проходят каждую ветку раннего возврата с заполненными необязательными полями (D-148, Q-268 R3–R4).
 * @returns {number} число выполненных мутаций (для отчётов)
 * @throws {Error} понятное сообщение: имя, путь, мутация, что получено; либо ошибка спецификации
 */
import assert from "node:assert/strict";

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
  if (isRecord(v)) {
    const out = {};
    for (const k of Object.keys(v)) out[k] = clone(v[k]);
    return out;
  }
  if (typeof v === "function") return wrapFunction(v);
  return v; // примитивы
}

/** Глубокая заморозка входа (функции уже заморожены обёрткой). */
function deepFreeze(v) {
  if (Array.isArray(v)) {
    for (const x of v) deepFreeze(x);
    Object.freeze(v);
    return v;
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
    case "arrayToRecord": return "array → запись";
    case "bool": return 'boolean → "yes"';
    case "num": return "число → строка \"1\"";
    case "str": return "строка → число 7";
    default: return kind;
  }
}

/** Значение после мутации `kind` узла `node`. */
function mutatedValue(node, kind) {
  switch (kind) {
    case "null": return null;
    case "recordToArray": return Object.assign([], node);
    case "arrayToRecord": return { ...node };
    case "bool": return "yes";
    case "num": return "1";
    case "str": return 7;
    default: throw new Error(`неизвестная мутация ${kind}`);
  }
}

/** Все мутации узла и (рекурсивно) его полей/первого элемента массива (D-148, Q-272 R1–R2). */
function* mutations(node, path) {
  if (isRecord(node)) {
    yield { path, kind: "null" };
    yield { path, kind: "recordToArray" };
    for (const k of Object.keys(node)) {
      const kp = [...path, k];
      yield { path: kp, kind: "delete" };
      yield* mutations(node[k], kp);
    }
  } else if (Array.isArray(node)) {
    yield { path, kind: "null" };
    yield { path, kind: "arrayToRecord" };
    if (node.length > 0) yield* mutations(node[0], [...path, "0"]); // только первый элемент (D-148)
  } else if (typeof node === "boolean") {
    yield { path, kind: "null" }; // null на месте каждого поля и верхнего аргумента (D-148, Q-272 R2)
    yield { path, kind: "bool" };
  } else if (typeof node === "number") {
    yield { path, kind: "null" };
    yield { path, kind: "num" };
  } else if (typeof node === "string") {
    yield { path, kind: "null" };
    yield { path, kind: "str" };
  } else if (typeof node === "function") {
    yield { path, kind: "null" }; // верхний аргумент-функция и поля-функции (Q-272 R2)
  }
  // `undefined` и `null` (уже nullable-база) — мутаций нет
}

/**
 * Все мутации корректного вызова (для самотестов и инструментов; @internal).
 * @param {Array} args аргументы одного вызова
 * @returns {Array<{path: string[], kind: string}>}
 */
export function listMutations(args) {
  const out = [];
  for (const argIndex of args.keys()) out.push(...mutations(args[argIndex], [String(argIndex)]));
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
  if (kind === "delete") {
    const parentPath = path.slice(0, -1);
    const key = path[path.length - 1];
    const rec = (node, i) => {
      if (i === parentPath.length) {
        const copy = { ...node };
        delete copy[key];
        return copy;
      }
      const child = rec(node[path[i]], i + 1);
      return Array.isArray(node) ? spliceCopy(node, path[i], child) : { ...node, [path[i]]: child };
    };
    return rec(args, 0);
  }
  const rec = (node, i) => {
    if (i === path.length) return mutatedValue(node, kind);
    const child = rec(node[path[i]], i + 1);
    return Array.isArray(node) ? spliceCopy(node, path[i], child) : { ...node, [path[i]]: child };
  };
  return rec(args, 0);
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

/** Структурные пути вызова (те, что может породить генератор мутаций). */
function collectPaths(args) {
  const set = new Set();
  const visit = (node, path) => {
    set.add(path.join("."));
    if (isRecord(node)) for (const k of Object.keys(node)) visit(node[k], [...path, k]);
    else if (Array.isArray(node) && node.length > 0) visit(node[0], [...path, "0"]);
  };
  for (const [i, a] of args.entries()) visit(a, [String(i)]);
  return set;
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
    // 2) мутации
    for (const mut of listMutations(args)) {
      const key = pathKey(mut.path);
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
    assert.ok(Object.isFrozen(f), `[fuzz] ${name}: вызов ${ci} вернул незамороженный вход по пути '${path.join(".")}' (заморозка снята?)`);
    const keys = new Set([...Object.keys(f), ...Object.keys(o)]);
    for (const k of keys) walk(f[k], o[k], [...path, k]);
  };
  for (const [i] of frozen.entries()) walk(frozen[i], original[i], [String(i)]);
}
