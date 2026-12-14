/**
 * Тест-кейсы построчных карточек OW-COMBAT-CRIT-ENERGY / -EXPLOSIVE / -IMPACT / -RENDING
 * и строк таблиц OW-COMBAT-CRITICAL п. 5. Ожидания — из таблиц «Тест-кейсы» карточек (не подгонять под код).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { critRowEffects, rollAmount, rollEffectDice, knockbackFatigue } from "../../system/module/data/crit-rows.mjs";
import { filterCritEffects, settleCritEffects, isEffectActive, exclusiveGroup, effectiveInstances, critDeath, recurringRiskStep, extraAttackAllowed } from "../../system/module/data/critical-effects.mjs";
import { applyCharLoss, applyCharDamage, currentCharValue, applyPermanentCharSet } from "../../system/module/data/char-damage.mjs";
import { critTable, resolveHitDamage } from "../../system/module/data/critical.mjs";
import { resolveFury } from "../../system/module/data/righteous-fury.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";

const DUR = { rounds: "r", minutes: "m", hours: "h", days: "d", weeks: "w" };
function dur(d) {
  if (d === undefined) return "";
  if (typeof d === "string") return d;
  if (d.firstOf) return `firstOf(${d.firstOf.map(dur).join("|")})`;
  const k = Object.keys(d)[0];
  return `${DUR[k]}${d[k]}`;
}
function fmt(e) {
  const p = [e.kind];
  if (e.limit) p.push(e.limit);
  if (e.mode) p.push(e.mode);
  if (e.scope) p.push(e.scope);
  if (e.char) p.push(e.char);
  if (e.chars) p.push(e.chars.join("+"));
  if (e.part) p.push(e.limb ? `${e.part}@${e.limb}` : e.part);
  else if (e.limb && e.kind !== "handOccupied") p.push(`@${e.limb}`);
  if (e.hand) p.push(`@${e.hand}`);
  if (e.item) p.push(e.item);
  if (e.what) p.push(e.what);
  if (e.damage) p.push(e.damage);
  if (e.amount !== undefined) p.push(String(e.amount));
  if (e.value !== undefined) p.push(String(e.value));
  if (e.pct !== undefined) p.push(`${e.pct}%`);
  if (e.metres !== undefined) p.push(String(e.metres));
  if (e.direction) p.push(e.direction);
  if (e.duration !== undefined && e.kind !== "area" && e.kind !== "hazard") p.push(dur(e.duration));
  return p.join(" ");
}

/**
 * Строка → фильтры → разрешение ветвей (исходы по порядку встречи) → кости (к10 по порядку).
 */
function play(tableId, row, { zone, outcomes = [], dice = [], filters = {}, current } = {}) {
  const raw = critRowEffects({ tableId, row, applicationId: "t" }, { zone });
  const filtered = filterCritEffects(raw, filters);
  const out = [...outcomes];
  const settled = settleCritEffects(filtered, (e) => {
    if (out.length === 0) throw new Error(`нет исхода для ${e.kind}${e.cond ? " " + e.cond : ""}`);
    return out.shift();
  }, () => {});
  assert.equal(out.length, 0, "лишние исходы");
  const d = [...dice];
  const d10 = () => {
    if (d.length === 0) throw new Error("кончились кости");
    return d.shift();
  };
  const rolled = settled.map((e) => rollEffectDice(e, d10, { current }));
  assert.equal(d.length, 0, "лишние кости");
  return rolled.map((e) => (e.skipped ? `${fmt(e)} skipped` : fmt(e)));
}
const ok = { success: true }, fail = { success: false };
const yes = { holds: true }, no = { holds: false };

test("CRITICAL: строки — includesPrevious, зона, source, кости", () => {
  const e = critRowEffects({ tableId: "table-8-22", row: 10, applicationId: "t" }, { zone: "leftLeg" });
  assert.deepEqual(e.slice(0, 2).map(fmt), ["amputation leg@leftLeg", "death"], "8-22/10+ — строка 9 сначала");
  assert.ok(e.every((x) => x.source === "crit" && x.origin.row === 10));
  assert.throws(() => critRowEffects({ tableId: "table-8-7", row: 1, applicationId: "t" }, { zone: "leftLeg" }), RangeError);
  assert.throws(() => critRowEffects({ tableId: "table-8-7", row: 0, applicationId: "t" }, { zone: "leftArm" }), RangeError);
  assert.throws(() => critRowEffects({ tableId: "table-9-1", row: 1, applicationId: "t" }), RangeError);
  for (const t of [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]) {
    const zone = [7, 11, 15, 19].includes(t) ? "rightArm" : [10, 14, 18, 22].includes(t) ? "rightLeg" : undefined;
    for (let r = 1; r <= 10; r++) assert.ok(critRowEffects({ tableId: `table-8-${t}`, row: r, applicationId: "t" }, { zone }).length > 0, `8-${t}/${r}`);
  }
  assert.equal(rollAmount("1к5", () => 5), 3, "к5 = к10 / 2 вверх (D-014)");
  assert.equal(rollAmount("2к5", () => 9), 10);
  assert.equal(rollAmount("1к10+5", () => 7), 12);
  assert.equal(rollAmount("1к5−3", () => 3), -1);
  assert.equal(rollAmount(4, () => 1), 4);
  assert.throws(() => rollAmount("1к6", () => 1), RangeError);
  assert.throws(() => rollAmount("1к10", () => 11), RangeError);
  assert.throws(() => rollEffectDice({ kind: "testOrElse" }, () => 1), RangeError);
});

test("OW-COMBAT-CRITICAL: п. 7 — смерть с источником (кейс CRIT-RENDING 4c: потеря ноги остаётся)", () => {
  const row = critRowEffects({ tableId: "table-8-22", row: 8, applicationId: "t" }, { zone: "leftLeg" });
  const died = settleCritEffects(row, () => fail, () => {});
  assert.deepEqual(critDeath(died), { died: true, source: { tableId: "table-8-22", row: 8, applicationId: "t" } });
  assert.equal(died[0].kind, "amputation", "4c: ампутация записана до смерти — при спасении судьбой остаётся");
  assert.deepEqual(critDeath(settleCritEffects(row, () => ok, () => {})), { died: false, source: null });
  assert.throws(() => critDeath(row), RangeError);
  const r119 = critRowEffects({ tableId: "table-8-11", row: 9, applicationId: "t" }, { zone: "rightArm" });
  assert.ok(r119.findIndex((e) => e.kind === "death") < r119.findIndex((e) => e.kind === "when"), "фикстура: условие после смерти");
  assert.throws(() => critDeath(r119), RangeError, "Q-139: неразрешённое условие после смерти");
  assert.equal(critDeath(settleCritEffects(r119, () => ({ holds: true }), () => {})).died, true, "разрешённая строка");
});

