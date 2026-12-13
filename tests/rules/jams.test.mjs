/**
 * Тест-кейсы карточки OW-COMBAT-JAMS (осечки, перегрев, неразорвавшиеся снаряды, отказ питания, снятие осечки).
 * Ожидания — из таблицы «Тест-кейсы» карточки, выборочная проверка (ревью 5/6): проверяются только
 * перечисленные поля; полные строки — №1, №55, №55b. Фикстуры — по соглашению карточки:
 * не указанные флаги — false, качество common, grants пусты; ctx.shooterId = 'S'; у оружия с explosive
 * ammoProfile — полный профиль из «Профилей» карточки; у оружия из строки `jammed` — jam-осечка атаки.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  effectiveJamTraits, resolveJam, overheatEffect, clearJam, applyJam, detonationRaw, canAttackWith,
} from "../../system/module/data/jams.mjs";
import { burstHits } from "../../system/module/data/burst-hits.mjs";

/* ───────────── фикстуры ───────────── */

// Профили снарядов (ревью 5) — дословно из «Профилей» карточки.
const P = {
  frag: { id: "fragGrenade", damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" }, pen: 0, blast: 3, traits: ["Взрыв (3)", "Огриноустойчивое"] },
  krak: { id: "krakGrenade", damage: { dice: { count: 2, sides: 10 }, flat: 4, type: "explosive" }, pen: 6, blast: null, traits: ["Оглушающее (0)"] },
  photon: { id: "photonGrenade", damage: null, pen: 0, blast: 10, traits: ["Взрыв (10)"] },
  smoke: { id: "smokeGrenade", damage: null, pen: 0, blast: null, traits: ["Дымовое (6)"] },
  ironRot: { id: "ironRotGrenade", damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "energy" }, pen: 5, blast: 2, traits: ["Взрыв (2)", "Коррозийное"] },
};

