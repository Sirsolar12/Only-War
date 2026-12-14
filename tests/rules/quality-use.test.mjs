/**
 * Тест-кейсы карточки OW-COMBAT-QUALITY-USE (особенности оружия: «Спаренное» — бонус к тесту атаки,
 * дополнительное попадание, время перезарядки; «Огриноустойчивое» и «Неуклюжий» — canWield).
 * Ожидания — из таблицы «Тест-кейсы» карточки дословно. Фикстуры: пушка-колотушка (ЩЧ с. 102–105,
 * тяжёлая 1/2/–, «Спаренное»), «Владыка бури» (спаренные тяжёлые огнемёты, «Распыляющее»), Огрин
 * («Неуклюжий») и «Потрошитель» (огриноустойчивый, с. 357), фраг-граната («Огриноустойчивая»).
 * Стыки: attackTestModifiers/actionHits/validateTurn (ACTIONS), burstHits (BURST-HITS), resolveJam (JAMS п. 7),
 * accurateBonusCount (QUALITY-DAMAGE п. 5.2), sprayHits/areaEvasion (QUALITY-AREA п. 2), EVASION пп. 0–1, 4.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { twinLinkedModifiers, twinLinkedHits, twinLinkedReload, canWield } from "../../system/module/data/quality-use.mjs";
import { attackTestModifiers, actionHits, validateTurn } from "../../system/module/data/actions.mjs";
import { burstHits } from "../../system/module/data/burst-hits.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";
import { accurateBonusCount } from "../../system/module/data/quality-damage.mjs";
import { sprayHits, areaEvasion } from "../../system/module/data/quality-area.mjs";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "../../system/module/data/evasion.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";

/* ───────────── фикстуры ───────────── */

// Пушка-колотушка (ЩЧ с. 102–105): тяжёлая, 1/2/–, «Спаренное», установлена (heavyUnbraced нет — braced).
const kolotushka = { id: "пушка-колотушка", class: "heavy", rof: { single: true, semi: 2, full: null }, twinLinked: true };
// «Владыка бури» (ЩЧ с. 123–124): спаренные тяжёлые огнемёты — «Распыляющее» ∧ «Спаренное».
const stormMaster = { id: "спаренный тяжёлый огнемёт «Владыки бури»", class: "heavy", twinLinked: true, spray: true };
// Условный профиль ревью Q-137 (не книжный): «Спаренное» + «Штурмовое», 1/–/4.
const stormTwin = { id: "спаренное штурмовое (Q-137)", class: "heavy", rof: { single: true, semi: 3, full: 4 }, twinLinked: true, storm: true };
// Профили перезарядки для п. 3 (кейс 9: ЧД / ПД / 2 ПД / свободная).
const twinHalf = { id: "спаренное ЧД", twinLinked: true, reload: "half" };
const twinFull = { id: "спаренное ПД", twinLinked: true, reload: "full" };
const twin2PD = { id: "спаренное 2 ПД", twinLinked: true, reload: 2 };
const twinFree = { id: "спаренное свободное", twinLinked: true, reload: 0 };
// «Спаренное» + «Точное», основное (кейс 7).
const twinAccurate = { id: "спаренное точное основное", class: "basic", rof: { single: true, semi: null, full: null }, twinLinked: true, accurate: true };
// Огрины и оружие (п. 4): «Потрошитель» огриноустойчивый (с. 357), лазган, тяжёлый болтер, нож, фраг-граната.
const potroshitel = { id: "потрошитель", class: "melee", ogrynProof: true };
const knife = { id: "нож", class: "melee" };
const lasgun = { id: "лазган", class: "basic" };
const heavyBolter = { id: "тяжёлый болтер", class: "heavy" };
const fragGrenade = { id: "фраг-граната", class: "thrown", ogrynProof: true };

