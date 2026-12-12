/**
 * Тест-кейсы карточки OW-COMBAT-TWO-WEAPON (бой двумя руками).
 * Ожидания — дословно из таблицы «Тест-кейсы» карточки (снимок 1ce5b7a). Фикстуры карточки:
 *  - Комиссар (ДБ 35): «Парное оружие (Стрельба)», правша; лазпистолеты P1 (правая), P2 (левая).
 *    Комиссар-40 — то же с ДБ 40 (требование «Стрельбы по-македонски» и «Независимого прицеливания»).
 *  - Ведьма (ББ 46, ДБ 41; «Амбидекстрия», «Парное оружие (Рукопашная и Стрельба)»): нож ведьмы K
 *    (правая), осколковый пистолет S (левая, rof 1/3/5).
 *  - Генерал Скар (ББ 40, ДБ 45; «Офицерское оружие», оба «Парного оружия», без «Амбидекстрии»):
 *    силовой меч M («Сбалансированное») и болт-пистолет B.
 *  - Гвардеец (ББ 40; «Парное оружие (Рукопашная)», «Танец с саблями», правша): две сабли.
 * «Цель» — ХАР + модификатор действия (ACTIONS п. 4.1: стандартная +10, очереди и подавление — там же)
 * + модификаторы этой карточки; сумма с пределом ±60 — OW-CORE-DIFFICULTY (D-016).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  twoWeaponGrant, twoWeaponModifiers, pairTargetCheck, hipShootingShots, pairSuppressingFire, pairSuppression,
} from "../../system/module/data/two-weapon.mjs";
import { attackTestModifiers } from "../../system/module/data/actions.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { pinningTest, suppressionBurstMode } from "../../system/module/data/suppression.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";

/* ───────────── фикстуры ───────────── */

const pistol = (id, rof = { single: 1, semi: 0, full: 0 }) => ({
  id, mode: "ranged", oneHanded: true, weaponClass: "pistol", traits: {}, rof,
});
const P1 = pistol("P1");
const P2 = pistol("P2");
const S1 = pistol("S1", { single: 1, semi: 3, full: 0 }); // осколковый пистолет (короткая очередь)
const S2 = pistol("S2", { single: 1, semi: 0, full: 5 }); // осколковый пистолет (длинная очередь)
const S = pistol("S", { single: 1, semi: 3, full: 5 });
const K = { id: "K", mode: "melee", oneHanded: true, weaponClass: null, traits: {} }; // нож ведьмы
const M = { id: "M", mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced: true } }; // силовой меч
const B = pistol("B");
const sabre = (id, balanced) => ({ id, mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced } });
const lasOne = (id) => ({ id, mode: "ranged", oneHanded: true, weaponClass: "basic", traits: {}, rof: { single: 1, semi: 0, full: 0 } }); // лазган с улучшенным хватом
const lasgun = { id: "LG", mode: "ranged", oneHanded: false, weaponClass: "basic", traits: {} };

const commissar = { dominantHand: "right", talents: { twoWeaponRanged: true } };
const commissarAmbi = { dominantHand: "right", talents: { twoWeaponRanged: true, ambidextrous: true } };
const commissar40 = { dominantHand: "right", talents: { twoWeaponRanged: true } };
const commissar40G = { dominantHand: "right", talents: { twoWeaponRanged: true, gunslinger: true } };
const commissar40GA = { dominantHand: "right", talents: { twoWeaponRanged: true, gunslinger: true, ambidextrous: true } };
const witch = { dominantHand: "right", talents: { ambidextrous: true, twoWeaponMelee: true, twoWeaponRanged: true } };
const witchMeleeOnly = { dominantHand: "right", talents: { twoWeaponMelee: true } };
const scar = { dominantHand: "right", talents: { sidearm: true, twoWeaponMelee: true, twoWeaponRanged: true } };
const guard = { dominantHand: "right", talents: { twoWeaponMelee: true, bladeDancer: true } };
const guardAmbi = { dominantHand: "right", talents: { twoWeaponMelee: true, bladeDancer: true, ambidextrous: true } };
const veteran = { dominantHand: "right", talents: {} };

const CP = { left: P2, right: P1 }; // Комиссар: P2 в левой, P1 в правой
const target = (char, mods) => testTarget(char, mods).target;

