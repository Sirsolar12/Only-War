import { ONLY_WAR } from "../../config.mjs";
import {
  loadPackDocuments,
  parseGrantedGearString,
  parseGrantedSkillString
} from "../../helpers/compendium-loader.mjs";
import { countMatchingAptitudes, orderXpCost, skillRankXpCost, talentXpCost } from "../../helpers/rules.mjs";
import { munitorumInfluenceSurcharge } from "../../helpers/logistics.mjs";
import { findLogisticsRegiment } from "../../dice/rolls.mjs";
import {
  computePsyRatingXpCost,
  computeSpecialtyMilestones,
  computeSpentXpPreservationAdjustment,
  isSpecialtyCompatibleWithActor,
  resolveCharacterAptitudes,
  splitCompoundGrantString
} from "../../helpers/wizard-logic.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Interactive Foundry VTT v14 ApplicationV2 XP Shop, 2,500 XP Specialty Milestone & Advancement Manager.
 * Calculates Aptitude-matched XP costs across Characteristics, Skills, Tier 1-3 Talents, Orders/Directives,
 * Psychic Powers, and handles Advanced/Lateral Specialty Transitions («Молот Императора» & «Щит Человечества»).
 */
export default class AdvancementManager extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} options
   * @param {Actor} options.actor - Target `character` Actor
   */
  constructor(options = {}) {
    super(options);
    this.actor = options.actor;
    this.tab = options.initialTab || "characteristics";
    this._loaded = false;
    this._skills = [];
    this._talents = [];
    this._orders = [];
    this._powers = [];
    this._specialties = [];
    this._armoury = [];

    this.filters = {
      search: "",
      tier: "all",
      book: "all",
      orderType: "all",
      specializationInput: "",
      awardAmount: 100
    };

    this.milestoneState = {
      targetSpecialtySlug: "",
      choiceSelections: {},
      duplicateReplacements: [],
      stayCharKey: ""
    };
  }

  static DEFAULT_OPTIONS = {
    id: "only-war-advancement-manager",
    tag: "div",
    classes: ["only-war", "ow-wizard", "ow-advancement-manager"],
    position: { width: 940, height: 800 },
    window: {
      icon: "fa-solid fa-medal",
      resizable: true,
      title: "ONLY_WAR.Wizard.Advancement.title"
    },
    actions: {
      switchTab: AdvancementManager.#onSwitchTab,
      setTierFilter: AdvancementManager.#onSetTierFilter,
      setBookFilter: AdvancementManager.#onSetBookFilter,
      setOrderTypeFilter: AdvancementManager.#onSetOrderTypeFilter,
      awardXp: AdvancementManager.#onAwardXp,
      buyCharacteristic: AdvancementManager.#onBuyCharacteristic,
      buySkill: AdvancementManager.#onBuySkill,
      buyTalent: AdvancementManager.#onBuyTalent,
      buyOrder: AdvancementManager.#onBuyOrder,
      buyPsyRating: AdvancementManager.#onBuyPsyRating,
      buyPsychicPower: AdvancementManager.#onBuyPsychicPower,
      selectMilestoneSpecialty: AdvancementManager.#onSelectMilestoneSpecialty,
      selectMilestoneChoice: AdvancementManager.#onSelectMilestoneChoice,
      selectStayCharacteristic: AdvancementManager.#onSelectStayCharacteristic,
      stayInSpecialty: AdvancementManager.#onStayInSpecialty,
      applySpecialtyTransition: AdvancementManager.#onApplySpecialtyTransition
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/wizards/advancement-manager.hbs",
      scrollable: [".ow-wizard-body"]
    }
  };

  async _ensureCatalogs() {
    if (this._loaded) return;
    [
      this._skills,
      this._talents,
      this._orders,
      this._powers,
      this._specialties,
      this._armoury
    ] = await Promise.all([
      loadPackDocuments("skills", { types: "skill" }),
      loadPackDocuments("talents", { types: "talent" }),
      loadPackDocuments("orders", { types: "order" }),
      loadPackDocuments("psychic-powers", { types: "psychicPower" }),
      loadPackDocuments("specialties", { types: "specialty" }),
      loadPackDocuments("armoury", {
        types: ["weapon", "armour", "gear", "ammunition", "modification", "cybernetic"]
      })
    ]);
    this._syncMilestoneDefaults();
    this._loaded = true;
  }

  _compatibleSpecialties() {
    const sys = this.actor.system;
    const currentName = sys.specialty?.current ?? "";
    const rootName = sys.specialty?.history?.[0]?.name || currentName;
    return this._specialties
      .filter(s => isSpecialtyCompatibleWithActor(s, currentName, rootName))
      .sort((a, b) => {
        const tierOrder = a.system.tier === "advanced" && b.system.tier !== "advanced" ? -1
          : a.system.tier !== "advanced" && b.system.tier === "advanced" ? 1 : 0;
        return tierOrder || a.name.localeCompare(b.name, "ru");
      });
  }

  _collectRegimentAptitudes() {
    const regUuid = this.actor.system?.regiment?.actorUuid;
    const regActor = regUuid && game?.actors ? game.actors.find(a => a.uuid === regUuid) : null;
    if (regActor) {
      const apts = [];
      for (const item of regActor.items) {
        if (item.type === "regimentOption" && item.system.aptitude) {
          apts.push(item.system.aptitude);
        }
      }
      return apts;
    }

    // Fallback if Regiment actor is not in world: preserve non-specialty aptitudes currently on Actor
    const currentName = (this.actor.system?.specialty?.current ?? "").toLowerCase();
    const curSpec = this._specialties.find(s => s.name.toLowerCase() === currentName);
    const oldSpecSet = new Set(curSpec?.system?.aptitudes ?? []);
    return [...(this.actor.system?.aptitudes ?? [])].filter(a => a !== "general" && !oldSpecSet.has(a));
  }

  _syncMilestoneDefaults() {
    const compatible = this._compatibleSpecialties();
    if (compatible.length && !compatible.some(s => s.system.slug === this.milestoneState.targetSpecialtySlug)) {
      this.milestoneState.targetSpecialtySlug = compatible[0].system.slug;
    }
    const targetDoc = compatible.find(s => s.system.slug === this.milestoneState.targetSpecialtySlug) ?? null;
    const nextChoices = {};
    (targetDoc?.system?.choiceGroups ?? []).forEach((g, idx) => {
      const prev = this.milestoneState.choiceSelections[idx];
      nextChoices[idx] = g.options?.includes(prev) ? prev : (g.options?.[0] ?? "");
    });
    this.milestoneState.choiceSelections = nextChoices;

    const aptSet = this.actor.system?.aptitudes ?? new Set(["general"]);
    const matchingCharKeys = ONLY_WAR.CHARACTERISTIC_KEYS.filter(k => {
      const meta = ONLY_WAR.CHARACTERISTICS[k];
      return aptSet.has(meta.aptitude1) || aptSet.has(meta.aptitude2);
    });
    if (!matchingCharKeys.includes(this.milestoneState.stayCharKey)) {
      this.milestoneState.stayCharKey = matchingCharKeys[0] ?? "ws";
    }
  }

  async _appendXpLog(type, label, cost) {
    const log = foundry.utils.deepClone(this.actor._source.system.experience.log ?? []);
    log.push({
      id: foundry.utils.randomID(16),
      type,
      label,
      cost,
      timestamp: Date.now()
    });
    await this.actor.update({ "system.experience.log": log });
  }

  _getRedeemedMilestones() {
    if (typeof this.actor.getFlag === "function") {
      return this.actor.getFlag("only-war", "redeemedMilestones") ?? [];
    }
    return this.actor.flags?.["only-war"]?.redeemedMilestones ?? [];
  }

  async _recordRedeemedMilestone(milestoneThreshold) {
    if (!milestoneThreshold) return;
    const redeemed = [...this._getRedeemedMilestones()];
    if (!redeemed.includes(milestoneThreshold)) {
      redeemed.push(milestoneThreshold);
      if (typeof this.actor.setFlag === "function") {
        await this.actor.setFlag("only-war", "redeemedMilestones", redeemed);
      } else {
        this.actor.flags ??= {};
        this.actor.flags["only-war"] ??= {};
        this.actor.flags["only-war"].redeemedMilestones = redeemed;
      }
    }
  }

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    await this._ensureCatalogs();
    this._syncMilestoneDefaults();

    const sys = this.actor.system;
    const aptSet = sys.aptitudes ?? new Set(["general"]);
    const availXp = sys.experience.available ?? 0;
    const query = this.filters.search.trim().toLowerCase();
    const bookFilter = this.filters.book || "all";
    const orderTypeFilter = this.filters.orderType || "all";

    const redeemedMilestones = this._getRedeemedMilestones();
    const milestoneInfo = computeSpecialtyMilestones(sys.experience.total, redeemedMilestones);

    // 1. Characteristics
    const characteristics = ONLY_WAR.CHARACTERISTIC_KEYS.map(key => {
      const meta = ONLY_WAR.CHARACTERISTICS[key];
      const ch = sys.characteristics[key];
      const cost = ch.nextStepXpCost;
      return {
        key,
        abbr: meta.abbr,
        label: meta.label,
        total: ch.total,
        advance: ch.advance,
        matches: ch.matchingAptitudes,
        apt1Label: ONLY_WAR.APTITUDES[meta.aptitude1],
        apt2Label: ONLY_WAR.APTITUDES[meta.aptitude2],
        cost,
        maxed: ch.advance >= 4,
        canAfford: cost !== null && availXp >= cost
      };
    });

    // 2. Skills (embedded + compendium)
    const embeddedSkills = this.actor.items.filter(i => i.type === "skill");
    const skillRows = [];
    const seenSkillNames = new Set();

    for (const item of embeddedSkills) {
      seenSkillNames.add(item.name.toLowerCase());
      if (query && !item.name.toLowerCase().includes(query)) continue;
      const matches = countMatchingAptitudes(aptSet, item.system.aptitude1, item.system.aptitude2);
      const nextRank = item.system.rank + 1;
      const cost = nextRank <= 4 ? skillRankXpCost(nextRank, matches) : null;
      skillRows.push({
        itemId: item.id,
        slug: item.system.slug,
        name: item.name,
        rank: item.system.rank,
        rankLabel: ONLY_WAR.SKILL_RANKS[item.system.rank]?.label,
        matches,
        cost,
        maxed: nextRank > 4,
        canAfford: cost !== null && availXp >= cost
      });
    }

    for (const packSkill of this._skills) {
      if (seenSkillNames.has(packSkill.name.toLowerCase())) continue;
      if (query && !packSkill.name.toLowerCase().includes(query)) continue;
      const matches = countMatchingAptitudes(aptSet, packSkill.system.aptitude1, packSkill.system.aptitude2);
      const cost = skillRankXpCost(1, matches);
      skillRows.push({
        itemId: "",
        slug: packSkill.system.slug,
        name: packSkill.name,
        rank: 0,
        rankLabel: ONLY_WAR.SKILL_RANKS[0].label,
        matches,
        cost,
        maxed: false,
        canAfford: availXp >= cost
      });
    }
    skillRows.sort((a, b) => b.rank - a.rank || a.name.localeCompare(b.name, "ru"));

    // 3. Talents
    const ownedTalentNames = new Set(
      this.actor.items.filter(i => i.type === "talent" && !i.system.stackable).map(i => i.name.toLowerCase())
    );
    const talentRows = this._talents
      .filter(t => {
        const book = t.system?.source?.book || "core";
        if (bookFilter !== "all" && book !== bookFilter) return false;
        if (this.filters.tier !== "all" && String(t.system.tier) !== this.filters.tier) return false;
        if (query && !t.name.toLowerCase().includes(query) && !t.system.prerequisites.toLowerCase().includes(query)) {
          return false;
        }
        return true;
      })
      .map(t => {
        const book = t.system?.source?.book || "core";
        const matches = countMatchingAptitudes(aptSet, t.system.aptitude1, t.system.aptitude2);
        const cost = this._talentCost(t, matches);
        const owned = !t.system.hasSpecialization && ownedTalentNames.has(t.name.toLowerCase());
        return {
          slug: t.system.slug,
          name: t.name,
          bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
          tier: t.system.tier,
          prerequisites: t.system.prerequisites || "—",
          hasSpecialization: t.system.hasSpecialization,
          matches,
          cost,
          owned,
          canAfford: !owned && availXp >= cost
        };
      })
      .sort((a, b) => a.tier - b.tier || a.cost - b.cost || a.name.localeCompare(b.name, "ru"));

    // 4. Orders, Specialist Advances & Servitor Directives + Psychic Powers
    const ownedOrderSlugs = new Set(
      this.actor.items.filter(i => i.type === "order").map(i => i.system.slug || i.name)
    );
    const orderRows = this._orders
      .filter(o => {
        if (o.system.grantedFree) return false;
        const book = o.system?.source?.book || "core";
        if (bookFilter !== "all" && book !== bookFilter) return false;
        if (orderTypeFilter !== "all" && o.system.orderType !== orderTypeFilter) return false;
        if (query && !o.name.toLowerCase().includes(query) && !o.system.prerequisites.toLowerCase().includes(query)) {
          return false;
        }
        return true;
      })
      .map(o => {
        const book = o.system?.source?.book || "core";
        const matches = countMatchingAptitudes(aptSet, o.system.aptitude1, o.system.aptitude2);
        const cost = o.system.xpCost > 0
          ? o.system.xpCost
          : orderXpCost(Math.max(1, o.system.tier), matches);
        const owned = ownedOrderSlugs.has(o.system.slug) || ownedOrderSlugs.has(o.name);
        return {
          slug: o.system.slug,
          name: o.name,
          orderTypeLabel: ONLY_WAR.ORDER_TYPES[o.system.orderType] ?? ONLY_WAR.ORDER_TYPES.comrade,
          bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
          prerequisites: o.system.prerequisites || "—",
          cost,
          owned,
          canAfford: !owned && availXp >= cost
        };
      });

    const isPsyker = (sys.psy?.rating ?? 0) > 0 || this.actor.items.some(i => i.type === "trait" && i.system.slug === "psyker");
    const nextPsyRating = (sys.psy?.rating ?? 0) + 1;
    const nextPsyCost = computePsyRatingXpCost(nextPsyRating);
    const ownedPowerSlugs = new Set(
      this.actor.items.filter(i => i.type === "psychicPower").map(i => i.system.slug || i.name)
    );
    const powerRows = isPsyker
      ? this._powers
        .filter(p => {
          const book = p.system?.source?.book || "core";
          if (bookFilter !== "all" && book !== bookFilter) return false;
          return !query || p.name.toLowerCase().includes(query);
        })
        .map(p => {
          const book = p.system?.source?.book || "core";
          const owned = ownedPowerSlugs.has(p.system.slug) || ownedPowerSlugs.has(p.name);
          return {
            slug: p.system.slug,
            name: p.name,
            bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
            disciplineLabel: ONLY_WAR.PSYCHIC_DISCIPLINES[p.system.discipline],
            prerequisites: p.system.prerequisites || "—",
            cost: p.system.xpCost,
            owned,
            canAfford: !owned && availXp >= p.system.xpCost
          };
        })
      : [];

    // 5. Specialty Milestone Context (2,500 XP Milestones)
    const compatibleSpecs = this._compatibleSpecialties();
    const targetSpecDoc = compatibleSpecs.find(s => s.system.slug === this.milestoneState.targetSpecialtySlug) ?? null;
    const regAptitudes = this._collectRegimentAptitudes();
    const transitionAptitudes = targetSpecDoc
      ? resolveCharacterAptitudes({
        specialtyAptitudes: targetSpecDoc.system.aptitudes ?? [],
        regimentAptitudes: regAptitudes,
        duplicateReplacements: this.milestoneState.duplicateReplacements
      })
      : { aptitudes: [], duplicateCount: 0, duplicates: [] };

    const transitionReplacementSlots = Array.from({ length: transitionAptitudes.duplicateCount }, (_, idx) => {
      const selected = this.milestoneState.duplicateReplacements[idx] ?? "";
      return {
        index: idx,
        duplicateLabel: ONLY_WAR.APTITUDES[transitionAptitudes.duplicates[idx]] ?? transitionAptitudes.duplicates[idx],
        options: ONLY_WAR.CHARACTERISTIC_KEYS.map(k => ({
          key: k,
          label: ONLY_WAR.APTITUDES[k],
          selected: selected === k
        }))
      };
    });

    const milestoneSpecialtiesView = compatibleSpecs.map(s => {
      const book = s.system?.source?.book || "core";
      return {
        slug: s.system.slug,
        name: s.name,
        tierLabel: ONLY_WAR.SPECIALTY_TIERS[s.system.tier],
        bookLabel: ONLY_WAR.SOURCE_BOOKS[book] ?? ONLY_WAR.SOURCE_BOOKS.core,
        prerequisites: s.system.prerequisites || "—",
        description: s.system.description,
        selected: s.system.slug === targetSpecDoc?.system?.slug
      };
    });

    const milestoneChoiceGroups = (targetSpecDoc?.system?.choiceGroups ?? []).map((g, idx) => ({
      index: idx,
      label: g.label,
      options: g.options.map(opt => ({
        value: opt,
        active: this.milestoneState.choiceSelections[idx] === opt
      }))
    }));

    const stayCharacteristicOptions = ONLY_WAR.CHARACTERISTIC_KEYS
      .filter(k => {
        const meta = ONLY_WAR.CHARACTERISTICS[k];
        return aptSet.has(meta.aptitude1) || aptSet.has(meta.aptitude2);
      })
      .map(k => ({
        key: k,
        abbr: ONLY_WAR.CHARACTERISTICS[k].abbr,
        label: ONLY_WAR.CHARACTERISTICS[k].label,
        active: this.milestoneState.stayCharKey === k
      }));

    const canRedeemMilestone = milestoneInfo.hasPendingMilestone || Boolean(game?.user?.isGM);

    // 6. XP Log
    const xpLog = [...(sys.experience.log ?? [])].reverse().map(entry => ({
      ...entry,
      dateText: entry.timestamp ? new Date(entry.timestamp).toLocaleString("ru-RU") : ""
    }));

    return {
      ...context,
      actor: this.actor,
      xpTotal: sys.experience.total,
      xpSpent: sys.experience.spent,
      xpAvailable: availXp,
      filters: this.filters,
      milestoneInfo,
      canRedeemMilestone,
      currentSpecialtyName: sys.specialty?.current || "—",
      currentSpecialtyTierLabel: ONLY_WAR.SPECIALTY_TIERS[sys.specialty?.tier || "core"],
      specialtyHistory: sys.specialty?.history ?? [],
      milestoneSpecialtiesView,
      targetSpecDoc,
      milestoneChoiceGroups,
      transitionAptitudeLabels: transitionAptitudes.aptitudes.map(a => ONLY_WAR.APTITUDES[a] ?? a),
      transitionReplacementSlots,
      stayCharacteristicOptions,
      tabs: [
        { id: "characteristics", label: "ONLY_WAR.Wizard.Advancement.tabChars", active: this.tab === "characteristics" },
        { id: "skills", label: "ONLY_WAR.Sheet.Tabs.skills", active: this.tab === "skills" },
        { id: "talents", label: "ONLY_WAR.Sheet.Tabs.talents", active: this.tab === "talents" },
        { id: "ordersPowers", label: "ONLY_WAR.Wizard.Advancement.tabOrdersPowers", active: this.tab === "ordersPowers" },
        {
          id: "specialty",
          label: "ONLY_WAR.Wizard.Advancement.tabSpecialty",
          badge: milestoneInfo.hasPendingMilestone ? "!" : "",
          active: this.tab === "specialty"
        },
        { id: "log", label: "ONLY_WAR.Wizard.Advancement.tabLog", active: this.tab === "log" }
      ],
      isTabChars: this.tab === "characteristics",
      isTabSkills: this.tab === "skills",
      isTabTalents: this.tab === "talents",
      isTabOrdersPowers: this.tab === "ordersPowers",
      isTabSpecialty: this.tab === "specialty",
      isTabLog: this.tab === "log",
      tierButtons: [
        { value: "all", label: "ONLY_WAR.Common.all", active: this.filters.tier === "all" },
        { value: "1", label: "T1", active: this.filters.tier === "1" },
        { value: "2", label: "T2", active: this.filters.tier === "2" },
        { value: "3", label: "T3", active: this.filters.tier === "3" }
      ],
      bookButtons: [
        { value: "all", label: "ONLY_WAR.Common.all", active: bookFilter === "all" },
        { value: "core", label: "ONLY_WAR.SourceBook.core", active: bookFilter === "core" },
        { value: "hammer", label: "ONLY_WAR.SourceBook.hammer", active: bookFilter === "hammer" },
        { value: "shield", label: "ONLY_WAR.SourceBook.shield", active: bookFilter === "shield" },
        { value: "brothers", label: "ONLY_WAR.SourceBook.brothers", active: bookFilter === "brothers" }
      ],
      orderTypeButtons: [
        { value: "all", label: "ONLY_WAR.Common.all", active: orderTypeFilter === "all" },
        { value: "comrade", label: "ONLY_WAR.OrderType.comrade", active: orderTypeFilter === "comrade" },
        { value: "squad", label: "ONLY_WAR.OrderType.squad", active: orderTypeFilter === "squad" },
        { value: "servitorDirective", label: "ONLY_WAR.OrderType.servitorDirective", active: orderTypeFilter === "servitorDirective" },
        { value: "aerialManoeuvre", label: "ONLY_WAR.OrderType.aerialManoeuvre", active: orderTypeFilter === "aerialManoeuvre" },
        { value: "duelStance", label: "ONLY_WAR.OrderType.duelStance", active: orderTypeFilter === "duelStance" }
      ],
      characteristics,
      skillRows,
      talentRows,
      orderRows,
      isPsyker,
      currentPsyRating: sys.psy?.rating ?? 0,
      nextPsyRating,
      nextPsyCost,
      canAffordPsyRating: availXp >= nextPsyCost,
      powerRows,
      xpLog
    };
  }

  /** @override */
  _onRender(context, options) {
    super._onRender(context, options);
    for (const el of this.element.querySelectorAll("[data-filter-field]")) {
      el.addEventListener("change", ev => {
        const field = ev.currentTarget.dataset.filterField;
        this.filters[field] = ev.currentTarget.type === "number"
          ? Number(ev.currentTarget.value ?? 0)
          : ev.currentTarget.value;
        this.render();
      });
    }
    for (const el of this.element.querySelectorAll("[data-milestone-dup-index]")) {
      el.addEventListener("change", ev => {
        const idx = Number(ev.currentTarget.dataset.milestoneDupIndex ?? 0);
        this.milestoneState.duplicateReplacements[idx] = ev.currentTarget.value;
        this.render();
      });
    }
  }

  static #onSwitchTab(_event, target) {
    this.tab = target.dataset.tab;
    this.render();
  }

  static #onSetTierFilter(_event, target) {
    this.filters.tier = target.dataset.tier;
    this.render();
  }

  static #onSetBookFilter(_event, target) {
    this.filters.book = target.dataset.book || "all";
    this.render();
  }

  static #onSetOrderTypeFilter(_event, target) {
    this.filters.orderType = target.dataset.orderType || "all";
    this.render();
  }

  static #onSelectMilestoneSpecialty(_event, target) {
    this.milestoneState.targetSpecialtySlug = target.dataset.slug;
    this.milestoneState.duplicateReplacements = [];
    this._syncMilestoneDefaults();
    this.render();
  }

  static #onSelectMilestoneChoice(_event, target) {
    const idx = Number(target.dataset.groupIndex ?? 0);
    this.milestoneState.choiceSelections[idx] = target.dataset.option;
    this.render();
  }

  static #onSelectStayCharacteristic(_event, target) {
    this.milestoneState.stayCharKey = target.dataset.charKey;
    this.render();
  }

  static async #onStayInSpecialty() {
    const redeemed = this._getRedeemedMilestones();
    const milestoneInfo = computeSpecialtyMilestones(this.actor.system.experience.total, redeemed);
    if (!milestoneInfo.hasPendingMilestone && !game?.user?.isGM) return;

    const charKey = this.milestoneState.stayCharKey;
    if (!ONLY_WAR.CHARACTERISTIC_KEYS.includes(charKey)) return;

    const curMod = Number(this.actor._source.system.characteristics?.[charKey]?.modifier ?? 0);
    await this.actor.update({
      [`system.characteristics.${charKey}.modifier`]: curMod + 5
    });

    const threshold = milestoneInfo.currentMilestone ?? milestoneInfo.nextMilestoneAt;
    await this._recordRedeemedMilestone(threshold);
    const charAbbr = game.i18n.localize(ONLY_WAR.CHARACTERISTICS[charKey].abbr);
    await this._appendXpLog(
      "milestone",
      `Веха ${threshold} ОО: Верность специальности «${this.actor.system.specialty.current}» (+5 ${charAbbr})`,
      0
    );
    ui?.notifications?.info(
      game.i18n.localize("ONLY_WAR.Wizard.Advancement.stayAppliedNotify", { char: charAbbr })
    );
    this.render();
  }

  static async #onApplySpecialtyTransition() {
    const redeemed = this._getRedeemedMilestones();
    const milestoneInfo = computeSpecialtyMilestones(this.actor.system.experience.total, redeemed);
    if (!milestoneInfo.hasPendingMilestone && !game?.user?.isGM) return;

    const compatible = this._compatibleSpecialties();
    const targetDoc = compatible.find(s => s.system.slug === this.milestoneState.targetSpecialtySlug);
    if (!targetDoc) return;

    const spentBefore = Number(this.actor.system.experience.spent ?? 0);
    const oldManualAdj = Number(this.actor._source.system.experience.manualAdjustment ?? 0);

    const regAptitudes = this._collectRegimentAptitudes();
    const aptResolution = resolveCharacterAptitudes({
      specialtyAptitudes: targetDoc.system.aptitudes ?? [],
      regimentAptitudes: regAptitudes,
      duplicateReplacements: this.milestoneState.duplicateReplacements
    });

    const chosenStrings = Object.values(this.milestoneState.choiceSelections)
      .filter(Boolean)
      .flatMap(raw => splitCompoundGrantString(raw));

    const existingItemKeys = new Set(
      this.actor.items.map(i => `${i.type}:${i.name.toLowerCase()}`)
    );
    const itemsToCreate = [];
    const pushUnique = docObj => {
      const key = `${docObj.type}:${docObj.name.toLowerCase()}`;
      if (existingItemKeys.has(key)) return;
      existingItemKeys.add(key);
      itemsToCreate.push(docObj);
    };

    // Skills
    for (const raw of [...(targetDoc.system.startingSkills ?? []), ...chosenStrings]) {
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
      obj.system.grantedFree = true;
      obj.system.xpPaid = 0;
      pushUnique(obj);
    }

    // Talents
    for (const raw of [...(targetDoc.system.startingTalents ?? []), ...chosenStrings]) {
      const firstOption = String(raw).split(/\s+или\s+/i)[0].trim();
      const match = this._talents.find(t => t.name.toLowerCase() === firstOption.toLowerCase());
      if (match) {
        const obj = match.toObject();
        obj.system.grantedFree = true;
        obj.system.xpPaid = 0;
        pushUnique(obj);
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
          obj.system.hasSpecialization = true;
          obj.system.grantedFree = true;
          obj.system.xpPaid = 0;
          pushUnique(obj);
        }
      }
    }

    // Orders
    for (const raw of targetDoc.system.startingOrders ?? []) {
      const match = this._orders.find(o => o.name.toLowerCase() === String(raw).trim().toLowerCase());
      if (match) {
        const obj = match.toObject();
        obj.system.grantedFree = true;
        obj.system.xpPaid = 0;
        pushUnique(obj);
      }
    }

    // Gear, Weapons, Armour & Cybernetics
    for (const raw of [...(targetDoc.system.startingGear ?? []), ...chosenStrings]) {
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
      pushUnique(obj);
    }

    if (itemsToCreate.length) {
      await this.actor.createEmbeddedDocuments("Item", itemsToCreate);
    }

    const history = foundry.utils.deepClone(this.actor._source.system.specialty?.history ?? []);
    if (!history.length && this.actor.system.specialty?.current) {
      history.push({
        name: this.actor.system.specialty.current,
        tier: this.actor.system.specialty.tier || "core",
        xpSpent: 0
      });
    }
    history.push({
      name: targetDoc.name,
      tier: targetDoc.system.tier,
      xpSpent: spentBefore
    });

    const transitionCost = Math.max(0, Number(targetDoc.system.transitionCost ?? 0));
    const actorPatch = {
      "system.specialty.current": targetDoc.name,
      "system.specialty.tier": targetDoc.system.tier,
      "system.specialty.history": history,
      "system.aptitudes": aptResolution.aptitudes
    };
    if (targetDoc.system.comradeType && targetDoc.system.comradeType !== "guardsman") {
      actorPatch["system.comrade.type"] = targetDoc.system.comradeType;
    }

    await this.actor.update(actorPatch);

    // Preserve historical spent XP so retroactive dynamic calculation never alters past expenditures
    const recalculatedSpentWithOldAdjustment = Number(this.actor.system.experience.spent ?? 0);
    const preservedManualAdjustment = computeSpentXpPreservationAdjustment({
      currentManualAdjustment: oldManualAdj,
      spentBefore,
      recalculatedSpentWithOldAdjustment,
      transitionCost
    });
    if (preservedManualAdjustment !== oldManualAdj) {
      await this.actor.update({ "system.experience.manualAdjustment": preservedManualAdjustment });
    }

    const threshold = milestoneInfo.currentMilestone ?? milestoneInfo.nextMilestoneAt;
    await this._recordRedeemedMilestone(threshold);
    await this._appendXpLog(
      "specialty",
      `Веха ${threshold} ОО: Переход в специальность «${targetDoc.name}»`,
      transitionCost
    );
    ui?.notifications?.info(
      game.i18n.localize("ONLY_WAR.Wizard.Advancement.transitionAppliedNotify", { name: targetDoc.name })
    );
    this._syncMilestoneDefaults();
    this.render();
  }

  static async #onAwardXp() {
    const delta = Math.trunc(Number(this.filters.awardAmount ?? 0));
    if (!delta) return;
    const nextTotal = Math.max(0, Number(this.actor.system.experience.total ?? 0) + delta);
    await this.actor.update({ "system.experience.total": nextTotal });
    await this._appendXpLog("award", `+${delta} XP`, 0);
    this.render();
  }

  static async #onBuyCharacteristic(_event, target) {
    const key = target.dataset.charKey;
    const ch = this.actor.system.characteristics?.[key];
    if (!ch || ch.advance >= 4) return;
    const cost = ch.nextStepXpCost ?? 0;
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }
    const nextAdvance = ch.advance + 1;
    await this.actor.update({ [`system.characteristics.${key}.advance`]: nextAdvance });
    await this._appendXpLog(
      "characteristic",
      `${game.i18n.localize(ONLY_WAR.CHARACTERISTICS[key].abbr)} (+${nextAdvance * 5})`,
      cost
    );
    this.render();
  }

  static async #onBuySkill(_event, target) {
    const itemId = target.dataset.itemId;
    const slug = target.dataset.slug;
    const aptSet = this.actor.system.aptitudes ?? new Set(["general"]);

    if (itemId) {
      const existing = this.actor.items.get(itemId);
      if (!existing || existing.system.rank >= 4) return;
      const matches = countMatchingAptitudes(aptSet, existing.system.aptitude1, existing.system.aptitude2);
      const nextRank = existing.system.rank + 1;
      const cost = skillRankXpCost(nextRank, matches);
      if (this.actor.system.experience.available < cost) {
        ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
        return;
      }
      const update = { "system.rank": nextRank };
      if (existing.system.grantedFree) {
        update["system.grantedFree"] = false;
        update["system.freeRanks"] = existing.system.rank;
        update["system.xpPaid"] = null;
      }
      await existing.update(update);
      await this._appendXpLog("skill", `${existing.name} (Ранг ${nextRank})`, cost);
      this.render();
      return;
    }

    const packDoc = this._skills.find(s => s.system.slug === slug);
    if (!packDoc) return;
    const matches = countMatchingAptitudes(aptSet, packDoc.system.aptitude1, packDoc.system.aptitude2);
    const cost = skillRankXpCost(1, matches);
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }

    const obj = packDoc.toObject();
    const specText = this.filters.specializationInput.trim();
    if (obj.system.isSpecialist && !obj.system.specialization && specText) {
      obj.system.specialization = specText;
      obj.name = `${obj.name} (${specText})`;
    }
    obj.system.rank = 1;
    obj.system.freeRanks = 0;
    obj.system.grantedFree = false;
    obj.system.xpPaid = null;
    await this.actor.createEmbeddedDocuments("Item", [obj]);
    await this._appendXpLog("skill", `${obj.name} (Ранг 1)`, cost);
    this.render();
  }

  static async #onBuyTalent(_event, target) {
    const slug = target.dataset.slug;
    const packDoc = this._talents.find(t => t.system.slug === slug);
    if (!packDoc) return;

    const aptSet = this.actor.system.aptitudes ?? new Set(["general"]);
    const matches = countMatchingAptitudes(aptSet, packDoc.system.aptitude1, packDoc.system.aptitude2);
    const cost = this._talentCost(packDoc, matches);
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }

    if (packDoc.system.stackable) {
      const existing = this.actor.items.find(i => i.type === "talent" && i.system.slug === slug);
      if (existing) {
        const nextRank = (existing.system.rank ?? 1) + 1;
        await existing.update({
          "system.rank": nextRank,
          "system.grantedFree": false,
          "system.xpPaid": (existing.system.xpPaid ?? cost) + cost
        });
        if (slug === "sound-constitution") {
          await this.actor.update({
            "system.wounds.max": this.actor._source.system.wounds.max + 1,
            "system.wounds.value": this.actor._source.system.wounds.value + 1
          });
        }
        await this._appendXpLog("talent", `${existing.name} (×${nextRank})`, cost);
        this.render();
        return;
      }
    }

    const obj = packDoc.toObject();
    const specText = this.filters.specializationInput.trim();
    if (obj.system.hasSpecialization && !obj.system.specialization && specText) {
      obj.system.specialization = specText;
      obj.name = `${obj.name} (${specText})`;
    }
    obj.system.grantedFree = false;
    obj.system.xpPaid = cost;
    await this.actor.createEmbeddedDocuments("Item", [obj]);
    if (slug === "sound-constitution") {
      await this.actor.update({
        "system.wounds.max": this.actor._source.system.wounds.max + 1,
        "system.wounds.value": this.actor._source.system.wounds.value + 1
      });
    }
    if (slug === "munitorum-influence") await this._raiseSquadLogistics();
    await this._appendXpLog("talent", obj.name, cost);
    this.render();
  }

  /**
   * Talent price (Table 3-18); «Влияние на Муниторум» costs an extra 5 × the squad's current
   * Logistics Rating.
   */
  _talentCost(talent, matches) {
    const base = talentXpCost(talent.system.tier, matches);
    if (talent.system.slug !== "munitorum-influence") return base;
    const rating = findLogisticsRegiment(this.actor)?.system?.logistics?.baseRating ?? 10;
    return base + munitorumInfluenceSurcharge(rating);
  }

  /** «Влияние на Муниторум»: the squad's Logistics Rating rises by 5 permanently. */
  async _raiseSquadLogistics() {
    const regiment = findLogisticsRegiment(this.actor);
    if (!regiment?.isOwner) {
      ui?.notifications?.info(game.i18n.localize("ONLY_WAR.Logistics.raiseRatingManually"));
      return;
    }
    await regiment.update({ "system.logistics.baseRating": (regiment._source.system.logistics.baseRating ?? 10) + 5 });
  }

  static async #onBuyOrder(_event, target) {
    const slug = target.dataset.slug;
    const packDoc = this._orders.find(o => o.system.slug === slug);
    if (!packDoc) return;
    const aptSet = this.actor.system.aptitudes ?? new Set(["general"]);
    const matches = countMatchingAptitudes(aptSet, packDoc.system.aptitude1, packDoc.system.aptitude2);
    const cost = packDoc.system.xpCost > 0
      ? packDoc.system.xpCost
      : orderXpCost(Math.max(1, packDoc.system.tier), matches);
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }

    const obj = packDoc.toObject();
    obj.system.grantedFree = false;
    obj.system.xpPaid = cost;
    await this.actor.createEmbeddedDocuments("Item", [obj]);
    await this._appendXpLog("order", obj.name, cost);
    this.render();
  }

  static async #onBuyPsyRating() {
    const nextRating = (this.actor.system.psy?.rating ?? 0) + 1;
    const cost = computePsyRatingXpCost(nextRating);
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }
    await this.actor.update({
      "system.psy.rating": nextRating,
      "system.experience.manualAdjustment": (this.actor._source.system.experience.manualAdjustment ?? 0) + cost
    });
    await this._appendXpLog("psyRating", `Пси-рейтинг ${nextRating}`, cost);
    this.render();
  }

  static async #onBuyPsychicPower(_event, target) {
    const slug = target.dataset.slug;
    const packDoc = this._powers.find(p => p.system.slug === slug);
    if (!packDoc) return;
    const cost = packDoc.system.xpCost ?? 0;
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }
    const obj = packDoc.toObject();
    obj.system.grantedFree = false;
    obj.system.xpPaid = cost;
    await this.actor.createEmbeddedDocuments("Item", [obj]);
    await this._appendXpLog("psychicPower", obj.name, cost);
    this.render();
  }
}
