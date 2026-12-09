/**
 * NPC среза Foundry (OW-UI-ATTACK-SLICE п. 1.1, D-144): схема `BaseActorData` плюс `named` —
 * важный или именной NPC либо NPC с «Печатью Судьбы» (D-035, [Ц4]); нужен настройке
 * `righteousFuryScope = pcAndNamed`. Поле есть только у `NpcData`.
 * @rule OW-UI-ATTACK-SLICE
 * @internal каркас схемы, механики не содержит
 */
import { BaseActorData } from "./base-actor.mjs";

const { BooleanField } = foundry.data.fields;

/**
 * Схема NPC среза: `BaseActorData` плюс `named` (п. 1.1, D-035).
 * @internal каркас схемы, механики не содержит
 */
export class NpcData extends BaseActorData {
  static LOCALIZATION_PREFIXES = ["OW.Actor.Npc"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      named: new BooleanField({ required: true, initial: false }),
    };
  }
}
