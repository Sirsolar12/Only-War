import { CHARACTERISTICS, STORED_APTITUDES } from "../config.mjs";

const { SchemaField, NumberField, HTMLField, BooleanField } = foundry.data.fields;

/**
 * Data shared by every Actor sub-type («Характеристики», Only War Core Rulebook, гл. III).
 *
 * A TypeDataModel is what lives at `actor.system`. Document data preparation runs in this order:
 *   1. system.prepareBaseData()      - set up values that Active Effects may modify
 *   2. actor.prepareBaseData()
 *   3. actor.prepareEmbeddedDocuments()   - Active Effects are applied here
 *   4. system.prepareDerivedData()   - compute values from the final source data (below)
 *   5. actor.prepareDerivedData()
 * Anything assigned in the prepare* methods is NOT persisted, only fields returned by defineSchema() are.
 */
export default class BaseActorData extends foundry.abstract.TypeDataModel {

  /**
   * Field labels and hints are auto-localized from lang/ru.json using these prefixes:
   * `ONLY_WAR.Actor.base.FIELDS.<field path>.label` (and `.hint`).
   */
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Actor.base"];

  /** @override */
  static defineSchema() {
    const requiredInteger = { required: true, nullable: false, integer: true };

    // One {value} schema per characteristic, 1–100 (табл. «Генерация Характеристик»: 2к10+20).
    const characteristics = Object.fromEntries(Object.keys(CHARACTERISTICS).map(key => [key, new SchemaField({
      value: new NumberField({ ...requiredInteger, initial: 20, min: 1, max: 100 })
    })]));

    // One boolean per stored aptitude («Склонности»); `universal` is implicit and never stored.
    const aptitudes = Object.fromEntries(STORED_APTITUDES.map(key => [key, new BooleanField({ initial: false })]));

    return {
      characteristics,
      wounds: new SchemaField({
        value: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
        max: new NumberField({ ...requiredInteger, initial: 10, min: 0 })
      }),
      fatigue: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      fate: new SchemaField({
        value: new NumberField({ ...requiredInteger, initial: 1, min: 0 }),
        max: new NumberField({ ...requiredInteger, initial: 1, min: 0 })
      }),
      insanity: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      corruption: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
      xp: new SchemaField({
        unspent: new NumberField({ ...requiredInteger, initial: 0, min: 0 }),
        spent: new NumberField({ ...requiredInteger, initial: 0, min: 0 })
      }),
      aptitudes,
      biography: new HTMLField()
    };
  }

  /** @override */
  prepareDerivedData() {
    // Bonus = number of full tens («Бонус Характеристики»).
    for ( const [key, characteristic] of Object.entries(this.characteristics) ) {
      characteristic.bonus = Math.floor(characteristic.value / 10);
      characteristic.label = CHARACTERISTICS[key].label;
      characteristic.abbr = CHARACTERISTICS[key].abbr;
    }

    // Movement in structured time, table 1-4: half = Ag bonus, full = ×2, charge = ×3, run = ×6.
    const agBonus = this.characteristics.ag.bonus;
    this.movement = {
      half: agBonus === 0 ? 0.5 : agBonus,
      full: agBonus === 0 ? 1 : agBonus * 2,
      charge: agBonus === 0 ? 2 : agBonus * 3,
      run: agBonus === 0 ? 3 : agBonus * 6
    };

    // Display helpers (never persisted).
    const ratio = this.wounds.max > 0 ? this.wounds.value / this.wounds.max : 0;
    this.wounds.pct = Math.min(100, Math.max(0, Math.round(ratio * 100)));
    this.fatiguePenalty = this.fatigue > 0 ? -10 : 0;
    this.unconsciousThreshold = this.characteristics.t.bonus;
  }

  /**
   * Aptitude test: does the character possess it? `universal` is always true.
   * @param {string} key   One of APTITUDES
   * @returns {boolean}
   */
  hasAptitude(key) {
    if ( key === "universal" ) return true;
    return !!this.aptitudes[key];
  }

  /**
   * How many of an item's two aptitudes the character has (0–2) — drives XP prices in tables 3-14/3-16/3-18.
   * @param {...string} keys
   * @returns {number}
   */
  countAptitudes(...keys) {
    return keys.filter(key => key && this.hasAptitude(key)).length;
  }

  /**
   * Data exposed to dice formulas as `@paths`, e.g. `@characteristics.ws.bonus` and the flat aliases
   * `@ws.value` / `@ws.bonus`. Return a copy: formulas, Active Effects and callers must never mutate
   * the live model.
   * @returns {object}
   */
  getRollData() {
    const data = {
      characteristics: {},
      movement: { ...this.movement },
      wounds: { ...this.wounds },
      fatigue: this.fatigue,
      fate: { ...this.fate },
      insanity: this.insanity,
      corruption: this.corruption
    };
    for ( const [key, characteristic] of Object.entries(this.characteristics) ) {
      const snapshot = { value: characteristic.value, bonus: characteristic.bonus };
      data.characteristics[key] = snapshot;
      data[key] = snapshot;
    }
    return data;
  }
}
