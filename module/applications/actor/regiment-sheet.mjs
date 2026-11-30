import { ONLY_WAR } from "../../config.mjs";
import HighCommandVoxApp from "../command/high-command-vox.mjs";
import MunitorumCampApp from "../command/munitorum-camp.mjs";
import OperationArchitectApp from "../command/operation-architect.mjs";
import RegimentWizard from "../wizards/regiment-wizard.mjs";
import BaseOnlyWarActorSheet from "./base-actor-sheet.mjs";

/**
 * Foundry VTT v14 ApplicationV2 Sheet for the Regiment & Squad (`regiment`).
 * Implements the 12-point Regiment Creation tracker, 30-point Standard Kit,
 * Logistics Roll panel, Squad Roster (with live Comrade status), Vehicles, and Casualties Roll of Honour.
 */
export default class RegimentSheet extends BaseOnlyWarActorSheet {
  static DEFAULT_OPTIONS = {
    classes: ["regiment"],
    position: { width: 820, height: 780 },
    actions: {
      openRegimentWizard: RegimentSheet.#onOpenRegimentWizard,
      openMunitorumCamp: RegimentSheet.#onOpenMunitorumCamp,
      openOperationArchitect: RegimentSheet.#onOpenOperationArchitect,
      openHighCommandVox: RegimentSheet.#onOpenHighCommandVox,
      openActorUuid: RegimentSheet.#onOpenActorUuid,
      removeSquadMember: RegimentSheet.#onRemoveSquadMember,
      removeSquadVehicle: RegimentSheet.#onRemoveSquadVehicle,
      addCasualty: RegimentSheet.#onAddCasualty,
      removeCasualty: RegimentSheet.#onRemoveCasualty
    }
  };

  static PARTS = {
    header:   { template: "systems/only-war/templates/actor/regiment-header.hbs" },
    tabs:     { template: "templates/generic/tab-navigation.hbs" },
    doctrine: { template: "systems/only-war/templates/actor/regiment-doctrine.hbs", scrollable: [""] },
    squad:    { template: "systems/only-war/templates/actor/regiment-squad.hbs", scrollable: [""] },
    kit:      { template: "systems/only-war/templates/actor/regiment-kit.hbs", scrollable: [""] },
    history:  { template: "systems/only-war/templates/actor/regiment-history.hbs", scrollable: [""] }
  };