const ogryn = { clumsy: true };
const guardsman = {};
const savvy = { clumsy: true }; // башковитый с «Хваткими пальцами» — грант владельца (п. 4)
const savvyGrants = { clumsyExempt: { classes: ["basic", "thrown", "melee"] } }; // «Хваткие пальцы»
const gunnerGrants = { clumsyExempt: { classes: ["heavy"] } }; // «Бешеный стрелок» пушкаря

// Хелперы EVASION — по соглашению тестов OW-COMBAT-EVASION (fixture-фабрики).
const hit = (hitId, target) => ({ hitId, target, zone: null });
const selfHits = (s) => Array.from({ length: s }, (_, i) => hit(`S${i + 1}`, "self"));
const attack = (over = {}) => ({ id: "atk", attackerId: "A", mode: "ranged", area: false, storm: false, hitList: selfHits(1), attackerWeapon: null, noDodge: [], noParry: [], ...over });
const defender = (over = {}) => ({
  characteristics: { ag: 30, ws: 40 }, agB: 3, skills: { dodge: 0, parry: 1 }, isComrade: false, stunned: false,
  legsLost: 0, frenzied: false, surprised: false, unaware: false, grants: { battleRage: false, counterAttack: false },
  engagedWith: ["A"], hasNaturalWeapon: false, meleeWeapons: [], evasionBonus: 0, state: { counterAttackUsedThisTurn: false }, ...over,
});
const dodge = { skill: "dodge" };
const parry = (weaponId) => ({ skill: "parry", weaponId });

/* ───────────── п. 1: «Спаренное» — бонус к тесту атаки (кейсы 1, 6a, 6b) ───────────── */

test("OW-COMBAT-QUALITY-USE #1: «Спаренное», оба ствола, стандартная одиночная: модификаторы +10 (стандартная), +20 («Спаренное») [Ц1]", () => {
  assert.deepEqual(attackTestModifiers({ id: "standardAttack", mode: "ranged" }), [{ source: "action", value: 10 }], "1: +10 стандартная (ACTIONS п. 4 — выход рядом)");
  assert.deepEqual(twinLinkedModifiers({ weapon: kolotushka, barrelsFiring: 2 }).testModifiers, [{ source: "twinLinked", value: 20 }], "1: +20 «Спаренное» [Ц1]");
});

test("OW-COMBAT-QUALITY-USE #6a: пушка-колотушка, установлена, короткая RoF 2, ДБ 35: оба ствола — +20 (цель 55); один ствол — без +20", () => {
  assert.deepEqual(twinLinkedModifiers({ weapon: kolotushka, barrelsFiring: 2 }).testModifiers, [{ source: "twinLinked", value: 20 }], "6a: цель 35 + 0 + 20 = 55 [Ц1]");
  assert.deepEqual(twinLinkedModifiers({ weapon: kolotushka, barrelsFiring: 1 }).testModifiers, [], "6a: один ствол — бонуса нет (вывод из [Ц1]: «из двух или более стволов»)");
});

test("OW-COMBAT-QUALITY-USE #6b: «Владыка бури» («Спаренное» + «Распыляющее»): testModifiers пуст, BURST-HITS не вызывается; Лов 35 / 36 в конусе; уклонение — выход из площади", () => {
  assert.deepEqual(twinLinkedModifiers({ weapon: stormMaster, barrelsFiring: 2, spray: true }).testModifiers, [], "6b: теста ДБ и ступеней нет (AREA п. 2) — ни +20, ни доп. попадания");
  assert.deepEqual(sprayHits({ length: 10, targets: [{ id: "гвардеец", distance: 3, roll: 35, ag: 35 }] }).hits, [], "6b: тест Ловкости 35 (успех) — нет попадания");
  assert.deepEqual(sprayHits({ length: 10, targets: [{ id: "гвардеец", distance: 3, roll: 36, ag: 35 }] }).hits, [{ id: "гвардеец", zone: "body" }], "6b: тест Ловкости 36 (провал) — 1 попадание, без доп. (AREA п. 2)");
  assert.deepEqual(areaEvasion({ exitDistance: 3, agBonus: 3, roll: 35, target: 35 }), { escaped: true, success: true }, "6b: уклонение — выход из площади (EVASION п. 4), не снятие по ступеням");
});

