/**
 * Тест-кейсы карточки OW-COMBAT-RIGHTEOUS-FURY. Ожидания — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Умолчания карточки: попадание успешно, кости `furyEligible`, `rolled`, порог 10, один бросок 1к5, бонус 0, scope `all`.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { furyThreshold, furyTriggered, furyAllowedFor, furyCritRoll, resolveFury } from "../../system/module/data/righteous-fury.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { rollAmount, critRowEffects } from "../../system/module/data/crit-rows.mjs";
import { critTable } from "../../system/module/data/critical.mjs";
import { splitDamage } from "../../system/module/data/wounds.mjs";

const F = (face, extra = {}) => ({ face, origin: "rolled", furyEligible: true, ...extra });
const fury = (faces, o = {}) => furyTriggered({ success: true, faces, ...o });

test("OW-COMBAT-RIGHTEOUS-FURY: кейсы 1–4, 1a, 1b (dealt > 0 / ≤ 0, промах)", () => {
  const r1 = resolveFury({ success: true, faces: [F(10)], dealt: 6, critRolls: [3] });
  assert.deepEqual([r1.fury, r1.write, r1.critRoll], [true, 6, 3], "1: урон 6 и бросок 1к5");
  assert.deepEqual(critTable({ damageType: "energy", zone: "body", total: r1.critRoll }), { tableId: "table-8-8", row: 3 }, "1: таблица 8-8");
  const r1a = resolveFury({ success: true, faces: [F(10)], dealt: 3, critRolls: [2] });
  assert.deepEqual(splitDamage({ max: 10, damage: 9, crit: 0 }, r1a.write), { normal: 1, overflow: 2 }, "1a: 1 в раны, 2 крит.");
  assert.deepEqual(critRowEffects({ tableId: "table-8-8", row: 3, applicationId: "t" }).map((e) => [e.kind, e.char ?? e.amount]), [["fatigue", 2], ["charDamage", "t"]], "1b");
  const r2 = resolveFury({ success: true, faces: [F(10)], dealt: 0 });
  assert.deepEqual([r2.write, r2.ignoreArmourAndTB, r2.critRoll], [1, true, null], "2: 1 урон без таблицы");
  assert.equal(resolveFury({ success: true, faces: [F(9)], dealt: 6 }).fury, false, "3");
  assert.equal(resolveFury({ success: false, faces: [F(10)], dealt: 0 }).fury, false, "4: промах");
  assert.equal(resolveFury({ success: false, faces: [F(10)], dealt: 0 }).write, 0);
});

test("OW-COMBAT-RIGHTEOUS-FURY: кейсы 6, 7, 9–14, 22, 25–27, 31, 32, 37 (грани, к5, замены, порог)", () => {
  assert.deepEqual([rawDamage({ dice: [rollAmount("1к5", () => 10)], flat: 2 }).raw, fury([F(10)])], [7, true], "6");
  assert.deepEqual([rawDamage({ dice: [rollAmount("1к5", () => 9)], flat: 2 }).raw, fury([F(9)])], [7, false], "7");
  const r9 = rawDamage({ dice: [10, 3], dos: 7, replaceIndex: 0 });
  assert.equal(fury(r9.faces.map((f) => F(f))), true, "9: замена ступенями гнев не отменяет");
  const r10 = rawDamage({ dice: [6], dos: 12, replaceIndex: 0 });
  assert.deepEqual([r10.values[0], fury(r10.faces.map((f) => F(f)))], [12, false], "10");
  const r11 = rawDamage({ dice: [10], dos: 9, replaceIndex: 0, primitive: 7 });
  assert.deepEqual([r11.values[0], fury(r11.faces.map((f) => F(f)))], [7, true], "11");
  assert.equal(fury([F(4), F(10, { furyEligible: false }), F(3, { furyEligible: false })]), false, "12");
  assert.equal(fury([F(10), F(1, { furyEligible: false })]), true, "12a");
  assert.equal(fury([F(9)], { threshold: 9 }), true, "13");
  assert.deepEqual([rawDamage({ dice: [rollAmount("1к5", () => 10)], flat: -3, addSb: true, sb: 3 }).raw, fury([F(10)])], [5, true], "14");
  assert.equal(fury([F(10, { origin: "setBySource" })]), true, "22");
  assert.deepEqual([rollAmount("1к5", () => 9), fury([F(9)], { threshold: 9 })], [5, true], "25");
  assert.deepEqual([rollAmount("1к5", () => 9), fury([F(9)])], [5, false], "26");
  assert.equal(fury([F(8)], { threshold: 9 }), false, "27");
  assert.equal(fury([F(9)], { threshold: 10 - 1 }), true, "31");
  assert.equal(fury([F(9)], { threshold: 10 }), false, "32");
  assert.equal(fury([F(1), F(10, { furyEligible: false })], { threshold: 0 }), true, "37");
});

test("OW-COMBAT-RIGHTEOUS-FURY: кейсы 5, 8, 15–24, 28, 29, 33–35 (опции, очередь, бросок 1к5)", () => {
  assert.equal(resolveFury({ success: true, faces: [F(10)], dealt: 4, scope: "pcAndNamed", attacker: {}, critRolls: [1] }).fury, false, "5");
  assert.equal(furyAllowedFor("pcAndNamed", { touchedByFates: 2 }), true, "8");
  const hits = [[3], [10], [5]].map((f) => fury(f.map((x) => F(x))));
  assert.deepEqual(hits, [false, true, false], "15: только второе попадание");
  assert.equal(resolveFury({ success: true, faces: [F(10)], dealt: 5, critRolls: [4] }).critRoll, 4, "16: таланты крит. урона не влияют");
  assert.deepEqual([furyThreshold([10 - 9]), fury([F(1)], { threshold: 1 })], [1, true], "17a");
  assert.equal(fury([F(1)], { threshold: 0 }), true, "17b");
  assert.equal(fury([F(1)], { threshold: -1 }), true, "17c");
  const r18 = resolveFury({ success: true, faces: [F(10)], dealt: 3, minionDeath: true, target: { isMinion: true } });
  assert.deepEqual([r18.minionDies, r18.critRoll], [true, null], "18");
  const r19 = resolveFury({ success: true, faces: [F(10)], dealt: 3, minionDeath: true, target: { isMinion: false }, critRolls: [2] });
  assert.deepEqual([r19.minionDies, r19.critRoll], [false, 2], "19");
  assert.deepEqual([furyThreshold([9, 8]), fury([F(8)], { threshold: furyThreshold([9, 8]) })], [8, true], "20");
  const r21 = resolveFury({ success: true, faces: [F(10)], dealt: 0, minionDeath: true, target: { isMinion: true } });
  assert.deepEqual([r21.write, r21.minionDies], [1, false], "21");
  assert.equal(resolveFury({ success: true, faces: [F(10)], dealt: 2, scope: "pcAndNamed", attacker: { isPC: true }, critRolls: [1] }).fury, true, "23");
  assert.equal(resolveFury({ success: true, faces: [F(10)], dealt: 2, scope: "pcAndNamed", attacker: {}, target: { isPC: true } }).fury, false, "24");
  assert.equal(furyCritRoll({ critRolls: [5], critRollBonus: 3 }), 8, "28");
  const r29 = resolveFury({ success: true, faces: [F(10)], dealt: 4, critRolls: [1], critRollBonus: -1 });
  assert.deepEqual([r29.write, r29.critRoll], [4, null], "29");
  assert.equal(furyCritRoll({ critRolls: [1, 5] }), 5, "33");
  assert.equal(furyCritRoll({ critRolls: [1] }), 1, "34");
  assert.equal(furyCritRoll({ critRolls: [2, 4], critRollBonus: 3 }), 7, "35");
});

test("OW-COMBAT-RIGHTEOUS-FURY: кейсы 17, 30, 36 (ошибки данных)", () => {
  assert.throws(() => fury([F(10)], { threshold: 11 }), RangeError, "17: 11");
  assert.throws(() => fury([F(10)], { threshold: 9.5 }), RangeError, "17: 9.5");
  assert.throws(() => furyThreshold([11]), RangeError);
  assert.throws(() => fury([{ face: 10, origin: "rolled" }]), RangeError, "30");
  for (const critRolls of [[], [1, 2, 3], [6]]) assert.throws(() => furyCritRoll({ critRolls }), RangeError, `36: ${critRolls}`);
  assert.throws(() => fury([F(0)]), RangeError, "грань вне 1–10");
  assert.throws(() => furyAllowedFor("some"), RangeError);
});

// B-064 C-069 (критерии Q-263): верхние записи и вложенные записи — null/чужие формы — RangeError
test("OW-COMBAT-RIGHTEOUS-FURY B-064/C-069: верхние записи, attacker/target, faces — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { success: true }), "p", 7]) {
    assert.throws(() => furyTriggered(bad), RangeError, `furyTriggered ${String(typeof bad)} — RangeError`);
    assert.throws(() => furyCritRoll(bad), RangeError, `furyCritRoll ${String(typeof bad)} — RangeError`);
    assert.throws(() => resolveFury(bad), RangeError, `resolveFury ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => resolveFury({ success: true, faces: [F(10)], dealt: 6, attacker: null }), RangeError, "attacker null — RangeError");
  assert.throws(() => resolveFury({ success: true, faces: [F(10)], dealt: 6, target: null }), RangeError, "target null — RangeError");
  assert.throws(() => furyAllowedFor("pcAndNamed", null), RangeError, "furyAllowedFor attacker null — RangeError");
  assert.throws(() => furyAllowedFor("pcAndNamed", { isPC: "да" }), RangeError, "isPC строка — RangeError (мутация «вернуть Boolean()» падает)");
  assert.throws(() => furyAllowedFor("pcAndNamed", { touchedByFates: null }), RangeError, "touchedByFates null — RangeError (мутация «вернуть ?? 0» падает)");
  assert.throws(() => resolveFury({ success: true, faces: [F(10)], dealt: 6, minionDeath: true, target: { isMinion: "да" } }), RangeError, "isMinion строка — RangeError");
  assert.throws(() => resolveFury({ success: true, faces: [null], dealt: 6 }), RangeError, "faces[0] null — RangeError");
  assert.equal(furyAllowedFor("pcAndNamed", {}), false, "без признаков — прежнее поведение");
  assert.equal(furyAllowedFor("pcAndNamed", { touchedByFates: 2 }), true, "touchedByFates > 0 — прежнее поведение");
  assert.equal(furyTriggered({ success: true, faces: [F(10)] }), true, "корректный вход — прежнее поведение");
});
