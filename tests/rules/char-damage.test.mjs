/**
 * Тест-кейсы карточки OW-COMBAT-CRITICAL, п. 8 (урон характеристикам, потери, Таблица 8-6).
 * Ожидаемые значения — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assertCharState, currentCharValue, currentCharBonus, applyCharDamage, applyCharLoss,
  recoverCharDamage, applyPermanentCharSet, zeroCharEffect, releaseWoundsHealed, unlockCharDamage
} from "../../system/module/data/char-damage.mjs";

const C = (base, permLoss = 0, damage = 0, locks) => locks === undefined ? { base, permLoss, damage } : { base, permLoss, damage, locks };

test("OW-COMBAT-CRITICAL: кейсы 22, 23 (временный урон и восстановление)", () => {
  const t = applyCharDamage(C(35), 7);
  assert.equal(currentCharValue(t), 28);
  assert.equal(currentCharBonus(t), 2);
  const t3 = recoverCharDamage(t, 3);
  assert.equal(currentCharValue(t3), 31, "22: через 3 часа");
  assert.equal(currentCharBonus(t3), 3);

  let s = applyCharDamage(C(30), 3), ag = applyCharDamage(C(35), 3);
  s = recoverCharDamage(s, 1); ag = recoverCharDamage(ag, 1);
  assert.deepEqual([s.damage, ag.damage], [2, 2], "23: через час по 2");
  assert.deepEqual([recoverCharDamage(s, 2).damage, recoverCharDamage(ag, 2).damage], [0, 0], "23: всё снято через 3 часа");
});

test("OW-COMBAT-CRITICAL: кейсы 24, 25, 34 (до нуля, D-085, D-083 «з», «л»)", () => {
  const ag = applyCharDamage(C(12), 15);
  assert.deepEqual(ag, C(12, 0, 12));
  assert.equal(currentCharValue(ag), 0);
  assert.deepEqual(zeroCharEffect("ag", 0), { paralysed: true, helpless: true, noActions: true }, "24");
  const ag1 = recoverCharDamage(ag, 1);
  assert.equal(currentCharValue(ag1), 1);
  assert.equal(zeroCharEffect("ag", currentCharValue(ag1)), null, "24: эффект снят");

  const t = applyCharLoss(C(8), 9);
  assert.deepEqual(t, C(8, 8, 0));
  assert.deepEqual(zeroCharEffect("t", currentCharValue(t)), { death: true }, "25: смерть");

  const ag34 = applyCharLoss(C(35, 0, 34), 5);
  assert.deepEqual(ag34, C(35, 5, 30), "34: потеря целиком, урон обрезан");
  assert.equal(currentCharValue(ag34), 0);
  assert.equal(currentCharValue(recoverCharDamage(ag34, 30)), 30, "34: через 30 часов");
});

test("OW-COMBAT-CRITICAL: кейсы 26, 35 (Таблица 8-6, charSet permanent D-086 «а»)", () => {
  assert.deepEqual(zeroCharEffect("per", 0), { senseless: true, testPenalty: { value: -30, except: ["t"] } });
  assert.deepEqual(zeroCharEffect("wp", 0), { unconscious: true });
  assert.deepEqual(zeroCharEffect("ws", 0), { testsBanned: "ws" });
  assert.deepEqual(zeroCharEffect("s", 0), { unconscious: true });
  assert.deepEqual(zeroCharEffect("int", 0), { coma: true, helpless: true });
  assert.deepEqual(zeroCharEffect("fel", 0), { catatonia: true, testsBanned: "fel" });
  assert.equal(zeroCharEffect("per", 5), null);
  assert.throws(() => zeroCharEffect("luck", 0), RangeError);

  const r1 = applyPermanentCharSet(C(35, 0, 15), 6, { op: ">", value: 10 });
  assert.equal(r1.applied, true);
  assert.deepEqual(r1.state, C(35, 29, 0), "35: permLoss 29, damage 0");
  assert.equal(currentCharValue(r1.state), 6);
  assert.equal(currentCharValue(recoverCharDamage(r1.state, 5)), 6, "35: после восстановления 6");
  const r2 = applyPermanentCharSet(C(30, 0, 20), 6, { op: ">", value: 10 });
  assert.equal(r2.applied, false, "35: условие не выполнено");
  assert.deepEqual(r2.state, C(30, 0, 20));
});

test("OW-COMBAT-CRITICAL: charHalve (D-114 «к»), временный charSet, ошибки данных", () => {
  assert.equal(currentCharValue(C(35, 0, 4), { halved: true }), 16, "(35 − 4) / 2 = 15,5 → 16");
  assert.equal(currentCharValue(C(35, 29, 0), { halved: true }), 3, "charHalve поверх постоянного charSet");
  assert.equal(currentCharValue(C(40), { setValue: 10 }), 10);
  assert.throws(() => currentCharValue(C(40), { halved: true, setValue: 10 }), RangeError);
  assert.throws(() => assertCharState(C(10, 11, 0)), RangeError);
  assert.throws(() => assertCharState(C(10, 5, 6)), RangeError);
  assert.throws(() => applyCharDamage(C(10), -1), RangeError);
  assert.throws(() => applyPermanentCharSet(C(10), 11), RangeError);
  // D-150 (Q-272 вне группы): condition — запись {op,value} или null/отсутствие; false/0/"" — RangeError
  assert.throws(() => applyPermanentCharSet(C(10), 6, false), RangeError, "condition false — RangeError");
  assert.throws(() => applyPermanentCharSet(C(10), 6, 0), RangeError, "condition 0 — RangeError");
  assert.throws(() => applyPermanentCharSet(C(10), 6, ""), RangeError, "condition \"\" — RangeError");
  assert.equal(applyPermanentCharSet(C(10), 6, null).applied, true, "condition null — без условия, прежнее поведение");
  assert.deepEqual(applyCharDamage(C(10, 4, 0), 99), C(10, 4, 6), "урон не ниже 0");
});

/* ───────────── п. 8 «Порции без восстановления» (B-044, D-142 «а»–«в», [Ц30]–[Ц32], кейсы 50–57) ───────────── */

