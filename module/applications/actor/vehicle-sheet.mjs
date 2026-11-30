import { ONLY_WAR } from "../../config.mjs";
import { evaluateD100 } from "../../helpers/rules.mjs";
import BaseOnlyWarActorSheet from "./base-actor-sheet.mjs";

/**
 * Foundry VTT v14 ApplicationV2 Sheet for Ground Vehicles, Walkers, Skimmers,
 * Aeronautica Imperialis Aircraft, Artillery, and Fortifications (`vehicle`).
 */
export default class VehicleSheet extends BaseOnlyWarActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["vehicle"],
    position: { width: 760, height: 720 },
    actions: {
      addCrewSlot: VehicleSheet.#onAddCrewSlot,
      removeCrewSlot: VehicleSheet.#onRemoveCrewSlot,
      rollCrewTest: VehicleSheet.#onRollCrewTest,
      rollAerialManoeuvre: VehicleSheet.#onRollAerialManoeuvre,
      rollConstructionTest: VehicleSheet.#onRollConstructionTest
    }
  };

  static PARTS = {
    header:  { template: "systems/only-war/templates/actor/vehicle-header.hbs" },
    tabs:    { template: "templates/generic/tab-navigation.hbs" },
    hull:    { template: "systems/only-war/templates/actor/vehicle-hull.hbs", scrollable: [""] },
    weapons: { template: "systems/only-war/templates/actor/vehicle-weapons.hbs", scrollable: [""] },
    crew:    { template: "systems/only-war/templates/actor/vehicle-crew.hbs", scrollable: [""] },
    notes:   { template: "systems/only-war/templates/actor/vehicle-notes.hbs", scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "hull",    icon: "fa-solid fa-truck-monster" },
        { id: "weapons", icon: "fa-solid fa-crosshairs" },
        { id: "crew",    icon: "fa-solid fa-users-gear" },
        { id: "notes",   icon: "fa-solid fa-clipboard-list" }
      ],
      initial: "hull",
      labelPrefix: "ONLY_WAR.Sheet.Tabs"
    }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    // Resolve crew linked Actor names asynchronously
    const crewRows = [];
    for (let index = 0; index < this.actor.system.crew.length; index += 1) {
      const slot = this.actor.system.crew[index];
      const crewActor = slot.actorUuid ? await fromUuid(slot.actorUuid) : null;
      crewRows.push({
        index,
        ...slot,
        actorName: crewActor?.name ?? ""
      });
    }
    context.crewRows = crewRows;
    context.vehicleSubCategories = ["trait", "modification", "injury"];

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

  static async #onAddCrewSlot() {
    if (!this.isEditable) return;
    const crew = foundry.utils.deepClone(this.actor._source.system.crew ?? []);
    crew.push({
      id: foundry.utils.randomID(8),
      role: "gunner",
      label: game.i18n.localize("ONLY_WAR.Vehicle.gunner"),
      actorUuid: null,
      skillKey: "operate",
      fallbackTarget: 35
    });
    await this.actor.update({ "system.crew": crew });
  }

  static async #onRemoveCrewSlot(_event, target) {
    if (!this.isEditable) return;
    const idx = Number(target.dataset.index);
    const crew = foundry.utils.deepClone(this.actor._source.system.crew ?? []);
    if (idx >= 0 && idx < crew.length) {
      crew.splice(idx, 1);
      await this.actor.update({ "system.crew": crew });
    }
  }

  static async #onRollCrewTest(_event, target) {
    const idx = Number(target.dataset.index);
    const slot = this.actor.system.crew[idx];
    if (!slot) return;

    const crewActor = slot.actorUuid ? await fromUuid(slot.actorUuid) : null;
    const manMod = this.actor.system.effectiveManoeuvrability ?? 0;

    if (crewActor) {
      await crewActor.rollSkill(slot.skillKey || "operate", { situationalMod: manMod });
      return;
    }

    const effectiveTarget = Math.max(1, Math.min(100, Number(slot.fallbackTarget || 35) + manMod));
    const roll = await new Roll("1d100").evaluate();
    const outcome = evaluateD100(roll.total, effectiveTarget);
    const content = await foundry.applications.handlebars.renderTemplate(
      "systems/only-war/templates/chat/test-card.hbs",
      {
        title: `${this.actor.name} — ${slot.label || slot.role}`,
        subtitle: `${game.i18n.localize("ONLY_WAR.Actor.Vehicle.FIELDS.manoeuvrability.label")}: ${manMod >= 0 ? `+${manMod}` : manMod}`,
        rollTotal: roll.total,
        effectiveTarget,
        ...outcome,
        breakdown: [],
        canFateReroll: false
      }
    );
    await roll.toMessage({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
      content
    });
  }

  static async #onRollAerialManoeuvre(_event, target) {
    const select = this.element?.querySelector("[data-aerial-manoeuvre]");
    const manoeuvreKey = target?.dataset?.manoeuvre || select?.value || "accelerate";
    const manDef = ONLY_WAR.AERIAL_MANOEUVRES[manoeuvreKey] ?? ONLY_WAR.AERIAL_MANOEUVRES.accelerate;
    const manLabel = game.i18n.localize(manDef.label);
    const manMod = (this.actor.system.effectiveManoeuvrability ?? 0)
      + Number(this.actor.system.flight?.angleBonus ?? 0)
      + Number(this.actor.system.flight?.gForcePenalty ?? 0)
      + Number(manDef.modifier ?? 0);

    const pilotSlot = this.actor.system.crew?.[0] ?? null;
    const pilotActor = pilotSlot?.actorUuid ? await fromUuid(pilotSlot.actorUuid) : null;
    if (pilotActor) {
      await pilotActor.rollSkill(pilotSlot.skillKey || "operate", { situationalMod: manMod });
      return;
    }

    const baseTarget = Number(pilotSlot?.fallbackTarget || 40);
    const effectiveTarget = Math.max(1, Math.min(100, baseTarget + manMod));
    const roll = await new Roll("1d100").evaluate();
    const outcome = evaluateD100(roll.total, effectiveTarget);
    const content = await foundry.applications.handlebars.renderTemplate(
      "systems/only-war/templates/chat/test-card.hbs",
      {
        title: `${this.actor.name} — ${manLabel}`,
        subtitle: `${game.i18n.localize("ONLY_WAR.Actor.Vehicle.FIELDS.manoeuvrability.label")}: ${manMod >= 0 ? `+${manMod}` : manMod}`,
        rollTotal: roll.total,
        effectiveTarget,
        ...outcome,
        breakdown: [],
        canFateReroll: false
      }
    );
    await roll.toMessage({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
      content
    });
  }

  static async #onRollConstructionTest() {
    if (!this.isEditable) return;
    const fort = this.actor.system.fortification;
    const diffKey = fort?.buildDifficulty || "challenging";
    const diffDef = ONLY_WAR.DIFFICULTIES[diffKey] ?? ONLY_WAR.DIFFICULTIES.challenging;
    const diffMod = Number(diffDef?.modifier ?? 0);
    const baseTarget = Number(this.actor.system.crew?.[0]?.fallbackTarget || 40);
    const effectiveTarget = Math.max(1, Math.min(100, baseTarget + diffMod));
    const roll = await new Roll("1d100").evaluate();
    const outcome = evaluateD100(roll.total, effectiveTarget);

    if (outcome.isSuccess) {
      const gained = 1 + Math.max(0, outcome.dos ?? 0);
      const cur = Number(fort?.buildSuccesses?.value ?? 0);
      const max = Math.max(1, Number(fort?.buildSuccesses?.max ?? 10));
      await this.actor.update({
        "system.fortification.buildSuccesses.value": Math.min(max, cur + gained)
      });
    }

    const content = await foundry.applications.handlebars.renderTemplate(
      "systems/only-war/templates/chat/test-card.hbs",
      {
        title: `${this.actor.name} — ${game.i18n.localize("ONLY_WAR.Sheet.constructionTest")}`,
        subtitle: `${game.i18n.localize(diffDef.label)} (${diffMod >= 0 ? `+${diffMod}` : diffMod})`,
        rollTotal: roll.total,
        effectiveTarget,
        ...outcome,
        breakdown: [],
        canFateReroll: false
      }
    );
    await roll.toMessage({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
      content
    });
  }
}
