import { ONLY_WAR } from "../../config.mjs";
import { placeAreaRegion } from "../../canvas/regions.mjs";
import { insanityBuyOff } from "../../helpers/psychology.mjs";
import {
  getActorContextualTalents,
  getActorTriggeredTalents
} from "../../helpers/talent-automation.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;
const { ActorSheetV2 } = foundry.applications.sheets;

/**
 * Shared Foundry VTT v14 ApplicationV2 base sheet for Only War Actors.
 * Strictly native DOM (zero jQuery), `standard-form`, and Active Effects V2 compatible.
 */
export default class BaseOnlyWarActorSheet extends HandlebarsApplicationMixin(ActorSheetV2) {
  static DEFAULT_OPTIONS = {
    classes: ["only-war", "sheet", "actor", "standard-form"],
    position: { width: 780, height: 760 },
    window: { resizable: true },
    form: { submitOnChange: true },
    actions: {
      rollCharacteristic: BaseOnlyWarActorSheet.#onRollCharacteristic,
      rollSkill: BaseOnlyWarActorSheet.#onRollSkill,
      rollItem: BaseOnlyWarActorSheet.#onRollItem,
      postItem: BaseOnlyWarActorSheet.#onPostItem,
      createItem: BaseOnlyWarActorSheet.#onCreateItem,
      editItem: BaseOnlyWarActorSheet.#onEditItem,
      deleteItem: BaseOnlyWarActorSheet.#onDeleteItem,
      toggleEquipped: BaseOnlyWarActorSheet.#onToggleEquipped,
      toggleStowed: BaseOnlyWarActorSheet.#onToggleStowed,
      toggleInstalled: BaseOnlyWarActorSheet.#onToggleInstalled,
      toggleOrderActive: BaseOnlyWarActorSheet.#onToggleOrderActive,
      toggleInjuryHealed: BaseOnlyWarActorSheet.#onToggleInjuryHealed,
      reloadWeapon: BaseOnlyWarActorSheet.#onReloadWeapon,
      clearWeaponJam: BaseOnlyWarActorSheet.#onClearWeaponJam,
      cycleLasMode: BaseOnlyWarActorSheet.#onCycleLasMode,
      toggleWeaponBraced: BaseOnlyWarActorSheet.#onToggleWeaponBraced,
      toggleWeaponMaximal: BaseOnlyWarActorSheet.#onToggleWeaponMaximal,
      placeWeaponRegion: BaseOnlyWarActorSheet.#onPlaceWeaponRegion,
      performFirstAid: BaseOnlyWarActorSheet.#onPerformFirstAid,
      rollFear: BaseOnlyWarActorSheet.#onRollFear,
      rollTrauma: BaseOnlyWarActorSheet.#onRollTrauma,
      rollMalignancy: BaseOnlyWarActorSheet.#onRollMalignancy,
      rollMutation: BaseOnlyWarActorSheet.#onRollMutation,
      buyOffInsanity: BaseOnlyWarActorSheet.#onBuyOffInsanity,
      spendFateHeal: BaseOnlyWarActorSheet.#onSpendFateHeal,
      spendFateInit: BaseOnlyWarActorSheet.#onSpendFateInit,
      resetRoundState: BaseOnlyWarActorSheet.#onResetRoundState,
      toggleSustainedPower: BaseOnlyWarActorSheet.#onToggleSustainedPower,
      useConsumable: BaseOnlyWarActorSheet.#onUseConsumable,
      dropRucksack: BaseOnlyWarActorSheet.#onDropRucksack,
      triggerTalent: BaseOnlyWarActorSheet.#onTriggerTalent,
      activateSpecialty: BaseOnlyWarActorSheet.#onActivateSpecialty,
      spawnCompanion: BaseOnlyWarActorSheet.#onSpawnCompanion,
      createEffect: BaseOnlyWarActorSheet.#onCreateEffect,
      editEffect: BaseOnlyWarActorSheet.#onEditEffect,
      toggleEffect: BaseOnlyWarActorSheet.#onToggleEffect,
      deleteEffect: BaseOnlyWarActorSheet.#onDeleteEffect,
      rollLogistics: BaseOnlyWarActorSheet.#onRollLogistics,
      rollRequisition: BaseOnlyWarActorSheet.#onRollRequisition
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

  /** @override — Bind live instant sheet search/filter input (`[data-ow-sheet-search]`)! */
  async _onRender(context, options) {
    await super._onRender?.(context, options);
    const searchInput = this.element?.querySelector?.("[data-ow-sheet-search]");
    if (searchInput && !searchInput._owBound) {
      searchInput._owBound = true;
      searchInput.addEventListener("input", () => {
        const q = searchInput.value.trim().toLowerCase();
        for (const row of this.element.querySelectorAll(".ow-item-row, .ow-skill-row")) {
          const text = (row.textContent || "").toLowerCase();
          row.style.display = (!q || text.includes(q)) ? "" : "none";
        }
      });
    }
  }

  /** @override */
  _onFirstRender(context, options) {
    super._onFirstRender(context, options);
    this._createContextMenu(
      () => [
        {
          label: "ONLY_WAR.ActionMenu.postToChat",
          icon: "fa-solid fa-comment",
          onClick: (_event, target) => {
            const item = this._getEmbeddedItem(target);
            item?.postToChat();
          }
        },
        {
          label: "ONLY_WAR.ActionMenu.edit",
          icon: "fa-solid fa-pen-to-square",
          onClick: (_event, target) => {
            const item = this._getEmbeddedItem(target);
            item?.sheet?.render({ force: true });
          }
        },
        {
          label: "ONLY_WAR.ActionMenu.delete",
          icon: "fa-solid fa-trash",
          visible: () => this.isEditable,
          onClick: async (_event, target) => {
            const item = this._getEmbeddedItem(target);
            await item?.deleteDialog();
          }
        }
      ],
      ".ow-item-row",
      { fixed: true }
    );
  }

  /**
   * Helper to resolve an embedded Item from any descendant or row element.
   */
  _getEmbeddedItem(target) {
    const itemId = target?.closest("[data-item-id]")?.dataset?.itemId;
    return itemId ? this.actor.items.get(itemId) : null;
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.actor = this.actor;
    context.system = this.actor.system;
    context.sourceSystem = this.actor._source.system;
    context.systemFields = this.actor.system.schema.fields;
    context.config = ONLY_WAR;
    context.isGM = Boolean(game.user?.isGM);

    // Group embedded Items by subtype
    const sortedItems = [...this.actor.items].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
    const itemsByType = {
      skill: [],
      talent: [],
      trait: [],
      order: [],
      psychicPower: [],
      weapon: [],
      ammunition: [],
      armour: [],
      gear: [],
      cybernetic: [],
      modification: [],
      specialty: [],
      regimentOption: [],
      injury: []
    };
    for (const item of sortedItems) {
      if (item.type in itemsByType) itemsByType[item.type].push(item);
    }
    context.itemsByType = itemsByType;

    // Prepare characteristics view if Creature Actor
    if (this.actor.system.characteristics) {
      context.characteristicsList = ONLY_WAR.CHARACTERISTIC_KEYS.map(key => {
        const meta = ONLY_WAR.CHARACTERISTICS[key];
        const ch = this.actor.system.characteristics[key];
        const src = this.actor._source.system.characteristics?.[key] ?? ch;
        return {
          key,
          label: meta.label,
          abbr: meta.abbr,
          bonusAbbr: meta.bonusAbbr,
          base: src.base,
          advance: src.advance,
          advanceBonus: src.advance * 5,
          modifier: src.modifier,
          damage: src.damage,
          total: ch.total,
          bonus: ch.bonus,
          unnatural: ch.unnatural,
          matchingAptitudes: ch.matchingAptitudes ?? 0,
          nextStepXpCost: ch.nextStepXpCost ?? null
        };
      });
    }

    if (this.actor.system.armour && ONLY_WAR.HIT_LOCATION_KEYS.every(k => k in this.actor.system.armour)) {
      context.hitLocationsView = ONLY_WAR.HIT_LOCATION_KEYS.map(loc => ({
        key: loc,
        label: ONLY_WAR.HIT_LOCATIONS[loc].label,
        ...this.actor.system.armour[loc]
      }));
    }

    // Active Effects V2 list & Stage 8 automation views
    context.effects = [...(this.actor.effects ?? [])];
    context.triggeredTalents = getActorTriggeredTalents(this.actor);
    context.contextualTalents = getActorContextualTalents(this.actor);
    context.sustainedSet = new Set(this.actor.system?.psy?.sustained ?? []);

    return context;
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (context.tabs && partId in context.tabs) {
      context.tab = context.tabs[partId];
    }
    return context;
  }

  /* -------------------------------------------- */
  /*  Action Handlers (native DOM, zero jQuery)   */
  /* -------------------------------------------- */

  static async #onRollCharacteristic(_event, target) {
    const key = target.dataset.characteristic;
    if (key) await this.actor.rollCharacteristic(key);
  }

  static async #onRollSkill(_event, target) {
    const skillKey = target.dataset.skill;
    const spec = target.dataset.specialization ?? "";
    if (skillKey) await this.actor.rollSkill(skillKey, { specialization: spec });
  }

