/**
 * Персонаж игрока Foundry (`OW-DATA-ACTOR` п. 3): опыт, склонности, судьба, безумие, развращённость
 * (только хранение — правила безумия/развращённости фаза 10). Поля `BaseActorData` + дополнения;
 * срезовых дополнений у `character` не было (D-144).
 * @rule OW-DATA-ACTOR
 * @rule OW-UI-ATTACK-SLICE
 */
import { BaseActorData } from "./base-actor.mjs";
import { fateField, intField } from "../fields.mjs";
import { assertActorSystem } from "../model-checks.mjs";
import { availableFate } from "../fate.mjs";
import { characteristicAdvanceCost, countMatchingAptitudes, skillRankCost, CHARACTERISTIC_APTITUDES } from "../advancement.mjs";
import { SKILLS } from "../skills.mjs";

const { SchemaField, SetField, StringField } = foundry.data.fields;

/**
 * Схема персонажа игрока (п. 3): `experience` [Ц4], `aptitudes` (`SetField`, начальное
 * `["general"]` [Ц3]), `fate` (D-027/D-028, [Ц11]), `insanity`/`corruption` (фаза 10).
 * @rule OW-DATA-ACTOR
 */
export class CharacterData extends BaseActorData {
  static LOCALIZATION_PREFIXES = ["OW.Actor.Character"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      experience: new SchemaField({
        total: intField(0, { min: 0 }),
        spent: intField(0, { min: 0 }),
      }),
      aptitudes: new SetField(new StringField({ required: true, choices: () => CONFIG.OW.aptitudes }), { required: true, initial: ["general"] }),
      fate: fateField(), // D-027/D-028 [Ц11]
      insanity: intField(0, { min: 0 }), // только хранение; правила — фаза 10
      corruption: intField(0, { min: 0 }), // только хранение; правила — фаза 10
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
    assertActorSystem("character", data);
  }

  /**
   * Производные п. 5.6 — только у `character`; `apt = aptitudes ∪ {general}` — универсальная
   * склонность учитывается всегда [Ц3] (п. 3).
   * @rule OW-DATA-ACTOR
   */
  prepareDerivedData() {
    super.prepareDerivedData(); // 5.1–5.5
    const aptList = [...new Set([...(this.aptitudes ?? []), "general"])];
    // advanceCost — Таблица 3-14/3-15 (OW-CHAR-ADVANCE); null после четвёртого уровня
    for (const [k, c] of Object.entries(this.characteristics ?? {})) {
      const pair = CHARACTERISTIC_APTITUDES[k];
      if (pair && Number.isInteger(c?.advance)) {
        c.advanceCost = characteristicAdvanceCost(countMatchingAptitudes(pair, aptList), c.advance);
      }
    }
    // nextCost — Таблица 3-16/3-17 (OW-SKILL-COST); у корня специализированного — null
    const skills = this.skills;
    if (skills && typeof skills === "object") {
      for (const id of Object.keys(skills)) {
        if (!Object.hasOwn(SKILLS, id)) continue; // D-149/R1 (C-085): только собственный ключ реестра
        const def = SKILLS[id];
        const s = skills[id];
        if (!s || typeof s !== "object") continue;
        if (def.specialist === true) {
          s.nextCost = null;
          for (const sp of Object.values(s.specialities ?? {})) {
            if (!sp || typeof sp !== "object") continue;
            sp.nextCost = skillRankCost(countMatchingAptitudes(def.aptitudes, aptList), sp.rank ?? 0);
          }
        } else {
          s.nextCost = skillRankCost(countMatchingAptitudes(def.aptitudes, aptList), s.rank ?? 0);
        }
      }
    }
    const fate = this.fate;
    if (fate && typeof fate === "object") fate.available = availableFate(fate); // [Ц11]
    const exp = this.experience;
    if (exp && typeof exp === "object" && Number.isInteger(exp.total) && Number.isInteger(exp.spent)) {
      exp.available = exp.total - exp.spent; // может быть отрицательным — лист показывает как есть
    }
  }
}
