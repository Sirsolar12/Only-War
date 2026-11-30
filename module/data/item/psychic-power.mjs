import { ONLY_WAR } from "../../config.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  NumberField,
  SchemaField,
  SetField,
  StringField,
  TypedObjectField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `psychicPower`.
 */
export default class PsychicPowerData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.PsychicPower"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      discipline: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.PSYCHIC_DISCIPLINES,
        initial: "telepathy"
      }),
      subtypes: new SetField(new StringField({ required: true, blank: false })),
      action: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.ACTION_TYPES,
        initial: "half"
      }),
      focusPower: new SchemaField({
        characteristic: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.CHARACTERISTICS,
          initial: "wp"
        }),
        skillKey: new StringField({ required: true, blank: true, initial: "" }),
        difficulty: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.DIFFICULTIES,
          initial: "challenging"
        }),
        opposed: new BooleanField({ required: true, initial: false }),
        opposedCharacteristic: new StringField({ required: true, blank: true, initial: "wp" }),
        opposedSkill: new StringField({ required: true, blank: true, initial: "" })
      }),
      range: new StringField({ required: true, blank: true, initial: "10 * @pr" }),
      sustained: new StringField({
        required: true,
        blank: false,
        choices: {
          no: "ONLY_WAR.Common.no",
          free: "ONLY_WAR.Action.free",
          half: "ONLY_WAR.Action.half",
          full: "ONLY_WAR.Action.full"
        },
        initial: "no"
      }),
      xpCost: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 100 }),
      prerequisites: new StringField({ required: true, blank: true, initial: "" }),
      grantedFree: new BooleanField({ required: true, initial: false }),
      xpPaid: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null }),
      attack: new SchemaField({
        enabled: new BooleanField({ required: true, initial: false }),
        mode: new StringField({
          required: true,
          blank: false,
          choices: { bolt: "Bolt", barrage: "Barrage", storm: "Storm", blast: "Blast", melee: "Melee" },
          initial: "bolt"
        }),
        damageFormula: new StringField({ required: true, blank: true, initial: "1d10" }),
        damagePerPR: new NumberField({ required: true, nullable: false, integer: true, initial: 1 }),
        damageType: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.DAMAGE_TYPES,
          initial: "energy"
        }),
        penetration: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        penPerPR: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        qualities: new TypedObjectField(
          new SchemaField({
            value: new NumberField({ required: false, nullable: true, integer: true, initial: null })
          })
        )
      })
    };
  }
}
