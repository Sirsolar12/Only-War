/**
 * Общие проверки входных данных вычислителей. Игровых правил здесь нет:
 * некорректные данные — ошибка (`RangeError`), а не молчаливое приведение.
 */

/**
 * Безопасное представление входного значения в диагностике (D-157 п. 2): не вызывает
 * пользовательские `toString`/`valueOf`/`Symbol.toPrimitive` — примитивы ветвятся по
 * `typeof`, `Symbol` берётся по `.description`, объекты как `[object]`/`[array]`,
 * любая ошибка преобразования оборачивается. Подстановка входного значения в текст
 * `RangeError` — только через `show()`; прямые `${v}` и `String(v)` для входных значений
 * запрещены — сообщение не должно бросать `TypeError` вместо `RangeError`.
 * @internal
 * @param {*} v входное значение
 * @returns {string} текст для сообщения
 */
export function show(v) {
  try {
    if (v === null) return "null";
    const t = typeof v;
    if (t === "string") return JSON.stringify(v);
    if (t === "number" || t === "boolean" || t === "bigint" || t === "undefined") return String(v); // примитивы: пользовательского кода нет
    if (t === "symbol") return `Symbol(${v.description ?? ""})`;
    if (t === "function") return "[function]";
    if (Array.isArray(v)) return "[array]";
    if (t === "object") return "[object]";
    return String(v);
  } catch {
    return "<непреобразуемое значение>";
  }
}

/**
 * Имя поля в сообщениях — непустая строка (форма входа самих помощников, D-148).
 * @internal
 * @param {*} name
 * @returns {string}
 * @throws {RangeError}
 */
function checkName(name) {
  if (typeof name !== "string" || name.length === 0) throw new RangeError(`name должен быть непустой строкой: ${show(name)}`);
  return name;
}

/**
 * Необязательный логический флаг: `undefined` → значение по умолчанию; иначе строго `true`/`false`.
 * @internal
 * @param {unknown} [v] — вход валидатора: любое значение, отсутствие/undefined → fallback (D-153 п. 2)
 * @param {string} name
 * @param {boolean} [fallback=false]
 * @returns {boolean}
 * @throws {RangeError} не boolean (строка, число, null, NaN …)
 */
export function optionalBool(v, name, fallback = false) {
  checkName(name);
  if (fallback !== undefined && typeof fallback !== "boolean") throw new RangeError(`${name}: fallback должен быть boolean: ${show(fallback)}`);
  if (v === undefined) return fallback;
  if (typeof v !== "boolean") throw new RangeError(`${name} должен быть true/false: ${show(v)}`);
  return v;
}

/**
 * Обязательный объект (не null, не массив).
 * @internal
 * @param {unknown} v — вход валидатора: любое значение, не-запись → RangeError (D-153 п. 2)
 * @param {string} name
 * @returns {object}
 * @throws {RangeError}
 */
export function requireObject(v, name) {
  checkName(name);
  if (v === null || typeof v !== "object" || Array.isArray(v)) throw new RangeError(`${name} должен быть объектом: ${show(v)}`);
  return v;
}

/**
 * Целое не меньше `min`.
 * @internal
 * @param {unknown} v — вход валидатора: любое значение, не-целое → RangeError (D-153 п. 2)
 * @param {string} name
 * @param {number} [min=0]
 * @returns {number}
 * @throws {RangeError}
 */
