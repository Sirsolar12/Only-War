import { CharacterData } from "./actor/character.mjs";
import { NpcData } from "./actor/npc.mjs";
import { WeaponData } from "./item/weapon.mjs";
import { ArmourData } from "./item/armour.mjs";
import { GearData } from "./item/gear.mjs";
import { AmmoData } from "./item/ammo.mjs";
import { TalentData } from "./item/talent.mjs";
import { TraitData } from "./item/trait.mjs";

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
 * Модели предметов по подтипам — все шесть типов фазы 1 (D-147): `weapon`, `armour`, `gear`,
 * `ammo`, `talent`, `trait`. Ключи совпадают с `system.json → documentTypes.Item`.
 * @internal
 */
export const ITEM_MODELS = {
  weapon: WeaponData,
  armour: ArmourData,
  gear: GearData,
  ammo: AmmoData,
  talent: TalentData,
  trait: TraitData
};
