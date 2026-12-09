import { CharacterData } from "./actor/character.mjs";
import { NpcData } from "./actor/npc.mjs";
import { WeaponData } from "./item/weapon.mjs";
import { ArmourData } from "./item/armour.mjs";
import { GearData, TalentData, TraitData } from "./item/base-item.mjs";

/**
 * Модели актёров по подтипам. Ключи обязаны совпадать с `system.json → documentTypes.Actor`
 * (проверяется тестом tests/manifest.test.mjs).
 * @internal
 */
export const ACTOR_MODELS = {
  character: CharacterData,
  npc: NpcData
};

/**
 * Модели предметов по подтипам. Ключи совпадают с `system.json → documentTypes.Item`.
 * @internal
 */
export const ITEM_MODELS = {
  weapon: WeaponData,
  armour: ArmourData,
  gear: GearData,
  talent: TalentData,
  trait: TraitData
};
