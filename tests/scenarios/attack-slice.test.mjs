/**
 * T-014 — сценарии первого среза Foundry целиком через экспорты `attack-slice.mjs`
 * (D-144, карточка OW-UI-ATTACK-SLICE, снимок `9e70135b`, кейсы 1–41+39а). Живые импорты:
 * `attackActions` → `checkAttack` → `resolveAttack` → (`switchSide`) → `evasionChoices` →
 * `resolveEvasion` → `resolveDamage` → `critText` → `canUndo`; выход каждого шага передаётся
 * в следующий по п. 2. Профили — книжные (заметки хранилища в отчёте T-014): гвардеец,
 * ополченец-предатель, лазган М36, тяжёлый стаббер, цепной меч, флак «на всё» и панцирный
 * нагрудник. Ожидания — вручную по карточкам модулей правил, не по коду; кости заданные
 * на границах (01/100, грань 10, ровно порог); `furyScope 'all'` и шаг `'pcAndNamed'`.
 * @rule OW-UI-ATTACK-SLICE
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  attackActions, checkAttack, resolveAttack, switchSide,
  evasionChoices, resolveEvasion, resolveDamage, critText, canUndo,
} from "../../system/module/automation/attack-slice.mjs";

/* ───────────── профили книги (заметки хранилища — отчёт T-014) ───────────── */

const FLAK_ALL = {
  ap: 4, zones: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"], type: "flak", layer: 0,
};
const CARAPACE_TORSO = { ap: 6, zones: ["body"], type: "carapace", layer: 0 };
const KNIFE = { id: "combat-knife", traits: {} };

/** Имперский гвардеец / Ополченец-предатель: Ч 35/35/35/35/35 (БС/БВ/БЛ 3), раны 10, Уклонение 1. */
const soldier = (over = {}) => ({
  id: "guardsman", isPC: false, named: false,
  ch: { ws: 35, bs: 35, s: 35, t: 35, ag: 35 },
  bonus: { ws: 3, s: 3, t: 3, ag: 3 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 0 },
  armour: [{ ...FLAK_ALL }],
  meleeWeapons: [{ ...KNIFE }],
  ...over,
});

/** Лазган М36: 100 м, 1/3/−, 1к10+3 Э, ББ 0, Маг 60 («Надёжное» в срез не входит). */
const LASGUN = {
  id: "lasp-gun", class: "basic", range: 100,
  rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" },
  pen: 0, clip: { value: 60, max: 60 }, jammed: false,
};
/** Тяжёлый стаббер: 100 м, −/−/8, 1к10+4 У, ББ 3, Маг 75. */
const STUBBER = {
  id: "heavy-stubber", class: "heavy", range: 100,
  rof: { single: false, semi: 0, full: 8 },
  damage: { n: 1, s: 10, flat: 4, type: "impact" },
  pen: 3, clip: { value: 75, max: 75 }, jammed: false,
};
/** Цепной меч: 1к10+2 Р, ББ 2 (Таблица 6-12). */
const CHAIN_SWORD = {
  id: "chain-sword", class: "melee", range: 0,
  rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 10, flat: 2, type: "rending" },
  pen: 2, clip: { value: 0, max: 0 }, jammed: false,
};

/** AttackInput по умолчанию (п. 2.1): `otherModifier` обязателен — `undefined !== 0` в п. 2.4. */
const attackInput = (action, over = {}) => ({
  action, aim: 0, braced: false, engagedWithTarget: false, engagedOther: false, otherModifier: 0, ...over,
});

const BOOK_8_8_R3 = "Попадание поджаривает мясо на груди и брюхе персонажа, нанося два уровня усталости и 1к5 единиц урона Выносливости.";
const BOOK_8_15_R5 = "Мышцы и кости, не выдержав силы удара, ломаются. Рука персонажа бесполезна до тех пор, пока он не получит медицинскую помощь.";
const BOOK_8_20_R5 = "Из глубоких ран персонажа хлещет столько крови, что становится трудно даже ходить вокруг. Все персонажи, пытающиеся прошагать по этим красным лужам, должны пройти средний (+0) тест Ловкости или быть сбитыми с ног. Сам пострадавший получает 1к10 единиц урона Выносливости и всё ещё страдает от кровотечения.";
const BOOK_8_20_R10 = "Происходит описанное выше, но кроме того все вокруг заливает кровища. До конца боя любой, кто будет пытаться передвигаться в пределах четырех метров от трупа, должен будет пройти средний (+0) тест Ловкости или быть сбитым с ног.";

