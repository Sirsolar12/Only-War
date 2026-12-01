import { ONLY_WAR } from "../../config.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 11 — Interactive GM Screen (`Ширма Мастера`, keybinding `F10`):
 * Compact reference for all d100 Combat, Range, Cover, Lighting & Barrier rules + 1-Click launcher for every RollTable in the `tables` compendium (verbatim rulebook tables).
 */
export default class GmScreenApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "ow-gm-screen",
    classes: ["only-war", "ow-sheet", "ow-gm-screen"],
    tag: "div",
    position: { width: 820, height: 680 },
    window: {
      icon: "fa-solid fa-book-open-reader",
      title: "ONLY_WAR.GM.screenTitle",
      resizable: true
    },
    actions: {
      drawPackTable: GmScreenApp.#onDrawPackTable
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/gm/gm-screen.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    const pack = globalThis.game?.packs?.get?.("only-war.tables");
    const index = pack ? await pack.getIndex() : [];
    context.tables = [...index].map(e => ({ id: e._id, name: e.name }));
    return context;
  }

  static async #onDrawPackTable(_event, target) {
    const id = target.dataset.tableId;
    const pack = globalThis.game?.packs?.get?.("only-war.tables");
    const doc = pack && id ? await pack.getDocument(id) : null;
    if (doc?.draw) await doc.draw();
  }
}