  static TABS = {
    primary: {
      tabs: [
        { id: "doctrine", icon: "fa-solid fa-flag" },
        { id: "squad",    icon: "fa-solid fa-people-group" },
        { id: "kit",      icon: "fa-solid fa-boxes-stacked" },
        { id: "history",  icon: "fa-solid fa-book-skull" }
      ],
      initial: "doctrine",
      labelPrefix: "ONLY_WAR.Sheet.Tabs"
    }
  };

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);

    // Characteristic modifiers view
    context.regimentCharMods = ONLY_WAR.CHARACTERISTIC_KEYS.map(key => {
      const effective = this.actor.system.effectiveCharacteristicModifiers?.[key] ?? 0;
      return {
        key,
        abbr: ONLY_WAR.CHARACTERISTICS[key].abbr,
        manual: this.actor._source.system.characteristicModifiers?.[key] ?? 0,
        effective,
        formattedEffective: effective >= 0 ? `+${effective}` : `${effective}`
      };
    });

    // Resolve Squad Members & Vehicles from stored UUIDs
    const squadMembers = [];
    for (let index = 0; index < this.actor.system.squad.members.length; index += 1) {
      const uuid = this.actor.system.squad.members[index];
      const doc = await fromUuid(uuid);
      if (!doc) continue;
      squadMembers.push({
        index,
        uuid,
        name: doc.name,
        specialty: doc.system?.specialty?.current ?? "",
        woundsValue: doc.system?.wounds?.value ?? 0,
        woundsMax: doc.system?.wounds?.max ?? 0,
        comradeName: doc.system?.comrade?.name ?? "",
        comradeStateLabel: ONLY_WAR.COMRADE_STATES[doc.system?.comrade?.state ?? "healthy"]
      });
    }
    context.squadMembers = squadMembers;

    const squadVehicles = [];
    for (let index = 0; index < this.actor.system.squad.vehicles.length; index += 1) {
      const uuid = this.actor.system.squad.vehicles[index];
      const doc = await fromUuid(uuid);
      if (!doc) continue;
      squadVehicles.push({
        index,
        uuid,
        name: doc.name,
        siValue: doc.system?.structuralIntegrity?.value ?? 0,
        siMax: doc.system?.structuralIntegrity?.max ?? 0
      });
    }
    context.squadVehicles = squadVehicles;

    // Physical kit items embedded on Regiment
    context.kitItems = [...this.actor.items].filter(i => i.type !== "regimentOption");

    return context;
  }

  /** @override */
  async _preparePartContext(partId, context, options) {
    context = await super._preparePartContext(partId, context, options);
    if (partId === "squad" || partId === "history") {
      const enrichOpts = {
        secrets: this.document.isOwner,
        rollData: this.actor.getRollData(),
        relativeTo: this.actor
      };
      const TextEditorImpl = foundry.applications.ux.TextEditor.implementation;
      if (partId === "squad") {
        context.enrichedObjectives = await TextEditorImpl.enrichHTML(this.actor.system.squad.objectives, enrichOpts);
        context.enrichedSquadNotes = await TextEditorImpl.enrichHTML(this.actor.system.squad.notes, enrichOpts);
      } else {
        context.enrichedHistory = await TextEditorImpl.enrichHTML(this.actor.system.history, enrichOpts);
        if (context.isGM) {
          context.enrichedGmNotes = await TextEditorImpl.enrichHTML(this.actor.system.gmNotes, enrichOpts);
        }
      }
    }
    return context;
  }

  /**
   * Dropping a Character or Vehicle Actor onto the Regiment Sheet adds it to the Squad Roster!
   * @override
   */
  async _onDropActor(event, actor) {
    if (!this.isEditable || !actor) return super._onDropActor(event, actor);
    if (actor.type === "character" || actor.type === "npc") {
      const members = foundry.utils.deepClone(this.actor._source.system.squad.members ?? []);
      if (!members.includes(actor.uuid)) {
        members.push(actor.uuid);
        await this.actor.update({ "system.squad.members": members });
      }
      return actor;
    }
    if (actor.type === "vehicle") {
      const vehicles = foundry.utils.deepClone(this.actor._source.system.squad.vehicles ?? []);
      if (!vehicles.includes(actor.uuid)) {
        vehicles.push(actor.uuid);
        await this.actor.update({ "system.squad.vehicles": vehicles });
      }
      return actor;
    }
    return super._onDropActor(event, actor);
  }

  static #onOpenRegimentWizard() {
    if (!this.isEditable) return;
    new RegimentWizard({ actor: this.actor }).render({ force: true });
  }

  static #onOpenMunitorumCamp() {
    new MunitorumCampApp({ regiment: this.actor }).render({ force: true });
  }

  static #onOpenOperationArchitect() {
    new OperationArchitectApp({ regiment: this.actor }).render({ force: true });
  }

  static #onOpenHighCommandVox() {
    new HighCommandVoxApp({ regiment: this.actor }).render({ force: true });
  }

  static async #onOpenActorUuid(_event, target) {
    const uuid = target.dataset.uuid;
    const doc = uuid ? await fromUuid(uuid) : null;
    doc?.sheet?.render({ force: true });
  }

  static async #onRemoveSquadMember(_event, target) {
    if (!this.isEditable) return;
    const idx = Number(target.dataset.index);
    const members = foundry.utils.deepClone(this.actor._source.system.squad.members ?? []);
    if (idx >= 0 && idx < members.length) {
      members.splice(idx, 1);
      await this.actor.update({ "system.squad.members": members });
    }
  }

  static async #onRemoveSquadVehicle(_event, target) {
    if (!this.isEditable) return;
    const idx = Number(target.dataset.index);
    const vehicles = foundry.utils.deepClone(this.actor._source.system.squad.vehicles ?? []);
    if (idx >= 0 && idx < vehicles.length) {
      vehicles.splice(idx, 1);
      await this.actor.update({ "system.squad.vehicles": vehicles });
    }
  }

  static async #onAddCasualty() {
    if (!this.isEditable) return;
    const casualties = foundry.utils.deepClone(this.actor._source.system.squad.casualties ?? []);
    casualties.push({
      name: game.i18n.localize("ONLY_WAR.Sheet.unknownSoldier"),
      role: "",
      causeOfDeath: "",
      mission: ""
    });
    await this.actor.update({ "system.squad.casualties": casualties });
  }

  static async #onRemoveCasualty(_event, target) {
    if (!this.isEditable) return;
    const idx = Number(target.dataset.index);
    const casualties = foundry.utils.deepClone(this.actor._source.system.squad.casualties ?? []);
    if (idx >= 0 && idx < casualties.length) {
      casualties.splice(idx, 1);
      await this.actor.update({ "system.squad.casualties": casualties });
    }
  }
}
