/**
 * Тест-кейсы карточки OW-COMBAT-INITIATIVE (инициатива: значение, порядок, внезапность, D-121).
 * Ожидания — из таблицы «Тест-кейсы» карточки дословно. Фикстуры: гвардеец Лов 35 (agB 3), без
 * талантов, обычная гравитация. Инициатива вычисляется один раз; единственный переброс —
 * gmReinitiative Мастера (D-121). +30 по захваченным — выход ACTIONS п. 4.6 (attackTestModifiers);
 * CIRCUMSTANCES получает surpriseBonusApplied (D-080 «в», Q-161).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  rollInitiative, initiativeOrder, adjustInitiative, addParticipant, gmReinitiative,
  surpriseRoundActors, roomBreach, endOfRound, riderAndMount,
} from "../../system/module/data/initiative.mjs";
import { attackTestModifiers, effectiveSurprised } from "../../system/module/data/actions.mjs";
import { circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";

/* ───────────── фикстуры ───────────── */

// к10-инъекция: последовательность значений по кругу
const seq10 = (...values) => { let i = 0; return () => values[(i++) % values.length] / 10; }; // (v-1)/10 → грань v
const guard = (over = {}) => ({ id: "A", agB: 3, ...over });

/* ───────────── п. 2 значение инициативы (кейсы 1–10, 15, 15a, 22, 23) ───────────── */

test("OW-COMBAT-INITIATIVE #1: к10 = 6 → init 9 [Ц4]; #23: к10 вне 1–10 / agB < 0 — RangeError", () => {
  assert.deepEqual(rollInitiative({ roll: 6, agB: 3 }).init, 9, "1: 6 + 3");
  assert.throws(() => rollInitiative({ roll: 0, agB: 3 }), RangeError, "23: roll 0");
  assert.throws(() => rollInitiative({ roll: 11, agB: 3 }), RangeError, "23: roll 11");
  assert.throws(() => rollInitiative({ roll: 5, agB: -1 }), RangeError, "23: agB < 0");
});

test("OW-COMBAT-INITIATIVE #2: «Молниеносные рефлексы» 3 и 8 → 11 [Ц13]; #3: очко судьбы → 13 [Ц12]", () => {
  assert.deepEqual(rollInitiative({ roll: 3, roll2: 8, agB: 3 }).init, 11, "2: max(3, 8) + 3");
  assert.deepEqual(rollInitiative({ roll: 3, roll2: 8, agB: 3 }).roll, 8, "2: бросок — наибольший");
  assert.deepEqual(rollInitiative({ roll: 4, fate: true, agB: 3 }).init, 13, "3: roll = 10 + 3");
});

test("OW-COMBAT-INITIATIVE #4: «Боевое чутьё» (perB 4), к10 = 5 → 9 (замена) [Ц14]", () => {
  const r = rollInitiative({ roll: 5, agB: 3, perB: 4, choose: "per" });
  assert.deepEqual([r.init, r.bonusFrom, r.bonus], [9, "per", 4], "4: пер заменяет бонус Ловкости");
});

test("OW-COMBAT-INITIATIVE #5: «Боевое построение» (intB 5 у обладателя Инт 52), к10 = 5 → 5 + 5 + 1 = 11 [Ц15]", () => {
  const r = rollInitiative({ roll: 5, agB: 3, intB: 5, choose: "int", mods: [{ source: "battleFormation", value: 1 }] });
  assert.deepEqual(r.init, 11, "5: замена + мод «Боевого построения» +1");
});

test("OW-COMBAT-INITIATIVE #6: перегружен, к10 = 5 → 5 + 1 = 6 [Ц17]; #7: высокая гравитация, agB 2, к10 = 4 → 5 (не ниже 1) [Ц19]", () => {
  assert.deepEqual(rollInitiative({ roll: 5, agB: 3, overload: true }).init, 6, "6: 3 − 2 = 1");
  assert.deepEqual(rollInitiative({ roll: 4, agB: 2, highGrav: true }).init, 5, "7: max(1, 2 − 2) = 1");
  assert.deepEqual(rollInitiative({ roll: 4, agB: 2, lowGrav: true }).init, 8, "18: низкая гравитация +2");
});

