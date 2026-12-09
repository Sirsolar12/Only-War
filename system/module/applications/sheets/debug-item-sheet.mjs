/**
 * Отладочный лист предмета среза Foundry (OW-UI-ATTACK-SLICE п. 4, D-144): для `weapon` и
 * `armour`, все поля п. 1.2 и п. 1.3. Форма отправляется целиком (`submitOnChange`).
 * @rule OW-UI-ATTACK-SLICE
 */

const { HandlebarsApplicationMixin } = foundry.applications.api;

export class DebugItemSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
  /** @internal */
  static DEFAULT_OPTIONS = {
    classes: ["only-war", "sheet", "item", "debug-item"],
    position: { width: 480 },
    window: { resizable: true, contentClasses: ["standard-form"] },
    form: { submitOnChange: true },
  };

  /** @internal */
  static PARTS = {
    root: { template: "systems/only-war/templates/item/debug-sheet.hbs" },
  };

  /**
   * Контекст шаблона: `isWeapon` / `isArmour` и снимок `system` предмета.
   * @rule OW-UI-ATTACK-SLICE
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    return {
      ...context,
      isWeapon: this.item.type === "weapon",
      isArmour: this.item.type === "armour",
      system: this.item.system,
    };
  }
}
