/**
 * Контракты экспортов special-comrades.mjs (B-064, D-148/D-150, C-075/C-082): hit-ы товарища,
 * медикаэ, «Гладиус Ультра», перехват (OW-COMBAT-SPECIAL-COMRADES).
 * Исключения — раздельно по виду мутации, каждое с основанием (D-150).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  woundTerm, comradeHit, healMedicae, healTick, newBattle, clypeusWS,
  attackOrderCheck, directiveCheck, gladiusUltra, interdiction, interdictionTrigger, interdictionExpire,
} from "../../system/module/data/special-comrades.mjs";

const K = (extra = {}) => ({ id: "K", type: "servitor", servitorKind: "clypeus", temporary: false, state: "healthy", ...extra });
const WOUNDED4 = { id: "w", type: "ogryn", temporary: false, state: "heavilyWounded", heal: { days: 3, wounds: 1, tests: 0 } };

const COMRADE_OPT = {
  "0.praetorian": "JSDoc/п. 0: praetorian?: boolean",
  "0.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean (защитное поле Клипея)",
  "0.takeCover": "JSDoc/п. 0: takeCover?: boolean (в укрытие)",
  "0.servitorKind": "JSDoc/п. 0: servitorKind? (для сервиторов)",
  "0.interdiction": "JSDoc/п. 0: interdiction? — запись { spent } (директива Перехват)",
  "0.hiding": "JSDoc/п. 0: hiding?: 'scene' (спрятался)",
  "0.playingDead": "JSDoc/п. 0: playingDead?: boolean",
  "0.fourStages": "JSDoc/п. 0: fourStages?: boolean (четыре стадии ранения)",
  "0.heal": "JSDoc/п. 0: heal? — счётчик исцеления (только у раненого с 4 стадиями)",
};

test("контракт: woundTerm", () => {
  fuzzContract(woundTerm, {
    name: "woundTerm",
    calls: [[], [{ wounds: 1 }], [{ days: 3, wounds: 1, tests: 2 }]],
    optional: {
      "0": "JSDoc: heal? — необязательный аргумент (отсутствие = первое ранение)",
      "0.wounds": "JSDoc: wounds?: number (default 0 при первом ранении)",
      "0.days": "JSDoc: days?: number (задаётся, проверяется D-149; вывод использует HEAL_DAYS)",
      "0.tests": "JSDoc: tests?: number (default 0)",
    },
  });
});

test("контракт: comradeHit", () => {
  fuzzContract(comradeHit, {
    name: "comradeHit",
    calls: [
      // нет takeCover — stoppedByCover необязателен
      { args: [K(), {}], optional: { "1.stoppedByCover": "JSDoc: stoppedByCover? — условно обязателен только при takeCover: true (R5/D-150)" } },
      // takeCover: true — stoppedByCover обязателен (R5/D-150)
      { args: [K({ takeCover: true }), { stoppedByCover: true }] },
      // мгновенное убийство
      { args: [K(), { gmInstantKill: true }], optional: { "1.stoppedByCover": "JSDoc: stoppedByCover? — условно обязателен только при takeCover: true (R5/D-150)" } },
      // раненый с 4 стадиями
      { args: [WOUNDED4, {}], optional: { "1.stoppedByCover": "JSDoc: stoppedByCover? — условно обязателен только при takeCover: true (R5/D-150)" } },
    ],
    optional: {
      ...COMRADE_OPT,
      "1.gmInstantKill": "JSDoc: gmInstantKill?: boolean (мгновенное убийство Мастера)",
    },
  });
});

test("контракт: healMedicae / healTick", () => {
  fuzzContract(healMedicae, {
    name: "healMedicae",
    calls: [[{ comrade: WOUNDED4, dos: 2 }], [{ comrade: { ...WOUNDED4, heal: { days: 7, wounds: 1, tests: 0 } }, dos: 0 }]],
    optional: {
      "0.comrade.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.comrade.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.comrade.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.comrade.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.comrade.interdiction": "JSDoc/п. 0: interdiction?",
      "0.comrade.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.comrade.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.comrade.fourStages": "JSDoc/п. 0: fourStages?: boolean",
    },
  });
  fuzzContract(healTick, {
    name: "healTick",
    calls: [[{ comrade: WOUNDED4, days: 1 }], [{ comrade: WOUNDED4, days: 3 }]],
    optional: {
      "0.comrade.heal": "JSDoc/п. 0: heal? — счётчик исцеления (у healthy может отсутствовать)",
      "0.comrade.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.comrade.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.comrade.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.comrade.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.comrade.interdiction": "JSDoc/п. 0: interdiction?",
      "0.comrade.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.comrade.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.comrade.fourStages": "JSDoc/п. 0: fourStages?: boolean",
    },
  });
});

test("контракт: newBattle / clypeusWS / interdictionExpire", () => {
  fuzzContract(newBattle, {
    name: "newBattle",
    calls: [[K({ fieldSpent: true })]],
    optional: {
      "0.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.interdiction": "JSDoc/п. 0: interdiction?",
      "0.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.fourStages": "JSDoc/п. 0: fourStages?: boolean",
      "0.heal": "JSDoc/п. 0: heal?",
    },
  });
  fuzzContract(clypeusWS, {
    name: "clypeusWS",
    calls: [[K()], [K({ praetorian: true })]],
    optional: {
      "0.praetorian": "JSDoc/п. 0: praetorian?: boolean (определяет ББ)",
      "0.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.interdiction": "JSDoc/п. 0: interdiction?",
      "0.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.fourStages": "JSDoc/п. 0: fourStages?: boolean",
      "0.heal": "JSDoc/п. 0: heal?",
    },
  });
  fuzzContract(interdictionExpire, {
    name: "interdictionExpire",
    calls: [[K({ interdiction: { spent: true } })]],
    optional: {
      "0.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.interdiction": "JSDoc/п. 0: interdiction? — снимается при истечении",
      "0.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.fourStages": "JSDoc/п. 0: fourStages?: boolean",
      "0.heal": "JSDoc/п. 0: heal?",
    },
  });
});

test("контракт: attackOrderCheck / directiveCheck", () => {
  fuzzContract(attackOrderCheck, {
    name: "attackOrderCheck",
    calls: [[{ actions: [] }], [{ actions: [{ id: "aim", type: "half" }] }]],
    optional: {
      "0.actionCaps": "JSDoc/п. 6.1: actionCaps? — ход персонажа (validateTurn умолчания)",
      "0.surprisedThisRound": "JSDoc/п. 6.1: surprisedThisRound? — ход персонажа (validateTurn умолчания)",
    },
  });
  fuzzContract(directiveCheck, {
    name: "directiveCheck",
    calls: [[{ actions: [] }], [{ actions: [{ id: "aim", type: "half" }] }]],
    optional: {
      "0.actionCaps": "JSDoc/п. 6.1a: actionCaps? — ход персонажа (validateTurn умолчания)",
      "0.surprisedThisRound": "JSDoc/п. 6.1a: surprisedThisRound? — ход персонажа (validateTurn умолчания)",
    },
  });
});

test("контракт: gladiusUltra", () => {
  fuzzContract(gladiusUltra, {
    name: "gladiusUltra",
    calls: [
      // нормальный путь — R4 (D-150): turnIndex/ordersThisTurn заполнены
      [{ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true, turnIndex: 0, ordersThisTurn: [] }],
      // NO_TARGET — ранняя ветка, R4: turnIndex/ordersThisTurn заполнены
      [{ comrade: K({ interdiction: { spent: false } }), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: false, turnIndex: 0, ordersThisTurn: [] }],
    ],
    optional: {
      "0.ordersThisTurn": "JSDoc п. 7: ordersThisTurn? — журнал приказов (default [])",
      "0.turnIndex": "JSDoc п. 7: turnIndex? — индекс хода (целое >= 0)",
      "0.round": "JSDoc п. 7: round? — раунд (целое >= 1)",
      "0.comrade.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.comrade.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.comrade.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.comrade.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.comrade.interdiction": "JSDoc/п. 0: interdiction?",
      "0.comrade.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.comrade.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.comrade.fourStages": "JSDoc/п. 0: fourStages?: boolean",
      "0.comrade.heal": "JSDoc/п. 0: heal?",
      "0.pcTurn.actionCaps": "JSDoc/п. 6.1: actionCaps? (validateTurn умолчания)",
      "0.pcTurn.surprisedThisRound": "JSDoc/п. 6.1: surprisedThisRound? (validateTurn умолчания)",
      "0.contact.solidBarrier": "JSDoc: solidBarrier? — CONTACT п. 1",
      "0.contact.rangeMods": "JSDoc: rangeMods? — CONTACT п. 1",
      "0.contact.gmControlled": "JSDoc: gmControlled? — CONTACT п. 1",
      "0.ordersThisTurn.0.group": "JSDoc/ORDERS: group? — запись {instance,max} (необязательная)",
    },
  });
});

test("контракт: interdiction / interdictionTrigger", () => {
  fuzzContract(interdiction, {
    name: "interdiction",
    calls: [
      [{ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, round: 3 }],
    ],
    optional: {
      "0.ordersThisTurn": "JSDoc п. 8: ordersThisTurn? — журнал приказов",
      "0.round": "JSDoc п. 8: round? — раунд",
      "0.comrade.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.comrade.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.comrade.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.comrade.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.comrade.interdiction": "JSDoc/п. 0: interdiction?",
      "0.comrade.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.comrade.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.comrade.fourStages": "JSDoc/п. 0: fourStages?: boolean",
      "0.comrade.heal": "JSDoc/п. 0: heal?",
      "0.pcTurn.actionCaps": "JSDoc/п. 6.1a: actionCaps? (validateTurn умолчания)",
      "0.pcTurn.surprisedThisRound": "JSDoc/п. 6.1a: surprisedThisRound? (validateTurn умолчания)",
      "0.contact.solidBarrier": "JSDoc: solidBarrier? — CONTACT п. 1",
      "0.contact.rangeMods": "JSDoc: rangeMods? — CONTACT п. 1",
      "0.contact.gmControlled": "JSDoc: gmControlled? — CONTACT п. 1",
    },
  });
  fuzzContract(interdictionTrigger, {
    name: "interdictionTrigger",
    calls: [
      [{ comrade: K(), roll: 55, charge: true }],
      [{ comrade: K(), roll: 55, charge: false, testModifiers: [{ source: "aim", value: 10 }] }],
    ],
    optional: {
      "0.testModifiers": "JSDoc п. 8.2: testModifiers? — прочие модификаторы теста",
      "0.comrade.servitorKind": "JSDoc/п. 0: servitorKind?",
      "0.comrade.fieldSpent": "JSDoc/п. 0: fieldSpent?: boolean",
      "0.comrade.takeCover": "JSDoc/п. 0: takeCover?: boolean",
      "0.comrade.praetorian": "JSDoc/п. 0: praetorian?: boolean",
      "0.comrade.interdiction": "JSDoc/п. 0: interdiction?",
      "0.comrade.hiding": "JSDoc/п. 0: hiding?: 'scene'",
      "0.comrade.playingDead": "JSDoc/п. 0: playingDead?: boolean",
      "0.comrade.fourStages": "JSDoc/п. 0: fourStages?: boolean",
      "0.comrade.heal": "JSDoc/п. 0: heal?",
    },
  });
});
