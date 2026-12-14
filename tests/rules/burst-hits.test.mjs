/**
 * Тест-кейсы карточки OW-COMBAT-BURST-HITS. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстура: где карточка задаёт только ступени, цель 90 и бросок подбираются под эти ступени.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { burstModifier, burstJammed, burstHits, burstZones, validateSpread } from "../../system/module/data/burst-hits.mjs";
import { hitLocation } from "../../system/module/data/hit-location.mjs";

/** Бросок с заданными ступенями при цели 90: dos k → 90 − 10(k − 1). */
const byDos = (dos, o) => burstHits({ target: 90, roll: 90 - 10 * (dos - 1), ...o });
const seq = (...v) => { const a = [...v]; return () => a.shift(); };
const L = 0.1, R = 0.9;

test("OW-COMBAT-BURST-HITS: кейсы 1–5, 23, 12–14, 16, 17 (число попаданий)", () => {
  assert.deepEqual([burstModifier("semi"), burstModifier("full")], [0, -10]);
  assert.equal(byDos(1, { mode: "semi", rof: 3 }).hits, 1, "1");
  assert.equal(byDos(3, { mode: "semi", rof: 3 }).hits, 2, "2");
  assert.equal(burstHits({ mode: "semi", rof: 3, target: 70, roll: 5 }).hits, 3, "3: 7 ступеней, RoF 3");
  assert.equal(byDos(4, { mode: "full", rof: 10 }).hits, 4, "4");
  assert.equal(byDos(6, { mode: "full", rof: 3 }).hits, 3, "5");
  assert.equal(byDos(4, { mode: "semi", rof: 5 }).hits, 2, "23");
  assert.equal(byDos(3, { mode: "full", rof: 10, storm: true }).hits, 6, "12");
  assert.equal(burstHits({ mode: "full", rof: 10, target: 70, roll: 5, storm: true }).hits, 10, "13");
  assert.equal(byDos(3, { mode: "semi", rof: 4, storm: true }).hits, 4, "14: 2 × 2");
  const r16 = byDos(2, { mode: "semi", rof: 3, extraHitDos: 1 });
  assert.deepEqual([r16.hits, r16.dos], [2, 2], "16: как при 3 ступенях, сами ступени не меняются");
  assert.throws(() => byDos(2, { mode: "full", rof: 0 }), RangeError, "17: режим недоступен");
  assert.deepEqual([byDos(1, { mode: "full", rof: 3 }).rof, byDos(1, { mode: "full", rof: 3, storm: true }).storm], [3, true], "сквозные rof/storm");
});

test("OW-COMBAT-BURST-HITS: кейсы 6, 8, 9, 15, 18, 19, 21 (осечки)", () => {
  assert.equal(burstHits({ mode: "semi", rof: 3, target: 110, roll: 94 }).jammed, true, "6");
  assert.deepEqual((({ jammed, hits, success }) => ({ jammed, hits, success }))(burstHits({ mode: "full", rof: 10, target: 110, roll: 95 })),
    { jammed: true, hits: 0, success: false }, "8: осечка — промах при любой цели");
  const r9 = burstHits({ mode: "semi", rof: 3, target: 110, roll: 93 });
  assert.deepEqual([r9.jammed, r9.success, r9.dos, r9.hits], [false, true, 2, 1], "9");
  const r15 = burstHits({ mode: "semi", rof: 3, target: 120, roll: 92, unreliable: true });
  assert.deepEqual([r15.jammed, r15.hits], [true, 0], "15");
  const r18 = burstHits({ mode: "full", rof: 10, target: 50, roll: 97, reliable: true });
  assert.deepEqual([r18.jammed, r18.success], [false, false], "18");
  const r19 = burstHits({ mode: "semi", rof: 3, target: 120, roll: 100, reliable: true });
  assert.deepEqual([r19.jammed, r19.hits], [true, 0], "19");
  assert.throws(() => burstJammed(50, { reliable: true, unreliable: true }), RangeError, "21");
  assert.throws(() => burstJammed(0), RangeError);
});

