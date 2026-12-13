/**
 * Контракты экспортов suppression.mjs (B-064, D-148, C-077): подавление огнём, «Подавлен»,
 * контроль сектора (OW-COMBAT-SUPPRESSION). Списки optional/nullable/union — по JSDoc/карточке.
 * Условно обязательные поля (`burstMode` у suppressingFire, `round`/`shooterId` при провале,
 * `roll` у обеих сторон состязательного) не входят в optional: их фикстуры имеют их, удаление —
 * RangeError по контракту.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  pinningTest, pinningRecovery, pinnedState, pinnedDbModifiers, pinnedMove, overwatchOrder,
  declareAreaAction, overwatchTrigger, suppressionBurstMode,
} from "../../system/module/data/suppression.mjs";

test("контракт: pinningTest", () => {
  fuzzContract(pinningTest, {
    name: "pinningTest",
    calls: [
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", rolls: [60], round: 1, shooterId: "s" }], // провал → pinned {round, shooterId}
      [{ wp: 25, source: "suppressingFire", burstMode: "fullAuto", rolls: [60, 30], grants: [{ kind: "rerollPinning", source: "nerves" }], round: 2, shooterId: "s" }], // провал, переброс грантом — тоже провал → pinned
      [{ wp: 35, source: "overwatch", rolls: [60], round: 1, shooterId: "s" }], // средний +0 — провал → pinned
      [{ wp: 35, source: "other", difficulty: -10, rolls: [30], round: 1, shooterId: "s" }], // прочее — difficulty источника, провал → pinned
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", inArea: false }], // вне области — броска не нужно
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", immune: true }], // иммунитет — без броска
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", autoPass: true }], // автопройденный
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", alreadyPinned: true }], // уже подавлен — noChange, броска не нужно
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", kriegDoctrine: true, external: [{ source: "waaagh", value: 30 }], rolls: [60], round: 1, shooterId: "s" }], // криганцы — штраф сложности отброшен; провал → pinned
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", comrade: { inArea: true, pinned: false, immune: false, autoPass: true, engaged: false }, rolls: [60], round: 1, shooterId: "s" }], // сервитор — followsController
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", comrade: { inArea: true, pinned: false, immune: false, autoPass: false, engaged: false }, rolls: [60], round: 1, shooterId: "s" }], // товарищ — исход по броску персонажа, провал → pinned
      [{ wp: 25, source: "suppressingFire", burstMode: "semiAuto", engaged: true }], // в контакте — noChange
    ],
    optional: {
      "0.inArea": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.comrade": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.difficulty": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.kriegDoctrine": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.immune": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.autoPass": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.alreadyPinned": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.engaged": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants.0.kind": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants.0.source": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.round": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.shooterId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.difficulty": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // difficulty ?? 0 у источника «other» (JSDoc «?»)
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
  });
});

test("контракт: pinningRecovery", () => {
  fuzzContract(pinningRecovery, {
    name: "pinningRecovery",
    calls: [
      [{ wp: 25, inCover: true, notFiredUpon: false, rolls: [30] }], // +30, провал
      [{ wp: 25, inCover: false, notFiredUpon: true, rolls: [20] }], // успех — снято
      [{ wp: 25, inCover: false, notFiredUpon: false, rolls: [99, 30], grants: [{ kind: "rerollPinning", source: "nerves" }] }], // переброс грантом — успех переброса
      [{ wp: 25, inCover: false, notFiredUpon: false, rolls: [10] }], // +0, успех
    ],
    optional: {
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.kriegDoctrine": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants.0.kind": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.grants.0.source": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: pinnedState / pinnedDbModifiers / pinnedMove", () => {
  fuzzContract(pinnedState, {
    name: "pinnedState",
    calls: [
      [{ inCover: true, coverNearby: false, isComrade: false }], // stayInCover
      [{ inCover: true, coverNearby: false }], // isComrade? — умолчание false (JSDoc)
      [{ inCover: false, coverNearby: true, isComrade: false }], // seekCover
      [{ inCover: false, coverNearby: false, isComrade: false }], // withdraw
      [{ inCover: true, coverNearby: false, isComrade: true }], // товарищ в укрытии — бюджет не ограничен
      [{ inCover: false, coverNearby: true, isComrade: true }],
    ],
    optional: {
      "0.isComrade": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // «?» — JSDoc
  });
  // форма выхода фиксируется обычным тестом карточки; фаззеру нечего мутировать (аргументов нет)
  fuzzContract(pinnedDbModifiers, { name: "pinnedDbModifiers", calls: [[]] });
  fuzzContract(pinnedMove, {
    name: "pinnedMove",
    calls: [
      [{ engagesEnemy: false }],
      [{ engagesEnemy: true }], // PINNED_ENGAGE
    ],
  });
});

test("контракт: overwatchOrder", () => {
  fuzzContract(overwatchOrder, {
    name: "overwatchOrder",
    calls: [
      [{ ag: 30, vigilant: true, per: 40 }, { ag: 25 }], // Восприятие выше — ow без теста
      [{ ag: 30 }, { ag: 35 }], // other выше
      [{ ag: 30 }, { ag: 30 }], // равные — состязательный без бросков (outcome null)
      [{ ag: 30, roll: 40 }, { ag: 30, roll: 50 }], // other выиграл тест
      [{ ag: 30, accatran: true, roll: 40 }, { ag: 30, roll: 50 }], // «Аккатран» +10 — ow выиграл
      [{ ag: 30, roll: 99 }, { ag: 30, roll: 98 }], // оба провалились — переброс обоими
    ],
    optional: {
      "0.vigilant": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.accatran": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.per": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.roll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: declareAreaAction", () => {
  fuzzContract(declareAreaAction, {
    name: "declareAreaAction",
    calls: [
      [{ kind: "overwatch", arcDeg: 45, action: "standardAttack", condition: "враг в секторе" }],
      [{ kind: "overwatch", arcDeg: 90, action: "fullAuto" }], // «Недреманное око» [Ц31]
      [{ kind: "suppressingFire", arcDeg: 45 }], // режим разрешается при выстреле
    ],
    optional: {
      "0.condition": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: overwatchTrigger", () => {
  fuzzContract(overwatchTrigger, {
    name: "overwatchTrigger",
    calls: [
      [{ actionCaps: [] }], // долгов нет — выстрел разрешён
      [{ actionCaps: [{ source: "savior", cap: "all" }] }], // Долг «Спасителя» — CAPPED
    ],
    optional: {
      "0.actionCaps": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.actionCaps.0.only": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: suppressionBurstMode", () => {
  fuzzContract(suppressionBurstMode, {
    name: "suppressionBurstMode",
    calls: [
      [[{ burstMode: "semiAuto", events: [] }]], // выстрелил без осечки — тесты есть
      [[{ burstMode: "fullAuto", events: [{ type: "jam", source: "attack" }] }]], // осечка — тестов нет
      [[{ burstMode: "semiAuto", events: [] }, { burstMode: "fullAuto", events: [] }]], // полная очередь — fullAuto
      [[{ burstMode: "semiAuto" }]], // events — отсутствие = []
    ],
    optional: {
      "0.0.events.0.type": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.0.events": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.1.events": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.1.burstMode": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.1": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    
      "0.0.events.0.source": "D-150 C-082: source читается сравнениями; отсутствие не вызывает RangeError — наблюдаемое поведение",},
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // поля события — свободная форма JAMS (не jam → без изменений)
    nullable: {
      "0.0.events.0.type": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    
      "0.0.events.0.source": "D-150 C-082: source читается сравнениями; null не матчится — наблюдаемое поведение",},
    union: {
      "0.0.events.0.type": { types: ["str"], basis: "D-150 C-082: код сравнивает type по === со строками; число не матчится — наблюдаемое поведение" },
    
      "0.0.events.0.source": { types: ["str"], basis: "D-150 C-082: source сравнивается по ===; число не матчится — наблюдаемое поведение" },},
  });
});
