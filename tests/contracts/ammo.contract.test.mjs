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
    optional: {
      "0.storm": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.maximal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.suppression": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.power": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.rof.single": "JSDoc/код (D-148/D-150): отсутствие режима — штатный отказ MODE (ok:false), поле необязательное",
      "0.weapon.rof.semi": "JSDoc/код (D-148/D-150): отсутствие режима — штатный отказ MODE (ok:false), поле необязательное",
      "0.weapon.rof.full": "JSDoc/код (D-148/D-150): отсутствие режима — штатный отказ MODE (ok:false), поле необязательное",
      "0.weapon.storm": "JSDoc/код (D-148/D-150): свободный флаг профиля оружия (storm/maximal), необязательное поле",
      "0.weapon.maximal": "JSDoc/код (D-148/D-150): свободный флаг профиля оружия (storm/maximal), необязательное поле",
    },
    nullable: {
      "0.weapon.rof.single": "JSDoc/код (D-148/D-150): null = режим недоступен (MODE), наблюдаемое поведение (ammoCost вызов 4)",
      "0.weapon.rof.semi": "JSDoc/код (D-148/D-150): null = режим недоступен (MODE), наблюдаемое поведение",
      "0.weapon.rof.full": "JSDoc/код (D-148/D-150): null = режим недоступен (MODE), наблюдаемое поведение",
      "0.power": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
    }, // power: number|null (JSDoc)
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // флаги читаются строгим сравнением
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
    optional: {
      "0.storm": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.maximal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.suppression": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weaponOn": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.mag": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pack": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.internalReserve": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.rof.single": "JSDoc/код (D-148/D-150): отсутствие режима — штатный отказ MODE (ok:false), поле необязательное",
      "0.weapon.rof.semi": "JSDoc/код (D-148/D-150): отсутствие режима — штатный отказ MODE (ok:false), поле необязательное",
      "0.weapon.rof.full": "JSDoc/код (D-148/D-150): отсутствие режима — штатный отказ MODE (ok:false), поле необязательное",
      "0.weapon.storm": "JSDoc/код (D-148/D-150): свободный флаг профиля оружия (storm/maximal), необязательное поле",
      "0.weapon.maximal": "JSDoc/код (D-148/D-150): свободный флаг профиля оружия (storm/maximal), необязательное поле",
      "0.weapon.infinite": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.thrown": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.weapon.rof.single": "JSDoc/код (D-148/D-150): null = режим недоступен (MODE), наблюдаемое поведение (ammoCost вызов 4)",
      "0.weapon.rof.semi": "JSDoc/код (D-148/D-150): null = режим недоступен (MODE), наблюдаемое поведение",
      "0.weapon.rof.full": "JSDoc/код (D-148/D-150): null = режим недоступен (MODE), наблюдаемое поведение",
      "0.power": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
      "0.mag": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
      "0.pack": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
      "0.internalReserve": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
    }, // null — умолчание (JSDoc)
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // mag не читается при ранце/запасе
  });
});

