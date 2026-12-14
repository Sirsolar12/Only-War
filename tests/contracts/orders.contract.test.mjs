/**
 * Контракты экспортов orders.mjs (B-064, D-148, C-075): приказы товарищам, гранты, задачи,
 * состояния (OW-COMBAT-ORDERS). Списки nullable/union/optional — по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  hasFourStages, giveOrder, repositionOutOfTurn, applicableOrders, fireOrderCount,
  takeCoverNow, endCoverByMove, ratlingHiding, comradeFear, comradeResolveRound,
  comradeTask, canRun, healWound,
} from "../../system/module/data/orders.mjs";

const comrade = (extra = {}) => ({ id: "c1", type: "common", temporary: false, state: "healthy", ...extra });

test("контракт: hasFourStages", () => {
    const FB0_0 = "JSDoc orders.mjs:hasFourStages — поля «?» модели товарища п. 0/1 — карточка";
  fuzzContract(hasFourStages, {
    name: "hasFourStages",
    calls: [[{ type: "ogryn" }], [{ type: "servitor", praetorian: true }], [{ fourStages: "zealot" }], [{}]],
    optional: { ...ex(FB0_0, ["0.type", "0.praetorian", "0.fourStages"]) }, // поля «?» модели товарища п. 0/1 — карточка
  });
});

test("контракт: giveOrder", () => {
    const FB1_0 = "JSDoc orders.mjs:giveOrder — coverReachable? — JSDoc п. 4";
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
    optional: { ...ex(FB1_0, ["0.comrade.turn", // comrade.turn? — JSDoc модели товарища (умолчание — пустой ход, п. 1.4)
      "0.turnIndex", "0.round", // turnIndex=0, round?, coverReachable? — JSDoc; заданные формы проверяются до семантики (D-149)
      "0.coverReachable"]) }, // coverReachable? — JSDoc п. 4
  });
});

test("контракт: repositionOutOfTurn", () => {
    const FB2_0 = "JSDoc orders.mjs:repositionOutOfTurn — actionCaps?, only? — JSDoc п. 7 (D-132 «в»)";
  fuzzContract(repositionOutOfTurn, {
    name: "repositionOutOfTurn",
    calls: [
      [{ actionCaps: [] }],
      [{ actionCaps: [{ source: "surprised", cap: "all" }] }], // CAPPED
      [{ actionCaps: [{ source: "wait", cap: "oneHalf", only: ["attack"] }] }],
    ],
    optional: { ...ex(FB2_0, ["0.actionCaps", "0.actionCaps.0.only"]) }, // actionCaps?, only? — JSDoc п. 7 (D-132 «в»)
  });
});

test("контракт: applicableOrders", () => {
    const FB3_0 = "JSDoc orders.mjs:applicableOrders — contacts — словарь по товарищам (JSDoc): без записи исполнитель вне контакта";
  fuzzContract(applicableOrders, {
    name: "applicableOrders",
    calls: [
      [{ grants: [{ kind: "fireOrder", executor: "c1", afterIndex: 0, bonus: 5 }], contacts: { c1: { distance: 2 } }, testKind: "ranged", testIndex: 0 }],
      [{ grants: [{ kind: "outnumberFloor", opponent: "e1", executor: "c1", source: "intoTheFray", meleeBonus: 0 }],
        contacts: { c1: { distance: 2 } }, testKind: "melee", testIndex: 0, opponent: "e1" }],
      [{ grants: [], contacts: {}, testKind: "ranged", testIndex: 0, tracer: true }], // трассер без огня (R4)
    ],
    optional: { ...ex(FB3_0, ["0.testIndex", "0.tracer", "0.testKind", "0.opponent", // testKind?, testIndex?, opponent?, tracer? — JSDoc п. 0
      "0.contacts.c1"]) }, // contacts — словарь по товарищам (JSDoc): без записи исполнитель вне контакта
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
    const FB5_0 = "JSDoc orders.mjs:takeCoverNow — inCover?, takeCover?, takeCoverFrom? — JSDoc";
  fuzzContract(takeCoverNow, {
    name: "takeCoverNow",
    calls: [
      [{ takeCover: false, takeCoverFrom: 3 }, 2],
      [{ takeCover: true }, 2], // уже действует
      [{ inCover: true }, 2], // в укрытии
    ],
    optional: { ...ex(FB5_0, ["0.takeCover", "0.takeCoverFrom", "0.inCover"]) }, // inCover?, takeCover?, takeCoverFrom? — JSDoc
  });
    const FB6_0 = "JSDoc orders.mjs:endCoverByMove — JSDoc «?»; hiding — 'scene' или отсутствует (D-149: null — RangeError)";
  fuzzContract(endCoverByMove, {
    name: "endCoverByMove",
    calls: [
      [{ inCover: true, takeCover: false, takeCoverFrom: 5 }],
      [{ hiding: "scene" }], // [Ц23] перемещением не снимается
      [{ inCover: true, takeCover: true, takeCoverFrom: 4 }],
    ],
    optional: { ...ex(FB6_0, ["0.takeCover", "0.takeCoverFrom", "0.inCover", "0.hiding"]) }, // JSDoc «?»; hiding — 'scene' или отсутствует (D-149: null — RangeError)
  });
});

test("контракт: ratlingHiding", () => {
  // D-149: форма commandRoll/commandValue/round проверяется до раннего возврата не-ратлинга —
  // ранний возврат только по факту состояния, неверная форма входа не «тихо» проходит
  fuzzContract(ratlingHiding, {
    name: "ratlingHiding",
    calls: [
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 55, commandValue: 40, round: 2 }],
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "wounded" }, commandRoll: 45, commandValue: 40, round: 2 }], // тест пройден
      [{ comrade: { id: "r", type: "ratling", temporary: false, state: "healthy" }, commandRoll: 55, commandValue: 40, round: 2 }], // ранний возврат после формы
      [{ comrade: { id: "r", type: "common", temporary: false, state: "wounded" }, commandRoll: 55, commandValue: 40, round: 2 }], // ранний возврат после формы
    ],
     // playingDead? — модель п. 0 (форма comrade проверяется до возвратов)
  });
});

test("контракт: comradeFear / comradeResolveRound", () => {
    const FB8_0 = "JSDoc orders.mjs:comradeFear — fearImmune=false — JSDoc [Ц6]";
  fuzzContract(comradeFear, {
    name: "comradeFear",
    calls: [[{ pcPassed: true }], [{ pcPassed: false }], [{ pcPassed: false, fearImmune: true }]],
    optional: { ...ex(FB8_0, ["0.fearImmune"]) }, // fearImmune=false — JSDoc [Ц6]
  });
  fuzzContract(comradeResolveRound, {
    name: "comradeResolveRound",
    calls: [[{ insanity: 3, corruption: 2 }], [{ insanity: 10, corruption: 0 }], [{ insanity: 0, corruption: 10 }]],
    // insanity/corruption обязательны (JSDoc без «?») — delete предъявляется
  });
});

test("контракт: comradeTask / canRun / healWound", () => {
    const FB10_0 = "JSDoc orders.mjs:comradeTask — helpers=0, testMod? («отсутствие — теста нет») — JSDoc п. 6";
  fuzzContract(comradeTask, {
    name: "comradeTask",
    calls: [
      [{ rounds: 2 }],
      [{ rounds: 5, helpers: 2 }],
      [{ rounds: 3, testMod: 10 }],
      [{ rounds: 3, testMod: -10 }], // TASK_TOO_HARD
    ],
    optional: { ...ex(FB10_0, ["0.helpers", "0.testMod"]) }, // helpers=0, testMod? («отсутствие — теста нет») — JSDoc п. 6
  });
    const FB11_0 = "JSDoc orders.mjs:canRun — runDespiteWounds? — JSDoc модели товарища";
  fuzzContract(canRun, {
    name: "canRun",
    calls: [
      [{ state: "healthy" }],
      [{ state: "wounded" }],
      [{ state: "wounded", runDespiteWounds: "scene" }],
      [{ type: "ogryn", state: "heavilyWounded" }], // тяжело раненый огрин — не бежит
    ],
    optional: { ...ex(FB11_0, ["0.runDespiteWounds"]) }, // runDespiteWounds? — JSDoc модели товарища
  });
    const FB12_0 = "JSDoc orders.mjs:healWound — treated=false, healDays=7 — JSDoc п. 7";
  fuzzContract(healWound, {
    name: "healWound",
    calls: [
      [{ dos: 0 }],
      [{ dos: 2, healDays: 5 }],
      [{ dos: 2, treated: true }], // ALREADY_TREATED
    ],
    optional: { ...ex(FB12_0, ["0.treated", "0.healDays"]) }, // treated=false, healDays=7 — JSDoc п. 7
  });
});
