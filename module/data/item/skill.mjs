import { ONLY_WAR } from "../../config.mjs";
import { skillRankModifier } from "../../helpers/rules.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  NumberField,
  SetField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `skill`.
 */
export default class SkillData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Skill"];

  static defineSchema() {
    return {
      ...baseItemSchema(),
      key: new StringField({ required: true, blank: false, initial: "awareness" }),
      characteristic: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.CHARACTERISTICS,
        initial: "per"
      }),
      aptitude1: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.APTITUDES,
        initial: "per"
      }),
      aptitude2: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.APTITUDES,
        initial: "fieldcraft"
      }),
      isSpecialist: new BooleanField({ required: true, initial: false }),
      specialization: new StringField({ required: true, blank: true, initial: "" }),
      rank: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 4, initial: 1 }),
      freeRanks: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 4, initial: 0 }),
      bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
      descriptors: new SetField(
        new StringField({ required: true, blank: false, choices: ONLY_WAR.SKILL_DESCRIPTORS })
      ),
      grantedFree: new BooleanField({ required: true, initial: false }),
      xpPaid: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null })
    };
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();
    this.rankModifier = skillRankModifier(this.rank);
    this.totalModifier = this.rankModifier + this.bonus;
  }
}
