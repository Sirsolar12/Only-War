/**
 * Тест-кейсы карточки OW-COMBAT-DAMAGE. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { replacedDieValue, rawDamage, dealtDamage, attackDamage } from "../../system/module/data/damage.mjs";
import { splitDamage } from "../../system/module/data/wounds.mjs";

const dealt = (raw, tb, armour, pen) => dealtDamage({ raw, tb, armour, pen }).dealt;

test("OW-COMBAT-DAMAGE: кейсы 1–4, 12, 13, 19 (броня, ББ, БВ)", () => {
  assert.equal(dealt(11, 3, 4, 0), 4, "1");
  assert.deepEqual(dealtDamage({ raw: 11, tb: 3, armour: 5, pen: 3 }), { effectiveArmour: 2, dealt: 6 }, "2");
  assert.equal(dealt(5, 3, 4, 0), 0, "3");
  assert.deepEqual(dealtDamage({ raw: 10, tb: 2, armour: 3, pen: 6 }), { effectiveArmour: 0, dealt: 8 }, "4");
  assert.equal(dealt(7, 3, 4, 0), 0, "12");
  assert.equal(dealt(7, 3, 4, 4), 4, "13");
  assert.equal(dealt(11, 3, 5, 4), 7, "19");
});

test("OW-COMBAT-DAMAGE: кейсы 5, 14–17 (бонус Силы по классу оружия)", () => {
  assert.equal(rawDamage({ dice: [4], flat: 2, addSb: true, sb: 3 }).raw, 9, "5");
  assert.equal(rawDamage({ dice: [4], flat: 0, addSb: true, sb: 3 }).raw, 7, "14: нож брошен");
  assert.equal(rawDamage({ dice: [4], flat: 3, addSb: true, sb: 3 }).raw, 10, "14a");
  assert.equal(rawDamage({ dice: [2, 4], flat: 0, addSb: false, sb: 3 }).raw, 6, "15: граната без БС");
  assert.equal(rawDamage({ dice: [4], flat: 10, addSb: false, sb: 3 }).raw, 14, "16: сервоклешня");
  assert.equal(rawDamage({ dice: [5], flat: 2, addSb: false, sb: 4 }).raw, 7, "17: пистолет в ближнем бою");
});

test("OW-COMBAT-DAMAGE: кейсы 6, 10, 18a, 18b, 18o, 18p (замена кости ступенями)", () => {
  assert.deepEqual(rawDamage({ dice: [2], dos: 4, replaceIndex: 0 }).values, [4], "6");
  assert.equal(rawDamage({ dice: [8, 2], dos: 5, replaceIndex: 1 }).raw, 13, "10");
  assert.equal(replacedDieValue({ dos: 9, primitive: 7 }), 7, "18a: «Примитивное (7)»");
  assert.equal(replacedDieValue({ dos: 1, proven: 3 }), 3, "18a: «Проверенное (3)»");
  assert.equal(rawDamage({ dice: [2], dos: 5, replaceIndex: 0, primitive: 7 }).raw, 5, "18b: арбалет — 5, не 7 и не NaN");
  assert.equal(rawDamage({ dice: [1], dos: 5, replaceIndex: 0, proven: 3 }).values[0], 5, "18b: лазпушка — 5, не 3");
  const torch = { dice: [3, 1], dicePools: ["weapon", "orderBonus"], flat: 0, addSb: true, sb: 3, dos: 9, primitive: 7 };
  const o = rawDamage({ ...torch, replaceIndex: 1 });
  assert.deepEqual([o.values[1], o.raw, dealt(o.raw, 3, 4, 0)], [9, 15, 8], "18o: кость приказа без «Примитивного»");
  const p = rawDamage({ ...torch, replaceIndex: 0 });
  assert.deepEqual([p.values[0], p.raw, dealt(p.raw, 3, 4, 0)], [7, 11, 4], "18p");
});

test("OW-COMBAT-DAMAGE: кейсы 7, 8, 9, 18 (каждое попадание отдельно, одна замена на атаку)", () => {
  assert.deepEqual(splitDamage({ max: 10, damage: 8, crit: 0 }, 4), { normal: 2, overflow: 2 }, "7: 2 крит. урона");
  const r8 = attackDamage([
    { dice: [7], flat: 3, armour: 4, tb: 3, pen: 0 },
    { dice: [3], flat: 3, armour: 2, tb: 3, pen: 0 },
  ]);
  assert.deepEqual(r8.map((h) => h.dealt), [3, 1], "8");
  assert.throws(() => attackDamage([
    { dice: [7], flat: 3, dos: 3, replaceIndex: 0, armour: 4, tb: 3 },
    { dice: [3], flat: 3, dos: 3, replaceIndex: 0, armour: 2, tb: 3 },
  ]), RangeError, "9: вторая замена");
  const r18 = attackDamage([
    { dice: [1, 9], dos: 6, replaceIndex: 0, armour: 0, tb: 0 },
    { dice: [2, 8], armour: 0, tb: 0 },
  ]);
  assert.deepEqual(r18.map((h) => h.raw), [15, 10], "18");
  assert.deepEqual(r18.flatMap((h) => h.faces), [1, 9, 2, 8], "18: грани для гнева не меняются (D-031)");
});

test("OW-COMBAT-DAMAGE: кейс 11 и прочие ошибки данных", () => {
  assert.throws(() => dealtDamage({ raw: 10, armour: -1 }), RangeError, "11: ОБ −1");
  assert.throws(() => rawDamage({ dice: [0] }), RangeError, "11: кость 0");
  assert.throws(() => dealtDamage({ raw: 10, pen: -1 }), RangeError);
  assert.throws(() => dealtDamage({ raw: 10, tb: -1 }), RangeError);
  assert.throws(() => rawDamage({ dice: [3], dos: -1 }), RangeError);
  assert.throws(() => rawDamage({ dice: [3], replaceIndex: 1, dos: 2 }), RangeError, "индекс вне dice");
  assert.throws(() => rawDamage({ dice: [3, 4], dicePools: ["weapon"] }), RangeError, "длина пулов");
  assert.throws(() => rawDamage({ dice: [3], dicePools: ["psy"] }), RangeError, "неизвестный пул");
});

// B-064 C-069 (критерии Q-263): верхние записи и элементы — null/чужие формы — RangeError;
// replaceIndex: null / primitive / proven: null — «нет замены / нет рейтинга» (JSDoc) — прежнее поведение
test("OW-COMBAT-DAMAGE B-064/C-069: верхние записи, dice/dicePools/hits[] — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { dos: 2 }), "p", 7]) {
    assert.throws(() => replacedDieValue(bad), RangeError, `replacedDieValue ${String(typeof bad)} — RangeError`);
    assert.throws(() => rawDamage(bad), RangeError, `rawDamage ${String(typeof bad)} — RangeError`);
    assert.throws(() => dealtDamage(bad), RangeError, `dealtDamage ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => rawDamage({ dice: null }), RangeError, "dice null — RangeError");
  assert.throws(() => rawDamage({ dice: [5], dicePools: null }), RangeError, "dicePools null — RangeError (мутация «вернуть ?? default» падает)");
  assert.throws(() => attackDamage([null]), RangeError, "hits[0] null — RangeError");
  assert.throws(() => attackDamage([Object.assign([], { dice: [5] })]), RangeError, "hits[0]-массив — RangeError");
  assert.equal(rawDamage({ dice: [5], replaceIndex: null }).replaced, false, "replaceIndex: null — «нет замены» — прежнее поведение");
  assert.equal(rawDamage({ dice: [5], primitive: null, proven: null }).raw, 5, "primitive/proven: null — прежнее поведение");
  assert.deepEqual(rawDamage({ dice: [5] }).values, [5], "корректный вход — прежнее поведение");
  assert.deepEqual(dealtDamage({ raw: 10, pen: 2, armour: 5, tb: 3 }), { effectiveArmour: 3, dealt: 4 }, "dealtDamage — прежнее поведение");
});
