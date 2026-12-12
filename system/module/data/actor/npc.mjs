/**
 * NPC Foundry (`OW-DATA-ACTOR` п. 4): поля `BaseActorData` + `named` (как в срезе, D-035) и
 * `armour` — ОБ по зонам числами, как в статблоке (D-147). Псевдодоспех статблока для движка
 * строит `OnlyWarActor#armourPieces()` (п. 5.7); коррозия статблока в фазе 1 не хранится (⚙️ A16).
 * Поле `named` — срез (`OW-UI-ATTACK-SLICE` п. 1.1, D-035).
 * @rule OW-DATA-ACTOR
 * @rule OW-UI-ATTACK-SLICE
 */
import { BaseActorData } from "./base-actor.mjs";
import { zoneIntsField } from "../fields.mjs";
import { assertActorSystem } from "../model-checks.mjs";

const { BooleanField } = foundry.data.fields;

/**
 * Схема NPC (п. 4): `named` — только у `npc` (D-035); `armour` — `zoneIntsField()`.
 * @rule OW-DATA-ACTOR
 */
export class NpcData extends BaseActorData {
  static LOCALIZATION_PREFIXES = ["OW.Actor.Npc"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      named: new BooleanField({ required: true, initial: false }), // D-035
      armour: zoneIntsField(), // ОБ по зонам числами (D-147)
    };
  }

  /**
   * Инварианты актёра — `assertActorSystem` (п. 6); путь создания.
   * @rule OW-DATA-ACTOR
   * @param {object} data источник
   * @throws {RangeError} нарушен инвариант
   */
  static validateJoint(data) {
    super.validateJoint(data);
    assertActorSystem("npc", data);
  }
}