test("OW-COMBAT-CRIT-ENERGY: 8-7/1 — штраф −30 привязан к задетой руке (ревью Q-139)", () => {
  const right = critRowEffects({ tableId: "table-8-7", row: 1, applicationId: "t" }, { zone: "rightArm" }).map((e) => rollEffectDice(e, () => 3));
  const left = critRowEffects({ tableId: "table-8-7", row: 1, applicationId: "t" }, { zone: "leftArm" }).map((e) => rollEffectDice(e, () => 3));
  assert.deepEqual([right[0].limb, right[0].value, right[0].duration], ["rightArm", -30, { rounds: 2 }]);
  assert.equal(left[0].limb, "leftArm");
  assert.notDeepEqual(right[0], left[0], "два экземпляра различимы");
});

test("OW-COMBAT-CRIT-ENERGY: кейсы 1, 2, 4–6, 8", () => {
  assert.deepEqual(play("table-8-8", 1), ["actionLimit singleHalf nextTurn"], "1");
  // 2: 1к5 = 3 (ББ), 5 (ДБ), 2 (усталость); тест кисти провален / успех
  assert.deepEqual(play("table-8-7", 6, { zone: "rightArm", outcomes: [fail], dice: [6, 10, 3] }),
    ["charDamage ws 3", "charDamage bs 5", "fatigue 2", "limbLossProcedure hand@rightArm"], "2: провал");
  assert.deepEqual(play("table-8-7", 6, { zone: "rightArm", outcomes: [ok], dice: [6, 10, 3, 5] }),
    ["charDamage ws 3", "charDamage bs 5", "fatigue 2", "limbUseless hand@rightArm w4"], "2: успех — кисть цела");
  assert.deepEqual(play("table-8-7", 9, { zone: "leftArm", outcomes: [fail] }), ["death"], "4: бросок 31");
  assert.deepEqual(play("table-8-7", 9, { zone: "leftArm", outcomes: [ok], dice: [7] }),
    ["fatigue 7", "stun r1", "amputation arm@leftArm"], "4: бросок 30");
  assert.deepEqual(play("table-8-8", 5, { outcomes: [ok] }), ["prone", "ignite"], "5: не оглушён");
  assert.deepEqual(play("table-8-8", 5, { outcomes: [ok], filters: { fireproof: true } }), ["prone"], "6: «Несгораемый»");
  assert.deepEqual(play("table-8-8", 10, { outcomes: [yes, { hit: true }, yes] }),
    ["death", "area ammoBlast 1к10+5", "area grenadesBlast"], "8: к100 37");
  assert.deepEqual(play("table-8-8", 10, { outcomes: [yes, { hit: false }, yes] }),
    ["death", "area grenadesBlast"], "8: к100 51 — гранаты в обоих");
});

test("OW-COMBAT-CRIT-ENERGY: кейсы 7, 9–15, 17", () => {
  // 7: 2к10 оглушения = 4 + 6; 2к5 = 3 + 3
  assert.deepEqual(play("table-8-8", 8, { dice: [4, 6, 5, 5] }),
    ["stun r10", "charHalve s+t+ag untilMedical", "charLoss fel 6"]);
  assert.deepEqual([40, 35, 33].map((b) => currentCharValue({ base: b, permLoss: 0, damage: 0 }, { halved: true })), [20, 18, 17], "7: половина вверх");
  assert.equal(currentCharValue(applyCharLoss({ base: 30, permLoss: 0, damage: 0 }, 6)), 24, "7: Тов навсегда 24");

  const [deafE] = critRowEffects({ tableId: "table-8-9", row: 3, applicationId: "t" }).map((e) => rollEffectDice(e, () => 8));
  assert.equal(fmt(deafE), "deaf firstOf(untilMedical|h4)");
  const at = { round: 1, turnOf: "A", minutes: 0 };
  const clock = (minutes, medical) => ({ round: 1, order: ["A"], current: "A", minutes, medicalReceived: medical });
  assert.equal(isEffectActive({ ...deafE, appliedAt: at }, clock(119, false)), true);
  assert.equal(isEffectActive({ ...deafE, appliedAt: at }, clock(120, true)), false, "9: кончается при медпомощи (2 ч)");

  assert.deepEqual(play("table-8-9", 6, { dice: [5, 3, 8, 1] }),
    ["blind h5", "charLoss fel 2", "charLoss per 4", "fatigue 1"], "10: отдельные броски");

  const [blindE, fatE, setE] = play("table-8-9", 7, { dice: [4, 6], current: 34 });
  assert.deepEqual(play("table-8-9", 7, { dice: [4], current: 10 }), ["blind permanent", "fatigue 4", "charSet fel 1к10 skipped"],
    "11 (Q-139): Тов 10 (база 30, урон 20) — кость не бросается");
  assert.deepEqual(play("table-8-9", 7, { dice: [4, 8], current: 11 }).at(-1), "charSet fel 8", "11: Тов 11 — бросок");
  assert.throws(() => rollEffectDice(critRowEffects({ tableId: "table-8-9", row: 7, applicationId: "t" })[2], () => 5), RangeError, "без текущего значения");
  assert.deepEqual([blindE, fatE, setE], ["blind permanent", "fatigue 4", "charSet fel 6"]);
  const cond = { op: ">", value: 10 };
  assert.deepEqual(applyPermanentCharSet({ base: 34, permLoss: 0, damage: 0 }, 6, cond).state, { base: 34, permLoss: 28, damage: 0 }, "11");
  assert.equal(applyPermanentCharSet({ base: 9, permLoss: 0, damage: 0 }, 6, cond).applied, false, "11: Тов 9");
  assert.deepEqual(applyPermanentCharSet({ base: 35, permLoss: 0, damage: 15 }, 6, cond).state, { base: 35, permLoss: 29, damage: 0 }, "11");
  const row7 = critRowEffects({ tableId: "table-8-9", row: 7, applicationId: "t" });
  assert.deepEqual(row7[2].condition, cond, "11: порог по текущему (условие строки)");

  const r12 = critRowEffects({ tableId: "table-8-10", row: 2, applicationId: "t" }, { zone: "rightLeg" });
  assert.deepEqual(r12[0].test, { char: "t", mod: 0 }, "12: +0");
  assert.deepEqual(play("table-8-10", 2, { zone: "rightLeg", outcomes: [fail] }), ["fatigue 1"]);

  assert.deepEqual(play("table-8-10", 4, { zone: "leftLeg", dice: [3, 4] }), ["prone", "fatigue 1", "move half r7"], "13: строка 4");
  assert.deepEqual(play("table-8-10", 5, { zone: "leftLeg" }), ["move noRunCharge untilMedical", "move half untilMedical"], "13: строка 5");
  assert.deepEqual(play("table-8-10", 6, { zone: "rightLeg", outcomes: [ok], dice: [5, 5, 7] }),
    ["limbUseless foot@rightLeg w4", "move half firstOf(r12|untilMedical)", "fatigue 2"], "14");
  assert.deepEqual(play("table-8-10", 9, { zone: "leftLeg", outcomes: [fail] }), ["amputation leg@leftLeg", "death"], "15: провал");
  assert.deepEqual(play("table-8-10", 9, { zone: "leftLeg", outcomes: [ok] }), ["amputation leg@leftLeg"], "15: успех");
  assert.deepEqual(play("table-8-9", 9, { filters: { nightmare: true } }), ["death"], "17");
});