const plasmaDamage = { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" };
const plasmaMaxDamage = { dice: { count: 2, sides: 10 }, flat: 7, type: "energy" };

const autogun = { id: "автоган" };
const m36 = { id: "лазган М36", reliable: true };
const m36High = { id: "лазган М36 высокой мощности", unreliable: true }; // профиль режима: «Надёжное» снято, «Ненадёжное» получено [Ц37]
const heshBurst = { id: "Хеш М38 Mk II", unreliable: true }; // профиль короткой очереди
const heshSingle = { id: "Хеш М38 Mk II" }; // одиночный профиль
const yoba = { id: "йоба-пушка", unreliable: true, overheats: true };
const plasma = { id: "плазмомёт", overheats: true, damage: plasmaDamage };
const flamer = { id: "огнемёт" };
const intFlamer = { id: "интегрированный огнемёт", integrated: "connected" };
const lasStaANK = { id: "лазбластер Станков", integrated: "connected" };
const intPlasma = { id: "интегрированный плазмомёт", integrated: "connected", overheats: true, damage: plasmaDamage };
const fragThrown = { id: "фраг-граната", explosive: "grenade", ammoProfile: P.frag };
const krakThrown = { id: "крак-граната", explosive: "grenade", ammoProfile: P.krak };
const photonThrown = { id: "фотонная граната", explosive: "grenade", ammoProfile: P.photon };
const smokeThrown = { id: "дымовая граната", explosive: "grenade", ammoProfile: P.smoke };
const ironThrown = { id: "граната «Железоточец»", explosive: "grenade", ammoProfile: P.ironRot, acid: true };
const launcherFrag = { id: "гранатомёт", explosive: "launcher", ammoProfile: P.frag };
const launcherKrak = { id: "гранатомёт", explosive: "launcher", ammoProfile: P.krak };
const launcherIron = { id: "гранатомёт", explosive: "launcher", ammoProfile: P.ironRot, acid: true };
const chainSword = { id: "цепной меч", powered: "chain" };
const powerSword = { id: "силовой меч", powered: "power", fallbackProfile: { id: "меч" } };
const shockWeapon = { id: "шоковое оружие" };
const torch = { id: "факел", overheats: true, damage: { dice: { count: 1, sides: 10 }, flat: 0, type: "energy" } };

// testSuccess выводится из roll ≤ N по D-014 (01 — успех, 100 — провал).
const ok = (target, roll) => (roll === 100 ? false : roll === 1 ? true : roll <= target);
// rng → грань n на к10 (1 + floor(rng·10) = n); для стороны руки: < 0.5 — левая, иначе правая.
const face = (n) => (n - 1) / 10 + 0.05;
const seq = (...values) => {
  const a = [...values];
  return () => {
    if (a.length === 0) throw new Error("rng: последовательность исчерпана");
    return a.shift();
  };
};
// ctx по умолчанию: shooterId 'S', grants пусты, traitChanges пусты, питание выкл.
const ctx = (over = {}) => ({ shooterId: "S", grants: {}, traitChanges: [], settings: { poweredMeleeFailure: false }, ...over });
const R = (over) => resolveJam(ctx(over));
// выборочная проверка: сравнить только перечисленные поля выхода
const chk = (obj, expected, label = "") => {
  for (const [k, v] of Object.entries(expected)) assert.deepEqual(obj[k], v, `${label} ${k}`);
};
const jamAttack = (id) => ({ weaponId: id, source: "attack", ammoLossOnClear: "all" });
const piece = (ap, zones) => ({ ap, zones, type: "other", quality: "common", layer: 0 });
const bags = (zones) => ({ main: { ap: 8, wear: 0, zones }, gunShield: null });

/* ───────────── пороги осечки: single / burst / reliable ───────────── */

test("OW-COMBAT-JAMS #1: обычная осечка атаки автогана (полное ожидание) [Ц1], D-014", () => {
  const r = R({ kind: "single", roll: 96, testSuccess: ok(120, 96), weapon: autogun });
  assert.deepEqual(r, {
    jammed: true,
    jam: jamAttack("автоган"),
    forcedMiss: true,
    noDamage: false,
    overheat: false,
    fatigue: 0,
    ammoLostNow: null,
    dud: null,
    detonation: null,
    itemLost: false,
    destroyed: false,
    seized: false,
    poweredFailure: false,
    holyOilShotsLeft: null,
    events: [{ type: "jam", weaponId: "автоган", source: "attack" }],
  });
});

test("OW-COMBAT-JAMS #2–5: пороги 96 / 94 / «Надёжное» — только 00 [Ц1][Ц3][Ц4], D-034", () => {
  chk(R({ kind: "single", roll: 95, testSuccess: ok(120, 95), weapon: autogun }), { jammed: false, forcedMiss: false }, "2: без осечки, тест успешен");
  chk(R({ kind: "burst", roll: 94, testSuccess: ok(120, 94), weapon: autogun }), { jammed: true, forcedMiss: true }, "3: очередь 94–00");
  chk(R({ kind: "single", roll: 99, testSuccess: ok(50, 99), weapon: m36 }), { jammed: false, forcedMiss: false }, "4: «Надёжное» на 99 — без осечки, тест провален");
  chk(R({ kind: "burst", roll: 100, testSuccess: ok(120, 100), weapon: m36 }), { jammed: true, forcedMiss: true }, "5: «Надёжное» — только 100");
});

/* ───────────── «А ну работай!», «Ненадёжное», перегрев йоба-пушки ───────────── */

test("OW-COMBAT-JAMS #6, 6a, 6b: йоба-пушка — «Ненадёжное» 91+, «А ну работай!» до качества (D-064) [Ц5][Ц9][Ц36][Ц6]", () => {
  chk(R({ kind: "single", roll: 91, testSuccess: ok(40, 91), weapon: yoba }), { jammed: true, forcedMiss: true, overheat: true }, "6: человек");
  chk(R({ kind: "single", roll: 91, testSuccess: ok(40, 91), weapon: yoba, grants: { makeItWork: true } }),
    { jammed: false, forcedMiss: false, overheat: true }, "6a: орк — порог 96, тест провален");
  const poorOrk = { ...yoba, quality: "poor" };
  chk(R({ kind: "single", roll: 50, testSuccess: ok(40, 50), weapon: poorOrk, grants: { makeItWork: true } }),
    { jammed: false, forcedMiss: false, overheat: false }, "6b (50): jamOnMiss нет — шаг 0а снял профиль, шаг 1 дал качество");
  chk(R({ kind: "single", roll: 92, testSuccess: ok(40, 92), weapon: poorOrk, grants: { makeItWork: true } }),
    { jammed: true, forcedMiss: true, overheat: true }, "6b (92)");
});

/* ───────────── плазмомёт: перегрев и сужение условий талантом ───────────── */

test("OW-COMBAT-JAMS #7–8: перегрев не зависит от осечки (D-058) [Ц9][Ц1]", () => {
  chk(R({ kind: "single", roll: 92, testSuccess: ok(100, 92), weapon: plasma }),
    { jammed: false, forcedMiss: false, overheat: true }, "7: 91–95 без осечки — попадание и перегрев");
  chk(R({ kind: "single", roll: 97, testSuccess: ok(100, 97), weapon: plasma }),
    { jammed: true, forcedMiss: true, overheat: true }, "8: осечка и перегрев");
});

test("OW-COMBAT-JAMS #9–14: «Знаток плазменного» и «Посвящённый техник» сужают перегрев [Ц18][Ц19]", () => {
  chk(R({ kind: "single", roll: 93, testSuccess: ok(100, 93), weapon: plasma, grants: { plasmaExpertise: true } }),
    { jammed: false, forcedMiss: false, overheat: false }, "9: 93 < 96 — без перегрева");
  chk(R({ kind: "single", roll: 96, testSuccess: ok(100, 96), weapon: plasma, grants: { plasmaExpertise: true } }),
    { jammed: true, forcedMiss: true, overheat: true }, "10: 96 или осечка");
  chk(R({ kind: "single", roll: 92, testSuccess: ok(100, 92), weapon: { ...plasma, quality: "poor" }, grants: { plasmaExpertise: true } }),
    { jammed: true, forcedMiss: true, overheat: true }, "11: низкое качество → «Ненадёжное» 91+, перегрев при осечке");
  chk(R({ kind: "single", roll: 97, testSuccess: ok(100, 97), weapon: plasma, grants: { initiatedMaintenance: true } }),
    { jammed: false, forcedMiss: false, overheat: true }, "12: техник — пороги 100 и перегрев 96–100");
  chk(R({ kind: "single", roll: 93, testSuccess: ok(100, 93), weapon: plasma, grants: { initiatedMaintenance: true } }),
    { jammed: false, forcedMiss: false, overheat: false }, "13: без осечки и перегрева");
  chk(R({ kind: "single", roll: 95, testSuccess: ok(50, 95), weapon: plasma, grants: { plasmaExpertise: true, initiatedMaintenance: true } }),
    { jammed: false, forcedMiss: false, overheat: false }, "14: условия пересекаются — 95 < 96");
});

/* ───────────── качество (шаги 1–3) ───────────── */

test("OW-COMBAT-JAMS #15–19: низкое и хорошее качество [Ц6][Ц7][Ц5], D-060, D-061", () => {
  chk(R({ kind: "single", roll: 92, testSuccess: ok(120, 92), weapon: { ...autogun, quality: "poor" } }),
    { jammed: true, forcedMiss: true }, "15: стал «Ненадёжным»");
  chk(R({ kind: "single", roll: 50, testSuccess: ok(40, 50), weapon: { ...yoba, quality: "poor" } }),
    { jammed: true, forcedMiss: true, overheat: false }, "16: промах при «Ненадёжном» низкого качества (jamOnMiss)");
  chk(R({ kind: "single", roll: 93, testSuccess: ok(120, 93), weapon: { ...m36, quality: "poor" } }),
    { jammed: true, forcedMiss: true }, "17: «Надёжное» потеряно, «Ненадёжное» получено");
  chk(R({ kind: "single", roll: 98, testSuccess: ok(50, 98), weapon: { ...autogun, quality: "good" } }),
    { jammed: false, forcedMiss: false }, "18: «Надёжное», порог 100, тест провален");
  chk(R({ kind: "single", roll: 92, testSuccess: ok(40, 92), weapon: { ...yoba, quality: "good" } }),
    { jammed: false, forcedMiss: false, overheat: true }, "19: «Ненадёжное» снято; перегрев остался");
});

test("OW-COMBAT-JAMS #18a–18e: профиль режима до качества (D-067), батарея из огня после качества [Ц35][Ц34][Ц37]", () => {
  const battery = [{ op: "degrade", source: "fireChargedBattery" }];
  chk(R({ kind: "single", roll: 99, testSuccess: ok(120, 99), weapon: { ...m36, quality: "good" }, traitChanges: battery }),
    { jammed: true, forcedMiss: true }, "18a: шаг 4 снял «Надёжное», качество не возвращает");
  chk(R({ kind: "single", roll: 92, testSuccess: ok(120, 92), weapon: m36, traitChanges: battery }),
    { jammed: false, forcedMiss: false }, "18b (92): было «Надёжным» — «Ненадёжное» не добавлено, порог 96");
  chk(R({ kind: "single", roll: 96, testSuccess: ok(120, 96), weapon: m36, traitChanges: battery }),
    { jammed: true, forcedMiss: true }, "18b (96)");
  chk(R({ kind: "single", roll: 91, testSuccess: ok(120, 91), weapon: m36High, traitChanges: battery }),
    { jammed: true, forcedMiss: true }, "18b (М36 ВМ, 91): не «Надёжное» → «Ненадёжное», порог 91");
  chk(R({ kind: "single", roll: 92, testSuccess: ok(120, 92), weapon: { ...m36High, quality: "good" } }),
    { jammed: false, forcedMiss: false }, "18c (good): шаг 2 снял «Ненадёжное» режима, порог 96");
  chk(R({ kind: "single", roll: 92, testSuccess: ok(120, 92), weapon: m36High }),
    { jammed: true, forcedMiss: true }, "18c (common)");
  chk(R({ kind: "burst", roll: 92, testSuccess: ok(120, 92), weapon: heshBurst }),
    { jammed: true, forcedMiss: true }, "18d: «Ненадёжное» коротких очередей — порог 91 вместо 94");
  chk(R({ kind: "burst", roll: 92, testSuccess: ok(120, 92), weapon: { ...heshBurst, quality: "good" } }),
    { jammed: false, forcedMiss: false }, "18e (92): порог очереди 94");
  chk(R({ kind: "burst", roll: 95, testSuccess: ok(120, 95), weapon: { ...heshBurst, quality: "good" } }),
    { jammed: true, forcedMiss: true }, "18e (95)");
  chk(R({ kind: "single", roll: 99, testSuccess: ok(120, 99), weapon: { ...heshSingle, quality: "good" } }),
    { jammed: false, forcedMiss: false }, "18e (single, 99): хорошее качество дало «Надёжное», порог 100");
});

/* ───────────── высшее качество: защита от осечки ───────────── */

test("OW-COMBAT-JAMS #20–21: высшее качество — обычный промах вместо осечки (D-059) [Ц8]", () => {
  chk(R({ kind: "single", roll: 97, testSuccess: ok(100, 97), weapon: { ...plasma, quality: "best" } }),
    { forcedMiss: true, jammed: false, overheat: false }, "20: 97 — обычный промах, без перегрева");
  chk(R({ kind: "single", roll: 93, testSuccess: ok(100, 93), weapon: { ...plasma, quality: "best" } }),
    { jammed: false, forcedMiss: false, overheat: false }, "21: попадание");
});

/* ───────────── «Злосчастие»: осечка при каждом промахе ───────────── */

test("OW-COMBAT-JAMS #22–24: jamOnMiss — только при провале теста (D-060) [Ц15][Ц19]", () => {
  chk(R({ kind: "single", roll: 60, testSuccess: ok(50, 60), weapon: autogun, grants: { jamOnMiss: true } }),
    { jammed: true, forcedMiss: true }, "22: промах даёт осечку");
  chk(R({ kind: "single", roll: 60, testSuccess: ok(50, 60), weapon: autogun, grants: { jamOnMiss: true, initiatedMaintenance: true } }),
    { jammed: true, forcedMiss: true }, "23: техник промах не отменяет");
  chk(R({ kind: "burst", roll: 45, testSuccess: ok(50, 45), weapon: autogun, grants: { jamOnMiss: true } }),
    { jammed: false, forcedMiss: false }, "24: успешная очередь с 1 попаданием из 3 — не промах");
});

/* ───────────── «Распыляющее» и чёрный прометий ───────────── */

test("OW-COMBAT-JAMS #25–30: осечка «Распыляющего» — «живая» 9 (D-060, D-035) [Ц11][Ц4][Ц6][Ц7][Ц19][Ц8]", () => {
  chk(R({ kind: "spray", weapon: flamer, sprayDice: [9] }),
    { jammed: true, noDamage: true, forcedMiss: false }, "25: 9 — осечка, урона нет; forcedMiss не ставится");
  const spray = { kind: "spray", weapon: intFlamer, sprayDice: [9] };
  const r25a = R(spray);
  chk(r25a, { noDamage: true, fatigue: 1, jammed: false }, "25a: подключённое интегрированное — усталость вместо осечки");
  assert.deepEqual(r25a.events, [{ type: "jam", weaponId: "интегрированный огнемёт", source: "attack" }], "25a: событие jam");
  chk(R({ kind: "spray", weapon: flamer, sprayDice: [10] }), { jammed: false, noDamage: false }, "26: не 9");
  chk(R({ kind: "spray", weapon: { ...flamer, quality: "good" }, sprayDice: [9] }), { jammed: false }, "27: «Надёжное» распыляющее не осечётся");
  chk(R({ kind: "spray", weapon: { ...flamer, quality: "poor" }, sprayDice: [5] }), { jammed: false }, "28: «Ненадёжное» не действует");
  chk(R({ kind: "spray", weapon: flamer, sprayDice: [9], grants: { initiatedMaintenance: true } }),
    { jammed: true, noDamage: true }, "29: техник не отменяет «живую» 9");
  chk(R({ kind: "spray", weapon: { ...flamer, quality: "best" }, sprayDice: [9] }),
    { jammed: false, noDamage: false, forcedMiss: false }, "30: высшее качество — урон наносится");
});

test("OW-COMBAT-JAMS #30a–30d: чёрный прометий — осечка на 8 и 9 даже у «Надёжного» (D-070) [Ц38]", () => {
  const prom = { ...flamer, sprayJamFaces: [8, 9] };
  chk(R({ kind: "spray", weapon: prom, sprayDice: [8] }), { jammed: true, noDamage: true }, "30a (8)");
  chk(R({ kind: "spray", weapon: prom, sprayDice: [9] }), { jammed: true, noDamage: true }, "30a (9)");
  chk(R({ kind: "spray", weapon: prom, sprayDice: [7] }), { jammed: false, noDamage: false }, "30a (7)");
  chk(R({ kind: "spray", weapon: { ...flamer, quality: "good", sprayJamFaces: [8, 9] }, sprayDice: [8] }),
    { jammed: true, noDamage: true }, "30b (8): топливо сильнее «Надёжного»");
  chk(R({ kind: "spray", weapon: { ...flamer, quality: "good" }, sprayDice: [9] }),
    { jammed: false, noDamage: false }, "30b (обычное топливо, 9): D-035");
  chk(R({ kind: "spray", weapon: { ...flamer, quality: "best", sprayJamFaces: [8, 9] }, sprayDice: [8] }),
    { jammed: false, noDamage: false }, "30c (best): защита высшего качества действует");
  chk(R({ kind: "spray", weapon: { ...flamer, sprayJamFaces: [8, 9] }, sprayDice: [9], grants: { holyOilShotsLeft: 6 } }),
    { jammed: false, noDamage: false, holyOilShotsLeft: 5 }, "30c (масло): 6 − 1 = 5");
  assert.throws(() => R({ kind: "single", roll: 50, testSuccess: true, weapon: { ...autogun, sprayJamFaces: [8, 9] } }), RangeError, "30d: прометий у single");
  assert.throws(() => R({ kind: "spray", weapon: { ...flamer, sprayJamFaces: [9] }, sprayDice: [9] }), RangeError, "30d: sprayJamFaces ≠ [8, 9]");
});

/* ───────────── неразорвавшиеся снаряды (к10, D-058) ───────────── */

test("OW-COMBAT-JAMS #31, 31a, 32: брошенная фраг-граната [Ц12], D-058", () => {
  const input = (roll) => ({ kind: "single", roll, testSuccess: ok(60, roll), weapon: fragThrown });
  chk(R({ ...input(97), rng: seq(face(4)) }),
    { dud: "dud", detonation: null, itemLost: true, jammed: false, forcedMiss: true }, "31: к10 = 4");
  chk(R({ ...input(96), rng: seq(face(9)) }),
    { forcedMiss: true, dud: "dud", detonation: null, itemLost: true, jammed: false }, "31a (к10 = 9)");
  chk(R({ ...input(96), rng: seq(face(10)) }),
    {
      forcedMiss: true,
      dud: "detonate",
      detonation: { centre: "shooter", shooterId: "S", ammo: P.frag, halve: false },
      itemLost: true,
      jammed: false,
    }, "31a (к10 = 10)");
  chk(R({ ...input(97), rng: seq(face(10)) }),
    { dud: "detonate", detonation: { centre: "shooter", shooterId: "S", ammo: P.frag, halve: false }, jammed: false, itemLost: true, forcedMiss: true },
    "32: взрыв по полному профилю, центр — бросавший");
});

test("OW-COMBAT-JAMS #33–34: «Железоточец» рукой — детонация на 7–10 (D-064) [Ц13]", () => {
  const input = (roll) => ({ kind: "single", roll, testSuccess: ok(60, roll), weapon: ironThrown });
  chk(R({ ...input(98), rng: seq(face(7)) }),
    { dud: "detonate", detonation: { centre: "shooter", shooterId: "S", ammo: P.ironRot, halve: false }, jammed: false, itemLost: true, forcedMiss: true },
    "33: к10 = 7 — детонация");
  chk(R({ ...input(98), rng: seq(face(6)) }),
    { dud: "dud", detonation: null, jammed: false, itemLost: true, forcedMiss: true }, "34: к10 = 6 — не взорвалась");
});

test("OW-COMBAT-JAMS #32a, 32b: крак-граната без «Взрыва» и профили без урона (D-070) [Ц12]", () => {
  const r = R({ kind: "single", roll: 97, testSuccess: ok(60, 97), weapon: krakThrown, rng: seq(face(10)) });
  chk(r, { dud: "detonate", detonation: { centre: "shooter", shooterId: "S", ammo: P.krak, halve: false }, itemLost: true, jammed: false, forcedMiss: true },
    "32a: радиуса нет — одно попадание по бросавшему");
  assert.equal(detonationRaw(r.detonation, 15), 15, "32a: detonationRaw без половины");
  for (const weapon of [photonThrown, smokeThrown]) {
    const rr = R({ kind: "single", roll: 97, testSuccess: ok(60, 97), weapon, rng: seq(face(10)) });
    chk(rr, { forcedMiss: true, itemLost: true, jammed: false, dud: "detonate", detonation: { centre: "shooter", shooterId: "S", ammo: weapon.ammoProfile, halve: false } },
      `32b (${weapon.id}): урона в профиле нет`);
    assert.throws(() => detonationRaw(rr.detonation, 15), RangeError, `32b (${weapon.id}): detonationRaw при damage: null`);
  }
});

test("OW-COMBAT-JAMS #32c–32d, 34a: гранатомёт — детонация в стволе вполсилы [Ц12][Ц14], D-059", () => {
  const r32c = R({ kind: "single", roll: 99, testSuccess: ok(60, 99), weapon: launcherKrak, rng: seq(face(10)) });
  chk(r32c, { forcedMiss: true, dud: "barrel", detonation: { centre: "shooter", shooterId: "S", ammo: P.krak, halve: true }, destroyed: true, jammed: false },
    "32c");
  assert.equal(detonationRaw(r32c.detonation, 15), 8, "32c: ceil(15/2) = 8");
  const r32d = R({ kind: "single", roll: 99, testSuccess: ok(60, 99), weapon: launcherKrak, rng: seq(face(10)) });
  assert.equal(detonationRaw(r32d.detonation, 14), 7, "32d: ceil(14/2) = 7");
  const r34a = R({ kind: "single", roll: 98, testSuccess: ok(60, 98), weapon: launcherIron, rng: seq(face(7)) });
  chk(r34a, { dud: "barrel", detonation: { centre: "shooter", shooterId: "S", ammo: P.ironRot, halve: true }, destroyed: true, jammed: false, jam: null, forcedMiss: true },
    "34a: «Железоточец» в гранатомёте — порог 7 (D-064)");
  assert.equal(detonationRaw(r34a.detonation, 11), 6, "34a: ceil(11/2) = 6, радиус 2, центр — S");
});

test("OW-COMBAT-JAMS #34b–36: неразорвавшийся снаряд гранатомёта заклинивает [Ц13][Ц12], D-060", () => {
  chk(R({ kind: "single", roll: 98, testSuccess: ok(60, 98), weapon: launcherIron, rng: seq(face(6)) }),
    { forcedMiss: true, dud: "dud", detonation: null, jammed: true, jam: jamAttack("гранатомёт") }, "34b: к10 = 6");
  chk(R({ kind: "single", roll: 99, testSuccess: ok(60, 99), weapon: launcherFrag, rng: seq(face(3)) }),
    { forcedMiss: true, dud: "dud", detonation: null, jammed: true, jam: jamAttack("гранатомёт") }, "35: к10 = 3");
  const r36 = R({ kind: "single", roll: 99, testSuccess: ok(60, 99), weapon: launcherFrag, rng: seq(face(10)) });
  chk(r36, {
    forcedMiss: true,
    dud: "barrel",
    detonation: { centre: "shooter", shooterId: "S", ammo: P.frag, halve: true },
    destroyed: true,
    jammed: false,
    jam: null,
  }, "36: взрыв в стволе — оружие уничтожено, снимать осечку не с чего");
  assert.equal(detonationRaw(r36.detonation, 13), 7, "36: ceil(13/2) = 7, «Взрыв (3)», центр — стрелок");
});

/* ───────────── интегрированное оружие ───────────── */

test("OW-COMBAT-JAMS #37–38b: осечка интегрированного (D-059) [Ц24][Ц25]", () => {
  chk(R({ kind: "single", roll: 97, testSuccess: ok(120, 97), weapon: lasStaANK }),
    { forcedMiss: true, fatigue: 1, jammed: false, ammoLostNow: null }, "37: подключённое — усталость, боезапас не теряется");
  chk(R({ kind: "single", roll: 97, testSuccess: ok(120, 97), weapon: { ...lasStaANK, integrated: "disconnected" } }),
    { jammed: true, forcedMiss: true, ammoLostNow: "all" }, "38: отключённое теряет весь боезапас сразу");
  const a = applyJam(lasStaANK, { source: "феномен 69–71", protection: { neverJam: false, holyOilShotsLeft: 0 } });
  chk(a, { jammed: false, fatigue: 1 }, "38a: внешняя осечка подключённого");
  assert.deepEqual(a.events, [{ type: "jam", weaponId: "лазбластер Станков", source: "феномен 69–71" }], "38a: событие jam");
  const b = applyJam({ ...lasStaANK, integrated: "disconnected" }, { source: "феномен 69–71", protection: { neverJam: false, holyOilShotsLeft: 0 } });
  chk(b, { jammed: true, ammoLostNow: "all" }, "38b");
  assert.deepEqual(b.events, [{ type: "jam", weaponId: "лазбластер Станков", source: "феномен 69–71" }], "38b: событие jam");
});

/* ───────────── «Чувствительное» ───────────── */

test("OW-COMBAT-JAMS #39–40: «Чувствительное» — к10 на заклинивание механизмов [Ц23]", () => {
  const sensitive = { ...autogun, sensitive: true };
  const r39 = R({ kind: "single", roll: 96, testSuccess: ok(120, 96), weapon: sensitive, rng: seq(face(1)) });
  chk(r39, { jammed: true, seized: true }, "39: к10 = 1 — механизмы заклинило");
  const c39 = clearJam({ method: "standard", weapon: { id: "автоган", jammed: true, jam: r39.jam, seized: true, loaded: 12 }, grants: {}, turnState: {}, testSuccess: true });
  assert.deepEqual(c39, { ok: false, code: "SEIZED" }, "39: снятие осечки недоступно в бою");
  chk(R({ kind: "single", roll: 96, testSuccess: ok(120, 96), weapon: sensitive, rng: seq(face(2)) }),
    { jammed: true, seized: false }, "40: к10 = 2");
});

/* ───────────── священное масло ───────────── */

test("OW-COMBAT-JAMS #41–43: масло защищает и списывается по патронам (D-059) [Ц22]", () => {
  chk(R({ kind: "single", roll: 98, testSuccess: ok(120, 98), weapon: autogun, grants: { holyOilShotsLeft: 30 }, ammoSpent: 1 }),
    { forcedMiss: true, jammed: false, holyOilShotsLeft: 29 }, "41: обычный промах вместо осечки");
  chk(R({ kind: "burst", roll: 95, testSuccess: ok(120, 95), weapon: autogun, grants: { holyOilShotsLeft: 3 }, ammoSpent: 10 }),
    { jammed: false, forcedMiss: true, holyOilShotsLeft: 0 }, "42: длинная очередь списывает весь остаток");
  chk(R({ kind: "single", roll: 97, testSuccess: ok(120, 97), weapon: autogun, grants: { holyOilShotsLeft: 0 } }),
    { jammed: true, forcedMiss: true }, "43: масла нет — обычная осечка");
});

/* ───────────── снятие осечки ───────────── */

test("OW-COMBAT-JAMS #44, 44a, 54a: успех — боезапас теряется при снятии [Ц1], D-060", () => {
  const c44 = clearJam({
    method: "standard",
    weapon: { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 },
    grants: {},
    turnState: {},
    testSuccess: true,
  });
  chk(c44, { ok: true, jammed: false, jam: null, loaded: 0, needsReload: true, action: { type: "full", subtypes: ["misc"] } }, "44: полное действие");
  // 44a: внешняя осечка «Сторожевого» с ammoLossOnClear: none — боезапас остаётся
  const sentry = applyJam({ id: "Тарантул" }, { source: "sentry", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 0 } });
  const c44a = clearJam({
    method: "standard",
    weapon: { id: "Тарантул", jammed: true, jam: sentry.jam, seized: false, loaded: 40 },
    grants: {},
    turnState: {},
    testSuccess: true,
  });
  chk(c44a, { jammed: false, loaded: 40, needsReload: false }, "44a: для сравнения — автоган (all) из №44 теряет всё");
  // 54a: осечка атаки → снятие стандартным способом
  const r54a = R({ kind: "single", roll: 96, testSuccess: ok(120, 96), weapon: autogun });
  chk(r54a, { jam: jamAttack("автоган") }, "54a: осечка атаки сохранена");
  const c54a = clearJam({ method: "standard", weapon: { id: "автоган", jammed: true, jam: r54a.jam, seized: false, loaded: 30 }, grants: {}, turnState: {}, testSuccess: true });
  chk(c54a, { jammed: false, loaded: 0, needsReload: true }, "54a: снятие");
});

