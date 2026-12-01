import { ONLY_WAR } from "../../config.mjs";
import {
  computeCharacteristic,
  computeNarrativeMovement,
  computeTacticalMovement,
  forceFieldOverloadThreshold
} from "../../helpers/rules.mjs";
import { computeActorSheetTalentBonuses } from "../../helpers/talent-automation.mjs";
import { characteristicsSchema, resourceField } from "../fields.mjs";

const {
  ArrayField,
  BooleanField,
  DocumentIdField,
  DocumentUUIDField,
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
      }),
      combatState: new SchemaField({
        aim: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.AIM_MODES,
          initial: "none"
        }),
        stance: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.COMBAT_STANCES,
          initial: "none"
        }),
        reactionsUsed: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        bonusReactions: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        grappleState: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.GRAPPLE_STATES,
          initial: "none"
        }),
        grapplePartnerUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
        feintTargetUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
        duelOpponentUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
        duelStance: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.DUEL_STANCES,
          initial: "none"
        }),
        crippledRating: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        firstAidReceived: new BooleanField({ required: true, initial: false }),
        stunRounds: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        coverAp: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        coverPreset: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.COVER_PRESETS,
          initial: "none"
        }),
        actionsUsed: new SchemaField({
          half: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 2, initial: 0 }),
          full: new BooleanField({ required: true, initial: false }),
          free: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
        })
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

    const isFrenzied = Boolean(
      this.parent?.statuses?.has?.("frenzy")
      || [...(this.parent?.effects ?? [])].some(e => !e.disabled && e.flags?.["only-war"]?.talentSlug === "frenzy")
    );
    const prelimTB = Math.floor((this.characteristics.t.base + this.characteristics.t.advance * 5 + this.characteristics.t.modifier) / 10);
    const prelimHeavilyDamaged = Math.max(0, this.wounds.max - this.wounds.value) > (2 * prelimTB);
    const talentSheet = computeActorSheetTalentBonuses(items, {
      isFrenzied,
      isHeavilyDamaged: prelimHeavilyDamaged
    });
    this.talentSheet = talentSheet;

    if (talentSheet.unnaturalStrengthBonus > 0) traitSummary.unnatural.s += talentSheet.unnaturalStrengthBonus;
    if (talentSheet.unnaturalToughnessBonus > 0) traitSummary.unnatural.t += talentSheet.unnaturalToughnessBonus;
    if (talentSheet.fleshIsWeakMachineAp > 0) {
      traitSummary.machineArmour = Math.max(traitSummary.machineArmour, talentSheet.fleshIsWeakMachineAp);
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

    // 2. Wounds (+Sound Constitution) & Fatigue (Tireless ignores -10 while conscious)
    if (talentSheet.soundConstitutionWounds > 0) {
      this.wounds.max += talentSheet.soundConstitutionWounds;
    }
    this.wounds.value = Math.max(0, Math.min(this.wounds.max, this.wounds.value));
    this.wounds.taken = Math.max(0, this.wounds.max - this.wounds.value);
    this.wounds.heavilyDamaged = this.wounds.taken > (2 * this.characteristics.t.bonus);

    this.fatigue.max = Math.max(0, this.characteristics.t.bonus + this.fatigue.bonus);
    this.fatigue.isFatigued = this.fatigue.value >= 1;
    this.fatigue.isUnconscious = this.fatigue.value > this.fatigue.max;
    this.fatigue.testPenalty = (this.fatigue.isFatigued && (!talentSheet.ignoreFatiguePenalty || this.fatigue.isUnconscious))
      ? -10
      : 0;

    // 3. Size & Initiative (Combat Sense / Vigilant Sentry uses PerB if higher)
    const sizeMeta = ONLY_WAR.SIZES[this.size] ?? ONLY_WAR.SIZES[4];
    this.sizeModifiers = {
      hit: sizeMeta.hitModifier,
      stealth: sizeMeta.stealthModifier,
      movementDelta: sizeMeta.movementDelta
    };

    const initChar = this.characteristics[this.initiative.characteristic] ?? this.characteristics.ag;
    const baseInitBonus = (talentSheet.usePerceptionForInit && this.initiative.characteristic === "ag")
      ? Math.max(initChar.bonus, this.characteristics.per.bonus)
      : initChar.bonus;
    this.initiative.totalBonus = baseInitBonus + this.initiative.bonus;

    // 4. Psykana effective rating (Core p. 14 + Mental Rage +1 PR in Frenzy)
    const sustainedCount = Array.isArray(this.psy.sustained) ? this.psy.sustained.length : 0;
    this.psy.effectiveRating = this.psy.rating > 0
      ? (sustainedCount >= 2 ? Math.max(1, this.psy.rating - sustainedCount) : this.psy.rating) + talentSheet.mentalRagePrBonus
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

    // Collect cybernetic location Toughness & Armour bonuses (installed bionics)
    const bionicTb = Object.fromEntries(ONLY_WAR.HIT_LOCATION_KEYS.map(k => [k, 0]));
    const bionicAp = Object.fromEntries(ONLY_WAR.HIT_LOCATION_KEYS.map(k => [k, 0]));
    const bionicLimbs = new Set();
    let activeField = null;

    for (const item of this.parent?.items ?? []) {
      if (item.type === "cybernetic" && item.system?.installed) {
        const loc = item.system.location;
        if (loc in bionicTb) {
          bionicTb[loc] += Number(item.system.locationToughnessBonus ?? 0);
          bionicAp[loc] += Number(item.system.locationArmourBonus ?? 0);
          bionicLimbs.add(loc);
        } else if (loc === "body" || loc === "internal") {
          const allAp = Number(item.system.allLocationsArmourBonus ?? 0);
          if (allAp > 0) {
            for (const k of ONLY_WAR.HIT_LOCATION_KEYS) bionicAp[k] += allAp;
          }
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

    // Track limb injuries unless compensated by an installed bionic limb on that exact location
    let disabledArms = 0;
    let impairedLegs = false;
    for (const item of this.parent?.items ?? []) {
      if (item.type !== "injury" || item.system?.healed) continue;
      if (!item.system?.disablesLimb && !item.system?.seversLimb) continue;
      const loc = item.system.location;
      if (bionicLimbs.has(loc)) continue;
      if (loc === "rightArm" || loc === "leftArm") disabledArms += 1;
      else if (loc === "rightLeg" || loc === "leftLeg") impairedLegs = true;
    }
    this.limbStatus = {
      disabledArms,
      usableHands: Math.max(0, 2 - disabledArms),
      impairedLegs
    };

    const customMode = this.customArmour?.mode ?? "items";

    for (const loc of ONLY_WAR.HIT_LOCATION_KEYS) {
      let bestWornAp = 0;
      let isPrimitiveArmour = false;
      let flakBlastBonus = false;

      if (customMode === "simple") {
        bestWornAp = Math.max(0, Number(this.customArmour?.simple ?? 0));
      } else if (customMode === "locations") {
        bestWornAp = Math.max(0, Number(this.customArmour?.locations?.[loc] ?? 0));
      } else {
        for (const item of this.parent?.items ?? []) {
          if (item.type !== "armour" || !item.system?.equipped || item.system.forceField?.enabled) continue;
          let locAp = Number(item.system.locations?.[loc] ?? 0);
          if (locAp <= 0) continue;
          // Best craftsmanship armour grants +1 AP to all covered locations (Table 6-14 / p. 166)
          if (item.system.craftsmanship === "best") locAp += 1;
          // Armour-Monger grants +2 AP on all covered locations
          if (this.talentSheet?.wornArmourBonusAp) locAp += this.talentSheet.wornArmourBonusAp;
          // Subtract Corrosive AP damage until repaired
          const corroded = Math.max(0, Number(item.system.locationDamage?.[loc] ?? 0));
          locAp = Math.max(0, locAp - corroded);
          if (locAp > bestWornAp) {
            bestWornAp = locAp;
            isPrimitiveArmour = item.system.armourType === "primitive";
          }
          if (item.system.flakBlastBonus) flakBlastBonus = true;
        }
      }

      const natural = traitSummary.naturalArmour;
      const machine = traitSummary.machineArmour;
      // Machine AP does not stack with worn armour; Natural & Bionic Armour stack
      const armorPoints = Math.max(bestWornAp + natural, machine) + bionicAp[loc];
      const locationTb = tb + bionicTb[loc];

      armour[loc] = {
        worn: bestWornAp,
        bionic: bionicAp[loc],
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
    // Worn armour penalties to Agility tests do not stack: the worst one applies.
    this.armourAgilityPenalty = Math.min(0, ...(this.parent?.items ?? [])
      .filter(i => i.type === "armour" && i.system?.equipped)
      .map(i => Number(i.system.agilityTestPenalty ?? 0)));

    // Derive available Reactions in round (All-Out Attack or Stunned -> 0; Step Aside / Defensive Stance -> +1)
    const stanceMeta = ONLY_WAR.COMBAT_STANCES[this.combatState.stance] ?? ONLY_WAR.COMBAT_STANCES.none;
    let talentBonusReactions = 0;
    for (const item of this.parent?.items ?? []) {
      if (item.type === "talent") {
        const slug = item.system?.slug || item.system?.ruleKey || "";
        const nm = (item.name || "").toLowerCase();
        if (slug === "step-aside" || slug === "wall-of-steel" || nm.includes("шаг в сторону") || nm.includes("танец с саблями")) {
          talentBonusReactions += 1;
        }
      } else if (item.type === "cybernetic" && item.system?.installed) {
        const nm = (item.name || "").toLowerCase();
        if (nm.includes("оружейный механодендрит") || item.system?.slug === "ballistic-mechadendrite") {
          talentBonusReactions += 1;
        }
      }
    }
    const blocked = stanceMeta.blocksReactions || this.combatState.stunRounds > 0 || this.fatigue.isUnconscious;
    this.combatState.maxReactions = blocked
      ? 0
      : (1 + this.combatState.bonusReactions + stanceMeta.bonusReactions + talentBonusReactions);
    this.combatState.availableReactions = Math.max(0, this.combatState.maxReactions - this.combatState.reactionsUsed);
  }

  /**
   * Compute tactical and narrative speeds (accounting for overloaded pack and uncompensated leg injuries).
   */
  _prepareMovement(overloaded = false) {
    const tactical = computeTacticalMovement(this.characteristics.ag.bonus, {
      size: this.size,
      bonus: this.movement.bonus,
      isQuadruped: this.traitsSummary?.isQuadruped ?? false,
      overloaded
    });
    if (this.limbStatus?.impairedLegs) {
      tactical.half = Math.max(1, Math.ceil(tactical.half / 2));
      tactical.full = Math.max(1, Math.ceil(tactical.full / 2));
      tactical.charge = Math.max(1, Math.ceil(tactical.charge / 2));
      tactical.run = Math.max(1, Math.ceil(tactical.run / 2));
    }
    if (this.talentSheet?.doubleChargeMove) {
      tactical.charge *= 2;
    }
    if (this.talentSheet?.hasSprint) {
      tactical.sprintFull = tactical.full + tactical.effectiveAgB;
      tactical.sprintRun = tactical.run * 2;
    }
    Object.assign(this.movement, tactical);
    this.movement.narrative = computeNarrativeMovement(tactical.effectiveAgB);
  }
}
