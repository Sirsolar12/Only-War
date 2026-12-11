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
    position: { width: 480, height: 560 }, // прокрутка (PITFALLS §5, прогон 1 п. 2)
    window: { resizable: true, contentClasses: ["standard-form"] },
    form: { submitOnChange: true },
  };

  /** @internal */
  static PARTS = {
    root: { template: "systems/only-war/templates/item/debug-sheet.hbs" },
  };

  /**
   * Контекст шаблона: `isWeapon` / `isArmour`, снимок `system` предмета, варианты `<select>` и
   * признаки зон брони. Помощников `selected`/`contains` в v14 нет (PITFALLS §5, прогон 1 п. 1) —
   * варианты для `selectOptions` и `locationChoices` собирает контекст.
   * @rule OW-UI-ATTACK-SLICE
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.item.system;
    const choiceList = (name) => Object.entries(CONFIG.OW[name] ?? {}).map(([value, v]) => ({ value, label: v.label }));
    return {
      ...context,
      docName: this.item.name, // поле имени (п. 4, прогон 2)
      // Заряды в обойме и осечка — ручные операции Мастера (⚙️ A7, A8): у остальных поля отключены
      // (отключённые поля форма не отправляет) — прогон 3
      isGM: game.user.isGM === true,
      isWeapon: this.item.type === "weapon",
      isArmour: this.item.type === "armour",
      system: sys,
      classChoices: choiceList("weaponClasses"),
      damageTypeChoices: choiceList("damageTypes"),
      // Q-257-2: контракт selectOptions v14 — строки и в value, и в selected (NumberField модели
      // приводит строку из формы обратно в число)
      damageSizeChoices: [{ value: "5", label: "к5" }, { value: "10", label: "к10" }],
      damageSizeSelected: sys.damage?.s === undefined ? undefined : String(sys.damage.s),
      armourTypeChoices: choiceList("armourTypes"),
      locationChoices: Object.entries(CONFIG.OW.hitLocations ?? {}).map(([id, v]) => ({
        id,
        label: game.i18n.localize(v.label),
        checked: (sys.locations ?? []).includes(id), // входит ли зона в брони
      })),
    };
  }
}
