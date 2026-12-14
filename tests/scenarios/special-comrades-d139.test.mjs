/**
 * T-011 — интеграционные сценарии особых товарищей в связке модулей (D-139, D-141, карточка
 * OW-COMBAT-SPECIAL-COMRADES, снимок af4332e2 (п. 8.2 — C-050/T-013), ревью Q-230/Q-232). Живые импорты: маршрут дубля —
 * DOUBLES-COMRADE (`resolveDouble`), отдача приказов и квота — ORDERS (`giveOrder`, `HEAL_DAYS`,
 * `MEDICAE_MOD`), ход персонажа — ACTIONS (`validateTurn`, `attackTestModifiers`), контакт —
 * CONTACT (`inContact`), порог укрытия — ARMOUR (маршрут товарища п. 7), урон — DAMAGE →
 * CRITICAL → QUALITY-ONHIT (`rawDamage` → `resolveHitDamage` → `shockingHit`), тесты — SKILLS/DICE.
 * Ожидания — из тест-кейсов 1–47 карточки; не подгонять под код.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  hasFourStages, comradeHit, healMedicae, healTick, newBattle,
  CLYPEUS_GLADIUS, ATTACK_ORDER_ACTION, DIRECTIVE_ACTION,
  attackOrderCheck, gladiusUltra, interdiction, interdictionTrigger, interdictionExpire,
} from "../../system/module/data/special-comrades.mjs";
import { giveOrder, HEAL_DAYS, MEDICAE_MOD } from "../../system/module/data/orders.mjs";
import { resolveDouble } from "../../system/module/data/doubles-comrade.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { validateTurn, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { inContact } from "../../system/module/data/contact.mjs";
import { circumstanceModifiers } from "../../system/module/data/circumstances.mjs";
import { rawDamage } from "../../system/module/data/damage.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { shockingHit } from "../../system/module/data/quality-onhit.mjs";
import { skillTestTarget } from "../../system/module/data/skills.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";
import { clypeus, ogryn, CULTIST, bags, IN_COVER } from "./_fixtures.mjs";

const vals = (mods) => mods.map((m) => m.value);
const emptyPc = () => ({ actions: [] });
const GUARD_CAPS = [{ source: "guardian", cap: "all" }];

/* ───────────── 1: четыре стадии огрин-товарища (D-139 «а», D-141 «б»; кейсы 1, 2, 6–8, 10–12, 44) ───────────── */

