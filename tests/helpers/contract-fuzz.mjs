/**
 * Контрактный фаззер B-064 (D-148): по корректному примеру вызова экспорта сам порождает
 * неверные формы входа и требует `RangeError` (не `TypeError`, не успех).
 *
 * Мутации (ровно по D-148):
 * - на месте каждого поля (рекурсивно по записям и первому элементу массивов, включая верхние
 *   аргументы): `null`; запись → декорированный массив `Object.assign([], v)`; массив → запись;
 *   boolean → `"yes"`; число → строка `"1"`; строка → число `7`;
 * - удаление каждого ключа записи — отказ, кроме путей из `optional` (поля с `[p.x]` в JSDoc
 *   или «необязательно» в карточке);
 * - исключения — явные списки `nullable` (поле объявляет `null`) и `union` (несколько типов):
 *   `nullable` освобождает только подстановку `null`, `union` — все подстановки типов на пути
 *   (внутрь значения рекурсия продолжается); `optional` освобождает только удаление.
 *
 * Каждый корректный вызов выполняется на глубоко замороженной копии входа: изменение входа
 * (strict-mode присваивание/`push` в замороженный объект) бросает `TypeError` и роняет тест.
 * Путь — строка вида `0.attack.damage.flat` (ведущее число — номер аргумента).
 *
 * @param {Function} fn проверяемый экспорт
 * @param {{name: string, calls: Array<Array>, optional?: string[], nullable?: string[], union?: string[]}} spec
 *   `calls` — массив корректных вызовов (каждый элемент — массив аргументов); по каждому экспорту —
 *   хотя бы один вызов; в сумме вызовы содержат каждое необязательное поле и проходят каждую ветку
 *   раннего возврата с заполненными необязательными полями (D-148, Q-268 R3–R4).
 * @throws {Error} понятное сообщение: имя, путь, мутация, что получено
 */
import assert from "node:assert/strict";

/** Запись (не `null`, не массив)? */
function isRecord(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/** Глубокая копия: функции переносятся по ссылке (structuredClone на них падает). */
function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (isRecord(v)) {
    const out = {};
    for (const k of Object.keys(v)) out[k] = clone(v[k]);
    return out;
  }
  return v; // примитивы и функции
}

/** Глубокая заморозка входа (функции не замораживаются — модуль может вызвать их). */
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

/** Все мутации узла и (рекурсивно) его полей/первого элемента массива. */
function* mutations(node, path) {
  if (isRecord(node)) {
    yield { path, kind: "null" };
    yield { path, kind: "recordToArray" };
    for (const k of Object.keys(node)) {
      const kp = [...path, k];
      yield { path: kp, kind: "delete" };
      const child = node[k];
      if (child !== undefined && child !== null && !isRecord(child) && !Array.isArray(child)) {
        yield { path: kp, kind: "null" }; // null на месте каждого поля (D-148)
      }
      yield* mutations(child, kp);
    }
  } else if (Array.isArray(node)) {
    yield { path, kind: "null" };
    yield { path, kind: "arrayToRecord" };
    if (node.length > 0) {
      const kp = [...path, "0"];
      const first = node[0];
      if (first !== undefined && first !== null && !isRecord(first) && !Array.isArray(first)) {
        yield { path: kp, kind: "null" };
      }
      yield* mutations(first, kp); // только первый элемент (D-148)
    }
  } else if (typeof node === "boolean") {
    yield { path, kind: "bool" };
  } else if (typeof node === "number") {
    yield { path, kind: "num" };
  } else if (typeof node === "string") {
    yield { path, kind: "str" };
  }
  // `undefined`, `null` (уже nullable-база) и функции — мутаций нет
}

/** Новый корень с мутацией; удаление выполняется в родителе последнего сегмента пути. */
function applyMutation(root, mut) {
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
    return rec(root, 0);
  }
  const rec = (node, i) => {
    if (i === path.length) return mutatedValue(node, kind);
    const child = rec(node[path[i]], i + 1);
    return Array.isArray(node) ? spliceCopy(node, path[i], child) : { ...node, [path[i]]: child };
  };
  return rec(root, 0);
}

function spliceCopy(arr, index, value) {
  const copy = arr.slice();
  copy[index] = value;
  return copy;
}

const pathKey = (path) => path.join(".");

/**
 * Прогнать все мутации по всем корректным вызовам (см. заголовок модуля).
 * @returns {number} число выполненных мутаций (для отчётов)
 */
export function fuzzContract(fn, { name, calls, optional = [], nullable = [], union = [] }) {
  assert.equal(typeof fn, "function", `[fuzz] ${name}: fn должен быть функцией`);
  assert.ok(Array.isArray(calls) && calls.length > 0, `[fuzz] ${name}: нужен хотя бы один корректный вызов`);
  const optionalSet = new Set(optional);
  const nullableSet = new Set(nullable);
  const unionSet = new Set(union);
  let count = 0;
  for (const [ci, args] of calls.entries()) {
    assert.ok(Array.isArray(args), `[fuzz] ${name}: вызов ${ci} — массив аргументов`);
    // 1) корректный вызов на глубоко замороженной копии — без броска; вход не изменён
    const frozen = deepFreeze(clone(args));
    let baseline;
    try {
      baseline = fn(...frozen);
    } catch (err) {
      throw new Error(`[fuzz] ${name}: корректный вызов ${ci} бросил ${err.constructor.name}: ${err.message}\n  args: ${JSON.stringify(cleanArgs(args))}`, { cause: err });
    }
    checkUnchanged(name, ci, frozen, args);
    void baseline;
    // 2) мутации
    for (const argIndex of args.keys()) {
      for (const mut of mutations(args[argIndex], [String(argIndex)])) {
        const key = pathKey(mut.path);
        if (unionSet.has(key)) continue; // union — поле допускает несколько типов (основание в отчёте)
        if (mut.kind === "delete" && optionalSet.has(key)) continue; // optional — «необязательно» по JSDoc/карточке
        if (mut.kind === "null" && nullableSet.has(key)) continue; // nullable — null объявлен контрактом
        const mutated = applyMutation(clone(args), mut);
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
    if (typeof f === "function" || f === null || typeof f !== "object") {
      assert.deepEqual(f, o, `[fuzz] ${name}: вызов ${ci} изменил вход по пути '${path.join(".")}'`);
      return;
    }
    assert.ok(Object.isFrozen(f), `[fuzz] ${name}: вызов ${ci} вернул незамороженный вход по пути '${path.join(".")}' (заморозка снята?)`);
    const keys = new Set([...Object.keys(f), ...Object.keys(o)]);
    for (const k of keys) walk(f[k], o[k], [...path, k]);
  };
  for (const [i] of frozen.entries()) walk(frozen[i], original[i], [String(i)]);
}
