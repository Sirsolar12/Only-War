/**
 * Тест-кейсы карточки OW-COMBAT-AMMO (магазины и классы боеприпасов, расход по режимам, NO_AMMO,
 * AMMO_TYPE, перезарядка — полная / частичная / длительная с сигналом completed, метательное оружие).
 * Ожидания — из таблицы «Тест-кейсы» карточки дословно. Фикстуры: профили оружия с rof {single, semi, full},
 * magSize, reload ('half' | 'full' | N ПД | '-'), accepts[]; магазины {id, ammoType, ammoId, capacity, rounds}.
 * Стыки: resolveJam/clearJam (JAMS), validateTurn и typeOverride (ACTIONS), effectiveJamTraits (JAMS п. 0–1).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ammoCost, resolveAmmoDraw, thrownAmmo, reloadHalf, reload, applyClearJam, loaderReload, loaderReset,
  maximalShot, rechargeStatus, powerProfile, rechargeInFire, rechargeFromSource,
  fireChargedTraitChanges, integratedConnect, integratedDisconnect, integratedJamLoss,
} from "../../system/module/data/ammo.mjs";
import { validateTurn } from "../../system/module/data/actions.mjs";
import { effectiveJamTraits } from "../../system/module/data/jams.mjs";

/* ───────────── фикстуры ───────────── */

const mag = (id, ammoId, rounds, capacity, over = {}) =>
  ({ id, ammoType: "battery", ammoId, capacity, rounds, fireCharged: false, halved: false, ...over });
const m36 = { id: "лазган М36", rof: { single: true, semi: 3, full: null }, magSize: 60, reload: "full", powerRegulation: true, ammoId: "lasBasic", accepts: ["lasBasic"] };
const lasgun = m36;
const laspistol = { id: "лазпистолет", rof: { single: true, semi: null, full: null }, magSize: 30, reload: "half", ammoId: "lasPistol", accepts: ["lasPistol"] };
const lasgunLucius = { id: "лазган «Люций № 98»", rof: { single: true, semi: 3, full: null }, magSize: 60, reload: "full", powerRegulation: true, lucius: true, accepts: ["lasBasic"] };
const stormBolter = { id: "штурмовой болтер", rof: { single: true, semi: 2, full: 4 }, magSize: 60, reload: "full", storm: true, ammoId: "boltMag", accepts: ["boltMag"] };
const plasmaGun = { id: "плазмомёт", rof: { single: true, semi: 2, full: null }, magSize: 40, reload: 5, maximal: true, recharge: true, accepts: ["plasmaFlask"] };
const plasmaPistolA = { id: "A", rof: { single: true, semi: 2, full: null }, magSize: 10, reload: 3, maximal: true, recharge: true, accepts: ["plasmaFlask"] };
const plasmaPistol = plasmaPistolA;
const autogun = { id: "автоган", rof: { single: true, semi: 3, full: 10 }, magSize: 30, reload: "full", ammoId: "autogun", accepts: ["autogun"] };
const heavyStubber = { id: "тяжёлый стаббер", rof: { single: false, semi: null, full: 8 }, magSize: 80, reload: "full", ammoId: "autogun", accepts: ["autogun"] };
const flamer = { id: "огнемёт", rof: { single: true, semi: null, full: null }, magSize: 6, reload: 2, ammoId: "flamePack", accepts: ["flamePack"] };
const laslascusket = { id: "лазмушкет", rof: { single: true, semi: null, full: null }, magSize: 1, reload: "half", accepts: ["lasBasic"] };
const lasCannon = { id: "лазпушка", rof: { single: true, semi: null, full: null }, magSize: 20, reload: 2, accepts: ["lasHeavy"] };
const stanek = { id: "лазбластер Станков", rof: { single: true, semi: null, full: 4 }, magSize: null, reload: "-", infinite: true, integrated: "connected", integratedKind: "laser", accepts: ["lasHeavy"] };
const multilmelta = { id: "мультимельта", rof: { single: true, semi: null, full: null }, reload: "full" };
const inferno = { id: "пушка «Инферно»", rof: { single: true, semi: null, full: null }, reload: "-" };

/* ───────────── п. 1: стоимость атаки (кейсы 1–4) ───────────── */

test("OW-COMBAT-AMMO #1: М36 (1/3/-): одиночный 1 / короткая 3 / длинная MODE", () => {
  assert.deepEqual(ammoCost({ weapon: m36, mode: "single" }), { ok: true, cost: 1 }, "1: одиночный");
  assert.deepEqual(ammoCost({ weapon: m36, mode: "burst" }), { ok: true, cost: 3 }, "1: короткая");
  assert.deepEqual(ammoCost({ weapon: m36, mode: "full" }), { ok: false, code: "MODE" }, "1: длинная — режим с null недоступен");
});

test("OW-COMBAT-AMMO #2: лазган, короткая, мощность low / medium / high → 3 / 6 / 12", () => {
  assert.deepEqual(ammoCost({ weapon: lasgun, mode: "burst", power: "low" }).cost, 3, "2: low");
  assert.deepEqual(ammoCost({ weapon: lasgun, mode: "burst", power: "medium" }).cost, 6, "2: medium");
  assert.deepEqual(ammoCost({ weapon: lasgun, mode: "burst", power: "high" }).cost, 12, "2: high [Ц13]");
});

test("OW-COMBAT-AMMO #3: штурмовой болтер (1/2/4): одиночный 2 / короткая 4 / длинная 8 [Ц10]", () => {
  assert.deepEqual(ammoCost({ weapon: stormBolter, mode: "single" }).cost, 2, "3: ×2 за «Штурмовое»");
  assert.deepEqual(ammoCost({ weapon: stormBolter, mode: "burst" }).cost, 4, "3");
  assert.deepEqual(ammoCost({ weapon: stormBolter, mode: "full" }).cost, 8, "3");
});

test("OW-COMBAT-AMMO #4: плазмомёт (1/2/-), короткая: обычный 2 / максимальный 6 [Ц11]", () => {
  assert.deepEqual(ammoCost({ weapon: plasmaGun, mode: "burst" }).cost, 2, "4: обычный");
  assert.deepEqual(ammoCost({ weapon: plasmaGun, mode: "burst", maximal: true }).cost, 6, "4: ×3 за выстрел (2 × 3)");
});

/* ───────────── п. 2: можно ли стрелять и списание (кейсы 5–10, 27, 27a, 27c–27g) ───────────── */

