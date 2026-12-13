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
    optional: {
      "0.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.praetorian": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.fourStages": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // поля «?» модели товарища п. 0/1 — карточка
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
    optional: {
      "0.comrade.turn": "JSDoc/карточка (D-148/D-150): comrade.turn? — JSDoc модели товарища (умолчание — пустой ход, п.1.4)",
      "0.turnIndex": "JSDoc/карточка (D-148/D-150): turnIndex? — индекс хода (по умолчанию 0, код orders.mjs)",
      "0.round": "D-150 R5: round условно обязателен для приказов с грантом (fire/takeCover) — в этом спеке все 4 вызова содержат поля, но delete round в general/intoTheFray-call может быть принят; оставляем optional как наблюдаемое (код допускает отсутствие round в не-грантовых ветках)",
      "0.coverReachable": "D-150 R5: coverReachable обязателен для takeCover, но в спеке смешаны ветки; в takeCover-вызове (инд.1) удаление даёт RangeError, в остальных — поле отсутствует — спек смешанный, см. per-call ниже",
    },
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
    optional: {
      "0.actionCaps": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps.0.only": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // actionCaps?, only? — JSDoc п. 7 (D-132 «в»)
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
    optional: {
      "0.testIndex": "JSDoc/карточка (D-148/D-150): testIndex? — индекс теста в текущем ходе (необязательное)",
      "0.tracer": "JSDoc/карточка (D-148/D-150): tracer? — трассирующий магазин (п.0)",
      "0.testKind": "JSDoc/карточка (D-148/D-150): testKind? — вид теста ranged/melee (необязательное)",
      "0.opponent": "JSDoc/карточка (D-148/D-150): opponent? — цель для outnumberFloor (необязательное)",
      "0.contacts.c1": "JSDoc/карточка (D-148/D-150): contacts — словарь по товарищам; отсутствие записи = исполнитель вне контакта",
    },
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
    optional: {
      "0.takeCover": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.takeCoverFrom": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.inCover": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // inCover?, takeCover?, takeCoverFrom? — JSDoc
  });
  fuzzContract(endCoverByMove, {
    name: "endCoverByMove",
    calls: [
      [{ inCover: true, takeCover: false, takeCoverFrom: 5 }],
      [{ hiding: "scene" }], // [Ц23] перемещением не снимается
      [{ inCover: true, takeCover: true, takeCoverFrom: 4 }],
    ],
    optional: {
      "0.takeCover": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.takeCoverFrom": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.inCover": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.hiding": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // JSDoc «?»; hiding — 'scene' или отсутствует (D-149: null — RangeError)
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
    optional: {
      "0.comrade.playingDead": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // playingDead? — модель п. 0 (форма comrade проверяется до возвратов)
  });
});

test("контракт: comradeFear / comradeResolveRound", () => {
  fuzzContract(comradeFear, {
    name: "comradeFear",
    calls: [[{ pcPassed: true }], [{ pcPassed: false }], [{ pcPassed: false, fearImmune: true }]],
    optional: {
      "0.fearImmune": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // fearImmune=false — JSDoc [Ц6]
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
    optional: {
      "0.helpers": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.testMod": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // helpers=0, testMod? («отсутствие — теста нет») — JSDoc п. 6
  });
  fuzzContract(canRun, {
    name: "canRun",
    calls: [
      [{ state: "healthy" }],
      [{ state: "wounded" }],
      [{ state: "wounded", runDespiteWounds: "scene" }],
      [{ type: "ogryn", state: "heavilyWounded" }], // тяжело раненый огрин — не бежит
    ],
    optional: {
      "0.runDespiteWounds": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // runDespiteWounds? — JSDoc модели товарища
  });
  fuzzContract(healWound, {
    name: "healWound",
    calls: [
      [{ dos: 0 }],
      [{ dos: 2, healDays: 5 }],
      [{ dos: 2, treated: true }], // ALREADY_TREATED
    ],
    optional: {
      "0.treated": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.healDays": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // treated=false, healDays=7 — JSDoc п. 7
  });
});
