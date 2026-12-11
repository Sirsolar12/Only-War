/**
 * Тест-кейсы карточки OW-COMBAT-TALENTS-MISC (пп. 0–4, кейсы 1–39). Ожидания — дословно из таблицы
 * «Тест-кейсы» карточки (не подгонять под код). Стыки — живыми импортами существующих модулей:
 * база скорости — `movementBase` (OW-CORE-MOVEMENT, БЛ + (размер − 4)), проверка хода и модификаторы
 * атаки — `validateTurn`/`attackTestModifiers`/`canUseAction`/`canReact` (ACTIONS пп. 2–5), реакция
 * вне хода — `canActOutOfTurn` (ACTIONS п. 2a), очко судьбы — `spendFate` внутри `neverDie`
 * (OW-CHAR-FATE, D-030), усталость — `applyFatigue`/`fatigueModifier`/`unconsciousMinutes`
 * (OW-COMBAT-FATIGUE), подавление и эффективное значение — `isSuppressed`/`isEffectActive`/
 * `effectiveChar` (OW-COMBAT-CRITICAL пп. 4–6, 8), Таблица 8-6 и урон характеристикам —
 * `zeroCharEffect`/`applyCharDamage`/`applyCharLoss`/`currentCharValue`/`currentCharBonus`
 * (OW-COMBAT-CRITICAL п. 8), горение — `burningTurn`/`ignite` (OW-COMBAT-FIRE пп. 1–2).
 * @rule OW-COMBAT-TALENTS-MISC
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ripperChargeGrant, ripperChargeMove, ripperChargeShot, fireAdmission, neverDie, quickDrawGrants,
} from "../../system/module/data/talents-misc.mjs";
import { movementBase } from "../../system/module/data/movement.mjs";
import { validateTurn, attackTestModifiers, canUseAction, canReact, canActOutOfTurn } from "../../system/module/data/actions.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { applyFatigue, fatigueModifier, unconsciousMinutes } from "../../system/module/data/fatigue.mjs";
import { isSuppressed, isEffectActive, effectiveChar, filterCritEffects } from "../../system/module/data/critical-effects.mjs";
import { zeroCharEffect, applyCharDamage, applyCharLoss, currentCharValue, currentCharBonus } from "../../system/module/data/char-damage.mjs";
import { burningTurn, ignite } from "../../system/module/data/fire.mjs";

/* фикстуры: огрин «Огневого натиска» (кейсы 1–3, 27) и гвардеец (кейс 2, 35–37, 39) */
const ogryn = { ws: 25, agBonus: 3, size: 5 }; // Крупный (5) → B 4
const rc = () => ripperChargeGrant();
const fa = () => ({ kind: "extraAction", id: "fullAuto", type: "free", subtypes: ["attack", "ranged"], source: "ripperChargeShot", testMod: 0 });
const fate = (value) => ({ max: 3, value, temporary: [] });
const okND = { ok: true }; // actionCheck «свободное действие возможно»
const FIRE_GUARD = { wearer: { flak: 4 }, tb: 3, wounds: { max: 10, damage: 0, crit: 0 } };
const flamethrower = { kind: "promethium" };
const clock = (round, order, current) => ({ round, order, current });

test("OW-COMBAT-TALENTS-MISC кейс 1: «Огневой натиск» — ход [ripperCharge, fullAuto (free, testMod 0)], цель атаки 25", () => {
  const B = movementBase(ogryn.agBonus, ogryn.size); // БЛ 3, Крупный (5) → B 4
  assert.equal(B, 4, "кейс 1: база скорости 4");
  const move = ripperChargeMove({ metres: 8, B, towardEnemy: true });
  assert.deepEqual(move, { ok: true, metres: 8 }, "кейс 1: ripperChargeMove ok (8 ≤ 12 = 3B)");
  const shot = ripperChargeShot({ endsInEnemyMeleeReach: false });
  assert.deepEqual(shot, { grant: fa() }, "кейс 1: грант fullAuto free, testMod 0");
  const turn = validateTurn({
    actions: [{ id: "ripperCharge", grant: "ripperCharge" }, { id: "fullAuto", grant: "ripperChargeShot" }],
    grants: [rc(), fa()],
  });
  assert.deepEqual(turn.errors.map((e) => e.code), [], "кейс 1: ход [ripperCharge (full), fullAuto (free)] — validateTurn ok");
  const mods = attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: 0 });
  assert.deepEqual(mods, [{ source: "action", value: 0 }], "кейс 1: attackTestModifiers → { action: 0 }");
  assert.equal(attackTestModifiers({ id: "fullAuto", mode: "ranged" })[0].value, -10, "кейс 1: без гранта — −10, цель была бы 15");
  assert.equal(testTarget(25, mods.map((m) => m.value)).target, 25, "кейс 1: цель 25 (не 15), до прочих модификаторов");
});

test("OW-COMBAT-TALENTS-MISC кейс 2: дистанция натиска — TOO_FAR/ok/ok (минимума 4 м нет)/TOO_FAR (натиск 9)", () => {
  const r = (metres, B) => ripperChargeMove({ metres, B, towardEnemy: true });
  assert.deepEqual(r(13, 4), { ok: false, code: "TOO_FAR" }, "кейс 2: 13 > 12 → TOO_FAR");
  assert.deepEqual(r(12, 4), { ok: true, metres: 12 }, "кейс 2: 12 = натиск — ok");
  assert.deepEqual(r(2, 4), { ok: true, metres: 2 }, "кейс 2: враг в 3 м — ok, минимума 4 м нет");
  assert.deepEqual(r(10, 3), { ok: false, code: "TOO_FAR" }, "кейс 2: гвардеец БЛ 3 — натиск 9, 10 м → TOO_FAR");
});

