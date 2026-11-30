import { ONLY_WAR } from "../../config.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 11 — Bottom Tactical Combat & Cockpit HUD (`ApplicationV2` frameless dock).
 * Automatically adapts between Infantry/Psyker Mode and Tank/Aircraft Cockpit Mode for the controlled Token!
 */
export default class CombatCockpitHud extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.actor = options.actor ?? null;
  }

  static DEFAULT_OPTIONS = {
    id: "ow-combat-cockpit-hud",
    classes: ["only-war", "ow-cockpit-hud"],
    tag: "section",
    position: { width: 860, height: "auto" },
    window: {
      frame: true,
      icon: "fa-solid fa-crosshairs",
      title: "ONLY_WAR.HUD.cockpitTitle",
      minimizable: true,
      resizable: true
    },
    actions: {
      fireWeapon: CombatCockpitHud.#onFireWeapon,
      reloadWeapon: CombatCockpitHud.#onReloadWeapon,
      clearJam: CombatCockpitHud.#onClearJam,
      castPower: CombatCockpitHud.#onCastPower,
      useQuickItem: CombatCockpitHud.#onUseQuickItem,
      setAim: CombatCockpitHud.#onSetAim,
      setStance: CombatCockpitHud.#onSetStance,
      openSheet: CombatCockpitHud.#onOpenSheet
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/hud/combat-cockpit-hud.hbs"
    }
  };

  bindActor(actor) {
    this.actor = actor ?? null;
    if (this.rendered) this.render();
  }

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const actor = this.actor
      ?? globalThis.canvas?.tokens?.controlled?.[0]?.actor
      ?? globalThis.game?.user?.character
      ?? null;
    this.actor = actor;

    context.config = ONLY_WAR;
    context.actor = actor;
    if (!actor) return context;

    context.isVehicle = actor.type === "vehicle";
    context.weapons = [...actor.items].filter(i => i.type === "weapon" && (actor.type === "vehicle" || i.system.equipped));
    context.powers = [...actor.items].filter(i => i.type === "psychicPower");
    context.orders = [...actor.items].filter(i => i.type === "order");
    context.quickGear = [...actor.items].filter(i => i.type === "gear" && !i.system.stowed).slice(0, 5);
    return context;
  }

  static async #onFireWeapon(_event, target) {
    const item = this.actor?.items?.get(target.dataset.itemId);
    const mode = target.dataset.mode || "standard";
    if (item) await this.actor.rollWeapon(item.id, { attackMode: mode });
  }

  static async #onReloadWeapon(_event, target) {
    const item = this.actor?.items?.get(target.dataset.itemId);
    if (item?.system?.clip) {
      await item.update({ "system.clip.value": item.system.effectiveClipMax ?? item.system.clip.max });
    }
    this.render();
  }

  static async #onClearJam(_event, target) {
    const item = this.actor?.items?.get(target.dataset.itemId);
    if (item) await item.update({ "system.jammed": false });
    this.render();
  }

  static async #onCastPower(_event, target) {
    const id = target.dataset.itemId;
    if (id) await this.actor?.rollPower(id);
  }

  static async #onUseQuickItem(_event, target) {
    const id = target.dataset.itemId;
    if (id) await this.actor?.useConsumableOrGadget?.(id);
    this.render();
  }

  static async #onSetAim(_event, target) {
    await this.actor?.setAimMode?.(target.dataset.aim || "none");
    this.render();
  }

  static async #onSetStance(_event, target) {
    await this.actor?.setCombatStance?.(target.dataset.stance || "standard");
    this.render();
  }

  static #onOpenSheet() {
    this.actor?.sheet?.render({ force: true });
  }
}