test("OW-COMBAT-JAMS #45–47: провал и ограничения standard / ritual [Ц1][Ц16], D-060", () => {
  const weapon = { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 };
  const failed = clearJam({ method: "standard", weapon, grants: {}, turnState: {}, testSuccess: false });
  chk(failed, { ok: false, jammed: true }, "45: провал — оружие всё ещё заклинило");
  const second = clearJam({ method: "standard", weapon, grants: {}, turnState: { standardTriedThisTurn: true }, testSuccess: true });
  assert.deepEqual(second, { ok: false, code: "ALREADY_TRIED" }, "45: вторая попытка в том же ходу");
  const r46a = clearJam({
    method: "ritual",
    weapon,
    grants: { technicalKnock: true },
    turnState: {},
    canTouch: true,
    testSuccess: false,
  });
  chk(r46a, { ok: false, jammed: true, action: { type: "half", subtypes: ["misc"] } }, "46: первая — частичное, остаётся заклинившим");
  const r46b = clearJam({
    method: "ritual",
    weapon,
    grants: { technicalKnock: true },
    turnState: { ritualUsedThisRound: true },
    canTouch: true,
    testSuccess: true,
  });
  assert.deepEqual(r46b, { ok: false, code: "ONCE_PER_ROUND" }, "46: раз в раунд");
  const r47 = clearJam({ method: "ritual", weapon, grants: { technicalKnock: true }, turnState: {}, canTouch: false, testSuccess: true });
  assert.deepEqual(r47, { ok: false, code: "REQUIREMENT" }, "47: не может дотронуться");
});

