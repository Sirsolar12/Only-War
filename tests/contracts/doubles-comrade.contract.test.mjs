/**
 * Контракты экспортов doubles-comrade.mjs (B-064, D-148, C-078): дубль на костях, перенаправление
 * попадания товарищу, состояние товарища, площадное задевание (OW-COMBAT-DOUBLES-COMRADE).
 * Списки optional/nullable/union — по JSDoc/карточке; признаки товарища — обязательные boolean
 * (тест 21 карточки). totalHits — null ≠ умолчанию 1 (R5/C-078, D-146).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import { isDouble, resolveDouble, applyComradeHit, blastComrades } from "../../system/module/data/doubles-comrade.mjs";

/** Циклический rng с различимыми значениями — безопасен для перебросов ничьей/сторон. */
export const seqRng = () => {
  let i = 0;
  return () => (i = (i + 1) % 10) / 10;
};

test("контракт: isDouble", () => {
  fuzzContract(isDouble, {
    name: "isDouble",
    calls: [[42], [11], [99], [100], [1], [22]],
  });
});

test("контракт: resolveDouble (без выбора товарища)", () => {
  fuzzContract(resolveDouble, {
    name: "resolveDouble",
    calls: [
      [{ roll: 42, target: 50 }], // не дубль — попадание цели
      [{ roll: 95, target: 50 }], // провал теста
      [{ roll: 11, target: 50 }], // дубль, но товарищей нет — в персонажа, rng не вызывается
      [{ roll: 33, target: 20 }], // дубль при провале — не работает
      [{ roll: 22, target: 50, totalHits: 3 }], // не дубль: characterHits = totalHits
    ],
    optional: ["0.comrades", "0.totalHits", "0.rng", "0.comrades.0.playingDead"],
  });
});

test("контракт: resolveDouble (перенаправление)", () => {
  const RD = { inContact: true, reachable: true, protected: false };
  fuzzContract(resolveDouble, {
    name: "resolveDouble",
    calls: [
      [{ roll: 11, target: 50, comrades: [{ ...RD }], rng: seqRng() }], // товарищу первое попадание (totalHits = 1)
      [{ roll: 22, target: 50, totalHits: 2, comrades: [{ ...RD }], rng: seqRng() }], // + зоны цели
      [{ roll: 11, target: 50, comrades: [{ ...RD, protected: true }], rng: seqRng() }], // «Прячься за меня!»
      [{ roll: 22, target: 50, comrades: [{ ...RD, playingDead: true }], rng: seqRng() }], // не «11» — в персонажа
      [{ roll: 11, target: 50, comrades: [{ inContact: true, reachable: false, protected: false }], rng: seqRng() }], // недосягаем
    ],
    optional: ["0.totalHits", "0.comrades", "0.comrades.0.playingDead"],
    union: ["0.comrades.0.playingDead", "0.rng"], // playingDead сравнивается === true; rng не вызывается на пустом пуле
  });
});

test("контракт: applyComradeHit / blastComrades", () => {
  fuzzContract(applyComradeHit, {
    name: "applyComradeHit",
    calls: [
      ["healthy"],
      ["wounded"],
      ["dead"],
      ["healthy", { gmInstantKill: true }],
      ["wounded", {}],
      ["dead", { gmInstantKill: false }],
    ],
    optional: ["1", "1.gmInstantKill"],
  });
  fuzzContract(blastComrades, {
    name: "blastComrades",
    calls: [
      [{ comrades: [{ inContact: true, reachable: true, protected: false },
        { inContact: true, reachable: true, protected: true }] }], // задет + защищён
      [{ comrades: [] }],
    ],
  });
});
