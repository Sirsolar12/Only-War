import { test } from "node:test";
import assert from "node:assert/strict";
import { validateTurn, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { altitudeChange, flightUpkeep, flightLost, altitudeAttack, fallDamage } from "../../system/module/data/flight.mjs";
import { rangeBand, circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { zoneForNumber } from "../../system/module/data/hit-location.mjs";
import { dealtDamage } from "../../system/module/data/damage.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";

const LOW_MOD = [{ id: "lowAltitude", value: -10, source: "flight" }];
const fell = (r, meters, damage) => assert.deepEqual([r.fell, r.altitude, r.fallMeters, r.damage], [true, "ground", meters, damage]);
const melee = (attackerAltitude, targetAltitude) => altitudeAttack({ attackerAltitude, targetAltitude, kind: "melee" });
const ranged = (attackerAltitude, targetAltitude) => altitudeAttack({ attackerAltitude, targetAltitude, kind: "ranged" });

test("SCN-T-009-1: взлёт и бой на высотах", () => {
  // стык ACTIONS: план хода подтверждает тип действия, effective id/type уходит в altitudeChange
  assert.equal(validateTurn({ actions: [{ id: "move", type: "half" }] }).ok, true);
  assert.equal(validateTurn({ actions: [{ id: "run" }] }).ok, true);
  assert.equal(validateTurn({ actions: [{ id: "charge" }] }).ok, true);
  // смена высоты: один уровень движением, два бегом/натиском [Ц1]
  assert.deepEqual(altitudeChange({ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: "flyer" }), { ok: true, levels: 1 });
  assert.deepEqual(altitudeChange({ from: "nap", to: "high", actionId: "move", actionType: "full", flight: "flyer" }), { ok: false, code: "ALTITUDE_STEP" });
  assert.deepEqual(altitudeChange({ from: "nap", to: "high", actionId: "run", flight: "flyer" }), { ok: true, levels: 2 });
  assert.deepEqual(altitudeChange({ from: "nap", to: "high", actionId: "charge", flight: "flyer" }), { ok: true, levels: 2 });
  assert.deepEqual(altitudeChange({ from: "ground", to: "high", actionId: "run", flight: "flyer" }), { ok: false, code: "ALTITUDE_STEP" });
  // «Парящее» (Талос, Парящий (4)) и вовсе без полёта
  assert.deepEqual(altitudeChange({ from: "nap", to: "low", actionId: "run", flight: "hoverer" }), { ok: false, code: "ALTITUDE_LIMIT" });
  assert.deepEqual(altitudeChange({ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: "hoverer" }), { ok: true, levels: 1 });
  assert.deepEqual(altitudeChange({ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: null }), { ok: false, code: "ALTITUDE_LIMIT" });
  assert.throws(() => altitudeChange({ from: "low", to: "nap", actionId: "move", actionType: "half", flight: "hoverer" }), RangeError);
  assert.throws(() => altitudeChange({ from: "ground", to: "nap", actionId: "move", flight: "flyer" }), RangeError);
  // гвардеец (ДБ 35) с земли стреляет по херувиму («Летун (6)», размер 2) на низкой
  const band = rangeBand({ distance: 70, range: 30 });
  assert.equal(band.band, "long");
  const cond = circumstanceModifiers({ test: "rangedAttack", range: band, self: {}, env: {}, target: { size: 2 } });
  assert.deepEqual(cond.modifiers.map((m) => [m.id, m.value]), [["range", -10], ["size", -20]]);
  const height = altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" });
  assert.deepEqual(height.modifiers, LOW_MOD);
  const action = attackTestModifiers({ id: "standardAttack", mode: "ranged" });
  // стык Q-213 B1: внешние модификаторы теста ДБ объединяет вызывающая сторона
  const external = [action[0].value, cond.modifiers[0].value, height.modifiers[0].value, cond.modifiers[1].value];
  assert.deepEqual(external, [10, -10, -10, -20]);
  const target = testTarget(35, external).target;
  assert.equal(target, 5);
  const shot = resolveRolledTest(5, target);
  assert.deepEqual([shot.success, shot.dos], [true, 1]);
  // высокая взаимно недосягаема (D-137 «а»); зенитка [Ц12] — по решению Мастера
  assert.deepEqual(ranged("ground", "high"), { ok: false, code: "OUT_OF_REACH" });
  assert.deepEqual(ranged("high", "ground"), { ok: false, code: "OUT_OF_REACH" });
  assert.deepEqual(melee("high", "ground"), { ok: false, code: "OUT_OF_REACH" });
  assert.deepEqual(ranged("high", "high"), { ok: true, modifiers: [] });
  assert.deepEqual(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: true }), { ok: true, modifiers: [] });
  assert.deepEqual(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: false }), { ok: false, code: "OUT_OF_REACH" });
  assert.deepEqual(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: false, gmAllowsHigh: true }), { ok: false, code: "OUT_OF_REACH" });
});

