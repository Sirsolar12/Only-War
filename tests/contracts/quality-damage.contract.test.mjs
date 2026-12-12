/**
 * Контракты экспортов quality-damage.mjs (B-064, D-148, C-077): рейтинги особенностей, «Точное»,
 * кости попадания и замена источником (OW-COMBAT-QUALITY-DAMAGE). Списки optional/nullable/union —
 * по JSDoc/карточке.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  clampRating, reduceQualities, accurateTestModifiers, accurateBonusCount, resolveHit,
  replacementTarget,
} from "../../system/module/data/quality-damage.mjs";

const HIT_OUT = { pools: ["weapon", "weapon"], values: [3, 8] };

test("контракт: clampRating / reduceQualities", () => {
  fuzzContract(clampRating, {
    name: "clampRating",
    calls: [[5], [0], [13]], // 1…10
  });
  fuzzContract(reduceQualities, {
    name: "reduceQualities",
    calls: [
      [{ proven: [2, 3], primitive: [8, 6], felling: [4, 2] }], // max / min / max
      [{}], // без источников — null
    ],
    optional: ["0.proven", "0.primitive", "0.felling", "0.proven.0", "0.primitive.0", "0.felling.0"],
  });
});

test("контракт: accurateTestModifiers / accurateBonusCount", () => {
  fuzzContract(accurateTestModifiers, {
    name: "accurateTestModifiers",
    calls: [
      [{ accurate: true, ranged: true, aimApplied: true }], // +10
      [{ accurate: true, ranged: true, aimApplied: false }], // прицел не применён
      [{ accurate: false, ranged: false }], // без «Точного»
    ],
    optional: ["0.accurate", "0.ranged", "0.aimApplied", "0.mode"],
    union: ["0.accurate", "0.ranged", "0.aimApplied"], // optBool — необязательные (default false)
  });
  fuzzContract(accurateBonusCount, {
    name: "accurateBonusCount",
    calls: [
      [{ accurate: true, ranged: true, aimApplied: true, mode: "single", hit: true, weaponClass: "basic", dos: 4 }], // 2
      [{ accurate: true, ranged: true, aimApplied: true, mode: "single", hit: true, weaponClass: "pistol", accurateAsBasic: true, dos: 3 }], // 1
      [{ accurate: true, ranged: true, aimApplied: true, mode: "single", hit: false }], // промах — 0
      [{ accurate: false, ranged: false }], // без «Точного» — 0
    ],
    optional: ["0.accurate", "0.ranged", "0.aimApplied", "0.mode", "0.hit", "0.weaponClass",
      "0.accurateAsBasic", "0.dos"],
    nullable: ["0.dos"], // dos ?? 0
    union: ["0.accurate", "0.ranged", "0.aimApplied", "0.hit", "0.accurateAsBasic"],
  });
});

test("контракт: resolveHit (обычная атака / «Разрывное»)", () => {
  fuzzContract(resolveHit, {
    name: "resolveHit",
    calls: [
      [{ profile: { n: 1, s: 10 }, rolls: [5], ranged: true, aimApplied: false, mode: "single",
        weaponClass: "basic", hit: true, t: 40 }], // одна кость
      [{ profile: { n: 2, s: 10 }, rolls: [2, 9, 5], tearing: true, ranged: true, aimApplied: false,
        mode: "single", weaponClass: "basic", hit: true, t: 40 }], // «Разрывное» — лишняя кость
      [{ profile: { n: 1, s: 10 }, rolls: [4, 7, 1], tearing: true, tearingExtra: 1, ranged: true,
        aimApplied: false, mode: "single", weaponClass: "basic", hit: true, t: 40 }], // цепное «Разрывное»
    ],
    optional: ["0.tearing", "0.tearingExtra", "0.accurate", "0.ranged" /* требуется boolean — см. ниже */,
      "0.proven", "0.proven.0", "0.primitive", "0.primitive.0", "0.felling", "0.ut",
      "0.accurateRolls", "0.accurateRolls.0", "0.sourceSet", "0.sourceSet.pool", "0.sourceSet.index",
      "0.orderDie", "0.orderDie.raw", "0.weaponClass", "0.mode"],
    nullable: ["0.felling", "0.ut", "0.sourceSet", "0.orderDie", "0.accurateRolls.0"],
    union: ["0.tearing"],
  });
});

test("контракт: resolveHit («Точное» с доп. костями)", () => {
  fuzzContract(resolveHit, {
    name: "resolveHit",
    calls: [
      [{ profile: { n: 1, s: 10 }, rolls: [5], ranged: true, aimApplied: true, accurate: true,
        mode: "single", hit: true, weaponClass: "basic", dos: 4, accurateRolls: [7, 2], t: 40 }], // 2 доп. кости
      [{ profile: { n: 1, s: 10 }, rolls: [5], ranged: true, aimApplied: true, accurate: true,
        mode: "single", hit: true, accurateAsBasic: true, dos: 3,
        accurateRolls: [6], t: 40 }], // «Точное как базовое» без weaponClass (1 доп. кость)
    ],
    optional: ["0.accurateAsBasic", "0.proven", "0.primitive", "0.felling", "0.ut",
      "0.sourceSet", "0.orderDie"],
    nullable: ["0.felling", "0.ut", "0.sourceSet", "0.orderDie"],
  });
});

test("контракт: replacementTarget", () => {
  fuzzContract(replacementTarget, {
    name: "replacementTarget",
    calls: [
      [HIT_OUT, 0], // weapon → замена кости урона
      [{ pools: ["weapon", "accurate"], values: [3, 8] }, 0], // вторая кость — «Точное», damageIndex 0
    ],
    optional: [],
  });
});
