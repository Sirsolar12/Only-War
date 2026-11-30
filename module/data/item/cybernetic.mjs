import { ONLY_WAR } from "../../config.mjs";
import { PhysicalItemData, physicalItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  NumberField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `cybernetic`.
 */
export default class CyberneticData extends PhysicalItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Physical", "ONLY_WAR.Item.Cybernetic"];

  static defineSchema() {
    return {
      ...physicalItemSchema(),
      location: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.CYBERNETIC_LOCATIONS,
        initial: "internal"
      }),
      installed: new BooleanField({ required: true, initial: true }),
      locationToughnessBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      locationArmourBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      allLocationsArmourBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
    };
  }
}