test("OW-COMBAT-JAMS #48–53: стаб-оружие, «Символ святости», приказ, масло [Ц17][Ц21][Ц20][Ц22], D-060", () => {
  const c48 = clearJam({
    method: "standard",
    weapon: { id: "автопистолет", jammed: true, jam: jamAttack("автопистолет"), seized: false, loaded: 10, stub: true },
    grants: { stubExpertise: true },
    turnState: {},
    testSuccess: true,
  });
  chk(c48, { ok: true, loaded: 9, needsReload: false, freeReload: true }, "48: только один патрон, перезарядка свободным");
  const c49 = clearJam({
    method: "symbol",
    weapon: { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 },
    grants: { symbolOfSanctity: true },
    turnState: {},
    atJamMoment: true,
    testSuccess: true,
  });
  chk(c49, { ok: true, jammed: false, loaded: 0, needsReload: true, symbolUsedThisSession: true, action: { type: "free", subtypes: ["misc"] } },
    "49: свободное действие в момент осечки");
  const c50 = clearJam({
    method: "symbol",
    weapon: { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 },
    grants: { symbolOfSanctity: true },
    turnState: { symbolUsedThisSession: true },
    atJamMoment: true,
    testSuccess: true,
  });
  assert.deepEqual(c50, { ok: false, code: "REQUIREMENT" }, "50: вторая осечка за сессию");
  const c51 = clearJam({
    method: "order",
    weapon: { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 },
    grants: {},
    turnState: {},
    comradeDistance: 4,
    comradeHears: true,
    sameSquad: true, // п. 4 (Q-147): входы order обязательны
  });
  chk(c51, { ok: true, jammed: false, loaded: 0, needsReload: true }, "51: приказ — без теста");
  const c52 = clearJam({
    method: "order",
    weapon: { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 },
    grants: {},
    turnState: {},
    comradeDistance: 6,
    comradeHears: true,
    sameSquad: true, // п. 4 (Q-147): входы order обязательны
  });
  assert.deepEqual(c52, { ok: false, code: "REQUIREMENT" }, "52: товарищ дальше 5 м");
  const c53 = clearJam({
    method: "oil",
    weapon: { id: "автоган", jammed: true, jam: jamAttack("автоган"), seized: false, loaded: 12 },
    grants: {},
    turnState: {},
  });
  chk(c53, { ok: true, jammed: false, loaded: 0, needsReload: true, holyOilShotsLeft: 0, action: { type: "full", subtypes: ["misc"] } },
    "53: масло — полное действие без теста, защита заканчивается");
});

