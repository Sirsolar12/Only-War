/**
 * Контракты экспортов jams.mjs (B-064, D-148, C-075): осечки, перегрев, взрывы, снятие
 * (OW-COMBAT-JAMS). Списки nullable/union/optional — по JSDoc/п. 0.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  effectiveJamTraits, jamConsequences, resolveJam, detonationRaw, overheatEffect,
  canAttackWith, clearJam, applyJam,
} from "../../system/module/data/jams.mjs";

const FRAG_DAMAGE = { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" };
// detonationRaw читает только ammo.damage (полный профиль снаряда проверяет resolveJam)
const SHOT = { damage: FRAG_DAMAGE };

test("контракт: effectiveJamTraits", () => {
    const FB0_0 = "JSDoc jams.mjs:effectiveJamTraits";
  fuzzContract(effectiveJamTraits, {
    name: "effectiveJamTraits",
    calls: [
      [{}, {}, []],
      [{ unreliable: true, quality: "poor" }, {}, []], // шаг 1: jamOnMiss
      [{ unreliable: true }, { jamOnMiss: true }, []], // шаг 5
      [{ quality: "best" }, {}, [{ op: "degrade" }]], // шаг 3 + degrade после качества
      [{ reliable: true }, {}, [{ op: "remove", trait: "reliable" }]],
    ],
    optional: { ...ex(FB0_0, ["0.reliable", "0.unreliable", "0.quality",  "1.jamOnMiss",    ]) },
    // weapon.integrated/explosive/powered — { null | ... } (JSDoc п. 0): null объявлен
    
  });
});

test("контракт: jamConsequences", () => {
    const FB1_0 = "JSDoc jams.mjs:jamConsequences — null объявлен JSDoc п. 0";
  const FB1_1 = "JSDoc jams.mjs:jamConsequences — флаги «?» и integrated? — JSDoc/п. 0; kind обязателен";
  fuzzContract(jamConsequences, {
    name: "jamConsequences",
    calls: [
      [{ id: "лазган" }, "single", () => 0.5],
      [{ id: "фламер" }, "spray", () => 0.5],
      [{ id: "цеп", integrated: null, sensitive: true }, "external", () => 0.05], // seized
      [{ id: "интегрированное", integrated: "connected" }, "external", () => 0.5],
    ],
    optional: { ...ex(FB1_1, ["0.sensitive", "0.integrated"]) }, // флаги «?» и integrated? — JSDoc/п. 0; kind обязателен
    nullable: { ...ex(FB1_0, ["0.integrated",  ]) }, // null объявлен JSDoc п. 0
  });
});

test("контракт: resolveJam", () => {
    const FB2_0 = "JSDoc jams.mjs:resolveJam — kind и sprayDice(spray) обязательны (п. 2); флаги/качество оружия «?» — JSDoc/п. 0; rng? — JSDoc";
  fuzzContract(resolveJam, {
    name: "resolveJam",
    calls: [
      [{ roll: 55, testSuccess: true, kind: "single", weapon: { id: "автоган" } }],
      [{ roll: 55, testSuccess: false, kind: "burst", weapon: { id: "лазган", quality: "best" } }],
      [{ kind: "spray", weapon: { id: "фламер" }, sprayDice: [3, 5] }],
      // Q-272 R4: заданный ctx.rng до семантического возврата melee — форма rng предъявляется
      [{ roll: 10, kind: "melee", weapon: { id: "силовой кулак" }, rng: () => 0.5 }],
      [{ roll: 97, testSuccess: true, kind: "single", weapon: { id: "автоган" } }], // осечка 96–00
    ],
    optional: { ...ex(FB2_0, [ // kind и sprayDice(spray) обязательны (п. 2); флаги/качество оружия «?» — JSDoc/п. 0; rng? — JSDoc
      "0.weapon.quality",    
      "0.rng",
         
         
         
         
         
      ]) }, // (без 0.sprayDice/2.sprayDice: ключ отсутствует в вызове 0, в spray обязателен)
    
  });
});

test("контракт: detonationRaw", () => {
  fuzzContract(detonationRaw, {
    name: "detonationRaw",
    calls: [
      [{ ammo: SHOT, halve: true }, 10],
      [{ ammo: SHOT, halve: false }, 10], // halve обязателен (JSDoc без «?», карточка п. 2.7)
    ],
     // damage: null — RangeError по карточке п. 2.7 («при damage = null вызов — RangeError»)
  });
});

test("контракт: overheatEffect", () => {
    const FB4_0 = "JSDoc jams.mjs:overheatEffect";
  fuzzContract(overheatEffect, {
    name: "overheatEffect",
    calls: [
      // бросок оружия: rng задан и здесь — форма до раннего возврата (п. 2.6 [Ц9], D-149; Q-272 R4)
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, wraps: false, round: 3, rng: () => 0.5 }],
      [{ weapon: { id: "плазменный пистолет", damage: { dice: { count: 2, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, wraps: false, round: 0, rng: () => 0.5 }],
      // Q-272 R6: обычный маршрут (dropWeapon: false) с rng и target — особое попадание, не бросок оружия
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: false, wraps: false, round: 1, rng: () => 0.5, target: {} }],
    ],
    // dropWeapon/wraps обязательны (карточка OW-COMBAT-JAMS п. 3, D-150 R6) — без исключений;
    // rng?/target? — JSDoc (заданный rng проверяется до возврата броска; target нет при dropWeapon)
    optional: { ...ex(FB4_0, ["0.weapon.overheats",   "0.rng",   "0.target"]) },
    
  });
});

test("контракт: canAttackWith", () => {
    const FB5_0 = "JSDoc jams.mjs:canAttackWith — cannotAttackUntilRound? — состояние после перегрева (п. 2.6), иначе поля нет";
  fuzzContract(canAttackWith, {
    name: "canAttackWith",
    calls: [
      [{ id: "автоган" }, 3],
      [{ id: "автоган", cannotAttackUntilRound: 2 }, 3], // остывание прошло
    ],
    optional: { ...ex(FB5_0, ["0.cannotAttackUntilRound"]) }, // cannotAttackUntilRound? — состояние после перегрева (п. 2.6), иначе поля нет
  });
});

test("контракт: clearJam", () => {
  const jam = { weaponId: "лазган", source: "misfire", ammoLossOnClear: "none" };
    const FB6_0 = "JSDoc jams.mjs:clearJam — method обязателен (JSDoc без «?»); флаги состояния п. 0 «?»; testSuccess?/comradeDistance? и прочие — JSDoc";
  fuzzContract(clearJam, {
    name: "clearJam",
    calls: [
      // Q-272 R5 (D-150): sameSquad задан (false) вне метода order — исключение на вызов;
      // в вызове order (ниже) удаление поля обязано ловиться (карточка, кейс 74)
      { args: [{ method: "oil", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: true, sameSquad: false }],
        optional: ex("JSDoc jams.mjs:clearJam — ctx.sameSquad? (кейс 74: обязателен только для order)", ["0.sameSquad"]) },
      { args: [{ method: "standard", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: false, sameSquad: false }],
        optional: ex("JSDoc jams.mjs:clearJam — ctx.sameSquad? (кейс 74: обязателен только для order)", ["0.sameSquad"]) },
      [{ method: "order", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, sameSquad: true, comradeDistance: 3, comradeHears: true }],
      [{ method: "oil", weapon: { id: "лазган", jammed: false } }], // NOT_JAMMED
    ],
    optional: { ...ex(FB6_0, [ // method обязателен (JSDoc без «?»); флаги состояния п. 0 «?»; testSuccess?/comradeDistance? и прочие — JSDoc
      "0.weapon.jammed",     
        
      "0.weapon.loaded",  
      "0.testSuccess",   "0.comradeDistance", "0.comradeHears", 
       ]) },
     // jam — объект|null по JSDoc (при jammed: true обязателен — код проверяет)
  });
});

test("контракт: applyJam", () => {
    const FB7_0 = "JSDoc jams.mjs:applyJam — флаги/ammoLossOnClear?/neverJam?/rng? — JSDoc п. 0 (заданный rng — форма до возвратов защиты, D-149)";
  fuzzContract(applyJam, {
    name: "applyJam",
    calls: [
      // Q-272 R4: rng задан и на ветвях защиты (neverJam/масло) — форма до раннего возврата (D-149)
      [{ id: "автоган" }, { source: "попадание гранаты", protection: { neverJam: true, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      [{ id: "автоган" }, { source: "попадание гранаты", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 2 }, rng: () => 0.5 }],
      [{ id: "цеп" }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      [{ id: "цеп", sensitive: true }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.05 }],
    ],
    optional: { ...ex(FB7_0, [   "0.sensitive",   
      "1.ammoLossOnClear",  "1.protection.neverJam",
        "1.rng"]) }, // флаги/ammoLossOnClear?/neverJam?/rng? — JSDoc п. 0 (заданный rng — форма до возвратов защиты, D-149)
     // null объявлен JSDoc п. 0 (rng: null — RangeError, D-149)
  });
});
