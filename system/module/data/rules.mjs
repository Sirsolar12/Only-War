/**
 * Поле `system.rules` предметов и его проверка (`OW-DATA-ITEM` п. 7; `DATA_MODEL.md` §5.9,
 * `AUTOMATION.md` §4). В фазе 1 правила только **хранятся и проверяются**: схема элемента — без
 * изменений полей; чистая `validateRule` бросает `RangeError` на нарушении. Применение
 * модификаторов к тестам — фаза 2.
 * @rule OW-DATA-ITEM
 */
import { requireObject, requireArray } from "./validate.mjs";
import { SKILLS } from "./skills.mjs";

const { ArrayField, NumberField, ObjectField, SchemaField, StringField } = foundry.data.fields;

/** Режимы элемента правила (§5.9). @internal */
const MODES = new Set(["always", "toggle", "prompt"]);

/**
 * Схема одного элемента `system.rules` (`DATA_MODEL.md` §5.9 без изменений полей):
 * `type`, `selector`, `stage`, `value`, `formula`, `predicate`, `mode`, `label`, `key`, `options`.
 * @rule OW-DATA-ITEM
 * @returns {SchemaField}
 */
export const ruleField = () => new SchemaField({
  type: new StringField({ required: true, choices: () => CONFIG.OW.ruleTypes }),
  selector: new StringField({ required: true, blank: true, initial: "" }), // «skill:dodge», «weapon:group:las», …
  stage: new StringField({ required: true, choices: ["test", "damage", "penetration", "initiative"], initial: "test" }), // AUTOMATION.md §4, строка `modifier`
  value: new NumberField({ required: false, nullable: true, integer: true, initial: null }),
  formula: new StringField({ required: false, blank: true, initial: "" }),
  predicate: new ObjectField({ initial: {} }), // декларативное условие — вычисляет фаза 2 (automation/predicate.mjs)
  mode: new StringField({ required: true, choices: [...MODES], initial: "always" }),
  label: new StringField({ required: false, blank: true, initial: "" }), // ключ локализации или текст
  key: new StringField({ required: false, blank: true, initial: "" }), // для type:«handler»/«grantQuality»/… — позже
  options: new ObjectField({ initial: {} }),
});

/**
 * Поле `rules` предмета: массив элементов `ruleField()`. Есть у всех шести типов предметов фазы 1.
 * @rule OW-DATA-ITEM
 * @returns {ArrayField}
 */
export const rulesField = () => new ArrayField(ruleField(), { required: true, initial: [] });

/**
 * Грамматика селектора фазы 1 — подмножество `AUTOMATION.md` §4: `test`, `attack`,
 * `attack:melee|ranged`, `initiative`, `characteristic:<id>`, `skill:<id>[:<специализация>]`
 * (специализация — только у специализированного умения `SKILLS`), `weapon:class:<id>`,
 * `weapon:quality:<id>`. Остальные селекторы (`weapon:group`, `power`, `fear`, …) добавляются
 * вместе с полями и фазами, которые их дают.
 * @rule OW-DATA-ITEM
 * @param {string} selector
 * @returns {void}
 * @throws {RangeError} селектор вне грамматики фазы 1
 */
function assertSelector(selector) {
  const fail = (why) => { throw new RangeError(`rule.selector: «${selector}» — ${why}`); };
  if (["test", "attack", "attack:melee", "attack:ranged", "initiative"].includes(selector)) return;
  const parts = selector.split(":");
  if (parts[0] === "characteristic" && parts.length === 2) {
    if (Object.hasOwn(CONFIG.OW.characteristics, parts[1])) return; // D-149: собственный ключ
    fail(`неизвестная характеристика ${parts[1]}`);
  }
  if (parts[0] === "skill" && (parts.length === 2 || parts.length === 3)) {
    if (!Object.hasOwn(SKILLS, parts[1])) fail(`неизвестное умение ${parts[1]}`); // D-149: собственный ключ
    const skill = SKILLS[parts[1]];
    if (parts.length === 3) {
      if (skill.specialist !== true) fail(`умение ${parts[1]} не специализированное — специализация не допускается`);
      if (!parts[2]) fail("пустой ключ специализации");
    }
    return;
  }
  if (parts[0] === "weapon" && parts.length === 3) {
    if (parts[1] === "class" && Object.hasOwn(CONFIG.OW.weaponClasses, parts[2])) return; // D-149
    if (parts[1] === "quality" && Object.hasOwn(CONFIG.OW.weaponQualities, parts[2])) return; // D-149
    fail(`селекторы weapon:group / weapon:<тег> — не в фазе 1 (части: ${parts[1]}:${parts[2]})`);
  }
  fail("селектор вне грамматики фазы 1");
}

/**
 * Проверка одного элемента `system.rules` (`OW-DATA-ITEM` п. 7). Чистая функция, вход не меняет.
 * `predicate`/`options` — объекты, не массивы и не `null`; их содержимое в фазе 1 не проверяется
 * (вычисляет фаза 2).
 * @rule OW-DATA-ITEM
 * @param {object} rule элемент `rules`
 * @returns {void}
 * @throws {RangeError} нарушен контракт типа правила или грамматика селектора
 */
export function validateRule(rule) {
  requireObject(rule, "rule");
  if (typeof rule.type !== "string" || !Object.hasOwn(CONFIG.OW.ruleTypes, rule.type)) { // D-149: собственный ключ
    throw new RangeError(`rule.type: ${String(rule.type)} (${Object.keys(CONFIG.OW.ruleTypes).join(" | ")})`);
  }
  for (const key of ["predicate", "options"]) {
    const v = rule[key];
    if (v === undefined) continue; // схема даёт умолчание {} — отсутствие допустимо
    if (v === null || typeof v !== "object" || Array.isArray(v)) {
      throw new RangeError(`rule.${key} должен быть объектом: ${String(v)}`);
    }
  }
  if (rule.type === "note") {
    if (typeof rule.label !== "string" || rule.label.trim() === "") {
      throw new RangeError(`rule.label не должен быть пустым у note: ${String(rule.label)}`);
    }
    if (rule.value !== undefined && rule.value !== null) {
      throw new RangeError(`rule.value у note должен быть null: ${String(rule.value)}`);
    }
    return;
  }
  // modifier и situational
  if (!Number.isInteger(rule.value) || rule.value === null) {
    throw new RangeError(`rule.value должен быть целым, не null: ${String(rule.value)}`);
  }
  if (typeof rule.selector !== "string" || rule.selector === "") {
    throw new RangeError(`rule.selector не должен быть пустым у ${rule.type}: ${String(rule.selector)}`);
  }
  assertSelector(rule.selector);
  if (rule.type === "modifier" && rule.mode !== "always") {
    throw new RangeError(`rule.mode у modifier должен быть always: ${String(rule.mode)}`);
  }
  if (rule.type === "situational" && rule.mode !== "toggle" && rule.mode !== "prompt") {
    throw new RangeError(`rule.mode у situational должен быть toggle или prompt: ${String(rule.mode)}`);
  }
}

/**
 * Проверка массива `rules`: каждый элемент — через `validateRule` (инварианты предмета п. 8).
 * @rule OW-DATA-ITEM
 * @param {*} rules массив элементов `system.rules`
 * @returns {void}
 * @throws {RangeError} `rules` не массив или элемент нарушает контракт
 */
export function assertRules(rules) {
  requireArray(rules, "rules").forEach((rule) => validateRule(rule));
}
