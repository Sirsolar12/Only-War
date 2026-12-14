/**
 * Тест-кейсы карточки OW-COMBAT-CRITICAL, пп. 0–2 (конвейер записи, таланты, таблица и строка).
 * Ожидаемые значения — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстура карточки: Гвардеец (ББ 35, бонус ББ 3), культист К (БВ 3, ран 10), талантов нет, фильтров нет.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { critIncrement, critTable, resolveHitDamage } from "../../system/module/data/critical.mjs";

const W = (damage, crit = 0, max = 10) => ({ max, damage, crit });
const melee = { kind: "melee" };
const ranged = { kind: "ranged" };

test("OW-COMBAT-CRITICAL: кейсы 1–4 (запись и строка для новой суммы)", () => {
  const c1 = resolveHitDamage({ wounds: W(8), n: 4, attack: { kind: "ranged", damageType: "energy", zone: "body" } });
  assert.equal(c1.overflow, 2);
  assert.equal(c1.critAdded, 2);
  assert.deepEqual(c1.wounds, W(10, 2));
  assert.deepEqual(c1.effect, { tableId: "table-8-8", row: 2 });
  assert.equal(c1.critDamageReceived, true);

  const c2 = resolveHitDamage({ wounds: W(10, 3), n: 4, attack: { kind: "melee", damageType: "impact", zone: "head" } });
  assert.deepEqual(c2.wounds, W(10, 7));
  assert.deepEqual(c2.effect, { tableId: "table-8-17", row: 7 });

  const c3 = resolveHitDamage({ wounds: W(10, 9), n: 5, attack: { kind: "other", damageType: "explosive", zone: "leftLeg" } });
  assert.deepEqual(c3.wounds, W(10, 14));
  assert.deepEqual(c3.effect, { tableId: "table-8-14", row: 10 }, "строка «10+»");

  assert.deepEqual(critTable({ damageType: null, zone: "rightArm", total: 1 }), { tableId: "table-8-15", row: 1 });
});

test("OW-COMBAT-CRITICAL: кейсы 6–12 (таланты п. 1)", () => {
  const crack = { talents: ["crackShot"] };
  assert.equal(critIncrement({ overflow: 1, attack: ranged, attacker: crack }), 3, "6: ranged");
  assert.equal(critIncrement({ overflow: 1, attack: melee, attacker: crack }), 1, "6: melee");
  assert.equal(critIncrement({ overflow: 2, attack: melee, attacker: { talents: ["cripplingStrike"] } }), 4, "7");

  const street = { talents: ["streetFighting"], wsBonus: 3 };
  assert.equal(critIncrement({ overflow: 1, attack: { kind: "melee", streetFightingWeapon: true }, attacker: street }), 3, "8: нож");
  assert.equal(critIncrement({ overflow: 1, attack: { kind: "ranged", streetFightingWeapon: true }, attacker: street }), 1, "8: метательный нож");
  assert.equal(critIncrement({ overflow: 1, attack: { kind: "melee", streetFightingWeapon: false }, attacker: street }), 1, "8: цепной меч");

  assert.equal(critIncrement({ overflow: 1, attack: { kind: "melee", streetFightingWeapon: true },
    attacker: { talents: ["cripplingStrike", "streetFighting"], wsBonus: 4 } }), 5, "9");

  const grit = { trueGrit: true, tb: 4 };
  assert.equal(critIncrement({ overflow: 3, attack: melee, attacker: { talents: ["cripplingStrike"] }, target: grit }), 1, "10");
  assert.equal(critIncrement({ overflow: 2, attack: melee, target: grit }), 1, "10: не ниже 1");
  assert.equal(critIncrement({ overflow: 5, attack: melee, target: { trueGrit: true, tb: 3 } }), 2, "11: БВ после «Разящего»");

  const all = { talents: ["crackShot", "cripplingStrike", "streetFighting"], wsBonus: 3 };
  assert.equal(critIncrement({ overflow: 0, attack: { kind: "melee", streetFightingWeapon: true }, attacker: all, target: grit }), 0, "12");
  const c12 = resolveHitDamage({ wounds: W(5), n: 3, attack: { kind: "melee", streetFightingWeapon: true, zone: "body" }, attacker: all, target: grit });
  assert.equal(c12.critAdded, 0);
  assert.equal(c12.effect, null, "12: эффекта нет");
  assert.equal(c12.critDamageReceived, false, "12: события нет");
});

test("OW-COMBAT-CRITICAL: кейсы 13, 14, 27 (строка гнева, очередь, ошибки данных)", () => {
  assert.deepEqual(critTable({ damageType: "energy", zone: "body", total: 3 }), { tableId: "table-8-8", row: 3 });
  assert.deepEqual(critTable({ damageType: "impact", zone: "head", total: 12 }), { tableId: "table-8-17", row: 10 });

  const h1 = resolveHitDamage({ wounds: W(10), n: 2, attack: { kind: "ranged", damageType: "impact", zone: "body" } });
  assert.deepEqual(h1.effect, { tableId: "table-8-16", row: 2 });
  const h2 = resolveHitDamage({ wounds: h1.wounds, n: 3, attack: { kind: "ranged", damageType: "impact", zone: "head" } });
  assert.deepEqual(h2.wounds, W(10, 5));
  assert.deepEqual(h2.effect, { tableId: "table-8-17", row: 5 });

  assert.throws(() => critTable({ damageType: "impact", total: 3 }), RangeError, "27: зона не задана");
  assert.throws(() => critTable({ damageType: "impact", zone: "body", total: 0 }), RangeError, "27: total 0");
  assert.throws(() => critTable({ damageType: "plasma", zone: "body", total: 1 }), RangeError);
  assert.throws(() => critIncrement({ overflow: -1, attack: melee }), RangeError);
  assert.throws(() => critIncrement({ overflow: 1, attack: { kind: "psychic" } }), RangeError);
  assert.throws(() => critIncrement({ overflow: 1, attack: melee, target: { trueGrit: true } }), RangeError, "«Каменная стена» без БВ");
  assert.deepEqual(critTable({ total: 4, table: "table-3-23" }), { tableId: "table-3-23", row: 4 }, "своя таблица источника");
});

test("OW-COMBAT-CRITICAL: кейсы 30, 31 (вход n, одна запись с талантами)", () => {
  const corr = resolveHitDamage({ wounds: W(10), n: 3, attack: { kind: "ranged", damageType: "energy", zone: "body" } });
  assert.deepEqual([corr.overflow, corr.wounds.crit, corr.effect.row], [3, 3, 3], "30: излишек коррозии");
  const fury = resolveHitDamage({ wounds: W(10), n: 1, attack: { kind: "melee", damageType: "rending", zone: "body" } });
  assert.deepEqual([fury.overflow, fury.wounds.crit, fury.effect.row], [1, 1, 1], "30: 1 урон гнева");

  const g = W(8);
  const withTalent = resolveHitDamage({ wounds: g, n: 4, attack: { kind: "ranged", damageType: "energy", zone: "body" }, attacker: { talents: ["crackShot"] } });
  assert.deepEqual([withTalent.normal, withTalent.overflow, withTalent.critAdded], [2, 2, 4]);
  assert.deepEqual(withTalent.wounds, W(10, 4), "31: crit 4, не 2 и не 6");
  const plain = resolveHitDamage({ wounds: g, n: 4, attack: { kind: "ranged", damageType: "energy", zone: "body" } });
  assert.deepEqual(plain.wounds, W(10, 2), "31: без талантов = applyDamage");
});

test("OW-COMBAT-CRITICAL: кейсы 36, 37 («Долг превыше рассудка»: записи нет, строка по состоянию до попадания)", () => {
  const atk = { kind: "melee", damageType: "impact", zone: "body" };
  let w = W(8);
  for (let i = 0; i < 2; i++) {
    const r = resolveHitDamage({ wounds: w, n: 4, attack: atk, dutyBeyondReason: true });
    assert.deepEqual([r.normal, r.overflow, r.critAdded], [2, 2, 2]);
    assert.deepEqual(r.effect, { tableId: "table-8-16", row: 2 });
    assert.equal(r.critDamageReceived, false, "события нет");
    w = r.wounds;
  }
  assert.deepEqual(w, W(8), "36: после обоих damage 8, crit 0");
  const r4 = resolveHitDamage({ wounds: W(4), n: 3, attack: atk, dutyBeyondReason: true });
  assert.deepEqual([r4.normal, r4.overflow, r4.effect], [3, 0, null]);

  const r37 = resolveHitDamage({ wounds: W(10), n: 5, attack: { kind: "other", damageType: "explosive", zone: "rightArm" }, dutyBeyondReason: true });
  assert.deepEqual(r37.effect, { tableId: "table-8-11", row: 5 }, "37: строка 5, не total 0");
  assert.deepEqual(r37.wounds, W(10));
});

test("OW-COMBAT-CRITICAL: кейс 39 (событие critDamageReceived только при записи); ошибки данных — собственные ключи", () => {
  const atk = { kind: "melee", damageType: "impact", zone: "body" };
  const duty = resolveHitDamage({ wounds: W(26, 0, 26), n: 2, attack: atk, dutyBeyondReason: true });
  assert.deepEqual([duty.wounds.crit, duty.effect.row, duty.critDamageReceived], [0, 2, false], "39: с психосилой");
  const plain = resolveHitDamage({ wounds: W(26, 0, 26), n: 2, attack: atk });
  assert.deepEqual([plain.wounds.crit, plain.effect.row, plain.critDamageReceived], [2, 2, true], "39: без психосилы");
  for (const bad of ["constructor", "toString", "__proto__", "hasOwnProperty"]) {
    assert.throws(() => critTable({ damageType: "energy", zone: bad, total: 2 }), RangeError, `зона ${bad}`);
    assert.throws(() => critTable({ damageType: bad, zone: "body", total: 2 }), RangeError, `тип ${bad}`);
    assert.throws(() => resolveHitDamage({ wounds: W(8), n: 4, attack: { kind: "ranged", damageType: "energy", zone: bad } }), RangeError);
  }
});

/* ───────────── п. 0 шаги 1а/1б: «Багряный медальон», временные раны (D-132, кейсы 44–46) ───────────── */

