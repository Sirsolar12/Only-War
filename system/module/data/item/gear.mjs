/**
 * Снаряжение Foundry (`OW-DATA-ITEM` п. 4): миксин `physical`, описание, `rules`. Других полей в
 * фазе 1 нет.
 * @rule OW-DATA-ITEM
 */
import { BaseItemData } from "./base-item.mjs";
import { physicalFields } from "./physical.mjs";
import { rulesField } from "../rules.mjs";
import { assertItemSystem } from "../model-checks.mjs";

/**
 * Схема снаряжения: `physical` + `description` + `rules` (п. 4).
 * @rule OW-DATA-ITEM
 */
export class GearData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["OW.Item.Gear"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      ...physicalFields(),
      rules: rulesField(), // п. 7
    };
  }

  /**
   * Инварианты предмета — `assertItemSystem` (п. 8); путь создания.
   * @rule OW-DATA-ITEM
   * @param {object} data источник
   * @throws {RangeError} нарушен инвариант
   */
  static validateJoint(data) {
    super.validateJoint(data);
    assertItemSystem("gear", data);
  }
}