/* ───────────── СЦ-1: дальняя одиночная → гнев, броня, БВ, раны, critText ───────────── */

test("SCN-T-014-1: дальняя одиночная — гнев по гранi 10, броня зоны и БВ, раны до/после, critText", () => {
  const attacker = soldier();
  const weapon = { ...LASGUN };
  const defender = soldier({ id: "cultist", wounds: { max: 10, damage: 4, crit: 0 } });
  const input = attackInput("standardAttack", { distance: 50 });

  // п. 2.2 — действия оружия
  assert.deepEqual(attackActions(weapon), ["standardAttack", "semiAuto"], "1: ROF 1/3/−");
  // п. 2.3 — проверка: обычная полоса 50 из 100, вовлечённости нет
  const chk = checkAttack({ attacker, weapon, defender, input });
  assert.equal(chk.ok, true, "1: checkAttack ok");
  assert.equal(chk.range.band, "normal", "1: 50 из 100 — обычная полоса");
  // п. 2.4 — разрешение
  const r = resolveAttack({ attacker, weapon, defender, input, roll: 14 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }], "1: +10 стандартной атаки");
  assert.deepEqual([r.target, r.capped], [45, false], "1: цель 35 + 10 = 45, без предела");
  assert.deepEqual([r.roll, r.success, r.dos, r.dof], [14, true, 4, 0], "1: дос = 1 + ⌊31/10⌋ = 4");
  assert.deepEqual([r.jammed, r.weaponJammed], [false, false], "1: 14 < 96 — осечки нет");
  assert.deepEqual(r.hitList, [{ hitId: "h1", zone: "body" }], "1: перестановка 14 → 41 → торс");
  assert.deepEqual([r.hits, r.ammoSpent, r.clipAfter], [1, 1, 59], "1: одно попадание, обойма 60 − 1");
  // п. 2.5 — права избегания: против стрельбы только уклонение [Ц6]
  const choices = evasionChoices(r, attacker.id, weapon.id, defender, false);
  assert.equal(choices.dodge.allowed, true, "1: уклонение доступно");
  assert.deepEqual(choices.parry, { allowed: false, reason: "RANGED" }, "1: парирования против стрельбы нет");
  // «без защиты» → п. 2.6 — урон; кости на границах: грань 10, critD10 5 (⌈5/2⌉ = 3)
  const dmg = resolveDamage({
    result: r, weapon, attacker, defender, hitIds: ["h1"],
    rolls: { h1: { dice: [10], critD10: 5 } }, furyScope: "all",
  });
  assert.deepEqual(dmg.woundsBefore, { max: 10, damage: 4, crit: 0 }, "1: раны до — остаток 6");
  const h = dmg.hits[0];
  assert.deepEqual([h.hitId, h.zone], ["h1", "body"], "1: попадание записано");
  assert.deepEqual(h.dice, [10], "1: кость 10 — грань гнева");
  assert.equal(h.replaceIndex, null, "1: замены нет (4 < 10)");
  assert.deepEqual([h.raw, h.pen, h.tb], [13, 0, 3], "1: raw 13, ББ 0, БВ 3");
  assert.equal(h.dealt, 6, "1: 13 − 3 − 4 (флак зоны)");
  assert.equal(h.fury, true, "1: гнев — грань 10, furyScope all");
  assert.equal(h.write, 6, "1: с пробитием пишется dealt");
  assert.deepEqual([h.normal, h.critAdded], [6, 0], "1: урон ровно закрывает остаток ран");
  assert.equal(h.critEffect, null, "1: переполнения нет");
  assert.deepEqual(h.furyEffect, { tableId: "table-8-8", row: 3 }, "1: critRoll = ⌈5/2⌉ = 3, энергетический, торс");
  assert.deepEqual(h.woundsAfter, { max: 10, damage: 10, crit: 0 }, "1: раны после");
  assert.deepEqual(dmg.woundsAfter, { max: 10, damage: 10, crit: 0 }, "1: итог по цели");
  // п. 2.7 — текст строки таблицы (книга, Таблица 8-8, строка 3)
  const ct = critText(h.furyEffect);
  assert.equal(ct.title, "Таблица 8-8 «Эффекты энергетического критического урона в торс»", "1: заголовок 8-8");
  assert.equal(ct.text, BOOK_8_8_R3, "1: строка «3» из книги");
});

