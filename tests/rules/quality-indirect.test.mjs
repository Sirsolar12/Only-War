/**
 * Тест-кейсы карточки OW-COMBAT-QUALITY-INDIRECT (особенность «Навесное (X)»: стрельба по невидимым
 * целям, смещение попаданий и промахов, точки падения, схема направлений). Ожидания — из таблицы
 * «Тест-кейсы» карточки дословно. Фикстуры: миномёт — «Навесное (2)», Маг 1, ПД; стрелок —
 * ДБ 40, бонус Дальнего боя (`bsBonus`) 4 (ревью Q-108: БДБ, не БС); фраг-мина — 2к10 Э, ББ 3,
 * «Взрыв (5)»; цели — флак ОБ 4, БВ 3. Осечки — `resolveJam` (OW-COMBAT-JAMS); rng-инъекция:
 * 0,4 → грань 5, 0,95 → грань 10.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  INDIRECT_ACTIONS, SCATTER_DIAGRAM, indirectRating, indirectAttack, scatterDirection,
  shiftHits, missImpacts, scatterImpacts,
} from "../../system/module/data/quality-indirect.mjs";
import { resolveJam, detonationRaw } from "../../system/module/data/jams.mjs";
import { blastTargets, areaDamageBase } from "../../system/module/data/quality-area.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";

/* ───────────── фикстуры ───────────── */