test("OW-COMBAT-TALENTS-MISC кейс 3: towardEnemy false (отход) — NOT_TOWARD_ENEMY", () => {
  assert.deepEqual(ripperChargeMove({ metres: 8, B: 4, towardEnemy: false }), { ok: false, code: "NOT_TOWARD_ENEMY" }, "кейс 3");
});

test("OW-COMBAT-TALENTS-MISC кейс 4: конец перемещения в досягаемости меча врага — очереди нет", () => {
  const shot = ripperChargeShot({ endsInEnemyMeleeReach: true });
  assert.deepEqual(shot, { grant: null, reason: "IN_MELEE_REACH" }, "кейс 4: очереди нет");
  // Полное действие потрачено (перемещение), грант не выдаётся — вызывающая сторона не добавляет free.
});

test("OW-COMBAT-TALENTS-MISC кейс 5: FULL_PLUS_HALF и ATTACK_LIMIT (лимит подтипов считает очередь одну)", () => {
  // [ripperCharge (полное по гранту), standardAttack (частичное)]
  const a = validateTurn({ actions: [{ id: "ripperCharge", grant: "ripperCharge" }, { id: "standardAttack", mode: "ranged" }], grants: [rc()] });
  assert.equal(a.errors[0].code, "FULL_PLUS_HALF", "кейс 5: полное + частичное");
  // [fullAuto (free по гранту натиска), standardAttack (free по иному гранту)] — два attack
  const other = { kind: "extraAction", id: "standardAttack", type: "free", subtypes: ["attack"], source: "other" };
  const b = validateTurn({ actions: [{ id: "fullAuto", grant: "ripperChargeShot" }, { id: "standardAttack", grant: "other" }], grants: [rc(), fa(), other] });
  assert.equal(b.errors[0].code, "ATTACK_LIMIT", "кейс 5: лимит подтипов ACTIONS п. 4 считает очередь одну");
});

test("OW-COMBAT-TALENTS-MISC кейс 6: прицел сброшен на перемещении — очередь без +20", () => {
  // Перемещение — не-свободное действие без подтипа attack (ACTIONS п. 4.2): прицел сброшен без
  // применения, вызывающая сторона не передаёт aim — модификатор очереди 0, без +20.
  const mods = attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: 0 });
  assert.deepEqual(mods, [{ source: "action", value: 0 }], "кейс 6: модификатор очереди 0, без +20");
  assert.equal(attackTestModifiers({ id: "fullAuto", mode: "ranged", aim: 20, grantTestMod: 0 })[1].value, 20, "кейс 6: +20 появляется только при переданном aim — на перемещении он сбрасывается");
});

test("OW-COMBAT-TALENTS-MISC кейс 7: тяжёлое не установлено — с heavyBurstUnbraced очередь на 0 без −30, без гранта REQUIREMENT", () => {
  const heavy = { heavy: true, braced: false, rof: { full: 6 } };
  const okUse = canUseAction("fullAuto", { weapon: heavy, grants: [{ kind: "heavyBurstUnbraced" }] });
  assert.deepEqual(okUse, { ok: true }, "кейс 7: «Бугрящиеся бицепсы» владельца — очередь разрешена (ACTIONS п. 5)");
  const noUse = canUseAction("fullAuto", { weapon: heavy });
  assert.deepEqual(noUse, { ok: false, code: "REQUIREMENT", reason: "heavyUnbraced" }, "кейс 7: без гранта — REQUIREMENT (ACTIONS п. 5)");
  const mods = attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: 0, heavy: true, braced: false, grants: [{ kind: "heavyBurstUnbraced" }] });
  assert.deepEqual(mods, [{ source: "action", value: 0 }], "кейс 7: очередь на 0, без −30 (ACTIONS п. 4.4)");
});

/* ───────────── п. 2: «Несгораемый» ───────────── */

test("OW-COMBAT-TALENTS-MISC кейсы 8–9: псайкер с «Несгораемым» — огнемёт и инферно-болт FIRE_IMMUNE, обычный болт — допуск", () => {
  const psyker = { immune: ["fire"] };
  assert.deepEqual(fireAdmission({ target: psyker, attack: { flame: true } }), { admitted: false, reason: "FIRE_IMMUNE" },
    "кейс 8: попадание из огнемёта — урона, теста возгорания, крита нет");
  assert.deepEqual(fireAdmission({ target: psyker, attack: { flame: true, blast: true } }), { admitted: false, reason: "FIRE_IMMUNE" },
    "кейс 9: инферно-болт («Огненное», взрывной урон) — тоже без урона");
  assert.deepEqual(fireAdmission({ target: psyker, attack: { flame: false } }), { admitted: true, reason: null },
    "кейс 9: обычный болт — допуск");
});

test("OW-COMBAT-TALENTS-MISC кейс 10: огненная психосила — FIRE_IMMUNE / по гвардейцу без иммунитета — допуск", () => {
  assert.deepEqual(fireAdmission({ target: { immune: ["fire"] }, attack: { psychicFire: true } }), { admitted: false, reason: "FIRE_IMMUNE" }, "кейс 10");
  assert.deepEqual(fireAdmission({ target: { immune: [] }, attack: { psychicFire: true } }), { admitted: true, reason: null }, "кейс 10: гвардеец — допуск");
});

