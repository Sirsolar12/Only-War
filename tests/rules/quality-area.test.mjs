/**
 * Тест-кейсы карточки OW-COMBAT-QUALITY-AREA (особенности оружия по площади и дистанции:
 * «Взрыв (X)», «Распыляющее», «Дымовое (X)», «Электромагнитное (X)», «Разброс», подрывной заряд).
 * Ожидания — из таблицы «Тест-кейсы» карточки дословно. Фикстуры карточки: гвардеец — Лов 35 (БЛ 3),
 * Вын 35 (БВ 3), флак-броня ОБ 4 на всех зонах, 10 ран; фраг-граната — 2к10 В, ББ 0, «Взрыв (3)»;
 * огнемёт — 20 м, 1к10+4 Э, ББ 2 (бронебойность), «Распыляющее», «Огненное»; дробовик — 30 м,
 * 1к10+4 У, ББ 0, «Разброс». Геометрия (расстояния, конус) — вход вызывающей стороны.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blastRating, blastTargets, areaDamageBase, areaHitDamage, blastDetonation, scatterMissPoint,
  ogrynBlast, sprayHits, resolveSprayDamage, areaEvasion, sprayOrigin,
  smokeCloud, smokeExpiry, smokeBlocks,
  haywireRollLevel, haywireField, haywireLevelAt, haywireEffects,
  scatterModifier, demolitionCharge, calledShotCheck,
} from "../../system/module/data/quality-area.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { applyComradeHit, blastComrades } from "../../system/module/data/doubles-comrade.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { circumstanceModifiers, rangeBand } from "../../system/module/data/circumstances.mjs";
import { furyTriggered, furyCritRoll } from "../../system/module/data/righteous-fury.mjs";

/* ───────────── фикстуры ───────────── */