test("OW-COMBAT-INITIATIVE #8: «Боевое чутьё» (perB 4) на мире высокой гравитации → 4 без поправки (вывод п. 2)", () => {
  const r = rollInitiative({ roll: 3, agB: 2, perB: 4, choose: "per", highGrav: true });
  assert.deepEqual([r.bonus, r.bonusFrom], [4, "per"], "8: поправки среды — только к бонусу Ловкости");
  assert.deepEqual(r.agBInit, 1, "8: agBInit всё же с поправкой (для ничьей)");
});

test("OW-COMBAT-INITIATIVE #9: подогнанное оружие, к10 = 6 → 10, на весь бой [Ц20], D-111 «а»; #10: «Паранойя» + «Боевое построение» → 10 [Ц15][Ц16]", () => {
  assert.deepEqual(rollInitiative({ roll: 6, agB: 3, mods: [{ source: "fitted", value: 1 }] }).init, 10, "9: +1 в бросок на весь бой");
  const r = rollInitiative({ roll: 2, agB: 3, intB: 5, choose: "int", mods: [{ source: "battleFormation", value: 1 }, { source: "paranoia", value: 2 }] });
  assert.deepEqual(r.init, 10, "10: 2 + 5 + 1 + 2");
  const dedup = rollInitiative({ roll: 2, agB: 3, mods: [{ source: "paranoia", value: 2 }, { source: "paranoia", value: 2 }] });
  assert.deepEqual(dedup.init, 7, "п. 2: один источник — один раз (вывод)");
});

test("OW-COMBAT-INITIATIVE: choose 'max' — движок предлагает наибольший (вывод п. 2); валидация mods", () => {
  assert.deepEqual(rollInitiative({ roll: 5, agB: 3, perB: 4 }).bonusFrom, "per", "max: agBInit 3 < 4 → per");
  assert.deepEqual(rollInitiative({ roll: 5, agB: 3, perB: 4 }).bonus, 4, "max → per");
  assert.deepEqual(rollInitiative({ roll: 5, agB: 6, perB: 4 }).bonus, 6, "max → ag");
  assert.throws(() => rollInitiative({ roll: 5, agB: 3, choose: "per" }), RangeError, "per без perB");
  assert.throws(() => rollInitiative({ roll: 5, agB: 3, mods: [{ value: 2 }] }), RangeError, "mods без source");
  assert.throws(() => rollInitiative({ roll: 5, agB: 3, mods: [{ source: "x", value: 1.5 }] }), RangeError, "mods value не целое");
});

test("OW-COMBAT-INITIATIVE #15/15a: группа NPC — общий бросок, свои бонус и моды [Ц9], Q-098: все 10 / 10 и 8", () => {
  const orcs = [1, 2, 3, 4, 5].map(() => rollInitiative({ roll: 7, agB: 3 }).init);
  assert.deepEqual(orcs, [10, 10, 10, 10, 10], "15: один бросок на группу");
  const a = rollInitiative({ roll: 7, agB: 3 }).init;
  const b = rollInitiative({ roll: 7, agB: 3, overload: true }).init;
  assert.deepEqual([a, b], [10, 8], "15a: 7 + 3 = 10; перегруженный 7 + (3 − 2) = 8");
});

test("OW-COMBAT-INITIATIVE #22: всадник init 11 — скакун 11 [Ц25]", () => {
  const { rider, mount } = riderAndMount({ rider: { id: "rider", init: 11, agBInit: 3 } });
  assert.deepEqual([rider.init, mount.init], [11, 11], "22: одно значение всадника");
  assert.deepEqual(mount.id, "rider-mount", "22: скакун ходит на том же месте");
  assert.deepEqual(riderAndMount({ rider: { id: "v", init: 7 } }).mount, { id: "v-mount", init: 7 }, "22: agBInit не обязателен у скакуна");
  assert.deepEqual(riderAndMount({ rider: { id: "v", init: 5 }, mountId: "лошадь" }).mount.id, "лошадь", "22: имя скакуна");
});

/* ───────────── п. 3 порядок (кейсы 11–15, 21) ───────────── */

