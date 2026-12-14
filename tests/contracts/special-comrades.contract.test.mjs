/**
 * Контракты экспортов special-comrades.mjs (B-064, D-148, C-075):Hit-ы товарища, медикаэ,
 * «Гладиус Ультра», перехват (OW-COMBAT-SPECIAL-COMRADES). Списки nullable/union/optional — по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  woundTerm, comradeHit, healMedicae, healTick, newBattle, clypeusWS,
  attackOrderCheck, directiveCheck, gladiusUltra, interdiction, interdictionTrigger, interdictionExpire,
} from "../../system/module/data/special-comrades.mjs";

const K = (extra = {}) => ({ id: "K", type: "servitor", servitorKind: "clypeus", temporary: false, state: "healthy", ...extra });
const WOUNDED4 = { id: "w", type: "ogryn", temporary: false, state: "heavilyWounded", heal: { days: 3, wounds: 1, tests: 0 } };

test("контракт: woundTerm", () => {
    const FB0_0 = "JSDoc special-comrades.mjs:woundTerm — heal? {days?, wounds?, tests?} — JSDoc; заданный days проверяется (D-149)";
  fuzzContract(woundTerm, {
    name: "woundTerm",
    calls: [[], [{ wounds: 1 }], [{ days: 3, wounds: 1, tests: 2 }]],
    optional: { ...ex(FB0_0, [ "0.wounds", "0.days", "0.tests"]) }, // heal? {days?, wounds?, tests?} — JSDoc; заданный days проверяется (D-149)
  });
});

test("контракт: comradeHit", () => {
  // Q-272 R5 (D-150): stoppedByCover задан во всех вызовах; исключение на вызов — только вне
  // ветви takeCover, где карточка требует поле (OW-COMBAT-SPECIAL-COMRADES п. 2.1a)
  const COVER_EX = ex("JSDoc special-comrades.mjs:comradeHit — o.stoppedByCover? (п. 2.1a: обязателен при takeCover)", ["1.stoppedByCover"]);
    const FB1_0 = "JSDoc special-comrades.mjs:comradeHit — o? {gmInstantKill?}; модель товарища п. 0 (карточка OW-COMBAT-SPECIAL-COMRADES)";
  fuzzContract(comradeHit, {
    name: "comradeHit",
    calls: [
      { args: [K(), { stoppedByCover: false }], optional: COVER_EX },
      [K({ takeCover: true }), { stoppedByCover: true }], // условно обязательный stoppedByCover — без исключения
      { args: [K(), { gmInstantKill: true, stoppedByCover: false }], optional: COVER_EX },
      { args: [WOUNDED4, { stoppedByCover: false }], optional: COVER_EX },
    ],
    optional: { ...ex(FB1_0, [ "1.gmInstantKill",    "0.takeCover", "0.heal", "0.servitorKind"]) }, // o? {gmInstantKill?}; модель товарища п. 0 (карточка OW-COMBAT-SPECIAL-COMRADES)
  });
});

test("контракт: healMedicae / healTick", () => {
  fuzzContract(healMedicae, {
    name: "healMedicae",
    calls: [[{ comrade: WOUNDED4, dos: 2 }], [{ comrade: { ...WOUNDED4, heal: { days: 7, wounds: 1, tests: 0 } }, dos: 0 }]],
    // dos — обязательное целое ≥ 0 (JSDoc без «?»)
  });
    const FB3_0 = "JSDoc special-comrades.mjs:healTick — поля «?» модели товарища п. 0 — карточка";
  fuzzContract(healTick, {
    name: "healTick",
    calls: [[{ comrade: WOUNDED4, days: 1 }], [{ comrade: WOUNDED4, days: 3 }]],
    optional: { ...ex(FB3_0, ["0.comrade.heal"]) }, // поля «?» модели товарища п. 0 — карточка
  });
});

test("контракт: newBattle / clypeusWS / interdictionExpire", () => {
    const FB4_0 = "JSDoc special-comrades.mjs:newBattle — поля «?» модели товарища п. 0 — карточка";
  fuzzContract(newBattle, {
    name: "newBattle",
    calls: [[K({ fieldSpent: true })]],
    optional: { ...ex(FB4_0, [ "0.fieldSpent",  "0.servitorKind"]) }, // поля «?» модели товарища п. 0 — карточка
  });
    const FB5_0 = "JSDoc special-comrades.mjs:clypeusWS — поля «?» модели п. 0 (читается praetorian? — JSDoc)";
  fuzzContract(clypeusWS, {
    name: "clypeusWS",
    calls: [[K()], [K({ praetorian: true })]],
    optional: { ...ex(FB5_0, ["0.praetorian",   "0.servitorKind"]) }, // поля «?» модели п. 0 (читается praetorian? — JSDoc)
  });
    const FB6_0 = "JSDoc special-comrades.mjs:interdictionExpire — поля «?» модели п. 0 — карточка";
  fuzzContract(interdictionExpire, {
    name: "interdictionExpire",
    calls: [[K({ interdiction: { spent: true } })]],
    optional: { ...ex(FB6_0, [   "0.interdiction", "0.servitorKind"]) }, // поля «?» модели п. 0 — карточка
  });
});

test("контракт: attackOrderCheck / directiveCheck", () => {
  fuzzContract(attackOrderCheck, {
    name: "attackOrderCheck",
    calls: [[{ actions: [] }], [{ actions: [{ id: "aim", type: "half" }] }]],
     // actionCaps?, surprisedThisRound? — JSDoc п. 6.1 (умолчания validateTurn)
  });
  fuzzContract(directiveCheck, {
    name: "directiveCheck",
    calls: [[{ actions: [] }], [{ actions: [{ id: "aim", type: "half" }] }]],
     // actionCaps?, surprisedThisRound? — JSDoc п. 6.1a
  });
});

test("контракт: gladiusUltra", () => {
    const FB9_0 = "JSDoc special-comrades.mjs:gladiusUltra — «?» модели п. 0";
  fuzzContract(gladiusUltra, {
    name: "gladiusUltra",
    calls: [
      // Q-272 R4: turnIndex/ordersThisTurn заданы — форма optional-полей предъявляется до возвратов (JSDoc «?» п. 7)
      [{ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true, turnIndex: 1, ordersThisTurn: [] }],
    ],
    optional: { ...ex(FB9_0, ["0.ordersThisTurn",  "0.turnIndex", // ordersThisTurn?, round?, turnIndex? — JSDoc п. 7
         "0.comrade.servitorKind"]) }, // «?» модели п. 0
  });
  // NO_TARGET и код pcTurn — после проверки формы всего входа (D-149 по отчёту C-075):
  // форма заданных optional-полей (turnIndex/ordersThisTurn) предъявляется в обеих ветках
    const FB10_0 = "JSDoc special-comrades.mjs:gladiusUltra — turnIndex?, ordersThisTurn? — JSDoc п. 7";
  fuzzContract(gladiusUltra, {
    name: "gladiusUltra",
    calls: [
      [{ comrade: K({ interdiction: { spent: false } }), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: false, turnIndex: 2, ordersThisTurn: [{ kind: "directive", order: "gladiusUltra", comrade: "K" }] }], // NO_TARGET после формы
    ],
    optional: { ...ex(FB10_0, [   "0.comrade.servitorKind", "0.comrade.interdiction",
        // JSDoc «?» п. 6.1; actions обязателен (checkPcTurn)
        // solidBarrier?, rangeMods? — CONTACT п. 1; distance обязателен
      "0.turnIndex", "0.ordersThisTurn"]) }, // turnIndex?, ordersThisTurn? — JSDoc п. 7
  });
});

test("контракт: interdiction / interdictionTrigger", () => {
    const FB11_0 = "JSDoc special-comrades.mjs:interdiction — «?» модели п. 0";
  fuzzContract(interdiction, {
    name: "interdiction",
    calls: [
      [{ comrade: K(), pcTurn: { actions: [] }, contact: { distance: 1 }, canDeliver: true, round: 3 }],
    ],
    optional: { ...ex(FB11_0, [ "0.round", // ordersThisTurn?, round? — JSDoc п. 8
         "0.comrade.servitorKind"]) }, // «?» модели п. 0
  });
    const FB12_0 = "JSDoc special-comrades.mjs:interdictionTrigger — testModifiers? — JSDoc п. 8.2; servitorKind? — модель п. 0";
  fuzzContract(interdictionTrigger, {
    name: "interdictionTrigger",
    calls: [
      [{ comrade: K(), roll: 55, charge: true }],
      [{ comrade: K(), roll: 55, charge: false, testModifiers: [{ source: "aim", value: 10 }] }],
    ],
    optional: { ...ex(FB12_0, ["0.testModifiers", "0.comrade.servitorKind"]) }, // testModifiers? — JSDoc п. 8.2; servitorKind? — модель п. 0
  });
});
