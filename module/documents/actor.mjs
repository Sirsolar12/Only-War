import { rollD100Against } from "../rolls.mjs";

/**
 * The system's Actor document. Keep this class thin: put per-type data and derived values in the
 * TypeDataModels (module/data/) and use the document class for behavior shared by all types.
 * Registered in the init hook as `CONFIG.Actor.documentClass`.
 */
export default class SystemActor extends foundry.documents.Actor {

  /**
   * Roll data for dice formulas (`@ws.bonus`, `@characteristics.ws.value`, ...). Delegates to the data model.
   * @override
   */
  getRollData() {
    return this.system.getRollData?.() ?? { ...this.system };
  }

  /**
   * Roll a characteristic test («Тесты характеристик», к100 ≤ характеристика) and post it to chat.
   * @param {string} key   A key of SYSTEM.characteristics, e.g. "ws"
   * @returns {Promise<{roll: Roll, degrees: number}|null>}
   */
  async rollCharacteristic(key) {
    const characteristic = this.system.characteristics?.[key];
    const config = CONFIG.ONLY_WAR?.characteristics?.[key];
    if ( !characteristic || !config ) return null;

    const label = game.i18n.localize(config.label);
    return rollD100Against(characteristic.value, {
      rollData: this.getRollData(),
      speaker: ChatMessage.getSpeaker({ actor: this }),
      test: game.i18n.localize("ONLY_WAR.Roll.Characteristic", { name: label })
    });
  }
}
