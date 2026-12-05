const { HTMLField } = foundry.data.fields;

/**
 * NPC. Фаза 0: только текстовые поля.
 * @internal каркас схемы, механики не содержит
 */
export class NpcData extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["OW.Actor.Npc"];

  /** @internal */
  static defineSchema() {
    return {
      description: new HTMLField({ required: true, blank: true }),
      notes: new HTMLField({ required: true, blank: true })
    };
  }
}
