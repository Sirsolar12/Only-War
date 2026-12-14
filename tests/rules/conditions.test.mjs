/**
 * Тест-кейсы карточки OW-COMBAT-CONDITIONS (состояния персонажа).
 * Ожидания — дословно из таблицы «Тест-кейсы» карточки (снимок 5711117). Фикстура карточки:
 * тестовый гвардеец — Лов 35 (бонус 3), Вын 35 (БВ 3), ДБ 35, ББ 35, 10 ран; «Медика» 35 —
 * искусственная (у подлинного NPC её нет, Инт 28, без тренировки −20, с. 107 — кейс 1a).
 * Помощник — «Медика» 40. Предел ±60 — D-016; «автоматически проваливает» — D-014 (провал без броска).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  amputationSide,
  bleedingHelp, bleedingDeathRoll, applyBleeding, stopAllBleeding, bleedingOfEffect,
  blindnessTest, deafnessTest,
  limbLossResolve, uselessLimbPenalties, limbLossProcedure, stumpCare,
  amputationEffects, mergeAmputations,
  fallDamage,
  startBreathHold, breathHoldTick, switchBreathMode, breathOxygen, breathDeathTimer,
  startVacuum, vacuumRound,
  lossOfConsciousness,
} from "../../system/module/data/conditions.mjs";
import { critRowEffects } from "../../system/module/data/crit-rows.mjs";
import { filterCritEffects, settleCritEffects } from "../../system/module/data/critical-effects.mjs";

const GUARD = { t: 35, tb: 3, ws: 35, bs: 35, agB: 3, halfMove: 3, wounds: { max: 10, damage: 0, crit: 0 } };
const origin = (applicationId, tableId = "table-8-22", row = 6) => ({ tableId, row, applicationId });
const bleedingEffect = (id, tableId, row) => ({ kind: "bleeding", source: "crit", origin: origin(id, tableId, row) });

/* ───────────── п. 1: кровотечение (кейсы 1–6, 1a) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 1: самопомощь без действий — −10, остановлено, броска смерти нет", () => {
  const r = bleedingHelp({ characteristic: 35, rank: 1, roll: 20, self: true, acted: false });
  assert.equal(r.target, 25, "1: цель 35 − 10 = 25");
  assert.equal(r.success, true, "1: 20 ≤ 25 — остановлено");
  assert.equal(r.stopBleeding, true, "1: успех → stopBleeding (п. 1.3)");
});

test("OW-COMBAT-CONDITIONS кейс 2: в ходу стрелял — −30; провал; к100 07 — смерть", () => {
  const r = bleedingHelp({ characteristic: 35, rank: 1, roll: 20, self: true, acted: true });
  assert.equal(r.target, 5, "2: цель 35 − 30 = 5");
  assert.equal(r.success, false, "2: 20 > 5 — не остановлено");
  assert.deepEqual(bleedingDeathRoll({ rolls: [7] }), { rolled: true, died: true }, "2: 07 ≤ 10 — смерть");
});

test("OW-COMBAT-CONDITIONS кейс 3: перевязочный пакет +30 — остановлено", () => {
  const r = bleedingHelp({ characteristic: 35, rank: 1, modifiers: [30], roll: 20, self: true, acted: true });
  assert.equal(r.target, 35, "3: цель 5 + 30 = 35 [Ц2]");
  assert.equal(r.stopBleeding, true, "3: остановлено");
});

test("OW-COMBAT-CONDITIONS кейс 1a: подлинный NPC-гвардеец без «Медики» — оба варианта провал", () => {
  const a = bleedingHelp({ characteristic: 28, rank: 0, roll: 20, self: true, acted: false });
  assert.equal(a.target, -2, "1a: цель 28 − 20 − 10 = −2 (с. 107, ревью Q-109)");
  assert.equal(a.success, false, "1a: 20 > −2 — провал");
  const b = bleedingHelp({ characteristic: 28, rank: 0, modifiers: [30], roll: 20, self: true, acted: true });
  assert.equal(b.target, 8, "1a: цель 28 − 20 − 30 + 30 = 8");
  assert.equal(b.success, false, "1a: 20 > 8 — провал");
});

test("OW-COMBAT-CONDITIONS кейс 4: «Крепкий орешек» — смерть только если оба 01–10", () => {
  assert.deepEqual(bleedingDeathRoll({ rolls: [7, 42], dieHard: true }), { rolled: true, died: false }, "4: жив [Ц3]");
  assert.equal(bleedingDeathRoll({ rolls: [7, 5], dieHard: true }).died, true, "4: оба ≤ 10 — смерть");
  assert.equal(bleedingDeathRoll({ rolls: [42, 42], dieHard: true }).died, false, "4: оба > 10 — жив");
  assert.throws(() => bleedingDeathRoll({ rolls: [7], dieHard: true }), RangeError, "одного броска недостаточно");
});

test("OW-COMBAT-CONDITIONS кейс 5: бессознательный бросает смерть как обычно; помощь другого — −10", () => {
  assert.deepEqual(bleedingDeathRoll({ rolls: [55] }), { rolled: true, died: false }, "5: к100 55 — жив");
  const h = bleedingHelp({ characteristic: 40, rank: 1, roll: 12, self: false });
  assert.equal(h.target, 30, "5: цель 40 − 10 = 30 (полное действие, D-106 «б»)");
  assert.equal(h.stopBleeding, true, "5: остановлено");
});

test("OW-COMBAT-CONDITIONS кейс 6: одна перевязка снимает все экземпляры", () => {
  const instances = [bleedingEffect("r1", "table-8-19", 5), bleedingEffect("r2", "table-8-22", 3)];
  assert.deepEqual(stopAllBleeding(instances), [], "6: сняты оба (п. 1.3)");
});

/* ───────────── п. 2: слепота и глухота (кейсы 7–8) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 7: слепой — ДБ автопровал, ББ −30", () => {
  const db = blindnessTest({ kind: "ranged", tag: null, base: 35 });
  assert.equal(db.autoFail, true, "7: тест ДБ — автопровал [Ц4]");
  assert.equal(db.test.dof, 1, "7: провал без броска (OW-CORE-AUTO-SUCCESS-FAILURE)");
  const melee = blindnessTest({ kind: "melee", tag: null, base: 35 });
  assert.equal(melee.autoFail, false, "7: тест ББ — не автопровал");
  assert.equal(melee.target, 5, "7: цель 35 − 30 = 5 [Ц4]");
  assert.equal(blindnessTest({ kind: null, tag: "sightBased", base: 35 }).autoFail, true, "7: sightBased — автопровал");
  assert.equal(blindnessTest({ kind: null, tag: "sightAided", base: 40 }).target, 10, "7: sightAided — −30");
});

test("OW-COMBAT-CONDITIONS кейс 8: глухой — тест на звук автопровал", () => {
  assert.equal(deafnessTest({ tag: "hearingBased" }).autoFail, true, "8: автопровал [Ц5]");
  assert.deepEqual(deafnessTest({ tag: null }), { autoFail: false }, "8: прочие тесты без изменений");
});

/* ───────────── п. 3: бесполезная конечность и риск потери (кейсы 9, 16a, 29a) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 9: тест сохранён — limbUseless 4 недели, штрафы строки arm", () => {
  const eff = { kind: "limbLossTest", limb: "rightArm", mod: 0, origin: origin("r1", "table-8-19", 6) };
  const r = limbLossResolve({ effect: eff, toughness: 35, modifiers: [20], roll: 50, weeksD10: 5 });
  assert.equal(r.target, 55, "9: цель 35 + 0 + 20 (помощь медика) = 55 [Ц6]");
  assert.equal(r.outcome, "limbUseless", "9: успех");
  assert.deepEqual(r.instance, {
    kind: "limbUseless", limb: "rightArm", part: "arm", duration: { weeks: 4 }, origin: eff.origin,
  }, "9: к5 3 → 4 недели (1к5+1), часть — вся конечность зоны");
  const pen = uselessLimbPenalties({ part: "arm", halfMove: 3 });
  assert.deepEqual([pen.twoHandsTests, pen.twoHandedWeapon, pen.strapShield], [-20, false, false],
    "9: −20 тестам обеими руками, двуручное нельзя, щит не примотать");
});

test("OW-COMBAT-CONDITIONS кейс 10: провал теста → операция успешна → ампутация + кровотечение", () => {
  const eff = { kind: "limbLossTest", limb: "rightArm", mod: 0, origin: origin("r1", "table-8-19", 6) };
  const f = limbLossResolve({ effect: eff, toughness: 35, modifiers: [20], roll: 70, weeksD10: 5 });
  assert.equal(f.outcome, "limbLossProcedure", "10: провал → операция");
  const op = limbLossProcedure({ effect: f.procedure, medic: { characteristic: 40, rank: 1 }, roll: 25, instances: [] });
  assert.equal(op.target, 30, "10: «Медика» 40 − 10 = 30 [Ц6][Ц7]");
  assert.deepEqual(op.amputation, { part: "arm", side: "right", surgical: true }, "10: ампутация правой руки (шаг 2, Q-170)");
  assert.equal(op.bleedingApplied, true, "10: шаг 4 — жив → кровотечение [Ц6][Ц8]");
  assert.deepEqual(op.instances.map((i) => i.origin.applicationId), ["r1"], "10: bleeding с origin строки операции");
});

test("OW-COMBAT-CONDITIONS кейс 11: провал операции — 1к10 режущего без брони и БВ; если жив — кровотечение", () => {
  const eff = { kind: "limbLossProcedure", limb: "rightArm", part: "arm", origin: origin("r1", "table-8-19", 3) };
  const op = limbLossProcedure({
    effect: eff, medic: { characteristic: 40, rank: 1 }, roll: 80, damageD10: 7,
    wounds: { max: 10, damage: 9, crit: 0 }, instances: [], applicationId: "op1",
  });
  assert.equal(op.target, 30, "11: тест «Медики» −10");
  assert.deepEqual(op.amputation, { part: "arm", side: "right", surgical: true }, "11: ампутация всё равно удаётся [Ц6] (side — Q-170)");
  assert.deepEqual([op.normal, op.overflow, op.critTotal], [1, 6, 6], "11: урон 7 → 1 обычный + 6 крит. (без брони и БВ, D-106 «ж»)");
  assert.equal(op.tableId, "table-8-19", "11: Таблица режущих критов, рука");
  assert.equal(op.row, 6, "11: крит 6");
  assert.deepEqual(op.rowEffects.map((e) => e.kind), ["stun", "limbLossTest", "narrative"], "11: строка 6 (8-19/6)");
  assert.equal(op.died, false, "11: пациент жив (смерти в строке нет)");
  assert.equal(op.bleedingApplied, true, "11: если жив — кровотечение (шаг 4)");
});

test("OW-COMBAT-CONDITIONS кейс 16a: бесполезная кисть/стопа — отображения строк hand/foot (ревью Q-109)", () => {
  const hand = uselessLimbPenalties({ part: "hand", halfMove: 3 });
  assert.deepEqual([hand.twoHandsTests, hand.twoHandedWeapon, hand.strapShield], [-20, false, true],
    "16a: кисть — щит можно примотать [Ц9]");
  const foot = uselessLimbPenalties({ part: "foot", halfMove: 3 });
  assert.deepEqual([foot.halfMove, foot.mobilityTests, foot.evasion], [2, -20, true],
    "16a: стопа — 3 → 2 м, −20 «Скрытности», «Уклонение» доступно [Ц12]");
});

test("OW-COMBAT-CONDITIONS кейс 29a: медика нет — операция откладывается (D-114 «е»)", () => {
  const eff = { kind: "limbLossProcedure", limb: "rightLeg", part: "leg", origin: origin("r1", "table-8-22", 6) };
  const rowBleeding = bleedingEffect("r1", "table-8-22", 6);
  const r = limbLossProcedure({ effect: eff, instances: [rowBleeding] });
  assert.equal(r.deferred, true, "29a: отложена");
  assert.deepEqual(r.limbUseless, {
    kind: "limbUseless", limb: "rightLeg", part: "leg", duration: "untilSurgery", origin: eff.origin,
  }, "29a: limbUseless untilSurgery");
  assert.deepEqual(r.instances, [rowBleeding], "29a: кровотечение строки остаётся, нового нет");
});

/* ───────────── п. 4: ампутация (кейсы 12–16, 29b–29g) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 12: культя без врача — к100 15 заживает / 60 смерть через 1к10 дней", () => {
  const good = stumpCare({ d100: 15, daysD10: 4, delayD10: 6 });
  assert.deepEqual(good, { heals: true, healDelayDays: 8 }, "12: заживает сама; урон не восстанавливается 8 дней [Ц8]");
  const bad = stumpCare({ d100: 60, daysD10: 4, delayD10: 6 });
  assert.deepEqual(bad, { heals: false, deathInDays: 4, healDelayDays: 8 }, "12: смерть через 4 дня; задержка 8 дней в обоих случаях");
  assert.deepEqual(stumpCare({ medicCare: true, delayD10: 6 }), { heals: true, healDelayDays: 8 }, "12: уход медика — без теста (D-114 «ж»)");
});

test("OW-COMBAT-CONDITIONS кейс 13: потерян глаз — сама ДБ −10 (бонус 3 → 2), −20 зрению", () => {
  const e = amputationEffects({ part: "eye", bs: 35 });
  assert.deepEqual(e.charLoss, { char: "bs", amount: 10 }, "13: D-106 «г» — сама характеристика [Ц11]");
  assert.equal(e.bs, 25, "13: ДБ 35 → 25");
  assert.equal(e.bsBonus, 2, "13: бонус 3 → 2");
  assert.equal(e.sightTests, -20, "13: −20 к тестам со зрением");
  assert.equal(e.blind, undefined, "13: один глаз — не слепой");
  const both = amputationEffects({ part: "eye", bs: 25, secondEye: true });
  assert.deepEqual(both.blind, { kind: "blind", duration: "permanent" }, "13: оба глаза → blind permanent [Ц11]");
});

test("OW-COMBAT-CONDITIONS кейс 14: ведущая кисть — −20 ББ, −10 за каждые 100 опыта", () => {
  assert.equal(amputationEffects({ part: "hand", dominantHand: true, xpSpent: 0 }).wsPenalty, -20, "14: −20 [Ц9]");
  assert.equal(amputationEffects({ part: "hand", dominantHand: true, xpSpent: 100 }).wsPenalty, -10, "14: 100 опыта → −10");
  assert.equal(amputationEffects({ part: "hand", dominantHand: true, xpSpent: 200 }).wsPenalty, 0, "14: 200 → 0");
  assert.equal(amputationEffects({ part: "hand", dominantHand: true, xpSpent: 300 }).wsPenalty, 0, "14: до 0");
});

test("OW-COMBAT-CONDITIONS кейс 15: стопа — скорость ÷2 вверх, −20 «Скрытности»", () => {
  const e = amputationEffects({ part: "foot", halfMove: 3 });
  assert.equal(e.halfMove, 2, "15: 3 → 2 м (÷ 2 вверх) [Ц12]");
  assert.deepEqual([e.moveActions, e.mobilityTests], [-20, -20], "15: −20 к передвижению и подвижности");
  assert.equal(e.evasion, true, "15: «Уклонение» доступно (строка foot)");
});

test("OW-COMBAT-CONDITIONS кейс 16: нога — как 15 + «Уклонение» недоступно; обе ноги — 0", () => {
  const e = amputationEffects({ part: "leg", halfMove: 3 });
  assert.equal(e.halfMove, 2, "16: скорость ÷2 вверх [Ц13]");
  assert.equal(e.evasion, false, "16: «Уклонение» недоступно [Ц13]");
  assert.equal(amputationEffects({ part: "leg", halfMove: 3, bothLegs: true }).halfMove, 0, "16: обе ноги — ходить нельзя");
});

test("OW-COMBAT-CONDITIONS кейс 29b: отложенная операция провалена — ампутация + 4 режущего → 8-22/2", () => {
  const eff = { kind: "limbLossProcedure", limb: "rightLeg", part: "leg", origin: origin("r1", "table-8-22", 6) };
  const rowBleeding = bleedingEffect("r1", "table-8-22", 6);
  const op = limbLossProcedure({
    effect: eff, instances: [rowBleeding], medic: { characteristic: 40, rank: 1 }, roll: 35,
    damageD10: 4, wounds: { max: 10, damage: 8, crit: 0 }, applicationId: "op1",
  });
  assert.equal(op.target, 30, "29b: Медика 40 − 10 = 30, бросок 35 — провал");
  assert.deepEqual(op.amputation, { part: "leg", side: "right", surgical: true }, "29b: ампутация (side — Q-170)");
  assert.deepEqual([op.normal, op.overflow, op.critTotal], [2, 2, 2], "29b: 4 режущего → 2 обычных + крит. 2");
  assert.equal(op.tableId, "table-8-22", "29b: 8-22");
  assert.equal(op.row, 2, "29b: строка 2 — не смертельно");
  assert.equal(op.died, false, "29b: пациент жив");
  assert.deepEqual(op.instances.map((i) => i.origin.applicationId), ["r1"],
    "29b: кровотечение — один экземпляр строки (хирургическое не дублирует, п. 4.1)");
  assert.equal(op.bleedingApplied, false, "29b: дубля нет — прежнее действует");
  assert.deepEqual(stumpCare({ medicCare: true, delayD10: 6 }), { heals: true, healDelayDays: 8 },
    "29b: культя под уходом медика заживает без теста");
});

test("OW-COMBAT-CONDITIONS кейс 29c: провал операции по 8-22/10 — прямая ампутация ноги со своим bleeding, затем смерть", () => {
  // исходный крит 8-10/6: limbLossTest foot, Вын 36 против 35 — провал, медика нет
  const row = critRowEffects({ tableId: "table-8-10", row: 6, applicationId: "h1" }, { zone: "rightLeg" });
  const test = row.find((e) => e.kind === "limbLossTest");
  const first = limbLossResolve({ effect: test, toughness: 35, roll: 36 });
  assert.equal(first.outcome, "limbLossProcedure", "29c: тест потери стопы провален");
  const deferred = limbLossProcedure({ effect: first.procedure });
  assert.equal(deferred.deferred, true, "29c: медика нет → untilSurgery");
  assert.deepEqual(uselessLimbPenalties({ part: "foot", halfMove: 3 }),
    { halfMove: 2, moveActions: -20, mobilityTests: -20, evasion: true },
    "29c: скорость 3 → 2, «Уклонение» доступно");
  // позже медик: тест −10, бросок 35 — провал; к10 = 4
  const op = limbLossProcedure({
    effect: first.procedure, instances: [], medic: { characteristic: 40, rank: 1 }, roll: 35,
    damageD10: 4, wounds: { max: 10, damage: 10, crit: 6 }, applicationId: "op2",
  });
  assert.deepEqual(op.amputation, { part: "foot", side: "right", surgical: true }, "29c: хирургическая ампутация правой стопы (side — Q-170)");
  assert.deepEqual([op.normal, op.overflow, op.critTotal], [0, 4, 10], "29c: крит 6 + 4 = 10");
  assert.equal(op.tableId, "table-8-22", "29c: 8-22 «10+»");
  assert.equal(op.row, 10, "29c: строка 10 (includesPrevious строки 9)");
  assert.deepEqual(op.rowEffects.map((e) => e.kind), ["amputation", "death", "narrative", "hazard"], "29c: прямая amputation {leg} + death");
  assert.equal(op.died, true, "29c: смерть от урона операции");
  assert.equal(op.bleedingApplied, false, "29c: хирургического кровотечения, ухода и задержки нет");
  assert.deepEqual(op.instances, [], "29c: экземпляров не добавлено");
  // прямая amputation {leg} строки 10 — своё bleeding по п. 4.1 (origin op2), затем death
  const amp = op.rowEffects.find((e) => e.kind === "amputation");
  const after = applyBleeding({ instances: [], effect: bleedingOfEffect(amp), immune: [] });
  assert.equal(after.applied, true, "29c: прямая ампутация → своё bleeding (п. 4.1)");
  assert.equal(after.instances[0].origin.applicationId, "op2", "29c: origin применения строки 10");
});

test("OW-COMBAT-CONDITIONS кейс 29d: AG-ветвь строки 8-22/2 — успех ничего / провал добавляет отдельный экземпляр", () => {
  const row = critRowEffects({ tableId: "table-8-22", row: 2, applicationId: "op1" }, { zone: "rightLeg" });
  const agTest = row.find((e) => e.kind === "testOrElse");
  const existing = [bleedingEffect("r1", "table-8-22", 6)];
  // бросок 35: успех (35 ≤ 35) — ветви нет
  const ok = settleCritEffects([agTest], () => ({ success: true }), () => {});
  assert.deepEqual(ok.map((e) => e.kind), [], "29d: бросок 35 — успеха ветви провала нет");
  assert.deepEqual(stopAllBleeding(existing).length, 0, "29d: один экземпляр bleeding");
  // бросок 36: провал → prone + bleeding строки (origin op1 — другой источник)
  const fail = settleCritEffects([agTest], () => ({ success: false }), () => {});
  assert.deepEqual(fail.map((e) => e.kind), ["prone", "bleeding"], "29d: сбит с ног и bleeding строки 8-22/2");
  const applied = applyBleeding({ instances: existing, effect: fail.find((e) => e.kind === "bleeding"), immune: [] });
  assert.equal(applied.applied, true, "29d: другой источник (op1) — отдельный экземпляр");
  assert.deepEqual(applied.instances.map((i) => i.origin.applicationId), ["r1", "op1"], "29d: два независимых экземпляра");
});

test("OW-COMBAT-CONDITIONS кейс 29e: остановленное кровотечение → успешная операция → новое хирургическое bleeding", () => {
  const eff = { kind: "limbLossProcedure", limb: "rightLeg", part: "foot", origin: origin("r1", "table-8-22", 6) };
  const instances = [bleedingEffect("r1", "table-8-22", 6)];
  const stopped = bleedingHelp({ characteristic: 40, rank: 1, roll: 20, self: false });
  assert.equal(stopped.target, 30, "29e: медик останавливает (20 против 30)");
  assert.deepEqual(stopAllBleeding(instances), [], "29e: п. 1.3 снимает все экземпляры");
  const op = limbLossProcedure({ effect: eff, instances: [], medic: { characteristic: 40, rank: 1 }, roll: 25 });
  assert.equal(op.outcome, "operated", "29e: операция успешна (25 против 30)");
  assert.equal(op.bleedingApplied, true, "29e: новое хирургическое bleeding (прежний снят — дубля нет)");
  assert.equal(op.instances[0].origin.applicationId, "r1", "29e: origin исходной строки 8-22/6");
  assert.deepEqual(bleedingDeathRoll({ rolls: [5] }), { rolled: true, died: true }, "29e: к100 05 в конце хода — смерть по п. 1");
});

test("OW-COMBAT-CONDITIONS кейс 29f: недублирование по origin.applicationId в обоих порядках; h2 — отдельный", () => {
  const row = critRowEffects({ tableId: "table-8-19", row: 8, applicationId: "h1" }, { zone: "rightArm" });
  const amp = row.find((e) => e.kind === "amputation");
  const t = row.find((e) => e.kind === "testOrElse");
  const settled = settleCritEffects([t], () => ({ success: true }), () => {}); // тест Вын 30 — успех
  assert.deepEqual(settled.map((e) => e.kind), ["stun", "bleeding"], "29f: явное bleeding строки (8-19/8)");
  const ampBleeding = applyBleeding({ instances: [], effect: bleedingOfEffect(amp), immune: [] });
  assert.equal(ampBleeding.applied, true, "29f: ампутационное bleeding (п. 4.1)");
  const explicit = applyBleeding({ instances: ampBleeding.instances, effect: settled.find((e) => e.kind === "bleeding"), immune: [] });
  assert.equal(explicit.applied, false, "29f: явное не дублирует (то же применение h1) — один экземпляр");
  // вариант: ампутационное остановлено до явного (п. 1.3 снимает все)
  const fresh = applyBleeding({ instances: [], effect: settled.find((e) => e.kind === "bleeding"), immune: [] });
  assert.equal(fresh.applied, true, "29f: новый экземпляр — прежний снят остановкой, действует только новый");
  // второе попадание тем же 8-19/8 ('h2') при действующем bleeding от 'h1'
  const row2 = critRowEffects({ tableId: "table-8-19", row: 8, applicationId: "h2" }, { zone: "rightArm" });
  const amp2 = row2.find((e) => e.kind === "amputation");
  const second = applyBleeding({ instances: ampBleeding.instances, effect: bleedingOfEffect(amp2), immune: [] });
  assert.equal(second.applied, true, "29f: другое применение — независимый экземпляр (D-083 «в»)");
  assert.deepEqual(second.instances.map((i) => i.origin.applicationId), ["h1", "h2"], "29f: два экземпляра");
  // иммунитет bleeding (п. 0)
  const immune = applyBleeding({ instances: [], effect: bleedingOfEffect(amp), immune: ["bleeding"] });
  assert.equal(immune.applied, false, "п. 0: иммунитет к bleeding — не накладывается");
});

test("OW-COMBAT-CONDITIONS кейс 29g: прежнее bleeding строки ещё действует — хирургического нет", () => {
  const eff = { kind: "limbLossProcedure", limb: "rightLeg", part: "foot", origin: origin("r1", "table-8-22", 6) };
  const instances = [bleedingEffect("r1", "table-8-22", 6)];
  const op = limbLossProcedure({ effect: eff, instances, medic: { characteristic: 40, rank: 1 }, roll: 25 });
  assert.equal(op.outcome, "operated", "29g: отложенная операция успешна");
  assert.equal(op.bleedingApplied, false, "29g: хирургического bleeding нет (то же применение r1)");
  assert.deepEqual(op.instances.map((i) => i.origin.applicationId), ["r1"], "29g: остаётся один экземпляр");
  assert.deepEqual(stumpCare({ medicCare: true, delayD10: 6 }), { heals: true, healDelayDays: 8 }, "29g: п. 4.2–4.3 — уход медика");
});

test("OW-COMBAT-CONDITIONS кейс 16b: «Долг превыше рассудка» — amputation остаётся, bleeding отфильтрован", () => {
  const explosive = critRowEffects({ tableId: "table-8-11", row: 7, applicationId: "h1" }, { zone: "rightArm" });
  const filteredExplosive = filterCritEffects(explosive, { dutyBeyondReason: true });
  const settledExplosive = settleCritEffects(filteredExplosive, () => ({ success: true }), () => {});
  assert.deepEqual(settledExplosive.map((e) => e.kind), ["amputation"], "16b: взрывная 7 (8-11/7) — только ампутация");
  const impact = critRowEffects({ tableId: "table-8-15", row: 8, applicationId: "h2" }, { zone: "rightArm" });
  const settledImpact = settleCritEffects(filterCritEffects(impact, { dutyBeyondReason: true }), () => ({ success: true }), () => {});
  assert.deepEqual(settledImpact.map((e) => e.kind), ["amputation"], "16b: ударная 8 (8-15/8) — только ампутация");
  assert.equal(settledImpact.some((e) => e.kind === "bleeding") || settledExplosive.some((e) => e.kind === "bleeding"), false,
    "16b: bleeding отфильтрован — броска смерти 10 % нет");
});

test("OW-COMBAT-CONDITIONS кейс 16c: ударный крит 7 — перелом и кровотечение отфильтрованы", () => {
  const row = critRowEffects({ tableId: "table-8-15", row: 7, applicationId: "h1" }, { zone: "rightArm" });
  assert.deepEqual(row.map((e) => e.kind), ["limbBroken", "bleeding"], "16c: рука сломана, кровотечение");
  const filtered = filterCritEffects(row, { dutyBeyondReason: true });
  assert.deepEqual(filtered, [], "16c: оба отфильтрованы (CRITICAL п. 6)");
});

/* ───────────── п. 5: падение (кейсы 17–22) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 17: падение 6 м — торс, raw 10, n 7 (флак не считается)", () => {
  const r = fallDamage({ metres: 6, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds });
  assert.equal(r.zone, "body", "17: к100 45 → торс");
  assert.equal(r.raw, 10, "17: raw = 4 + 6 = 10");
  assert.equal(r.n, 7, "17: n = 10 − 3 = 7 (флак не считается, D-106 «з»)");
  assert.equal(r.tableId, undefined, "17: излишка нет — критов нет");
});

test("OW-COMBAT-CONDITIONS кейс 18: «Мягкое падение» — h = 3, raw 7, n 4", () => {
  const r = fallDamage({ metres: 6, catfall: true, agB: 3, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds });
  assert.equal(r.h, 3, "18: h = 6 − 3 = 3 [Ц15]");
  assert.equal(r.raw, 7, "18: raw = 4 + 3 = 7");
  assert.equal(r.n, 4, "18: n = 7 − 3 = 4");
});

test("OW-COMBAT-CONDITIONS кейс 19: падение 2,5 м — неполный метр не считается, n 0", () => {
  const r = fallDamage({ metres: 2.5, d10: 1, zoneRoll: 45, tb: 3, wounds: GUARD.wounds });
  assert.equal(r.h, 2, "19: h = ⌊2,5⌋ = 2");
  assert.equal(r.raw, 3, "19: raw = 1 + 2 = 3");
  assert.equal(r.n, 0, "19: 3 − 3 = 0");
});

test("OW-COMBAT-CONDITIONS кейс 20: падение 20 м — левая нога, 10 обычных + 12 крит., ударные криты", () => {
  const r = fallDamage({ metres: 20, d10: 5, zoneRoll: 90, tb: 3, wounds: GUARD.wounds });
  assert.equal(r.zone, "leftLeg", "20: к100 90 → левая нога");
  assert.equal(r.n, 22, "20: n = 25 − 3 = 22");
  assert.deepEqual([r.normal, r.overflow, r.critTotal], [10, 12, 12], "20: 10 обычных + 12 крит.");
  assert.equal(r.tableId, "table-8-18", "20: Таблица ударных критов, левая нога");
  assert.equal(r.row, 10, "20: строка 12 → «10+»");
});

test("OW-COMBAT-CONDITIONS кейс 21: сервитор «Машина (4)» — БВ вычитается, «Машина» не защищает", () => {
  const r = fallDamage({ metres: 6, d10: 4, zoneRoll: 45, tb: 4, wounds: { max: 10, damage: 0, crit: 0 } });
  assert.equal(r.n, 6, "21: n = 10 − 4 = 6 (D-106 «з»)");
});

test("OW-COMBAT-CONDITIONS кейс 22: «Амортизация» −1к5 = 3 → n 4", () => {
  const r = fallDamage({ metres: 6, d10: 4, zoneRoll: 45, tb: 3, fallReduce: [3], wounds: GUARD.wounds });
  assert.equal(r.raw, 7, "22: 10 − 3 = 7");
  assert.equal(r.n, 4, "22: n = 7 − 3 = 4");
});

/* ───────────── п. 6: удушье (кейсы 23–25c) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 23: бережёт кислород — 3 минуты, затем без сознания, смерть ещё через 3 минуты", () => {
  const { state } = startBreathHold({ mode: "conserve", t: 35, tb: 3, start: 0 });
  let s = state;
  let last;
  for (const minute of [1, 2, 3]) {
    last = breathHoldTick({ state: s, roll: 30, fatigue: 0 });
    s = last.state;
    assert.equal(last.spent, minute, `23: минута ${minute} — spent ${minute}`);
  }
  assert.equal(last.exhausted, true, "23: spent 3 ≥ limit 3");
  assert.equal(last.unconscious, true, "23: без сознания немедленно [Ц16]");
  const timer = breathDeathTimer({ tb: 3, mode: "conserve", breathHoldStart: 0, unconsciousSince: 3 });
  assert.deepEqual(timer, { deathStart: 3, deathAt: 6, units: "minutes" }, "23: смерть ещё через 3 минуты без кислорода");
});

test("OW-COMBAT-CONDITIONS кейс 24: провалы в раундах 1–4 — без сознания на 7 минут, смерть в раунде 7", () => {
  const { state } = startBreathHold({ mode: "active", t: 35, tb: 3, start: 1 });
  let s = state;
  let fatigue = 0;
  let last;
  for (let i = 0; i < 4; i++) {
    last = breathHoldTick({ state: s, roll: 60, fatigue, modifiers: fatigue > 0 ? [-10] : [] });
    s = last.state;
    fatigue = last.fatigue;
  }
  assert.equal(last.fatigue, 4, "24: усталость 4 > БВ 3");
  assert.equal(last.unconscious, true, "24: без сознания");
  assert.equal(last.minutes, 7, "24: на 7 минут (не 10) — D-106 «д», OW-COMBAT-FATIGUE");
  const timer = breathDeathTimer({ tb: 3, mode: "active", breathHoldStart: 1, unconsciousSince: 4 });
  assert.equal(timer.deathAt, 7, "24: смерть в раунде 7 (через 3 раунда)");
  assert.ok(timer.deathAt < 4 + 7, "24: смерть раньше пробуждения");
});

test("OW-COMBAT-CONDITIONS кейс 25: 6 раундов активного удушья — без сознания немедленно, смерть через 3 раунда", () => {
  const { state } = startBreathHold({ mode: "active", t: 35, tb: 3, start: 0 });
  let s = state;
  let last;
  for (let round = 1; round <= 6; round++) {
    last = breathHoldTick({ state: s, roll: 30, fatigue: 0 });
    s = last.state;
  }
  assert.equal(last.exhausted, true, "25: 6 раундов — запас исчерпан");
  assert.equal(last.unconscious, true, "25: без сознания немедленно [Ц16]");
  assert.equal(breathDeathTimer({ tb: 3, mode: "active", breathHoldStart: 0, unconsciousSince: 6 }).deathAt, 9,
    "25: смерть через 3 раунда");
});

test("OW-COMBAT-CONDITIONS кейс 25a: таймер от первой потери сознания; истечение limit не перезапускает", () => {
  const { state } = startBreathHold({ mode: "active", t: 35, tb: 3, start: -2 });
  const tick = breathHoldTick({ state, roll: 60, fatigue: 3, modifiers: [-10] });
  assert.equal(tick.fatigue, 4, "25a: раунд 1 — провал → усталость 4");
  assert.equal(tick.unconscious, true, "25a: без сознания в раунде 1");
  const timer = breathDeathTimer({ tb: 3, mode: "active", breathHoldStart: -2, unconsciousSince: 1 });
  assert.equal(timer.deathStart, 1, "25a: deathStart = max(1, −2) = 1 (ревью Q-109)");
  assert.equal(timer.deathAt, 4, "25a: смерть в раунде 4, если кислорода нет");
  assert.equal(breathHoldTick({ state: { ...tick.state, spent: 2.5 }, roll: 30, fatigue: 4 }).exhausted, true,
    "25a: истечение limit в раунде 6 таймер не перезапускает (deathAt остаётся 4)");
});

test("OW-COMBAT-CONDITIONS кейс 25b: смена режима — единый запас без пересчёта (D-118 «е»)", () => {
  const { state } = startBreathHold({ mode: "conserve", t: 35, tb: 3, start: 0 });
  let s = state;
  for (let i = 0; i < 2; i++) s = breathHoldTick({ state: s, roll: 30 }).state; // spent 2
  const active0 = switchBreathMode({ state: s, mode: "active" }).state;
  let last;
  let cur = active0;
  for (let i = 0; i < 2; i++) {
    last = breathHoldTick({ state: cur, roll: 30 });
    cur = last.state;
  }
  assert.equal(last.state.spent, 3, "25b: остаётся 1 → ещё 2 раунда боя (2.5, 3.0)");
  assert.equal(last.exhausted, true, "25b: затем без сознания");
  // вариант: 1 раунд боя, снова бережёт
  const s2 = breathHoldTick({ state: active0, roll: 30 }).state; // spent 2.5
  const back = switchBreathMode({ state: s2, mode: "conserve" }).state;
  const tick = breathHoldTick({ state: back, roll: 30 });
  assert.equal(tick.state.spent, 3.5, "25b: spent 2,5 → запаса ещё на ½ минуты");
  assert.equal(tick.exhausted, true, "25b: через ½ минуты без сознания");
});

test("OW-COMBAT-CONDITIONS кейс 25c: бессознательный от удара — таймер от начала задержки (ревью Q-118)", () => {
  const { state } = startBreathHold({ mode: "active", t: 35, tb: 3, start: 10 }); // голова под водой в раунде 10
  const timer = breathDeathTimer({ tb: 3, mode: "active", breathHoldStart: 10, unconsciousSince: 0 });
  assert.equal(timer.deathStart, 10, "25c: deathStart = начало задержки (не «уже мёртв» и не без таймера)");
  assert.equal(timer.deathAt, 13, "25c: смерть через 3 раунда без кислорода");
  assert.ok(state.limit === 3, "25c: БВ 3");
});

test("OW-COMBAT-CONDITIONS п. 6: иммунитет breath; кислород снимает состояние", () => {
  assert.deepEqual(startBreathHold({ mode: "active", t: 35, tb: 3, immune: ["breath"] }), { state: null, immune: true },
    "п. 0: «Машина»/«Неумирающее» — состояния нет [Ц20][Ц21]");
  const { state } = startBreathHold({ mode: "conserve", t: 35, tb: 3 });
  assert.deepEqual(breathOxygen({ state }), { state: null }, "п. 6: кислород до deathAt — состояние снимается");
});

/* ───────────── п. 7: вакуум (кейсы 26–28) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 26: внезапный вакуум, открытый космос — раунды 4+: удушье, декомпрессия, холод", () => {
  const v = startVacuum({ mode: "sudden", t: 35, tb: 3, openSpace: true, round: 0 });
  assert.equal(v.active, true, "26: вакуум действует");
  for (const round of [1, 2, 3]) {
    const r = vacuumRound({ state: v.state, round, decompressionD10: 6, coldRoll: 30, coldD10: 5, wounds: GUARD.wounds });
    void r;
    assert.deepEqual(r, { breathHoldNeeded: false, decompression: null, cold: null }, `26: раунд ${round} — ничего`);
  }
  const r4 = vacuumRound({ state: v.state, round: 4, decompressionD10: 6, coldRoll: 70, coldD10: 5, wounds: GUARD.wounds });
  assert.equal(r4.breathHoldNeeded, true, "26: с раунда 4 — breathHold active (D-106 «е»)");
  const hold = startBreathHold({ mode: "active", t: 35, tb: 3, start: 4 });
  let exhaustedAt = null;
  let s = hold.state;
  for (let i = 1; i <= 6; i++) {
    const t = breathHoldTick({ state: s, roll: 30 });
    s = t.state;
    if (t.exhausted) exhaustedAt = i;
  }
  assert.equal(exhaustedAt, 6, "26: breathHold active — 6 раундов");
  assert.deepEqual([r4.decompression.raw, r4.decompression.n], [6, 6], "26: декомпрессия 1к10 = 6 → 6 урона (без брони и БВ) [Ц17]");
  assert.equal(r4.decompression.tableId, undefined, "26: без излишка — критов нет");
  assert.equal(r4.cold.failed, true, "26: Вын провален");
  assert.deepEqual([r4.cold.raw, r4.cold.n], [5, 5], "26: ещё 1к10 Э — тоже без брони и БВ");
});

test("OW-COMBAT-CONDITIONS кейс 27: утечка атмосферы — 6 раундов ничего, затем удушье и 1к5", () => {
  const v = startVacuum({ mode: "gradual", t: 35, tb: 3, round: 0 });
  const r6 = vacuumRound({ state: v.state, round: 6, decompressionD10: 4, wounds: GUARD.wounds });
  assert.deepEqual(r6, { breathHoldNeeded: false, decompression: null, cold: null }, "27: раунды 1–6 — ничего [Ц18]");
  const r7 = vacuumRound({ state: v.state, round: 7, decompressionD10: 4, wounds: GUARD.wounds });
  assert.equal(r7.breathHoldNeeded, true, "27: затем удушье");
  assert.deepEqual([r7.decompression.raw, r7.decompression.n], [2, 2], "27: декомпрессия 1к5 = 2 (к10 4 → к5 2)");
  assert.equal(r7.cold, null, "27: не открытый космос — холода нет");
});

test("OW-COMBAT-CONDITIONS кейс 28: «Машина» и пустотный костюм с воздухом — ничего", () => {
  assert.deepEqual(startVacuum({ mode: "sudden", t: 40, tb: 4, immune: ["vacuum"] }), { active: false, immune: true },
    "28: сервитор «Машина» [Ц20]");
  assert.deepEqual(startVacuum({ mode: "sudden", t: 35, tb: 3, suitAir: true }), { active: false, suit: true },
    "28: пустотный костюм с воздухом [Ц19]");
});

test("OW-COMBAT-CONDITIONS кейс 25d (B-028 O2): единицы deathAt фиксируются при запуске; O5 — mode валидируется до suitAir", () => {
  // O2: таймер смерти запущен в режиме conserve — единицы «минуты»; смена режима после запуска (D-118 «е») их не меняет
  const started = breathDeathTimer({ tb: 3, mode: "conserve", breathHoldStart: 5, unconsciousSince: 4 });
  assert.deepEqual([started.deathStart, started.deathAt, started.units], [5, 8, "minutes"], "25d: deathAt = 5 + 3 минут — единицы режима запуска");
  const later = breathDeathTimer({ tb: 3, mode: "active", breathHoldStart: 5, unconsciousSince: 4 });
  assert.deepEqual([later.deathStart, later.units], [5, "rounds"], "25d: вызывающая сторона передаёт режим, зафиксированный при запуске таймера — единицы из него, не пересчитываются");
  // O5: невалидный mode — RangeError даже при пустотном костюме с воздухом
  assert.throws(() => startVacuum({ mode: "instant", t: 35, tb: 3, suitAir: true }), RangeError, "O5: mode проверяется до suitAir");
});

/* ───────────── п. 8: потеря сознания (кейс 29) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 29: потеря сознания без указанной длительности — 10 минут, беспомощен", () => {
  const r = lossOfConsciousness();
  assert.deepEqual(r.duration, { minutes: 10 }, "29: по умолчанию 10 минут [Ц22]");
  assert.equal(r.helpless, true, "29: беспомощен (OW-COMBAT-CIRCUMSTANCES п. 5)");
});

/* ───────────── п. 4.4: замена частей (вывод) ───────────── */

