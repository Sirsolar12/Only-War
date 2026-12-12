/**
 * Контракты экспортов char-damage.mjs (B-064, D-148, C-075): урон характеристикам и порции
 * `locks` (OW-COMBAT-CRITICAL п. 8, B-044/D-142). Списки nullable/union/optional — по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  assertCharState, currentCharValue, currentCharBonus, applyCharDamage, applyCharLoss,
  recoverCharDamage, releaseWoundsHealed, unlockCharDamage, applyPermanentCharSet, zeroCharEffect,
} from "../../system/module/data/char-damage.mjs";

const state = { base: 40, permLoss: 0, damage: 5 };
const locked = { base: 40, permLoss: 2, damage: 6, locks: [{ amount: 2, source: "rending", until: "event" }] };

test("контракт: assertCharState", () => {
  fuzzContract(assertCharState, {
    name: "assertCharState",
    calls: [[state], [locked], [{ base: 40, permLoss: 38, damage: 2, locks: [{ amount: 2, source: "x", until: "woundsHealed" }] }]],
    optional: ["0.locks", "0.locks.0", "0.locks.0.0"], // locks — необязательный массив (JSDoc)
  });
});

test("контракт: currentCharValue / currentCharBonus", () => {
  fuzzContract(currentCharValue, {
    name: "currentCharValue",
    calls: [
      [state, {}],
      [state, { halved: true }],
      [state, { setValue: 20 }],
      [state, { setValue: null }],
      [state, { halved: true, setValue: null }],
      [state], // mods — необязательный аргумент (JSDoc)
    ],
    optional: ["1", "1.halved", "1.setValue"], // halved/setValue — необязательные с умолчанием (JSDoc)
    nullable: ["1.setValue"], // setValue — число | null (JSDoc)
  });
  fuzzContract(currentCharBonus, {
    name: "currentCharBonus",
    calls: [[state, {}], [state, { halved: true }], [state]],
    optional: ["1", "1.halved", "1.setValue"],
  });
});

test("контракт: applyCharDamage / applyCharLoss / recoverCharDamage", () => {
  fuzzContract(applyCharDamage, {
    name: "applyCharDamage",
    calls: [
      [state, 3],
      [state, 3, { lock: { source: "rending", until: "event" } }],
      [state, 3, { lock: { source: "wounds", until: "woundsHealed", wounds: { damage: 0, crit: 0 } } }],
    ],
    optional: ["2", "2.lock"], // options и lock — необязательные (JSDoc)
  });
  fuzzContract(applyCharLoss, {
    name: "applyCharLoss",
    calls: [[locked, 3], [{ base: 40, permLoss: 36, damage: 2, locks: [{ amount: 1, source: "x", until: "event" }] }, 5]],
    optional: ["0.locks", "0.locks.0"],
  });
  fuzzContract(recoverCharDamage, {
    name: "recoverCharDamage",
    calls: [[locked, 3], [state, 10]],
    optional: ["0.locks", "0.locks.0"],
  });
});

test("контракт: releaseWoundsHealed / unlockCharDamage", () => {
  fuzzContract(releaseWoundsHealed, {
    name: "releaseWoundsHealed",
    calls: [
      [locked, { damage: 0, crit: 0 }],
      [locked, { damage: 1, crit: 0 }],
    ],
    optional: ["0.locks", "0.locks.0"],
  });
  fuzzContract(unlockCharDamage, {
    name: "unlockCharDamage",
    calls: [[locked, "rending"]],
    optional: ["0.locks", "0.locks.0"],
  });
});

test("контракт: applyPermanentCharSet / zeroCharEffect", () => {
  fuzzContract(applyPermanentCharSet, {
    name: "applyPermanentCharSet",
    calls: [
      [state, 20],
      [state, 20, null],
      [state, 20, { op: ">", value: 10 }],
      [state, 20, { op: "<", value: 10 }],
      [state, 20, { op: ">=", value: 10 }, { halved: true }],
    ],
    nullable: ["2"],       // condition — { op, value } | null (JSDoc, умолчание null)
    optional: ["2", "3", "3.halved"], // аргументы с умолчанием (JSDoc); mods.halved — необязательный
  });
  fuzzContract(zeroCharEffect, {
    name: "zeroCharEffect",
    calls: [["ws", 0], ["t", 0], ["ag", 5], ["fel", 3]],
    // char — union строк-имён характеристик (JSDoc): функция читает только сам идентификатор
    union: ["0.char"],
  });
});
