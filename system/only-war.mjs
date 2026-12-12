/**
 * Only War для Foundry VTT v14 — точка входа.
 * Архитектура: `.agents/ARCHITECTURE.md`. План: `.agents/ROADMAP.md`.
 * Срез атаки (OW-UI-ATTACK-SLICE пп. 1.4, 3.2, 4): регистрация документов, листов, шаблонов,
 * настройки, карточек чата и сокета.
 * @rule OW-UI-ATTACK-SLICE
 */
import { OW, SYSTEM_ID } from "./module/config.mjs";
import { ACTOR_MODELS, ITEM_MODELS } from "./module/data/_module.mjs";
import { registerSettings } from "./module/settings.mjs";
import { runMigrations } from "./module/migrations/migrate.mjs";
import { OnlyWarActor } from "./module/documents/actor.mjs";
import { OnlyWarItem } from "./module/documents/item.mjs";
import { DebugActorSheet } from "./module/applications/sheets/debug-actor-sheet.mjs";
import { DebugItemSheet } from "./module/applications/sheets/debug-item-sheet.mjs";
import { registerChatCards } from "./module/applications/chat/attack-cards.mjs";
import { registerSocket } from "./module/automation/socket.mjs";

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

  // Отладочные листы п. 4 (makeDefault: true; актёр — character и npc, предмет — все шесть типов
  // фазы 1: OW-DATA-ITEM п. 8, Q-262).
  // v14: первый аргумент — класс документа, не строка (ревью Q-252 F-01)
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Actor, SYSTEM_ID, DebugActorSheet, {
    label: "OW.Slice.sheet.actorLabel",
    types: ["character", "npc"],
    makeDefault: true,
  });
  foundry.applications.apps.DocumentSheetConfig.registerSheet(foundry.documents.Item, SYSTEM_ID, DebugItemSheet, {
    label: "OW.Slice.sheet.itemLabel",
    types: ["weapon", "armour", "gear", "ammo", "talent", "trait"],
    makeDefault: true,
  });

  // Шаблоны среза — предзагрузка (v14)
  foundry.applications.handlebars.loadTemplates(SLICE_TEMPLATES);

  // Словарь пар { id, label } из CONFIG.OW — выборы в формах листов (префикс `ow`, PITFALLS §8)
  Handlebars.registerHelper("owChoices", (name) =>
    Object.entries(CONFIG.OW[name] ?? {}).map(([id, v]) => ({ id, label: v.label })));

  // Зона попадания — рука или нога (кнопка «⇄», п. 2.4а / п. 3.2; префикс `ow`)
  Handlebars.registerHelper("owIsLimb", (zone) => /^(left|right)(Arm|Leg)$/.test(zone ?? ""));

  // Карточки чата среза (п. 3.2, п. 3.3): кнопки защиты, «⇄», «Отменить»
  registerChatCards();

  registerSettings();
});

Hooks.once("ready", async () => {
  // Канал system.only-war — обработчик защиты у активного Мастера (п. 3.2 шаг 5).
  // Отправитель сокета не удостоверяется сервером (⚙️ A13 — доверие за столом; надёжный маршрут — фаза 6)
  registerSocket();
  if (game.user.isActiveGM) await runMigrations();
  console.log(`${SYSTEM_ID} | ${game.i18n.localize("OW.Notify.Ready", { version: game.system.version })}`);
});