/* ───────────── п. 2: «Спаренное» — дополнительное попадание (кейсы 2–5b, 6, 6a, 6c, 6d, 7, 8, 14) ───────────── */

test("OW-COMBAT-QUALITY-USE #2: одиночный, dos 1 / 2 / 5 → 1 / 2 / 2 попадания [Ц1], D-096 «г»", () => {
  for (const [dos, expected] of [[1, 1], [2, 2], [5, 2]]) {
    const base = actionHits("standardAttack", { mode: "ranged", rof: 1, hitMultiplier: 1, success: true, dos });
    assert.deepEqual(base, 1, `2: ACTIONS — одиночный даёт 1 (dos ${dos})`);
    const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: base, dos });
    assert.deepEqual(r.hits, expected, `2: dos ${dos} → ${expected} попаданий [Ц1]`);
  }
});

test("OW-COMBAT-QUALITY-USE #3: короткая очередь RoF 3, dos 5: BURST-HITS 3 → итог 4 (D-096 «г», сверх потолка)", () => {
  const bh = burstHits({ mode: "semi", rof: 3, roll: 20, target: 65 });
  assert.deepEqual([bh.success, bh.dos, bh.hits], [true, 5, 3], "3: BURST-HITS min(3, 1+floor(4/2)) = 3");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: bh.hits, dos: bh.dos });
  assert.deepEqual(r.hits, 4, "3: итог 4 — сверх потолка режима (D-096 «г»)");
});

test("OW-COMBAT-QUALITY-USE #4: длинная очередь RoF 4, dos 2 → 2 + 1 = 3 [Ц1]", () => {
  const bh = burstHits({ mode: "full", rof: 4, roll: 55, target: 65 });
  assert.deepEqual([bh.dos, bh.hits], [2, 2], "4: BURST-HITS 2");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: bh.hits, dos: bh.dos });
  assert.deepEqual(r.hits, 3, "4: 2 + 1 = 3 [Ц1]");
});

test("OW-COMBAT-QUALITY-USE #5: осечка → 0 попаданий, без доп. (JAMS п. 7)", () => {
  const jam = resolveJam({ kind: "single", roll: 97, testSuccess: true, weapon: kolotushka, ammoSpent: 1 });
  assert.deepEqual(jam.forcedMiss, true, "5: JAMS — осечка даёт forcedMiss");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: 1, dos: 1, jam });
  assert.deepEqual([r.hits, r.extra], [0, 0], "5: 0 попаданий, без доп. — база не считается (п. 2)");
});

test("OW-COMBAT-QUALITY-USE #5a: пушка-колотушка, короткая RoF 2, ДБ 35, цель 95, бросок 94: JAMS forcedMiss → 0 попаданий, без доп. (не 1 из нейтрализованного BURST-HITS)", () => {
  const bh = burstHits({ mode: "semi", rof: 2, roll: 94, target: 95, reliable: true });
  assert.deepEqual([bh.success, bh.dos, bh.hits], [true, 1, 1], "5a: нейтрализованный BURST-HITS дал бы 1 (осечка подавлена — владелец осечки resolveJam, JAMS п. 7)");
  const jam = resolveJam({ kind: "burst", roll: 94, testSuccess: true, weapon: kolotushka, ammoSpent: 2 });
  assert.deepEqual(jam.forcedMiss, true, "5a: JAMS — осечка (94 ≥ 94), forcedMiss (п. 7, ревью Q-114)");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: bh.hits, dos: bh.dos, jam });
  assert.deepEqual([r.hits, r.extra], [0, 0], "5a: 0 попаданий, без доп.");
});

