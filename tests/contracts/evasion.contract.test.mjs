/**
 * Контракты экспортов evasion.mjs (B-064, D-148, C-076): избегание атаки (OW-COMBAT-EVASION).
 * Списки optional/nullable/union — по JSDoc и карточке п. 0 (D-149: «не читается в ветке» — не основание;
 * формы заданных area/external/opts проверяются до ранних возвратов — Q-266 R2, C-076).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "../../system/module/data/evasion.mjs";

const hit = (hitId, target, zone = null) => ({ hitId, target, zone });
const attack = (over = {}) => ({
  id: "atk", attackerId: "A", mode: "ranged", area: false, storm: false,
  hitList: [hit("S1", "self")], attackerWeapon: null, noDodge: [], noParry: [], ...over,
});
const defender = (over = {}) => ({
  characteristics: { ag: 38, ws: 42 }, agB: 3, skills: { dodge: 1, parry: 2 },
  isComrade: false, stunned: false, legsLost: 0, frenzied: false, surprised: false, unaware: false,
  grants: { battleRage: false, counterAttack: false }, engagedWith: ["A"], hasNaturalWeapon: false,
  meleeWeapons: [], evasionBonus: 0, state: { counterAttackUsedThisTurn: false }, ...over,
});
const KNIFE = { id: "нож", canWield: true, natural: false, traits: { balanced: true } };
const PSYTOP = { id: "псилотоп", canWield: true, natural: false, traits: { powerField: true } };

test("контракт: evasionOptions", () => {
    const FB0_0 = "JSDoc evasion.mjs:evasionOptions — null — безоружная атака; зона «строка или null» (п. 0)";
  const FB0_1 = "JSDoc evasion.mjs:evasionOptions";
  fuzzContract(evasionOptions, {
    name: "evasionOptions",
    calls: [
      [attack(), defender()], // базовый ranged: dodge и parry
      [attack({ mode: "melee" }), defender(), { exitDistance: 1, constrained: false }], // melee, заданная area — форма проверяется (D-149)
      [attack({ area: true, mode: "melee" }), defender({ agB: 1 }), { exitDistance: 2, constrained: true }], // автопровал области [Ц4]
      [attack({ mode: "melee", attackerWeapon: { id: "хлыст", flexible: true } }), defender()], // FLEXIBLE [Ц16]
      [attack({ noDodge: ["фениллин"], mode: "melee" }), defender()], // UNEVADABLE [Ц25]
      [attack(), defender({ isComrade: true })], // NO_REACTION — форма защиты всё равно проверена (D-149)
    ],
    optional: { ...ex(FB0_1, ["0.area", "0.storm", "0.attackerWeapon", "0.attackerWeapon.id", "0.hitList.0.zone", "0.noDodge", "0.noParry", "1.characteristics", "1.characteristics.ag", "1.characteristics.ws", "1.skills", "1.skills.dodge", "1.skills.parry", "1.agB", "1.isComrade", "1.stunned", "1.legsLost", "1.frenzied", "1.surprised", "1.unaware", "1.grants", "1.grants.battleRage", "1.grants.counterAttack", "1.engagedWith", "1.hasNaturalWeapon", "1.meleeWeapons", "0.attackerWeapon.flexible", "1.evasionBonus", "1.state", "1.state.counterAttackUsedThisTurn",  "2.constrained"]) },
    nullable: { ...ex(FB0_0, ["0.attackerWeapon"]) }, // null — безоружная атака; зона «строка или null» (п. 0)
  });
});

test("контракт: evasionTarget", () => {
    const FB1_0 = "JSDoc evasion.mjs:evasionTarget";
  fuzzContract(evasionTarget, {
    name: "evasionTarget",
    calls: [
      [attack(), defender(), { skill: "dodge" }],
      [attack({ mode: "melee" }), defender({ meleeWeapons: [KNIFE] }), { skill: "parry", weaponId: "нож" }], // balanced +10 [Ц20]
      [attack({ mode: "melee" }), defender(), { skill: "parry", weaponId: "unarmed" }], // безоружное парирование [Ц6]
      [attack(), defender({ evasionBonus: 1 }), { skill: "dodge" }, [{ source: "aim", value: 10 }]], // guarded [Ц30] + external
    ],
    optional: { ...ex(FB1_0, ["0.area", "0.storm", "0.attackerWeapon", "0.hitList.0.zone", "0.noDodge", "0.noParry", "1.characteristics.ag", "1.characteristics.ws", "1.skills.dodge", "1.skills.parry", "1.agB", "1.isComrade", "1.stunned", "1.legsLost", "1.frenzied", "1.surprised", "1.unaware", "1.grants", "1.grants.battleRage", "1.grants.counterAttack", "1.engagedWith", "1.hasNaturalWeapon", "1.meleeWeapons", "1.meleeWeapons.0.canWield", "1.meleeWeapons.0.natural", "1.meleeWeapons.0.traits", "1.meleeWeapons.0.traits.balanced", "1.evasionBonus", "1.state", "1.state.counterAttackUsedThisTurn", ]) },
    
  });
});

test("контракт: evasionTest", () => {
  fuzzContract(evasionTest, {
    name: "evasionTest",
    calls: [
      [35, 56], // провал
      [30, 12], // успех
      [35, undefined, true], // автопровал (п. 1.7): roll не нужен [Ц4]
    ],
  });
});

test("контракт: applyEvasion", () => {
    const FB3_0 = "JSDoc evasion.mjs:applyEvasion";
  fuzzContract(applyEvasion, {
    name: "applyEvasion",
    calls: [
      [attack(), defender(), { skill: "dodge" }, { success: true, dos: 1 }], // одно попадание снято [Ц1]
      [attack({ hitList: [hit("S1", "self"), hit("S2", "self")], storm: true }), defender(), { skill: "dodge" }, { success: true, dos: 1 }], // «Штурмовое»: k = 2 [Ц5]
      [attack({ mode: "melee", attackerWeapon: { id: "цеп" } }), defender({ meleeWeapons: [PSYTOP], grants: { battleRage: false, counterAttack: true }, state: { counterAttackUsedThisTurn: false } }),
        { skill: "parry", weaponId: "псилотоп" }, { success: true, dos: 1 }, { breakRoll: 50 }], // силовое поле [Ц21] + «Контратака» [Ц24]
      [attack(), defender(), { skill: "dodge" }, { success: false, dos: 0 }], // провал — ничего не снято
      [attack({ area: true, mode: "melee" }), defender({ agB: 5 }), { skill: "dodge" }, { success: true, dos: 2 }, { removeIds: ["S1"] }], // leftArea [Ц4], выбор снятых (D-065)
    ],
    optional: { ...ex(FB3_0, ["0.area", "0.storm", "0.attackerWeapon", "0.attackerWeapon.id", "0.hitList.0.zone", "0.noDodge", "0.noParry", "1.characteristics", "1.characteristics.ag", "1.characteristics.ws", "1.skills", "1.skills.dodge", "1.skills.parry", "1.agB", "1.isComrade", "1.stunned", "1.legsLost", "1.frenzied", "1.surprised", "1.unaware", "1.grants", "1.grants.battleRage", "1.grants.counterAttack", "1.engagedWith", "1.hasNaturalWeapon", "1.meleeWeapons", "1.meleeWeapons.0.canWield", "1.meleeWeapons.0.natural", "1.meleeWeapons.0.traits", "1.meleeWeapons.0.traits.powerField", "1.evasionBonus", "1.state", "1.state.counterAttackUsedThisTurn",  "4.removeIds"]) },
    nullable: { ...ex(FB3_0, ["0.attackerWeapon"]) },
  });
});