test("OW-COMBAT-AMMO #5: в магазине 2: короткая NO_AMMO / одиночный ok, остаток 1 (D-101 «а»)", () => {
  const m1 = mag("m1", "lasBasic", 2, 60);
  assert.deepEqual(resolveAmmoDraw({ weapon: lasgun, mode: "burst", mag: m1 }), { ok: false, code: "NO_AMMO", source: null, drawn: 0, ammoSpent: 0 }, "5: 2 < 3");
  const m2 = mag("m2", "lasBasic", 2, 60);
  assert.deepEqual(resolveAmmoDraw({ weapon: lasgun, mode: "single", mag: m2 }), { ok: true, code: null, source: "mag", drawn: 1, ammoSpent: 1 }, "5: одиночный");
  assert.deepEqual(m2.rounds, 1, "5: остаток 1");
});

test("OW-COMBAT-AMMO #6: плазменный пистолет (Маг 10), в магазине 2, максимальный режим → NO_AMMO", () => {
  const m = mag("m", "plasmaFlask", 2, 10);
  assert.deepEqual(resolveAmmoDraw({ weapon: plasmaPistol, mode: "single", maximal: true, mag: m }).code, "NO_AMMO", "6: 2 < 3");
});

test("OW-COMBAT-AMMO #7: автоган, длинная очередь: ammoSpent 10 при промахе и при осечке (D-101 «г»)", () => {
  const m1 = mag("m1", "autogun", 30, 30);
  const miss = resolveAmmoDraw({ weapon: autogun, mode: "full", mag: m1 });
  const m2 = mag("m2", "autogun", 30, 30);
  const jam = resolveAmmoDraw({ weapon: autogun, mode: "full", mag: m2 }); // осечка разрешает JAMS после списания
  assert.deepEqual([miss.ammoSpent, jam.ammoSpent], [10, 10], "7: списание при любом исходе");
  assert.deepEqual([m1.rounds, m2.rounds], [20, 20], "7: остатки");
});

test("OW-COMBAT-AMMO #8: тяжёлый стаббер (-/-/8), огонь на подавление длинной → ammoSpent 8 [Ц16]", () => {
  const m = mag("m", "autogun", 80, 80);
  const r = resolveAmmoDraw({ weapon: heavyStubber, mode: "full", suppression: true, mag: m });
  assert.deepEqual([r.ammoSpent, m.rounds], [8, 72], "8");
});

test("OW-COMBAT-AMMO #9: огнемёт (Маг 6) с ранцем (60), один выстрел: ранец 59, магазин 6 [Ц8]", () => {
  const m = mag("m", "flamePack", 6, 6);
  const pack = { id: "pack", ammoType: "canister", ammoId: "flamePack", capacity: 60, rounds: 60 };
  const r = resolveAmmoDraw({ weapon: flamer, mode: "single", mag: m, pack });
  assert.deepEqual([r.source, pack.rounds, m.rounds], ["pack", 59, 6], "9: ранец не трогает магазин");
});

test("OW-COMBAT-AMMO #10: лазган с ранцем (2), короткая; магазин 60 → NO_AMMO (магазин не используется) [Ц8]", () => {
  const m = mag("m", "lasBasic", 60, 60);
  const pack = { id: "pack", ammoType: "battery", ammoId: "lasBasic", capacity: 60, rounds: 2 };
  assert.deepEqual(resolveAmmoDraw({ weapon: lasgun, mode: "burst", mag: m, pack }).code, "NO_AMMO", "10: 2 < 3, ветвь 3");
  assert.deepEqual(m.rounds, 60, "10: магазин не тронут");
});

test("OW-COMBAT-AMMO #20: лазмушкет (Маг 1, ЧД): выстрел, второй без перезарядки → NO_AMMO [Ц7]", () => {
  const m = mag("m", "lasBasic", 1, 1);
  assert.deepEqual(resolveAmmoDraw({ weapon: laslascusket, mode: "single", mag: m }).ok, true, "20: первый выстрел");
  assert.deepEqual(resolveAmmoDraw({ weapon: laslascusket, mode: "single", mag: m }).code, "NO_AMMO", "20: второй");
});

test("OW-COMBAT-AMMO #27: Станков подключён, без магазина и ранца, длинная: допуск, drawn 0, ammoSpent 4 [Ц18]", () => {
  const r = resolveAmmoDraw({ weapon: stanek, mode: "full" });
  assert.deepEqual([r.ok, r.source, r.drawn, r.ammoSpent], [true, "infinite", 0, 4], "27: ветвь 1");
});

test("OW-COMBAT-AMMO #27a: снятие осечки: обычный → 0 / «Знаток стаб-оружия» → 11 и freeReload / «Сторожевой» → 12", () => {
  const jam = { ammoLossOnClear: "all" };
  const m1 = mag("m1", "autogun", 12, 30);
  assert.deepEqual(applyClearJam({ mag: m1, jam, clear: { ok: true } }), { rounds: 0, freeReload: false }, "27a: обычный");
  const m2 = mag("m2", "autogun", 12, 30);
  assert.deepEqual(applyClearJam({ mag: m2, jam, clear: { ok: true, freeReload: true } }), { rounds: 11, freeReload: true }, "27a: 12 − 1 = 11 и свободная перезарядка");
  const m3 = mag("m3", "autogun", 12, 30);
  assert.deepEqual(applyClearJam({ mag: m3, jam: { ammoLossOnClear: "none" }, clear: { ok: true } }), { rounds: 12, freeReload: false }, "27a: «Сторожевой» — без изменений");
  const m4 = mag("m4", "autogun", 12, 30);
  assert.deepEqual(applyClearJam({ mag: m4, jam, clear: { ok: false, code: "TEST_FAILED" } }), { rounds: 12, freeReload: false }, "27a: неудачное снятие — без изменений");
});

test("OW-COMBAT-AMMO #27c: Станков отключён, к10 = 2 → запас 6: одиночный 5 / длинная 1 / ещё длинная NO_AMMO", () => {
  const d = integratedDisconnect({ d10: 2 });
  assert.deepEqual(d.internalReserve.rounds, 6, "27c: 1к10 + 4 = 6");
  const r1 = resolveAmmoDraw({ weapon: stanek, mode: "single", weaponOn: false, internalReserve: d.internalReserve });
  assert.deepEqual([r1.source, r1.drawn, d.internalReserve.rounds], ["internalReserve", 1, 5], "27c: одиночный");
  const r2 = resolveAmmoDraw({ weapon: stanek, mode: "full", weaponOn: false, internalReserve: d.internalReserve });
  assert.deepEqual([r2.drawn, d.internalReserve.rounds], [4, 1], "27c: длинная");
  assert.deepEqual(resolveAmmoDraw({ weapon: stanek, mode: "full", weaponOn: false, internalReserve: d.internalReserve }).code, "NO_AMMO", "27c: 1 < 4");
});