/* ───────────── СЦ-1б: furyScope pcAndNamed с безымянным NPC ───────────── */

test("SCN-T-014-1б: furyScope 'pcAndNamed' — у безымянного NPC гнева нет", () => {
  const attacker = soldier(); // isPC false, named false — D-035, [Ц4]
  const weapon = { ...LASGUN };
  const defender = soldier({ id: "cultist", wounds: { max: 10, damage: 4, crit: 0 } });
  const input = attackInput("standardAttack", { distance: 50 });
  assert.deepEqual([attacker.isPC, attacker.named], [false, false], "1б: атакующий — обычный NPC");
  const r = resolveAttack({ attacker, weapon, defender, input, roll: 14 });
  const dmg = resolveDamage({
    result: r, weapon, attacker, defender, hitIds: ["h1"],
    rolls: { h1: { dice: [10], critD10: 5 } }, furyScope: "pcAndNamed",
  });
  const h = dmg.hits[0];
  assert.equal(h.dealt, 6, "1б: урон тот же");
  assert.equal(h.fury, false, "1б: гнев под pcAndNamed NPC без named не вызывается");
  assert.equal(h.write, 6, "1б: без гнева write = dealt (без +1)");
  assert.equal(h.furyEffect, null, "1б: строки гнева нет");
  assert.equal(h.critEffect, null, "1б: переполнения нет");
  assert.deepEqual(dmg.woundsAfter, { max: 10, damage: 10, crit: 0 }, "1б: раны после те же");
});

/* ───────────── СЦ-2: полуавтомат — зоны 8-2, уклонение ступенями, урон по оставшимся ───────────── */

test("SCN-T-014-2: полуавтомат — зоны Таблицы 8-2, уклонение по ступеням, урон только по оставшимся", () => {
  const attacker = soldier();
  const weapon = { ...LASGUN };
  const defender = soldier({ id: "cultist" });
  const input = attackInput("semiAuto", { distance: 50 });

  const r = resolveAttack({ attacker, weapon, defender, input, roll: 14, rng: () => 0.5 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: 0 }], "2: короткая очередь +0");
  assert.equal(r.target, 35, "2: цель 35");
  assert.deepEqual([r.success, r.dos, r.dof], [true, 3, null], "2: дос 3, у очереди нет ступеней провала");
  assert.equal(r.hits, 2, "2: 1 + ⌊(3 − 1)/2⌋ = 2 попадания (РО 3)");
  assert.deepEqual(r.hitList, [
    { hitId: "h1", zone: "body" }, { hitId: "h2", zone: "body" },
  ], "2: первое — торс (14 → 41), второе — Таблица 8-2, строка «Торс»");
  assert.deepEqual([r.ammoSpent, r.clipAfter], [3, 57], "2: списано РО короткой");
  const choices = evasionChoices(r, attacker.id, weapon.id, defender, false);
  assert.equal(choices.dodge.allowed, true, "2: уклонение доступно");
  assert.deepEqual(choices.parry, { allowed: false, reason: "RANGED" }, "2: парирования против стрельбы нет");
  // бросок ровно в цель (граница): 35 = 35 → успех, 1 ступень → снимается последнее попадание
  const ev = resolveEvasion({
    result: r, attackerId: attacker.id, weaponId: weapon.id, defender,
    engagedWithTarget: false, choice: { skill: "dodge" }, roll: 35,
  });
  assert.equal(ev.ok, true, "2: избегание разрешено");
  assert.deepEqual([ev.skill, ev.target, ev.roll], ["dodge", 35, 35], "2: цель = ag 35 + ранг 1 (+0)");
  assert.deepEqual(ev.modifiers, [{ source: "rank", value: 0 }], "2: только ранг умения");
  assert.deepEqual([ev.success, ev.dos, ev.dof], [true, 1, 0], "2: ровно в цель → 1 ступень [Ц7]");
  assert.deepEqual(ev.negatedIds, ["h2"], "2: ступень снимает последнее попадание (D-065)");
  assert.deepEqual(ev.remainingIds, ["h1"], "2: остаётся h1");
  // урон только по оставшимся
  const dmg = resolveDamage({
    result: r, weapon, attacker, defender, hitIds: ev.remainingIds,
    rolls: { h1: { dice: [8], critD10: 1 } }, furyScope: "all",
  });
  assert.equal(dmg.hits.length, 1, "2: урон по одному оставшемуся попаданию");
  const h = dmg.hits[0];
  assert.equal(h.hitId, "h1", "2: именно h1");
  assert.equal(h.replaceIndex, null, "2: замены нет (3 < 8)");
  assert.deepEqual([h.raw, h.dealt], [11, 4], "2: 11 − 3 − 4 (флак торса)");
  assert.equal(h.fury, false, "2: гнева нет (грань 8)");
  assert.equal(h.write, 4, "2: write = dealt");
  assert.deepEqual(dmg.woundsAfter, { max: 10, damage: 4, crit: 0 }, "2: раны после");
});

