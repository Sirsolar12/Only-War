/**
 * Контракты экспортов ammo.mjs (B-064, D-148, C-077): стоимость, источники боеприпасов,
 * перезарядка (в т. ч. заряжающим), интегрированное оружие (OW-COMBAT-AMMO). Списки
 * optional/nullable/union — по JSDoc/карточке; union — флаги свободного профиля, читаемые
 * строгим сравнением (`storm === true` и т. п.). Функции с мутацией по контракту
 * (`rounds`/`capacity`/`loadedMag` — D-101 «б»/«г», п. 8/9 карточки AMMO) получают адаптер
 * с глубокой копией: форму входа проверяет фаззер, саму мутацию фиксируют тесты карточки.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import {
  ammoCost, resolveAmmoDraw, thrownAmmo, reloadHalf, reload, loaderReload, loaderReset,
  applyClearJam, maximalShot, rechargeStatus, powerProfile, rechargeInFire,
  rechargeFromSource, fireChargedTraitChanges, integratedConnect, integratedDisconnect,
  integratedJamLoss,
} from "../../system/module/data/ammo.mjs";

const LASGUN = { rof: { single: true, semi: 1, full: 3 } }; // профиль-минимум: rof читает ammoCost
const WEAPON_FLAGS = ["0.weapon.storm", "0.weapon.maximal"]; // свободные флаги профиля (union)
const ROF_PATHS = ["0.weapon.rof.single", "0.weapon.rof.semi", "0.weapon.rof.full"]; // отсутствие режима — MODE (ok: false)

test("контракт: ammoCost", () => {
    const FB0_0 = "JSDoc ammo.mjs:ammoCost — флаги читаются строгим сравнением";
  const FB0_1 = "JSDoc ammo.mjs:ammoCost — power: number|null (JSDoc)";
  const FB0_2 = "JSDoc ammo.mjs:ammoCost";
  fuzzContract(ammoCost, {
    name: "ammoCost",
    calls: [
      [{ weapon: LASGUN, mode: "single" }],
      [{ weapon: LASGUN, mode: "burst" }],
      [{ weapon: LASGUN, mode: "full", storm: true }], // «Штурмовое» ×2
      [{ weapon: { ...LASGUN, maximal: true, storm: true }, mode: "full", maximal: true, power: "medium" }], // ×3 × 2
      [{ weapon: { ...LASGUN, rof: { single: null, semi: 1, full: 3 } }, mode: "single" }], // режим недоступен — MODE
    ],
    optional: { ...ex(FB0_2, ["0.storm", "0.maximal",  "0.power", ...ROF_PATHS, ...WEAPON_FLAGS]) },
    nullable: { ...ex(FB0_1, ["0.power"]), ...ex(FB0_2, ["0.weapon.storm", "0.weapon.maximal", "0.weapon.rof.single", "0.weapon.rof.semi", "0.weapon.rof.full"]) }, // power: number|null (JSDoc)
    union: {
      "0.weapon.storm": { types: ["bool"], basis: FB0_0 },
      "0.weapon.maximal": { types: ["bool"], basis: FB0_0 },
      "0.weapon.rof.single": { types: ["bool"], basis: FB0_0 },
      "0.weapon.rof.semi": { types: ["num"], basis: FB0_0 },
      "0.weapon.rof.full": { types: ["num"], basis: FB0_0 }
    }, // флаги читаются строгим сравнением
  });
});

test("контракт: resolveAmmoDraw", () => {
    const FB1_0 = "JSDoc ammo.mjs:resolveAmmoDraw — mag не читается при ранце/запасе";
  const FB1_1 = "JSDoc ammo.mjs:resolveAmmoDraw — null — умолчание (JSDoc)";
  const FB1_2 = "JSDoc ammo.mjs:resolveAmmoDraw";
  fuzzContract((o) => resolveAmmoDraw(structuredClone(o)), { // мутация rounds — D-101 «г» (адаптер-копия)
    name: "resolveAmmoDraw",
    calls: [
      [{ weapon: LASGUN, mode: "single" }], // нет источников — NO_AMMO
      [{ weapon: { ...LASGUN, infinite: true }, mode: "single" }], // ветвь 1 [Ц18]
      [{ weapon: LASGUN, mode: "burst", mag: { rounds: 5 } }], // ветвь 4
      [{ weapon: LASGUN, mode: "burst", pack: { rounds: 10 } }], // ветвь 3 — ранец
      [{ weapon: LASGUN, mode: "burst", weaponOn: false, internalReserve: { rounds: 5 } }], // ветвь 1а [Ц20]
      [{ weapon: LASGUN, mode: "burst", weaponOn: false }], // отключённое без запаса — NO_AMMO
    ],
    optional: { ...ex(FB1_2, [   "0.weaponOn", "0.mag", "0.pack", "0.internalReserve", "0.weapon.rof.single", "0.weapon.rof.semi", "0.weapon.rof.full", "0.weapon.infinite"]) },
    nullable: { ...ex(FB1_1, [ "0.mag", "0.pack", "0.internalReserve"]), ...ex(FB1_2, ["0.weapon.rof.single", "0.weapon.rof.semi", "0.weapon.rof.full", "0.weapon.infinite"]) }, // null — умолчание (JSDoc)
    union: {
      "0.weapon.rof.single": { types: ["bool"], basis: FB1_0 },
      "0.weapon.rof.semi": { types: ["num"], basis: FB1_0 },
      "0.weapon.rof.full": { types: ["num"], basis: FB1_0 },
      "0.weapon.infinite": { types: ["bool"], basis: FB1_0 }
    }, // mag не читается при ранце/запасе
  });
});

test("контракт: thrownAmmo", () => {
    const FB2_0 = "JSDoc ammo.mjs:thrownAmmo — inHand !== true — NOT_IN_HAND";
  const FB2_1 = "JSDoc ammo.mjs:thrownAmmo — не в руке — NOT_IN_HAND (ok: false); «?» — JSDoc";
  const FB2_2 = "JSDoc ammo.mjs:thrownAmmo — null = отсутствие";
  fuzzContract(thrownAmmo, {
    name: "thrownAmmo",
    calls: [
      [{ inHand: true, gear: 3, knife: true }],
      [{ inHand: true, gear: 0 }], // последний предмет
    ],
    nullable: { ...ex(FB2_2, ["0.inHand"]) },
    optional: { ...ex(FB2_1, ["0.inHand",  "0.knife"]) }, // не в руке — NOT_IN_HAND (ok: false); «?» — JSDoc
    union: {
      "0.inHand": { types: ["bool"], basis: FB2_0 }
    }, // inHand !== true — NOT_IN_HAND
  });
});

test("контракт: reloadHalf", () => {
    const FB3_0 = "JSDoc ammo.mjs:reloadHalf — профиль — 'half'|'full'|N|'-'";
  const FB3_1 = "JSDoc ammo.mjs:reloadHalf — «?» — JSDoc/D-117";
  fuzzContract(reloadHalf, {
    name: "reloadHalf",
    calls: [
      [{ weapon: { reload: "half" } }],
      [{ weapon: { reload: "full" }, accelerated: true }], // n − 1 → грант
      [{ weapon: { reload: 3 }, twinLinked: true, carefulCare: true }], // 2N → ×2 → +1
      [{ weapon: { reload: "-" } }], // техника — null
      [{ weapon: { reload: "full" }, reloadAdjust: [{ step: "profile", add: -1, source: "корректировка" }] }], // D-117
      [{ weapon: { reload: "full" }, rapidReload: true }], // floor(n / 2)
    ],
    optional: { ...ex(FB3_1, ["0.twinLinked", "0.carefulCare", "0.accelerated", "0.rapidReload",
      "0.reloadAdjust",  ]) }, // «?» — JSDoc/D-117
     // профиль '-' возвращается до их чтения
    union: {
      "0.weapon.reload": { types: ["str"], basis: FB3_0 }
    }, // профиль — 'half'|'full'|N|'-'
  });
});

test("контракт: reload", () => {
    const FB4_0 = "JSDoc ammo.mjs:reload — accepts — только includes(); mag.id и поля сигнала насквозь (чужой/пустой сигнал — NO_SIGNAL)";
  const FB4_1 = "JSDoc ammo.mjs:reload — signal?: object|null (JSDoc); loadedMag/mag.id проходят насквозь";
  const FB4_2 = "JSDoc ammo.mjs:reload";
  fuzzContract((o) => reload(structuredClone(o)), { // мутация weapon.loadedMag — D-101 «б» (адаптер-копия)
    name: "reload",
    calls: [
      [{ weapon: { id: "лазган", accepts: ["лазган"], loadedMag: null }, mag: { id: "м2", ammoId: "лазган", rounds: 10 },
        type: "half", signal: { kind: "actionResolved", item: "лазган" } }], // успех
      [{ weapon: { id: "лазган", accepts: ["лазган"] }, mag: { id: "м2", ammoId: "лазган", rounds: 0 },
        type: "extended", signal: { kind: "completed", instance: "лазган" } }], // EMPTY
      [{ weapon: { id: "лазган", accepts: ["лазган"] }, mag: { id: "м2", ammoId: "лазган", rounds: 5 }, type: "extended" }], // NOT_COMPLETED
      [{ weapon: { id: "лазган", accepts: ["другой"] }, mag: { id: "м2", ammoId: "лазган", rounds: 5 },
        type: "free", signal: { kind: "jamFreeReload" } }], // AMMO_TYPE
      [{ weapon: { id: "лазган", accepts: ["лазган"] }, mag: { id: "м2", ammoId: "лазган", rounds: 5 },
        type: "free", signal: { kind: "sharedCompleted", item: "другое" } }], // NO_SIGNAL (30e)
    ],
    optional: { ...ex(FB4_2, ["0.signal", "0.signal.kind", "0.signal.item", "0.signal.instance", "0.weapon.loadedMag", "0.mag.id"]) },
    nullable: { ...ex(FB4_1, ["0.signal",  "0.mag.id"]), ...ex(FB4_2, ["0.weapon.accepts.0", "0.signal.kind", "0.signal.item", "0.signal.instance"]) }, // signal?: object|null (JSDoc); loadedMag/mag.id проходят насквозь
    union: {
      "0.weapon.accepts.0": { types: ["str"], basis: FB4_0 },
      "0.mag.id": { types: ["str"], basis: FB4_0 },
      "0.signal.kind": { types: ["str"], basis: FB4_0 },
      "0.signal.item": { types: ["str"], basis: FB4_0 },
      "0.signal.instance": { types: ["str"], basis: FB4_0 }
    }, // accepts — только includes(); mag.id и поля сигнала насквозь (чужой/пустой сигнал — NO_SIGNAL)
  });
});

test("контракт: loaderReload (начало счётчика)", () => {
  fuzzContract(loaderReload, {
    name: "loaderReload",
    calls: [
      [{ action: { contributor: "pc", type: "half" }, item: "лазган", n: 2, turn: 3 }], // старт: left = n − 1
    ],
     // без счётчика — старт (JSDoc [counter])
    
  });
});

test("контракт: loaderReload (продолжение счётчика)", () => {
    const FB6_0 = "JSDoc ammo.mjs:loaderReload — читаются строгим сравнением";
  const FB6_1 = "JSDoc ammo.mjs:loaderReload — counter: object|null (JSDoc); n читается только в ветви старта";
  const FB6_2 = "JSDoc ammo.mjs:loaderReload";
  const FB6_3 = "JSDoc ammo.mjs:loaderReload — без счётчика — ветвь старта; «?» — JSDoc";
  fuzzContract(loaderReload, {
    name: "loaderReload",
    calls: [
      [{ action: { contributor: "pc", type: "half" }, item: "лазган", counter: { item: "лазган", left: 1, pcTurn: 2 }, turn: 3 }],
      [{ action: { contributor: "comrade", type: "full" }, item: "лазган", counter: { item: "лазган", left: 2, pcTurn: 2 },
        turn: 3, loader: { inContact: true } }], // вклад товарища
      [{ action: { contributor: "comrade", type: "half" }, item: "лазган", loader: { inContact: false }, turn: 1 }], // NOT_IN_CONTACT
    ],
    optional: { ...ex(FB6_3, ["0.counter", "0.loader", "0.loader.inContact"]) }, // без счётчика — ветвь старта; «?» — JSDoc
    nullable: { ...ex(FB6_1, ["0.counter"]), ...ex(FB6_2, ["0.loader.inContact"]) }, // counter: object|null (JSDoc); n читается только в ветви старта
    union: {
      "0.loader.inContact": { types: ["bool"], basis: FB6_0 }
    }, // читаются строгим сравнением
  });
});

test("контракт: loaderReset", () => {
    const FB7_0 = "JSDoc ammo.mjs:loaderReset — counter: object|null (JSDoc)";
  const FB7_1 = "JSDoc ammo.mjs:loaderReset";
  fuzzContract(loaderReset, {
    name: "loaderReset",
    calls: [
      [{ trigger: "pcAction", counter: { item: "лазган", left: 1, pcTurn: 2 } }], // сброс другим действием
      [{ trigger: "pcAction" }], // счётчика нет
      [{ trigger: "turnEnd", counter: { item: "лазган", left: 1, pcTurn: 5 }, turn: 3 }], // ход без вклада — сброс
      [{ trigger: "turnEnd", counter: { item: "лазган", left: 1, pcTurn: 3 }, turn: 3 }], // без сброса
    ],
    optional: { ...ex(FB7_1, ["0.counter"]) },
    nullable: { ...ex(FB7_0, ["0.counter"]) }, // counter: object|null (JSDoc)
  });
});

test("контракт: applyClearJam", () => {
    const FB8_0 = "JSDoc ammo.mjs:applyClearJam — читаются строгим сравнением";
  const FB8_1 = "JSDoc ammo.mjs:applyClearJam — clear.ok ≠ true — ранний возврат; freeReload — «?»";
  const FB8_2 = "JSDoc ammo.mjs:applyClearJam — null = отсутствие";
  fuzzContract((o) => applyClearJam(structuredClone(o)), { // мутация mag.rounds — п. 2 карточки JAMS (адаптер-копия)
    name: "applyClearJam",
    calls: [
      [{ mag: { rounds: 5 }, jam: { ammoLossOnClear: "all" }, clear: { ok: true } }], // rounds = 0
      [{ mag: { rounds: 5 }, jam: { ammoLossOnClear: "none" }, clear: { ok: true } }], // «Сторожевой»
      [{ mag: { rounds: 5 }, jam: {}, clear: { ok: false } }], // неудача — без изменений (loss не читается)
      [{ mag: { rounds: 5 }, jam: {}, clear: { ok: true, freeReload: true } }], // «Знаток стаб-оружия» −1 (loss не читается)
    ],
    nullable: { ...ex(FB8_2, ["0.clear.ok"]) },
    optional: { ...ex(FB8_1, ["0.clear.ok"]) }, // clear.ok ≠ true — ранний возврат; freeReload — «?»
    union: {
      "0.clear.ok": { types: ["bool"], basis: FB8_0 }
    }, // читаются строгим сравнением
  });
});

test("контракт: maximalShot / rechargeStatus", () => {
    const FB9_0 = "JSDoc ammo.mjs:maximalShot — свободные поля профиля";
  const FB9_1 = "JSDoc ammo.mjs:maximalShot";
  const FB9_2 = "JSDoc ammo.mjs:maximalShot — null = отсутствие";
  fuzzContract(maximalShot, {
    name: "maximalShot",
    calls: [
      [{ weapon: { recharge: true }, round: 3, maximal: true }],
      [{ weapon: { recharge: true, integrated: "connected" }, round: 3, maximal: true }], // подключённое теряет [Ц19]
      [{ weapon: {}, round: 2, maximal: true }], // без «Перезарядки» — null
    ],
    nullable: { ...ex(FB9_2, ["0.weapon.recharge", "0.weapon.integrated"]) },
    optional: { ...ex(FB9_1, ["0.maximal", "0.weapon.recharge", "0.weapon.integrated"]) },
    union: {
      "0.weapon.recharge": { types: ["bool"], basis: FB9_0 },
      "0.weapon.integrated": { types: ["str"], basis: FB9_0 }
    }, // свободные поля профиля
  });
    const FB10_0 = "JSDoc ammo.mjs:rechargeStatus — lastShotRound: number|null (JSDoc)";
  const FB10_1 = "JSDoc ammo.mjs:rechargeStatus";
  fuzzContract(rechargeStatus, {
    name: "rechargeStatus",
    calls: [
      [{ round: 2 }], // выстрелов не было
      [{ lastShotRound: 1, round: 2 }], // RECHARGING
      [{ lastShotRound: 3, round: 5 }], // ок
      [{ lastShotRound: null, round: 1 }],
    ],
    optional: { ...ex(FB10_1, ["0.lastShotRound"]) },
    nullable: { ...ex(FB10_0, ["0.lastShotRound"]) }, // lastShotRound: number|null (JSDoc)
  });
});

test("контракт: powerProfile", () => {
    const FB11_0 = "JSDoc ammo.mjs:powerProfile — свободный флаг профиля";
  const FB11_1 = "JSDoc ammo.mjs:powerProfile";
  const FB11_2 = "JSDoc ammo.mjs:powerProfile — null = отсутствие";
  fuzzContract(powerProfile, {
    name: "powerProfile",
    calls: [
      [{ weapon: { powerRegulation: true }, power: "low" }],
      [{ weapon: { powerRegulation: true }, power: "medium" }],
      [{ weapon: { powerRegulation: true, lucius: true }, power: "high" }], // «Люций № 98» — «Перегревающееся» [Ц17]
    ],
    nullable: { ...ex(FB11_2, ["0.weapon.lucius"]) },
    optional: { ...ex(FB11_1, ["0.weapon.lucius"]) },
    union: {
      "0.weapon.lucius": { types: ["bool"], basis: FB11_0 }
    }, // свободный флаг профиля
  });
});

test("контракт: rechargeInFire / rechargeFromSource / fireChargedTraitChanges", () => {
    const FB12_0 = "JSDoc ammo.mjs:rechargeInFire";
  fuzzContract((o) => rechargeInFire(structuredClone(o)), { // мутация mag — п. 8 (адаптер-копия)
    name: "rechargeInFire",
    calls: [
      [{ mag: { rounds: 2, capacity: 10 }, d100: 20 }], // уничтожена
      [{ mag: { rounds: 2, capacity: 10 }, d100: 50 }], // половина вверх, заполнение
      [{ mag: { rounds: 1, capacity: 4, halved: true }, d100: 90 }], // повторная — без уменьшения
    ],
    optional: { ...ex(FB12_0, ["0.mag.halved"]) },
     // свободные флаги магазина
  });
  fuzzContract((o) => rechargeFromSource(structuredClone(o)), { // мутация mag.rounds — п. 8 (адаптер-копия)
    name: "rechargeFromSource",
    calls: [[{ rounds: 0, capacity: 12 }]],
    
    
  });
  // форма выхода фиксируется обычным тестом карточки; фаззеру нечего мутировать (аргументов нет)
  fuzzContract(fireChargedTraitChanges, { name: "fireChargedTraitChanges", calls: [[]] });
});

test("контракт: integratedConnect / integratedDisconnect / integratedJamLoss", () => {
    const FB15_0 = "JSDoc ammo.mjs:integratedConnect — у лазера magSize проходит насквозь ([Ц18] «-»)";
  const FB15_1 = "JSDoc ammo.mjs:integratedConnect";
  const FB15_2 = "JSDoc ammo.mjs:integratedConnect — null = отсутствие";
  fuzzContract(integratedConnect, {
    name: "integratedConnect(laser)",
    calls: [
      [{ weapon: {}, kind: "laser" }], // Маг может быть «-» [Ц18]
      [{ weapon: { magSize: 20 }, kind: "laser" }],
    ],
    nullable: { ...ex(FB15_2, ["0.weapon.magSize"]) },
    optional: { ...ex(FB15_1, ["0.weapon.magSize"]) },
    union: {
      "0.weapon.magSize": { types: ["num"], basis: FB15_0 }
    }, // у лазера magSize проходит насквозь ([Ц18] «-»)
  });
  fuzzContract(integratedConnect, {
    name: "integratedConnect(flame/plasma/melta)",
    calls: [[{ weapon: { magSize: 20 }, kind: "flame" }]], // magSize × 2 [Ц19]
  });
  fuzzContract(integratedDisconnect, {
    name: "integratedDisconnect",
    calls: [[{ d10: 5 }]], // запас к10 + 4
  });
    const FB18_0 = "JSDoc ammo.mjs:integratedJamLoss — ammoLostNow — truthy-флаг JAMS (null объявлен)";
  const FB18_1 = "JSDoc ammo.mjs:integratedJamLoss";
  const FB18_2 = "JSDoc ammo.mjs:integratedJamLoss — null = отсутствие";
  fuzzContract((o, j) => integratedJamLoss(structuredClone(o), structuredClone(j)), { // мутация reserve.rounds — п. 9 (адаптер-копия)
    name: "integratedJamLoss",
    calls: [
      [{ rounds: 5 }, {}],
      [{ rounds: 5 }, { ammoLostNow: true }], // [Ц20]
    ],
    nullable: { ...ex(FB18_2, ["1.ammoLostNow"]) },
    optional: { ...ex(FB18_1, ["1.ammoLostNow"]) },
    union: {
      "1.ammoLostNow": { types: ["bool"], basis: FB18_0 }
    }, // ammoLostNow — truthy-флаг JAMS (null объявлен)
  });
});
