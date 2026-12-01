import { ONLY_WAR } from "../../config.mjs";
import {
  computeCharacteristic,
  computeNarrativeMovement,
  computeTacticalMovement,
  forceFieldOverloadThreshold
} from "../../helpers/rules.mjs";
import { characteristicsSchema, resourceField } from "../fields.mjs";

const {
  ArrayField,
  DocumentIdField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * Shared TypeDataModel base class for living/creature Actors (`character` and `npc`).
 */
export default class CreatureActorData extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      characteristics: characteristicsSchema(25),
      wounds: resourceField({ initialValue: 10, initialMax: 10, minMax: 1, withCritical: true }),
      fatigue: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),
      size: new NumberField({ required: true, nullable: false, integer: true, min: 1, max: 10, initial: 4 }),
      movement: new SchemaField({
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),
      psy: new SchemaField({
        rating: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        class: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.PSYKER_CLASSES,
          initial: "bound"
        }),
        sustained: new ArrayField(new DocumentIdField({ required: true, nullable: false }))
      }),
      initiative: new SchemaField({
        characteristic: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.CHARACTERISTICS,
          initial: "ag"
        }),
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      })
    };
  }

  /**
   * Collect passive trait ratings from embedded `trait` items on this Actor.
   */
  _collectTraitEffects() {
    const summary = {
      unnatural: Object.fromEntries(ONLY_WAR.CHARACTERISTIC_KEYS.map(k => [k, 0])),
      naturalArmour: 0,
      machineArmour: 0,
      daemonicBonus: 0,
      sizeOverride: null,
      isQuadruped: false,
      isAutoStabilized: false,
      fearRating: 0
    };

    const items = this.parent?.items ?? [];
    for (const item of items) {
      if (item.type !== "trait") continue;
      const slug = item.system?.slug ?? "";
      const rating = Math.max(0, Math.trunc(Number(item.system?.rating ?? 0)));
      const targetChar = item.system?.targetCharacteristic ?? "";

      if (slug === "unnatural-characteristic" && targetChar in summary.unnatural) {
        summary.unnatural[targetChar] += rating;
      } else if (slug.startsWith("unnatural-")) {
        const key = slug.slice("unnatural-".length);
        if (key in summary.unnatural) summary.unnatural[key] += rating;
      } else if (slug === "natural-armour") {
        summary.naturalArmour = Math.max(summary.naturalArmour, rating);
      } else if (slug === "machine") {
        summary.machineArmour = Math.max(summary.machineArmour, rating);
      } else if (slug === "daemonic") {
        summary.daemonicBonus = Math.max(summary.daemonicBonus, rating);
      } else if (slug === "size" && rating >= 1 && rating <= 10) {
        summary.sizeOverride = rating;
      } else if (slug === "quadruped") {
        summary.isQuadruped = true;
      } else if (slug === "auto-stabilized") {
        summary.isAutoStabilized = true;
      } else if (slug === "fear") {
        summary.fearRating = Math.max(summary.fearRating, rating);
      }
    }

    return summary;
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();

    const traitSummary = this._collectTraitEffects();
    this.traitsSummary = traitSummary;

    if (traitSummary.sizeOverride !== null) {
      this.size = traitSummary.sizeOverride;
    }

    // 1. Characteristics (preliminary pass + Power Armour SB bonus + Agility cap check)
    let powerArmourSbBonus = 0;
    let powerArmourSizeBonus = 0;
    let maxAgilityCap = null;
    const items = this.parent?.items ?? [];

    for (const item of items) {
      if (item.type !== "armour" || !item.system?.equipped) continue;
      const sys = item.system;
      if (sys.maxAgility !== null && sys.maxAgility !== undefined) {
        maxAgilityCap = maxAgilityCap === null ? sys.maxAgility : Math.min(maxAgilityCap, sys.maxAgility);
      }
      if (sys.armourType === "power" && sys.powerArmour?.powered) {
        powerArmourSbBonus = Math.max(powerArmourSbBonus, Number(sys.powerArmour.sbBonus ?? 0));
        powerArmourSizeBonus = Math.max(powerArmourSizeBonus, Number(sys.powerArmour.sizeBonus ?? 0));
      }
    }

    if (powerArmourSizeBonus > 0) {
      this.size = Math.min(10, this.size + powerArmourSizeBonus);
    }

    for (const key of ONLY_WAR.CHARACTERISTIC_KEYS) {
      const charData = this.characteristics[key];
      const computed = computeCharacteristic(charData, traitSummary.unnatural[key]);
      if (key === "ag" && maxAgilityCap !== null && computed.total > maxAgilityCap) {
        computed.total = maxAgilityCap;
        computed.baseBonus = Math.floor(computed.total / 10);
        computed.bonus = computed.baseBonus + computed.unnatural;
      }
      if (key === "s" && powerArmourSbBonus > 0) {
        computed.bonus += powerArmourSbBonus;
      }
      if (key === "t" && traitSummary.daemonicBonus > 0) {
        computed.bonus += traitSummary.daemonicBonus;
      }
      Object.assign(charData, computed);
    }

    // 2. Wounds & Fatigue
    this.wounds.value = Math.max(0, Math.min(this.wounds.max, this.wounds.value));
    this.wounds.taken = Math.max(0, this.wounds.max - this.wounds.value);
    this.wounds.heavilyDamaged = this.wounds.taken > (2 * this.characteristics.t.bonus);

    this.fatigue.max = Math.max(0, this.characteristics.t.bonus + this.fatigue.bonus);
    this.fatigue.isFatigued = this.fatigue.value >= 1;
    this.fatigue.isUnconscious = this.fatigue.value > this.fatigue.max;
    this.fatigue.testPenalty = this.fatigue.isFatigued ? -10 : 0;

    // 3. Size & Initiative
    const sizeMeta = ONLY_WAR.SIZES[this.size] ?? ONLY_WAR.SIZES[4];
    this.sizeModifiers = {
      hit: sizeMeta.hitModifier,
      stealth: sizeMeta.stealthModifier,
      movementDelta: sizeMeta.movementDelta
    };

    const initChar = this.characteristics[this.initiative.characteristic] ?? this.characteristics.ag;
    this.initiative.totalBonus = initChar.bonus + this.initiative.bonus;

    // 4. Psykana effective rating (Core p. 14: 1 sustained power is free; 2+ sustained reduces PR by sustainedCount)
    const sustainedCount = Array.isArray(this.psy.sustained) ? this.psy.sustained.length : 0;
    this.psy.effectiveRating = this.psy.rating > 0
      ? (sustainedCount >= 2 ? Math.max(1, this.psy.rating - sustainedCount) : this.psy.rating)
      : 0;
    this.psy.maxPushBonus = this.psy.class === "bound" ? 3 : (this.psy.class === "unbound" ? 5 : 4);

    // 5. Location Armour & Force Field aggregation
    this._prepareArmourAndFields(traitSummary);

    // 6. Tactical & Narrative Movement (subclasses like CharacterData may recompute if overloaded)
    this._prepareMovement(false);
  }

  /**
   * Compute per-location Armour Points, Toughness Bonus, and active Force Field.
   */
  _prepareArmourAndFields(traitSummary) {
    const armour = {};
    const tb = this.characteristics.t.bonus;

    // Collect cybernetic location Toughness bonuses (installed bionics)
    const bionicTb = Object.fromEntries(ONLY_WAR.HIT_LOCATION_KEYS.map(k => [k, 0]));
    let activeField = null;

    for (const item of this.parent?.items ?? []) {
      if (item.type === "cybernetic" && item.system?.installed) {
        const loc = item.system.location;
        if (loc in bionicTb) {
          bionicTb[loc] += Number(item.system.locationToughnessBonus ?? 0);
        }
      } else if (item.type === "armour" && item.system?.equipped && item.system.forceField?.enabled) {
        const ff = item.system.forceField;
        const threshold = forceFieldOverloadThreshold(item.system.craftsmanship, ff.overloadOverride);
        if (!activeField || ff.rating > activeField.rating) {
          activeField = {
            itemId: item.id,
            name: item.name,
            rating: ff.rating,
            overloadThreshold: threshold,
            overloaded: Boolean(ff.overloaded)
          };
        }
      }
    }

    for (const loc of ONLY_WAR.HIT_LOCATION_KEYS) {
      let bestWornAp = 0;
      let isPrimitiveArmour = false;
      let flakBlastBonus = false;

      for (const item of this.parent?.items ?? []) {
        if (item.type !== "armour" || !item.system?.equipped || item.system.forceField?.enabled) continue;
        let locAp = Number(item.system.locations?.[loc] ?? 0);
        if (locAp <= 0) continue;
        // Best craftsmanship armour grants +1 AP to all covered locations (Table 6-14 / p. 166)
        if (item.system.craftsmanship === "best") locAp += 1;
        if (locAp > bestWornAp) {
          bestWornAp = locAp;
          isPrimitiveArmour = item.system.armourType === "primitive";
        }
        if (item.system.flakBlastBonus) flakBlastBonus = true;
      }

      const natural = traitSummary.naturalArmour;
      const machine = traitSummary.machineArmour;
      // Machine AP does not stack with worn armour; Natural Armour stacks with worn armour in Only War unless restricted
      const armorPoints = Math.max(bestWornAp + natural, machine);
      const locationTb = tb + bionicTb[loc];

      armour[loc] = {
        worn: bestWornAp,
        natural,
        machine,
        armorPoints,
        toughnessBonus: locationTb,
        totalSoak: armorPoints + locationTb,
        isPrimitive: isPrimitiveArmour,
        flakBlastBonus
      };
    }

    this.armour = armour;
    this.forceField = activeField;
  }

  /**
   * Compute tactical and narrative speeds.
   */
  _prepareMovement(overloaded = false) {
    const tactical = computeTacticalMovement(this.characteristics.ag.bonus, {
      size: this.size,
      bonus: this.movement.bonus,
      isQuadruped: this.traitsSummary?.isQuadruped ?? false,
      overloaded
    });
    Object.assign(this.movement, tactical);
    this.movement.narrative = computeNarrativeMovement(tactical.effectiveAgB);
  }
}
