import { ONLY_WAR } from "../../config.mjs";
import { sourceSchema } from "../fields.mjs";

const {
  ArrayField,
  BooleanField,
  HTMLField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * Shared base schema fields for ALL 14 Item subtypes.
 */
export function baseItemSchema() {
  return {
    slug: new StringField({ required: true, blank: true, initial: "" }),
    source: sourceSchema(),
    description: new HTMLField({ required: true, blank: true, initial: "" }),
    gmNotes: new HTMLField({ required: true, blank: true, gmOnly: true, initial: "" })
  };
}

/**
 * Shared physical wargear schema fields (`weapon`, `ammunition`, `armour`, `gear`, `cybernetic`, `modification`).
 */
export function physicalItemSchema() {
  return {
    ...baseItemSchema(),
    quantity: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 1 }),
    weight: new NumberField({ required: true, nullable: false, min: 0, initial: 0 }),
    availability: new StringField({
      required: true,
      blank: false,
      choices: ONLY_WAR.AVAILABILITIES,
      initial: "common"
    }),
    craftsmanship: new StringField({
      required: true,
      blank: false,
      choices: ONLY_WAR.CRAFTSMANSHIP,
      initial: "common"
    }),
    equipped: new BooleanField({ required: true, initial: false }),
    stowed: new BooleanField({ required: true, initial: false }),
    standardKit: new BooleanField({ required: true, initial: false }),
    kitPointCost: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
    isRelic: new BooleanField({ required: true, initial: false }),
    isTrophy: new BooleanField({ required: true, initial: false }),
    pattern: new SchemaField({
      worldName: new StringField({ required: true, blank: true, initial: "" }),
      merits: new ArrayField(new StringField({ required: true, blank: false })),
      flaws: new ArrayField(new StringField({ required: true, blank: false }))
    })
  };
}

/**
 * Base TypeDataModel for non-physical Items.
 */
export class BaseItemData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return baseItemSchema();
  }
}

/**
 * Base TypeDataModel for physical wargear Items (`totalWeight`, Logistics modifier).
 */
export class PhysicalItemData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return physicalItemSchema();
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();
    const unitWeight = this.effectiveUnitWeight;
    this.totalWeight = Math.round(this.quantity * unitWeight * 100) / 100;
    this.logisticsModifier = ONLY_WAR.AVAILABILITIES[this.availability]?.logisticsModifier ?? 0;
  }

  /**
   * Subclasses (such as Best-craftsmanship Armour) can override unit weight.
   */
  get effectiveUnitWeight() {
    return Number(this.weight ?? 0);
  }
}