test("OW-COMBAT-CRITICAL кейс 50: порка — порция woundsHealed; восстановление блокировано; раны исцелены → снята", () => {
  let t = applyCharDamage(C(35), 3, { lock: { source: "flogging", until: "woundsHealed", wounds: { damage: 3, crit: 0 } } });
  assert.deepEqual({ damage: t.damage, locks: t.locks }, { damage: 3, locks: [{ amount: 3, source: "flogging", until: "woundsHealed" }] }, "50: damage 3, порция");
  t = recoverCharDamage(t, 5);
  assert.deepEqual({ damage: t.damage, locks: t.locks }, { damage: 3, locks: [{ amount: 3, source: "flogging", until: "woundsHealed" }] }, "50: порция цела — восстановление блокировано");
  t = releaseWoundsHealed(t, { damage: 0, crit: 0 }); // раны вылечены до { 0, 0 }
  assert.deepEqual({ locks: t.locks, damage: t.damage }, { locks: [], damage: 3 }, "50: locks [] — урон свободен");
  t = recoverCharDamage(t, 1);
  assert.equal(t.damage, 2, "50: damage 2");
});

test("OW-COMBAT-CRITICAL кейс 51: обычный урон восстанавливается, порция нет; crit > 0 — без изменений", () => {
  let t = applyCharDamage(C(35, 0, 4), 3, { lock: { source: "flogging", until: "woundsHealed", wounds: { damage: 2, crit: 0 } } });
  assert.deepEqual({ damage: t.damage, locks: t.locks }, { damage: 7, locks: [{ amount: 3, source: "flogging", until: "woundsHealed" }] }, "51: damage 7, порция 3");
  t = recoverCharDamage(t, 10);
  assert.deepEqual({ damage: t.damage, locks: t.locks }, { damage: 3, locks: [{ amount: 3, source: "flogging", until: "woundsHealed" }] }, "51: восстановлен только обычный (damage 3, порция 3)");
  const same = releaseWoundsHealed(t, { damage: 0, crit: 2 });
  assert.deepEqual(same.locks, [{ amount: 3, source: "flogging", until: "woundsHealed" }], "51: crit 2 — раны не исцелены полностью, без изменений");
});

test("OW-COMBAT-CRITICAL кейс 52: порции event — восстановление блокировано, unlock по источнику", () => {
  const bs = applyCharDamage(C(40), 11, { lock: { source: "heat", until: "event" } });
  const wp = applyCharDamage(C(30), 2, { lock: { source: "mortalis", until: "event" } });
  const bs2 = recoverCharDamage(bs, 24);
  const wp2 = recoverCharDamage(wp, 24);
  assert.equal(bs2.damage, 11, "52: ББ 11 после 24 ч (жара — [Ц31])");
  assert.equal(wp2.damage, 2, "52: СВ 2 после 24 ч (морталис — [Ц32])");
  const bs3 = unlockCharDamage(bs2, "heat");
  assert.deepEqual(bs3.locks, [], "52: ББ locks []");
  const bs4 = recoverCharDamage(bs3, 5);
  assert.equal(bs4.damage, 6, "52: ББ damage 6");
  const wp3 = unlockCharDamage(wp2, "heat");
  assert.deepEqual(wp3.locks, [{ amount: 2, source: "mortalis", until: "event" }], "52: СВ без изменений (порция mortalis — не 'heat')");
});