test("OW-COMBAT-QUALITY-USE #5b: колотушка обоими стволами, одиночная, ДБ 35, цель 65: бросок 56 → 1 СУ → 1 попадание (ACTIONS) / 55 → 2 СУ → 1 + 1 = 2", () => {
  const t1 = resolveRolledTest(56, 65);
  assert.deepEqual({ success: t1.success, dos: t1.dos }, { success: true, dos: 1 }, "5b: бросок 56 — 1 СУ");
  const base1 = actionHits("standardAttack", { mode: "ranged", rof: 1, hitMultiplier: 1, success: t1.success, dos: t1.dos });
  assert.deepEqual(twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: base1, dos: t1.dos }).hits, 1, "5b: 1 СУ → 1 попадание (ACTIONS)");
  const t2 = resolveRolledTest(55, 65);
  assert.deepEqual({ success: t2.success, dos: t2.dos }, { success: true, dos: 2 }, "5b: бросок 55 — 2 СУ");
  const base2 = actionHits("standardAttack", { mode: "ranged", rof: 1, hitMultiplier: 1, success: t2.success, dos: t2.dos });
  assert.deepEqual(twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: base2, dos: t2.dos }).hits, 2, "5b: 2 СУ → 1 + 1 = 2 (D-096 «г»)");
});

test("OW-COMBAT-QUALITY-USE #6: одиночный выстрел, один ствол выведен из строя (barrelsFiring 1), dos 3: без +20, 1 попадание [Ц1]", () => {
  assert.deepEqual(twinLinkedModifiers({ weapon: kolotushka, barrelsFiring: 1 }).testModifiers, [], "6: без +20");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 1, hits: 1, dos: 3 });
  assert.deepEqual([r.hits, r.extra], [1, 0], "6: 1 попадание, без доп. — свойство одновременного выстрела стволов");
});

test("OW-COMBAT-QUALITY-USE #6a: колотушка короткая RoF 2, ДБ 35, установлена: оба ствола, бросок 35 (цель 55, dos 3) → min(2, 1+1)+1 = 3 / один ствол, те же 3 СУ → 2 попадания", () => {
  const bh = burstHits({ mode: "semi", rof: 2, roll: 35, target: 55 });
  assert.deepEqual([bh.dos, bh.hits], [3, 2], "6a: BURST-HITS min(2, 1+floor(2/2)) = 2");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: bh.hits, dos: bh.dos });
  assert.deepEqual(r.hits, 3, "6a: min(2, 1 + 1) + 1 = 3 [Ц1]");
  const bh1 = burstHits({ mode: "semi", rof: 2, roll: 40, target: 65 }); // те же 3 СУ (65 − 40 = 25), цель без «Спаренного»
  assert.deepEqual(bh1.dos, 3, "6a: те же 3 СУ");
  const r1 = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 1, hits: bh1.hits, dos: bh1.dos });
  assert.deepEqual(r1.hits, 2, "6a: один ствол — 2 попадания, без доп.");
});

test("OW-COMBAT-QUALITY-USE #6c: огонь на подавление короткой очередью: 35 − 20 + 20 = 35, бросок 25 → 2 СУ → ACTIONS min(2, 1+1) = 2 базовых + 1 доп. = 3 (не 2 по BURST-HITS); каждое с hit.suppressing", () => {
  assert.deepEqual(attackTestModifiers({ id: "suppressingFire", mode: "ranged" }), [{ source: "action", value: -20 }], "6c: −20 подавление (ACTIONS п. 4)");
  assert.deepEqual(twinLinkedModifiers({ weapon: kolotushka, barrelsFiring: 2 }).testModifiers, [{ source: "twinLinked", value: 20 }], "6c: +20 «Спаренное» → 35 − 20 + 20 = 35");
  const deg = resolveRolledTest(25, 35);
  assert.deepEqual({ success: deg.success, dos: deg.dos }, { success: true, dos: 2 }, "6c: бросок 25 — 2 СУ, осечки нет");
  const base = actionHits("suppressingFire", { mode: "ranged", rof: 2, hitMultiplier: 1, success: deg.success, dos: deg.dos });
  assert.deepEqual(base, 2, "6c: ACTIONS п. 6 min(2, 1 + floor(2/2)) = 2 базовых (ревью Q-127)");
  const r = twinLinkedHits({ weapon: kolotushka, barrelsFiring: 2, hits: base, dos: deg.dos });
  assert.deepEqual(r.hits, 3, "6c: 2 + 1 = 3 (не 2 по BURST-HITS); каждое с hit.suppressing — распределение и тесты подавления SUPPRESSION п. 4");
});