test("OW-COMBAT-CRIT-EXPLOSIVE: кейсы 1–9, 11, 12", () => {
  assert.deepEqual(play("table-8-11", 2, { zone: "rightArm", outcomes: [fail] }), ["dropItem @rightArm", "stun r1"], "1: бросок 40");
  assert.deepEqual(play("table-8-11", 2, { zone: "rightArm", outcomes: [ok] }), ["dropItem @rightArm"], "1: бросок 20");
  assert.deepEqual(play("table-8-11", 3, { zone: "leftArm", outcomes: [yes], dice: [4, 7] }),
    ["charDamage ws 4", "charDamage bs 7", "itemDestroyed @leftArm", "area grenadesBlast"], "2: граната в задетой руке");
  assert.deepEqual(play("table-8-11", 5, { zone: "rightArm", outcomes: [ok], dice: [5] }),
    ["limbUseless hand@rightArm w4", "charLoss ws 1", "charLoss bs 1"], "4: успех");
  assert.deepEqual(play("table-8-11", 5, { zone: "rightArm", outcomes: [fail] }), ["limbLossProcedure hand@rightArm"], "4: провал");
  assert.equal(critRowEffects({ tableId: "table-8-11", row: 5, applicationId: "t" }, { zone: "rightArm" })[0].mod, 10, "4: простой (+10)");
  assert.deepEqual(play("table-8-11", 9, { zone: "leftArm", outcomes: [yes] }),
    ["amputation arm@leftArm", "death", "area weaponBlast 1к10+5"], "5: цепной меч в левой");
  assert.deepEqual(play("table-8-11", 9, { zone: "leftArm", outcomes: [no] }), ["amputation arm@leftArm", "death"], "5: в правой");
  assert.deepEqual(play("table-8-11", 10, { zone: "rightArm", outcomes: [yes, yes, no] }),
    ["amputation arm@rightArm", "death", "area weaponBlast 1к10+5", "area ammoBlast 1к10+5"], "6: два отдельных попадания");

  assert.deepEqual(play("table-8-12", 2, { dice: [5] }), ["knockback 3 random", "fatigue knockbackCeil", "prone"], "7");
  assert.equal(knockbackFatigue(3), 3, "7");
  assert.deepEqual([knockbackFatigue(2), knockbackFatigue(1.5), knockbackFatigue(4)], [2, 2, 4], "7a, 7b");
  assert.throws(() => knockbackFatigue(-1), RangeError);

  assert.deepEqual(play("table-8-12", 5, { outcomes: [fail], dice: [3] }), ["bleeding", "charLoss t 1", "prone", "fatigue 2"], "8: бросок 50");
  assert.deepEqual(play("table-8-12", 5, { outcomes: [ok], dice: [3] }), ["prone", "fatigue 2"], "8: бросок 30");
  assert.deepEqual(play("table-8-12", 7, { outcomes: [fail], dice: [6] }), ["prone", "bleeding", "stun r6", "unconscious m10"], "9");

  assert.deepEqual(play("table-8-13", 3, { outcomes: [fail], dice: [6, 3] }), ["fatigue 2", "charDamage per 6", "charDamage fel 3"], "11: провал");
  assert.deepEqual(play("table-8-13", 3, { outcomes: [ok] }), ["fatigue 2"], "11: успех");
  assert.deepEqual(play("table-8-13", 4, { outcomes: [fail], dice: [5] }), ["prone", "charDamage int 5", "charLoss int 1", "stun r2"], "12");
  const int = applyCharLoss(applyCharDamage({ base: 30, permLoss: 0, damage: 0 }, 5), 1);
  assert.deepEqual([int.base - int.permLoss, currentCharValue(int)], [29, 24], "12: база 29, текущее 24");
});

test("OW-COMBAT-CRIT-EXPLOSIVE: кейсы 10, 13–20", () => {
  const e10 = critRowEffects({ tableId: "table-8-12", row: 10, applicationId: "t" });
  assert.deepEqual(settleCritEffects(e10, (e) => (e.cond ? no : null), () => {}).map(fmt), ["death", "area shockwave"], "10: боеприпасов нет");
  const shock = e10.flatMap((e) => (e.kind === "when" ? e.onTrue : [e])).find((e) => e.kind === "area" && e.what === "shockwave");
  assert.deepEqual(shock.radius, { detonation: "ammoBlast", else: "1к10" },
    "10: радиус волны = радиус детонации строки 9, иначе собственный 1к10 м (D-127 «в»); выбор за вызывающей");
  assert.deepEqual(play("table-8-13", 8), ["death", "hazard remains"], "13");
  const panic = critRowEffects({ tableId: "table-8-13", row: 10, applicationId: "t" }).at(-1);
  assert.equal(panic.who, "alliesOfVictim");
  assert.deepEqual(settleCritEffects(panic.effects, () => fail, () => {}).map(fmt), ["forcedAction nextTurn"], "14: бежит весь следующий ход");
  assert.deepEqual(play("table-8-14", 4, { zone: "leftLeg", dice: [3, 6] }),
    ["knockback 2 random", "prone", "move standUpFull", "move half r6"], "15");
  assert.deepEqual(play("table-8-14", 5, { zone: "rightLeg", outcomes: [fail], dice: [5, 3] }),
    ["amputation foot@rightLeg", "charLoss ag 3", "fatigue 2"], "16");
  assert.deepEqual(play("table-8-14", 6, { zone: "rightLeg", outcomes: [fail], dice: [4] }),
    ["fatigue 4", "limbBroken @rightLeg untilHealed", "limbLossProcedure foot@rightLeg"], "17");
  assert.deepEqual(play("table-8-14", 9, { zone: "leftLeg" }), ["amputation leg@leftLeg", "death", "area legBlast 1к10+2"], "18");
  const r19 = play("table-8-14", 3, { zone: "leftLeg", dice: [6, 7] });
  assert.deepEqual(r19[0], "charDamage ag 13", "19");
  assert.ok(!r19.some((x) => x.startsWith("limbBroken")), "19: без «сломанной ноги»");
  assert.deepEqual(play("table-8-11", 7, { zone: "leftArm", outcomes: [fail], filters: { nightmare: true } }), ["death"], "20: провал");
  assert.deepEqual(play("table-8-11", 7, { zone: "leftArm", outcomes: [ok], filters: { nightmare: true } }), [], "20: строка игнорируется");
});