test("SCN-T-011-1: дубль → четыре стадии, общий срок 7 дней, «Медики», перезапуск срока", () => {
  // Кейс 1: предикат четырёх состояний
  assert.equal(hasFourStages({ type: "ogryn" }), true, "1: огрин [Ц4]");
  assert.equal(hasFourStages({ type: "servitor", servitorKind: "combat", praetorian: true }), true, "1: преторианец [Ц5]");
  assert.equal(hasFourStages({ type: "servitor", servitorKind: "combat" }), false, "1: сервитор без корпуса — три состояния");
  assert.equal(hasFourStages({ fourStages: "zealot" }), true, "1: фанатик [Ц6]");
  assert.equal(hasFourStages({ fourStages: "littleUn" }), true, "1: «Малыш» [Ц7]");
  assert.equal(hasFourStages({ type: "common" }), false, "1: обычный");
  assert.throws(() => hasFourStages({ fourStages: "hardy" }), RangeError, "1: иное значение fourStages");
  // Стык: дубль по персонажу уходит товарищу (DOUBLES-COMRADE)
  const d = resolveDouble({ roll: 44, target: 45, totalHits: 1, comrades: [{ inContact: true, reachable: true, protected: false }], rng: () => 0.1 });
  assert.deepEqual([d.success, d.isDouble, d.comradeHits, d.comradeIndex, d.characterHits], [true, true, 1, 0, 0],
    "дубль (44): товарищу — первое попадание, персонажу — нет");
  // 1) попадание → легко ранен, срок 7 дней (кейс 2)
  const h1 = comradeHit(ogryn());
  assert.equal(h1.comrade.state, "lightlyWounded", "2: одно попадание — одна стадия");
  assert.deepEqual(h1.comrade.heal, { days: HEAL_DAYS, wounds: 1, tests: 0 }, "2: heal {7, 1, 0}");
  // 2) «Медики»: трудный −10, цель 35 + 0 (ранг 1) − 10 = 25; бросок 5 → СУ 3
  const target = skillTestTarget(35, 1, [MEDICAE_MOD]).target;
  assert.equal(target, 25, "3.2: MEDICAE_MOD −10 → цель 25");
  assert.equal(resolveRolledTest(5, target).dos, 3, "3.2: бросок 5 → СУ 3");
  const m1 = healMedicae({ comrade: h1.comrade, dos: 3 });
  assert.equal(m1.ok, true);
  assert.deepEqual(m1.comrade.heal, { days: 4, wounds: 1, tests: 1 }, "6: срок −3 СУ");
  // 3) healTick 2 дня (кейс 7)
  const t2 = healTick({ comrade: m1.comrade, days: 2 });
  assert.deepEqual(t2.heal, { days: 2, wounds: 1, tests: 1 }, "7: 4 − 2 = 2");
  // 4) второе попадание → тяжело ранен, срок перезапущен до 7 (D-141 «б», кейсы 7, 44)
  const h2 = comradeHit(t2);
  assert.equal(h2.comrade.state, "heavilyWounded", "7: вторая стадия");
  assert.deepEqual(h2.comrade.heal, { days: 7, wounds: 2, tests: 1 },
    "44: срок заново 7 (прежнее сокращение потеряно), тест учтён, новое ранение даёт право на тест");
  // 5) второй тест «Медики»: бросок 15 → СУ 2
  assert.equal(resolveRolledTest(15, target).dos, 2, "44: бросок 15 → СУ 2");
  const m2 = healMedicae({ comrade: h2.comrade, dos: 2 });
  assert.deepEqual(m2.comrade.heal, { days: 5, wounds: 2, tests: 2 }, "44: 7 − 2 = 5");
  // 6) повторный тест на то же число ранений — ALREADY_TREATED (кейсы 10, 44)
  assert.deepEqual(healMedicae({ comrade: m2.comrade, dos: 5 }), { ok: false, code: "ALREADY_TREATED" },
    "10/44: tests 2 = wounds 2");
  // 7) healTick 5 → сразу healthy с тяжёлой стадии (D-139 «а», кейс 8)
  const healed = healTick({ comrade: m2.comrade, days: 5 });
  assert.equal(healed.state, "healthy", "8: без промежуточной «лёгкой» стадии");
  assert.equal("heal" in healed, false, "8: счётчик удалён");
  // Границы (кейс 11)
  assert.throws(() => healMedicae({ comrade: { id: "C", type: "common", state: "wounded", temporary: false }, dos: 1 }),
    RangeError, "11: обычный товарищ — не здесь (healWound ORDERS)");
  assert.throws(() => healMedicae({ comrade: ogryn(), dos: 1 }), RangeError, "11: здоровый — нет heal");
});

/* ───────────── 2: «Клипей» под «В укрытие!» (D-141 «а», D-139 «б»; кейсы 15, 17, 37–40, 45, 46) ───────────── */

