/**
 * Контракты экспортов initiative.mjs (B-064, D-148, C-078): значение, порядок, корректировки,
 * новые участники, переброс Мастера, раунд внезапности, «Штурм помещения», конец раунда,
 * всадник и скакун (OW-COMBAT-INITIATIVE). Списки optional/nullable/union — по JSDoc/карточке;
 * grants → effectiveSurprised (null — RangeError, R5/C-078).
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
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
    const FB0_0 = "JSDoc initiative.mjs:rollInitiative — поправки среды читаются сравнением === true";
  const FB0_1 = "JSDoc initiative.mjs:rollInitiative";
  const FB0_2 = "JSDoc initiative.mjs:rollInitiative — null = отсутствие";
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
    nullable: { ...ex(FB0_2, ["0.overload", "0.lowGrav", "0.highGrav"]) },
    optional: { ...ex(FB0_1, ["0.roll2", "0.fate",  "0.intB", "0.choose", "0.mods",
       ]), ...ex(FB0_1, ["0.overload", "0.lowGrav", "0.highGrav"]) },
    union: {
      "0.overload": { types: ["bool"], basis: FB0_0 },
      "0.lowGrav": { types: ["bool"], basis: FB0_0 },
      "0.highGrav": { types: ["bool"], basis: FB0_0 }
    }, // поправки среды читаются сравнением === true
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
     // rng обязателен при ничьей (delete — RangeError), читается только вызовом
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
    const FB5_0 = "JSDoc initiative.mjs:gmReinitiative";
  const FB5_1 = "JSDoc initiative.mjs:gmReinitiative — null = отсутствие";
  fuzzContract(gmReinitiative, {
    name: "gmReinitiative",
    calls: [
      [{ actors: [{ id: "А", agB: 2 }, { id: "Б", agB: 1 }], rolls: { А: { roll: 6 }, Б: 3 } }],
      [{ actors: [{ id: "А", agB: 2, roll2: 9 }], rolls: { А: { roll: 4, fate: true } }, surprised: ["А"] }], // доп. раунд внезапности
      [{ actors: [{ id: "А", agB: 2 }, { id: "Б", agB: 1, perB: 2 }], rolls: { А: 2, Б: 9 }, rng: seqRng() }], // ничья — rng
    ],
    nullable: { ...ex(FB5_1, ["0.rng"]) },
    optional: { ...ex(FB5_0, ["0.surprised", "0.actors.0.roll2",  "0.rolls.А.fate"]), ...ex(FB5_0, ["0.rng"]) },
     // rng обязателен при ничьей (delete — RangeError), читается только вызовом
  });
});

test("контракт: surpriseRoundActors", () => {
    const FB6_0 = "JSDoc initiative.mjs:surpriseRoundActors";
  fuzzContract(surpriseRoundActors, {
    name: "surpriseRoundActors",
    calls: [
      [{ actors: [{ id: "А", surprised: true }, { id: "Б", surprised: false }] }], // skip/acts
      [{ actors: [{ id: "А", surprised: true, grants: [{ kind: "surpriseExempt" }] }] }], // неограниченный грант — ходит
      [{ actors: [{ id: "А", surprised: true, grants: [{ kind: "surpriseExempt", scope: "meleeReactions" }] }] }], // ограниченный — нет
      [{ actors: [{ id: "А", surprised: true, grants: [] }] }],
    ],
    optional: { ...ex(FB6_0, ["0.actors.0.grants"]), ...ex(FB6_0, ["0.actors.0.grants.0.scope"]) },
     // scope читается сравнениями, не валидируется
  });
});

test("контракт: roomBreach / endOfRound / riderAndMount", () => {
  fuzzContract(roomBreach, {
    name: "roomBreach",
    calls: [
      [{ phase: "beforeRolls", charInit: 14, enemies: [{ id: "в1", init: 9 }, { id: "в2", init: 15 }] }], // [Ц22]
      [{ phase: "afterRolls" }], // ORDER_NOT_ALLOWED — до чтения charInit/enemies (D-149)
    ],
    
  });
    const FB8_0 = "JSDoc initiative.mjs:endOfRound — элемент — свободная запись { expire?: … }";
  const FB8_1 = "JSDoc initiative.mjs:endOfRound — поля «?» модели";
  const FB8_2 = "JSDoc initiative.mjs:endOfRound — null = отсутствие";
  fuzzContract(endOfRound, {
    name: "endOfRound",
    calls: [
      [{ effects: [{ expire: "endOfRound" }, { expire: "state" }, {}] }], // [Ц7]
      [{ effects: [] }],
    ],
    nullable: { ...ex(FB8_2, ["0.effects.0.expire"]) },
    optional: { ...ex(FB8_1, ["0.effects.0.expire"]) },
    union: {
      "0.effects.0.expire": { types: ["str"], basis: FB8_0 }
    }, // элемент — свободная запись { expire?: … }
  });
    const FB9_0 = "JSDoc initiative.mjs:riderAndMount";
  const FB9_1 = "JSDoc initiative.mjs:riderAndMount — null = отсутствие";
  fuzzContract(riderAndMount, {
    name: "riderAndMount",
    calls: [
      [{ rider: { id: "всадник", init: 11, agBInit: 2 }, mountId: "скакун" }], // [Ц25]
      [{ rider: { id: "всадник", init: 11 } }],
      [{ rider: { id: "всадник", init: 11, agBInit: 0 } }],
    ],
    nullable: { ...ex(FB9_1, ["0.rider.agBInit"]) },
    optional: { ...ex(FB9_0, ["0.mountId", "0.rider.agBInit"]) },
    union: {
      "0.rider.agBInit": { types: ["num"], basis: FB9_0 }
    }, // agBInit копируется как есть, не читается
  });
});
