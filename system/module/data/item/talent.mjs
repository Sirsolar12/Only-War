/**
 * Талант Foundry (`OW-DATA-ITEM` п. 6): уровень, склонности (0 или 2 — D-155) [Ц8], требования
 * текстом книги, специализация, складывание, `rules`. Производное `cost` — по Таблице 3-18 только
 * у таланта на актёре `character` (`OW-TALENT-COST`, `OW-DATA-ACTOR` п. 3); при `aptitudes: []`
 * совпадений 0 → `talentCost(0, tier)` → `null` (D-155); машиночитаемые требования — фаза 7.
 * @rule OW-DATA-ITEM
 */
import { BaseItemData } from "./base-item.mjs";
import { intField } from "../fields.mjs";
import { rulesField } from "../rules.mjs";
import { assertItemSystem } from "../model-checks.mjs";
import { countMatchingAptitudes, talentCost } from "../advancement.mjs";

const { ArrayField, BooleanField, StringField } = foundry.data.fields;

/**
 * Схема таланта: `tier`, `aptitudes` (0 или 2 — инвариант п. 8, D-155), `prerequisites`,
 * `specialization`, `stackable`, `rules` (п. 6). `ArrayField` без `dropInvalidElements` —
 * неверная склонность — отказ, а не молчаливое удаление (B-064, Q-265); без `min` — пустой
 * Create Item (initial `[]`) должен создавать талант (D-155, кейс 39).
 * @rule OW-DATA-ITEM
 */
export class TalentData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["OW.Item.Talent"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      tier: intField(1, { min: 1, max: 3 }), // [Ц8]
      aptitudes: new ArrayField(new StringField({ required: true, choices: () => CONFIG.OW.aptitudes }),
        { required: true, initial: [], max: 2 }), // 0 или 2 элемента [Ц8] — инвариант п. 8 (D-155)
      prerequisites: new StringField({ required: true, blank: true, initial: "" }), // текст книги («Ловкость 30») — фаза 7
      specialization: new StringField({ required: true, blank: true, initial: "" }), // «Владение оружием (Лаз)»
      stackable: new BooleanField({ required: true, initial: false }),
      rules: rulesField(), // п. 7
    };
  }

  /**
   * Производное `cost` (только у таланта на актёре `character`):
   * `talentCost(countMatchingAptitudes(aptitudes, apt), tier)`, где `apt` = склонности актёра ∪
   * {`general`} — универсальная склонность учитывается всегда (`OW-TALENT-COST`,
   * `OW-DATA-ACTOR` п. 3). Без актёра или у `npc` — `null`.
   * @rule OW-DATA-ITEM
   */
  prepareDerivedData() {
    const actor = this.parent?.actor ?? null;
    const owned = actor?.type === "character" ? (actor.system?.aptitudes ?? []) : null;
    if (owned === null) {
      this.cost = null;
      return;
    }
    const apt = new Set([...owned, "general"]);
    this.cost = talentCost(countMatchingAptitudes(this.aptitudes, [...apt]), this.tier);
  }

  /**
   * Инварианты предмета — `assertItemSystem` (0 или 2 различных склонностей, п. 8, D-155);
   * путь создания.
   * @rule OW-DATA-ITEM
   * @param {object} data источник
   * @throws {RangeError} нарушен инвариант
   */
  static validateJoint(data) {
    super.validateJoint(data);
    assertItemSystem("talent", data);
  }
}