test("OW-COMBAT-CRITICAL кейс 53: charLoss — срезка сначала свободной части, затем порций с последней (D-142 «в»)", () => {
  let t = applyCharLoss(C(35, 0, 10, [{ amount: 4, source: "flogging", until: "woundsHealed" }]), 28);
  assert.deepEqual({ permLoss: t.permLoss, damage: t.damage, locks: t.locks },
    { permLoss: 28, damage: 7, locks: [{ amount: 4, source: "flogging", until: "woundsHealed" }] }, "53: срезано 3 из свободной части, порция 4");
  t = applyCharLoss(t, 4);
  assert.deepEqual({ permLoss: t.permLoss, damage: t.damage, locks: t.locks },
    { permLoss: 32, damage: 3, locks: [{ amount: 3, source: "flogging", until: "woundsHealed" }] }, "53: свободная 3 → 0, порция 4 → 3");
});

test("OW-COMBAT-CRITICAL кейс 54: порция на фактически добавленный урон; charSet permanent удаляет порции", () => {
  const t = applyCharDamage(C(30, 0, 28), 5, { lock: { source: "mortalis", until: "event" } });
  assert.deepEqual({ damage: t.damage, locks: t.locks }, { damage: 30, locks: [{ amount: 2, source: "mortalis", until: "event" }] }, "54: cap 30 — добавлено 2, порция amount 2");
  const r = applyPermanentCharSet(t, 20);
  assert.deepEqual(r.state, { base: 30, permLoss: 10, damage: 0, locks: [] }, "54: permLoss 10, damage 0, locks [] (D-086 «а»)");
  assert.equal(r.applied, true, "54: применён");
});

test("OW-COMBAT-CRITICAL кейс 55: ошибки данных порций — RangeError", () => {
  assert.throws(() => assertCharState({ base: 35, permLoss: 0, damage: 3, locks: [{ amount: 0, source: "x", until: "event" }] }), RangeError, "55: amount 0");
  assert.throws(() => assertCharState({ base: 35, permLoss: 0, damage: 3, locks: [{ amount: 4, source: "x", until: "event" }] }), RangeError, "55: Σ amount > damage");
  assert.throws(() => assertCharState({ base: 35, permLoss: 0, damage: 3, locks: [{ amount: 3, source: "x", until: "later" }] }), RangeError, "55: until 'later'");
  assert.throws(() => applyCharDamage(C(35), 1, { lock: { until: "event" } }), RangeError, "55: lock без source");
  assert.throws(() => applyCharDamage(C(35), 1, { lock: { source: "x", until: "woundsHealed" } }), RangeError, "55: woundsHealed без wounds");
  assert.throws(() => unlockCharDamage(C(35, 0, 1, [{ amount: 1, source: "x", until: "event" }]), ""), RangeError, "55: пустой source");
  assert.throws(() => releaseWoundsHealed(C(35), { damage: -1, crit: 0 }), RangeError, "55: wounds.damage −1");
});

test("OW-COMBAT-CRITICAL кейс 56: снятая порция не возвращается новым ранением (Q-236 B1)", () => {
  let t = { base: 35, permLoss: 0, damage: 3, locks: [{ amount: 3, source: "flogging", until: "woundsHealed" }] };
  // 10:00 — раны { 3, 0 } исцелены до { 0, 0 } → releaseWoundsHealed
  let wounds = { damage: 0, crit: 0 };
  t = releaseWoundsHealed(t, wounds);
  assert.deepEqual(t.locks, [], "56 (10:00): locks []");
  // 10:30 — новая обычная рана ({ 1, 0 }) — без новой порции: характеристика не меняется
  wounds = { damage: 1, crit: 0 };
  assert.deepEqual(releaseWoundsHealed(t, wounds).locks, [], "56 (10:30): раны { 1, 0 } — порций нет, без изменений");
  // 11:00 — час восстановления
  t = recoverCharDamage(t, 1);
  assert.equal(t.damage, 2, "56 (11:00): damage 2 — порция не возвращается новым ранением");
});