/* ───────────── СЦ-3: полный автомат — switchSide до защиты, зона после переключения в урон ───────────── */

test("SCN-T-014-3: полный автомат — switchSide до защиты, зоны после переключения уходят в урон", () => {
  const attacker = soldier();
  const weapon = { ...STUBBER };
  const defender = soldier({ id: "carapace-guardsman", armour: [{ ...CARAPACE_TORSO }] });
  const input = attackInput("fullAuto", { distance: 50, braced: true });

  assert.deepEqual(attackActions(weapon), ["fullAuto"], "3: стаббер −/−/8 — только длинная");
  const chk = checkAttack({ attacker, weapon, defender, input });
  assert.equal(chk.ok, true, "3: оружие установлено — REQUIREMENT нет (кейс 24)");
  // бросок 01 — граница: автоуспех при цели 25
  const r = resolveAttack({ attacker, weapon, defender, input, roll: 1, rng: () => 0.6 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: -10 }], "3: длинная очередь −10");
  assert.equal(r.target, 25, "3: 35 − 10 = 25");
  assert.deepEqual([r.success, r.dos, r.hits], [true, 3, 3], "3: 01 → автоуспех, дос 3 → 3 попадания");
  assert.deepEqual(r.hitList, [
    { hitId: "h1", zone: "head" }, { hitId: "h2", zone: "head" }, { hitId: "h3", zone: "rightArm" },
  ], "3: 01 → 10 → голова; 8-2: голова, рука (rng 0.6 → правая)");
  assert.deepEqual([r.ammoSpent, r.clipAfter], [8, 67], "3: списано РО 8 из 75");
  // п. 2.4а — переключение до защиты
  const swapped = switchSide(r, "h3");
  assert.deepEqual(swapped.hitList, [
    { hitId: "h1", zone: "head" }, { hitId: "h2", zone: "head" }, { hitId: "h3", zone: "leftArm" },
  ], "3: правая рука → левая, hitId те же");
  assert.deepEqual(r.hitList[2], { hitId: "h3", zone: "rightArm" }, "3: исходный результат не мутирован");
  assert.throws(() => switchSide(r, "h1"), RangeError, "3: первое попадание не переключается");
  assert.throws(() => switchSide(r, "h2"), RangeError, "3: голова — не рука и не нога");
  const choices = evasionChoices(swapped, attacker.id, weapon.id, defender, false);
  assert.equal(choices.dodge.allowed, true, "3: уклонение доступно");
  assert.deepEqual(choices.parry, { allowed: false, reason: "RANGED" }, "3: против очереди только уклонение");
  // граница 100 — провал избегания, попадания остаются все
  const ev = resolveEvasion({
    result: swapped, attackerId: attacker.id, weaponId: weapon.id, defender,
    engagedWithTarget: false, choice: { skill: "dodge" }, roll: 100,
  });
  assert.deepEqual([ev.success, ev.dos, ev.dof], [false, 0, 7], "3: бросок 100 при цели 35 — провал");
  assert.deepEqual(ev.negatedIds, [], "3: снято нет");
  assert.deepEqual(ev.remainingIds, ["h1", "h2", "h3"], "3: остаются все три");
  // урон по зонам после переключения
  const dmg = resolveDamage({
    result: swapped, weapon, attacker, defender, hitIds: ev.remainingIds,
    rolls: {
      h1: { dice: [4], critD10: 1 }, h2: { dice: [4], critD10: 1 }, h3: { dice: [4], critD10: 1 },
    }, furyScope: "all",
  });
  assert.equal(dmg.hits.length, 3, "3: урон по трём попаданиям");
  assert.deepEqual(dmg.hits.map((x) => x.zone), ["head", "head", "leftArm"],
    "3: h3 ушёл в урон левой рукой после переключения");
  assert.deepEqual(dmg.hits.map((x) => x.replaceIndex), [null, null, null], "3: замены нет (3 < 4)");
  assert.deepEqual(dmg.hits.map((x) => x.raw), [8, 8, 8], "3: 4 + 4, без БС");
  assert.deepEqual(dmg.hits.map((x) => x.dealt), [5, 5, 5], "3: 8 − 3, брони на голове/руке нет");
  assert.deepEqual([dmg.hits[0].normal, dmg.hits[0].critAdded], [5, 0], "3: h1 закрыл половину ран");
  assert.deepEqual([dmg.hits[1].normal, dmg.hits[1].critAdded], [5, 0], "3: h2 заполнил раны ровно");
  assert.deepEqual([dmg.hits[2].normal, dmg.hits[2].critAdded], [0, 5], "3: h3 целиком в критический урон");
  assert.deepEqual(dmg.hits[2].critEffect, { tableId: "table-8-15", row: 5 }, "3: ударный, рука");
  assert.equal(dmg.hits.every((x) => x.fury === false && x.furyEffect === null), true, "3: гнева нет (граней 10)");
  assert.deepEqual(dmg.woundsAfter, { max: 10, damage: 10, crit: 5 }, "3: раны после");
  const ct = critText(dmg.hits[2].critEffect);
  assert.equal(ct.title, "Таблица 8-15 «Эффекты ударного критического урона в руку»", "3: заголовок 8-15");
  assert.equal(ct.text, BOOK_8_15_R5, "3: строка «5» из книги");
});

