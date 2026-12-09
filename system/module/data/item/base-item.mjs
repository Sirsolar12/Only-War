const { HTMLField } = foundry.data.fields;

/**
 * Общая основа предметов. `WeaponData` и `ArmourData` вынесены в собственные файлы
 * `weapon.mjs` и `armour.mjs` (OW-UI-ATTACK-SLICE п. 1.2–1.3).
 * @internal каркас схемы, механики не содержит
 */
export class BaseItemData extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["OW.Item.Base"];

  /** @internal */
  static defineSchema() {
    return {
      description: new HTMLField({ required: true, blank: true })
    };
  }
}

/** @internal */ export class GearData extends BaseItemData {}
/** @internal */ export class TalentData extends BaseItemData {}
/** @internal */ export class TraitData extends BaseItemData {}
