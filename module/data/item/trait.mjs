import { ONLY_WAR } from "../../config.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  NumberField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `trait`.
 * Covers Creature traits (Unnatural Characteristic, Size, Natural Armour, Machine, Daemonic, Fear, etc.)
 * as well as Vehicle and Aircraft traits.
 */
export default class TraitData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Trait"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      category: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.TRAIT_CATEGORIES,
        initial: "creature"
      }),
      hasRating: new BooleanField({ required: true, initial: false }),
      rating: new NumberField({ required: false, nullable: true, integer: true, initial: null }),
      targetCharacteristic: new StringField({ required: true, blank: true, initial: "" }),
      specialization: new StringField({ required: true, blank: true, initial: "" })
    };
  }
}
