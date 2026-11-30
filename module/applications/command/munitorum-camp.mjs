import { ONLY_WAR } from "../../config.mjs";
import {
  IMPERIAL_MEDALS,
  evaluateMunitorumRequisition,
  generateReplacementComrade,
  resolveAmmoModification,
  resolveDailyMarch,
  resolveInfirmaryCare,
  resolveNightWatchAndRest,
  resolveTrenchGamblingRound
} from "../../helpers/regiment-logistics.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 10 — Munitorum Requisition, Quartermaster, Trench Gambling, Field Camp, March & Infirmary (`ApplicationV2`).
 */
export default class MunitorumCampApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.regiment = options.regiment ?? game.actors?.find?.(a => a.type === "regiment") ?? null;
    this.actor = options.actor ?? game.user?.character ?? null;
  }

  static DEFAULT_OPTIONS = {
    id: "ow-munitorum-camp",
    classes: ["only-war", "ow-sheet", "ow-command-app"],
    tag: "div",
    position: { width: 760, height: 680 },
    window: {
      icon: "fa-solid fa-boxes-stacked",
      title: "ONLY_WAR.Command.munitorumTitle",
      resizable: true
    },
    actions: {
      requisitionItem: MunitorumCampApp.#onRequisitionItem,
      syncStandardKit: MunitorumCampApp.#onSyncStandardKit,
      playTrenchGamble: MunitorumCampApp.#onPlayTrenchGamble,
      runDailyMarch: MunitorumCampApp.#onRunDailyMarch,
      runNightRest: MunitorumCampApp.#onRunNightRest,
      runInfirmary: MunitorumCampApp.#onRunInfirmary,
      craftSpecialAmmo: MunitorumCampApp.#onCraftSpecialAmmo,
      awardMedal: MunitorumCampApp.#onAwardMedal,
      replaceComrade: MunitorumCampApp.#onReplaceComrade
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/command/munitorum-camp.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    context.regiment = this.regiment;
    context.actor = this.actor;
    context.medals = Object.entries(IMPERIAL_MEDALS).map(([key, m]) => ({ key, ...m }));
    context.baseLogistics = this.regiment?.system?.logistics?.effectiveRating ?? 20;
    context.rationsDays = this.regiment?.system?.camp?.rationsDays ?? 7;
    return context;
  }

  static async #onRequisitionItem() {
    const root = this.element;
    const itemName = root?.querySelector("[name='reqItemName']")?.value?.trim() || "Полковой боекомплект";
    const availability = root?.querySelector("[name='reqAvailability']")?.value || "scarce";
    const craftsmanship = root?.querySelector("[name='reqCraftsmanship']")?.value || "common";
    const frontKey = root?.querySelector("[name='reqFront']")?.value || "contested";
    const timeKey = root?.querySelector("[name='reqTime']")?.value || "weeksToMonths";
    const barterCount = Number(root?.querySelector("[name='reqBarter']")?.value || 0);

    const roll = await new Roll("1d100").evaluate();
    const res = evaluateMunitorumRequisition({
      baseLogistics: this.regiment?.system?.logistics?.effectiveRating ?? 20,
      frontConditionKey: frontKey,
      timeAtFrontKey: timeKey,
      quartermasterStanding: this.regiment?.system?.commandStanding?.quartermaster ?? 0,
      availability,
      craftsmanship,
      barterCount,
      d100Roll: roll.total
    });

    if (res.success && this.actor) {
      await Item.implementation.create(
        {
          name: itemName,
          type: "gear",
          system: { quantity: res.quantityIssued, availability, craftsmanship }
        },
        { parent: this.actor }
      );
    }

    const mishapHtml = res.mishap ? `<p class="ow-badge--danger">${res.mishap.summary}</p>` : "";
    await roll.toMessage({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${itemName} (${roll.total} / ${res.effectiveTarget})</h3></header><p>${res.success ? `+${res.quantityIssued}` : "—"}</p>${mishapHtml}</div>`
    });
    this.render();
  }

  static async #onSyncStandardKit() {
    if (!this.regiment) return;
    const kitDocs = [...this.regiment.items].filter(i => i.type !== "regimentOption");
    for (const uuid of this.regiment.system.squad?.members ?? []) {
      const member = await fromUuid(uuid);
      if (!member) continue;
      const existingNames = new Set([...member.items].map(i => i.name));
      const missing = kitDocs.filter(k => !existingNames.has(k.name)).map(k => k.toObject());
      if (missing.length > 0) {
        await member.createEmbeddedDocuments("Item", missing);
      }
    }
    ui?.notifications?.info(game.i18n.localize("ONLY_WAR.Command.kitSynced"));
  }

  static async #onPlayTrenchGamble() {
    if (!this.actor) return;
    const stake = Math.max(1, Number(this.element?.querySelector("[name='gambleStake']")?.value || 10));
    const pRoll = await new Roll("1d100").evaluate();
    const hRoll = await new Roll("1d100").evaluate();
    const hasCheat = [...this.actor.items].some(i => /краплён|печён|marked|loaded/i.test(i.name));
    const res = resolveTrenchGamblingRound({
      playerTarget: this.actor.getSkillTarget?.("deceive")?.target ?? 35,
      playerRoll: pRoll.total,
      houseTarget: 40,
      houseRoll: hRoll.total,
      stakeScrip: stake,
      usingCheatingGear: hasCheat
    });
    const curScrip = this.actor.system.pay?.scrip ?? 0;
    await this.actor.update({ "system.pay.scrip": Math.max(0, curScrip + res.scripDelta) });
    this.render();
  }

  static async #onRunDailyMarch() {
    const hours = Number(this.element?.querySelector("[name='marchHours']")?.value || 8);
    const tRoll = await new Roll("1d100").evaluate();
    const march = resolveDailyMarch({
      hoursMarched: hours,
      currentRationsDays: this.regiment?.system?.camp?.rationsDays ?? 7,
      toughnessRoll: tRoll.total,
      toughnessTotal: this.actor?.system?.characteristics?.t?.total ?? 35
    });
    if (this.regiment) {
      await this.regiment.update({ "system.camp.rationsDays": march.nextRationsDays });
    }
    if (march.fatigueInflicted > 0 && this.actor?.system?.fatigue) {
      await this.actor.update({ "system.fatigue.value": (this.actor.system.fatigue.value ?? 0) + march.fatigueInflicted });
    }
    await ChatMessage.implementation.create({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${game.i18n.localize("ONLY_WAR.Command.marchReport")}</h3></header><p>${march.distanceKm} км</p></div>`
    });
    this.render();
  }

  static async #onRunNightRest() {
    const sRoll = await new Roll("1d100").evaluate();
    const rest = resolveNightWatchAndRest({
      sentryTarget: this.actor?.getSkillTarget?.("awareness")?.target ?? 40,
      sentryRoll: sRoll.total,
      hasRatlingChef: Boolean(this.actor?.hasTalent?.("combat-chef") || this.actor?.hasTalent?.("sh-divine-chef")),
      chefSuccess: true
    });
    if (this.actor?.system?.fatigue) {
      await this.actor.update({
        "system.fatigue.value": Math.max(0, (this.actor.system.fatigue.value ?? 0) - rest.fatigueRecovered)
      });
    }
    this.render();
  }

  static async #onRunInfirmary() {
    if (!this.actor?.system?.wounds) return;
    const inf = resolveInfirmaryCare({
      daysRested: 1,
      medicaeSuccess: true,
      medicaeDoS: 2,
      intBonus: this.actor.system.characteristics?.int?.bonus ?? 3,
      isHeavilyDamaged: this.actor.system.wounds.heavilyDamaged
    });
    await this.actor.update({
      "system.wounds.value": Math.min(this.actor.system.wounds.max, this.actor.system.wounds.value + inf.woundsHealed)
    });
    this.render();
  }

  static async #onCraftSpecialAmmo() {
    if (!this.actor) return;
    const mod = resolveAmmoModification({ armourerSuccess: true, dos: 2, availableStandardClips: 2 });
    if (mod.convertedClips > 0) {
      await Item.implementation.create(
        {
          name: "Экспансивные спецпатроны (Man-Stopper)",
          type: "ammunition",
          system: { quantity: mod.convertedClips, penetrationMod: 3 }
        },
        { parent: this.actor }
      );
    }
    this.render();
  }

  static async #onAwardMedal() {
    if (!this.actor) return;
    const medalKey = this.element?.querySelector("[name='medalKey']")?.value || "eagleOrdinary";
    const medal = IMPERIAL_MEDALS[medalKey] ?? IMPERIAL_MEDALS.eagleOrdinary;
    const medalMods = medal["changes"];
    await ActiveEffect.implementation.create(
      {
        name: medal.name,
        img: "systems/only-war/assets/icons/specialty-star.svg",
        system: { changes: medalMods }
      },
      { parent: this.actor }
    );
    this.render();
  }

  static async #onReplaceComrade() {
    if (!this.actor || this.actor.type !== "character") return;
    const oldName = this.actor.system.comrade?.name || "Рядовой";
    const rep = generateReplacementComrade({
      fallenName: oldName,
      missionName: this.regiment?.system?.activeOperation?.codeName || "Фронт Спинварда",
      indexSeed: Math.floor(Math.random() * 10)
    });
    await this.actor.update({ "system.comrade": { ...this.actor.system.comrade, ...rep.replacement } });
    if (this.regiment) {
      const cas = [...(this.regiment.system.squad?.casualties ?? []), rep.casualtyEntry];
      await this.regiment.update({ "system.squad.casualties": cas });
    }
    this.render();
  }
}
