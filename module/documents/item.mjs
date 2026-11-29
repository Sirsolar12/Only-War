import { rollD100Against } from "../rolls.mjs";

/**
 * The system's Item document. Registered in the init hook as `CONFIG.Item.documentClass`.
 */
export default class SystemItem extends foundry.documents.Item {

  /**
   * Roll data for this item's formula: the owning Actor's data plus this item's data under `@item`.
   * @override
   */
  getRollData() {
    const data = this.actor?.getRollData() ?? {};
    data.item = this.system.getRollData?.() ?? { ...this.system };
    return data;
  }

  /**
   * Roll this item: skill items roll a d100 test against their characteristic + rank bonus;
   * everything else rolls `system.formula` if present.
   * @returns {Promise<{roll: Roll, degrees: number}|Roll|null>}
   */
  async roll() {
    if ( this.type === "skill" ) return this.rollSkill();
    return this.rollFormula();
  }

  /**
   * Roll a skill test («Тесты умений», гл. IV): target = characteristic + rank bonus (табл. 4-1).
   * Untrained specialized skills cannot be used at all.
   * @returns {Promise<{roll: Roll, degrees: number}|null>}
   */
  async rollSkill() {
    const def = this.system.skillDef;
    if ( !def ) return null;
    if ( !this.actor ) {
      ui.notifications.warn(game.i18n.localize("ONLY_WAR.Warning.NoActor", { name: this.name }));
      return null;
    }
    if ( this.system.specialized && this.system.rank === 0 ) {
      ui.notifications.warn(game.i18n.localize("ONLY_WAR.Warning.SkillUntrained", { name: this.name }));
      return null;
    }

    const characteristic = this.actor.system.characteristics[def.characteristic];
    const target = characteristic.value + this.system.testBonus;
    const label = game.i18n.localize(def.label);
    const characteristicLabel = game.i18n.localize(CONFIG.ONLY_WAR.characteristics[def.characteristic].label);
    const bonus = this.system.testBonus;
    const test = game.i18n.localize("ONLY_WAR.Roll.Skill", {
      name: label,
      characteristic: `${characteristicLabel} ${characteristic.value}`,
      bonus: bonus >= 0 ? `+${bonus}` : `${bonus}`
    });

    return rollD100Against(target, {
      rollData: this.actor.getRollData(),
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      test
    });
  }

  /**
   * Roll this item's dice formula (if it has one) and post the result to chat.
   * @returns {Promise<Roll|null>}
   */
  async rollFormula() {
    const formula = this.system.formula;
    if ( !formula ) {
      ui.notifications.warn(game.i18n.localize("ONLY_WAR.Warning.NoFormula", { name: this.name }));
      return null;
    }
    if ( !Roll.validate(formula) ) {
      ui.notifications.error(game.i18n.localize("ONLY_WAR.Warning.InvalidFormula", { name: this.name, formula }));
      return null;
    }

    const roll = new Roll(formula, this.getRollData());
    await roll.evaluate();
    await roll.toMessage({
      speaker: ChatMessage.getSpeaker({ actor: this.actor }),
      flavor: this.name
    });
    return roll;
  }
}
