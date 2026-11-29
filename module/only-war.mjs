/**
 * Only War
 * Entry point, loaded through the "esmodules" list in system.json.
 *
 * Everything the system plugs into Foundry is registered in the `init` hook, which runs once, before documents are
 * created and before the world's data is available.
 */
import { SYSTEM } from "./config.mjs";
import * as dataModels from "./data/_module.mjs";
import * as content from "./content/_module.mjs";
import SystemActor from "./documents/actor.mjs";
import SystemItem from "./documents/item.mjs";
import SystemActorSheet from "./sheets/actor-sheet.mjs";
import SystemItemSheet from "./sheets/item-sheet.mjs";
import WizardLauncher from "./wizards/launcher.mjs";
import RegimentWizard from "./wizards/regiment-wizard.mjs";
import CharacterWizard from "./wizards/character-wizard.mjs";

const ITEM_TYPES = ["skill", "talent", "trait", "weapon", "armor", "gear"];

Hooks.once("init", async () => {
  console.log(`${SYSTEM.id} | Initializing`);

  // Expose the static config so other packages and macros can read it: CONFIG.ONLY_WAR.skills
  CONFIG.ONLY_WAR = SYSTEM;

  // Creation content (homeworlds, specialties, name tables…) and the step-by-step wizards,
  // available to macros as CONFIG.ONLY_WAR.content / CONFIG.ONLY_WAR.wizards.
  CONFIG.ONLY_WAR.content = content;
  CONFIG.ONLY_WAR.wizards = { RegimentWizard, CharacterWizard };

  // Document classes. Keep them thin; most logic belongs in the data models.
  CONFIG.Actor.documentClass = SystemActor;
  CONFIG.Item.documentClass = SystemItem;

  // Data models. The keys must match the sub-types declared under "documentTypes" in system.json.
  // (template.json still loads in v14 but is deprecated, removal is planned for v16: this system does not use it.)
  CONFIG.Actor.dataModels = {
    character: dataModels.CharacterData,
    npc: dataModels.NPCData
  };
  CONFIG.Item.dataModels = {
    skill: dataModels.SkillData,
    talent: dataModels.TalentData,
    trait: dataModels.TraitData,
    weapon: dataModels.WeaponData,
    armor: dataModels.ArmorData,
    gear: dataModels.GearData
  };

  // Sheets. `types` limits a sheet to some sub-types; `label` is what players see in the sheet configuration.
  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, SYSTEM.id, SystemActorSheet, {
    types: ["character", "npc"],
    makeDefault: true,
    label: "ONLY_WAR.Sheets.Actor"
  });
  DocumentSheetConfig.registerSheet(foundry.documents.Item, SYSTEM.id, SystemItemSheet, {
    types: ITEM_TYPES,
    makeDefault: true,
    label: "ONLY_WAR.Sheets.Item"
  });

  // Creation wizards: the saved regiment lives in a world setting; the menu in
  // «Настройки игры → Мир» is the entry point (GM only).
  game.settings.register(SYSTEM.id, "regiment", {
    scope: "world",
    config: false,
    type: Object,
    default: {}
  });
  game.settings.registerMenu(SYSTEM.id, "creationWizards", {
    name: "ONLY_WAR.Wizard.menuName",
    label: "ONLY_WAR.Wizard.menuLabel",
    icon: "fa-solid fa-hat-wizard",
    type: WizardLauncher,
    restricted: true
  });

  // Preload every template so that partials can be included with {{> "path"}} and sheets render without a fetch.
  // (Template parts listed in an ApplicationV2's PARTS are loaded automatically; partials must be preloaded.)
  await foundry.applications.handlebars.loadTemplates([
    "systems/only-war/templates/actor/item-row.hbs"
  ]);
});

Hooks.once("ready", () => {
  // The world is fully loaded: game.actors, game.settings, game.user etc. are available.
  console.log(`${SYSTEM.id} | Ready`);
});
