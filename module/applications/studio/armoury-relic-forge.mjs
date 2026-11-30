import { ONLY_WAR } from "../../config.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

export const FORGE_WORLD_TRADITIONS = Object.freeze({
  mars: { name: "Марс (Эталон Омниссии)", hitMod: 5, damageMod: 0, penMod: 1, reliable: true },
  voss: { name: "Восс-Прайм (Штурмовая штамповка)", hitMod: 0, damageMod: 1, penMod: 0, reliable: false },
  accatran: { name: "Аккатран (Десантный булл-пап)", hitMod: 5, damageMod: 0, penMod: 0, reliable: true },
  lucius: { name: "Люций (Перегруженный контур)", hitMod: 0, damageMod: 2, penMod: 2, reliable: false },
  regimentalRelic: { name: "Полковая Реликвия (+10 Страха союзникам)", hitMod: 10, damageMod: 2, penMod: 2, sanctified: true },
  cursedWarpTrophy: { name: "Проклятый трофей Варпа (Осквернённое)", hitMod: 5, damageMod: 3, penMod: 3, tainted: true }
});

export function forgeCustomWeaponData({
  baseName = "Лазган",
  traditionKey = "mars",
  craftsmanship = "best",
  weaponClass = "basic",
  weaponGroup = "las",
  range = 100,
  damageFormula = "1d10+3",
  damageType = "energy",
  penetration = 0
} = {}) {
  const trad = FORGE_WORLD_TRADITIONS[traditionKey] ?? FORGE_WORLD_TRADITIONS.mars;
  const qualities = {};
  if (trad.reliable) qualities.reliable = { value: null };
  if (trad.sanctified) qualities.sanctified = { value: null };
  if (trad.tainted) qualities.tainted = { value: null };

  return {
    name: `${baseName} [${trad.name}]`,
    type: "weapon",
    system: {
      weaponClass,
      weaponGroup,
      craftsmanship,
      availability: trad.sanctified || trad.tainted ? "nearUnique" : "veryRare",
      range,
      damage: {
        formula: trad.damageMod > 0 ? `${damageFormula}+${trad.damageMod}` : damageFormula,
        type: damageType
      },
      penetration: penetration + trad.penMod,
      qualities
    }
  };
}

export default class ArmouryRelicForgeApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "ow-armoury-relic-forge",
    classes: ["only-war", "ow-sheet", "ow-studio-app"],
    tag: "div",
    position: { width: 700, height: 540 },
    window: {
      icon: "fa-solid fa-hammer",
      title: "ONLY_WAR.Studio.forgeTitle",
      resizable: true
    },
    actions: {
      forgeWeapon: ArmouryRelicForgeApp.#onForgeWeapon
    }
  };

  static PARTS = {
    main: { template: "systems/only-war/templates/studio/armoury-relic-forge.hbs" }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.config = ONLY_WAR;
    context.traditions = Object.entries(FORGE_WORLD_TRADITIONS).map(([key, t]) => ({ key, ...t }));
    return context;
  }

  static async #onForgeWeapon() {
    const root = this.element;
    const data = forgeCustomWeaponData({
      baseName: root?.querySelector("[name='wName']")?.value || "Лазган М36",
      traditionKey: root?.querySelector("[name='wTradition']")?.value || "mars",
      craftsmanship: root?.querySelector("[name='wCraft']")?.value || "best",
      range: Number(root?.querySelector("[name='wRange']")?.value || 100),
      damageFormula: root?.querySelector("[name='wDmg']")?.value || "1d10+3",
      penetration: Number(root?.querySelector("[name='wPen']")?.value || 0)
    });
    const created = await Item.implementation.create(data);
    created?.sheet?.render({ force: true });
  }
}