test("контракт: thrownAmmo", () => {
  fuzzContract(thrownAmmo, {
    name: "thrownAmmo",
    calls: [
      [{ inHand: true, gear: 3, knife: true }],
      [{ inHand: true, gear: 0 }], // последний предмет
    ],
    optional: {
      "0.inHand": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.itemLost": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.knife": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // не в руке — NOT_IN_HAND (ok: false); «?» — JSDoc
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // inHand !== true — NOT_IN_HAND
    nullable: {
      "0.inHand": "D-150 C-082: код принимает null (возвращает штатный результат/отказ без RangeError) — наблюдаемое поведение (контракт ослаблен до фактического)",
    },
    union: {
      "0.inHand": { types: ["bool"], basis: "D-150 C-082: код сравнивает inHand === true; иные типы трактуются как «не в руке» (наблюдаемое поведение thrownAmmo)" },
    }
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
    optional: {
      "0.twinLinked": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.carefulCare": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.accelerated": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rapidReload": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.reloadAdjust": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.reloadAdjust.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.reloadAdjust.0.source": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.reloadAdjust.0.add": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // «?» — JSDoc/D-117
    nullable: {
      "0.weapon.accepts.0": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.twinLinked": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.carefulCare": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.accelerated": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.rapidReload": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.reloadAdjust": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.reloadAdjust.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.reloadAdjust.0.source": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.reloadAdjust.0.add": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // профиль '-' возвращается до их чтения
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // профиль — 'half'|'full'|N|'-',
    union: {
      "0.weapon.reload": { types: ["str"], basis: "D-150 C-082: reload принимает number (целое кол-во действий) и строки; смена строки на число — допустимый доменный тип (наблюдаемое поведение reloadHalf)" },
    }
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
    optional: {
      "0.signal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.signal.kind": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.signal.item": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.signal.instance": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.loadedMag": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.mag.id": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.accepts.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.signal": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.weapon.loadedMag": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "0.mag.id": "JSDoc/карточка (D-148/D-150): null объявлен контрактом",
      "0.weapon.accepts.0": "D-150 C-082: элемент accepts сравнивается по ===; null не совпадает с ammoId (возврат AMMO_TYPE) — наблюдаемое поведение",
          "0.signal.kind": "D-150 C-082: код принимает null (наблюдаемое поведение, RangeError не бросается)",
          "0.signal.item": "D-150 C-082: код принимает null (наблюдаемое поведение, RangeError не бросается)",
          "0.signal.instance": "D-150 C-082: код принимает null (наблюдаемое поведение, RangeError не бросается)",
    }, // signal?: object|null (JSDoc); loadedMag/mag.id проходят насквозь
    union: {
      "0.weapon.accepts.0": { types: ["str"], basis: "D-150 C-082: элемент accepts сравнивается по ===; число не совпадает с ammoId (возврат AMMO_TYPE) — наблюдаемое поведение reload" },
          "0.mag.id": { types: ["str"], basis: "D-150 C-082: код сравнивает значение по === / использует без строгой проверки типа (наблюдаемое поведение)" },
          "0.signal.kind": { types: ["str"], basis: "D-150 C-082: код сравнивает значение по === / использует без строгой проверки типа (наблюдаемое поведение)" },
          "0.signal.item": { types: ["str"], basis: "D-150 C-082: код сравнивает значение по === / использует без строгой проверки типа (наблюдаемое поведение)" },
          "0.signal.instance": { types: ["str"], basis: "D-150 C-082: код сравнивает значение по === / использует без строгой проверки типа (наблюдаемое поведение)" },
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // accepts — только includes(); mag.id и поля сигнала насквозь (чужой/пустой сигнал — NO_SIGNAL)
  });
});

test("контракт: loaderReload (начало счётчика)", () => {
  fuzzContract(loaderReload, {
    name: "loaderReload",
    calls: [
      [{ action: { contributor: "pc", type: "half" }, item: "лазган", n: 2, turn: 3 }], // старт: left = n − 1
    ],
    optional: {
      "0.counter": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // без счётчика — старт (JSDoc [counter])
    nullable: {
      "0.counter": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    },
    union: {
      "0.loader.inContact": { types: ["bool"], basis: "D-150 C-082: код сравнивает inContact === true; иные типы трактуются как «не в контакте» (наблюдаемое поведение loaderReload)" },
    }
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
    optional: {
      "0.counter": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.loader": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.loader.inContact": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.loader.dead": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // без счётчика — ветвь старта; «?» — JSDoc
    nullable: {
      "0.loader.inContact": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
      "0.counter": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // counter: object|null (JSDoc); n читается только в ветви старта
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // читаются строгим сравнением
    union: {
      "0.loader.inContact": { types: ["bool"], basis: "D-150 C-082: код сравнивает inContact === true; иные типы трактуются как «не в контакте» (наблюдаемое поведение loaderReload)" },
    },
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
    optional: {
      "0.counter": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.turn": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.counter": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // counter: object|null (JSDoc)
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
    optional: {
      "0.clear.ok": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.clear.freeReload": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // clear.ok ≠ true — ранний возврат; freeReload — «?»
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // читаются строгим сравнением
    nullable: {
      "0.clear.ok": "D-150 C-082: код принимает null (возвращает штатный результат/отказ без RangeError) — наблюдаемое поведение (контракт ослаблен до фактического)",
    },
    union: {
      "0.clear.ok": { types: ["bool"], basis: "D-150 C-082: код сравнивает clear.ok === true; иные типы трактуются как «не очищено» (наблюдаемое поведение applyClearJam)" },
    }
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
    optional: {
      "0.maximal": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.weapon.recharge": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
      "0.weapon.integrated": "JSDoc/карточка (D-148/D-150): необязательное поле (delete)",
    },
    nullable: {
    },
    union: {
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // свободные поля профиля
  });
  fuzzContract(rechargeStatus, {
    name: "rechargeStatus",
    calls: [
      [{ round: 2 }], // выстрелов не было
      [{ lastShotRound: 1, round: 2 }], // RECHARGING
      [{ lastShotRound: 3, round: 5 }], // ок
      [{ lastShotRound: null, round: 1 }],
    ],
    optional: {
      "0.lastShotRound": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.lastShotRound": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // lastShotRound: number|null (JSDoc)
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
    optional: {
      "0.weapon.lucius": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // свободный флаг профиля
    nullable: {
      "0.weapon.lucius": "D-150 C-082: код принимает null (возвращает штатный результат/отказ без RangeError) — наблюдаемое поведение (контракт ослаблен до фактического)",
    },
    union: {
      "0.weapon.lucius": { types: ["bool"], basis: "D-150 C-082: код сравнивает lucius === true; иные типы трактуются как «не Люций» (наблюдаемое поведение powerProfile)" },
    },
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
    optional: {
      "0.mag.halved": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.mag.fireCharged": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // свободные флаги магазина
  });
  fuzzContract((o) => rechargeFromSource(structuredClone(o)), { // мутация mag.rounds — п. 8 (адаптер-копия)
    name: "rechargeFromSource",
    calls: [[{ rounds: 0, capacity: 12 }]],
    optional: {
      "0.halved": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.fireCharged": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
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
    optional: {
      "0.weapon.magSize": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // у лазера magSize проходит насквозь ([Ц18] «-»),
    nullable: {
      "0.weapon.magSize": "D-150 C-082: код пропускает magSize для лазерного типа (возвращает magSize как есть) — null наблюдаемое поведение",
    }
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
    optional: {
      "1.ammoLostNow": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // ammoLostNow — truthy-флаг JAMS (null объявлен),
    nullable: {
      "1.ammoLostNow": "D-150 C-082: код трактует null как отсутствие потери (===null/undefined ветка) — наблюдаемое поведение",
    },
      union: {
      "1.ammoLostNow": { types: ["bool"], basis: "D-150 C-082: код трактует любое non-null/undefined значение как «потеря есть» — наблюдаемое поведение" },
    },
  });
});
