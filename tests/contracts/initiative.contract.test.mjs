/**
 * Контракты экспортов initiative.mjs (B-064, D-148, C-078): значение, порядок, корректировки,
 * новые участники, переброс Мастера, раунд внезапности, «Штурм помещения», конец раунда,
 * всадник и скакун (OW-COMBAT-INITIATIVE). Списки optional/nullable/union — по JSDoc/карточке;
 * grants → effectiveSurprised (null — RangeError, R5/C-078).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  rollInitiative, initiativeOrder, adjustInitiative, addParticipant, gmReinitiative,
  surpriseRoundActors, roomBreach, endOfRound, riderAndMount,
} from "../../system/module/data/initiative.mjs";

/** Циклический rng с различными значениями — безопасен для переброса ничьей. */
const seqRng = () => {
  let i = 0;
  return () => (i = (i + 1) % 10) / 10;
};

const A = { id: "А", init: 12, agBInit: 2 };
const B = { id: "Б", init: 15, agBInit: 1 };
const C = { id: "В", init: 12, agBInit: 2 }; // ничья с А по init и agBInit

test("контракт: rollInitiative", () => {
  fuzzContract(rollInitiative, {
    name: "rollInitiative",
    calls: [
      [{ roll: 7, agB: 2 }],
      [{ roll: 3, roll2: 8, agB: 1 }], // «Молниеносные рефлексы» [Ц13]
      [{ roll: 5, agB: 2, fate: true }], // очко судьбы [Ц12]
      [{ roll: 5, agB: 1, perB: 3, choose: "per" }], // «Боевое чутьё» [Ц14]
      [{ roll: 5, agB: 2, intB: 1, choose: "ag" }],
      [{ roll: 6, agB: 2, overload: true, highGrav: true }], // среда [Ц17][Ц19]
      [{ roll: 6, agB: 1, lowGrav: true, mods: [{ source: "паранойя", value: 2 }, { source: "подогнанное", value: 1 }, { source: "паранойя", value: 5 }] }], // один источник — один раз
    ],
    optional: ["0.roll2", "0.fate", "0.perB", "0.intB", "0.choose", "0.mods",
      "0.mods.0.value", "0.mods.1.value", "0.mods.2.value"],
    union: ["0.mods.2.source", // дубликат источника отбрасывается до чтения значения
      "0.overload", "0.lowGrav", "0.highGrav"], // поправки среды читаются сравнением === true
  });
});

test("контракт: initiativeOrder", () => {
  fuzzContract(initiativeOrder, {
    name: "initiativeOrder",
    calls: [
      [{ actors: [{ ...A }, { ...B }] }], // без ничьей
    ],
  });
  fuzzContract(initiativeOrder, {
    name: "initiativeOrder",
    calls: [
      [{ actors: [{ ...A }, { ...B }, { ...C }], rng: seqRng() }], // ничья А/В — переброс к10 [Ц10]
      [{ actors: [{ ...A }, { ...C }], rng: seqRng() }],
    ],
    union: ["0.rng"], // rng обязателен при ничьей (delete — RangeError), читается только вызовом
  });
});

test("контракт: adjustInitiative / addParticipant", () => {
  fuzzContract(adjustInitiative, {
    name: "adjustInitiative",
    calls: [
      [{ actors: [{ ...A }, { ...B }], id: "Б", delta: -4 }], // шеф — −dos [Ц24]
      [{ actors: [{ ...A }, { ...B }], id: "А", delta: 3 }],
    ],
  });
  fuzzContract(addParticipant, {
    name: "addParticipant",
    calls: [
      [{ actors: [{ ...A }], participant: { id: "Г", init: 9, agBInit: 2 }, currentInit: 12, round: 2 }], // ход в этом раунде
      [{ actors: [{ ...A }], participant: { id: "Д", init: 20, agBInit: 1 }, currentInit: 12, round: 1 }], // уже прошло — следующий раунд
    ],
  });
});

test("контракт: gmReinitiative", () => {
  fuzzContract(gmReinitiative, {
    name: "gmReinitiative",
    calls: [
      [{ actors: [{ id: "А", agB: 2 }, { id: "Б", agB: 1 }], rolls: { А: { roll: 6 }, Б: 3 } }],
      [{ actors: [{ id: "А", agB: 2, roll2: 9 }], rolls: { А: { roll: 4, fate: true } }, surprised: ["А"] }], // доп. раунд внезапности
      [{ actors: [{ id: "А", agB: 2 }, { id: "Б", agB: 1, perB: 2 }], rolls: { А: 2, Б: 9 }, rng: seqRng() }], // ничья — rng
    ],
    optional: ["0.surprised", "0.actors.0.roll2", "0.actors.1.perB", "0.rolls.А.fate"],
    union: ["0.rng"], // rng обязателен при ничьей (delete — RangeError), читается только вызовом
  });
});

test("контракт: surpriseRoundActors", () => {
  fuzzContract(surpriseRoundActors, {
    name: "surpriseRoundActors",
    calls: [
      [{ actors: [{ id: "А", surprised: true }, { id: "Б", surprised: false }] }], // skip/acts
      [{ actors: [{ id: "А", surprised: true, grants: [{ kind: "surpriseExempt" }] }] }], // неограниченный грант — ходит
      [{ actors: [{ id: "А", surprised: true, grants: [{ kind: "surpriseExempt", scope: "meleeReactions" }] }] }], // ограниченный — нет
      [{ actors: [{ id: "А", surprised: true, grants: [] }] }],
    ],
    optional: ["0.actors.0.grants", "0.actors.1.grants"],
    union: ["0.actors.0.grants.0.scope"], // scope читается сравнениями, не валидируется
  });
});

test("контракт: roomBreach / endOfRound / riderAndMount", () => {
  fuzzContract(roomBreach, {
    name: "roomBreach",
    calls: [
      [{ phase: "beforeRolls", charInit: 14, enemies: [{ id: "в1", init: 9 }, { id: "в2", init: 15 }] }], // [Ц22]
      [{ phase: "afterRolls" }], // ORDER_NOT_ALLOWED — до чтения charInit/enemies (D-149)
    ],
    optional: ["0.charInit", "0.enemies"],
  });
  fuzzContract(endOfRound, {
    name: "endOfRound",
    calls: [
      [{ effects: [{ expire: "endOfRound" }, { expire: "state" }, {}] }], // [Ц7]
      [{ effects: [] }],
    ],
    union: ["0.effects.0.expire", "0.effects.2.expire"], // элемент — свободная запись { expire?: … }
  });
  fuzzContract(riderAndMount, {
    name: "riderAndMount",
    calls: [
      [{ rider: { id: "всадник", init: 11, agBInit: 2 }, mountId: "скакун" }], // [Ц25]
      [{ rider: { id: "всадник", init: 11 } }],
      [{ rider: { id: "всадник", init: 11, agBInit: 0 } }],
    ],
    optional: ["0.mountId", "0.rider.agBInit"],
    union: ["0.rider.agBInit"], // agBInit копируется как есть, не читается
  });
});