/* ───────────── СЦ-4: ближний бой — провал парирования, крит ровно 10 → «10+» ───────────── */

test("SCN-T-014-4: ближний бой — парирование провалено, урон в критический (ровно 10 → «10+»), эффекты", () => {
  const attacker = soldier();
  const weapon = { ...CHAIN_SWORD };
  const defender = soldier({ id: "cultist", wounds: { max: 10, damage: 10, crit: 0 } });
  const input = attackInput("standardAttack", { engagedWithTarget: true });

  assert.deepEqual(attackActions(weapon), ["standardAttack"], "4: melee — только стандартная");
  const chk = checkAttack({ attacker, weapon, defender, input });
  assert.equal(chk.ok, true, "4: вовлечённость с целью есть");
  assert.equal(chk.range, null, "4: у melee полосы нет");
  const r = resolveAttack({ attacker, weapon, defender, input, roll: 14 });
  assert.deepEqual(r.modifiers, [{ source: "action", value: 10 }], "4: +10 стандартной");
  assert.equal(r.target, 45, "4: цель 45");
  assert.deepEqual([r.success, r.dos, r.hits], [true, 4, 1], "4: дос 4, одно попадание");
  assert.deepEqual(r.hitList, [{ hitId: "h1", zone: "body" }], "4: торс (14 → 41)");
  assert.deepEqual([r.ammoSpent, r.clipAfter, r.jammed], [null, null, false], "4: melee без боеприпасов");
  const choices = evasionChoices(r, attacker.id, weapon.id, defender, true);
  assert.equal(choices.dodge.allowed, true, "4: уклонение доступно");
  assert.deepEqual(choices.parry, { allowed: true, weapons: ["combat-knife"] }, "4: парирование ножом [Ц6]");
  // парирование провалено: цель 35 − 20 (ранг 0) = 15, бросок 60
  const ev = resolveEvasion({
    result: r, attackerId: attacker.id, weaponId: weapon.id, defender,
    engagedWithTarget: true, choice: { skill: "parry", weaponId: "combat-knife" }, roll: 60,
  });
  assert.equal(ev.ok, true, "4: избегание разрешено");
  assert.deepEqual([ev.weaponId, ev.target], ["combat-knife", 15], "4: цель = ws 35 + ранг 0 (−20)");
  assert.deepEqual([ev.success, ev.dos, ev.dof], [false, 0, 5], "4: провал на 5 ступеней");
  assert.deepEqual(ev.negatedIds, [], "4: снято нет");
  assert.deepEqual(ev.remainingIds, ["h1"], "4: попадание остаётся");
  // урон: кость 10 (грань гнева), critD10 10 → ⌈10/2⌉ = 5; раны на пределе — весь урон в крит
  const dmg = resolveDamage({
    result: r, weapon, attacker, defender, hitIds: ["h1"],
    rolls: { h1: { dice: [10], critD10: 10 } }, furyScope: "all",
  });
  const h = dmg.hits[0];
  assert.deepEqual([h.raw, h.pen, h.tb], [15, 2, 3], "4: 10 + 2 + БС 3; ББ 2; БВ 3");
  assert.equal(h.dealt, 10, "4: 15 − 3 − (4 − 2) — пробитие бронебойностью");
  assert.equal(h.fury, true, "4: гнев по гранi 10");
  assert.equal(h.write, 10, "4: с пробитием пишется dealt");
  assert.deepEqual(h.furyEffect, { tableId: "table-8-20", row: 5 }, "4: critRoll = ⌈10/2⌉ = 5, резаный, торс");
  assert.deepEqual([h.normal, h.critAdded], [0, 10], "4: обычного места нет — ровно 10 в крит");
  assert.deepEqual(h.critEffect, { tableId: "table-8-20", row: 10 }, "4: ровно порог 10 → строка «10+»");
  assert.deepEqual(h.woundsAfter, { max: 10, damage: 10, crit: 10 }, "4: раны после");
  assert.deepEqual(dmg.woundsAfter, { max: 10, damage: 10, crit: 10 }, "4: итог по цели");
  // п. 2.7 — обе строки: эффект переполнения и эффект гнева
  const eff = critText(h.critEffect);
  assert.equal(eff.title, "Таблица 8-20 «Эффекты резаного критического урона в торс»", "4: заголовок 8-20");
  assert.equal(eff.text, BOOK_8_20_R10, "4: строка «10+» из книги");
  const furyText = critText(h.furyEffect);
  assert.equal(furyText.title, "Таблица 8-20 «Эффекты резаного критического урона в торс»", "4: заголовок 8-20");
  assert.equal(furyText.text, BOOK_8_20_R5, "4: строка «5» из книги");
});

