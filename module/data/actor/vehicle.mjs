import { ONLY_WAR } from "../../config.mjs";
import { resourceField, sourceSchema } from "../fields.mjs";

const {
  ArrayField,
  BooleanField,
  DocumentUUIDField,
  HTMLField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Actor` subtype `vehicle`.
 * Covers Ground Vehicles, Walkers, Skimmers, Aircraft (Aeronautica Imperialis), Artillery, and Fortifications.
 */
export default class VehicleData extends foundry.abstract.TypeDataModel {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Actor.Vehicle"];

  static defineSchema() {
    return {
      category: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.VEHICLE_CATEGORIES,
        initial: "ground"
      }),

      locomotion: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.LOCOMOTION_TYPES,
        initial: "tracked"
      }),

      structuralIntegrity: resourceField({ initialValue: 30, initialMax: 30, minMax: 1, withCritical: true }),

      armour: new SchemaField({
        front: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 20 }),
        side: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 15 }),
        rear: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 10 })
      }),

      manoeuvrability: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),

      speed: new SchemaField({
        tactical: new NumberField({ required: true, nullable: false, min: 0, initial: 15 }),
        cruising: new NumberField({ required: true, nullable: false, min: 0, initial: 45 }),
        currentState: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.SPEED_STATES,
          initial: "stationary"
        })
      }),

      size: new NumberField({ required: true, nullable: false, integer: true, min: 1, max: 10, initial: 7 }),

      carryingCapacity: new SchemaField({
        passengers: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        text: new StringField({ required: true, blank: true, initial: "" })
      }),

      passengers: new ArrayField(new DocumentUUIDField({ type: "Actor", required: true, nullable: false })),

      formation: new SchemaField({
        name: new StringField({ required: true, blank: true, initial: "" }),
        type: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.VEHICLE_FORMATIONS,
          initial: "none"
        }),
        leaderUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null })
      }),

      tailingTargetUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
      sinkingProgress: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),

      crew: new ArrayField(
        new SchemaField({
          id: new StringField({ required: true, blank: false, initial: "driver" }),
          role: new StringField({ required: true, blank: false, initial: "driver" }),
          label: new StringField({ required: true, blank: true, initial: "" }),
          actorUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
          skillKey: new StringField({ required: true, blank: false, initial: "operate" }),
          fallbackTarget: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 35 })
        })
      ),

      initiative: new SchemaField({
        bonus: new NumberField({ required: true, nullable: false, integer: true, initial: 3 })
      }),

      status: new SchemaField({
        onFire: new BooleanField({ required: true, initial: false }),
        outOfControl: new BooleanField({ required: true, initial: false }),
        immobilised: new BooleanField({ required: true, initial: false }),
        hullDown: new BooleanField({ required: true, initial: false }),
        openTopped: new BooleanField({ required: true, initial: false }),
        enclosed: new BooleanField({ required: true, initial: true })
      }),

      flight: new SchemaField({
        altitude: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.ALTITUDE_BANDS,
          initial: "grounded"
        }),
        skimmerCapable: new BooleanField({ required: true, initial: false }),
        skimmerActive: new BooleanField({ required: true, initial: false }),
        orbitalCapable: new BooleanField({ required: true, initial: false }),
        turnStepMeters: new NumberField({ required: true, nullable: false, min: 0, initial: 400 }),
        angleBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        gForcePenalty: new NumberField({ required: true, nullable: false, integer: true, initial: 0 }),
        countermeasures: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
      }),

      fortification: new SchemaField({
        criticalLimit: new NumberField({ required: true, nullable: false, integer: true, min: 1, initial: 5 }),
        buildSuccesses: resourceField({ initialValue: 0, initialMax: 10, minMax: 0 }),
        buildDifficulty: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.DIFFICULTIES,
          initial: "challenging"
        }),
        undergroundLevels: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        reinforced: new BooleanField({ required: true, initial: false })
      }),

      availability: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.AVAILABILITIES,
        initial: "rare"
      }),

      source: sourceSchema(),
      specialRules: new HTMLField({ required: true, blank: true, initial: "" }),
      notes: new HTMLField({ required: true, blank: true, initial: "" }),
      gmNotes: new HTMLField({ required: true, blank: true, gmOnly: true, initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();

    this.structuralIntegrity.value = Math.max(
      0,
      Math.min(this.structuralIntegrity.max, this.structuralIntegrity.value)
    );
    this.structuralIntegrity.damaged = this.structuralIntegrity.value < this.structuralIntegrity.max;
    this.structuralIntegrity.destroyed = this.structuralIntegrity.value <= 0;

    // Apply vehicle/aircraft modification bonuses
    let frontBonus = 0;
    let sideBonus = 0;
    let rearBonus = 0;
    let manoeuvrabilityBonus = 0;
    let tacticalSpeedBonus = 0;

    for (const item of this.parent?.items ?? []) {
      if (item.type !== "modification" || !item.system?.equipped) continue;
      const mods = item.system.modifiers;
      if (!mods) continue;
      frontBonus += Number(mods.armourFront ?? 0);
      sideBonus += Number(mods.armourSide ?? 0);
      rearBonus += Number(mods.armourRear ?? 0);
      manoeuvrabilityBonus += Number(mods.manoeuvrability ?? 0);
      tacticalSpeedBonus += Number(mods.tacticalSpeed ?? 0);
    }

    this.effectiveArmour = {
      front: Math.max(0, this.armour.front + frontBonus),
      side: Math.max(0, this.armour.side + sideBonus),
      rear: Math.max(0, this.armour.rear + rearBonus)
    };
    this.effectiveManoeuvrability = this.manoeuvrability + manoeuvrabilityBonus;
    this.speed.effectiveTactical = this.status.immobilised || this.locomotion === "stationary"
      ? 0
      : Math.max(0, this.speed.tactical + tacticalSpeedBonus);

    const sizeMeta = ONLY_WAR.SIZES[this.size] ?? ONLY_WAR.SIZES[7];
    this.sizeHitModifier = sizeMeta.hitModifier;

    this.initiative.totalBonus = this.initiative.bonus;
    this.isAircraft = this.category === "aircraft";
    this.isFortification = this.category === "fortification";
  }
}