test("OW-COMBAT-CONDITIONS п. 4.4: потеря части заменяет включённую той же стороны, не складывается (Q-168 O1)", () => {
  assert.deepEqual(mergeAmputations([{ part: "hand", side: "right" }], { part: "arm", side: "right" }), [{ part: "arm", side: "right" }],
    "кисть, затем рука той же стороны — остаётся рука");
  assert.deepEqual(mergeAmputations([{ part: "arm", side: "left" }], { part: "hand", side: "left" }), [{ part: "arm", side: "left" }],
    "рука уже потеряна — кисть не добавляется");
  assert.deepEqual(mergeAmputations([{ part: "foot", side: "left" }], { part: "leg", side: "left" }), [{ part: "leg", side: "left" }],
    "стопа, затем нога");
  assert.deepEqual(mergeAmputations([{ part: "leg", side: "right" }, { part: "arm", side: "left" }], { part: "foot", side: "right" }),
    [{ part: "leg", side: "right" }, { part: "arm", side: "left" }], "нога уже потеряна — стопа не добавляется");
  assert.deepEqual(mergeAmputations([{ part: "arm", side: "right" }], { part: "eye" }), [{ part: "arm", side: "right" }, { part: "eye" }],
    "разные части добавляются");
});

test("OW-COMBAT-CONDITIONS кейс 29h (Q-168 O1): поглощение только на той же стороне; перекрёстные — обе записи", () => {
  assert.deepEqual(mergeAmputations([{ part: "hand", side: "right" }], { part: "arm", side: "left" }),
    [{ part: "hand", side: "right" }, { part: "arm", side: "left" }], "29h: правая кисть, затем левая рука — обе записи");
  assert.deepEqual(mergeAmputations([{ part: "hand", side: "right" }], { part: "arm", side: "right" }),
    [{ part: "arm", side: "right" }], "29h: правая кисть, затем правая рука — [{arm, right}]");
  assert.deepEqual(mergeAmputations([{ part: "arm", side: "right" }], { part: "hand", side: "right" }),
    [{ part: "arm", side: "right" }], "29h: правая рука, затем правая кисть — [{arm, right}] без изменений");
  assert.deepEqual(mergeAmputations([{ part: "foot", side: "left" }], { part: "leg", side: "right" }),
    [{ part: "foot", side: "left" }, { part: "leg", side: "right" }], "29h: левая стопа и правая нога — обе записи");
  assert.throws(() => mergeAmputations([], { part: "hand" }), RangeError, "29h: side обязателен для hand/arm/foot/leg (из зоны попадания)");
  assert.throws(() => mergeAmputations([], { part: "arm", side: "both" }), RangeError, "29h: side вне left|right — RangeError");
  assert.deepEqual(mergeAmputations([], { part: "eye" }), [{ part: "eye" }], "29h: для eye side необязателен");
});