test("OW-COMBAT-AMMO #27d: запас 5, одиночный с осечкой → internalReserve.rounds 0; дальше NO_AMMO до подключения [Ц20]", () => {
  const reserve = { rounds: 5 };
  const r = resolveAmmoDraw({ weapon: stanek, mode: "single", weaponOn: false, internalReserve: reserve });
  assert.deepEqual([r.ok, reserve.rounds], [true, 4], "27d: списание при осечке тоже");
  assert.deepEqual(integratedJamLoss(reserve, { ammoLostNow: "all" }).rounds, 0, "27d: осечка обнуляет запас");
  assert.deepEqual(resolveAmmoDraw({ weapon: stanek, mode: "single", weaponOn: false, internalReserve: reserve }).code, "NO_AMMO", "27d: дальше NO_AMMO");
});

test("OW-COMBAT-AMMO #27e: свободная перезарядка из JAMS: 9 → 8, сигнал jamFreeReload → магазин B; отказ — без изменений", () => {
  const m = mag("m", "autogun", 12, 30);
  assert.deepEqual(resolveAmmoDraw({ weapon: autogun, mode: "burst", mag: m }).ammoSpent, 3, "27e: короткая из контроля сектора: 12 → 9");
  assert.deepEqual(m.rounds, 9, "27e");
  const applied = applyClearJam({ mag: m, jam: { ammoLossOnClear: "all" }, clear: { ok: true, freeReload: true } });
  assert.deepEqual([applied.rounds, applied.freeReload], [8, true], "27e: JAMS: 9 → 8, freeReload");
  const magB = mag("B", "autogun", 30, 30);
  const weapon = { id: "автоган", accepts: ["autogun"], loadedMag: "m" };
  assert.deepEqual(reload({ weapon, mag: magB, type: "full", signal: { kind: "jamFreeReload" } }),
    { ok: true, loadedMag: "B", previousId: "m" }, "27e: сигнал jamFreeReload — reload без validateTurn");
  assert.deepEqual(weapon.loadedMag, "B", "27e: вставлен B (30), снятый магазин с 8 — в снаряжение (вызывающая)");
  const m2 = mag("m2", "autogun", 8, 30);
  const weapon2 = { id: "автоган", accepts: ["autogun"], loadedMag: m2.id };
  assert.deepEqual(reload({ weapon: weapon2, mag: magB, type: "full", signal: null }).ok, false, "27e: игрок отказывается — сигнала нет, магазин с 8 остаётся");
  assert.deepEqual(weapon2.loadedMag, "m2", "27e: оружие разблокировано, магазин прежний");
});

test("OW-COMBAT-AMMO #27f: интегрированный плазменный пистолет: отключение к10 = 2 → запас 6; повторное подключение — не infinite", () => {
  const d = integratedDisconnect({ d10: 2 });
  assert.deepEqual(d.internalReserve.rounds, 6, "27f: запас 6");
  const c = integratedConnect({ weapon: { id: "плазменный пистолет", magSize: 10 }, kind: "plasma" });
  assert.deepEqual([c.infinite, c.magSize, c.internalReserve], [false, 20, null], "27f: internalReserve = null; маг 10 × 2 = 20 [Ц19]");
  const empty = mag("m", "plasmaFlask", 0, 20);
  assert.deepEqual(resolveAmmoDraw({ weapon: { id: "плазменный пистолет", rof: { single: true, semi: 2, full: null }, accepts: ["plasmaFlask"] }, mode: "single", mag: empty }).code, "NO_AMMO", "27f: магазин пуст, ранца нет");
  const full = mag("m2", "plasmaFlask", 20, 20);
  assert.deepEqual(resolveAmmoDraw({ weapon: { id: "плазменный пистолет", rof: { single: true, semi: 2, full: null }, accepts: ["plasmaFlask"] }, mode: "single", mag: full }),
    { ok: true, code: null, source: "mag", drawn: 1, ammoSpent: 1 }, "27f: выстрел, 20 → 19 (не infinite)");
  assert.deepEqual(full.rounds, 19, "27f");
});

test("OW-COMBAT-AMMO #27g: Станков: отключение (запас 6), снова подключён, без магазина и ранца → ветвь 1, drawn 0 [Ц18]", () => {
  integratedDisconnect({ d10: 2 });
  const c = integratedConnect({ weapon: stanek, kind: "laser" });
  assert.deepEqual([c.infinite, c.internalReserve], [true, null], "27g: internalReserve = null у всех (ревью Q-129)");
  const r = resolveAmmoDraw({ weapon: stanek, mode: "full" });
  assert.deepEqual([r.source, r.drawn, r.ammoSpent], ["infinite", 0, 4], "27g: ветвь 1");
});

test("OW-COMBAT-AMMO #27b: метательное: бросок → осталось 2 / itemLost → осталось 2 (не 1) / нож — в точке падения", () => {
  assert.deepEqual(thrownAmmo({ inHand: true, gear: 2 }), { ok: true, cost: 1, gearLeft: 2, secondDraw: false, knifeAtLanding: false },
    "27b: бросок — граната израсходована, в снаряжении 2");
  assert.deepEqual(thrownAmmo({ inHand: true, gear: 2, itemLost: true }).gearLeft, 2,
    "27b: itemLost — тот же предмет, второго списания нет (JAMS п. 2.5)");
  assert.deepEqual(thrownAmmo({ inHand: true, gear: 2, knife: true }).knifeAtLanding, true,
    "27b: метательный нож не уничтожен — лежит в точке падения");
  assert.deepEqual(thrownAmmo({ inHand: false, gear: 3 }).code, "NOT_IN_HAND", "27b: предмет не в руке — надо выхватить (ACTIONS)");
});

/* ───────────── пп. 3–4: перезарядка (кейсы 11–19) ───────────── */

test("OW-COMBAT-AMMO #11: лазпистолет ЧД / лазган ПД / лазпушка 2 ПД / плазмомёт 5 ПД → 1 half / 2 full / 4 ext / 10 ext [Ц3][Ц4]", () => {
  assert.deepEqual(reloadHalf({ weapon: laspistol }), { halfActions: 1, type: "half", grant: null }, "11: ЧД");
  assert.deepEqual(reloadHalf({ weapon: lasgun }), { halfActions: 2, type: "full", grant: null }, "11: ПД");
  assert.deepEqual([reloadHalf({ weapon: lasCannon }).halfActions, reloadHalf({ weapon: lasCannon }).type], [4, "extended"], "11: 2 ПД");
  assert.deepEqual([reloadHalf({ weapon: plasmaGun }).halfActions, reloadHalf({ weapon: plasmaGun }).type], [10, "extended"], "11: 5 ПД");
});

