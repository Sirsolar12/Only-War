/**
 * Контракты экспортов validate.mjs (B-064, D-148/D-150, C-075/C-082): каждая мутация корректного
 * вызова — RangeError. Помощники — общий слой всех вычислителей (OW-DATA-VALIDATE-помощники D-146 «а»).
 * Исключения — раздельно по виду мутации, каждое с основанием (D-150).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  optionalBool, requireObject, requireInt, requireRecord, optionalObject,
  optionalArray, requireArray, requireBool, assertTestResult,
} from "../../system/module/data/validate.mjs";

test("контракт: optionalBool", () => {
  fuzzContract(optionalBool, {
    name: "optionalBool",
    calls: [[true, "флаг"], [false, "флаг"], [undefined, "флаг"], [undefined, "флаг", true]],
    optional: { "2": "JSDoc: fallback — необязательный аргумент с умолчанием (default false)" },
  });
});

test("контракт: requireObject / requireRecord", () => {
  fuzzContract(requireObject, { name: "requireObject", calls: [[{}, "вход"]] });
  fuzzContract(requireRecord, { name: "requireRecord", calls: [[{}, "вход"]] });
});

test("контракт: requireInt", () => {
  fuzzContract(requireInt, {
    name: "requireInt",
    calls: [[5, "число"], [0, "число"], [5, "число", 5]],
    optional: { "2": "JSDoc: min — необязательный аргумент с умолчанием 0" },
  });
});

test("контракт: optionalObject / optionalArray", () => {
  fuzzContract(optionalObject, {
    name: "optionalObject",
    calls: [[{}, "вход"], [undefined, "вход"], [undefined, "вход", {}]],
    optional: { "2": "JSDoc: def — необязательный аргумент с умолчанием {}" },
  });
  fuzzContract(optionalArray, {
    name: "optionalArray",
    calls: [[[], "вход"], [undefined, "вход"], [undefined, "вход", []]],
    optional: { "2": "JSDoc: def — необязательный аргумент с умолчанием []" },
  });
});

test("контракт: requireArray / requireBool", () => {
  fuzzContract(requireArray, { name: "requireArray", calls: [[[], "вход"]] });
  fuzzContract(requireBool, { name: "requireBool", calls: [[true, "флаг"], [false, "флаг"]] });
});

test("контракт: assertTestResult (OW-CORE-DEGREES)", () => {
  fuzzContract(assertTestResult, {
    name: "assertTestResult",
    calls: [
      [{ success: true, dos: 2, dof: 0, extra: 1 }],
      [{ success: false, dos: 0, dof: 3, extra: 2 }],
    ],
    // nullable/union нет: все поля обязательны и однотипны (JSDoc TestResult)
  });
});
