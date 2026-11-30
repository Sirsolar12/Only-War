import { ONLY_WAR } from "../../config.mjs";
import { loadPackDocuments } from "../../helpers/compendium-loader.mjs";
import { evaluateRegimentBuild } from "../../helpers/wizard-logic.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Interactive Foundry VTT v14 ApplicationV2 Wizard for Regiment & Standard Kit Creation (Chapter II).
 */
export default class RegimentWizard extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} [options]
   * @param {Actor|null} [options.actor=null] - Optional existing `regiment` Actor to configure
   */
  constructor(options = {}) {
    super(options);
    this.actor = options.actor ?? null;
    this.step = 1;
    this._catalogLoaded = false;
    this._regimentOptions = [];
    this._armouryItems = [];

    this.wizardState = {
      name: this.actor?.name ?? game.i18n.localize("ONLY_WAR.Wizard.Regiment.defaultName"),
      number: this.actor?.system?.number || "412-й",
      motto: this.actor?.system?.motto ?? "",
      commanderName: this.actor?.system?.commanderName ?? "",
      baseBudget: this.actor?.system?.creation?.budget ?? 12,
      bonusPoints: this.actor?.system?.creation?.bonusPoints ?? 0,
      homeWorldSlug: "imperial-world",
      homeWorldChoices: ["bs"],
      commanderSlug: "commander-phlegmatic",
      regimentTypeSlug: "line-infantry",
      doctrineSlugs: new Set(["sharpshooters"]),
      drawbackSlugs: new Set(),
      convertRemainingToKit: true,
      kitQuantities: new Map(),
      kitSearch: "",
      bookFilter: "all"
    };

    this._hydrateFromActor();
  }

  static DEFAULT_OPTIONS = {
    id: "only-war-regiment-wizard",
    tag: "div",
    classes: ["only-war", "ow-wizard", "ow-regiment-wizard"],
    position: { width: 860, height: 760 },
    window: {
      icon: "fa-solid fa-flag",
      resizable: true,
      title: "ONLY_WAR.Wizard.Regiment.title"
    },
    actions: {
      goStep: RegimentWizard.#onGoStep,
      prevStep: RegimentWizard.#onPrevStep,
      nextStep: RegimentWizard.#onNextStep,
      selectSingleOption: RegimentWizard.#onSelectSingleOption,
      toggleMultiOption: RegimentWizard.#onToggleMultiOption,
      toggleHomeWorldChar: RegimentWizard.#onToggleHomeWorldChar,
      setBookFilter: RegimentWizard.#onSetBookFilter,
      toggleConvertKit: RegimentWizard.#onToggleConvertKit,
      adjustKitItem: RegimentWizard.#onAdjustKitItem,
      applyRegiment: RegimentWizard.#onApplyRegiment
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/wizards/regiment-wizard.hbs",
      scrollable: [".ow-wizard-body"]
    }
  };

  _hydrateFromActor() {
    if (!this.actor?.items) return;
    const embedded = [...this.actor.items];
    const hasRegimentOptions = embedded.some(i => i.type === "regimentOption");
    if (!hasRegimentOptions) return;

    const doctrineSlugs = new Set();
    const drawbackSlugs = new Set();
    const kitQuantities = new Map();

    for (const item of embedded) {
      const slug = item.system?.slug;
      if (!slug) continue;
      if (item.type === "regimentOption") {
        const optType = item.system.optionType;
        if (optType === "homeWorld") this.wizardState.homeWorldSlug = slug;
        else if (optType === "commandingOfficer") this.wizardState.commanderSlug = slug;
        else if (optType === "regimentType") this.wizardState.regimentTypeSlug = slug;
        else if (optType === "drawback") drawbackSlugs.add(slug);
        else doctrineSlugs.add(slug);
      } else if (item.system?.standardKit) {
        kitQuantities.set(slug, Math.max(1, Number(item.system.quantity ?? 1)));
      }
    }

    this.wizardState.doctrineSlugs = doctrineSlugs;
    this.wizardState.drawbackSlugs = drawbackSlugs;
    this.wizardState.kitQuantities = kitQuantities;

    const manualMods = this.actor._source?.system?.characteristicModifiers ?? {};
    const pickedChars = ONLY_WAR.CHARACTERISTIC_KEYS.filter(k => Number(manualMods[k] ?? 0) > 0);
    if (pickedChars.length) this.wizardState.homeWorldChoices = pickedChars;
  }

  async _ensureCatalogs() {
    if (this._catalogLoaded) return;
    this._regimentOptions = await loadPackDocuments("regiment-options", { types: "regimentOption" });
    const armoury = await loadPackDocuments("armoury", {
      types: ["weapon", "armour", "gear", "ammunition", "modification", "cybernetic"]
    });
    this._armouryItems = armoury
      .filter(i => Number(i.system?.kitPointCost ?? 0) > 0)
      .sort((a, b) => a.system.kitPointCost - b.system.kitPointCost || a.name.localeCompare(b.name, "ru"));
    this._catalogLoaded = true;
  }

  _selectedOptionDocs() {
    const bySlug = new Map(this._regimentOptions.map(d => [d.system.slug, d]));
    const selected = [];
    for (const slug of [
      this.wizardState.homeWorldSlug,
      this.wizardState.commanderSlug,
      this.wizardState.regimentTypeSlug
    ]) {
      const doc = bySlug.get(slug);
      if (doc) selected.push(doc);
    }
    for (const slug of this.wizardState.doctrineSlugs) {
      const doc = bySlug.get(slug);
      if (doc) selected.push(doc);
    }
    for (const slug of this.wizardState.drawbackSlugs) {
      const doc = bySlug.get(slug);
      if (doc) selected.push(doc);
    }
    return selected;
  }

  _computeChosenCharBonuses(homeWorldDoc) {
    const bonuses = {};
    const group = homeWorldDoc?.system?.characteristicChoices?.[0];
    if (!group) return bonuses;
    const valid = this.wizardState.homeWorldChoices
      .filter(k => group.options.includes(k))
      .slice(0, group.count);
    for (const k of valid) bonuses[k] = Number(group.amount ?? 3);
    return bonuses;
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    await this._ensureCatalogs();

    const bookFilter = this.wizardState.bookFilter || "all";
    const byType = type =>
      this._regimentOptions
        .filter(d => d.system.optionType === type)
        .map(doc => {
          const book = doc.system?.source?.book || "core";
          const selected =
            (type === "homeWorld" && this.wizardState.homeWorldSlug === doc.system.slug)
            || (type === "commandingOfficer" && this.wizardState.commanderSlug === doc.system.slug)
            || (type === "regimentType" && this.wizardState.regimentTypeSlug === doc.system.slug)
            || this.wizardState.doctrineSlugs.has(doc.system.slug)
            || this.wizardState.drawbackSlugs.has(doc.system.slug);
          return {
            slug: doc.system.slug,
            name: doc.name,
            book,
            bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
            cost: doc.system.cost,
            absCost: Math.abs(doc.system.cost),
            description: doc.system.description,
            skills: doc.system.skills,
            talents: doc.system.talents,
            kitItems: doc.system.kitItems,
            selected
          };
        })
        .filter(entry => entry.selected || bookFilter === "all" || entry.book === bookFilter);

    const homeWorldDoc = this._regimentOptions.find(d => d.system.slug === this.wizardState.homeWorldSlug) ?? null;
    const hwChoiceGroup = homeWorldDoc?.system?.characteristicChoices?.[0] ?? null;
    const homeWorldCharOptions = hwChoiceGroup
      ? hwChoiceGroup.options.map(k => ({
        key: k,
        abbr: ONLY_WAR.CHARACTERISTICS[k]?.abbr ?? k,
        amount: hwChoiceGroup.amount,
        active: this.wizardState.homeWorldChoices.includes(k)
      }))
      : [];

    const selectedKitEntries = [];
    for (const [slug, qty] of this.wizardState.kitQuantities.entries()) {
      if (qty <= 0) continue;
      const item = this._armouryItems.find(i => i.system.slug === slug);
      if (!item) continue;
      selectedKitEntries.push({
        slug,
        name: item.name,
        cost: item.system.kitPointCost,
        quantity: qty,
        subtotal: item.system.kitPointCost * qty
      });
    }

    const evaluation = evaluateRegimentBuild({
      baseBudget: this.wizardState.baseBudget,
      bonusPoints: this.wizardState.bonusPoints,
      selectedOptions: this._selectedOptionDocs(),
      chosenCharBonuses: this._computeChosenCharBonuses(homeWorldDoc),
      selectedKitItems: selectedKitEntries,
      convertRemainingToKit: this.wizardState.convertRemainingToKit
    });

    const query = this.wizardState.kitSearch.trim().toLowerCase();
    const filteredKitCatalog = this._armouryItems
      .filter(i => {
        const book = i.system?.source?.book || "core";
        if (bookFilter !== "all" && book !== bookFilter && !(this.wizardState.kitQuantities.get(i.system.slug) > 0)) {
          return false;
        }
        return !query || i.name.toLowerCase().includes(query);
      })
      .slice(0, 100)
      .map(i => {
        const book = i.system?.source?.book || "core";
        return {
          slug: i.system.slug,
          name: i.name,
          bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
          typeLabel: `TYPES.Item.${i.type}`,
          cost: i.system.kitPointCost,
          quantity: this.wizardState.kitQuantities.get(i.system.slug) ?? 0
        };
      });

    const charSummary = ONLY_WAR.CHARACTERISTIC_KEYS.map(k => {
      const val = evaluation.characteristicModifiers[k] ?? 0;
      return {
        key: k,
        abbr: ONLY_WAR.CHARACTERISTICS[k].abbr,
        value: val,
        formatted: val >= 0 ? `+${val}` : `${val}`
      };
    });

    return {
      ...context,
      step: this.step,
      steps: [
        { num: 1, label: "ONLY_WAR.Wizard.Regiment.step1", active: this.step === 1 },
        { num: 2, label: "ONLY_WAR.Wizard.Regiment.step2", active: this.step === 2 },
        { num: 3, label: "ONLY_WAR.Wizard.Regiment.step3", active: this.step === 3 },
        { num: 4, label: "ONLY_WAR.Wizard.Regiment.step4", active: this.step === 4 }
      ],
      isStep1: this.step === 1,
      isStep2: this.step === 2,
      isStep3: this.step === 3,
      isStep4: this.step === 4,
      state: this.wizardState,
      bookFilterButtons: [
        { value: "all", label: "ONLY_WAR.Common.all", active: bookFilter === "all" },
        { value: "core", label: "ONLY_WAR.SourceBook.core", active: bookFilter === "core" },
        { value: "hammer", label: "ONLY_WAR.SourceBook.hammer", active: bookFilter === "hammer" },
        { value: "shield", label: "ONLY_WAR.SourceBook.shield", active: bookFilter === "shield" },
        { value: "brothers", label: "ONLY_WAR.SourceBook.brothers", active: bookFilter === "brothers" }
      ],
      homeWorlds: byType("homeWorld"),
      homeWorldChoiceCount: hwChoiceGroup?.count ?? 0,
      homeWorldCharOptions,
      commanders: byType("commandingOfficer"),
      regimentTypes: byType("regimentType"),
      trainingDoctrines: byType("trainingDoctrine"),
      equipmentDoctrines: byType("equipmentDoctrine"),
      drawbacks: byType("drawback"),
      kitCatalog: filteredKitCatalog,
      selectedKitEntries,
      evaluation,
      charSummary,
      overCreationBudget: evaluation.creationRemaining < 0,
      overKitBudget: evaluation.kitRemaining < 0
    };
  }

  /** @override */
  _onRender(context, options) {
    super._onRender(context, options);
    for (const input of this.element.querySelectorAll("[data-state-field]")) {
      input.addEventListener("change", ev => {
        const field = ev.currentTarget.dataset.stateField;
        let val = ev.currentTarget.value;
        if (ev.currentTarget.type === "checkbox") val = ev.currentTarget.checked;
        else if (ev.currentTarget.type === "number") val = Number(val ?? 0);
        this.wizardState[field] = val;
        this.render();
      });
    }
  }

  static #onGoStep(_event, target) {
    this.step = Math.max(1, Math.min(4, Number(target.dataset.step ?? 1)));
    this.render();
  }

  static #onPrevStep() {
    this.step = Math.max(1, this.step - 1);
    this.render();
  }

  static #onNextStep() {
    this.step = Math.min(4, this.step + 1);
    this.render();
  }

  static #onSelectSingleOption(_event, target) {
    const category = target.dataset.category;
    const slug = target.dataset.slug;
    if (category === "homeWorld") {
      this.wizardState.homeWorldSlug = slug;
      const doc = this._regimentOptions.find(d => d.system.slug === slug);
      const group = doc?.system?.characteristicChoices?.[0];
      this.wizardState.homeWorldChoices = group ? group.options.slice(0, group.count) : [];
    } else if (category === "commandingOfficer") {
      this.wizardState.commanderSlug = slug;
    } else if (category === "regimentType") {
      this.wizardState.regimentTypeSlug = slug;
    }
    this.render();
  }

  static #onToggleMultiOption(_event, target) {
    const category = target.dataset.category;
    const slug = target.dataset.slug;
    const set = category === "drawback" ? this.wizardState.drawbackSlugs : this.wizardState.doctrineSlugs;
    if (set.has(slug)) {
      set.delete(slug);
    } else {
      if (category === "doctrine" && set.size >= 2) {
        const oldest = set.values().next().value;
        set.delete(oldest);
      }
      set.add(slug);
    }
    this.render();
  }

  static #onToggleHomeWorldChar(_event, target) {
    const key = target.dataset.charKey;
    const doc = this._regimentOptions.find(d => d.system.slug === this.wizardState.homeWorldSlug);
    const maxCount = doc?.system?.characteristicChoices?.[0]?.count ?? 1;
    const current = [...this.wizardState.homeWorldChoices];
    const idx = current.indexOf(key);
    if (idx >= 0) {
      current.splice(idx, 1);
    } else {
      if (current.length >= maxCount) current.shift();
      current.push(key);
    }
    this.wizardState.homeWorldChoices = current;
    this.render();
  }

  static #onSetBookFilter(_event, target) {
    this.wizardState.bookFilter = target.dataset.book || "all";
    this.render();
  }

  static #onToggleConvertKit() {
    this.wizardState.convertRemainingToKit = !this.wizardState.convertRemainingToKit;
    this.render();
  }

  static #onAdjustKitItem(_event, target) {
    const slug = target.dataset.slug;
    const delta = Number(target.dataset.delta ?? 1);
    const next = Math.max(0, (this.wizardState.kitQuantities.get(slug) ?? 0) + delta);
    if (next === 0) this.wizardState.kitQuantities.delete(slug);
    else this.wizardState.kitQuantities.set(slug, next);
    this.render();
  }

  static async #onApplyRegiment() {
    const homeWorldDoc = this._regimentOptions.find(d => d.system.slug === this.wizardState.homeWorldSlug) ?? null;
    const chosenCharBonuses = this._computeChosenCharBonuses(homeWorldDoc);
    const selectedKitEntries = [];
    for (const [slug, qty] of this.wizardState.kitQuantities.entries()) {
      const item = this._armouryItems.find(i => i.system.slug === slug);
      if (item && qty > 0) {
        selectedKitEntries.push({ item, quantity: qty, cost: item.system.kitPointCost });
      }
    }

    const evaluation = evaluateRegimentBuild({
      baseBudget: this.wizardState.baseBudget,
      bonusPoints: this.wizardState.bonusPoints,
      selectedOptions: this._selectedOptionDocs(),
      chosenCharBonuses,
      selectedKitItems: selectedKitEntries,
      convertRemainingToKit: this.wizardState.convertRemainingToKit
    });

    const systemUpdate = {
      number: this.wizardState.number,
      motto: this.wizardState.motto,
      commanderName: this.wizardState.commanderName,
      creation: {
        budget: this.wizardState.baseBudget,
        bonusPoints: this.wizardState.bonusPoints
      },
      characteristicModifiers: Object.fromEntries(
        ONLY_WAR.CHARACTERISTIC_KEYS.map(k => [k, Number(chosenCharBonuses[k] ?? 0)])
      ),
      kitPoints: {
        budget: 30,
        bonus: evaluation.convertedKitPoints + evaluation.kitPointsBonusFromOptions
      },
      logistics: {
        baseRating: evaluation.baseLogistics
      }
    };

    let targetActor = this.actor;
    if (!targetActor) {
      targetActor = await Actor.create({
        name: this.wizardState.name || game.i18n.localize("ONLY_WAR.Wizard.Regiment.defaultName"),
        type: "regiment",
        system: systemUpdate
      });
    } else {
      const existingIds = targetActor.items.map(i => i.id);
      if (existingIds.length) await targetActor.deleteEmbeddedDocuments("Item", existingIds);
      await targetActor.update({
        name: this.wizardState.name || targetActor.name,
        system: systemUpdate
      });
    }

    const itemsToCreate = [];
    for (const optDoc of this._selectedOptionDocs()) {
      itemsToCreate.push(optDoc.toObject());
    }
    for (const { item, quantity, cost } of selectedKitEntries) {
      const data = item.toObject();
      data.system.quantity = quantity;
      data.system.standardKit = true;
      data.system.kitPointCost = cost * quantity;
      itemsToCreate.push(data);
    }

    if (itemsToCreate.length) {
      await targetActor.createEmbeddedDocuments("Item", itemsToCreate);
    }

    ui?.notifications?.info(
      game.i18n.localize("ONLY_WAR.Wizard.Regiment.createdNotify", { name: targetActor.name })
    );
    await this.close();
    targetActor.sheet?.render({ force: true });
  }
}
