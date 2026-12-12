/**
 * Тест-кейсы карточки OW-COMBAT-FLIGHT (пп. 0–5, кейсы 1–36). Ожидания — дословно из таблицы
 * «Тест-кейсы» карточки (не подгонять под код). Стыки — живыми импортами существующих модулей:
 * модификаторы дистанции и размера, зоны попадания и броня складываются вызывающей стороной
 * (кейсы 24, 28, 35 — п. 4 карточки, ревью Q-213 B1; кейс 35 — ревью Q-216 B1, Q-218 B1, Q-220).
 * @rule OW-COMBAT-FLIGHT
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { altitudeChange, flightUpkeep, flightLost, altitudeAttack, fallDamage, flightRules } from "../../system/module/data/flight.mjs";
import { zoneForNumber } from "../../system/module/data/hit-location.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { attackTestModifiers } from "../../system/module/data/actions.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

const ok = (r, msg) => assert.deepEqual([r.ok, r.levels ?? r.modifiers], [true, msg[1]], msg[0]);
const no = (r, code, msg) => assert.deepEqual([r.ok, r.code], [false, code], msg);
const fell = (r, meters, damage, msg) => assert.deepEqual([r.fell, r.altitude, r.fallMeters, r.damage], [true, "ground", meters, damage], msg);
const stays = (r, msg) => assert.deepEqual(r, { fell: false }, msg);
const hits = (out, modifiers, msg) => assert.deepEqual([out.ok, out.modifiers], [true, modifiers], msg);
const LOW = [{ id: "lowAltitude", value: -10, source: "flight" }];

/* ───────────── п. 1: смена высоты (кейсы 1–9) ───────────── */

test("OW-COMBAT-FLIGHT кейсы 1–4 (п. 1): движение — один уровень, бег и натиск — два [Ц1]", () => {
  ok(altitudeChange({ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: "flyer" }), ["1: взлететь на бреющую одним движением", 1]);
  no(altitudeChange({ from: "nap", to: "high", actionId: "move", actionType: "full", flight: "flyer" }), "ALTITUDE_STEP", "2: два уровня одним движением");
  ok(altitudeChange({ from: "nap", to: "high", actionId: "run", flight: "flyer" }), ["3: бегом — два уровня", 2]);
  ok(altitudeChange({ from: "nap", to: "high", actionId: "charge", flight: "flyer" }), ["3: натиском — два уровня", 2]);
  no(altitudeChange({ from: "ground", to: "high", actionId: "run", flight: "flyer" }), "ALTITUDE_STEP", "4: три уровня бегом");
});

test("OW-COMBAT-FLIGHT кейсы 5–9 (п. 0, п. 1, A1): предел «Парящего», набор действий A1, смены нет, ошибки данных", () => {
  no(altitudeChange({ from: "nap", to: "low", actionId: "run", flight: "hoverer" }), "ALTITUDE_LIMIT", "5: «Парящее» не поднимается выше двух метров [Ц2][Ц8]");
  no(altitudeChange({ from: "low", to: "nap", actionId: "disengage", flight: "flyer" }), "ALTITUDE_ACTION", "6: «Отступление» высоту не меняет (A1)");
  no(altitudeChange({ from: "low", to: "nap", actionId: "jump", flight: "flyer" }), "ALTITUDE_ACTION", "6: «Прыжок» высоту не меняет (A1)");
  no(altitudeChange({ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: null }), "ALTITUDE_LIMIT", "7: без способности полёта — только земля (п. 0)");
  ok(altitudeChange({ from: "low", to: "low", actionId: "aim", flight: "flyer" }), ["8: смены нет — до проверки действия", 0]);
  assert.throws(() => altitudeChange({ from: "low", to: "low", actionId: "aim", flight: "hoverer" }), RangeError, "9: from недопустима для flight — RangeError (противоречивые данные)");
  assert.throws(() => altitudeChange({ from: "low", to: "ground", actionId: "move", flight: "flyer" }), RangeError, "9: move без actionType — RangeError");
  assert.throws(() => altitudeChange({ from: "low", to: "orbit", actionId: "run", flight: "flyer" }), RangeError, "9: to вне словаря — RangeError");
});

