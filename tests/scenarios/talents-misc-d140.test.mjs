/**
 * T-012 — интеграционные сценарии отдельных боевых талантов в связке модулей (D-140 «а»–«д»,
 * D-141 «д», «е»; карточка OW-COMBAT-TALENTS-MISC, снимок fc0876ba, ревью Q-231). Живые импорты:
 * таланты — TALENTS-MISC (`ripperChargeGrant/Move/Shot`, `fireAdmission`, `neverDie`), ходы и
 * требования — ACTIONS (`validateTurn`, `attackTestModifiers`, `aimAfter`, `canReact`,
 * `canUseAction`, `canActOutOfTurn`), дистанция — MOVEMENT (`movementBase`, `movementRates`),
 * попадания очереди — BURST-HITS, конус — QUALITY-AREA, возгорание — QUALITY-ONHIT + FIRE,
 * судьба — FATE-хук через `neverDie`, усталость — FATIGUE, эффекты критов и эффективные
 * значения — CRITICAL-EFFECTS, урон характеристик — CHAR-DAMAGE, БВ — CHARACTERISTICS.
 * Ожидания — из тест-кейсов 1–39 карточки; не подгонять под код.
 * @rule OW-COMBAT-TALENTS-MISC
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ripperChargeGrant, ripperChargeMove, ripperChargeShot, fireAdmission, neverDie,
} from "../../system/module/data/talents-misc.mjs";
import { movementBase, movementRates } from "../../system/module/data/movement.mjs";
import {
  validateTurn, attackTestModifiers, aimAfter, canReact, canUseAction, canActOutOfTurn,
} from "../../system/module/data/actions.mjs";
import { burstHits } from "../../system/module/data/burst-hits.mjs";
import { sprayHits, resolveSprayDamage } from "../../system/module/data/quality-area.mjs";
import { flameIgnite } from "../../system/module/data/quality-onhit.mjs";
import { burningTurn } from "../../system/module/data/fire.mjs";
import {
  filterCritEffects, isSuppressed, effectiveChar, isEffectActive,
} from "../../system/module/data/critical-effects.mjs";
import { applyCharDamage, applyCharLoss, currentCharValue } from "../../system/module/data/char-damage.mjs";
import { applyFatigue, fatigueModifier, unconsciousMinutes } from "../../system/module/data/fatigue.mjs";
import { characteristicBonus } from "../../system/module/data/characteristics.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { OGRYN_PC, POTROSHITEL, HEAVY_STUBBER, GUARD_PC, PSYKER, FLAMER } from "./_fixtures.mjs";

const vals = (mods) => mods.map((m) => m.value);
const AC_OK = { ok: true }; // результат validateTurn свободного действия «other» — см. сценарий 3
const GUARD_CAPS = [{ source: "guardian", cap: "all" }];

/* ───────────── 1: «Огневой натиск» целиком (D-140 «а», D-141 «е»; кейсы 1–7, 27, 28) ───────────── */

