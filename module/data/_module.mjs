import CreatureActorData from "./actor/base-creature.mjs";
import CharacterData from "./actor/character.mjs";
import NpcData from "./actor/npc.mjs";
import VehicleData from "./actor/vehicle.mjs";
import RegimentData from "./actor/regiment.mjs";

import { BaseItemData, PhysicalItemData } from "./item/base-item.mjs";
import SkillData from "./item/skill.mjs";
import TalentData from "./item/talent.mjs";
import TraitData from "./item/trait.mjs";
import OrderData from "./item/order.mjs";
import PsychicPowerData from "./item/psychic-power.mjs";
import WeaponData from "./item/weapon.mjs";
import AmmunitionData from "./item/ammunition.mjs";
import ArmourData from "./item/armour.mjs";
import GearData from "./item/gear.mjs";
import CyberneticData from "./item/cybernetic.mjs";
import ModificationData from "./item/modification.mjs";
import SpecialtyData from "./item/specialty.mjs";
import RegimentOptionData from "./item/regiment-option.mjs";
import InjuryData from "./item/injury.mjs";

export {
  CreatureActorData,
  CharacterData,
  NpcData,
  VehicleData,
  RegimentData,
  BaseItemData,
  PhysicalItemData,
  SkillData,
  TalentData,
  TraitData,
  OrderData,
  PsychicPowerData,
  WeaponData,
  AmmunitionData,
  ArmourData,
  GearData,
  CyberneticData,
  ModificationData,
  SpecialtyData,
  RegimentOptionData,
  InjuryData
};

export const ACTOR_DATA_MODELS = {
  character: CharacterData,
  npc: NpcData,
  vehicle: VehicleData,
  regiment: RegimentData
};

export const ITEM_DATA_MODELS = {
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
};