test("SCN-T-011-2: укрытие раньше поля, серия в одно укрытие, newBattle, GM-мгновенная смерть", () => {
  const K0 = () => clypeus({ takeCover: true, fieldSpent: false });
  const armourHit = (raw, wear) => resolveArmourHit({ raw, hit: { penCover: 0 }, comrade: IN_COVER, cover: bags(wear) });
  // Шаг 1 (кейс 37): raw 10, свежие мешки — до поля не дошло, износ 8 → 7
  const a1 = armourHit(10, 0);
  assert.deepEqual([a1.coverAP, a1.comradeHit, a1.cover.main.wear], [8, false, 1],
    "37: 10 ≤ 3 + 8 → comradeHit false; raw > coverAP → износ, cur 7");
  const s1 = comradeHit(K0(), { stoppedByCover: !a1.comradeHit });
  assert.deepEqual([s1.comrade.state, s1.absorbed, s1.comrade.fieldSpent], ["healthy", false, false],
    "D-141 «а»: остановлено укрытием — поле цело, состояние не меняется");
  // Шаг 2: raw 11 после износа (cur 7) — прошло новый порог, поле поглощает
  const a2 = armourHit(11, 1);
  assert.deepEqual([a2.coverAP, a2.comradeHit, a2.cover.main.wear], [7, true, 2], "11 > 3 + 7");
  const s2 = comradeHit(s1.comrade, { stoppedByCover: !a2.comradeHit });
  assert.deepEqual([s2.comrade.state, s2.absorbed, s2.comrade.fieldSpent], ["healthy", true, true],
    "4.1: первое прошедшее попадание — поле поглощает, состояние не меняется");
  // Шаг 3: raw 11 (cur 6) — прошло снова, товарищ ранен
  const a3 = armourHit(11, 2);
  assert.equal(a3.coverAP, 6, "cur = 8 − 2");
  const s3 = comradeHit(s2.comrade, { stoppedByCover: !a3.comradeHit });
  assert.deepEqual([s3.comrade.state, s3.absorbed], ["wounded", false], "поле израсходовано — обычный переход");
  // newBattle: поле снова действует (кейс 17)
  const nb = newBattle(s3.comrade);
  assert.equal(nb.fieldSpent, false, "4.3: счётчик сбрасывается в начале каждого боя");
  const a4 = armourHit(11, 3);
  const s4 = comradeHit(nb, { stoppedByCover: !a4.comradeHit });
  assert.deepEqual([s4.comrade.state, s4.absorbed, s4.comrade.fieldSpent], ["wounded", true, true],
    "17: новый бой — поле снова поглощает");
  // GM-мгновенная смерть: поле не останавливает и не тратится (D-139 «б», кейсы 15, 40)
  const gm = comradeHit(K0(), { stoppedByCover: false, gmInstantKill: true });
  assert.deepEqual([gm.comrade.state, gm.absorbed, gm.comrade.fieldSpent], ["dead", false, false],
    "15: мгновенное убийство — мимо поля");
  // Укрытие проверяется до gm-убийства (допущение 7, кейс 40)
  const gmCov = comradeHit(K0(), { stoppedByCover: true, gmInstantKill: true });
  assert.deepEqual([gmCov.comrade.state, gmCov.absorbed, gmCov.comrade.fieldSpent], ["healthy", false, false],
    "40: не прошло порог — не убивает и поле цело");
  // Границы на свежих фикстурах (кейс 45): raw 11 → остановлено, raw 12 → поле
  const b11 = armourHit(11, 0);
  assert.deepEqual([b11.coverAP, b11.comradeHit, b11.cover.main.wear], [8, false, 1], "45: 11 > 11 ложно — ровно порог");
  const b12 = armourHit(12, 0);
  assert.deepEqual([b12.coverAP, b12.comradeHit], [8, true], "45: 12 > 11");
  const sb12 = comradeHit(K0(), { stoppedByCover: !b12.comradeHit });
  assert.deepEqual([sb12.absorbed, sb12.comrade.fieldSpent], [true, true], "45: поле поглощает");
  // Контракт входа (кейсы 46, 47)
  assert.throws(() => comradeHit(clypeus({ takeCover: true }), {}), RangeError,
    "46: takeCover: true без stoppedByCover — RangeError");
  const explicit = comradeHit(K0(), { stoppedByCover: false });
  assert.deepEqual([explicit.absorbed, explicit.comrade.fieldSpent], [true, true],
    "46/47: явный false — поле тратится");
  // Преторианец с израсходованным полем — четыре стадии после поля (кейс 39)
  const praet = comradeHit(clypeus({ praetorian: true, fieldSpent: true }), { stoppedByCover: false });
  assert.deepEqual([praet.comrade.state, praet.comrade.heal], ["lightlyWounded", { days: 7, wounds: 1, tests: 0 }],
    "39: корпус поле не меняет, стадия + heal");
});

/* ───────────── 3: «Гладиус Ультра» (D-139 «в», D-141 «в»; кейсы 19–28, 41) ───────────── */