test("SCN-T-012-1: грант натиска — дистанция, очередь на +0, требования, пересечённая местность", () => {
  // Кейс 1: грант хода (п. 1.1)
  assert.deepEqual(ripperChargeGrant(), {
    kind: "extraAction", id: "ripperCharge", type: "full", subtypes: ["move"], source: "ripperCharge",
  }, "1: перемещение без подтипа attack");
  // Профиль огрин: БЛ = Бонус Ловкости 33 = 3, Размер 5 → B 4 (MOVEMENT)
  const B = movementBase(characteristicBonus(OGRYN_PC.ag), OGRYN_PC.size);
  assert.equal(B, 4, "1: B = БЛ + (размер − 4) = 4");
  assert.equal(movementRates(B).charge, 12, "1: натиск 3B = 12");
  // Кейсы 1–3: дистанция
  assert.deepEqual(ripperChargeMove({ metres: 8, B, towardEnemy: true }), { ok: true, metres: 8 }, "1: 8 ≤ 12");
  assert.deepEqual(ripperChargeMove({ metres: 13, B, towardEnemy: true }), { ok: false, code: "TOO_FAR" }, "2: 13 > 12");
  assert.deepEqual(ripperChargeMove({ metres: 12, B, towardEnemy: true }), { ok: true, metres: 12 }, "2: ровно натиск");
  assert.deepEqual(ripperChargeMove({ metres: 2, B, towardEnemy: true }), { ok: true, metres: 2 }, "2: минимума 4 м нет (D-140 «а»)");
  assert.deepEqual(ripperChargeMove({ metres: 2, B, towardEnemy: false }), { ok: false, code: "NOT_TOWARD_ENEMY" },
    "3: только к врагу [Ц1]");
  // Кейс 2: гвардеец БЛ 3 → B 3, натиск 9
  const gB = movementBase(characteristicBonus(GUARD_PC.ag), 4);
  assert.equal(movementRates(gB).charge, 9, "2: гвардеец — натиск 9");
  assert.deepEqual(ripperChargeMove({ metres: 10, B: gB, towardEnemy: true }), { ok: false, code: "TOO_FAR" },
    "2: 10 > 9");
  // Кейс 4: очередь и потраченное полное действие
  const shotIn = ripperChargeShot({ endsInEnemyMeleeReach: true });
  assert.deepEqual(shotIn, { grant: null, reason: "IN_MELEE_REACH" }, "4: в досягаемости врага очереди нет [Ц1]");
  const charge = ripperChargeGrant();
  assert.equal(validateTurn({ actions: [{ id: "ripperCharge", grant: "ripperCharge" }], grants: [charge] }).ok, true,
    "4: полное действие натиска потрачено");
  // Кейс 1: очередь по гранту и ход целиком
  const shotG = ripperChargeShot({ endsInEnemyMeleeReach: false }).grant;
  assert.deepEqual(shotG, {
    kind: "extraAction", id: "fullAuto", type: "free", subtypes: ["attack", "ranged"],
    source: "ripperChargeShot", testMod: 0,
  }, "1: свободная длинная очередь на +0 [Ц1]");
  const moveAction = { id: "ripperCharge", grant: "ripperCharge" };
  const shotAction = { id: "fullAuto", grant: "ripperChargeShot" };
  assert.equal(validateTurn({ actions: [moveAction, shotAction], grants: [charge, shotG] }).ok, true,
    "1: ход [полное, свободная очередь] — validateTurn ok");
  // Кейс 5: бюджет и лимит подтипов (ACTIONS п. 2, 4)
  assert.deepEqual(validateTurn({ actions: [moveAction, { id: "standardAttack", mode: "melee" }], grants: [charge, shotG] }).errors,
    [{ code: "FULL_PLUS_HALF" }], "5: полное + частичное");
  const otherG = { kind: "extraAction", id: "standardAttack", type: "free", subtypes: ["attack", "melee"], source: "other" };
  assert.deepEqual(
    validateTurn({
      actions: [moveAction, shotAction, { id: "standardAttack", mode: "melee", grant: "other" }],
      grants: [charge, shotG, otherG],
    }).errors,
    [{ code: "ATTACK_LIMIT" }], "5: две атаки в ходу");
  // Кейс 1: модификатор действия — 0 вместо −10, цель 25 (не 15)
  const qMods = attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: shotG.testMod });
  assert.deepEqual(qMods, [{ source: "action", value: 0 }], "1: grantTestMod 0 вместо −10 (ACTIONS п. 4.1)");
  assert.equal(testTarget(OGRYN_PC.db, vals(qMods)).target, OGRYN_PC.db, "1: цель 25 до прочих модификаторов");
  // Кейс 6: прицел сброшен перемещением (ACTIONS п. 4.2)
  assert.deepEqual(aimAfter({ aim: 20, overwatch: false }, { kind: "action", id: "ripperCharge", attack: false }),
    { aim: null, overwatch: false, aimApplied: 0 }, "6: не-свободное действие без подтипа attack — прицел сброшен");
  assert.deepEqual(aimAfter({ aim: 10, overwatch: false }, { kind: "aim", value: 20 }),
    { aim: 20, overwatch: false, aimApplied: 0 }, "28: вместо очереди — прицел (грант снят вызывающей стороной)");
  // Кейс 7: тяжёлое оружие без установки (ACTIONS п. 5)
  assert.deepEqual(canUseAction("fullAuto", { weapon: HEAVY_STUBBER }),
    { ok: false, code: "REQUIREMENT", reason: "heavyUnbraced" }, "7: без гранта «Бугрящихся бицепсов» — REQUIREMENT");
  assert.equal(canUseAction("fullAuto", { weapon: HEAVY_STUBBER, grants: [{ kind: "heavyBurstUnbraced", source: "biceps" }] }).ok,
    true, "7: с грантом heavyBurstUnbraced — допустимо");
  assert.deepEqual(
    attackTestModifiers({ id: "fullAuto", mode: "ranged", grantTestMod: 0, heavy: true, braced: false, grants: [{ kind: "heavyBurstUnbraced", source: "biceps" }] }),
    [{ source: "action", value: 0 }], "7: без −30 неустановленного тяжёлого");
  // Кейс 28: реакция в свой ход и чужие действия (ACTIONS п. 3)
  assert.deepEqual(canReact({ grants: [shotG], ownTurn: true }, { kind: "evasion" }),
    { ok: false, code: "OWN_TURN" }, "28: обычное избегание в свой ход недопустимо (без гранта ownTurn)");
  assert.equal(ripperChargeShot({ endsInEnemyMeleeReach: false }).grant.source, "ripperChargeShot",
    "28: чужой выстрел грант не снимает — очередь всё ещё доступна");
  assert.equal(validateTurn({ actions: [moveAction, shotAction], grants: [charge, shotG] }).ok, true,
    "28: грант действует — очередь ok");
  assert.deepEqual(validateTurn({ actions: [moveAction, { id: "fullAuto" }], grants: [charge] }).errors,
    [{ code: "FULL_PLUS_HALF" }], "28: без гранта очередь не свободна — грант сгорел");
  // Кейс 27: пересечённая местность (D-141 «е»)
  const roughCharge = movementRates(B, { difficultTerrain: true }).charge;
  assert.equal(roughCharge, 6, "27: дистанция × ½ = 6");
  const roughOk = ripperChargeMove({ metres: 6, B, towardEnemy: true, roughTerrain: true, agilityTest: { success: true } });
  assert.deepEqual(roughOk, { ok: true, metres: 6 }, "27: 6 ≤ 6 — прошло");
  assert.deepEqual(ripperChargeMove({ metres: 7, B, towardEnemy: true, roughTerrain: true, agilityTest: { success: true } }),
    { ok: false, code: "TOO_FAR" }, "27: 7 > 6");
  const fell = ripperChargeMove({ metres: 6, B, towardEnemy: true, roughTerrain: true, agilityTest: { success: false } });
  assert.deepEqual(fell, { ok: true, metres: 6, fell: true }, "27: провал — падение, натиск сорван");
  // Допущение 2: при падении p. 1.3 не вызывается — свободной очереди нет
  const afterFell = fell.fell ? null : ripperChargeShot({ endsInEnemyMeleeReach: false });
  assert.equal(afterFell, null, "27: очереди нет");
  assert.notEqual(ripperChargeShot({ endsInEnemyMeleeReach: false }).grant, null, "27: успех — очередь как обычно");
  // Попадания очереди (BURST-HITS): длинная очередь — СУ, не больше RoF
  const target = testTarget(OGRYN_PC.db, vals(qMods)).target;
  assert.deepEqual(burstHits({ mode: "full", rof: POTROSHITEL.rof.full, roll: 10, target }),
    { success: true, dos: 2, jammed: false, hits: 2, rof: 6, storm: false }, "1: бросок 10 → 2 попадания");
  assert.equal(burstHits({ mode: "full", rof: POTROSHITEL.rof.full, roll: 45, target }).hits, 0, "1: провал — 0 попаданий");
});