test("OW-COMBAT-JAMS #54, 54b–54d, 55, 55a, 55b: applyJam и ошибки данных (ревью 2/5/6/7)", () => {
  // 54: внешняя осечка «Сторожевого» без потери боезапаса, снятие позже
  const sentry = applyJam({ id: "Тарантул" }, { source: "sentry", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 0 } });
  chk(sentry, { jammed: true, jam: { weaponId: "Тарантул", source: "sentry", ammoLossOnClear: "none" } }, "54: осечка сохранена на оружии");
  const c54 = clearJam({
    method: "standard",
    weapon: { id: "Тарантул", jammed: true, jam: sentry.jam, seized: false, loaded: 40 },
    grants: {},
    turnState: {},
    testSuccess: true,
  });
  chk(c54, { jammed: false, jam: null, loaded: 40, needsReload: false }, "54: снятие через ход");
  // 54b: ошибки данных
  assert.throws(() => clearJam({
    method: "standard",
    weapon: { id: "автоган", jammed: true, jam: null, seized: false, loaded: 12 },
    grants: {},
    turnState: {},
    testSuccess: true,
  }), RangeError, "54b: jammed: true с явным jam: null");
  assert.throws(() => applyJam({ id: "автоган" }, { source: "sentry" }), RangeError, "54b: applyJam без protection");
  assert.throws(() => applyJam({ id: "автоган" }, { source: "sentry", ammoLossOnClear: "some", protection: { neverJam: false, holyOilShotsLeft: 0 } }), RangeError,
    "54b: ammoLossOnClear вне {all, none}");
  // 54c: не заклинило — не ошибка данных
  assert.deepEqual(clearJam({ method: "standard", weapon: { id: "автоган", jammed: false, jam: null, seized: false, loaded: 12 }, grants: {}, turnState: {}, testSuccess: true }),
    { ok: false, code: "NOT_JAMMED" }, "54c");
  // 54d: повреждённый ammoProfile.damage
  assert.throws(() => R({ kind: "single", roll: 97, testSuccess: ok(60, 97), weapon: { ...fragThrown, ammoProfile: { ...P.frag, damage: "2к10 В" } }, rng: seq(face(4)) }),
    RangeError, "54d: строка вместо профиля урона");
  assert.throws(() => R({ kind: "single", roll: 97, testSuccess: ok(60, 97), weapon: { ...fragThrown, ammoProfile: { ...P.frag, damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "blast" } } }, rng: seq(face(4)) }),
    RangeError, "54d: type вне {impact, rending, explosive, energy}");
  // 55 (полное): защита высшего качества от внешней осечки
  assert.deepEqual(applyJam({ id: "плазмомёт", quality: "best", overheats: true }, { source: "феномен 69–71", protection: { neverJam: true, holyOilShotsLeft: 0 } }),
    { jammed: false, jam: null, fatigue: 0, ammoLostNow: null, seized: false, events: [] }, "55: событие jam не испускается");
  // 55a: масло защищает атаку, затем внешняя осечка при пустом остатке
  const r55a = R({ kind: "burst", roll: 94, testSuccess: ok(120, 94), weapon: autogun, grants: { holyOilShotsLeft: 3 }, ammoSpent: 3 });
  chk(r55a, { forcedMiss: true, jammed: false, holyOilShotsLeft: 0 }, "55a: защита и списание");
  const ext55a = applyJam(autogun, { source: "phenomenon", protection: { neverJam: false, holyOilShotsLeft: 0 } });
  chk(ext55a, { jammed: true, jam: { weaponId: "автоган", source: "phenomenon", ammoLossOnClear: "all" } }, "55a: внешняя осечка");
  // 55b (полное): масло защищает и от внешней осечки
  assert.deepEqual(applyJam(autogun, { source: "феномен 69–71", protection: { neverJam: false, holyOilShotsLeft: 3 } }),
    { jammed: false, jam: null, fatigue: 0, ammoLostNow: null, seized: false, events: [] }, "55b: остаток масла 3 не меняется");
});