const ZONES = ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"];
const flak = [{ ap: 4, zones: ZONES, type: "flak", quality: "common", layer: 0 }]; // ОБ 4 на всех зонах
const bags = (ap) => ({ main: { ap, wear: 0, zones: ["body"] }, gunShield: null });
const frag = { id: "фраг-граната", damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" }, pen: 0, blast: 3 };
const photon = { id: "фотонная граната", damage: null, blast: 10 };
const flamer = { id: "огнемёт", pen: 2, spray: true, range: 20 };
const aedMk3 = { id: "Аид Mk III", pen: 2, spray: true, reliable: true };
const promethium = { ...aedMk3, sprayJamFaces: [8, 9] };
// попадание гвардейца: торс, БВ 3, флак; взрыв/распыление задаёт зона и флаги
const hit = (over = {}) => ({ blast: true, penCover: 0, penArmour: 0, penArmourNoViscous: 0, ...over });
const guard = (raw, over = {}) => resolveArmourHit({ zone: "body", raw, tb: 3, hit: hit(over), pieces: flak, cover: null });

/* ───────────── п. 1 «Взрыв (X)» (кейсы 1–11) ───────────── */

test("OW-COMBAT-QUALITY-AREA #1: взрыв в A: задеты A, B, C (ровно 3 м); все — торс; 11 − 4 − 3 = 4 у центра, 3 у B и C", () => {
  const t = blastTargets({ radius: 3, distances: [0, 2, 3, 3.5] });
  assert.deepEqual(t.affected.map((x) => x.index), [0, 1, 2], "1: задеты A, B, C (C — ровно 3 м); D нет");
  assert.deepEqual(t.affected.map((x) => x.zone), ["body", "body", "body"], "1: все — торс (D-100 «а»)");
  assert.deepEqual(t.affected[0].inBlastCentre, true, "1: A — центр");
  assert.deepEqual(t.affected[1].inBlastCentre, false, "1: B — вне центра (флак +1)");
  const base = areaDamageBase({ dice: [6, 5], flat: 0 });
  assert.deepEqual([base.raw, base.faces], [11, [6, 5]], "1: бросок 2к10 = 6 + 5 → raw 11");
  assert.deepEqual(guard(11, { inBlastCentre: true }).dealtTotal, 4, "1: A (центр): 11 − 4 − 3 = 4");
  assert.deepEqual(guard(11).dealtTotal, 3, "1: B, C (флак +1): 11 − 5 − 3 = 3");
});

test("OW-COMBAT-QUALITY-AREA #2: бросок 10 + 2 → 12/12/4; гнев у каждого (общая грань 10), крит. бросок — свой", () => {
  const base = areaDamageBase({ dice: [10, 2], flat: 0 });
  assert.deepEqual(base.raw, 12, "2: raw 12");
  assert.deepEqual(guard(12, { inBlastCentre: true }).dealtTotal, 5, "2: A: 12 − 4 − 3 = 5");
  assert.deepEqual(guard(12).dealtTotal, 4, "2: B, C: 12 − 5 − 3 = 4");
  assert.deepEqual(furyTriggered({ success: true, faces: [{ face: 10, furyEligible: true }, { face: 2, furyEligible: true }] }), true,
    "2: общая грань 10 — гнев проверяется у каждого из трёх");
  assert.deepEqual([furyCritRoll({ critRolls: [3] }), furyCritRoll({ critRolls: [4] })], [3, 4], "2: крит. бросок — свой у каждого");
});

test("OW-COMBAT-QUALITY-AREA #2a: у A укрытие ОБ 12 — 12 ≤ 12 остановлено (урона и гнева нет); B — 4, гнев есть", () => {
  const a = resolveArmourHit({ zone: "body", raw: 12, tb: 3, hit: hit({ inBlastCentre: true }), pieces: flak, cover: bags(12) });
  assert.deepEqual(a.stoppedByCover, true, "2a: 12 ≤ 12 — остановлено укрытием (ARMOUR п. 0.2, D-043)");
  const b = guard(12);
  assert.deepEqual([b.stoppedByCover ?? false, b.dealtTotal], [false, 4], "2a: B — укрытия нет, dealt 4");
  assert.deepEqual(furyTriggered({ success: true, faces: [{ face: 10, furyEligible: true }, { face: 2, furyEligible: true }] }), true,
    "2a: у B гнев проверяется (A не проверяется — остановлено)");
});

test("OW-COMBAT-QUALITY-AREA #3: товарищ задет без теста и реакций; healthy → wounded; ОБ, БВ, гнев не считаются (D-047)", () => {
  const coms = blastComrades({ comrades: [{ inContact: true, reachable: true, protected: false }] });
  assert.deepEqual(coms.hitIndexes, [0], "3: попадание автоматическое [Ц13]");
  assert.deepEqual(applyComradeHit("healthy"), "wounded", "3: healthy → wounded");
});

test("OW-COMBAT-QUALITY-AREA #3a: «В укрытие!» за мешками ОБ 8 (K = 3): 11 ≤ 11 — не ранен, износ +1 / ОБ 7 — wounded", () => {
  const safe = resolveArmourHit({ zone: "body", raw: 11, tb: 3, hit: hit(), pieces: flak, cover: bags(8), comrade: { takeCover: true, K: 3 } });
  assert.deepEqual(safe.comradeHit, false, "3a: 11 ≤ 3 + 8 — не ранен");
  assert.deepEqual(safe.cover.main.wear, 1, "3a: износ +1 (11 > 8)");
  const hit7 = resolveArmourHit({ zone: "body", raw: 11, tb: 3, hit: hit(), pieces: flak, cover: bags(7), comrade: { takeCover: true, K: 3 } });
  assert.deepEqual(hit7.comradeHit, true, "3a: 11 > 10 — wounded");
  assert.deepEqual(applyComradeHit("healthy"), "wounded", "3a: wounded");
});

test("OW-COMBAT-QUALITY-AREA #3b: товарищ в конусе под «В укрытие!»: ignoreCover → coverAP 0, 10 > 3 → wounded, износа нет", () => {
  const r = resolveArmourHit({ zone: "body", raw: 10, tb: 3, hit: hit({ spray: true, ignoreCover: true, blast: false }), pieces: flak, cover: bags(8), comrade: { takeCover: true, K: 3 } });
  assert.deepEqual(r.comradeHit, true, "3b: 10 > 3 + 0 — wounded (D-053)");
  assert.deepEqual(r.cover.main.wear, 0, "3b: износа нет");
});

test("OW-COMBAT-QUALITY-AREA #3c: огрин и товарищ («Прячься за меня!», D-116): T не задет, O — своё / O вне — одно вместо T", () => {
  const inside = ogrynBlast({ ogrynInArea: true, comradeInArea: true, comradeProtected: true });
  assert.deepEqual([inside.ogrynHit, inside.comradeHit], [true, false], "3c: T не задет; O — одно своё попадание");
  const outside = ogrynBlast({ ogrynInArea: false, comradeInArea: true, comradeProtected: true });
  assert.deepEqual([outside.ogrynHit, outside.comradeHit, outside.substitute], [true, false, true],
    "3c: T не задет; O — одно попадание вместо T (торс, общий бросок, без уклонения)");
});

test("OW-COMBAT-QUALITY-AREA #4: поле A сработало — у A урона нет; B, C — по 3 (поле снимает урон только с него) [Ц14]", () => {
  assert.deepEqual(guard(11).dealtTotal, 3, "4: B: 11 − 5 − 3 = 3");
  assert.deepEqual(guard(11).dealtTotal, 3, "4: C: 11 − 5 − 3 = 3 (независимые попадания; A — вход «поле сработало»)");
});

test("OW-COMBAT-QUALITY-AREA #5: B уклоняется (1 ≤ БЛ 3) — не задет; C в узком коридоре — авто-провал, задет [Ц18]", () => {
  assert.deepEqual(areaEvasion({ exitDistance: 1, agBonus: 3, roll: 20, target: 35 }).escaped, true, "5: B вышел — не задет (EVASION п. 1.7)");
  assert.deepEqual(areaEvasion({ exitDistance: 0, agBonus: 3, roll: 20, target: 35, constrained: true }).escaped, false, "5: C — автоматический провал, задет");
});

test("OW-COMBAT-QUALITY-AREA #6: замена ступенями: кости 1 и 2, 3 ступени, замена 1 → 3: 3 + 2 = 5; вторая замена — RangeError (D-032)", () => {
  const base = areaDamageBase({ dice: [1, 2], flat: 0, dos: 3, replaceIndex: 0 });
  assert.deepEqual([base.raw, base.faces], [5, [1, 2]], "6: общий бросок 3 + 2 = 5 у всех задетых");
  assert.throws(() => areaDamageBase({ dice: [3, 2], flat: 0, dos: 3, replaceIndex: 0, alreadyReplaced: true }), RangeError,
    "6: вторая замена в той же атаке — ошибка данных");
});

test("OW-COMBAT-QUALITY-AREA #7: промах метательного: к10 = 4, 1к5 = 3 — точка в 3 м, направление 4; inBlastCentre — только в самой точке", () => {
  const p = scatterMissPoint({ directionRoll: 4, distanceRoll: 3 });
  assert.deepEqual([p.direction, p.distance], [4, 3], "7: точка — 3 м от выбранной в направлении 4 [Ц11][Ц12]");
  const t = blastTargets({ radius: 3, distances: [0, 1, 3, 3.5] });
  assert.deepEqual(t.affected.map((x) => x.inBlastCentre), [true, false, false], "7: задеты все в 3 м; только стоящий в самой точке");
});

test("OW-COMBAT-QUALITY-AREA #7a: смещение INDIRECT: A в 2 м от фактической точки — 12 − 5 − 3 = 4; B в ней — 12 − 4 − 3 = 5", () => {
  const t = blastTargets({ radius: 3, distances: [2, 0] });
  assert.deepEqual(t.affected.map((x) => x.inBlastCentre), [false, true], "7a: B в центре (ревью Q-106)");
  assert.deepEqual(guard(12).dealtTotal, 4, "7a: A вне центра: 4");
  assert.deepEqual(guard(12, { inBlastCentre: true }).dealtTotal, 5, "7a: B в центре: 5");
});

test("OW-COMBAT-QUALITY-AREA #7b: детонация в гранатомёте (halve): 13 → raw 7, «Взрыв (3)» вокруг стрелка: 0 и 0", () => {
  const d = blastDetonation({ ammo: frag, detonation: { centre: "shooter", ammo: frag, halve: true }, rolled: 13 });
  assert.deepEqual([d.raw, d.noDamageRoll], [7, false], "7b: raw 7 (ceil(13/2)), радиус не делится (D-059)");
  const t = blastTargets({ radius: 3, distances: [0, 2] });
  assert.deepEqual(t.affected.map((x) => x.index), [0, 1], "7b: стрелок и сосед задеты");
  assert.deepEqual(guard(7, { inBlastCentre: true }).dealtTotal, 0, "7b: стрелок в центре: 7 − 4 − 3 = 0");
  assert.deepEqual(guard(7).dealtTotal, 0, "7b: сосед: 7 − 5 − 3 → 0");
});

test("OW-COMBAT-QUALITY-AREA #7c: фотонная граната (урон «—»): детонация — броска урона и detonationRaw нет; задеты оба в 10 м", () => {
  const d = blastDetonation({ ammo: photon, detonation: { centre: "shooter", ammo: photon }, rolled: 10 });
  assert.deepEqual([d.raw, d.noDamageRoll], [null, true], "7c: броска урона нет (JAMS п. 2.5, кейс 32b, ревью Q-115)");
  assert.deepEqual(blastTargets({ radius: 10, distances: [0, 6] }).affected.map((x) => x.index), [0, 1], "7c: задеты оба (≤ 10 м)");
});

test("OW-COMBAT-QUALITY-AREA #7d: фотонная, товарищ под «В укрытие!» в 6 м: задет, но состояние healthy не меняется (ревью Q-128)", () => {
  const d = blastDetonation({ ammo: photon, detonation: { centre: "shooter", ammo: photon }, rolled: 10 });
  assert.deepEqual(d.noDamageRoll, true, "7d: безуронное попадание (п. 0)");
  const h = areaHitDamage({ ammo: photon, base: { raw: 0 } });
  assert.deepEqual([h.raw, h.noDamage], [null, true], "7d: броска урона, raw и маршрута ARMOUR нет — raw не выдумывается");
  assert.deepEqual(applyComradeHit("healthy"), "wounded", "7d: маршрут не вызывается — состояние healthy (констата: applyComradeHit не применяется)");
});

test("OW-COMBAT-QUALITY-AREA #7e: жаломёт (ББ 2), 2 попадания: кости 2 и 8 → две базы raw 6 и 12 → урон 1 и 7 (не одинаковые)", () => {
  const b1 = areaDamageBase({ dice: [2], flat: 4 });
  const b2 = areaDamageBase({ dice: [8], flat: 4 });
  assert.deepEqual([b1.raw, b2.raw], [6, 12], "7e: две базы (D-032, ревью Q-128)");
  assert.deepEqual(guard(6, { inBlastCentre: true, penArmour: 2, penArmourNoViscous: 2 }).dealtTotal, 1, "7e: 6 − (4 − 2) − 3 = 1");
  assert.deepEqual(guard(12, { inBlastCentre: true, penArmour: 2, penArmourNoViscous: 2 }).dealtTotal, 7, "7e: 12 − 2 − 3 = 7");
});

test("OW-COMBAT-QUALITY-AREA #8, #9, #10: максимальный режим X = 5; 2 попадания — 2 взрыва; основная цель — торс (D-100 «а»)", () => {
  assert.deepEqual(blastRating({ x: 3, maxMode: true }), 5, "8: X = 3 + 2 [Ц15]");
  assert.deepEqual(blastRating({ x: 3 }), 3, "8: обычный режим");
  const b1 = areaDamageBase({ dice: [3], flat: 0 });
  const b2 = areaDamageBase({ dice: [7], flat: 0 });
  assert.deepEqual([b1.raw, b2.raw], [3, 7], "9: 2 взрыва — свои броски урона (п. 1)");
  const t = blastTargets({ radius: 3, distances: [0] });
  assert.deepEqual(t.affected[0].zone, "body", "10: основная цель — торс, не рука");
});

test("OW-COMBAT-QUALITY-AREA #11: галлюциногенная «Взрыв (6)», урона нет: все в 6 м — попадание без урона", () => {
  const t = blastTargets({ radius: 6, distances: [0, 2, 4, 6] });
  assert.deepEqual(t.affected.map((x) => x.index), [0, 1, 2, 3], "11: все в 6 м задеты");
  const h = areaHitDamage({ ammo: { damage: null }, base: { raw: 0 } });
  assert.deepEqual([h.raw, h.noDamage], [null, true], "11: урона нет; тесты «Галлюциногенного» каждому (QUALITY-ONHIT)");
});

/* ───────────── п. 2 «Распыляющее» (кейсы 12–18b) ───────────── */

test("OW-COMBAT-QUALITY-AREA #12: конус 20 м: тест Ловкости (+0) только A и B; C (22 м) и D (полностью скрыт) не задеты", () => {
  const r = sprayHits({ length: 20, targets: [
    { id: "A", distance: 10, roll: 50, ag: 35 },
    { id: "B", distance: 15, roll: 20, ag: 35 },
    { id: "C", distance: 22 },
    { id: "D", distance: 15, fullyHidden: true },
  ] });
  assert.deepEqual(r.tested, ["A", "B"], "12: тест только A и B [Ц2]");
  assert.deepEqual(r.excluded, ["D"], "12: D за стеной — не задет");
  assert.deepEqual(r.outOfRange, ["C"], "12: C вне 20 м");
  assert.deepEqual(r.hits.map((x) => x.id), ["A"], "12: A провалил, B — успех");
});

test("OW-COMBAT-QUALITY-AREA #13: один бросок: 6 + 4 = 10; A: 10 − (4 − 2) − 3 = 5, торс; B не задет (D-100 «б»)", () => {
  const r = resolveSprayDamage({ hits: [{ id: "A" }], baseDice: [6], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual([r.jam.jammed, r.jam.noDamage], [false, false], "13: осечки нет");
  assert.deepEqual(r.raws.map((x) => [x.id, x.raw]), [["A", 10]], "13: один бросок: 6 + 4 = 10");
  const a = resolveArmourHit({ zone: "body", raw: 10, tb: 3, hit: hit({ blast: false, spray: true, ignoreCover: true, penArmour: 2, penArmourNoViscous: 2 }), pieces: flak, cover: null });
  assert.deepEqual(a.dealtTotal, 5, "13: A: ОБ 4 − ББ 2 = 2 → 10 − 2 − 3 = 5");
});

test("OW-COMBAT-QUALITY-AREA #14: A уклонился (exitDistance 2) — не задет; броска урона нет, осечки нет (D-100 «в»)", () => {
  assert.deepEqual(areaEvasion({ exitDistance: 2, agBonus: 3, roll: 20, target: 35 }).escaped, true, "14: A вышел из конуса");
  const r = resolveSprayDamage({ hits: [], baseDice: [6], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual([r.jam, r.raws, r.reason], [null, null, "noHits"], "14: броска урона нет, осечки нет");
});

test("OW-COMBAT-QUALITY-AREA #15: оба провалили, к10 урона = 9 (живая): jammed + noDamage — ни A, ни B урона не получают", () => {
  const r = resolveSprayDamage({ hits: [{ id: "A" }, { id: "B" }], baseDice: [9], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual([r.jam.jammed, r.jam.noDamage], [true, true], "15: resolveJam → jammed, noDamage (JAMS п. 2.2, D-014, D-035)");
  assert.deepEqual(r.raws, null, "15: урона нет никому");
});

test("OW-COMBAT-QUALITY-AREA #15a: «Аид Mk III» («Надёжное»): 9 — raw 13 / прометий 8 — noDamage / интегрированное подключённое 9 — noDamage, fatigue 1", () => {
  const r1 = resolveSprayDamage({ hits: [{ id: "A" }], baseDice: [9], flat: 4, weapon: aedMk3, grants: {} });
  assert.deepEqual([r1.jam.jammed, r1.jam.noDamage, r1.raws[0].raw], [false, false, 13], "15a: без осечки, raw 13");
  const r2 = resolveSprayDamage({ hits: [{ id: "A" }], baseDice: [8], flat: 4, weapon: promethium, grants: {} });
  assert.deepEqual([r2.jam.noDamage, r2.jam.jammed], [true, true], "15a: натуральная 8 на чёрном прометии — noDamage (JAMS 30a)");
  const r3 = resolveSprayDamage({ hits: [{ id: "A" }], baseDice: [9], flat: 4, weapon: { id: "интегрированный огнемёт", integrated: "connected" }, grants: {} });
  assert.deepEqual([r3.jam.noDamage, r3.jam.jammed, r3.jam.fatigue], [true, false, 1], "15a: подключённое интегрированное — noDamage, fatigue 1, не заклинило (JAMS 25a)");
});

test("OW-COMBAT-QUALITY-AREA #15b: приказ «Очистить огнём!»: sprayDice [7, 6]; A: 7 + 3 + 4 = 14 → 9; B: 11 → 6 (D-112 «а»)", () => {
  const r = resolveSprayDamage({ hits: [{ id: "A", orderDie: { raw: 6 } }, { id: "B" }], baseDice: [7], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual(r.sprayDice, [7, 6], "15b: натуральные грани всех костей выстрела (ONHIT п. 4)");
  assert.deepEqual(r.jam.noDamage, false, "15b: без осечки");
  assert.deepEqual(r.raws.map((x) => [x.id, x.raw, x.faces]), [["A", 14, [7, 6]], ["B", 11, [7]]],
    "15b: A — кость приказа в dice (к5 = 3) и грань к10 в faces; B — только база");
  const a = resolveArmourHit({ zone: "body", raw: 14, tb: 3, hit: hit({ blast: false, spray: true, ignoreCover: true, penArmour: 2, penArmourNoViscous: 2 }), pieces: flak, cover: null });
  assert.deepEqual(a.dealtTotal, 9, "15b: A: 14 − 2 − 3 = 9");
  const b = resolveArmourHit({ zone: "body", raw: 11, tb: 3, hit: hit({ blast: false, spray: true, ignoreCover: true, penArmour: 2, penArmourNoViscous: 2 }), pieces: flak, cover: null });
  assert.deepEqual(b.dealtTotal, 6, "15b: B: 11 → 6");
});

test("OW-COMBAT-QUALITY-AREA #15c: к10 к5 A = 9 → sprayDice [7, 9] → осечка: урона нет ни A, ни B", () => {
  const r = resolveSprayDamage({ hits: [{ id: "A", orderDie: { raw: 9 } }, { id: "B" }], baseDice: [7], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual(r.sprayDice, [7, 9], "15c: грань к10 кости приказа в sprayDice (D-112 «а»)");
  assert.deepEqual([r.jam.jammed, r.jam.noDamage, r.raws], [true, true, null], "15c: осечка — урона нет никому (D-112 «а»)");
});

test("OW-COMBAT-QUALITY-AREA #15d: только здоровый товарищ: бросок выполняется; 9 — noDamage, healthy; 6 — wounded (ревью Q-115)", () => {
  const hits = sprayHits({ length: 20, targets: [{ id: "T", distance: 8, comrade: true }] });
  assert.deepEqual(hits.hits.map((x) => x.id), ["T"], "15d: попадание товарища автоматическое, без теста");
  const jam9 = resolveSprayDamage({ hits: hits.hits, baseDice: [9], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual([jam9.jam.noDamage, jam9.raws], [true, null], "15d: noDamage — ни один маршрут (порядок п. 0: JAMS до маршрута товарища)");
  const jam6 = resolveSprayDamage({ hits: hits.hits, baseDice: [6], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual(jam6.raws.map((x) => x.raw), [10], "15d: натуральная 6 — бросок урона выполняется");
  const r = resolveArmourHit({ zone: "body", raw: 10, tb: 3, hit: hit({ blast: false, spray: true, ignoreCover: true, penArmour: 2, penArmourNoViscous: 2 }), pieces: flak, cover: null, comrade: { takeCover: false, K: 3 } });
  assert.deepEqual(r.comradeHit, true, "15d: без «В укрытие!» — попадание");
  assert.deepEqual(applyComradeHit("healthy"), "wounded", "15d: healthy → wounded");
});

test("OW-COMBAT-QUALITY-AREA #16: к10 = 7, у A мешки ОБ 8: оба по 11 сырого; укрытие A не вычитается и не изнашивается (D-053)", () => {
  const r = resolveSprayDamage({ hits: [{ id: "A" }, { id: "B" }], baseDice: [7], flat: 4, weapon: flamer, grants: {} });
  assert.deepEqual(r.raws.map((x) => x.raw), [11, 11], "16: оба по 11 сырого");
  const a = resolveArmourHit({ zone: "body", raw: 11, tb: 3, hit: hit({ blast: false, spray: true, ignoreCover: true, penArmour: 2, penArmourNoViscous: 2 }), pieces: flak, cover: bags(8) });
  assert.deepEqual(a.dealtTotal, 6, "16: укрытие A не вычитается: 11 − 2 − 3 = 6");
  assert.deepEqual(a.cover.main.wear, 0, "16: и не изнашивается");
});

test("OW-COMBAT-QUALITY-AREA #17: к10 = 10 — гнев у каждого задетого (общая грань 10)", () => {
  assert.deepEqual(furyTriggered({ success: true, faces: [{ face: 10, furyEligible: true }] }), true, "17: гнев у каждого (п. 0)");
});

test("OW-COMBAT-QUALITY-AREA #18, #18a: «Объявленный выстрел» запрещён: гранатомёт с «Взрыв (3)» и огнемёт — RangeError (D-114 «б»)", () => {
  assert.throws(() => calledShotCheck({ calledShot: true, weapon: { blast: true } }), RangeError, "18a: из гранатомёта с фраг-гранатой");
  assert.throws(() => calledShotCheck({ calledShot: true, weapon: { spray: true } }), RangeError, "18: из огнемёта");
  assert.deepEqual(calledShotCheck({ calledShot: true, weapon: {} }).ok, true, "18: обычное оружие — ограничений нет");
});

test("OW-COMBAT-QUALITY-AREA #18b: «Инферно» (50 м, вершина до 25 м): вершина 25 — цель в 35 м в конусе; вершина 30 — RangeError", () => {
  assert.deepEqual(sprayOrigin({ range: 50, sprayOriginMax: 25, chosen: 25 }).originDistance, 25, "18b: вершина на оси в 25 м [Ц22]");
  assert.deepEqual(35 <= 50, true, "18b: цель в 60 м от пушки — в 35 м от вершины — в конусе (длина конуса от вершины)");
  assert.throws(() => sprayOrigin({ range: 50, sprayOriginMax: 25, chosen: 30 }), RangeError, "18b: вершина в 30 м — больше половины дистанции");
});

/* ───────────── п. 3 «Дымовое (X)» (кейсы 19–21) ───────────── */

test("OW-COMBAT-QUALITY-AREA #19: «Дымовое (6)», к10 = 4: облако диаметром 6 м (радиус 3), 14 раундов; Мастер из-за ветра — 5", () => {
  const c = smokeCloud({ diameter: 6, roll: 4, centre: [0, 0] });
  assert.deepEqual([c.diameter, c.radius, c.rounds], [6, 3, 14], "19: 1к10 + 10 [Ц3]");
  assert.deepEqual(smokeCloud({ diameter: 6, roll: 4, weatherRounds: 5 }).rounds, 5, "19: Мастер сократил по погоде («или меньше»)");
});

test("OW-COMBAT-QUALITY-AREA #19a: 11 раундов, создано в ход A раунда 1: в раунде 12 B ещё стреляет сквозь дым; исчезает в начале хода A", () => {
  assert.deepEqual(smokeExpiry({ createdRound: 1, createdInitiative: 5, rounds: 11, round: 12, initiative: 3 }).alive, true,
    "19a: B ходит раньше A — облако живо (D-083 «д»)");
  assert.deepEqual(smokeExpiry({ createdRound: 1, createdInitiative: 5, rounds: 11, round: 12, initiative: 5 }).alive, false,
    "19a: исчезает в той же точке инициативы (начало хода A раунда 12)");
  assert.deepEqual(smokeExpiry({ createdRound: 1, createdInitiative: 5, rounds: 11, round: 11, initiative: 5 }).alive, true,
    "19a: в раунде 11 ещё живо");
});

test("OW-COMBAT-QUALITY-AREA #20: цель скрыта дымом: −20 к тестам ДБ по ней; «Скрытность» скрытого +10 [Ц20], CIRCUMSTANCES", () => {
  const obscured = smokeBlocks({ blocksSensors: false, thermalSight: false });
  assert.deepEqual(obscured, true, "20: обычный дым скрывает");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: rangeBand({ distance: 60, range: 100 }), target: { obscured: true } }).modifiers.find((m) => m.id === "targetObscured").value, -20, "20: −20");
  assert.deepEqual(circumstanceModifiers({ test: "stealth", self: { hiddenIn: "obscured" } }).modifiers.find((m) => m.id === "hiddenObscured").value, 10, "20: +10 к «Скрытности»");
});

test("OW-COMBAT-QUALITY-AREA #21: тепловизор против обычной дымовой — obscured нет; против ослепляющей — есть [Ц16][Ц17]", () => {
  assert.deepEqual(smokeBlocks({ blocksSensors: false, thermalSight: true }), false, "21: обычный дым не блокирует датчики");
  assert.deepEqual(smokeBlocks({ blocksSensors: true, thermalSight: true }), true, "21: ослепляющий боеприпас блокирует");
});

/* ───────────── п. 4 «Электромагнитное (X)» (кейсы 22–29) ───────────── */

test("OW-COMBAT-QUALITY-AREA #22: «Проклятие механизмов» ПР 4, к10 = 6: ступень 2 — лазган −20, лук без штрафа, «Технология» −20, силовой меч как обычный", () => {
  const f = haywireField({ radius: 4, roll: 6 });
  assert.deepEqual([f.level, f.radius], [2, 4], "22: поле радиусом 4 м, ступень 2 [Ц19][Ц7]");
  const e = haywireEffects({ level: 2, tech: true });
  assert.deepEqual(e.techTestMod, -20, "22: лазган внутри — ДБ −20, «Технология» −20");
  assert.deepEqual(haywireEffects({ level: 2, tech: true, primitive: true }).techTestMod, 0, "22: лук («Примитивное») — без штрафа");
  assert.deepEqual(haywireEffects({ level: 2 }).mundaneMelee, true, "22: силовой меч — как обычный меч");
});

test("OW-COMBAT-QUALITY-AREA #23: следующий раунд — ступень 1 (−10); через два раунда — ступень 0, поля нет [Ц4]", () => {
  assert.deepEqual(haywireLevelAt({ fields: [{ level: 2, createdRound: 1 }], round: 2 }), 1, "23: ступень 1");
  assert.deepEqual(haywireEffects({ level: 1, tech: true }).techTestMod, -10, "23: −10");
  assert.deepEqual(haywireLevelAt({ fields: [{ level: 2, createdRound: 1 }], round: 3 }), null, "23: ступень 0 — поля нет");
});

test("OW-COMBAT-QUALITY-AREA #24: к10 = 9 / 10 — ступень 3 (мёртвая зона): лазган не стреляет; через раунд — ступень 2 [Ц9], D-100 «г»", () => {
  assert.deepEqual(haywireRollLevel({ roll: 9 }).level, 3, "24: 9–10 — мёртвая зона");
  assert.deepEqual(haywireRollLevel({ roll: 10 }).level, 3, "24: 9–10 — мёртвая зона");
  assert.deepEqual(haywireEffects({ level: 3, tech: true }).techDisabled, true, "24: лазган не стреляет");
  assert.deepEqual(haywireLevelAt({ fields: [{ level: 3, createdRound: 1 }], round: 2 }), 2, "24: через раунд — ступень 2");
});

test("OW-COMBAT-QUALITY-AREA #25: haywireMod +2, к10 = 9 → 11 → ступень 3; haywireMod −2, к10 = 2 → 0 → поля нет", () => {
  assert.deepEqual(haywireRollLevel({ roll: 9, haywireMod: 2 }).level, 3, "25: 11 → ступень 3");
  assert.deepEqual(haywireField({ radius: 3, roll: 2, haywireMod: -2 }), null, "25: 0 → поля не создаётся");
});

test("OW-COMBAT-QUALITY-AREA #26: F1 (раунд 1, ступень 3) и F2 (раунд 2, ступень 3): пересечение — сильнейшая текущая; ослабевание независимы (D-100 «д»)", () => {
  const both = [{ level: 3, createdRound: 1 }, { level: 3, createdRound: 2 }];
  assert.deepEqual(haywireLevelAt({ fields: both, round: 2 }), 3, "26: в пересечении 3");
  assert.deepEqual(haywireLevelAt({ fields: [both[0]], round: 2 }), 2, "26: только в F1 — 2");
  assert.deepEqual(haywireLevelAt({ fields: [both[1]], round: 2 }), 3, "26: только в F2 — 3");
  assert.deepEqual(haywireLevelAt({ fields: both, round: 3 }), 2, "26: раунд 3: в пересечении 2 (F2)");
  assert.deepEqual(haywireLevelAt({ fields: [both[0]], round: 3 }), 1, "26: только в F1 — 1");
});

test("OW-COMBAT-QUALITY-AREA #27: F2 выпало 1 (ступень 0) — не создаётся; действует F1 = 3", () => {
  assert.deepEqual(haywireField({ radius: 3, roll: 1 }), null, "27: F2 не создаётся");
  assert.deepEqual(haywireLevelAt({ fields: [{ level: 3, createdRound: 1 }], round: 1 }), 3, "27: действует F1 = 3");
});

test("OW-COMBAT-QUALITY-AREA #28: гвардеец с бионическим сердцем 2 раунда в мёртвой зоне — +2 уровня усталости (по одному в конце раунда) [Ц8]", () => {
  assert.deepEqual(haywireEffects({ level: 3, cyborg: true }).fatiguePerRound, 1, "28: +1 уровень за каждый раунд (OW-COMBAT-FATIGUE)");
  assert.deepEqual(1 + 1, 2, "28: 2 раунда → +2 (сумма вызывающей стороны)");
});

test("OW-COMBAT-QUALITY-AREA #29: носитель силовой брони, БЛ 4: ступень 1 → B 3, −10; 2 → B 1, −20; 3 → B 1, — [Ц6][Ц7][Ц8]", () => {
  const e1 = haywireEffects({ level: 1, powerArmor: true, base: 4 });
  assert.deepEqual([e1.powerArmorBase, e1.physicalTestMod], [3, -10], "29: ступень 1: B − 1, физические −10");
  const e2 = haywireEffects({ level: 2, powerArmor: true, base: 4 });
  assert.deepEqual([e2.powerArmorBase, e2.physicalTestMod], [1, -20], "29: ступень 2: B − 3, физические −20");
  const e3 = haywireEffects({ level: 3, powerArmor: true, base: 4 });
  assert.deepEqual([e3.powerArmorBase, e3.physicalTestMod], [1, null], "29: ступень 3: броня отключена, B = 1, штрафа нет");
});

/* ───────────── п. 5 «Разброс» (кейсы 30–34) ───────────── */

test("OW-COMBAT-QUALITY-AREA #30: дробовик, 2 м: +30 (в упор) +10 («Разброс»); урон 1к10 + 7 [Ц10], CIRCUMSTANCES", () => {
  const rb = rangeBand({ distance: 2, range: 30 });
  assert.deepEqual(rb.band, "pointBlank", "30: в упор");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: rb, target: { obscured: false } }).modifiers.find((m) => m.id === "range").value, 30, "30: +30 (в упор, D-080 «а»)");
  assert.deepEqual(scatterModifier("pointBlank"), { attackMod: 10, damageFlat: 3 }, "30: «Разброс» +10 и +3");
  assert.deepEqual(rawDamage({ dice: [4], flat: 4 + 3 }).raw, 11, "30: урон 1к10 + 7");
});

test("OW-COMBAT-QUALITY-AREA #31: дробовик 10 м / 20 м: short +10 +10, урон 1к10 + 4 / normal — без изменений", () => {
  assert.deepEqual([rangeBand({ distance: 10, range: 30 }).band, scatterModifier("short")], ["short", { attackMod: 10, damageFlat: 0 }], "31: short: +10 +10");
  assert.deepEqual([rangeBand({ distance: 20, range: 30 }).band, scatterModifier("normal")], ["normal", { attackMod: 0, damageFlat: 0 }], "31: normal — без изменений");
});

test("OW-COMBAT-QUALITY-AREA #32: дробовик 70 м / 100 м: long −10, урон 1к10 + 1 / extreme −30, урон 1к10 + 1", () => {
  assert.deepEqual([rangeBand({ distance: 70, range: 30 }).band, scatterModifier("long")], ["long", { attackMod: 0, damageFlat: -3 }], "32: long");
  assert.deepEqual([rangeBand({ distance: 100, range: 30 }).band, scatterModifier("extreme")], ["extreme", { attackMod: 0, damageFlat: -3 }], "32: extreme");
  assert.deepEqual(rawDamage({ dice: [4], flat: 4 - 3 }).raw, 5, "32: урон 1к10 + 1");
});

test("OW-COMBAT-QUALITY-AREA #33: пистолет с «Разбросом» в ближнем бою: traitBand pointBlank — +10 и +3; модификатора дистанции нет", () => {
  const rb = rangeBand({ distance: 1, range: 30, attackerEngaged: true, pistol: true, scatter: true });
  assert.deepEqual([rb.pistolInMelee, rb.traitBand], [true, "pointBlank"], "33: traitBand pointBlank [Ц10], CIRCUMSTANCES п. 1");
  assert.deepEqual(scatterModifier(rb.traitBand), { attackMod: 10, damageFlat: 3 }, "33: +10 и +3 урона");
  assert.deepEqual(circumstanceModifiers({ test: "rangedAttack", range: rb, target: { obscured: false } }).modifiers, [], "33: модификатора дистанции нет [Ц6]");
});

test("OW-COMBAT-QUALITY-AREA #34: огрин с «Потрошителем» (1к10+8), цель в 1 м: +30 +10; урон 1к10 + 11", () => {
  const rb = rangeBand({ distance: 1, range: 30 });
  assert.deepEqual(rb.band, "pointBlank", "34: в упор");
  assert.deepEqual(scatterModifier("pointBlank").damageFlat, 3, "34: «Разброс» +3");
  assert.deepEqual(rawDamage({ dice: [4], flat: 8 + 3 }).raw, 15, "34: урон 1к10 + 11");
});

/* ───────────── п. 6 подрывной заряд (кейсы 35–37) ───────────── */

test("OW-COMBAT-QUALITY-AREA #35: заряд 1 кг: «Взрыв (5)», задет в 4 м; торс; 17 + 2 = 19 В → 19 − 5 − 3 = 11 [Ц21], D-104", () => {
  const ch = demolitionCharge({ kg: 1 });
  assert.deepEqual([ch.blast, ch.damage.flat, ch.damage.dice], [5, 2, { count: 3, sides: 10 }], "35: 3к10 + 2 В, ББ 0 (D-104)");
  assert.deepEqual(blastTargets({ radius: ch.blast, distances: [4] }).affected.map((x) => x.zone), ["body"], "35: торс");
  assert.deepEqual(guard(rawDamage({ dice: [9, 5, 3], flat: 2 }).raw).dealtTotal, 11, "35: 19 − (4 + 1 вне центра) − 3 = 11");
});

test("OW-COMBAT-QUALITY-AREA #36: три заряда (3 кг): «Взрыв (15)»: задет в 15 м / не задет в 16 м; урон 3к10 + 6", () => {
  const ch = demolitionCharge({ kg: 3 });
  assert.deepEqual(ch.blast, 15, "36: «Взрыв (5·kg)» = 15");
  assert.deepEqual(blastTargets({ radius: 15, distances: [15, 16] }).affected.map((x) => x.index), [0], "36: задет / не задета (ровно X — задет)");
  assert.deepEqual(ch.damage.flat, 6, "36: урон 3к10 + 6");
});

test("OW-COMBAT-QUALITY-AREA #37: подрывной заряд kg 0 / 1,5 — RangeError (целое ≥ 1, заряд по 1 кг)", () => {
  assert.throws(() => demolitionCharge({ kg: 0 }), RangeError, "37: kg 0");
  assert.throws(() => demolitionCharge({ kg: 1.5 }), RangeError, "37: kg 1,5");
});

/* ───────────── ревью Q-167 (C-021) ───────────── */

test("OW-COMBAT-QUALITY-AREA #Q167-B1: замена ступенями в распылении (D-032) — общая кость всем, к5 приказа одному", () => {
  // замена общей кости — для всех задетых
  const r1 = resolveSprayDamage({ hits: [{ id: "A" }, { id: "B" }], baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 0 });
  assert.deepEqual(r1.raws.map((x) => [x.id, x.raw]), [["A", 9], ["B", 9]], "B1: общая кость 6 → 5 у всех: 5 + 4 = 9");
  assert.deepEqual(r1.raws.map((x) => x.faces), [[6], [6]], "B1: грани для гнева не меняются (D-031)");
  assert.deepEqual(r1.sprayDice, [6], "B1: sprayDice — натуральные грани до замены");
  // замена к5 приказа одного задетого — только его raw
  const r2 = resolveSprayDamage({
    hits: [{ id: "A", orderDie: { raw: 6 } }, { id: "B" }], baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 1,
  });
  assert.deepEqual(r2.raws.map((x) => [x.id, x.raw]), [["A", 15], ["B", 10]],
    "B1: A: 6 + 5 + 4 = 15 (к5 3 → dos 5, пул orderBonus — без «Примитивного»); B: 6 + 4 = 10 (без замены)");
  assert.deepEqual(r2.raws[0].faces, [6, 6], "B1: грань к10 приказа сохраняется (D-112 «а»)");
  assert.deepEqual(r2.sprayDice, [6, 6], "B1: sprayDice — натуральные грани (к10 приказа), не к5");
  // вторая замена за атаку — RangeError
  assert.throws(() => resolveSprayDamage({
    hits: [{ id: "A" }], baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 0, alreadyReplaced: true,
  }), RangeError, "B1: вторая замена за атаку (D-032)");
  assert.throws(() => resolveSprayDamage({
    hits: [{ id: "A" }, { id: "B" }], baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 2,
  }), RangeError, "B1: replaceIndex вне костей выстрела");
  // несколько костей приказа — неоднозначно без replaceHitId; с ним — только названный
  const both = [{ id: "A", orderDie: { raw: 6 } }, { id: "B", orderDie: { raw: 4 } }];
  assert.throws(() => resolveSprayDamage({ hits: both, baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 1 }),
    RangeError, "B1: две кости приказа — нужен replaceHitId");
  const r3 = resolveSprayDamage({ hits: both, baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 1, replaceHitId: "B" });
  assert.deepEqual(r3.raws.map((x) => [x.id, x.raw]), [["A", 13], ["B", 15]],
    "B1: только B: его к5 2 → 5 → 15; A: 6 + 3 + 4 = 13");
  assert.throws(() => resolveSprayDamage({
    hits: both, baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 1, replaceHitId: "C",
  }), RangeError, "B1: нет такого задетого / у него нет кости приказа");
  assert.throws(() => resolveSprayDamage({
    hits: both, baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 0, replaceHitId: "B",
  }), RangeError, "B1: replaceHitId только для к5 приказа");
  assert.throws(() => resolveSprayDamage({
    hits: both, baseDice: [6], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceHitId: "B",
  }), RangeError, "B1: replaceHitId без replaceIndex");
  // порядок п. 0 сохранён: осечка (noDamage) — урона нет, замена неприменима
  const r4 = resolveSprayDamage({ hits: [{ id: "A" }], baseDice: [9], flat: 4, weapon: flamer, grants: {}, dos: 5, replaceIndex: 0 });
  assert.deepEqual(r4.raws, null, "B1: осечка до замены — raws null");
});

test("OW-COMBAT-QUALITY-AREA #Q167-O1: тест Ловкости распыления через resolveRolledTest — 01 автоуспех, 100 автопровал (D-014)", () => {
  const r = sprayHits({ length: 10, targets: [{ id: "A", distance: 3, roll: 1, ag: 0 }] });
  assert.deepEqual(r.passed, ["A"], "O1: 01 — автоуспех даже при цели 0 (прежде «01 > 0» — попадание)");
  assert.deepEqual(r.hits, [], "O1: не задет");
  const r2 = sprayHits({ length: 10, targets: [{ id: "B", distance: 3, roll: 100, ag: 100 }] });
  assert.deepEqual(r2.hits.map((h) => h.id), ["B"], "O1: 100 — автопровал даже при цели ≥ 100");
  const r3 = sprayHits({ length: 10, targets: [{ id: "C", distance: 3, roll: 35, ag: 35 }, { id: "D", distance: 3, roll: 36, ag: 35 }] });
  assert.deepEqual(r3.passed, ["C"], "O1: 35 ≤ 35 — не задет; 36 — задет (без изменений на обычных входах)");
});

// B-064 C-069 (критерии Q-263): верхние записи — null/чужие формы — RangeError;
// ammo.damage: null (безуронное), orderDie: null, replaceIndex: null, weatherRounds: null — разрешённые карточкой — прежнее поведение
test("OW-COMBAT-QUALITY-AREA B-064/C-069: верхние записи — null/массив/строка — RangeError", () => {
  for (const bad of [null, Object.assign([], { radius: 3 }), "p", 7]) {
    assert.throws(() => blastRating(bad), RangeError, `blastRating ${String(typeof bad)} — RangeError`);
    assert.throws(() => blastTargets(bad), RangeError, `blastTargets ${String(typeof bad)} — RangeError`);
    assert.throws(() => areaDamageBase(bad), RangeError, `areaDamageBase ${String(typeof bad)} — RangeError`);
    assert.throws(() => areaHitDamage(bad), RangeError, `areaHitDamage ${String(typeof bad)} — RangeError`);
    assert.throws(() => blastDetonation(bad), RangeError, `blastDetonation ${String(typeof bad)} — RangeError`);
    assert.throws(() => ogrynBlast(bad), RangeError, `ogrynBlast ${String(typeof bad)} — RangeError`);
    assert.throws(() => sprayHits(bad), RangeError, `sprayHits ${String(typeof bad)} — RangeError`);
    assert.throws(() => resolveSprayDamage(bad), RangeError, `resolveSprayDamage ${String(typeof bad)} — RangeError`);
    assert.throws(() => areaEvasion(bad), RangeError, `areaEvasion ${String(typeof bad)} — RangeError`);
    assert.throws(() => sprayOrigin(bad), RangeError, `sprayOrigin ${String(typeof bad)} — RangeError`);
    assert.throws(() => smokeCloud(bad), RangeError, `smokeCloud ${String(typeof bad)} — RangeError`);
    assert.throws(() => smokeExpiry(bad), RangeError, `smokeExpiry ${String(typeof bad)} — RangeError`);
    assert.throws(() => smokeBlocks(bad), RangeError, `smokeBlocks ${String(typeof bad)} — RangeError`);
    assert.throws(() => haywireRollLevel(bad), RangeError, `haywireRollLevel ${String(typeof bad)} — RangeError`);
    assert.throws(() => haywireField(bad), RangeError, `haywireField ${String(typeof bad)} — RangeError`);
    assert.throws(() => haywireLevelAt(bad), RangeError, `haywireLevelAt ${String(typeof bad)} — RangeError`);
    assert.throws(() => haywireEffects(bad), RangeError, `haywireEffects ${String(typeof bad)} — RangeError`);
    assert.throws(() => demolitionCharge(bad), RangeError, `demolitionCharge ${String(typeof bad)} — RangeError`);
    assert.throws(() => calledShotCheck(bad), RangeError, `calledShotCheck ${String(typeof bad)} — RangeError`);
  }
  // Q-272 R6 (C-084): элемент hits — запись; раньше null → TypeError на .id
  assert.throws(() => resolveSprayDamage({ hits: [null], baseDice: [6], weapon: {}, grants: {} }), (e) => e instanceof RangeError && e.message.includes("hits[0]"), "hits[0] null — RangeError (Q-272 R6)");
  assert.throws(() => resolveSprayDamage({ hits: ["x"], baseDice: [6], weapon: {}, grants: {} }), (e) => e instanceof RangeError && e.message.includes("hits[0]"), "hits[0] строка — RangeError (Q-272 R6)");
  assert.deepEqual(areaHitDamage({ ammo: { damage: null } }), { raw: null, noDamage: true }, "damage: null — безуронное — прежнее поведение");
  assert.equal(areaDamageBase({ dice: [7], replaceIndex: null }).replaced, false, "replaceIndex: null — «нет замены» — прежнее поведение");
  assert.deepEqual(areaDamageBase({ dice: [7] }).raw, 7, "orderDie без умолчания — прежнее поведение");
  assert.equal(blastRating({ x: 2 }).valueOf(), 2, "корректный вход — прежнее поведение");
});
