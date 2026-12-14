/**
 * Тест-кейсы карточки OW-COMBAT-PENETRATION. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { hitPenetration, meltaMasteryBonus, hammerBlowBonus } from "../../system/module/data/penetration.mjs";
import { dealtDamage } from "../../system/module/data/damage.mjs";

const T0 = { halvePen: false, zoneViscous: false };
const pen = (profile, o = {}) => hitPenetration({ profile, dos: null, target: T0, ...o });
const ca = (r) => [r.cover, r.armour];
const dagger = { table: 2 };
const razor = { razorSharp: true };

test("OW-COMBAT-PENETRATION: кейсы 1–7, 19–23, 31–34 (профиль, floors, adds, бонусы)", () => {
  assert.deepEqual(ca(pen({ table: 0 })), [0, 0], "1");
  assert.deepEqual(ca(pen({ table: 0, adds: [2] })), [2, 2], "2");
  assert.deepEqual(ca(pen({ table: 0, adds: [3] })), [3, 3], "3");
  assert.deepEqual(ca(pen({ table: 0, floors: [4] })), [4, 4], "4");
  assert.deepEqual(ca(pen({ table: 6, floors: [4] })), [6, 6], "5");
  assert.deepEqual(ca(pen({ table: 0, floors: [4], adds: [2] })), [6, 6], "6");
  const r7 = pen({ table: 2, adds: [-4] }, { bonuses: [3] });
  assert.deepEqual([r7.profile, r7.cover, r7.armour], [0, 3, 3], "7");
  assert.equal(pen({ table: 6, adds: [2] }).armour, 8, "19");
  assert.equal(pen({ table: 6, adds: [2, 2] }).armour, 10, "19: + «Мастер плазменного оружия»");
  assert.equal(pen({ table: 6, adds: [2, 4] }).armour, 12, "20");
  assert.equal(pen({ table: 2, adds: [3] }).armour, 5, "21");
  assert.equal(pen({ table: 0, adds: [2] }).armour, 2, "21а");
  assert.equal(pen({ table: 0, adds: [2] }, { bonuses: [hammerBlowBonus(5)] }).armour, 5, "22: БС 5");
  assert.equal(pen({ table: 0, adds: [2] }, { bonuses: [hammerBlowBonus(4)] }).armour, 4, "22: БС 4");
  assert.equal(pen({ table: 0 }, { dos: 4, bonuses: [4] }).armour, 4, "23");
  assert.deepEqual(ca(pen({ table: 0 })), [0, 0], "31: перегрев");
  assert.equal(pen({ table: 0, adds: [2] }).armour, 2, "32");
  assert.equal(pen({ table: 6, floors: [20] }).armour, 20, "33");
  assert.equal(pen({ table: 0 }, { bonuses: [2] }).armour, 2, "34");
});

test("OW-COMBAT-PENETRATION: кейсы 8–18, 42, 45 («Лэнс», «Мельта», «Бритвенной остроты»)", () => {
  const lance = { lance: true };
  const r8 = pen({ table: 5 }, { traits: lance, dos: 3 });
  assert.deepEqual([r8.afterLance, r8.cover, r8.armour], [20, 20, 20], "8");
  assert.equal(pen({ table: 5 }, { traits: lance, dos: 1 }).armour, 10, "9");
  assert.equal(pen({ table: 5 }, { traits: lance, dos: null }).armour, 5, "10");
  const melta = { melta: true };
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: true }).armour, 24, "11: короткая");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: false }).armour, 12, "11: не короткая");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: true, bonuses: [4] }).armour, 28, "12");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: true, dos: 5, bonuses: [meltaMasteryBonus(5)] }).armour, 28, "13");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: true, dos: 2, bonuses: [meltaMasteryBonus(2)] }).armour, 24, "13");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: false, dos: 3, bonuses: [meltaMasteryBonus(3)] }).armour, 14, "13");
  assert.equal(pen({ table: 8 }, { traits: melta, shortRange: true }).armour, 16, "14");
  assert.equal(pen(dagger, { traits: razor, dos: 3 }).armour, 4, "15: dos 3");
  assert.equal(pen(dagger, { traits: razor, dos: 2 }).armour, 2, "15: dos 2");
  assert.deepEqual(ca(pen(dagger, { traits: razor, dos: 3, target: { halvePen: false, zoneViscous: true } })), [4, 2], "16");
  assert.deepEqual(ca(pen({ table: 5 }, { traits: { melta: true, razorSharp: true }, shortRange: true, dos: 3 })), [20, 20], "17");
  const r18 = pen({ table: 5 }, { traits: { lance: true, melta: true }, shortRange: true, dos: 3 });
  assert.deepEqual([r18.afterLance, r18.armour], [20, 40], "18");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: true }).armour, 24, "42: 9 м");
  assert.equal(pen({ table: 12 }, { traits: melta, shortRange: false }).armour, 12, "42: 10 м");
  const r45 = pen({ table: 5 }, { traits: { melta: true, razorSharp: true }, shortRange: true, dos: 3, target: { halvePen: true, zoneViscous: true } });
  assert.deepEqual(ca(r45), [20, 5], "45");
});

test("OW-COMBAT-PENETRATION: кейсы 24–30, 46, 48, 51–51c (эскалация, диверсант, «Вязкая»)", () => {
  assert.deepEqual([1, 2].map((hitIndex) => pen(dagger, { traits: razor, dos: 3, hitIndex }).armour), [4, 4], "24");
  const esc = { perHit: 1, max: 5 };
  assert.deepEqual([1, 2, 6, 7].map((hitIndex) => pen({ table: 0, adds: [3] }, { escalation: esc, hitIndex }).armour), [3, 4, 8, 8], "25");
  const halve = { halvePen: true, zoneViscous: false };
  assert.deepEqual(ca(pen({ table: 12 }, { traits: { melta: true }, shortRange: true, target: halve })), [24, 12], "26");
  assert.deepEqual(ca(pen({ table: 7 }, { target: halve })), [7, 4], "27");
  assert.deepEqual(ca(pen({ table: 0 }, { target: halve })), [0, 0], "28");
  assert.deepEqual(ca(pen(dagger, { traits: razor, dos: 3, target: halve })), [4, 2], "29");
  assert.deepEqual(ca(pen(dagger, { traits: razor, dos: 3, target: { halvePen: true, zoneViscous: true } })), [4, 1], "30");
  assert.deepEqual([1, 2, 6, 7].map((hitIndex) => pen(dagger, { traits: razor, dos: 3, escalation: esc, hitIndex }).armour), [4, 5, 9, 9], "46");
  const r48 = pen({ table: 5 }, { traits: { lance: true, razorSharp: true }, dos: 3, bonuses: [1], target: { halvePen: true, zoneViscous: true } });
  assert.deepEqual([r48.afterLance, r48.cover, r48.armour], [20, 41, 11], "48");
  const v = { halvePen: false, zoneViscous: true };
  const r51 = pen(dagger, { traits: razor, dos: 3, target: v });
  assert.deepEqual([r51.armour, r51.armourNoViscous, r51.cover], [2, 4, 4], "51");
  const r51a = pen(dagger, { traits: razor, dos: 3, target: { halvePen: true, zoneViscous: true } });
  assert.deepEqual([r51a.armour, r51a.armourNoViscous, r51a.cover], [1, 2, 4], "51a");
  const r51b = pen(dagger, { traits: razor, dos: 3 });
  assert.equal(r51b.armour, r51b.armourNoViscous, "51b");
  assert.equal(r51b.armour, 4);
  const r51c = hitPenetration({ profile: dagger, traits: razor, dos: 3, route: "coverOnly" });
  assert.deepEqual([r51c.cover, r51c.armour, r51c.armourNoViscous, r51c.factorArmour], [4, null, null, null], "51c");
});

test("OW-COMBAT-PENETRATION: кейсы 35, 36, 38, 39, 43, 44, 49, 50–50e, 52a (вспомогательные функции, нумерация попаданий)", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6, 7].map(meltaMasteryBonus), [0, 0, 2, 2, 4, 4, 6], "35");
  assert.deepEqual([0, 1, 4, 5].map(hammerBlowBonus), [0, 1, 2, 3], "36");
  assert.equal(pen({ table: 3 }, { bonuses: [1] }).armour, 4, "38");
  assert.equal(pen({ table: 3 }, { traits: { lance: true }, dos: 3, bonuses: [1] }).armour, 13, "38: + очко судьбы");
  assert.deepEqual([1, 2, 3].map(() => pen({ table: 7 }).armour), [7, 7, 7], "39: hitIndex не нужен");
  assert.deepEqual([pen({ table: 3 }, { bonuses: [1] }).armour, pen({ table: 3 }).armour], [4, 3], "43 / 52a");
  assert.deepEqual([pen({ table: 6 }).armour, pen({ table: 6 }).armour], [6, 6], "44");
  const l = { lance: true };
  assert.deepEqual([pen({ table: 3 }, { traits: l, dos: 3, bonuses: [1] }).armour, pen({ table: 3 }, { traits: l, dos: 3 }).armour], [13, 12], "49");
  const esc = { perHit: 1, max: 5 };
  assert.equal(pen({ table: 2 }, { escalation: esc, hitIndex: 2 }).armour, 3, "50: номер 2, не 1");
  const r50a = hitPenetration({ profile: { table: 2 }, dos: null, escalation: esc, hitIndex: 1, route: "coverOnly" });
  assert.deepEqual([r50a.cover, r50a.armour], [2, null], "50a");
  assert.equal(pen({ table: 2 }, { escalation: esc, hitIndex: 1 }).armour, 2, "50b / 50d");
  assert.deepEqual([1, 2].map((hitIndex) => pen({ table: 2 }, { escalation: esc, hitIndex }).armour), [2, 3], "50c");
  assert.deepEqual([2, 3].map((hitIndex) => pen({ table: 2 }, { escalation: esc, hitIndex }).armour), [3, 4], "50e");
});

test("OW-COMBAT-PENETRATION: сквозные кейсы 40, 41, 47 (укрытие и ОБ раздельно)", () => {
  // укрытие: max(0, ОБ укрытия − cover) вычитается из raw, затем ОБ зоны − armour и БВ (ARMOUR п. 6 упрощённо)
  const through = (raw, coverAP, r) => raw - Math.max(0, coverAP - r.cover);
  const r40 = pen(dagger, { traits: razor, dos: 3, target: { halvePen: false, zoneViscous: true } });
  const p40 = through(15, 8, r40);
  assert.deepEqual([r40.cover, r40.armour, p40, dealtDamage({ raw: p40, armour: 5, pen: r40.armour, tb: 3 }).dealt], [4, 2, 11, 5], "40");
  const r41 = pen({ table: 7 }, { target: { halvePen: true, zoneViscous: false } });
  const p41 = through(15, 8, r41);
  assert.deepEqual([r41.cover, r41.armour, p41, dealtDamage({ raw: p41, armour: 5, pen: r41.armour, tb: 3 }).dealt], [7, 4, 14, 10], "41");
  const r47 = hitPenetration({ profile: dagger, traits: razor, dos: 3, route: "coverOnly" });
  assert.deepEqual([r47.cover, r47.armour, 8 - r47.cover], [4, null, 4], "47: coverAP 4");
});

test("OW-COMBAT-PENETRATION: кейсы 37, 47a, 52 (ошибки данных)", () => {
  const bad = [
    { profile: { table: -1 } }, { profile: { table: 1.5 } }, { profile: { table: 0, adds: [0.5] } },
    { profile: { table: 0, floors: [-1] } }, { profile: { table: 0 }, bonuses: [-1] }, { profile: { table: 0 }, dos: 0 },
    { profile: { table: 0 }, dos: 1.5 }, { profile: { table: 0 }, hitIndex: 0 },
    { profile: { table: 0 }, escalation: { perHit: -1, max: 5 }, hitIndex: 1 },
  ];
  for (const b of bad) assert.throws(() => hitPenetration({ dos: null, target: T0, ...b }), RangeError, JSON.stringify(b));
  assert.throws(() => hitPenetration({ profile: dagger, traits: razor, dos: 3, route: "coverOnly", target: T0 }), RangeError, "47a");
  assert.throws(() => pen({ table: 2 }, { escalation: { perHit: 1, max: 5 } }), RangeError, "52");
  assert.throws(() => hitPenetration({ profile: { table: 0 }, dos: null }), RangeError, "normal без target");
  assert.throws(() => pen({ table: 0 }, { route: "zone" }), RangeError);
  assert.throws(() => pen({ table: 0 }, { traits: { lance: 1 } }), RangeError);
  assert.throws(() => meltaMasteryBonus(0), RangeError);
  assert.throws(() => hammerBlowBonus(-1), RangeError);
});

// B-064 C-069 (критерии Q-263): верхняя запись и поля — null/чужие формы — RangeError;
// dos: null — «теста нет» (JSDoc number|null) — прежнее поведение
test("OW-COMBAT-PENETRATION B-064/C-069: p/traits — записи; floors/adds/bonuses — массивы; escalation/target — записи — null и чужие формы — RangeError", () => {
  const profile = { table: 4 };
  for (const bad of [null, Object.assign([], { profile }), "p", 7]) {
    assert.throws(() => hitPenetration(bad), RangeError, `hitPenetration ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => hitPenetration({ profile: null }), RangeError, "profile null — RangeError");
  assert.throws(() => hitPenetration({ profile: Object.assign([], { table: 4 }) }), RangeError, "profile-массив — RangeError");
  assert.throws(() => hitPenetration({ profile, traits: null }), RangeError, "traits null — RangeError (мутация «вернуть {}» падает)");
  assert.throws(() => hitPenetration({ profile: { table: 4, floors: null }, dos: 2, route: "coverOnly" }), (e) => e instanceof RangeError && e.message.includes("profile.floors должен быть массивом"), "profile.floors null — RangeError формы (мутация «вернуть []» даёт другой отказ — падает)");
  assert.throws(() => hitPenetration({ profile: { table: 4, adds: null }, dos: 2, route: "coverOnly" }), RangeError, "profile.adds null — RangeError");
  assert.throws(() => hitPenetration({ profile, bonuses: null }), RangeError, "bonuses null — RangeError");
  assert.throws(() => hitPenetration({ profile, dos: null, escalation: Object.assign([], { perHit: 1, max: 2 }), hitIndex: 1 }), RangeError, "escalation-массив — RangeError");
  assert.throws(() => hitPenetration({ profile, dos: 2, target: Object.assign([], { halvePen: false, zoneViscous: false }) }), RangeError, "target-массив — RangeError");
  const r = hitPenetration({ profile, dos: null, route: "coverOnly" });
  assert.equal(r.armour, null, "dos: null — «теста нет» — прежнее поведение");
  assert.deepEqual(hitPenetration({ profile, dos: 3, route: "coverOnly" }).cover, 4, "корректный вход — прежнее поведение");
});
