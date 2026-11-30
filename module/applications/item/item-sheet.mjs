import { ONLY_WAR } from "../../config.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ItemSheetV2 } = foundry.applications.sheets;

const PHYSICAL_TYPES = new Set([
  "weapon",
  "ammunition",
  "armour",
  "gear",
  "cybernetic",
  "modification"
]);

/**
 * Unified Foundry VTT v14 ApplicationV2 Item Sheet supporting all 14 Item subtypes.
 */
export default class OnlyWarItemSheet extends HandlebarsApplicationMixin(ItemSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["only-war", "sheet", "item", "standard-form"],
    position: { width: 580, height: 600 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      postToChat: OnlyWarItemSheet.#onPostToChat,
      addQuality: OnlyWarItemSheet.#onAddQuality,
      removeQuality: OnlyWarItemSheet.#onRemoveQuality,
      createEffect: OnlyWarItemSheet.#onCreateEffect,
      editEffect: OnlyWarItemSheet.#onEditEffect,
      toggleEffect: OnlyWarItemSheet.#onToggleEffect,
      deleteEffect: OnlyWarItemSheet.#onDeleteEffect
    }
  };

  static PARTS = {
    header:      { template: "systems/only-war/templates/item/item-header.hbs" },
    tabs:        { template: "templates/generic/tab-navigation.hbs" },
    details:     { template: "systems/only-war/templates/item/item-details.hbs", scrollable: [""] },
    description: { template: "systems/only-war/templates/item/item-description.hbs", scrollable: [""] },
    effects:     { template: "systems/only-war/templates/item/item-effects.hbs", scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "details",     icon: "fa-solid fa-sliders" },
        { id: "description", icon: "fa-solid fa-book-open" },
        { id: "effects",     icon: "fa-solid fa-wand-magic-sparkles" }
      ],
      initial: "details",
      labelPrefix: "ONLY_WAR.Sheet.Tabs"
    }
  };

  /** @override */
  _initializeApplicationOptions(options) {
    options = super._initializeApplicationOptions(options);
    if (options.document?.type) {
      options.classes.push(`type-${options.document.type}`);
    }
    return options;
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.item = this.item;
    context.system = this.item.system;
    context.sourceSystem = this.item._source.system;
    context.systemFields = this.item.system.schema.fields;
    context.config = ONLY_WAR;
    context.isGM = Boolean(game.user?.isGM);
    context.isPhysical = PHYSICAL_TYPES.has(this.item.type);
    context.itemTypeLabel = game.i18n.localize(`TYPES.Item.${this.item.type}`);
    context.effects = [...(this.item.effects ?? [])];

    if (this.item.type === "weapon") {
      context.weaponQualitiesList = Object.entries(this.item.system.qualities ?? {}).map(([key, q]) => ({
        key,
        label: ONLY_WAR.WEAPON_QUALITIES[key]?.label ?? key,
        parametric: Boolean(ONLY_WAR.WEAPON_QUALITIES[key]?.parametric),
        value: q?.value ?? null
      }));
    }

    if (this.item.type === "armour") {
      context.armourLocationsList = ONLY_WAR.HIT_LOCATION_KEYS.map(loc => ({
        key: loc,
        label: ONLY_WAR.HIT_LOCATIONS[loc].label,
        ap: this.item._source.system.locations?.[loc] ?? 0
      }));
    }

    return context;
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (context.tabs && partId in context.tabs) {
      context.tab = context.tabs[partId];
    }
    if (partId === "description") {
      const enrichOpts = {
        secrets: this.document.isOwner,
        rollData: this.item.getRollData(),
        relativeTo: this.item
      };
      const TextEditorImpl = foundry.applications.ux.TextEditor.implementation;
      context.enrichedDescription = await TextEditorImpl.enrichHTML(this.item.system.description, enrichOpts);
      if (context.isGM) {
        context.enrichedGmNotes = await TextEditorImpl.enrichHTML(this.item.system.gmNotes, enrichOpts);
      }
    }
    return context;
  }

  static async #onPostToChat() {
    await this.item.postToChat();
  }

  static async #onAddQuality() {
    if (!this.isEditable || this.item.type !== "weapon") return;
    const select = this.element.querySelector("select[data-new-quality]");
    const key = select?.value;
    if (!key) return;
    const current = foundry.utils.deepClone(this.item._source.system.qualities ?? {});
    if (!(key in current)) {
      current[key] = { value: ONLY_WAR.WEAPON_QUALITIES[key]?.parametric ? 1 : null };
      await this.item.update({ "system.qualities": current });
    }
  }

  static async #onRemoveQuality(_event, target) {
    if (!this.isEditable || this.item.type !== "weapon") return;
    const key = target.dataset.quality;
    if (!key) return;
    const { _replace } = foundry.data.operators;
    const current = foundry.utils.deepClone(this.item._source.system.qualities ?? {});
    delete current[key];
    await this.item.update({ "system.qualities": _replace(current) });
  }

  static async #onCreateEffect() {
    if (!this.isEditable) return;
    await ActiveEffect.implementation.create(
      {
        name: this.item.name,
        img: this.item.img || "icons/svg/aura.svg",
        transfer: true,
        system: { changes: [] }
      },
      { parent: this.item }
    );
  }

  static async #onEditEffect(_event, target) {
    const effectId = target.closest("[data-effect-id]")?.dataset?.effectId;
    const effect = effectId ? this.item.effects.get(effectId) : null;
    effect?.sheet?.render({ force: true });
  }

  static async #onToggleEffect(_event, target) {
    if (!this.isEditable) return;
    const effectId = target.closest("[data-effect-id]")?.dataset?.effectId;
    const effect = effectId ? this.item.effects.get(effectId) : null;
    if (effect) await effect.update({ disabled: !effect.disabled });
  }

  static async #onDeleteEffect(_event, target) {
    if (!this.isEditable) return;
    const effectId = target.closest("[data-effect-id]")?.dataset?.effectId;
    const effect = effectId ? this.item.effects.get(effectId) : null;
    await effect?.deleteDialog();
  }
}
