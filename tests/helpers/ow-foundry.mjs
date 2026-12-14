/**
 * Оффлайн-обвязка Foundry v14 для тестов моделей данных (`OW-DATA-ITEM` п. 8; обвязка — как в
 * `OW-DATA-ACTOR` п. 7, Q-262 B5). Без запуска Foundry: глобальные объекты подменяются классами
 * с **проверкой значений**, `validateSystem(Model, data)` проходит поля схемы и затем
 * `validateJoint` — это эмуляция, настоящее поведение ядра подтверждает ручная проверка
 * (`OW-DATA-ITEM` п. 8, D-145).
 *
 * Что эмулируется (по декларациям `foundry-vtt-types`, ветка 14_371):
 * - `required`/`nullable` у `DataField` (отсутствие обязательного — отказ, B-064);
 * - `NumberField` `integer`/`min`/`max`/`choices`; `StringField` `blank`/`choices` (массив,
 *   словарь или функция); `BooleanField` — строго boolean; `HTMLField` — строка;
 * - `ArrayField` `min`/`max`, элементы — через поле элемента; `dropInvalidElements` не ставится:
 *   неверный элемент — отказ, а не молчаливое удаление;
 * - `SetField` (`extends ArrayField` в v14): источник — массив, инициализированное значение —
 *   `Set`; неверный элемент — отказ;
 * - `TypedObjectField`: `options.validateKey(key)` вызывается для каждого ключа; явный `false`
 *   в v14 молча удаляет ключ (Q-262 B1) — в схемах системы `validateKey` **бросает** `RangeError`,
 *   обвязка пробрасывает исключение и при `false` трактует ключ как удалённый;
 * - `ObjectField`/`SchemaField` — объекты, не `null` и не массивы;
 * - `foundry.utils.mergeObject`/`deepClone` — достаточная эмуляция для слияния
 *   `_source.system` + `changes.system` с операторами v14 (`applyOperators`, `-=ключ`).
 *
 * Не эмулируется: приведение строк формы к числам, `clean()` элементов, внутренний конвейер
 * `DataModel._validateModel`, документное API (`create`/`update` целиком).
 */

/** Базовое поле: только опции. @internal */
export class Field {
  constructor(options = {}) { this.options = options; }
}

/** Число: `integer`, `min`, `max`, `choices` (массив). @internal */
export class NumberField extends Field {}

/** Строка: `blank`, `choices` (массив | словарь | функция). @internal */
export class StringField extends Field {}

/** Булево: строго `true`/`false`. @internal */
export class BooleanField extends Field {}

/** HTML-строка (blank контролируется). @internal */
export class HTMLField extends Field {}

/** Подсхема: первый аргумент — объект полей. @internal */
export class SchemaField extends Field {
  constructor(schema, options = {}) { super(options); this.schema = schema; this.options = schema; }
}

/** Объект без схемы значений: `{}`. @internal */
export class ObjectField extends Field {}

/** Массив: элемент + `min`/`max`. @internal */
export class ArrayField extends Field {
  constructor(element, options = {}) { super(options); this.element = element; }
}

/** Множество (v14: `extends ArrayField`; хранится массивом, в рантайме `Set`). @internal */
export class SetField extends ArrayField {}

/** Карта «ключ → элемент»: `options.validateKey` — как в v14 (`false` удаляет ключ). @internal */
export class TypedObjectField extends Field {
  constructor(element, options = {}) { super(options); this.element = element; }
}

const isPlainObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v) && !(v instanceof Set);

const choicesOf = (field) => {
  const c = field.options.choices;
  return typeof c === "function" ? c() : c;
};

/**
 * Проверка одного значения по полю схемы. `undefined` — обязательное поле отсутствует (отказ);
 * `null` — только при `nullable: true`; остальное — по типу поля.
 * @internal
 * @param {Field} field
 * @param {*} value
 * @param {string} name
 */