test("OW-COMBAT-INITIATIVE #11: ничья 10 — А agB 4 («Боевое чутьё»), Б agB 5 → Б первым [Ц10], D-111 «б»", () => {
  const r = initiativeOrder({ actors: [
    { id: "A", init: 10, agBInit: 4 }, // в броске была замена perB 6 — ничья всё равно по Ловкости
    { id: "B", init: 10, agBInit: 5 },
  ] });
  assert.deepEqual(r.ids, ["B", "A"], "11: больший agBInit, не тот, что прибавлялся");
});

test("OW-COMBAT-INITIATIVE #12: ничья 10 при равных agBInit — переброс к10 до различия [Ц10]", () => {
  const r = initiativeOrder({ actors: [{ id: "C", init: 10, agBInit: 3 }, { id: "D", init: 10, agBInit: 3 }], rng: seq10(4, 9) });
  assert.deepEqual(r.ids, ["D", "C"], "12: переброс 9 > 4");
  const r2 = initiativeOrder({ actors: [{ id: "C", init: 10, agBInit: 3 }, { id: "D", init: 10, agBInit: 3 }], rng: seq10(7, 7, 2, 5) });
  assert.deepEqual(r2.ids, ["D", "C"], "12: равный переброс повторяется");
  assert.throws(() => initiativeOrder({ actors: [{ id: "C", init: 10, agBInit: 3 }, { id: "D", init: 10, agBInit: 3 }] }), RangeError,
    "12: ничья без rng");
});

test("OW-COMBAT-INITIATIVE #13: во втором раунде А перегружается — init прежний (D-111 «в»): порядок пересчитывается только adjustInitiative/gmReinitiative", () => {
  const r = initiativeOrder({ actors: [{ id: "A", init: 9, agBInit: 3 }, { id: "B", init: 6, agBInit: 2 }] });
  const same = initiativeOrder({ actors: r.order }); // «изменение перегруза» не пересчитывает init
  assert.deepEqual(same.ids, ["A", "B"], "13: без adjustInitiative порядок прежний");
  assert.deepEqual(rollInitiative({ roll: 6, agB: 3, overload: true }).init, 7, "13: новый участник считался бы 7 — но init фиксирован");
});

test("OW-COMBAT-INITIATIVE #14: шеф 3 ступени — враг init 12 → 9, пересортировка [Ц24]", () => {
  const r = adjustInitiative({
    actors: [{ id: "ally", init: 8, agBInit: 3 }, { id: "enemy", init: 12, agBInit: 3 }, { id: "chief", init: 6, agBInit: 4 }],
    id: "enemy", delta: -3,
  });
  assert.deepEqual(r.ids, ["enemy", "ally", "chief"], "14: 12 → 9 — враг снова первый (8 у союзника); шеф 6 последним");
  assert.throws(() => adjustInitiative({ actors: r.order, id: "нет", delta: -1 }), RangeError, "14: нет участника");
});

test("OW-COMBAT-INITIATIVE #21: новый участник в раунде 3, init 15, текущий ход у init 8 — первый ход раунд 4 [Ц10]", () => {
  const r = addParticipant({
    actors: [{ id: "A", init: 9, agBInit: 3 }, { id: "B", init: 8, agBInit: 3 }],
    participant: { id: "N", init: 15, agBInit: 3 },
    currentInit: 8, round: 3,
  });
  assert.deepEqual(r.ids, ["N", "A", "B"], "21: вставка на своё место");
  assert.deepEqual(r.firstTurnRound, 4, "21: место 15 уже пройдено — со следующего раунда");
  const r2 = addParticipant({
    actors: [{ id: "A", init: 9, agBInit: 3 }], participant: { id: "M", init: 5, agBInit: 3 }, currentInit: 9, round: 3,
  });
  assert.deepEqual(r2.firstTurnRound, 3, "21: место ещё не пройдено — в текущем раунде");
});

/* ───────────── п. 1 внезапность (кейсы 16, 16a, 16d, 17–19) ───────────── */