/* ───────────── п. 2: обязательное движение (кейсы 10–14, 29, 30, 34) ───────────── */

test("OW-COMBAT-FLIGHT кейсы 10–14 (п. 2, [Ц6]): действие передвижения поддерживает полёт, набор FLIGHT_MOVES", () => {
  stays(flightUpkeep({ altitude: "low", turnActions: ["standardAttack", "move"] }), "10: движение было — полёт продолжается");
  fell(flightUpkeep({ altitude: "low", turnActions: ["aim", "standardAttack"] }), 15, true, "11: без передвижения — падение с низкой высоты");
  fell(flightUpkeep({ altitude: "nap", turnActions: [] }), 0, false, "12: с бреющей — просто опускается");
  stays(flightUpkeep({ altitude: "ground", turnActions: [] }), "12: на земле проверки нет");
  assert.deepEqual(flightUpkeep({ altitude: "high", turnActions: ["reload"] }).fallMeters, 25, "13: высокая — по умолчанию 25 м (Мастер)");
  assert.deepEqual(flightUpkeep({ altitude: "high", turnActions: ["reload"], highFallMeters: 40 }).fallMeters, 40, "13: решение Мастера — 40 м");
  assert.throws(() => flightUpkeep({ altitude: "high", turnActions: ["reload"], highFallMeters: 20 }), RangeError, "13: меньше 25 — RangeError");
  stays(flightUpkeep({ altitude: "low", turnActions: ["charge"] }), "14: натиск поддерживает полёт [Ц6]");
  fell(flightUpkeep({ altitude: "low", turnActions: ["disengage"] }), 15, true, "14: «Отступление» полёт не поддерживает (A1)");
});

test("OW-COMBAT-FLIGHT кейсы 29–30 (п. 2, ревью Q-213 B2; п. 3): журнал выполненных действий; второго падения нет", () => {
  fell(flightUpkeep({ altitude: "low", turnActions: [] }), 15, true, "29: план есть, журнал пуст — движение не выполнено [Ц6]");
  stays(flightUpkeep({ altitude: "low", turnActions: ["move"] }), "29: движение в журнале — полёт продолжается");
  const lost = flightLost({ altitude: "low" });
  fell(lost, 15, true, "30: оглушение в ходе хода — немедленное падение");
  stays(flightUpkeep({ altitude: lost.altitude, turnActions: [] }), "30: уже на земле — второго падения нет");
});

test("OW-COMBAT-FLIGHT кейс 34 (п. 0, A9, ревью Q-214 B1/Q-216 B2): парение левитационной катушки — ground", () => {
  stays(flightUpkeep({ altitude: "ground", turnActions: ["controlImplant", "aim"] }), "34: носитель катушки на ground — upkeep даёт fell: false");
  stays(flightUpkeep({ altitude: "ground", turnActions: [] }), "34: без управления имплантатом — решение владельца имплантата, урона по п. 3 нет");
});

/* ───────────── п. 3: внезапное прекращение (кейс 15) ───────────── */

test("OW-COMBAT-FLIGHT кейс 15 (п. 3, [Ц6]): оглушение — nap без урона, low 15 м, high по Мастеру", () => {
  fell(flightLost({ altitude: "nap" }), 0, false, "15: бреющая — просто опускается");
  fell(flightLost({ altitude: "low" }), 15, true, "15: низкая — как с 15 м");
  fell(flightLost({ altitude: "high", highFallMeters: 30 }), 30, true, "15: высокая — решение Мастера");
});

/* ───────────── п. 4: атаки между высотами (кейсы 16–23, 28, 35, 36) ───────────── */

