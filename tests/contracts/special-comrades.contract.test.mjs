/**
 * Контракты экспортов special-comrades.mjs (B-064, D-148, C-075):Hit-ы товарища, медикаэ,
 * «Гладиус Ультра», перехват (OW-COMBAT-SPECIAL-COMRADES). Списки nullable/union/optional — по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  woundTerm, comradeHit, healMedicae, healTick, newBattle, clypeusWS,
  attackOrderCheck, directiveCheck, gladiusUltra, interdiction, interdictionTrigger, interdictionExpire,
} from "../../system/module/data/special-comrades.mjs";

const K = (extra = {}) => ({ id: "K", type: "servitor", servitorKind: "clypeus", temporary: false, state: "healthy", ...extra });
const WOUNDED4 = { id: "w", type: "ogryn", temporary: false, state: "heavilyWounded", heal: { days: 3, wounds: 1, tests: 0 } };

test("контракт: woundTerm", () => {
  fuzzContract(woundTerm, {
    name: "woundTerm",
    calls: [[], [{ wounds: 1 }], [{ days: 3, wounds: 1, tests: 2 }]],
    optional: ["0", "0.wounds", "0.days", "0.tests"], // heal — необязательная запись
    nullable: ["0.days"],
    union: ["0.days"], // days не читается (в выводе HEAL_DAYS)
  });
});

test("контракт: comradeHit", () => {
  fuzzContract(comradeHit, {
    name: "comradeHit",
    calls: [
      [K(), {}],
      [K({ takeCover: true }), { stoppedByCover: true }], // условно обязательный stoppedByCover
      [K(), { gmInstantKill: true }],
      [WOUNDED4, {}],
    ],
    optional: ["1", "1.gmInstantKill", "1.stoppedByCover", // delete → «признака нет»
      "0.praetorian", "0.fourStages", "0.fieldSpent", "0.takeCover", "0.heal", "0.servitorKind"], // «модель без класса» — легитимно
    nullable: ["0.servitorKind"], // явный null — RangeError
  });
});

test("контракт: healMedicae / healTick", () => {
  fuzzContract(healMedicae, {
    name: "healMedicae",
    calls: [[{ comrade: WOUNDED4, dos: 2 }], [{ comrade: { ...WOUNDED4, heal: { days: 7, wounds: 1, tests: 0 } }, dos: 0 }]],
    // dos — обязательное целое ≥ 0 (JSDoc без «?»)
  });
  fuzzContract(healTick, {
    name: "healTick",
    calls: [[{ comrade: WOUNDED4, days: 1 }], [{ comrade: WOUNDED4, days: 3 }]],
    optional: ["0.comrade.heal", "0.comrade.praetorian"], // delete → счётчик не задан/признака нет
    nullable: ["0.comrade.servitorKind"],
  });
});

test("контракт: newBattle / clypeusWS / interdictionExpire", () => {
  fuzzContract(newBattle, {
    name: "newBattle",
    calls: [[K({ fieldSpent: true })]],
    optional: ["0.praetorian", "0.fieldSpent", "0.takeCover", "0.servitorKind"],
    nullable: ["0.servitorKind"],
  });
  fuzzContract(clypeusWS, {
    name: "clypeusWS",
    calls: [[K()], [K({ praetorian: true })]],
    optional: ["0.praetorian", "0.fieldSpent", "0.takeCover", "0.servitorKind"],
    nullable: ["0.servitorKind"],
  });
  fuzzContract(interdictionExpire, {
    name: "interdictionExpire",
    calls: [[K({ interdiction: { spent: true } })]],
    optional: ["0.praetorian", "0.fieldSpent", "0.takeCover", "0.interdiction", "0.servitorKind"],
    nullable: ["0.servitorKind"],
  });
});

test("контракт: attackOrderCheck / directiveCheck", () => {
  fuzzContract(attackOrderCheck, {
    name: "attackOrderCheck",
    calls: [[{ actions: [] }], [{ actions: [{ id: "aim", type: "half" }] }]],
    optional: ["0.actionCaps", "0.surprisedThisRound"], // поля pcTurn с умолчанием (validateTurn)
  });
  fuzzContract(directiveCheck, {
    name: "directiveCheck",
    calls: [[{ actions: [] }], [{ actions: [{ id: "aim", type: "half" }] }]],
    optional: ["0.actionCaps", "0.surprisedThisRound"],
  });
});

test("контракт: gladiusUltra", () => {
  fuzzContract(gladiusUltra, {
    name: "gladiusUltra",
    calls: [
      [{ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true }],
    ],
    optional: ["0.ordersThisTurn", "0.round", "0.comrade.fieldSpent", "0.comrade.takeCover", "0.comrade.praetorian",
      "0.comrade.servitorKind", "0.comrade.interdiction"],
    nullable: ["0.comrade.servitorKind"],
  });
  // ранний возврат NO_TARGET: pcTurn/contact/canDeliver/canHear не читаются
  fuzzContract(gladiusUltra, {
    name: "gladiusUltra-earlyReturn",
    calls: [
      [{ comrade: K({ interdiction: { spent: false } }), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: false }],
    ],
    optional: ["0.comrade.fieldSpent", "0.comrade.takeCover", "0.comrade.praetorian", "0.comrade.servitorKind", "0.comrade.interdiction",
      "0.pcTurn.actions", "0.pcTurn.actionCaps", "0.pcTurn.surprisedThisRound",
      "0.contact.distance", "0.contact.solidBarrier", "0.contact.rangeMods"],
    nullable: ["0.comrade.servitorKind", "0.pcTurn.actions"],
    union: ["0.pcTurn", "0.pcTurn.actions", "0.contact", "0.contact.distance", "0.canDeliver", "0.canHear", "0.round", "0.ordersThisTurn"], // не читаются до NO_TARGET
  });
});

test("контракт: interdiction / interdictionTrigger", () => {
  fuzzContract(interdiction, {
    name: "interdiction",
    calls: [
      [{ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, round: 3 }],
    ],
    optional: ["0.ordersThisTurn", "0.round", "0.comrade.fieldSpent", "0.comrade.takeCover", "0.comrade.praetorian",
      "0.comrade.servitorKind"],
    nullable: ["0.comrade.servitorKind"],
  });
  fuzzContract(interdictionTrigger, {
    name: "interdictionTrigger",
    calls: [
      [{ comrade: K(), roll: 55, charge: true }],
      [{ comrade: K(), roll: 55, charge: false, testModifiers: [{ source: "aim", value: 10 }] }],
    ],
    optional: ["0.testModifiers", "0.comrade.servitorKind"], // delete → «не Клипей» — ранний отказ
    nullable: ["0.comrade.servitorKind"],
  });
});
