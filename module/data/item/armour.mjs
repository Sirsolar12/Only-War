import { ONLY_WAR } from "../../config.mjs";
import { forceFieldOverloadThreshold } from "../../helpers/rules.mjs";
import { hitLocationsSchema, resourceField } from "../fields.mjs";
import { PhysicalItemData, physicalItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `armour` (Body Armour & Force Fields).
 */
export default class ArmourData extends PhysicalItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Physical", "ONLY_WAR.Item.Armour"];

  static defineSchema() {
    return {
      ...physicalItemSchema(),
      armourType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.ARMOUR_TYPES,
        initial: "flak"
      }),
      locations: hitLocationsSchema(4),
      locationDamage: hitLocationsSchema(0),
      sealed: new BooleanField({ required: true, initial: false }),
      flakBlastBonus: new BooleanField({ required: true, initial: true }),
      maxAgility: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null }),
      // Flat modifier to all Agility-based tests while worn (e.g. void saboteur carapace −10).
      agilityTestPenalty: new NumberField({ required: true, nullable: false, integer: true, max: 0, initial: 0 }),
      powerArmour: new SchemaField({
        sbBonus: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        sizeBonus: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        powered: new BooleanField({ required: true, initial: true }),
        battery: resourceField({ initialValue: 10, initialMax: 10, minMax: 0 })
      }),
      forceField: new SchemaField({
        enabled: new BooleanField({ required: true, initial: false }),
        rating: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 100, initial: 0 }),
        overloadOverride: new NumberField({ required: false, nullable: true, integer: true, min: 1, max: 100, initial: null }),
        overloaded: new BooleanField({ required: true, initial: false })
      })
    };
  }

  /**
   * Best craftsmanship armour weighs half normal weight (Core p. 166).
   */
  get effectiveUnitWeight() {
    const w = Number(this.weight ?? 0);
    return !this.forceField.enabled && this.craftsmanship === "best" ? w / 2 : w;
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();
    if (this.forceField.enabled) {
      this.forceField.overloadThreshold = forceFieldOverloadThreshold(
        this.craftsmanship,
        this.forceField.overloadOverride
      );
    }
  }
}