/* ───────────── перегрев: особое попадание, остывание ───────────── */

test("OW-COMBAT-JAMS #56–57: зона руки и профиль с модификаторами режима [Ц9][Ц10], D-059", () => {
  const r56 = overheatEffect({
    weapon: plasma,
    hands: "two",
    dropWeapon: false,
    wraps: false,
    round: 3,
    rng: seq(0.7, face(5)),
    target: { tb: 0, pieces: [], wearer: {}, cover: null },
  });
  chk(r56, { zone: "rightArm", faces: [5], raw: 12, dropped: false, error: null }, "56: правая рука, 1к10+7 Э, ББ 0");
  const r57 = overheatEffect({
    weapon: { ...plasma, damage: plasmaMaxDamage },
    hands: "two",
    dropWeapon: false,
    wraps: false,
    round: 3,
    rng: seq(0.5, face(4), face(3)),
    target: { tb: 0, pieces: [], wearer: {}, cover: null },
  });
  chk(r57, { faces: [4, 3], raw: 14 }, "57: «Максимальный режим» — 2к10+7 Э");
});

test("OW-COMBAT-JAMS #58, 58a, 59: маршрут урона перегрева — без укрытия, обмотки до брони [Ц31], D-059, D-060", () => {
  const r58 = overheatEffect({
    weapon: plasma,
    hands: "one",
    holdingArm: "rightArm",
    dropWeapon: false,
    wraps: true,
    round: 3,
    rng: seq(face(5), face(4)),
    target: { tb: 3, pieces: [piece(4, ["rightArm"])], wearer: {}, cover: null },
  });
  chk(r58, { raw: 8, wrapsRoll: 4, dealtTotal: 1, zone: "rightArm" }, "58: 12 − 4 обмотки = 8 → 8 − 3 − 4 = 1, гнев не проверяется");
  const r58a = overheatEffect({
    weapon: plasma,
    hands: "one",
    holdingArm: "rightArm",
    dropWeapon: false,
    wraps: false,
    round: 3,
    rng: seq(face(5)),
    target: { tb: 3, pieces: [piece(4, ["rightArm"])], wearer: {}, cover: bags(["rightArm"]) },
  });
  chk(r58a, { raw: 12, dealtTotal: 5 }, "58a: укрытие не вычитается (hit.ignoreCover)");
  const r59 = overheatEffect({
    weapon: plasma,
    hands: "one",
    holdingArm: "rightArm",
    dropWeapon: false,
    wraps: true,
    round: 3,
    rng: seq(face(1), face(9)),
    target: { tb: 3, pieces: [piece(4, ["rightArm"])], wearer: {}, cover: null },
  });
  chk(r59, { raw: 0, dealtTotal: 0 }, "59: raw = max(0, 8 − 9) = 0 — раны не записываются");
});

test("OW-COMBAT-JAMS #60–60b, 61, 62: бросок оружия, остывание, одноручное [Ц9][Ц32]", () => {
  const r60 = overheatEffect({ weapon: plasma, hands: "one", holdingArm: "rightArm", dropWeapon: true, wraps: false, round: 3, rng: seq(face(5)), target: {} });
  chk(r60, { dropped: true, raw: null, dealtTotal: null, error: null }, "60: урона нет, оружие брошено");
  const r60a = overheatEffect({
    weapon: intPlasma,
    hands: "one",
    holdingArm: "rightArm",
    dropWeapon: true,
    wraps: false,
    round: 3,
    rng: seq(face(5)),
    target: {},
  });
  chk(r60a, { error: "INTEGRATED_CONNECTED", dropped: false, raw: 12 }, "60a: подключённое бросить нельзя — урон наносится");
  const r60b = overheatEffect({
    weapon: { ...intPlasma, integrated: "disconnected" },
    hands: "one",
    holdingArm: "rightArm",
    dropWeapon: true,
    wraps: false,
    round: 3,
    rng: seq(face(5)),
    target: {},
  });
  chk(r60b, { dropped: true, raw: null, dealtTotal: null }, "60b: отключённое бросается");
  assert.equal(overheatEffect({ weapon: plasma, hands: "one", holdingArm: "rightArm", dropWeapon: false, wraps: false, round: 3, rng: seq(face(5)), target: {} }).cannotAttackUntilRound, 5,
    "61: перегрев в раунде 3 → нельзя до начала раунда 5");
  const cooled = { ...plasma, cannotAttackUntilRound: 5 };
  assert.throws(() => canAttackWith(cooled, 4), /OVERHEATED/, "61: раунд 4 — OVERHEATED");
  assert.equal(canAttackWith(cooled, 5), true, "61: раунд 5 — можно");
  const r62 = overheatEffect({
    weapon: { ...plasma, id: "плазменный пистолет" },
    hands: "one",
    holdingArm: "leftArm",
    dropWeapon: false,
    wraps: false,
    round: 2,
    rng: seq(face(3)),
    target: {},
  });
  chk(r62, { zone: "leftArm" }, "62: одноручное — рука, которой держит");
});

