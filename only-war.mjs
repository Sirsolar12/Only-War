import {
  AdvancementManager,
  AdversaryWorkshopApp,
  ArmouryRelicForgeApp,
  CharacterSheet,
  CharacterWizard,
  CombatCockpitHud,
  CompendiumBrowserApp,
  EffectBuilderApp,
  GmCommandConsoleApp,
  GmScreenApp,
  HighCommandVoxApp,
  MunitorumCampApp,
  NpcSheet,
  OnlyWarItemSheet,
  OperationArchitectApp,
  RegimentSheet,
  RegimentWizard,
  SquadHudApp,
  StatblockImporterApp,
  VehicleSheet
} from "./module/applications/_module.mjs";
import { registerTokenAndCombatHudHooks } from "./module/applications/hud/token-combat-hooks.mjs";
import { placeAreaRegion } from "./module/canvas/regions.mjs";
import TacticaCartographyApp, * as tacticaCartography from "./module/canvas/tactica-cartography.mjs";
import * as tacticalAuras from "./module/canvas/tactical-auras.mjs";
import { registerOnlyWarTokenRuler } from "./module/canvas/token-ruler.mjs";
import * as tokenRuler from "./module/canvas/token-ruler.mjs";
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
import { buildHotbarMacroScript, executeHotbarMacro, registerHotbarDropHook } from "./module/helpers/hotbar-macros.mjs";
import * as spinwardAtlas from "./module/helpers/spinward-atlas.mjs";
import * as rolls from "./module/dice/rolls.mjs";
import {
  OnlyWarActiveEffect,
  OnlyWarActor,
  OnlyWarCombatant,
  OnlyWarItem
} from "./module/documents/_module.mjs";
import { registerOnlyWarRegionBehaviors } from "./module/canvas/region-behaviors.mjs";
import * as combatRules from "./module/helpers/combat-rules.mjs";
import * as coverEnvironment from "./module/helpers/cover-environment.mjs";
import * as inventoryAutomation from "./module/helpers/inventory-automation.mjs";
import * as psykanaAutomation from "./module/helpers/psykana-automation.mjs";
import * as regimentLogistics from "./module/helpers/regiment-logistics.mjs";
import * as rules from "./module/helpers/rules.mjs";
import * as talentAutomation from "./module/helpers/talent-automation.mjs";
import * as testResolution from "./module/helpers/test-resolution.mjs";
import * as traitOrderAutomation from "./module/helpers/trait-order-automation.mjs";
import * as vehicleCombat from "./module/helpers/vehicle-combat.mjs";
import * as weaponQualities from "./module/helpers/weapon-qualities.mjs";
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
  "systems/only-war/templates/chat/logistics-card.hbs",
  "systems/only-war/templates/chat/item-card.hbs",
  "systems/only-war/templates/wizards/regiment-wizard.hbs",
  "systems/only-war/templates/wizards/character-wizard.hbs",
  "systems/only-war/templates/wizards/advancement-manager.hbs",
  "systems/only-war/templates/command/munitorum-camp.hbs",
  "systems/only-war/templates/command/operation-architect.hbs",
  "systems/only-war/templates/command/high-command-vox.hbs",
  "systems/only-war/templates/hud/combat-cockpit-hud.hbs",
  "systems/only-war/templates/hud/squad-hud.hbs",
  "systems/only-war/templates/gm/gm-command-console.hbs",
  "systems/only-war/templates/gm/gm-screen.hbs",
  "systems/only-war/templates/gm/tactica-cartography.hbs",
  "systems/only-war/templates/studio/statblock-importer.hbs",
  "systems/only-war/templates/studio/adversary-workshop.hbs",
  "systems/only-war/templates/studio/armoury-relic-forge.hbs",
  "systems/only-war/templates/studio/effect-builder.hbs",
  "systems/only-war/templates/studio/compendium-browser.hbs"
];

let _cockpitHudInstance = null;
let _squadHudInstance = null;

