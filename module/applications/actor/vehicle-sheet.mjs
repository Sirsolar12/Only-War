import { ONLY_WAR } from "../../config.mjs";
import { placeAreaRegion } from "../../canvas/regions.mjs";
import { evaluateD100 } from "../../helpers/rules.mjs";
import {
  computeCarpetBombChain,
  computeDisembarkPositions,
  lookupOutOfControlTable823,
  resolveGForceTest,
  resolveRamOrTankShock,
  resolveWatercraftHullBreach
} from "../../helpers/vehicle-combat.mjs";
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
      rollConstructionTest: VehicleSheet.#onRollConstructionTest,
      evasiveManoeuvre: VehicleSheet.#onEvasiveManoeuvre,
      ramAttack: VehicleSheet.#onRamAttack,
      damageControl: VehicleSheet.#onDamageControl,
      embarkSelected: VehicleSheet.#onEmbarkSelected,
      disembarkAll: VehicleSheet.#onDisembarkAll,
      popCountermeasures: VehicleSheet.#onPopCountermeasures,
      rollGForce: VehicleSheet.#onRollGForce,
      carpetBomb: VehicleSheet.#onCarpetBomb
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
    const passengerRows = [];
    for (const uuid of this.actor.system.passengers ?? []) {
      const pActor = await fromUuid(uuid);
      passengerRows.push({ uuid, name: pActor?.name ?? uuid });
    }
    context.passengerRows = passengerRows;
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

  /** @override — Drag-and-Drop an Actor directly onto Crew or Passenger manifest! */
  async _onDropActor(event, actor) {
    if (!this.isEditable || !actor) return super._onDropActor?.(event, actor);
    const crewRow = event.target?.closest?.("[data-crew-index]");
    if (crewRow) {
      const idx = Number(crewRow.dataset.crewIndex);
      const crew = foundry.utils.deepClone(this.actor._source.system.crew ?? []);
      if (crew[idx]) {
        crew[idx].actorUuid = actor.uuid;
        await this.actor.update({ "system.crew": crew });
        return actor;
      }
    }
    const curPassengers = [...(this.actor.system.passengers ?? [])];
    if (!curPassengers.includes(actor.uuid)) {
      curPassengers.push(actor.uuid);
      await this.actor.update({ "system.passengers": curPassengers });
    }
    return actor;
  }

  static async #onEvasiveManoeuvre() {
    const slot = this.actor.system.crew?.[0];
    const manMod = this.actor.system.effectiveManoeuvrability ?? 0;
    const crewActor = slot?.actorUuid ? await fromUuid(slot.actorUuid) : null;
    let success = false;
    if (crewActor) {
      const msg = await crewActor.rollSkill(slot.skillKey || "operate", { situationalMod: manMod, skipDialog: true });
      success = Boolean(msg?.getFlag("only-war", "state")?.success);
    } else {
      const roll = await new Roll("1d100").evaluate();
      success = roll.total <= Math.max(1, Math.min(100, Number(slot?.fallbackTarget || 35) + manMod));
    }

    if (!success) {
      const d10 = await new Roll("1d10").evaluate();
      const ooc = lookupOutOfControlTable823(d10.total);
      const updates = { "system.status.outOfControl": true };
      if (ooc.immobilised) updates["system.status.immobilised"] = true;
      if (ooc.nextSpeedState) updates["system.speed.currentState"] = ooc.nextSpeedState;
      await this.actor.update(updates);
      await ChatMessage.implementation.create({
        speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
        content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${this.actor.name} — ${ooc.title} (${d10.total})</h3></header></div>`
      });
    }
  }

  static async #onRamAttack() {
    const ram = resolveRamOrTankShock({
      frontArmour: this.actor.system.effectiveArmour?.front ?? this.actor.system.armour.front,
      metersMoved: this.actor.system.speed?.tactical ?? 15,
      vehicleSize: this.actor.system.size ?? 7,
      isWalker: this.actor.system.locomotion === "walker"
    });
    const roll = await new Roll(ram.damageFormula).evaluate();
    await roll.toMessage({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this.actor }),
      flavor: `${this.actor.name} — ${game.i18n.localize("ONLY_WAR.Vehicle.ramAttack")} (${game.i18n.localize("ONLY_WAR.Roll.penAbbr")} ${ram.penetration})`
    });
  }

  static async #onDamageControl() {
    if (!this.isEditable) return;
    const updates = {
      "system.status.onFire": false,
      "system.status.outOfControl": false
    };
    if (this.actor.system.sinkingProgress > 0) {
      const res = resolveWatercraftHullBreach({
        currentSinkingProgress: this.actor.system.sinkingProgress,
        hullBreached: false,
        damageControlSuccess: true
      });
      updates["system.sinkingProgress"] = res.sinkingProgress;
    }
    await this.actor.update(updates);
  }

  static async #onEmbarkSelected() {
    if (!this.isEditable) return;
    const controlled = canvas?.tokens?.controlled ?? [];
    const cur = new Set(this.actor.system.passengers ?? []);
    for (const tok of controlled) {
      if (tok.actor && tok.actor.uuid !== this.actor.uuid) {
        cur.add(tok.actor.uuid);
        await tok.document.update({ hidden: true });
      }
    }
    await this.actor.update({ "system.passengers": [...cur] });
  }

  static async #onDisembarkAll() {
    if (!this.isEditable) return;
    const passengers = [...(this.actor.system.passengers ?? [])];
    const vehTok = this.actor.getActiveTokens?.()?.[0];
    if (vehTok && canvas?.scene && passengers.length > 0) {
      const coords = computeDisembarkPositions(
        vehTok.center ?? { x: vehTok.document.x, y: vehTok.document.y },
        vehTok.document.rotation ?? 0,
        passengers.length,
        canvas.grid?.size || 100
      );
      for (let i = 0; i < passengers.length; i += 1) {
        const pActor = await fromUuid(passengers[i]);
        const existingTok = pActor?.getActiveTokens?.()?.[0];
        if (existingTok) {
          await existingTok.document.update({ x: coords[i].x, y: coords[i].y, hidden: false });
        }
      }
    }
    await this.actor.update({ "system.passengers": [] });
  }

  static async #onPopCountermeasures() {
    if (!this.isEditable) return;
    const cur = this.actor.system.flight?.countermeasures ?? 0;
    if (cur <= 0) return;
    await this.actor.update({ "system.flight.countermeasures": cur - 1 });
    ui?.notifications?.info(`${this.actor.name}: ${game.i18n.localize("ONLY_WAR.Sheet.countermeasures")} (${cur - 1})`);
  }

  static async #onRollGForce() {
    const pilotSlot = this.actor.system.crew?.[0];
    const pilot = pilotSlot?.actorUuid ? await fromUuid(pilotSlot.actorUuid) : null;
    const roll = await new Roll("1d100").evaluate();
    const tTotal = pilot?.system?.characteristics?.t?.total ?? 40;
    const gf = resolveGForceTest({
      toughnessTotal: tTotal,
      gForcePenalty: this.actor.system.flight?.gForcePenalty ?? -10,
      rollTotal: roll.total
    });
    if (!gf.passed && pilot?.system?.fatigue) {
      await pilot.update({ "system.fatigue.value": (pilot.system.fatigue.value ?? 0) + gf.fatigueInflicted });
    }
  }

  static async #onCarpetBomb() {
    const vehTok = this.actor.getActiveTokens?.()?.[0];
    const startPos = vehTok?.center ?? { x: 800, y: 800 };
    const heading = vehTok?.document?.rotation ?? 0;
    const pts = computeCarpetBombChain({ startPos, headingDeg: heading, bombCount: 3, spacingPixels: 160 });
    for (const pt of pts) {
      await placeAreaRegion({
        shapeType: "circle",
        radiusMeters: 5,
        origin: pt,
        color: "#f97316",
        label: `${this.actor.name} — Bomb`
      });
    }
  }
}
