/**
 * T-010 — интеграционные сценарии особенности существ в связке модулей (D-138, карточка
 * OW-COMBAT-CREATURE-TRAITS, ревью Q-223). Живые импорты: серия и переключение фазы — ACTIONS
 * (`validateTurn`), значения штрафов — TWO-WEAPON п. 2 (перекрёстно), бонус умения — SKILLS
 * (`skillTestTarget`), попадания очереди — BURST-HITS, маршрут получателя дубля — DOUBLES-COMRADE,
 * допуск урона — creature-traits для фактического получателя (Q-215 B1), конвейер допуска —
 * ARMOUR → DAMAGE → CRITICAL, сумма модификаторов — DICE (OW-CORE-DIFFICULTY).
 * Ожидания — из тест-кейсов 1–31 карточки; не подгонять под код.
 * @rule OW-COMBAT-CREATURE-TRAITS
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  multiArmAttacks, multiArmGrant, multiArmModifiers, seriesTargetCheck, traitSkillModifiers,
  phaseShiftGrant, harmAdmission, isIncorporeal,
} from "../../system/module/data/creature-traits.mjs";
import { validateTurn, attackTestModifiers } from "../../system/module/data/actions.mjs";
import { twoWeaponGrant, twoWeaponModifiers } from "../../system/module/data/two-weapon.mjs";
import { skillTestTarget } from "../../system/module/data/skills.mjs";
import { resolveDouble } from "../../system/module/data/doubles-comrade.mjs";
import { burstHits } from "../../system/module/data/burst-hits.mjs";
import { reverseRoll, zoneForNumber } from "../../system/module/data/hit-location.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { resolveHitDamage } from "../../system/module/data/critical.mjs";
import { testTarget } from "../../system/module/dice/modifiers.mjs";

const turn = (actions, o = {}) => validateTurn({ actions, ...o });
const codes = (r) => r.errors.map((e) => e.code);
const ok = (r, msg) => assert.deepEqual(codes(r), [], msg);
const has = (r, code, msg) => assert.ok(codes(r).includes(code), `${msg}: ждали ${code}, есть ${codes(r).join(",") || "—"}`);
const vals = (mods) => mods.map((m) => m.value);
const ADMIT = { admitted: true, reason: null };
const REFUSE = { admitted: false, reason: "INCORPOREAL_TARGET" };
const LAS = { psychic: false, force: false }; // лазган: обычный физический урон
const PEN0 = { penCover: 0, penArmour: 0, penArmourNoViscous: 0 };
const PEN4 = { penCover: 4, penArmour: 4, penArmourNoViscous: 4 };
const FLAK = [{ ap: 4, zones: ["head", "body"], type: "flak", quality: "common", layer: 0 }];

/* ───────────── фикстуры профилей (хранилище книги, кейсы карточки) ───────────── */

const BLADE = (id, balanced = false) => ({ id, mode: "melee", oneHanded: true, weaponClass: null, traits: { balanced } });
const UNARMED = (armId) => ({ id: `unarmed:${armId}`, mode: "melee", unarmed: true, oneHanded: true, weaponClass: null, traits: { balanced: false } });

// Гротеск (ББ 46, «Тёмные эльдары/Гротеск.md»): «Многорукое (4)», четыре вживлённых клинка B1–B4
const grotesque = (talents = {}, bal = {}) => ({
  traits: { multipleArms: 4 },
  talents,
  arms: { L: BLADE("B1", bal.B1 === true), R: BLADE("B2", bal.B2 === true), L2: BLADE("B3", bal.B3 === true), R2: BLADE("B4", bal.B4 === true) },
  dominantArm: "R",
});
// Калека (ББ 43): два отравленных клинка K1, K2, руки L2, R2 пусты
const cripple = (talents = {}, l2 = null) => ({
  traits: { multipleArms: 4 },
  talents,
  arms: { L: BLADE("K1"), R: BLADE("K2"), L2: l2, R2: null },
  dominantArm: "L",
});
// Кхимера: «Многорукое (4)», «Природное оружие» — пустые руки дают `unarmed:*` (D-127 «м»)
const chimera = (talents = {}, extraTraits = {}, phased = false) => ({
  traits: { multipleArms: 4, naturalWeapon: true, ...extraTraits },
  talents,
  arms: { L: UNARMED("L"), R: UNARMED("R"), L2: UNARMED("L2"), R2: UNARMED("R2") },
  phased,
});
const MUTANT = { traits: { multipleArms: 3 }, talents: { twoWeaponMelee: true }, arms: { L: BLADE("N1"), R: BLADE("N2"), T: BLADE("N3") } };