test("OW-COMBAT-TALENTS-MISC кейс 11: конус огнемёта — допуск по каждому получателю (п. 2.3)", () => {
  const psyker = fireAdmission({ target: { immune: ["fire"] }, attack: { flame: true } });
  const guard = fireAdmission({ target: { immune: [] }, attack: { flame: true } });
  assert.deepEqual(psyker, { admitted: false, reason: "FIRE_IMMUNE" }, "кейс 11: псайкер — FIRE_IMMUNE, дальше не обрабатывается");
  assert.deepEqual(guard, { admitted: true, reason: null }, "кейс 11: гвардеец рядом — урон и тест возгорания как обычно");
});

test("OW-COMBAT-TALENTS-MISC кейс 12: крит не огнём — строка действует, ignite отфильтрован", () => {
  const row = [{ kind: "ignite", source: "crit" }, { kind: "testPenalty", value: -10, source: "crit" }];
  const kept = filterCritEffects(row, { fireproof: true });
  assert.deepEqual(kept, [{ kind: "testPenalty", value: -10, source: "crit" }], "кейс 12: «Несгораемый» (OW-COMBAT-CRITICAL п. 6, флаг fireproof)");
});

test("OW-COMBAT-TALENTS-MISC кейс 13: fireAdmission — flame/psychicFire не boolean и immune не массив — RangeError", () => {
  assert.throws(() => fireAdmission({ target: { immune: ["fire"] }, attack: { flame: "yes" } }), RangeError, "кейс 13");
  assert.throws(() => fireAdmission({ target: { immune: "fire" }, attack: {} }), RangeError, "кейс 13");
  // B2 (ревью Q-253): проверка типа второго флага psychicFire защищена тестом
  assert.throws(() => fireAdmission({ target: { immune: ["fire"] }, attack: { psychicFire: "yes" } }), RangeError, "кейс 13 (B2): psychicFire не boolean — RangeError");
});

