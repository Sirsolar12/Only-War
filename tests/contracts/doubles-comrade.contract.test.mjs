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
    optional: {
      "0.comrades": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.totalHits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rng": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.comrades.0.playingDead": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: resolveDouble (перенаправление)", () => {
  const RD = { inContact: true, reachable: true, protected: false };
  fuzzContract(resolveDouble, {
    name: "resolveDouble",
    calls: [
      { args: [{ roll: 11, target: 50, comrades: [{ ...RD }], rng: seqRng() }] }, // товарищу первое попадание (totalHits = 1)
      { args: [{ roll: 22, target: 50, totalHits: 2, comrades: [{ ...RD }], rng: seqRng() }] }, // + зоны цели
      { args: [{ roll: 11, target: 50, comrades: [{ ...RD, protected: true }], rng: seqRng() }] }, // «Прячься за меня!»
      { args: [{ roll: 22, target: 50, comrades: [{ ...RD, playingDead: true }], rng: seqRng() }] }, // не «11» — в персонажа
      { args: [{ roll: 11, target: 50, comrades: [{ inContact: true, reachable: false, protected: false }], rng: seqRng() }],
        optional: { "0.rng": "D-150 R5/R4: пул пуст (недосягаем) — rng не вызывается, отсутствие допустимо на этой ветке (D-039)" },
        nullable: { "0.rng": "D-150 R5/R4: пул пуст (недосягаем) — rng не вызывается, null допустим на этой ветке (D-039)" },
        union: { "0.rng": { types: ["str","num","bool","recordToArray","arrayToRecord"], basis: "D-150 R5/R4: пул пуст (недосягаем) — rng не вызывается, тип не проверяется на этой ветке (D-039)" } } }, // недосягаем
    ],
    optional: {
      "0.totalHits": "JSDoc/карточка (D-148/D-150): totalHits? — число попаданий, по умолчанию 1",
      "0.comrades": "JSDoc/карточка (D-148/D-150): comrades? — по умолчанию [] (нет товарищей)",
      "0.comrades.0.playingDead": "JSDoc/карточка (D-148/D-150): playingDead? — необязательный bool (по умолчанию нет, D-132/ORDERS п.1.9)",
    },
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
    optional: {
      "1": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.gmInstantKill": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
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
