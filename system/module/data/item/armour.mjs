/**
 * Броня среза Foundry (OW-UI-ATTACK-SLICE п. 1.3, D-144): защита, зоны, тип, слой (D-043),
 * флажок «надета». Класс переезжает из `base-item.mjs`; броня NPC в срезе тоже предметами
 * `armour` (⚙️ A4 — числа `armour.<зона>` появятся в фазе 1).
 * @rule OW-UI-ATTACK-SLICE
 * @internal каркас схемы, механики не содержит
 */
import { BaseItemData } from "./base-item.mjs";
import { intField } from "../fields.mjs";

const { ArrayField, BooleanField, StringField } = foundry.data.fields;

/** Типы брони — то же множество, что в правом модуле `data/armour.mjs` (`resolveArmourHit`). */
const TYPES = ["primitive", "flak", "carapace", "other"];

/**
 * Схема брони среза: защита, зоны, тип, слой, «надета» (п. 1.3).
 * @internal каркас схемы, механики не содержит
 */
export class ArmourData extends BaseItemData {
  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      ap: intField(0, { min: 0 }),
      locations: new ArrayField(new StringField({ required: true, initial: "body", choices: () => CONFIG.OW.hitLocations }), { required: true, initial: ["body"] }),
      type: new StringField({ required: true, initial: "flak", choices: TYPES }),
      layer: intField(0), // D-043: слой в стеке брони зоны
      equipped: new BooleanField({ required: true, initial: true }),
    };
  }
}
