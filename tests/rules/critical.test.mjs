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
