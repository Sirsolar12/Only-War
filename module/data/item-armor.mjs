import BaseItemData from "./item-base.mjs";
import { ARMOR_ZONES } from "../config.mjs";

const { StringField, NumberField, SchemaField, BooleanField } = foundry.data.fields;

/**
 * Armor (гл. VI «Арсенал»): `ap` is the armour points of the protected zone (табл. «Очки брони»),
 * subtracted from incoming damage together with the target's Toughness bonus.
 * `zones` are booleans so each one renders as a plain checkbox in the form.
 */
export default class ArmorData extends BaseItemData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Item.armor"];

  /** @override */
  static defineSchema() {
    const requiredInteger = { required: true, nullable: false, integer: true };
    const zones = Object.fromEntries(Object.keys(ARMOR_ZONES).map(key => [key, new BooleanField({ initial: false })]));
    return Object.assign(super.defineSchema(), {
      ap: new NumberField({ ...requiredInteger, initial: 4, min: 0 }),
      zones: new SchemaField(zones),
      weight: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      availability: new StringField({ required: true, blank: true, initial: "" }),
      special: new StringField({ required: true, blank: true, initial: "" })
    });
  }
}