test("OW-COMBAT-FLIGHT кейсы 16–17 (п. 4, [Ц2][Ц3], D-137 «б», «в»): ближний бой — одна высота или наземная группа", () => {
  for (const [a, b] of [["ground", "nap"], ["nap", "ground"], ["nap", "nap"]]) {
    assert.deepEqual(altitudeAttack({ attackerAltitude: a, targetAltitude: b, kind: "melee" }), { ok: true, modifiers: [] }, `16: ${a} → ${b} melee ok [Ц2]`);
  }
  for (const [a, b] of [["ground", "low"], ["low", "ground"], ["nap", "low"]]) {
    no(altitudeAttack({ attackerAltitude: a, targetAltitude: b, kind: "melee" }), "OUT_OF_REACH", `17: ${a} → ${b} melee — недосягаема [Ц3], D-137 «в»`);
  }
  assert.deepEqual(altitudeAttack({ attackerAltitude: "low", targetAltitude: "low", kind: "melee" }), { ok: true, modifiers: [] }, "17: low → low melee ok");
});

test("OW-COMBAT-FLIGHT кейсы 18–19 (п. 4, [Ц2][Ц3], D-137 «б»): −10 у наземного стрелка по низкой цели", () => {
  hits(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" }), LOW, "18: земля → low — lowAltitude −10");
  hits(altitudeAttack({ attackerAltitude: "nap", targetAltitude: "low", kind: "ranged" }), LOW, "18: бреющий → low — тоже −10 (D-137 «б»)");
  for (const [a, b] of [["low", "ground"], ["low", "nap"], ["low", "low"], ["ground", "nap"]]) {
    hits(altitudeAttack({ attackerAltitude: a, targetAltitude: b, kind: "ranged" }), [], `19: ${a} → ${b} — без модификаторов`);
  }
});

test("OW-COMBAT-FLIGHT кейсы 20–22 (п. 4, [Ц4][Ц12], D-137 «а»): высокая высота недосягаема; зенитка [Ц12]", () => {
  for (const [a, b] of [["ground", "high"], ["low", "high"], ["high", "ground"], ["high", "low"]]) {
    no(altitudeAttack({ attackerAltitude: a, targetAltitude: b, kind: "ranged" }), "OUT_OF_REACH", `20: ${a} → ${b} ranged — недосягаема [Ц4], D-137 «а»`);
  }
  hits(altitudeAttack({ attackerAltitude: "high", targetAltitude: "high", kind: "ranged" }), [], "20: high → high ok");
  hits(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: true }), [], "21: зенитка + разрешение Мастера [Ц12]");
  no(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: false }), "OUT_OF_REACH", "21: без разрешения Мастера");
  no(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: false, gmAllowsHigh: true }), "OUT_OF_REACH", "21: не зенитка");
  assert.deepEqual(altitudeAttack({ attackerAltitude: "high", targetAltitude: "high", kind: "melee" }), { ok: true, modifiers: [] }, "22: high → high melee ok [Ц4]");
  no(altitudeAttack({ attackerAltitude: "high", targetAltitude: "low", kind: "melee" }), "OUT_OF_REACH", "22: high → low melee");
});

test("OW-COMBAT-FLIGHT кейс 23 (п. 4): ошибки данных — kind и флаги", () => {
  assert.throws(() => altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "psychic" }), RangeError, "23: kind вне словаря (площадные и психосилы — не здесь)");
  assert.throws(() => altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged", antiAir: "yes" }), RangeError, "23: antiAir не boolean");
  // FL-02 (ревью Q-255): контракт проверки gmAllowsHigh закреплён тестом (мутант без неё проходил 17/17)
  assert.throws(() => altitudeAttack({ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: "yes" }), RangeError, "23 (FL-02): gmAllowsHigh не boolean — RangeError");
});

