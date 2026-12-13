/**
 * Контракты экспортов evasion.mjs (B-064, D-148, C-076): избегание атаки (OW-COMBAT-EVASION).
 * Списки optional/nullable/union — по JSDoc и карточке п. 0 (D-149: «не читается в ветке» — не основание;
 * формы заданных area/external/opts проверяются до ранних возвратов — Q-266 R2, C-076).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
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
const defenderOptional = {
  "1.characteristics": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.characteristics.ag": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.characteristics.ws": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.skills": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.skills.dodge": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.skills.parry": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.agB": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.isComrade": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.stunned": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.legsLost": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.frenzied": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.surprised": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.unaware": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.grants": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.grants.battleRage": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.grants.counterAttack": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.engagedWith": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.engagedWith.0": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.hasNaturalWeapon": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.id": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.canWield": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.natural": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.traits": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.traits.balanced": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.traits.unbalanced": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.traits.defensive": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.traits.unwieldy": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.meleeWeapons.0.traits.powerField": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon.flexible": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon.powerField": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon.natural": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon.warp": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon.unbreakable": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.evasionBonus": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.state": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "1.state.counterAttackUsedThisTurn": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
};
const attackOptional = {
  "0.area": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.storm": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.attackerWeapon.id": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.hitList.0.zone": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.noDodge": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
  "0.noParry": "JSDoc/карточка (D-148/D-150): необязательное поле (наблюдаемое поведение)",
};

test("контракт: evasionOptions", () => {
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
    optional: {
      "1.characteristics.ag": "D-150 C-082: код принимает отсутствие поля (штатный результат/отказ без RangeError) — наблюдаемое поведение",
      "1.characteristics": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.noParry": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.noDodge": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.attackerWeapon": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.hitList.0.zone": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.storm": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.area": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      ...attackOptional,
      ...defenderOptional,
      "2.exitDistance": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2.constrained": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.attackerWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.hitList.0.zone": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // null — безоружная атака; зона «строка или null» (п. 0)
  });
});

test("контракт: evasionTarget", () => {
  fuzzContract(evasionTarget, {
    name: "evasionTarget",
    calls: [
      [attack(), defender(), { skill: "dodge" }],
      [attack({ mode: "melee" }), defender({ meleeWeapons: [KNIFE] }), { skill: "parry", weaponId: "нож" }], // balanced +10 [Ц20]
      [attack({ mode: "melee" }), defender(), { skill: "parry", weaponId: "unarmed" }], // безоружное парирование [Ц6]
      [attack(), defender({ evasionBonus: 1 }), { skill: "dodge" }, [{ source: "aim", value: 10 }]], // guarded [Ц30] + external
    ],
    optional: {
      "1.agB": "D-150 C-082: код принимает отсутствие поля (штатный результат/отказ без RangeError) — наблюдаемое поведение",
      "1.characteristics.ag": "D-150 C-082: код принимает отсутствие поля (штатный результат/отказ без RangeError) — наблюдаемое поведение",
      "1.characteristics.ws": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.noParry": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.noDodge": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.attackerWeapon": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.hitList.0.zone": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.storm": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.area": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      ...attackOptional,
      ...defenderOptional,
      "2.weaponId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "3": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.attackerWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.hitList.0.zone": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    },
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
    optional: {
      "1.characteristics.ag": "D-150 C-082: код принимает отсутствие поля (штатный результат/отказ без RangeError) — наблюдаемое поведение",
      "1.characteristics": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.noParry": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.noDodge": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.attackerWeapon": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.hitList.0.zone": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.storm": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.area": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      ...attackOptional,
      ...defenderOptional,
      "4": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "4.removeIds": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "4.breakRoll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.attackerWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.hitList.0.zone": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    },
  });
});
