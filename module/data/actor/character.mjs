import { ONLY_WAR } from "../../config.mjs";
import {
  computeCarryingCapacity,
  countMatchingAptitudes,
  cumulativeCharacteristicXp,
  cumulativeSkillXp,
  orderXpCost,
  talentXpCost
} from "../../helpers/rules.mjs";
import { corruptionDegree, insanityDegree } from "../../helpers/psychology.mjs";
import CreatureActorData from "./base-creature.mjs";

const {
  ArrayField,
  BooleanField,
  DocumentUUIDField,
  HTMLField,
  NumberField,
  SchemaField,
  SetField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Actor` subtype `character` (Player Guardsman / Support Specialist).
 */
export default class CharacterData extends CreatureActorData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Actor.base", "ONLY_WAR.Actor.Character"];

  static defineSchema() {
    return {
      ...super.defineSchema(),

      regiment: new SchemaField({
        actorUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
        name: new StringField({ required: true, blank: true, initial: "" }),
        homeWorld: new StringField({ required: true, blank: true, initial: "" }),
        commandingOfficer: new StringField({ required: true, blank: true, initial: "" }),
        regimentType: new StringField({ required: true, blank: true, initial: "" }),
        doctrines: new ArrayField(new StringField({ required: true, blank: false })),
        drawbacks: new ArrayField(new StringField({ required: true, blank: false }))
      }),

      specialty: new SchemaField({
        current: new StringField({ required: true, blank: true, initial: "" }),
        tier: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.SPECIALTY_TIERS,
          initial: "core"
        }),
        history: new ArrayField(
          new SchemaField({
            name: new StringField({ required: true, blank: false, initial: "" }),
            tier: new StringField({ required: true, blank: false, initial: "core" }),
            xpSpent: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
          })
        )
      }),

      aptitudes: new SetField(
        new StringField({ required: true, blank: false, choices: ONLY_WAR.APTITUDES }),
        { initial: ["general"] }
      ),

      fate: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 1 }),
        max: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 1 })
      }),

      insanity: new SchemaField({
        points: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),

      corruption: new SchemaField({
        points: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),

      experience: new SchemaField({
        total: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 600 }),
        manualAdjustment: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        log: new ArrayField(
          new SchemaField({
            id: new StringField({ required: true, blank: false, initial: "" }),
            type: new StringField({ required: true, blank: false, initial: "misc" }),
            label: new StringField({ required: true, blank: false, initial: "" }),
            cost: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
            timestamp: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
          })
        )
      }),

      comrade: new SchemaField({
        hasComrade: new BooleanField({ required: true, initial: true }),
        type: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.COMRADE_TYPES,
          initial: "guardsman"
        }),
        name: new StringField({ required: true, blank: true, initial: "" }),
        demeanour: new StringField({ required: true, blank: true, initial: "" }),
        state: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.COMRADE_STATES,
          initial: "healthy"
        }),
        cohesion: new BooleanField({ required: true, initial: true }),
        actorUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
        notes: new StringField({ required: true, blank: true, initial: "" })
      }),

      pay: new SchemaField({
        thrones: new NumberField({ required: true, nullable: false, min: 0, initial: 0 }),
        scrip: new NumberField({ required: true, nullable: false, min: 0, initial: 0 })
      }),

      serviceRecord: new SchemaField({
        rank: new StringField({ required: true, blank: true, initial: "" }),
        medals: new ArrayField(new StringField({ required: true, blank: false })),
        punishments: new ArrayField(new StringField({ required: true, blank: false })),
        fallenComrades: new ArrayField(
          new SchemaField({
            name: new StringField({ required: true, blank: false, initial: "" }),
            causeOfDeath: new StringField({ required: true, blank: true, initial: "" }),
            mission: new StringField({ required: true, blank: true, initial: "" })
          })
        )
      }),

      details: new SchemaField({
        playerName: new StringField({ required: true, blank: true, initial: "" }),
        demeanour: new StringField({ required: true, blank: true, initial: "" }),
        age: new StringField({ required: true, blank: true, initial: "" }),
        gender: new StringField({ required: true, blank: true, initial: "" }),
        build: new StringField({ required: true, blank: true, initial: "" }),
        skin: new StringField({ required: true, blank: true, initial: "" }),
        hair: new StringField({ required: true, blank: true, initial: "" }),
        eyes: new StringField({ required: true, blank: true, initial: "" }),
        quirks: new StringField({ required: true, blank: true, initial: "" }),
        superstition: new StringField({ required: true, blank: true, initial: "" }),
        memento: new StringField({ required: true, blank: true, initial: "" }),
        biography: new HTMLField({ required: true, blank: true, initial: "" }),
        notes: new HTMLField({ required: true, blank: true, initial: "" }),
        gmNotes: new HTMLField({ required: true, blank: true, gmOnly: true, initial: "" })
      })
    };
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();

    // Ensure "general" aptitude is always available for XP matching
    if (!this.aptitudes.has("general")) {
      this.aptitudes.add("general");
    }

    // Fate clamping
    this.fate.value = Math.max(0, Math.min(this.fate.max, this.fate.value));

    // Insanity & Corruption (Tables 9-7 & 9-10). `degree` keeps the count of tens (used by Tainted
    // weapons and the Fear immunity rule); `stage` is the named degree with its test modifier.
    this.insanity.degree = Math.floor(this.insanity.points / 10);
    this.corruption.degree = Math.floor(this.corruption.points / 10);
    const ins = insanityDegree(this.insanity.points);
    const cor = corruptionDegree(this.corruption.points);
    this.insanity.stage = ins.key;
    this.insanity.testModifier = ins.traumaModifier;
    this.insanity.hasTestModifier = ins.traumaModifier !== null;
    this.insanity.removed = this.insanity.points >= 100;
    this.corruption.stage = cor.key;
    this.corruption.testModifier = cor.malignancyModifier;
    this.corruption.hasTestModifier = cor.malignancyModifier !== null;
    this.corruption.removed = this.corruption.points >= 100;

    // Comrade availability
    this.comrade.canAct = this.comrade.hasComrade && this.comrade.state !== "dead";
    this.comrade.inCohesion = this.comrade.canAct && this.comrade.cohesion;

    // Encumbrance (Table 1-7: SB + TB, plus Pack Mule +TB bonus if owned)
    const hasPackMule = [...(this.parent?.items ?? [])].some(
      i => i.type === "talent" && i.system?.slug === "sh-pack-mule"
    );
    const sbPlusTb = this.characteristics.s.bonus
      + this.characteristics.t.bonus
      + (hasPackMule ? this.characteristics.t.bonus : 0);
    const limits = computeCarryingCapacity(sbPlusTb);
    let carriedWeight = 0;
    let totalWeight = 0;

    for (const item of this.parent?.items ?? []) {
      const sys = item.system;
      if (!sys || typeof sys.totalWeight !== "number") continue;
      totalWeight += sys.totalWeight;
      if (!sys.stowed) carriedWeight += sys.totalWeight;
    }

    carriedWeight = Math.round(carriedWeight * 100) / 100;
    totalWeight = Math.round(totalWeight * 100) / 100;

    this.encumbrance = {
      ...limits,
      combatWeight: carriedWeight,
      totalWeight,
      overloaded: carriedWeight > limits.carry,
      exceededMax: carriedWeight > limits.lift
    };

    if (this.encumbrance.overloaded) {
      this._prepareMovement(true);
    }

    // Experience spent calculation
    this._prepareExperience();
  }

  /**
   * Compute cumulative spent & available XP across Characteristics, Skills, Talents, Orders, Psychic Powers, and Specialty transitions.
   */
  _prepareExperience() {
    let charXp = 0;
    for (const [key, meta] of Object.entries(ONLY_WAR.CHARACTERISTICS)) {
      const charData = this.characteristics[key];
      const matches = countMatchingAptitudes(this.aptitudes, meta.aptitude1, meta.aptitude2);
      charData.matchingAptitudes = matches;
      charData.nextStepXpCost = charData.advance < 4
        ? ONLY_WAR.CHARACTERISTIC_XP_COSTS[matches][charData.advance]
        : null;
      charXp += cumulativeCharacteristicXp(charData.advance, matches, 0);
    }

    let itemXp = 0;
    for (const item of this.parent?.items ?? []) {
      const sys = item.system;
      if (!sys || sys.grantedFree) continue;

      if (item.type === "skill") {
        const matches = countMatchingAptitudes(this.aptitudes, sys.aptitude1, sys.aptitude2);
        itemXp += sys.xpPaid !== null && sys.xpPaid !== undefined
          ? sys.xpPaid
          : cumulativeSkillXp(sys.rank, matches, sys.freeRanks ?? 0);
      } else if (item.type === "talent") {
        const matches = countMatchingAptitudes(this.aptitudes, sys.aptitude1, sys.aptitude2);
        const defaultCost = talentXpCost(sys.tier, matches) * Math.max(1, sys.rank ?? 1);
        itemXp += sys.xpPaid !== null && sys.xpPaid !== undefined ? sys.xpPaid : defaultCost;
      } else if (item.type === "order") {
        if (sys.xpPaid !== null && sys.xpPaid !== undefined) {
          itemXp += sys.xpPaid;
        } else if (sys.xpCost > 0) {
          itemXp += sys.xpCost;
        } else if (sys.tier > 0) {
          const matches = countMatchingAptitudes(this.aptitudes, sys.aptitude1, sys.aptitude2);
          itemXp += orderXpCost(sys.tier, matches);
        }
      } else if (item.type === "psychicPower") {
        itemXp += sys.xpPaid !== null && sys.xpPaid !== undefined ? sys.xpPaid : (sys.xpCost ?? 0);
      }
    }

    let specialtyXp = 0;
    for (const entry of this.specialty.history) {
      specialtyXp += Number(entry.xpSpent ?? 0);
    }

    const spent = Math.max(0, charXp + itemXp + specialtyXp + this.experience.manualAdjustment);
    this.experience.spentCharacteristics = charXp;
    this.experience.spentItems = itemXp;
    this.experience.spentSpecialties = specialtyXp;
    this.experience.spent = spent;
    this.experience.available = this.experience.total - spent;
  }
}