test("OW-COMBAT-FLIGHT кейс 28 (п. 4, стык ревью Q-213 B1, D-016): модификаторы объединяет вызывающая сторона; избегание — без высоты", () => {
  const action = attackTestModifiers({ id: "standardAttack", mode: "ranged" }); // ACTIONS п. 4: +10
  const distance = circumstanceModifiers({ test: "rangedAttack", range: { band: "long" }, self: {}, env: {}, target: {} }).modifiers; // CIRCUMSTANCES п. 4.1: −10
  const flight = altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" }); // FLIGHT п. 4: lowAltitude −10
  const external = [...action, ...distance, ...flight.modifiers].map((m) => m.value);
  assert.deepEqual(external, [10, -10, -10], "28: [+10, −10, lowAltitude −10]");
  assert.deepEqual(testTarget(40, external).target, 30, "28: сумма −10 → цель 30 (не 40)");
  // модификатор высоты существует только отдельным списком altitudeAttack — вызывающая сторона
  // кладёт его ТОЛЬКО в тест ДБ этой атаки; списки действия и тестов избегания его не содержат
  assert.equal(action.some((m) => m.id === "lowAltitude"), false, "28: списки действия — без высоты (объединение вручную)");
});

test("OW-COMBAT-FLIGHT кейс 35 (п. 0, п. 4, ревью Q-216 B1/Q-218 B1/Q-220): марионетка на катушке против херувима на low", () => {
  const atk = altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" });
  hits(atk, LOW, "35: катушка — не источник полёта, носитель на ground: −10 к ДБ [Ц3]");
  assert.deepEqual(testTarget(30, [10, ...atk.modifiers.map((m) => m.value), -20]).target, 10, "35: итог вызывающей стороны с размером −20: 30 + 10 − 10 − 20 = 10");
  no(altitudeAttack({ attackerAltitude: "ground", targetAltitude: "low", kind: "melee" }), "OUT_OF_REACH", "35: рукопашная по низкому — недосягаема");
  assert.deepEqual(altitudeAttack({ attackerAltitude: "nap", targetAltitude: "ground", kind: "melee" }).ok, true, "35: херувим на nap — врукопашную допустимо по высоте (досягаемость — CIRCUMSTANCES п. 2)");
});

test("OW-COMBAT-FLIGHT кейс 36 (п. 0, п. 4, [Ц3][Ц4], D-137 «а»): другой источник полёта задаёт реальную высоту", () => {
  no(altitudeAttack({ attackerAltitude: "high", targetAltitude: "ground", kind: "ranged" }), "OUT_OF_REACH", "36: херувим на high — земля недосягаема [Ц4]");
  hits(altitudeAttack({ attackerAltitude: "low", targetAltitude: "ground", kind: "ranged" }), [], "36: носитель на low по «Летуну» — ok без модификаторов [Ц3]");
});

/* ───────────── п. 5: урон от падения (кейсы 24–27, 31–33) ───────────── */

test("OW-COMBAT-FLIGHT кейс 24 (п. 5, [Ц6][Ц11], A5, A6): падение с низкой высоты — raw 22, БВ, зона по к100 без перестановки", () => {
  const r = fallDamage({ meters: 15, roll: 7 });
  assert.deepEqual(r, { raw: 22, damageType: "impact", armour: 0, pen: 0, zoneRoll: "random" }, "24: raw 22, ударный, броня 0");
  assert.deepEqual(zoneForNumber(41), "body", "24: зона к100 41 без перестановки — торс (Таблица 8-3, A6)");
  const arm = resolveArmourHit({ zone: "body", raw: r.raw, tb: 3, pieces: [], hit: { penCover: 0, penArmour: 0, penArmourNoViscous: 0 } });
  assert.deepEqual(arm.dealt, 19, "24: броня не защищает, БВ 3 — dealt 22 − 3 = 19");
});

test("OW-COMBAT-FLIGHT кейсы 25–27 (п. 5, [Ц6][Ц11]): с бреющей п. 5 не вызывается; поправка Мастера; минимум 0", () => {
  assert.deepEqual(flightLost({ altitude: "nap" }).damage, false, "25: meters 0 — fallDamage не вызывается (damage: false)");
  assert.deepEqual(fallDamage({ meters: 3, roll: 1, gmModifier: -2 }).raw, 2, "25: 1 + 3 − 2");
  for (const p of [{ meters: 3, roll: 0 }, { meters: 3, roll: 11 }, { meters: -1, roll: 1 }, { meters: 2.5, roll: 1 }, { meters: 1, roll: 1, gmModifier: 1.5 }]) {
    assert.throws(() => fallDamage(p), RangeError, "26: данные вне контракта — RangeError");
  }
  assert.deepEqual(fallDamage({ meters: 0, roll: 2, gmModifier: -5 }).raw, 0, "27: минимум 0");
});

