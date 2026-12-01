import { ONLY_WAR } from "../../config.mjs";
import { characteristicModifiersSchema } from "../fields.mjs";

const {
  ArrayField,
  DocumentUUIDField,
  HTMLField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Actor` subtype `regiment`.
 * Represents the shared Regiment & Squad Sheet (creation budget, doctrines, kit points, Logistics, and squad roster).
 */
export default class RegimentData extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Actor.Regiment"];

  static defineSchema() {
    return {
      number: new StringField({ required: true, blank: true, initial: "" }),
      motto: new StringField({ required: true, blank: true, initial: "" }),
      commanderName: new StringField({ required: true, blank: true, initial: "" }),

      creation: new SchemaField({
        budget: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 12 }),
        bonusPoints: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),

      characteristicModifiers: characteristicModifiersSchema(),
      woundsModifier: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),

      favouredWeapons: new SchemaField({
        basic: new StringField({ required: true, blank: true, initial: "" }),
        heavy: new StringField({ required: true, blank: true, initial: "" })
      }),

      kitPoints: new SchemaField({
        budget: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 30 }),
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),

      // Chapter VI: the squad's Logistics Rating (Table 6-1, starts at 10) and the current warzone,
      // which supplies the default Table 6-2 / 6-3 modifiers for logistics tests.
      logistics: new SchemaField({
        baseRating: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 10 }),
        miscMod: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        forceSize: new StringField({ required: true, blank: false, choices: ONLY_WAR.LOGISTICS_FORCE_SIZES, initial: "regiment" }),
        regimentTime: new StringField({ required: true, blank: false, choices: ONLY_WAR.FRONT_TIME, initial: "under3Months" }),
        warzoneAge: new StringField({ required: true, blank: false, choices: ONLY_WAR.FRONT_TIME, initial: "months3to6" }),
        frontSituation: new StringField({ required: true, blank: false, choices: ONLY_WAR.FRONT_SITUATIONS, initial: "stalemate" }),
        missionImportance: new StringField({ required: true, blank: false, choices: ONLY_WAR.MISSION_IMPORTANCE, initial: "low" })
      }),

      squad: new SchemaField({
        callsign: new StringField({ required: true, blank: true, initial: "" }),
        members: new ArrayField(new DocumentUUIDField({ type: "Actor", required: true, nullable: false })),
        vehicles: new ArrayField(new DocumentUUIDField({ type: "Actor", required: true, nullable: false })),
        casualties: new ArrayField(
          new SchemaField({
            name: new StringField({ required: true, blank: false, initial: "" }),
            role: new StringField({ required: true, blank: true, initial: "" }),
            causeOfDeath: new StringField({ required: true, blank: true, initial: "" }),
            mission: new StringField({ required: true, blank: true, initial: "" })
          })
        ),
        objectives: new HTMLField({ required: true, blank: true, initial: "" }),
        notes: new HTMLField({ required: true, blank: true, initial: "" })
      }),

      commandStanding: new SchemaField({
        commander: new NumberField({ required: true, nullable: false, integer: true, min: -50, max: 50, initial: 0 }),
        commissar: new NumberField({ required: true, nullable: false, integer: true, min: -50, max: 50, initial: 0 }),
        quartermaster: new NumberField({ required: true, nullable: false, integer: true, min: -50, max: 50, initial: 0 }),
        mechanicus: new NumberField({ required: true, nullable: false, integer: true, min: -50, max: 50, initial: 0 }),
        ministorum: new NumberField({ required: true, nullable: false, integer: true, min: -50, max: 50, initial: 0 })
      }),

      massBattle: new SchemaField({
        advantage: new NumberField({ required: true, nullable: false, integer: true, min: -100, max: 100, initial: 0 }),
        phase: new StringField({ required: true, blank: true, initial: "" })
      }),

      camp: new SchemaField({
        rationsDays: new NumberField({ required: true, nullable: false, min: 0, initial: 7 }),
        fuelUnits: new NumberField({ required: true, nullable: false, min: 0, initial: 10 }),
        watchRoster: new ArrayField(new StringField({ required: true, blank: false }))
      }),

      activeOperation: new SchemaField({
        codeName: new StringField({ required: true, blank: true, initial: "" }),
        operationType: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.OPERATION_TYPES,
          initial: "assault"
        }),
        primaryObjective: new StringField({ required: true, blank: true, initial: "" }),
        secondaryObjective: new StringField({ required: true, blank: true, initial: "" }),
        secretDirective: new StringField({ required: true, blank: true, initial: "" }),
        secretRecipientRole: new StringField({ required: true, blank: true, initial: "" }),
        intelAccuracy: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 100, initial: 75 }),
        hoursRemaining: new NumberField({ required: true, nullable: false, min: 0, initial: 24 }),
        complication: new StringField({ required: true, blank: true, initial: "" })
      }),

      history: new HTMLField({ required: true, blank: true, initial: "" }),
      gmNotes: new HTMLField({ required: true, blank: true, gmOnly: true, initial: "" })
    };
  }

  /**
   * Earlier versions stored free numeric front / mission / time modifiers; map them onto the
   * rulebook rows with the same value.
   */
  static migrateData(source) {
    const log = source?.logistics;
    if (log && typeof log === "object") {
      const byValue = (table, value, fallback) =>
        Object.entries(table).find(([, row]) => row.modifier === Number(value))?.[0] ?? fallback;
      if (log.frontConditionMod !== undefined && log.frontSituation === undefined) {
        log.frontSituation = byValue(ONLY_WAR.FRONT_SITUATIONS, log.frontConditionMod, "stalemate");
      }
      if (log.missionStatusMod !== undefined && log.missionImportance === undefined) {
        log.missionImportance = byValue(ONLY_WAR.MISSION_IMPORTANCE, log.missionStatusMod, "low");
      }
      if (log.timeAtFrontMod !== undefined && log.regimentTime === undefined) {
        log.regimentTime = byValue(ONLY_WAR.FRONT_TIME, log.timeAtFrontMod, "under3Months");
      }
      delete log.frontConditionMod;
      delete log.missionStatusMod;
      delete log.timeAtFrontMod;
    }
    return super.migrateData(source);
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();

    let creationSpent = 0;
    let drawbackBonus = 0;
    let kitPointsBonusFromOptions = 0;
    let kitSpent = 0;
    let woundsModFromOptions = 0;

    const aggregatedCharMods = Object.fromEntries(
      ONLY_WAR.CHARACTERISTIC_KEYS.map(k => [k, Number(this.characteristicModifiers[k] ?? 0)])
    );

    for (const item of this.parent?.items ?? []) {
      const sys = item.system;
      if (!sys) continue;

      if (item.type === "regimentOption") {
        if (sys.optionType === "drawback") {
          drawbackBonus += Math.abs(Number(sys.cost ?? 0));
        } else {
          creationSpent += Math.max(0, Number(sys.cost ?? 0));
        }
        kitPointsBonusFromOptions += Number(sys.kitPointsBonus ?? 0);
        woundsModFromOptions += Number(sys.woundsModifier ?? 0);
        for (const k of ONLY_WAR.CHARACTERISTIC_KEYS) {
          aggregatedCharMods[k] += Number(sys.characteristicModifiers?.[k] ?? 0);
        }
      } else if (sys.standardKit || (sys.kitPointCost ?? 0) > 0) {
        kitSpent += Math.max(0, Number(sys.kitPointCost ?? 0));
      }
    }

    const totalCreationBudget = this.creation.budget + this.creation.bonusPoints + drawbackBonus;
    this.creation.drawbackBonus = drawbackBonus;
    this.creation.totalBudget = totalCreationBudget;
    this.creation.spent = creationSpent;
    this.creation.remaining = totalCreationBudget - creationSpent;

    this.effectiveCharacteristicModifiers = aggregatedCharMods;
    this.effectiveWoundsModifier = this.woundsModifier + woundsModFromOptions;

    const totalKitBudget = this.kitPoints.budget + this.kitPoints.bonus + kitPointsBonusFromOptions;
    this.kitPoints.totalBudget = totalKitBudget;
    this.kitPoints.spent = kitSpent;
    this.kitPoints.remaining = totalKitBudget - kitSpent;

    // Front and mission modifiers belong to individual tests (Tables 6-2, 6-3), not to the rating.
    this.logistics.effectiveRating = Math.max(0, this.logistics.baseRating + this.logistics.miscMod);
  }
}
