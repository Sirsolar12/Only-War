import { ONLY_WAR } from "../../config.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `injury`.
 * Covers Critical Injuries, Mental Disorders, Malignancies, and Chaos/Warp Mutations.
 */
export default class InjuryData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Injury"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      injuryType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.INJURY_TYPES,
        initial: "criticalInjury"
      }),
      severity: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.INJURY_SEVERITIES,
        initial: "minor"
      }),
      location: new StringField({
        required: true,
        blank: false,
        choices: {
          general: "ONLY_WAR.HitLocation.general",
          head: "ONLY_WAR.HitLocation.head",
          rightArm: "ONLY_WAR.HitLocation.rightArm",
          leftArm: "ONLY_WAR.HitLocation.leftArm",
          body: "ONLY_WAR.HitLocation.body",
          rightLeg: "ONLY_WAR.HitLocation.rightLeg",
          leftLeg: "ONLY_WAR.HitLocation.leftLeg"
        },
        initial: "general"
      }),
      damageType: new StringField({ required: true, blank: true, initial: "" }),
      durationText: new StringField({ required: true, blank: true, initial: "" }),
      disablesLimb: new BooleanField({ required: true, initial: false }),
      seversLimb: new BooleanField({ required: true, initial: false }),
      healed: new BooleanField({ required: true, initial: false }),
      permanent: new BooleanField({ required: true, initial: false })
    };
  }
}
