import {
  AdvancementManager,
  CharacterSheet,
  CharacterWizard,
  NpcSheet,
  OnlyWarItemSheet,
  RegimentSheet,
  RegimentWizard,
  VehicleSheet
} from "./module/applications/_module.mjs";
import { placeAreaRegion } from "./module/canvas/regions.mjs";
import { ONLY_WAR, STATUS_EFFECTS, SYSTEM_ID } from "./module/config.mjs";
import {
  AmmunitionData,
  ArmourData,
  CharacterData,
  CyberneticData,
  GearData,
  InjuryData,
  ModificationData,
  NpcData,
  OrderData,
  PsychicPowerData,
  RegimentData,
  RegimentOptionData,
  SkillData,
  SpecialtyData,
  TalentData,
  TraitData,
  VehicleData,
  WeaponData
} from "./module/data/_module.mjs";
import { registerChatHooks } from "./module/dice/chat.mjs";
import * as rolls from "./module/dice/rolls.mjs";
import {
  OnlyWarActiveEffect,
  OnlyWarActor,
  OnlyWarCombatant,
  OnlyWarItem
} from "./module/documents/_module.mjs";
import * as combatRules from "./module/helpers/combat-rules.mjs";
import * as rules from "./module/helpers/rules.mjs";
import * as wizardLogic from "./module/helpers/wizard-logic.mjs";

const PRELOAD_TEMPLATES = [
  "systems/only-war/templates/actor/character-header.hbs",
  "systems/only-war/templates/actor/character-stats.hbs",
  "systems/only-war/templates/actor/character-combat.hbs",
  "systems/only-war/templates/actor/character-skills.hbs",
  "systems/only-war/templates/actor/character-talents.hbs",
  "systems/only-war/templates/actor/character-gear.hbs",
  "systems/only-war/templates/actor/character-psykana.hbs",
  "systems/only-war/templates/actor/character-comrade.hbs",
  "systems/only-war/templates/actor/character-bio.hbs",
  "systems/only-war/templates/actor/npc-header.hbs",
  "systems/only-war/templates/actor/npc-main.hbs",
  "systems/only-war/templates/actor/npc-gear.hbs",
  "systems/only-war/templates/actor/npc-notes.hbs",
  "systems/only-war/templates/actor/vehicle-header.hbs",
  "systems/only-war/templates/actor/vehicle-hull.hbs",
  "systems/only-war/templates/actor/vehicle-weapons.hbs",
  "systems/only-war/templates/actor/vehicle-crew.hbs",
  "systems/only-war/templates/actor/vehicle-notes.hbs",
  "systems/only-war/templates/actor/regiment-header.hbs",
  "systems/only-war/templates/actor/regiment-doctrine.hbs",
  "systems/only-war/templates/actor/regiment-squad.hbs",
  "systems/only-war/templates/actor/regiment-kit.hbs",
  "systems/only-war/templates/actor/regiment-history.hbs",
  "systems/only-war/templates/item/item-header.hbs",
  "systems/only-war/templates/item/item-details.hbs",
  "systems/only-war/templates/item/item-description.hbs",
  "systems/only-war/templates/item/item-effects.hbs",
  "systems/only-war/templates/chat/test-card.hbs",
  "systems/only-war/templates/chat/attack-card.hbs",
  "systems/only-war/templates/chat/damage-card.hbs",
  "systems/only-war/templates/chat/psychic-card.hbs",
  "systems/only-war/templates/chat/phenomena-card.hbs",
  "systems/only-war/templates/chat/item-card.hbs",
  "systems/only-war/templates/wizards/regiment-wizard.hbs",
  "systems/only-war/templates/wizards/character-wizard.hbs",
  "systems/only-war/templates/wizards/advancement-manager.hbs"
];