  static async #onRollItem(_event, target) {
    const item = this._getEmbeddedItem(target);
    await item?.roll();
  }

  static async #onPostItem(_event, target) {
    const item = this._getEmbeddedItem(target);
    await item?.postToChat();
  }

  static async #onCreateItem(_event, target) {
    if (!this.isEditable) return;
    const type = target.dataset.type || "gear";
    const defaultName = `${game.i18n.localize("ONLY_WAR.Sheet.newItem")}: ${game.i18n.localize(`TYPES.Item.${type}`)}`;
    await Item.implementation.create({ name: defaultName, type }, { parent: this.actor });
  }

  static async #onEditItem(_event, target) {
    const item = this._getEmbeddedItem(target);
    item?.sheet?.render({ force: true });
  }

  static async #onDeleteItem(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    await item?.deleteDialog();
  }

  static async #onToggleEquipped(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item && "equipped" in item.system) {
      await item.update({ "system.equipped": !item.system.equipped });
    }
  }

  static async #onToggleStowed(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item && "stowed" in item.system) {
      await item.update({ "system.stowed": !item.system.stowed });
    }
  }

  static async #onToggleInstalled(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item && item.type === "cybernetic") {
      await item.update({ "system.installed": !item.system.installed });
    }
  }

  static async #onToggleOrderActive(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item && item.type === "order") {
      if (this.actor.toggleOrderEffect) await this.actor.toggleOrderEffect(item);
      else await item.update({ "system.active": !item.system.active });
    }
  }

  static async #onToggleSustainedPower(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item && item.type === "psychicPower") {
      await this.actor.toggleSustainedPower?.(item.id);
    }
  }

  static async #onUseConsumable(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item) await this.actor.useConsumableOrGadget?.(item.id);
  }

  static async #onDropRucksack() {
    if (!this.isEditable) return;
    await this.actor.dropRucksack?.();
  }

  static async #onTriggerTalent(_event, target) {
    const slug = target.dataset.slug;
    if (slug) await this.actor.triggerTalentAction?.(slug);
  }

  static async #onActivateSpecialty() {
    await this.actor.activateSpecialtyAbility?.();
  }

  static async #onSpawnCompanion() {
    if (!this.isEditable) return;
    await this.actor.spawnCompanion?.();
  }

  static async #onToggleInjuryHealed(_event, target) {
    if (!this.isEditable) return;
    const item = this._getEmbeddedItem(target);
    if (item && item.type === "injury") {
      await item.update({ "system.healed": !item.system.healed });
    }
  }

  static async #onReloadWeapon(_event, target) {
    if (!this.isEditable) return;
    const weapon = this._getEmbeddedItem(target);
    if (!weapon || weapon.type !== "weapon") return;
    await weapon.update({
      "system.clip.value": weapon.system.clip.max,
      "system.jammed": false
    });
  }

  static async #onClearWeaponJam(_event, target) {
    if (!this.isEditable) return;
    const weapon = this._getEmbeddedItem(target);
    if (!weapon || weapon.type !== "weapon") return;
    await weapon.update({ "system.jammed": false });
  }

  static async #onCycleLasMode(_event, target) {
    if (!this.isEditable) return;
    const weapon = this._getEmbeddedItem(target);
    if (!weapon || weapon.type !== "weapon") return;
    const order = ["standard", "overcharge", "overload"];
    const idx = order.indexOf(weapon.system.lasMode);
    const next = order[(idx + 1) % order.length];
    await weapon.update({ "system.lasMode": next });
  }

  static async #onToggleWeaponBraced(_event, target) {
    if (!this.isEditable) return;
    const weapon = this._getEmbeddedItem(target);
    if (!weapon || weapon.type !== "weapon") return;
    await weapon.update({ "system.braced": !weapon.system.braced });
  }

  static async #onToggleWeaponMaximal(_event, target) {
    if (!this.isEditable) return;
    const weapon = this._getEmbeddedItem(target);
    if (!weapon || weapon.type !== "weapon") return;
    await weapon.update({ "system.maximalActive": !weapon.system.maximalActive });
  }

  static async #onPerformFirstAid() {
    await this.actor.performFirstAid?.();
  }

  static async #onRollFear() {
    await this.actor.rollFear?.(1);
  }

  static async #onRollTrauma() {
    await this.actor.rollTrauma?.();
  }

  static async #onRollMalignancy() {
    await this.actor.rollMalignancy?.();
  }

  static async #onRollMutation() {
    await this.actor.rollMutation?.();
  }

  /**
   * «Избавление от очков безумия» (Core ch. IX): 100 XP per Insanity Point, never below the
   * current degree; confession removes an extra point per 100 XP.
   */
  static async #onBuyOffInsanity() {
    if (!this.isEditable || this.actor.type !== "character") return;
    const sys = this.actor.system;
    const L = key => game.i18n.localize(key);
    const squadConfessor = game.actors?.some?.(a => a.type === "character" && a.hasTalent?.("sh-confessor")) ?? false;
    const { DialogV2 } = foundry.applications.api;
    const result = await DialogV2.prompt({
      window: { title: `${this.actor.name} — ${L("ONLY_WAR.Psychology.buyOff")}` },
      content: `<div class="only-war ow-dialog-fields">
        <p>${L("ONLY_WAR.Psychology.buyOffHint")}</p>
        <div class="form-group"><label>${L("ONLY_WAR.Psychology.buyOffXp")}</label>
          <div class="form-fields"><input type="number" name="xp" value="100" min="100" step="100"></div></div>
        <div class="form-group"><label>${L("ONLY_WAR.Psychology.confession")}</label>
          <div class="form-fields"><input type="checkbox" name="confession"${squadConfessor ? " checked" : ""}></div></div>
      </div>`,
      ok: {
        label: L("ONLY_WAR.Psychology.buyOff"),
        callback: (_ev, btn) => ({
          xp: Number(btn.form.elements.xp.value || 0),
          confession: btn.form.elements.confession.checked
        })
      },
      rejectClose: false
    });
    if (!result) return;
    const xpBudget = Math.min(result.xp, sys.experience.available);
    const { points, xp } = insanityBuyOff({ insanityPoints: sys.insanity.points, xp: xpBudget, confession: result.confession });
    if (points <= 0) {
      ui.notifications.warn(L("ONLY_WAR.Psychology.buyOffNothing"));
      return;
    }
    await this.actor.update({
      "system.insanity.points": sys.insanity.points - points,
      "system.experience.manualAdjustment": (this.actor._source.system.experience.manualAdjustment ?? 0) + xp,
      "system.experience.log": [...foundry.utils.deepClone(this.actor._source.system.experience.log ?? []), {
        id: foundry.utils.randomID(),
        type: "insanity",
        label: game.i18n.localize("ONLY_WAR.Psychology.buyOffLog", { points }),
        cost: xp,
        timestamp: Date.now()
      }]
    });
    ui.notifications.info(game.i18n.localize("ONLY_WAR.Psychology.buyOffDone", { name: this.actor.name, points, xp }));
  }

  static async #onSpendFateHeal() {
    if (!this.isEditable) return;
    await this.actor.spendFate?.("healWounds");
  }

  static async #onSpendFateInit() {
    if (!this.isEditable) return;
    await this.actor.spendFate?.("initiative10");
  }

  static async #onResetRoundState() {
    if (!this.isEditable) return;
    await this.actor.onCombatTurnStart?.();
  }

  static async #onPlaceWeaponRegion(_event, target) {
    const weapon = this._getEmbeddedItem(target);
    if (!weapon) return;
    const q = weapon.system.effectiveQualities ?? weapon.system.qualities ?? {};
    if (q.spray) {
      await placeAreaRegion({
        shapeType: "cone",
        radiusMeters: weapon.system.effectiveRange || 30,
        angle: 30,
        label: weapon.name
      });
    } else {
      const r = q.blast?.value || q.smoke?.value || 3;
      await placeAreaRegion({
        shapeType: "circle",
        radiusMeters: r,
        label: weapon.name
      });
    }
  }

  static async #onCreateEffect() {
    if (!this.isEditable) return;
    await ActiveEffect.implementation.create(
      {
        name: game.i18n.localize("ONLY_WAR.Sheet.newEffect"),
        img: "icons/svg/aura.svg",
        system: { changes: [] }
      },
      { parent: this.actor }
    );
  }

  static async #onEditEffect(_event, target) {
    const effectId = target.closest("[data-effect-id]")?.dataset?.effectId;
    const effect = effectId ? this.actor.effects.get(effectId) : null;
    effect?.sheet?.render({ force: true });
  }

  static async #onToggleEffect(_event, target) {
    if (!this.isEditable) return;
    const effectId = target.closest("[data-effect-id]")?.dataset?.effectId;
    const effect = effectId ? this.actor.effects.get(effectId) : null;
    if (effect) await effect.update({ disabled: !effect.disabled });
  }

  static async #onDeleteEffect(_event, target) {
    if (!this.isEditable) return;
    const effectId = target.closest("[data-effect-id]")?.dataset?.effectId;
    const effect = effectId ? this.actor.effects.get(effectId) : null;
    await effect?.deleteDialog();
  }

  static async #onRollLogistics() {
    await this.actor.rollLogistics();
  }

  static async #onRollRequisition() {
    await this.actor.rollRequisition();
  }
}