/* ───────────── п. 3: «Неубиваемый» ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 14: neverDie('wounds') — очко потрачено, экземпляры хранятся, не действуют до конца боя", () => {
  const r = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: okND, fate: fate(2) });
  assert.deepEqual(r.grant, { kind: "neverDie", category: "wounds", until: "endOfCombat" }, "кейс 14: грант до конца боя");
  assert.equal(r.fate.value, 1, "кейс 14: очков 1");
  assert.deepEqual([r.deducted, r.rolled], [true, false], "кейс 14: трата без источника D-030");
  // подавление — не фильтр: экземпляры хранятся, сроки идут, до конца боя не действуют
  const penalty = { kind: "testPenalty", value: -20, source: "crit", duration: "permanent" };
  const limb = { kind: "limbBroken", limb: "arm", source: "crit" };
  assert.equal(isSuppressed(penalty, { neverDie: { wounds: true } }), true, "кейс 14: testPenalty −20 не действует");
  assert.equal(isSuppressed(limb, { neverDie: { wounds: true } }), true, "кейс 14: limbBroken (рука) не действует");
  assert.equal(isEffectActive(penalty, clock(2, ["A"], "A")), true, "кейс 14: экземпляр хранится, срок идёт");
  assert.equal(isSuppressed(penalty, {}), false, "кейс 14: по окончании боя действует неистёкший");
});

test("OW-COMBAT-TALENTS-MISC кейс 15: charDamage записан, для тестов Лов 40; bleeding и prone действуют", () => {
  const ag = applyCharDamage({ base: 40, permLoss: 0, damage: 0 }, 3); // новый крит — charDamage ag 3
  assert.equal(currentCharValue(ag), 37, "кейс 15: damage 3 записан (current 37)");
  assert.equal(effectiveChar(ag, { neverDieWounds: true, combatStart: 40 }), 40, "кейс 15: для тестов Лов 40");
  assert.equal(isSuppressed({ kind: "bleeding", source: "crit" }, { neverDie: { wounds: true } }), false, "кейс 15: bleeding действует [Ц4]");
  assert.equal(isSuppressed({ kind: "prone", source: "crit" }, { neverDie: { wounds: true } }), false, "кейс 15: prone (мгновенный) действует");
});

test("OW-COMBAT-TALENTS-MISC кейс 16: ампутация — как обычно; unconscious подавлен, после боя — оставшийся срок", () => {
  assert.equal(isSuppressed({ kind: "amputation", limb: "hand", source: "crit" }, { neverDie: { wounds: true } }), false,
    "кейс 16: ампутация — утрата части тела, как обычно");
  const unc = { kind: "unconscious", source: "crit", duration: { minutes: 10 }, appliedAt: { minutes: 0 } };
  assert.equal(isSuppressed(unc, { neverDie: { wounds: true } }), true, "кейс 16: в сознании до конца боя");
  assert.equal(isEffectActive(unc, { minutes: 5, round: 1, order: ["A"], current: "A" }), true, "кейс 16: таймер беспамятства идёт");
  assert.equal(isSuppressed(unc, {}), false, "кейс 16: после боя — оставшийся срок");
});

test("OW-COMBAT-TALENTS-MISC кейс 17: повторный wounds — ALREADY_ACTIVE без траты; stun — вторая трата", () => {
  const again = neverDie({ category: "wounds", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: okND, fate: fate(1) });
  assert.deepEqual(again, { ok: false, code: "ALREADY_ACTIVE" }, "кейс 17: уже действует в этом бою — очко не тратится, броска нет");
  const stun = neverDie({ category: "stun", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: okND, fate: fate(1) });
  assert.equal(stun.ok, true, "кейс 17: другая категория — отдельная трата");
  assert.equal(stun.fate.value, 0, "кейс 17: очков 0");
});

test("OW-COMBAT-TALENTS-MISC кейс 18: neverDie('stun') — оглушение любого источника подавлено, сроки идут", () => {
  const stun = { kind: "stun", source: "onHit", duration: { rounds: 2 }, appliedAt: { round: 1, turnOf: "A" }, targetId: "A" };
  assert.equal(isSuppressed(stun, { neverDie: { stun: true } }), true, "кейс 18: персонаж действует");
  assert.equal(isEffectActive(stun, clock(1, ["A"], "A")), true, "кейс 18: экземпляр создан, сроки идут (п. 3.5)");
});

test("OW-COMBAT-TALENTS-MISC кейс 19: neverDie('fatigue') — модификатор 0, сознание не теряет; бой окончен — 7 минут", () => {
  const f = applyFatigue(3, 4, 1, { neverDie: true });
  assert.deepEqual({ fatigue: f.fatigue, unconscious: f.unconscious }, { fatigue: 5, unconscious: false }, "кейс 19: счётчик растёт, без потери сознания");
  assert.equal(fatigueModifier(5, { neverDie: true }), 0, "кейс 19: модификатор 0");
  const end = applyFatigue(3, 4, 0); // по окончании боя — без neverDie (п. 3.4)
  assert.deepEqual({ unconscious: end.unconscious, minutes: end.minutes, wakeFatigue: end.wakeFatigue },
    { unconscious: true, minutes: 7, wakeFatigue: 3 }, "кейс 19: бой окончен при усталости 4 → max(1, 10 − 3) = 7 мин");
});

test("OW-COMBAT-TALENTS-MISC кейс 20: NO_FATE / NOT_IN_COMBAT / category fear — RangeError / без actionCheck — RangeError", () => {
  assert.deepEqual(neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: okND, fate: fate(0) }),
    { ok: false, code: "NO_FATE" }, "кейс 20: без очков судьбы");
  assert.deepEqual(neverDie({ category: "wounds", inCombat: false, active: [], incapacitated: false, actionCheck: okND, fate: fate(2) }),
    { ok: false, code: "NOT_IN_COMBAT" }, "кейс 20: вне боя");
  assert.throws(() => neverDie({ category: "fear", inCombat: true, active: [], incapacitated: false, actionCheck: okND, fate: fate(2) }), RangeError, "кейс 20");
  assert.throws(() => neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, fate: fate(2) }), RangeError, "кейс 20: без actionCheck");
});

test("OW-COMBAT-TALENTS-MISC кейс 21: строка с death — смерть как обычно, не подавляется [Ц4]", () => {
  assert.equal(isSuppressed({ kind: "death", source: "crit" }, { neverDie: { wounds: true } }), false, "кейс 21: death не подавляется");
  assert.equal(isSuppressed({ kind: "woundsDamage", source: "crit" }, { neverDie: { wounds: true } }), false, "кейс 21: урон ран не подавляется");
});

/* ───────────── п. 4: «Вкус пепла» ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 22: «Вкус пепла», усталость 1 / 0 → −20 / 0", () => {
  assert.equal(fatigueModifier(1, { tasteOfAsh: true }), -20, "кейс 22");
  assert.equal(fatigueModifier(0, { tasteOfAsh: true }), 0, "кейс 22");
});

test("OW-COMBAT-TALENTS-MISC кейс 23: БВ 3, усталость 4 → 2 × 7 = 14 минут, пробуждение с 3", () => {
  const r = applyFatigue(3, 3, 1, { tasteOfAsh: true });
  assert.deepEqual({ unconscious: r.unconscious, minutes: r.minutes, wakeFatigue: r.wakeFatigue },
    { unconscious: true, minutes: 14, wakeFatigue: 3 }, "кейс 23: удваиваются эффекты, не уровни");
});

test("OW-COMBAT-TALENTS-MISC кейс 24: БВ 10, усталость 11 → 2 × max(1, 0) = 2 минуты", () => {
  const r = applyFatigue(10, 10, 1, { tasteOfAsh: true });
  assert.equal(r.minutes, 2, "кейс 24: D-019 (минимум 1) до удвоения");
  assert.equal(unconsciousMinutes(10), 1, "кейс 24: без искажения — 1 минута");
});

test("OW-COMBAT-TALENTS-MISC кейс 25: + «Неутомимый» → 0; + «Неубиваемый» fatigue → 0 и в сознании до конца боя", () => {
  assert.equal(fatigueModifier(2, { tasteOfAsh: true, tireless: true }), 0, "кейс 25: 0 × 2 = 0 (модификатор)");
  const r = applyFatigue(3, 4, 1, { tasteOfAsh: true, neverDie: true });
  assert.deepEqual({ fatigue: r.fatigue, unconscious: r.unconscious }, { fatigue: 5, unconscious: false }, "кейс 25: в сознании до конца боя");
});

test("OW-COMBAT-TALENTS-MISC кейс 26: «Вкус пепла», БВ 3, усталость 3 (= БВ) — −20, сознание не теряет", () => {
  assert.equal(fatigueModifier(3, { tasteOfAsh: true }), -20, "кейс 26: порог не меняется");
  const r = applyFatigue(3, 2, 1, { tasteOfAsh: true });
  assert.deepEqual({ fatigue: r.fatigue, unconscious: r.unconscious }, { fatigue: 3, unconscious: false }, "кейс 26");
});

/* ───────────── п. 1.2: пересечённая местность (D-141 «е») ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 27: пересечённая местность — 6 м ok (6 ≤ 6), 7 м TOO_FAR; провал теста — fell, очереди нет", () => {
  const okMove = ripperChargeMove({ metres: 6, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: true } });
  assert.deepEqual(okMove, { ok: true, metres: 6 }, "кейс 27: дистанция × ½ (12 × ½ = 6), тест — успех");
  assert.deepEqual(ripperChargeMove({ metres: 7, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: true } }),
    { ok: false, code: "TOO_FAR" }, "кейс 27: 7 > 6 — TOO_FAR");
  const shot = ripperChargeShot({ endsInEnemyMeleeReach: false });
  assert.deepEqual(shot.grant, fa(), "кейс 27: успех — грант очереди по п. 1.3");
  const fell = ripperChargeMove({ metres: 6, B: 4, towardEnemy: true, roughTerrain: true, agilityTest: { success: false } });
  assert.deepEqual(fell, { ok: true, metres: 6, fell: true }, "кейс 27: провал — { ok: true, fell: true }, prone, очереди нет (п. 1.3 не вызывается)");
  assert.throws(() => ripperChargeMove({ metres: 6, B: 4, towardEnemy: true, roughTerrain: true }), RangeError, "кейс 27: roughTerrain без agilityTest");
});

/* ───────────── п. 1.3: грант — только следующее действие (допущение 3) ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 28: чужой выстрел и реакция по ownTurn-гранту грант не снимают; уклонение — OWN_TURN; вместо очереди — грант пропал", () => {
  // Враг стреляет с контроля сектора и попадает (тест подавления пройден, действия не запрещены);
  // персонаж пытается уклониться в свой ход — обычное избегание недопустимо:
  assert.deepEqual(canReact({ ownTurn: true }, { kind: "evasion" }), { ok: false, code: "OWN_TURN" }, "кейс 28: свой ход, без гранта ownTurn");
  // грант действует — очередь ok (реакция по ownTurn-гранту чужой карточки или неудачная попытка не тратила действие):
  const turn = validateTurn({ actions: [{ id: "fullAuto", grant: "ripperChargeShot" }], grants: [rc(), fa()] });
  assert.deepEqual(turn.errors.map((e) => e.code), [], "кейс 28: грант действует, очередь ok");
  // вместо очереди — aim: любое другое действие хода — грант пропал (снимает вызывающая сторона):
  const dropped = validateTurn({ actions: [{ id: "aim", type: "half" }], grants: [rc()] });
  assert.deepEqual(dropped.errors.map((e) => e.code), [], "кейс 28: вместо очереди — aim, грант снят");
  assert.throws(() => validateTurn({ actions: [{ id: "fullAuto", grant: "ripperChargeShot" }], grants: [rc()] }), RangeError, "кейс 28: снятый грант недоступен");
});

/* ───────────── п. 3.1: порядок проверок ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 29: Долг «Спасителя» cap all — CAPPED в свой ход и вне хода, очков 2", () => {
  const caps = [{ source: "guardian", cap: "all" }];
  const inTurn = neverDie({ category: "stun", inCombat: true, active: [], incapacitated: false,
    actionCheck: validateTurn({ actions: [{ id: "other", type: "free", subtypes: [] }], actionCaps: caps }), fate: fate(2) });
  assert.deepEqual(inTurn, { ok: false, code: "CAPPED" }, "кейс 29: validateTurn хода с free-действием (п. 3.1.4a)");
  const outTurn = neverDie({ category: "stun", inCombat: true, active: [], incapacitated: false,
    actionCheck: canActOutOfTurn({ actionCaps: caps }), fate: fate(2) });
  assert.deepEqual(outTurn, { ok: false, code: "CAPPED" }, "кейс 29: canActOutOfTurn вне хода");
  assert.equal(inTurn.fate, undefined, "кейс 29: очков 2 — траты нет");
});

test("OW-COMBAT-TALENTS-MISC кейс 30: D-030 «Трата без расхода» — к10 9 очко остаётся, грант выдан; повторно ALREADY_ACTIVE", () => {
  const a = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: okND, fate: fate(2), thresholds: [9], d10: 9 });
  assert.deepEqual([a.ok, a.deducted, a.rolled, a.fate.value], [true, false, true, 2], "кейс 30: к10 = 9 → deducted false, очков 2, грант всё равно");
  const b = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: okND, fate: fate(2), thresholds: [9], d10: 4 });
  assert.deepEqual([b.ok, b.deducted, b.fate.value], [true, true, 1], "кейс 30: к10 = 4 → очков 1");
  assert.deepEqual(neverDie({ category: "wounds", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: okND, fate: fate(1), thresholds: [9], d10: 5 }),
    { ok: false, code: "ALREADY_ACTIVE" }, "кейс 30: повторно — ALREADY_ACTIVE без броска");
});

/* ───────────── п. 3.3: характеристики по значению (D-141 «д») ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 31: потеря прежнего боя действует — тест Лов от 28, не 24; после боя — 24", () => {
  const ag = applyCharDamage({ base: 33, permLoss: 5, damage: 0 }, 4); // до боя charLoss ag 5, в бою charDamage ag 4
  assert.equal(currentCharValue(ag), 24, "кейс 31: current 24 (агрегаты меняются как обычно)");
  assert.equal(effectiveChar(ag, { neverDieWounds: true, combatStart: 28 }), 28, "кейс 31: для тестов 28 (combatStart снимок начала боя)");
  assert.equal(effectiveChar(ag, { neverDieWounds: false }), 24, "кейс 31: после боя — 24");
});

test("OW-COMBAT-TALENTS-MISC кейс 32: charLoss (не крит) + charHalve — current ⌈35/2⌉ = 18, для тестов 40", () => {
  const ag = applyCharLoss({ base: 40, permLoss: 0, damage: 0 }, 5); // «Токсичное» и т. п. — любой источник в этом бою
  assert.equal(currentCharValue(ag, { halved: true }), 18, "кейс 32: current = ⌈35/2⌉ = 18");
  assert.equal(effectiveChar(ag, { neverDieWounds: true, combatStart: 40, halved: true }), 40, "кейс 32: для тестов 40");
});

test("OW-COMBAT-TALENTS-MISC кейс 33: урон Вын до current 0 — смерть (Таблица 8-6 по фактическому) [Ц4]", () => {
  const t = applyCharDamage({ base: 30, permLoss: 0, damage: 0 }, 30);
  assert.equal(effectiveChar(t, { neverDieWounds: true, combatStart: 30 }), 30, "кейс 33: эффективное 30 — смерти строки по нему нет");
  assert.deepEqual(zeroCharEffect("t", currentCharValue(t)), { death: true }, "кейс 33: Таблица 8-6 Выносливость — по фактическому current 0");
});

test("OW-COMBAT-TALENTS-MISC кейс 34: конец боя, neverDie('fatigue') + «Вкус пепла» — applyFatigue(3, 4, 0, { tasteOfAsh }) → 14 мин", () => {
  const r = applyFatigue(3, 4, 0, { tasteOfAsh: true }); // гранты сняты, neverDie больше не передаётся
  assert.deepEqual({ unconscious: r.unconscious, minutes: r.minutes, wakeFatigue: r.wakeFatigue },
    { unconscious: true, minutes: 14, wakeFatigue: 3 }, "кейс 34: без сознания 14 мин, пробуждение с 3");
});

test("OW-COMBAT-TALENTS-MISC кейс 35: горящий — «Вкус пепла» цель 5 паника / neverDie('fatigue') цель 25 успех (21j–21k)", () => {
  const j = burningTurn({ burning: ignite({ source: flamethrower }).burning, d10: 8, ...FIRE_GUARD, fatigue: 0, wp: 25, wpRoll: 10, canAct: true, directionD10: 4, tasteOfAsh: true });
  assert.equal(j.fatigue.fatigue, 1, "кейс 35: усталость 1");
  assert.deepEqual({ target: j.wp.target, success: j.wp.success }, { target: 5, success: false }, "кейс 35: цель СВ 25 − 20 = 5 → провал, паника");
  const k = burningTurn({ burning: ignite({ source: flamethrower }).burning, d10: 8, ...FIRE_GUARD, fatigue: 0, wp: 25, wpRoll: 20, canAct: true, directionD10: 4, neverDie: true });
  assert.deepEqual({ target: k.wp.target, success: k.wp.success }, { target: 25, success: true }, "кейс 35: neverDie fatigue — цель 25 (модификатор 0) → тест пройден");
});

test("OW-COMBAT-TALENTS-MISC кейс 36: INCAPACITATED — без сознания / неподавленное оглушение; подавленное грантом stun — ok", () => {
  const caps = [];
  // гвардеец без сознания от усталости (4 уровня при БВ 3), грант fatigue не активен, чужой ход:
  const noTurn = { actionCheck: canActOutOfTurn({ actionCaps: caps }) };
  assert.deepEqual(neverDie({ category: "fatigue", inCombat: true, active: [], incapacitated: true, ...noTurn, fate: fate(2) }),
    { ok: false, code: "INCAPACITATED" }, "кейс 36: без сознания от усталости — очков 2, без броска");
  assert.deepEqual(neverDie({ category: "stun", inCombat: true, active: [], incapacitated: true, ...noTurn, fate: fate(2) }),
    { ok: false, code: "INCAPACITATED" }, "кейс 36: оглушён (неподавлен)");
  const okk = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, ...noTurn, fate: fate(2) });
  assert.deepEqual([okk.ok, okk.fate.value], [true, 1], "кейс 36: оглушение подавлено ранее выданным грантом stun → wounds ok, очков 1");
});

test("OW-COMBAT-TALENTS-MISC кейс 37: конец боя — снять гранты → БВ 2 → applyFatigue(2, 3, 0) → 8 минут, пробуждение с 2", () => {
  const t = { base: 35, permLoss: 0, damage: 10 }; // Вын combatStart 35, current 25 — гранты сняты: характеристики по current
  const tb = currentCharBonus(t);
  assert.equal(tb, 2, "кейс 37: БВ от фактической Выносливости — 2");
  const r = applyFatigue(tb, 3, 0); // усталость 3 > БВ 2 — потеря сознания с момента окончания боя
  assert.deepEqual({ unconscious: r.unconscious, minutes: r.minutes, wakeFatigue: r.wakeFatigue },
    { unconscious: true, minutes: 8, wakeFatigue: 2 }, "кейс 37");
});

test("OW-COMBAT-TALENTS-MISC кейс 38: две траты с источником D-030 — порог 9 остался, к10 8 < 9 → очков 1", () => {
  const a = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: okND, fate: fate(2), thresholds: [9], d10: 9 });
  assert.deepEqual([a.ok, a.fate.value], [true, 2], "кейс 38: грант wounds, очков 2 (deducted false)");
  const b = neverDie({ category: "stun", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: okND, fate: fate(2), thresholds: [9], d10: 8 });
  assert.deepEqual([b.ok, b.deducted, b.fate.value], [true, true, 1], "кейс 38: грант stun, очков 1 (8 < 9 — потрачено)");
});

test("OW-COMBAT-TALENTS-MISC кейс 39: кататония Товарищества 0 — не запрет; паралич Лов 0 — INCAPACITATED (Q-227 B1)", () => {
  const caps = [];
  const fel = { base: 30, permLoss: 30, damage: 0 }; // Тов current 0 — кататония
  assert.deepEqual(zeroCharEffect("fel", currentCharValue(fel)), { catatonia: true, testsBanned: "fel" },
    "кейс 39: кататония запрещает только речь и тесты Товарищества — incapacitated false");
  const okk = neverDie({ category: "fatigue", inCombat: true, active: [], incapacitated: false,
    actionCheck: canActOutOfTurn({ actionCaps: caps }), fate: fate(2) });
  assert.deepEqual([okk.ok, okk.fate.value], [true, 1], "кейс 39: грант, очков 1");
  const ag = { base: 33, permLoss: 5, damage: 28 }; // Лов эффективная 0 — паралич
  assert.equal(effectiveChar(ag, { neverDieWounds: true, combatStart: 33 }), 33, "кейс 39: эффективная Лов для тестов");
  assert.equal(currentCharValue(ag), 0, "кейс 39: фактическая Лов 0");
  assert.deepEqual(zeroCharEffect("ag", 0), { paralysed: true, helpless: true, noActions: true },
    "кейс 39: беспомощность Таблицы 8-6 — incapacitated true");
  assert.deepEqual(neverDie({ category: "fatigue", inCombat: true, active: [], incapacitated: true,
    actionCheck: canActOutOfTurn({ actionCaps: caps }), fate: fate(2) }), { ok: false, code: "INCAPACITATED" }, "кейс 39");
});

/* ───────────── контракты пп. 1–3 (RangeError-границы) ───────────── */