const SHOOTER = { traits: {} };        // материальный стрелок (гвардеец)
const GUARD = { traits: {} };          // материальная цель
const BROTHER = { traits: { incorporeal: true, harmsMaterial: true } }; // брат по оружию (D-138 «г»)

const GRANT3 = { kind: "twoWeapon", modes: ["melee"], items: ["B1", "B2", "B3", "B4"], attacks: 3, source: "multipleArms" };
const SA = (item, extra = {}) => ({ id: "standardAttack", mode: "melee", item, ...extra });
const OFF = (item, extra = {}) => ({ id: "standardAttack", item, offhand: true, ...extra });

/* ───────────── 1: серия многорукого (D-138 «а», «б»; кейсы 1, 3, 9, 10, 13, 14, 17, 18) ───────────── */

test("SCN-T-010-1: серия многорукого — грант, ход, нарушения, модификаторы рук, цели, навыки", () => {
  // Д-138 «а»: число атак 1 + ⌊Х/2⌋
  assert.equal(multiArmAttacks(4), 3, "1: Х=4 → 3 атаки");
  // грант серии (кейс 3)
  const g = grotesque({ twoWeaponMelee: true });
  const { grant, reason } = multiArmGrant(g);
  assert.equal(reason, null, "3: с «Парным оружием (Рукопашная)» серия строится");
  assert.deepEqual(grant, GRANT3, "3: грант — 3 атаки, каждый клинок в своей руке (допущение 1)");
  // Ход (кейс 13): стандартная + две offhand разными клинками + частичное движение — принят
  ok(turn([SA("B1"), OFF("B2"), { id: "swift", item: "B3", offhand: true }, { id: "move", type: "half" }], { grants: [grant] }),
    "13: серия из 3 атак — одно частичное действие и одна атака в лимите, затем move (ACTIONS п. 3a)");
  // Нарушения (кейс 14)
  has(turn([SA("B1"), OFF("B2"), { id: "swift", item: "B3", offhand: true }, OFF("B4")], { grants: [grant] }),
    "TWO_WEAPON", "14: четвёртая атака offhand подряд — больше N − 1 = 2");
  has(turn([SA("B1"), OFF("B1")], { grants: [grant] }), "TWO_WEAPON", "14: offhand повтором того же клинка — предметы различны");
  has(turn([SA("B1"), OFF("B9")], { grants: [grant] }), "TWO_WEAPON", "14: offhand предметом не из items");
  has(turn([SA("B1"), OFF("B2", { mode: "ranged" })], { grants: [grant] }), "TWO_WEAPON", "14: серия только melee");
  has(turn([SA("B1"), OFF("B2"), { id: "swift", item: "B3", offhand: true }, SA("B4")], { grants: [grant] }),
    "ATTACK_LIMIT", "14: после серии ещё standardAttack — серия одна атака в лимите");
  // Модификаторы рук (кейсы 9–10): ББ 46, рабочая рука R, стандартная атака +10 (ACTIONS п. 4)
  const group = ["B1", "B2", "B3"];
  const atk = attackTestModifiers({ id: "standardAttack", mode: "melee" });
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B2", group }), [{ source: "twoWeapon", value: -20 }],
    "9: B2 в рабочей R — штраф пары −20");
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B1", group }), [{ source: "twoWeapon", value: -20 }, { source: "offHand", value: -20 }],
    "9: B1 в нерабочей L — плюс нерабочая рука −20");
  assert.equal(testTarget(46, [...vals(atk), ...vals(multiArmModifiers({ creature: g, item: "B2", group }))]).target, 36, "9: B2: 46 + 10 − 20 = 36");
  assert.equal(testTarget(46, [...vals(atk), ...vals(multiArmModifiers({ creature: g, item: "B1", group }))]).target, 16, "9: B1: 46 + 10 − 20 − 20 = 16");
  const ambi = grotesque({ twoWeaponMelee: true, ambidextrous: true });
  for (const item of ["B1", "B2", "B3"]) {
    assert.deepEqual(multiArmModifiers({ creature: ambi, item, group }), [{ source: "twoWeapon", value: -10 }],
      `10: «Амбидекстрия» ${item} — −10, нерабочая не штрафуется`);
    assert.equal(testTarget(46, [...vals(atk), ...vals(multiArmModifiers({ creature: ambi, item, group }))]).target, 46, `10: ${item} → 46`);
  }
  // Стык: значения штрафов — как TWO-WEAPON п. 2 (та же пара талантов и предметов — тот же список)
  const wielder = { dominantHand: "right", talents: { twoWeaponMelee: true } };
  const hands = { left: BLADE("B1"), right: BLADE("B2") };
  assert.deepEqual(twoWeaponGrant(wielder, hands).grant,
    { kind: "twoWeapon", modes: ["melee"], items: ["B1", "B2"], source: "twoWeaponWielder" }, "грант пары TWO-WEAPON п. 1");
  assert.deepEqual(multiArmModifiers({ creature: g, item: "B1", group: ["B1", "B2"] }),
    twoWeaponModifiers({ wielder, hands, item: "B1", pair: true }),
    "стик: серия-пара двух рук — те же модификаторы, что у TWO-WEAPON п. 2");
  // Цели серии — все в ближнем бою (кейс 17)
  assert.deepEqual(seriesTargetCheck([
    { item: "B1", target: "E1", engagedWithTarget: true },
    { item: "B2", target: "E2", engagedWithTarget: true },
    { item: "B3", target: "E1", engagedWithTarget: true },
  ]), { result: "ok" }, "17: все цели в ближнем бою");
  assert.deepEqual(seriesTargetCheck([
    { item: "B1", target: "E1", engagedWithTarget: true },
    { item: "B2", target: "E3", engagedWithTarget: false },
  ]), { result: "TWO_WEAPON_TARGET" }, "17: цель вне ближнего боя — отказ");
  // Навыки (кейс 18): бонус умения уходит в SKILLS
  const athletics = traitSkillModifiers({ creature: g, skill: "athletics" });
  assert.deepEqual(athletics, [{ source: "multipleArms", value: 10 }], "18: «Многорукое» → Атлетика +10");
  assert.equal(skillTestTarget(40, 1, vals(athletics)).target, 50, "18: 40 + 0 (ранг 1) + 10 = 50");
});

