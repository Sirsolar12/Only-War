/**
 * Общая схема актёра среза Foundry (OW-UI-ATTACK-SLICE п. 1.1, D-144): характеристики, раны,
 * усталость, размер, ранги «Уклонения» и «Парирования». От класса наследуются `CharacterData`
 * и `NpcData`. Числовые поля — `NumberField({ required: true, nullable: false, integer: true })`
 * (`FOUNDRY_V14_PITFALLS.md` §4); схема умений временная, только для среза (фаза 1 —
 * `TypedObjectField` из `DATA_MODEL.md` §4.3 с миграцией).
 * @rule OW-UI-ATTACK-SLICE
 * @internal каркас схемы среза, механики не содержит
 */
import { characteristicField, intField, woundsField } from "../fields.mjs";
import { characteristicTotal } from "../advancement.mjs";
import { unnaturalBonus } from "../unnatural.mjs";

const { HTMLField, SchemaField } = foundry.data.fields;

const CHAR_KEYS = ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"];
const rankField = () => new SchemaField({ rank: intField(0, { min: 0, max: 4 }) });

/**
 * Схема актёра среза: характеристики, раны, усталость, размер, ранги умений (п. 1.1).
 * @internal каркас схемы, механики не содержит
 */
export class BaseActorData extends foundry.abstract.TypeDataModel {
  /** @internal */
  static defineSchema() {
    return {
      biography: new HTMLField({ required: true, blank: true }),
      notes: new HTMLField({ required: true, blank: true }),
      characteristics: new SchemaField(Object.fromEntries(CHAR_KEYS.map((k) => [k, characteristicField()]))),
      wounds: woundsField(),
      fatigue: intField(0, { min: 0 }),
      size: intField(4, { min: 1, max: 10 }), // Таблица 5-6, п. 1.1
      skills: new SchemaField({ dodge: rankField(), parry: rankField() }), // ранги 0–4, только срез
    };
  }

  /**
   * Производные значения характеристик (п. 1.1) — не хранятся:
   * `c.total = characteristicTotal(c.base, c.advance, c.modifier)` (`OW-CHAR-ADVANCE`);
   * `c.bonus = unnaturalBonus(max(0, c.total), c.unnatural)` (`OW-CORE-UNNATURAL`).
   * @rule OW-UI-ATTACK-SLICE
   */
  prepareDerivedData() {
    for (const c of Object.values(this.characteristics ?? {})) {
      c.total = characteristicTotal(c.base, c.advance, c.modifier);
      c.bonus = unnaturalBonus(Math.max(0, c.total), c.unnatural);
    }
  }
}