test("OW-COMBAT-AMMO #12: лазган ПД: «Ускорение» → 1 half / «Быстрая» → 1 half / оба → 0 free [Ц14][Ц15], D-101 «в»", () => {
  assert.deepEqual([reloadHalf({ weapon: lasgun, accelerated: true }).type, reloadHalf({ weapon: lasgun, accelerated: true }).halfActions], ["half", 1], "12: Ускорение");
  assert.deepEqual([reloadHalf({ weapon: lasgun, rapidReload: true }).type, reloadHalf({ weapon: lasgun, rapidReload: true }).halfActions], ["half", 1], "12: Быстрая");
  const both = reloadHalf({ weapon: lasgun, accelerated: true, rapidReload: true });
  assert.deepEqual([both.type, both.halfActions], ["free", 0], "12: 2 → 1 → 0");
});

test("OW-COMBAT-AMMO #13: лазпушка 2 ПД + «Ускорение» + «Быстрая» → 4 → 3 → 1 half", () => {
  const r = reloadHalf({ weapon: lasCannon, accelerated: true, rapidReload: true });
  assert.deepEqual([r.type, r.halfActions], ["half", 1], "13: D-101 «в»");
});

test("OW-COMBAT-AMMO #14: плазменный пистолет 3 ПД + «Быстрая» → 3 extended; грант typeOverride (ACTIONS 65g)", () => {
  const r = reloadHalf({ weapon: plasmaPistolA, rapidReload: true });
  assert.deepEqual([r.type, r.halfActions], ["extended", 3], "14: floor(6/2) = 3");
  assert.deepEqual(r.grant, { kind: "typeOverride", id: "reload", item: "A", type: "extended", halfActions: 3, source: "rapidReload" }, "14: грант D-068");
});

test("OW-COMBAT-AMMO #14a: два плазменных пистолета A и B — два гранта; продолжение instance: 'A' не завершает B (D-068)", () => {
  const B = { ...plasmaPistolA, id: "B" };
  const gA = reloadHalf({ weapon: plasmaPistolA, rapidReload: true }).grant;
  const gB = reloadHalf({ weapon: B, rapidReload: true }).grant;
  assert.deepEqual([gA.item, gB.item], ["A", "B"], "14a: два гранта с item A и B");
  assert.deepEqual([gA.source, gB.source], ["rapidReload", "rapidReload"], "14a");
  const turn = validateTurn({
    grants: [gA],
    actions: [{ id: "reload", instance: "A", continue: true }],
    extended: { id: "reload", instance: "A", halfActionsLeft: 2, subtypes: ["misc"] },
  });
  assert.deepEqual(turn.completed, { id: "reload", instance: "A" }, "14a: продолжение A завершает только A");
});

test("OW-COMBAT-AMMO #15: спаренное ПД + «Ускорение» + «Быстрая» → 2 → 4 → 3 → 1 half (D-098 «е»)", () => {
  const r = reloadHalf({ weapon: lasgun, twinLinked: true, accelerated: true, rapidReload: true });
  assert.deepEqual([r.type, r.halfActions], ["half", 1], "15");
});

test("OW-COMBAT-AMMO #16: лазпистолет ЧД + «Ускорение» → 1 (не ниже частичного) [Ц14]", () => {
  const r = reloadHalf({ weapon: laspistol, accelerated: true });
  assert.deepEqual([r.type, r.halfActions, r.grant], ["half", 1, null], "16: итог равен профилю — гранта нет");
});

test("OW-COMBAT-AMMO #16a: М36 + «Тщательный уход» → 3 ext (грант) / + «Быстрая» → 1 half / ЧД + уход + «Ускорение» → 1 half [Ц21], D-117", () => {
  const r1 = reloadHalf({ weapon: lasgun, carefulCare: true });
  assert.deepEqual([r1.type, r1.halfActions], ["extended", 3], "16a: 2 → 3");
  assert.deepEqual(r1.grant, { kind: "typeOverride", id: "reload", item: "лазган М36", type: "extended", halfActions: 3, source: "careful" }, "16a: грант");
  const r2 = reloadHalf({ weapon: lasgun, carefulCare: true, rapidReload: true });
  assert.deepEqual([r2.type, r2.halfActions], ["half", 1], "16a: 2 → 3 → floor(3/2) = 1");
  const r3 = reloadHalf({ weapon: laspistol, carefulCare: true, accelerated: true });
  assert.deepEqual([r3.type, r3.halfActions], ["half", 1], "16a: 1 → 2 → 1");
});

test("OW-COMBAT-AMMO #17: перезарядка магазином B: loadedMag B; A в снаряжении с 17; затем перезарядка A → 17 (D-101 «б»)", () => {
  const magA = mag("A", "lasBasic", 17, 60);
  const magB = mag("B", "lasBasic", 60, 60);
  const weapon = { id: "лазган", accepts: ["lasBasic"], loadedMag: "A" };
  const r = reload({ weapon, mag: magB, type: "full", signal: { kind: "actionResolved", item: "лазган" } });
  assert.deepEqual([r.ok, r.loadedMag], [true, "B"], "17: loadedMag B");
  assert.deepEqual(r.previousId, "A", "17: снятый A возвращается в снаряжение (вызывающая)");
  assert.deepEqual(magA.rounds, 17, "17: A хранит остаток");
  const r2 = reload({ weapon, mag: magA, type: "full", signal: { kind: "actionResolved", item: "лазган" } });
  assert.deepEqual([r2.ok, r2.loadedMag, weapon.loadedMag], [true, "A", "A"], "17: затем перезарядка A → loaded 17");
});

test("OW-COMBAT-AMMO #17a: лазпушка extended 4: ход 1 (completed null) — не сменён; ход 2 (completed) — сменён", () => {
  const weapon = { id: "лазпушка", accepts: ["lasHeavy"], loadedMag: null };
  const m = mag("m", "lasHeavy", 20, 20);
  assert.deepEqual(reload({ weapon, mag: m, type: "extended", signal: null }), { ok: false, code: "NOT_COMPLETED" }, "17a: ok хода с незавершённым extended смены не даёт");
  assert.deepEqual(reload({ weapon, mag: m, type: "extended", signal: { kind: "completed", instance: "лазпушка" } }),
    { ok: true, loadedMag: "m", previousId: null }, "17a: completed { id: 'reload', instance } — сменён");
});