test("OW-COMBAT-TALENTS-MISC границы: неверные входы пп. 1.2, 3.1 — RangeError", () => {
  assert.throws(() => ripperChargeMove({ metres: -1, B: 4, towardEnemy: true }), RangeError, "metres < 0");
  assert.throws(() => ripperChargeMove({ metres: "8", B: 4, towardEnemy: true }), RangeError, "metres не число");
  assert.throws(() => ripperChargeMove({ metres: 8, B: 4, towardEnemy: "да" }), RangeError, "towardEnemy не boolean");
  assert.throws(() => ripperChargeMove({ metres: 8, B: 4, towardEnemy: true, roughTerrain: "да" }), RangeError, "roughTerrain не boolean");
  assert.throws(() => ripperChargeMove({ metres: 8, B: 4.5, towardEnemy: true }), RangeError, "B не целое");
  assert.throws(() => ripperChargeShot({ endsInEnemyMeleeReach: "да" }), RangeError, "endsInEnemyMeleeReach не boolean");
  assert.throws(() => neverDie({ category: "wounds", inCombat: "да", active: [], incapacitated: false, actionCheck: okND, fate: fate(2) }), RangeError, "inCombat не boolean");
  assert.throws(() => neverDie({ category: "wounds", inCombat: true, active: "wounds", incapacitated: false, actionCheck: okND, fate: fate(2) }), RangeError, "active не массив");
  assert.throws(() => neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: "да", actionCheck: okND, fate: fate(2) }), RangeError, "incapacitated не boolean");
});

