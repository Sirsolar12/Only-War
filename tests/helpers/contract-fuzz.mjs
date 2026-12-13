/**
 * Контрактный фаззер B-064 (D-148/D-150): по корректному примеру вызова экспорта сам порождает
 * неверные формы входа и требует `RangeError` (не `TypeError`, не успех).
 *
 * Мутации (ровно по D-148):
 * - на месте каждого поля (рекурсивно по записям и первому элементу массивов, включая верхние
 *   аргументы): `null`; запись → декорированный массив `Object.assign([], v)`; массив → запись;
 *   boolean → `"yes"`; число → строка `"1"`; строка → число `7`;
 * - удаление каждого ключа записи — отказ, кроме путей из `optional` (поля с `[p.x]` в JSDoc
 *   или «необязательно» в карточке).
 *
 * Исключения (D-150, раздельно по виду мутации — у каждого есть основание):
 * - `optional`  — `{ "путь": "основание" }`: освобождает только удаление (delete).
 * - `nullable`  — `{ "путь": "основание" }`: освобождает только подстановку `null`.
 * - `union`     — `{ "путь": { types: ["str","num",...], basis: "основание" } }`: освобождает
 *   только перечисленные смены типа (мутационные виды `recordToArray`, `arrayToRecord`, `bool`,
 *   `num`, `str`). `delete` и `null` union НЕ освобождает. Перечень значений строки — не union.
 *
 * Исключения можно задать на вызов: элемент `calls` может быть либо массивом аргументов, либо
 * `{ args: [...], optional?, nullable?, union? }` — тогда исключения вызова объединяются с
 * общими (для условно обязательных полей, R5/D-150).
 *
 * Каждый корректный вызов выполняется на глубоко замороженной копии входа (включая функции):
 * изменение входа (strict-mode присваивание/`push`/запись в свойство функции) бросает `TypeError`
 * и роняет тест. Путь — строка вида `0.attack.damage.flat` (ведущее число — номер аргумента).
 *
 * @param {Function} fn проверяемый экспорт
 * @param {{name: string, calls: Array, optional?: object, nullable?: object, union?: object}} spec
 *   `calls` — массив корректных вызовов (каждый — массив аргументов или `{args, optional?, nullable?, union?}`);
 *   по каждому экспорту — хотя бы один вызов; в сумме вызовы содержат каждое необязательное поле и
 *   проходят каждую ветку раннего возврата с заполненными необязательными полями (D-148, Q-268 R3–R4).
 * @returns {number} число выполненных мутаций
 * @throws {Error} понятное сообщение: имя, путь, мутация, что получено
 */
import assert from "node:assert/strict";

const TYPE_CHANGE_KINDS = new Set(["recordToArray", "arrayToRecord", "bool", "num", "str"]);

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

/** Глубокая заморозка входа (включая функции — запись в их свойства ловится, D-150/R2). */
function deepFreeze(v) {
  if (typeof v === "function") {
    Object.freeze(v);
    return v;
  }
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
    case "bool": return "boolean → \"yes\"";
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
      yield* mutations(node[k], kp);
    }
  } else if (Array.isArray(node)) {
    yield { path, kind: "null" };
    yield { path, kind: "arrayToRecord" };
    if (node.length > 0) {
      yield* mutations(node[0], [...path, "0"]); // только первый элемент (D-148)
    }
  } else if (typeof node === "boolean") {
    yield { path, kind: "null" };
    yield { path, kind: "bool" };
  } else if (typeof node === "number") {
    yield { path, kind: "null" };
    yield { path, kind: "num" };
  } else if (typeof node === "string") {
    yield { path, kind: "null" };
    yield { path, kind: "str" };
  } else if (typeof node === "function") {
    yield { path, kind: "null" }; // верхний/вложенный аргумент-функция тоже получает null (D-150)
  }
  // `undefined` и `null` (уже nullable-база) — мутаций нет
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

