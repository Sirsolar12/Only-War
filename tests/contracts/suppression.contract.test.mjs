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
    optional: ["0.inArea", "0.comrade", "0.difficulty", "0.external", "0.external.0", "0.kriegDoctrine", "0.immune",
      "0.autoPass", "0.alreadyPinned", "0.engaged", "0.grants", "0.grants.0", "0.grants.0.kind",
      "0.grants.0.source", "0.round", "0.shooterId"],
    nullable: ["0.difficulty"], // difficulty ?? 0 у источника «other» (JSDoc «?»)
    union: ["0.inArea", "0.kriegDoctrine", "0.immune", "0.autoPass", "0.alreadyPinned", "0.engaged"],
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
    optional: ["0.external", "0.external.0", "0.kriegDoctrine", "0.grants", "0.grants.0",
      "0.grants.0.kind", "0.grants.0.source"],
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
    optional: ["0.isComrade"], // «?» — JSDoc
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
    optional: ["0.vigilant", "0.accatran", "0.per", "0.roll", "1.roll"],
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
    optional: ["0.condition"],
  });
});

test("контракт: overwatchTrigger", () => {
  fuzzContract(overwatchTrigger, {
    name: "overwatchTrigger",
    calls: [
      [{ actionCaps: [] }], // долгов нет — выстрел разрешён
      [{ actionCaps: [{ source: "savior", cap: "all" }] }], // Долг «Спасителя» — CAPPED
    ],
    optional: ["0.actionCaps", "0.actionCaps.0", "0.actionCaps.0.only"],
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
    optional: ["0.0.events", "0.1.events", "0.1.burstMode", "0.1"],
    union: ["0.0.events.0.type", "0.0.events.0.source"], // поля события — свободная форма JAMS (не jam → без изменений)
  });
});
