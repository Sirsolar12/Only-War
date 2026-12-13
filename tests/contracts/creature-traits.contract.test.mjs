/**
 * Контракты экспортов creature-traits.mjs (B-064, D-148, C-075): «Многорукое», «Бесплотное»,
 * «Фазовое», «Автостабилизация» (OW-COMBAT-CREATURE-TRAITS). Списки nullable/union/optional —
 * по JSDoc; существа — записи п. 0 с обязательным `traits`.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  isIncorporeal, multiArmAttacks, multiArmGrant, multiArmModifiers, seriesTargetCheck,
  traitSkillModifiers, phaseShiftGrant, harmAdmission, autostabilized,
} from "../../system/module/data/creature-traits.mjs";

const BLADE = (id, balanced = false) => ({ id, mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced } });
const arms4 = { L: BLADE("B1"), R: BLADE("B2"), L2: BLADE("B3"), R2: BLADE("B4") };

test("контракт: isIncorporeal / phaseShiftGrant / multiArmAttacks", () => {
  fuzzContract(isIncorporeal, {
    name: "isIncorporeal",
    calls: [[{ traits: { incorporeal: true } }], [{ traits: {} }], [{ traits: { phase: true } }]],
    // traits — необязательный (JSDoc «traits?»); флаги-boolean тоже необязательные —
    // delete → «нет признака» (легитимно), подстановки значений предъявляются
    optional: {
      "0.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.traits.incorporeal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.traits.phase": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(phaseShiftGrant, {
    name: "phaseShiftGrant",
    calls: [
      [{ traits: { phase: true } }],
      [{ traits: { phase: false } }],
      [{ traits: {} }], // нет «Фазового» — null
    ],
    optional: {
      "0.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.traits.phase": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(multiArmAttacks, {
    name: "multiArmAttacks",
    calls: [[2], [4]],
    // x — число: подстановки «строка → 7» покрывают; nullable/union нет
  });
});

test("контракт: multiArmGrant", () => {
  fuzzContract(multiArmGrant, {
    name: "multiArmGrant",
    calls: [
      [{ traits: { multipleArms: 4 }, talents: {}, arms: arms4 }], // грант пары — по двум выбранным рукам (п. 1; dominantArm в форму не входит)
      [{ traits: { multipleArms: 2 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("K1"), R: BLADE("K2") } }],
      [{ traits: { multipleArms: 2 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("B1"), R: null } }], // одна рука с предметом — NOT_TWO_ITEMS
    ],
    // traits.multipleArms — рейтинг «?» п. 0 (delete → «не многорукое»; null объявлен п. 0);
    // talents?/arms? — JSDoc; подстановки значений (строка → 7) предъявляются
    optional: {
      "0.traits.multipleArms": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.talents": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.talents.twoWeaponMelee": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.L.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.R.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.L.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.R.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.L2.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.R2.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.L2.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.R2.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    // weaponClass — необязателен И может быть null (синтетика, D-127 «м») → оба списка
      "0.arms.L.weaponClass": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.arms.R.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.L2.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.arms.R2.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.traits.multipleArms": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    // «Многорукое (Х)»: Х или null (п. 0)
      "0.arms.L": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.arms.R": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.arms.L2": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.arms.R2": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    // пустая рука — null (п. 0)
      "0.arms.L.weaponClass": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.arms.R.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // строка или null (синтетика, D-127 «м»)
  });
});

test("контракт: multiArmModifiers", () => {
  fuzzContract(multiArmModifiers, {
    name: "multiArmModifiers",
    calls: [
      [{ creature: { traits: { multipleArms: 4 }, talents: {}, arms: arms4, dominantArm: "R" }, item: "B1", group: ["B1", "B2"] }],
      [{ creature: { traits: { multipleArms: 4 }, talents: { bladeDancer: true }, arms: arms4, dominantArm: "R" }, item: "B1", group: ["B1", "B2"] }],
      [{ creature: { traits: { multipleArms: 2 }, talents: {}, arms: { L: BLADE("K1"), R: BLADE("K2") }, dominantArm: "R" }, item: "K1", group: null }],
      [{ creature: { traits: { multipleArms: 4 }, talents: {}, arms: arms4, dominantArm: "L" }, item: "B3", group: ["B3", "B4"] }],
    ],
    optional: {
      "0.creature.traits.multipleArms": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.talents": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    // multipleArms «?» п. 0; talents? — JSDoc (dominantArm форма проверяется кодом)
      "0.creature.arms.L.traits": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.creature.arms.R.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.arms.L.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.arms.R.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.arms.L2.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.arms.R2.traits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.arms.L2.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.arms.R2.traits.balanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.talents.bladeDancer": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    // bladeDancer? — флаг таланта стиля п. 0 (null — RangeError)
      "0.creature.arms.L.weaponClass": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.creature.arms.R.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    // необязателен И null (синтетика)
      "0.creature.arms.L2.weaponClass": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.creature.arms.R2.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.group": "JSDoc/карточка (D-148/D-150): string | null (JSDoc «группа... или null»)",
      "0.creature.traits.multipleArms": "JSDoc/карточка (D-148/D-150): Х или null (п.0)",
      "0.creature.arms.L": "JSDoc/карточка (D-148/D-150): рука может быть null (п.0)",
      "0.creature.arms.R": "JSDoc/карточка (D-148/D-150): рука может быть null (п.0)",
      "0.creature.arms.L2": "JSDoc/карточка (D-148/D-150): рука может быть null (п.0)",
      "0.creature.arms.R2": "JSDoc/карточка (D-148/D-150): рука может быть null (п.0)",
      "0.creature.arms.L.weaponClass": "JSDoc/карточка (D-148/D-150): weaponClass необязателен и null (синтетика)",
      "0.creature.arms.R.weaponClass": "JSDoc/карточка (D-148/D-150): weaponClass необязателен и null (синтетика)",
      "0.creature.arms.L2.weaponClass": "JSDoc/карточка (D-148/D-150): weaponClass необязателен и null (синтетика)",
      "0.creature.arms.R2.weaponClass": "JSDoc/карточка (D-148/D-150): weaponClass необязателен и null (синтетика)",
    },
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
    optional: {
      "0.creature.traits.multipleArms": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.traits.incorporeal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.creature.traits.phase": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.creature.traits.multipleArms": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    },
  });
});

test("контракт: harmAdmission", () => {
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
    optional: {
      "0.attacker.traits.incorporeal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.traits.phase": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.traits.daemonic": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.traits.warpEntity": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.traits.psyker": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attacker.traits.harmsMaterial": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.target.traits.incorporeal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.target.traits.phase": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // флаги-boolean необязательны (п. 0): delete → «нет признака»
  });
});

test("контракт: autostabilized", () => {
  fuzzContract(autostabilized, {
    name: "autostabilized",
    calls: [
      [{ creature: { traits: {} }, weapon: { id: "тяжёлый болтер", weaponClass: "heavy" } }],
      [{ creature: { traits: { autostabilized: true } }, weapon: { id: "тяжёлый болтер", weaponClass: "heavy" } }],
      [{ creature: { traits: { autostabilized: true } }, weapon: { id: "лазган", weaponClass: "basic", gravSuspensor: true } }],
      [{ creature: { traits: { thirdArm: true } }, weapon: { id: "тяжёлый болтер", weaponClass: "heavy" }, allHandsOnWeapon: true }],
    ],
    optional: {
      "0.allHandsOnWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.gravSuspensor": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    // необязательные boolean (JSDoc)
      "0.creature.traits.autostabilized": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.creature.traits.thirdArm": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // delete → «нет признака»
    nullable: {
      "0.weapon.weaponClass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // weaponClass — строка или null (синтетика/unarmed)
  });
});
