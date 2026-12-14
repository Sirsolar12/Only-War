/**
 * Контракты экспортов conditions.mjs (B-064, D-148, C-077): состояния, кровотечение, потеря части,
 * падение, удушье, вакуум (OW-COMBAT-CONDITIONS). Списки optional/nullable/union — по JSDoc и
 * карточке (D-149: «не читается в ветке» — не основание; D-146: явный null ≠ отсутствие).
 * Регрессии Q-269 R1/R2 — также в append-тестах tests/rules/conditions.test.mjs.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  bleedingHelp, bleedingDeathRoll, applyBleeding, bleedingOfEffect, stopAllBleeding, blindnessTest,
  deafnessTest, limbLossResolve, uselessLimbPenalties, limbLossProcedure, amputationEffects,
  mergeAmputations, amputationSide, stumpCare, fallDamage, startBreathHold, breathHoldTick,
  switchBreathMode, breathOxygen, breathDeathTimer, startVacuum, vacuumRound, lossOfConsciousness,
} from "../../system/module/data/conditions.mjs";

const origin = (applicationId, tableId = "table-8-22", row = 6) => ({ tableId, row, applicationId });
const bleedingEffect = (id, tableId, row) => ({ kind: "bleeding", source: "crit", origin: origin(id, tableId, row) });
const GUARD = { t: 35, tb: 3, ws: 35, bs: 35, agB: 3, halfMove: 3, wounds: { max: 10, damage: 0, crit: 0 } };

test("контракт: bleedingHelp / bleedingDeathRoll / applyBleeding / bleedingOfEffect / stopAllBleeding", () => {
    const FB0_0 = "JSDoc conditions.mjs:bleedingHelp";
  fuzzContract(bleedingHelp, {
    name: "bleedingHelp",
    calls: [
      [{ characteristic: 40, roll: 25 }], // посторонний −10
      [{ characteristic: 40, roll: 25, self: true, acted: false }], // сам −10
      [{ characteristic: 40, roll: 25, self: true, acted: true }], // сам в свой ход −30 [Ц1]
    ],
    optional: { ...ex(FB0_0, [   "0.self", "0.acted"]) },
  });
    const FB1_0 = "JSDoc conditions.mjs:bleedingDeathRoll";
  fuzzContract(bleedingDeathRoll, {
    name: "bleedingDeathRoll",
    calls: [
      [{ rolls: [50] }], // 11–100 — жив
      [{ rolls: [5, 7], dieHard: true }], // «Крепкий орешек»: оба 01–10
    ],
    optional: { ...ex(FB1_0, [  "0.dieHard"]) },
  });
    const FB2_0 = "JSDoc conditions.mjs:applyBleeding";
  fuzzContract(applyBleeding, {
    name: "applyBleeding",
    calls: [
      [{ effect: bleedingEffect("r2", "table-8-22", 3), instances: [bleedingEffect("r1", "table-8-19", 5)], immune: [] }], // новый экземпляр; вход не мутируется (R1)
      [{ effect: bleedingEffect("r1", "table-8-19", 5), instances: [bleedingEffect("r1", "table-8-19", 5)] }], // дубль применения
      [{ effect: bleedingEffect("r3", "table-8-19", 2), instances: [], immune: ["bleeding"] }], // иммунитет [Ц20]
    ],
    optional: { ...ex(FB2_0, ["0.instances", "0.immune",  "0.effect.source", "0.effect.origin", 
       ]) },
  });
    const FB3_0 = "JSDoc conditions.mjs:bleedingOfEffect — kind источника не входит в контракт (источник — любой эффект строки)";
  fuzzContract(bleedingOfEffect, {
    name: "bleedingOfEffect",
    calls: [
      [{ source: "crit", origin: origin("op1") }],
      [{}],
    ],
    optional: { ...ex(FB3_0, ["0.source", "0.origin"]) }, // kind источника не входит в контракт (источник — любой эффект строки)
  });
    const FB4_0 = "JSDoc conditions.mjs:stopAllBleeding";
  const FB4_1 = "JSDoc conditions.mjs:stopAllBleeding — null = отсутствие";
  fuzzContract(stopAllBleeding, {
    name: "stopAllBleeding",
    calls: [[[{ kind: "bleeding" }]]],
    nullable: { ...ex(FB4_1, ["0.0", "0.0.kind"]) }, // единственный аргумент — массив; элементы не проверяются (снимаются все)
    optional: { ...ex(FB4_0, ["0.0.kind"]) },
    union: {
      "0.0": { types: ["recordToArray"], basis: FB4_0 },
      "0.0.kind": { types: ["str"], basis: FB4_0 }
    },
  });
});

test("контракт: blindnessTest / deafnessTest / limbLossResolve / uselessLimbPenalties", () => {
    const FB5_0 = "JSDoc conditions.mjs:blindnessTest — kind ∈ melee|ranged|null; tag ∈ sightBased|sightAided|null (JSDoc)";
  const FB5_1 = "JSDoc conditions.mjs:blindnessTest";
  const FB5_2 = "JSDoc conditions.mjs:blindnessTest — null = отсутствие";
  fuzzContract(blindnessTest, {
    name: "blindnessTest",
    calls: [
      [{ kind: "ranged", tag: null, base: 35 }], // автопровал
      [{ kind: "melee", tag: null, base: 35 }],
      [{ kind: null, tag: "sightAided", base: 40 }], // −30
      [{ kind: "melee", tag: null, base: 35, blindFighting: true, meleeAttack: true }], // −15 [Ц23]
    ],
    nullable: { ...ex(FB5_2, ["0.kind", "0.tag"]) },
    optional: { ...ex(FB5_1, ["0.tag", "0.blindFighting", "0.meleeAttack"]), ...ex(FB5_1, ["0.kind"]) },
    union: {
      "0.kind": { types: ["str"], basis: FB5_0 },
      "0.tag": { types: ["str"], basis: FB5_0 }
    }, // kind ∈ melee|ranged|null; tag ∈ sightBased|sightAided|null (JSDoc)
  });
    const FB6_0 = "JSDoc conditions.mjs:deafnessTest — tag ∈ hearingBased|null";
  const FB6_1 = "JSDoc conditions.mjs:deafnessTest";
  const FB6_2 = "JSDoc conditions.mjs:deafnessTest — null = отсутствие";
  fuzzContract(deafnessTest, {
    name: "deafnessTest",
    calls: [[{ tag: "hearingBased" }], [{ tag: null }], [{}]],
    nullable: { ...ex(FB6_2, ["0.tag"]) },
    optional: { ...ex(FB6_1, ["0.tag"]) },
    union: {
      "0.tag": { types: ["str"], basis: FB6_0 }
    }, // tag ∈ hearingBased|null
  });
    const FB7_0 = "JSDoc conditions.mjs:limbLossResolve";
  fuzzContract(limbLossResolve, {
    name: "limbLossResolve",
    calls: [
      [{ effect: { kind: "limbLossTest", limb: "rightArm", mod: 0, origin: origin("r1", "table-8-19", 6) }, toughness: 35, roll: 50, weeksD10: 5 }],
      [{ effect: { kind: "limbLossTest", limb: "leftLeg", origin: origin("r2") }, toughness: 35, modifiers: [20], roll: 36, weeksD10: 5 }],
    ],
    optional: { ...ex(FB7_0, ["0.modifiers",  "0.weeksD10", "0.effect.mod", "0.effect.origin"]) },
  });
    const FB8_0 = "JSDoc conditions.mjs:uselessLimbPenalties";
  fuzzContract(uselessLimbPenalties, {
    name: "uselessLimbPenalties",
    calls: [
      [{ part: "arm", halfMove: 3 }],
      [{ part: "hand", halfMove: 3 }],
      [{ part: "foot", halfMove: 3 }],
    ],
    optional: { ...ex(FB8_0, [ "0.halfMove"]) },
  });
});

test("контракт: limbLossProcedure / amputationEffects / mergeAmputations / amputationSide / stumpCare", () => {
  const procedure = { kind: "limbLossProcedure", limb: "rightArm", part: "arm", origin: origin("r1", "table-8-19", 3) };
    const FB9_0 = "JSDoc conditions.mjs:limbLossProcedure";
  fuzzContract(limbLossProcedure, {
    name: "limbLossProcedure",
    calls: [
      [{ effect: procedure }], // медика нет — deferred (D-114 «е»)
      [{ effect: procedure, medic: { characteristic: 40, rank: 1 }, roll: 25, instances: [] }], // успех — новое bleeding (R1: вход не мутируется)
      [{ effect: { kind: "limbLossProcedure", limb: "rightLeg", part: "leg", origin: origin("r1", "table-8-22", 6) },
        medic: { characteristic: 40, rank: 1 }, roll: 35, damageD10: 4,
        wounds: { max: 10, damage: 8, crit: 0 }, instances: [bleedingEffect("r1", "table-8-22", 6)], applicationId: "op1" }], // провал
    ],
    optional: { ...ex(FB9_0, ["0.effect.part", "0.effect.origin",  "0.instances",  
      "0.medic", "0.medic.rank",     
        ]) },
  });
    const FB10_0 = "JSDoc conditions.mjs:amputationEffects";
  fuzzContract(amputationEffects, {
    name: "amputationEffects",
    calls: [
      [{ part: "hand", dominantHand: true, xpSpent: 0 }],
      [{ part: "eye", bs: 35 }],
      [{ part: "foot", halfMove: 3 }],
      [{ part: "leg", halfMove: 3, bothLegs: true }],
    ],
    optional: { ...ex(FB10_0, ["0.dominantHand", "0.xpSpent",    "0.bothLegs"]) },
  });
  fuzzContract(mergeAmputations, {
    name: "mergeAmputations",
    calls: [
      [[{ part: "hand", side: "right" }], { part: "eye" }], // side у eye не обязателен
      [[{ part: "hand", side: "right" }], { part: "hand", side: "left" }],
    ],
    
  });
    const FB12_0 = "JSDoc conditions.mjs:amputationSide — зона попадания / limb null → из зоны (JSDoc [zone])";
  const FB12_1 = "JSDoc conditions.mjs:amputationSide";
  const FB12_2 = "JSDoc conditions.mjs:amputationSide — без limb — сторона из зоны";
  fuzzContract(amputationSide, {
    name: "amputationSide",
    calls: [
      [{ limb: "rightArm", zone: "rightArm" }, "rightArm"],
      [{ limb: "leftLeg" }], // сторона из limb
    ],
    optional: { ...ex(FB12_2, ["0.zone",   "0.limb"]) }, // без limb — сторона из зоны
    nullable: { ...ex(FB12_0, ["0.zone", "0.limb"]), ...ex(FB12_1, ["1"]) }, // зона попадания / limb null → из зоны (JSDoc [zone])
  });
  fuzzContract(stumpCare, {
    name: "stumpCare",
    calls: [
      [{ medicCare: true, delayD10: 6 }], // под уходом медика — заживает
      [{ d100: 50, daysD10: 6, delayD10: 2 }], // 21–100 — не заживает, срок смерти
      [{ d100: 5, daysD10: 6, delayD10: 2 }], // 01–20 — заживает
    ],
    
  });
});

test("контракт: fallDamage / startBreathHold / breathHoldTick / switchBreathMode / breathOxygen / breathDeathTimer", () => {
    const FB14_0 = "JSDoc conditions.mjs:fallDamage";
  fuzzContract(fallDamage, {
    name: "fallDamage",
    calls: [
      [{ metres: 6, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }],
      [{ metres: 6, catfall: true, agB: 3, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }], // «Амортизация»
      [{ metres: 6, d10: 4, zoneRoll: 45, tb: 3, fallReduce: [3], wounds: GUARD.wounds }],
      [{ metres: 2.5, d10: 1, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }], // неполный метр не считается
    ],
    optional: { ...ex(FB14_0, ["0.catfall",   "0.fallReduce",   
       ]) },
  });
    const FB15_0 = "JSDoc conditions.mjs:startBreathHold";
  fuzzContract(startBreathHold, {
    name: "startBreathHold",
    calls: [
      [{ mode: "conserve", t: 35, tb: 3, start: 0 }],
      [{ mode: "active", t: 35, tb: 3 }], // без start
      [{ mode: "conserve", t: 40, tb: 4, immune: ["vacuum"] }], // [Ц20]
    ],
    optional: { ...ex(FB15_0, ["0.immune",  "0.start"]) },
  });
  const hold = startBreathHold({ mode: "conserve", t: 35, tb: 3, start: 0 }).state;
    const FB16_0 = "JSDoc conditions.mjs:breathHoldTick — start? — состояние содержит его только при заданном (startBreathHold)";
  fuzzContract(breathHoldTick, {
    name: "breathHoldTick",
    calls: [
      [{ state: hold, roll: 30, fatigue: 0 }],
      [{ state: hold, roll: 60, modifiers: [-10], fatigue: 1 }], // провал — +1 усталости
    ],
    optional: { ...ex(FB16_0, ["0.modifiers",  "0.fatigue", "0.state.start"]) }, // start? — состояние содержит его только при заданном (startBreathHold)
  });
    const FB17_0 = "JSDoc conditions.mjs:switchBreathMode — новое состояние без start";
  fuzzContract(switchBreathMode, {
    name: "switchBreathMode",
    calls: [[{ state: hold, mode: "active" }]],
    optional: { ...ex(FB17_0, ["0.state.start"]) }, // новое состояние без start
  });
    const FB18_0 = "JSDoc conditions.mjs:breathOxygen — новое состояние без start";
  fuzzContract(breathOxygen, {
    name: "breathOxygen",
    calls: [[{ state: hold }]],
    optional: { ...ex(FB18_0, ["0.state.start"]) }, // новое состояние без start
  });
    const FB19_0 = "JSDoc conditions.mjs:breathDeathTimer — number|null — оба по JSDoc";
  const FB19_1 = "JSDoc conditions.mjs:breathDeathTimer — без активного задержания — null";
  fuzzContract(breathDeathTimer, {
    name: "breathDeathTimer",
    calls: [
      [{ tb: 3, mode: "conserve", breathHoldStart: 0, unconsciousSince: 3 }],
      [{ tb: 3, mode: "active", breathHoldStart: 10, unconsciousSince: 0 }], // бессознательный раньше — отсчёт с задержки
    ],
    optional: { ...ex(FB19_1, ["0.unconsciousSince", "0.breathHoldStart"]) }, // без активного задержания — null
    nullable: { ...ex(FB19_0, ["0.breathHoldStart", "0.unconsciousSince"]) }, // number|null — оба по JSDoc
  });
});

test("контракт: startVacuum / vacuumRound / lossOfConsciousness", () => {
    const FB20_0 = "JSDoc conditions.mjs:startVacuum";
  fuzzContract(startVacuum, {
    name: "startVacuum",
    calls: [
      [{ mode: "sudden", t: 35, tb: 3, openSpace: true, round: 0 }],
      [{ mode: "gradual", t: 35, tb: 3, round: 0 }],
      [{ mode: "sudden", t: 40, tb: 4, immune: ["vacuum"] }], // «Машина» [Ц20]
      [{ mode: "sudden", t: 35, tb: 3, suitAir: true }], // пустотный костюм с воздухом
    ],
    optional: { ...ex(FB20_0, ["0.immune",  "0.openSpace", "0.suitAir", "0.round"]) },
  });
  const v = startVacuum({ mode: "sudden", t: 35, tb: 3, openSpace: true, round: 0 }).state;
    const FB21_0 = "JSDoc conditions.mjs:vacuumRound";
  fuzzContract(vacuumRound, {
    name: "vacuumRound",
    calls: [
      [{ state: v, round: 1, decompressionD10: 6, coldRoll: 30, coldD10: 5, wounds: GUARD.wounds }],
      [{ state: v, round: 4, decompressionD10: 6, wounds: GUARD.wounds }], // не открытый космос — холода нет
      [{ state: startVacuum({ mode: "gradual", t: 35, tb: 3, round: 0 }).state, round: 6, decompressionD10: 4, wounds: GUARD.wounds }],
    ],
    optional: { ...ex(FB21_0, [ "0.coldRoll", "0.coldD10",  ]) },
  });
    const FB22_0 = "JSDoc conditions.mjs:lossOfConsciousness";
  fuzzContract(lossOfConsciousness, {
    name: "lossOfConsciousness",
    calls: [
      [{}], // десять минут по умолчанию
      [{ duration: { minutes: 5 } }],
    ],
    optional: { ...ex(FB22_0, ["0.duration"]) },
  });
});