test("OW-COMBAT-AMMO #27h: jamFreeReload при extended меняет магазин сразу, без completed (D-129 «в»)", () => {
  const weapon = { id: "лазпушка", accepts: ["lasHeavy"], loadedMag: null };
  const m = mag("m", "lasHeavy", 20, 20);
  assert.deepEqual(reload({ weapon, mag: m, type: "extended", signal: { kind: "jamFreeReload" } }),
    { ok: true, loadedMag: "m", previousId: null }, "27h: jamFreeReload — extended не требует completed (D-129 «в»)");
  const weapon2 = { id: "автоган", accepts: ["autogun"], loadedMag: "old" };
  const m2 = mag("B", "autogun", 30, 30);
  assert.deepEqual(reload({ weapon: weapon2, mag: m2, type: "extended", signal: { kind: "jamFreeReload" } }),
    { ok: true, loadedMag: "B", previousId: "old" }, "27h: прежний магазин снимается как обычно");
});

test("OW-COMBAT-AMMO #18: магазин болтера → AMMO_TYPE / пустая батарея → отказ", () => {
  const bolt = mag("bolt", "boltMag", 30, 30);
  assert.deepEqual(reload({ weapon: { id: "лазган", accepts: ["lasBasic"], loadedMag: null }, mag: bolt, type: "full", signal: { kind: "actionResolved", item: "лазган" } }).code,
    "AMMO_TYPE", "18: ammoId не в accepts");
  const empty = mag("empty", "lasBasic", 0, 60);
  assert.deepEqual(reload({ weapon: { id: "лазган", accepts: ["lasBasic"], loadedMag: null }, mag: empty, type: "full", signal: { kind: "actionResolved", item: "лазган" } }).code,
    "EMPTY", "18: rounds 0 — пустой не даёт выстрелов");
});

test("OW-COMBAT-AMMO #18a: автоган (Маг 30): непустой магазин автопистолета (18, оба unitary) → AMMO_TYPE [Ц22]", () => {
  const autoPistolMag = { id: "ap", ammoType: "unitary", ammoId: "autopistol", capacity: 18, rounds: 18 };
  assert.deepEqual(reload({ weapon: autogun, mag: autoPistolMag, type: "full", signal: { kind: "actionResolved", item: "автоган" } }).code,
    "AMMO_TYPE", "18a: совпадения класса ammoType мало");
});

test("OW-COMBAT-AMMO #19: длительная перезарядка прервана (abandonExtended) — магазин не сменён", () => {
  const m = mag("m", "lasHeavy", 20, 20);
  assert.deepEqual(reload({ weapon: { id: "лазпушка", accepts: ["lasHeavy"], loadedMag: null }, mag: m, type: "extended", signal: { kind: "abandoned" } }),
    { ok: false, code: "NOT_COMPLETED" }, "19: прерванная длительная перезарядка ничего не меняет");
});

/* ───────────── пп. 5–7: «Максимальный режим», «Регулировка мощности», «Перезарядка» (кейсы 21–24, 28) ───────────── */

test("OW-COMBAT-AMMO #21: максимальный выстрел в раунде 3: атака в раунде 4 → RECHARGING / в 5 → ok [Ц11][Ц12]", () => {
  const shot = maximalShot({ weapon: plasmaGun, round: 3, maximal: true });
  assert.deepEqual(shot.lastShotRound, 3, "21: состояние lastShotRound");
  assert.deepEqual(rechargeStatus({ lastShotRound: shot.lastShotRound, round: 4 }), { ok: false, code: "RECHARGING" }, "21: раунд 4");
  assert.deepEqual(rechargeStatus({ lastShotRound: shot.lastShotRound, round: 5 }), { ok: true }, "21: раунд 5 — снова можно");
});

test("OW-COMBAT-AMMO #22: обычный выстрел в раунде 3; атака в 4 → ok («Перезарядка» только у максимального)", () => {
  const shot = maximalShot({ weapon: plasmaGun, round: 3, maximal: false });
  assert.deepEqual(shot.lastShotRound, null, "22: особенность не включается");
  assert.deepEqual(rechargeStatus({ lastShotRound: shot.lastShotRound, round: 4 }), { ok: true }, "22");
});

test("OW-COMBAT-AMMO #23: Люций № 98: medium → perShot 2, «Ненадёжное» / high → perShot 4, урон +2, ББ +2, «Ненадёжное», «Перегревающееся» [Ц13][Ц17]", () => {
  const m = powerProfile({ weapon: lasgunLucius, power: "medium" });
  assert.deepEqual([m.perShot, m.damageFlatBonus, m.penBonus], [2, 1, 0], "23: medium");
  assert.deepEqual(m.traitChanges, [{ op: "add", trait: "unreliable" }], "23: medium — «Ненадёжное»");
  assert.deepEqual(m.overheats, false, "23: medium — без «Перегревающегося»");
  const h = powerProfile({ weapon: lasgunLucius, power: "high" });
  assert.deepEqual([h.perShot, h.damageFlatBonus, h.penBonus], [4, 2, 2], "23: high");
  assert.deepEqual(h.traitChanges, [{ op: "remove", trait: "reliable" }, { op: "add", trait: "unreliable" }], "23: high — «Надёжное» снято, «Ненадёжное» добавлено");
  assert.deepEqual(h.overheats, true, "23: high — «Перегревающееся» [Ц17]");
});

test("OW-COMBAT-AMMO #24: лазган М36, high: «Надёжное» снято, «Ненадружное» добавлено [Ц13]", () => {
  const p = powerProfile({ weapon: m36, power: "high" });
  assert.deepEqual(p.traitChanges, [{ op: "remove", trait: "reliable" }, { op: "add", trait: "unreliable" }], "24");
  assert.deepEqual([p.perShot, p.damageFlatBonus, p.penBonus], [4, 2, 2], "24: perShot 4, урон +2, ББ +2");
});

test("OW-COMBAT-AMMO п. 8: подзарядка от источника — успех → rounds = capacity, ёмкость не уменьшается", () => {
  const b = mag("b", "lasBasic", 10, 60);
  const r = rechargeFromSource(b);
  assert.deepEqual([r.rounds, b.rounds, b.capacity], [60, 60, 60], "п. 8: rounds = capacity, ёмкость та же");
  assert.deepEqual(rechargeFromSource(b), { rounds: 60 }, "п. 8: повторная — заполняет до текущей capacity");
});