test("OW-COMBAT-CONDITIONS кейс 29i (Q-170): отложенная операция несёт side из limb — обе ветви (правая стопа сохраняется, левая поглощена)", () => {
  const lost = [{ part: "leg", side: "left" }]; // ранее потеряна левая нога
  // правая стопа: side из limb 'rightLeg' — операция допустима и после отложения (untilSurgery)
  const right = limbLossProcedure({ effect: { kind: "limbLossProcedure", limb: "rightLeg", part: "foot" }, medic: { characteristic: 40, rank: 1 }, roll: 20, instances: [] });
  assert.deepEqual(right.amputation, { part: "foot", side: "right", surgical: true }, "29i: шаг 2 — amputation с side из limb (отложенная операция)");
  assert.deepEqual(mergeAmputations(lost, { part: right.amputation.part, side: right.amputation.side }),
    [{ part: "leg", side: "left" }, { part: "foot", side: "right" }], "29i: обе записи — правая стопа и левая нога");
  // левая стопа: поглощена уже отсутствующей левой ногой
  const left = limbLossProcedure({ effect: { kind: "limbLossProcedure", limb: "leftLeg", part: "foot" }, medic: { characteristic: 40, rank: 1 }, roll: 20, instances: [] });
  assert.deepEqual(left.amputation, { part: "foot", side: "left", surgical: true }, "29i: side left из limb leftLeg");
  assert.deepEqual(mergeAmputations(lost, { part: left.amputation.part, side: left.amputation.side }),
    [{ part: "leg", side: "left" }], "29i: [{leg, left}] без изменений (стопа поглощена ногой той же стороны)");
});

