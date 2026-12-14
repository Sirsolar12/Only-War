/**
 * Особенность Foundry (`OW-DATA-ITEM` п. 6): категория (`creature`/`regiment`/`vehicle`),
 * значение `X` «(Х)» или `null`, `rules`. Признаки существ в реестре `weaponQualities` не
 * участвуют (п. 2, Q-262 B3); автоматизация особенностей — свои карточки фаз 7–12.
 * @rule OW-DATA-ITEM
 */
import { BaseItemData } from "./base-item.mjs";
import { rulesField } from "../rules.mjs";
import { assertItemSystem } from "../model-checks.mjs";

const { NumberField, StringField } = foundry.data.fields;

/**
 * Схема особенности: `category`, `value` (X особенности «(Х)» или `null`), `rules` (п. 6).
 * @rule OW-DATA-ITEM
 */
export class TraitData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["OW.Item.Trait"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      category: new StringField({ required: true, initial: "creature", choices: ["creature", "regiment", "vehicle"] }),
      value: new NumberField({ required: true, nullable: true, integer: true, initial: null }), // X особенности «(Х)»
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
    assertItemSystem("trait", data);
  }
}
