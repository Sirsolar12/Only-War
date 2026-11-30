import { ONLY_WAR } from "../config.mjs";

const {
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * Reusable single characteristic schema (`ws` .. `fel`).
 */
export function characteristicField(initialBase = 25) {
  return new SchemaField({
    base: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: initialBase }),
    advance: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 4, initial: 0 }),
    modifier: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
    damage: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
    unnatural: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
  });
}

/**
 * Full 9-characteristic block (`ws`, `bs`, `s`, `t`, `ag`, `int`, `per`, `wp`, `fel`).
 */
export function characteristicsSchema(initialBase = 25) {
  const fields = {};
  for (const key of ONLY_WAR.CHARACTERISTIC_KEYS) {
    fields[key] = characteristicField(initialBase);
  }
  return new SchemaField(fields);
}

/**
 * Flat numeric modifier block per characteristic (used by Regiment & RegimentOption).
 */
export function characteristicModifiersSchema() {
  const fields = {};
  for (const key of ONLY_WAR.CHARACTERISTIC_KEYS) {
    fields[key] = new NumberField({ required: true, nullable: false, integer: true, initial: 0 });
  }
  return new SchemaField(fields);
}

/**
 * Standard resource schema `{ value, max }` (plus optional `critical`).
 */
export function resourceField({ initialValue = 10, initialMax = 10, minMax = 0, withCritical = false } = {}) {
  const fields = {
    value: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: initialValue }),
    max: new NumberField({ required: true, nullable: false, integer: true, min: minMax, initial: initialMax })
  };
  if (withCritical) {
    fields.critical = new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 });
  }
  return new SchemaField(fields);
}

/**
 * 6-location integer map (`head`, `rightArm`, `leftArm`, `body`, `rightLeg`, `leftLeg`).
 */
export function hitLocationsSchema(initial = 0) {
  const fields = {};
  for (const loc of ONLY_WAR.HIT_LOCATION_KEYS) {
    fields[loc] = new NumberField({ required: true, nullable: false, integer: true, min: 0, initial });
  }
  return new SchemaField(fields);
}

/**
 * Source book & page reference schema.
 */
export function sourceSchema() {
  return new SchemaField({
    book: new StringField({
      required: true,
      blank: false,
      choices: ONLY_WAR.SOURCE_BOOKS,
      initial: "core"
    }),
    page: new StringField({ required: true, blank: true, initial: "" })
  });
}
