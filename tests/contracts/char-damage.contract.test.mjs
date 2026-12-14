/**
 * Контракты экспортов char-damage.mjs (B-064, D-152, C-088): режим module — ожидания по
 * JSDoc (OW-COMBAT-CRITICAL п. 8, B-044/D-142): урон характеристикам и порции `locks`.
 * Старые списки optional/nullable/union удалены (D-152): допустимость — только из JSDoc.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  assertCharState, currentCharValue, currentCharBonus, applyCharDamage, applyCharLoss,
  recoverCharDamage, releaseWoundsHealed, unlockCharDamage, applyPermanentCharSet, zeroCharEffect,
} from "../../system/module/data/char-damage.mjs";

const MOD = "system/module/data/char-damage.mjs";
const state = { base: 40, permLoss: 0, damage: 5 };
const locked = { base: 40, permLoss: 2, damage: 6, locks: [{ amount: 2, source: "rending", until: "event" }] };

test("контракт: assertCharState", () => {
  fuzzContract(assertCharState, {
    name: "assertCharState",
    module: MOD,
    calls: [[state], [locked], [{ base: 40, permLoss: 38, damage: 2, locks: [{ amount: 2, source: "x", until: "woundsHealed" }] }]],
  });
});

test("контракт: currentCharValue / currentCharBonus", () => {
  fuzzContract(currentCharValue, {
    name: "currentCharValue",
    module: MOD,
    calls: [
      [state, {}],
      [state, { halved: true }],
      [state, { setValue: 20 }],
      [state, { setValue: null }],
      [state, { halved: true, setValue: null }],
      [state], // mods — необязательный аргумент
      [locked, {}], // locks — необязательное поле CharState (покрытие)
    ],
  });
  fuzzContract(currentCharBonus, {
    name: "currentCharBonus",
    module: MOD,
    calls: [[state, {}], [state, { halved: true }], [state], [state, { setValue: 20 }], [locked, {}]],
  });
});

test("контракт: applyCharDamage / applyCharLoss / recoverCharDamage", () => {
  fuzzContract(applyCharDamage, {
    name: "applyCharDamage",
    module: MOD,
    calls: [
      [state, 3],
      [state, 3, { lock: { source: "rending", until: "event" } }],
      [state, 3, { lock: { source: "wounds", until: "woundsHealed", wounds: { damage: 0, crit: 0 } } }],
      [locked, 3], // locks — необязательное поле CharState (покрытие)
    ],
  });
  fuzzContract(applyCharLoss, {
    name: "applyCharLoss",
    module: MOD,
    calls: [[locked, 3], [{ base: 40, permLoss: 36, damage: 2, locks: [{ amount: 1, source: "x", until: "event" }] }, 5]],
  });
  fuzzContract(recoverCharDamage, {
    name: "recoverCharDamage",
    module: MOD,
    calls: [[locked, 3], [state, 10]],
  });
});

test("контракт: releaseWoundsHealed / unlockCharDamage", () => {
  fuzzContract(releaseWoundsHealed, {
    name: "releaseWoundsHealed",
    module: MOD,
    calls: [
      [locked, { damage: 0, crit: 0 }],
      [locked, { damage: 1, crit: 0 }],
    ],
  });
  fuzzContract(unlockCharDamage, {
    name: "unlockCharDamage",
    module: MOD,
    calls: [[locked, "rending"]],
  });
});

test("контракт: applyPermanentCharSet / zeroCharEffect", () => {
  fuzzContract(applyPermanentCharSet, {
    name: "applyPermanentCharSet",
    module: MOD,
    calls: [
      [state, 20],
      [state, 20, null],
      [state, 20, { op: ">", value: 10 }],
      [state, 20, { op: "<", value: 10 }],
      [state, 20, { op: ">=", value: 10 }, { halved: true }],
      [state, 20, null, { setValue: 15 }], // mods.setValue — покрытие необязательного поля
      [locked, 20], // locks — необязательное поле CharState (покрытие)
    ],
  });
  fuzzContract(zeroCharEffect, {
    name: "zeroCharEffect",
    module: MOD,
    calls: [["ws", 0], ["t", 0], ["ag", 5], ["fel", 3]],
    // char — union строк-имён характеристик (JSDoc): функция читает только сам идентификатор
  });
});
