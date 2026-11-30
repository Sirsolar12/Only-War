const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 11 — Collapsible Side Squad HUD (`ApplicationV2`).
 * Shows live cards for all Squad Guardsmen & Vehicles (Wounds/SI, Fatigue, Fate, Comrade & <=10m Cohesion).
 */
export default class SquadHudApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "ow-squad-hud",
    classes: ["only-war", "ow-squad-hud"],
    tag: "aside",
    position: { width: 320, height: 520 },
    window: {
      icon: "fa-solid fa-people-group",
      title: "ONLY_WAR.HUD.squadTitle",
      minimizable: true,
      resizable: true
    },
    actions: {
      openMemberSheet: SquadHudApp.#onOpenMemberSheet,
      focusMemberToken: SquadHudApp.#onFocusMemberToken
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/hud/squad-hud.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const chars = [...(globalThis.game?.actors ?? [])].filter(a => a.type === "character" && a.hasPlayerOwner);
    const fallbackChars = chars.length > 0
      ? chars
      : [...(globalThis.game?.actors ?? [])].filter(a => a.type === "character").slice(0, 8);

    context.members = fallbackChars.map(a => {
      const activeOrder = [...a.items].find(i => i.type === "order" && i.system.active);
      return {
        id: a.id,
        name: a.name,
        wounds: `${a.system.wounds.value}/${a.system.wounds.max}`,
        fatigue: `${a.system.fatigue.value}/${a.system.fatigue.max}`,
        fate: `${a.system.fate.value}/${a.system.fate.max}`,
        comradeName: a.system.comrade?.name || "—",
        inCohesion: Boolean(a.system.comrade?.inCohesion),
        activeOrderName: activeOrder?.name || ""
      };
    });
    return context;
  }

  static #onOpenMemberSheet(_event, target) {
    const actor = globalThis.game?.actors?.get?.(target.dataset.actorId);
    actor?.sheet?.render({ force: true });
  }

  static #onFocusMemberToken(_event, target) {
    const actor = globalThis.game?.actors?.get?.(target.dataset.actorId);
    const tok = actor?.getActiveTokens?.()?.[0];
    if (tok && globalThis.canvas) {
      tok.control({ releaseOthers: true });
      globalThis.canvas.animatePan?.({ x: tok.center.x, y: tok.center.y });
    }
  }
}
