/**
 * Custom Combatant Document class for Only War.
 * Handles Surprised (`0`), Lightning Reflexes (`2d10kh`), Combat Formation (`IntB`), and Paranoia (`+2`) initiative rules.
 */
export default class OnlyWarCombatant extends Combatant {
  /** @override */
  _getInitiativeFormula() {
    const actor = this.actor;
    if (!actor) return super._getInitiativeFormula();

    if (actor.statuses?.has?.("surprised")) {
      return "0";
    }

    const hasLightningReflexes = actor.hasTalent?.("lightning-reflexes") ?? false;
    const hasParanoia = actor.hasTalent?.("paranoia") ?? false;
    const hasCombatFormation = actor.hasTalent?.("combat-formation") ?? false;

    const diceTerm = hasLightningReflexes ? "2d10kh" : "1d10";
    const agBonus = actor.system.initiative?.totalBonus ?? actor.system.characteristics?.ag?.bonus ?? 0;
    const intBonus = actor.system.characteristics?.int?.bonus ?? 0;
    const useInt = hasCombatFormation && intBonus > agBonus;

    const parts = [diceTerm, useInt ? String(intBonus) : "@initiative.totalBonus"];
    if (hasParanoia) parts.push("2");
    return parts.join(" + ");
  }
}
