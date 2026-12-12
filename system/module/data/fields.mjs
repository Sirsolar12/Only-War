/**
 * Фабрики полей схем моделей среза Foundry (OW-UI-ATTACK-SLICE п. 1, D-144; `DATA_MODEL.md` §3).
 * Числовые поля — всегда `NumberField({ required: true, nullable: false, integer: true, initial })`
 * (`FOUNDRY_V14_PITFALLS.md` §4).
 * @rule OW-UI-ATTACK-SLICE
 */
const { NumberField, SchemaField } = foundry.data.fields;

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
