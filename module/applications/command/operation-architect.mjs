import { ONLY_WAR } from "../../config.mjs";
import { evaluateMassBattleTurn } from "../../helpers/vehicle-combat.mjs";
import { generateOperationalOrder } from "../../helpers/regiment-logistics.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 10 — Operation Architect (`Штаб Операций`):
 * Builds or procedurally generates Imperial Guard Operational Orders, whispered Secret Directives,
 * Fog-of-War Intel checks, Operation Countdown, Sudden Complications, and Mass Battle Advantage!
 */
export default class OperationArchitectApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.regiment = options.regiment ?? game.actors?.find?.(a => a.type === "regiment") ?? null;
  }

  static DEFAULT_OPTIONS = {
    id: "ow-operation-architect",
    classes: ["only-war", "ow-sheet", "ow-command-app"],
    tag: "div",
    position: { width: 760, height: 680 },
    window: {
      icon: "fa-solid fa-map-location-dot",
      title: "ONLY_WAR.Command.operationArchitectTitle",
      resizable: true
    },
    actions: {
      generateRandomOp: OperationArchitectApp.#onGenerateRandomOp,
      saveOperation: OperationArchitectApp.#onSaveOperation,
      broadcastBriefing: OperationArchitectApp.#onBroadcastBriefing,
      whisperSecretDirective: OperationArchitectApp.#onWhisperSecretDirective,
      stepMassBattle: OperationArchitectApp.#onStepMassBattle
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/command/operation-architect.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    context.regiment = this.regiment;
    context.op = this.regiment?.system?.activeOperation ?? {
      codeName: "ЖЕЛЕЗНЫЙ МОЛОТ",
      operationType: "assault",
      primaryObjective: "",
      secondaryObjective: "",
      secretDirective: "",
      secretRecipientRole: "commissar",
      intelAccuracy: 75,
      hoursRemaining: 24,
      complication: ""
    };
    context.massBattleAdvantage = this.regiment?.system?.massBattle?.advantage ?? 0;
    return context;
  }

  static async #onGenerateRandomOp() {
    const opType = this.element?.querySelector("[name='operationType']")?.value || "assault";
    const role = this.element?.querySelector("[name='secretRecipientRole']")?.value || "commissar";
    const generated = generateOperationalOrder({
      operationType: opType,
      recipientRole: role,
      seed: Math.floor(Math.random() * 100)
    });
    if (this.regiment) {
      await this.regiment.update({ "system.activeOperation": generated });
    }
    this.render();
  }

  static async #onSaveOperation() {
    if (!this.regiment) return;
    const root = this.element;
    const opData = {
      codeName: root?.querySelector("[name='codeName']")?.value || "",
      operationType: root?.querySelector("[name='operationType']")?.value || "assault",
      primaryObjective: root?.querySelector("[name='primaryObjective']")?.value || "",
      secondaryObjective: root?.querySelector("[name='secondaryObjective']")?.value || "",
      secretDirective: root?.querySelector("[name='secretDirective']")?.value || "",
      secretRecipientRole: root?.querySelector("[name='secretRecipientRole']")?.value || "commissar",
      intelAccuracy: Number(root?.querySelector("[name='intelAccuracy']")?.value || 75),
      hoursRemaining: Number(root?.querySelector("[name='hoursRemaining']")?.value || 24),
      complication: root?.querySelector("[name='complication']")?.value || ""
    };
    await this.regiment.update({ "system.activeOperation": opData });
    ui?.notifications?.info(game.i18n.localize("ONLY_WAR.Command.opSaved"));
  }

  static async #onBroadcastBriefing() {
    await OperationArchitectApp.#onSaveOperation.call(this);
    const op = this.regiment?.system?.activeOperation;
    if (!op) return;
    await ChatMessage.implementation.create({
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>++ БОЕВОЙ ПРИКАЗ: ${op.codeName} ++</h3></header><p><strong>Основная задача:</strong> ${op.primaryObjective}</p><p><strong>Вторичная задача:</strong> ${op.secondaryObjective}</p><p><em>Срок исполнения: ${op.hoursRemaining} ч.</em></p></div>`
    });
  }

  static async #onWhisperSecretDirective() {
    await OperationArchitectApp.#onSaveOperation.call(this);
    const op = this.regiment?.system?.activeOperation;
    if (!op?.secretDirective) return;
    const gmIds = game.users?.filter?.(u => u.isGM)?.map(u => u.id) ?? [];
    await ChatMessage.implementation.create({
      whisper: gmIds,
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>++ СЕКРЕТНЫЙ ПАКЕТ (${op.secretRecipientRole.toUpperCase()}) ++</h3></header><p>${op.secretDirective}</p></div>`
    });
  }

  static async #onStepMassBattle(_event, target) {
    if (!this.regiment) return;
    const objDone = Number(target.dataset.obj || 0);
    const cur = this.regiment.system.massBattle?.advantage ?? 0;
    const res = evaluateMassBattleTurn({ currentAdvantage: cur, squadObjectivesCompleted: objDone });
    await this.regiment.update({
      "system.massBattle.advantage": res.nextAdvantage,
      "system.massBattle.phase": res.battleState
    });
    this.render();
  }
}