/* ───────────── п. 5: «Быстрое выхватывание» [Ц9] (D-142 «г», B-009, кейсы 40–42) ───────────── */

test("OW-COMBAT-TALENTS-MISC кейс 40: quickDrawGrants — pistol/basic/одноручный ББ подходят; двуручный и тяжёлое — нет", () => {
  const grants = quickDrawGrants({ items: [
    { id: "LP", mode: "ranged", weaponClass: "pistol" },
    { id: "LG", mode: "ranged", weaponClass: "basic" },
    { id: "K", mode: "melee", oneHanded: true },
    { id: "E", mode: "melee", oneHanded: false }, // эвисцератор — двуручный цепной меч (Q-236)
    { id: "HB", mode: "ranged", weaponClass: "heavy" },
  ] });
  assert.deepEqual(grants, [
    { kind: "extraAction", id: "ready", type: "free", subtypes: ["misc"], item: "LP", source: "quickDraw" },
    { kind: "extraAction", id: "ready", type: "free", subtypes: ["misc"], item: "LG", source: "quickDraw" },
    { kind: "extraAction", id: "ready", type: "free", subtypes: ["misc"], item: "K", source: "quickDraw" },
  ], "40: гранты для LP, LG, K (по одному, source 'quickDraw'); для E и HB — нет");
});

