import { ONLY_WAR } from "../../config.mjs";
import { characteristicModifiersSchema } from "../fields.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `regimentOption`.
 * Covers Home Worlds, Commanding Officers, Regiment Types, Training & Equipment Doctrines, and Drawbacks.
 */
export default class RegimentOptionData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.RegimentOption"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      optionType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.REGIMENT_OPTION_TYPES,
        initial: "homeWorld"
      }),
      cost: new NumberField({ required: true, nullable: false, integer: true, initial: 2 }),
      characteristicModifiers: characteristicModifiersSchema(),
      characteristicChoices: new ArrayField(
        new SchemaField({
          amount: new NumberField({ required: true, nullable: false, integer: true, initial: 3 }),
          count: new NumberField({ required: true, nullable: false, integer: true, min: 1, initial: 2 }),
          options: new ArrayField(new StringField({ required: true, blank: false }))
        })
      ),
      aptitude: new StringField({ required: true, blank: true, initial: "" }),
      woundsModifier: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      skills: new ArrayField(new StringField({ required: true, blank: false })),
      talents: new ArrayField(new StringField({ required: true, blank: false })),
      traits: new ArrayField(new StringField({ required: true, blank: false })),
      kitItems: new ArrayField(new StringField({ required: true, blank: false })),
      kitPointsBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      grantsFavouredWeapon: new BooleanField({ required: true, initial: false })
    };
  }
}