function assertStringBasis(name, kind, path, basis) {
  assert.equal(typeof basis, "string", `[fuzz] ${name}: ${kind}['${path}'] — основание должно быть строкой`);
  assert.ok(basis.trim().length > 0, `[fuzz] ${name}: ${kind}['${path}'] — основание не должно быть пустым`);
}

function normalizeBasisMap(name, kind, value) {
  if (value === undefined) return {};
  assert.ok(isRecord(value) && !Array.isArray(value), `[fuzz] ${name}: ${kind} должен быть объектом { путь: основание } (D-150)`);
  for (const [path, basis] of Object.entries(value)) assertStringBasis(name, kind, path, basis);
  return value;
}

function normalizeUnionMap(name, value) {
  if (value === undefined) return {};
  assert.ok(isRecord(value) && !Array.isArray(value), `[fuzz] ${name}: union должен быть объектом { путь: { types, basis } } (D-150)`);
  for (const [path, spec] of Object.entries(value)) {
    assert.ok(isRecord(spec), `[fuzz] ${name}: union['${path}'] — объект { types, basis }`);
    assertStringBasis(name, "union", path, spec.basis);
    assert.ok(Array.isArray(spec.types) && spec.types.length > 0, `[fuzz] ${name}: union['${path}'].types — непустой массив мутационных видов`);
    for (const t of spec.types) {
      assert.ok(TYPE_CHANGE_KINDS.has(t), `[fuzz] ${name}: union['${path}'].types содержит '${t}', допустимы только ${[...TYPE_CHANGE_KINDS].join(", ")} (delete/null не exempt-ятся union)`);
    }
  }
  return value;
}

function mergeMap(base, extra) {
  if (!extra || Object.keys(extra).length === 0) return base;
  return { ...base, ...extra };
}

function normalizeCall(name, call, index) {
  if (Array.isArray(call)) return { args: call, optional: {}, nullable: {}, union: {} };
  assert.ok(isRecord(call) && Array.isArray(call.args), `[fuzz] ${name}: вызов ${index} — массив аргументов или { args, optional?, nullable?, union? }`);
  return {
    args: call.args,
    optional: normalizeBasisMap(name, `calls[${index}].optional`, call.optional),
    nullable: normalizeBasisMap(name, `calls[${index}].nullable`, call.nullable),
    union: normalizeUnionMap(name, call.union),
  };
}

function isExempt(unionSpec, mut) {
  if (!unionSpec) return false;
  return mut.kind !== "delete" && mut.kind !== "null" && unionSpec.types.includes(mut.kind);
}

/**
 * Прогнать все мутации по всем корректным вызовам (см. заголовок модуля).
 * @returns {number} число выполненных мутаций
 */
export function fuzzContract(fn, { name, calls, optional = {}, nullable = {}, union = {} }) {
  assert.equal(typeof fn, "function", `[fuzz] ${name}: fn должен быть функцией`);
  assert.ok(Array.isArray(calls) && calls.length > 0, `[fuzz] ${name}: нужен хотя бы один корректный вызов`);
  const globalOptional = normalizeBasisMap(name, "optional", optional);
  const globalNullable = normalizeBasisMap(name, "nullable", nullable);
  const globalUnion = normalizeUnionMap(name, union);
  let count = 0;
  for (const [ci, rawCall] of calls.entries()) {
    const call = normalizeCall(name, rawCall, ci);
    const args = call.args;
    const optionalMap = mergeMap(globalOptional, call.optional);
    const nullableMap = mergeMap(globalNullable, call.nullable);
    const unionMap = mergeMap(globalUnion, call.union);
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
        if (isExempt(unionMap[key], mut)) continue; // union — только перечисленные смены типа (D-150)
        if (mut.kind === "delete" && Object.hasOwn(optionalMap, key)) continue; // optional — только удаление
        if (mut.kind === "null" && Object.hasOwn(nullableMap, key)) continue; // nullable — только null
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
    if (typeof f === "function") {
      assert.ok(Object.isFrozen(f), `[fuzz] ${name}: вызов ${ci} функция разморожена по пути '${path.join(".")}'`);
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
