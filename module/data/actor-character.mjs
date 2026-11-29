import BaseActorData from "./actor-base.mjs";

const { SchemaField, StringField } = foundry.data.fields;

/**
 * Player character data: a Guardsman or an attached specialist («Шаг 2: Выбор специальности»,
 * Only War Core Rulebook, гл. III). Free-text fields store whatever the table wrote; a structured
 * specialty/regiment compendium link can be added later without breaking this schema.
 */
export default class CharacterData extends BaseActorData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Actor.character"];

  /** @override */
  static defineSchema() {
    return Object.assign(super.defineSchema(), {
      origin: new StringField({ required: true, blank: true, initial: "" }),
      regiment: new StringField({ required: true, blank: true, initial: "" }),
      specialty: new StringField({ required: true, blank: true, initial: "" }),
      rank: new StringField({ required: true, blank: true, initial: "" }),
      /** Товарищ отделения: имя и характер (Табл. 3-19…3-21), заполняется мастером создания. */
      companion: new SchemaField({
        name: new StringField({ required: true, blank: true, initial: "" }),
        personality: new StringField({ required: true, blank: true, initial: "" })
      })
    });
  }
}
