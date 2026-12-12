/**
 * Контракты экспортов jams.mjs (B-064, D-148, C-075): осечки, перегрев, взрывы, снятие
 * (OW-COMBAT-JAMS). Списки nullable/union/optional — по JSDoc/п. 0.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  effectiveJamTraits, jamConsequences, resolveJam, detonationRaw, overheatEffect,
  canAttackWith, clearJam, applyJam,
} from "../../system/module/data/jams.mjs";

const FRAG_DAMAGE = { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" };
// detonationRaw читает только ammo.damage (полный профиль снаряда проверяет resolveJam)
const SHOT = { damage: FRAG_DAMAGE };
const WEAPON_FLAGS = ["0.reliable", "0.unreliable", "0.melee", "0.quality", // delete → «признака нет»
  "0.overheats", "0.sensitive", "0.acid", "0.stub", "0.plasma"];

test("контракт: effectiveJamTraits", () => {
  fuzzContract(effectiveJamTraits, {
    name: "effectiveJamTraits",
    calls: [
      [{}, {}, []],
      [{ unreliable: true, quality: "poor" }, {}, []], // шаг 1: jamOnMiss
      [{ unreliable: true }, { jamOnMiss: true }, []], // шаг 5
      [{ quality: "best" }, {}, [{ op: "degrade" }]], // шаг 3 + degrade после качества
      [{ reliable: true }, {}, [{ op: "remove", trait: "reliable" }]],
    ],
    optional: [...WEAPON_FLAGS, "1", "1.jamOnMiss", "1.makeItWork", "1.holyOilShotsLeft", "2", "2.0.trait", "2.0.source"],
    // weapon.integrated/explosive/powered — { null | ... } (JSDoc п. 0): null объявлен
    nullable: ["0.integrated", "0.explosive", "0.powered", "0.sprayJamFaces"],
  });
});

test("контракт: jamConsequences", () => {
  fuzzContract(jamConsequences, {
    name: "jamConsequences",
    calls: [
      [{ id: "лазган" }, "single", () => 0.5],
      [{ id: "фламер" }, "spray", () => 0.5],
      [{ id: "цеп", integrated: null, sensitive: true }, "external", () => 0.05], // seized
      [{ id: "интегрированное", integrated: "connected" }, "external", () => 0.5],
    ],
    optional: [...WEAPON_FLAGS.map((k) => "0" + k.slice(1)), "0.integrated"], // флаги «?» и integrated? — JSDoc/п. 0; kind обязателен
    nullable: ["0.integrated", "0.explosive", "0.powered", "0.sprayJamFaces"], // null объявлен JSDoc п. 0
  });
});

test("контракт: resolveJam", () => {
  fuzzContract(resolveJam, {
    name: "resolveJam",
    calls: [
      [{ roll: 55, testSuccess: true, kind: "single", weapon: { id: "автоган" } }],
      [{ roll: 55, testSuccess: false, kind: "burst", weapon: { id: "лазган", quality: "best" } }],
      [{ kind: "spray", weapon: { id: "фламер" }, sprayDice: [3, 5] }],
      [{ roll: 10, kind: "melee", weapon: { id: "силовой кулак" } }],
      [{ roll: 97, testSuccess: true, kind: "single", weapon: { id: "автоган" } }], // осечка 96–00
    ],
    optional: [ // kind и sprayDice(spray) обязательны (п. 2); флаги/качество оружия «?» — JSDoc/п. 0
      "0.weapon.quality", "1.weapon.quality", "2.weapon.quality", "3.weapon.quality", "4.weapon.quality",
      "0.weapon.reliable", "0.weapon.unreliable", "0.weapon.overheats", "0.weapon.sensitive",
      "1.weapon.reliable", "1.weapon.unreliable", "1.weapon.overheats", "1.weapon.sensitive",
      "2.weapon.reliable", "2.weapon.unreliable", "2.weapon.overheats", "2.weapon.sensitive",
      "3.weapon.reliable", "3.weapon.unreliable", "3.weapon.overheats", "3.weapon.sensitive",
      "4.weapon.reliable", "4.weapon.unreliable", "4.weapon.overheats", "4.weapon.sensitive",
      ], // (без 0.sprayDice/2.sprayDice: ключ отсутствует в вызове 0, в spray обязателен)
    nullable: ["0.weapon.integrated", "0.weapon.explosive", "0.weapon.powered",
      "1.weapon.integrated", "1.weapon.explosive", "1.weapon.powered",
      "2.weapon.integrated", "2.weapon.explosive", "2.weapon.powered",
      "3.weapon.integrated", "3.weapon.explosive", "3.weapon.powered",
      "4.weapon.integrated", "4.weapon.explosive", "4.weapon.powered"],
  });
});

test("контракт: detonationRaw", () => {
  fuzzContract(detonationRaw, {
    name: "detonationRaw",
    calls: [
      [{ ammo: SHOT, halve: true }, 10],
      [{ ammo: SHOT, halve: false }, 10], // halve обязателен (JSDoc без «?», карточка п. 2.7)
    ],
    nullable: [], // damage: null — RangeError по карточке п. 2.7 («при damage = null вызов — RangeError»)
  });
});

test("контракт: overheatEffect", () => {
  fuzzContract(overheatEffect, {
    name: "overheatEffect",
    calls: [
      // бросок оружия — без rng и target (ранний возврат, п. 2.6 [Ц9]; заданный rng проверяется и там — D-149)
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, round: 3 }],
      [{ weapon: { id: "плазменный пистолет", damage: { dice: { count: 2, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, round: 0 }],
    ],
    optional: ["0.dropWeapon", "1.dropWeapon", "0.weapon.overheats", "1.weapon.overheats",
      "0.weapon.reliable", "0.weapon.unreliable", "1.weapon.reliable", "1.weapon.unreliable"],
    nullable: ["0.weapon.integrated", "0.weapon.explosive", "0.weapon.powered",
      "1.weapon.integrated", "1.weapon.explosive", "1.weapon.powered"],
  });
});

test("контракт: canAttackWith", () => {
  fuzzContract(canAttackWith, {
    name: "canAttackWith",
    calls: [
      [{ id: "автоган" }, 3],
      [{ id: "автоган", cannotAttackUntilRound: 2 }, 3], // остывание прошло
    ],
    optional: ["0.cannotAttackUntilRound"], // cannotAttackUntilRound? — состояние после перегрева (п. 2.6), иначе поля нет
  });
});

test("контракт: clearJam", () => {
  const jam = { weaponId: "лазган", source: "misfire", ammoLossOnClear: "none" };
  fuzzContract(clearJam, {
    name: "clearJam",
    calls: [
      [{ method: "oil", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: true }],
      [{ method: "standard", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: false }],
      [{ method: "order", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, sameSquad: true, comradeDistance: 3, comradeHears: true }],
      [{ method: "oil", weapon: { id: "лазган", jammed: false } }], // NOT_JAMMED
    ],
    optional: [ // method обязателен (JSDoc без «?»); флаги состояния п. 0 «?»; testSuccess?/sameSquad? и прочие — JSDoc
      "0.weapon.jammed", "0.weapon.seized", "0.weapon.stub", "1.weapon.jammed", "1.weapon.seized", "1.weapon.stub",
      "2.weapon.jammed", "2.weapon.seized", "2.weapon.stub",
      "0.weapon.loaded", "1.weapon.loaded", "2.weapon.loaded",
      "0.testSuccess", "1.testSuccess", "3.testSuccess", "0.sameSquad", "0.comradeDistance", "0.comradeHears", "1.sameSquad",
      "1.comradeDistance", "1.comradeHears", "2.comradeDistance"],
    nullable: ["0.weapon.jam", "1.weapon.jam", "2.weapon.jam"], // jam — объект|null по JSDoc (при jammed: true обязателен — код проверяет)
  });
});

test("контракт: applyJam", () => {
  fuzzContract(applyJam, {
    name: "applyJam",
    calls: [
      [{ id: "автоган" }, { source: "попадание гранаты", protection: { neverJam: true, holyOilShotsLeft: 0 } }],
      [{ id: "автоган" }, { source: "попадание гранаты", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 2 } }],
      [{ id: "цеп" }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      [{ id: "цеп", sensitive: true }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.05 }],
    ],
    optional: ["0.reliable", "0.unreliable", "0.overheats", "0.sensitive", "0.acid", "0.stub", "0.plasma",
      "1.ammoLossOnClear", "0.protection.neverJam", "1.protection.neverJam",
      "2.protection.neverJam", "3.protection.neverJam", "1.rng"], // флаги/ammoLossOnClear?/neverJam?/rng? — JSDoc п. 0 (заданный rng — форма до возвратов защиты, D-149)
    nullable: ["0.integrated", "0.explosive", "0.powered", "0.sprayJamFaces"], // null объявлен JSDoc п. 0 (rng: null — RangeError, D-149)
  });
});
