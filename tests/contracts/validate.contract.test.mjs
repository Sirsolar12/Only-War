/**
 * Контракты экспортов validate.mjs (B-064, D-148, D-152, C-088): режим module — ожидания
 * по JSDoc (вход валидатора — `unknown`, D-153 п. 2). Помощники — общий слой всех
 * вычислителей (OW-DATA-VALIDATE-помощники D-146 «а»); `name` — непустая строка.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  optionalBool, requireObject, requireInt, requireRecord, optionalObject,
  optionalArray, requireArray, requireBool, assertTestResult,
} from "../../system/module/data/validate.mjs";

test("контракт: optionalBool", () => {
  fuzzContract(optionalBool, {
    module: "system/module/data/validate.mjs",
    name: "optionalBool",
    calls: [[true, "флаг"], [false, "флаг"], [undefined, "флаг"], [undefined, "флаг", true]],
     // fallback — необязательный аргумент с умолчанием (JSDoc)
  });
});

test("контракт: requireObject / requireRecord", () => {
  fuzzContract(requireObject, { name: "requireObject", calls: [[{}, "вход"]] });
  fuzzContract(requireRecord, { name: "requireRecord", calls: [[{}, "вход"]] });
});

test("контракт: requireInt", () => {
  fuzzContract(requireInt, {
    module: "system/module/data/validate.mjs",
    name: "requireInt",
    calls: [[5, "число"], [0, "число"], [5, "число", 5]],
     // min — необязательный аргумент с умолчанием 0 (JSDoc)
  });
});

test("контракт: optionalObject / optionalArray", () => {
  fuzzContract(optionalObject, {
    module: "system/module/data/validate.mjs",
    name: "optionalObject",
    calls: [[{}, "вход"], [undefined, "вход"], [undefined, "вход", {}]],
    
  });
  fuzzContract(optionalArray, {
    module: "system/module/data/validate.mjs",
    name: "optionalArray",
    calls: [[[], "вход"], [undefined, "вход"], [undefined, "вход", []]],
    
  });
});

test("контракт: requireArray / requireBool", () => {
  fuzzContract(requireArray, { name: "requireArray", calls: [[[], "вход"]] });
  fuzzContract(requireBool, { name: "requireBool", calls: [[true, "флаг"], [false, "флаг"]] });
});

test("контракт: assertTestResult (OW-CORE-DEGREES)", () => {
  fuzzContract(assertTestResult, {
    module: "system/module/data/validate.mjs",
    name: "assertTestResult",
    calls: [
      [{ success: true, dos: 2, dof: 0, extra: 1 }],
      [{ success: false, dos: 0, dof: 3, extra: 2 }],
    ],
    // nullable/union нет: все поля обязательны и однотипны (JSDoc TestResult)
  });
});
