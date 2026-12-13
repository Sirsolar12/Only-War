/**
 * Контракты экспортов char-damage.mjs (B-064, D-148/D-150, C-075/C-082): урон характеристикам и
 * порции `locks` (OW-COMBAT-CRITICAL п. 8, B-044/D-142). Исключения — раздельно по виду мутации,
 * каждое с основанием (D-150).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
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
    optional: {
      "0.locks": "JSDoc: locks?: object[] — порции без восстановления (B-044/D-142), необязательное поле",
    },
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
    optional: {
      "1": "JSDoc: mods? — необязательный аргумент (default {})",
      "1.halved": "JSDoc: halved?: boolean (default false)",
      "1.setValue": "JSDoc: setValue?: number|null (default null)",
      "0.locks": "JSDoc: locks?: object[] (assertCharState допускает отсутствие)",
    },
    nullable: {
      "1.setValue": "JSDoc: setValue?: number|null — null объявлен (нет временной установки)",
    },
  });
  fuzzContract(currentCharBonus, {
    name: "currentCharBonus",
    calls: [[state, {}], [state, { halved: true }], [state]],
    optional: {
      "1": "JSDoc: mods? — необязательный аргумент (default {})",
      "1.halved": "JSDoc: halved?: boolean",
      "1.setValue": "JSDoc: setValue?: number|null",
      "0.locks": "JSDoc: locks?: object[]",
    },
    nullable: {
      "1.setValue": "JSDoc: setValue?: number|null",
    },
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
    optional: {
      "2": "JSDoc: opts? — необязательный аргумент",
      "2.lock": "JSDoc: lock? — необязательная порция (B-044)",
      "0.locks": "JSDoc: locks?: object[]",
    },
  });
  fuzzContract(applyCharLoss, {
    name: "applyCharLoss",
    calls: [[locked, 3], [{ base: 40, permLoss: 36, damage: 2, locks: [{ amount: 1, source: "x", until: "event" }] }, 5]],
    optional: {
      "0.locks": "JSDoc: locks?: object[]",
    },
  });
  fuzzContract(recoverCharDamage, {
    name: "recoverCharDamage",
    calls: [[locked, 3], [state, 10]],
    optional: {
      "0.locks": "JSDoc: locks?: object[]",
    },
  });
});

test("контракт: releaseWoundsHealed / unlockCharDamage", () => {
  fuzzContract(releaseWoundsHealed, {
    name: "releaseWoundsHealed",
    calls: [
      [locked, { damage: 0, crit: 0 }],
      [locked, { damage: 1, crit: 0 }],
    ],
    optional: {
      "0.locks": "JSDoc: locks?: object[]",
    },
  });
  fuzzContract(unlockCharDamage, {
    name: "unlockCharDamage",
    calls: [[locked, "rending"]],
    optional: {
      "0.locks": "JSDoc: locks?: object[]",
    },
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
    nullable: {
      "2": "JSDoc: condition — { op, value } | null (умолчание null, D-150)",
    },
    optional: {
      "2": "JSDoc: condition? — необязательный аргумент (default null)",
      "3": "JSDoc: mods? — необязательный аргумент (default {})",
      "3.halved": "JSDoc: halved?: boolean (умолчание false)",
      "3.setValue": "JSDoc: setValue?: number|null",
      "0.locks": "JSDoc: locks?: object[]",
    },
  });

  // D-150: condition не null/undefined и не запись {op,value} — RangeError (false/0/"" и т.п.)
  for (const bad of [false, 0, "", 1, "x"]) {
    assert.throws(
      () => applyPermanentCharSet(state, 20, bad),
      RangeError,
      `applyPermanentCharSet: condition=${String(bad)} — RangeError (D-150)`,
    );
  }

  fuzzContract(zeroCharEffect, {
    name: "zeroCharEffect",
    calls: [["ws", 0], ["t", 0], ["ag", 5], ["fel", 3]],
    // R1 (D-150): char — строка из перечня значений (не union типов). union удалён.
  });
});