test("OW-COMBAT-CONDITIONS amputationSide (Q-170, п. 4): зона → сторона; limb 'hit' — из зоны строки; head — undefined", () => {
  assert.deepEqual(amputationSide({ limb: "rightLeg" }), "right", "из limb эффекта limbLossProcedure");
  assert.deepEqual(amputationSide({ limb: "leftArm" }), "left");
  assert.deepEqual(amputationSide({ limb: "hit" }, "leftLeg"), "left", "limb 'hit' → зона попадания строки");
  assert.deepEqual(amputationSide({ limb: "hit", zone: "rightArm" }), "right", "зона, привязанная в эффекте");
  assert.deepEqual(amputationSide({ limb: null }), undefined, "eye/ear — сторона не важна (п. 4)");
  assert.deepEqual(amputationSide({ limb: "right" }), "right", "уже нормализованная сторона");
  assert.throws(() => amputationSide({ limb: "hit" }), RangeError, "limb 'hit' без зоны — RangeError");
  assert.throws(() => amputationSide({ limb: "head" }), RangeError, "конечность без стороны — RangeError");
  assert.throws(() => amputationSide({ limb: "midLeg" }), RangeError, "не right*/left* — RangeError");
});

test("OW-COMBAT-CONDITIONS: прямая ампутация строки крита → запись [{part, side}] из зоны; origin не меняется (Q-170)", () => {
  const amp = critRowEffects({ tableId: "table-8-22", row: 10, applicationId: "op2" }, { zone: "rightLeg" }).find((e) => e.kind === "amputation");
  assert.deepEqual(amputationSide(amp), "right", "side из зоны попадания строки (limb 'hit', zone rightLeg)");
  assert.deepEqual(mergeAmputations([], { part: amp.part, side: amputationSide(amp) }), [{ part: "leg", side: "right" }],
    "зона превращается в запись списка потерянных частей");
  assert.deepEqual(amp.origin.applicationId, "op2", "origin.applicationId не меняется (п. 4, Q-170)");
  const bleeding = applyBleeding({ instances: [], effect: bleedingOfEffect(amp), immune: [] });
  assert.equal(bleeding.applied, true, "порядок кровотечения не меняется — bleeding ампутации по п. 4.1");
  assert.deepEqual(bleeding.instances[0].origin.applicationId, "op2", "bleeding несёт тот же origin");
  const leftAmp = critRowEffects({ tableId: "table-8-19", row: 10, applicationId: "h3" }, { zone: "leftArm" }).find((e) => e.kind === "amputation");
  assert.deepEqual(amputationSide(leftAmp), "left", "левая рука — side left");
});