test("SCN-T-011-3: директива «Гладиус Ультра» — ББ 40+10+10=60, квота, лимиты хода персонажа", () => {
  const K = clypeus();
  // Контакт — стык CONTACT (плюс +10 только в контакте [Ц13])
  assert.equal(inContact({ distance: 1 }), true, "в контакте");
  assert.equal(inContact({ distance: 20 }), false, "вне контакта");
  // Кейс 19: полный успех
  const g = gladiusUltra({ comrade: K, pcTurn: emptyPc(), ordersThisTurn: [], contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true });
  assert.equal(g.ok, true, "19: ok");
  assert.equal(g.attack.ws, 40, "19: ББ «Клипея» 40");
  assert.deepEqual(g.attack.testModifiers, [{ source: "gladiusUltra", value: 10 }], "19: контакт +10 [Ц13]");
  assert.deepEqual(g.attack.weapon, CLYPEUS_GLADIUS, "19: электрогладий");
  assert.deepEqual(g.pcAction, ATTACK_ORDER_ACTION, "19: свободное с подтипом «Атака» [Ц17]");
  assert.deepEqual(g.ordersThisTurn, [{ comrade: "K", order: "gladiusUltra", kind: "directive" }],
    "19: журнал — директива (не specialty)");
  assert.deepEqual(g.comrade.turn.actions, [{ id: "standardAttack", mode: "melee" }], "19: частичное действие товарища");
  // Итог теста (D-139 «в»): 40 + 10 стандартной (ACTIONS п. 4) + 10 контакта = 60
  const mods = [...vals(g.attack.testModifiers), ...vals(attackTestModifiers({ id: "standardAttack", mode: "melee" }))];
  assert.equal(testTarget(40, mods).target, 60, "19: итог 60");
  assert.equal(testTarget(40, [...mods, 10]).target, 70, "28: +10 численного превосходства → 70");
  // Кейс 20: преторианец тяжело ранен — ББ 55, ранение не меняет
  const praet = gladiusUltra({ comrade: clypeus({ id: "K2", praetorian: true, state: "heavilyWounded", heal: { days: 7, wounds: 2, tests: 0 } }), pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true });
  assert.equal(praet.attack.ws, 55, "20: преторианец 55");
  assert.equal(testTarget(55, [...vals(praet.attack.testModifiers), 10]).target, 75, "20: итог 75");
  // Кейс 21: вне контакта — без +10, итог 50
  const nc = gladiusUltra({ comrade: K, pcTurn: emptyPc(), contact: { distance: 20 }, canDeliver: true, canHear: true, targetInReach: true });
  assert.equal(nc.ok, true, "21: контакт не требуется");
  assert.deepEqual(nc.attack.testModifiers, [], "21: вне контакта модификатора нет");
  assert.equal(testTarget(40, vals(attackTestModifiers({ id: "standardAttack", mode: "melee" }))).target, 50, "21: итог 50");
  // Кейс 22: слух обязателен
  assert.deepEqual(gladiusUltra({ comrade: K, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, canHear: false, targetInReach: true }),
    { ok: false, code: "CANNOT_HEAR" }, "22: без слуха — отказ");
  assert.throws(() => gladiusUltra({ comrade: K, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, targetInReach: true }),
    RangeError, "22: canHear не задан — RangeError");
  // Кейсы 23, 24: лимит атак персонажа
  assert.deepEqual(gladiusUltra({ comrade: K, pcTurn: { actions: [{ id: "standardAttack", mode: "melee" }] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true }),
    { ok: false, code: "ATTACK_LIMIT" }, "23: приказ не отдан");
  assert.deepEqual(validateTurn({ actions: [ATTACK_ORDER_ACTION, { id: "standardAttack", mode: "ranged" }] }).errors.map((e) => e.code),
    ["ATTACK_LIMIT"], "24: pcAction в ходе — последующая атака ограничена [Ц17]");
  // Кейс 27: директива квоту приказов специальности не расходует (D-141 «в»)
  const fanatic = { id: "A", type: "common", state: "healthy", temporary: false, fourStages: "zealot" };
  const spec1 = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: fanatic, contact: { distance: 1 }, canDeliver: true, exec: { id: "move", type: "half" } });
  assert.equal(spec1.ok, true, "27б: приказ специальности A принят");
  const g2 = gladiusUltra({ comrade: K, pcTurn: emptyPc(), ordersThisTurn: spec1.ordersThisTurn, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true });
  assert.equal(g2.ok, true, "27б: директива при принятой specialty — ok (не в счёт)");
  const spec2 = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: { ...fanatic, id: "B" }, ordersThisTurn: g2.ordersThisTurn, contact: { distance: 1 }, canDeliver: true, exec: { id: "move", type: "half" } });
  assert.deepEqual({ ok: spec2.ok, code: spec2.code }, { ok: false, code: "ORDER_LIMIT" }, "27б: вторая specialty — квота исчерпана (ORDERS кейс 37)");
  const g0 = gladiusUltra({ comrade: clypeus({ id: "K3" }), pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true });
  const specB = giveOrder({ order: { id: "flameOfFaith", kind: "specialty" }, comrade: { ...fanatic, id: "B" }, ordersThisTurn: g0.ordersThisTurn, contact: { distance: 1 }, canDeliver: true, exec: { id: "move", type: "half" } });
  assert.equal(g0.ok, true);
  assert.equal(specB.ok, true, "27а: чистый ход — оба ok");
  // Кейс 41: CAPPED и SURPRISED — до ORDERS
  assert.deepEqual(attackOrderCheck({ actions: [], actionCaps: GUARD_CAPS }), { ok: false, code: "CAPPED" }, "41: долг «Спасителя»");
  assert.deepEqual(attackOrderCheck({ actions: [], surprisedThisRound: true }), { ok: false, code: "SURPRISED" }, "41: раунд внезапности");
  // Кейсы 25, 26: допуск модели и цель
  assert.deepEqual(gladiusUltra({ comrade: K, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: false }),
    { ok: false, code: "NO_TARGET" }, "26: врага в зоне нет");
  assert.deepEqual(gladiusUltra({ comrade: { ...K, id: "P", servitorKind: "pugnis" }, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true }),
    { ok: false, code: "ORDER_NOT_ALLOWED" }, "25: «Пугнис» — директивы не его [Ц11]");
  assert.deepEqual(gladiusUltra({ comrade: ogryn(), pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true }),
    { ok: false, code: "ORDER_NOT_ALLOWED" }, "25: огрин — директива сервитора [Ц11]");
});

