const { HTMLField } = foundry.data.fields;

/**
 * Персонаж игрока. Фаза 0: только текстовые поля.
 * Характеристики, умения, раны и т. д. добавляются в фазе 1 по `.agents/DATA_MODEL.md`
 * и проверенным карточкам `rules-spec/`.
 * @internal каркас схемы, механики не содержит
 */
export class CharacterData extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["OW.Actor.Character"];

  /** @internal */
  static defineSchema() {
    return {
      biography: new HTMLField({ required: true, blank: true }),
      notes: new HTMLField({ required: true, blank: true })
    };
  }
}
