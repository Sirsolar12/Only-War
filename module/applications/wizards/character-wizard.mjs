import { ONLY_WAR } from "../../config.mjs";
import {
  loadPackDocuments,
  parseGrantedGearString,
  parseGrantedSkillString
} from "../../helpers/compendium-loader.mjs";
import {
  getSpecialtySecondaryModifiers,
  resolveCharacterAptitudes,
  resolveFateFromRoll,
  splitCompoundGrantString,
  validatePointBuy
} from "../../helpers/wizard-logic.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Interactive Foundry VTT v14 ApplicationV2 Wizard for Guardsman / Support Specialist Creation (Chapter III).
 */
export default class CharacterWizard extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} [options]
   * @param {Actor|null} [options.actor=null] - Optional existing `character` Actor to configure
   */
  constructor(options = {}) {
    super(options);
    this.actor = options.actor ?? null;
    this.step = 1;
    this._loaded = false;
    this._specialties = [];
    this._skills = [];
    this._talents = [];
    this._traits = [];
    this._orders = [];
    this._armoury = [];

    const linkedRegUuid = this.actor?.system?.regiment?.actorUuid ?? "";
    const linkedReg = linkedRegUuid
      ? game?.actors?.find(a => a.uuid === linkedRegUuid)
      : null;
    const firstRegiment = linkedReg ?? game?.actors?.find(a => a.type === "regiment") ?? null;

    this.wizardState = {
      name: this.actor?.name ?? game.i18n.localize("ONLY_WAR.Wizard.Character.defaultName"),
      regimentActorId: firstRegiment?.id ?? "",
      specialtySlug: "weapon-specialist",
      specialtyCharKey: "bs",
      choiceSelections: {},
      genMethod: "pointBuy",
      baseChars: { ws: 31, bs: 35, s: 30, t: 32, ag: 32, int: 28, per: 32, wp: 30, fel: 30 },
      rerolledKey: "",
      duplicateReplacements: [],
      woundsRoll: 3,
      fateRoll: 5,
      comradeName: this.actor?.system?.comrade?.name ?? "",
      comradeDemeanour: this.actor?.system?.comrade?.demeanour ?? "",
      demeanour: this.actor?.system?.details?.demeanour ?? "",
      rank: this.actor?.system?.serviceRecord?.rank || game.i18n.localize("ONLY_WAR.Wizard.Character.defaultRank"),
      age: this.actor?.system?.details?.age || "22",
      tierFilter: "all"
    };
  }

  static DEFAULT_OPTIONS = {
    id: "only-war-character-wizard",
    tag: "div",
    classes: ["only-war", "ow-wizard", "ow-character-wizard"],
    position: { width: 880, height: 780 },
    window: {
      icon: "fa-solid fa-user-shield",
      resizable: true,
      title: "ONLY_WAR.Wizard.Character.title"
    },
    actions: {
      goStep: CharacterWizard.#onGoStep,
      prevStep: CharacterWizard.#onPrevStep,
      nextStep: CharacterWizard.#onNextStep,
      selectSpecialty: CharacterWizard.#onSelectSpecialty,
      setTierFilter: CharacterWizard.#onSetTierFilter,
      selectSpecChar: CharacterWizard.#onSelectSpecChar,
      selectChoiceOption: CharacterWizard.#onSelectChoiceOption,
      setGenMethod: CharacterWizard.#onSetGenMethod,
      rollAllCharacteristics: CharacterWizard.#onRollAllCharacteristics,
      rerollOneCharacteristic: CharacterWizard.#onRerollOneCharacteristic,
      rollWoundsAndFate: CharacterWizard.#onRollWoundsAndFate,
      applyCharacter: CharacterWizard.#onApplyCharacter
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/wizards/character-wizard.hbs",
      scrollable: [".ow-wizard-body"]
    }
  };

  async _ensureCatalogs() {
    if (this._loaded) return;
    [this._specialties, this._skills, this._talents, this._traits, this._orders, this._armoury] = await Promise.all([
      loadPackDocuments("specialties", { types: "specialty" }),
      loadPackDocuments("skills", { types: "skill" }),
      loadPackDocuments("talents", { types: "talent" }),
      loadPackDocuments("traits", { types: "trait" }),
      loadPackDocuments("orders", { types: "order" }),
      loadPackDocuments("armoury", {
        types: ["weapon", "armour", "gear", "ammunition", "modification", "cybernetic"]
      })
    ]);
    this._syncSpecialtyDefaults();
    this._loaded = true;
  }

  _syncSpecialtyDefaults() {
    const spec = this._currentSpecialtyDoc();
    if (!spec) return;
    const bonus = spec.system.characteristicBonus;
    if (bonus?.choices?.length) {
      if (!bonus.choices.includes(this.wizardState.specialtyCharKey)) {
        this.wizardState.specialtyCharKey = bonus.choices[0];
      }
    } else {
      this.wizardState.specialtyCharKey = bonus?.key || "";
    }
    this.wizardState.choiceSelections = {};
    (spec.system.choiceGroups ?? []).forEach((g, idx) => {
      if (g.options?.length) this.wizardState.choiceSelections[idx] = g.options[0];
    });
  }

  _startingSpecialties() {
    return this._specialties.filter(s =>
      s.system.tier === "core" || s.system.tier === "support" || s.system.tier === "aeronautica"
    );
  }

  _currentSpecialtyDoc() {
    const pool = this._startingSpecialties();
    return pool.find(s => s.system.slug === this.wizardState.specialtySlug) ?? pool[0] ?? null;
  }

  _currentRegimentActor() {
    if (!this.wizardState.regimentActorId || !game?.actors) return null;
    return game.actors.get(this.wizardState.regimentActorId) ?? null;
  }

  _collectRegimentData(regActor) {
    const emptyMods = Object.fromEntries(ONLY_WAR.CHARACTERISTIC_KEYS.map(k => [k, 0]));
    if (!regActor) {
      return {
        charMods: emptyMods,
        woundsMod: 0,
        aptitudes: [],
        skills: [],
        talents: [],
        traits: [],
        kitItems: [],
        homeWorld: "",
        commander: "",
        regimentType: "",
        doctrines: [],
        drawbacks: []
      };
    }

    const aptitudes = [];
    const skills = [];
    const talents = [];
    const traits = [];
    const kitItems = [];
    let homeWorld = "";
    let commander = "";
    let regimentType = "";
    const doctrines = [];
    const drawbacks = [];

    for (const item of regActor.items) {
      if (item.type === "regimentOption") {
        const sys = item.system;
        if (sys.aptitude) aptitudes.push(sys.aptitude);
        skills.push(...(sys.skills ?? []));
        talents.push(...(sys.talents ?? []));
        traits.push(...(sys.traits ?? []));
        kitItems.push(...(sys.kitItems ?? []));
        if (sys.optionType === "homeWorld") homeWorld = item.name;
        else if (sys.optionType === "commandingOfficer") commander = item.name;
        else if (sys.optionType === "regimentType") regimentType = item.name;
        else if (sys.optionType === "drawback") drawbacks.push(item.name);
        else doctrines.push(item.name);
      } else {
        kitItems.push(item.name);
      }
    }

    return {
      charMods: regActor.system.effectiveCharacteristicModifiers ?? emptyMods,
      woundsMod: regActor.system.effectiveWoundsModifier ?? 0,
      aptitudes,
      skills,
      talents,
      traits,
      kitItems,
      homeWorld,
      commander,
      regimentType,
      doctrines,
      drawbacks
    };
  }

  _computeCharacteristicRows(specDoc, regData) {
    const secondary = getSpecialtySecondaryModifiers(specDoc?.system?.slug ?? "");
    const primaryKey = this.wizardState.specialtyCharKey || specDoc?.system?.characteristicBonus?.key || "";
    const primaryAmt = Number(specDoc?.system?.characteristicBonus?.amount ?? 0);

    return ONLY_WAR.CHARACTERISTIC_KEYS.map(key => {
      const base = Number(this.wizardState.baseChars[key] ?? 25);
      const regMod = Number(regData.charMods[key] ?? 0);
      const specMod = (key === primaryKey ? primaryAmt : 0) + Number(secondary[key] ?? 0);
      const totalMod = regMod + specMod;
      const total = Math.max(1, base + totalMod);
      return {
        key,
        abbr: ONLY_WAR.CHARACTERISTICS[key].abbr,
        label: ONLY_WAR.CHARACTERISTICS[key].label,
        base,
        regMod,
        specMod,
        totalMod,
        formattedMod: totalMod >= 0 ? `+${totalMod}` : `${totalMod}`,
        total,
        canReroll: this.wizardState.genMethod === "roll" && !this.wizardState.rerolledKey
      };
    });
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    await this._ensureCatalogs();

    const specDoc = this._currentSpecialtyDoc();
    const regActor = this._currentRegimentActor();
    const regData = this._collectRegimentData(regActor);
    const charRows = this._computeCharacteristicRows(specDoc, regData);
    const pointBuy = validatePointBuy(this.wizardState.baseChars, 100);

    const aptResolution = resolveCharacterAptitudes({
      specialtyAptitudes: specDoc?.system?.aptitudes ?? [],
      regimentAptitudes: regData.aptitudes,
      duplicateReplacements: this.wizardState.duplicateReplacements
    });

    const replacementSlots = Array.from({ length: aptResolution.duplicateCount }, (_, idx) => {
      const selected = this.wizardState.duplicateReplacements[idx] ?? "";
      return {
        index: idx,
        duplicateLabel: ONLY_WAR.APTITUDES[aptResolution.duplicates[idx]] ?? aptResolution.duplicates[idx],
        options: ONLY_WAR.CHARACTERISTIC_KEYS.map(k => ({
          key: k,
          label: ONLY_WAR.APTITUDES[k],
          selected: selected === k
        }))
      };
    });

    const totalWounds = Math.max(
      1,
      Number(specDoc?.system?.woundsBase ?? 8)
        + Number(regData.woundsMod ?? 0)
        + Number(this.wizardState.woundsRoll ?? 1)
    );
    const fatePoints = resolveFateFromRoll(this.wizardState.fateRoll);

    const worldRegiments = (game?.actors?.filter(a => a.type === "regiment") ?? []).map(r => ({
      id: r.id,
      name: `${r.system.number ? `${r.system.number} ` : ""}${r.name}`,
      selected: r.id === this.wizardState.regimentActorId
    }));

    const tierFilter = this.wizardState.tierFilter || "all";
    const specialtiesView = this._startingSpecialties()
      .filter(s => s.system.slug === specDoc?.system?.slug || tierFilter === "all" || s.system.tier === tierFilter)
      .map(s => {
        const book = s.system?.source?.book || "core";
        return {
          slug: s.system.slug,
          name: s.name,
          tier: s.system.tier,
          tierLabel: ONLY_WAR.SPECIALTY_TIERS[s.system.tier],
          bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
          xpBudget: s.system.startingXpBudget,
          woundsBase: s.system.woundsBase,
          hasComrade: s.system.hasComrade,
          description: s.system.description,
          selected: s.system.slug === specDoc?.system?.slug
        };
      });

    const specCharChoices = (specDoc?.system?.characteristicBonus?.choices ?? []).map(k => ({
      key: k,
      abbr: ONLY_WAR.CHARACTERISTICS[k]?.abbr ?? k,
      amount: specDoc.system.characteristicBonus.amount,
      active: this.wizardState.specialtyCharKey === k
    }));

    const choiceGroupsView = (specDoc?.system?.choiceGroups ?? []).map((g, idx) => ({
      index: idx,
      label: g.label,
      options: g.options.map(opt => ({
        value: opt,
        active: this.wizardState.choiceSelections[idx] === opt
      }))
    }));

    const chosenExtras = Object.values(this.wizardState.choiceSelections).filter(Boolean);
    const allGrantedNames = [
      ...(regData.skills ?? []),
      ...(specDoc?.system?.startingSkills ?? []),
      ...(regData.talents ?? []),
      ...(specDoc?.system?.startingTalents ?? []),
      ...(specDoc?.system?.startingTraits ?? []),
      ...(specDoc?.system?.startingOrders ?? []),
      ...chosenExtras
    ];

    return {
      ...context,
      step: this.step,
      steps: [
        { num: 1, label: "ONLY_WAR.Wizard.Character.step1", active: this.step === 1 },
        { num: 2, label: "ONLY_WAR.Wizard.Character.step2", active: this.step === 2 },
        { num: 3, label: "ONLY_WAR.Wizard.Character.step3", active: this.step === 3 },
        { num: 4, label: "ONLY_WAR.Wizard.Character.step4", active: this.step === 4 },
        { num: 5, label: "ONLY_WAR.Wizard.Character.step5", active: this.step === 5 }
      ],
      isStep1: this.step === 1,
      isStep2: this.step === 2,
      isStep3: this.step === 3,
      isStep4: this.step === 4,
      isStep5: this.step === 5,
      state: this.wizardState,
      isPointBuy: this.wizardState.genMethod === "pointBuy",
      worldRegiments,
      tierFilterButtons: [
        { value: "all", label: "ONLY_WAR.Common.all", active: tierFilter === "all" },
        { value: "core", label: "ONLY_WAR.SpecialtyTier.core", active: tierFilter === "core" },
        { value: "support", label: "ONLY_WAR.SpecialtyTier.support", active: tierFilter === "support" },
        { value: "aeronautica", label: "ONLY_WAR.SpecialtyTier.aeronautica", active: tierFilter === "aeronautica" }
      ],
      specialtiesView,
      specDoc,
      specCharChoices,
      choiceGroupsView,
      charRows,
      pointBuy,
      aptitudesDisplay: aptResolution.aptitudes.map(a => ONLY_WAR.APTITUDES[a] ?? a),
      replacementSlots,
      totalWounds,
      fatePoints,
      hasComrade: Boolean(specDoc?.system?.hasComrade),
      allGrantedNames,
      startingGearNames: [...(regData.kitItems ?? []), ...(specDoc?.system?.startingGear ?? [])]
    };
  }

  /** @override */
  _onRender(context, options) {
    super._onRender(context, options);

    for (const el of this.element.querySelectorAll("[data-state-field]")) {
      el.addEventListener("change", ev => {
        const field = ev.currentTarget.dataset.stateField;
        this.wizardState[field] = ev.currentTarget.type === "number"
          ? Number(ev.currentTarget.value ?? 0)
          : ev.currentTarget.value;
        this.render();
      });
    }

    for (const el of this.element.querySelectorAll("[data-base-char]")) {
      el.addEventListener("change", ev => {
        const key = ev.currentTarget.dataset.baseChar;
        this.wizardState.baseChars[key] = Math.max(15, Math.min(45, Number(ev.currentTarget.value ?? 25)));
        this.render();
      });
    }

    for (const el of this.element.querySelectorAll("[data-dup-index]")) {
      el.addEventListener("change", ev => {
        const idx = Number(ev.currentTarget.dataset.dupIndex ?? 0);
        this.wizardState.duplicateReplacements[idx] = ev.currentTarget.value;
        this.render();
      });
    }
  }

  static #onGoStep(_event, target) {
    this.step = Math.max(1, Math.min(5, Number(target.dataset.step ?? 1)));
    this.render();
  }

  static #onPrevStep() {
    this.step = Math.max(1, this.step - 1);
    this.render();
  }

  static #onNextStep() {
    this.step = Math.min(5, this.step + 1);
    this.render();
  }

  static #onSelectSpecialty(_event, target) {
    this.wizardState.specialtySlug = target.dataset.slug;
    this._syncSpecialtyDefaults();
    this.render();
  }

  static #onSetTierFilter(_event, target) {
    this.wizardState.tierFilter = target.dataset.tier || "all";
    this.render();
  }

  static #onSelectSpecChar(_event, target) {
    this.wizardState.specialtyCharKey = target.dataset.charKey;
    this.render();
  }

  static #onSelectChoiceOption(_event, target) {
    const idx = Number(target.dataset.groupIndex ?? 0);
    this.wizardState.choiceSelections[idx] = target.dataset.option;
    this.render();
  }

  static #onSetGenMethod(_event, target) {
    this.wizardState.genMethod = target.dataset.method;
    this.render();
  }

  static async #onRollAllCharacteristics() {
    this.wizardState.genMethod = "roll";
    this.wizardState.rerolledKey = "";
    for (const key of ONLY_WAR.CHARACTERISTIC_KEYS) {
      const roll = await new Roll("2d10 + 20").evaluate();
      this.wizardState.baseChars[key] = roll.total;
    }
    this.render();
  }

  static async #onRerollOneCharacteristic(_event, target) {
    if (this.wizardState.rerolledKey) return;
    const key = target.dataset.charKey;
    const roll = await new Roll("2d10 + 20").evaluate();
    this.wizardState.baseChars[key] = roll.total;
    this.wizardState.rerolledKey = key;
    this.render();
  }

  static async #onRollWoundsAndFate() {
    const wRoll = await new Roll("1d5").evaluate();
    const fRoll = await new Roll("1d10").evaluate();
    this.wizardState.woundsRoll = wRoll.total;
    this.wizardState.fateRoll = fRoll.total;
    this.render();
  }

  _buildEmbeddedItems(specDoc, regActor, regData) {
    const embedded = [];
    const seenSlugs = new Set();

    const addUnique = docObj => {
      const key = `${docObj.type}:${docObj.name}`;
      if (seenSlugs.has(key)) return;
      seenSlugs.add(key);
      embedded.push(docObj);
    };

    // 1. Skills (from Regiment + Specialty + Choices)
    const chosenStrings = Object.values(this.wizardState.choiceSelections)
      .filter(Boolean)
      .flatMap(raw => splitCompoundGrantString(raw));
    const skillCandidates = [...(regData.skills ?? []), ...(specDoc?.system?.startingSkills ?? []), ...chosenStrings];

    for (const raw of skillCandidates) {
      const parsed = parseGrantedSkillString(raw);
      const exact = this._skills.find(
        s => s.name.toLowerCase() === parsed.fullName.toLowerCase()
          || (!parsed.specialization && s.name.toLowerCase() === parsed.baseName.toLowerCase())
      );
      const baseSkill = exact ?? this._skills.find(s => s.name.toLowerCase() === parsed.baseName.toLowerCase());
      if (!baseSkill) continue;
      const obj = baseSkill.toObject();
      obj.name = parsed.fullName;
      obj.system.specialization = parsed.specialization || obj.system.specialization;
      obj.system.isSpecialist = Boolean(obj.system.specialization) || obj.system.isSpecialist;
      obj.system.rank = parsed.rankDelta;
      obj.system.freeRanks = parsed.rankDelta;
      obj.system.grantedFree = false;
      obj.system.xpPaid = null;
      addUnique(obj);
    }

    // 2. Talents
    const talentCandidates = [...(regData.talents ?? []), ...(specDoc?.system?.startingTalents ?? []), ...chosenStrings];
    for (const raw of talentCandidates) {
      const firstOption = String(raw).split(/\s+или\s+/i)[0].trim();
      const match = this._talents.find(t => t.name.toLowerCase() === firstOption.toLowerCase());
      if (match) {
        const obj = match.toObject();
        obj.system.grantedFree = true;
        obj.system.xpPaid = 0;
        addUnique(obj);
        continue;
      }
      const specMatch = firstOption.match(/^([^(]+)\(([^)]+)\)$/);
      if (specMatch) {
        const baseName = specMatch[1].trim();
        const specVal = specMatch[2].trim();
        const generic = this._talents.find(t => t.name.toLowerCase() === baseName.toLowerCase());
        if (generic) {
          const obj = generic.toObject();
          obj.name = firstOption;
          obj.system.specialization = specVal;
          obj.system.isSpecialist = true;
          obj.system.grantedFree = true;
          obj.system.xpPaid = 0;
          addUnique(obj);
        }
      }
    }

    // 3. Traits
    for (const raw of [...(regData.traits ?? []), ...(specDoc?.system?.startingTraits ?? [])]) {
      const match = this._traits.find(t => t.name.toLowerCase() === String(raw).trim().toLowerCase());
      if (match) addUnique(match.toObject());
    }

    // 4. Orders
    for (const raw of specDoc?.system?.startingOrders ?? []) {
      const match = this._orders.find(o => o.name.toLowerCase() === String(raw).trim().toLowerCase());
      if (match) {
        const obj = match.toObject();
        obj.system.grantedFree = true;
        obj.system.xpPaid = 0;
        addUnique(obj);
      }
    }

    // 5. Regiment embedded Standard Kit items + Specialty Starting Gear
    if (regActor) {
      for (const item of regActor.items) {
        if (item.type === "regimentOption") continue;
        const obj = item.toObject();
        obj.system.standardKit = true;
        addUnique(obj);
      }
    }

    for (const raw of [...(regData.kitItems ?? []), ...(specDoc?.system?.startingGear ?? []), ...chosenStrings]) {
      const parsed = parseGrantedGearString(raw);
      const match = this._armoury.find(a =>
        a.name.toLowerCase() === parsed.cleanName.toLowerCase()
        || a.name.toLowerCase().startsWith(parsed.cleanName.toLowerCase())
      );
      if (!match) continue;
      const obj = match.toObject();
      obj.system.quantity = parsed.quantity;
      obj.system.craftsmanship = parsed.craftsmanship;
      obj.system.standardKit = true;
      addUnique(obj);
    }

    return embedded;
  }

  static async #onApplyCharacter() {
    const specDoc = this._currentSpecialtyDoc();
    const regActor = this._currentRegimentActor();
    const regData = this._collectRegimentData(regActor);
    const charRows = this._computeCharacteristicRows(specDoc, regData);
    const aptResolution = resolveCharacterAptitudes({
      specialtyAptitudes: specDoc?.system?.aptitudes ?? [],
      regimentAptitudes: regData.aptitudes,
      duplicateReplacements: this.wizardState.duplicateReplacements
    });

    const totalWounds = Math.max(
      1,
      Number(specDoc?.system?.woundsBase ?? 8)
        + Number(regData.woundsMod ?? 0)
        + Number(this.wizardState.woundsRoll ?? 1)
    );
    const fatePoints = resolveFateFromRoll(this.wizardState.fateRoll);
    const isPsyker = specDoc?.system?.slug === "sanctioned-psyker";
    const isRemembrancer = specDoc?.system?.slug === "remembrancer";
    const hasChroniclerDiscount = isRemembrancer
      && Object.values(this.wizardState.choiceSelections).some(v => String(v).includes("Полковой хронист"));
    const startingXpTotal = hasChroniclerDiscount
      ? 300
      : (specDoc?.system?.startingXpBudget ?? 600);
    const initialThrones = isRemembrancer ? (await new Roll("100 + 2d10").evaluate()).total : 0;

    const characteristics = {};
    for (const row of charRows) {
      characteristics[row.key] = {
        base: row.base,
        advance: 0,
        modifier: row.totalMod,
        damage: 0,
        unnatural: 0
      };
    }

    const systemData = {
      characteristics,
      wounds: { value: totalWounds, max: totalWounds, critical: 0 },
      psy: { rating: isPsyker ? 2 : 0, class: "bound", sustained: [] },
      regiment: {
        actorUuid: regActor?.uuid ?? null,
        name: regActor?.name ?? "",
        homeWorld: regData.homeWorld,
        commandingOfficer: regData.commander,
        regimentType: regData.regimentType,
        doctrines: regData.doctrines,
        drawbacks: regData.drawbacks
      },
      specialty: {
        current: specDoc?.name ?? "",
        tier: specDoc?.system?.tier ?? "core",
        history: specDoc ? [{ name: specDoc.name, tier: specDoc.system.tier, xpSpent: 0 }] : []
      },
      aptitudes: aptResolution.aptitudes,
      fate: { value: fatePoints, max: fatePoints },
      experience: {
        total: startingXpTotal,
        manualAdjustment: 0,
        log: []
      },
      pay: {
        thrones: initialThrones,
        scrip: 0
      },
      comrade: {
        hasComrade: Boolean(specDoc?.system?.hasComrade),
        type: specDoc?.system?.comradeType ?? "guardsman",
        name: specDoc?.system?.hasComrade ? this.wizardState.comradeName : "",
        demeanour: specDoc?.system?.hasComrade ? this.wizardState.comradeDemeanour : "",
        state: "healthy",
        cohesion: true,
        actorUuid: null,
        notes: ""
      },
      serviceRecord: {
        rank: this.wizardState.rank
      },
      details: {
        demeanour: this.wizardState.demeanour,
        age: this.wizardState.age
      }
    };

    let targetActor = this.actor;
    if (!targetActor) {
      targetActor = await Actor.create({
        name: this.wizardState.name || game.i18n.localize("ONLY_WAR.Wizard.Character.defaultName"),
        type: "character",
        system: systemData
      });
    } else {
      const existingIds = targetActor.items.map(i => i.id);
      if (existingIds.length) await targetActor.deleteEmbeddedDocuments("Item", existingIds);
      await targetActor.update({
        name: this.wizardState.name || targetActor.name,
        system: systemData
      });
    }

    const items = this._buildEmbeddedItems(specDoc, regActor, regData);
    if (items.length) {
      await targetActor.createEmbeddedDocuments("Item", items);
    }

    // Link newly enlisted soldier into the Regiment's Squad Roster if not already listed
    if (regActor && targetActor.uuid && !regActor.system.squad.members.includes(targetActor.uuid)) {
      await regActor.update({
        "system.squad.members": [...regActor.system.squad.members, targetActor.uuid]
      });
    }

    ui?.notifications?.info(
      game.i18n.localize("ONLY_WAR.Wizard.Character.createdNotify", { name: targetActor.name })
    );
    await this.close();
    targetActor.sheet?.render({ force: true });
  }
}
