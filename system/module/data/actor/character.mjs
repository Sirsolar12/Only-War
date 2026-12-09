/**
 * Персонаж игрока среза Foundry (OW-UI-ATTACK-SLICE п. 1.1, D-144): схема `BaseActorData`
 * без дополнений. Поле `named` есть только у `NpcData` (п. 1.1, D-035).
 * @rule OW-UI-ATTACK-SLICE
 * @internal каркас схемы, механики не содержит
 */
import { BaseActorData } from "./base-actor.mjs";

/**
 * Схема персонажа игрока среза — без дополнений к `BaseActorData` (п. 1.1).
 * @internal каркас схемы, механики не содержит
 */
export class CharacterData extends BaseActorData {
  static LOCALIZATION_PREFIXES = ["OW.Actor.Character"];
}
