import BaseItemData from "./item-base.mjs";

const { StringField } = foundry.data.fields;

/**
 * A trait / special quality («Таланты и особенности»: особенности полка, породы, доктрины и пр.).
 * Mechanics text lives in the description; structured effects come later (Active Effects phase).
 */
export default class TraitData extends BaseItemData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Item.trait"];

  /** @override */
  static defineSchema() {
    return Object.assign(super.defineSchema(), {
      source: new StringField({ required: true, blank: true, initial: "" })
    });
  }
}
