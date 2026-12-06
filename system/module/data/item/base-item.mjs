const { HTMLField } = foundry.data.fields;

/**
 * Общая основа предметов. Фаза 0: только описание.
 * Поля оружия, брони и т. д. — фаза 1 (`.agents/DATA_MODEL.md`).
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

/** @internal */ export class WeaponData extends BaseItemData {}
/** @internal */ export class ArmourData extends BaseItemData {}
/** @internal */ export class GearData extends BaseItemData {}
/** @internal */ export class TalentData extends BaseItemData {}
/** @internal */ export class TraitData extends BaseItemData {}