test("OW-COMBAT-INITIATIVE #16: засада — Б захвачен: без хода и реакций в раунде 1; с раунда 2 — по инициативе [Ц11]", () => {
  const r = surpriseRoundActors({ actors: [{ id: "A", surprised: false }, { id: "Б", surprised: true }] });
  assert.deepEqual([r.acts, r.skip], [["A"], ["Б"]], "16: захваченный пропускается");
  assert.deepEqual(r.surpriseBonusApplied, true, "16: флаг для CIRCUMSTANCES (D-080 «в»)");
  // со второго раунда surpriseRoundActors не вызывается — ходы по инициативе (Q-182: повторный вызов и тривиальный ассерт убраны)
});

test("OW-COMBAT-INITIATIVE #16a: «Мгновенная реакция» — неограниченный surpriseExempt даёт ход; scope 'meleeReactions' — нет (Q-098)", () => {
  const ok = effectiveSurprised({ surprisedThisRound: true, grants: [{ kind: "surpriseExempt", source: "instantReaction", id: "r1", scope: undefined }] });
  assert.deepEqual(ok, false, "16a: неограниченный грант — ход есть");
  const limited = effectiveSurprised({ surprisedThisRound: true, grants: [{ kind: "surpriseExempt", source: "twoFighters", id: "r2", scope: "meleeReactions" }] });
  assert.deepEqual(limited, true, "16a: ограниченный — ход пропущен (реакция ближнего боя доступна)");
  const r = surpriseRoundActors({ actors: [
    { id: "A", surprised: false },
    { id: "Б1", surprised: true, grants: [{ kind: "surpriseExempt", source: "instantReaction", id: "r1" }] },
    { id: "Б2", surprised: true, grants: [{ kind: "surpriseExempt", source: "twoFighters", id: "r2", scope: "meleeReactions" }] },
  ] });
  assert.deepEqual([r.acts, r.skip], [["A", "Б1"], ["Б2"]], "16a: эффективное состояние решает (ACTIONS п. 2.1)");
});

test("OW-COMBAT-INITIATIVE #16d: +30 ACTIONS п. 4.6 → цель 75; CIRCUMSTANCES с surpriseBonusApplied не даёт второго +30 (Q-161, D-080 «в»)", () => {
  const mods = attackTestModifiers({ id: "standardAttack", mode: "ranged", target: { surprised: true } }); // атакующий не захвачен
  assert.deepEqual(mods.some((m) => m.source === "surprise" && m.value === 30), true, "16d: ACTIONS п. 4.6 — +30 незахваченному атакующему");
  const target = 35 + mods.reduce((a, m) => a + m.value, 0); // ДБ 35 + 10 (стандартная, в mods) + 30
  assert.deepEqual(target, 75, "16d: 35 + 10 + 30 = 75");
  assert.deepEqual(resolveRolledTest(60, target).success, true, "16d: бросок 60 ≤ 75 — успех");
  const base = { test: "rangedAttack", self: { prone: false, highGround: false, terrain: "none", hiddenIn: "none" },
    env: { darkness: false, weather: false }, range: { band: "normal", pistolInMelee: false, traitBand: "normal", shortRange: false },
    target: { unaware: true, stunned: false, prone: false, helpless: false, engaged: false, engagedWithSelf: false, meleeHasDisabled: false, obscured: false, dim: false, fullyConcealed: false } };
  const withApplied = circumstanceModifiers({ ...base, surpriseBonusApplied: true });
  assert.deepEqual(withApplied.modifiers.some((m) => m.id === "unawareTarget"), false, "16d: второй +30 не начисляется");
  const withoutApplied = circumstanceModifiers({ ...base, surpriseBonusApplied: false });
  assert.deepEqual(withoutApplied.modifiers.some((m) => m.id === "unawareTarget" && m.value === 30), true, "16d: без ACTIONS-выхода +30 был бы от CIRCUMSTANCES");
});

test("OW-COMBAT-INITIATIVE #17: «Не спать!» успешен — Б не захвачен, +2 [Ц21]", () => {
  const r = rollInitiative({ roll: 6, agB: 3, mods: [{ source: "eyesUp", value: 2 }] });
  assert.deepEqual(r.init, 11, "17: +2 к инициативе");
  assert.deepEqual(surpriseRoundActors({ actors: [{ id: "Б", surprised: false }] }).acts, ["Б"], "17: не захвачен — ход есть");
});

