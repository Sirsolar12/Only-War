import BaseItemData from "./item-base.mjs";
import { WEAPON_CLASSES } from "../config.mjs";

const { StringField, NumberField, SchemaField } = foundry.data.fields;

/**
 * A weapon profile (гл. VI «Арсенал»). Ranged weapons roll damage like `1d10+3`; melee damage
 * includes the Strength bonus (`1d10+SB`) — write the formula with `@s.bonus`, e.g. `1d10+@s.bonus`.
 * Penetration (ПБ) subtracts from armor points; ranges are in metres.
 */
export default class WeaponData extends BaseItemData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Item.weapon"];

  /** @override */
  static defineSchema() {
    const requiredInteger = { required: true, nullable: false, integer: true };
    return Object.assign(super.defineSchema(), {
      weaponClass: new StringField({ required: true, blank: false, initial: "ranged", choices: WEAPON_CLASSES }),
      damage: new StringField({ required: true, blank: true, initial: "" }),
      penetration: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      range: new StringField({ required: true, blank: true, initial: "" }),
      rof: new SchemaField({
        single: new NumberField({ ...requiredInteger, initial: 1, min: 0 }),
        semi: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
        auto: new NumberField({ ...requiredInteger, initial: 0, min: 0 })
      }),
      clip: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      reload: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      weight: new NumberField({ required: true, nullable: false, initial: 0, min: 0 }),
      availability: new StringField({ required: true, blank: true, initial: "" }),
      special: new StringField({ required: true, blank: true, initial: "" })
    });
  }
}