test("OW-COMBAT-JAMS #63: «Распыляющее» не перегревается [Ц9][Ц11]", () => {
  chk(R({ kind: "spray", weapon: { ...flamer, overheats: true }, sprayDice: [3] }), { overheat: false }, "63: нет броска на попадание");
});

/* ───────────── ближний бой: отказ питания и перегрев факела ───────────── */

test("OW-COMBAT-JAMS #64–68: отказ цепного и силового оружия (опция) [Ц26][Ц27][Ц28][Ц29][Ц19], D-058, D-061", () => {
  chk(R({ kind: "melee", roll: 97, weapon: chainSword, settings: { poweredMeleeFailure: true } }),
    { poweredFailure: true, jammed: false, overheat: false }, "64: цепное → импровизированное после удара");
  chk(R({ kind: "melee", roll: 96, weapon: powerSword, settings: { poweredMeleeFailure: true } }),
    { poweredFailure: true, jammed: false }, "65: силовое — удар по обычному профилю попадает, затем меч 1к10 Р");
  chk(R({ kind: "melee", roll: 96, weapon: powerSword, settings: { poweredMeleeFailure: false } }),
    { poweredFailure: false }, "66: опция выключена");
  chk(R({ kind: "melee", roll: 98, weapon: powerSword, grants: { initiatedMaintenance: true }, settings: { poweredMeleeFailure: true } }),
    { poweredFailure: false }, "67: техник — порог 100");
  chk(R({ kind: "melee", roll: 99, weapon: shockWeapon, settings: { poweredMeleeFailure: true } }),
    { poweredFailure: false }, "68: шоковое оружие не затронуто");
});

test("OW-COMBAT-JAMS #69: факел — перегрев в тесте ББ (D-061) [Ц30][Ц9]", () => {
  const r = R({ kind: "melee", roll: 92, weapon: torch });
  chk(r, { overheat: true, jammed: false, poweredFailure: false }, "69: перегрев при броске на попадание ББ");
  const e = overheatEffect({
    weapon: torch,
    hands: "one",
    holdingArm: "rightArm",
    dropWeapon: false,
    wraps: false,
    round: 2,
    rng: seq(face(4)),
    target: { tb: 0, pieces: [], wearer: {}, cover: null },
  });
  chk(e, { raw: 4, cannotAttackUntilRound: 4 }, "69: 1к10 Э без бонуса Силы; атаковать — с раунда 4");
  assert.throws(() => canAttackWith({ ...torch, cannotAttackUntilRound: 4 }, 3), /OVERHEATED/, "69: раунд 3 — нельзя");
  assert.equal(canAttackWith({ ...torch, cannotAttackUntilRound: 4 }, 4), true, "69: с раунда 4 — можно");
});

/* ───────────── effectiveJamTraits (п. 1) ───────────── */

test("OW-COMBAT-JAMS #70–71a: действующие флаги и ошибки данных п. 1 [Ц6]", () => {
  assert.deepEqual(
    effectiveJamTraits({ id: "автоган", quality: "poor", unreliable: true }, {}),
    { reliable: false, unreliable: true, jamOnMiss: true, neverJam: false, neverOverheat: false },
    "70: психосила дала «Ненадёжное», низкое качество — «при каждом промахе»",
  );
  assert.throws(() => effectiveJamTraits({ id: "автоган", reliable: true, unreliable: true }, {}), RangeError, "71: оба флага после п. 1");
  assert.throws(() => effectiveJamTraits({ id: "автоган" }, {}, [{ op: "swap", trait: "reliable" }]), RangeError, "71a: op вне {remove, add, degrade}");
  assert.throws(() => effectiveJamTraits({ id: "автоган" }, {}, [{ op: "degrade", trait: "reliable" }]), RangeError, "71a: degrade с trait");
  assert.throws(() => R({ kind: "single", roll: 97, testSuccess: ok(60, 97), weapon: { id: "фраг-граната", ammoProfile: P.frag, acid: true }, rng: seq(face(4)) }),
    RangeError, "71a: acid без explosive");
});

/* ───────────── п. 7: владелец исхода, стык с BURST-HITS ───────────── */

test("OW-COMBAT-JAMS #72–72a: техника с нейтральными входами BURST-HITS [Ц19][Ц3][Ц8][Ц22], п. 7", () => {
  const j = R({ kind: "burst", roll: 94, testSuccess: ok(120, 94), weapon: autogun, grants: { initiatedMaintenance: true } });
  chk(j, { jammed: false, forcedMiss: false }, "72: осечки нет у техника (порог 100)");
  const b = burstHits({ mode: "semi", rof: 3, roll: 94, target: 120, reliable: true, unreliable: false });
  assert.equal(b.dos, 3, "72: 3 ступени");
  assert.equal(b.hits, 2, "72: 2 попадания");
  chk(R({ kind: "burst", roll: 94, testSuccess: ok(120, 94), weapon: { ...autogun, quality: "best" } }),
    { forcedMiss: true, jammed: false }, "72a (best): защищённый результат — 0 попаданий, BURST-HITS не вызывается");
  chk(R({ kind: "burst", roll: 94, testSuccess: ok(120, 94), weapon: autogun, grants: { holyOilShotsLeft: 30 }, ammoSpent: 3 }),
    { forcedMiss: true, jammed: false, holyOilShotsLeft: 27 }, "72a (масло)");
});

/* ───────────── ревью Q-147/Q-152: качество ББ, снятие приказом (кейсы 73, 74, 74a) ───────────── */

test("OW-COMBAT-JAMS #73: качество (шаги 1–3) — только дистанционное; факел ББ best перегревается, плазменный пистолет best — нет [Ц8], п. 1", () => {
  // факел: ББ («Перегревающееся») высшего качества, атака ББ, бросок 92 → перегрев (шаги 1–3 пропущены)
  chk(R({ kind: "melee", roll: 92, weapon: { ...torch, quality: "best" } }),
    { overheat: true, jammed: false, poweredFailure: false }, "73: перегрев (качество к ББ не применяется, шаги 1–3 пропущены)");
  assert.deepEqual(effectiveJamTraits({ overheats: true, quality: "best", melee: true }).neverOverheat, false,
    "73: neverOverheat у ББ не ставится (resolveJam с kind: melee передаёт признак сам)");
  // то же дистанционное оружие с «Перегревающимся» высшего качества (плазменный пистолет), бросок 92 → перегрева нет
  chk(R({ kind: "single", roll: 92, testSuccess: ok(120, 92), weapon: { id: "плазменный пистолет", overheats: true, quality: "best" } }),
    { overheat: false, jammed: false, forcedMiss: false }, "73: перегрева нет (neverOverheat)");
});

test("OW-COMBAT-JAMS #74: снятие приказом — sameSquad обязателен: true → ok, false → REQUIREMENT, отсутствует → RangeError [Ц20], п. 4", () => {
  const jammedM36 = { id: "лазган М36", jammed: true, jam: jamAttack("лазган М36"), seized: false, loaded: 30 };
  chk(clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 4, comradeHears: true, sameSquad: true }),
    { ok: true, jammed: false, jam: null, loaded: 0, needsReload: true }, "74: sameSquad true — ok");
  assert.deepEqual(clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 4, comradeHears: true, sameSquad: false }).code,
    "REQUIREMENT", "74: sameSquad false — REQUIREMENT");
  assert.throws(() => clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 4, comradeHears: true }), RangeError,
    "74: без sameSquad — RangeError");
});