test("OW-COMBAT-TALENTS-MISC кейс 41: ход с двумя свободными «Подготовками» по грантам — ok; вторая по тому же гранту — RangeError", () => {
  const grants = quickDrawGrants({ items: [{ id: "A", mode: "ranged", weaponClass: "pistol" }, { id: "B", mode: "ranged", weaponClass: "pistol" }] });
  // (а) ход [ready A, ready B, standardAttack, move (half)] — обе подготовки свободны, полный бюджет — атака (half) + move (half)
  const t = validateTurn({ actions: [
    { id: "ready", item: "A", grant: "quickDraw" },
    { id: "ready", item: "B", grant: "quickDraw" },
    { id: "standardAttack", mode: "melee" },
    { id: "move", type: "half" },
  ], grants });
  assert.deepEqual(t.errors.map((e) => e.code), [], "41а: validateTurn ok (обе подготовки свободны, ACTIONS п. 2.0(б), кейс 53d2)");
  // (б) второе ready A по тому же гранту — одна ссылка — одно действие
  assert.throws(() => validateTurn({ actions: [
    { id: "ready", item: "A", grant: "quickDraw" },
    { id: "ready", item: "B", grant: "quickDraw" },
    { id: "ready", item: "A", grant: "quickDraw" },
  ], grants }), RangeError, "41б: одна ссылка — одно действие (ACTIONS п. 2.0), RangeError");
});

