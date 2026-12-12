/**
 * Контракты экспортов actions.mjs (B-064, D-148, C-076): бюджет хода, реакции, прицел, требования
 * действий (OW-COMBAT-ACTIONS). Списки optional/nullable/union — по JSDoc и карточке (D-149: «не
 * читается в ветке» — не основание; форма всего входа до ранних возвратов — Q-266 R4, C-076).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  validateTurn, useDelayedAction, effectiveSurprised, canReact, spendReaction, reactionRoundStart,
  reactionOwnTurnStart, attackTestModifiers, aimAfter, canUseAction, actionHits, catalogSubtypes, canActOutOfTurn,
} from "../../system/module/data/actions.mjs";

const SA = (mode = "ranged", extra = {}) => ({ id: "standardAttack", mode, ...extra });
const H = (id, extra = {}) => ({ id, type: "half", ...extra });
const ev = (attackId, extra = {}) => ({ kind: "evasion", skill: "dodge", attackId, ...extra });
const grantOptional = (g) => [`${g}.source`, `${g}.scope`, `${g}.until`, `${g}.type`, `${g}.id`, `${g}.subtypes`];
const stateOptional = (s) => [
  `${s}.isComrade`, `${s}.ownTurn`, `${s}.ownTurnDone`, `${s}.surprisedThisRound`, `${s}.defensiveStance`,
  `${s}.allOut`, `${s}.normalUsed`, `${s}.grants`, ...grantOptional(`${s}.grants.0`),
  `${s}.reactionBans`, `${s}.reactionBans.0.until`,
  `${s}.usedExtra`, `${s}.evadedAttacks`, `${s}.evadedAttacks.0`,
  `${s}.lastAttack`, `${s}.lastAttack.attackId`, `${s}.lastAttack.id`, `${s}.lastAttack.success`, `${s}.lastAttack.mode`,
  `${s}.actionsSinceAttack`,
];
const st56 = { ownTurn: true, grants: [{ kind: "furiousAssault", source: "furiousAssault" }],
  lastAttack: { attackId: "A", id: "allOut", success: true }, actionsSinceAttack: 0, allOut: true };
const servo = { kind: "extraAction", id: "servoArmAttack", type: "reaction", subtypes: ["attack", "melee"], source: "servoArm" };
const two = { surprisedThisRound: true, grants: [{ kind: "surpriseExempt", scope: "meleeReactions", source: "twoAgainstTheOdds" }] };

test("контракт: validateTurn", () => {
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
    optional: ["0.grants", ...grantOptional("0.grants.0"), "0.extended", "0.sustain", "0.actionCaps",
      "0.actionCaps.0.only", "0.abandonExtended", "0.compulsion", "0.compulsion.inCover", "0.compulsion.prone",
      "0.actions.0.mode", "0.actions.0.type", "0.actions.0.item", "0.actions.0.instance", "0.actions.0.continue",
      ...stateOptional("0")],
    nullable: ["0.sustain", "0.extended", "0.compulsion"], // sustain/extended/compulsion null — отсутствие (JSDoc/п. 6, п. 12)
  });
});

test("контракт: effectiveSurprised / canActOutOfTurn", () => {
  fuzzContract(effectiveSurprised, {
    name: "effectiveSurprised",
    calls: [
      [two, "melee"], // «Два бойца»: ближняя атака не внезапна
      [two, "ranged"], // дальняя — внезапна
      [{ surprisedThisRound: true }], // вызов без attackMode (п. 3, ревью 9)
      [{ surprisedThisRound: true, grants: [{ kind: "surpriseExempt" }] }, "melee"], // грант без scope снимает
      [{}, "melee"],
    ],
    optional: ["0.grants", ...grantOptional("0.grants.0"), "0.surprisedThisRound", "1"],
  });
  fuzzContract(canActOutOfTurn, {
    name: "canActOutOfTurn",
    calls: [
      [{}],
      [{ actionCaps: [{ source: "pinned", cap: "oneHalf" }] }],
      [{ actionCaps: [{ source: "guardian", cap: "all", only: ["attack"] }] }], // CAPPED
    ],
    optional: ["0.actionCaps", "0.actionCaps.0.only"],
  });
});

test("контракт: canReact / spendReaction / reactionRoundStart / reactionOwnTurnStart", () => {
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
    optional: [...stateOptional("0"), "1.skill", "1.attackId", "1.attackMode", "1.free"], // attackId при заданном (canReact кейс 28 допускает отсутствие)
  });
  fuzzContract(spendReaction, {
    name: "spendReaction",
    calls: [
      [{}, ev("A")],
      [{ defensiveStance: true }, ev("A")], // стойка: право не тратится
      [st56, { kind: "furiousAssault", attackId: "A" }],
      [two, ev("A", { attackMode: "melee" })],
    ],
    optional: [...stateOptional("0"), "1.skill", "1.attackMode", "1.free"],
  });
  fuzzContract(reactionRoundStart, {
    name: "reactionRoundStart",
    calls: [
      [{}],
      [{ normalUsed: true, usedExtra: ["stepAside"], reactionBans: [{ source: "mobileMount", until: "round" }] }], // до начала раунда
      [{ grants: [{ kind: "extraEvasion", until: "round", source: "stepAside" }] }], // право until: 'round' возвращается
    ],
    optional: [...stateOptional("0")],
  });
  fuzzContract(reactionOwnTurnStart, {
    name: "reactionOwnTurnStart",
    calls: [
      [{}],
      [{ grants: [{ kind: "extraEvasion", until: "nextTurn", source: "stepAside" }] }], // nextTurn сгорает в начале хода
    ],
    optional: [...stateOptional("0")],
  });
});

test("контракт: attackTestModifiers / aimAfter", () => {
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
    optional: ["0.mode", "0.aim", "0.overwatchAction", "0.guardedThisTurn", "0.aimBonusSuppressed", "0.heavy",
      "0.braced", "0.attackerSurprised", "0.grants", ...grantOptional("0.grants.0"), "0.originalModifiers",
      "0.target", "0.target.running", "0.target.defensiveStance", "0.target.surprised", "0.grantTestMod"],
    nullable: ["0.aim"], // aim null — прицела нет (п. 4.1)
  });
  fuzzContract(aimAfter, {
    name: "aimAfter",
    calls: [
      [{ aim: 20 }, { kind: "action", id: "allOut", attack: true }], // прицел без бонуса расходуется
      [{ aim: null }, { kind: "aim", value: 10 }],
      [{ aim: 10 }, { kind: "reaction", skill: "dodge" }, { lockOn: true }], // «Зафиксировать цель»
      [{ aim: 10, overwatch: true }, { kind: "overwatchFire", pair: false }],
      [{}, { kind: "action", id: "move" }],
    ],
    optional: ["0.aim", "0.overwatch", "1.attack", "1.free", "1.pair", "1.skill", "2", "2.lockOn", "2.aimBonusSuppressed"],
    nullable: ["0.aim"], // aim null — прицела нет (п. 4.2)
  });
});

test("контракт: canUseAction / actionHits / catalogSubtypes / useDelayedAction", () => {
  const stubber = { rof: { single: 0, semi: 0, full: 8 }, heavy: true, braced: false };
  const m34 = { rof: { single: 1, semi: 3, full: 0 }, heavy: true, braced: false };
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
    optional: ["1.weapon", "1.weapon.melee", "1.weapon.heavy", "1.weapon.braced", "1.weapon.unbalanced", "1.weapon.unwieldy",
      "1.weapon.rof", "1.weapon.rof.single", "1.weapon.rof.semi", "1.weapon.rof.full", // значение режима: int | boolean | null (данные arsenal/UI)
      "1.grants", ...grantOptional("1.grants.0"),
      "1.unarmed", "1.pairWeapon", "1.pairWeapon.melee", "1.overwatchAction", "1.distance", "1.chargeMax", "1.talents"],
    nullable: ["1.weapon.rof.single", "1.weapon.rof.semi", "1.weapon.rof.full"], // null — режима нет (данные arsenal)
  });
  fuzzContract(actionHits, {
    name: "actionHits",
    calls: [
      ["suppressingFire", { mode: "ranged", rof: 3, success: true, dos: 3, hitMultiplier: 1 }],
      ["swift", { mode: "melee", wsBonus: 4, success: true, dos: 2, hitMultiplier: 1 }],
      ["lightning", { mode: "melee", wsBonus: 3, success: true, dos: 2, hitMultiplier: 2 }],
      ["suppressingFire", { mode: "ranged", rof: 3, success: false, hitMultiplier: 1 }], // осечка → 0
      ["standardAttack", { mode: "melee", wsBonus: 4, success: true, dos: 1, hitMultiplier: 2, whirlwind: true }],
    ],
    optional: ["1.whirlwind", "1.dos"], // dos — форма при заданном (провал без dos — тест 23 карточки)
  });
  fuzzContract(catalogSubtypes, {
    name: "catalogSubtypes",
    calls: [
      ["evasion", { skill: "dodge" }],
      ["evasion", { skill: "parry" }],
      ["standardAttack", {}],
      ["useSkill", { concentration: true }],
    ],
    optional: ["1.subtypes", "1.mode", "1.concentration"],
    nullable: [],
  });
  fuzzContract(useDelayedAction, {
    name: "useDelayedAction",
    calls: [
      [{ delayedHalf: true, turnActions: [{ id: "delay" }], action: { id: "aim", type: "half" } }],
      [{ delayedHalf: false, turnActions: [], action: { id: "aim" } }], // нет отложенного права — форма проверена (D-149)
      [{ delayedHalf: true, turnActions: [{ id: "delay" }], action: SA(), actionCaps: [{ source: "guardian", cap: "all" }] }], // CAPPED
    ],
    optional: ["0.grants", ...grantOptional("0.grants.0"), "0.actionCaps", "0.actionCaps.0.only", "0.action.mode", "0.action.type"],
  });
});
