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
const grantOptional = (g) => ({
  [`${g}.source`]: "JSDoc/карточка (D-148/D-150): необязательное поле гранта/состояния",
  [`${g}.scope`]: "JSDoc/карточка (D-148/D-150): необязательное поле гранта/состояния",
  [`${g}.until`]: "JSDoc/карточка (D-148/D-150): необязательное поле гранта/состояния",
  [`${g}.type`]: "JSDoc/карточка (D-148/D-150): необязательное поле гранта/состояния",
  [`${g}.id`]: "JSDoc/карточка (D-148/D-150): необязательное поле гранта/состояния",
  [`${g}.subtypes`]: "JSDoc/карточка (D-148/D-150): необязательное поле гранта/состояния",
});
const stateOptional = (s) => ({
  [`${s}.isComrade`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.ownTurn`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.ownTurnDone`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.surprisedThisRound`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.defensiveStance`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.allOut`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.normalUsed`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.grants`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  ...grantOptional(`${s}.grants.0`),
  [`${s}.reactionBans`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.reactionBans.0.until`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.usedExtra`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.evadedAttacks`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.evadedAttacks.0`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.lastAttack`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.lastAttack.attackId`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.lastAttack.id`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.lastAttack.success`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.lastAttack.mode`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
  [`${s}.actionsSinceAttack`]: "JSDoc/карточка (D-148/D-150): необязательное поле состояния/гранта",
});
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
    optional: {
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      ...grantOptional("0.grants.0"),
      "0.extended": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.sustain": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps.0.only": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.abandonExtended": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.compulsion": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.compulsion.inCover": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.compulsion.prone": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.mode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.item": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.instance": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actions.0.continue": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      ...stateOptional("0"),
    },
    nullable: {
      "0.sustain": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.extended": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.compulsion": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // sustain/extended/compulsion null — отсутствие (JSDoc/п. 6, п. 12)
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
    optional: {
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      ...grantOptional("0.grants.0"),
      "0.surprisedThisRound": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(canActOutOfTurn, {
    name: "canActOutOfTurn",
    calls: [
      [{}],
      [{ actionCaps: [{ source: "pinned", cap: "oneHalf" }] }],
      [{ actionCaps: [{ source: "guardian", cap: "all", only: ["attack"] }] }], // CAPPED
    ],
    optional: {
      "0.actionCaps": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps.0.only": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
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
    optional: {
      ...stateOptional("0"),
      "1.skill": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attackId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attackMode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.free": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // attackId при заданном (canReact кейс 28 допускает отсутствие)
  });
  fuzzContract(spendReaction, {
    name: "spendReaction",
    calls: [
      [{}, ev("A")],
      [{ defensiveStance: true }, ev("A")], // стойка: право не тратится
      [st56, { kind: "furiousAssault", attackId: "A" }],
      [two, ev("A", { attackMode: "melee" })],
    ],
    optional: {
      ...stateOptional("0"),
      "1.skill": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attackMode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.free": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(reactionRoundStart, {
    name: "reactionRoundStart",
    calls: [
      [{}],
      [{ normalUsed: true, usedExtra: ["stepAside"], reactionBans: [{ source: "mobileMount", until: "round" }] }], // до начала раунда
      [{ grants: [{ kind: "extraEvasion", until: "round", source: "stepAside" }] }], // право until: 'round' возвращается
    ],
    optional: {
      ...stateOptional("0"),
    },
  });
  fuzzContract(reactionOwnTurnStart, {
    name: "reactionOwnTurnStart",
    calls: [
      [{}],
      [{ grants: [{ kind: "extraEvasion", until: "nextTurn", source: "stepAside" }] }], // nextTurn сгорает в начале хода
    ],
    optional: {
      ...stateOptional("0"),
    },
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
    optional: {
      "0.mode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.aim": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.overwatchAction": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.guardedThisTurn": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.aimBonusSuppressed": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.heavy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.braced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attackerSurprised": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      ...grantOptional("0.grants.0"),
      "0.originalModifiers": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.target": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.target.running": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.target.defensiveStance": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.target.surprised": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grantTestMod": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.aim": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // aim null — прицела нет (п. 4.1)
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
    optional: {
      "0.aim": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.overwatch": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attack": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.free": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.pair": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.skill": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2.lockOn": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2.aimBonusSuppressed": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.aim": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // aim null — прицела нет (п. 4.2)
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
    optional: {
      "1.weapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.melee": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.heavy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.braced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.unbalanced": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.unwieldy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.rof": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.rof.single": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.rof.semi": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.weapon.rof.full": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    // значение режима: int | boolean | null (данные arsenal/UI)
      "1.grants": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      ...grantOptional("1.grants.0"),
      "1.unarmed": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.pairWeapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.pairWeapon.melee": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.overwatchAction": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.distance": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.chargeMax": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.talents": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "1.weapon.rof.single": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "1.weapon.rof.semi": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "1.weapon.rof.full": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // null — режима нет (данные arsenal)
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
    optional: {
      "1.whirlwind": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.dos": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // dos — форма при заданном (провал без dos — тест 23 карточки)
  });
  fuzzContract(catalogSubtypes, {
    name: "catalogSubtypes",
    calls: [
      ["evasion", { skill: "dodge" }],
      ["evasion", { skill: "parry" }],
      ["standardAttack", {}],
      ["useSkill", { concentration: true }],
    ],
    optional: {
      "1.subtypes": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.mode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.concentration": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(useDelayedAction, {
    name: "useDelayedAction",
    calls: [
      [{ delayedHalf: true, turnActions: [{ id: "delay" }], action: { id: "aim", type: "half" } }],
      [{ delayedHalf: false, turnActions: [], action: { id: "aim" } }], // нет отложенного права — форма проверена (D-149)
      [{ delayedHalf: true, turnActions: [{ id: "delay" }], action: SA(), actionCaps: [{ source: "guardian", cap: "all" }] }], // CAPPED
    ],
    optional: {
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      ...grantOptional("0.grants.0"),
      "0.actionCaps": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps.0.only": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.action.mode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.action.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});