test("OW-COMBAT-CONDITIONS кейс 19a (Q-168 O4): gmMod любого знака — падение 6 м, gmMod −4, 1к10 = 4: raw 6, n 3", () => {
  const r = fallDamage({ metres: 6, gmMod: -4, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds });
  assert.equal(r.raw, 6, "19a: raw = 4 + 6 − 4 = 6 [Ц14]");
  assert.equal(r.n, 3, "19a: n = 6 − 3 = 3");
  assert.throws(() => fallDamage({ metres: 6, gmMod: -1.5, d10: 4, zoneRoll: 45, tb: 3, wounds: GUARD.wounds }), RangeError,
    "19a: нецелое gmMod — ошибка данных");
});

/* ───────────── кейс 2g: «Бой вслепую» при слепоте — −15 только атакам оружием ББ (D-130 «в», B-039) ───────────── */

test("OW-COMBAT-CONDITIONS кейс 2g: слепой с «Боем вслепую» — −15 (35) / без таланта −30 (20) / «Парирование» −30 (10) / ДБ автопровал", () => {
  // слепой гвардеец, ББ 40: стандартная атака ножом — база 40 + 10 (ACTIONS)
  assert.equal(blindnessTest({ kind: "melee", tag: null, base: 50, blindFighting: true, meleeAttack: true }).target, 35, "2g: 50 − 15 = 35");
  assert.equal(blindnessTest({ kind: "melee", tag: null, base: 50 }).target, 20, "2g: без таланта — 50 − 30 = 20");
  assert.equal(blindnessTest({ kind: "melee", tag: null, base: 40, blindFighting: true }).target, 10, "2g: «Парирование» (meleeAttack нет, +10 ACTIONS нет) — по-прежнему −30 → 10");
  assert.equal(blindnessTest({ kind: "melee", tag: null, base: 50, blindFighting: false, meleeAttack: true }).target, 20, "2g: blindFighting false — −30");
  const shot = blindnessTest({ kind: "ranged", tag: null, base: 50, blindFighting: true, meleeAttack: true });
  assert.equal(shot.autoFail, true, "2g: тесты ДБ — автопровал даже с талантом");
});