/* ───────────── п. 1: право на пару (кейсы 1, 12, 15) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейсы 1, 12, 15: грант пары и отказы", () => {
  const r1 = twoWeaponGrant(commissar, CP);
  assert.deepEqual(r1.grant, { kind: "twoWeapon", modes: ["ranged"], items: ["P2", "P1"], source: "twoWeaponWielder" },
    "1: порядок items — левая, правая");
  assert.equal(r1.reason, null);
  const r12 = twoWeaponGrant(witchMeleeOnly, { left: S, right: K });
  assert.equal(r12.grant, null, "12: смешанная пара требует обоих талантов");
  assert.equal(r12.reason, "NO_TALENT");
  const r15a = twoWeaponGrant(commissar, { left: lasgun, right: P1 });
  assert.equal(r15a.reason, "NOT_ONE_HANDED", "15: лазган не одноручное");
  const r15b = twoWeaponGrant(commissar, { left: null, right: P1 });
  assert.equal(r15b.reason, "NOT_TWO_ITEMS", "15: левая рука пуста");
  const r15c = twoWeaponGrant(commissar, { left: null, right: K });
  assert.equal(r15c.reason, "NOT_TWO_ITEMS", "15: кулак + нож — безоружная рука не предмет (D-079 «в»), рука без предмета — null");
});

test("OW-COMBAT-TWO-WEAPON кейс 15a: unarmed-предмет — полноправное оружие пары (D-127 «м»)", () => {
  const UL = { id: "unarmed:left", mode: "melee", unarmed: true, oneHanded: true, weaponClass: null, traits: { balanced: false } };
  const UR = { id: "unarmed:right", mode: "melee", unarmed: true, oneHanded: true, weaponClass: null, traits: { balanced: false } };
  const fister = { dominantHand: "right", talents: { twoWeaponMelee: true } };
  const rA = twoWeaponGrant(fister, { left: UL, right: UR });
  assert.deepEqual(rA.grant, { kind: "twoWeapon", modes: ["melee"], items: ["unarmed:left", "unarmed:right"], source: "twoWeaponWielder" },
    "15a: две руки unarmed — пара «Парное оружие (Рукопашная)»");
  const rB = twoWeaponGrant(fister, { left: K, right: UR });
  assert.deepEqual(rB.grant, { kind: "twoWeapon", modes: ["melee"], items: ["K", "unarmed:right"], source: "twoWeaponWielder" },
    "15a: нож + рука unarmed — тоже пара (природное оружие/«Кулачный боец», D-079 «в»)");
  const rC = twoWeaponGrant({ dominantHand: "right" }, { left: UL, right: UR });
  assert.deepEqual(rC, { grant: null, reason: "NO_TALENT" }, "15a: без таланта — NO_TALENT");
  const rD = twoWeaponGrant(fister, { left: UL, right: null });
  assert.deepEqual(rD, { grant: null, reason: "NOT_TWO_ITEMS" }, "15a: null (пустая рука) — NOT_TWO_ITEMS (D-127 «м»)");
});

/* ───────────── п. 2: модификаторы руки и пары (кейсы 2–4, 7) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейсы 2–3: пара −20/−40; одиночная −20/0", () => {
  const mP1 = twoWeaponModifiers({ wielder: commissar, hands: CP, item: "P1", pair: true });
  assert.deepEqual(mP1, [{ source: "twoWeapon", value: -20 }], "2: рабочая рука — только штраф пары");
  assert.equal(target(35, [...attackTestModifiers({ id: "standardAttack", mode: "ranged" }).map((m) => m.value), ...mP1.map((m) => m.value)]), 25,
    "2: 35 + 10 − 20 = 25");
  const mP2 = twoWeaponModifiers({ wielder: commissar, hands: CP, item: "P2", pair: true });
  assert.deepEqual(mP2, [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }], "2: нерабочая — −20 −20 = −40 [Ц4]");
  assert.equal(target(35, [10, ...mP2.map((m) => m.value)]), 5, "2: цель 5");
  const sP2 = twoWeaponModifiers({ wielder: commissar, hands: CP, item: "P2", pair: false });
  assert.deepEqual(sP2, [{ source: "offHand", value: -20 }], "3: одиночная нерабочей — −20 [Ц3]");
  assert.equal(target(35, [10, ...sP2.map((m) => m.value)]), 25, "3: цель 25");
  const sP1 = twoWeaponModifiers({ wielder: commissar, hands: CP, item: "P1", pair: false });
  assert.deepEqual(sP1, [], "3: одиночная рабочей — без модификаторов");
  assert.equal(target(35, [10]), 45, "3: цель 45");
});

test("OW-COMBAT-TWO-WEAPON кейс 4: «Амбидекстрия» — −10 каждой, штраф нерабочей снят", () => {
  assert.deepEqual(twoWeaponModifiers({ wielder: commissarAmbi, hands: CP, item: "P1", pair: true }),
    [{ source: "twoWeapon", value: -10 }], "4: [Ц5][Ц14]");
  assert.deepEqual(twoWeaponModifiers({ wielder: commissarAmbi, hands: CP, item: "P2", pair: true }),
    [{ source: "twoWeapon", value: -10 }], "4: offHand нет");
  assert.equal(target(35, [10, -10]), 35, "4: обе цели 35");
});

test("OW-COMBAT-TWO-WEAPON кейс 7: штраф нерабочей руки — по руке, не по порядку атак", () => {
  const first = twoWeaponModifiers({ wielder: commissar, hands: CP, item: "P2", pair: true });
  assert.deepEqual(first, [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }],
    "7: P2 первой (offhand в ACTIONS не задан) — всё равно −40");
  const second = twoWeaponModifiers({ wielder: commissar, hands: CP, item: "P1", pair: true });
  assert.deepEqual(second, [{ source: "twoWeapon", value: -20 }], "7: P1 второй (offhand: true) — −20");
  assert.equal(target(35, [10, ...first.map((m) => m.value)]), 5, "7: P2 → 5");
  assert.equal(target(35, [10, ...second.map((m) => m.value)]), 25, "7: P1 → 25");
});

/* ───────────── п. 2.1: таланты стиля (кейсы 5–6, 8–9, 13–14) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейсы 5–6: «Стрельба по-македонски» снижает только штраф пары", () => {
  const mP1 = twoWeaponModifiers({ wielder: commissar40G, hands: CP, item: "P1", pair: true });
  assert.deepEqual(mP1, [{ source: "twoWeapon", value: -10 }], "5: min(0, −20 + 10) = −10 [Ц16], D-079 «г»");
  assert.equal(target(40, [10, -10]), 40, "5: 40 + 10 − 10 = 40");
  const mP2 = twoWeaponModifiers({ wielder: commissar40G, hands: CP, item: "P2", pair: true });
  assert.deepEqual(mP2, [{ source: "twoWeapon", value: -10 }, { source: "offHand", value: -20 }],
    "5: offHand талантом стиля не снижается (D-079 «г»)");
  assert.equal(target(40, [10, -10, -20]), 20, "5: цель 20");
  const mA = twoWeaponModifiers({ wielder: commissar40GA, hands: CP, item: "P1", pair: true });
  assert.deepEqual(mA, [], "5: талант стиля + «Амбидекстрия» → 0 [Ц15–17]");
  assert.deepEqual(twoWeaponModifiers({ wielder: commissar40GA, hands: CP, item: "P2", pair: true }), [], "5: обе []");
  assert.equal(target(40, [10]), 50, "5: обе цели 50");
  const solo = twoWeaponModifiers({ wielder: commissar40G, hands: CP, item: "P2", pair: false });
  assert.deepEqual(solo, [{ source: "offHand", value: -20 }], "6: талант стиля одиночную атаку не меняет");
  assert.equal(target(40, [10, -20]), 30, "6: 40 + 10 − 20 = 30");
});

test("OW-COMBAT-TWO-WEAPON кейсы 8–9: «Офицерское оружие» — меч и пистолет в любом распределении рук", () => {
  const handsMR = { left: B, right: M }; // M в рабочей (правой), B в нерабочей
  const m8 = twoWeaponModifiers({ wielder: scar, hands: handsMR, item: "M", pair: true });
  assert.deepEqual(m8, [{ source: "twoWeapon", value: -10 }], "8: [Ц17], D-079 «г»");
  assert.equal(target(40, [10, -10]), 40, "8: 40 + 10 − 10 = 40");
  const b8 = twoWeaponModifiers({ wielder: scar, hands: handsMR, item: "B", pair: true });
  assert.deepEqual(b8, [{ source: "twoWeapon", value: -10 }, { source: "offHand", value: -20 }]);
  assert.equal(target(45, [10, -10, -20]), 25, "8: 45 + 10 − 30 = 25");
  const handsRM = { left: M, right: B }; // B в рабочей, M в нерабочей
  const b9 = twoWeaponModifiers({ wielder: scar, hands: handsRM, item: "B", pair: true });
  assert.deepEqual(b9, [{ source: "twoWeapon", value: -10 }]);
  assert.equal(target(45, [10, -10]), 45, "9: 45 + 10 − 10 = 45");
  const m9 = twoWeaponModifiers({ wielder: scar, hands: handsRM, item: "M", pair: true });
  assert.deepEqual(m9, [{ source: "twoWeapon", value: -10 }, { source: "offHand", value: -20 }]);
  assert.equal(target(40, [10, -10, -20]), 20, "9: 40 + 10 − 30 = 20");
});

test("OW-COMBAT-TWO-WEAPON кейсы 13–14: «Танец с саблями» — обе сабли «Сбалансированные»", () => {
  const handsBal = { left: sabre("SB2", true), right: sabre("SB1", true) };
  const main = twoWeaponModifiers({ wielder: guard, hands: handsBal, item: "SB1", pair: true });
  assert.deepEqual(main, [{ source: "twoWeapon", value: -10 }], "13: [Ц15]");
  assert.equal(target(40, [10, -10]), 40, "13: рабочая 40 + 10 − 10 = 40");
  const off = twoWeaponModifiers({ wielder: guard, hands: handsBal, item: "SB2", pair: true });
  assert.deepEqual(off, [{ source: "twoWeapon", value: -10 }, { source: "offHand", value: -20 }]);
  assert.equal(target(40, [10, -10, -20]), 20, "13: нерабочая 20");
  const handsPlain = { left: sabre("SB2", false), right: sabre("SB1", false) };
  const mainPlain = twoWeaponModifiers({ wielder: guard, hands: handsPlain, item: "SB1", pair: true });
  assert.deepEqual(mainPlain, [{ source: "twoWeapon", value: -20 }], "13: без «Сбалансированного» снижения нет");
  assert.equal(target(40, [10, -20]), 30, "13: 30");
  const offPlain = twoWeaponModifiers({ wielder: guard, hands: handsPlain, item: "SB2", pair: true });
  assert.deepEqual(offPlain, [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }]);
  assert.equal(target(40, [10, -20, -20]), 10, "13: 10");
  assert.deepEqual(twoWeaponModifiers({ wielder: guardAmbi, hands: handsBal, item: "SB1", pair: true }), [],
    "14: «Танец с саблями» + «Амбидекстрия» → min(0, −10 + 10) = 0 [Ц15]");
  assert.deepEqual(twoWeaponModifiers({ wielder: guardAmbi, hands: handsBal, item: "SB2", pair: true }), []);
  assert.equal(target(40, [10]), 50, "14: обе 50");
});

/* ───────────── п. 3: цели пары (кейсы 10–11, 16, 27, 27a) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейсы 10–11: смешанная пара Ведьмы — пистолет только по вовлечённой цели", () => {
  const g = twoWeaponGrant(witch, { left: S, right: K });
  assert.deepEqual({ ...g.grant, modes: [...g.grant.modes].sort() },
    { kind: "twoWeapon", modes: ["melee", "ranged"], items: ["S", "K"], source: "twoWeaponWielder" },
    "11: грант смешанной пары, modes — множество режимов");
  const c = pairTargetCheck({
    wielder: witch, hands: { left: S, right: K },
    first: { mode: "melee", item: "K", target: "E1", engagedWithTarget: true },
    second: { mode: "ranged", item: "S", target: "E2", engagedWithTarget: true },
    attackerEngaged: true,
  });
  assert.deepEqual(c, { result: "ok" }, "11: цели ok — «против любой цели в ближнем бою» [Ц7], пистолет по вовлечённой [Ц10]");
  const bad = pairTargetCheck({
    wielder: witch, hands: { left: S, right: K },
    first: { mode: "melee", item: "K", target: "E1", engagedWithTarget: true },
    second: { mode: "ranged", item: "S", target: "E3", engagedWithTarget: false },
    attackerEngaged: true,
  });
  assert.deepEqual(bad, { result: "TWO_WEAPON_TARGET" }, "10: пистолет смешанной пары — только по вовлечённой");
});

test("OW-COMBAT-TWO-WEAPON кейс 16: две дистанционные по разным целям — не дальше 10 м", () => {
  const first = { mode: "ranged", item: "P1", target: "E1", engagedWithTarget: false };
  const second = { mode: "ranged", item: "P2", target: "E2", engagedWithTarget: false };
  assert.deepEqual(pairTargetCheck({ wielder: commissar40, first, second, attackerEngaged: false, distanceBetweenTargets: 12 }),
    { result: "TWO_WEAPON_TARGET" }, "16: 12 м [Ц11]");
  assert.deepEqual(pairTargetCheck({ wielder: commissar40, first, second, attackerEngaged: false, distanceBetweenTargets: 10 }),
    { result: "ok" }, "16: ровно 10 м");
  assert.deepEqual(pairTargetCheck({
    wielder: { ...commissar40, talents: { twoWeaponRanged: true, independentTargeting: true } },
    first, second, attackerEngaged: false, distanceBetweenTargets: 12,
  }), { result: "ok" }, "16: «Независимое прицеливание» — без предела [Ц18]");
});

test("OW-COMBAT-TWO-WEAPON кейс 27: допустимость дистанционной атаки вовлечённого персонажа", () => {
  const hands = { left: lasOne("L"), right: M };
  const g = twoWeaponGrant(scar, hands);
  assert.deepEqual(g.grant.modes.slice().sort(), ["melee", "ranged"], "27: грант п. 1 выдаётся — одноручное основное оружие допускается [Ц2]");
  const r = pairTargetCheck({
    wielder: scar, hands: { left: lasOne("L"), right: M },
    first: { mode: "melee", item: "M", target: "E1", engagedWithTarget: true },
    second: { mode: "ranged", item: "L", target: "E1", engagedWithTarget: true },
    attackerEngaged: true,
  });
  assert.deepEqual(r, { result: "ENGAGED_RANGED" }, "27: стрелять из основного оружия в ближнем бою нельзя");
  const ok = pairTargetCheck({
    wielder: commissar40, hands: { left: lasOne("L1"), right: lasOne("L2") },
    first: { mode: "ranged", item: "L1", target: "E1", engagedWithTarget: false },
    second: { mode: "ranged", item: "L2", target: "E1", engagedWithTarget: false },
    attackerEngaged: false,
  });
  assert.deepEqual(ok, { result: "ok" }, "27: две одноручные единицы основного оружия вне ближнего боя");
  const pistolOk = pairTargetCheck({
    wielder: witch, hands: { left: S, right: K },
    first: { mode: "melee", item: "K", target: "E1", engagedWithTarget: true },
    second: { mode: "ranged", item: "S", target: "E1", engagedWithTarget: true },
    attackerEngaged: true,
  });
  assert.deepEqual(pistolOk, { result: "ok" }, "27: пистолет вовлечённого — допустимо [Ц10]");
  const blocked = pairTargetCheck({
    wielder: commissar40, hands: { left: lasOne("L1"), right: lasOne("L2") },
    first: { mode: "ranged", item: "L1", target: "E1", engagedWithTarget: true },
    second: { mode: "ranged", item: "L2", target: "E1", engagedWithTarget: true },
    attackerEngaged: true,
  });
  assert.deepEqual(blocked, { result: "ENGAGED_RANGED" }, "27: одна цель не отменяет проверку допустимости (ревью 2)");
});

test("OW-COMBAT-TWO-WEAPON кейс 27a: engagedWithTarget — вовлечённость именно с персонажем", () => {
  const r = pairTargetCheck({
    wielder: witch, hands: { left: S, right: K },
    first: { mode: "melee", item: "K", target: "E1", engagedWithTarget: true },
    second: { mode: "ranged", item: "S", target: "E2", engagedWithTarget: false },
    attackerEngaged: true,
  });
  assert.deepEqual(r, { result: "TWO_WEAPON_TARGET" },
    "27a: E2 вовлечён только с другим бойцом (targetEngaged — true, engagedWithTarget — false) [Ц10]");
});

/* ───────────── п. 4.1: огонь на подавление (кейсы 17–19) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейс 17: подавление из двух осколковых пистолетов", () => {
  assert.deepEqual(pairSuppressingFire(witch, { left: S1, right: S2 }), { pair: true },
    "17: оба ствола имеют очереди, грант ['ranged']");
  const mS1 = twoWeaponModifiers({ wielder: witch, hands: { left: S1, right: S2 }, item: "S1", pair: true });
  const mS2 = twoWeaponModifiers({ wielder: witch, hands: { left: S1, right: S2 }, item: "S2", pair: true });
  const supp = attackTestModifiers({ id: "suppressingFire", mode: "ranged" }).map((m) => m.value);
  assert.deepEqual(supp, [-20], "17: −20 огня на подавление [Ц27]");
  assert.equal(target(41, [...supp, ...mS1.map((m) => m.value)]), 11, "17: S1: 41 − 20 − 10 = 11");
  assert.equal(target(41, [...supp, ...mS2.map((m) => m.value)]), 11, "17: S2: 41 − 20 − 10 = 11");
  const mode = suppressionBurstMode([
    { burstMode: "semiAuto", events: [] },
    { burstMode: "fullAuto", events: [] },
  ]);
  assert.deepEqual(mode, { tests: true, burstMode: "fullAuto" }, "17: режимы по отдельности [Ц9], D-076 «в»");
  const pin = pinningTest({ source: "suppressingFire", burstMode: mode.burstMode, wp: 30, rolls: [35], round: 1, shooterId: "W" });
  assert.equal(pin.target, 10, "17: тест подавления один на персонажа в области, сложный (−20)");
});

test("OW-COMBAT-TWO-WEAPON кейс 18: без «Амбидекстрии» — предел ±60 (D-016)", () => {
  const noAmbi = { dominantHand: "right", talents: { twoWeaponRanged: true } };
  const hands = { left: S2, right: S1 }; // S1 справа (рабочая)
  const mS1 = twoWeaponModifiers({ wielder: noAmbi, hands, item: "S1", pair: true });
  assert.deepEqual(mS1, [{ source: "twoWeapon", value: -20 }]);
  assert.equal(target(41, [-20, ...mS1.map((m) => m.value)]), 1, "18: S1: −20 −20 = −40 → 1");
  const mS2 = twoWeaponModifiers({ wielder: noAmbi, hands, item: "S2", pair: true });
  assert.deepEqual(mS2, [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }]);
  assert.equal(target(41, [-20, ...mS2.map((m) => m.value)]), -19,
    "18: S2: −20 −20 −20 = −60 (предел ±60 не превышен) → −19");
  assert.equal(resolveRolledTest(1, -19).success, true, "18: исход по OW-CORE-AUTO-SUCCESS-FAILURE (01 — успех)");
  assert.equal(resolveRolledTest(100, -19).success, false, "18: 100 — провал");
});

test("OW-COMBAT-TWO-WEAPON кейс 19: ствол без очередей — подавление одним оружием", () => {
  assert.deepEqual(pairSuppressingFire(commissar, CP), { pair: false },
    "19: P1 без rof.semi/rof.full — пары нет, по обычным правилам [Ц26]");
});

/* ───────────── п. 4.2: контроль сектора (кейсы 20, 28, 29) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейс 20: пара при срабатывании контроля сектора", () => {
  const hands = { left: S2, right: S1 };
  const mS1 = twoWeaponModifiers({ wielder: witch, hands, item: "S1", pair: true });
  const mS2 = twoWeaponModifiers({ wielder: witch, hands, item: "S2", pair: true });
  assert.equal(target(41, [10, ...mS1.map((m) => m.value)]), 41, "20: S1: 41 + 10 − 10 = 41");
  assert.equal(target(41, [10, ...mS2.map((m) => m.value)]), 41, "20: S2: 41 + 10 − 10 = 41");
  assert.deepEqual(pairSuppression([{ kind: "single", jammed: false }, { kind: "single", jammed: false }]),
    { tests: true }, "20: хотя бы один выстрел без осечки → тест подавления пойманным — один на срабатывание");
  const pin = pinningTest({ source: "overwatch", wp: 30, rolls: [35], round: 1, shooterId: "W" });
  assert.equal(pin.target, 30, "20: сложность +0 (SUPPRESSION п. 3.6) [Ц28]");
});

test("OW-COMBAT-TWO-WEAPON кейс 28: осечки пары и тест подавления", () => {
  const jamCtx = (weaponId, roll) => ({
    shooterId: "W", grants: {}, traitChanges: [], settings: { poweredMeleeFailure: false },
    kind: "single", roll, testSuccess: true,
    weapon: { id: weaponId, damage: { dice: { count: 1, sides: 10 }, flat: 0, type: "explosive" } },
  });
  assert.equal(resolveJam(jamCtx("S1", 99)).jammed, true, "28: 99 — осечка одиночного выстрела (96–100), JAMS");
  assert.equal(resolveJam(jamCtx("S2", 30)).jammed, false, "28: 30 — выстрел без осечки");
  assert.deepEqual(pairSuppression([{ kind: "single", jammed: true }, { kind: "single", jammed: true }]),
    { tests: false }, "28: обе осечки — теста подавления нет");
  assert.deepEqual(pairSuppression([{ kind: "single", jammed: true }, { kind: "single", jammed: false }]),
    { tests: true }, "28: S1 осечка, S2 без осечки → один тест (+0) каждому пойманному");
  assert.deepEqual(pairSuppression([{ kind: "single", jammed: true }, { kind: "melee" }]),
    { tests: false }, "28: осечка у единственного выстрела смешанной пары; атака ножом теста не даёт");
});

test("OW-COMBAT-TWO-WEAPON кейс 29: вторая атака при срабатывании — свой режим и своё оружие", () => {
  const hands = { left: S, right: K }; // K в правой (ведущая)
  const overwatch = attackTestModifiers({ id: "overwatch", overwatchAction: "semiAuto", mode: "ranged" }).map((m) => m.value);
  const mS = twoWeaponModifiers({ wielder: witch, hands, item: "S", pair: true });
  assert.deepEqual(overwatch, [0], "29: выбранное действие первого оружия — semiAuto (ACTIONS п. 5)");
  assert.equal(target(41, [...overwatch, ...mS.map((m) => m.value)]), 31, "29: S: 41 + 0 − 10 = 31");
  const mK = twoWeaponModifiers({ wielder: witch, hands, item: "K", pair: true });
  assert.equal(target(46, [10, ...mK.map((m) => m.value)]), 46, "29: вторая атака standardAttack K: 46 + 10 − 10 = 46");
  const trigger = pairTargetCheck({
    wielder: witch, hands: { left: S, right: K },
    first: { mode: "ranged", item: "S", target: "E1", engagedWithTarget: true },
    second: { mode: "melee", item: "K", target: "E1", engagedWithTarget: true },
    attackerEngaged: true,
  });
  assert.deepEqual(trigger, { result: "ok" }, "29: при срабатывании E1 вовлечён с ней [Ц9]");
  const handsB = { left: S2, right: S1 };
  assert.equal(twoWeaponGrant(witch, handsB).grant.modes.length, 1, "29b: грант ['ranged']");
  const mFull = twoWeaponModifiers({ wielder: witch, hands: handsB, item: "S1", pair: true });
  assert.equal(target(41, [-10, ...mFull.map((m) => m.value)]), 21, "29b: S1 fullAuto: 41 − 10 − 10 = 21");
  const mStd = twoWeaponModifiers({ wielder: witch, hands: handsB, item: "S2", pair: true });
  assert.equal(target(41, [10, ...mStd.map((m) => m.value)]), 41, "29b: S2 standardAttack: 41 + 10 − 10 = 41 (очередь у S2 не требуется)");
});

/* ───────────── п. 6: стыки (кейсы 21–23, 25) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейс 21: прицел получает обе атаки пары (D-079 «е»)", () => {
  const mP1 = twoWeaponModifiers({ wielder: commissarAmbi, hands: CP, item: "P1", pair: true });
  const mP2 = twoWeaponModifiers({ wielder: commissarAmbi, hands: CP, item: "P2", pair: true });
  assert.equal(target(35, [10, 10, ...mP1.map((m) => m.value)]), 45, "21: P1: 35 + 10 + 10 − 10 = 45");
  assert.equal(target(35, [10, 10, ...mP2.map((m) => m.value)]), 45, "21: P2: 45 [Ц29]");
});

test("OW-COMBAT-TWO-WEAPON кейсы 22–23, 25: «Контратака», «Вихрь смерти», парирование", () => {
  const knife = { id: "KN", mode: "melee", oneHanded: true, weaponClass: null, traits: {} };
  const sword = { id: "SW", mode: "melee", oneHanded: true, weaponClass: null, traits: {} };
  const hands = { left: knife, right: sword };
  const off = twoWeaponModifiers({ wielder: veteran, hands, item: "KN", pair: false });
  assert.deepEqual(off, [{ source: "offHand", value: -20 }], "22: «Контратака» — модификатор руки как у одиночной (D-079 «б») [Ц20]");
  assert.equal(target(42, [-20, ...off.map((m) => m.value)]), 2, "22: 42 − 20 «Контратаки» − 20 offHand = 2");
  const ambi = { dominantHand: "right", talents: { ambidextrous: true } };
  assert.deepEqual(twoWeaponModifiers({ wielder: ambi, hands, item: "KN", pair: false }), [], "22: с «Амбидекстрией» → 22");
  assert.equal(target(42, [-20]), 22, "22: 42 − 20 = 22; второй атаки нет");
  const whirl = twoWeaponModifiers({ wielder: veteran, hands, item: "KN", pair: false });
  assert.equal(target(42, [10, ...whirl.map((m) => m.value)]), 32, "23: «Вихрь смерти» нерабочей: 42 + 10 − 20 = 32 [Ц3][Ц21]");
  assert.deepEqual(twoWeaponModifiers({ wielder: veteran, hands, item: "SW", pair: false }), [],
    "25: парирование оружием — не атака, модификаторов п. 2 не получает [Ц6] (модификатор руки есть только у атак)");
});

/* ───────────── п. 5: «Стрельба от бедра» (кейс 24) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейс 24: два одиночных выстрела только из двух дистанционных", () => {
  const witchHip = { dominantHand: "right", talents: { ambidextrous: true, twoWeaponRanged: true, hipShooting: true } };
  assert.equal(hipShootingShots(witchHip, { left: S1, right: S2 }), 2, "24: грант ['ranged'] → 2 [Ц19]");
  const mS1 = twoWeaponModifiers({ wielder: witchHip, hands: { left: S1, right: S2 }, item: "S1", pair: true });
  assert.deepEqual(mS1, [{ source: "twoWeapon", value: -10 }], "24: оба выстрела — атаки пары [Ц12]");
  assert.equal(hipShootingShots(witchHip, { left: S, right: K }), 1, "24: смешанная пара → 1");
  assert.throws(() => hipShootingShots(witch, { left: S1, right: S2 }), RangeError, "без «Стрельбы от бедра» — RangeError");
});

/* ───────────── ошибки данных (кейс 26) ───────────── */