test("OW-COMBAT-CRITICAL кейс 44 (п. 0, 1а): «Багряный медальон» — первый урон −1 до минимума 0, признак снимается", () => {
  const atk = { kind: "ranged", damageType: "impact", zone: "body" };
  // первое попадание n 4: записано 3, медаль сработала
  const a = resolveHitDamage({ wounds: W(0), n: 4, attack: atk, target: { firstDamageGuard: true } });
  assert.deepEqual([a.wounds.damage, a.firstDamageGuardUsed, a.received, a.normal], [3, true, 3, 3], "44: записано 3, firstDamageGuardUsed");
  // второе попадание n 4 (признак снят владельцем): записано 4
  const b = resolveHitDamage({ wounds: W(3), n: 4, attack: atk });
  assert.deepEqual([b.wounds.damage, b.firstDamageGuardUsed], [7, undefined], "44: второе попадание — записано 4, признака нет");
  // медаль, n 0 (не пробил, без гнева): записи нет, медаль не сработала
  const c = resolveHitDamage({ wounds: W(0), n: 0, attack: atk, target: { firstDamageGuard: true } });
  assert.deepEqual([c.normal, c.firstDamageGuardUsed, c.received], [0, undefined, 0], "44: n 0 — медаль не срабатывает");
  // медаль, гнев при dealtTotal 0 → n 1: записи нет, медаль сработала
  const d = resolveHitDamage({ wounds: W(0), n: 1, attack: atk, target: { firstDamageGuard: true } });
  assert.deepEqual([d.normal, d.firstDamageGuardUsed, d.received], [0, true, 0], "44: n 1 — съедает медаль, записи нет");
  // «Долг превыше рассудка»: записи нет — медаль не срабатывает, шаг 1б не действует
  const e = resolveHitDamage({ wounds: W(5), n: 4, attack: { kind: "other", damageType: "impact", zone: "body" }, target: { firstDamageGuard: true, tempWounds: 2 }, dutyBeyondReason: true });
  assert.deepEqual([e.wounds.damage, e.firstDamageGuardUsed, e.received, e.absorbed, e.tempWoundsLeft], [5, undefined, 4, 0, 2], "44: dutyBeyondReason — шаги 1а/1б не действуют");
  assert.throws(() => resolveHitDamage({ wounds: W(0), n: 1, attack: atk, target: { firstDamageGuard: "yes" } }), RangeError, "44: не boolean — RangeError");
});

