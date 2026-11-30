import { ONLY_WAR } from "../../config.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  ArrayField,
  BooleanField,
  NumberField,
  SchemaField,
  SetField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `specialty`.
 * Covers Core Guardsman Specialties, Support Specialists, Advanced Specialties (Hammer/Shield),
 * Hybrid Specialties (Brothers in Arms), and Aeronautica Imperialis Specialties.
 */
export default class SpecialtyData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Specialty"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      tier: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.SPECIALTY_TIERS,
        initial: "core"
      }),
      transitionCost: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      startingXpBudget: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 600 }),
      prerequisites: new StringField({ required: true, blank: true, initial: "" }),
      characteristicBonus: new SchemaField({
        key: new StringField({ required: true, blank: true, initial: "" }),
        amount: new NumberField({ required: true, nullable: false, integer: true, initial: 5 }),
        choices: new ArrayField(new StringField({ required: true, blank: false }))
      }),
      aptitudes: new SetField(
        new StringField({ required: true, blank: false, choices: ONLY_WAR.APTITUDES })
      ),
      woundsBase: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 10 }),
      hasComrade: new BooleanField({ required: true, initial: true }),
      comradeType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.COMRADE_TYPES,
        initial: "guardsman"
      }),
      startingSkills: new ArrayField(new StringField({ required: true, blank: false })),
      startingTalents: new ArrayField(new StringField({ required: true, blank: false })),
      startingTraits: new ArrayField(new StringField({ required: true, blank: false })),
      startingGear: new ArrayField(new StringField({ required: true, blank: false })),
      startingOrders: new ArrayField(new StringField({ required: true, blank: false })),
      choiceGroups: new ArrayField(
        new SchemaField({
          label: new StringField({ required: true, blank: false, initial: "" }),
          count: new NumberField({ required: true, nullable: false, integer: true, min: 1, initial: 1 }),
          options: new ArrayField(new StringField({ required: true, blank: false }))
        })
      )
    };
  }
}
