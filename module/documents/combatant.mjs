/**
 * Custom Combatant Document class for Only War.
 * Handles Lightning Reflexes (`2d10kh`) and Paranoia (`+2`) initiative rules (Core p. 9).
 */
export default class OnlyWarCombatant extends Combatant {
  /** @override */
  _getInitiativeFormula() {
    const actor = this.actor;
    if (!actor) return super._getInitiativeFormula();

    const hasLightningReflexes = actor.hasTalent?.("lightning-reflexes") ?? false;
    const hasParanoia = actor.hasTalent?.("paranoia") ?? false;

    const diceTerm = hasLightningReflexes ? "2d10kh" : "1d10";
    const parts = [diceTerm, "@initiative.totalBonus"];
    if (hasParanoia) parts.push("2");
    return parts.join(" + ");
  }
}
