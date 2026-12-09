/**
 * Only War для Foundry VTT v14 — точка входа.
 * Архитектура: `.agents/ARCHITECTURE.md`. План: `.agents/ROADMAP.md`.
 */
import { OW, SYSTEM_ID } from "./module/config.mjs";
import { ACTOR_MODELS, ITEM_MODELS } from "./module/data/_module.mjs";
import { registerSettings } from "./module/settings.mjs";
import { runMigrations } from "./module/migrations/migrate.mjs";
import { OnlyWarActor } from "./module/documents/actor.mjs";
import { OnlyWarItem } from "./module/documents/item.mjs";
import { DebugActorSheet } from "./module/applications/sheets/debug-actor-sheet.mjs";
import { DebugItemSheet } from "./module/applications/sheets/debug-item-sheet.mjs";

const SLICE_TEMPLATES = [
  "systems/only-war/templates/actor/debug-sheet.hbs",
  "systems/only-war/templates/item/debug-sheet.hbs",
  "systems/only-war/templates/chat/attack.hbs",
];

Hooks.once("init", () => {
  console.log(`${SYSTEM_ID} | Инициализация системы Only War`);

  CONFIG.OW = OW;
  globalThis.onlyWar = { config: OW };

  Object.assign(CONFIG.Actor.dataModels, ACTOR_MODELS);
  Object.assign(CONFIG.Item.dataModels, ITEM_MODELS);

  // Документы среза (OW-UI-ATTACK-SLICE п. 1.4)
  CONFIG.Actor.documentClass = OnlyWarActor;
  CONFIG.Item.documentClass = OnlyWarItem;

  // Отладочные листы п. 4 (makeDefault: true; актёр — character и npc, предмет — weapon и armour)
  foundry.applications.apps.DocumentSheetConfig.registerSheet("Actor", SYSTEM_ID, DebugActorSheet, {
    label: "OW.Slice.sheet.actorLabel",
    types: ["character", "npc"],
    makeDefault: true,
  });
  foundry.applications.apps.DocumentSheetConfig.registerSheet("Item", SYSTEM_ID, DebugItemSheet, {
    label: "OW.Slice.sheet.itemLabel",
    types: ["weapon", "armour"],
    makeDefault: true,
  });

  // Шаблоны среза — предзагрузка (v14)
  foundry.applications.handlebars.loadTemplates(SLICE_TEMPLATES);

  // Словарь пар { id, label } из CONFIG.OW — выборы в формах листов (префикс `ow`, PITFALLS §8)
  Handlebars.registerHelper("owChoices", (name) =>
    Object.entries(CONFIG.OW[name] ?? {}).map(([id, v]) => ({ id, label: v.label })));

  registerSettings();
});

Hooks.once("ready", async () => {
  if (game.user.isActiveGM) await runMigrations();
  console.log(`${SYSTEM_ID} | ${game.i18n.localize("OW.Notify.Ready", { version: game.system.version })}`);
});
