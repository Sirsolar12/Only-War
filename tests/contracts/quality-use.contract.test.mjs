/**
 * Контракты экспортов quality-use.mjs (B-064, D-148, C-078): «Спаренное» (бонус, доп. попадание,
 * перезарядка) и «Огриноустойчивое» (OW-COMBAT-QUALITY-USE). Списки optional/nullable/union — по
 * JSDoc/карточке; optStr допускает null по коду (класс/классы гранта) — nullable.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import { twinLinkedModifiers, twinLinkedHits, twinLinkedReload, canWield } from "../../system/module/data/quality-use.mjs";

test("контракт: twinLinkedModifiers", () => {
  fuzzContract(twinLinkedModifiers, {
    name: "twinLinkedModifiers",
    calls: [
      [{ weapon: { twinLinked: true }, barrelsFiring: 2 }], // +20
      [{ weapon: { twinLinked: true }, barrelsFiring: 1 }], // один ствол — нет
      [{ weapon: {}, barrelsFiring: 2 }], // нет «Спаренного»
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, spray: true }], // «Распыляющее» — нет
    ],
    optional: {
      "0.weapon.twinLinked": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.spray": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
});

test("контракт: twinLinkedHits", () => {
  fuzzContract(twinLinkedHits, {
    name: "twinLinkedHits",
    calls: [
      [{ weapon: { twinLinked: true, storm: true }, barrelsFiring: 2, hits: 3, dos: 2 }], // +2
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 1, dos: 3 }], // +1
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 2, dos: 1 }], // провал теста — нет
      [{ weapon: {}, barrelsFiring: 2, hits: 2, dos: 5 }], // нет «Спаренного»
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 2, dos: 2, jam: { forcedMiss: true } }], // осечка — 0
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 2, dos: 2, jam: { forcedMiss: false } }],
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 2, dos: 2, jam: null }], // JSDoc: или null
    ],
    optional: {
      "0.jam.forcedMiss": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.weapon.twinLinked": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.storm": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.jam": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "0.jam": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // элементы исхода resolveJam, кроме forcedMiss, не читаются
  });
});

test("контракт: twinLinkedReload", () => {
  fuzzContract(twinLinkedReload, {
    name: "twinLinkedReload",
    calls: [
      [{ weapon: { twinLinked: true, reload: 4 } }], // удвоение: 8 ЧД
      [{ weapon: { twinLinked: true, reload: 0 } }], // свободная — 0
      [{ weapon: { twinLinked: true, reload: 2, class: "heavy" }, carefulCare: true, accelerated: true }],
      [{ weapon: { twinLinked: true, reload: 6, class: "basic" }, rapidReload: true,
        reloadAdjust: [{ step: "profile", add: -1, source: "тест" }] }], // D-117
      [{ weapon: { twinLinked: true, reload: "half" } }], // ЧД → 2 ЧД
      [{ weapon: { twinLinked: true, reload: "-" } }], // техника — null
    ],
    optional: {
      "0.weapon.class": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043e\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u0435 \u043f\u043e\u043b\u044f (\u0432\u043e\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435 (\u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442 \u043e\u0441\u043b\u0430\u0431\u043b\u0435\u043d \u0434\u043e \u0444\u0430\u043a\u0442\u0438\u0447\u0435\u0441\u043a\u043e\u0433\u043e)",
      "0.carefulCare": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.accelerated": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rapidReload": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.reloadAdjust": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.reloadAdjust.0.source": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union) // reloadHalf класс не читает; reload — half|full|N|'-' (N — целое ≥ 1)
    nullable: {
      "0.weapon.class": "D-150 C-082: \u043a\u043e\u0434 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 null (\u0448\u0442\u0430\u0442\u043d\u044b\u0439 \u0440\u0435\u0437\u0443\u043b\u044c\u0442\u0430\u0442/\u043e\u0442\u043a\u0430\u0437 \u0431\u0435\u0437 RangeError) \u2014 \u043d\u0430\u0431\u043b\u044e\u0434\u0430\u0435\u043c\u043e\u0435 \u043f\u043e\u0432\u0435\u0434\u0435\u043d\u0438\u0435",
    },
    union: {
      "0.weapon.reload": { types: ["str"], basis: "D-150 C-082: reloadHalf принимает числовой N (целое >=1) как N ПД — числовая форма допустима по коду" },
    },
  });
});

test("контракт: canWield", () => {
  fuzzContract(canWield, {
    name: "canWield",
    calls: [
      [{ clumsy: true }, { class: "basic" }, {}], // CLUMSY
      [{ clumsy: true }, { ogrynProof: true, class: "basic" }, {}], // ok [Ц2]
      [{ clumsy: true }, { class: "heavy" }, { clumsyExempt: { classes: ["heavy"] } }], // ok — грант
      [{}, { class: "basic" }], // без «Неуклюжего»
      [{ clumsy: false }, { class: "melee" }, {}], // ok
    ],
    optional: {
      "0.clumsy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.ogrynProof": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.class": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2.clumsyExempt": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "2.clumsyExempt.classes": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
    nullable: {
      "1.class": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
      "2.clumsyExempt.classes.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // optStr допускает null (по коду)
    // union: удалён при конвертации C-082 (D-150: нужен types+basis; перечисления значений — не union)
  });
});