/* ───────────── 2: без таланта (D-138 «б»; кейсы 2, 4–7) ───────────── */

test("SCN-T-010-2: без «Парного оружия» — одна атака; границы k и Х", () => {
  assert.deepEqual(multiArmGrant(grotesque({ fearless: true })), { grant: null, reason: "NO_TALENT" },
    "2: Гротеск с профильными талантами, без «Парного оружия» — одна атака");
  assert.deepEqual(multiArmGrant(chimera()), { grant: null, reason: "NO_TALENT" }, "6: Кхимера без таланта — без серии");
  assert.deepEqual(multiArmGrant(chimera({ twoWeaponMelee: true })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["unarmed:L", "unarmed:R", "unarmed:L2", "unarmed:R2"], attacks: 3, source: "multipleArms" },
    reason: null,
  }, "6: с талантом — серия из четырёх синтетических кулаков (D-127 «м»)");
  assert.deepEqual(multiArmGrant(cripple()), { grant: null, reason: "NO_TALENT" }, "4: Калека без таланта — одна атака");
  assert.deepEqual(multiArmGrant(cripple({ twoWeaponMelee: true })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["K1", "K2"], attacks: 2, source: "multipleArms" },
    reason: null,
  }, "4: k = 2 ограничивает — две атаки, несмотря на Х = 4");
  assert.deepEqual(multiArmGrant(cripple({ twoWeaponMelee: true },
    { id: "L2", mode: "ranged", oneHanded: false, weaponClass: "wpn", traits: { balanced: false } })), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["K1", "K2"], attacks: 2, source: "multipleArms" },
    reason: null,
  }, "5: разжижатель в L2 (не melee/не одноручный) в серию не входит");
  assert.equal(multiArmAttacks(3), 2, "7: Х=3 — третья рука лишней атаки не даёт");
  assert.deepEqual(multiArmGrant(MUTANT), {
    grant: { kind: "twoWeapon", modes: ["melee"], items: ["N1", "N2", "N3"], attacks: 2, source: "multipleArms" },
    reason: null,
  }, "7: мутант «Третья рука» — 2 атаки, все три клинка в items");
});

/* ───────────── 3: бесплотные (D-138 «в»; кейсы 19, 21–23, 28) ───────────── */