Hooks.once("init", () => {
  CONFIG.ONLY_WAR = ONLY_WAR;
  game.onlyWar = {
    config: ONLY_WAR,
    rules,
    combatRules,
    testResolution,
    weaponQualities,
    talentAutomation,
    traitOrderAutomation,
    inventoryAutomation,
    psykanaAutomation,
    vehicleCombat,
    coverEnvironment,
    regimentLogistics,
    tokenRuler,
    tacticalAuras,
    tacticaCartography,
    wizardLogic,
    rolls,
    placeAreaRegion,
    RegimentWizard,
    CharacterWizard,
    AdvancementManager,
    MunitorumCampApp,
    OperationArchitectApp,
    HighCommandVoxApp,
    CombatCockpitHud,
    SquadHudApp,
    GmCommandConsoleApp,
    GmScreenApp,
    TacticaCartographyApp,
    StatblockImporterApp,
    AdversaryWorkshopApp,
    ArmouryRelicForgeApp,
    EffectBuilderApp,
    CompendiumBrowserApp,
    openRegimentWizard: (actor = null) => new RegimentWizard({ actor }).render({ force: true }),
    openCharacterWizard: (actor = null) => new CharacterWizard({ actor }).render({ force: true }),
    openAdvancementManager: actor => actor ? new AdvancementManager({ actor }).render({ force: true }) : null,
    openMunitorumCamp: (opts = {}) => new MunitorumCampApp(opts).render({ force: true }),
    openOperationArchitect: (opts = {}) => new OperationArchitectApp(opts).render({ force: true }),
    openHighCommandVox: (opts = {}) => new HighCommandVoxApp(opts).render({ force: true }),
    openCombatHud: () => {
      _cockpitHudInstance ??= new CombatCockpitHud();
      return _cockpitHudInstance.render({ force: true });
    },
    openSquadHud: () => {
      _squadHudInstance ??= new SquadHudApp();
      return _squadHudInstance.render({ force: true });
    },
    openGmConsole: () => new GmCommandConsoleApp().render({ force: true }),
    openGmScreen: () => new GmScreenApp().render({ force: true }),
    openCartography: () => new TacticaCartographyApp().render({ force: true }),
    openStatblockImporter: () => new StatblockImporterApp().render({ force: true }),
    openAdversaryWorkshop: () => new AdversaryWorkshopApp().render({ force: true }),
    openArmouryForge: () => new ArmouryRelicForgeApp().render({ force: true }),
    openEffectBuilder: (parentDoc = null) => new EffectBuilderApp({ parentDoc }).render({ force: true }),
    openCompendiumBrowser: () => new CompendiumBrowserApp().render({ force: true }),
    buildHotbarMacroScript,
    executeHotbarMacro,
    spinwardAtlas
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

  registerOnlyWarRegionBehaviors();
  registerOnlyWarTokenRuler();
  registerHotbarDropHook();
  registerTokenAndCombatHudHooks({
    getCockpitHud: () => _cockpitHudInstance,
    getSquadHud: () => _squadHudInstance
  });

  if (globalThis.game?.keybindings?.register) {
    game.keybindings.register(SYSTEM_ID, "openGmScreen", {
      name: "ONLY_WAR.GM.screenTitle",
      editable: [{ key: "F10" }],
      onDown: () => {
        new GmScreenApp().render({ force: true });
        return true;
      }
    });
  }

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

  // Start-of-turn Combat lifecycle hook (Reactions reset, On Fire, Bleeding, Regeneration, Stun tick)
  Hooks.on("updateCombat", async (combat, changed) => {
    if (!game.user?.isActiveGM) return;
    if (!("turn" in changed) && !("round" in changed)) return;
    // End of round: burning vehicles roll on Table 8-32 «Пожар».
    const previousRound = combat.previous?.round ?? (changed.round - 1);
    if ("round" in changed && previousRound > 0 && changed.round > previousRound) {
      const seen = new Set();
      for (const c of combat.combatants) {
        const a = c.actor;
        if (!a || a.type !== "vehicle" || !a.system.status?.onFire || seen.has(a.uuid)) continue;
        seen.add(a.uuid);
        await a.rollVehicleFireCheck?.();
      }
    }
    const combatant = combat.combatant;
    const actor = combatant?.actor;
    if (actor?.onCombatTurnStart) {
      await actor.onCombatTurnStart();
    }
  });

  // Psychology 10-point threshold checks (Table 9-8 Mental Trauma & Table 9-9 Malignancy / Mutation)
  Hooks.on("preUpdateActor", (actor, changes, options) => {
    if (actor.type !== "character") return;
    const nextIns = foundry.utils.getProperty(changes, "system.insanity.points");
    const nextCor = foundry.utils.getProperty(changes, "system.corruption.points");
    if (nextIns === undefined && nextCor === undefined) return;
    options.owPrevPsychology = {
      insanity: actor.system.insanity?.points ?? 0,
      corruption: actor.system.corruption?.points ?? 0
    };
  });

  Hooks.on("updateActor", async (actor, _changes, options, userId) => {
    if (game.user?.id !== userId || !options.owPrevPsychology) return;
    const check = weaponQualities.checkPsychologyThresholds({
      previousInsanity: options.owPrevPsychology.insanity,
      newInsanity: actor.system.insanity?.points ?? 0,
      previousCorruption: options.owPrevPsychology.corruption,
      newCorruption: actor.system.corruption?.points ?? 0
    });
    if (check.triggersMentalTrauma) {
      ui?.notifications?.warn(
        game.i18n.localize("ONLY_WAR.Notify.insanityThreshold", { name: actor.name, pts: check.insanityThresholdReached })
      );
    }
    if (check.triggersCorruptionTest) {
      ui?.notifications?.warn(
        game.i18n.localize("ONLY_WAR.Notify.corruptionThreshold", { name: actor.name, pts: check.corruptionThresholdReached })
      );
    }
  });

  // Preload ApplicationV2 & Chat Handlebars templates
  foundry.applications.handlebars.loadTemplates(PRELOAD_TEMPLATES);
});