test("OW-COMBAT-CRIT-IMPACT: кейсы 1–8, 10, 12, 13, 15–20", () => {
  assert.deepEqual(play("table-8-15", 1, { zone: "rightArm" }), ["dropItem @rightArm"], "1");
  assert.deepEqual(play("table-8-15", 3, { zone: "leftArm" }), ["dropItem @leftArm", "stun r1", "itemBreakChance droppedFromHit 10%"], "2");
  assert.deepEqual(play("table-8-15", 4, { zone: "rightArm", outcomes: [ok] }), ["dropItem @rightArm"], "3: успех");
  assert.deepEqual(play("table-8-15", 4, { zone: "rightArm", outcomes: [fail], dice: [3, 8] }),
    ["dropItem @rightArm", "charDamage ws 3", "charDamage bs 8"], "3: провал");
  assert.deepEqual(play("table-8-15", 6, { zone: "rightArm", outcomes: [fail] }).slice(0, 3), ["fatigue 1", "charLoss ws 2", "charLoss bs 2"], "4");
  assert.deepEqual(play("table-8-15", 8, { zone: "leftArm", outcomes: [fail] }), ["amputation arm@leftArm", "death"], "5: 36");
  assert.deepEqual(play("table-8-15", 8, { zone: "leftArm", outcomes: [ok], dice: [5, 6] }),
    ["amputation arm@leftArm", "stun r5", "fatigue 6", "bleeding"], "5: 35");
  const s6 = play("table-8-15", 10, { zone: "rightArm" });
  assert.deepEqual(s6, ["amputation arm@rightArm", "death", "area boneShrapnel 1к5-3"], "6");
  assert.deepEqual([rollAmount("1к5-3", () => 10), rollAmount("1к5-3", () => 3)], [2, -1], "6: 2 / ≤ 0");
  assert.deepEqual(play("table-8-16", 4, { outcomes: [ok], dice: [6] }), ["charDamage t 6"], "7: Ag 40");
  assert.deepEqual(play("table-8-16", 6, { dice: [7, 2] }), ["knockback 4 awayFromAttacker", "prone", "stun r2", "fatigue 1"], "8");
  const r9 = critRowEffects({ tableId: "table-8-16", row: 7, applicationId: "t" });
  assert.deepEqual([r9[0].pct, r9[0].per, r9[0].duration], [20, "round", "untilMedical"], "9: 20 % за раунд с действием");
  // 9 (Q-139): при наложении риск не бросается — накладывается экземпляр
  assert.deepEqual(play("table-8-16", 7, { dice: [3] }), ["recurringChance 20% untilMedical", "charLoss t 2"], "9: Вын 35 → 33");
  const risk = settleCritEffects(filterCritEffects(r9), () => { throw new Error("бросок при наложении"); }, () => {})[0];
  const d100 = (v) => () => ({ hit: v <= risk.pct });
  assert.equal(recurringRiskStep(risk, { event: "turnEnd", acted: false }, d100(1)).due, false, "9: раунд 1 — лежит, броска нет");
  assert.deepEqual(recurringRiskStep(risk, { event: "turnEnd", acted: true }, d100(40)), { due: true, hit: false, effects: [], ends: false }, "9: раунд 2 — жив");
  const r3 = recurringRiskStep(risk, { event: "turnEnd", acted: true }, d100(15));
  assert.deepEqual([r3.hit, critDeath(settleCritEffects(r3.effects, () => ok, () => {})).died], [true, true], "9: раунд 3 — реакция, смерть");
  // 9a: в свой ход ничего, реакция после хода → бросок сразу; вторая реакция в том же раунде — нет
  assert.equal(recurringRiskStep(risk, { event: "turnEnd", acted: false }, d100(1)).due, false, "9a: свой ход без действий");
  assert.equal(recurringRiskStep(risk, { event: "reaction", acted: true, afterOwnTurn: true }, d100(18)).hit, true, "9a: к100 18 — смерть");
  assert.equal(recurringRiskStep(risk, { event: "reaction", acted: true, afterOwnTurn: true }, d100(60)).hit, false, "9a: к100 60 — жив");
  assert.equal(recurringRiskStep(risk, { event: "reaction", acted: true, afterOwnTurn: true, rolledThisRound: true }, d100(1)).due, false, "9a: второй реакции броска нет");
  assert.equal(recurringRiskStep(risk, { event: "reaction", acted: true, afterOwnTurn: false }, d100(1)).due, false, "реакция до хода — бросок в конце хода");
  assert.throws(() => recurringRiskStep(r9[1], { event: "turnEnd" }, d100(1)), RangeError);
  assert.throws(() => recurringRiskStep(risk, { event: "roundEnd" }, d100(1)), RangeError);
  assert.deepEqual(play("table-8-16", 10, {}).slice(0, 1), ["death"], "10");
  assert.deepEqual(play("table-8-17", 5, { dice: [5] }),
    ["fatigue 1", "stun r1", "knockback 3 awayFromAttacker", "charLoss int 1"], "12");
  assert.deepEqual(play("table-8-17", 7, { dice: [4, 3] }), ["stun r4", "move half h3"], "13");
  assert.deepEqual(play("table-8-18", 2, { zone: "leftLeg", outcomes: [fail] }), ["move half r1", "stun r1", "prone"], "15");
  assert.deepEqual(play("table-8-18", 5, { zone: "rightLeg" }), ["stun r1", "move fixed1m untilMedical", "prone", "narrative"], "16");
  assert.deepEqual(play("table-8-18", 6, { zone: "rightLeg", outcomes: [ok], dice: [5] }), ["limbUseless foot@rightLeg w4", "move half untilMedical"], "17: 30");
  assert.deepEqual(play("table-8-18", 6, { zone: "rightLeg", outcomes: [fail] }), ["limbLossProcedure foot@rightLeg", "move half untilMedical"], "17: 40");
  assert.deepEqual(play("table-8-18", 8, { zone: "leftLeg", outcomes: [ok], dice: [8] }),
    ["charLoss ag 4", "amputation leg@leftLeg", "bleeding"], "18: T 30");
  assert.deepEqual(play("table-8-18", 8, { zone: "leftLeg", outcomes: [fail], dice: [8] }).slice(0, 1), ["death"], "18: T 40");
  assert.deepEqual(play("table-8-18", 10, { zone: "leftLeg" }), ["death", "area silence"], "19");
  assert.deepEqual(play("table-8-18", 8, { zone: "rightLeg", outcomes: [ok], filters: { dutyBeyondReason: true } }),
    ["amputation leg@rightLeg"], "20: «Долг превыше рассудка»");
});

