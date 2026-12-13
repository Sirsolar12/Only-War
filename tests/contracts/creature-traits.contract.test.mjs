/**
 * Контракты экспортов creature-traits.mjs (B-064, D-148, C-075): «Многорукое», «Бесплотное»,
 * «Фазовое», «Автостабилизация» (OW-COMBAT-CREATURE-TRAITS). Списки nullable/union/optional —
 * по JSDoc; существа — записи п. 0 с обязательным `traits`.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  isIncorporeal, multiArmAttacks, multiArmGrant, multiArmModifiers, seriesTargetCheck,
  traitSkillModifiers, phaseShiftGrant, harmAdmission, autostabilized,
} from "../../system/module/data/creature-traits.mjs";

const BLADE = (id, balanced = false) => ({ id, mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced } });
const arms4 = { L: BLADE("B1"), R: BLADE("B2"), L2: BLADE("B3"), R2: BLADE("B4") };

test("контракт: isIncorporeal / phaseShiftGrant / multiArmAttacks", () => {
    const FB0_0 = "JSDoc creature-traits.mjs:isIncorporeal";
  fuzzContract(isIncorporeal, {
    name: "isIncorporeal",
    calls: [[{ traits: { incorporeal: true } }], [{ traits: {} }], [{ traits: { phase: true } }]],
    // traits — необязательный (JSDoc «traits?»); флаги-boolean тоже необязательные —
    // delete → «нет признака» (легитимно), подстановки значений предъявляются
    optional: { ...ex(FB0_0, ["0.traits", "0.traits.incorporeal", "0.traits.phase"]) },
  });
    const FB1_0 = "JSDoc creature-traits.mjs:phaseShiftGrant";
  fuzzContract(phaseShiftGrant, {
    name: "phaseShiftGrant",
    calls: [
      [{ traits: { phase: true } }],
      [{ traits: { phase: false } }],
      [{ traits: {} }], // нет «Фазового» — null
    ],
    optional: { ...ex(FB1_0, [ "0.traits.phase"]) },
  });
  fuzzContract(multiArmAttacks, {
    name: "multiArmAttacks",
    calls: [[2], [4]],
    // x — число: подстановки «строка → 7» покрывают; nullable/union нет
  });
});

test("контракт: multiArmGrant", () => {
    const FB3_0 = "JSDoc creature-traits.mjs:multiArmGrant — строка или null (синтетика, D-127 «м»)";
  const FB3_1 = "JSDoc creature-traits.mjs:multiArmGrant";
  fuzzContract(multiArmGrant, {
    name: "multiArmGrant",
    calls: [
      [{ traits: { multipleArms: 4 }, talents: {}, arms: arms4 }], // грант пары — по двум выбранным рукам (п. 1; dominantArm в форму не входит)
      [{ traits: { multipleArms: 2 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("K1"), R: BLADE("K2") } }],
      [{ traits: { multipleArms: 2 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("B1"), R: null } }], // одна рука с предметом — NOT_TWO_ITEMS
    ],
    // traits.multipleArms — рейтинг «?» п. 0 (delete → «не многорукое»; null объявлен п. 0);
    // talents?/arms? — JSDoc; подстановки значений (строка → 7) предъявляются
    optional: { ...ex(FB3_1, [ "0.talents", "0.talents.twoWeaponMelee",
      "0.arms.L.traits", "0.arms.R.traits", "0.arms.L.traits.balanced", "0.arms.R.traits.balanced",
      "0.arms.L2.traits", "0.arms.R2.traits", "0.arms.L2.traits.balanced", "0.arms.R2.traits.balanced",
      // weaponClass — необязателен И может быть null (синтетика, D-127 «м») → оба списка
      "0.arms.L.weaponClass", "0.arms.R.weaponClass", "0.arms.L2.weaponClass", "0.arms.R2.weaponClass"]) },
    nullable: { ...ex(FB3_0, [ // «Многорукое (Х)»: Х или null (п. 0)
      "0.arms.L", "0.arms.R", "0.arms.L2", "0.arms.R2", // пустая рука — null (п. 0)
      ]) }, // строка или null (синтетика, D-127 «м»)
  });
});

test("контракт: multiArmModifiers", () => {
    const FB4_0 = "JSDoc creature-traits.mjs:multiArmModifiers";
  fuzzContract(multiArmModifiers, {
    name: "multiArmModifiers",
    calls: [
      [{ creature: { traits: { multipleArms: 4 }, talents: {}, arms: arms4, dominantArm: "R" }, item: "B1", group: ["B1", "B2"] }],
      [{ creature: { traits: { multipleArms: 4 }, talents: { bladeDancer: true }, arms: arms4, dominantArm: "R" }, item: "B1", group: ["B1", "B2"] }],
      [{ creature: { traits: { multipleArms: 2 }, talents: {}, arms: { L: BLADE("K1"), R: BLADE("K2") }, dominantArm: "R" }, item: "K1", group: null }],
      [{ creature: { traits: { multipleArms: 4 }, talents: {}, arms: arms4, dominantArm: "L" }, item: "B3", group: ["B3", "B4"] }],
    ],
    optional: { ...ex(FB4_0, ["0.creature.traits.multipleArms", "0.creature.talents", // multipleArms «?» п. 0; talents? — JSDoc (dominantArm форма проверяется кодом)
      "0.creature.arms.L.traits", "0.creature.arms.R.traits", "0.creature.arms.L.traits.balanced", "0.creature.arms.R.traits.balanced",
      "0.creature.arms.L2.traits", "0.creature.arms.R2.traits", "0.creature.arms.L2.traits.balanced", "0.creature.arms.R2.traits.balanced",
      "0.creature.talents.bladeDancer", // bladeDancer? — флаг таланта стиля п. 0 (null — RangeError)
      "0.creature.arms.L.weaponClass", "0.creature.arms.R.weaponClass", // необязателен И null (синтетика)
      "0.creature.arms.L2.weaponClass", "0.creature.arms.R2.weaponClass"]) },
    nullable: { ...ex(FB4_0, ["0.group", // group — string[] | null (JSDoc «группа... или null»)
      "0.creature.traits.multipleArms", // Х или null (п. 0)
      "0.creature.arms.L", "0.creature.arms.R", "0.creature.arms.L2", "0.creature.arms.R2",
       
      ]) },
  });
});

test("контракт: seriesTargetCheck", () => {
  fuzzContract(seriesTargetCheck, {
    name: "seriesTargetCheck",
    calls: [
      [[{ item: "B1", target: "t1", engagedWithTarget: true }, { item: "B2", target: "t1", engagedWithTarget: true }]],
      [[{ item: "B1", target: "t1", engagedWithTarget: true }, { item: "B2", target: "t2", engagedWithTarget: false }]],
    ],
  });
});

test("контракт: traitSkillModifiers", () => {
    const FB6_0 = "JSDoc creature-traits.mjs:traitSkillModifiers";
  fuzzContract(traitSkillModifiers, {
    name: "traitSkillModifiers",
    calls: [
      [{ creature: { traits: { multipleArms: 2 } }, skill: "athletics" }],
      [{ creature: { traits: { multipleArms: 4 } }, skill: "athletics" }],
      [{ creature: { traits: { incorporeal: true } }, skill: "stealth" }],
      [{ creature: { traits: { incorporeal: true, phase: true } }, skill: "stealth" }],
      [{ creature: { traits: {} }, skill: "athletics" }], // не многорукое — []
      [{ creature: { traits: {} }, skill: "Ловушки" }], // нет бонуса
    ],
    optional: { ...ex(FB6_0, ["0.creature.traits.multipleArms", "0.creature.traits.incorporeal", "0.creature.traits.phase"]) },
    nullable: { ...ex(FB6_0, ["0.creature.traits.multipleArms"]) },
  });
});

test("контракт: harmAdmission", () => {
    const FB7_0 = "JSDoc creature-traits.mjs:harmAdmission — флаги-boolean необязательны (п. 0): delete → «нет признака»";
  fuzzContract(harmAdmission, {
    name: "harmAdmission",
    calls: [
      [{ attacker: { traits: {} }, target: { traits: {} }, source: { psychic: false, force: false } }],
      // флаги-boolean существ необязательны (delete → «нет признака»); подстановки значений предъявляются
      [{ attacker: { traits: { incorporeal: true } }, target: { traits: {} }, source: { psychic: false, force: false } }],
      [{ attacker: { traits: { incorporeal: true, harmsMaterial: true } }, target: { traits: {} }, source: { psychic: false, force: false } }],
      [{ attacker: { traits: {} }, target: { traits: { incorporeal: true } }, source: { psychic: false, force: false } }],
      [{ attacker: { traits: {} }, target: { traits: { incorporeal: true } }, source: { psychic: true, force: false } }],
      [{ attacker: { traits: { daemonic: true } }, target: { traits: { incorporeal: true } }, source: { psychic: false, force: false } }],
      [{ attacker: { traits: { psyker: true } }, target: { traits: { incorporeal: true } }, source: { psychic: false, force: true } }],
    ],
    optional: { ...ex(FB7_0, [
      "0.attacker.traits.incorporeal",  "0.attacker.traits.daemonic",
       "0.attacker.traits.psyker", "0.attacker.traits.harmsMaterial",
      "0.target.traits.incorporeal", 
    ]) }, // флаги-boolean необязательны (п. 0): delete → «нет признака»
  });
});

test("контракт: autostabilized", () => {
    const FB8_0 = "JSDoc creature-traits.mjs:autostabilized — weaponClass — строка или null (синтетика/unarmed)";
  const FB8_1 = "JSDoc creature-traits.mjs:autostabilized — delete → «нет признака»";
  fuzzContract(autostabilized, {
    name: "autostabilized",
    calls: [
      [{ creature: { traits: {} }, weapon: { id: "тяжёлый болтер", weaponClass: "heavy" } }],
      [{ creature: { traits: { autostabilized: true } }, weapon: { id: "тяжёлый болтер", weaponClass: "heavy" } }],
      [{ creature: { traits: { autostabilized: true } }, weapon: { id: "лазган", weaponClass: "basic", gravSuspensor: true } }],
      [{ creature: { traits: { thirdArm: true } }, weapon: { id: "тяжёлый болтер", weaponClass: "heavy" }, allHandsOnWeapon: true }],
    ],
    optional: { ...ex(FB8_1, [ "0.weapon.gravSuspensor", // необязательные boolean (JSDoc)
      "0.creature.traits.autostabilized", "0.creature.traits.thirdArm"]) }, // delete → «нет признака»
    nullable: { ...ex(FB8_0, ["0.weapon.weaponClass"]) }, // weaponClass — строка или null (синтетика/unarmed)
  });
});
