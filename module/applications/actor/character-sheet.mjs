import { ONLY_WAR } from "../../config.mjs";
import { countMatchingAptitudes, skillRankXpCost } from "../../helpers/rules.mjs";
import AdvancementManager from "../wizards/advancement-manager.mjs";
import CharacterWizard from "../wizards/character-wizard.mjs";
import BaseOnlyWarActorSheet from "./base-actor-sheet.mjs";

/**
 * Foundry VTT v14 ApplicationV2 Sheet for Player Characters (`character` — Guardsman / Support Specialist).
 */
export default class CharacterSheet extends BaseOnlyWarActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["character"],
    position: { width: 840, height: 800 },
    actions: {
      openCharacterWizard: CharacterSheet.#onOpenCharacterWizard,
      openAdvancementManager: CharacterSheet.#onOpenAdvancementManager,
      advanceCharacteristic: CharacterSheet.#onAdvanceCharacteristic,
      advanceCoreSkill: CharacterSheet.#onAdvanceCoreSkill,
      toggleAptitude: CharacterSheet.#onToggleAptitude,
      burnFate: CharacterSheet.#onBurnFate,
      rollRegimentalPay: CharacterSheet.#onRollRegimentalPay,
      addServiceEntry: CharacterSheet.#onAddServiceEntry,
      removeServiceEntry: CharacterSheet.#onRemoveServiceEntry
    }
  };

  static PARTS = {
    header:  { template: "systems/only-war/templates/actor/character-header.hbs" },
    tabs:    { template: "templates/generic/tab-navigation.hbs" },
    stats:   { template: "systems/only-war/templates/actor/character-stats.hbs", scrollable: [""] },
    combat:  { template: "systems/only-war/templates/actor/character-combat.hbs", scrollable: [""] },
    skills:  { template: "systems/only-war/templates/actor/character-skills.hbs", scrollable: [""] },
    talents: { template: "systems/only-war/templates/actor/character-talents.hbs", scrollable: [""] },
    gear:    { template: "systems/only-war/templates/actor/character-gear.hbs", scrollable: [""] },
    psykana: { template: "systems/only-war/templates/actor/character-psykana.hbs", scrollable: [""] },
    comrade: { template: "systems/only-war/templates/actor/character-comrade.hbs", scrollable: [""] },
    bio:     { template: "systems/only-war/templates/actor/character-bio.hbs", scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "stats",   icon: "fa-solid fa-user-shield" },
        { id: "combat",  icon: "fa-solid fa-crosshairs" },
        { id: "skills",  icon: "fa-solid fa-graduation-cap" },
        { id: "talents", icon: "fa-solid fa-medal" },
        { id: "gear",    icon: "fa-solid fa-backpack" },
        { id: "psykana", icon: "fa-solid fa-bolt" },
        { id: "comrade", icon: "fa-solid fa-user-group" },
        { id: "bio",     icon: "fa-solid fa-scroll" }
      ],
      initial: "stats",
      labelPrefix: "ONLY_WAR.Sheet.Tabs"
    }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    // Aptitudes checklist view
    const ownedAptitudes = this.actor.system.aptitudes ?? new Set();
    context.aptitudesList = Object.entries(ONLY_WAR.APTITUDES).map(([key, label]) => ({
      key,
      label,
      active: ownedAptitudes.has(key)
    }));

    // 28 Core Skills table + embedded specialist skills
    const coreSkills = [];
    for (const [key, meta] of Object.entries(ONLY_WAR.SKILLS)) {
      if (meta.specialist) continue;
      const calc = this.actor.getSkillTarget(key);
      const matches = countMatchingAptitudes(ownedAptitudes, meta.aptitude1, meta.aptitude2);
      const nextRank = (calc.rank ?? 0) + 1;
      coreSkills.push({
        key,
        label: meta.label,
        characteristicAbbr: ONLY_WAR.CHARACTERISTICS[meta.characteristic]?.abbr,
        rank: calc.rank,
        rankLabel: ONLY_WAR.SKILL_RANKS[calc.rank]?.label,
        target: calc.target,
        itemId: calc.item?.id ?? null,
        nextXpCost: nextRank <= 4 ? skillRankXpCost(nextRank, matches) : null
      });
    }
    context.coreSkills = coreSkills;
    context.specialistSkills = context.itemsByType.skill.filter(i => i.system.isSpecialist || ONLY_WAR.SKILLS[i.system.key]?.specialist);
    context.gearCategories = ["armour", "gear", "ammunition", "cybernetic", "modification"];

    return context;
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (partId === "bio") {
      const enrichOpts = {
        secrets: this.document.isOwner,
        rollData: this.actor.getRollData(),
        relativeTo: this.actor
      };
      const TextEditorImpl = foundry.applications.ux.TextEditor.implementation;
      context.enrichedBiography = await TextEditorImpl.enrichHTML(this.actor.system.details.biography, enrichOpts);
      context.enrichedNotes = await TextEditorImpl.enrichHTML(this.actor.system.details.notes, enrichOpts);
      if (context.isGM) {
        context.enrichedGmNotes = await TextEditorImpl.enrichHTML(this.actor.system.details.gmNotes, enrichOpts);
      }
    }
    return context;
  }

  static #onOpenCharacterWizard() {
    if (!this.isEditable) return;
    new CharacterWizard({ actor: this.actor }).render({ force: true });
  }

  static #onOpenAdvancementManager() {
    if (!this.isEditable) return;
    new AdvancementManager({ actor: this.actor }).render({ force: true });
  }

  static async #onAdvanceCharacteristic(_event, target) {
    if (!this.isEditable) return;
    const key = target.dataset.characteristic;
    const ch = this.actor.system.characteristics?.[key];
    if (!ch || ch.advance >= 4) return;
    const cost = ch.nextStepXpCost ?? 0;
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }
    const nextAdvance = ch.advance + 1;
    const log = foundry.utils.deepClone(this.actor._source.system.experience.log ?? []);
    log.push({
      id: foundry.utils.randomID(16),
      type: "characteristic",
      label: `${game.i18n.localize(ONLY_WAR.CHARACTERISTICS[key].label)} (+${nextAdvance * 5})`,
      cost,
      timestamp: Date.now()
    });
    await this.actor.update({
      [`system.characteristics.${key}.advance`]: nextAdvance,
      "system.experience.log": log
    });
  }

  static async #onAdvanceCoreSkill(_event, target) {
    if (!this.isEditable) return;
    const key = target.dataset.skill;
    const meta = ONLY_WAR.SKILLS[key];
    if (!meta) return;
    const existing = this.actor.getSkillItem(key);
    const currentRank = existing?.system.rank ?? 0;
    if (currentRank >= 4) return;
    const matches = countMatchingAptitudes(this.actor.system.aptitudes, meta.aptitude1, meta.aptitude2);
    const cost = skillRankXpCost(currentRank + 1, matches);
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }

    if (existing) {
      await existing.update({ "system.rank": currentRank + 1 });
    } else {
      await Item.implementation.create(
        {
          name: game.i18n.localize(meta.label),
          type: "skill",
          system: {
            key,
            characteristic: meta.characteristic,
            aptitude1: meta.aptitude1,
            aptitude2: meta.aptitude2,
            isSpecialist: false,
            rank: 1
          }
        },
        { parent: this.actor }
      );
    }
  }

  static async #onToggleAptitude(_event, target) {
    if (!this.isEditable) return;
    const key = target.dataset.aptitude;
    if (!key || key === "general") return;
    const next = new Set(this.actor._source.system.aptitudes ?? ["general"]);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    await this.actor.update({ "system.aptitudes": [...next] });
  }

  static async #onBurnFate() {
    if (!this.isEditable) return;
    const max = this.actor.system.fate.max;
    if (max <= 0) return;
    const confirmed = await foundry.applications.api.DialogV2.confirm({
      window: { title: game.i18n.localize("ONLY_WAR.Sheet.burnFate") },
      content: `<p>${game.i18n.localize("ONLY_WAR.Dialog.burnFateConfirm")}</p>`
    });
    if (!confirmed) return;
    const nextMax = Math.max(0, max - 1);
    await this.actor.update({
      "system.fate.max": nextMax,
      "system.fate.value": Math.min(this.actor.system.fate.value, nextMax)
    });
  }

  static async #onRollRegimentalPay() {
    if (!this.isEditable) return;
    const specName = String(this.actor.system.specialty?.current ?? "").toLowerCase();
    const rankName = String(this.actor.system.serviceRecord?.rank ?? "").toLowerCase();
    const isRemembrancer = specName.includes("летописец");

    if (isRemembrancer) {
      const roll = await new Roll("100 + 2d10").evaluate();
      const nextThrones = Number(this.actor.system.pay?.thrones ?? 0) + roll.total;
      await this.actor.update({ "system.pay.thrones": nextThrones });
      await roll.toMessage({
        speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
        flavor: `${this.actor.name} — ${game.i18n.localize("ONLY_WAR.Sheet.remembrancerStipend")} (+${roll.total})`
      });
      return;
    }

    let rankBonus = 5;
    if (specName.includes("комиссар") || rankName.includes("лейтенант") || rankName.includes("капитан")) {
      rankBonus = 25;
    } else if (specName.includes("сержант") || rankName.includes("сержант") || rankName.includes("капрал")) {
      rankBonus = 15;
    }
    const roll = await new Roll(`2d10 + ${rankBonus}`).evaluate();
    const nextScrip = Number(this.actor.system.pay?.scrip ?? 0) + roll.total;
    await this.actor.update({ "system.pay.scrip": nextScrip });
    await roll.toMessage({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
      flavor: `${this.actor.name} — ${game.i18n.localize("ONLY_WAR.Sheet.regimentalPayRoll")} (+${roll.total})`
    });
  }

  static async #onAddServiceEntry(_event, target) {
    if (!this.isEditable) return;
    const listKey = target.dataset.list;
    if (!["medals", "punishments", "fallenComrades"].includes(listKey)) return;

    const inputEl = this.element?.querySelector(`[data-service-input="${listKey}"]`);
    const text = String(target.dataset.entryText ?? inputEl?.value ?? "").trim();
    if (!text) return;

    const current = foundry.utils.deepClone(this.actor._source.system.serviceRecord?.[listKey] ?? []);
    if (listKey === "fallenComrades") {
      const causeEl = this.element?.querySelector('[data-service-input="fallenCause"]');
      current.push({
        name: text,
        causeOfDeath: String(target.dataset.cause ?? causeEl?.value ?? "").trim(),
        mission: ""
      });
      if (causeEl) causeEl.value = "";
    } else {
      current.push(text);
    }
    if (inputEl) inputEl.value = "";
    await this.actor.update({ [`system.serviceRecord.${listKey}`]: current });
  }

  static async #onRemoveServiceEntry(_event, target) {
    if (!this.isEditable) return;
    const listKey = target.dataset.list;
    const idx = Number(target.dataset.index);
    if (!["medals", "punishments", "fallenComrades"].includes(listKey)) return;
    const current = foundry.utils.deepClone(this.actor._source.system.serviceRecord?.[listKey] ?? []);
    if (idx >= 0 && idx < current.length) {
      current.splice(idx, 1);
      await this.actor.update({ [`system.serviceRecord.${listKey}`]: current });
    }
  }
}