test("OW-COMBAT-CRIT-IMPACT: кейсы 11, 14 (штрафы складываются; доп. атака)", () => {
  const p = play("table-8-17", 2, { dice: [4] });
  assert.deepEqual(p, ["testPenalty per+int -10 r2"]);
  const both = [...critRowEffects({ tableId: "table-8-17", row: 2, applicationId: "t" }), ...critRowEffects({ tableId: "table-8-17", row: 2, applicationId: "t" })];
  assert.equal(both.reduce((s, e) => s + e.value, 0), -20, "11: −20");
  const extra = critRowEffects({ tableId: "table-8-17", row: 10, applicationId: "t" }).at(-1);
  assert.deepEqual([extra.kind, extra.id, extra.rangedMode, extra.outsideBudget, extra.outsideLimit, extra.grantSource],
    ["extraAttack", "standardAttack", "single", true, true, "crit-8-17"], "14, 14a");
});

test("OW-COMBAT-CRIT-RENDING: кейсы 1–4a, 5, 6, 8, 9, 11–22", () => {
  assert.deepEqual(play("table-8-19", 4, { zone: "rightArm", dice: [6] }), ["prone", "fatigue 2", "limbUseless @rightArm r6"], "1");
  assert.deepEqual(play("table-8-19", 6, { zone: "leftArm", outcomes: [fail] }).slice(0, 2), ["stun r1", "limbLossProcedure hand@leftArm"], "2: 40");
  assert.deepEqual(play("table-8-19", 6, { zone: "leftArm", outcomes: [ok], dice: [5] }).slice(0, 2), ["stun r1", "limbUseless hand@leftArm w4"], "2: 30");
  assert.deepEqual(play("table-8-19", 7, { zone: "rightArm", dice: [4] }), ["charDamage s 4", "limbBroken @rightArm untilHealed", "bleeding"], "3");
  assert.deepEqual(play("table-8-19", 10, { zone: "leftArm", outcomes: [yes, { hit: true }] }),
    ["amputation arm@leftArm", "death", "area strayShot"], "4: 04");
  assert.deepEqual(play("table-8-19", 10, { zone: "leftArm", outcomes: [yes, { hit: false }] }), ["amputation arm@leftArm", "death"], "4: 06");
  assert.deepEqual(play("table-8-19", 10, { zone: "leftArm", outcomes: [no] }), ["amputation arm@leftArm", "death"], "4a: в отрубленной руке нет дальнего");
  assert.deepEqual(play("table-8-20", 1, { outcomes: [yes] }), [], "5: флак-жилет");
  assert.deepEqual(play("table-8-20", 1, { outcomes: [no] }), ["fatigue 1"], "5: без доспеха (природная не считается)");
  assert.deepEqual(play("table-8-20", 2, { outcomes: [fail] }), ["fatigue 1", "stun r1"], "6");
  assert.deepEqual(play("table-8-20", 7, { outcomes: [yes], dice: [5] }), ["handOccupied untilMedical", "charLoss t 3", "bleeding"], "8: держит");
  const fight = play("table-8-20", 7, { outcomes: [no], dice: [5] });
  assert.deepEqual(fight, ["recurringChance 20% untilMedical", "charLoss t 3", "bleeding"], "8 (Q-139): при наложении броска нет");
  const gut = settleCritEffects(critRowEffects({ tableId: "table-8-20", row: 7, applicationId: "t" }), () => no, () => {})[0];
  assert.equal(recurringRiskStep(gut, { event: "reaction", acted: true, afterOwnTurn: true }, () => ({ hit: true })).due, false, "8: только конец своего хода");
  assert.deepEqual(recurringRiskStep(gut, { event: "turnEnd" }, () => ({ hit: false })), { due: true, hit: false, effects: [], ends: false }, "8: ход 1 — 20 % не выпало, риск остаётся");
  const t2 = recurringRiskStep(gut, { event: "turnEnd" }, () => ({ hit: true }));
  assert.equal(t2.ends, true, "8: ход 2 — выпало, риск снят");
  assert.deepEqual(settleCritEffects(t2.effects, () => ok, () => {}).map((e) => rollEffectDice(e, () => 5)).map(fmt), ["woundsDamage 10"], "8: 2к10 без брони и БВ");
  const wd = critRowEffects({ tableId: "table-8-20", row: 7, applicationId: "t" })[0].onFalse[0];
  assert.deepEqual([wd.per, wd.endsOnHit, wd.effects[0].ignoreArmour, wd.effects[0].ignoreTB], ["turnEnd", true, true, true]);
  assert.deepEqual(play("table-8-20", 8, { outcomes: [ok], dice: [5] }), ["charLoss t 5", "stun r1", "bleeding"], "9: T 30");
  assert.deepEqual(play("table-8-20", 8, { outcomes: [fail] }), ["death"], "9: T 36");
  assert.deepEqual(play("table-8-21", 1, { outcomes: [no] }), ["fatigue 1"], "11: без шлема");
  assert.deepEqual(play("table-8-21", 1, { outcomes: [yes] }), [], "11: в шлеме");
  assert.deepEqual(play("table-8-21", 2, { outcomes: [ok], dice: [7] }), ["testPenalty ws+bs -10 r7"], "12");
  assert.equal(critRowEffects({ tableId: "table-8-21", row: 4, applicationId: "t" })[1].test.mod, 20, "13: +20");
  assert.deepEqual(play("table-8-21", 4, { outcomes: [fail], dice: [4] }), ["charDamage per 4", "amputation eye"], "13: 56");
  assert.deepEqual(play("table-8-21", 5, { outcomes: [yes], dice: [5] }), ["dropItem helmet", "stun r3"], "14: в шлеме");
  assert.deepEqual(play("table-8-21", 5, { outcomes: [no, fail], dice: [3] }),
    ["amputation ear", "deaf untilMedical", "charLoss fel 1", "stun r2"], "14: без шлема");
  assert.deepEqual(play("table-8-21", 6, { outcomes: [{ value: 3 }], dice: [5] }), ["amputation eye", "fatigue 3", "bleeding"], "15: 3");
  assert.deepEqual(play("table-8-21", 6, { outcomes: [{ value: 5 }], dice: [6, 5] }), ["charLoss fel 6", "fatigue 3", "bleeding"], "15: 5");
  assert.deepEqual(play("table-8-21", 6, { outcomes: [{ value: 9 }], dice: [5] }), ["amputation ear", "deaf untilMedical", "fatigue 3", "bleeding"], "15: 9");
  assert.deepEqual(play("table-8-21", 7, { dice: [8] }), ["blind permanent", "charLoss fel 8", "narrative", "bleeding", "stun r1"], "16");
  assert.deepEqual(play("table-8-22", 2, { zone: "leftLeg", outcomes: [fail] }), ["prone", "bleeding", "narrative"], "18: 36");
  assert.deepEqual(play("table-8-22", 2, { zone: "leftLeg", outcomes: [ok] }), ["narrative"], "18: 30");
  assert.deepEqual(play("table-8-22", 6, { zone: "rightLeg", outcomes: [ok], dice: [5] }), ["limbUseless foot@rightLeg w4", "move half untilMedical", "bleeding"], "19: T 30");
  assert.deepEqual(play("table-8-22", 6, { zone: "rightLeg", outcomes: [fail] }), ["limbLossProcedure foot@rightLeg", "bleeding"], "19: T 40");
  assert.deepEqual(play("table-8-22", 10, { zone: "leftLeg" }).slice(0, 2), ["amputation leg@leftLeg", "death"], "20");
  assert.deepEqual(play("table-8-22", 5, { zone: "rightLeg", outcomes: [fail] }), ["bleeding", "charLoss ag 1"], "21");
  const duty = { dutyBeyondReason: true };
  assert.deepEqual(play("table-8-21", 6, { outcomes: [{ value: 2 }], filters: duty }), ["amputation eye"], "22: к10 = 2");
  assert.deepEqual(play("table-8-21", 6, { outcomes: [{ value: 6 }], filters: duty }), [], "22: к10 = 6");
});