test("OW-COMBAT-AMMO #28: интегрированный плазменный пистолет (Маг 10), подключён: magSize 20; максимум без RECHARGING [Ц19]", () => {
  const c = integratedConnect({ weapon: { id: "плазменный пистолет", magSize: 10 }, kind: "plasma" });
  assert.deepEqual(c.magSize, 20, "28: magSize × 2");
  const shot = maximalShot({ weapon: { ...plasmaPistolA, integrated: "connected" }, round: 3, maximal: true });
  assert.deepEqual(shot.lastShotRound, null, "28: подключённое теряет особенность [Ц19]");
  assert.deepEqual(rechargeStatus({ lastShotRound: shot.lastShotRound, round: 4 }), { ok: true }, "28: без RECHARGING");
});

/* ───────────── п. 8: подзарядка батарей (кейсы 25, 25a, 26) ───────────── */

test("OW-COMBAT-AMMO #25: батарея лазгана (60) в огне: 45 → capacity 30 / 30 → уничтожена / ещё раз 45 → capacity 30, rounds 30 [Ц9]", () => {
  const b1 = mag("b1", "lasBasic", 60, 60);
  const r1 = rechargeInFire({ mag: b1, d100: 45 });
  assert.deepEqual([r1.destroyed, b1.capacity, b1.rounds, b1.halved, b1.fireCharged], [false, 30, 30, true, true], "25: сначала уменьшение, затем rounds (ревью Q-107)");
  const b2 = mag("b2", "lasBasic", 60, 60);
  assert.deepEqual(rechargeInFire({ mag: b2, d100: 30 }), { destroyed: true }, "25: к100 ≤ 30 — батарея уничтожена");
  const r3 = rechargeInFire({ mag: b1, d100: 45 });
  assert.deepEqual([r3.destroyed, b1.capacity, b1.rounds], [false, 30, 30], "25: второй раз capacity не уменьшается");
});

test("OW-COMBAT-AMMO #25a: «Воля Императора» (Маг 5) в огне, к100 = 31 → capacity ceil(5/2) = 3, rounds 3 (D-045)", () => {
  const b = mag("b", "lasPistol", 5, 5);
  rechargeInFire({ mag: b, d100: 31 });
  assert.deepEqual([b.capacity, b.rounds, b.halved], [3, 3, true], "25a: половина ёмкости — вверх");
});

test("OW-COMBAT-AMMO #26: fireCharged батарея: лазпистолет («Надёжное») → снято / «Триплекс» → «Ненадёжное» [Ц9]", () => {
  const tc = fireChargedTraitChanges();
  assert.deepEqual(tc, [{ op: "degrade", source: "fireChargedBattery" }], "26: форма передачи в JAMS п. 0–1");
  const reli = effectiveJamTraits({ reliable: true }, {}, tc);
  assert.deepEqual([reli.reliable, reli.unreliable], [false, false], "26: «Надёжное» снято");
  const plain = effectiveJamTraits({}, {}, tc);
  assert.deepEqual([plain.reliable, plain.unreliable], [false, true], "26: без особенности — получает «Ненадёжное»");
});

/* ───────────── п. 3 (продолжение): кейс 29 ───────────── */

test("OW-COMBAT-AMMO #29: мультимельта ПД → 2 full / пушка «Инферно» (Пер '-') → null (техника) [Ц3]", () => {
  assert.deepEqual([reloadHalf({ weapon: multilmelta }).type, reloadHalf({ weapon: multilmelta }).halfActions], ["full", 2], "29");
  assert.deepEqual(reloadHalf({ weapon: inferno }), { halfActions: null, type: null, grant: null }, "29: '-' — не перезаряжает");
});

/* ───────────── п. 3: reloadAdjust — ошибки данных ───────────── */

test("OW-COMBAT-AMMO п. 3: reloadAdjust без шага — RangeError; с шагом применяется в порядке D-117", () => {
  assert.throws(() => reloadHalf({ weapon: lasgun, reloadAdjust: [{ add: 1 }] }), RangeError, "без шага");
  assert.throws(() => reloadHalf({ weapon: lasgun, reloadAdjust: [null] }), RangeError, "Q-175 O2: null-элемент — RangeError, не TypeError");
  const r = reloadHalf({ weapon: lasgun, carefulCare: true, reloadAdjust: [{ step: "careful", add: -1, source: "modelX" }] });
  assert.deepEqual([r.type, r.halfActions], ["full", 2], "3 → 2 (после ухода)");
  assert.deepEqual(r.grant, { kind: "typeOverride", id: "reload", item: "лазган М36", type: "full", source: "modelX" },
    "Q-175 B1: скомпенсированный пример — шаг изменил n → грант с source");
  const r2 = reloadHalf({ weapon: laspistol, reloadAdjust: [{ step: "profile", add: 2, source: "modelY" }] });
  assert.deepEqual([r2.type, r2.halfActions], ["extended", 3], "1 → 3");
  assert.deepEqual(r2.grant, { kind: "typeOverride", id: "reload", item: "лазпистолет", type: "extended", halfActions: 3, source: "modelY" }, "грант от корректировки");
});

test("OW-COMBAT-AMMO Q-175 B1: компенсация уходом и «Ускорением» (лазган М36: 2 → 3 → 2) — грант выдаётся, source — последний изменивший шаг", () => {
  const m36 = { id: "лазган М36", reload: "full" };
  const r = reloadHalf({ weapon: m36, carefulCare: true, accelerated: true });
  assert.deepEqual([r.halfActions, r.type], [2, "full"], "итог равен профилю");
  assert.deepEqual(r.grant, { kind: "typeOverride", id: "reload", item: "лазган М36", type: "full", source: "accelerated" },
    "B1: грант от последнего изменившего шага («Ускорение»), не null");
  // без изменивших шагов гранта нет
  assert.deepEqual(reloadHalf({ weapon: m36 }).grant, null, "B1: ни один шаг не менял — гранта нет");
  const half = { id: "лазпистолет", reload: "half" };
  assert.deepEqual(reloadHalf({ weapon: half, accelerated: true }).grant, null, "B1: «Ускорение» при n=1 не изменило (n>1 ? n−1 : n) — гранта нет");
  // шаг 4 тоже ставит source
  const rr = reloadHalf({ weapon: { id: "штурмовой", reload: "full" }, rapidReload: true });
  assert.deepEqual(rr.grant, { kind: "typeOverride", id: "reload", item: "штурмовой", type: "half", source: "rapidReload" }, "B1: шаг 4 — источник «Быстрая»");
});

