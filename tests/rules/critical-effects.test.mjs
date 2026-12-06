/**
 * Тест-кейсы карточки OW-COMBAT-CRITICAL, пп. 4–6 (длительность, накопление, фильтры, подавление).
 * Ожидаемые значения — из таблицы «Тест-кейсы» карточки (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  effectCategory, filterCritEffects, settleCritEffects, isSuppressed,
  roundEndPoint, isEffectActive, exclusiveGroup, effectiveInstances
} from "../../system/module/data/critical-effects.mjs";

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
  assert.deepEqual(kinds(settleCritEffects(filtered, decideAll({ success: false }))), ["death"], "провал — смерть");
  assert.deepEqual(settleCritEffects(filtered, decideAll({ success: true })), [], "успех — вся строка игнорируется");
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
  assert.deepEqual(kinds(settleCritEffects(f20, decideAll({ success: false }))), ["amputation", "death"], "20: бросок 36");
  assert.deepEqual(kinds(settleCritEffects(f20, decideAll({ success: true }))), ["amputation"], "20: бросок 35");

  const row32 = [{ kind: "limbLossTest", part: "arm", mod: 0, onSuccess: [{ kind: "charLoss", char: "bs", amount: 1 }] }];
  const f32 = filterCritEffects(row32, duty);
  assert.deepEqual(settleCritEffects(f32, decideAll({ success: false })), [{ kind: "amputation", part: "arm" }], "32: провал");
  assert.deepEqual(settleCritEffects(f32, decideAll({ success: true })), [], "32: успех — ничего");
  // без фильтров успех — «Бесполезные конечности» и onSuccess
  assert.deepEqual(kinds(settleCritEffects(row32, decideAll({ success: true }))), ["limbUseless", "charLoss"]);

  const row33 = [{ kind: "limbLossTest", part: "hand", mod: 10, onSuccess: [{ kind: "charLoss", char: "ws", amount: 1 }, { kind: "charLoss", char: "bs", amount: 1 }] }];
  const f33 = filterCritEffects(row33, duty);
  assert.deepEqual(settleCritEffects(f33, decideAll({ success: false })), [{ kind: "amputation", part: "hand" }], "33: потеря кисти");
  assert.deepEqual(settleCritEffects(f33, decideAll({ success: true })), [], "33: успех — ничего");

  // 8-14/7: потеря ноги только в ветви успеха
  const row38 = [{ kind: "testOrElse", test: T, onFail: [{ kind: "death" }],
    onSuccess: [{ kind: "stun" }, { kind: "fatigue", amount: 2 }, { kind: "bleeding" }, { kind: "amputation", part: "leg" }] }];
  const f38 = filterCritEffects(row38, duty);
  assert.deepEqual(kinds(settleCritEffects(f38, decideAll({ success: false }))), ["death"], "38: бросок 36");
  assert.deepEqual(settleCritEffects(f38, decideAll({ success: true })), [{ kind: "amputation", part: "leg" }], "38: бросок 35");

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
  settleCritEffects(onlyIgnite, () => { calls++; return { hit: true }; });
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
  assert.deepEqual(settleCritEffects([roll], decideAll({ value: 7 })).map((e) => e.text), ["B"], "40: только B");
  assert.throws(() => settleCritEffects([roll], decideAll({ value: 11 })), RangeError);
  assert.throws(() => settleCritEffects([{ kind: "testOrElse", onFail: [], onSuccess: [{ kind: "stun" }] }], decideAll({})), RangeError);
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