test("OW-COMBAT-CRITICAL: кейс 43 (applicationId обязателен; origin {tableId, row, applicationId} у всех, включая вложенные; limbLossProcedure)", () => {
  assert.throws(() => critRowEffects({ tableId: "table-8-19", row: 8 }), RangeError, "43: без applicationId — RangeError");
  assert.throws(() => critRowEffects({ tableId: "table-8-19", row: 8, applicationId: "" }), RangeError, "43: пустая строка — RangeError");
  const r8 = critRowEffects({ tableId: "table-8-19", row: 8, applicationId: "h1" }, { zone: "rightArm" });
  const flat = (list) => list.flatMap((e) => [e, ...(e.onFail ?? []), ...(e.onSuccess ?? [])]);
  for (const e of flat(r8)) {
    assert.deepEqual(e.origin, { tableId: "table-8-19", row: 8, applicationId: "h1" }, `43: origin у ${e.kind}`);
  }
  const settled8 = settleCritEffects(r8, () => ({ success: true }), () => {});
  assert.equal(settled8.some((e) => e.kind === "limbLossProcedure"), false, "43: 8-19/8 — прямая ампутация, limbLossProcedure нет (D-094 «а»)");
  const r6 = critRowEffects({ tableId: "table-8-22", row: 6, applicationId: "h2" }, { zone: "rightLeg" });
  const proc = settleCritEffects(r6, () => ({ success: false }), () => {}).find((e) => e.kind === "limbLossProcedure"); // Вын 35, бросок 36 — провал
  assert.deepEqual([proc.part, proc.limb, proc.origin], ["foot", "rightLeg", { tableId: "table-8-22", row: 6, applicationId: "h2" }],
    "43: Вын 35, бросок 36 — провал limbLossTest, процедура несёт origin с applicationId");
});