test("OW-COMBAT-JAMS #74a: order — расстояние до владельца оружия, слышимость отдающего приказ [Ц20] (ЩЧ с. 89–90), п. 4", () => {
  const jammedM36 = { id: "лазган М36", jammed: true, jam: jamAttack("лазган М36"), seized: false, loaded: 30 };
  // товарищ машиноведа в 4 м от гвардейца, слышит машиноведа, но не гвардейца → ok, без теста
  chk(clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 4, comradeHears: true, sameSquad: true }),
    { ok: true, jammed: false }, "74a: слышит машиноведа (не владельца) — ok, без теста");
  assert.deepEqual(clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 4, comradeHears: false, sameSquad: true }).code,
    "REQUIREMENT", "74a: слышит гвардейца, но не машиноведа — REQUIREMENT");
  assert.deepEqual(clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 5, comradeHears: true, sameSquad: true }).ok,
    true, "74a: владелец ровно в 5 м — ok");
  assert.deepEqual(clearJam({ method: "order", weapon: { ...jammedM36 }, comradeDistance: 5.01, comradeHears: true, sameSquad: true }).code,
    "REQUIREMENT", "74a: 5,01 м — REQUIREMENT");
});

// B-064 C-067 (D-146): необязательные формы входа — null/массив/строка вместо записи/boolean/массива — RangeError
test("B-064 C-067: effectiveJamTraits — grants/traitChanges: null, [], строка — RangeError; отсутствие — прежнее поведение", () => {
  const w = { id: "автоган" };
  for (const bad of [null, [], "grants", 7]) {
    assert.throws(() => effectiveJamTraits(w, bad), RangeError, `grants ${String(bad)} — RangeError`);
  }
  for (const bad of [null, "changes", 7]) {
    assert.throws(() => effectiveJamTraits(w, {}, bad), RangeError, `traitChanges ${String(bad)} — RangeError`);
  }
  assert.deepEqual(effectiveJamTraits(w, undefined, undefined), effectiveJamTraits(w), "отсутствие — прежнее поведение");
});

test("B-064 C-067: resolveJam — grants/traitChanges/settings/ammoSpent: null и чужие формы — RangeError", () => {
  const ctx = () => ({ kind: "single", weapon: { id: "автоган" }, roll: 50, testSuccess: true });
  assert.throws(() => resolveJam({ ...ctx(), grants: null }), RangeError, "grants null — RangeError");
  assert.throws(() => resolveJam({ ...ctx(), grants: [] }), RangeError, "grants [] — RangeError");
  assert.throws(() => resolveJam({ ...ctx(), traitChanges: null }), RangeError, "traitChanges null — RangeError");
  assert.throws(() => resolveJam({ ...ctx(), traitChanges: "x" }), RangeError, "traitChanges строка — RangeError");
  assert.throws(() => resolveJam({ ...ctx(), settings: null }), RangeError, "settings null — RangeError");
  assert.throws(() => resolveJam({ ...ctx(), settings: [] }), RangeError, "settings [] — RangeError");
  assert.throws(() => resolveJam({ ...ctx(), ammoSpent: null }), RangeError, "ammoSpent null — RangeError");
  // отсутствие — прежнее поведение (базовый контекст проходит)
  assert.equal(resolveJam(ctx()).jammed, false, "без необязательных полей — прежний путь");
});

test("B-064 C-067: overheatEffect — target.tb/pieces/wearer: null и чужие формы — RangeError; applyJam — neverJam null; clearJam — turnState null", () => {
  const base = () => ({ weapon: { id: "плазмаган", overheats: true, damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" } }, hands: "two", dropWeapon: false, wraps: false, round: 1, rng: () => 0.99 });
  assert.throws(() => overheatEffect({ ...base(), target: { tb: null } }), RangeError, "target.tb null — RangeError");
  assert.throws(() => overheatEffect({ ...base(), target: { pieces: null } }), RangeError, "target.pieces null — RangeError");
  assert.throws(() => overheatEffect({ ...base(), target: { pieces: {} } }), RangeError, "target.pieces запись — RangeError");
  assert.throws(() => overheatEffect({ ...base(), target: { wearer: null } }), RangeError, "target.wearer null — RangeError");
  assert.throws(() => overheatEffect({ ...base(), target: { wearer: [] } }), RangeError, "target.wearer массив — RangeError");
  assert.throws(() => applyJam({ id: "автоган" }, { source: "sentry", protection: { neverJam: null, holyOilShotsLeft: 0 } }),
    RangeError, "protection.neverJam null — RangeError");
  const jammed = { id: "автоган", jammed: true, jam: { weaponId: "автоган", source: "attack", ammoLossOnClear: "all" } };
  assert.throws(() => clearJam({ method: "oil", weapon: { ...jammed }, turnState: null }), RangeError, "turnState null — RangeError");
  assert.throws(() => clearJam({ method: "oil", weapon: { ...jammed }, turnState: "x" }), RangeError, "turnState строка — RangeError");
  // отсутствие target/turnState — прежнее поведение
  assert.equal(overheatEffect(base()).dropped !== undefined, true, "без target — прежний путь");
  assert.equal(clearJam({ method: "oil", weapon: { ...jammed } }).ok, true, "без turnState — прежний путь");
});

// Q-272 R6 (D-150, OW-COMBAT-JAMS п. 3): dropWeapon/wraps — обязательные boolean без умолчаний
test("OW-COMBAT-JAMS п. 3 (Q-272 R6, D-150): overheatEffect — без dropWeapon/wraps и с чужим типом — RangeError; обычный маршрут — прежний", () => {
  const base = () => ({ weapon: { id: "плазмаган", overheats: true, damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" } }, hands: "two", dropWeapon: false, wraps: false, round: 1, rng: () => 0.99, target: {} });
  const noDrop = (({ dropWeapon, ...rest }) => rest)(base());
  const noWrap = (({ wraps, ...rest }) => rest)(base());
  assert.throws(() => overheatEffect(noDrop), RangeError, "без dropWeapon — RangeError");
  assert.throws(() => overheatEffect(noWrap), RangeError, "без wraps — RangeError");
  assert.throws(() => overheatEffect({ ...base(), dropWeapon: "yes" }), RangeError, "dropWeapon строка — RangeError");
  assert.throws(() => overheatEffect({ ...base(), wraps: null }), RangeError, "wraps null — RangeError");
  const r = overheatEffect(base());
  assert.equal(r.dropped, false, "обычный маршрут (dropWeapon: false): оружие не брошено");
  assert.equal(r.cannotAttackUntilRound, 3, "остывание round + 2 — прежнее поведение");
});

// Q-263 п. 3 (C-071, ответ аналитика в отчёте C-067): fallbackProfile — необязательная запись;
// явный null/массив — RangeError, отсутствие — «нет запасного профиля»
test("OW-COMBAT-JAMS Q-263 п. 3 (C-071): weapon.fallbackProfile — null — RangeError, отсутствие — прежнее поведение", () => {
  const weapon = (over = {}) => ({ id: "силовой меч", powered: "power", fallbackProfile: { id: "меч" }, ...over });
  const ctx = (w) => ({ kind: "melee", weapon: w, roll: 50 });
  assert.throws(() => resolveJam(ctx(weapon({ fallbackProfile: null }))), RangeError, "fallbackProfile null — RangeError (мутация «вернуть !== null» падает)");
  assert.throws(() => resolveJam(ctx(weapon({ fallbackProfile: [] }))), RangeError, "fallbackProfile массив — RangeError");
  assert.equal(resolveJam(ctx({ id: "автоган" })).jammed !== undefined, true, "без fallbackProfile — прежнее поведение");
});