test("OW-COMBAT-TALENTS-MISC кейс 42: quickDrawGrants — повтор id / без id / oneHanded не boolean — RangeError", () => {
  assert.throws(() => quickDrawGrants({ items: [{ id: "A", mode: "ranged", weaponClass: "pistol" }, { id: "A", mode: "melee", oneHanded: true }] }),
    RangeError, "42: повтор id");
  assert.throws(() => quickDrawGrants({ items: [{ mode: "melee", oneHanded: true }] }), RangeError, "42: без id");
  assert.throws(() => quickDrawGrants({ items: [{ id: "A", mode: "melee", oneHanded: "yes" }] }), RangeError, "42: oneHanded 'yes'");
  assert.throws(() => quickDrawGrants({ items: "A" }), RangeError, "42: items не массив");
});

test("OW-COMBAT-TALENTS-MISC B-064/B2 (Q-258): fireAdmission — attack и target строго записи", () => {
  // attack: null / массив — RangeError (раньше null молча давал «не огонь»)
  assert.throws(() => fireAdmission({ target: { immune: [] }, attack: null }), RangeError, "B2: attack null");
  assert.throws(() => fireAdmission({ target: { immune: [] }, attack: [] }), RangeError, "B2: attack массив");
  // target: массив (даже с immune) — RangeError
  assert.throws(() => fireAdmission({ target: Object.assign([], { immune: ["fire"] }), attack: {} }), RangeError, "B2: target массив");
  // Q-263 №2 (C-071): карточка задаёт { target, attack } без «необязательно» — отсутствие attack — RangeError
  // (замена прежнего допуска C-066, закреплённого ошибочно)
  assert.throws(() => fireAdmission({ target: { immune: ["fire"] } }), RangeError, "B2 (C-071): без attack — RangeError");
});

// Q-263 №2 (C-071): верхние аргументы-записи и формы полей — декорированные массивы и null — RangeError
test("OW-COMBAT-TALENTS-MISC B-064/Q-263 (C-071): верхние записи и поля — null/декорированный массив — RangeError", () => {
  assert.throws(() => fireAdmission(null), RangeError, "fireAdmission(null) — RangeError (не TypeError)");
  assert.throws(() => fireAdmission(Object.assign([], { target: { immune: [] }, attack: { flame: true } })),
    RangeError, "fireAdmission декорированный массив — RangeError");
  assert.throws(() => ripperChargeMove(null), RangeError, "ripperChargeMove(null) — RangeError");
  assert.throws(() => ripperChargeMove(Object.assign([], { metres: 1, B: 3, towardEnemy: true })),
    RangeError, "ripperChargeMove декорированный массив — RangeError");
  assert.throws(() => ripperChargeMove({ metres: 1, B: 3, towardEnemy: true, roughTerrain: true,
    agilityTest: Object.assign([], { success: true }) }), RangeError, "agilityTest-массив — RangeError (Q-263 №2)");
  assert.throws(() => ripperChargeMove({ metres: 1, B: 3, towardEnemy: true, roughTerrain: true, agilityTest: { success: "yes" } }),
    RangeError, "agilityTest.success не boolean — RangeError");
  assert.equal(ripperChargeMove({ metres: 1, B: 3, towardEnemy: true }).ok, true, "без roughTerrain — прежний путь");
  assert.throws(() => neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false,
    actionCheck: [], fate: { max: 1, value: 1, temporary: [] } }), RangeError, "actionCheck [] — RangeError");
  assert.throws(() => neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false,
    actionCheck: { ok: "no" }, fate: { max: 1, value: 1, temporary: [] } }), RangeError, "actionCheck.ok не boolean — RangeError");
  assert.throws(() => quickDrawGrants({ items: [Object.assign([], { id: "A", mode: "melee", oneHanded: true })] }),
    RangeError, "items[] декорированный массив — RangeError");
  assert.throws(() => quickDrawGrants(null), RangeError, "quickDrawGrants(null) — RangeError");
  assert.throws(() => fireAdmission({ target: { immune: ["fire"] }, attack: undefined }), RangeError,
    "отсутствие attack — RangeError (мутация «вернуть умолчание {}» падает здесь)");
});