test("OW-COMBAT-CRITICAL кейс 45 (п. 0, 1б): временные раны — поглощение до splitDamage, крит. урон не снимают", () => {
  const atk = { kind: "melee", damageType: "rending", zone: "body" };
  // tempWounds 3, раны 10/10, крит 2, n 5: поглощено 3, tempWoundsLeft 0, overflow 2 → крит 4, строка 4
  const a = resolveHitDamage({ wounds: W(10, 2), n: 5, attack: atk, target: { tempWounds: 3 } });
  assert.deepEqual([a.absorbed, a.tempWoundsLeft, a.overflow, a.wounds.crit, a.effect.row, a.received], [3, 0, 2, 4, 4, 5], "45: поглощено 3 → крит 4");
  // то же с медалью: n 5 → 4 после медали, поглощено 3, overflow 1 → крит 3
  const b = resolveHitDamage({ wounds: W(10, 2), n: 5, attack: atk, target: { tempWounds: 3, firstDamageGuard: true } });
  assert.deepEqual([b.absorbed, b.overflow, b.wounds.crit, b.received], [3, 1, 3, 4], "45: медаль → крит 3");
  // tempWounds 6, n 4: поглощено 4, tempWoundsLeft 2, записи нет, крит 2
  const c = resolveHitDamage({ wounds: W(10, 2), n: 4, attack: atk, target: { tempWounds: 6 } });
  assert.deepEqual([c.absorbed, c.tempWoundsLeft, c.overflow, c.wounds.crit], [4, 2, 0, 2], "45: всё поглощено, крит не изменился");
  assert.throws(() => resolveHitDamage({ wounds: W(0), n: 1, attack: atk, target: { tempWounds: -1 } }), RangeError, "45: отрицательные — RangeError");
});