/* ───────────── СЦ-5: граница — бросок 100 (осечка) и провал без осечки; canUndo ───────────── */

test("SCN-T-014-5: границы — бросок 100 (осечка) и провал: попаданий 0, защиты и урона нет; canUndo", () => {
  const attacker = soldier();
  const weapon = { ...LASGUN };
  const defender = soldier({ id: "cultist" });
  const input = attackInput("standardAttack", { distance: 50 });

  // 5а — бросок 100: провал при любой цели + осечка одиночного (96–00)
  const a = resolveAttack({ attacker, weapon, defender, input, roll: 100 });
  assert.equal(a.ok, true, "5а: checkAttack прошёл — на входе оружие не заклинило");
  assert.equal(a.target, 45, "5а: цель 45");
  assert.deepEqual([a.success, a.dos, a.dof], [false, 0, 6], "5а: 100 — провал, дос = 1 + ⌊55/10⌋ = 6");
  assert.equal(a.hits, 0, "5а: попаданий нет");
  assert.deepEqual(a.hitList, [], "5а: выход без hitList — защиты и урона нет");
  assert.deepEqual([a.jammed, a.weaponJammed], [true, true], "5а: осечка 96–00 → forcedMiss");
  assert.deepEqual([a.ammoSpent, a.clipAfter], [1, 59], "5а: боезапас списан при любом исходе");
  // 5б — бросок 60: провал без осечки
  const b = resolveAttack({ attacker, weapon, defender, input, roll: 60 });
  assert.deepEqual([b.success, b.dos, b.dof], [false, 0, 2], "5б: провал, дос = 1 + ⌊15/10⌋ = 2");
  assert.equal(b.hits, 0, "5б: попаданий нет");
  assert.deepEqual(b.hitList, [], "5б: защиты и урона нет");
  assert.deepEqual([b.jammed, b.weaponJammed], [false, false], "5б: 60 < 96 — осечки нет");
  assert.deepEqual([b.ammoSpent, b.clipAfter], [1, 59], "5б: боезапас списан");
  // п. 2.8 — отмена записи
  const current = { max: 10, damage: 0, crit: 0 };
  assert.equal(canUndo({ current, after: { max: 10, damage: 0, crit: 0 } }), true, "5: раны совпадают");
  assert.equal(canUndo({ current, after: { max: 10, damage: 3, crit: 0 } }), false, "5: урон изменился");
  assert.equal(canUndo({ current, after: { max: 10, damage: 0, crit: 1 } }), false, "5: крит изменился");
  assert.equal(canUndo({ current, after: { max: 12, damage: 0, crit: 0 } }), false, "5: максимум изменился");
});