test("OW-COMBAT-INITIATIVE #18–19: «Штурм помещения» — враги ниже персонажа захвачены; после броска — ORDER_NOT_ALLOWED [Ц22][Ц23]", () => {
  const before = roomBreach({ phase: "beforeRolls", charInit: 14, enemies: [{ id: "e1", init: 9 }, { id: "e2", init: 15 }] });
  assert.deepEqual(before, { ok: true, surprised: ["e1"] }, "18: враг с 9 захвачен, с 15 — нет");
  assert.deepEqual(roomBreach({ phase: "afterRolls" }), { ok: false, code: "ORDER_NOT_ALLOWED" }, "19: после броска");
  assert.throws(() => roomBreach({ phase: "мимо" }), RangeError, "phase вне множества");
});

/* ───────────── D-121: gmReinitiative и дополнительный раунд (кейсы 16b, 16c) ───────────── */

test("OW-COMBAT-INITIATIVE #16b: gmReinitiative в раунде 4, новый к10 = 4 → init 7; surprise = [Б] → раунд 5 внезапный, с 6 — новый порядок (D-121)", () => {
  const r = gmReinitiative({
    actors: [guard(), { id: "Б", agB: 4 }],
    rolls: { A: 4, Б: 9 },
    surprised: ["Б"],
  });
  assert.deepEqual(r.inits.A, 7, "16b: 4 + 3");
  assert.deepEqual(r.inits["Б"], 13, "16b: Б заново 9 + 4");
  assert.deepEqual(r.ids, ["Б", "A"], "16b: новый порядок");
  assert.deepEqual(r.surpriseRoundNext, true, "16b: ближайший раунд — раунд внезапности");
  const sr = surpriseRoundActors({ actors: [{ id: "A", surprised: false }, { id: "Б", surprised: true }] });
  assert.deepEqual(sr.skip, ["Б"], "16b: дополнительный раунд — Б без хода и реакций");
  assert.deepEqual(sr.acts, ["A"], "16b: А действует; с раунда 6 — по новому порядку");
  const noSurprise = gmReinitiative({ actors: [guard(), { id: "Б", agB: 4 }], rolls: { A: 4, Б: 9 } });
  assert.deepEqual(noSurprise.surpriseRoundNext, false, "D-121: surprised пуст — раунд обычный");
});

test("OW-COMBAT-INITIATIVE #16c: перегрузка и подкрепление без события Мастера — init прежний, раунда внезапности нет (D-111 «в», D-121)", () => {
  const r = initiativeOrder({ actors: [{ id: "A", init: 9, agBInit: 3 }, { id: "Б", init: 13, agBInit: 4 }] });
  const overloaded = { ...r.order.find((a) => a.id === "A"), agBInit: 1 }; // «перегрузился» посреди боя
  assert.deepEqual(overloaded.init, 9, "16c: init не пересчитывается — предикат без состояния");
  assert.deepEqual(initiativeOrder({ actors: [overloaded, r.order[0]] }).ids, ["Б", "A"], "16c: порядок фиксирован на весь бой");
  assert.deepEqual(gmReinitiative({ actors: [guard(), { id: "Б", agB: 4 }], rolls: { A: 6, Б: 9 } }).inits.A, 9,
    "16c: только gmReinitiative перебрасывает (D-121 «а»)");
});

/* ───────────── п. 0 конец раунда (кейс 20) ───────────── */

test("OW-COMBAT-INITIATIVE #20: эффект «до конца раунда» на В — снят по завершении раунда [Ц7]", () => {
  const r = endOfRound({ effects: [{ id: "aim", expire: "endOfRound" }, { id: "untilNextTurn" }, { id: "brace", expire: "endOfRound" }] });
  assert.deepEqual(r.effects, [{ id: "untilNextTurn" }], "20: остальные остаются");
  assert.deepEqual(r.expired, [{ id: "aim", expire: "endOfRound" }, { id: "brace", expire: "endOfRound" }], "20: снятые по expire");
  assert.throws(() => endOfRound({ effects: "нет" }), RangeError, "effects не массив");
});

