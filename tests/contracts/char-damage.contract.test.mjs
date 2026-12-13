/**
 * Контракты экспортов char-damage.mjs (B-064, D-148, C-075): урон характеристикам и порции
 * `locks` (OW-COMBAT-CRITICAL п. 8, B-044/D-142). Списки nullable/union/optional — по JSDoc.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  assertCharState, currentCharValue, currentCharBonus, applyCharDamage, applyCharLoss,
  recoverCharDamage, releaseWoundsHealed, unlockCharDamage, applyPermanentCharSet, zeroCharEffect,
} from "../../system/module/data/char-damage.mjs";

const state = { base: 40, permLoss: 0, damage: 5 };
const locked = { base: 40, permLoss: 2, damage: 6, locks: [{ amount: 2, source: "rending", until: "event" }] };

test("контракт: assertCharState", () => {
    const FB0_0 = "JSDoc char-damage.mjs:assertCharState — locks — необязательный массив (JSDoc)";
  fuzzContract(assertCharState, {
    name: "assertCharState",
    calls: [[state], [locked], [{ base: 40, permLoss: 38, damage: 2, locks: [{ amount: 2, source: "x", until: "woundsHealed" }] }]],
    optional: { ...ex(FB0_0, ["0.locks", ]) }, // locks — необязательный массив (JSDoc)
  });
});

test("контракт: currentCharValue / currentCharBonus", () => {
    const FB1_0 = "JSDoc char-damage.mjs:currentCharValue — setValue — число | null (JSDoc)";
  const FB1_1 = "JSDoc char-damage.mjs:currentCharValue — halved/setValue — необязательные с умолчанием (JSDoc)";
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
    optional: { ...ex(FB1_1, [ "1.halved", "1.setValue"]) }, // halved/setValue — необязательные с умолчанием (JSDoc)
    nullable: { ...ex(FB1_0, ["1.setValue"]) }, // setValue — число | null (JSDoc)
  });
    const FB2_0 = "JSDoc char-damage.mjs:currentCharBonus";
  fuzzContract(currentCharBonus, {
    name: "currentCharBonus",
    calls: [[state, {}], [state, { halved: true }], [state]],
    optional: { ...ex(FB2_0, [ "1.halved"]) },
  });
});

test("контракт: applyCharDamage / applyCharLoss / recoverCharDamage", () => {
    const FB3_0 = "JSDoc char-damage.mjs:applyCharDamage — options и lock — необязательные (JSDoc)";
  fuzzContract(applyCharDamage, {
    name: "applyCharDamage",
    calls: [
      [state, 3],
      [state, 3, { lock: { source: "rending", until: "event" } }],
      [state, 3, { lock: { source: "wounds", until: "woundsHealed", wounds: { damage: 0, crit: 0 } } }],
    ],
    optional: { ...ex(FB3_0, [ "2.lock"]) }, // options и lock — необязательные (JSDoc)
  });
    const FB4_0 = "JSDoc char-damage.mjs:applyCharLoss";
  fuzzContract(applyCharLoss, {
    name: "applyCharLoss",
    calls: [[locked, 3], [{ base: 40, permLoss: 36, damage: 2, locks: [{ amount: 1, source: "x", until: "event" }] }, 5]],
    optional: { ...ex(FB4_0, ["0.locks"]) },
  });
    const FB5_0 = "JSDoc char-damage.mjs:recoverCharDamage";
  fuzzContract(recoverCharDamage, {
    name: "recoverCharDamage",
    calls: [[locked, 3], [state, 10]],
    optional: { ...ex(FB5_0, ["0.locks"]) },
  });
});

test("контракт: releaseWoundsHealed / unlockCharDamage", () => {
    const FB6_0 = "JSDoc char-damage.mjs:releaseWoundsHealed";
  fuzzContract(releaseWoundsHealed, {
    name: "releaseWoundsHealed",
    calls: [
      [locked, { damage: 0, crit: 0 }],
      [locked, { damage: 1, crit: 0 }],
    ],
    optional: { ...ex(FB6_0, ["0.locks"]) },
  });
    const FB7_0 = "JSDoc char-damage.mjs:unlockCharDamage";
  fuzzContract(unlockCharDamage, {
    name: "unlockCharDamage",
    calls: [[locked, "rending"]],
    optional: { ...ex(FB7_0, ["0.locks"]) },
  });
});

test("контракт: applyPermanentCharSet / zeroCharEffect", () => {
    const FB8_0 = "JSDoc char-damage.mjs:applyPermanentCharSet — аргументы с умолчанием (JSDoc); mods.halved — необязательный";
  const FB8_1 = "JSDoc char-damage.mjs:applyPermanentCharSet — condition — { op, value } | null (JSDoc, умолчание null)";
  fuzzContract(applyPermanentCharSet, {
    name: "applyPermanentCharSet",
    calls: [
      [state, 20],
      [state, 20, null],
      [state, 20, { op: ">", value: 10 }],
      [state, 20, { op: "<", value: 10 }],
      [state, 20, { op: ">=", value: 10 }, { halved: true }],
    ],
    nullable: { ...ex(FB8_1, ["2"]) },       // condition — { op, value } | null (JSDoc, умолчание null)
    optional: { ...ex(FB8_0, [  "3.halved"]) }, // аргументы с умолчанием (JSDoc); mods.halved — необязательный
  });
  fuzzContract(zeroCharEffect, {
    name: "zeroCharEffect",
    calls: [["ws", 0], ["t", 0], ["ag", 5], ["fel", 3]],
    // char — union строк-имён характеристик (JSDoc): функция читает только сам идентификатор
    
  });
});
