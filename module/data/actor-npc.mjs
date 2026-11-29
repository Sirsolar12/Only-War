import BaseActorData from "./actor-base.mjs";

/**
 * Non-player character data. NPCs use the same characteristics, wounds, fatigue etc. as player
 * characters (the Only War rules do not differentiate); everything extra can be carried in items
 * and the biography.
 */
export default class NPCData extends BaseActorData {

  /** @override */
  static LOCALIZATION_PREFIXES = [...super.LOCALIZATION_PREFIXES, "ONLY_WAR.Actor.npc"];
}
