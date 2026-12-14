/**
 * Контракты экспортов two-weapon.mjs (B-064, D-148, C-077): право на пару, модификаторы,
 * цели пары, огонь на подавление двумя оружиями, «Стрельба от бедра» (OW-COMBAT-TWO-WEAPON).
 * Списки optional/nullable/union — по JSDoc/карточке; union — флаги талантов и признаки,
 * читаемые строгим сравнением (`talents.x === true`).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  twoWeaponGrant, twoWeaponModifiers, pairTargetCheck, pairSuppressingFire,
  pairSuppression, hipShootingShots,
} from "../../system/module/data/two-weapon.mjs";

const KNIFE = { id: "нож", mode: "melee", oneHanded: true };
const SWORD = { id: "меч", mode: "melee", oneHanded: true };
const PISTOL = { id: "пистолет", mode: "ranged", oneHanded: true, weaponClass: "pistol" };
const PISTOL2 = { id: "пистолет-2", mode: "ranged", oneHanded: true, weaponClass: "pistol" };
const BALANCED = (base) => ({ ...base, traits: { balanced: true } });
const WIELDER = { dominantHand: "right" };
const LASGUN = { id: "лазган", mode: "ranged", oneHanded: true };

test("контракт: twoWeaponGrant", () => {
    const FB0_0 = "JSDoc two-weapon.mjs:twoWeaponGrant";
  fuzzContract(twoWeaponGrant, {
    name: "twoWeaponGrant",
    calls: [
      [{ ...WIELDER, talents: { twoWeaponMelee: true } }, { left: KNIFE, right: SWORD }], // грант melee
      [{ ...WIELDER, talents: { twoWeaponRanged: true } }, { left: PISTOL, right: PISTOL2 }], // грант ranged
      [{ ...WIELDER }, { left: KNIFE, right: null }], // пустая рука — NOT_TWO_ITEMS (D-079 «в»)
      [{ ...WIELDER, talents: { twoWeaponMelee: true } }, { left: { ...KNIFE, oneHanded: false }, right: SWORD }], // NOT_ONE_HANDED
      [{ ...WIELDER, talents: { twoWeaponMelee: true } }, { left: KNIFE, right: PISTOL }], // смешанная — оба таланта — NO_TALENT
      [{ ...WIELDER }, { left: KNIFE, right: SWORD }], // без таланта — NO_TALENT
    ],
    optional: { ...ex(FB0_0, ["0.dominantHand", "0.talents", "0.talents.twoWeaponMelee", "0.talents.twoWeaponRanged",
      "1.left.weaponClass", "1.right.weaponClass",   ]) },
    nullable: { ...ex(FB0_0, ["1.left", "1.right", "1.left.weaponClass", "1.right.weaponClass"]) },
    
  });
});

test("контракт: twoWeaponModifiers", () => {
    const FB1_0 = "JSDoc two-weapon.mjs:twoWeaponModifiers";
  fuzzContract(twoWeaponModifiers, {
    name: "twoWeaponModifiers",
    calls: [
      [{ wielder: { ...WIELDER, talents: { twoWeaponMelee: true } }, hands: { left: KNIFE, right: SWORD },
        item: "меч", pair: true }], // штраф пары −20 [Ц4]
      [{ wielder: WIELDER, hands: { left: KNIFE, right: SWORD }, item: "меч", pair: false }], // одиночная: offHand −20 [Ц3]
      [{ wielder: { ...WIELDER, talents: { twoWeaponMelee: true, bladeDancer: true } },
        hands: { left: BALANCED(KNIFE), right: BALANCED(SWORD) }, item: "меч", pair: true }], // «Танец с саблями» −10 [Ц15]
      [{ wielder: { dominantHand: "left", talents: { twoWeaponMelee: true } }, hands: { left: KNIFE, right: SWORD },
        item: "нож", pair: true }], // предмет в рабочей руке — без offHand
    ],
    optional: { ...ex(FB1_0, [  "0.wielder.talents.bladeDancer",
      "0.hands.left.traits", "0.hands.right.traits", "0.hands.left.traits.balanced", "0.hands.right.traits.balanced",
        ]) },
    nullable: { ...ex(FB1_0, ["0.hands.left",  ]), ...ex(FB1_0, ["0.hands.left.traits.balanced", "0.hands.right.traits.balanced"]) },
    union: {
      "0.hands.left.traits.balanced": { types: ["bool"], basis: FB1_0 },
      "0.hands.right.traits.balanced": { types: ["bool"], basis: FB1_0 }
    },
  });
});

test("контракт: pairTargetCheck", () => {
    const FB2_0 = "JSDoc two-weapon.mjs:pairTargetCheck";
  const FB2_1 = "JSDoc two-weapon.mjs:pairTargetCheck — из предмета руки читаются id ЛЕВОЙ руки (перебор find) и weaponClass";
  const FB2_2 = "JSDoc two-weapon.mjs:pairTargetCheck — null = отсутствие";
  fuzzContract(pairTargetCheck, {
    name: "pairTargetCheck",
    calls: [
      [{ wielder: WIELDER, first: { mode: "ranged", item: "лазган", target: "орк1", engagedWithTarget: false },
        second: { mode: "ranged", item: "пистолет", target: "орк2", engagedWithTarget: false },
        attackerEngaged: false, distanceBetweenTargets: 8 }], // две дистанционные, 8 м — ok [Ц11]
      [{ wielder: WIELDER, first: { mode: "ranged", item: "лазган", target: "орк1", engagedWithTarget: false },
        second: { mode: "ranged", item: "пистолет", target: "орк1", engagedWithTarget: false },
        attackerEngaged: false }], // одна цель — без расстояния
      [{ wielder: WIELDER, first: { mode: "melee", item: "меч", target: "орк1", engagedWithTarget: true },
        second: { mode: "melee", item: "нож", target: "орк1", engagedWithTarget: true },
        attackerEngaged: true }], // ближний бой по вовлечённой — ok
      [{ wielder: WIELDER, hands: { left: LASGUN, right: KNIFE },
        first: { mode: "ranged", item: "лазган", target: "орк1", engagedWithTarget: true },
        second: { mode: "melee", item: "нож", target: "орк1", engagedWithTarget: true },
        attackerEngaged: true }], // не пистолет вовлечённым — ENGAGED_RANGED (руки читаются)
      [{ wielder: WIELDER, first: { mode: "melee", item: "меч", target: "орк1", engagedWithTarget: false },
        second: { mode: "melee", item: "нож", target: "орк2", engagedWithTarget: true },
        attackerEngaged: false }], // не по вовлечённой — TWO_WEAPON_TARGET [Ц7]
      [{ wielder: { ...WIELDER, talents: { independentTargeting: true } },
        first: { mode: "ranged", item: "лазган", target: "орк1", engagedWithTarget: false },
        second: { mode: "ranged", item: "пистолет", target: "орк2", engagedWithTarget: false },
        attackerEngaged: false, distanceBetweenTargets: 20 }], // «Независимое прицеливание» — без предела [Ц18]
    ],
    nullable: { ...ex(FB2_2, ["0.hands.right", "0.hands.left.mode", "0.hands.left.oneHanded", "0.hands.right.mode", "0.hands.right.oneHanded", "0.hands.right.id"]) },
    optional: { ...ex(FB2_1, [  "0.wielder.talents",
      "0.wielder.dominantHand", "0.wielder.talents.independentTargeting",
      "0.hands.left.mode", "0.hands.left.oneHanded", 
      "0.hands.right.mode", "0.hands.right.oneHanded", 
      "0.hands.right.id"]), ...ex(FB2_0, ["0.hands.right"]) }, // из предмета руки читаются id ЛЕВОЙ руки (перебор find) и weaponClass
    union: {
      "0.hands": { types: ["recordToArray"], basis: FB2_0 },
      "0.hands.left": { types: ["recordToArray"], basis: FB2_0 },
      "0.hands.right": { types: ["recordToArray"], basis: FB2_0 },
      "0.hands.left.mode": { types: ["str"], basis: FB2_0 },
      "0.hands.left.oneHanded": { types: ["bool"], basis: FB2_0 },
      "0.hands.right.mode": { types: ["str"], basis: FB2_0 },
      "0.hands.right.oneHanded": { types: ["bool"], basis: FB2_0 },
      "0.hands.right.id": { types: ["str"], basis: FB2_0 }
    },
  });
});

test("контракт: pairSuppressingFire", () => {
    const FB3_0 = "JSDoc two-weapon.mjs:pairSuppressingFire";
  fuzzContract(pairSuppressingFire, {
    name: "pairSuppressingFire",
    calls: [
      [{ ...WIELDER, talents: { twoWeaponRanged: true } },
        { left: { ...PISTOL, rof: { single: 1, semi: 1, full: 3 } }, right: { ...PISTOL2, rof: { single: 1, semi: 1, full: 3 } } }], // pair: true [Ц26]
      [{ ...WIELDER, talents: { twoWeaponMelee: true } }, { left: KNIFE, right: SWORD }], // melee-пара — одним оружием
      [{ ...WIELDER, talents: { twoWeaponRanged: true } },
        { left: PISTOL, right: PISTOL2 }], // без rof (нет очередей) — одним оружием
    ],
    optional: { ...ex(FB3_0, ["0.dominantHand", "0.talents", "0.talents.twoWeaponRanged", "0.talents.twoWeaponMelee",
      "1.left.weaponClass", "1.right.weaponClass",  
      "1.left.rof", "1.left.rof.single", "1.left.rof.semi", "1.left.rof.full",
      "1.right.rof", "1.right.rof.single", "1.right.rof.semi", "1.right.rof.full"]) },
    nullable: { ...ex(FB3_0, ["1.left", "1.right", "1.left.weaponClass", "1.right.weaponClass", "1.left.rof", "1.right.rof"]) },
    
  });
});

test("контракт: pairSuppression", () => {
  fuzzContract(pairSuppression, {
    name: "pairSuppression",
    calls: [
      [[{ kind: "semiAuto", jammed: false }, { kind: "single", jammed: true }]], // один выстрел без осечки — тест есть
      [[{ kind: "melee" }]], // ближний бой — теста нет
      [[{ kind: "fullAuto", jammed: true }]], // осечка у всех — теста нет
    ],
  });
});

test("контракт: hipShootingShots", () => {
    const FB5_0 = "JSDoc two-weapon.mjs:hipShootingShots";
  fuzzContract(hipShootingShots, {
    name: "hipShootingShots",
    calls: [
      [{ ...WIELDER, talents: { hipShooting: true, twoWeaponRanged: true } }, { left: PISTOL, right: PISTOL2 }], // 2 [Ц19]
      [{ ...WIELDER, talents: { hipShooting: true } }, { left: PISTOL, right: null }], // без пары — 1
    ],
    optional: { ...ex(FB5_0, ["0.dominantHand",   "0.talents.twoWeaponRanged",
      "1.left.weaponClass", "1.right.weaponClass",   ]) },
    nullable: { ...ex(FB5_0, ["1.left", "1.right", "1.left.weaponClass", "1.right.weaponClass"]) },
    
  });
});
