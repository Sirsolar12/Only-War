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
    optional: {
      "0.roll2": "JSDoc/карточка (D-148/D-150): roll2? — второй d10 («Молниеносные рефлексы»)",
      "0.fate": "JSDoc/карточка (D-148/D-150): fate? — очко судьбы на инициативу",
      "0.perB": "JSDoc/карточка (D-148/D-150): perB? — бонус Восприятия («Боевое чутьё»)",
      "0.intB": "JSDoc/карточка (D-148/D-150): intB? — бонус Интеллекта",
      "0.choose": "JSDoc/карточка (D-148/D-150): choose? — выбор характеристики (ag/per/int)",
      "0.mods": "JSDoc/карточка (D-148/D-150): mods? — внешние модификаторы инициативы",
      "0.mods.0.value": "JSDoc/карточка (D-148/D-150): value? — значение мода",
      "0.mods.1.value": "JSDoc/карточка (D-148/D-150): value? — значение мода",
      "0.mods.2.value": "JSDoc/карточка (D-148/D-150): value? — значение мода",
      "0.overload": "JSDoc/карточка (D-148/D-150): overload? — перегрузка (среда) [Ц17]",
      "0.highGrav": "JSDoc/карточка (D-148/D-150): highGrav? — высокая гравитация [Ц17]",
      "0.lowGrav": "JSDoc/карточка (D-148/D-150): lowGrav? — низкая гравитация [Ц19]",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // поправки среды читаются сравнением === true
    nullable: {
      "0.overload": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    }});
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
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // rng обязателен при ничьей (delete — RangeError), читается только вызовом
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
      { args: [{ actors: [{ id: "А", agB: 2 }, { id: "Б", agB: 1, perB: 2 }], rolls: { А: 2, Б: 9 }, rng: seqRng() }],
        optional: { "0.rng": "D-150 R5/R4: в этом вызове ничьи нет (итоги 4 и 10) — rng не используется, отсутствие допустимо" },
        nullable: { "0.rng": "D-150 R5/R4: в этом вызове ничьи нет — rng не используется, null допустим" },
        union: { "0.rng": { types: ["str","num","bool","recordToArray","arrayToRecord"], basis: "D-150 R5/R4: в этом вызове ничьи нет — rng не используется, тип не проверяется" } } },
    ],
    optional: {
      "0.surprised": "JSDoc/карточка (D-148/D-150): surprised? — список id для доп. раунда внезапности",
      "0.actors.0.roll2": "JSDoc/карточка (D-148/D-150): roll2? — второй d10 («Молниеносные рефлексы»)",
      "0.actors.1.perB": "JSDoc/карточка (D-148/D-150): perB? — бонус Восприятия",
      "0.rolls.А.fate": "JSDoc/карточка (D-148/D-150): fate? — очко судьбы на инициативу",
    },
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
    optional: {
      "0.actors.0.grants": "JSDoc/карточка (D-148/D-150): grants? — гранты участника (surpriseExempt)",
      "0.actors.1.grants": "JSDoc/карточка (D-148/D-150): grants? — гранты участника (surpriseExempt)",
      "0.actors.0.grants.0.scope": "JSDoc/карточка (D-148/D-150): scope? — ограничение гранта surpriseExempt (отсутствие = неограниченный)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // scope читается сравнениями, не валидируется
  });
});

test("контракт: roomBreach / endOfRound / riderAndMount", () => {
  fuzzContract(roomBreach, {
    name: "roomBreach",
    calls: [
      [{ phase: "beforeRolls", charInit: 14, enemies: [{ id: "в1", init: 9 }, { id: "в2", init: 15 }] }], // [Ц22]
      [{ phase: "afterRolls" }], // ORDER_NOT_ALLOWED — до чтения charInit/enemies (D-149)
    ],
    optional: {
      "0.effects.0.expire": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.charInit": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.enemies": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(endOfRound, {
    name: "endOfRound",
    calls: [
      [{ effects: [{ expire: "endOfRound" }, { expire: "state" }, {}] }], // [Ц7]
      [{ effects: [] }],
    ],
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // элемент — свободная запись { expire?: … },
    optional: {
      "0.effects.0.expire": "D-150 C-082: эффект без expire не попадает в фильтр endOfRound и сохраняется — наблюдаемое поведение",
    },
      nullable: {
      "0.effects.0.expire": "D-150 C-082: код сравнивает expire с 'endOfRound'; null не матчится — наблюдаемое поведение",
    },
  });
  fuzzContract(riderAndMount, {
    name: "riderAndMount",
    calls: [
      [{ rider: { id: "всадник", init: 11, agBInit: 2 }, mountId: "скакун" }], // [Ц25]
      [{ rider: { id: "всадник", init: 11 } }],
      [{ rider: { id: "всадник", init: 11, agBInit: 0 } }],
    ],
    optional: {
      "0.effects.0.expire": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.mountId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rider.agBInit": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // agBInit копируется как есть, не читается
      nullable: {
      "0.rider.agBInit": "D-150 C-082: код использует agBInit ?? 0 (null допускается) — наблюдаемое поведение",
    },
      union: {
      "0.rider.agBInit": { types: ["num"], basis: "D-150 C-082: agBInit проходит насквозь без type-check (код использует ?? 0 только для mount) — наблюдаемое поведение" },
    },
  });
});