/* ───────────── 2: «Несгораемый» под огнём (D-140 «б»; кейсы 8–13) ───────────── */

test("SCN-T-012-2: FIRE_IMMUNE отсекает попадание до зоны и урона, соседи горят как обычно", () => {
  // Кейсы 8–10: допуск урона (п. 2.2)
  assert.deepEqual(fireAdmission({ target: { immune: ["fire"] }, attack: { flame: true } }),
    { admitted: false, reason: "FIRE_IMMUNE" }, "8: огнемёт — без урона и эффектов");
  assert.deepEqual(fireAdmission({ target: { immune: ["fire"] }, attack: { flame: true } }),
    { admitted: false, reason: "FIRE_IMMUNE" }, "9: инферно-болт (взрывной) — тоже");
  assert.deepEqual(fireAdmission({ target: { immune: ["fire"] }, attack: {} }),
    { admitted: true, reason: null }, "9: обычный болт — допуск");
  assert.deepEqual(fireAdmission({ target: { immune: ["fire"] }, attack: { psychicFire: true } }),
    { admitted: false, reason: "FIRE_IMMUNE" }, "10: огненная психосила — FIRE_IMMUNE");
  assert.deepEqual(fireAdmission({ target: { immune: [] }, attack: { flame: true } }),
    { admitted: true, reason: null }, "10: гвардеец без иммунитета — допуск");
  // Кейс 11: конус огнемёта — сначала получатель, потом допуск (п. 2.3)
  const spray = sprayHits({ length: 10, targets: [
    { id: "psy", distance: 5, roll: 95, ag: PSYKER.ag },
    { id: "guard", distance: 6, roll: 90, ag: GUARD_PC.ag },
  ] });
  assert.deepEqual(spray.hits.map((h) => h.id), ["psy", "guard"], "11: оба задеты (провалили тест Ловкости)");
  const targets = { psy: PSYKER, guard: { immune: [] } };
  const admittedHits = spray.hits.filter((h) => fireAdmission({ target: targets[h.id], attack: { flame: true } }).admitted);
  assert.deepEqual(admittedHits.map((h) => h.id), ["guard"], "11: псайкер отсечён FIRE_IMMUNE до урона");
  const sprayDmg = resolveSprayDamage({ hits: admittedHits, baseDice: [8], flat: FLAMER.damage.flat, weapon: FLAMER, grants: {} });
  assert.deepEqual(sprayDmg.raws, [{ id: "guard", raw: 12, values: [8], faces: [8], replaced: false }],
    "11: урон только гвардейцу — 8 + 4 = 12");
  const ignite = flameIgnite({ hit: true, flame: true, t: GUARD_PC.wp, roll: 40, burning: null, immune: [] });
  assert.equal(ignite.test.target, GUARD_PC.wp, "11: тест возгорания — средний (+0) по СВ");
  assert.equal(ignite.test.success, false, "11: бросок 40 — провал");
  assert.equal(ignite.applied, true, "11: гвардеец загорелся");
  assert.deepEqual(ignite.burning.sources, ["weapon"], "11: состояние возгорания наложено");
  assert.deepEqual(fireAdmission({ target: PSYKER, attack: { flame: true } }),
    { admitted: false, reason: "FIRE_IMMUNE" }, "11: псайкер — ни урона, ни теста возгорания");
  // Кейс 12: крит от неогненного попадания — строка действует без ignite (CRITICAL п. 6)
  assert.deepEqual(
    filterCritEffects([{ kind: "ignite", source: "crit" }, { kind: "testPenalty", value: -10, source: "crit" }], { fireproof: true }),
    [{ kind: "testPenalty", value: -10, source: "crit" }], "12: ignite отфильтрован, остальная строка действует");
  // Кейс 13: контракт
  assert.throws(() => fireAdmission({ target: { immune: ["fire"] }, attack: { flame: "yes" } }), RangeError, "13: flame не boolean");
  assert.throws(() => fireAdmission({ target: { immune: "fire" }, attack: { flame: true } }), RangeError, "13: immune не массив");
});

