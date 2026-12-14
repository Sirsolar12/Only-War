/**
 * Контракты экспортов quality-use.mjs (B-064, D-148, C-078): «Спаренное» (бонус, доп. попадание,
 * перезарядка) и «Огриноустойчивое» (OW-COMBAT-QUALITY-USE). Списки optional/nullable/union — по
 * JSDoc/карточке; optStr допускает null по коду (класс/классы гранта) — nullable.
 */
import { test } from "node:test";
import { fuzzContract, ex } from "../helpers/contract-fuzz.mjs";
import { twinLinkedModifiers, twinLinkedHits, twinLinkedReload, canWield } from "../../system/module/data/quality-use.mjs";

test("контракт: twinLinkedModifiers", () => {
    const FB0_0 = "JSDoc quality-use.mjs:twinLinkedModifiers";
  fuzzContract(twinLinkedModifiers, {
    name: "twinLinkedModifiers",
    calls: [
      [{ weapon: { twinLinked: true }, barrelsFiring: 2 }], // +20
      [{ weapon: { twinLinked: true }, barrelsFiring: 1 }], // один ствол — нет
      [{ weapon: {}, barrelsFiring: 2 }], // нет «Спаренного»
      [{ weapon: { twinLinked: true }, barrelsFiring: 2, spray: true }], // «Распыляющее» — нет
    ],
    optional: { ...ex(FB0_0, ["0.weapon.twinLinked", "0.spray"]) },
  });
});

test("контракт: twinLinkedHits", () => {
    const FB1_0 = "JSDoc quality-use.mjs:twinLinkedHits";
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
    optional: { ...ex(FB1_0, ["0.weapon.twinLinked", "0.weapon.storm", "0.jam"]), ...ex(FB1_0, ["0.jam.forcedMiss"]) },
    nullable: { ...ex(FB1_0, ["0.jam"]) },
     // элементы исхода resolveJam, кроме forcedMiss, не читаются
  });
});

test("контракт: twinLinkedReload", () => {
    const FB2_0 = "JSDoc quality-use.mjs:twinLinkedReload — reloadHalf класс не читает; reload — half|full|N|'-' (N — целое ≥ 1)";
  const FB2_1 = "JSDoc quality-use.mjs:twinLinkedReload";
  const FB2_2 = "JSDoc quality-use.mjs:twinLinkedReload — null = отсутствие";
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
    nullable: { ...ex(FB2_2, ["0.weapon.class"]) },
    optional: { ...ex(FB2_1, ["0.carefulCare", "0.accelerated", "0.rapidReload", "0.reloadAdjust"]), ...ex(FB2_1, ["0.weapon.class"]) },
    union: {
      "0.weapon.class": { types: ["str"], basis: FB2_0 },
      "0.weapon.reload": { types: ["str"], basis: FB2_0 }
    }, // reloadHalf класс не читает; reload — half|full|N|'-' (N — целое ≥ 1)
  });
});

test("контракт: canWield", () => {
    const FB3_0 = "JSDoc quality-use.mjs:canWield — optStr допускает null (по коду)";
  const FB3_1 = "JSDoc quality-use.mjs:canWield";
  fuzzContract(canWield, {
    name: "canWield",
    calls: [
      [{ clumsy: true }, { class: "basic" }, {}], // CLUMSY
      [{ clumsy: true }, { ogrynProof: true, class: "basic" }, {}], // ok [Ц2]
      [{ clumsy: true }, { class: "heavy" }, { clumsyExempt: { classes: ["heavy"] } }], // ok — грант
      [{}, { class: "basic" }], // без «Неуклюжего»
      [{ clumsy: false }, { class: "melee" }, {}], // ok
    ],
    optional: { ...ex(FB3_1, ["0.clumsy", "1.ogrynProof", "1.class",  "2.clumsyExempt"]) },
    nullable: { ...ex(FB3_0, ["1.class", "2.clumsyExempt.classes.0"]) }, // optStr допускает null (по коду)
    
  });
});
