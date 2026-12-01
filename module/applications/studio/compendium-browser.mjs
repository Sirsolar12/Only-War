const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Pure line-list -> Foundry VTT v14 `RollTable` payload builder!
 */
export function buildRollTableFromLines(title = "Случайная таблица фронта", rawLines = "") {
  const lines = String(rawLines || "")
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  const count = Math.max(1, lines.length);

  const results = lines.map((text, idx) => ({
    type: "text",
    name: text,
    description: `<p>${text}</p>`,
    weight: 1,
    range: [idx + 1, idx + 1]
  }));

  return {
    name: title,
    formula: `1d${count}`,
    replacement: true,
    displayRoll: true,
    results
  };
}

/**
 * Stage 11 — Unified Smart Compendium Browser (all system compendium docs) + Instant RollTable Generator (`ApplicationV2`).
 */
export default class CompendiumBrowserApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.query = "";
    this.selectedPack = "all";
  }

  static DEFAULT_OPTIONS = {
    id: "ow-compendium-browser",
    classes: ["only-war", "ow-sheet", "ow-studio-app"],
    tag: "div",
    position: { width: 820, height: 700 },
    window: {
      icon: "fa-solid fa-magnifying-glass",
      title: "ONLY_WAR.Studio.browserTitle",
      resizable: true
    },
    actions: {
      applySearch: CompendiumBrowserApp.#onApplySearch,
      openCompendiumDoc: CompendiumBrowserApp.#onOpenCompendiumDoc,
      generateRollTable: CompendiumBrowserApp.#onGenerateRollTable
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/studio/compendium-browser.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const packs = [...(globalThis.game?.packs ?? [])].filter(p => p.metadata?.packageName === "only-war");
    context.packOptions = packs.map(p => ({ id: p.collection, label: p.metadata.label }));
    context.query = this.query;
    context.selectedPack = this.selectedPack;

    const q = this.query.toLowerCase();
    const entries = [];
    for (const p of packs) {
      if (this.selectedPack !== "all" && p.collection !== this.selectedPack) continue;
      const idx = await p.getIndex();
      for (const doc of idx) {
        if (q && !doc.name.toLowerCase().includes(q)) continue;
        entries.push({
          uuid: `Compendium.${p.collection}.${doc._id}`,
          name: doc.name,
          type: doc.type || p.metadata.type,
          packLabel: p.metadata.label
        });
        if (entries.length >= 120) break;
      }
      if (entries.length >= 120) break;
    }
    context.entries = entries;
    return context;
  }

  static #onApplySearch() {
    this.query = this.element?.querySelector("[name='q']")?.value?.trim() || "";
    this.selectedPack = this.element?.querySelector("[name='pack']")?.value || "all";
    this.render();
  }

  static async #onOpenCompendiumDoc(_event, target) {
    const doc = await fromUuid(target.dataset.uuid);
    doc?.sheet?.render({ force: true });
  }

  static async #onGenerateRollTable() {
    const title = this.element?.querySelector("[name='rtTitle']")?.value || "Случайная встреча";
    const lines = this.element?.querySelector("[name='rtLines']")?.value || "";
    if (!lines.trim()) return;
    const payload = buildRollTableFromLines(title, lines);
    const rt = await RollTable.implementation.create(payload);
    rt?.sheet?.render({ force: true });
  }
}
