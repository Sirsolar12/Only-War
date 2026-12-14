/**
 * Боеприпасы Foundry (`OW-DATA-ITEM` п. 5): миксин `physical`, описание, `rules` и `catalogId` —
 * ссылка на каталог особых боеприпасов карточки `OW-COMBAT-AMMO-SPECIAL` (Таблица 6-15 [Ц7] и
 * профили Mk XVI). Совместимость с оружием и зарядка — фаза 4 (`canLoad`/`loadSpecialAmmo` уже
 * есть); в фазе 1 — только хранение.
 * @rule OW-DATA-ITEM
 */
import { BaseItemData } from "./base-item.mjs";
import { physicalFields } from "./physical.mjs";
import { rulesField } from "../rules.mjs";
import { assertItemSystem } from "../model-checks.mjs";
import { AMMO_CATALOG } from "../ammo-special.mjs";

const { StringField } = foundry.data.fields;

/**
 * Схема боеприпасов: `physical` + `description` + `rules` + `catalogId` (п. 5). `null` — обычные
 * боеприпасы; код, читающий `catalogId`, обходит каталог при `null` (`ammoById(null)` бросает
 * `RangeError`).
 * @rule OW-DATA-ITEM
 */
export class AmmoData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["OW.Item.Ammo"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      ...physicalFields(),
      catalogId: new StringField({ required: true, nullable: true, initial: null, choices: Object.keys(AMMO_CATALOG) }),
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
    assertItemSystem("ammo", data);
  }
}
