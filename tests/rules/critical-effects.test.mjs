/**
 * Тест-кейсы карточки OW-COMBAT-CRITICAL, пп. 4–6 (длительность, накопление, фильтры, подавление).
 * Ожидаемые значения — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { sumModifiers } from "../../system/module/dice/modifiers.mjs";
import { applyCharDamage, currentCharValue } from "../../system/module/data/char-damage.mjs";
import { critRowEffects, rollEffectDice } from "../../system/module/data/crit-rows.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import {
  effectCategory, filterCritEffects, settleCritEffects, isSuppressed,
  roundEndPoint, isEffectActive, exclusiveGroup, effectiveInstances, critTestPenalties, effectiveChar,
  extraAttackAllowed, recurringRiskStep
} from "../../system/module/data/critical-effects.mjs";
import { zeroCharEffect } from "../../system/module/data/char-damage.mjs";

const T = { char: "t", mod: 0 };
const kinds = (list) => list.map((e) => e.kind);
const decideAll = (outcome) => () => outcome;

test("OW-COMBAT-CRITICAL: категории словаря п. 5", () => {
  assert.equal(effectCategory({ kind: "stun" }), "stun");
  assert.equal(effectCategory({ kind: "amputation" }), "limbLoss");
  assert.equal(effectCategory({ kind: "charLoss" }), "char");
  assert.equal(effectCategory({ kind: "knockback" }), "move");
  assert.equal(effectCategory({ kind: "narrative" }), null);
  assert.throws(() => effectCategory({ kind: "testOrElse" }), RangeError);
  assert.throws(() => effectCategory({ kind: "teleport" }), RangeError);
});

test("OW-COMBAT-CRITICAL: кейс 19 («Порождение кошмаров»)", () => {
  const f = { nightmare: true };
  assert.deepEqual(kinds(filterCritEffects([{ kind: "bleeding" }, { kind: "death" }], f)), ["death"], "строка с death");
  const testOrDeath = [{ kind: "prone" }, { kind: "testOrElse", test: T, onFail: [{ kind: "death" }], onSuccess: [{ kind: "stun", duration: { rounds: 1 } }] }];
  const filtered = filterCritEffects(testOrDeath, f);
  assert.deepEqual(kinds(settleCritEffects(filtered, decideAll({ success: false }), () => {})), ["death"], "провал — смерть");
  assert.deepEqual(settleCritEffects(filtered, decideAll({ success: true }), () => {}), [], "успех — вся строка игнорируется");
  assert.deepEqual(filterCritEffects([{ kind: "stun" }, { kind: "fatigue", amount: 1 }], f), [], "строка без смерти");
  const row = [{ kind: "stun" }, { kind: "fatigue", amount: 1 }];
  assert.deepEqual(filterCritEffects(row, { ...f, attack: { forceWeapon: true } }), row, "психосиловое оружие — применяется");
  assert.deepEqual(filterCritEffects(row, { ...f, attack: { psychic: true } }), row);
  assert.deepEqual(filterCritEffects(row, { ...f, attack: { sanctified: true } }), row);
});

test("OW-COMBAT-CRITICAL: кейсы 20, 32, 33, 38 («Долг превыше рассудка», рекурсивно)", () => {
  const duty = { dutyBeyondReason: true };
  // 8-11/7: ампутация руки вне ветвей (D-094 «а»), тест или смерть; при успехе оглушение, усталость, кровотечение
  const row20 = [
    { kind: "amputation", part: "arm" },
    { kind: "testOrElse", test: T, onFail: [{ kind: "death" }],
      onSuccess: [{ kind: "stun", duration: { rounds: 4 } }, { kind: "fatigue", amount: 3 }, { kind: "bleeding" }] },
  ];
  const f20 = filterCritEffects(row20, duty);
  assert.deepEqual(kinds(settleCritEffects(f20, decideAll({ success: false }), () => {})), ["amputation", "death"], "20: бросок 36");
  assert.deepEqual(kinds(settleCritEffects(f20, decideAll({ success: true }), () => {})), ["amputation"], "20: бросок 35");

  const row32 = [{ kind: "limbLossTest", part: "arm", mod: 0, onSuccess: [{ kind: "charLoss", char: "bs", amount: 1 }] }];
  const f32 = filterCritEffects(row32, duty);
  assert.deepEqual(settleCritEffects(f32, decideAll({ success: false }), () => {}), [{ kind: "limbLossProcedure", part: "arm" }], "32: провал — процедура ампутации (CONDITIONS п. 3)");
  assert.deepEqual(settleCritEffects(f32, decideAll({ success: true }), () => {}), [], "32: успех — ничего");
  // без фильтров успех — «Бесполезные конечности» и onSuccess
  assert.deepEqual(kinds(settleCritEffects(row32, decideAll({ success: true }), () => {})), ["limbUseless", "charLoss"]);

  const row33 = [{ kind: "limbLossTest", part: "hand", mod: 10, onSuccess: [{ kind: "charLoss", char: "ws", amount: 1 }, { kind: "charLoss", char: "bs", amount: 1 }] }];
  const f33 = filterCritEffects(row33, duty);
  assert.deepEqual(settleCritEffects(f33, decideAll({ success: false }), () => {}), [{ kind: "limbLossProcedure", part: "hand" }], "33: потеря кисти");
  assert.deepEqual(settleCritEffects(f33, decideAll({ success: true }), () => {}), [], "33: успех — ничего");

  // 8-14/7: потеря ноги только в ветви успеха
  const row38 = [{ kind: "testOrElse", test: T, onFail: [{ kind: "death" }],
    onSuccess: [{ kind: "stun" }, { kind: "fatigue", amount: 2 }, { kind: "bleeding" }, { kind: "amputation", part: "leg" }] }];
  const f38 = filterCritEffects(row38, duty);
  assert.deepEqual(kinds(settleCritEffects(f38, decideAll({ success: false }), () => {})), ["death"], "38: бросок 36");
  assert.deepEqual(settleCritEffects(f38, decideAll({ success: true }), () => {}), [{ kind: "amputation", part: "leg" }], "38: бросок 35");

  // 20a (B-018): 8-10/9 — ампутация ноги вне ветвей + тест Выносливости или смерть (D-094 «а», ветвь «б»)
  const row20a = critRowEffects({ tableId: "table-8-10", row: 9, applicationId: "ce-20a" }, { zone: "rightLeg" });
  const f20a = filterCritEffects(row20a, duty);
  assert.deepEqual(kinds(settleCritEffects(f20a, decideAll({ success: false }), () => {})), ["amputation", "death"], "20a: провал теста Т — ампутация и смерть");
  assert.deepEqual(kinds(settleCritEffects(f20a, decideAll({ success: true }), () => {})), ["amputation"], "20a: успех теста Т — только ампутация");

  // ignite остаётся при «Долге превыше рассудка»
  assert.deepEqual(kinds(filterCritEffects([{ kind: "ignite" }, { kind: "prone" }], duty)), ["ignite"]);
});

test("OW-COMBAT-CRITICAL: кейсы 21, 33 («Несгораемый»), «Полевая казнь», пустые ветви без броска", () => {
  // 8-8/5: сбит с ног; тест Выносливости или оглушение; тест Ловкости на возгорание
  const row21 = [{ kind: "prone" }, { kind: "testOrElse", test: T, onFail: [{ kind: "stun" }], onSuccess: [] }, { kind: "ignite", test: { char: "ag", mod: 0 } }];
  assert.deepEqual(kinds(filterCritEffects(row21, { fireproof: true })), ["prone", "testOrElse"], "21");

  const row33b = [{ kind: "testOrElse", test: T, onFail: [{ kind: "chance", pct: 50, per: "once", effects: [{ kind: "ignite" }] }, { kind: "stun" }], onSuccess: [] }];
  const f = filterCritEffects(row33b, { fireproof: true });
  assert.deepEqual(kinds(f[0].onFail), ["stun"], "33: chance с одним ignite отброшен, прочее остаётся");

  let calls = 0;
  const onlyIgnite = filterCritEffects([{ kind: "chance", pct: 50, per: "once", effects: [{ kind: "ignite" }] }], { fireproof: true });
  assert.deepEqual(onlyIgnite, []);
  settleCritEffects(onlyIgnite, () => { calls++; return { hit: true }; }, () => {});
  assert.equal(calls, 0, "условный эффект с пустыми ветвями не бросается");

  assert.deepEqual(filterCritEffects(row21, { ignoreCritEffects: true }), [], "«Полевая казнь»");
});

test("OW-COMBAT-CRITICAL: кейсы 28, 40 (стимм — подавление; полосы roll)", () => {
  assert.equal(isSuppressed({ kind: "charDamage", char: "t", amount: 7, source: "crit" }, { stimm: true }), true, "28: урон записан, в тестах не учитывается");
  assert.equal(isSuppressed({ kind: "stun", source: "crit" }, { stimm: true }), true, "28: оглушение не действует во время дозы");
  assert.equal(isSuppressed({ kind: "stun", source: "crit" }, { stimm: false }), false, "28, D-123 «б»: доза кончилась — остаток срока действует");
  assert.equal(isSuppressed({ kind: "stun", source: "onHit", duration: { linked: "h" } }, { stimm: true }), true, "ONHIT 16c: привязанное оглушение тоже подавлено");
  assert.equal(isSuppressed({ kind: "bleeding" }, { stimm: true }), false);
  assert.equal(isSuppressed({ kind: "stun" }, {}), false);
  assert.equal(isSuppressed({ kind: "bleeding", source: "crit" }, { ignoreCritEffects: true }), true, "«Полевая казнь»: ранее наложенные не действуют");
  assert.equal(isSuppressed({ kind: "stun", source: "onHit" }, { ignoreCritEffects: true }), false, "Q-126: некритическое оглушение «Полевая казнь» не снимает");

  const roll = { kind: "roll", die: "к10", bands: [
    { range: [1, 3], effects: [{ kind: "narrative", text: "A" }] },
    { range: [4, 7], effects: [{ kind: "narrative", text: "B" }] },
    { range: [8, 10], effects: [{ kind: "narrative", text: "C" }] },
  ] };
  assert.deepEqual(settleCritEffects([roll], decideAll({ value: 7 }), () => {}).map((e) => e.text), ["B"], "40: только B");
  assert.throws(() => settleCritEffects([roll], decideAll({ value: 11 }), () => {}), RangeError);
  assert.throws(() => settleCritEffects([{ kind: "testOrElse", onFail: [], onSuccess: [{ kind: "stun" }] }], decideAll({}), () => {}), RangeError);
});

test("OW-COMBAT-CRITICAL: кейсы 15, 16, 29 (длительность, D-083 «д»)", () => {
  const order = ["A", "T"];
  const s6 = { id: "s6", kind: "stun", duration: { rounds: 6 }, appliedAt: { round: 1, turnOf: "A" }, targetId: "T" };
  const s1 = { id: "s1", kind: "stun", duration: { rounds: 1 }, appliedAt: { round: 2, turnOf: "A" }, targetId: "T" };
  assert.deepEqual(roundEndPoint(s6, { order }), { round: 7, slot: 0 });
  const at = (round, current) => ({ round, order, current });
  assert.equal(effectiveInstances([s6, s1], at(3, "T")).length, 1, "15: второй истёк, первый действует");
  assert.equal(isEffectActive(s6, at(6, "T")), true);
  assert.equal(isEffectActive(s6, at(7, "A")), false, "15: до той же точки раунда 7");

  // 16: атакующий (инициатива 20) оглушает на 1 раунд
  const stun = () => ({ kind: "stun", duration: { rounds: 1 }, appliedAt: { round: 1, turnOf: "Att" } });
  const o1 = ["Att", "T10"];
  const st1 = { ...stun(), targetId: "T10" };
  assert.equal(isEffectActive(st1, { round: 1, order: o1, current: "T10" }), true, "16: цель 10 теряет ход раунда 1");
  assert.equal(isEffectActive(st1, { round: 2, order: o1, current: "T10" }), false, "16: ход раунда 2 есть");
  const o2 = ["T30", "Att"];
  const st2 = { ...stun(), targetId: "T30" };
  assert.equal(isEffectActive(st2, { round: 2, order: o2, current: "T30" }), true, "16: цель 30 теряет ход раунда 2");
  assert.equal(isEffectActive(st2, { round: 3, order: o2, current: "T30" }), false);

  // nextTurn, endOfRound, игровое время, untilMedical, firstOf, linked, permanent, instant, endOfCombat
  const nt = { kind: "actionLimit", duration: "nextTurn", appliedAt: { round: 1, turnOf: "A" }, targetId: "T" };
  assert.deepEqual(roundEndPoint(nt, { order }), { round: 1, slot: 2 }, "ближайший ход T — в этом же раунде");
  assert.equal(isEffectActive(nt, at(1, "T")), true);
  assert.equal(isEffectActive(nt, at(1, null)), false);
  const nt2 = { ...nt, appliedAt: { round: 1, turnOf: "T" }, targetId: "A" };
  assert.deepEqual(roundEndPoint(nt2, { order }), { round: 2, slot: 1 }, "A уже ходил — в следующем раунде");
  const eor = { kind: "testPenalty", duration: "endOfRound", appliedAt: { round: 2, turnOf: "A" } };
  assert.equal(isEffectActive(eor, at(2, "T")), true);
  assert.equal(isEffectActive(eor, at(3, "A")), false);
  const ko = { kind: "unconscious", duration: { minutes: 10 }, appliedAt: { round: 1, turnOf: "A", minutes: 0 } };
  assert.equal(isEffectActive(ko, { ...at(1, "A"), minutes: 9 }), true, "29: 10 минут");
  assert.equal(isEffectActive(ko, { ...at(1, "A"), minutes: 10 }), false);
  const fo = { kind: "move", mode: "half", duration: { firstOf: [{ hours: 2 }, "untilMedical"] }, appliedAt: { round: 1, turnOf: "A", minutes: 0 } };
  assert.equal(isEffectActive(fo, { ...at(1, "A"), minutes: 30 }), true);
  assert.equal(isEffectActive(fo, { ...at(1, "A"), minutes: 30, medicalReceived: true }), false, "firstOf: медпомощь раньше");
  assert.equal(isEffectActive(fo, { ...at(1, "A"), minutes: 120 }), false, "firstOf: 2 часа раньше");
  const ln = { kind: "stun", duration: { linked: "h1" }, appliedAt: { round: 1, turnOf: "A" } };
  assert.equal(isEffectActive(ln, { ...at(5, "A"), isActive: (id) => id === "h1" }), true, "linked");
  assert.equal(isEffectActive(ln, { ...at(5, "A"), isActive: () => false }), false);
  assert.equal(isEffectActive({ kind: "charLoss", duration: "permanent" }, at(9, "A")), true);
  assert.equal(isEffectActive({ kind: "knockback", duration: "instant" }, at(1, "A")), false);
  assert.equal(isEffectActive({ kind: "testPenalty", duration: "endOfCombat" }, { ...at(9, "A"), combatOver: true }), false);
  assert.throws(() => isEffectActive({ kind: "stun", duration: { rounds: 0 }, appliedAt: { round: 1, turnOf: "A" } }, at(1, "A")), RangeError);
  assert.throws(() => isEffectActive({ kind: "stun", duration: "forever", appliedAt: { round: 1, turnOf: "A" } }, at(1, "A")), RangeError);
});

test("OW-COMBAT-CRITICAL: кейс 18 (взаимоисключение: последний активный, затем снова предыдущий)", () => {
  const order = ["A", "T"];
  const half = { id: "h", kind: "move", mode: "half", duration: { rounds: 11 }, appliedAt: { round: 1, turnOf: "A" }, targetId: "T" };
  const m1 = { id: "m", kind: "move", mode: "fixed1m", duration: "untilMedical", appliedAt: { round: 2, turnOf: "A" }, targetId: "T" };
  const ids = (clock) => effectiveInstances([half, m1], clock).map((i) => i.id);
  assert.deepEqual(ids({ round: 3, order, current: "T" }), ["m"], "1 м до медпомощи");
  assert.deepEqual(ids({ round: 6, order, current: "T", medicalReceived: true }), ["h"], "после медпомощи — вдвое");
  assert.deepEqual(ids({ round: 12, order, current: "A", medicalReceived: true }), [], "11 раундов истекли");
  assert.equal(exclusiveGroup({ kind: "move", mode: "noRunCharge" }), null);
  assert.equal(exclusiveGroup({ kind: "charSet", char: "fel", value: 6, permanent: true }), null);
  assert.equal(exclusiveGroup({ kind: "charSet", char: "ag", value: 1 }), "charSet:ag");

  // одинаковые состояния — независимые экземпляры, оба активны
  const b1 = { id: "b1", kind: "blind", duration: { rounds: 2 }, appliedAt: { round: 1, turnOf: "A" } };
  const b2 = { id: "b2", kind: "blind", duration: { rounds: 5 }, appliedAt: { round: 1, turnOf: "A" } };
  assert.deepEqual(effectiveInstances([b1, b2], { round: 2, order, current: "T" }).map((i) => i.id), ["b1", "b2"]);
});

test("OW-COMBAT-CRITICAL: пошаговое разрешение — тест видит уже применённые эффекты (ревью Q-135, 8-13/3)", () => {
  // Гвардеец Вын 35; 8-13/3: усталость 2, затем тест Вын; усталость даёт −10 ко всем тестам → цель 25; бросок 30 — провал
  const row = critRowEffects({ tableId: "table-8-13", row: 3, applicationId: "t" });
  let fatigue = 0;
  const seen = [];
  const settled = settleCritEffects(row, (e) => {
    seen.push(fatigue);
    const target = 35 - (fatigue > 0 ? 10 : 0) + (e.test?.mod ?? 0);
    return { success: 30 <= target };
  }, (e) => {
    const r = rollEffectDice(e, () => 3);
    if (r.kind === "fatigue") fatigue += r.amount;
    return r;
  });
  assert.equal(seen[0], 2, "тест разрешён после усталости 2");
  assert.deepEqual(settled.map((e) => e.kind), ["fatigue", "charDamage", "charDamage"], "провал: Вос и Тов");
  // вложенные ветви: apply вызывается и внутри выбранной ветви, по порядку
  const order = [];
  settleCritEffects([
    { kind: "fatigue", amount: 1 },
    { kind: "testOrElse", test: T, onSuccess: [{ kind: "prone" }, { kind: "chance", pct: 20, effects: [{ kind: "bleeding" }] }], onFail: [] },
    { kind: "stun", duration: { rounds: 1 } },
  ], (e) => { order.push(`decide ${e.kind}`); return e.kind === "chance" ? { hit: true } : { success: true }; },
  (e) => { order.push(e.kind); });
  assert.deepEqual(order, ["fatigue", "decide testOrElse", "prone", "decide chance", "bleeding", "stun"]);
});

test("OW-COMBAT-CRITICAL: isSuppressed — «Полевая казнь» только для крит-эффектов, стимм — любой источник (ревью Q-135)", () => {
  const critStun = { kind: "stun", source: "crit" }, otherStun = { kind: "stun", source: "hallucinogen" };
  assert.equal(isSuppressed(critStun, { ignoreCritEffects: true }), true);
  assert.equal(isSuppressed(otherStun, { ignoreCritEffects: true }), false, "не крит — не подавлен");
  assert.equal(isSuppressed(otherStun, { stimm: true }), true, "стимм — любой stun");
  assert.equal(isSuppressed({ kind: "charDamage", source: "toxin" }, { stimm: true }), true);
  assert.equal(isSuppressed({ kind: "bleeding", source: "crit" }, { stimm: true }), false);
});

test("OW-COMBAT-CRITICAL: limbLossTest — успех даёт limbUseless с конечностью и сроком 1к5+1 недель (CONDITIONS п. 3)", () => {
  const row = critRowEffects({ tableId: "table-8-11", row: 5, applicationId: "t" }, { zone: "leftArm" });
  const ok = settleCritEffects(row, () => ({ success: true }), () => {});
  assert.deepEqual([ok[0].kind, ok[0].part, ok[0].limb, ok[0].duration], ["limbUseless", "hand", "leftArm", { weeks: "1к5+1" }]);
  assert.deepEqual(rollEffectDice(ok[0], () => 5).duration, { weeks: 4 }, "к5 = 3 → 4 недели");
  const fail = settleCritEffects(row, () => ({ success: false }), () => {});
  assert.deepEqual([fail[0].kind, fail[0].part, fail[0].limb], ["limbLossProcedure", "hand", "leftArm"]);
  assert.equal(effectCategory(fail[0]), "limbLoss", "фильтры «Долга» сохраняют процедуру");
});

test("OW-COMBAT-CRITICAL: кейс 17 (штрафы складываются, предел ±60 общий)", () => {
  const row = critRowEffects({ tableId: "table-8-17", row: 2, applicationId: "t" });
  const inst = [...row, ...row].map((e) => rollEffectDice(e, () => 5));
  assert.deepEqual(critTestPenalties(inst, "per"), [-10, -10]);
  assert.equal(sumModifiers(critTestPenalties(inst, "int")).total, -20, "17: −20");
  assert.equal(sumModifiers([...critTestPenalties(inst, "per"), -50]).total, -60, "17: итог −60 (ограничение)");
  assert.deepEqual(critTestPenalties(inst, "ws"), []);
  assert.deepEqual(critTestPenalties(inst, "per", { ignoreCritEffects: true }), [], "«Полевая казнь»");
});

test("OW-COMBAT-CRITICAL: кейс 29 (потеря сознания без срока — 10 минут)", () => {
  assert.deepEqual(rollEffectDice({ kind: "unconscious" }, () => 1).duration, { minutes: 10 });
  assert.deepEqual(rollEffectDice({ kind: "unconscious", duration: { hours: "1к5" } }, () => 4).duration, { hours: 2 });
});

test("OW-COMBAT-CRITICAL: кейс 40 (roll по полосам; woundsDamage во вложенной ветви → конвейер п. 0)", () => {
  const roll = { kind: "roll", die: "1к10", bands: [{ range: [1, 3], effects: [{ kind: "narrative", what: "A" }] },
    { range: [4, 7], effects: [{ kind: "narrative", what: "B" }] }, { range: [8, 10], effects: [{ kind: "narrative", what: "C" }] }] };
  assert.deepEqual(settleCritEffects([roll], () => ({ value: 7 }), () => {}).map((e) => e.what), ["B"]);
  const nested = { kind: "testOrElse", test: T, onSuccess: [],
    onFail: [{ kind: "woundsDamage", amount: "2к10", ignoreArmour: true, ignoreTB: true, damageType: "rending", zone: "body" }] };
  const [wd] = settleCritEffects([nested], () => ({ success: false }), () => {});
  assert.equal(wd.kind, "woundsDamage");
  const r = resolveHitDamage({ wounds: { max: 10, damage: 8, crit: 0 }, n: 9, attack: { kind: "other", damageType: wd.damageType, zone: wd.zone } });
  assert.deepEqual([r.normal, r.overflow, r.wounds.crit, r.effect.tableId, r.effect.row], [2, 7, 7, "table-8-20", 7]);
});

test("OW-COMBAT-CRITICAL: временные модификаторы в условии постоянного charSet (ревью Q-135)", async () => {
  const { applyPermanentCharSet } = await import("../../system/module/data/char-damage.mjs");
  const c = { base: 30, permLoss: 0, damage: 9 };
  assert.equal(currentCharValue(c), 21);
  assert.equal(applyPermanentCharSet(c, 6, { op: ">", value: 10 }, { halved: true }).applied, true, "ceil(21/2) = 11 > 10");
  const c2 = applyCharDamage(c, 2);
  assert.equal(applyPermanentCharSet(c2, 6, { op: ">", value: 10 }, { halved: true }).applied, false, "ceil(19/2) = 10 — не > 10");
  assert.equal(applyPermanentCharSet(c, 6, { op: ">", value: 10 }, { setValue: 10 }).applied, false, "временный charSet 10");
  assert.equal(applyPermanentCharSet(c, 6, { op: ">", value: 10 }, { setValue: 11 }).applied, true, "временный charSet 11");
});

test("OW-COMBAT-CRITICAL: кейс 41 (critTestPenalties: allExceptT, ключи через +, limbTests по ctx.limb, неизвестный scope)", () => {
  const instances = [
    { kind: "testPenalty", scope: "allExceptT", value: -10, source: "crit", origin: { tableId: "table-8-9", row: 1, applicationId: "x" } },
    { kind: "testPenalty", scope: "per+int", value: -10, source: "crit", origin: { tableId: "table-8-17", row: 2, applicationId: "x" } },
  ];
  assert.deepEqual(critTestPenalties(instances, "ws"), [-10], "41: ws — только allExceptT");
  assert.deepEqual(critTestPenalties(instances, "per"), [-10, -10], "41: per — оба складываются");
  assert.deepEqual(critTestPenalties(instances, "t"), [], "41: t — allExceptT не применяется");
  const limb = [{ kind: "testPenalty", scope: "limbTests", value: -30, limb: "rightArm", source: "crit", origin: { tableId: "table-8-7", row: 1, applicationId: "x" } }];
  assert.deepEqual(critTestPenalties(limb, "ws", { limb: "rightArm" }), [-30], "41: limbTests — та же рука");
  assert.deepEqual(critTestPenalties(limb, "ws", { limb: "leftArm" }), [], "41: limbTests — другая рука");
  assert.deepEqual(critTestPenalties(limb, "ws"), [], "41: limbTests — без ctx.limb не применяется");
  assert.throws(() => critTestPenalties([{ ...limb[0], scope: "tail" }], "ws"), RangeError, "41: неизвестный scope — RangeError");
});

test("OW-COMBAT-CRITICAL: кейс 42 (settleCritEffects: apply обязателен, даже без условных эффектов; порядок 8-13/3)", () => {
  const row = () => critRowEffects({ tableId: "table-8-13", row: 3, applicationId: "x" });
  assert.throws(() => settleCritEffects(row(), () => ({ success: false })), RangeError, "42: без apply — RangeError");
  assert.throws(() => settleCritEffects(row(), () => ({ success: false }), "не функция"), RangeError, "42: apply не функция — RangeError");
  assert.throws(() => settleCritEffects([{ kind: "stun", duration: { rounds: 1 } }], () => ({})), RangeError, "42: RangeError и без условных эффектов в списке");
  const applied = [];
  const out = settleCritEffects(row(), (e) => {
    const target = 35 - 10 * applied.filter((a) => a.kind === "fatigue").length + (e.test?.mod ?? 0);
    return { success: 30 <= target };
  }, (e) => { applied.push(e); });
  assert.deepEqual(applied.map((e) => e.kind), ["fatigue", "charDamage", "charDamage"], "42: усталость применена до теста (D-086 «б»)");
  assert.deepEqual(out.map((e) => [e.kind, e.char ?? e.amount]), [["fatigue", 2], ["charDamage", "per"], ["charDamage", "fel"]],
    "42: цель 35 − 10 = 25, бросок 30 — провал → оба charDamage (Вос, Тов)");
});

test("OW-COMBAT-CRITICAL кейс 47: «Неубиваемый» — подавление neverDie (wounds/stun) (D-140 «в», «г», B-038)", () => {
  const wounds = [
    { kind: "testPenalty", value: -20, scope: "all", source: "crit" },
    { kind: "limbBroken", limb: "arm", source: "crit" },
    { kind: "charDamage", char: "ag", amount: 3, source: "crit" },
    { kind: "bleeding", source: "crit" },
    { kind: "unconscious", source: "crit", duration: { minutes: 10 }, appliedAt: { minutes: 0 } },
    { kind: "limbUseless", limb: "leg", part: "leg", source: "crit", duration: "untilSurgery" },
  ];
  const stun = { kind: "stun", source: "onHit" };
  const w = (i, ctx) => isSuppressed(i, { neverDie: ctx });
  // (а) neverDie { wounds: true }
  const a = wounds.map((i) => w(i, { wounds: true }));
  assert.deepEqual(a, [true, true, false, false, true, false], "47а: подавлены testPenalty, limbBroken, unconscious; charDamage — не isSuppressed (п. 8, кейс 48); действуют bleeding, limbUseless untilSurgery");
  assert.equal(w(stun, { wounds: true }), false, "47а: stun — не подавлен (нет флага stun)");
  assert.deepEqual(critTestPenalties([{ ...wounds[0] }], "ws", { neverDie: { wounds: true } }), [], "47а: critTestPenalties без −20");
  assert.deepEqual(critTestPenalties([{ ...wounds[0] }], "ws", {}), [-20], "47а: без гранта — −20");
  // (б) neverDie { stun: true }
  assert.deepEqual(wounds.map((i) => w(i, { stun: true })), [false, false, false, false, false, false], "47б: подавлен только stun");
  assert.equal(w(stun, { stun: true }), true, "47б: оглушение любого источника подавлено");
  // (в) оба
  const c = wounds.map((i) => w(i, { wounds: true, stun: true }));
  assert.deepEqual(c, [true, true, false, false, true, false], "47в: объединение (а) и (б)");
  assert.equal(w(stun, { wounds: true, stun: true }), true, "47в: stun подавлен");
});

test("OW-COMBAT-CRITICAL кейс 48: effectiveChar при «Неубиваемом» (wounds) (п. 8, D-141 «д», ревью Q-221 B2)", () => {
  const ag = { base: 33, permLoss: 5, damage: 4 }; // current 24
  assert.equal(effectiveChar(ag, { neverDieWounds: true, combatStart: 28 }), 28, "48а: 28");
  assert.equal(effectiveChar(ag, { neverDieWounds: false }), 24, "48б: 24");
  const t = { base: 30, permLoss: 0, damage: 30 }; // Вын current 0, combatStart 30
  assert.equal(effectiveChar(t, { neverDieWounds: true, combatStart: 30 }), 30, "48в: эффективное 30");
  assert.deepEqual(zeroCharEffect("t", currentCharValue(t)), { death: true }, "48в: но Таблица 8-6 «Выносливость» — death (по фактическому)");
});

test("OW-COMBAT-CRITICAL кейс 49: effectiveChar — паралич по эффективному/фактическому, восстановление (ревью Q-225)", () => {
  const ag = { base: 28, permLoss: 0, damage: 28 }; // combatStart 28, current 0 (в бою)
  assert.equal(effectiveChar(ag, { neverDieWounds: true, combatStart: 28 }), 28, "49: в бою — 28");
  assert.equal(zeroCharEffect("ag", effectiveChar(ag, { neverDieWounds: true, combatStart: 28 })), null, "49: паралича (Таблица 8-6) нет — по эффективному");
  assert.equal(effectiveChar(ag, { neverDieWounds: false }), 0, "49: после боя — 0");
  assert.deepEqual(zeroCharEffect("ag", 0), { paralysed: true, helpless: true, noActions: true }, "49: паралич по фактическому 0");
  const rec = { base: 33, permLoss: 2, damage: 0 }; // current 31 (восстановление свыше combatStart 28)
  assert.equal(currentCharValue(rec), 31, "49: current 31");
  assert.equal(effectiveChar(rec, { neverDieWounds: true, combatStart: 28 }), 31, "49: current 31 (восстановление) → 31");
});

test("OW-COMBAT-CRITICAL: neverDieWounds/combatStart — границы", () => {
  assert.throws(() => effectiveChar({ base: 30, permLoss: 0, damage: 0 }, { neverDieWounds: "да", combatStart: 30 }), RangeError, "neverDieWounds — boolean");
  assert.throws(() => effectiveChar({ base: 30, permLoss: 0, damage: 0 }, { neverDieWounds: true }), RangeError, "combatStart обязателен при активном гранте");
});

// B-064 C-069 (критерии Q-263): верхние записи и opts — null/чужие формы — RangeError
test("OW-COMBAT-CRITICAL B-064/C-069: верхние записи, effectiveChar.c/opts, extraAttackAllowed — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { neverDieWounds: false }), "o", 7]) {
    assert.throws(() => effectiveChar({ base: 30, permLoss: 0, damage: 0 }, bad), RangeError, `effectiveChar opts ${String(typeof bad)} — RangeError`);
    assert.throws(() => extraAttackAllowed(bad), RangeError, `extraAttackAllowed ${String(typeof bad)} — RangeError`);
    if (!Array.isArray(bad)) {
      assert.throws(() => critTestPenalties(bad, "ws"), RangeError, `critTestPenalties instances ${String(typeof bad)} — RangeError`);
    }
  }
  assert.throws(() => filterCritEffects(null), RangeError, "filterCritEffects effects null — RangeError");
  assert.throws(() => filterCritEffects("p"), RangeError, "filterCritEffects effects строка — RangeError");
  assert.throws(() => isSuppressed(null), RangeError, "isSuppressed instance null — прежний отказ (RangeError «неизвестный вид»)");
  assert.throws(() => effectiveChar(null, { neverDieWounds: false }), RangeError, "effectiveChar c null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => isSuppressed({ kind: "stun", source: "crit" }, null), RangeError, "isSuppressed ctx null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => critTestPenalties([], "ws", null), RangeError, "critTestPenalties ctx null — RangeError");
  assert.throws(() => recurringRiskStep({ kind: "recurringChance", per: "round", pct: 20, effects: [] }, null, () => ({ hit: false })), RangeError, "recurringRiskStep ctx null — RangeError");
  assert.throws(() => filterCritEffects(null), RangeError, "effects null — RangeError");
  assert.deepEqual(effectiveChar({ base: 30, permLoss: 0, damage: 5 }, { neverDieWounds: false }), 25, "корректный вход — прежнее поведение");
  assert.deepEqual(extraAttackAllowed({}).ok, true, "без долгов — прежнее поведение");
});
