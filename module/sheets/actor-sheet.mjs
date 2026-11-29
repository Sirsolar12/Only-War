import { SYSTEM, CHARACTERISTICS, ITEM_GROUP_ORDER } from "../config.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;
const { TextEditor } = foundry.applications.ux;

/** Templates live under the system folder, which Foundry serves at /systems/<id>/. */
const TEMPLATES = "systems/only-war/templates/actor";

/**
 * The Actor sheet for characters and NPCs, built on ApplicationV2.
 *
 * - ActorSheetV2 already implements drag-and-drop: rows with `class="draggable" data-item-id` can be dragged, and
 *   Items dropped on the sheet are created on the Actor (or re-sorted if they already belong to it).
 * - HandlebarsApplicationMixin renders each entry in PARTS as its own template and re-renders parts independently.
 * - The whole window is a <form>. With `submitOnChange` every input change is saved with document.update().
 *
 * @extends {foundry.applications.sheets.ActorSheetV2}
 */
export default class SystemActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {

  /** @override */
  static DEFAULT_OPTIONS = {
    classes: ["only-war", "actor"],
    position: { width: 680, height: 720 },
    window: {
      resizable: true,
      contentClasses: ["standard-form"]   // core form styling for .form-group, fieldset, .tab, ...
    },
    form: { submitOnChange: true },
    // `data-action="name"` in a template calls the matching function here, with `this` bound to the sheet.
    // (editImage, configureToken, ... are inherited from the base classes.)
    actions: {
      editItem: SystemActorSheet.#onEditItem,
      createItem: SystemActorSheet.#onCreateItem,
      deleteItem: SystemActorSheet.#onDeleteItem,
      rollCharacteristic: SystemActorSheet.#onRollCharacteristic,
      rollItem: SystemActorSheet.#onRollItem
    }
  };

  /**
   * Each part is a template that must render exactly one root element. Part ids that also appear in TABS (below)
   * are tab panels. `scrollable: [""]` keeps the part's scroll position across re-renders.
   * @override
   */
  static PARTS = {
    header: { template: `${TEMPLATES}/header.hbs` },
    tabs: { template: "templates/generic/tab-navigation.hbs" },   // core template, driven by context.tabs
    stats: { template: `${TEMPLATES}/stats.hbs`, scrollable: [""] },
    items: {
      template: `${TEMPLATES}/items.hbs`,
      scrollable: [""],
      templates: [`${TEMPLATES}/item-row.hbs`]   // partials used by this part, loaded before rendering
    },
    biography: { template: `${TEMPLATES}/biography.hbs`, scrollable: [""] }
  };

  /**
   * Tab groups. With exactly one group, ApplicationV2 prepares `context.tabs` automatically;
   * `labelPrefix` turns tab id "stats" into the label key "ONLY_WAR.Sheet.Tabs.stats".
   * @override
   */
  static TABS = {
    primary: {
      tabs: [
        { id: "stats", icon: "fa-solid fa-chart-simple" },
        { id: "items", icon: "fa-solid fa-suitcase" },
        { id: "biography", icon: "fa-solid fa-book" }
      ],
      initial: "stats",
      labelPrefix: "ONLY_WAR.Sheet.Tabs"
    }
  };

  /* -------------------------------------------- */
  /*  Rendering                                   */
  /* -------------------------------------------- */

