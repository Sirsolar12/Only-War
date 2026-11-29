import BaseItemData from "./item-base.mjs";
import { SKILLS } from "../config.mjs";

const { StringField, NumberField } = foundry.data.fields;

/**
 * A skill possessed by an Actor (табл. 3-17 and «Ранги умений», табл. 4-1).
 *
 * The canonical definition (characteristic, aptitudes, specialized flag) lives in `CONFIG.ONLY_WAR.skills`
 * keyed by `key`; this model only stores what varies per Actor copy: the rank and the chosen specialization.
 * The same skill can appear several times on one Actor, once per specialization.
 */
export default class SkillData extends BaseItemData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Item.skill"];

  /** @override */
  static defineSchema() {
    return Object.assign(super.defineSchema(), {
      key: new StringField({
        required: true,
        blank: false,
        initial: "athletics",
        choices: Object.keys(SKILLS)
      }),
      // 0 = untrained (−20; specialized skills unusable) … 4 = Veteran (+30). See SKILL_RANKS.
      rank: new NumberField({ required: true, nullable: false, integer: true, initial: 1, min: 0, max: 4 }),
      specialization: new StringField({ required: true, blank: true, initial: "" })
    });
  }

  /** The static definition of this skill from CONFIG.ONLY_WAR.skills. */
  get skillDef() {
    return SKILLS[this.key];
  }

  /** Test bonus granted by the current rank (табл. 4-1): −20 / 0 / +10 / +20 / +30. */
  get rankBonus() {
    return [-20, 0, 10, 20, 30][this.rank] ?? 0;
  }

  /** Untrained characters take −20; the penalty is replaced (not stacked) by rank bonuses ≥ 0. */
  get testBonus() {
    return this.rank === 0 ? -20 : this.rankBonus;
  }

  /** @override */
  prepareDerivedData() {
    const def = this.skillDef;
    if ( !def ) return;
    this.characteristic = def.characteristic;
    this.aptitude = def.aptitude;
    this.specialized = !!def.specialized;
  }
}