export function checkValue(field, value, name) {
  if (value === undefined) {
    if (field.options.required === true) throw new RangeError(`${name}: обязательное поле отсутствует`);
    return;
  }
  if (value === null) {
    if (field.options.nullable === true) return;
    throw new RangeError(`${name} не может быть null`);
  }
  if (field instanceof SchemaField) {
    if (!isPlainObject(value)) throw new RangeError(`${name} должен быть объектом: ${String(value)}`);
    checkFields(field.schema, value, name);
    return;
  }
  if (field instanceof ObjectField || field instanceof TypedObjectField) {
    if (!isPlainObject(value)) throw new RangeError(`${name} должен быть объектом: ${String(value)}`);
    if (field instanceof TypedObjectField) {
      for (const key of Object.keys(value)) {
        const keep = field.options.validateKey?.(key); // бросает RangeError на неизвестном ключе (Q-262 B1)
        if (keep === false) continue; // в v14 false молча удаляет ключ — схемы системы так не делают
        checkValue(field.element, value[key], `${name}.${key}`);
      }
      return;
    }
    return; // содержимое ObjectField в фазе 1 не проверяется (predicate/options)
  }
  if (field instanceof ArrayField || field instanceof SetField) {
    const arr = value instanceof Set ? [...value] : value;
    if (!Array.isArray(arr)) throw new RangeError(`${name} должен быть массивом${field instanceof SetField ? " или Set" : ""}: ${String(value)}`);
    const { min, max } = field.options;
    if (min !== undefined && arr.length < min) throw new RangeError(`${name}: меньше ${min} элементов (${arr.length})`);
    if (max !== undefined && arr.length > max) throw new RangeError(`${name}: больше ${max} элементов (${arr.length})`);
    arr.forEach((el, i) => checkValue(field.element, el, `${name}[${i}]`));
    return;
  }
  if (field instanceof BooleanField) {
    if (typeof value !== "boolean") throw new RangeError(`${name} должен быть true/false: ${String(value)}`);
    return;
  }
  if (field instanceof NumberField) {
    if (typeof value !== "number" || !Number.isFinite(value)) throw new RangeError(`${name} должен быть числом: ${String(value)}`);
    if (field.options.integer === true && !Number.isInteger(value)) throw new RangeError(`${name} должен быть целым: ${String(value)}`);
    if (field.options.min !== undefined && value < field.options.min) throw new RangeError(`${name} должен быть ≥ ${field.options.min}: ${String(value)}`);
    if (field.options.max !== undefined && value > field.options.max) throw new RangeError(`${name} должен быть ≤ ${field.options.max}: ${String(value)}`);
    if (Array.isArray(field.options.choices) && !field.options.choices.includes(value)) {
      throw new RangeError(`${name}: значение вне choices: ${String(value)}`);
    }
    return;
  }
  if (field instanceof StringField || field instanceof HTMLField) {
    if (typeof value !== "string") throw new RangeError(`${name} должен быть строкой: ${String(value)}`);
    if (field.options.blank === false && value === "") throw new RangeError(`${name} не должен быть пустой строкой`);
    const choices = choicesOf(field);
    if (choices !== undefined) {
      // Худший случай рантайма v14 (D-151/R3, C-085): `_isValidChoice` эмулируется как `value in choices`.
      // Собственный ключ реестра отвергает унаследованные имена `toString`/`constructor` только если
      // словарь choices — без прототипа (CONFIG.OW.* в config.mjs) либо массив собственных id.
      const ok = Array.isArray(choices) ? choices.includes(value) : (value in choices);
      if (!ok) throw new RangeError(`${name}: значение вне choices: ${String(value)}`);
    }
    return;
  }
  throw new RangeError(`${name}: неизвестное поле схемы ${field.constructor.name}`);
}

/**
 * Проверка объекта по подсхеме. Отсутствующие ключи с `initial` подставляются
 * (`initialFor`), затем проверяются значения всех полей.
 * @internal
 * @param {object} schema
 * @param {object} data
 * @param {string} name
 */
export function checkFields(schema, data, name) {
  for (const [key, field] of Object.entries(schema)) {
    checkValue(field, data[key], `${name}.${key}`);
  }
}

/**
 * Начальное значение поля для отсутствующего ключа: `initial`, для подсхем — рекурсивно;
 * обязательное без `initial` — отказ.
 * @internal
 * @param {Field} field
 * @param {string} name
 * @returns {*}
 */
