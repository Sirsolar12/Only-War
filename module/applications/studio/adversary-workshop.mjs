import { ONLY_WAR } from "../../config.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export const ADVERSARY_TEMPLATES = Object.freeze({
  conscript: { label: "Новобранцы СПО (−10)", statDelta: -10, apBonus: 0, woundsDelta: -2 },
  regular: { label: "Регулярная пехота (+0)", statDelta: 0, apBonus: 4, woundsDelta: 0 },
  veteran: { label: "Ветераны / Гренадеры (+10)", statDelta: 10, apBonus: 6, woundsDelta: 4 },
  daemonic: { label: "Одержимый / Демонический", statDelta: 10, apBonus: 4, woundsDelta: 6, fearRating: 2, unnaturalT: 2 },
  cybernetic: { label: "Кибернетический Машина (4)", statDelta: 5, apBonus: 6, woundsDelta: 4 },
  nemesis: { label: "Босс-Немезида (+15)", statDelta: 15, apBonus: 8, woundsDelta: 12, classification: "master" },
  enemyAce: { label: "Вражеский Ас (Табл. 4-7/4-8)", statDelta: 15, apBonus: 5, woundsDelta: 6, classification: "elite" }
});

/**
 * Pure Adversary / Horde / Nemesis / Ace Data Builder.
 */
export function buildCustomAdversaryData({
  name = "Боец противника",
  faction = "chaos",
  templateKey = "regular",
  threatLevel = 3,
  asHorde = false,
  hordeMagnitude = 30
} = {}) {
  const tpl = ADVERSARY_TEMPLATES[templateKey] ?? ADVERSARY_TEMPLATES.regular;
  const baseVal = Math.max(15, Math.min(75, 25 + threatLevel * 3 + tpl.statDelta));
  const characteristics = {};
  for (const k of ONLY_WAR.CHARACTERISTIC_KEYS) {
    characteristics[k] = {
      base: baseVal,
      advance: 0,
      modifier: 0,
      unnatural: k === "t" && tpl.unnaturalT ? tpl.unnaturalT : 0
    };
  }
  const maxWounds = Math.max(5, 10 + threatLevel * 2 + tpl.woundsDelta);

  return {
    name,
    type: "npc",
    system: {
      classification: tpl.classification || "troop",
      faction,
      threatRating: threatLevel,
      fearRating: tpl.fearRating ?? 0,
      characteristics,
      wounds: { value: maxWounds, max: maxWounds, critical: 0 },
      customArmour: { mode: "simple", simple: tpl.apBonus },
      horde: {
        enabled: Boolean(asHorde),
        magnitude: { value: hordeMagnitude, max: hordeMagnitude }
      }
    }
  };
}

export default class AdversaryWorkshopApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "ow-adversary-workshop",
    classes: ["only-war", "ow-sheet", "ow-studio-app"],
    tag: "div",
    position: { width: 700, height: 560 },
    window: {
      icon: "fa-solid fa-skull-crossbones",
      title: "ONLY_WAR.Studio.adversaryTitle",
      resizable: true
    },
    actions: {
      createAdversary: AdversaryWorkshopApp.#onCreateAdversary
    }
  };

  static PARTS = {
    main: { template: "systems/only-war/templates/studio/adversary-workshop.hbs" }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    context.templates = Object.entries(ADVERSARY_TEMPLATES).map(([key, t]) => ({ key, ...t }));
    return context;
  }

  static async #onCreateAdversary() {
    const root = this.element;
    const data = buildCustomAdversaryData({
      name: root?.querySelector("[name='advName']")?.value || "Кровавый Договор",
      faction: root?.querySelector("[name='advFaction']")?.value || "chaos",
      templateKey: root?.querySelector("[name='advTemplate']")?.value || "regular",
      threatLevel: Number(root?.querySelector("[name='advThreat']")?.value || 3),
      asHorde: Boolean(root?.querySelector("[name='advHorde']")?.checked),
      hordeMagnitude: Number(root?.querySelector("[name='advMag']")?.value || 30)
    });
    const created = await Actor.implementation.create(data);
    created?.sheet?.render({ force: true });
  }
}