test("SCN-T-009-2: бреющая = земля (D-137 «б», «в»)", () => {
  // ближний бой — одна высота или наземная группа (земля и бреющая — одна группа)
  assert.deepEqual(melee("nap", "ground"), { ok: true, modifiers: [] });
  assert.deepEqual(melee("ground", "nap"), { ok: true, modifiers: [] });
  assert.deepEqual(melee("nap", "nap"), { ok: true, modifiers: [] });
  assert.deepEqual(melee("low", "low"), { ok: true, modifiers: [] });
  assert.deepEqual(melee("nap", "low"), { ok: false, code: "OUT_OF_REACH" });
  assert.deepEqual(melee("low", "ground"), { ok: false, code: "OUT_OF_REACH" });
  // стрельба: наземный (включая бреющего) по низкой — −10; по бреющей/земле — без штрафа
  assert.deepEqual(ranged("ground", "low").modifiers, LOW_MOD);
  assert.deepEqual(ranged("nap", "low").modifiers, LOW_MOD);
  assert.deepEqual(ranged("low", "ground"), { ok: true, modifiers: [] });
  assert.deepEqual(ranged("low", "nap"), { ok: true, modifiers: [] });
  assert.deepEqual(ranged("low", "low"), { ok: true, modifiers: [] });
  assert.deepEqual(ranged("ground", "nap"), { ok: true, modifiers: [] });
});

test("SCN-T-009-3: обязательное движение, падение и урон", () => {
  // план без движения валиден, но журнал выполненных действий движения не содержит
  assert.equal(validateTurn({ actions: [{ id: "aim", type: "half" }, { id: "standardAttack", mode: "ranged" }] }).ok, true);
  const lost = flightUpkeep({ altitude: "low", turnActions: ["aim", "standardAttack"] });
  fell(lost, 15, true);
  // «Мягкое падение» (БЛ 3) уменьшает дистанцию для урона: 15 − 3 = 12, к10 = 7 → raw 19
  const fd = fallDamage({ meters: 15, roll: 7, meterReductions: [{ source: "catfall", value: 3 }] });
  assert.deepEqual(fd, { raw: 19, damageType: "impact", armour: 0, pen: 0, zoneRoll: "random" });
  // зона случайная — к100 по Таблице 8-3 без перестановки (A6)
  assert.equal(zoneForNumber(41), "body");
  assert.deepEqual([zoneForNumber(1), zoneForNumber(100)], ["head", "leftLeg"]);
  // броня не защищает (armour: 0), БВ 3 вычитается: 19 − 3 = 16
  assert.deepEqual(dealtDamage({ raw: 19, pen: 0, armour: 0, tb: 3 }), { effectiveArmour: 0, dealt: 16 });
  const arm = resolveArmourHit({ zone: "body", raw: 19, tb: 3, pieces: [], hit: { penCover: 0, penArmour: 0, penArmourNoViscous: 0 } });
  assert.equal(arm.dealt, 16);
  // запись ран и критический урон (ударный, торс — Таблица 8-16)
  const rec = resolveHitDamage({ wounds: { max: 10, damage: 0, crit: 0 }, n: 16, attack: { kind: "other", damageType: "impact", zone: "body" } });
  assert.deepEqual([rec.normal, rec.overflow, rec.critAdded, rec.received], [10, 6, 6, 16]);
  assert.deepEqual(rec.wounds, { max: 10, damage: 10, crit: 6 });
  assert.deepEqual(rec.effect, { tableId: "table-8-16", row: 6 });
  // второго падения в том же ходу нет (кейс 30)
  assert.deepEqual(flightUpkeep({ altitude: "ground", turnActions: ["aim"] }), { fell: false });
  // границы: disengage не поддерживает полёт; с бреющей — без урона
  fell(flightUpkeep({ altitude: "low", turnActions: ["disengage"] }), 15, true);
  const nap = flightUpkeep({ altitude: "nap", turnActions: [] });
  assert.deepEqual([nap.fell, nap.fallMeters, nap.damage], [true, 0, false]);
});

