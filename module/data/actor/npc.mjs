import { ONLY_WAR } from "../../config.mjs";
import { hitLocationsSchema, resourceField } from "../fields.mjs";
import CreatureActorData from "./base-creature.mjs";

const {
  BooleanField,
  DocumentUUIDField,
  HTMLField,
  NumberField,
  SchemaField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Actor` subtype `npc` (Troop, Elite, Master, Commander, Minion, Mount, Horde).
 */
export default class NpcData extends CreatureActorData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Actor.base", "ONLY_WAR.Actor.Npc"];

  static defineSchema() {
    return {
      ...super.defineSchema(),

      classification: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.NPC_CLASSIFICATIONS,
        initial: "troop"
      }),

      faction: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.FACTIONS,
        initial: "unaligned"
      }),

      threatRating: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      fearRating: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 4, initial: 0 }),
      autoKillOnRighteousFury: new BooleanField({ required: true, initial: true }),
      leaderUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),

      horde: new SchemaField({
        enabled: new BooleanField({ required: true, initial: false }),
        magnitude: resourceField({ initialValue: 30, initialMax: 30, minMax: 1 })
      }),

      mountRules: new SchemaField({
        riderUuid: new DocumentUUIDField({ type: "Actor", required: false, nullable: true, initial: null }),
        saddleBonus: new NumberField({ required: true, nullable: false, integer: true, initial: 0 })
      }),

      customArmour: new SchemaField({
        mode: new StringField({
          required: true,
          blank: false,
          choices: { items: "ONLY_WAR.NpcArmour.items", simple: "ONLY_WAR.NpcArmour.simple", locations: "ONLY_WAR.NpcArmour.locations" },
          initial: "items"
        }),
        simple: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        locations: hitLocationsSchema(0)
      }),

      specialRules: new HTMLField({ required: true, blank: true, initial: "" }),
      notes: new HTMLField({ required: true, blank: true, initial: "" }),
      gmNotes: new HTMLField({ required: true, blank: true, gmOnly: true, initial: "" })
    };
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();

    // Sync Fear rating with embedded Fear (X) trait if higher
    this.effectiveFearRating = Math.max(this.fearRating, this.traitsSummary?.fearRating ?? 0);

    // Horde bonus damage dice (1d10 per 10 full Magnitude, max +2d10)
    this.horde.isHorde = Boolean(this.horde.enabled);
    if (this.horde.enabled) {
      this.horde.magnitude.value = Math.max(0, Math.min(this.horde.magnitude.max, this.horde.magnitude.value));
      this.horde.damageBonusDice = Math.min(2, Math.floor(this.horde.magnitude.value / 10));
    } else {
      this.horde.damageBonusDice = 0;
    }

    this.isMount = this.classification === "mount";
    this.isMinion = this.classification === "minion";
  }
}
