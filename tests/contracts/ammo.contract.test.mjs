/**
 * Контракты экспортов ammo.mjs (B-064, D-148, C-077): стоимость, источники боеприпасов,
 * перезарядка (в т. ч. заряжающим), интегрированное оружие (OW-COMBAT-AMMO). Списки
 * optional/nullable/union — по JSDoc/карточке; union — флаги свободного профиля, читаемые
 * строгим сравнением (`storm === true` и т. п.). Функции с мутацией по контракту
 * (`rounds`/`capacity`/`loadedMag` — D-101 «б»/«г», п. 8/9 карточки AMMO) получают адаптер
 * с глубокой копией: форму входа проверяет фаззер, саму мутацию фиксируют тесты карточки.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  ammoCost, resolveAmmoDraw, thrownAmmo, reloadHalf, reload, loaderReload, loaderReset,
  applyClearJam, maximalShot, rechargeStatus, powerProfile, rechargeInFire,
  rechargeFromSource, fireChargedTraitChanges, integratedConnect, integratedDisconnect,
  integratedJamLoss,
} from "../../system/module/data/ammo.mjs";

const LASGUN = { rof: { single: true, semi: 1, full: 3 } }; // профиль-минимум: rof читает ammoCost
const WEAPON_FLAGS = ["0.weapon.storm", "0.weapon.maximal"]; // свободные флаги профиля (union)
const ROF_PATHS = ["0.weapon.rof.single", "0.weapon.rof.semi", "0.weapon.rof.full"]; // отсутствие режима — MODE (ok: false)
const ROF_UNION = ["0.weapon.rof.single", "0.weapon.rof.semi", "0.weapon.rof.full"]; // чужой режим не читается

test("контракт: ammoCost", () => {
  fuzzContract(ammoCost, {
    name: "ammoCost",
    calls: [
      [{ weapon: LASGUN, mode: "single" }],
      [{ weapon: LASGUN, mode: "burst" }],
      [{ weapon: LASGUN, mode: "full", storm: true }], // «Штурмовое» ×2
      [{ weapon: { ...LASGUN, maximal: true, storm: true }, mode: "full", maximal: true, power: "medium" }], // ×3 × 2
      [{ weapon: { ...LASGUN, rof: { single: null, semi: 1, full: 3 } }, mode: "single" }], // режим недоступен — MODE
    ],
    optional: ["0.storm", "0.maximal", "0.suppression", "0.power", ...ROF_PATHS, ...WEAPON_FLAGS],
    nullable: ["0.power"], // power: number|null (JSDoc)
    union: [...WEAPON_FLAGS, ...ROF_UNION], // флаги читаются строгим сравнением
  });
});

test("контракт: resolveAmmoDraw", () => {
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
    optional: ["0.storm", "0.maximal", "0.suppression", "0.weaponOn", "0.mag", "0.pack", "0.internalReserve", ...ROF_PATHS,
      ...WEAPON_FLAGS, "0.weapon.infinite", "0.weapon.thrown"],
    nullable: ["0.power", "0.mag", "0.pack", "0.internalReserve"], // null — умолчание (JSDoc)
    union: [...WEAPON_FLAGS, ...ROF_UNION, "0.weapon.infinite", "0.weapon.thrown", "0.mag"], // mag не читается при ранце/запасе
  });
});

test("контракт: thrownAmmo", () => {
  fuzzContract(thrownAmmo, {
    name: "thrownAmmo",
    calls: [
      [{ inHand: true, gear: 3, knife: true }],
      [{ inHand: true, gear: 0 }], // последний предмет
    ],
    optional: ["0.inHand", "0.itemLost", "0.knife"], // не в руке — NOT_IN_HAND (ok: false); «?» — JSDoc
    union: ["0.inHand"], // inHand !== true — NOT_IN_HAND
  });
});

test("контракт: reloadHalf", () => {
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
    optional: ["0.twinLinked", "0.carefulCare", "0.accelerated", "0.rapidReload",
      "0.reloadAdjust", "0.reloadAdjust.0", "0.reloadAdjust.0.source", "0.reloadAdjust.0.add"], // «?» — JSDoc/D-117
    nullable: ["0.twinLinked", "0.carefulCare", "0.accelerated", "0.rapidReload",
      "0.reloadAdjust", "0.reloadAdjust.0", "0.reloadAdjust.0.source", "0.reloadAdjust.0.add"], // профиль '-' возвращается до их чтения
    union: ["0.weapon.reload"], // профиль — 'half'|'full'|N|'-'
  });
});

test("контракт: reload", () => {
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
    optional: ["0.signal", "0.signal.kind", "0.signal.item", "0.signal.instance", "0.weapon.loadedMag", "0.mag.id", "0.weapon.accepts.0"],
    nullable: ["0.signal", "0.weapon.loadedMag", "0.mag.id"], // signal?: object|null (JSDoc); loadedMag/mag.id проходят насквозь
    union: ["0.weapon.accepts.0", "0.mag.id", "0.signal.kind", "0.signal.item", "0.signal.instance"], // accepts — только includes(); mag.id и поля сигнала насквозь (чужой/пустой сигнал — NO_SIGNAL)
  });
});

test("контракт: loaderReload (начало счётчика)", () => {
  fuzzContract(loaderReload, {
    name: "loaderReload",
    calls: [
      [{ action: { contributor: "pc", type: "half" }, item: "лазган", n: 2, turn: 3 }], // старт: left = n − 1
    ],
    optional: ["0.counter"], // без счётчика — старт (JSDoc [counter])
    nullable: ["0.counter"],
  });
});

test("контракт: loaderReload (продолжение счётчика)", () => {
  fuzzContract(loaderReload, {
    name: "loaderReload",
    calls: [
      [{ action: { contributor: "pc", type: "half" }, item: "лазган", counter: { item: "лазган", left: 1, pcTurn: 2 }, turn: 3 }],
      [{ action: { contributor: "comrade", type: "full" }, item: "лазган", counter: { item: "лазган", left: 2, pcTurn: 2 },
        turn: 3, loader: { inContact: true } }], // вклад товарища
      [{ action: { contributor: "comrade", type: "half" }, item: "лазган", loader: { inContact: false }, turn: 1 }], // NOT_IN_CONTACT
    ],
    optional: ["0.counter", "0.loader", "0.loader.inContact", "0.loader.dead"], // без счётчика — ветвь старта; «?» — JSDoc
    nullable: ["0.counter"], // counter: object|null (JSDoc); n читается только в ветви старта
    union: ["0.loader.inContact", "0.loader.dead"], // читаются строгим сравнением
  });
});

test("контракт: loaderReset", () => {
  fuzzContract(loaderReset, {
    name: "loaderReset",
    calls: [
      [{ trigger: "pcAction", counter: { item: "лазган", left: 1, pcTurn: 2 } }], // сброс другим действием
      [{ trigger: "pcAction" }], // счётчика нет
      [{ trigger: "turnEnd", counter: { item: "лазган", left: 1, pcTurn: 5 }, turn: 3 }], // ход без вклада — сброс
      [{ trigger: "turnEnd", counter: { item: "лазган", left: 1, pcTurn: 3 }, turn: 3 }], // без сброса
    ],
    optional: ["0.counter", "0.turn"],
    nullable: ["0.counter"], // counter: object|null (JSDoc)
  });
});

test("контракт: applyClearJam", () => {
  fuzzContract((o) => applyClearJam(structuredClone(o)), { // мутация mag.rounds — п. 2 карточки JAMS (адаптер-копия)
    name: "applyClearJam",
    calls: [
      [{ mag: { rounds: 5 }, jam: { ammoLossOnClear: "all" }, clear: { ok: true } }], // rounds = 0
      [{ mag: { rounds: 5 }, jam: { ammoLossOnClear: "none" }, clear: { ok: true } }], // «Сторожевой»
      [{ mag: { rounds: 5 }, jam: {}, clear: { ok: false } }], // неудача — без изменений (loss не читается)
      [{ mag: { rounds: 5 }, jam: {}, clear: { ok: true, freeReload: true } }], // «Знаток стаб-оружия» −1 (loss не читается)
    ],
    optional: ["0.clear.ok", "0.clear.freeReload"], // clear.ok ≠ true — ранний возврат; freeReload — «?»
    union: ["0.clear.ok", "0.clear.freeReload"], // читаются строгим сравнением
  });
});

test("контракт: maximalShot / rechargeStatus", () => {
  fuzzContract(maximalShot, {
    name: "maximalShot",
    calls: [
      [{ weapon: { recharge: true }, round: 3, maximal: true }],
      [{ weapon: { recharge: true, integrated: "connected" }, round: 3, maximal: true }], // подключённое теряет [Ц19]
      [{ weapon: {}, round: 2, maximal: true }], // без «Перезарядки» — null
    ],
    optional: ["0.maximal", "0.weapon.recharge", "0.weapon.integrated"],
    union: ["0.weapon.recharge", "0.weapon.integrated"], // свободные поля профиля
  });
  fuzzContract(rechargeStatus, {
    name: "rechargeStatus",
    calls: [
      [{ round: 2 }], // выстрелов не было
      [{ lastShotRound: 1, round: 2 }], // RECHARGING
      [{ lastShotRound: 3, round: 5 }], // ок
      [{ lastShotRound: null, round: 1 }],
    ],
    optional: ["0.lastShotRound"],
    nullable: ["0.lastShotRound"], // lastShotRound: number|null (JSDoc)
  });
});

test("контракт: powerProfile", () => {
  fuzzContract(powerProfile, {
    name: "powerProfile",
    calls: [
      [{ weapon: { powerRegulation: true }, power: "low" }],
      [{ weapon: { powerRegulation: true }, power: "medium" }],
      [{ weapon: { powerRegulation: true, lucius: true }, power: "high" }], // «Люций № 98» — «Перегревающееся» [Ц17]
    ],
    optional: ["0.weapon.lucius"],
    union: ["0.weapon.lucius"], // свободный флаг профиля
  });
});

test("контракт: rechargeInFire / rechargeFromSource / fireChargedTraitChanges", () => {
  fuzzContract((o) => rechargeInFire(structuredClone(o)), { // мутация mag — п. 8 (адаптер-копия)
    name: "rechargeInFire",
    calls: [
      [{ mag: { rounds: 2, capacity: 10 }, d100: 20 }], // уничтожена
      [{ mag: { rounds: 2, capacity: 10 }, d100: 50 }], // половина вверх, заполнение
      [{ mag: { rounds: 1, capacity: 4, halved: true }, d100: 90 }], // повторная — без уменьшения
    ],
    optional: ["0.mag.halved", "0.mag.fireCharged"],
    union: ["0.mag.halved", "0.mag.fireCharged"], // свободные флаги магазина
  });
  fuzzContract((o) => rechargeFromSource(structuredClone(o)), { // мутация mag.rounds — п. 8 (адаптер-копия)
    name: "rechargeFromSource",
    calls: [[{ rounds: 0, capacity: 12 }]],
    optional: ["0.halved", "0.fireCharged"],
    union: ["0.halved", "0.fireCharged"],
  });
  // форма выхода фиксируется обычным тестом карточки; фаззеру нечего мутировать (аргументов нет)
  fuzzContract(fireChargedTraitChanges, { name: "fireChargedTraitChanges", calls: [[]] });
});

test("контракт: integratedConnect / integratedDisconnect / integratedJamLoss", () => {
  fuzzContract(integratedConnect, {
    name: "integratedConnect(laser)",
    calls: [
      [{ weapon: {}, kind: "laser" }], // Маг может быть «-» [Ц18]
      [{ weapon: { magSize: 20 }, kind: "laser" }],
    ],
    optional: ["0.weapon.magSize"],
    union: ["0.weapon.magSize"], // у лазера magSize проходит насквозь ([Ц18] «-»)
  });
  fuzzContract(integratedConnect, {
    name: "integratedConnect(flame/plasma/melta)",
    calls: [[{ weapon: { magSize: 20 }, kind: "flame" }]], // magSize × 2 [Ц19]
  });
  fuzzContract(integratedDisconnect, {
    name: "integratedDisconnect",
    calls: [[{ d10: 5 }]], // запас к10 + 4
  });
  fuzzContract((o, j) => integratedJamLoss(structuredClone(o), structuredClone(j)), { // мутация reserve.rounds — п. 9 (адаптер-копия)
    name: "integratedJamLoss",
    calls: [
      [{ rounds: 5 }, {}],
      [{ rounds: 5 }, { ammoLostNow: true }], // [Ц20]
    ],
    optional: ["1.ammoLostNow"],
    union: ["1.ammoLostNow"], // ammoLostNow — truthy-флаг JAMS (null объявлен)
  });
});
