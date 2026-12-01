import { ONLY_WAR } from "../../config.mjs";
import { loadPackDocuments } from "../../helpers/compendium-loader.mjs";
import { countMatchingAptitudes, orderXpCost, skillRankXpCost, talentXpCost } from "../../helpers/rules.mjs";
import { computePsyRatingXpCost } from "../../helpers/wizard-logic.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Interactive Foundry VTT v14 ApplicationV2 XP Shop & Advancement Manager (`character` Actors).
 * Calculates Aptitude-matched XP costs across Characteristics, Skills, Tier 1-3 Talents, Orders, and Psychic Powers.
 */
export default class AdvancementManager extends HandlebarsApplicationMixin(ApplicationV2) {
  /**
   * @param {object} options
   * @param {Actor} options.actor - Target `character` Actor
   */
  constructor(options = {}) {
    super(options);
    this.actor = options.actor;
    this.tab = "characteristics";
    this._loaded = false;
    this._skills = [];
    this._talents = [];
    this._orders = [];
    this._powers = [];

    this.filters = {
      search: "",
      tier: "all",
      specializationInput: "",
      awardAmount: 100
    };
  }

  static DEFAULT_OPTIONS = {
    id: "only-war-advancement-manager",
    tag: "div",
    classes: ["only-war", "ow-wizard", "ow-advancement-manager"],
    position: { width: 900, height: 780 },
    window: {
      icon: "fa-solid fa-medal",
      resizable: true,
      title: "ONLY_WAR.Wizard.Advancement.title"
    },
    actions: {
      switchTab: AdvancementManager.#onSwitchTab,
      setTierFilter: AdvancementManager.#onSetTierFilter,
      awardXp: AdvancementManager.#onAwardXp,
      buyCharacteristic: AdvancementManager.#onBuyCharacteristic,
      buySkill: AdvancementManager.#onBuySkill,
      buyTalent: AdvancementManager.#onBuyTalent,
      buyOrder: AdvancementManager.#onBuyOrder,
      buyPsyRating: AdvancementManager.#onBuyPsyRating,
      buyPsychicPower: AdvancementManager.#onBuyPsychicPower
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
    [this._skills, this._talents, this._orders, this._powers] = await Promise.all([
      loadPackDocuments("skills", { types: "skill" }),
      loadPackDocuments("talents", { types: "talent" }),
      loadPackDocuments("orders", { types: "order" }),
      loadPackDocuments("psychic-powers", { types: "psychicPower" })
    ]);
    this._loaded = true;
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

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    await this._ensureCatalogs();

    const sys = this.actor.system;
    const aptSet = sys.aptitudes ?? new Set(["general"]);
    const availXp = sys.experience.available ?? 0;
    const query = this.filters.search.trim().toLowerCase();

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
        if (this.filters.tier !== "all" && String(t.system.tier) !== this.filters.tier) return false;
        if (query && !t.name.toLowerCase().includes(query) && !t.system.prerequisites.toLowerCase().includes(query)) {
          return false;
        }
        return true;
      })
      .map(t => {
        const matches = countMatchingAptitudes(aptSet, t.system.aptitude1, t.system.aptitude2);
        const cost = talentXpCost(t.system.tier, matches);
        const owned = !t.system.isSpecialist && ownedTalentNames.has(t.name.toLowerCase());
        return {
          slug: t.system.slug,
          name: t.name,
          tier: t.system.tier,
          prerequisites: t.system.prerequisites || "—",
          isSpecialist: t.system.isSpecialist,
          matches,
          cost,
          owned,
          canAfford: !owned && availXp >= cost
        };
      })
      .sort((a, b) => a.tier - b.tier || a.cost - b.cost || a.name.localeCompare(b.name, "ru"));

    // 4. Orders & Psychic Powers
    const ownedOrderSlugs = new Set(
      this.actor.items.filter(i => i.type === "order").map(i => i.system.slug || i.name)
    );
    const orderRows = this._orders
      .filter(o => !o.system.grantedFree && (!query || o.name.toLowerCase().includes(query)))
      .map(o => {
        const matches = countMatchingAptitudes(aptSet, o.system.aptitude1, o.system.aptitude2);
        const cost = o.system.xpCost > 0
          ? o.system.xpCost
          : orderXpCost(Math.max(1, o.system.tier), matches);
        const owned = ownedOrderSlugs.has(o.system.slug) || ownedOrderSlugs.has(o.name);
        return {
          slug: o.system.slug,
          name: o.name,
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
        .filter(p => !query || p.name.toLowerCase().includes(query))
        .map(p => {
          const owned = ownedPowerSlugs.has(p.system.slug) || ownedPowerSlugs.has(p.name);
          return {
            slug: p.system.slug,
            name: p.name,
            disciplineLabel: ONLY_WAR.PSYCHIC_DISCIPLINES[p.system.discipline],
            prerequisites: p.system.prerequisites || "—",
            cost: p.system.xpCost,
            owned,
            canAfford: !owned && availXp >= p.system.xpCost
          };
        })
      : [];

    // 5. XP Log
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
      tabs: [
        { id: "characteristics", label: "ONLY_WAR.Wizard.Advancement.tabChars", active: this.tab === "characteristics" },
        { id: "skills", label: "ONLY_WAR.Sheet.Tabs.skills", active: this.tab === "skills" },
        { id: "talents", label: "ONLY_WAR.Sheet.Tabs.talents", active: this.tab === "talents" },
        { id: "ordersPowers", label: "ONLY_WAR.Wizard.Advancement.tabOrdersPowers", active: this.tab === "ordersPowers" },
        { id: "log", label: "ONLY_WAR.Wizard.Advancement.tabLog", active: this.tab === "log" }
      ],
      isTabChars: this.tab === "characteristics",
      isTabSkills: this.tab === "skills",
      isTabTalents: this.tab === "talents",
      isTabOrdersPowers: this.tab === "ordersPowers",
      isTabLog: this.tab === "log",
      tierButtons: [
        { value: "all", label: "ONLY_WAR.Common.all", active: this.filters.tier === "all" },
        { value: "1", label: "T1", active: this.filters.tier === "1" },
        { value: "2", label: "T2", active: this.filters.tier === "2" },
        { value: "3", label: "T3", active: this.filters.tier === "3" }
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
  }

  static #onSwitchTab(_event, target) {
    this.tab = target.dataset.tab;
    this.render();
  }

  static #onSetTierFilter(_event, target) {
    this.filters.tier = target.dataset.tier;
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
    const cost = talentXpCost(packDoc.system.tier, matches);
    if (this.actor.system.experience.available < cost) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.insufficientXp"));
      return;
    }

    // Stackable talent (e.g. Sound Constitution)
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
    if (obj.system.isSpecialist && !obj.system.specialization && specText) {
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
    await this._appendXpLog("talent", obj.name, cost);
    this.render();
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