test("OW-COMBAT-CRITICAL кейс 57: woundsHealed при ранах { 0, 0 } — порция не создаётся, урон свободный", () => {
  const t = applyCharDamage(C(35), 2, { lock: { source: "flogging", until: "woundsHealed", wounds: { damage: 0, crit: 0 } } });
  assert.deepEqual({ damage: t.damage, locks: t.locks }, { damage: 2, locks: [] }, "57: damage 2, locks [] (условие уже выполнено)");
  assert.equal(recoverCharDamage(t, 1).damage, 1, "57: восстановление сразу");
});

test("OW-COMBAT-CRITICAL CD-01 (ревью Q-255): массив — не запись порции/ран и не контейнер locks", () => {
  // запись порции — массив с присвоенными полями: typeof === "object" его пропускал (мутация Q-255)
  const decoy = Object.assign([], { amount: 1, source: "x", until: "event" });
  assert.throws(() => assertCharState({ base: 35, permLoss: 0, damage: 1, locks: [decoy] }), RangeError, "CD-01: locks[i] массив — RangeError");
  // wounds записью-массивом (в lock и в releaseWoundsHealed)
  assert.throws(() => applyCharDamage(C(35), 1, { lock: { source: "x", until: "woundsHealed", wounds: Object.assign([], { damage: 0, crit: 0 }) } }),
    RangeError, "CD-01: lock.wounds массив — RangeError");
  assert.throws(() => releaseWoundsHealed({ base: 35, permLoss: 0, damage: 2, locks: [{ amount: 2, source: "flogging", until: "woundsHealed" }] },
    Object.assign([], { damage: 0, crit: 0 })), RangeError, "CD-01: wounds массив — RangeError");
  // сам контейнер locks — не массив (регрессия: удаление guard-а проходило 12/12)
  assert.throws(() => assertCharState({ base: 35, permLoss: 0, damage: 1, locks: { amount: 1, source: "x", until: "event" } }),
    RangeError, "CD-01: locks не массив — RangeError");
});

test("OW-COMBAT-CRITICAL CD-02 (ревью Q-255): options null — RangeError, а не TypeError; без options — как раньше", () => {
  assert.throws(() => applyCharDamage(C(35), 1, null), RangeError, "CD-02: options null — RangeError");
  const r = applyCharDamage(C(35), 1); // отсутствие третьего аргумента — прежнее поведение
  assert.equal(r.damage, 1, "CD-02: без options — урон без порции");
  assert.equal(r.locks, undefined, "CD-02: locks не появляются");
});

test("OW-COMBAT-CRITICAL B-064/CD-01 (Q-258): lock/options как массив — RangeError (мутации Array.isArray ловятся)", () => {
  // lock — массив с присвоенными полями: раньше проходил typeof === "object"
  assert.throws(() => applyCharDamage(C(35), 1, { lock: Object.assign([], { source: "x", until: "event" }) }),
    RangeError, "CD-01: lock массив — RangeError");
  // options массив — RangeError (раньше typeof === "object" без Array.isArray)
  assert.throws(() => applyCharDamage(C(35), 1, []), RangeError, "CD-02: options массив — RangeError");
  assert.throws(() => applyCharDamage(C(35), 1, "lock"), RangeError, "CD-02: options строка — RangeError");
});

// Q-263 №5 (C-071): c и mods — записи; декорированный массив/null — RangeError
test("OW-COMBAT-CRITICAL B-064/Q-263 (C-071): assertCharState/currentCharValue — c и mods — записи", () => {
  assert.throws(() => assertCharState(Object.assign([], { base: 35, permLoss: 0, damage: 0 })),
    RangeError, "assertCharState c-массив — RangeError (мутация «убрать requireRecord» падает)");
  assert.throws(() => assertCharState(null), RangeError, "assertCharState(null) — RangeError (не TypeError)");
  assert.throws(() => currentCharValue({ base: 35, permLoss: 0, damage: 0 }, Object.assign([], { halved: true })),
    RangeError, "mods-массив — RangeError");
  assert.throws(() => currentCharValue({ base: 35, permLoss: 0, damage: 0 }, null), RangeError, "mods null — RangeError (не TypeError)");
  assert.throws(() => currentCharValue(null), RangeError, "c null — RangeError");
  assert.equal(currentCharValue({ base: 35, permLoss: 0, damage: 0 }), 35, "без mods — прежнее поведение");
  assert.equal(currentCharValue({ base: 35, permLoss: 0, damage: 0 }, { halved: true }), 18, "halved — прежнее поведение");
});