/* ───────────── 4: «Перехват» против натиска (D-139 «в»–«д», D-141 «г»; кейсы 29–36, 43, 35) ───────────── */

test("SCN-T-011-4: «Перехват» — тест +0, урон электрогладием через конвейер, redirect «Натиска», один перехват", () => {
  const K = clypeus();
  // Отдача (кейс 29)
  const dir = interdiction({ comrade: K, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true });
  assert.equal(dir.ok, true, "29: ok");
  assert.deepEqual(dir.comrade.interdiction, { spent: false }, "29: директива действует");
  assert.deepEqual(dir.comrade.turn.actions, [{ id: "other", type: "full", subtypes: [] }], "29: полное действие товарища");
  assert.deepEqual(dir.pcAction, DIRECTIVE_ACTION, "29: свободное без подтипов — приказа атаковать нет [Ц17]");
  assert.deepEqual(interdiction({ comrade: K, pcTurn: emptyPc(), contact: { distance: 20 }, canDeliver: true }),
    { ok: false, code: "NOT_IN_CONTACT" }, "29: контакт обязателен [Ц16]");
  assert.deepEqual(interdiction({ comrade: { ...K, turn: { actions: [{ id: "standardAttack", mode: "melee" }] } }, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true }),
    { ok: false, code: "COMRADE_NO_ACTIONS" }, "29: частичное действие уже потрачено");
  // Кейс 30: успех — цель 40, бросок 35; один перехват на директиву
  const t1 = interdictionTrigger({ comrade: dir.comrade, roll: 35, charge: false });
  assert.equal(t1.triggered, true, "30: враг вошёл в 5 м");
  assert.equal(t1.success, true, "30: 35 ≤ 40, средний +0 (без +10 стандартной и контакта, D-139 «в»)");
  assert.deepEqual(t1.hit, { hits: 1, weapon: CLYPEUS_GLADIUS }, "30: одно попадание электрогладием [Ц15]");
  assert.equal(t1.comrade.interdiction.spent, true, "30: исчерпана (D-139 «г»)");
  assert.equal("redirect" in t1, false, "30: charge false — перенаправления нет");
  // Кейс 32: второй враг директиву не вызывает
  assert.deepEqual(interdictionTrigger({ comrade: t1.comrade, roll: 10, charge: true }), { triggered: false },
    "32: «Натиск» второго врага уходит в персонажа");
  // Кейс 31: провал теста — «Натиск» всё равно перенаправляется (D-139 «д»)
  const t2 = interdictionTrigger({ comrade: dir.comrade, roll: 50, charge: true });
  assert.deepEqual([t2.success, t2.hit, t2.redirect], [false, null, { to: "K" }], "31: redirect не зависит от теста");
  // Кейс 35: попадание перенаправленного «Натиска» — comradeHit, поле поглощает
  const ch = comradeHit(clypeus(), {});
  assert.deepEqual([ch.absorbed, ch.comrade.state, ch.comrade.fieldSpent], [true, "healthy", true],
    "35: поле «Клипея» останавливает перенаправленный удар");
  // Конвейер урона электрогладием (заданные кости: к10 = 7)
  const raw = rawDamage({ dice: [7], flat: 10, addSb: false }).raw;
  assert.equal(raw, 17, "D-139 «е»: 1к10+10, без бонуса Силы");
  const arm = resolveArmourHit({ zone: "body", raw, tb: CULTIST.tb, pieces: CULTIST.armour, hit: { penCover: 0, penArmour: 5, penArmourNoViscous: 5 }, cover: null });
  assert.equal(arm.dealt, 14, "ARMOUR: флак 4 пробит PEN 5 → 17 − 3 (БВ) = 14");
  const dmg = resolveHitDamage({ wounds: { max: 10, damage: 0, crit: 0 }, n: arm.dealtTotal, attack: { kind: "melee", damageType: "energy", zone: "body" } });
  assert.deepEqual([dmg.normal, dmg.overflow, dmg.critAdded, dmg.received], [10, 4, 4, 14], "DAMAGE/CRITICAL: 10 нормальных + крит 4");
  assert.deepEqual(dmg.effect, { tableId: "table-8-8", row: 4 }, "CRITICAL: тело, энергия — Таблица 8-8");
  assert.deepEqual(dmg.wounds, { max: 10, damage: 10, crit: 4 }, "раны записаны");
  // «Шоковое» (QUALITY-ONHIT п. 7): средний тест Выносливости (БВ ополченца 35)
  const shockFail = shockingHit({ hit: true, received: dmg.received, t: CULTIST.t, roll: 45 });
  assert.deepEqual([shockFail.applied, shockFail.test.success, shockFail.stun],
    [true, false, { kind: "stun", duration: { rounds: 2 }, source: "shocking" }], "провал → оглушение");
  const shockOk = shockingHit({ hit: true, received: dmg.received, t: CULTIST.t, roll: 25 });
  assert.deepEqual([shockOk.applied, shockOk.test.success, "stun" in shockOk], [true, true, false], "успех — без оглушения");
  // Кейс 43 (снимок af4332e2, C-050): обстоятельства CIRCUMSTANCES п. 4 допускаются и меняют
  // цель (D-141 «г»); запрет — по точным выходам производителей 'action' / 'gladiusUltra' (п. 8.2)
  const dark = circumstanceModifiers({ test: "meleeAttack", env: { darkness: true }, grants: [], target: {} }).modifiers;
  assert.deepEqual(dark, [{ id: "darkness", value: -20, source: "темнота [Ц28]" }], "43: обстоятельство — { id, value, source }");
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 30, charge: false, testModifiers: dark }).success, false,
    "43: цель 40 − 20 = 20, бросок 30 — провал");
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 15, charge: false, testModifiers: dark }).success, true,
    "43: бросок 15 — успех");
  const sizeMods = circumstanceModifiers({ test: "meleeAttack", env: {}, grants: [], target: { size: 1 } }).modifiers;
  assert.deepEqual(sizeMods, [{ id: "size", value: -30, source: "размер цели 1 (Таблица 5-6 [Ц27], D-080 «б»)" }],
    "43: размер цели — обстоятельство CIRCUMSTANCES п. 4");
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 15, charge: false, testModifiers: sizeMods }).success, false,
    "43: цель 40 − 30 = 10, бросок 15 — провал");
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 5, charge: false, testModifiers: sizeMods }).success, true,
    "43: бросок 05 — успех");
  const gladiusContact = gladiusUltra({
    comrade: clypeus({ id: "K9" }), pcTurn: { actions: [] }, contact: { distance: 1 },
    canDeliver: true, canHear: true, targetInReach: true,
  });
  assert.throws(
    () => interdictionTrigger({ comrade: dir.comrade, roll: 45, charge: false, testModifiers: attackTestModifiers({ id: "standardAttack", mode: "melee" }) }),
    RangeError, "43: элемент attackTestModifiers (source 'action') в «Перехвате» исключён");
  assert.throws(
    () => interdictionTrigger({ comrade: dir.comrade, roll: 45, charge: false, testModifiers: gladiusContact.attack.testModifiers }),
    RangeError, "43: элемент testModifiers gladiusUltra (в контакте) исключён");
  // Прежние имена больше не особые — обычные модификаторы (п. 8.2, C-050): цель 50
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 45, charge: false, testModifiers: [{ source: "standardAttack", value: 10 }] }).success,
    true, "43: 'standardAttack' — обычный модификатор");
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 45, charge: false, testModifiers: [{ source: "contact", value: 10 }] }).success,
    true, "43: 'contact' — обычный модификатор");
  // Автоисходы и границы (кейсы 33, 34, 36)
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 97, charge: false }).success, false, "33: 100 — провал, 97 > 40");
  assert.equal(interdictionTrigger({ comrade: dir.comrade, roll: 2, charge: false }).success, true, "33: 01 — успех (D-014)");
  const praetDir = { ...clypeus({ id: "K2", praetorian: true }), interdiction: { spent: false } };
  assert.equal(interdictionTrigger({ comrade: praetDir, roll: 50, charge: false }).success, true, "33: преторианец — цель 55");
  assert.equal(interdictionTrigger({ comrade: praetDir, roll: 97, charge: false }).success, false, "33: 97 > 55");
  assert.deepEqual(interdictionTrigger({ comrade: { ...K, state: "dead", interdiction: { spent: false } }, roll: 35, charge: false }),
    { triggered: false }, "34: мёртвый — не срабатывает");
  assert.deepEqual(interdictionTrigger({ comrade: interdictionExpire(dir.comrade), roll: 35, charge: false }),
    { triggered: false }, "34: после interdictionExpire — не срабатывает");
  assert.throws(() => interdictionTrigger({ comrade: dir.comrade, roll: 0, charge: false }), RangeError, "36: бросок вне 1–100");
  assert.throws(() => interdictionTrigger({ comrade: dir.comrade, roll: 35, charge: "yes" }), RangeError, "36: charge не boolean");
});