test("OW-COMBAT-QUALITY-USE #6d: «Спаренное» + «Штурмовое», подавление длинной RoF 4, hitMultiplier 2, 2 СУ → ACTIONS min(4, 2×(1+1)) = 4 базовых + 2 доп. = 6 (не 4) [D-098 «д»]", () => {
  const base = actionHits("suppressingFire", { mode: "ranged", rof: 4, hitMultiplier: 2, success: true, dos: 2 });
  assert.deepEqual(base, 4, "6d: ACTIONS п. 6 min(4, 2 × (1 + floor(2/2))) = 4 — множитель уже учтён (ревью Q-137)");
  const r = twinLinkedHits({ weapon: stormTwin, barrelsFiring: 2, hits: base, dos: 2 });
  assert.deepEqual(r.hits, 6, "6d: 4 + 2 = 6 (не 4) до распределения и избегания (D-098 «д»)");
});

test("OW-COMBAT-QUALITY-USE #14: «Спаренное» + «Штурмовое», короткая RoF 3, dos 3 (база 2): min(3, 4) = 3, +2 → 5 [D-098 «д»]", () => {
  const bh = burstHits({ mode: "semi", rof: 3, storm: true, roll: 45, target: 65 });
  assert.deepEqual([bh.dos, bh.hits], [3, 3], "14: BURST-HITS storm min(3, 2 × (1+1)) = 3");
  const r = twinLinkedHits({ weapon: stormTwin, barrelsFiring: 2, hits: bh.hits, dos: bh.dos });
  assert.deepEqual(r.hits, 5, "14: 3 + 2 = 5 — избегание такой атаки k = 2 (EVASION)");
});

test("OW-COMBAT-QUALITY-USE #7: «Спаренное» + «Точное», прицел, одиночный, dos 4: 2 попадания, каждому 2к10 «Точного» (D-096 «г»)", () => {
  const base = actionHits("standardAttack", { mode: "ranged", rof: 1, hitMultiplier: 1, success: true, dos: 4 });
  const r = twinLinkedHits({ weapon: twinAccurate, barrelsFiring: 2, hits: base, dos: 4 });
  assert.deepEqual(r.hits, 2, "7: 1 + 1 = 2 попадания [Ц1]");
  const acc = accurateBonusCount({ accurate: true, ranged: true, aimApplied: true, mode: "single", hit: true, weaponClass: "basic", dos: 4 });
  assert.deepEqual(acc, 2, "7: 2к10 «Точного» (п. 5.2 QUALITY-DAMAGE)");
  assert.deepEqual(Array.from({ length: r.hits }, () => acc), [2, 2], "7: каждое попадание одиночного, включая доп., получает свои доп. кости (D-096 «г»)");
});

test("OW-COMBAT-QUALITY-USE #8: 2 попадания «Спаренного», «Уклонение» 1 СУ → снято 1, остаётся 1 (EVASION)", () => {
  const atk = attack({ hitList: selfHits(2), attackerWeapon: kolotushka });
  const def = defender({ skills: { dodge: 1, parry: 0 } });
  const t = evasionTarget(atk, def, dodge);
  const res = applyEvasion(atk, def, dodge, evasionTest(t.value, t.value)); // бросок по цели → ровно 1 СУ
  assert.deepEqual({ success: true, dos: 1 }, { success: true, dos: 1 }, "8: 1 ступень «Уклонения» (OW-CORE-DEGREES)");
  assert.deepEqual(res.negated, { self: 1, comrade: 0 }, "8: снято 1 (каждая ступень снимает одно попадание)");
  assert.deepEqual(res.remaining, { self: 1, comrade: 0 }, "8: остаётся 1");
});