/* ───────────── п. 4а: общая перезарядка «Заряжающего» (кейсы 30–30h; D-130 «в», D-131 «а», Q-201 O1–O3) ───────────── */

test("OW-COMBAT-AMMO кейс 30: мультимельта left 2 — вклады персонажа и товарища → sharedCompleted [Ц23]", () => {
  const s = loaderReload({ action: { contributor: "pc", type: "half" }, item: "мультимельта", counter: null, turn: 1, n: 2 });
  assert.deepEqual(s.counter, { item: "мультимельта", left: 1, pcTurn: 1 }, "30: вклад персонажа списан, счётчик заведён");
  assert.deepEqual(s.grant, { kind: "typeOverride", id: "reload", item: "мультимельта", type: "half", source: "loader" }, "30: грант вкладчику");
  const d = loaderReload({ action: { contributor: "comrade", type: "half" }, item: "мультимельта", counter: s.counter, turn: 1, loader: { inContact: true } });
  assert.equal(d.ok, true);
  assert.equal(d.counter, null, "30: счётчик удалён");
  assert.deepEqual(d.signal, { kind: "sharedCompleted", item: "мультимельта" }, "30: один сигнал → смена по п. 4 ветвь «г»");
});

test("OW-COMBAT-AMMO кейс 30a: лазпушка n 4 — ход 1 (вклады, сброс/сохранение), ход 2 — завершение (D-131 «а», Q-200 B2)", () => {
  const s = loaderReload({ action: { contributor: "pc", type: "half" }, item: "лазпушка", counter: null, turn: 1, n: 4 });
  const c = loaderReload({ action: { contributor: "comrade", type: "full" }, item: "лазпушка", counter: s.counter, turn: 1, loader: { inContact: true } });
  assert.deepEqual(c.counter, { item: "лазпушка", left: 1, pcTurn: 1 }, "30a: 4 − 1 − 2 = 1");
  // в ходу 1 персонаж совершает move (half) — другое не-свободное действие → сброс
  const r1 = loaderReset({ counter: c.counter, trigger: "pcAction" });
  assert.deepEqual(r1, { reset: true, counter: null }, "30a: прерывание — прогресс потерян");
  // альтернатива: ход 1 заканчивается без иных действий — left 1 сохраняется; ход 2 персонаж half → 0
  const keep = loaderReset({ counter: c.counter, trigger: "turnEnd", turn: 1 });
  assert.deepEqual(keep, { reset: false, counter: c.counter }, "30a: персонаж вложил в этом ходу — счётчик жив");
  const t2 = loaderReload({ action: { contributor: "pc", type: "half" }, item: "лазпушка", counter: c.counter, turn: 2 });
  assert.equal(t2.counter, null, "30a: ход 2 — завершение персонажем");
  assert.deepEqual(t2.signal, { kind: "sharedCompleted", item: "лазпушка" }, "30a: sharedCompleted");
});

test("OW-COMBAT-AMMO кейс 30b: left 1 — вклад full → RangeError; товарищ вне контакта → NOT_IN_CONTACT, вклад не принят", () => {
  const counter = { item: "лазпушка", left: 1, pcTurn: 1 };
  assert.throws(() => loaderReload({ action: { contributor: "pc", type: "full" }, item: "лазпушка", counter, turn: 2 }), RangeError, "30b: вклад больше left");
  const out = loaderReload({ action: { contributor: "comrade", type: "half" }, item: "лазпушка", counter, turn: 2, loader: { inContact: false } });
  assert.deepEqual(out, { ok: false, code: "NOT_IN_CONTACT" }, "30b: вклад не принят");
  const dead = loaderReload({ action: { contributor: "comrade", type: "half" }, item: "лазпушка", counter, turn: 2, loader: { inContact: true, dead: true } });
  assert.deepEqual(dead, { ok: false, code: "COMRADE_DEAD" }, "30b: мёртвый товарищ");
});

test("OW-COMBAT-AMMO кейс 30c: ход 2 — только товарищ вкладывает; конец хода — сброс (D-131 «а»)", () => {
  const counter = { item: "лазпушка", left: 2, pcTurn: 1 };
  const c = loaderReload({ action: { contributor: "comrade", type: "half" }, item: "лазпушка", counter, turn: 2, loader: { inContact: true } });
  assert.deepEqual(c.counter, { item: "лазпушка", left: 1, pcTurn: 1 }, "30c: вклад товарища принят (не завершающий)");
  const e = loaderReset({ counter: c.counter, trigger: "turnEnd", turn: 2 });
  assert.deepEqual(e, { reset: true, counter: null }, "30c: конец хода без вклада персонажа — сброс");
});

test("OW-COMBAT-AMMO кейс 30f: left 1 — завершающий вклад товарища до вклада персонажа → PC_CONTRIBUTION_REQUIRED (Q-200 B1, Q-201 O1)", () => {
  const counter = { item: "лазпушка", left: 1, pcTurn: 1 };
  const refused = loaderReload({ action: { contributor: "comrade", type: "half" }, item: "лазпушка", counter, turn: 2, loader: { inContact: true } });
  assert.deepEqual(refused, { ok: false, code: "PC_CONTRIBUTION_REQUIRED" }, "30f: left 1, персонаж не вложил в ходу 2");
  assert.deepEqual(counter, { item: "лазпушка", left: 1, pcTurn: 1 }, "30f: счётчик не менялся, сигнала нет");
  const pc = loaderReload({ action: { contributor: "pc", type: "half" }, item: "лазпушка", counter, turn: 2 });
  assert.equal(pc.counter, null, "30f: отдельное завершение персонажем");
  const counter2 = { item: "лазпушка", left: 2, pcTurn: 1 };
  const a = loaderReload({ action: { contributor: "pc", type: "half" }, item: "лазпушка", counter: counter2, turn: 2 });
  const b = loaderReload({ action: { contributor: "comrade", type: "half" }, item: "лазпушка", counter: a.counter, turn: 2, loader: { inContact: true } });
  assert.equal(b.ok, true, "30f: вариант left 2 — персонаж вложил, товарищ завершает");
  assert.deepEqual(b.signal, { kind: "sharedCompleted", item: "лазпушка" }, "30f: sharedCompleted");
});

