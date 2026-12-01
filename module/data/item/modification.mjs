import { ONLY_WAR } from "../../config.mjs";
import { PhysicalItemData, physicalItemSchema } from "./base-item.mjs";

const {
  NumberField,
  SchemaField,
  SetField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `modification`.
 * Covers Weapon Upgrades (max 4), Vehicle Upgrades, Aircraft Upgrades, and Fortification Add-ons.
 */
export default class ModificationData extends PhysicalItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Physical", "ONLY_WAR.Item.Modification"];

  static defineSchema() {
    return {
      ...physicalItemSchema(),
      targetType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.MODIFICATION_TARGETS,
        initial: "weapon"
      }),
      slot: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.MODIFICATION_SLOTS,
        initial: "other"
      }),
      allowedWeaponClasses: new SetField(
        new StringField({ required: true, blank: false, choices: ONLY_WAR.WEAPON_CLASSES })
      ),
      modifiers: new SchemaField({
        hitBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        singleShotBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        damageDelta: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        penDelta: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        rangeDelta: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        clipMultiplier: new NumberField({ required: true, nullable: false, min: 0.1, initial: 1 }),
        armourFront: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        armourSide: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        armourRear: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        manoeuvrability: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        tacticalSpeed: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        // Multiplies tactical and cruising speed (aircraft extra armour ×0.8, ork «Красная краска» ×1.2).
        speedMultiplier: new NumberField({ required: true, nullable: false, min: 0, initial: 1 })
      })
    };
  }
}