  /**
   * Shared context for every part. DocumentSheetV2 already provides `document`, `source` (the raw database data,
   * use it for input values), `fields` (the document schema), `editable`, `rootId` and `tabs`.
   * @override
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const system = this.actor.system;
    return Object.assign(context, {
      actor: this.actor,
      system,                                // prepared data, including derived values: for display
      systemFields: system.schema.fields,    // the DataFields of the system model: for {{formInput}}/{{formGroup}}
      characteristics: this._prepareCharacteristics(),
      aptitudes: this._prepareAptitudes(),
      itemGroups: this._prepareItemGroups()
    });
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    await super._preparePartContext(partId, context, options);
    if ( partId in context.tabs ) context.tab = context.tabs[partId];
    if ( partId === "biography" ) {
      // Rich text must be enriched (links, @UUID, inline rolls, secrets) before it is displayed.
      context.enrichedBiography = await TextEditor.implementation.enrichHTML(this.actor.system.biography, {
        secrets: this.actor.isOwner,
        rollData: this.actor.getRollData(),
        relativeTo: this.actor
      });
    }
    return context;
  }

  /**
   * The nine characteristics as a list a template can loop over.
   * @returns {object[]}
   * @protected
   */
  _prepareCharacteristics() {
    const system = this.actor.system;
    const sourceChars = this.actor._source.system.characteristics;
    const charFields = system.schema.fields.characteristics.fields;
    return Object.entries(CHARACTERISTICS).map(([key, config]) => ({
      key,
      label: config.label,
      abbr: config.abbr,
      field: charFields[key].fields.value,    // DataField used to build the <input>
      value: sourceChars[key].value,          // source value: Active Effects must not leak into inputs
      bonus: system.characteristics[key].bonus // derived value: display only
    }));
  }

  /**
   * Stored aptitudes as a checkbox list (`universal` is implicit and shown as always-on).
   * @returns {{key: string, label: string, checked: boolean, implicit?: boolean}[]}
   * @protected
   */
  _prepareAptitudes() {
    const system = this.actor.system;
    return Object.entries(SYSTEM.aptitudes).map(([key, config]) => ({
      key,
      label: config.label,
      checked: key === "universal" ? true : !!system.aptitudes[key],
      implicit: key === "universal"
    }));
  }

  /**
   * Group the Actor's embedded Items by type for the inventory tab, in canonical order.
   * @returns {{type: string, label: string, items: Item[]}[]}
   * @protected
   */
  _prepareItemGroups() {
    return ITEM_GROUP_ORDER.map(type => ({
      type,
      label: `ONLY_WAR.Sheet.Group.${type}`,
      items: [...(this.actor.itemTypes[type] ?? [])].sort((a, b) => a.sort - b.sort)
    }));
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  /**
   * Find the embedded Item that a clicked element belongs to.
   * @param {HTMLElement} target
   * @returns {Item|undefined}
   * @protected
   */
  _getItem(target) {
    const id = target.closest("[data-item-id]")?.dataset.itemId;
    return this.actor.items.get(id);
  }

  /**
   * Open an embedded Item's sheet.
   * @this {SystemActorSheet}
   * @param {PointerEvent} event
   * @param {HTMLElement} target   The element with the data-action attribute
   */
  static #onEditItem(event, target) {
    this._getItem(target)?.sheet.render({ force: true });
  }

  /**
   * Create a new embedded Item of the type in `data-type`, then open its sheet.
   * @this {SystemActorSheet}
   */
  static async #onCreateItem(event, target) {
    if ( !this.isEditable ) return;
    const type = target.dataset.type;
    const cls = foundry.documents.Item.implementation;
    const item = await cls.create({ name: cls.defaultName({ type, parent: this.actor }), type }, { parent: this.actor });
    item?.sheet.render({ force: true });
  }

  /**
   * Delete an embedded Item after a confirmation dialog.
   * @this {SystemActorSheet}
   */
  static async #onDeleteItem(event, target) {
    if ( !this.isEditable ) return;
    await this._getItem(target)?.deleteDialog();
  }

  /**
   * Roll a characteristic test (к100).
   * @this {SystemActorSheet}
   */
  static async #onRollCharacteristic(event, target) {
    await this.actor.rollCharacteristic(target.dataset.characteristic);
  }

  /**
   * Roll an Item (skill test or formula).
   * @this {SystemActorSheet}
   */
  static async #onRollItem(event, target) {
    await this._getItem(target)?.roll();
  }
}