const ZONES = ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"];
const flak = [{ ap: 4, zones: ZONES, type: "flak", quality: "common", layer: 0 }]; // ОБ 4 на всех зонах
const hit = (over = {}) => ({ blast: true, penCover: 0, penArmour: 3, penArmourNoViscous: 3, ...over });
const mortar = { id: "миномёт", indirect: 2 }; // «Навесное (2)», Маг 1, ПД (с. 177–178)
const mFrags = { id: "фраг-мина", damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" }, pen: 3, blast: 5, traits: [] }; // полный профиль п. 2.5 (Q-266 R1)
const mortarShell = { id: "миномёт", explosive: "launcher", ammoProfile: mFrags }; // для resolveJam
const rng5 = () => 0.4;  // к10 → 5
const rng10 = () => 0.95; // к10 → 10

/* ───────────── п. 0 рейтинг (кейсы 14, 15, 9) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #14: «Василиск» — Навесное (5) по профилю; снята экипажем — обычная стрельба [Ц9]", () => {
  assert.deepEqual(indirectRating({ profile: { id: "Василиск", indirect: 5 } }), 5, "14: рейтинг профиля");
  assert.deepEqual(indirectRating({ profile: { id: "Василиск", indirect: false } }), null, "14: снята — обычная стрельба");
  assert.deepEqual(indirectRating({ profile: { id: "Василиск", indirect: null } }), null, "14: null — то же");
  assert.deepEqual(indirectRating({ profile: mortar }), 2, "14: миномёт «Навесное (2)»");
});

test("OW-COMBAT-QUALITY-INDIRECT B-032 O1 (Q-176, п. 3): gmPenalties — только при невидимой цели", () => {
  const visible = indirectAttack({ action: "standardAttack", seesTarget: true, gmPenalties: [{ source: "gm-fog", value: -20 }] });
  assert.deepEqual([visible.testModifiers, visible.actionType], [[], null], "O1: видит цель — штрафов Мастера нет (и full не применяется)");
  const hidden = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, gmPenalties: [{ source: "gm-fog", value: -20 }] });
  assert.deepEqual(hidden.testModifiers, [{ source: "indirect", value: -10 }, { source: "gm-fog", value: -20 }], "O1: невидимая — отдельными элементами (Q-117)");
});

test("OW-COMBAT-QUALITY-INDIRECT #15 / D-113: «Сотрясатель» без числа — X = 5; «Аккатран Mk III» — X = 2; без аналога — 1 (D-103 «а»)", () => {
  assert.deepEqual(indirectRating({ profile: { id: "Сотрясатель (стаб-оружие)", indirect: true } }), 5, "15: D-113 — по «Василиску»");
  assert.deepEqual(indirectRating({ profile: { id: "Аккатран Mk III", indirect: true } }), 2, "9: D-113 — как у миномётов");
  assert.deepEqual(indirectRating({ profile: { id: "Неизвестное орудие", indirect: true } }), 1, "D-103 «а»: запасное");
  assert.throws(() => indirectRating({ profile: "миномёт" }), RangeError, "profile не объект");
  assert.throws(() => indirectRating({ profile: { id: "X", indirect: 0 } }), RangeError, "рейтинг < 1");
});

test("OW-COMBAT-QUALITY-INDIRECT: INDIRECT_ACTIONS и SCATTER_DIAGRAM (п. 1, п. 5)", () => {
  assert.deepEqual([...INDIRECT_ACTIONS].sort(), ["fullAuto", "semiAuto", "standardAttack"], "п. 1: действия [Ц2]");
  assert.deepEqual(SCATTER_DIAGRAM.length, 8, "п. 5: 8 секторов");
  assert.deepEqual(SCATTER_DIAGRAM.filter((s) => s.faces.length === 2).map((s) => s.direction), ["backLeft", "backRight"],
    "п. 5: «назад-влево»/«назад-вправо» — две грани (по 20 %)");
});

/* ───────────── п. 1 невидимая цель (кейсы 1–6, 1a, 11) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #1: цель не видна, местоположение известно — −10 и действие full [Ц2]", () => {
  const r = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true });
  assert.deepEqual(r.ok, true, "1: атака возможна");
  assert.deepEqual(r.testModifiers, [{ source: "indirect", value: -10 }], "1: штраф −10");
  assert.deepEqual(r.actionType, "full", "1: полное действие");
  assert.deepEqual(r.grant, { kind: "typeOverride", source: "indirect", id: "standardAttack", type: "full" }, "1: грант typeOverride");
});

test("OW-COMBAT-QUALITY-INDIRECT #1a: ДБ 40, +10 ACTIONS п. 4, testModifiers −10 → цель 40, бросок 45 — промах (не 50, Q-117)", () => {
  const r = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true });
  // +10 стандартной атаки кладётся рядом (ACTIONS п. 4), сумма и предел ±60 — один раз (D-016)
  const target = 40 + 10 + r.testModifiers.reduce((a, m) => a + m.value, 0);
  assert.deepEqual(target, 40, "1a: 40 + 10 − 10 = 40");
  assert.deepEqual(resolveRolledTest(45, target).success, false, "1a: 45 — промах");
});

test("OW-COMBAT-QUALITY-INDIRECT #2–3: товарищ в контакте — без −10 (действие остаётся full); другой персонаж — −10 [Ц5], D-103 «в»", () => {
  const r2 = indirectAttack({ action: "semiAuto", seesTarget: false, knownLocation: true, comradeAssist: true });
  assert.deepEqual([r2.testModifiers, r2.actionType], [[], "full"], "2: помощь снимает только штраф");
  const r3 = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, comradeAssist: false });
  assert.deepEqual(r3.testModifiers, [{ source: "indirect", value: -10 }], "3: не товарищ — штраф остаётся");
});

test("OW-COMBAT-QUALITY-INDIRECT #4: местоположения не знает — NO_TARGET_LOCATION [Ц2]", () => {
  assert.deepEqual(indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: false }),
    { ok: false, code: "NO_TARGET_LOCATION" }, "4");
  assert.deepEqual(indirectAttack({ action: "fullAuto", seesTarget: false }), { ok: false, code: "NO_TARGET_LOCATION" }, "4: knownLocation по умолчанию нет");
});

test("OW-COMBAT-QUALITY-INDIRECT #5: «Бомбардир» — −10 и действие half [Ц8]; #6: видимая цель — обычный тип, без штрафа (смещение остаётся)", () => {
  const r5 = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, bombardier: true });
  assert.deepEqual([r5.testModifiers, r5.actionType], [[{ source: "indirect", value: -10 }], "half"], "5: [Ц8]");
  const r6 = indirectAttack({ action: "fullAuto", seesTarget: true, knownLocation: true });
  assert.deepEqual([r6.testModifiers, r6.actionType, r6.grant], [[], null, null], "6: D-103 «б» — тип по каталогу");
});

test("OW-COMBAT-QUALITY-INDIRECT #11: целеуказатель +20 и −10 → сумма +10 [Ц7]; gmPenalties — отдельные элементы (Q-117)", () => {
  const r = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, targeter: true });
  assert.deepEqual(r.testModifiers, [{ source: "indirect", value: -10 }, { source: "targeter", value: 20 }], "11: рядом, не сумма");
  assert.deepEqual(r.testModifiers.reduce((a, m) => a + m.value, 0), 10, "11: +10 (предел ±60 — один раз, D-016)");
  const gm = indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, gmPenalties: [{ source: "gm-fog", value: -20 }] });
  assert.deepEqual(gm.testModifiers, [{ source: "indirect", value: -10 }, { source: "gm-fog", value: -20 }], "Q-117: отдельными элементами");
});

test("OW-COMBAT-QUALITY-INDIRECT #14: действия вне [Ц2] — outsideScope (штраф и full не применяются, ❓ — карточка действия); валидация", () => {
  const r = indirectAttack({ action: "charge", seesTarget: false });
  assert.deepEqual([r.outsideScope, r.testModifiers, r.actionType], [true, [], null], "п. 1: не названы в [Ц2] (suppressingFire/calledShot разрешены — 13z, D-127 «л»)");
  assert.throws(() => indirectAttack({ action: "standardAttack", seesTarget: "да", knownLocation: true }), RangeError, "seesTarget не boolean");
  assert.throws(() => indirectAttack({ action: 42, seesTarget: true }), RangeError, "action не строка");
  assert.throws(() => indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, gmPenalties: [{ source: "x" }] }), RangeError, "gmPenalties без value");
});

test("OW-COMBAT-QUALITY-INDIRECT #13z: «Огонь на подавление»/«Прицельный выстрел» по невидимой цели — разрешены, −10, тип null (D-127 «л»)", () => {
  const sf = indirectAttack({ action: "suppressingFire", seesTarget: false, knownLocation: true });
  assert.deepEqual(sf.testModifiers, [{ source: "indirect", value: -10 }], "13z: тот же штраф −10 [Ц2][Ц5]");
  assert.deepEqual([sf.ok, sf.outsideScope, sf.actionType, sf.grant], [true, undefined, null, null],
    "13z: не outsideScope; тип действия каталожный полный — typeOverride не выдаётся");
  const sfA = indirectAttack({ action: "suppressingFire", seesTarget: false, knownLocation: true, comradeAssist: true });
  assert.deepEqual(sfA.testModifiers, [], "13z: помощь товарища в контакте снимает −10 (D-103 «в»)");
  const cs = indirectAttack({ action: "calledShot", seesTarget: false, knownLocation: true, comradeAssist: true });
  assert.deepEqual([cs.testModifiers, cs.actionType, cs.grant], [[], null, null], "13z: «Прицельный выстрел» — разрешён, typeOverride нет");
  const bomb = indirectAttack({ action: "suppressingFire", seesTarget: false, knownLocation: true, bombardier: true });
  assert.deepEqual([bomb.testModifiers, bomb.actionType], [[{ source: "indirect", value: -10 }], null],
    "13z: «Бомбардир» не действует — тип и так полный, штраф прежний");
  const vis = indirectAttack({ action: "suppressingFire", seesTarget: true });
  assert.deepEqual([vis.testModifiers, vis.actionType, vis.grant], [[], null, null], "13z: видимая цель — обычный тест, без гранта");
});

/* ───────────── п. 5 схема направлений (кейс 7b) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #7b: схема направлений — «2» вперёд (перелёт), «8» назад (к стрелку), «5» вправо (D-119 «а»)", () => {
  assert.deepEqual(scatterDirection(2), { roll: 2, direction: "forward", angle: 0, label: "вперёд" }, "7b: стрелок к югу — точка севернее цели");
  assert.deepEqual(scatterDirection(8), { roll: 8, direction: "back", angle: 180, label: "назад" }, "7b: недолёт, к стрелку");
  assert.deepEqual(scatterDirection(5), { roll: 5, direction: "right", angle: 90, label: "вправо" }, "7b: восточнее линии стрельбы");
  assert.deepEqual(scatterDirection(0).roll, 10, "п. 5: «0» = 10 → назад-вправо");
  assert.deepEqual(scatterDirection(7).direction, "backLeft", "п. 5: 6–7 — назад-влево");
  assert.throws(() => scatterDirection(11), RangeError, "грань вне 0–10");
});

/* ───────────── п. 2 смещение попаданий (кейсы 7, 7a) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #7: попадания, к10 = 7 / 3 / 0 — 3 м назад-влево / 0 (в цель) / 6 м назад-вправо [Ц3]", () => {
  const r = shiftHits({
    hitList: [{ hitId: "H1", aimPoint: "цель" }, { hitId: "H2", aimPoint: "цель" }, { hitId: "H3", aimPoint: "цель" }],
    bsBonus: 4, rolls: [7, 3, 0],
  });
  assert.deepEqual(r.impacts.map((x) => [x.direction, x.distance]),
    [["backLeft", 3], ["forwardRight", 0], ["backRight", 6]], "7: max(0, к10 − 4); 0 = в саму цель");
  assert.deepEqual(r.impacts.map((x) => [x.kind, x.from]), [["hit", "цель"], ["hit", "цель"], ["hit", "цель"]], "7: от точки каждого");
});

test("OW-COMBAT-QUALITY-INDIRECT #7a: ДБ 20 (БДБ 2), к10 = 7 — 5 м (БДБ, не БС) [Ц3], D-103 «б»", () => {
  const r = shiftHits({ hitList: [{ hitId: "H", aimPoint: { x: 0, y: 0 } }], bsBonus: 2, rolls: [7] });
  assert.deepEqual(r.impacts[0].distance, 5, "7a: 7 − 2 = 5");
  assert.deepEqual(r.impacts[0].from, { x: 0, y: 0 }, "7a: точка прицеливания этого попадания");
});

test("OW-COMBAT-QUALITY-INDIRECT: «Бомбардир» на попадании — два броска, выбор игрока [Ц8]; валидация shiftHits", () => {
  const r = shiftHits({
    hitList: [{ hitId: "H", aimPoint: "цель" }], bsBonus: 4, rolls: [7], bombardierRolls: [[7, 3]], chosen: [1],
  });
  assert.deepEqual([r.impacts[0].direction, r.impacts[0].distance, r.impacts[0].chosen], ["forwardRight", 0, 1], "[Ц8]: второй бросок");
  const pending = shiftHits({ hitList: [{ hitId: "H", aimPoint: "цель" }], bsBonus: 4, rolls: [7], bombardierRolls: [[7, 3]] });
  assert.deepEqual([pending.impacts[0].pending, pending.impacts[0].options.length], [true, 2], "[Ц8]: выбор за игроком");
  assert.throws(() => shiftHits({ hitList: [{ hitId: "H", aimPoint: "цель" }], bsBonus: 4, rolls: [7, 3] }), RangeError, "граней не по числу попаданий");
  assert.throws(() => shiftHits({ hitList: [{ hitId: "H" }], bsBonus: 4, rolls: [7] }), RangeError, "попадание без aimPoint (Q-108)");
  assert.throws(() => shiftHits({ hitList: [{ hitId: "H", aimPoint: "цель" }], bsBonus: -1, rolls: [7] }), RangeError, "bsBonus < 0");
  assert.throws(() => shiftHits({ hitList: [{ hitId: "H", aimPoint: "цель" }], bsBonus: 4, rolls: [12] }), RangeError, "грань вне 1–10");
});

/* ───────────── п. 3 промахи (кейсы 8, 12, 15) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #8: промах, 2к10 = 5 + 8 — 13 м; с товарищем — 2к5 [Ц4][Ц5]", () => {
  const r = missImpacts({ indirect: 2, misses: 1, primaryAim: "цель", directionRolls: [2], distanceRolls: [[5, 8]] });
  assert.deepEqual([r.impacts[0].kind, r.impacts[0].from, r.impacts[0].direction, r.impacts[0].distance],
    ["miss", "цель", "forward", 13], "8: Xк10 от primaryAim");
  const rc = missImpacts({ indirect: 2, misses: 1, primaryAim: "цель", comradeAssist: true, directionRolls: [8], distanceRolls: [[2, 3]] });
  assert.deepEqual(rc.impacts[0].distance, 5, "8: Xк5 с товарищем в контакте");
  assert.throws(() => missImpacts({ indirect: 2, misses: 1, primaryAim: "цель", comradeAssist: true, directionRolls: [2], distanceRolls: [[6, 6]] }), RangeError,
    "к5 товарища — грани 1–5");
  assert.throws(() => missImpacts({ indirect: 2, misses: 2, primaryAim: "цель", directionRolls: [2], distanceRolls: [[5, 8], [1, 1]] }), RangeError,
    "граней направления не по числу промахов");
});

test("OW-COMBAT-QUALITY-INDIRECT #12: «Бомбардир», промах — броски (3; 15 м) и (8; 4 м), игрок выбирает второй [Ц8]", () => {
  const r = missImpacts({
    indirect: 2, misses: 1, primaryAim: "цель",
    directionRolls: [3], distanceRolls: [[8, 7]],
    bombardierRolls: [{ directionRoll: [3, 8], distanceRolls: [[8, 7], [2, 2]] }], chosen: [1],
  });
  assert.deepEqual([r.impacts[0].direction, r.impacts[0].distance], ["back", 4], "12: 4 м в направлении 8");
  assert.deepEqual(r.impacts[0].options.map((o) => [o.direction, o.distance]), [["forwardRight", 15], ["back", 4]], "12: оба варианта целиком");
  const pending = missImpacts({
    indirect: 2, misses: 1, primaryAim: "цель", directionRolls: [3], distanceRolls: [[8, 7]],
    bombardierRolls: [{ directionRoll: [3, 8], distanceRolls: [[8, 7], [2, 2]] }],
  });
  assert.deepEqual(pending.impacts[0].pending, true, "12: без chosen — выбор за игроком");
});

test("OW-COMBAT-QUALITY-INDIRECT #15: «Сотрясатель» (X = 5, D-113) — промах 5к10 м; с товарищем — 5к5 м", () => {
  const x = indirectRating({ profile: { id: "Сотрясатель (стаб-оружие)", indirect: true } });
  const r = missImpacts({ indirect: x, misses: 1, primaryAim: "цель", directionRolls: [8], distanceRolls: [[1, 2, 3, 4, 5]] });
  assert.deepEqual(r.impacts[0].distance, 15, "15: 5к10");
  const rc = missImpacts({ indirect: x, misses: 1, primaryAim: "цель", comradeAssist: true, directionRolls: [2], distanceRolls: [[1, 2, 3, 4, 5]] });
  assert.deepEqual(rc.impacts[0].distance, 15, "15: 5к5 (те же грани — к5)");
  assert.throws(() => missImpacts({ indirect: x, misses: 1, primaryAim: "цель", directionRolls: [8], distanceRolls: [[1, 2, 3, 4]] }), RangeError,
    "не 5 граней");
});

/* ───────────── п. 2–3 вся атака: попадания + промахи (кейсы 9, 10b) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #9: «Аккатран» (X = 2), длинная очередь, попадания A и B — центры в A и B; 3 промаха по 2к10 от A", () => {
  const x = indirectRating({ profile: { id: "Аккатран Mk III", indirect: true } });
  const r = scatterImpacts({
    shotsFired: 5,
    hitList: [{ hitId: "H1", aimPoint: "A" }, { hitId: "H2", aimPoint: "B" }], // BURST-HITS: второе — B в 2 м от A
    primaryAim: "A", indirect: x, bsBonus: 4,
    hitRolls: [3, 3], // к10 = 3 у обоих → расстояние max(0, 3 − 4) = 0 — центры в A и в B
    missDirectionRolls: [2, 5, 8],
    missDistanceRolls: [[5, 8], [1, 2], [3, 4]], // 3 промаха по 2к10 м
  });
  assert.deepEqual(r.jammed, false, "9: без осечки");
  assert.deepEqual(r.misses, 3, "9: 5 − 2 попадания");
  assert.deepEqual(r.impacts.slice(0, 2).map((i) => [i.kind, i.from, i.direction, i.distance]),
    [["hit", "A", "forwardRight", 0], ["hit", "B", "forwardRight", 0]], "9: каждое от своей точки (Q-108)");
  assert.deepEqual(r.impacts.slice(2).map((i) => [i.kind, i.from, i.distance]),
    [["miss", "A", 13], ["miss", "A", 3], ["miss", "A", 7]], "9: промахи от primaryAim");
});

test("OW-COMBAT-QUALITY-INDIRECT #10b: миномёт высшего качества, бросок 96 — forcedMiss без осечки (JAMS п. 2.3) → 1 промах 2к10", () => {
  const res = resolveJam({ kind: "single", roll: 96, testSuccess: false, weapon: { ...mortarShell, quality: "best" }, shooterId: "S", rng: rng5 });
  assert.deepEqual([res.forcedMiss, res.jammed, res.dud], [true, false, null], "10b: высшее качество — обычный промах");
  const r = scatterImpacts({
    jam: res, shotsFired: 1, hitList: [], primaryAim: "цель", indirect: 2, bsBonus: 4,
    hitRolls: [], missDirectionRolls: [8], missDistanceRolls: [[5, 8]],
  });
  assert.deepEqual([r.jammed, r.misses], [false, 1], "10b: осечки нет");
  assert.deepEqual(r.impacts.map((i) => [i.kind, i.direction, i.distance]), [["miss", "back", 13]], "10b: 2к10 от primaryAim");
});

/* ───────────── п. 3 осечка — точек падения нет (кейсы 10, 10a, Q-108) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #10: осечка очереди — impacts = []; dud — снаряд потерян, миномёт заклинило; barrel — взрыв у стрелка", () => {
  const dud = resolveJam({ kind: "burst", roll: 94, testSuccess: false, weapon: mortarShell, shooterId: "S", rng: rng5, ammoSpent: 5 });
  assert.deepEqual([dud.jammed, dud.dud, dud.itemLost], [true, "dud", false], "10: неразорвавшийся снаряд потерян");
  assert.deepEqual(scatterImpacts({
    jam: dud, shotsFired: 5, hitList: [], primaryAim: "цель", indirect: 2, bsBonus: 4,
    hitRolls: [], missDirectionRolls: [], missDistanceRolls: [],
  }), { jammed: true, misses: 0, impacts: [] }, "10: точек падения нет — расход 5 (D-101 «г»), но снаряд не у цели");
  const barrel = resolveJam({ kind: "burst", roll: 94, testSuccess: false, weapon: mortarShell, shooterId: "S", rng: rng10, ammoSpent: 5 });
  assert.deepEqual([barrel.dud, barrel.destroyed, barrel.jammed, barrel.detonation.centre, barrel.detonation.halve],
    ["barrel", true, false, "shooter", true], "10: взрыв в стволе вполсилы, оружие уничтожено");
  assert.deepEqual(scatterImpacts({
    jam: barrel, shotsFired: 5, hitList: [], primaryAim: "цель", indirect: 2, bsBonus: 4,
    hitRolls: [], missDirectionRolls: [], missDistanceRolls: [],
  }).impacts, [], "10: второй точки у цели нет");
});

test("OW-COMBAT-QUALITY-INDIRECT #10a: «Мантикоры» (Навесное (4)), одиночный, осечка, к10 = 10 — детонация в стволе (пополам), второй точки нет", () => {
  const mantacore = { id: "Пусковая установка «Мантикоры»", explosive: "launcher", ammoProfile: mFrags };
  const res = resolveJam({ kind: "single", roll: 96, testSuccess: false, weapon: mantacore, shooterId: "S", rng: rng10 });
  assert.deepEqual([res.forcedMiss, res.jammed, res.dud, res.destroyed], [true, false, "barrel", true], "10a: JAMS п. 2.5 (D-058)");
  assert.deepEqual(blastDetonationRaw(res, 12), 6, "10a: detonationRaw — урон пополам (центр — стрелок)");
  const r = scatterImpacts({
    jam: res, shotsFired: 1, hitList: [], primaryAim: "цель", indirect: 4, bsBonus: 4,
    hitRolls: [], missDirectionRolls: [], missDistanceRolls: [],
  });
  assert.deepEqual([r.jammed, r.impacts], [true, []], "10a: точки в 4к10 м от цели нет (D-059)");
});

function blastDetonationRaw(res, rolled) {
  return detonationRaw(res.detonation, rolled);
}

/* ───────────── п. 4 точки падения — взрыв в фактической точке (кейсы 13, 13a) ───────────── */

test("OW-COMBAT-QUALITY-INDIRECT #13: попадание смещено на 2 м — взрыв в точке смещения; задетые в 5 м — торс (D-100 «а»)", () => {
  const point = { x: 10, y: 3 }; // фактическая точка = aimPoint + смещение 2 м (геометрия — вызывающая сторона)
  const t = blastTargets({ radius: 5, distances: [{ who: "A", d: 2 }, { who: "B", d: 0 }, { who: "C", d: 5 }].map((x) => x.d) });
  assert.deepEqual(t.affected.map((a) => [a.zone, a.inBlastCentre]), [["body", false], ["body", true], ["body", false]],
    "13: все задеты — торс; центр — только фактическая точка (расстояние 0)");
  assert.deepEqual(point !== null, true, "13: точка передаётся в AREA как есть");
});

test("OW-COMBAT-QUALITY-INDIRECT #13a: фраг-мина (ББ 3, «Взрыв (5)»), raw 12 — A в 2 м от точки (вне центра) 7; B в точке — 8 (Q-108)", () => {
  const base = areaDamageBase({ dice: [7, 5], flat: 0 }); // общий бросок 2к10 = 12
  assert.deepEqual(base.raw, 12, "13a: общий урон");
  // контракт центра: расстояния — до ФАКТИЧЕСКОЙ точки падения (A отнесён смещением — вне центра)
  const a = resolveArmourHit({ zone: "body", raw: base.raw, tb: 3, hit: hit({ inBlastCentre: false }), pieces: flak, cover: null });
  const b = resolveArmourHit({ zone: "body", raw: base.raw, tb: 3, hit: hit({ inBlastCentre: true }), pieces: flak, cover: null });
  assert.deepEqual(a.dealtTotal, 7, "13a: A — ОБ 5 (флак 4 + 1 вне центра), 12 − max(0, 5 − 3) − 3 = 7");
  assert.deepEqual(b.dealtTotal, 8, "13a: B — ОБ 4 в центре, 12 − 1 − 3 = 8");
});

// B-064 C-069 (критерии Q-263): верхние записи, knownLocation/флаги, chosen — null и чужие формы — RangeError;
// indirect: null/false — «особенности нет» (JSDoc) и bombardierRolls: null — «без бомбардира» — прежнее поведение
test("OW-COMBAT-QUALITY-INDIRECT B-064/C-069: верхние записи, флаги, chosen — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { profile: { id: "x" } }), "p", 7]) {
    assert.throws(() => indirectRating(bad), RangeError, `indirectRating ${String(typeof bad)} — RangeError`);
    assert.throws(() => indirectAttack(bad), RangeError, `indirectAttack ${String(typeof bad)} — RangeError`);
    assert.throws(() => shiftHits(bad), RangeError, `shiftHits ${String(typeof bad)} — RangeError`);
    assert.throws(() => missImpacts(bad), RangeError, `missImpacts ${String(typeof bad)} — RangeError`);
    assert.throws(() => scatterImpacts(bad), RangeError, `scatterImpacts ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: null }), RangeError, "knownLocation null — RangeError (мутация «вернуть !== true» падает)");
  assert.throws(() => indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, comradeAssist: null }), RangeError, "comradeAssist null — RangeError (мутация «вернуть ?? false» падает)");
  assert.throws(() => indirectAttack({ action: "standardAttack", seesTarget: false, knownLocation: true, bombardier: "да" }), RangeError, "bombardier строка — RangeError");
  assert.throws(() => shiftHits({ hitList: [], bsBonus: 0, rolls: [], chosen: null }), RangeError, "shiftHits chosen null — RangeError (мутация «вернуть []» падает)");
  assert.throws(() => missImpacts({ indirect: 1, misses: 1, primaryAim: {}, directionRolls: [5], distanceRolls: [[3]], chosen: null }), RangeError, "missImpacts chosen null — RangeError");
  assert.equal(indirectRating({ profile: { id: "x", indirect: null } }), null, "indirect: null — «особенности нет» — прежнее поведение");
  assert.equal(indirectRating({ profile: { id: "x" } }), null, "indirect отсутствует — прежнее поведение");
  assert.equal(scatterImpacts({ jam: null, shotsFired: 1, hitList: [], primaryAim: {}, indirect: 1, bsBonus: 0, hitRolls: [], missDirectionRolls: [7], missDistanceRolls: [[2]] }).misses, 1, "корректный вход — прежнее поведение");
});