/* ───────────── 3: «Неубиваемый» в бою (D-140 «в», «г», D-141 «д»; кейсы 14–18, 20, 21, 29–33, 36, 38, 39) ───────────── */

test("SCN-T-012-3: одно очко — одна категория; подавление эффектов и значение на начало боя", () => {
  const fate2 = { max: 2, value: 2, temporary: [] };
  const penalty = { kind: "testPenalty", value: -20, source: "crit", duration: "permanent" };
  const limb = { kind: "limbBroken", limb: "arm", source: "crit" };
  // Кейс 14: трата на ранения
  const nd14 = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2 });
  assert.equal(nd14.ok, true, "14: ok");
  assert.equal(nd14.fate.value, 1, "14: очков 1");
  assert.equal(nd14.deducted, true, "14: очко списано");
  assert.deepEqual(nd14.grant, { kind: "neverDie", category: "wounds", until: "endOfCombat" }, "14: грант до конца боя");
  // Экземпляры хранятся и не действуют (подавление, не фильтр)
  assert.equal(isSuppressed(penalty, { neverDie: { wounds: true } }), true, "14: штраф к тестам подавлен");
  assert.equal(isSuppressed(limb, { neverDie: { wounds: true } }), true, "14: сломанная конечность подавлена");
  assert.deepEqual([isSuppressed(penalty, {}), isSuppressed(limb, {})], [false, false],
    "14: без гранта действуют — эффекты не стираются, сроки идут");
  // Кейс 15: значение на начало боя (D-141 «д»)
  const ag40 = applyCharDamage({ base: 40, permLoss: 0, damage: 0 }, 3);
  assert.equal(currentCharValue(ag40), 37, "15: damage 3 записан");
  assert.equal(effectiveChar(ag40, { neverDieWounds: true, combatStart: 40 }), 40, "15: для тестов Лов 40");
  assert.equal(isSuppressed({ kind: "bleeding", source: "crit" }, { neverDie: { wounds: true } }), false,
    "15: кровотечение действует [Ц4]");
  assert.equal(isSuppressed({ kind: "prone", source: "crit" }, { neverDie: { wounds: true } }), false,
    "15: prone действует");
  // Кейс 16: ампутация — как обычно; беспамятство — подавлено, после боя остаток срока
  assert.equal(isSuppressed({ kind: "amputation", limb: "hand", source: "crit" }, { neverDie: { wounds: true } }), false,
    "16: утрата части тела не предотвращается");
  const unc = { kind: "unconscious", source: "crit", duration: { minutes: 10 }, appliedAt: { minutes: 0 } };
  assert.equal(isSuppressed(unc, { neverDie: { wounds: true } }), true, "16: в сознании до конца боя");
  assert.equal(isSuppressed(unc, {}), false, "16: после боя — оставшийся срок действует");
  // Кейс 17: повтор и вторая категория
  const ndRepeat = neverDie({ category: "wounds", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: AC_OK, fate: nd14.fate });
  assert.deepEqual(ndRepeat, { ok: false, code: "ALREADY_ACTIVE" }, "17: ALREADY_ACTIVE без траты");
  assert.equal(ndRepeat.fate, undefined, "17: очко не тронуто");
  const ndStun = neverDie({ category: "stun", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: AC_OK, fate: nd14.fate });
  assert.equal(ndStun.ok, true, "17: другая категория — отдельная трата");
  assert.equal(ndStun.fate.value, 0, "17: очков 0");
  // Кейс 18: оглушение подавлено, сроки идут
  const stunI = { id: "s1", kind: "stun", source: "quality", duration: { rounds: 2 }, appliedAt: { round: 1, turnOf: "X" }, targetId: "X" };
  assert.equal(isSuppressed(stunI, { neverDie: { stun: true } }), true, "18: подавлено — персонаж действует");
  assert.equal(isEffectActive(stunI, { round: 2, order: ["X"], current: "X" }), true,
    "18: сроки идут, пока грант активен");
  // Кейс 20: границы
  assert.deepEqual(neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: { max: 2, value: 0, temporary: [] } }),
    { ok: false, code: "NO_FATE" }, "20: без очков");
  assert.deepEqual(neverDie({ category: "wounds", inCombat: false, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2 }),
    { ok: false, code: "NOT_IN_COMBAT" }, "20: вне боя");
  assert.throws(() => neverDie({ category: "fear", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2 }),
    RangeError, "20: иная категория");
  assert.throws(() => neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, fate: fate2 }),
    RangeError, "20: без actionCheck");
  // Кейс 21: смерть не предотвращается [Ц4]
  assert.equal(isSuppressed({ kind: "death", source: "crit" }, { neverDie: { wounds: true } }), false, "21: death — как обычно");
  assert.equal(isSuppressed({ kind: "woundsDamage", source: "crit" }, { neverDie: { wounds: true } }), false,
    "21: урон ран не предотвращается");
  // Кейс 29: трата — свободное действие (ACTIONS п. 2, 2a)
  const capped = validateTurn({ actions: [{ id: "other", type: "free", subtypes: [] }], actionCaps: GUARD_CAPS });
  assert.deepEqual(capped.errors, [{ code: "CAPPED" }], "29: долг «Спасителя» закрывает ход");
  const ndCapTurn = neverDie({ category: "stun", inCombat: true, active: [], incapacitated: false, actionCheck: capped, fate: fate2 });
  assert.deepEqual({ ok: ndCapTurn.ok, code: ndCapTurn.code, value: ndCapTurn.fate?.value },
    { ok: false, code: "CAPPED", value: undefined }, "29: в свой ход — CAPPED, очков 2");
  assert.deepEqual(canActOutOfTurn({ actionCaps: GUARD_CAPS }), { ok: false, code: "CAPPED" }, "29: вне хода — долг действует");
  const ndCapOot = neverDie({ category: "stun", inCombat: true, active: [], incapacitated: false, actionCheck: canActOutOfTurn({ actionCaps: GUARD_CAPS }), fate: fate2 });
  assert.deepEqual({ ok: ndCapOot.ok, code: ndCapOot.code }, { ok: false, code: "CAPPED" }, "29: CAPPED, очков 2");
  // Кейс 30: хук «трата без расхода» (D-030)
  const nd30a = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2, thresholds: [9, 10], d10: 9 });
  assert.deepEqual([nd30a.ok, nd30a.deducted, nd30a.rolled, nd30a.fate.value], [true, false, true, 2],
    "30: к10 9 ≥ порога — очко не списано, грант выдан");
  const nd30b = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2, thresholds: [9, 10], d10: 4 });
  assert.deepEqual([nd30b.ok, nd30b.deducted, nd30b.fate.value], [true, true, 1], "30: к10 4 — списано");
  assert.deepEqual(neverDie({ category: "wounds", inCombat: true, active: ["wounds"], incapacitated: false, actionCheck: AC_OK, fate: nd30b.fate }),
    { ok: false, code: "ALREADY_ACTIVE" }, "30: повтор — без броска");
  // Кейс 31 (D-141 «д»): потери прежних боёв действуют
  const ag31 = applyCharLoss({ base: 33, permLoss: 0, damage: 0 }, 5); // до боя: current 28 = combatStart
  assert.equal(currentCharValue(ag31), 28, "31: current 28 до боя");
  const ag31b = applyCharDamage(ag31, 4);
  assert.equal(currentCharValue(ag31b), 24, "31: в бою current 24");
  assert.equal(effectiveChar(ag31b, { neverDieWounds: true, combatStart: 28 }), 28, "31: тест Лов от 28, не 24");
  assert.equal(effectiveChar(ag31b, { neverDieWounds: false, combatStart: 28 }), 24, "31: после боя — 24");
  // Кейс 32: charHalve вверх
  const ag32 = applyCharLoss({ base: 40, permLoss: 0, damage: 0 }, 5);
  assert.equal(currentCharValue(ag32, { halved: true }), 18, "32: ⌈35/2⌉ = 18");
  assert.equal(effectiveChar(ag32, { neverDieWounds: true, combatStart: 40, halved: true }), 40, "32: для тестов 40");
  // Кейс 33: Вын 0 — смерть по фактическому значению
  const t30 = applyCharDamage({ base: 30, permLoss: 0, damage: 0 }, 30);
  assert.equal(currentCharValue(t30), 0, "33: фактическое значение 0 → смерть (Таблица 8-6)");
  assert.equal(effectiveChar(t30, { neverDieWounds: true, combatStart: 30 }), 30, "33: для тестов 30");
  // Кейс 36: incapacitated считает вызывающая сторона (п. 3.1.4)
  const ndInc1 = neverDie({ category: "fatigue", inCombat: true, active: [], incapacitated: true, actionCheck: canActOutOfTurn({ actionCaps: [] }), fate: fate2 });
  assert.deepEqual({ ok: ndInc1.ok, code: ndInc1.code, value: ndInc1.fate?.value },
    { ok: false, code: "INCAPACITATED", value: undefined }, "36: без сознания от усталости — без траты и броска");
  const stunNoGrant = isSuppressed(stunI, {}); // оглушение неподавлено → действует → incapacitated
  const ndInc2 = neverDie({ category: "stun", inCombat: true, active: [], incapacitated: !stunNoGrant, actionCheck: canActOutOfTurn({ actionCaps: [] }), fate: fate2 });
  assert.deepEqual({ suppressed: stunNoGrant, ok: ndInc2.ok, code: ndInc2.code },
    { suppressed: false, ok: false, code: "INCAPACITATED" }, "36: неподавленное оглушение — INCAPACITATED");
  const stunSuppressed = isSuppressed(stunI, { neverDie: { stun: true } }); // ранее выдан грант stun
  const ndInc3 = neverDie({ category: "wounds", inCombat: true, active: ["stun"], incapacitated: !stunSuppressed, actionCheck: canActOutOfTurn({ actionCaps: [] }), fate: fate2 });
  assert.deepEqual({ suppressed: stunSuppressed, ok: ndInc3.ok, value: ndInc3.fate?.value },
    { suppressed: true, ok: true, value: 1 }, "36: подавленное оглушение не мешает — очков 1");
  // Кейс 38: два хука подряд, порог остался
  const nd38a = neverDie({ category: "wounds", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2, thresholds: [9, 10], d10: 9 });
  assert.equal(nd38a.fate.value, 2, "38: к10 9 — очков 2");
  const nd38b = neverDie({ category: "stun", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: nd38a.fate, thresholds: [9], d10: 8 });
  assert.deepEqual([nd38b.ok, nd38b.deducted, nd38b.fate.value], [true, true, 1], "38: к10 8 < 9 — очков 1");
  // Кейс 39: кататония — не запрет (Q-227 B1), паралич — запрет
  const nd39a = neverDie({ category: "fatigue", inCombat: true, active: [], incapacitated: false, actionCheck: AC_OK, fate: fate2 });
  assert.deepEqual([nd39a.ok, nd39a.fate.value], [true, 1], "39: кататония Товарищества 0 — не мешает, очков 1");
  const nd39b = neverDie({ category: "fatigue", inCombat: true, active: [], incapacitated: true, actionCheck: AC_OK, fate: fate2 });
  assert.deepEqual([nd39b.ok, nd39b.code, nd39b.fate?.value], [false, "INCAPACITATED", undefined], "39: Лов 0 (паралич) — INCAPACITATED, очков 2");
});