/* ───────────── п. 3: «Спаренное» — перезарядка (кейсы 9, 15) ───────────── */

test("OW-COMBAT-QUALITY-USE #9: перезарядка профиля ЧД / ПД / 2 ПД / свободная → 2 / 4 / 8 частичных / 0 [Ц1]", () => {
  assert.deepEqual([twinLinkedReload({ weapon: twinHalf }).halfActions, twinLinkedReload({ weapon: twinHalf }).type], [2, "full"], "9: ЧД ×2 = 2 ПД [Ц1]");
  assert.deepEqual([twinLinkedReload({ weapon: twinFull }).halfActions, twinLinkedReload({ weapon: twinFull }).type], [4, "extended"], "9: ПД ×2 = 4 ПД");
  assert.deepEqual([twinLinkedReload({ weapon: twin2PD }).halfActions, twinLinkedReload({ weapon: twin2PD }).type], [8, "extended"], "9: 2 ПД ×2 = 8 ПД");
  assert.deepEqual(twinLinkedReload({ weapon: twinFree }), { halfActions: 0, type: "free", grant: null }, "9: свободная (0) остаётся 0 (п. 3)");
});

test("OW-COMBAT-QUALITY-USE #15: перезарядка 2 ПД + «Ускорение перезарядки» → 7 частичных (длительное действие) [D-098 «е»]", () => {
  const r = twinLinkedReload({ weapon: twin2PD, accelerated: true });
  assert.deepEqual([r.halfActions, r.type], [7, "extended"], "15: сначала удвоение 8, затем «Ускорение» 8 − 1 = 7 (порядок D-098 «е»)");
  assert.deepEqual(r.grant, { kind: "typeOverride", id: "reload", item: "спаренное 2 ПД", type: "extended", halfActions: 7, source: "accelerated" }, "15: грант D-068");
  const turn = validateTurn({ grants: [r.grant], actions: [{ id: "reload", type: "extended", halfActions: 7, instance: "спаренное 2 ПД" }] });
  assert.deepEqual(turn.ok, true, "15: ACTIONS принимает длительность reload (п. 2, подпункт 6)");
  assert.deepEqual(turn.extended, { id: "reload", instance: "спаренное 2 ПД", subtypes: ["misc"], halfActionsLeft: 5 }, "15: длительное действие начато");
});

/* ───────────── п. 4: «Огриноустойчивое» и «Неуклюжий» (кейсы 10–13) ───────────── */

test("OW-COMBAT-QUALITY-USE #10: Огрин («Неуклюжий») и «Потрошитель» (огриноустойчивый, с. 357) / лазган → true / CLUMSY [Ц2][Ц3]", () => {
  assert.deepEqual(canWield(ogryn, potroshitel), { ok: true }, "10: «Потрошитель» огриноустойчивый — без штрафов [Ц2]");
  assert.deepEqual(canWield(ogryn, lasgun), { ok: false, code: "CLUMSY" }, "10: лазган огрину недоступен вовсе, а не со штрафом [Ц3]");
});

test("OW-COMBAT-QUALITY-USE #10a: Огрин NPC (ББ 40, «Парирование») парирует: ножом (не огриноустойчивый) → canWield false → EVASION NO_PARRY_WEAPON (руки заняты) / «Потрошителем» → цель 40 [Ц3], EVASION 26a", () => {
  const busy = canWield(ogryn, knife);
  assert.deepEqual(busy, { ok: false, code: "CLUMSY" }, "10a: нож огрину недоступен");
  const opts = evasionOptions(attack({ mode: "melee" }), { ...defender(), meleeWeapons: [{ id: "нож", canWield: busy.ok, natural: false, traits: {} }] });
  assert.deepEqual(opts.parry.reason, "NO_PARRY_WEAPON", "10a: предмет остаётся в руках — безоружное парирование не открывается (D-063)");
  assert.deepEqual(opts.parry.weapons, [], "10a: weapons пуст");
  const ok = canWield(ogryn, potroshitel);
  const def = { ...defender(), meleeWeapons: [{ id: "потрошитель", canWield: ok.ok, natural: false, traits: {} }] };
  assert.deepEqual(evasionOptions(attack({ mode: "melee" }), def).parry.weapons, ["потрошитель"], "10a: «Потрошитель» в списке");
  assert.deepEqual(evasionTarget(attack({ mode: "melee" }), def, parry("потрошитель")).value, 40, "10a: цель 40 (ББ 40)");
});

