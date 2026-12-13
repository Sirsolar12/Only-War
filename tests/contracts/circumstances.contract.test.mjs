/**
 * Контракты экспортов circumstances.mjs (B-064, D-148, C-078): полосы дистанции, допустимость атаки,
 * вовлечённость, состязательный против беспомощной цели, модификаторы условий
 * (OW-COMBAT-CIRCUMSTANCES). Списки optional/nullable/union — по JSDoc/карточке; флаги — строгие
 * boolean (R3/C-078: явный null — RangeError), `numbers`/`attacker` — `?? null` (null легитимен).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  rangeBand, attackPermission, engaged, isEngaged, meleeParticipants,
  resolveOpposedVsHelpless, circumstanceModifiers,
} from "../../system/module/data/circumstances.mjs";

test("контракт: rangeBand", () => {
    const FB0_0 = "JSDoc circumstances.mjs:rangeBand";
  fuzzContract(rangeBand, {
    name: "rangeBand",
    calls: [
      [{ distance: 30, range: 30 }], // normal
      [{ distance: 1, range: 30, pistol: true, attackerEngaged: true, scatter: true }], // в упор, пистолет в ближнем бою
      [{ distance: 130, range: 30 }], // outOfRange
      [{ distance: 95, range: 30 }], // extreme
      [{ distance: 5, range: 4, grants: [{ kind: "rangeShift" }] }], // грант ратлингов
      [{ distance: 35, range: 30, grants: [{ kind: "rangeShift" }] }], // ≤ 4×range → long
    ],
    optional: { ...ex(FB0_0, ["0.attackerEngaged", "0.pistol", "0.scatter", "0.grants"]) },
  });
});

test("контракт: attackPermission", () => {
    const FB1_0 = "JSDoc circumstances.mjs:attackPermission — читается только сравнением с \"outOfRange\"";
  const FB1_1 = "JSDoc circumstances.mjs:attackPermission";
  const FB1_2 = "JSDoc circumstances.mjs:attackPermission — null = отсутствие";
  fuzzContract(attackPermission, {
    name: "attackPermission",
    calls: [
      [{ kind: "melee", engagedWithTarget: true }], // ok
      [{ kind: "melee" }], // NOT_ENGAGED
      [{ kind: "melee", targetAdjacentUnconscious: true }], // ok — цель без сознания рядом
      [{ kind: "ranged" }], // ok
      [{ kind: "ranged", attackerEngaged: true }], // ENGAGED_RANGED
      [{ kind: "ranged", attackerEngaged: true, pistol: true }], // ok — пистолет
      [{ kind: "ranged", attackerEngaged: true, grants: [{ kind: "rangedWhileEngaged" }] }], // ok — грант
      [{ kind: "ranged", band: "outOfRange" }], // OUT_OF_RANGE
      [{ kind: "melee", engagedWithTarget: true, attackBans: [{ source: "overlooked", until: "turn" }] }], // TARGET_DETERRED
    ],
    nullable: { ...ex(FB1_2, ["0.band"]) },
    optional: { ...ex(FB1_1, ["0.attackerEngaged", "0.engagedWithTarget", "0.targetAdjacentUnconscious", "0.pistol",
      "0.band", "0.grants", "0.attackBans"]) },
    union: {
      "0.band": { types: ["str"], basis: FB1_0 }
    }, // читается только сравнением с "outOfRange"
  });
});

test("контракт: engaged / isEngaged / meleeParticipants", () => {
  const MAN = { hostile: true, adjacent: true, conscious: true };
    const FB2_0 = "JSDoc circumstances.mjs:engaged";
  fuzzContract(engaged, {
    name: "engaged",
    calls: [
      [{ ...MAN }, { ...MAN }], // true
      [{ ...MAN }, { hostile: true, adjacent: true }], // conscious отсутствует = в сознании
      [{ ...MAN }, { ...MAN, hostile: false }], // не враждебен
      [{ ...MAN }, { ...MAN, conscious: false }], // без сознания
    ],
    optional: { ...ex(FB2_0, ["0.hostile", "0.adjacent", "0.conscious", "1.hostile", "1.adjacent", "1.conscious"]) },
  });
    const FB3_0 = "JSDoc circumstances.mjs:isEngaged — при пустом enemies поля x не читаются (проверки — в контракте engaged)";
  const FB3_1 = "JSDoc circumstances.mjs:isEngaged";
  const FB3_2 = "JSDoc circumstances.mjs:isEngaged — null = отсутствие";
  fuzzContract(isEngaged, {
    name: "isEngaged",
    calls: [
      [{ ...MAN }, [{ ...MAN }]],
      [{ ...MAN }], // без врагов — false
      [{ ...MAN }, [{ ...MAN, adjacent: false }]], // false
    ],
    nullable: { ...ex(FB3_2, ["0.hostile", "0.adjacent", "0.conscious"]) },
    optional: { ...ex(FB3_1, [ "0.hostile", "0.adjacent", "0.conscious", "1.0.hostile", "1.0.adjacent", "1.0.conscious"]) },
    union: {
      "0.hostile": { types: ["bool"], basis: FB3_0 },
      "0.adjacent": { types: ["bool"], basis: FB3_0 },
      "0.conscious": { types: ["bool"], basis: FB3_0 }
    }, // при пустом enemies поля x не читаются (проверки — в контракте engaged)
  });
    const FB4_0 = "JSDoc circumstances.mjs:meleeParticipants";
  const FB4_1 = "JSDoc circumstances.mjs:meleeParticipants — null = отсутствие";
  fuzzContract(meleeParticipants, {
    name: "meleeParticipants",
    calls: [
      [{ ...MAN }, [{ ...MAN }, { ...MAN, hostile: false }]], // target + один вовлечённый
      [{ ...MAN }], // без окружающих
    ],
    nullable: { ...ex(FB4_1, ["0.hostile", "0.adjacent", "0.conscious"]) },
    optional: { ...ex(FB4_0, [ "0.hostile", "0.adjacent", "0.conscious", "1.0.hostile", "1.0.adjacent", "1.0.conscious",
       ]) },
    union: {
      "0.hostile": { types: ["bool"], basis: FB4_0 },
      "0.adjacent": { types: ["bool"], basis: FB4_0 },
      "0.conscious": { types: ["bool"], basis: FB4_0 }
    }, // без окружающих поля цели не читаются — возвращается как есть
  });
});

test("контракт: resolveOpposedVsHelpless", () => {
    const FB5_0 = "JSDoc circumstances.mjs:resolveOpposedVsHelpless — roll не сравнивается; auto — сравнение === true";
  const FB5_1 = "JSDoc circumstances.mjs:resolveOpposedVsHelpless";
  const FB5_2 = "JSDoc circumstances.mjs:resolveOpposedVsHelpless — null = отсутствие";
  fuzzContract(resolveOpposedVsHelpless, {
    name: "resolveOpposedVsHelpless",
    calls: [
      [{ auto: { dos: 3, bonus: 2 }, other: { success: false } }], // шаг 2
      [{ auto: { dos: 3 }, other: { success: true, dos: 5 } }], // шаг 3 — другая сторона
      [{ auto: { dos: 5 }, other: { success: true, dos: 2, bonus: 1, roll: 42 } }], // шаг 3 — авто; roll не сравнивается
      [{ auto: { dos: 3, bonus: 1 }, other: { success: true, dos: 3, bonus: 2 } }], // шаг 3 по bonus
      [{ auto: { dos: 3, bonus: 1 }, other: { auto: true, success: true, dos: 3 } }], // авто у обеих — gmDecision
    ],
    nullable: { ...ex(FB5_2, ["0.other.roll", "0.other.auto"]) },
    optional: { ...ex(FB5_1, ["0.auto.bonus", "0.other.dos", "0.other.bonus", "0.other.roll"]), ...ex(FB5_1, ["0.other.auto"]) },
    union: {
      "0.other.roll": { types: ["num"], basis: FB5_0 },
      "0.other.auto": { types: ["bool"], basis: FB5_0 }
    }, // roll не сравнивается; auto — сравнение === true
  });
});

test("контракт: circumstanceModifiers (с целью)", () => {
    const FB6_0 = "JSDoc circumstances.mjs:circumstanceModifiers — неизвестный вид теста — «модификаторов нет» (п. 0 карточки)";
  const FB6_1 = "JSDoc circumstances.mjs:circumstanceModifiers — `?? null` — null легитимен («нет данных»), delete — тоже";
  const FB6_2 = "JSDoc circumstances.mjs:circumstanceModifiers";
  fuzzContract(circumstanceModifiers, {
    name: "circumstanceModifiers",
    calls: [
      [{ // forced: беспомощная цель
        test: "meleeAttack",
        self: { prone: true, highGround: true }, env: { darkness: true },
        target: { helpless: true, prone: true, size: 5 }, attacker: { wsBonus: 2 },
        numbers: { own: 4, enemy: 1 }, grants: [{ kind: "outnumberFloor" }], opponentGrants: [],
      }],
      [{ // ranged: дистанция, стрельба в ближний бой, условия цели
        test: "rangedAttack",
        range: { band: "long", pistolInMelee: false, traitBand: "long" },
        target: { engaged: true, obscured: true, size: 5 },
        grants: [{ kind: "ignoreShootingIntoMelee" }, { kind: "ignoreLongRange" }],
        numbers: null, attacker: null, // nullable (`?? null`)
      }],
      [{ // meleeOpposed: unaware + stunned
        test: "meleeOpposed", surpriseBonusApplied: false,
        target: { unaware: true, stunned: true },
      }],
      [{ // meleeOpposed: dim + fullyConcealed
        test: "meleeOpposed",
        target: { dim: true, fullyConcealed: true, engagedWithSelf: true, meleeHasDisabled: true },
        env: { weather: true, weatherValue: -20 }, self: { blind: true },
      }],
    ],
    optional: { ...ex(FB6_2, ["0.self", "0.env", "0.grants", "0.opponentGrants", "0.self.prone", "0.self.highGround",
      "0.self.blind",   "0.env.darkness", "0.env.weather",
      "0.env.weatherValue", "0.target.unaware", "0.target.stunned", "0.target.prone", "0.target.helpless",
      "0.target.engaged", "0.target.engagedWithSelf", "0.target.meleeHasDisabled", "0.target.obscured",
      "0.target.dim", "0.target.fullyConcealed", "0.target.size", "0.range.traitBand",
      "0.range.pistolInMelee", "0.numbers", "0.attacker"]), ...ex(FB6_2, ["0.test"]) },
    nullable: { ...ex(FB6_1, ["0.numbers"]), ...ex(FB6_2, ["0.test"]) }, // `?? null` — null легитимен («нет данных»), delete — тоже
    union: {
      "0.test": { types: ["str"], basis: FB6_0 }
    }, // неизвестный вид теста — «модификаторов нет» (п. 0 карточки)
  });
});

test("контракт: circumstanceModifiers (прочие тесты)", () => {
    const FB7_0 = "JSDoc circumstances.mjs:circumstanceModifiers";
  fuzzContract(circumstanceModifiers, {
    name: "circumstanceModifiers",
    calls: [
      [{ test: "meleeOther" }], // без условий
      [{ test: "dodge", self: { prone: true, terrain: "difficult" }, env: { darkness: true } }],
      [{ test: "stealth", self: { hiddenIn: "darkness" } }],
      [{ test: "rangedOther", env: { darkness: true, weather: true, weatherValue: -30 } }],
      [{ test: "parry", self: { prone: true, terrain: "veryDifficult" }, numbers: { own: 2, enemy: 1 } }],
      [{ test: "meleeAttack", self: { terrain: "none", hiddenIn: "none" }, attacker: { wsBonus: 1 },
        target: { prone: true } }], // не-helpless: без forced
      [{ test: "rangedArea" }], // модификаторов нет
    ],
    optional: { ...ex(FB7_0, ["0.self", "0.env",   "0.self.prone", 
       "0.self.terrain", "0.self.hiddenIn", "0.env.darkness", "0.env.weather",
      "0.env.weatherValue", "0.attacker.wsBonus", "0.target.prone", 
         
         
       "0.numbers", "0.attacker"]), ...ex(FB7_0, ["0.test"]) },
    nullable: { ...ex(FB7_0, ["0.numbers", "0.attacker"]), ...ex(FB7_0, ["0.test"]) },
    union: {
      "0.test": { types: ["str"], basis: FB7_0 }
    },
  });
});
