import { ONLY_WAR } from "../../config.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `talent`.
 */
export default class TalentData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Talent"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      tier: new NumberField({ required: true, nullable: false, integer: true, min: 1, max: 3, initial: 1 }),
      ruleKey: new StringField({ required: true, blank: true, initial: "" }),
      aptitude1: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.APTITUDES,
        initial: "general"
      }),
      aptitude2: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.APTITUDES,
        initial: "general"
      }),
      prerequisites: new StringField({ required: true, blank: true, initial: "" }),
      prereqData: new ArrayField(
        new SchemaField({
          type: new StringField({ required: true, blank: false, initial: "characteristic" }),
          key: new StringField({ required: true, blank: false, initial: "" }),
          value: new NumberField({ required: false, nullable: true, integer: true, initial: null })
        })
      ),
      isSpecialist: new BooleanField({ required: true, initial: false }),
      specialization: new StringField({ required: true, blank: true, initial: "" }),
      stackable: new BooleanField({ required: true, initial: false }),
      rank: new NumberField({ required: true, nullable: false, integer: true, min: 1, initial: 1 }),
      grantedFree: new BooleanField({ required: true, initial: false }),
      xpPaid: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null })
    };
  }
}
