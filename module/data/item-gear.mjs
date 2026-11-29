import BaseItemData from "./item-base.mjs";

const { NumberField, StringField } = foundry.data.fields;

/** Carryable gear (снаряжение, припасы, безделушки). */
export default class GearData extends BaseItemData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Item.gear"];

  /** @override */
  static defineSchema() {
    const requiredInteger = { required: true, nullable: false, integer: true };
    return Object.assign(super.defineSchema(), {
      quantity: new NumberField({ ...requiredInteger, initial: 1, min: 0 }),
      weight: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      availability: new StringField({ required: true, blank: true, initial: "" })
    });
  }

  /** @override */
  prepareDerivedData() {
    this.totalWeight = this.quantity * this.weight;
  }
}
