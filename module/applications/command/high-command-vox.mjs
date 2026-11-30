import { ONLY_WAR } from "../../config.mjs";
import { placeAreaRegion } from "../../canvas/regions.mjs";
import {
  HIGH_COMMAND_SUPPORTS,
  computeAfterActionDebrief,
  evaluateSupportRequest,
  garbleVoxTransmission
} from "../../helpers/regiment-logistics.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 10 — High Command Officers, Vox-Net Dispatch Terminal, Support Requests & After-Action Debrief (`ApplicationV2`).
 */
export default class HighCommandVoxApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.regiment = options.regiment ?? game.actors?.find?.(a => a.type === "regiment") ?? null;
  }

  static DEFAULT_OPTIONS = {
    id: "ow-high-command-vox",
    classes: ["only-war", "ow-sheet", "ow-command-app"],
    tag: "div",
    position: { width: 780, height: 700 },
    window: {
      icon: "fa-solid fa-tower-broadcast",
      title: "ONLY_WAR.Command.highCommandTitle",
      resizable: true
    },
    actions: {
      saveStandings: HighCommandVoxApp.#onSaveStandings,
      sendVoxDispatch: HighCommandVoxApp.#onSendVoxDispatch,
      requestSupport: HighCommandVoxApp.#onRequestSupport,
      submitDebrief: HighCommandVoxApp.#onSubmitDebrief
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/command/high-command-vox.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    context.standing = this.regiment?.system?.commandStanding ?? {
      commander: 0,
      commissar: 0,
      quartermaster: 0,
      mechanicus: 0,
      ministorum: 0
    };
    context.supports = Object.entries(HIGH_COMMAND_SUPPORTS).map(([key, s]) => ({ key, ...s }));
    return context;
  }

  static async #onSaveStandings() {
    if (!this.regiment) return;
    const root = this.element;
    await this.regiment.update({
      "system.commandStanding": {
        commander: Number(root?.querySelector("[name='stCommander']")?.value || 0),
        commissar: Number(root?.querySelector("[name='stCommissar']")?.value || 0),
        quartermaster: Number(root?.querySelector("[name='stQuartermaster']")?.value || 0),
        mechanicus: Number(root?.querySelector("[name='stMechanicus']")?.value || 0),
        ministorum: Number(root?.querySelector("[name='stMinistorum']")?.value || 0)
      }
    });
  }

  static async #onSendVoxDispatch() {
    const root = this.element;
    const sender = root?.querySelector("[name='voxSender']")?.value || "КП ПОЛКА «АКВИЛА-1»";
    const rawText = root?.querySelector("[name='voxMessage']")?.value || "Удерживать рубеж любой ценой.";
    const staticPct = Number(root?.querySelector("[name='voxStatic']")?.value || 0);
    const transmitted = garbleVoxTransmission(rawText, staticPct);

    await ChatMessage.implementation.create({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>++ ВОКС-КАНАЛ: ${sender} ++</h3></header><p><code>${transmitted}</code></p></div>`,
      flags: { "only-war": { voxPlainText: rawText, voxStatic: staticPct } }
    });
  }

  static async #onRequestSupport() {
    const key = this.element?.querySelector("[name='supportKey']")?.value || "earthshakerBarrage";
    const roll = await new Roll("1d100").evaluate();
    const res = evaluateSupportRequest({
      supportKey: key,
      commanderStanding: this.regiment?.system?.commandStanding?.commander ?? 0,
      commandTarget: 45,
      hasVoxCaster: true,
      d100Roll: roll.total
    });

    if (res.approved && res.supportProfile.blastRadius > 0) {
      await placeAreaRegion({
        shapeType: "circle",
        radiusMeters: res.supportProfile.blastRadius,
        color: "#dc2626",
        label: res.supportProfile.label
      });
    }

    await roll.toMessage({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${res.supportProfile.label}</h3></header><p>${res.approved ? `Одобрено! Подлёт через ${res.arrivalRounds} р.` : "Отказано штабом полка."}</p></div>`
    });
  }

  static async #onSubmitDebrief() {
    if (!this.regiment) return;
    const root = this.element;
    const primaryCompleted = Boolean(root?.querySelector("[name='debPrimary']")?.checked);
    const secondaryCompleted = Boolean(root?.querySelector("[name='debSecondary']")?.checked);
    const secretCompleted = Boolean(root?.querySelector("[name='debSecret']")?.checked);
    const reportTone = root?.querySelector("[name='debTone']")?.value || "honest";

    const deb = computeAfterActionDebrief({
      primaryCompleted,
      secondaryCompleted,
      secretCompleted,
      casualtiesCount: this.regiment.system.squad?.casualties?.length ?? 0,
      vehiclesLost: 0,
      reportTone,
      socialNetDoS: 1
    });

    // Batch award XP & Scrip to all Squad Members!
    for (const uuid of this.regiment.system.squad?.members ?? []) {
      const m = await fromUuid(uuid);
      if (m && m.type === "character") {
        await m.update({
          "system.experience.total": (m.system.experience?.total ?? 0) + deb.xpAward,
          "system.pay.scrip": (m.system.pay?.scrip ?? 0) + deb.scripAward
        });
      }
    }

    const st = this.regiment.system.commandStanding;
    await this.regiment.update({
      "system.commandStanding.commander": Math.max(-50, Math.min(50, st.commander + deb.commanderDelta)),
      "system.commandStanding.quartermaster": Math.max(-50, Math.min(50, st.quartermaster + deb.quartermasterDelta)),
      "system.commandStanding.commissar": Math.max(-50, Math.min(50, st.commissar + deb.commissarDelta)),
      "system.logistics.missionStatusMod": deb.logisticsModDelta
    });

    await ChatMessage.implementation.create({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>++ ПОСЛЕБОЕВОЙ ПРИКАЗ ПО ПОЛКУ ++</h3></header><p>+${deb.xpAward} ОО • +${deb.scripAward} расписок • Доверие Командира: ${deb.commanderDelta >= 0 ? `+${deb.commanderDelta}` : deb.commanderDelta}</p></div>`
    });
    this.render();
  }
}
