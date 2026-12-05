/**
 * Only War для Foundry VTT v14 — точка входа.
 * Архитектура: `.agents/ARCHITECTURE.md`. План: `.agents/ROADMAP.md`.
 */
import { OW, SYSTEM_ID } from "./module/config.mjs";
import { ACTOR_MODELS, ITEM_MODELS } from "./module/data/_module.mjs";
import { registerSettings } from "./module/settings.mjs";
import { runMigrations } from "./module/migrations/migrate.mjs";

Hooks.once("init", () => {
  console.log(`${SYSTEM_ID} | Инициализация системы Only War`);

  CONFIG.OW = OW;
  globalThis.onlyWar = { config: OW };

  Object.assign(CONFIG.Actor.dataModels, ACTOR_MODELS);
  Object.assign(CONFIG.Item.dataModels, ITEM_MODELS);

  registerSettings();
});

Hooks.once("ready", async () => {
  if (game.user.isActiveGM) await runMigrations();
  console.log(`${SYSTEM_ID} | ${game.i18n.localize("OW.Notify.Ready", { version: game.system.version })}`);
});