test("OW-COMBAT-AMMO кейс 30g: грант loader — один на исполнителя и ход: повтор RangeError (п. 2.0), два reload — SAME_HALF (п. 3)", () => {
  const g = { kind: "typeOverride", id: "reload", item: "мультимельта", type: "half", source: "loader" };
  assert.throws(() => validateTurn({ actions: [{ id: "reload", item: "мультимельта", grant: "loader" }, { id: "reload", item: "мультимельта", grant: "loader" }], grants: [g] }),
    RangeError, "30g: повторная ссылка на тот же грант — RangeError ACTIONS п. 2.0");
  const g2 = { kind: "typeOverride", id: "reload", item: "лазган", type: "half", source: "loader" };
  const r = validateTurn({ actions: [{ id: "reload", item: "лазган", grant: "loader" }, { id: "reload", item: "автоган", type: "half" }], grants: [g2] });
  assert.deepEqual(r.errors.map((e) => e.code), ["SAME_HALF"], "30g: вклад loader + обычная half-перезарядка — SAME_HALF (ACTIONS без изменений)");
});

test("OW-COMBAT-AMMO кейс 30e: sharedCompleted при extended — смена / EMPTY / другой item — NO_SIGNAL (Q-199 B4)", () => {
  const weapon = { id: "лазпушка", accepts: ["lasHeavy"], loadedMag: null };
  const good = reload({ weapon, mag: mag("m", "lasHeavy", 20, 20), type: "extended", signal: { kind: "sharedCompleted", item: "лазпушка" } });
  assert.deepEqual(good, { ok: true, loadedMag: "m", previousId: null }, "30e: подходящий магазин — сменён");
  const empty = reload({ weapon: { id: "лазпушка", accepts: ["lasHeavy"], loadedMag: "old" }, mag: mag("e", "lasHeavy", 0, 20), type: "extended", signal: { kind: "sharedCompleted", item: "лазпушка" } });
  assert.deepEqual(empty, { ok: false, code: "EMPTY" }, "30e: пустой магазин — отказ требований п. 4");
  const wrong = reload({ weapon, mag: mag("m", "lasHeavy", 20, 20), type: "extended", signal: { kind: "sharedCompleted", item: "автоган" } });
  assert.deepEqual(wrong, { ok: false, code: "NO_SIGNAL" }, "30e: сигнал с другим item — не сигнал этого оружия");
  const bad = reload({ weapon, mag: mag("b", "autogun", 20, 30), type: "extended", signal: { kind: "sharedCompleted", item: "лазпушка" } });
  assert.deepEqual(bad, { ok: false, code: "AMMO_TYPE" }, "30e: несовместимый магазин — AMMO_TYPE");
});

test("OW-COMBAT-AMMO кейс 30h: вклады loader не вызывают ветвь «а» reload; готовность магазина проверяет п. 4 (Q-200 B3, Q-201 O2)", () => {
  // незавершённый вклад half — событие actionResolved НЕ передаётся: reload без сигнала → NO_SIGNAL, магазин не меняется
  const weapon = { id: "мультимельта", accepts: ["melta"], loadedMag: "old" };
  const noSignal = reload({ weapon, mag: mag("m", "melta", 20, 20), type: "half", signal: null });
  assert.deepEqual(noSignal, { ok: false, code: "NO_SIGNAL" }, "30h: вклад loader — не сигнал ветви «а»");
  assert.equal(weapon.loadedMag, "old", "30h: магазин не меняется");
  // непригодный магазин при sharedCompleted: счётчик уже удалён, магазин не меняется — перезарядку начинают заново
  const w2 = { id: "лазпушка", accepts: ["lasHeavy"], loadedMag: "old" };
  const bad = reload({ weapon: w2, mag: mag("b", "autogun", 5, 30), type: "extended", signal: { kind: "sharedCompleted", item: "лазпушка" } });
  assert.deepEqual(bad, { ok: false, code: "AMMO_TYPE" }, "30h: отказ п. 4 при sharedCompleted");
  assert.equal(w2.loadedMag, "old", "30h: магазин не меняется; счётчик удалён (вывод карточки)");
});

test("OW-COMBAT-AMMO п. 4а: начало — только персонажем; n = 0/null → RangeError (30d, Q-199 B5); JSDoc Q-201 O2", () => {
  assert.throws(() => loaderReload({ action: { contributor: "pc", type: "half" }, item: "лазпушка", counter: null, turn: 1, n: 0 }), RangeError, "30d: n 0 — свободная перезарядка п. 4");
  assert.throws(() => loaderReload({ action: { contributor: "pc", type: "half" }, item: "лазпушка", counter: null, turn: 1, n: null }), RangeError, "30d: n null — '-' не перезаряжает");
  assert.deepEqual(loaderReload({ action: { contributor: "comrade", type: "half" }, item: "лазпушка", counter: null, turn: 1, loader: { inContact: true } }),
    { ok: false, code: "PC_CONTRIBUTION_REQUIRED" }, "30d: товарищ без начатой перезарядки не вкладывает (D-131 «а»)");
  // вклад в другое оружие при активном счётчике — RangeError (вызывающая обязана сбросить)
  assert.throws(() => loaderReload({ action: { contributor: "pc", type: "half" }, item: "автоган", counter: { item: "лазпушка", left: 2, pcTurn: 1 }, turn: 1, n: 1 }), RangeError);
});

// B-064 C-068 (критерии Q-263): верхние аргументы-записи — null/декорированный массив/примитив — RangeError
test("OW-COMBAT-AMMO B-064/C-068: верхние записи — null/массив — RangeError, отсутствие — прежнее поведение", () => {
  const weapon = { class: "basic", rof: { single: true, semi: 3, full: null }, reload: "full", damage: { n: 1, s: 10 }, clip: { value: 10, max: 30 } };
  for (const bad of [null, Object.assign([], { weapon }), "ammo", 7]) {
    assert.throws(() => ammoCost(bad), RangeError, `ammoCost ${String(typeof bad)} — RangeError`);
    assert.throws(() => reloadHalf(bad), RangeError, `reloadHalf ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => reloadHalf({ weapon, reloadAdjust: null }),
    RangeError, "reloadAdjust null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => loaderReload({ action: { contributor: "comrade", type: "half" }, item: "I", counter: { item: "I", left: 2, pcTurn: 1 },
    turn: 1, n: 1, loader: Object.assign([], { inContact: true }) }), RangeError, "loader-массив — RangeError");
  assert.throws(() => loaderReload({ action: { contributor: "comrade", type: "half" }, item: "I", counter: { item: "I", left: 2, pcTurn: 1 },
    turn: 1, n: 1, loader: null }), RangeError, "loader null — RangeError");
  assert.deepEqual(ammoCost({ weapon, mode: "single" }), { ok: true, cost: 1 }, "корректный вход — прежнее поведение");
  assert.equal(reloadHalf({ weapon }).halfActions, 2, "без корректировок — прежнее поведение (full → 2)");
});