export function requireInt(v, name, min = 0) {
  checkName(name);
  if (!Number.isInteger(min)) throw new RangeError(`${name}: min должен быть целым: ${show(min)}`);
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${show(v)}`);
  return v;
}

/**
 * Синоним `requireObject` (B-064, C-066): обязательный объект-запись — не `null`, не массив.
 * @internal
 * @param {unknown} v — вход валидатора: любое значение, не-запись → RangeError (D-153 п. 2)
 * @param {string} name
 * @returns {object}
 * @throws {RangeError}
 */
export function requireRecord(v, name) {
  return requireObject(v, name);
}

/**
 * Необязательная запись (B-064, C-066): `undefined` → `fallback`; явный `null`, массив или
 * примитив — `RangeError` (явный `null` — не «поле отсутствует», D-146).
 * @internal
 * @param {unknown} [v] — вход валидатора: любое значение, отсутствие/undefined → fallback (D-153 п. 2)
 * @param {string} name
 * @param {Record<string, unknown>} [fallback={}]
 * @returns {object}
 * @throws {RangeError}
 */
export function optionalObject(v, name, fallback = {}) {
  checkName(name);
  if (v === undefined) {
    if (fallback !== undefined) requireObject(fallback, `${name}: fallback`); // форма fallback — тоже форма входа
    return fallback;
  }
  return requireObject(v, name);
}

/**
 * Необязательный массив (B-064, C-066): `undefined` → `fallback`; явный `null`, запись или
 * примитив — `RangeError`.
 * @internal
 * @param {unknown} [v] — вход валидатора: любое значение, отсутствие/undefined → fallback (D-153 п. 2)
 * @param {string} name
 * @param {Array<unknown>} [fallback=[]]
 * @returns {Array}
 * @throws {RangeError}
 */
export function optionalArray(v, name, fallback = []) {
  checkName(name);
  if (v === undefined) {
    if (fallback !== undefined && !Array.isArray(fallback)) throw new RangeError(`${name}: fallback должен быть массивом: ${show(fallback)}`);
    return fallback;
  }
  if (v === null || !Array.isArray(v)) throw new RangeError(`${name} должен быть массивом: ${show(v)}`);
  return v;
}

/**
 * Обязательный массив: любое значение, кроме массива (`undefined`, `null`, запись, примитив),
 * — `RangeError`. Для необязательного поля используй `optionalArray`.
 * @internal
 * @param {unknown} v — вход валидатора: любое значение, не-массив → RangeError (D-153 п. 2)
 * @param {string} name
 * @returns {Array}
 * @throws {RangeError}
 */
export function requireArray(v, name) {
  checkName(name);
  if (!Array.isArray(v)) throw new RangeError(`${name} должен быть массивом: ${show(v)}`);
  return v;
}

/**
 * Обязательный boolean строго двух значений: `true` или `false`; `null`, строки, числа,
 * `undefined` — `RangeError`. Для необязательного флага используй `optionalBool`.
 * @internal
 * @param {unknown} v — вход валидатора: любое значение, не-boolean → RangeError (D-153 п. 2)
 * @param {string} name
 * @returns {boolean}
 * @throws {RangeError}
 */
export function requireBool(v, name) {
  checkName(name);
  if (v !== true && v !== false) throw new RangeError(`${name} должен быть boolean: ${show(v)}`);
  return v;
}

/**
 * Результат теста (OW-CORE-DEGREES).
 * @typedef {{success: boolean, dos: number, dof: number, extra: number}} TestResult
 */

/**
 * Результат теста `{success, dos, dof, extra}` (OW-CORE-DEGREES): `success` — boolean,
 * `dos`/`dof`/`extra` — целые ≥ 0; у успеха `dos ≥ 1`, `dof = 0`, `extra = dos − 1`;
 * у провала `dof ≥ 1`, `dos = 0`, `extra = dof − 1` (OW-CORE-DEGREES: «дополнительные» ступени — сверх первой).
 * Противоречивый объект отвергается, а не исправляется.
 * @internal
 * @param {TestResult} r — форма по OW-CORE-DEGREES; неверная форма → RangeError (D-153 п. 3)
 * @returns {TestResult}
 * @throws {RangeError} неполный или противоречивый результат
 */
export function assertTestResult(r) {
  requireObject(r, "результат теста");
  if (typeof r.success !== "boolean") throw new RangeError(`результат теста: success должен быть true/false: ${show(r.success)}`);
  requireInt(r.dos, "результат теста: dos");
  requireInt(r.dof, "результат теста: dof");
  requireInt(r.extra, "результат теста: extra");
  if (r.success && (r.dof !== 0 || r.dos < 1)) throw new RangeError(`успешный тест: dos ≥ 1 и dof = 0, получено dos ${r.dos}, dof ${r.dof}`);
  if (!r.success && (r.dos !== 0 || r.dof < 1)) throw new RangeError(`проваленный тест: dof ≥ 1 и dos = 0, получено dos ${r.dos}, dof ${r.dof}`);
  const degrees = r.success ? r.dos : r.dof;
  if (r.extra !== degrees - 1) throw new RangeError(`результат теста: extra ${r.extra} должен быть ${degrees - 1} (ступени ${degrees} − 1)`);
  return r;
}
