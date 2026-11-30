import { ONLY_WAR } from "../../config.mjs";
import BaseOnlyWarActorSheet from "./base-actor-sheet.mjs";

/**
 * Foundry VTT v14 ApplicationV2 Sheet for Adversaries, Mounts, Minions, and Hordes (`npc`).
 */
export default class NpcSheet extends BaseOnlyWarActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["npc"],
    position: { width: 740, height: 740 },
    actions: {
      convertToHorde: NpcSheet.#onConvertToHorde
    }
  };

  static PARTS = {
    header: { template: "systems/only-war/templates/actor/npc-header.hbs" },
    tabs:   { template: "templates/generic/tab-navigation.hbs" },
    main:   { template: "systems/only-war/templates/actor/npc-main.hbs", scrollable: [""] },
    gear:   { template: "systems/only-war/templates/actor/npc-gear.hbs", scrollable: [""] },
    notes:  { template: "systems/only-war/templates/actor/npc-notes.hbs", scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "main",  icon: "fa-solid fa-skull" },
        { id: "gear",  icon: "fa-solid fa-swords" },
        { id: "notes", icon: "fa-solid fa-book" }
      ],
      initial: "main",
      labelPrefix: "ONLY_WAR.Sheet.Tabs"
    }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.coreSkills = Object.entries(ONLY_WAR.SKILLS)
      .filter(([, meta]) => !meta.specialist)
      .map(([key, meta]) => {
        const calc = this.actor.getSkillTarget(key);
        return {
          key,
          label: meta.label,
          rankLabel: ONLY_WAR.SKILL_RANKS[calc.rank]?.label,
          target: calc.target
        };
      });
    context.npcGearCategories = ["skill", "talent", "trait", "psychicPower", "armour", "gear"];
    return context;
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (partId === "notes") {
      const enrichOpts = {
        secrets: this.document.isOwner,
        rollData: this.actor.getRollData(),
        relativeTo: this.actor
      };
      const TextEditorImpl = foundry.applications.ux.TextEditor.implementation;
      context.enrichedSpecialRules = await TextEditorImpl.enrichHTML(this.actor.system.specialRules, enrichOpts);
      context.enrichedNotes = await TextEditorImpl.enrichHTML(this.actor.system.notes, enrichOpts);
      if (context.isGM) {
        context.enrichedGmNotes = await TextEditorImpl.enrichHTML(this.actor.system.gmNotes, enrichOpts);
      }
    }
    return context;
  }

  static async #onConvertToHorde(_event, target) {
    if (!this.isEditable) return;
    const mag = Math.max(10, Number(target.dataset.mag || 30));
    await this.actor.update({
      "system.horde.enabled": true,
      "system.horde.magnitude.value": mag,
      "system.horde.magnitude.max": mag
    });
  }
}