test("OW-COMBAT-TWO-WEAPON кейс 26: ошибки данных — RangeError", () => {
  assert.throws(() => twoWeaponModifiers({ wielder: commissar, hands: CP, item: "X", pair: false }), RangeError,
    "предмет атаки не в руках");
  assert.throws(() => twoWeaponModifiers({ wielder: { talents: { twoWeaponRanged: true } }, hands: CP, item: "P1", pair: false }),
    RangeError, "нет dominantHand без «Амбидекстрии», когда нужна рука");
  assert.throws(() => twoWeaponModifiers({ wielder: witchMeleeOnly, hands: CP, item: "P1", pair: true }), RangeError,
    "pair: true без гранта п. 1");
  assert.throws(() => pairTargetCheck({
    wielder: commissar40,
    first: { mode: "ranged", item: "P1", target: "E1", engagedWithTarget: false },
    second: { mode: "ranged", item: "P2", target: "E2", engagedWithTarget: false },
    attackerEngaged: false,
  }), RangeError, "нет distanceBetweenTargets у двух дистанционных атак по разным целям");
});

// B-064 C-068 (критерии Q-263): верхние записи и стороны атаки — null/декорированный массив — RangeError
test("OW-COMBAT-TWO-WEAPON B-064/C-068: wielder-массив, attack-сторона-массив, ctx null — RangeError", () => {
  const w = { dominantHand: "right", talents: { twoWeaponMelee: true } };
  const hands = { left: { id: "L", mode: "melee", oneHanded: true }, right: { id: "R", mode: "melee", oneHanded: true } };
  assert.throws(() => twoWeaponGrant(Object.assign([], w), hands), RangeError, "wielder-массив — RangeError (Q-263)");
  assert.throws(() => twoWeaponGrant(null, hands), RangeError, "wielder null — RangeError");
  assert.throws(() => pairTargetCheck({ wielder: w, first: Object.assign([], { mode: "melee", item: "L", target: "T", engagedWithTarget: true }),
    second: { mode: "melee", item: "R", target: "T", engagedWithTarget: true }, attackerEngaged: false }),
    RangeError, "attack-сторона-массив — RangeError");
  assert.throws(() => twoWeaponModifiers(null), RangeError, "twoWeaponModifiers(null) — RangeError");
  assert.throws(() => pairTargetCheck(null), RangeError, "pairTargetCheck(null) — RangeError");
  assert.throws(() => pairSuppression(null), RangeError, "pairSuppression(null) — RangeError");
  assert.deepEqual(twoWeaponGrant(w, hands).grant.items, ["L", "R"], "корректный вход — прежний путь");
});