test("OW-COMBAT-CRITICAL: кейс 43a (два применения одного попадания — два applicationId; два независимых bleeding)", () => {
  // цепной меч 1к10+2 Р, ББ 2, натуральная 10 → raw 15; флак 4 (нога), БВ 3 → dealt 10 (п. 0, ARMOUR/DAMAGE)
  const raw = rawDamage({ dice: [10], flat: 2, addSb: true, sb: 3 }).raw;
  assert.equal(raw, 15, "43a: raw 15");
  const arm = resolveArmourHit({
    zone: "rightLeg", raw, tb: 3,
    hit: { penCover: 0, penArmour: 2, penArmourNoViscous: 2 },
    pieces: [{ ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", quality: "common", layer: 0 }],
    wearer: {}, cover: null,
  });
  assert.equal(arm.dealtTotal, 10, "43a: dealt 10");
  const hit = resolveHitDamage({ wounds: { max: 10, damage: 3, crit: 0 }, n: arm.dealtTotal, attack: { kind: "melee", damageType: "rending", zone: "rightLeg" } });
  assert.deepEqual([hit.normal, hit.overflow, hit.critAdded, hit.effect], [7, 3, 3, { tableId: "table-8-22", row: 3 }], "43a: 7 ран + 3 крит. урона → 8-22/3");
  const fury = resolveFury({ success: true, faces: [{ face: 10, origin: "rolled", furyEligible: true }], dealt: arm.dealtTotal, critRolls: [5] });
  assert.equal(fury.fury, true, "43a: натуральная 10 — гнев");
  assert.deepEqual(critTable({ damageType: "rending", zone: "rightLeg", total: fury.critRoll }), { tableId: "table-8-22", row: 5 }, "43a: к5 = 5 → строка 5");
  const a1 = critRowEffects({ tableId: "table-8-22", row: 3, applicationId: "a1" }, { zone: "rightLeg" });
  const a2 = critRowEffects({ tableId: "table-8-22", row: 5, applicationId: "a2" }, { zone: "rightLeg" });
  const b1 = a1.filter((e) => e.kind === "bleeding");
  const b2 = a2.filter((e) => e.kind === "bleeding");
  assert.deepEqual([b1.length, b2.length], [1, 1], "43a: bleeding в обоих применениях");
  assert.equal(b1[0].origin.applicationId, "a1", "43a: первое применение — строка крит. урона");
  assert.equal(b2[0].origin.applicationId, "a2", "43a: второе применение — строка гнева, другой applicationId");
  assert.deepEqual([b1[0].source, b2[0].source], ["crit", "crit"], "43a: оба от строк крит. урона (D-083 «в» — независимые экземпляры)");
});

test("OW-COMBAT-CRIT-ENERGY: кейсы 3, 16 (рука отсутствует до медпомощи; два экземпляра «скорости вдвое» — одно значение)", () => {
  // 3: 8-7/7 — левая рука считается отсутствующей (limbBroken untilMedical), оглушение 1 раунд, 1к5 усталости
  assert.deepEqual(play("table-8-7", 7, { zone: "leftArm", dice: [3] }),
    ["limbBroken @leftArm untilMedical", "stun r1", "fatigue 2"], "3: 8-7/7");
  const arm = critRowEffects({ tableId: "table-8-7", row: 7, applicationId: "c3" }, { zone: "leftArm" })[0];
  const inst = { id: "arm3", kind: arm.kind, limb: arm.limb, duration: arm.duration, appliedAt: { round: 1, turnOf: "T" }, targetId: "T" };
  assert.equal(isEffectActive(inst, { round: 2, order: ["T"], current: "T" }), true, "3: до медпомощи рука отсутствует");
  assert.equal(isEffectActive(inst, { round: 2, order: ["T"], current: "T", medicalReceived: true }), false,
    "3: затем медпомощь — рука снова считается");
  // 16: 8-10/4, затем 8-10/5 от второго крита — скорость вдвое по обоим экземплярам (одно значение half)
  assert.deepEqual(play("table-8-10", 4, { zone: "leftLeg", dice: [4, 2] }),
    ["prone", "fatigue 1", "move half r6"], "16: 8-10/4 (2к10 = 6)");
  assert.deepEqual(play("table-8-10", 5, { zone: "leftLeg" }),
    ["move noRunCharge untilMedical", "move half untilMedical"], "16: 8-10/5");
  const half4 = rollEffectDice(critRowEffects({ tableId: "table-8-10", row: 4, applicationId: "c1" }, { zone: "leftLeg" })[2], () => 4);
  const row5 = critRowEffects({ tableId: "table-8-10", row: 5, applicationId: "c2" }, { zone: "leftLeg" });
  const at1 = { round: 1, turnOf: "T" };
  const mk = (e, i) => ({ id: `x${i}`, ...e, appliedAt: at1, targetId: "T" });
  const clock = { round: 2, order: ["T"], current: "T" };
  let eff = effectiveInstances([half4, ...row5].map(mk), clock);
  assert.deepEqual(eff.filter((i) => i.kind === "move" && i.mode === "half").length, 1,
    "16: два move half — одно значение half (группа взаимоисключения п. 4)");
  assert.equal(eff.some((i) => i.kind === "move" && i.mode === "noRunCharge"), true, "16: без бега и натиска");
  eff = effectiveInstances([half4, ...row5].map(mk), { ...clock, medicalReceived: true });
  assert.equal(eff.some((i) => i.kind === "move" && i.mode === "noRunCharge"), false, "16: медпомощь сняла untilMedical");
  assert.deepEqual(eff.filter((i) => i.kind === "move" && i.mode === "half").length, 1, "16: half r2к10 снова действует (D-083 «в»)");
  assert.equal(exclusiveGroup({ kind: "move", mode: "noRunCharge" }), null, "16: noRunCharge вне группы — не мешает half");
});

test("OW-COMBAT-CRIT-RENDING: кейсы 4b, 4d, 7, 10 (ампутация руки до теста; случайная цель выстрела; кровавые лужи; gore)", () => {
  // 4b: 8-19/8 — ампутация до теста при любом исходе (D-094 «а»)
  assert.deepEqual(play("table-8-19", 8, { zone: "rightArm", outcomes: [fail] }),
    ["amputation arm@rightArm", "death"], "4b: T провал — потеря правой руки и смерть");
  assert.deepEqual(play("table-8-19", 8, { zone: "rightArm", outcomes: [ok], dice: [4] }),
    ["amputation arm@rightArm", "stun r4", "bleeding"], "4b: T успех — потеря правой руки, оглушение 1к10, кровотечение");
  // 4d: 8-19/10+ — выстрел из отрубленной руки: цель — равновероятно один из персонажей в радиусе 2к10 м; никого — попадания нет (D-118 «б»)
  const raw4d = critRowEffects({ tableId: "table-8-19", row: 10, applicationId: "c4d" }, { zone: "leftArm" });
  const settled4d = settleCritEffects(filterCritEffects(raw4d, {}), (e) => (e.kind === "when" ? { holds: true } : { hit: true }), () => {});
  const area4d = settled4d.at(-1);
  assert.deepEqual([area4d.kind, area4d.what, area4d.radius, area4d.who, area4d.hits],
    ["area", "strayShot", "2к10", "randomInRadius", 1],
    "4d: к100 04 — выстрел есть; радиус 2к10 (в кейсе 7 м), цель А или Б равновероятно, никого — попадания нет");
  // 7: 8-20/5 — hazard «кровавые лужи» до конца боя; Вын 35 → 32 (временно); кровотечение
  assert.deepEqual(play("table-8-20", 5, { dice: [3] }), ["hazard bloodPools", "charDamage t 3", "bleeding"], "7: 8-20/5, 1к10 = 3");
  const pools = critRowEffects({ tableId: "table-8-20", row: 5, applicationId: "c7" })[0];
  assert.deepEqual([pools.what, pools.duration, pools.who, pools.effects[0].test.char, pools.effects[0].onFail.map((e) => e.kind)],
    ["bloodPools", "endOfCombat", "passingThrough", "ag", ["prone"]],
    "7: каждый, кто проходит, — Ag → провал: сбит с ног; опасность до конца боя");
  assert.equal(currentCharValue(applyCharDamage({ base: 35, permLoss: 0, damage: 0 }, 3)), 32, "7: Вын 32 (временно)");
  const poolInst = { id: "p", kind: "hazard", duration: "endOfCombat", appliedAt: { round: 1, turnOf: "T" }, targetId: "T" };
  assert.equal(isEffectActive(poolInst, { round: 2, order: ["T"], current: "T" }), true, "7: в бою лужи опасны");
  assert.equal(isEffectActive(poolInst, { round: 2, order: ["T"], current: "T", combatOver: true }), false, "7: после боя опасности нет");
  // 10: 8-20/10+ — смерть и hazard gore в пределах 4 м от трупа: каждый передвигающийся — Ag → провал: prone
  assert.deepEqual(play("table-8-20", 10, {}), ["death", "hazard gore"], "10: 8-20/10+");
  const gore = critRowEffects({ tableId: "table-8-20", row: 10, applicationId: "c10" })[1];
  assert.deepEqual([gore.what, gore.radius, gore.duration, gore.who, gore.effects[0].test.char, gore.effects[0].onFail.map((e) => e.kind)],
    ["gore", 4, "endOfCombat", "moving", "ag", ["prone"]],
    "10: радиус 4 м (в 3 м идущий касается — сбит с ног при провале Ag; в 5 м — не касается)");
});

test("OW-COMBAT-CRIT-IMPACT: кейс 14b (каждое срабатывание 8-17/10+ — отдельный грант, цепочка не ограничена)", () => {
  const grants = ["c1", "c2", "c3"].map((id) => critRowEffects({ tableId: "table-8-17", row: 10, applicationId: id }).at(-1));
  for (const [g, id] of grants.map((g, i) => [g, `c${i + 1}`])) {
    assert.deepEqual(
      [g.kind, g.id, g.type, g.rangedMode, g.sameWeapon, g.noMove, g.outsideBudget, g.outsideLimit, g.grantSource, g.origin.applicationId],
      ["extraAttack", "standardAttack", "half", "single", true, true, true, true, "crit-8-17", id],
      `14b: грант ${id} — отдельное применение 8-17/10+`,
    );
  }
  assert.equal(new Set(grants.map((g) => g.origin.applicationId)).size, 3,
    "14b: третий удар по второму врагу — новый грант с другим instance, цепочка не ограничена (D-094 «в»)");
});

/* ───────────── 8-17/10+: немедленная доп. атака при долге «Спасителя» (D-134 «а», кейс 14d) ───────────── */

test("OW-COMBAT-CRIT-IMPACT кейс 14d (D-129 «а», D-134 «а», ACTIONS п. 2a): доп. атака вне своего хода при долге «Спасителя» — CAPPED, грант сгорает", () => {
  // выстрел вне своего хода даёт 8-17/10+ (как 14c), но у стрелка долг «Спасителя»
  const g = critRowEffects({ tableId: "table-8-17", row: 10, applicationId: "c14d" }).at(-1);
  assert.deepEqual([g.kind, g.id, g.outsideBudget, g.outsideLimit, g.grantSource],
    ["extraAttack", "standardAttack", true, true, "crit-8-17"], "14d: грант доп. атаки 8-17/10+");
  assert.deepEqual(extraAttackAllowed({ actionCaps: [{ source: "guardian", cap: "all" }] }),
    { ok: false, code: "CAPPED" }, "14d: доп. выстрела нет, грант crit-8-17 сгорает (долг сильнее D-129 «а»)");
  // тот же стрелок без долга — доп. выстрел (14c)
  assert.deepEqual(extraAttackAllowed({}), { ok: true }, "14d: без долга — доп. выстрел");
  // прочие cap вне своего хода не действуют (ACTIONS п. 2a)
  assert.deepEqual(extraAttackAllowed({ actionCaps: [{ source: "pinned", cap: "oneHalf" }] }), { ok: true }, "14d: oneHalf — не мешает");
  assert.throws(() => extraAttackAllowed({ actionCaps: [{ source: "s1" }] }), RangeError, "14d: элемент без cap — RangeError (контракт п. 2a)");
});

// B-064 C-069 (критерии Q-263): верхние записи и opts — null/чужие формы — RangeError
test("OW-COMBAT-CRITICAL B-064/C-069: critRowEffects/rollEffectDice — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { tableId: "table-8-16" }), "p", 7]) {
        if (bad === null || typeof bad === "string" || typeof bad === "number") {
      assert.throws(() => critRowEffects(bad), (e) => e instanceof RangeError && e.message.includes("critRowEffects должен быть объектом"), `critRowEffects ${String(typeof bad)} — RangeError формы`);
    } else {
      assert.throws(() => critRowEffects(bad), RangeError, `critRowEffects ${String(typeof bad)} — RangeError`);
    }
    assert.throws(() => rollEffectDice({ kind: "stun" }, () => 5, bad), RangeError, `rollEffectDice opts ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => critRowEffects({ tableId: "table-8-16", row: 3, applicationId: "a1" }, null), RangeError, "critRowEffects opts null — RangeError");
  assert.deepEqual(rollEffectDice({ kind: "stun" }, () => 5, {}), { kind: "stun" }, "корректный вход — прежнее поведение");
});

// B-064 C-072 (ответ аналитика C-069): effect — запись (requireRecord до чтения полей)
test("OW-COMBAT-CRITICAL C-072: rollEffectDice effect — null/массив/строка — RangeError", () => {
  const d10 = () => 5;
  assert.throws(() => rollEffectDice(null, d10), (e) => e instanceof RangeError && e.message.includes("effect должен быть объектом"), "effect null — RangeError формы (мутация «вернуть старый отказ» падает)");
  assert.throws(() => rollEffectDice(Object.assign([], { kind: "stun" }), d10), RangeError, "effect-массив — RangeError");
  assert.throws(() => rollEffectDice("stun", d10), RangeError, "effect-строка — RangeError");
  assert.deepEqual(rollEffectDice({ kind: "stun" }, d10), { kind: "stun" }, "корректный вход — прежнее поведение");
  assert.throws(() => rollEffectDice({ kind: "chance", effects: [] }, d10), RangeError, "условный — прежний отказ «сначала разрешить ветви»");
});
