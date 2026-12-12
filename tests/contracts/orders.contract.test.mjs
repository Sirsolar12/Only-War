/**
 * Контракты экспортов orders.mjs (B-064, D-148, C-075): приказы товарищам, гранты, задачи,
 * состояния (OW-COMBAT-ORDERS). Списки nullable/union/optional — по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  hasFourStages, giveOrder, repositionOutOfTurn, applicableOrders, fireOrderCount,
  takeCoverNow, endCoverByMove, ratlingHiding, comradeFear, comradeResolveRound,
  comradeTask, canRun, healWound,
} from "../../system/module/data/orders.mjs";

const comrade = (extra = {}) => ({ id: "c1", type: "common", temporary: false, state: "healthy", ...extra });

test("контракт: hasFourStages", () => {
  fuzzContract(hasFourStages, {
    name: "hasFourStages",
    calls: [[{ type: "ogryn" }], [{ type: "servitor", praetorian: true }], [{ fourStages: "zealot" }], [{}]],
    optional: ["0.type", "0.praetorian", "0.fourStages"], // delete → «признака нет» (легитимно)
  });
});

test("контракт: giveOrder", () => {
  fuzzContract(giveOrder, {
    name: "giveOrder",
    calls: [
      // «Огонь!» — грант fireOrder
      [{ order: { id: "fire", kind: "common" }, comrade: comrade({ turn: { actions: [] } }), contact: { distance: 2 }, canDeliver: true, round: 1, turnIndex: 0 }],
      // «В укрытия!» — coverReachable, round обязательны
      [{ order: { id: "takeCover", kind: "common" }, comrade: comrade({ turn: { actions: [] } }), contact: { distance: 2 }, canDeliver: true, coverReachable: true, round: 2 }],
      // «В бой!» — opponent обязателен
      [{ order: { id: "intoTheFray", kind: "common" }, comrade: comrade({ turn: { actions: [] } }), contact: { distance: 1 }, canDeliver: true, opponent: "e1" }],
      // общий приказ — контакт не проверяется (D-148)
      [{ order: { id: "cleanup", kind: "general" }, comrade: comrade(), canDeliver: true }],
    ],
    optional: ["0.comrade.turn", // delete → «хода нет» (по умолчанию пустой); вложенные мутации внутри turn не предъявляются
      "0.turnIndex", "0.round", // необязательные (JSDoc «?»); обязательность round — только takeCover/task
      "0.coverReachable"], // delete → укрытие недостижимо → NO_COVER (легитимно)
  });
});

test("контракт: repositionOutOfTurn", () => {
  fuzzContract(repositionOutOfTurn, {
    name: "repositionOutOfTurn",
    calls: [
      [{ actionCaps: [] }],
      [{ actionCaps: [{ source: "surprised", cap: "all" }] }], // CAPPED
      [{ actionCaps: [{ source: "wait", cap: "oneHalf", only: ["attack"] }] }],
    ],
    optional: ["0.actionCaps", "0.actionCaps.0.only"], // delete → «лимитов нет»
  });
});

test("контракт: applicableOrders", () => {
  fuzzContract(applicableOrders, {
    name: "applicableOrders",
    calls: [
      [{ grants: [{ kind: "fireOrder", executor: "c1", afterIndex: 0, bonus: 5 }], contacts: { c1: { distance: 2 } }, testKind: "ranged", testIndex: 0 }],
      [{ grants: [{ kind: "outnumberFloor", opponent: "e1", executor: "c1", source: "intoTheFray", meleeBonus: 0 }],
        contacts: { c1: { distance: 2 } }, testKind: "melee", testIndex: 0, opponent: "e1" }],
      [{ grants: [], contacts: {}, testKind: "ranged", testIndex: 0, tracer: true }], // трассер без огня (R4)
    ],
    optional: ["0.testIndex", "0.tracer", "0.contacts.c1", // delete → «не задано»/«исполнитель вне контакта»
      "0.testKind", "0.opponent"], // delete → «вид теста/противник не задан»
  });
});

test("контракт: fireOrderCount", () => {
  fuzzContract(fireOrderCount, {
    name: "fireOrderCount",
    calls: [
      [[{ kind: "fireOrder" }]],
      [[{ kind: "fireOrder" }, { kind: "outnumberFloor" }]],
      [[{ kind: "outnumberFloor" }]],
    ],
    // читается только kind (Q-268 R5): элементы — записи со строковым kind
  });
});

test("контракт: takeCoverNow / endCoverByMove", () => {
  fuzzContract(takeCoverNow, {
    name: "takeCoverNow",
    calls: [
      [{ takeCover: false, takeCoverFrom: 3 }, 2],
      [{ takeCover: true }, 2], // уже действует
      [{ inCover: true }, 2], // в укрытии
    ],
    optional: ["0.takeCover", "0.takeCoverFrom", "0.inCover"], // delete → «признака нет»
  });
  fuzzContract(endCoverByMove, {
    name: "endCoverByMove",
    calls: [
      [{ inCover: true, takeCover: false, takeCoverFrom: 5 }],
      [{ hiding: "scene" }], // [Ц23] перемещением не снимается
      [{ inCover: true, takeCover: true, takeCoverFrom: 4 }],
    ],
    optional: ["0.takeCover", "0.takeCoverFrom", "0.inCover", "0.hiding", // delete → «признака нет»
      "0.hiding"], // hiding — необязателен: 'scene' или поле отсутствует
    nullable: ["0.hiding"], // hiding — null недопустим? нет: hiding не null-поле — delete exempt выше
  });
});

test("контракт: ratlingHiding", () => {
  fuzzContract(ratlingHiding, {
    name: "ratlingHiding",
    calls: [
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 55, commandValue: 40, round: 2 }],
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 45, commandValue: 40, round: 2 }], // тест пройден
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 45, commandValue: 40, round: 2 }], // тест пройден
    ],
    optional: ["0.comrade.playingDead"], // delete → «притворства нет» (не читается в этой ветке)
  });
  // не-ратлинг/здоровый — ранний возврат до теста: commandRoll/commandValue не читаются (union)
  fuzzContract(ratlingHiding, {
    name: "ratlingHiding-earlyReturn",
    calls: [
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "healthy" }, commandRoll: 55, commandValue: 40, round: 2 }],
      [{ comrade: { id: "r", type: "common", temporary: false, state: "wounded" }, commandRoll: 55, commandValue: 40, round: 2 }],
    ],
    optional: ["0.comrade.playingDead", "0.round"],
    nullable: ["0.round"],
    union: ["0.commandRoll", "0.commandValue", "0.round"], // не читаются в этой ветке
  });
});

test("контракт: comradeFear / comradeResolveRound", () => {
  fuzzContract(comradeFear, {
    name: "comradeFear",
    calls: [[{ pcPassed: true }], [{ pcPassed: false }], [{ pcPassed: false, fearImmune: true }]],
    optional: ["0.fearImmune"], // delete → «не невосприимчив» (легитимно)
  });
  fuzzContract(comradeResolveRound, {
    name: "comradeResolveRound",
    calls: [[{ insanity: 3, corruption: 2 }], [{ insanity: 10, corruption: 0 }], [{ insanity: 0, corruption: 10 }]],
    // insanity/corruption обязательны (JSDoc без «?») — delete предъявляется
  });
});

test("контракт: comradeTask / canRun / healWound", () => {
  fuzzContract(comradeTask, {
    name: "comradeTask",
    calls: [
      [{ rounds: 2 }],
      [{ rounds: 5, helpers: 2 }],
      [{ rounds: 3, testMod: 10 }],
      [{ rounds: 3, testMod: -10 }], // TASK_TOO_HARD
    ],
    optional: ["0.helpers", "0.testMod"], // delete → умолчание
  });
  fuzzContract(canRun, {
    name: "canRun",
    calls: [
      [{ state: "healthy" }],
      [{ state: "wounded" }],
      [{ state: "wounded", runDespiteWounds: "scene" }],
      [{ type: "ogryn", state: "heavilyWounded" }], // тяжело раненый огрин — не бежит
    ],
    optional: ["0.runDespiteWounds"], // delete → гранта нет
  });
  fuzzContract(healWound, {
    name: "healWound",
    calls: [
      [{ dos: 0 }],
      [{ dos: 2, healDays: 5 }],
      [{ dos: 2, treated: true }], // ALREADY_TREATED
    ],
    optional: ["0.treated", "0.healDays"], // необязательные (JSDoc «?»)
  });
});