test("SCN-T-010-3: допуск урона по бесплотным — лазган vs психосила, фазовое переключение", () => {
  const demon = { traits: { incorporeal: true } }; // «Бестелесное»/«Демоническое»
  // Лазган по демону: недопуск — урона, эффектов и крита нет (конвейер не вызывается)
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: demon, source: LAS }), REFUSE,
    "в: лазган по «Бестелесному» — INCORPOREAL_TARGET");
  // Тот же выстрел психосиловым оружием в руках псайкера — допуск → броня / урон / крит
  assert.deepEqual(harmAdmission({ attacker: { traits: { psyker: true } }, target: demon, source: { psychic: false, force: true } }), ADMIT,
    "в: психосиловое оружие в руках псайкера — допуск");
  const arm = resolveArmourHit({ zone: "body", raw: 10, tb: 3, pieces: [], hit: PEN0 });
  assert.equal(arm.dealt, 7, "в: без брони: 10 − 3 (БВ) = 7");
  const dmg = resolveHitDamage({ wounds: { max: 10, damage: 6, crit: 0 }, n: 7, attack: { kind: "melee", damageType: "energy", zone: "body" } });
  assert.equal(dmg.normal, 4, "в: normal = min(7, 10 − 6)");
  assert.equal(dmg.critAdded, 3, "в: переполнение → крит 3");
  assert.deepEqual(dmg.effect, { row: 3, tableId: "table-8-8" }, "в: тело, энергия — Таблица 8-8");
  assert.deepEqual(dmg.wounds, { max: 10, damage: 10, crit: 3 }, "в: раны записаны");
  // Границы (кейс 23)
  assert.deepEqual(harmAdmission({ attacker: { traits: {} }, target: demon, source: { psychic: false, force: true } }), REFUSE,
    "23: force без псайкера — не допускает");
  assert.deepEqual(harmAdmission({ attacker: { traits: {} }, target: demon, source: { psychic: true, force: false } }), ADMIT,
    "23: урон психосилы — допускает");
  assert.deepEqual(harmAdmission({ attacker: { traits: {} }, target: demon, source: LAS }), REFUSE,
    "23: освящённый болтер (метка sanctified не читается) — не допускает, освящённость допуска не даёт");
  // «Фазовое» существо (кейс 19): грант, ход, границы
  const grant = phaseShiftGrant(chimera({}, { phase: true }));
  assert.deepEqual(grant, { kind: "extraAction", id: "phaseShift", type: "half", subtypes: ["misc"], source: "phase" },
    "19: грант переключения фазы — частичное действие");
  ok(turn([{ id: "phaseShift", grant: "phase" }, { id: "standardAttack", mode: "melee" }], { grants: [grant] }),
    "19: переключение + стандартная атака — ok");
  assert.throws(() => turn([{ id: "phaseShift", grant: "phase" }, { id: "phaseShift", grant: "phase" }], { grants: [grant] }),
    RangeError, "19: второе переключение — повторная ссылка на грант");
  assert.equal(phaseShiftGrant(chimera()), null, "19: без «Фазового» — гранта нет");
  // Уязвимость до/после переключения (кейсы 22, 28; допущение 10: phased — на момент попадания)
  const phased = chimera({}, { phase: true }, true);
  assert.equal(isIncorporeal(phased), true, "22: в фазе — бесплотна");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: phased, source: LAS }), REFUSE,
    "22/28: в фазе лазган не допускается");
  const shifted = { ...phased, phased: false }; // владелец после phaseShift ставит phased: false
  assert.equal(isIncorporeal(shifted), false, "28: после переключения — материальна");
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: shifted, source: LAS }), ADMIT,
    "28: после переключения лазган допускается — обычный конвейер");
});

/* ───────────── 4: получатель после маршрутизации (Q-215 B1; кейс 30) ───────────── */