test("OW-COMBAT-FLIGHT кейсы 31–33 (п. 5, [Ц11][Ц13], A8): «Мягкое падение» — минус БЛ метров для урона", () => {
  const r = fallDamage({ meters: 15, roll: 7, meterReductions: [{ source: "catfall", value: 3 }] });
  assert.deepEqual(r.raw, 19, "31: m 12, raw 19");
  const arm = resolveArmourHit({ zone: "body", raw: r.raw, tb: 3, pieces: [], hit: { penCover: 0, penArmour: 0, penArmourNoViscous: 0 } });
  assert.deepEqual(arm.dealt, 16, "31: БВ 3, торс без брони — dealt 16");
  assert.deepEqual(fallDamage({ meters: 3, roll: 5, meterReductions: [{ source: "catfall", value: 4 }] }).raw, 5, "32: БЛ больше высоты — m 0, к10 остаётся (A8)");
  assert.throws(() => fallDamage({ meters: 3, roll: 1, meterReductions: [{ source: "catfall", value: -1 }] }), RangeError, "33: value отрицательное — RangeError");
  assert.throws(() => fallDamage({ meters: 3, roll: 1, meterReductions: [{ value: 2 }] }), RangeError, "33: без source — RangeError");
  // FL-01 (ревью Q-255): явный null — не «поле отсутствует» (иначе молча теряется снижение дистанции)
  assert.throws(() => fallDamage({ meters: 3, roll: 5, meterReductions: null }), RangeError, "33 (FL-01): meterReductions null — RangeError");
  assert.deepEqual(fallDamage({ meters: 3, roll: 5 }).raw, 8, "33 (FL-01): поле отсутствует — [] как раньше");
});

/* ───────────── п. 0: словари для владельцев стыков ───────────── */

test("OW-COMBAT-FLIGHT п. 0: словари высот, способностей и действий полёта (flightRules)", () => {
  const r = flightRules();
  assert.deepEqual(r.altitudes, ["ground", "nap", "low", "high"], "п. 0: высоты упорядочены, уровни 0–3 [Ц1]");
  assert.deepEqual(r.flightMoves, ["move", "run", "charge"], "п. 0: набор действий передвижения полёта [Ц6], A1");
  assert.deepEqual(r.surface, ["ground", "nap"], "п. 4: наземная группа [Ц2], D-137 «б»");
  assert.deepEqual(r.level, { ground: 0, nap: 1, low: 2, high: 3 }, "п. 0: уровни");
});

// Q-263 №7 (C-071): верхние аргументы fallDamage/altitudeChange — записи (декорированный массив — RangeError)
test("OW-COMBAT-FLIGHT B-064/Q-263 (C-071): fallDamage/altitudeChange — верхняя запись", () => {
  assert.throws(() => fallDamage(Object.assign([], { meters: 1, roll: 5 })), RangeError, "fallDamage p-массив — RangeError (Q-263 №7)");
  assert.throws(() => fallDamage(null), RangeError, "fallDamage(null) — RangeError (не TypeError)");
  assert.equal(fallDamage({ meters: 1, roll: 5 }).raw, 6, "корректный вход — прежнее поведение");
  assert.throws(() => altitudeChange(Object.assign([], { from: "ground", to: "nap", actionId: "move", actionType: "half", flight: "hoverer" })),
    RangeError, "altitudeChange p-массив — RangeError (мутация «убрать requireRecord» падает)");
  assert.throws(() => altitudeChange(null), RangeError, "altitudeChange(null) — RangeError");
  assert.deepEqual(altitudeChange({ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: "hoverer" }),
    { ok: true, levels: 1 }, "корректный вход — прежнее поведение");
});