test("OW-COMBAT-CONDITIONS кейс 2i: blindFighting/meleeAttack — bool или RangeError (B-057, Q-202 O1)", () => {
  assert.throws(() => blindnessTest({ kind: "melee", tag: null, base: 50, blindFighting: "yes", meleeAttack: true }), RangeError, "2i: blindFighting 'yes'");
  assert.throws(() => blindnessTest({ kind: "melee", tag: null, base: 50, blindFighting: true, meleeAttack: 1 }), RangeError, "2i: meleeAttack 1");
  assert.equal(blindnessTest({ kind: "melee", tag: null, base: 50 }).target, 20, "2i: оба не заданы — как без таланта (цель 20)");
  assert.throws(() => blindnessTest({ kind: "melee", tag: null, base: 50, blindFighting: null, meleeAttack: true }), RangeError, "2i: null — тоже не boolean");
});

// B-064 C-068 (D-146 + критерии Q-263): верхние аргументы-записи и массивы — null/декорированный массив — RangeError
test("OW-COMBAT-CONDITIONS B-064/C-068: верхние записи, массивы-поля, effect-записи — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { characteristic: 40, roll: 50 }), "ctx", 7]) {
    assert.throws(() => bleedingHelp(bad), RangeError, `bleedingHelp ${String(typeof bad)} — RangeError`);
    assert.throws(() => deafnessTest(bad), RangeError, `deafnessTest ${String(typeof bad)} — RangeError`);
    assert.throws(() => uselessLimbPenalties(bad), RangeError, `uselessLimbPenalties ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => bleedingHelp({ characteristic: 40, roll: 50, modifiers: null }), RangeError, "modifiers null — RangeError");
  assert.throws(() => applyBleeding({ effect: { kind: "bleeding" }, instances: null }), RangeError, "instances null — RangeError");
  assert.throws(() => applyBleeding({ effect: { kind: "bleeding" }, instances: { a: 1 } }), RangeError, "instances запись — RangeError");
  assert.throws(() => applyBleeding({ effect: { kind: "bleeding" }, immune: "x" }), RangeError, "immune строка — RangeError");
  assert.throws(() => bleedingDeathRoll({ rolls: null }), RangeError, "rolls null — RangeError");
  assert.throws(() => limbLossResolve({ effect: { kind: "limbLossTest" }, toughness: 40, roll: 50, modifiers: [] }), () => true, "пустой modifiers — прежний путь");
  assert.throws(() => bleedingOfEffect(null), RangeError, "bleedingOfEffect(null) — RangeError");
  assert.throws(() => bleedingOfEffect(Object.assign([], { source: "crit" })), RangeError, "bleedingOfEffect массив — RangeError");
  assert.throws(() => stopAllBleeding(null), RangeError, "stopAllBleeding(null) — RangeError");
  assert.throws(() => mergeAmputations(null, { part: "eye" }), RangeError, "mergeAmputations existing null — RangeError");
  assert.throws(() => amputationSide(null), RangeError, "amputationSide(null) — RangeError (не тихая head-ветка)");
  assert.throws(() => fallDamage({ metres: 2, d10: 3, zoneRoll: 50, tb: 4, fallReduce: null }), RangeError, "fallReduce null — RangeError");
  assert.throws(() => fallDamage(null), RangeError, "fallDamage(null) — RangeError");
  assert.equal(deafnessTest({ tag: "hearingBased" }).autoFail, true, "корректный вход — прежнее поведение");
  assert.equal(deafnessTest().autoFail, false, "без ctx — прежнее поведение ({})");
  assert.deepEqual(stopAllBleeding([{ kind: "bleeding" }]), [], "массив — прежнее поведение");
});

/* ───────────── C-077: Q-269 R1 — входной instances не мутируется (чистая функция) ───────────── */

test("Q-269 R1 (C-077): applyBleeding и limbLossProcedure не меняют входной instances (прямой и публичный путь)", () => {
  // прямой путь: applyBleeding возвращает новый массив с новым bleeding, вход не тронут
  const input = [bleedingEffect("r1", "table-8-19", 5)];
  const snap = JSON.stringify(input);
  const r = applyBleeding({ effect: bleedingEffect("r2", "table-8-22", 3), instances: input });
  assert.equal(r.applied, true);
  assert.notEqual(r.instances, input, "результат — новый массив, не тот же объект");
  assert.equal(r.instances.length, 2, "в результате — два bleeding");
  assert.equal(JSON.stringify(input), snap, "входной список не изменился (не пополнился)");
  // публичный путь: успешный limbLossProcedure пополняет переданный массив через applyBleeding
  const eff = { kind: "limbLossProcedure", limb: "rightArm", part: "arm", origin: origin("r1", "table-8-19", 6) };
  const before = [];
  const op = limbLossProcedure({ effect: eff, medic: { characteristic: 40, rank: 1 }, roll: 25, instances: before });
  assert.equal(op.outcome, "operated");
  assert.notEqual(op.instances, before, "результат — новый массив");
  assert.equal(op.instances.length, 1, "в результате — новое кровотечение");
  assert.equal(before.length, 0, "переданный пустой массив не пополнился");
  // ветки без добавления: дубль и иммунитет — тоже без мутации входа
  const dup = applyBleeding({ effect: bleedingEffect("r1", "table-8-19", 5), instances: input });
  assert.equal(dup.applied, false);
  assert.notEqual(dup.instances, input);
  const immune = applyBleeding({ effect: bleedingEffect("r3", "table-8-19", 2), instances: input, immune: ["bleeding"] });
  assert.equal(immune.applied, false);
  assert.notEqual(immune.instances, input);
  assert.equal(JSON.stringify(input), snap);
});

/* ───────────── C-077: Q-269 R2 — формы вложенных записей и optional-флагов ───────────── */

test("Q-269 R2 (C-077): декорированный массив вместо effect, medic/duration null — RangeError; флаги — boolean", () => {
  assert.throws(() => applyBleeding({ effect: Object.assign([], { kind: "bleeding" }), instances: [] }), RangeError, "effect-декорированный массив — RangeError (R2)");
  assert.equal(applyBleeding({ effect: { kind: "bleeding" }, instances: [] }).applied, true, "запись-эффект — прежнее поведение");
  const eff = { kind: "limbLossProcedure", limb: "rightArm", part: "arm", origin: origin("r1", "table-8-19", 3) };
  assert.equal(limbLossProcedure({ effect: eff }).deferred, true, "medic не задан — deferred (прежнее поведение)");
  assert.throws(() => limbLossProcedure({ effect: eff, medic: null }), RangeError, "medic null — RangeError (R2), не deferred");
  assert.deepEqual(lossOfConsciousness(), { duration: { minutes: 10 }, helpless: true }, "без duration — десять минут (прежнее)");
  assert.throws(() => lossOfConsciousness({ duration: null }), RangeError, "duration null — RangeError (R2)");
  assert.throws(() => bleedingHelp({ characteristic: 40, roll: 50, self: null }), RangeError, "self null — RangeError (R2)");
  assert.throws(() => stumpCare({ medicCare: null, d100: 50, daysD10: 6, delayD10: 2 }), RangeError, "medicCare null — RangeError (R2)");
  assert.throws(() => bleedingDeathRoll({ skipBleedRoll: null }), RangeError, "skipBleedRoll null — RangeError (R2)");
  assert.deepEqual(bleedingDeathRoll({ skipBleedRoll: true }), { rolled: false, died: false }, "true — прежнее поведение");
});
