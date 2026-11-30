import { ONLY_WAR } from "../../config.mjs";
import { PhysicalItemData, physicalItemSchema } from "./base-item.mjs";

const {
  NumberField,
  SchemaField,
  SetField,
  StringField,
  TypedObjectField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `ammunition`.
 * Covers standard clips/charges, exotic rounds (Hot-Shot, Man-Stopper, Kraken, etc.), tank shells, and lance tips.
 */
export default class AmmunitionData extends PhysicalItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Physical", "ONLY_WAR.Item.Ammunition"];

  static defineSchema() {
    return {
      ...physicalItemSchema(),
      ammoType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.AMMO_TYPES,
        initial: "standard"
      }),
      weaponGroups: new SetField(
        new StringField({ required: true, blank: false, choices: ONLY_WAR.WEAPON_GROUPS })
      ),
      weaponClasses: new SetField(
        new StringField({ required: true, blank: false, choices: ONLY_WAR.WEAPON_CLASSES })
      ),
      modifiers: new SchemaField({
        damageDelta: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        damageType: new StringField({ required: true, blank: true, initial: "" }),
        penDelta: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        rangeMultiplier: new NumberField({ required: true, nullable: false, min: 0.1, initial: 1 }),
        addQualities: new TypedObjectField(
          new SchemaField({
            value: new NumberField({ required: false, nullable: true, integer: true, initial: null })
          })
        ),
        removeQualities: new SetField(
          new StringField({ required: true, blank: false, choices: ONLY_WAR.WEAPON_QUALITIES })
        )
      })
    };
  }
}