/* ───────────── 4: конец боя (D-140 «г», допущение 6; кейсы 19, 34, 37) ───────────── */

test("SCN-T-012-4: снятие грантов → БВ по фактической Выносливости → applyFatigue, сроки шли", () => {
  // Кейс 19: «Неубиваемый» (усталость) — модификатор 0, сознание до конца боя
  assert.equal(fatigueModifier(5, { neverDie: true }), 0, "19: модификатор 0");
  assert.deepEqual(applyFatigue(3, 5, 0, { neverDie: true }), { fatigue: 5, unconscious: false }, "19: сознание не теряет");
  // По окончании боя гранты сняты — обычное правило FATIGUE
  assert.deepEqual(applyFatigue(3, 4, 0), { fatigue: 4, unconscious: true, minutes: 7, wakeFatigue: 3 },
    "19: max(1, 10 − 3) = 7 мин, пробуждение с усталостью 3");
  // Кейс 34: «Вкус пепла» — беспамятство вдвое
  assert.deepEqual(applyFatigue(3, 4, 0, { tasteOfAsh: true }),
    { fatigue: 4, unconscious: true, minutes: 14, wakeFatigue: 3 }, "34: 2 × 7 = 14 мин");
  // Кейс 37: сначала гранты сняты, затем БВ от фактической Выносливости
  const tb = characteristicBonus(25); // Вын current 25 после снятия грантов wounds/fatigue
  assert.equal(tb, 2, "37: БВ 2");
  assert.deepEqual(applyFatigue(tb, 3, 0), { fatigue: 3, unconscious: true, minutes: 8, wakeFatigue: 2 },
    "37: max(1, 10 − 2) = 8 мин, пробуждение с 2");
  // Эффекты критов снова действуют; их сроки шли в бою
  const penalty = { kind: "testPenalty", value: -20, source: "crit", duration: "permanent" };
  assert.equal(isSuppressed(penalty, {}), false, "37: после снятия гранта штраф действует");
  const unc = { kind: "unconscious", source: "crit", duration: { minutes: 10 }, appliedAt: { minutes: 0 }, targetId: "X" };
  assert.equal(isEffectActive(unc, { round: 1, order: ["X"], current: "X", minutes: 5 }), true,
    "37: срок шёл в бою — остаток 5 из 10 минут");
});