test("OW-COMBAT-CRITICAL кейс 46 (п. 0, D-133 «в»/«г», D-134 «в»): received — n после шагов 1 и 1а, до 1б", () => {
  const knife = { kind: "melee", streetFightingWeapon: true, damageType: "impact", zone: "body" };
  // медаль, «Шоковое», n 1: записи нет, received 0 (порог не пройден — теста «Шокового» нет)
  const a = resolveHitDamage({ wounds: W(0), n: 1, attack: { kind: "melee", damageType: "impact", zone: "body" }, target: { firstDamageGuard: true } });
  assert.deepEqual([a.normal, a.received, a.firstDamageGuardUsed], [0, 0, true], "46: received 0 после медали");
  // временные раны 3, n 2: поглощено 2, записи нет, received 2 (порог пройден, хотя записано 0)
  const b = resolveHitDamage({ wounds: W(0), n: 2, attack: knife, target: { tempWounds: 3 } });
  assert.deepEqual([b.absorbed, b.normal, b.received, b.tempWoundsLeft], [2, 0, 2, 1], "46: received 2 — поглощённое не вычитается");
  // медаль и временные раны 3, n 3: медаль → 2, поглощено 2, received 2
  const c = resolveHitDamage({ wounds: W(0), n: 3, attack: knife, target: { tempWounds: 3, firstDamageGuard: true } });
  assert.deepEqual([c.normal, c.received, c.absorbed, c.firstDamageGuardUsed], [0, 2, 2, true], "46: медаль → 2, поглощено 2");
  // нож, гнев → n 1, без медали: записано 1, received 1
  const d = resolveHitDamage({ wounds: W(0), n: 1, attack: knife });
  assert.deepEqual([d.normal, d.received], [1, 1], "46: обычная запись");
  // то же с медалью: записи нет, firstDamageGuardUsed, received 0
  const e = resolveHitDamage({ wounds: W(0), n: 1, attack: knife, target: { firstDamageGuard: true } });
  assert.deepEqual([e.normal, e.firstDamageGuardUsed, e.received], [0, true, 0], "46: медаль + гнев");
  // «Коррозийное» (излишек в n): dealt 1, excess 1 → n 2, медаль, временные раны 1: n 2 → 1, поглощено 1, записи нет, received 1
  const f = resolveHitDamage({ wounds: W(0), n: 2, attack: knife, target: { tempWounds: 1, firstDamageGuard: true } });
  assert.deepEqual([f.received, f.absorbed, f.normal, f.firstDamageGuardUsed], [1, 1, 0, true], "46: коррозийный излишек тоже после медали");
});

// B-064 C-069 (критерии Q-263): верхние записи и вложенные записи — null/чужие формы — RangeError;
// damageType: null — «ударный» (JSDoc) — прежнее поведение
test("OW-COMBAT-CRITICAL B-064/C-069: верхние записи, attacker.talents, attack — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { overflow: 1 }), "p", 7]) {
    assert.throws(() => critIncrement(bad), RangeError, `critIncrement ${String(typeof bad)} — RangeError`);
    assert.throws(() => critTable(bad), RangeError, `critTable ${String(typeof bad)} — RangeError`);
    assert.throws(() => resolveHitDamage(bad), RangeError, `resolveHitDamage ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => critIncrement({ overflow: 1, attack: null }), RangeError, "attack null — RangeError");
  assert.throws(() => critIncrement({ overflow: 1, attack: Object.assign([], { kind: "melee" }) }), RangeError, "attack-массив — RangeError");
  assert.throws(() => critIncrement({ overflow: 1, attack: { kind: "melee" }, attacker: null }), RangeError, "attacker null — RangeError");
  assert.throws(() => critIncrement({ overflow: 1, attack: { kind: "melee" }, attacker: { talents: null } }), RangeError, "attacker.talents null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => critIncrement({ overflow: 1, attack: { kind: "melee", streetFightingWeapon: null }, attacker: { talents: ["streetFighting"], wsBonus: 4 } }), RangeError, "streetFightingWeapon null — RangeError");
  assert.throws(() => critIncrement({ overflow: 2, attack: { kind: "melee" }, target: { trueGrit: "да", tb: 4 } }), RangeError, "trueGrit строка — RangeError");
  assert.throws(() => resolveHitDamage({ wounds: { damage: 5, max: 12, crit: 0 }, n: 3, attack: null }), RangeError, "resolveHitDamage attack null — RangeError");
  assert.deepEqual(critIncrement({ overflow: 0, attack: { kind: "melee" } }), 0, "overflow 0 — прежнее поведение");
  assert.deepEqual(critTable({ damageType: null, zone: "body", total: 3 }).tableId, "table-8-16", "damageType: null — ударный — прежнее поведение");
});