/* ───────────── ревью Q-182 (C-035) ───────────── */

test("OW-COMBAT-INITIATIVE Q-182 O1: adjustInitiative/initiativeOrder не мутируют входные объекты участников", () => {
  const actors = [{ id: "A", init: 20, agBInit: 2 }, { id: "Б", init: 20, agBInit: 2 }];
  const snap = JSON.stringify(actors);
  let n = 0;
  const r = adjustInitiative({ actors, id: "A", delta: -5, rng: () => (n += 0.01) }); // ничьей нет — rng не нужен
  assert.equal(JSON.stringify(actors), snap, "вход adjustInitiative не изменился (−dos не трогает исходник)");
  assert.notEqual(r.order[0], actors[0], "элементы порядка — копии входных объектов");
  const o = initiativeOrder({ actors, rng: () => (n += 0.1) }); // ничья: перебросы 2 и 3 — различны
  assert.notEqual(o.order[0], actors[0], "initiativeOrder: элементы порядка — копии");
  o.order[0].init = 999; // мутация копии не бьёт по входу
  assert.equal(JSON.stringify(actors), snap, "мутация выхода не меняет вход");
  assert.notEqual(o.order[0], r.order[0], "два вызова — независимые копии");
});

test("OW-COMBAT-INITIATIVE Q-182 O3: endOfRound — элемент effects не объект → RangeError", () => {
  assert.throws(() => endOfRound({ effects: [{ expire: "endOfRound" }, 5] }), RangeError, "число — RangeError");
  assert.throws(() => endOfRound({ effects: [null] }), RangeError, "null — RangeError");
  const r = endOfRound({ effects: [{ expire: "endOfRound" }, { expire: "startOfRound" }] });
  assert.deepEqual([r.expired.length, r.effects.length], [1, 1], "объекты обрабатываются как раньше (кейс 20)");
});

// B-064 C-069 (критерии Q-263): верхние записи и поля — null/чужие формы — RangeError
test("OW-COMBAT-INITIATIVE B-064/C-069: верхние записи, fate/choose/surprised — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { roll: 3 }), "p", 7]) {
    assert.throws(() => rollInitiative(bad), RangeError, `rollInitiative ${String(typeof bad)} — RangeError`);
    assert.throws(() => initiativeOrder(bad), RangeError, `initiativeOrder ${String(typeof bad)} — RangeError`);
    assert.throws(() => roomBreach(bad), RangeError, `roomBreach ${String(typeof bad)} — RangeError`);
    assert.throws(() => endOfRound(bad), RangeError, `endOfRound ${String(typeof bad)} — RangeError`);
    assert.throws(() => riderAndMount(bad), RangeError, `riderAndMount ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => adjustInitiative(null), RangeError, "adjustInitiative null — RangeError");
  assert.throws(() => addParticipant(null), RangeError, "addParticipant null — RangeError");
  assert.throws(() => gmReinitiative(null), RangeError, "gmReinitiative null — RangeError");
  assert.throws(() => surpriseRoundActors(null), RangeError, "surpriseRoundActors null — RangeError");
  assert.throws(() => rollInitiative({ roll: 3, agB: 1, fate: null }), RangeError, "fate null — RangeError (мутация «вернуть === true» падает)");
  assert.throws(() => rollInitiative({ roll: 3, agB: 1, choose: null }), RangeError, "choose null — RangeError (мутация «вернуть ?? max» падает)");
  assert.throws(() => gmReinitiative({ actors: [{ id: "a", agB: 1, roll: 3 }], rolls: { a: 4 }, surprised: null }), RangeError, "surprised null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => riderAndMount({ rider: { id: "r", init: 5 }, mountId: null }), RangeError, "mountId null — RangeError (мутация «вернуть ?? default» падает)");
  assert.equal(rollInitiative({ roll: 3, agB: 1 }).init, 4, "корректный вход — прежнее поведение");
  assert.equal(riderAndMount({ rider: { id: "r", init: 5 } }).mount.id, "r-mount", "mountId без умолчания — прежнее поведение");
});
