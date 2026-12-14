/**
 * Контракты экспортов conditions.mjs (B-064, D-148…D-157, C-088): состояния, кровотечение,
 * потеря части, падение, удушье, вакуум (OW-COMBAT-CONDITIONS). Режим `module` (D-152/D-153):
 * форма — из JSDoc модуля (typedefs `Origin`/`Instance`/состояния — в conditions.mjs; `wounds` —
 * через `import()` владельца, D-153 п. 4; условная обязательность `source`/`origin` у
 * `kind: 'bleeding'` — обычное объединение, D-153 п. 1 + D-154 п. 4); старые списки
 * optional/nullable/union/ex удалены; необязательные поля покрыты примерами (D-152 п. 4).
 * Регрессии Q-269 R1/R2 — также в append-тестах tests/rules/conditions.test.mjs.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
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
  fuzzContract(bleedingHelp, {
    name: "bleedingHelp",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ characteristic: 40, roll: 25 }], // посторонний −10
      [{ characteristic: 40, roll: 25, self: true, acted: false }], // сам −10
      [{ characteristic: 40, roll: 25, self: true, acted: true }], // сам в свой ход −30 [Ц1]
      [{ characteristic: 40, roll: 25, rank: 2, modifiers: [10] }], // rank/modifiers (D-152 п. 4)
    ],
  });
  fuzzContract(bleedingDeathRoll, {
    name: "bleedingDeathRoll",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ rolls: [50] }], // 11–100 — жив
      [{ rolls: [5, 7], dieHard: true }], // «Крепкий орешек»: оба 01–10
      [{ rolls: [50], skipBleedRoll: true }], // приказ хирургеона — броска нет (D-152 п. 4)
    ],
  });
  fuzzContract(applyBleeding, {
    name: "applyBleeding",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ effect: bleedingEffect("r2", "table-8-22", 3), instances: [bleedingEffect("r1", "table-8-19", 5)], immune: [] }], // новый экземпляр; вход не мутируется (R1)
      [{ effect: bleedingEffect("r1", "table-8-19", 5), instances: [bleedingEffect("r1", "table-8-19", 5)] }], // дубль применения
      [{ effect: bleedingEffect("r3", "table-8-19", 2), instances: [], immune: ["bleeding"] }], // иммунитет [Ц20]
    ],
  });
  fuzzContract(bleedingOfEffect, {
    name: "bleedingOfEffect",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ kind: "bleeding", source: "crit", origin: origin("op1") }],
      [{}],
    ],
  });
  fuzzContract(stopAllBleeding, {
    name: "stopAllBleeding",
    module: "system/module/data/conditions.mjs",
    calls: [[[{ kind: "bleeding", source: "crit", origin: origin("op1") }]]],
  });
});

test("контракт: blindnessTest / deafnessTest / limbLossResolve / uselessLimbPenalties", () => {
  fuzzContract(blindnessTest, {
    name: "blindnessTest",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ kind: "ranged", tag: null, base: 35 }], // автопровал
      [{ kind: "melee", tag: null, base: 35 }],
      [{ kind: null, tag: "sightAided", base: 40 }], // −30
      [{ kind: "melee", tag: null, base: 35, blindFighting: true, meleeAttack: true }], // −15 [Ц23]
    ],
  });
  fuzzContract(deafnessTest, {
    name: "deafnessTest",
    module: "system/module/data/conditions.mjs",
    calls: [[{ tag: "hearingBased" }], [{ tag: null }], [{}]],
  });
  fuzzContract(limbLossResolve, {
    name: "limbLossResolve",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ effect: { kind: "limbLossTest", limb: "rightArm", part: "arm", mod: 0, origin: origin("r1", "table-8-19", 6) }, toughness: 35, roll: 50, weeksD10: 5 }],
      [{ effect: { kind: "limbLossTest", limb: "leftLeg", origin: origin("r2") }, toughness: 35, modifiers: [20], roll: 36, weeksD10: 5 }],
    ],
  });
  fuzzContract(uselessLimbPenalties, {
    name: "uselessLimbPenalties",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ part: "arm", halfMove: 3 }],
      [{ part: "hand", halfMove: 3 }],
      [{ part: "hand", halfMove: 3, dominantHand: true }],
      [{ part: "foot", halfMove: 3 }],
    ],
  });
});

test("контракт: limbLossProcedure / amputationEffects / mergeAmputations / amputationSide / stumpCare", () => {
  const procedure = { kind: "limbLossProcedure", limb: "rightArm", part: "arm", origin: origin("r1", "table-8-19", 3) };
  fuzzContract(limbLossProcedure, {
    name: "limbLossProcedure",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ effect: procedure, immune: ["bleeding"] }], // медика нет — deferred (D-114 «е»)
      [{ effect: procedure, medic: { characteristic: 40, rank: 1, modifiers: [10] }, roll: 25, instances: [] }], // успех — новое bleeding (R1; medic.modifiers — D-152 п. 4)
      [{ effect: { kind: "limbLossProcedure", limb: "rightLeg", part: "leg", origin: origin("r1", "table-8-22", 6) },
        medic: { characteristic: 40, rank: 1 }, roll: 35, damageD10: 4,
        wounds: { max: 10, damage: 8, crit: 0 }, instances: [bleedingEffect("r1", "table-8-22", 6)], applicationId: "op1" }], // провал
    ],
  });
  fuzzContract(amputationEffects, {
    name: "amputationEffects",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ part: "hand", dominantHand: true, xpSpent: 0 }],
      [{ part: "eye", bs: 35 }],
      [{ part: "eye", bs: 35, secondEye: true }], // второй глаз (D-152 п. 4)
      [{ part: "foot", halfMove: 3 }],
      [{ part: "leg", halfMove: 3, bothLegs: true }],
    ],
  });
  fuzzContract(mergeAmputations, {
    name: "mergeAmputations",
    module: "system/module/data/conditions.mjs",
    calls: [
      [[{ part: "hand", side: "right" }], { part: "eye" }], // side у eye не обязателен
      [[{ part: "hand", side: "right" }], { part: "hand", side: "left" }],
    ],
    
  });
  fuzzContract(amputationSide, {
    name: "amputationSide",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ limb: "rightArm", zone: "rightArm" }, "rightArm"],
      [{ limb: "leftLeg" }], // сторона из limb
    ],
  });
  fuzzContract(stumpCare, {
    name: "stumpCare",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ medicCare: true, delayD10: 6 }], // под уходом медика — заживает
      [{ d100: 50, daysD10: 6, delayD10: 2 }], // 21–100 — не заживает, срок смерти
      [{ d100: 5, daysD10: 6, delayD10: 2 }], // 01–20 — заживает
    ],
    
  });
});

test("контракт: fallDamage / startBreathHold / breathHoldTick / switchBreathMode / breathOxygen / breathDeathTimer", () => {
  fuzzContract(fallDamage, {
    name: "fallDamage",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ metres: 6, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }],
      [{ metres: 6, catfall: true, agB: 3, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }], // «Амортизация»
      [{ metres: 6, d10: 4, zoneRoll: 45, tb: 3, gmMod: 0, fallCap: 8, fallImmune: false, fallReduce: [3], wounds: GUARD.wounds }],
      [{ metres: 2.5, d10: 1, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }], // неполный метр не считается
    ],
  });
  fuzzContract(startBreathHold, {
    name: "startBreathHold",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ mode: "conserve", t: 35, tb: 3, start: 0 }],
      [{ mode: "active", t: 35, tb: 3 }], // без start
      [{ mode: "conserve", t: 40, tb: 4, immune: ["vacuum"] }], // [Ц20]
    ],
  });
  const hold = startBreathHold({ mode: "conserve", t: 35, tb: 3, start: 0 }).state;
  fuzzContract(breathHoldTick, {
    name: "breathHoldTick",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ state: hold, roll: 30, fatigue: 0 }],
      [{ state: hold, roll: 60, modifiers: [-10], fatigue: 1 }], // провал — +1 усталости
    ],
  });
  fuzzContract(switchBreathMode, {
    name: "switchBreathMode",
    module: "system/module/data/conditions.mjs",
    calls: [[{ state: hold, mode: "active" }]],
  });
  fuzzContract(breathOxygen, {
    name: "breathOxygen",
    module: "system/module/data/conditions.mjs",
    calls: [[{ state: hold }]],
  });
  fuzzContract(breathDeathTimer, {
    name: "breathDeathTimer",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ tb: 3, mode: "conserve", breathHoldStart: 0, unconsciousSince: 3 }],
      [{ tb: 3, mode: "active", breathHoldStart: 10, unconsciousSince: 0 }], // бессознательный раньше — отсчёт с задержки
    ],
  });
});

test("контракт: startVacuum / vacuumRound / lossOfConsciousness", () => {
  fuzzContract(startVacuum, {
    name: "startVacuum",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ mode: "sudden", t: 35, tb: 3, openSpace: true, round: 0 }],
      [{ mode: "gradual", t: 35, tb: 3, round: 0 }],
      [{ mode: "sudden", t: 40, tb: 4, immune: ["vacuum"] }], // «Машина» [Ц20]
      [{ mode: "sudden", t: 35, tb: 3, suitAir: true }], // пустотный костюм с воздухом
    ],
  });
  const v = startVacuum({ mode: "sudden", t: 35, tb: 3, openSpace: true, round: 0 }).state;
  fuzzContract(vacuumRound, {
    name: "vacuumRound",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{ state: v, round: 1, decompressionD10: 6, coldRoll: 30, coldD10: 5, hasAir: true, modifiers: [-10], wounds: GUARD.wounds }],
      [{ state: v, round: 4, decompressionD10: 6, wounds: GUARD.wounds }], // не открытый космос — холода нет
      [{ state: startVacuum({ mode: "gradual", t: 35, tb: 3, round: 0 }).state, round: 6, decompressionD10: 4, wounds: GUARD.wounds }],
    ],
  });
  fuzzContract(lossOfConsciousness, {
    name: "lossOfConsciousness",
    module: "system/module/data/conditions.mjs",
    calls: [
      [{}], // десять минут по умолчанию
      [{ duration: { minutes: 5 } }],
    ],
  });
});
