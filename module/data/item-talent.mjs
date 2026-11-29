import BaseItemData from "./item-base.mjs";
import { APTITUDES } from "../config.mjs";

const { StringField, NumberField } = foundry.data.fields;

/**
 * A talent («Таланты и особенности», гл. V). Talents have a level 1–3 (табл. 3-18), two aptitudes
 * that drive their XP price, requirements, and may be specialized or repeatable (`maxTaken`).
 */
export default class TalentData extends BaseItemData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Item.talent"];

  /** @override */
  static defineSchema() {
    const aptitudeChoices = Object.keys(APTITUDES);
    return Object.assign(super.defineSchema(), {
      level: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1, max: 3 }),
      aptitude1: new StringField({ required: true, blank: false, initial: "universal", choices: aptitudeChoices }),
      aptitude2: new StringField({ required: true, blank: false, initial: "universal", choices: aptitudeChoices }),
      requirements: new StringField({ required: true, blank: true, initial: "" }),
      specialization: new StringField({ required: true, blank: true, initial: "" }),
      maxTaken: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 1 })
    });
  }
}
