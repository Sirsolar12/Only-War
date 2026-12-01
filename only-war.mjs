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
import {
  OnlyWarActiveEffect,
  OnlyWarActor,
  OnlyWarCombatant,
  OnlyWarItem
} from "./module/documents/_module.mjs";
import * as rules from "./module/helpers/rules.mjs";

Hooks.once("init", () => {
  CONFIG.ONLY_WAR = ONLY_WAR;
  game.onlyWar = {
    config: ONLY_WAR,
    rules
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
    default: "0.2.0"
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
});
