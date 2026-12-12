/**
 * Фабрики полей схем моделей среза Foundry (OW-UI-ATTACK-SLICE п. 1, D-144; `DATA_MODEL.md` §3).
 * Числовые поля — всегда `NumberField({ required: true, nullable: false, integer: true, initial })`
 * (`FOUNDRY_V14_PITFALLS.md` §4).
 * @rule OW-UI-ATTACK-SLICE
 */
import { FATE_MAX_LIMIT } from "./fate.mjs";

const { ArrayField, BooleanField, NumberField, SchemaField, StringField, TypedObjectField } = foundry.data.fields;

/**
 * Целое число по умолчанию `FOUNDRY_V14_PITFALLS.md` §4: `required: true, nullable: false, integer: true`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {number} [initial=0] начальное значение
 * @param {object} [opts={}] дополнительные опции `NumberField` (`min`, `max`, `choices` …)
 * @returns {NumberField}
 */
export const intField = (initial = 0, opts = {}) =>
  new NumberField({ required: true, nullable: false, integer: true, initial, ...opts });

/**
 * Характеристика Only War: `{ base 0–100, advance 0–4, modifier, unnatural ≥ 0 }` (п. 1.1,
 * `DATA_MODEL.md` §3). Производные `total` / `bonus` не хранятся — `prepareDerivedData`.
 * @rule OW-UI-ATTACK-SLICE
 * @returns {SchemaField}
 */
export const characteristicField = () => new SchemaField({
  base: intField(25, { min: 0, max: 100 }),
  advance: intField(0, { min: 0, max: 4 }),
  modifier: intField(0),
  unnatural: intField(0, { min: 0 }),
});

/**
 * Раны `{ max ≥ 0, damage ≥ 0, crit ≥ 0 }` (п. 1.1; D-022, OW-CHAR-WOUNDS — запись урона).
 * @rule OW-UI-ATTACK-SLICE
 * @returns {SchemaField}
 */
export const woundsField = () => new SchemaField({
  max: intField(10, { min: 0 }),
  damage: intField(0, { min: 0 }),
  crit: intField(0, { min: 0 }),
});

/**
 * Целые по зонам попадания: `{ head, rightArm, leftArm, body, rightLeg, leftLeg }`, каждое —
 * `intField(0, {min: 0})` (`OW-DATA-ACTOR` п. 1; в C-073 — коррозия брони `OW-DATA-ITEM` п. 3).
 * @rule OW-DATA-ACTOR
 * @returns {SchemaField}
 */
export const zoneIntsField = () => new SchemaField(Object.fromEntries(
  Object.keys(CONFIG.OW.hitLocations).map((z) => [z, intField(0, { min: 0 })]),
));

/**
 * Специализация специализированного умения (`OW-DATA-ACTOR` п. 1): `{ label, rank, modifier }`.
 * `label` — название для листа («Имперская Гвардия»); ключ — произвольный slug.
 * @rule OW-DATA-ACTOR
 * @returns {SchemaField}
 */
export const specialityField = () => new SchemaField({
  label: new StringField({ required: true, blank: false }),
  rank: intField(0, { min: 0, max: 4 }),
  modifier: intField(0),
});

/**
 * Умение (`OW-DATA-ACTOR` п. 1): `{ rank, modifier, specialities }`. `characteristic` и
 * `specialist` в схеме **не хранятся** (п. 0) — берутся из `SKILLS`
 * (`system/module/data/skills.mjs`), чтобы данные мира не расходились с движком.
 * @rule OW-DATA-ACTOR
 * @returns {SchemaField}
 */
export const skillField = () => new SchemaField({
  rank: intField(0, { min: 0, max: 4 }), // ранги 0–4 — Таблица 4-1 (OW-SKILL-RANKS)
  modifier: intField(0),
  specialities: new TypedObjectField(specialityField()),
});

/**
 * Очки судьбы (`OW-DATA-ACTOR` п. 1; D-027/D-028): `{ max, value, temporary }`. Предел —
 * `FATE_MAX_LIMIT` из `fate.mjs` (D-027); каждое разовое очко — разовое, `burnable: false`
 * (иначе `assertFate` движка бросит при расчёте).
 * @rule OW-DATA-ACTOR
 * @returns {SchemaField}
 */
export const fateField = () => new SchemaField({
  max: intField(0, { min: 0, max: FATE_MAX_LIMIT }),
  value: intField(0, { min: 0, max: FATE_MAX_LIMIT }),
  temporary: new ArrayField(new SchemaField({
    source: new StringField({ required: true, blank: false }),
    expires: new StringField({ required: true, choices: ["scene", "session"] }),
    burnable: new BooleanField({ required: true, initial: false }), // D-027: разовые очки не сгорают
  })),
});

