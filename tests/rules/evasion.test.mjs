/**
 * Тест-кейсы карточки OW-COMBAT-EVASION (избегание атаки: уклонение и парирование).
 * Ожидания — дословно из таблицы «Тест-кейсы» карточки (не подгонять под код).
 * Фикстуры — по соглашению карточки: не указанные флаги — false, списки пусты, legsLost = 0,
 * evasionBonus нет, external пуст; в кейсах ближнего боя защищающийся вовлечён с атакующим
 * (attackerId ∈ engagedWith); права реакции — canReact (OW-COMBAT-ACTIONS), EVASION их не дублирует.
 * «цель N» — итог п. 2 (evasionTarget.value); ступени — OW-CORE-DEGREES.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "../../system/module/data/evasion.mjs";
import { canReact, spendReaction, effectiveSurprised } from "../../system/module/data/actions.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

// Оружие: реальный профиль несёт только особенности профиля (соглашение карточки).
const SWORD = { id: "меч", canWield: true, natural: false, traits: { balanced: true } };
const SWORD2 = { id: "меч 2", canWield: true, natural: false, traits: { balanced: true } };
const SHIELD = { id: "щит", canWield: true, natural: false, traits: { defensive: true } };
const TWOHANDER = { id: "двуручное оружие", canWield: true, natural: false, traits: { unbalanced: true } };
const EVISCERATOR = { id: "эвисцератор", canWield: true, natural: false, traits: { unwieldy: true } };
const POWER_SWORD = { id: "силовой меч", canWield: true, natural: false, traits: { balanced: true, powerField: true } };
const POWER_AXE = { id: "силовой топор", canWield: true, natural: false, traits: { unbalanced: true, powerField: true } };
const KNIFE = { id: "нож", canWield: true, natural: false, traits: {} };
const POTROSHITEL = { id: "потрошитель", canWield: true, natural: false, traits: {} };
const CHITIN = { id: "хитиновые отростки", canWield: true, natural: true, traits: {} };

// hitList: при c = 1 первым идёт попадание товарища C (D-015, D-033), затем S1…Ss; зоны не указаны, если не важны.
const hit = (hitId, target, zone = null) => ({ hitId, target, zone });
const selfHits = (s, zones = []) => Array.from({ length: s }, (_, i) => hit(`S${i + 1}`, "self", zones[i] ?? null));
const hitsSC = (s, c = 0, zones = []) => [...(c ? [hit("C", "comrade")] : []), ...selfHits(s, zones)];

const attack = (over = {}) => ({
  id: "atk",
  attackerId: "A",
  mode: "ranged",
  area: false,
  storm: false,
  hitList: hitsSC(1),
  attackerWeapon: null,
  noDodge: [],
  noParry: [],
  ...over,
});

const defender = (over = {}) => ({
  characteristics: { ag: 38, ws: 42 },
  agB: 3,
  skills: { dodge: 1, parry: 2 },
  isComrade: false,
  stunned: false,
  legsLost: 0,
  frenzied: false,
  surprised: false,
  unaware: false,
  grants: { battleRage: false, counterAttack: false },
  engagedWith: ["A"],
  hasNaturalWeapon: false,
  meleeWeapons: [],
  evasionBonus: 0,
  state: { counterAttackUsedThisTurn: false },
  ...over,
});
// Ветеран (ИП): ББ 42, Лов 38 (БЛ 3), «Уклонение» ранг 1 (+0), «Парирование» ранг 2 (+10).
const veteran = (over = {}) => defender(over);
// Культист (пример книги, с. 243): Лов 30, «Уклонение» ранг 1.
const cultist = (over = {}) => defender({ characteristics: { ag: 30, ws: 31 }, skills: { dodge: 1, parry: 0 }, ...over });
// Гвардеец (NPC, с. 356–357): ББ 35, Лов 35 (БЛ 3), «Уклонение» (ранг 1), «Парирования» нет (ранг 0); нож.
const guardsman = (over = {}) => defender({ characteristics: { ag: 35, ws: 35 }, skills: { dodge: 1, parry: 0 }, ...over });
// Мутант (с. 337): ББ 36, «Парирование» ранг 1, «Неистовство», «Природное оружие»; хитиновые отростки.
const mutant = (over = {}) =>
  defender({ characteristics: { ag: 30, ws: 36 }, skills: { dodge: 0, parry: 1 }, hasNaturalWeapon: true, meleeWeapons: [CHITIN], ...over });

const dodge = { skill: "dodge" };
const parry = (weaponId) => ({ skill: "parry", weaponId });

test("OW-COMBAT-EVASION #1–2: культист уклоняется от одиночного выстрела (пример книги, с. 243)", () => {
  const atk = attack({ attackerWeapon: { id: "лазган" } });
  const c = cultist();
  const t = evasionTarget(atk, c, dodge);
  assert.equal(t.characteristic, "ag", "1: характеристика — Ловкость [Ц10]");
  assert.equal(t.value, 30, "1: цель 30 [Ц10]");
  const fail = evasionTest(t.value, 56);
  const res1 = applyEvasion(atk, c, dodge, fail);
  assert.equal(fail.success, false, "1: провал [Ц1]");
  assert.deepEqual(res1.remaining, { self: 1, comrade: 0 }, "1: remaining = {1, 0}");
  assert.deepEqual(res1.negated, { self: 0, comrade: 0 }, "1: ничего не снято [Ц1]");
  const ok = evasionTest(t.value, 30);
  assert.deepEqual({ success: ok.success, dos: ok.dos }, { success: true, dos: 1 }, "2: успех, 1 ступень [Ц9]");
  const res2 = applyEvasion(atk, c, dodge, ok);
  assert.deepEqual(res2.negated, { self: 1, comrade: 0 }, "2: negated = {1, 0} [Ц9]");
  assert.deepEqual(res2.remaining, { self: 0, comrade: 0 }, "2: remaining = {0, 0} [Ц9]");
});

test("OW-COMBAT-EVASION B-025 (Q-144): дубликат id meleeWeapons — RangeError; нецелая цель evasionTest — RangeError", () => {
  const d = defender({ meleeWeapons: [{ id: "меч" }, { id: "меч" }] });
  assert.throws(() => evasionOptions(attack({ mode: "melee", hitList: hitsSC(1) }), d), RangeError, "дубликат id — ошибка данных (раньше бралось первое)");
  assert.throws(() => evasionTest(35.5, 20), RangeError, "нецелая цель — ошибка данных");
  assert.equal(evasionTest(35, 20).success, true, "целая цель — как раньше");
});

test("OW-COMBAT-EVASION #3: уклонение от длинной очереди автогана — 3 ступени, сняты последние (D-065)", () => {
  const atk = attack({ attackerWeapon: { id: "автоган" }, hitList: hitsSC(5) });
  const g = guardsman();
  const t = evasionTarget(atk, g, dodge);
  assert.equal(t.value, 35, "цель 35");
  const rolled = evasionTest(t.value, 12);
  assert.deepEqual({ success: rolled.success, dos: rolled.dos }, { success: true, dos: 3 }, "3 ступени");
  const res = applyEvasion(atk, g, dodge, rolled);
  assert.deepEqual(res.negatedIds, ["S3", "S4", "S5"], "без removeIds сняты S3, S4, S5 (последние n, D-065)");
  assert.deepEqual(res.remainingIds, ["S1", "S2"], "remainingIds = [S1, S2]");
  assert.deepEqual(res.remaining, { self: 2, comrade: 0 }, "remaining.self = 2");
});

test("OW-COMBAT-EVASION #4–5: «Штурмовое» — ступень снимает два попадания [Ц5]", () => {
  const atk = attack({ attackerWeapon: { id: "штурмовой болтер" }, storm: true, hitList: hitsSC(4) });
  const g = guardsman();
  const t = evasionTarget(atk, g, dodge);
  const rolled4 = evasionTest(t.value, 33);
  assert.deepEqual({ success: rolled4.success, dos: rolled4.dos }, { success: true, dos: 1 }, "4: бросок 33 — 1 ступень");
  const r4 = applyEvasion(atk, g, dodge, rolled4);
  assert.deepEqual(r4.negated, { self: 2, comrade: 0 }, "4: 1 ступень × 2 = 2");
  assert.deepEqual(r4.remaining, { self: 2, comrade: 0 }, "4: remaining.self = 2");
  const rolled5 = evasionTest(t.value, 5);
  assert.equal(rolled5.dos, 4, "5: бросок 05 — 4 ступени");
  const r5 = applyEvasion(atk, g, dodge, rolled5);
  assert.deepEqual(r5.negated, { self: 4, comrade: 0 }, "5: 4 × 2 = 8 > 4 → negated.self = 4");
  assert.deepEqual(r5.remaining, { self: 0, comrade: 0 }, "5: remaining.self = 0");
});

test("OW-COMBAT-EVASION #6: «Штурмовое» одиночным — снято единственное попадание (D-062)", () => {
  const atk = attack({ attackerWeapon: { id: "штурмовой болтер" }, storm: true, hitList: hitsSC(1) });
  const res = applyEvasion(atk, guardsman(), dodge, evasionTest(35, 35));
  assert.deepEqual(res.negated, { self: 1, comrade: 0 }, "total = 1: снято 1 [Ц1], D-062");
  assert.deepEqual(res.remaining, { self: 0, comrade: 0 });
});

test("OW-COMBAT-EVASION #7–8: парирование — ступени снимают попадания", () => {
  const v = veteran({ meleeWeapons: [SWORD] });
  const atk7 = attack({ mode: "melee", hitList: hitsSC(3), attackerWeapon: { id: "меч врага" } });
  const t7 = evasionTarget(atk7, v, parry("меч"));
  assert.equal(t7.value, 62, "7: цель 42 + 10 (ранг 2) + 10 (Сбалансированное) = 62 [Ц7][Ц20]");
  const rolled7 = evasionTest(t7.value, 41);
  assert.deepEqual({ success: rolled7.success, dos: rolled7.dos }, { success: true, dos: 3 }, "7: бросок 41 — 3 ступени");
  const r7 = applyEvasion(atk7, v, parry("меч"), rolled7);
  assert.deepEqual(r7.negated, { self: 3, comrade: 0 }, "7: negated.self = 3");
  const witch = attack({ mode: "melee", hitList: hitsSC(2), attackerWeapon: { id: "перчатка гидры" } });
  const rolled8 = evasionTest(62, 60);
  assert.deepEqual({ dos: rolled8.dos }, { dos: 1 }, "8: бросок 60 — 1 ступень");
  const r8 = applyEvasion(witch, v, parry("меч"), rolled8);
  assert.deepEqual(r8.negated, { self: 1, comrade: 0 }, "8: negated.self = 1 (D-063, не аннулирование всей атаки)");
  assert.deepEqual(r8.remaining, { self: 1, comrade: 0 }, "8: remaining.self = 1");
});

test("OW-COMBAT-EVASION #9: огонь на подавление — 2 попадания, 1 ступень (D-063)", () => {
  const atk = attack({ attackerWeapon: { id: "лазган" }, hitList: hitsSC(2) });
  const g = guardsman();
  const res = applyEvasion(atk, g, dodge, evasionTest(35, 30));
  assert.equal(evasionTest(35, 30).dos, 1, "1 ступень");
  assert.deepEqual(res.remaining, { self: 1, comrade: 0 }, "remaining.self = 1 (D-063)");
});

test("OW-COMBAT-EVASION #10: парирование против выстрела и атаки по площади — RANGED [Ц2][Ц7]", () => {
  const v = veteran({ meleeWeapons: [SWORD] });
  assert.equal(evasionOptions(attack({ mode: "ranged" }), v).parry.reason, "RANGED", "против выстрела (ranged)");
  assert.equal(evasionOptions(attack({ mode: "melee", area: true, hitList: hitsSC(1) }), v, { exitDistance: 1 }).parry.reason, "RANGED", "против атаки по площади");
});

test("OW-COMBAT-EVASION #11: атакующий в ближнем бою, но не вовлечён — NOT_ENGAGED; уклонение доступно [Ц7]", () => {
  const v = veteran({ meleeWeapons: [SWORD], engagedWith: [] });
  const opts = evasionOptions(attack({ mode: "melee" }), v);
  assert.equal(opts.parry.reason, "NOT_ENGAGED");
  assert.equal(opts.dodge.allowed, true);
});

test("OW-COMBAT-EVASION #12: бритвоцеп ведьмы («Гибкое») — FLEXIBLE; уклонение доступно [Ц16]", () => {
  const v = veteran({ meleeWeapons: [SWORD] });
  const atk = attack({ mode: "melee", attackerWeapon: { id: "бритвоцеп", flexible: true } });
  const opts = evasionOptions(atk, v);
  assert.equal(opts.parry.reason, "FLEXIBLE");
  assert.equal(opts.dodge.allowed, true);
});

test("OW-COMBAT-EVASION #13–14: «Громоздкое» оружие не парирует [Ц17]", () => {
  const onlyEviscerator = evasionOptions(attack({ mode: "melee" }), veteran({ meleeWeapons: [EVISCERATOR] }));
  assert.equal(onlyEviscerator.parry.reason, "NO_PARRY_WEAPON", "13: weapons пуст → NO_PARRY_WEAPON");
  assert.deepEqual(onlyEviscerator.parry.weapons, [], "13: weapons пуст");
  const v = veteran({ meleeWeapons: [EVISCERATOR, KNIFE] });
  const opts = evasionOptions(attack({ mode: "melee" }), v);
  assert.deepEqual(opts.parry.weapons, ["нож"], "14: weapons = [нож]");
  assert.equal(evasionTarget(attack({ mode: "melee" }), v, parry("нож")).value, 52, "14: цель с ножом 52");
});

test("OW-COMBAT-EVASION #15: парирование «Несбалансированным» — −10 [Ц18]", () => {
  const v = veteran({ meleeWeapons: [TWOHANDER] });
  assert.equal(evasionTarget(attack({ mode: "melee" }), v, parry("двуручное оружие")).value, 42, "цель 52 − 10 = 42");
});

test("OW-COMBAT-EVASION #16: меч и щит — по отдельности, не +25 (D-063) [Ц19][Ц20]", () => {
  const v = veteran({ meleeWeapons: [SWORD, SHIELD] });
  const atk = attack({ mode: "melee" });
  const withShield = evasionTarget(atk, v, parry("щит"));
  assert.equal(withShield.value, 67, "52 + 15 = 67");
  assert.deepEqual(withShield.modifiers.filter((m) => m.source === "defensive"), [{ source: "defensive", value: 15 }]);
  assert.deepEqual(withShield.modifiers.filter((m) => m.source === "balanced"), [], "щит не даёт +10 «Сбалансированного»");
  const withSword = evasionTarget(atk, v, parry("меч"));
  assert.equal(withSword.value, 62, "52 + 10 = 62");
  assert.deepEqual(withSword.modifiers.filter((m) => m.source === "balanced"), [{ source: "balanced", value: 10 }]);
  assert.deepEqual(withSword.modifiers.filter((m) => m.source === "defensive"), [], "меч не даёт +15 «Оборонительного»");
});

test("OW-COMBAT-EVASION #17: два меча — «Сбалансированное» один раз, штрафа нерабочей руки нет (D-063) [Ц11][Ц20]", () => {
  const v = veteran({ meleeWeapons: [SWORD, SWORD2] });
  const t = evasionTarget(attack({ mode: "melee" }), v, parry("меч 2"));
  assert.equal(t.value, 62, "62: штрафа неосновной руки нет");
  assert.equal(t.modifiers.filter((m) => m.source === "balanced").length, 1, "«Сбалансированное» один раз");
});

test("OW-COMBAT-EVASION #18: парирование ножом при ранге 0 — −20 [Ц7], OW-SKILL-RANKS", () => {
  const g = guardsman({ meleeWeapons: [KNIFE] });
  assert.equal(evasionTarget(attack({ mode: "melee" }), g, parry("нож")).value, 15, "цель 35 − 20 = 15");
});

test("OW-COMBAT-EVASION #19–20: «Осторожная атака» и внешние модификаторы [Ц30], external (п. 2)", () => {
  assert.equal(evasionTarget(attack(), guardsman({ evasionBonus: 10 }), dodge).value, 45, "19: цель 35 + 10 = 45");
  const ext = [
    { source: "сбит с ног", value: -20 },
    { source: "усталость", value: -10 },
  ];
  assert.equal(evasionTarget(attack(), guardsman(), dodge, ext).value, 5, "20: цель 35 − 30 = 5");
});

test("OW-COMBAT-EVASION #20a: «Аквила Хаоса» мутанта — внешний модификатор", () => {
  const g = guardsman();
  const atk = attack({ mode: "melee", attackerWeapon: { id: "хитиновые отростки", natural: true } });
  const without = evasionTarget(atk, g, dodge);
  assert.equal(without.value, 35, "без мутации: цель 35");
  const rolled1 = evasionTest(without.value, 30);
  assert.deepEqual({ success: rolled1.success, dos: rolled1.dos }, { success: true, dos: 1 }, "успех 1 ступень");
  const r1 = applyEvasion(atk, g, dodge, rolled1);
  assert.deepEqual(r1.negated, { self: 1, comrade: 0 }, "успех 1 ступень, снято");
  const withAquila = evasionTarget(atk, g, dodge, [{ source: "Аквила Хаоса", value: -10 }]);
  assert.equal(withAquila.value, 25, "с мутацией: цель 25");
  const rolled2 = evasionTest(withAquila.value, 30);
  assert.equal(rolled2.success, false, "провал");
  const r2 = applyEvasion(atk, g, dodge, rolled2);
  assert.deepEqual(r2.remaining, { self: 1, comrade: 0 }, "remaining.self = 1");
});

test("OW-COMBAT-EVASION #20b: «Прикрыть огнём!» — внешний модификатор", () => {
  const g = guardsman();
  const atk = attack();
  assert.equal(evasionTarget(atk, g, dodge).value, 35, "без приказа: цель 35");
  assert.equal(evasionTest(35, 40).success, false, "бросок 40 — провал");
  const t = evasionTarget(atk, g, dodge, [{ source: "Прикрыть огнём!", value: 10 }]);
  assert.equal(t.value, 45, "с приказом: цель 45");
  const rolled = evasionTest(45, 40);
  assert.deepEqual({ success: rolled.success, dos: rolled.dos }, { success: true, dos: 1 }, "успех 1 ступень");
});

test("OW-COMBAT-EVASION #21: предел +60 (D-016) и бросок 100 — провал (D-014)", () => {
  const v = veteran({ meleeWeapons: [SHIELD], evasionBonus: 10 });
  const t = evasionTarget(attack({ mode: "melee" }), v, parry("щит"), [
    { source: "Мастер: видит атаку заранее", value: 30 },
  ]);
  const sources = Object.fromEntries(t.modifiers.map((m) => [m.source, m.value]));
  assert.deepEqual(sources, { rank: 10, guarded: 10, defensive: 15, "Мастер: видит атаку заранее": 30 }, "+10 +15 +10 +30");
  assert.equal(t.value, 102, "сумма +65 → предел +60 → цель 102");
  const rolled = evasionTest(t.value, 100);
  assert.equal(rolled.success, false, "бросок 100 — провал (D-014)");
});

test("OW-COMBAT-EVASION #22–22a: SURPRISED / STUNNED / UNAWARE; «Мгновенная реакция» [Ц1][Ц27]", () => {
  const g = guardsman();
  const surprised = evasionOptions(attack(), { ...g, surprised: true });
  assert.equal(surprised.dodge.reason, "SURPRISED", "22: SURPRISED (оба умения)");
  assert.equal(surprised.parry.reason, "SURPRISED", "22: SURPRISED (оба умения)");
  const stunned = evasionOptions(attack(), { ...g, stunned: true });
  assert.equal(stunned.dodge.reason, "STUNNED", "22: STUNNED (оба умения)");
  assert.equal(stunned.parry.reason, "STUNNED", "22: STUNNED (оба умения)");
  // 22a: «Мгновенная реакция» пройдена — effectiveSurprised = false, вызывающая сторона передаёт surprised: false
  const st = { surprisedThisRound: true, grants: [{ kind: "surpriseExempt", source: "мгновенная реакция", id: "мгновенная реакция" }] };
  assert.equal(effectiveSurprised(st), false, "22a: effectiveSurprised (OW-COMBAT-ACTIONS) = false");
  const t = evasionTarget(attack(), g, dodge);
  assert.equal(t.value, 35, "22a: цель 35");
  const res = applyEvasion(attack(), g, dodge, evasionTest(t.value, 30));
  assert.deepEqual(res.negated, { self: 1, comrade: 0 }, "22a: успех, снято");
  const unaware = evasionOptions(attack(), { ...g, unaware: true });
  assert.equal(unaware.dodge.reason, "UNAWARE", "22a: UNAWARE (оба умения)");
  assert.equal(unaware.parry.reason, "UNAWARE", "22a: UNAWARE (оба умения)");
});

test("OW-COMBAT-EVASION #22b: «Два бойца» — эффективная внезапность по режиму атаки", () => {
  const state = { surprisedThisRound: true, grants: [{ kind: "surpriseExempt", scope: "meleeReactions", source: "twoFighters", id: "twoFighters" }] };
  assert.equal(effectiveSurprised(state, "melee"), false, "ближняя атака: ACTIONS effectiveSurprised = false (ревью 5)");
  assert.equal(effectiveSurprised(state, "ranged"), true, "дальняя атака (лазган): effectiveSurprised = true");
  assert.equal(canReact(state, { kind: "evasion", attackId: "atk", attackMode: "melee" }).ok, true, "ближняя атака: реакция доступна");
  const fighter = guardsman();
  const meleeAtk = attack({ mode: "melee" });
  const meleeOpts = evasionOptions(meleeAtk, { ...fighter, surprised: false });
  assert.equal(meleeOpts.dodge.allowed, true, "допустимо");
  const t = evasionTarget(meleeAtk, fighter, dodge);
  assert.equal(t.value, 35, "цель 35");
  const rolled = evasionTest(t.value, 30);
  assert.deepEqual({ success: rolled.success, dos: rolled.dos }, { success: true, dos: 1 }, "успех 1 СУ");
  const res = applyEvasion(meleeAtk, fighter, dodge, rolled);
  assert.deepEqual(res.negated, { self: 1, comrade: 0 }, "снято");
  const reaction = canReact(state, { kind: "evasion", attackId: "atk", attackMode: "ranged" });
  assert.equal(reaction.ok, false, "дальняя атака: canReact → SURPRISED");
  assert.equal(reaction.code, "SURPRISED");
  assert.equal(evasionOptions(attack({ mode: "ranged" }), { ...fighter, surprised: true }).dodge.reason, "SURPRISED", "вызывающая сторона передала бы surprised: true → SURPRISED");
});

test("OW-COMBAT-EVASION #23: потеря ноги — уклонение нельзя, парирование можно [Ц28]", () => {
  const v = veteran({ meleeWeapons: [SWORD], legsLost: 1 });
  const opts = evasionOptions(attack({ mode: "melee" }), v);
  assert.equal(opts.dodge.reason, "LOST_LEG");
  assert.equal(opts.parry.allowed, true);
});

test("OW-COMBAT-EVASION #24–25: неистовство и природное оружие (D-063) [Ц15][Ц22][Ц23]", () => {
  assert.equal(evasionOptions(attack({ mode: "melee" }), mutant({ frenzied: true })).parry.reason, "FRENZY", "24: frenzied, без battleRage [Ц23]");
  assert.equal(evasionOptions(attack({ mode: "melee" }), mutant()).parry.reason, "NO_PARRY_WEAPON", "25: не в неистовстве — только природное оружие (D-063)");
  assert.equal(evasionOptions(attack({ mode: "melee" }), mutant({ frenzied: true, grants: { battleRage: true, counterAttack: false } })).parry.reason, "NO_PARRY_WEAPON", "25: в неистовстве с battleRage (D-063)");
});

test("OW-COMBAT-EVASION #26: мутант подобрал меч — weapons = [меч], цель 46 (D-063) [Ц15][Ц20]", () => {
  const m = mutant({ meleeWeapons: [CHITIN, SWORD] });
  const opts = evasionOptions(attack({ mode: "melee" }), m);
  assert.deepEqual(opts.parry.weapons, ["меч"], "природное оружие в weapons не попадает [Ц15]");
  assert.equal(evasionTarget(attack({ mode: "melee" }), m, parry("меч")).value, 46, "цель 36 + 0 + 10 = 46");
});

test("OW-COMBAT-EVASION #26a: огрин и «Неуклюжий» — руки заняты (Q-105, OW-COMBAT-QUALITY-USE п. 4)", () => {
  const ogryn = defender({ characteristics: { ag: 30, ws: 40 }, skills: { dodge: 0, parry: 1 } });
  const busy = evasionOptions(attack({ mode: "melee" }), { ...ogryn, meleeWeapons: [{ id: "нож", canWield: false, natural: false, traits: {} }] });
  assert.equal(busy.parry.reason, "NO_PARRY_WEAPON", "weapons пуст, «unarmed» не предлагается (руки заняты)");
  assert.deepEqual(busy.parry.weapons, []);
  const free = evasionOptions(attack({ mode: "melee" }), { ...ogryn, meleeWeapons: [POTROSHITEL] });
  assert.deepEqual(free.parry.weapons, ["потрошитель"], "weapons = [потрошитель]");
  assert.equal(evasionTarget(attack({ mode: "melee" }), { ...ogryn, meleeWeapons: [POTROSHITEL] }, parry("потрошитель")).value, 40, "цель 40");
});

test("OW-COMBAT-EVASION #27: безоружное парирование — weapons = ['unarmed'], модификаторов оружия нет (D-063) [Ц6][Ц12]", () => {
  const v = veteran();
  const opts = evasionOptions(attack({ mode: "melee" }), v);
  assert.deepEqual(opts.parry.weapons, ["unarmed"]);
  const t = evasionTarget(attack({ mode: "melee" }), v, parry("unarmed"));
  assert.equal(t.value, 52, "цель 52");
  assert.deepEqual(t.modifiers, [{ source: "rank", value: 10 }], "модификаторов оружия нет");
});

test("OW-COMBAT-EVASION #28: «Неотразимый удар» и выигранный «Финт» — UNEVADABLE для обоих умений [Ц25][Ц29]", () => {
  const v = veteran({ meleeWeapons: [SWORD] });
  const killing = evasionOptions(attack({ mode: "melee", noDodge: ["killingStrike"], noParry: ["killingStrike"] }), v);
  assert.equal(killing.dodge.reason, "UNEVADABLE");
  assert.equal(killing.parry.reason, "UNEVADABLE");
  const feint = evasionOptions(attack({ mode: "melee", noDodge: ["feint"], noParry: ["feint"] }), v);
  assert.equal(feint.dodge.reason, "UNEVADABLE");
  assert.equal(feint.parry.reason, "UNEVADABLE");
});

test("OW-COMBAT-EVASION #28a: «Отвлекающий выстрел» ратлинга — noDodge на одну атаку", () => {
  const g = guardsman();
  const atk = attack({ attackerWeapon: { id: "ратлинг-выстрел" } });
  const t = evasionTarget(atk, g, dodge);
  assert.equal(t.value, 35, "цель 35");
  const res = applyEvasion(atk, g, dodge, evasionTest(t.value, 20));
  assert.deepEqual({ success: true, dos: 2 }, { success: evasionTest(t.value, 20).success, dos: evasionTest(t.value, 20).dos }, "2 ступени");
  assert.deepEqual(res.negated, { self: 1, comrade: 0 }, "снято");
  const banned = evasionOptions(attack({ noDodge: ["setUpShot"] }), g);
  assert.equal(banned.dodge.reason, "UNEVADABLE", "dodge.reason = UNEVADABLE");
  assert.equal(banned.parry.reason, "RANGED", "парирование — RANGED");
});

test("OW-COMBAT-EVASION #28b: «Ваагр-извержение!» — запрет уклонения только чудодею", () => {
  const weirdboy = defender({ characteristics: { ag: 30, ws: 40 }, skills: { dodge: 1, parry: 0 } });
  const atk = attack({ mode: "ranged", area: true, noDodge: ["waaaghEruption"], attackerWeapon: null });
  assert.equal(evasionOptions(atk, weirdboy, { exitDistance: 1 }).dodge.reason, "UNEVADABLE", "владелец таблицы 11-1 передал noDodge для чудодея");
  assert.equal(evasionOptions(atk, weirdboy, { exitDistance: 1 }).parry.reason, "RANGED", "парирование недоступно (не ближний бой)");
  const g = guardsman();
  const forOthers = attack({ mode: "ranged", area: true, hitList: hitsSC(1), attackerWeapon: null });
  const opts = evasionOptions(forOthers, g, { exitDistance: 2 });
  assert.equal(opts.dodge.allowed, true, "уклонение допустимо (exitDistance 2 ≤ БЛ 3)");
  const t = evasionTarget(forOthers, g, dodge);
  assert.equal(t.value, 35, "цель 35");
  const rolled = evasionTest(t.value, 20);
  assert.equal(rolled.success, true, "успех");
  const res = applyEvasion(forOthers, g, dodge, rolled);
  assert.equal(res.leftArea, true, "выходит из области");
  assert.deepEqual(res.remaining, { self: 0, comrade: 0 }, "remaining.self = 0");
});

test("OW-COMBAT-EVASION #28c: «Подвижный лафет» — canReact → REACTION_BANNED, evasionOptions не вызывается", () => {
  const st = { grants: [], reactionBans: [{ source: "подвижный лафет", id: "mortarMount", until: "round" }], surprisedThisRound: false, ownTurn: false, normalUsed: false };
  const r = canReact(st, { kind: "evasion", attackId: "atk", attackMode: "ranged" });
  assert.equal(r.ok, false, "canReact (OW-COMBAT-ACTIONS, reactionBans) — запрет");
  assert.equal(r.code, "REACTION_BANNED");
});

test("OW-COMBAT-EVASION #28d: финт «Боксёра» попутно с безоглядной атакой — UNEVADABLE для обоих (D-066)", () => {
  const g = guardsman();
  const atk = attack({ mode: "melee", noDodge: ["feint"], noParry: ["feint"] });
  const opts = evasionOptions(atk, g);
  assert.equal(opts.dodge.reason, "UNEVADABLE", "dodge.reason = UNEVADABLE");
  assert.equal(opts.parry.reason, "UNEVADABLE", "parry.reason = UNEVADABLE");
});

test("OW-COMBAT-EVASION #28e: «Катаклизм» — запрет только псайкеру; «Сотрясение реальности» — всем", () => {
  const psyker = defender({ characteristics: { ag: 35, ws: 30 }, skills: { dodge: 1, parry: 0 } });
  const cataclysm = attack({ mode: "ranged", area: true, noDodge: ["cataclysm"] });
  assert.equal(evasionOptions(cataclysm, psyker, { exitDistance: 1 }).dodge.reason, "UNEVADABLE", "псайкер в центре — noDodge = ['cataclysm']");
  const g = guardsman();
  const noFlag = attack({ mode: "ranged", area: true, hitList: hitsSC(1) });
  const opts = evasionOptions(noFlag, g, { exitDistance: 2 });
  assert.equal(opts.dodge.allowed, true, "уклонение допустимо (2 м до границы ≤ БЛ 3)");
  const t = evasionTarget(noFlag, g, dodge);
  const rolled = evasionTest(t.value, 20);
  assert.deepEqual({ success: rolled.success, dos: rolled.dos }, { success: true, dos: 2 }, "успех, 2 СУ");
  const res = applyEvasion(noFlag, g, dodge, rolled);
  assert.equal(res.leftArea, true, "leftArea: true");
  assert.deepEqual(res.remaining, { self: 0, comrade: 0 }, "remaining.self = 0");
  const realityQuake = attack({ mode: "ranged", area: true, noDodge: ["realityQuake"] });
  assert.equal(evasionOptions(realityQuake, g, { exitDistance: 1 }).dodge.reason, "UNEVADABLE", "«Сотрясение реальности» — noDodge всем целям");
});

test("OW-COMBAT-EVASION #29: огнемёт («Распыляющее») — выход из области [Ц4]", () => {
  const g = guardsman();
  const atk = attack({ mode: "ranged", area: true, attackerWeapon: { id: "огнемёт" } });
  const opts = evasionOptions(atk, g, { exitDistance: 2 });
  assert.equal(opts.dodge.allowed, true, "уклонение допустимо (exitDistance 2 ≤ БЛ 3)");
  const t = evasionTarget(atk, g, dodge);
  const res = applyEvasion(atk, g, dodge, evasionTest(t.value, 20));
  assert.equal(res.leftArea, true, "leftArea: true");
  assert.deepEqual(res.remaining, { self: 0, comrade: 0 }, "remaining.self = 0");
});

test("OW-COMBAT-EVASION #30: граница дальше БЛ или ограничение — autoFail без броска, 01 не спасает [Ц4]", () => {
  const g = guardsman();
  const far = attack({ mode: "ranged", area: true, attackerWeapon: { id: "огнемёт" } });
  const optsFar = evasionOptions(far, g, { exitDistance: 4 });
  assert.equal(optsFar.dodge.allowed, true);
  assert.equal(optsFar.dodge.autoFail, true, "autoFail: true (exitDistance 4 > БЛ 3)");
  const narrow = evasionOptions(far, g, { exitDistance: 2, constrained: true });
  assert.equal(narrow.dodge.autoFail, true, "autoFail: true (constrained)");
  const t = evasionTarget(far, g, dodge);
  const rolled = evasionTest(t.value, 1, true);
  assert.deepEqual(rolled, { success: false, dos: 0, dof: 0 }, "провал без броска (01 не спасает) [Ц4]");
  const res = applyEvasion(far, g, dodge, rolled);
  assert.equal(res.leftArea, false);
  assert.deepEqual(res.remaining, { self: 1, comrade: 0 }, "remaining.self = 1");
  const st = spendReaction({ grants: [], surprisedThisRound: false, ownTurn: false }, { kind: "evasion", attackId: "atk", attackMode: "ranged" });
  assert.equal(st.normalUsed, true, "реакция потрачена при заявлении, в том числе при автоматическом провале");
});

test("OW-COMBAT-EVASION #31: area-атака с попаданием в товарища — RangeError до п. 1 и до расхода реакции [Ц14]", () => {
  const g = guardsman();
  const atk = attack({ mode: "ranged", area: true, hitList: hitsSC(1, 1), attackerWeapon: { id: "огнемёт" } });
  for (const roll of [20, 56]) {
    assert.throws(() => evasionOptions(atk, g, { exitDistance: 1 }), RangeError, `бросок ${roll}: проверка формы до п. 1`);
    assert.throws(() => {
      const t = evasionTest(35, roll);
      applyEvasion(atk, g, dodge, t);
    }, RangeError, `бросок ${roll}: от исхода теста не зависит`);
  }
});

test("OW-COMBAT-EVASION #32–34: выбор снимаемых попаданий при дубле (D-063, D-065) [Ц13]", () => {
  const v = veteran();
  const atk = attack({ attackerWeapon: { id: "автоган" }, hitList: hitsSC(2, 1) });
  const t = evasionTarget(atk, v, dodge);
  assert.equal(t.value, 38, "цель Лов 38, ранг 1 (+0)");
  assert.equal(evasionTest(t.value, 35).dos, 1, "бросок 35 — 1 ступень");
  const r32 = applyEvasion(atk, v, dodge, evasionTest(t.value, 35), { removeIds: ["C"] });
  assert.deepEqual(r32.negated, { self: 0, comrade: 1 }, "32: negated = {0, 1}");
  assert.deepEqual(r32.remainingIds, ["S1", "S2"], "32: remainingIds = [S1, S2]");
  const r33 = applyEvasion(atk, v, dodge, evasionTest(t.value, 35), { removeIds: ["S1"] });
  assert.deepEqual(r33.negated, { self: 1, comrade: 0 }, "33: negated = {1, 0}");
  assert.deepEqual(r33.remainingIds, ["C", "S2"], "33: remainingIds = [C, S2]");
  const r34a = applyEvasion(atk, v, dodge, evasionTest(t.value, 35));
  assert.deepEqual(r34a.remainingIds, ["C", "S1"], "34: без removeIds снято последнее → remainingIds = [C, S1]");
  const rolled08 = evasionTest(t.value, 8);
  assert.equal(rolled08.dos, 4, "34: бросок 08 — 4 ступени");
  const r34b = applyEvasion(atk, v, dodge, rolled08);
  assert.deepEqual(r34b.negatedIds, ["C", "S1", "S2"], "34: снято всё");
  assert.deepEqual(r34b.remaining, { self: 0, comrade: 0 }, "34: remaining = {0, 0}, выбор не нужен");
});

test("OW-COMBAT-EVASION #34a: зоны сохраняются (D-033, D-054), hitIndex нумерует оставшиеся заново (D-065)", () => {
  const v = veteran();
  const hitList = [hit("C", "comrade"), hit("S1", "self", "leftArm"), hit("S2", "self", "leftArm"), hit("S3", "self", "body")];
  const atk = attack({ mode: "ranged", hitList });
  const rolled = evasionTest(38, 35); // 1 ступень
  assert.equal(rolled.dos, 1);
  const r1 = applyEvasion(atk, v, dodge, rolled, { removeIds: ["S1"] });
  assert.deepEqual(r1.remainingIds, ["C", "S2", "S3"], "removeIds = [S1] → remainingIds = [C, S2, S3]");
  const zones = r1.remainingIds.map((id) => hitList.find((h) => h.hitId === id));
  assert.deepEqual(zones.map((h) => h.zone), [null, "leftArm", "body"], "зоны S2 — левая рука, S3 — торс (не пересчитываются)");
  assert.deepEqual(
    r1.remainingIds.map((id, i) => [id, i + 1]),
    [["C", 1], ["S2", 2], ["S3", 3]],
    "hitIndex: C = 1, S2 = 2, S3 = 3 (нумерация оставшихся в порядке hitList, D-054)",
  );
  const r2 = applyEvasion(atk, v, dodge, rolled, { removeIds: ["S3"] });
  assert.deepEqual(r2.remainingIds, ["C", "S1", "S2"], "removeIds = [S3] → remainingIds = [C, S1, S2]: две левые руки");
  const r3 = applyEvasion(atk, v, dodge, rolled);
  assert.deepEqual(r3.remainingIds, ["C", "S1", "S2"], "без removeIds — как [S3]");
});

test("OW-COMBAT-EVASION #34b: неверный выбор снимаемых — RangeError ×4 (п. 0, п. 4.3)", () => {
  const v = veteran();
  const atk = attack({ mode: "ranged", hitList: hitsSC(2, 1) });
  const one = evasionTest(38, 35); // 1 ступень
  const two = evasionTest(38, 25); // 2 ступени
  assert.equal(two.dos, 2);
  assert.throws(() => applyEvasion(atk, v, dodge, one, { removeIds: ["S1", "S2"] }), RangeError, "неверное число (2 ≠ 1)");
  assert.throws(() => applyEvasion(atk, v, dodge, one, { removeIds: ["S9"] }), RangeError, "[S9] — нет в атаке");
  assert.throws(() => applyEvasion(atk, v, dodge, two, { removeIds: ["S1", "S1"] }), RangeError, "[S1, S1] — повтор");
  assert.throws(
    () => evasionOptions(attack({ mode: "ranged", hitList: [hit("S1", "self"), hit("S1", "self")] }), v),
    RangeError,
    "hitList с повтором hitId",
  );
});

test("OW-COMBAT-EVASION #35: единственное попадание уходит товарищу — снято [Ц13]", () => {
  const atk = attack({ hitList: hitsSC(0, 1) });
  const res = applyEvasion(atk, veteran(), dodge, evasionTest(38, 20));
  assert.deepEqual(res.negated, { self: 0, comrade: 1 }, "снято попадание в товарища");
  assert.deepEqual(res.remaining, { self: 0, comrade: 0 }, "remaining = {0, 0}");
});

test("OW-COMBAT-EVASION #36–37: силовое поле — 75% на уничтожение оружия врага [Ц21]", () => {
  const v = veteran({ meleeWeapons: [POWER_SWORD] });
  const atk = attack({ mode: "melee", attackerWeapon: { id: "нож гвардейца" } });
  const t = evasionTarget(atk, v, parry("силовой меч"));
  assert.equal(t.value, 62, "цель 62");
  const rolled = evasionTest(t.value, 30);
  assert.equal(rolled.success, true, "успех");
  const destroyed = applyEvasion(atk, v, parry("силовой меч"), rolled, { breakRoll: 75 });
  assert.deepEqual(destroyed.powerField, { check: true, destroyed: true }, "breakRoll 75");
  const survived = applyEvasion(atk, v, parry("силовой меч"), rolled, { breakRoll: 76 });
  assert.deepEqual(survived.powerField, { check: true, destroyed: false }, "breakRoll 76");
  assert.throws(() => applyEvasion(atk, v, parry("силовой меч"), rolled), RangeError, "37: без breakRoll — RangeError");
});

test("OW-COMBAT-EVASION #38: против силового, природного, варп-оружия, «Небывало прочного», безоружного — check = false [Ц21][Ц15][Ц33], D-063", () => {
  const v = veteran({ meleeWeapons: [POWER_SWORD] });
  const weapons = [
    { id: "адский клинок", powerField: true },
    { id: "хитиновые отростки", natural: true },
    { id: "варп-меч", warp: true },
    { id: "нож", unbreakable: true },
    null,
  ];
  for (const aw of weapons) {
    const atk = attack({ mode: "melee", attackerWeapon: aw });
    const res = applyEvasion(atk, v, parry("силовой меч"), evasionTest(62, 30));
    assert.deepEqual(res.powerField, { check: false }, `attackerWeapon: ${aw === null ? "безоружная атака" : aw.id}`);
  }
});

test("OW-COMBAT-EVASION #39: силовой топор — провал парирования и успешное уклонение не проверяют поле [Ц21]", () => {
  const v = veteran({ meleeWeapons: [POWER_AXE] });
  const atk = attack({ mode: "melee", attackerWeapon: { id: "нож гвардейца" } });
  const failed = applyEvasion(atk, v, parry("силовой топор"), evasionTest(42, 60));
  assert.deepEqual(failed.powerField, { check: false }, "провал парирования");
  const dodged = applyEvasion(atk, v, dodge, evasionTest(38, 20));
  assert.deepEqual(dodged.powerField, { check: false }, "успешное уклонение");
});

test("OW-COMBAT-EVASION #40: силовой топор парирует нож — цель 42, поле сработало [Ц21][Ц18]", () => {
  const v = veteran({ meleeWeapons: [POWER_AXE] });
  const atk = attack({ mode: "melee", attackerWeapon: { id: "нож гвардейца" } });
  const t = evasionTarget(atk, v, parry("силовой топор"));
  assert.equal(t.value, 42, "цель 52 − 10 = 42");
  const res = applyEvasion(atk, v, parry("силовой топор"), evasionTest(t.value, 20), { breakRoll: 75 });
  assert.equal(evasionTest(t.value, 20).success, true, "успех");
  assert.deepEqual(res.powerField, { check: true, destroyed: true }, "powerField = { check: true, destroyed: true }");
});

test("OW-COMBAT-EVASION #41: «Контратака» после успешного парирования [Ц24], D-063", () => {
  const v = veteran({ meleeWeapons: [SWORD], grants: { battleRage: false, counterAttack: true } });
  const atk = attack({ mode: "melee", attackerWeapon: { id: "меч врага" } });
  const res = applyEvasion(atk, v, parry("меч"), evasionTest(62, 30));
  assert.deepEqual(res.counterAttack, { allowed: true, targetId: "A", weaponId: "меч", modifier: -20, maxHits: 1, free: true });
});

test("OW-COMBAT-EVASION #41a: «Контратака» нерабочей рукой — offHand −20 добавляет вызывающая сторона (D-079 «б»)", () => {
  const knife = veteran({ meleeWeapons: [KNIFE], grants: { battleRage: false, counterAttack: true } });
  const atk = attack({ mode: "melee", attackerWeapon: { id: "меч врага" } });
  const res = applyEvasion(atk, knife, parry("нож"), evasionTest(52, 30));
  assert.deepEqual(res.counterAttack, { allowed: true, targetId: "A", weaponId: "нож", modifier: -20, maxHits: 1, free: true }, "оружие то, которым парировали");
  assert.equal(testTarget(42, [res.counterAttack.modifier, -20]).target, 2, "с offHand −20: цель атаки 42 − 20 − 20 = 2");
  assert.equal(testTarget(42, [res.counterAttack.modifier]).target, 22, "с «Амбидекстрией» (без offHand): цель атаки 22");
});

test("OW-COMBAT-EVASION #42: «Контратака» уже применена в этом ходу — второй раз нельзя [Ц24]", () => {
  const v = veteran({ meleeWeapons: [SWORD], grants: { battleRage: false, counterAttack: true }, state: { counterAttackUsedThisTurn: true } });
  const res = applyEvasion(attack({ mode: "melee" }), v, parry("меч"), evasionTest(62, 30));
  assert.deepEqual(res.counterAttack, { allowed: false });
});

test("OW-COMBAT-EVASION #43: провал парирования и успешное уклонение не дают «Контратаку» [Ц24]", () => {
  const v = veteran({ meleeWeapons: [SWORD], grants: { battleRage: false, counterAttack: true } });
  const failed = applyEvasion(attack({ mode: "melee" }), v, parry("меч"), evasionTest(62, 70));
  assert.deepEqual(failed.counterAttack, { allowed: false }, "провал парирования");
  const dodged = applyEvasion(attack(), v, dodge, evasionTest(38, 20));
  assert.deepEqual(dodged.counterAttack, { allowed: false }, "успешное уклонение");
});

test("OW-COMBAT-EVASION #44: товарищ не реагирует — NO_REACTION (OW-COMBAT-ACTIONS)", () => {
  const opts = evasionOptions(attack(), veteran({ isComrade: true }));
  assert.equal(opts.dodge.reason, "NO_REACTION");
  assert.equal(opts.parry.reason, "NO_REACTION");
});

test("OW-COMBAT-EVASION #45: ноль попаданий — NO_HITS [Ц1]", () => {
  const opts = evasionOptions(attack({ hitList: [] }), veteran({ meleeWeapons: [SWORD] }));
  assert.equal(opts.dodge.reason, "NO_HITS");
  assert.equal(opts.parry.reason, "NO_HITS");
});

test("OW-COMBAT-EVASION #46: выбор парирования без оружия — RangeError (п. 0, п. 1)", () => {
  const v = veteran();
  assert.throws(() => evasionTarget(attack({ mode: "melee" }), v, { skill: "parry" }), RangeError, "choice = { skill: 'parry' } без weaponId");
  assert.throws(
    () => applyEvasion(attack({ mode: "melee" }), v, { skill: "parry" }, evasionTest(35, 20)),
    RangeError,
    "без weaponId в п. 4",
  );
  const armed = veteran({ meleeWeapons: [EVISCERATOR, KNIFE] });
  assert.throws(
    () => evasionTarget(attack({ mode: "melee", hitList: hitsSC(1) }), armed, parry("эвисцератор")),
    RangeError,
    "weaponId эвисцератора — «Громоздкое» не в weapons",
  );
});

test("OW-COMBAT-EVASION #47: «Предчувствие беды» — готовый тест { success, dos } в п. 4 [Ц32]", () => {
  const atk = attack({ hitList: hitsSC(5) });
  const res = applyEvasion(atk, veteran(), dodge, { success: true, dos: 2 });
  assert.deepEqual(res.negated, { self: 2, comrade: 0 }, "negated.self = 2");
  assert.deepEqual(res.remainingIds, ["S1", "S2", "S3"]);
});

test("OW-COMBAT-EVASION п. 0: форма входа — RangeError до п. 1", () => {
  const v = veteran({ meleeWeapons: [SWORD] });
  // target вне {self, comrade}
  assert.throws(() => evasionOptions(attack({ hitList: [hit("S1", "arm")] }), v), RangeError, "target вне {self, comrade}");
  // больше одного попадания в товарища
  assert.throws(() => evasionOptions(attack({ hitList: [hit("C1", "comrade"), hit("C2", "comrade")] }), v), RangeError, "два попадания в товарища");
  // неизвестный weaponId при уклонении
  assert.throws(() => evasionTarget(attack(), v, { skill: "dodge", weaponId: "топор" }), RangeError, "неизвестный weaponId");
  // неизвестный skill
  assert.throws(() => evasionTarget(attack(), v, { skill: "acrobatics" }), RangeError, "skill вне {dodge, parry}");
  // неверный режим атаки
  assert.throws(() => evasionOptions(attack({ mode: "psy" }), v), RangeError, "mode вне {melee, ranged}");
  // ранг умения вне 0…4
  assert.throws(() => evasionTarget(attack(), veteran({ skills: { dodge: 5, parry: 2 } }), dodge), RangeError, "ранг вне 0…4");
  // неверный внешний модификатор
  assert.throws(() => evasionTarget(attack(), v, dodge, [{ value: -10 }]), RangeError, "external без source");
  assert.throws(() => evasionTarget(attack(), v, dodge, [{ source: "сбит с ног", value: "−20" }]), RangeError, "external: value не число");
  // неверный бросок
  assert.throws(() => evasionTest(35, 0), RangeError, "бросок 0");
  assert.throws(() => evasionTest(35, 101), RangeError, "бросок 101");
  // неверный breakRoll
  assert.throws(() => applyEvasion(attack({ mode: "melee", attackerWeapon: { id: "нож" } }), veteran({ meleeWeapons: [POWER_SWORD] }), parry("силовой меч"), evasionTest(62, 30), { breakRoll: 101 }), RangeError, "breakRoll 101");
  // 01 — успех, 100 — провал (OW-CORE-AUTO-SUCCESS-FAILURE, D-014)
  assert.equal(evasionTest(35, 1).success, true, "01 — успех");
  assert.equal(evasionTest(35, 100).success, false, "100 — провал");
});

// B-064 C-067 (D-146): external — необязательный массив; null/запись/примитив — RangeError, отсутствие — прежнее поведение
test("B-064 C-067: evasionTarget — external null/[]/строка — RangeError; отсутствие — прежнее поведение", () => {
  const atk = attack({ attackerWeapon: { id: "автоган" }, hitList: hitsSC(1) });
  const d = defender();
  const choice = { skill: "dodge" };
  for (const bad of [null, {}, "mods", 7]) {
    assert.throws(() => evasionTarget(atk, d, choice, bad), RangeError, `external ${String(bad)} — RangeError`);
  }
  assert.equal(typeof evasionTarget(atk, d, choice).value, "number", "отсутствие — прежнее поведение");
  assert.equal(typeof evasionTarget(atk, d, choice, []).value, "number", "пустой массив — прежнее поведение");
});