export function initialFor(field, name) {
  const o = field.options ?? {};
  if (field instanceof SchemaField) {
    const out = {};
    for (const [k, f] of Object.entries(field.schema ?? o)) out[k] = initialFor(f, `${name}.${k}`);
    return out;
  }
  if (field instanceof ObjectField || field instanceof TypedObjectField) return o.initial !== undefined ? o.initial : {};
  // Q-270 R2 (D-149): SetField — подкласс ArrayField в v14, ветка SetField должна проверяться
  // РАНЬШЕ ArrayField (иначе недостижима); инициализированный SetField — `new Set()`
  if (field instanceof SetField) return new Set(o.initial ?? []);
  if (field instanceof ArrayField) return o.initial !== undefined ? [...o.initial] : [];
  // Q-270 R2 (D-149): v14 HTMLField — InitialValue "" (пустое описание инициализируется строкой)
  if (field instanceof HTMLField) return o.initial !== undefined ? o.initial : "";
  if (o.initial !== undefined) return o.initial;
  if (o.nullable === true) return null;
  if (o.required === true) throw new RangeError(`${name}: обязательное поле без начального значения`);
  return null;
}

/**
 * Общий помощник обвязки (`OW-DATA-ACTOR` п. 7): проходит поля схемы (с подстановкой `initial`
 * для отсутствующих ключей) и затем `validateJoint` модели. Возвращает полный источник.
 * @param {typeof foundry.abstract.TypeDataModel} Model модель данных
 * @param {object} data проверяемый `system` (может быть частичным — недостающее из `initial`)
 * @param {string} [name="system"]
 * @returns {object} полный источник с подставленными начальными значениями
 * @throws {RangeError} нарушен контракт схемы или инвариант `validateJoint`
 */
export function validateSystem(Model, data, name = "system") {
  const schema = Model.defineSchema();
  const full = {};
  for (const [key, field] of Object.entries(schema)) {
    full[key] = data?.[key] !== undefined ? data[key] : initialFor(field, `${name}.${key}`);
  }
  checkFields(schema, full, name);
  Model.validateJoint(full);
  return full;
}

/**
 * Достаточная эмуляция `foundry.utils.deepClone` (тестовые данные — простые структуры).
 * @param {*} v
 * @returns {*}
 */
export function deepClone(v) {
  return v === undefined ? v : JSON.parse(JSON.stringify(v));
}

/**
 * Достаточная эмуляция `foundry.utils.mergeObject` для слияния `_source.system` + `changes.system`
 * (`OW-DATA-ITEM` п. 8, `OW-DATA-ACTOR` п. 6): вложенные записи сливаются, массивы и примитивы
 * заменяются, операторы v14 при `applyOperators: true` — `-=`ключ удаляет ключ (ForcedDeletion),
 * `==`ключ заменяет значение ключа целиком, без слияния (ForcedReplacement; декларации v14.371
 * `helpers.d.mts` — deprecated-формы операторов `DataFieldOperator`).
 * @param {object} target
 * @param {object} source
 * @param {{inplace?: boolean, applyOperators?: boolean}} [options]
 * @returns {object}
 */
export function mergeObject(target, source, { inplace = false, applyOperators = false } = {}) {
  const out = inplace ? target : deepClone(target);
  for (const [key, value] of Object.entries(source ?? {})) {
    if (applyOperators && key.startsWith("-=")) {
      delete out[key.slice(2)];
      continue;
    }
    if (applyOperators && key.startsWith("==")) { // Q-271/C-081: ForcedReplacement — замена целиком
      out[key.slice(2)] = isPlainObject(value) ? deepClone(value) : value;
      continue;
    }
    if (isPlainObject(value) && isPlainObject(out[key])) mergeObject(out[key], value, { inplace: true, applyOperators });
    else out[key] = isPlainObject(value) ? deepClone(value) : value;
  }
  return out;
}

/**
 * Установка глобальных объектов Foundry с проверяющими полями. Вызывать ДО динамического импорта
 * системных модулей (модели разбирают `foundry.data.fields` при загрузке).
 */
export function installFoundry() {
  globalThis.foundry = {
    data: { fields: { Field, NumberField, StringField, BooleanField, HTMLField, SchemaField, ObjectField, ArrayField, SetField, TypedObjectField } },
    abstract: { TypeDataModel: class TypeDataModel {} },
    documents: {
      Actor: class Actor {
        async _preCreate() { return undefined; }
        async _preUpdate() { return undefined; }
        updateSource(patch) { (this.__patches ??= []).push(patch); }
      },
      Item: class Item {
        async _preCreate() { return undefined; }
        async _preUpdate() { return undefined; }
        updateSource(patch) { (this.__patches ??= []).push(patch); }
      },
    },
    utils: { mergeObject, deepClone, getProperty: (o, p) => p.split(".").reduce((v, k) => (v == null ? undefined : v[k]), o) },
  };
  globalThis.CONST = { TOKEN_DISPOSITIONS: { FRIENDLY: 1 } };
}