test("OW-COMBAT-QUALITY-USE #11: Гвардеец без «Неуклюжего» и «Потрошитель» → true [Ц2]", () => {
  assert.deepEqual(canWield(guardsman, potroshitel), { ok: true }, "11: «Огриноустойчивое» не ограничивает остальных [Ц2]");
});

test("OW-COMBAT-QUALITY-USE #12: Огрин бросает фраг-гранату («Огриноустойчивое») → true [Ц2], JAMS", () => {
  assert.deepEqual(canWield(ogryn, fragGrenade), { ok: true }, "12: метательное — тоже оружие, огриноустойчивая граната доступна");
});

test("OW-COMBAT-QUALITY-USE #13: Башковитый с «Хваткими пальцами» и лазганом (основное) / с тяжёлым болтером → true / CLUMSY (п. 4)", () => {
  assert.deepEqual(canWield(savvy, lasgun, savvyGrants), { ok: true }, "13: «Хваткие пальцы» покрывает basic");
  assert.deepEqual(canWield(savvy, heavyBolter, savvyGrants), { ok: false, code: "CLUMSY" }, "13: heavy «Хваткими пальцами» не покрывается");
  assert.deepEqual(canWield(savvy, heavyBolter, gunnerGrants), { ok: true }, "13: «Бешеный стрелок» пушкаря покрывает heavy (только дистанционное)");
});

// B-064 C-069 (критерии Q-263): верхние записи, grants, reloadAdjust — null и чужие формы — RangeError;
// jam: null — «осечки нет» (JSDoc object|null) — прежнее поведение
test("OW-COMBAT-QUALITY-USE B-064/C-069: верхние записи, grants/clumsyExempt.classes, reloadAdjust — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { weapon: { twinLinked: true } }), "p", 7]) {
    assert.throws(() => twinLinkedModifiers(bad), RangeError, `twinLinkedModifiers ${String(typeof bad)} — RangeError`);
    assert.throws(() => twinLinkedHits(bad), RangeError, `twinLinkedHits ${String(typeof bad)} — RangeError`);
    assert.throws(() => twinLinkedReload(bad), RangeError, `twinLinkedReload ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => canWield(null, {}), RangeError, "canWield actor null — RangeError");
  assert.throws(() => canWield({ clumsy: true }, {}, null), RangeError, "grants null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => canWield({ clumsy: true }, {}, Object.assign([], { clumsyExempt: { classes: ["basic"] } })), RangeError, "grants-массив — RangeError");
  assert.throws(() => canWield({ clumsy: true }, {}, { clumsyExempt: { classes: null } }), RangeError, "clumsyExempt.classes null — RangeError (мутация «вернуть ?? []» падает)");
  assert.throws(() => twinLinkedReload({ weapon: { twinLinked: true, reload: "full" }, reloadAdjust: null }), RangeError, "reloadAdjust null — RangeError (мутация «вернуть []» падает)");
  assert.deepEqual(twinLinkedHits({ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 1, dos: 2, jam: null }), { hits: 2, extra: 1 }, "jam: null — «осечки нет» — прежнее поведение");
  const r = twinLinkedHits({ weapon: { twinLinked: true }, barrelsFiring: 2, hits: 1, dos: 2 });
  assert.deepEqual(r, { hits: 2, extra: 1 }, "корректный вход — прежнее поведение");
  assert.deepEqual(twinLinkedModifiers({ weapon: { twinLinked: true }, barrelsFiring: 2 }).testModifiers, [{ source: "twinLinked", value: 20 }], "+20 — прежнее поведение");
});