Hooks.once("init", () => {
  CONFIG.ONLY_WAR = ONLY_WAR;
  game.onlyWar = {
    config: ONLY_WAR,
    rules,
    combatRules,
    wizardLogic,
    rolls,
    placeAreaRegion,
    RegimentWizard,
    CharacterWizard,
    AdvancementManager,
    openRegimentWizard: (actor = null) => new RegimentWizard({ actor }).render({ force: true }),
    openCharacterWizard: (actor = null) => new CharacterWizard({ actor }).render({ force: true }),
    openAdvancementManager: actor => actor ? new AdvancementManager({ actor }).render({ force: true }) : null
  };

  // Custom Document classes
  CONFIG.Actor.documentClass = OnlyWarActor;
  CONFIG.Item.documentClass = OnlyWarItem;
  CONFIG.ActiveEffect.documentClass = OnlyWarActiveEffect;
  CONFIG.Combatant.documentClass = OnlyWarCombatant;

  // Actor TypeDataModels (must match system.json -> documentTypes.Actor)
  Object.assign(CONFIG.Actor.dataModels, {
    character: CharacterData,
    npc: NpcData,
    vehicle: VehicleData,
    regiment: RegimentData
  });

  // Item TypeDataModels (must match system.json -> documentTypes.Item)
  Object.assign(CONFIG.Item.dataModels, {
    skill: SkillData,
    talent: TalentData,
    trait: TraitData,
    order: OrderData,
    psychicPower: PsychicPowerData,
    weapon: WeaponData,
    ammunition: AmmunitionData,
    armour: ArmourData,
    gear: GearData,
    cybernetic: CyberneticData,
    modification: ModificationData,
    specialty: SpecialtyData,
    regimentOption: RegimentOptionData,
    injury: InjuryData
  });

  // Register ApplicationV2 Document Sheets (Foundry VTT v14)
  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(Actor, SYSTEM_ID, CharacterSheet, {
    types: ["character"],
    makeDefault: true,
    label: "ONLY_WAR.Sheet.Label.character"
  });
  DocumentSheetConfig.registerSheet(Actor, SYSTEM_ID, NpcSheet, {
    types: ["npc"],
    makeDefault: true,
    label: "ONLY_WAR.Sheet.Label.npc"
  });
  DocumentSheetConfig.registerSheet(Actor, SYSTEM_ID, VehicleSheet, {
    types: ["vehicle"],
    makeDefault: true,
    label: "ONLY_WAR.Sheet.Label.vehicle"
  });
  DocumentSheetConfig.registerSheet(Actor, SYSTEM_ID, RegimentSheet, {
    types: ["regiment"],
    makeDefault: true,
    label: "ONLY_WAR.Sheet.Label.regiment"
  });
  DocumentSheetConfig.registerSheet(Item, SYSTEM_ID, OnlyWarItemSheet, {
    makeDefault: true,
    label: "ONLY_WAR.Sheet.Label.item"
  });

  // Foundry VTT v14 Status Effects (keyed object with ActiveEffect V2 system.changes)
  CONFIG.statusEffects = foundry.utils.deepClone(STATUS_EFFECTS);
  CONFIG.specialStatusEffects.DEFEATED = "dead";
  CONFIG.specialStatusEffects.UNCONSCIOUS = "unconscious";
  CONFIG.specialStatusEffects.BLIND = "blinded";

  // System Settings
  game.settings.register(SYSTEM_ID, "schemaVersion", {
    name: "ONLY_WAR.Setting.schemaVersion.name",
    hint: "ONLY_WAR.Setting.schemaVersion.hint",
    scope: "world",
    config: false,
    type: String,
    default: "0.3.0"
  });

  game.settings.register(SYSTEM_ID, "activeRegimentUuid", {
    name: "ONLY_WAR.Setting.activeRegimentUuid.name",
    hint: "ONLY_WAR.Setting.activeRegimentUuid.hint",
    scope: "world",
    config: false,
    type: String,
    default: ""
  });

  game.settings.register(SYSTEM_ID, "autoReplaceDamageWithDoS", {
    name: "ONLY_WAR.Setting.autoReplaceDamageWithDoS.name",
    hint: "ONLY_WAR.Setting.autoReplaceDamageWithDoS.hint",
    scope: "world",
    config: true,
    type: Boolean,
    default: true
  });

  // Register interactive Chat Card & Socket hooks
  registerChatHooks();

  // Preload ApplicationV2 & Chat Handlebars templates
  foundry.applications.handlebars.loadTemplates(PRELOAD_TEMPLATES);
});
