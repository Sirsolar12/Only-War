const { HTMLField, StringField } = foundry.data.fields;

/** Data shared by every Item sub-type. */
export default class BaseItemData extends foundry.abstract.TypeDataModel {

  /** @override */
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base"];

  /** @override */
  static defineSchema() {
    return {
      description: new HTMLField(),
      // Optional dice formula for ad-hoc rolls (e.g. grenades). Skill tests are rolled by the
      // document class from the skill definition, not from this field.
      formula: new StringField({ required: true, blank: true, initial: "" })
    };
  }

  /**
   * Data exposed to dice formulas as `@item.*` (see SystemItem#getRollData).
   * @returns {object}
   */
  getRollData() {
    return { ...this };
  }
}
