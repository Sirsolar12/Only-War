/**
 * Общая основа предметов. Конкретные модели — в собственных файлах `item/weapon.mjs`,
 * `item/armour.mjs`, `item/gear.mjs`, `item/ammo.mjs`, `item/talent.mjs`, `item/trait.mjs`
 * (`OW-DATA-ITEM` пп. 1–6; `OW-UI-ATTACK-SLICE` п. 1.2–1.3, D-144).
 * @rule OW-DATA-ITEM
 * @internal каркас схемы, механики не содержит
 */
const { HTMLField } = foundry.data.fields;

/**
 * Общая основа предметов: описание. Инварианты конкретного типа проверяет `assertItemSystem`
 * из `validateJoint` модели (`OW-DATA-ITEM` п. 8); здесь — только цепочка `super.validateJoint`
 * (в v14 у базового `DataModel` она есть; в оффлайн-моках может отсутствовать).
 * @internal
 */
export class BaseItemData extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["OW.Item.Base"];

  /** @internal */
  static defineSchema() {
    return {
      description: new HTMLField({ required: true, blank: true })
    };
  }

  /**
   * Базовая цепочка проверки совместности; в моках `TypeDataModel` без `validateJoint` — пропуск.
   * @internal
   * @param {object} data источник
   */
  static validateJoint(data) {
    super.validateJoint?.(data);
  }
}
