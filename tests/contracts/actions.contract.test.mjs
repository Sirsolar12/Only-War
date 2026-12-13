/**
 * Контракты экспортов actions.mjs (B-064, D-148, C-076): бюджет хода, реакции, прицел, требования
 * действий (OW-COMBAT-ACTIONS). Списки optional/nullable/union — по JSDoc и карточке (D-149: «не
 * читается в ветке» — не основание; форма всего входа до ранних возвратов — Q-266 R4, C-076).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  validateTurn, useDelayedAction, effectiveSurprised, canReact, spendReaction, reactionRoundStart,
  reactionOwnTurnStart, attackTestModifiers, aimAfter, canUseAction, actionHits, catalogSubtypes, canActOutOfTurn,
} from "../../system/module/data/actions.mjs";

const SA = (mode = "ranged", extra = {}) => ({ id: "standardAttack", mode, ...extra });
const H = (id, extra = {}) => ({ id, type: "half", ...extra });
const ev = (attackId, extra = {}) => ({ kind: "evasion", skill: "dodge", attackId, ...extra });
const st56 = { ownTurn: true, grants: [{ kind: "furiousAssault", source: "furiousAssault" }],
  lastAttack: { attackId: "A", id: "allOut", success: true }, actionsSinceAttack: 0, allOut: true };
const servo = { kind: "extraAction", id: "servoArmAttack", type: "reaction", subtypes: ["attack", "melee"], source: "servoArm" };
const two = { surprisedThisRound: true, grants: [{ kind: "surpriseExempt", scope: "meleeReactions", source: "twoAgainstTheOdds" }] };

test("контракт: validateTurn", () => {
    const FB0_0 = "JSDoc actions.mjs:validateTurn — sustain/extended/compulsion null — отсутствие (JSDoc/п. 6, п. 12)";
  const FB0_1 = "JSDoc actions.mjs:validateTurn";
  fuzzContract(validateTurn, {
    name: "validateTurn",
    calls: [
      [{ actions: [H("aim"), SA()] }],
      [{ actions: [{ id: "charge" }] }],
      [{ actions: [SA(), SA()] }], // ошибки бюджета — форма проверена раньше (D-149)
      [{ actions: [{ id: "ready", item: "lasgun" }] }],
      [{ actions: [{ id: "reload", instance: "lascannonA", continue: true }], extended: { id: "reload", instance: "lascannonA", subtypes: ["misc"], halfActionsLeft: 2 } }],
      [{ actions: [{ id: "standUp" }], compulsion: { row: 4, inCover: true, prone: false } }],
      [{ actions: [SA()], surprisedThisRound: true, grants: [{ kind: "surpriseExempt", source: "lightningReflexes" }] }],
      [{ actions: [SA()], actionCaps: [{ source: "pinned", cap: "oneHalf" }], abandonExtended: false }],
    ],
    optional: { ...ex(FB0_1, ["0.grants", "0.grants.0.source",   "0.actionCaps",
       "0.abandonExtended", "0.compulsion", "0.compulsion.inCover", "0.compulsion.prone",
      "0.actions.0.mode",  "0.actions.0.item",  
      "0.surprisedThisRound", "0.grants", "0.grants.0.source"]) },
    nullable: { ...ex(FB0_0, [  "0.compulsion"]) }, // sustain/extended/compulsion null — отсутствие (JSDoc/п. 6, п. 12)
  });
});

test("контракт: effectiveSurprised / canActOutOfTurn", () => {
    const FB1_0 = "JSDoc actions.mjs:effectiveSurprised";
  fuzzContract(effectiveSurprised, {
    name: "effectiveSurprised",
    calls: [
      [two, "melee"], // «Два бойца»: ближняя атака не внезапна
      [two, "ranged"], // дальняя — внезапна
      [{ surprisedThisRound: true }], // вызов без attackMode (п. 3, ревью 9)
      [{ surprisedThisRound: true, grants: [{ kind: "surpriseExempt" }] }, "melee"], // грант без scope снимает
      [{}, "melee"],
    ],
    optional: { ...ex(FB1_0, ["0.grants", "0.grants.0.source", "0.grants.0.scope", "0.surprisedThisRound"]) },
  });
    const FB2_0 = "JSDoc actions.mjs:canActOutOfTurn";
  fuzzContract(canActOutOfTurn, {
    name: "canActOutOfTurn",
    calls: [
      [{}],
      [{ actionCaps: [{ source: "pinned", cap: "oneHalf" }] }],
      [{ actionCaps: [{ source: "guardian", cap: "all", only: ["attack"] }] }], // CAPPED
    ],
    optional: { ...ex(FB2_0, ["0.actionCaps", "0.actionCaps.0.only"]) },
  });
});

test("контракт: canReact / spendReaction / reactionRoundStart / reactionOwnTurnStart", () => {
    const FB3_0 = "JSDoc actions.mjs:canReact — attackId при заданном (canReact кейс 28 допускает отсутствие)";
  fuzzContract(canReact, {
    name: "canReact",
    calls: [
      [{}, ev("A")], // обычное право свободно
      [st56, { kind: "furiousAssault", attackId: "A" }], // «Неистовый натиск»
      [{ surprisedThisRound: true, grants: [servo] }, { kind: "servoArmAttack" }], // SURPRISED — форма проверена (D-149)
      [{ isComrade: true }, ev("B")], // NO_REACTION — форма состояния и реакции проверена раньше
      [two, ev("A", { attackMode: "melee" })],
      [{ reactionBans: [{ source: "mobileMount" }] }, ev("C")], // REACTION_BANNED
    ],
    optional: { ...ex(FB3_0, ["0.isComrade", "0.ownTurn", "0.surprisedThisRound", "0.allOut", "0.grants", "0.grants.0.source", "0.grants.0.scope", "0.grants.0.subtypes", "0.reactionBans", "0.lastAttack", "0.lastAttack.attackId", "0.lastAttack.id", "0.lastAttack.success", "0.actionsSinceAttack", "1.skill", "1.attackId", ]) }, // attackId при заданном (canReact кейс 28 допускает отсутствие)
  });
    const FB4_0 = "JSDoc actions.mjs:spendReaction";
  fuzzContract(spendReaction, {
    name: "spendReaction",
    calls: [
      [{}, ev("A")],
      [{ defensiveStance: true }, ev("A")], // стойка: право не тратится
      [st56, { kind: "furiousAssault", attackId: "A" }],
      [two, ev("A", { attackMode: "melee" })],
    ],
    optional: { ...ex(FB4_0, ["0.ownTurn", "0.surprisedThisRound", "0.defensiveStance", "0.allOut", "0.grants.0.source", "0.grants.0.scope", "0.actionsSinceAttack", "1.skill", ]) },
  });
    const FB5_0 = "JSDoc actions.mjs:reactionRoundStart";
  fuzzContract(reactionRoundStart, {
    name: "reactionRoundStart",
    calls: [
      [{}],
      [{ normalUsed: true, usedExtra: ["stepAside"], reactionBans: [{ source: "mobileMount", until: "round" }] }], // до начала раунда
      [{ grants: [{ kind: "extraEvasion", until: "round", source: "stepAside" }] }], // право until: 'round' возвращается
    ],
    optional: { ...ex(FB5_0, ["0.normalUsed", "0.grants", "0.grants.0.source", "0.grants.0.until", "0.reactionBans", "0.reactionBans.0.until", "0.usedExtra"]) },
  });
    const FB6_0 = "JSDoc actions.mjs:reactionOwnTurnStart";
  fuzzContract(reactionOwnTurnStart, {
    name: "reactionOwnTurnStart",
    calls: [
      [{}],
      [{ grants: [{ kind: "extraEvasion", until: "nextTurn", source: "stepAside" }] }], // nextTurn сгорает в начале хода
    ],
    optional: { ...ex(FB6_0, ["0.grants", "0.grants.0.source", "0.grants.0.until"]) },
  });
});

test("контракт: attackTestModifiers / aimAfter", () => {
    const FB7_0 = "JSDoc actions.mjs:attackTestModifiers — aim null — прицела нет (п. 4.1)";
  const FB7_1 = "JSDoc actions.mjs:attackTestModifiers";
  fuzzContract(attackTestModifiers, {
    name: "attackTestModifiers",
    calls: [
      [{ id: "standardAttack", mode: "ranged", aim: 10 }],
      [{ id: "charge" }],
      [{ id: "standardAttack", mode: "melee", guardedThisTurn: true, target: { running: true } }],
      [{ id: "semiAuto", overwatchAction: "semiAuto", heavy: true, braced: false, grants: [{ kind: "heavyBurstUnbraced", source: "bulgingBiceps" }] }],
      [{ id: "furiousAssault", originalModifiers: [{ source: "action", value: 30 }] }],
      [{ id: "standardAttack", mode: "melee", attackerSurprised: false, target: { surprised: true, defensiveStance: true } }],
    ],
    optional: { ...ex(FB7_1, [ "0.aim", "0.overwatchAction", "0.guardedThisTurn",  "0.heavy",
      "0.braced", "0.attackerSurprised", "0.grants", "0.grants.0.source", 
      "0.target", "0.target.running", "0.target.defensiveStance", "0.target.surprised"]) },
    nullable: { ...ex(FB7_0, ["0.aim"]) }, // aim null — прицела нет (п. 4.1)
  });
    const FB8_0 = "JSDoc actions.mjs:aimAfter — aim null — прицела нет (п. 4.2)";
  const FB8_1 = "JSDoc actions.mjs:aimAfter";
  fuzzContract(aimAfter, {
    name: "aimAfter",
    calls: [
      [{ aim: 20 }, { kind: "action", id: "allOut", attack: true }], // прицел без бонуса расходуется
      [{ aim: null }, { kind: "aim", value: 10 }],
      [{ aim: 10 }, { kind: "reaction", skill: "dodge" }, { lockOn: true }], // «Зафиксировать цель»
      [{ aim: 10, overwatch: true }, { kind: "overwatchFire", pair: false }],
      [{}, { kind: "action", id: "move" }],
    ],
    optional: { ...ex(FB8_1, ["0.aim",  "1.attack",  "1.pair", "1.skill",  "2.lockOn"]) },
    nullable: { ...ex(FB8_0, ["0.aim"]) }, // aim null — прицела нет (п. 4.2)
  });
});

test("контракт: canUseAction / actionHits / catalogSubtypes / useDelayedAction", () => {
  const stubber = { rof: { single: 0, semi: 0, full: 8 }, heavy: true, braced: false };
  const m34 = { rof: { single: 1, semi: 3, full: 0 }, heavy: true, braced: false };
    const FB9_0 = "JSDoc actions.mjs:canUseAction — null — режима нет (данные arsenal)";
  const FB9_1 = "JSDoc actions.mjs:canUseAction";
  fuzzContract(canUseAction, {
    name: "canUseAction",
    calls: [
      ["semiAuto", { weapon: { rof: { single: 1, semi: 3, full: 0 } } }],
      ["semiAuto", { weapon: { rof: { single: 1, semi: 0, full: 0 } } }], // REQUIREMENT — форма проверена (D-149)
      ["fullAuto", { weapon: stubber }], // тяжёлый без упора
      ["fullAuto", { weapon: stubber, grants: [{ kind: "heavyBurstUnbraced", source: "bulgingBiceps" }] }],
      ["charge", { weapon: { melee: true }, distance: 8, chargeMax: 12 }],
      ["overwatch", { weapon: m34, overwatchAction: "semiAuto" }],
      ["suppressingFire", { weapon: { rof: { single: 1, semi: 0, full: 10 } } }],
      ["lightning", { weapon: { melee: true, unbalanced: true }, talents: ["lightningAttack"] }],
    ],
    optional: { ...ex(FB9_1, ["1.weapon", "1.weapon.melee", "1.weapon.heavy", "1.weapon.braced", "1.weapon.unbalanced", 
      "1.weapon.rof", "1.weapon.rof.single", "1.weapon.rof.semi", "1.weapon.rof.full", // значение режима: int | boolean | null (данные arsenal/UI)
      "1.grants", "1.grants.0.source",
            "1.talents"]) },
    nullable: { ...ex(FB9_0, ["1.weapon.rof.single", "1.weapon.rof.semi", "1.weapon.rof.full"]) }, // null — режима нет (данные arsenal)
  });
    const FB10_0 = "JSDoc actions.mjs:actionHits — dos — форма при заданном (провал без dos — тест 23 карточки)";
  fuzzContract(actionHits, {
    name: "actionHits",
    calls: [
      ["suppressingFire", { mode: "ranged", rof: 3, success: true, dos: 3, hitMultiplier: 1 }],
      ["swift", { mode: "melee", wsBonus: 4, success: true, dos: 2, hitMultiplier: 1 }],
      ["lightning", { mode: "melee", wsBonus: 3, success: true, dos: 2, hitMultiplier: 2 }],
      ["suppressingFire", { mode: "ranged", rof: 3, success: false, hitMultiplier: 1 }], // осечка → 0
      ["standardAttack", { mode: "melee", wsBonus: 4, success: true, dos: 1, hitMultiplier: 2, whirlwind: true }],
    ],
    optional: { ...ex(FB10_0, ["1.whirlwind"]) }, // dos — форма при заданном (провал без dos — тест 23 карточки)
  });
    const FB11_0 = "JSDoc actions.mjs:catalogSubtypes";
  fuzzContract(catalogSubtypes, {
    name: "catalogSubtypes",
    calls: [
      ["evasion", { skill: "dodge" }],
      ["evasion", { skill: "parry" }],
      ["standardAttack", {}],
      ["useSkill", { concentration: true }],
    ],
    optional: { ...ex(FB11_0, [  "1.concentration"]) },
    
  });
    const FB12_0 = "JSDoc actions.mjs:useDelayedAction";
  fuzzContract(useDelayedAction, {
    name: "useDelayedAction",
    calls: [
      [{ delayedHalf: true, turnActions: [{ id: "delay" }], action: { id: "aim", type: "half" } }],
      [{ delayedHalf: false, turnActions: [], action: { id: "aim" } }], // нет отложенного права — форма проверена (D-149)
      [{ delayedHalf: true, turnActions: [{ id: "delay" }], action: SA(), actionCaps: [{ source: "guardian", cap: "all" }] }], // CAPPED
    ],
    optional: { ...ex(FB12_0, [  "0.actionCaps",  "0.action.mode"]) },
  });
});
