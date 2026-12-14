/**
 * Броня Foundry (`OW-DATA-ITEM` п. 3; поля среза `OW-UI-ATTACK-SLICE` п. 1.3, D-144 — без
 * изменений): защита, зоны, тип, слой (D-043), флажок «надета». Добавлено в фазе 1: миксин
 * `physical` (`equipped` — `true`, как в срезе), `corrosion` (D-043, D-049), `erased` (фиксация
 * стирания — Q-261 B3), `rules`. Броня NPC числами по зонам — фаза 1 актёра (D-147).
 * @rule OW-DATA-ITEM
 * @rule OW-UI-ATTACK-SLICE
 */
import { BaseItemData } from "./base-item.mjs";
import { intField, zoneIntsField } from "../fields.mjs";
import { physicalFields } from "./physical.mjs";
import { rulesField } from "../rules.mjs";
import { assertItemSystem } from "../model-checks.mjs";

const { ArrayField, BooleanField, SetField, StringField } = foundry.data.fields;

/**
 * Схема брони: защита, зоны, тип, слой, «надета» (п. 1.3) + `corrosion`, `erased`, `physical`,
 * `rules` (п. 3). `erased` — `SetField`: зоны, стёртые коррозией; инвариант — `erased ⊆ locations`
 * (`assertItemSystem`); `SetField`/`ArrayField` без `dropInvalidElements` — неверный элемент —
 * отказ, а не молчаливое удаление (B-064).
 * @rule OW-DATA-ITEM
 */
export class ArmourData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["OW.Item.Armour"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      ap: intField(0, { min: 0 }),
      locations: new ArrayField(new StringField({ required: true, initial: "body", choices: () => CONFIG.OW.hitLocations }), { required: true, initial: ["body"] }),
      type: new StringField({ required: true, initial: "flak", choices: () => CONFIG.OW.armourTypes }),
      layer: intField(0), // D-043: слой в стеке брони зоны
      ...physicalFields(),
      // как в срезе (п. 3): у брони «надета» по умолчанию — переопределяет `physical` (false)
      equipped: new BooleanField({ required: true, initial: true }),
      corrosion: zoneIntsField(), // накопленная коррозия по зонам (D-043, D-049)
      erased: new SetField(new StringField({ required: true, choices: () => CONFIG.OW.hitLocations }), { required: true, initial: [] }),
      rules: rulesField(), // п. 7
    };
  }

  /**
   * Инварианты предмета — `assertItemSystem` (`erased ⊆ locations`, п. 8); путь создания.
   * @rule OW-DATA-ITEM
   * @param {object} data источник
   * @throws {RangeError} нарушен инвариант
   */
  static validateJoint(data) {
    super.validateJoint(data);
    assertItemSystem("armour", data);
  }
}