test("SCN-T-010-4: дубль по персонажу уходит товарищу — допуск по фактическому получателю", () => {
  const psyker = { traits: { psyker:true } }; // материальный псайкер — изначальная цель
  // Короткая очередь по контакту: бросок 22, цель 45
  const burst = burstHits({ mode: "semi", rof: 3, roll: 22, target: 45 });
  assert.equal(burst.success, true, "30: бросок 22 ≤ 45");
  assert.equal(burst.dos, 3, "30: dos 1 + ⌊23/10⌋ = 3");
  assert.equal(burst.hits, 2, "30: очередь — 2 попадания");
  const dbl = resolveDouble({
    roll: 22, target: 45, totalHits: burst.hits,
    comrades: [{ inContact: true, reachable: true, protected: false }],
    rng: () => 0.4,
  });
  assert.equal(dbl.isDouble, true, "30: дубль (обе цифры 2)");
  assert.equal(dbl.comradeHits, 1, "30: первое попадание — товарищу (брату)");
  assert.equal(dbl.comradeIndex, 0, "30: выбран брат по оружию");
  assert.equal(dbl.characterHits, 1, "30: второе попадание — изначальной цели");
  assert.deepEqual(dbl.targetZones, [zoneForNumber(reverseRoll(22))], "30: новая серия зон — по перевёрнутому броску");
  // Попадание 1 — фактический получатель брат («Бестелесное»): недопуск, состояние не меняется
  const brotherState = { wounds: { max: 10, damage: 0, crit: 0 }, alive: true };
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: BROTHER, source: LAS }), REFUSE,
    "Q-215 B1: допуск по фактическому получателю — брату урон не идёт");
  assert.deepEqual(brotherState, { wounds: { max: 10, damage: 0, crit: 0 }, alive: true },
    "недопуск: конвейер попадания брату не вызывается");
  // Попадание 2 — фактический получатель псайкер (материален): недопуск первого не отменяет второе
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: psyker, source: LAS }), ADMIT,
    "попадание по персонажу допускается независимо от попадания по брату");
  const arm = resolveArmourHit({ zone: "body", raw: 9, tb: 3, pieces: FLAK, hit: PEN4 });
  assert.equal(arm.dealt, 6, "30: флак AP 4, PEN 4: 9 − 3 (БВ) − 0 (броня пробита) = 6");
  const dmg = resolveHitDamage({ wounds: { max: 10, damage: 0, crit: 0 }, n: 6, attack: { kind: "ranged", damageType: "laser", zone: "body" } });
  assert.deepEqual(dmg.wounds, { max: 10, damage: 6, crit: 0 }, "30: раны записаны");
  assert.equal(dmg.effect, null, "30: без переполнения крита нет");
});

/* ───────────── 5: брат по оружию атакует (D-138 «г»; кейсы 20–24) ───────────── */

test("SCN-T-010-5: harmsMaterial ранит материальных; границы атакующего и освящённость", () => {
  // Призрачное оружие брата ранит материальную цель как обычно (кейс 20)
  assert.deepEqual(harmAdmission({ attacker: BROTHER, target: GUARD, source: LAS }), ADMIT,
    "г: брат с harmsMaterial → материальная цель: допуск");
  // Границы (кейсы 22, 24): без способности и в фазе — атакующий не допущен
  assert.deepEqual(harmAdmission({ attacker: { traits: { incorporeal: true } }, target: GUARD, source: LAS }),
    { admitted: false, reason: "INCORPOREAL_ATTACKER" }, "24: брат без harmsMaterial — INCORPOREAL_ATTACKER");
  const phasedChimera = chimera({}, { phase: true }, true);
  assert.deepEqual(harmAdmission({ attacker: phasedChimera, target: GUARD, source: LAS }),
    { admitted: false, reason: "INCORPOREAL_ATTACKER" }, "22: Кхимера в фазе против материальной цели — INCORPOREAL_ATTACKER");
  assert.deepEqual(harmAdmission({ attacker: { ...phasedChimera, phased: false }, target: GUARD, source: LAS }), ADMIT,
    "22: после переключения фазы атака обычного существа допускается");
  // Допуски по цели (кейс 21)
  assert.deepEqual(harmAdmission({ attacker: { traits: { daemonic: true } }, target: BROTHER, source: LAS }), ADMIT,
    "21: демон («Демоническое») когтями по брату — допуск");
  assert.deepEqual(harmAdmission({ attacker: phasedChimera, target: BROTHER, source: LAS }), ADMIT,
    "21: оба бесплотных — допуск");
  // Освящённость: harmAdmission метку не читает — освящённый болтер по брату не допускает (кейс 23);
  // метку attack.sanctified для приказа «Смерть врагам!» ставит владелец приказа (стык, см. отчёт)
  assert.deepEqual(harmAdmission({ attacker: SHOOTER, target: BROTHER, source: LAS }), REFUSE,
    "23/г: освящённость допуска не даёт");
});
