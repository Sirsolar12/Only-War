import { ONLY_WAR } from "../../config.mjs";
import { resourceField } from "../fields.mjs";
import { PhysicalItemData, physicalItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `gear`.
 */
export default class GearData extends PhysicalItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Physical", "ONLY_WAR.Item.Gear"];

  static defineSchema() {
    return {
      ...physicalItemSchema(),
      gearCategory: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.GEAR_CATEGORIES,
        initial: "misc"
      }),
      consumable: new SchemaField({
        enabled: new BooleanField({ required: true, initial: false }),
        uses: resourceField({ initialValue: 1, initialMax: 1, minMax: 0 }),
        autoDestroy: new BooleanField({ required: true, initial: false })
      })
    };
  }
}
