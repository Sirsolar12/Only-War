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
    optional: ["0.weapon.twinLinked", "0.spray"],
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
    optional: ["0.weapon.twinLinked", "0.weapon.storm", "0.jam"],
    nullable: ["0.jam"],
    union: ["0.jam.forcedMiss"], // элементы исхода resolveJam, кроме forcedMiss, не читаются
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
    optional: ["0.carefulCare", "0.accelerated", "0.rapidReload", "0.reloadAdjust",
      "0.reloadAdjust.0.source"],
    union: ["0.weapon.class", "0.weapon.reload"], // reloadHalf класс не читает; reload — half|full|N|'-' (N — целое ≥ 1)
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
    optional: ["0.clumsy", "1.ogrynProof", "1.class", "2", "2.clumsyExempt", "2.clumsyExempt.classes"],
    nullable: ["1.class", "2.clumsyExempt.classes.0"], // optStr допускает null (по коду)
    union: ["2.clumsyExempt.classes.1"],
  });
});
