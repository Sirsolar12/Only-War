/**
 * Контракты экспортов suppression.mjs (B-064, D-148, C-077): подавление огнём, «Подавлен»,
 * контроль сектора (OW-COMBAT-SUPPRESSION). Списки optional/nullable/union — по JSDoc/карточке.
 * Условно обязательные поля (`burstMode` у suppressingFire, `round`/`shooterId` при провале,
 * `roll` у обеих сторон состязательного) не входят в optional: их фикстуры имеют их, удаление —
 * RangeError по контракту.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  pinningTest, pinningRecovery, pinnedState, pinnedDbModifiers, pinnedMove, overwatchOrder,
  declareAreaAction, overwatchTrigger, suppressionBurstMode,
} from "../../system/module/data/suppression.mjs";

test("контракт: pinningTest", () => {
    const FB0_0 = "JSDoc suppression.mjs:pinningTest — difficulty ?? 0 у источника «other» (JSDoc «?»)";
  const FB0_1 = "JSDoc suppression.mjs:pinningTest";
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
    optional: { ...ex(FB0_1, [ "0.comrade", "0.difficulty", "0.external",  "0.kriegDoctrine", 
         "0.grants",  
       ]) },
    nullable: { ...ex(FB0_0, ["0.difficulty"]) }, // difficulty ?? 0 у источника «other» (JSDoc «?»)
    
  });
});

test("контракт: pinningRecovery", () => {
    const FB1_0 = "JSDoc suppression.mjs:pinningRecovery";
  fuzzContract(pinningRecovery, {
    name: "pinningRecovery",
    calls: [
      [{ wp: 25, inCover: true, notFiredUpon: false, rolls: [30] }], // +30, провал
      [{ wp: 25, inCover: false, notFiredUpon: true, rolls: [20] }], // успех — снято
      [{ wp: 25, inCover: false, notFiredUpon: false, rolls: [99, 30], grants: [{ kind: "rerollPinning", source: "nerves" }] }], // переброс грантом — успех переброса
      [{ wp: 25, inCover: false, notFiredUpon: false, rolls: [10] }], // +0, успех
    ],
    optional: { ...ex(FB1_0, [   "0.grants", 
      ]) },
  });
});

test("контракт: pinnedState / pinnedDbModifiers / pinnedMove", () => {
    const FB2_0 = "JSDoc suppression.mjs:pinnedState — «?» — JSDoc";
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
    optional: { ...ex(FB2_0, ["0.isComrade"]) }, // «?» — JSDoc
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
    const FB5_0 = "JSDoc suppression.mjs:overwatchOrder";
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
    optional: { ...ex(FB5_0, ["0.vigilant", "0.accatran",  ]) },
  });
});

test("контракт: declareAreaAction", () => {
    const FB6_0 = "JSDoc suppression.mjs:declareAreaAction";
  fuzzContract(declareAreaAction, {
    name: "declareAreaAction",
    calls: [
      [{ kind: "overwatch", arcDeg: 45, action: "standardAttack", condition: "враг в секторе" }],
      [{ kind: "overwatch", arcDeg: 90, action: "fullAuto" }], // «Недреманное око» [Ц31]
      [{ kind: "suppressingFire", arcDeg: 45 }], // режим разрешается при выстреле
    ],
    optional: { ...ex(FB6_0, ["0.condition"]) },
  });
});

test("контракт: overwatchTrigger", () => {
    const FB7_0 = "JSDoc suppression.mjs:overwatchTrigger";
  fuzzContract(overwatchTrigger, {
    name: "overwatchTrigger",
    calls: [
      [{ actionCaps: [] }], // долгов нет — выстрел разрешён
      [{ actionCaps: [{ source: "savior", cap: "all" }] }], // Долг «Спасителя» — CAPPED
    ],
    optional: { ...ex(FB7_0, ["0.actionCaps", ]) },
  });
});

test("контракт: suppressionBurstMode", () => {
    const FB8_0 = "JSDoc suppression.mjs:suppressionBurstMode — поля события — свободная форма JAMS (не jam → без изменений)";
  const FB8_1 = "JSDoc suppression.mjs:suppressionBurstMode";
  const FB8_2 = "JSDoc suppression.mjs:suppressionBurstMode — null = отсутствие";
  fuzzContract(suppressionBurstMode, {
    name: "suppressionBurstMode",
    calls: [
      [[{ burstMode: "semiAuto", events: [] }]], // выстрелил без осечки — тесты есть
      [[{ burstMode: "fullAuto", events: [{ type: "jam", source: "attack" }] }]], // осечка — тестов нет
      [[{ burstMode: "semiAuto", events: [] }, { burstMode: "fullAuto", events: [] }]], // полная очередь — fullAuto
      [[{ burstMode: "semiAuto" }]], // events — отсутствие = []
    ],
    nullable: { ...ex(FB8_2, ["0.0.events.0.type", "0.0.events.0.source"]) },
    optional: { ...ex(FB8_1, ["0.0.events",  ]), ...ex(FB8_1, ["0.0.events.0.type", "0.0.events.0.source"]) },
    union: {
      "0.0.events.0.type": { types: ["str"], basis: FB8_0 },
      "0.0.events.0.source": { types: ["str"], basis: FB8_0 }
    }, // поля события — свободная форма JAMS (не jam → без изменений)
  });
});
