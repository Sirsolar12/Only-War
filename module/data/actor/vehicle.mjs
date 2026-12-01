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
        /** Rounds the vehicle has been burning (Table 8-32: +1 to the d10 per round after the first). */
        fireRounds: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        outOfControl: new BooleanField({ required: true, initial: false }),
        immobilised: new BooleanField({ required: true, initial: false }),
        hullDown: new BooleanField({ required: true, initial: false }),
        openTopped: new BooleanField({ required: true, initial: false }),
        enclosed: new BooleanField({ required: true, initial: true })
      }),

      /** Persistent results of Critical Hits — «поломки» (Core pp. 274-276). */
      damage: new SchemaField({
        armourLoss: new SchemaField({
          front: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
          side: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
          rear: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
        }),
        tacticalSpeedLoss: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        turretBreached: new BooleanField({ required: true, initial: false }),
        faults: new SchemaField(Object.fromEntries(
          Object.keys(ONLY_WAR.VEHICLE_FAULTS).map(k => [k, new BooleanField({ required: true, initial: false })])
        ))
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
    let speedMultiplier = 1;

    for (const item of this.parent?.items ?? []) {
      if (item.type !== "modification" || !item.system?.equipped) continue;
      const mods = item.system.modifiers;
      if (!mods) continue;
      frontBonus += Number(mods.armourFront ?? 0);
      sideBonus += Number(mods.armourSide ?? 0);
      rearBonus += Number(mods.armourRear ?? 0);
      manoeuvrabilityBonus += Number(mods.manoeuvrability ?? 0);
      tacticalSpeedBonus += Number(mods.tacticalSpeed ?? 0);
      speedMultiplier *= Number(mods.speedMultiplier ?? 1) || 1;
    }

    const loss = this.damage?.armourLoss ?? {};
    const faults = this.damage?.faults ?? {};
    this.effectiveArmour = {
      front: Math.max(0, this.armour.front + frontBonus - (loss.front ?? 0)),
      side: Math.max(0, this.armour.side + sideBonus - (loss.side ?? 0)),
      rear: Math.max(0, this.armour.rear + rearBonus - (loss.rear ?? 0))
    };
    this.effectiveManoeuvrability = this.manoeuvrability + manoeuvrabilityBonus;
    const cannotMove = this.status.immobilised || this.locomotion === "stationary"
      || faults.motiveDestroyed || faults.vehicleDestroyed;
    this.speed.effectiveTactical = cannotMove
      ? 0
      : Math.max(0, Math.floor((this.speed.tactical + tacticalSpeedBonus) * speedMultiplier) - (this.damage?.tacticalSpeedLoss ?? 0));
    // «Ходовая часть сломана» halves cruising speed (Core p. 276).
    this.speed.effectiveCruising = cannotMove
      ? 0
      : Math.floor((faults.motiveCrippled ? this.speed.cruising / 2 : this.speed.cruising) * speedMultiplier);

    // Damage state (Core p. 275): light ≤ half SI lost; heavy > half lost (no Critical Damage) → −10 Operate;
    // critical (any Critical Damage) → −20 Operate. «Последствия пожара» adds a further −10.
    const siLost = this.structuralIntegrity.max - this.structuralIntegrity.value;
    let damageState = "undamaged";
    if ((this.structuralIntegrity.critical ?? 0) > 0) damageState = "critical";
    else if (siLost > Math.ceil(this.structuralIntegrity.max / 2)) damageState = "heavy";
    else if (siLost > 0) damageState = "light";
    this.damageState = damageState;
    this.damageOperatePenalty = ({ heavy: -10, critical: -20 }[damageState] ?? 0) + (faults.fireDamaged ? -10 : 0);
    this.operateModifier = this.effectiveManoeuvrability + this.damageOperatePenalty;

    const sizeMeta = ONLY_WAR.SIZES[this.size] ?? ONLY_WAR.SIZES[7];
    this.sizeHitModifier = sizeMeta.hitModifier;

    this.initiative.totalBonus = this.initiative.bonus;
    this.isAircraft = this.category === "aircraft";
    this.isFortification = this.category === "fortification";
  }
}