/* ───────────── 5: «Вкус пепла» и горение (D-140 «д»; кейсы 22–26, 35) ───────────── */

test("SCN-T-012-5: −20 и беспамятство ×2 при неизменном пороге; горение с флагами", () => {
  // Кейсы 22–26: эффекты усталости (FATIGUE)
  assert.deepEqual([fatigueModifier(1, { tasteOfAsh: true }), fatigueModifier(0, { tasteOfAsh: true })],
    [-20, 0], "22: −20 при усталости ≥ 1, иначе 0");
  assert.equal(unconsciousMinutes(3, { tasteOfAsh: true }), 14, "23: 2 × 7 = 14 мин");
  assert.equal(unconsciousMinutes(10, { tasteOfAsh: true }), 2, "24: 2 × max(1, 0) = 2 мин (D-019)");
  assert.equal(fatigueModifier(2, { tasteOfAsh: true, tireless: true }), 0, "25: «Неутомимый» — 0");
  assert.equal(fatigueModifier(5, { tasteOfAsh: true, neverDie: true }), 0, "25: «Неубиваемый» (усталость) — 0");
  assert.deepEqual(applyFatigue(3, 5, 0, { neverDie: true }), { fatigue: 5, unconscious: false },
    "25: и в сознании до конца боя");
  assert.equal(fatigueModifier(3, { tasteOfAsh: true }), -20, "26: штраф удвоен");
  assert.deepEqual(applyFatigue(3, 3, 0, { tasteOfAsh: true }), { fatigue: 3, unconscious: false },
    "26: порог fatigue > Т не меняется — в сознании");
  // Кейс 35: горящий гвардеец (FIRE кейс 21i: СВ 25, БВ 3, усталость 0 → 1)
  const burning = { sources: ["promethium"], flame: true, mods: { extraDamage: [], wpMod: 0, extinguishBase: -20 } };
  const wounds = { max: 10, damage: 0, crit: 0 };
  const base = { burning, d10: 7, wounds, tb: GUARD_PC.tb, fatigue: 0, canAct: true, wp: GUARD_PC.wp };
  const b1 = burningTurn({ ...base, wpRoll: 10, directionD10: 3, tasteOfAsh: true });
  assert.equal(b1.wp.target, 5, "35а: цель 25 − 20 = 5");
  assert.equal(b1.wp.success, false, "35а: бросок 10 — провал");
  assert.equal(b1.wp.panic.action.id, "run", "35а: паника — «Бег»");
  assert.equal(b1.wp.panic.turnLost, false, "35а: ход не потерян");
  assert.deepEqual(b1.fatigue, { fatigue: 1, unconscious: false }, "35а: усталость +1");
  assert.deepEqual([b1.damage.raw, b1.damage.n, b1.damage.normal], [7, 4, 4], "35а: 7 − 0 − БВ 3 = 4 урона");
  const b2 = burningTurn({ ...base, wpRoll: 20, neverDie: true });
  assert.equal(b2.wp.target, GUARD_PC.wp, "35б: модификатор 0 («Неубиваемый» приоритетнее)");
  assert.equal(b2.wp.success, true, "35б: бросок 20 — успех, паники нет");
  assert.equal("panic" in b2.wp, false, "35б: без паники");
  assert.deepEqual(b2.fatigue, { fatigue: 1, unconscious: false }, "35б: усталость +1, сознание сохраняет");
});