/* ───────────── 5: ограничения хода (D-141 «в»; кейсы 23, 29, 41, 42) ───────────── */

test("SCN-T-011-5: отказы не тратят бюджет товарища и не пишут журнал приказов", () => {
  const K = clypeus();
  const pristine = JSON.parse(JSON.stringify(K));
  const untouched = (res) => {
    assert.equal("comrade" in res, false, "нет comrade — бюджет не тронут");
    assert.equal("ordersThisTurn" in res, false, "нет ordersThisTurn — журнал не тронут");
    assert.deepEqual(K, pristine, "входной товарищ без изменений");
  };
  // «Гладиус» при исчерпанной атаке персонажа (кейс 23)
  const g = gladiusUltra({ comrade: K, pcTurn: { actions: [{ id: "standardAttack", mode: "melee" }] }, contact: { distance: 1 }, canDeliver: true, canHear: true, targetInReach: true });
  assert.deepEqual(g, { ok: false, code: "ATTACK_LIMIT" }, "23: ATTACK_LIMIT — проверка до ORDERS");
  untouched(g);
  // Персонаж застигнут врасплох (кейс 41)
  const s = attackOrderCheck({ actions: [], surprisedThisRound: true });
  assert.deepEqual(s, { ok: false, code: "SURPRISED" }, "41: SURPRISED");
  untouched(s);
  // «Перехват» вне контакта (кейс 29)
  const i = interdiction({ comrade: K, pcTurn: emptyPc(), contact: { distance: 20 }, canDeliver: true });
  assert.deepEqual(i, { ok: false, code: "NOT_IN_CONTACT" }, "29: NOT_IN_CONTACT");
  untouched(i);
  // Квота действий персонажа (кейс 42)
  const c = interdiction({ comrade: K, pcTurn: { actions: [], actionCaps: GUARD_CAPS }, contact: { distance: 1 }, canDeliver: true });
  assert.deepEqual(c, { ok: false, code: "CAPPED" }, "42: CAPPED — directiveCheck до ORDERS");
  untouched(c);
  // Контроль: без ограничений та же директива принимается (кейс 42)
  const okRes = interdiction({ comrade: K, pcTurn: emptyPc(), contact: { distance: 1 }, canDeliver: true });
  assert.equal(okRes.ok, true, "42: без квот — ok");
  assert.deepEqual(okRes.pcAction, DIRECTIVE_ACTION, "42: pcAction other/free/[]");
  assert.deepEqual(okRes.comrade.turn.actions, [{ id: "other", type: "full", subtypes: [] }], "42: товарищ тратит полное действие");
});