test("OW-COMBAT-BURST-HITS (Q-143 B1): 01 при цели ниже 1 — автоуспех с 1 СУ (D-014), 1 попадание, без осечки; 100 — осечка", () => {
  const full = burstHits({ mode: "full", rof: 5, roll: 1, target: 0 });
  assert.deepEqual([full.success, full.dos, full.jammed, full.hits], [true, 1, false, 1], "01 при цели 0");
  const semi = burstHits({ mode: "semi", rof: 3, roll: 1, target: 0 });
  assert.deepEqual([semi.success, semi.dos, semi.jammed, semi.hits], [true, 1, false, 1], "01 при цели 0, короткая");
  const j = burstHits({ mode: "semi", rof: 3, roll: 100, target: 110 });
  assert.deepEqual([j.success, j.jammed, j.hits], [false, true, 0], "100 — осечка (94–00), приоритет осечки");
  const jr = burstHits({ mode: "semi", rof: 3, roll: 100, target: 110, reliable: true });
  assert.deepEqual([jr.success, jr.jammed, jr.hits], [false, true, 0], "100 — осечка и у «Надёжного» (D-034)");
});

test("OW-COMBAT-BURST-HITS: кейсы 7, 10, 11, 22 (зоны по Таблице 8-2)", () => {
  assert.deepEqual(burstZones({ hits: 3, first: "body", rng: () => R }), ["body", "body", "rightArm"], "7");
  assert.deepEqual(burstZones({ hits: 8, first: "head", rng: () => L }),
    ["head", "head", "leftArm", "body", "leftArm", "body", "head", "head"], "10: заново с 1-й колонки");
  const first = hitLocation({ roll: 57 });
  assert.equal(first, "rightLeg", "11: 57 → 75");
  assert.deepEqual(burstZones({ hits: 6, first, rng: () => L }), ["rightLeg", "leftLeg", "body", "leftArm", "head", "body"], "11");
  assert.deepEqual(burstZones({ hits: 6, first, rng: seq(L), sideOverride: { 2: "right" } }),
    ["rightLeg", "rightLeg", "body", "leftArm", "head", "body"], "22: решение ГМ");
  assert.deepEqual(burstZones({ hits: 0, first: "body" }), []);
  assert.throws(() => burstZones({ hits: 2, first: "leg" }), RangeError);
  assert.throws(() => burstZones({ hits: 3, first: "body" }), RangeError, "нужна сторона");
});

test("OW-COMBAT-BURST-HITS (Q-143 B5): rng() — конечное число в [0, 1), иначе RangeError; first — только собственный ключ таблицы зон", () => {
  assert.throws(() => burstZones({ hits: 3, first: "body", rng: () => NaN }), RangeError, "NaN — не конечное");
  assert.deepEqual(burstZones({ hits: 3, first: "head", rng: () => 0 }), ["head", "head", "leftArm"], "граница 0 — левая");
  assert.deepEqual(burstZones({ hits: 3, first: "head", rng: () => 0.5 }), ["head", "head", "rightArm"], "граница 0.5 — правая");
  assert.throws(() => burstZones({ hits: 3, first: "head", rng: () => 1 }), RangeError, "граница 1 — вне [0, 1)");
  assert.throws(() => burstZones({ hits: 2, first: "toString" }), RangeError, "first — не собственный ключ");
});

test("OW-COMBAT-BURST-HITS: распределение попаданий (2 м / 5 м, не сложнее)", () => {
  assert.equal(validateSpread([{ primary: true }, { distance: 2 }, { primary: true }]), true);
  assert.throws(() => validateSpread([{ primary: true }, { distance: 3 }]), RangeError, "дальше 2 м");
  assert.equal(validateSpread([{ primary: true }, { distance: 5 }], { spreadRadius: 5 }), true, "«Свинцовый дождь»");
  assert.throws(() => validateSpread([{ primary: true }, { distance: 1, harder: true }]), RangeError, "сложнее");
  assert.throws(() => validateSpread([{ distance: 1 }]), RangeError, "первое — в изначальную");
});