test("SCN-T-009-4: левитационная катушка — носитель на земле (A9)", () => {
  // катушка — не источник flight: на ground обязательного движения нет в обоих вариантах (кейс 34)
  assert.deepEqual(flightUpkeep({ altitude: "ground", turnActions: ["aim", "standardAttack"] }), { fell: false });
  assert.deepEqual(flightUpkeep({ altitude: "ground", turnActions: ["aim"] }), { fell: false });
  // атаки носителя по цели на низкой — как с земли
  assert.deepEqual(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" }).modifiers, LOW_MOD);
  assert.deepEqual(melee("ground", "low"), { ok: false, code: "OUT_OF_REACH" });
  assert.deepEqual(ranged("ground", "high"), { ok: false, code: "OUT_OF_REACH" });
  // цепочка вызывающей стороны (кейс 35): ДБ 30, 20 м — обычная дистанция, херувим размер 2
  const band = rangeBand({ distance: 20, range: 30 });
  assert.equal(band.band, "normal");
  const cond = circumstanceModifiers({ test: "rangedAttack", range: band, self: {}, env: {}, target: { size: 2 } });
  assert.deepEqual(cond.modifiers.map((m) => [m.id, m.value]), [["size", -20]]);
  const action = attackTestModifiers({ id: "standardAttack", mode: "ranged" });
  const external = [...action, ...altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" }).modifiers, ...cond.modifiers].map((m) => m.value);
  assert.deepEqual(external, [10, -10, -20]);
  assert.equal(testTarget(30, external).target, 10);
});

test("SCN-T-009-5: высокая — падение по решению Мастера", () => {
  const high = flightLost({ altitude: "high", highFallMeters: 40 });
  fell(high, 40, true);
  // урон падения 1к10 + 40 (минус «Мягкое падение»): к10 = 10, 40 − 3 = 37 → 47
  const fd = fallDamage({ meters: 40, roll: 10, meterReductions: [{ source: "catfall", value: 3 }] });
  assert.deepEqual([fd.raw, fd.damageType, fd.armour, fd.pen], [47, "impact", 0, 0]);
  assert.deepEqual(dealtDamage({ raw: 47, armour: 0, pen: 0, tb: 3 }), { effectiveArmour: 0, dealt: 44 });
  // границы: по умолчанию 25; ровно 25 — минимум; к10 1 и минимум 0; неверные входы — RangeError
  assert.equal(flightLost({ altitude: "high" }).fallMeters, 25);
  assert.throws(() => flightLost({ altitude: "high", highFallMeters: 20 }), RangeError);
  assert.deepEqual([flightLost({ altitude: "nap" }).fallMeters, flightLost({ altitude: "nap" }).damage], [0, false]);
  assert.equal(fallDamage({ meters: 15, roll: 1, meterReductions: [{ source: "catfall", value: 3 }] }).raw, 13);
  assert.equal(fallDamage({ meters: 0, roll: 2, gmModifier: -5 }).raw, 0);
  assert.throws(() => fallDamage({ meters: 3, roll: 0 }), RangeError);
});
