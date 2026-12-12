/**
 * Тест-кейсы карточки OW-COMBAT-AMMO-SPECIAL (необычные боеприпасы: совместимость, один тип на
 * магазин, изменения профиля, Mk XVI, «Кровопийца», трассеры, «Дум-дум», прометий). Ожидания — из
 * таблицы «Тест-кейсы» карточки дословно. Фикстуры профилей — вход: автоган 1к10+3 У, ББ 0, Маг 30;
 * лазган 1к10+3 Э, «Надёжное», Маг 60; длиннолаз 1к10+3 Э, ББ 1, «Точное», «Надёжное»; болтер
 * 1к10+5 В, ББ 4, «Разрывное»; дробовик 1к10+4 У, «Разброс»; стаб-пистолет 1к10+3 У; лук 1к10 Р,
 * «Примитивное (6)», «Надёжное»; пистолет «Потрошитель» noSpecialAmmo 'all'; дробовик «Потрошитель»
 * без флага; флотский пистолет «Разрывное» + loseTearingForeign; Mk XVI «дальнобой» 350 м.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AMMO_CATALOG, canLoad, loadSpecialAmmo, applyAmmo, applyAmmoProfile, blindRounds,
  bloodletterHit, bloodletterRaw, tracerDos, tracerFlame, vsMachineRaw, fireMods, ammoById,
  magIsTracer,
} from "../../system/module/data/ammo-special.mjs";
import { hitPenetration } from "../../system/module/data/penetration.mjs";
import { resolveArmourHit } from "../../system/module/data/armour.mjs";
import { resolveAmmoDraw } from "../../system/module/data/ammo.mjs";
import { resolveJam } from "../../system/module/data/jams.mjs";
import { resolveRolledTest } from "../../system/module/dice/auto.mjs";

/* ───────────── фикстуры ───────────── */

const autogun = { id: "автоган", tags: ["autogun"], damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "impact" }, pen: 0, magSize: 30, rof: { single: true, semi: 3, full: 10 } };
const lasgun = { id: "лазган", tags: ["las", "lasgun"], damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "energy" }, reliable: true, magSize: 60, rof: { single: true, semi: 1, full: null } };
const longLas = { id: "длиннолаз", tags: ["las", "longLas"], damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "energy" }, pen: 1, accurate: true, reliable: true, range: 150, rof: { single: true, semi: 1, full: null } };
const boltgun = { id: "болтер", tags: ["bolt", "boltgun"], damage: { dice: { count: 1, sides: 10 }, flat: 5, type: "impact" }, pen: 4, tearing: true, rof: { single: true, semi: 2, full: 4 } };
const shotgun = { id: "дробовик", tags: ["shotgun"], damage: { dice: { count: 1, sides: 10 }, flat: 4, type: "impact" }, spray: true, rof: { single: true, semi: 2, full: null } };
const stubPistol = { id: "стаб-пистолет", tags: ["stubPistol"], damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "impact" }, pen: 0, rof: { single: true, semi: null, full: null } };
const bow = { id: "лук", tags: ["bow", "lowTechRanged"], damage: { dice: { count: 1, sides: 10 }, flat: 0, type: "rending" }, primitive: 6, reliable: true, rof: { single: true, semi: null, full: null } };
const ripperPistol = { id: "ripperPistol", tags: ["ripperPistol"], noSpecialAmmo: "all", rof: { single: true, semi: null, full: null } };
const ripperShotgun = { id: "дробовик «Потрошитель»", tags: ["shotgun"], damage: { dice: { count: 1, sides: 10 }, flat: 8, type: "impact" }, spray: true, rof: { single: true, semi: 2, full: null } };
const navyPistol = { id: "флотский пистолет", tags: ["stub", "autopistol"], damage: { dice: { count: 1, sides: 10 }, flat: 2, type: "impact" }, tearing: true, loseTearingForeign: true, nativeAmmo: "navyStandard", rof: { single: true, semi: null, full: null } }; // теги [Ц24] — Q-178 B1, кейс 26
const hellstrike = { id: "hellstrike", tags: ["hellstrikeLauncher"], noSpecialAmmo: "all", rof: { single: true, semi: null, full: null } };
const mole = { id: "mole", tags: ["sniperRifle"], noSpecialAmmo: "exceptMadeFor", rof: { single: true, semi: null, full: null } };
const autopistol = { id: "автопистолет", tags: ["autopistol", "stub"], damage: { dice: { count: 1, sides: 10 }, flat: 1, type: "impact" }, pen: 0, rof: { single: true, semi: null, full: null } };
const sniperRifle = { id: "снайперская винтовка", tags: ["sniperRifle"], damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "impact" }, pen: 1, accurate: true, range: 350, rof: { single: true, semi: null, full: null } };
const handCannon = { id: "ручная пушка", tags: ["handCannon"], damage: { dice: { count: 2, sides: 10 }, flat: 4, type: "impact" }, pen: 4, rof: { single: true, semi: null, full: null } };
const handCrossbow = { id: "ручной арбалет", tags: ["handCrossbow", "lowTechRanged"], damage: { dice: { count: 1, sides: 10 }, flat: 0, type: "rending" }, primitive: 6, rof: { single: true, semi: null, full: null } };
const sling = { id: "праща", tags: ["sling", "lowTechRanged"], damage: { dice: { count: 1, sides: 10 }, flat: 0, type: "impact" }, primitive: 6, rof: { single: true, semi: null, full: null } };
const assaultBolter = { id: "штурмовой болтер", tags: ["bolt"], damage: { dice: { count: 1, sides: 10 }, flat: 5, type: "impact" }, pen: 4, tearing: true, rof: { single: true, semi: 2, full: 4 } }; // узкий тег boltgun не несёт (Q-180)
const lascannon = { id: "лазпушка", tags: ["las"], damage: { dice: { count: 5, sides: 10 }, flat: 0, type: "energy" }, pen: 6, rof: { single: true, semi: null, full: null } }; // общий las — «Вспышкам» не тег (Q-180)
const mk16 = { id: "Mk XVI", tags: ["sniperRifle"], damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "impact" }, pen: 1, accurate: true, range: 350, rof: { single: true, semi: null, full: null } };
const flakVest = [{ ap: 3, zones: ["body"], type: "flak", quality: "common", layer: 0 }]; // флак-жилет ОБ 3 (14a)
const hit = (over = {}) => ({ penCover: 0, penArmour: 0, penArmourNoViscous: 0, ...over });
const rng10 = () => 0.95;
const pen = (p) => hitPenetration({ profile: p, traits: {}, dos: 1, target: { halvePen: false, zoneViscous: false } }).profile; // итоговый ББ — ключ profile

/* ───────────── п. 2 профиль с боеприпасом (кейсы 1–8, 14a, 15–17, 22, 25a, 26) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #1–2: болтер + «Буря» по сервитору («Машина») — 1к10+8 Э, «Шоковое»; по человеку — 1к10+5 Э [Ц2]", () => {
  const { profile } = applyAmmo(boltgun, "stormBolts");
  assert.deepEqual(profile.damage.type, "energy", "1: тип Э");
  assert.deepEqual(profile.shocking, true, "1: + «Шоковое»");
  assert.deepEqual(profile.tearing, true, "1: «Разрывное» остаётся");
  assert.deepEqual(profile.vsMachine, 3, "1: прибавка по «Машине» в профиле");
  assert.deepEqual(vsMachineRaw(5, { profile, machine: true }), 8, "1: 1к10+5 + 3 = 1к10+8");
  assert.deepEqual(vsMachineRaw(5, { profile, machine: false }), 5, "2: по человеку — 1к10+5");
});

test("OW-COMBAT-AMMO-SPECIAL #3: автоган + бронебойные — ББ 3 [Ц3]; #27: лазган + бронебойные — AMMO_TYPE", () => {
  assert.deepEqual(canLoad({ weapon: autogun, ammo: "manStopper" }), { ok: true }, "3: автоган в списке (id manStopper — Q-178 O3)");
  const { profile } = applyAmmo(autogun, "manStopper");
  assert.deepEqual(pen({ table: profile.pen ?? 0, adds: profile.adds, floors: profile.floors }), 3, "3: ББ 3 (adds +3)");
  assert.deepEqual(canLoad({ weapon: lasgun, ammo: "manStopper" }), { ok: false, code: "AMMO_TYPE" }, "27: лаза в списке нет");
});

test("OW-COMBAT-AMMO-SPECIAL #4: лук + взрывные стрелы — 1к10 В, без «Примитивного», «Надёжное» остаётся, атака −10 [Ц4]", () => {
  const { profile } = applyAmmo(bow, "explosiveArrows");
  assert.deepEqual([profile.damage.type, profile.primitive, profile.reliable, profile.attackMod],
    ["explosive", undefined, true, -10], "4: тип В, «Примитивное (6)» снято, «Надёжное» сохранено, −10 к тесту");
});

test("OW-COMBAT-AMMO-SPECIAL #5: лазган + «Вспышка» — 1к10+4 Э, ББ 4, «Разрывное», без «Надёжного», Маг 1; короткая очередь → NO_AMMO [Ц5], D-101 «а»", () => {
  const { profile } = applyAmmo(lasgun, "flash");
  assert.deepEqual([profile.damage.flat, profile.tearing, profile.reliable, profile.magSize],
    [4, true, undefined, 1], "5: +1 урона, «Разрывное» добавлено, «Надёжное» снято, магазин 1");
  assert.deepEqual(pen({ table: profile.pen ?? 0, adds: profile.adds, floors: profile.floors }), 4, "5: ББ 4 (floors 4)");
  const draw = resolveAmmoDraw({ weapon: { rof: { single: true, semi: 3, full: null }, magSize: 1 }, mode: "burst", mag: { rounds: 1 } });
  assert.deepEqual([draw.ok, draw.code], [false, "NO_AMMO"], "5: очереди дороже 1 заряда — NO_AMMO (D-101 «а»)");
});

test("OW-COMBAT-AMMO-SPECIAL #6: длиннолаз (ББ 1) + «Вспышка» — ББ max(1, 4) = 4, «Точное» сохраняется [Ц5]", () => {
  const { profile } = applyAmmo(longLas, "flash");
  assert.deepEqual(pen({ table: profile.pen, adds: profile.adds, floors: profile.floors }), 4, "6: floors 4 поверх ББ 1");
  assert.deepEqual(profile.accurate, true, "6: «Точное» сохраняется");
});

test("OW-COMBAT-AMMO-SPECIAL #7–8: автоган + «Ампутатор» — 1к10+5; болтер + «Инферно» — + «Огненное» [Ц6][Ц7]", () => {
  const a = applyAmmo(autogun, "amputator").profile;
  assert.deepEqual(a.damage.flat, 5, "7: 3 + 2");
  const i = applyAmmo(boltgun, "inferno").profile;
  assert.deepEqual([i.flame, i.tearing], [true, true], "8: «Огненное» добавлено, «Разрывное» остаётся");
  const again = applyAmmo(i, "inferno").profile; // уже есть — без изменений (вывод п. 2)
  assert.deepEqual(again.flame, true, "8: повторное добавление — без изменений");
});

test("OW-COMBAT-AMMO-SPECIAL #15: автоган + разрывные — 1к10+4, ББ 1 [Ц10]; #17: дробовик + пули — 1к10+5, ББ 2, без «Разброса» [Ц12]", () => {
  const h = applyAmmo(autogun, "hollowPoint").profile;
  assert.deepEqual([h.damage.flat, pen({ table: h.pen ?? 0, adds: h.adds })], [4, 1], "15");
  const s = applyAmmo(shotgun, "shotgunShells").profile;
  assert.deepEqual([s.damage.flat, s.spray, pen({ table: s.pen ?? 0, adds: s.adds })], [5, undefined, 2], "17");
});

test("OW-COMBAT-AMMO-SPECIAL #16: лук + отравленные стрелы — «Примитивное (6)» и «Надёжное» остаются, + «Токсичное (2)» [Ц11]", () => {
  const { profile } = applyAmmo(bow, "poisoned");
  assert.deepEqual([profile.primitive, profile.reliable, profile.toxic], [6, true, 2], "16");
});

test("OW-COMBAT-AMMO-SPECIAL #25a: дробовик «Потрошитель» (без флага) + пули для дробовика — разрешено: 1к10+9, ББ 2, без «Разброса» [Ц12]", () => {
  assert.deepEqual(canLoad({ weapon: ripperShotgun, ammo: "shotgunShells" }), { ok: true }, "25a: флага нет");
  const s = applyAmmo(ripperShotgun, "shotgunShells").profile;
  assert.deepEqual([s.damage.flat, s.spray, pen({ table: s.pen ?? 0, adds: s.adds })], [9, undefined, 2], "25a");
});

test("OW-COMBAT-AMMO-SPECIAL #26: флотский пистолет + «Ампутатор» — +2, без «Разрывного» [Ц24]; свой боеприпас — «Разрывное» остаётся", () => {
  const foreign = applyAmmo(navyPistol, "amputator").profile;
  assert.deepEqual([foreign.damage.flat, foreign.tearing], [4, undefined], "26: чужой боеприпас — «Разрывное» потеряно");
  const own = applyAmmo(navyPistol, { id: "navyStandard", kind: "modifier", fits: ["stub"] }).profile; // свой боеприпас (теги [Ц24])
  assert.deepEqual(own.tearing, true, "26: свои боеприпасы — «Разрывное» сохраняется");
});

/* ───────────── п. 2 «Дум-дум» → ARMOUR (кейсы 14, 14a) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #14: стаб-пистолет + «Дум-дум» — 1к10+5, ОБ 6 до ББ; автоган + «Дум-дум» — AMMO_TYPE [Ц9], D-051, Q-110", () => {
  assert.deepEqual(canLoad({ weapon: stubPistol, ammo: "dumDum" }), { ok: true }, "14: стаб-пистолет в списке");
  const { profile } = applyAmmo(stubPistol, "dumDum");
  assert.deepEqual(profile.damage.flat, 5, "14: 3 + 2");
  assert.deepEqual(profile.hitFlags, ["doubleAP"], "14: флаг попадания для ARMOUR (Q-159)");
  assert.deepEqual(canLoad({ weapon: autogun, ammo: "dumDum" }), { ok: false, code: "AMMO_TYPE" }, "14: автогана нет в «Используются в»");
});

test("OW-COMBAT-AMMO-SPECIAL #14a: дум-дум, грань 5 → raw 10; флак-жилет ОБ 3, БВ 3: с doubleAP — 1 (без — 4) [Ц9], D-051, Q-159", () => {
  const raw = 5 + 5; // flat 3 + дум-дум 2, грань 5
  const dum = resolveArmourHit({ zone: "body", raw, tb: 3, hit: hit({ doubleAP: true }), pieces: flakVest, cover: null });
  const plain = resolveArmourHit({ zone: "body", raw, tb: 3, hit: hit(), pieces: flakVest, cover: null });
  assert.deepEqual(dum.dealtTotal, 1, "14a: 10 − (3×2) − 3 = 1");
  assert.deepEqual(plain.dealtTotal, 4, "14a: без флага было бы 10 − 3 − 3 = 4");
});

/* ───────────── п. 1 совместимость (кейсы 25, 25b, 14-запрет) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #25: «Адский удар» / пистолет «Потрошитель» — AMMO_SPECIAL_FORBIDDEN до тегов [Ц21][Ц23], Q-110", () => {
  const wrongTags = { ...AMMO_CATALOG.explosiveArrows }; // теги bow/bolt не совпадают с оружием
  assert.deepEqual(canLoad({ weapon: ripperPistol, ammo: wrongTags }), { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }, "25: пистолет «Потрошитель», до тегов");
  assert.deepEqual(canLoad({ weapon: hellstrike, ammo: wrongTags }), { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }, "25: «Адский удар», до тегов");
});

test("OW-COMBAT-AMMO-SPECIAL #25b: 'all' игнорирует madeFor; «Крот» + madeFor 'mole' — допускается [Ц21][Ц22][Ц23], Q-124", () => {
  const forRipper = { ...AMMO_CATALOG.amputator, madeFor: "ripperPistol", fits: ["ripperPistol"] };
  assert.deepEqual(canLoad({ weapon: ripperPistol, ammo: forRipper }), { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }, "25b: 'all' — madeFor не учитывается");
  const forHellstrike = { ...AMMO_CATALOG.amputator, madeFor: "hellstrike", fits: ["hellstrikeLauncher"] };
  assert.deepEqual(canLoad({ weapon: hellstrike, ammo: forHellstrike }), { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }, "25b: 'all' — и для своих ракет");
  const forMole = { ...AMMO_CATALOG.amputator, madeFor: "mole", fits: ["sniperRifle"] };
  assert.deepEqual(canLoad({ weapon: mole, ammo: forMole }), { ok: true }, "25b: «Крот» + madeFor 'mole' — допускается");
  assert.deepEqual(canLoad({ weapon: mole, ammo: "manStopper" }), { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }, "25b: «Крот» + чужой — запрет");
});

test("OW-COMBAT-AMMO-SPECIAL: canLoad валидация входов; ammoById", () => {
  assert.throws(() => canLoad({ weapon: "лазган", ammo: "flash" }), RangeError, "weapon не объект");
  assert.throws(() => canLoad({ weapon: { id: "x", tags: "las" }, ammo: "flash" }), RangeError, "tags не массив");
  assert.throws(() => canLoad({ weapon: lasgun, ammo: "нету" }), RangeError, "ammo не из каталога");
  assert.throws(() => canLoad({ weapon: lasgun, ammo: { id: "x", kind: "мимо", fits: ["las"] } }), RangeError, "kind вне modifier|profile");
  assert.deepEqual(ammoById("flash").id, "flash", "ammoById каталога");
  assert.deepEqual(ammoById({ id: "custom", kind: "modifier", fits: ["las"] }).id, "custom", "ammoById — объект как есть");
});

/* ───────────── п. 0 один тип на магазин (кейс 24) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #24: «Ампутатор» и «Дум-дум» в одном магазине — ONE_SPECIAL_PER_MAG [Ц1]; тот же тип — no-op; null — разрядка", () => {
  const m = loadSpecialAmmo({ capacity: 30, rounds: 30 }, "amputator").mag;
  assert.deepEqual(m.special, "amputator", "24: поле special");
  const twice = loadSpecialAmmo(m, "dumDum");
  assert.deepEqual([twice.ok, twice.code], [false, "ONE_SPECIAL_PER_MAG"], "24: второй тип невозможен");
  assert.deepEqual(loadSpecialAmmo(m, "amputator").mag.special, "amputator", "24: тот же тип — no-op");
  assert.deepEqual(loadSpecialAmmo(m, null).mag.special, null, "0: special → null");
  assert.throws(() => loadSpecialAmmo(m, "чужой"), RangeError, "ammoId вне каталога");
});

/* ───────────── п. 3 Mk XVI (кейсы 28, 25c) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #28: Mk XVI + токсичные (350 м) — 175 м; 1к10+1 У, ББ 2, «Взрыв (1)», «Коррозийное», «Токсичное (2)»; «Точное» не действует [Ц16][Ц18]", () => {
  assert.deepEqual(canLoad({ weapon: mk16, ammo: "mk16-toxic" }), { ok: true }, "28: Mk XVI в списке");
  const r = applyAmmoProfile(mk16, "mk16-toxic");
  assert.deepEqual(r.range, 175, "28: 350 / 2");
  assert.deepEqual([r.profile.damage.dice, r.profile.damage.flat, r.profile.damage.type],
    [{ count: 1, sides: 10 }, 1, "impact"], "28: урон боеприпаса");
  assert.deepEqual(pen({ table: r.profile.pen.table, adds: r.profile.pen.adds ?? [] }), 2, "28: ББ 2");
  assert.deepEqual([r.profile.blast, r.profile.corrosive, r.profile.toxic], [1, true, 2], "28: особенности боеприпаса");
  assert.deepEqual([r.accurateOff, r.profile.accurate], [true, undefined], "28: «Точное» не действует (ни бонус, ни кости)");
  const t = applyAmmoProfile({ ...mk16, range: 175 }, "mk16-toxic");
  assert.deepEqual(t.range, 88, "25c: 87,5 → вверх, D-045 (Q-124)");
});

test("OW-COMBAT-AMMO-SPECIAL: Mk XVI бронебойные/разрывные — профиль боеприпаса, «Точное» сохраняется [Ц16]", () => {
  const t = applyAmmoProfile(mk16, "mk16-telescopic");
  assert.deepEqual([t.range, t.accurateOff, t.profile.razorSharp, t.profile.proven, t.profile.accurate],
    [350, false, true, 4, true], "[Ц16]: 1к10+3 У, ББ 4, «Бритвенной остроты», «Проверенное (4)», «Точное» остаётся");
  assert.deepEqual(t.range, mk16.range, "16: без rangeDivisor дальность своя");
  const e = applyAmmoProfile(mk16, "mk16-explosive").profile;
  assert.deepEqual([e.damage.dice.count, e.damage.type, e.blast], [2, "explosive", 2], "[Ц16]: 2к10 В, «Взрыв (2)»");
});

/* ───────────── п. 3 ослепляющие (кейс 29) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #29: ослепляющие — урона нет; тест Лов +10: 30 — ничего; 66 → 3 раунда; 55 → 2 [Ц17][Ц19]", () => {
  const r = applyAmmoProfile(mk16, "mk16-blind");
  assert.deepEqual([r.blind, r.profile.damage, r.profile.blast], [true, null, 5], "29: урона нет, «Взрыв (5)» — каждый в 5 м");
  const target = 35 + 10; // Лов 35, тест +10 [Ц17]
  assert.deepEqual(resolveRolledTest(30, target).success, true, "29: бросок 30 ≤ 45 — ничего");
  const dof2 = 66 - target;
  assert.deepEqual(blindRounds(dof2), 3, "29: dof 21 → 1 + floor(21/10) = 3 раунда");
  assert.deepEqual(blindRounds(55 - target), 2, "29: dof 10 → 2 раунда");
  assert.throws(() => blindRounds(0), RangeError, "dof ≥ 1");
});

/* ───────────── п. 4 «Кровопийца» (кейсы 9–13) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #9: урон после брони 3 — кровотечение и метка; следующая атака ножа — raw + 2 [Ц8], D-108", () => {
  assert.deepEqual(bloodletterHit({ dealt: 3 }), { bleeding: true, mark: true }, "9");
  assert.deepEqual(bloodletterRaw(3, { marked: true }), 5, "9: нож 1к5 → 1к5+2 (со следующей атаки)");
});

test("OW-COMBAT-AMMO-SPECIAL #10–11: урон 0 — ничего; сервитор («Машина») / демон — ничего (п. 4, [Ц8])", () => {
  assert.deepEqual(bloodletterHit({ dealt: 0 }), { bleeding: false, mark: false }, "10");
  assert.deepEqual(bloodletterHit({ dealt: 5, machine: true }), { bleeding: false, mark: false }, "11: «Машина»");
  assert.deepEqual(bloodletterHit({ dealt: 5, demonic: true }), { bleeding: false, mark: false }, "11: «Демоническое»");
});

test("OW-COMBAT-AMMO-SPECIAL #12: второе попадание «Кровопийцей» по помеченной — +2 (не +4), кровотечение снова (п. 4)", () => {
  assert.deepEqual(bloodletterHit({ dealt: 2 }), { bleeding: true, mark: true }, "12: снова открывает остановленное");
  assert.deepEqual(bloodletterRaw(4, { marked: true }), 6, "12: метка логическая — +2, не +4");
});

test("OW-COMBAT-AMMO-SPECIAL #13: помеченная цель горит — урон горения без +2 (D-108 «б»)", () => {
  assert.deepEqual(bloodletterRaw(7, { marked: true, fromAttack: false }), 7, "13: огонь — не атака");
  assert.deepEqual(bloodletterRaw(7, { marked: false, fromAttack: true }), 7, "13: без метки — без прибавки");
  assert.throws(() => bloodletterRaw(-1, { marked: true }), RangeError, "raw ≥ 0");
  assert.throws(() => bloodletterRaw(3, { marked: "да" }), RangeError, "marked boolean");
});

/* ───────────── п. 5 трассеры (кейсы 18–21) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #18–19: трассеры, длинная очередь, 3 ступени — 5; + «Шквал»-подобный +1 → 6 (½ от исходных 3) [Ц13], D-108 «в»", () => {
  const dos = tracerDos(3, { longBurst: true });
  assert.deepEqual(dos, 5, "18: 3 + ceil(3/2)");
  assert.deepEqual(dos + 1, 6, "19: другие прибавки — сверху, от dos₀");
});

test("OW-COMBAT-AMMO-SPECIAL #20–21: короткая очередь — прибавки нет; в упор — «Огненное», на короткой дистанции — нет [Ц13]", () => {
  assert.deepEqual(tracerDos(3, { longBurst: false }), 3, "20: короткая очередь");
  assert.deepEqual(tracerDos(0, { longBurst: true }), 0, "20: 0 ступеней — прибавки нет");
  const tracerProfile = applyAmmo(autogun, "tracer").profile;
  assert.deepEqual(tracerProfile.pointBlankFlame, true, "21: флаг особенности в профиле");
  assert.deepEqual(tracerFlame({ profile: tracerProfile, pointBlank: true }), true, "21: в упор — «Огненное»");
  assert.deepEqual(tracerFlame({ profile: tracerProfile, pointBlank: false }), false, "21: короткая дистанция — нет");
});

/* ───────────── п. 2 прометий (кейсы 22–23) и JAMS/FIRE интеграция ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #22: огнемёт + алхимический прометий — ББ +1, тест на возгорание −10, горящий СВ −20 [Ц14]", () => {
  const flamer = { id: "огнемёт", tags: ["flamer"], damage: { dice: { count: 1, sides: 10 }, flat: 4, type: "energy" }, pen: 2, rof: { single: null, semi: 1, full: null } };
  const { profile } = applyAmmo(flamer, "alchemicalPromethium");
  assert.deepEqual(pen({ table: profile.pen, adds: profile.adds }), 3, "22: ББ 2 + 1");
  const mods = fireMods(profile);
  assert.deepEqual([mods.igniteMod, mods.wpMods], [-10, [-20]], "22: ignite −10; wpMod −20 (FIRE п. 1)");
  assert.deepEqual(fireMods(lasgun), { igniteMod: 0, wpMods: [] }, "22: без модов — нули");
});

test("OW-COMBAT-AMMO-SPECIAL #23: огнемёт + чёрный прометий, кость урона 8 — осечка (даже «Надёжное»), «Дымовое (1)» [Ц15], D-070", () => {
  const flamer = { id: "огнемёт", tags: ["flamer"], damage: { dice: { count: 1, sides: 10 }, flat: 4, type: "energy" }, pen: 2, reliable: true, spray: true, rof: { single: null, semi: 1, full: null } };
  const { profile } = applyAmmo(flamer, "blackPromethium");
  assert.deepEqual(profile.smoke, 1, "23: «Дымовое (1)»");
  const jam = resolveJam({ kind: "spray", weapon: profile, sprayDice: [8, 2], rng: rng10 });
  assert.deepEqual([jam.jammed, jam.forcedMiss], [true, false], "23: осечка на 8 — sprayJamFaces [8, 9], «Надёжное» не спасает");
  const ok = resolveJam({ kind: "spray", weapon: flamer, sprayDice: [8, 2], rng: rng10 });
  assert.deepEqual(ok.jammed, false, "23: без прометия — 8 живая (JAMS, D-070)");
});

/* ───────────── ревью Q-178 B1: fits по нормативной таблице п. 0 (кейсы 26a–26e) ───────────── */

test("OW-COMBAT-AMMO-SPECIAL #26a (Q-178 B1): совместимости по таблице п. 0 — все ok", () => {
  assert.deepEqual(canLoad({ weapon: autopistol, ammo: "manStopper" }), { ok: true }, "26a: автопистолет + бронебойные");
  assert.deepEqual(canLoad({ weapon: shotgun, ammo: "amputator" }), { ok: true }, "26a: дробовик + «Ампутатор»");
  assert.deepEqual(canLoad({ weapon: shotgun, ammo: "inferno" }), { ok: true }, "26a: дробовик + «Инферно»");
  assert.deepEqual(canLoad({ weapon: sniperRifle, ammo: "dumDum" }), { ok: true }, "26a: снайперская + «Дум-дум»");
  assert.deepEqual(canLoad({ weapon: handCannon, ammo: "dumDum" }), { ok: true }, "26a: ручная пушка + «Дум-дум»");
  assert.deepEqual(canLoad({ weapon: handCrossbow, ammo: "explosiveArrows" }), { ok: true }, "26a: ручной арбалет + взрывные стрелы");
  assert.deepEqual(canLoad({ weapon: sling, ammo: "poisoned" }), { ok: true }, "26a: праща (lowTechRanged) + отравленные");
  assert.deepEqual(canLoad({ weapon: autopistol, ammo: "tracer" }), { ok: true }, "26a: автопистолет (stub) + трассеры");
});

test("OW-COMBAT-AMMO-SPECIAL #26b (Q-178 B1): несовместимости по таблице п. 0 — все AMMO_TYPE", () => {
  assert.deepEqual(canLoad({ weapon: boltgun, ammo: "explosiveArrows" }), { ok: false, code: "AMMO_TYPE" }, "26b: болтер + взрывные стрелы (bolt не в fits — «болты» арбалетные)");
  assert.deepEqual(canLoad({ weapon: sniperRifle, ammo: "bloodletter" }), { ok: false, code: "AMMO_TYPE" }, "26b: снайперская + «Кровопийца»");
  assert.deepEqual(canLoad({ weapon: handCannon, ammo: "hollowPoint" }), { ok: false, code: "AMMO_TYPE" }, "26b: ручная пушка + разрывные");
  assert.deepEqual(canLoad({ weapon: shotgun, ammo: "dumDum" }), { ok: false, code: "AMMO_TYPE" }, "26b: дробовик + «Дум-дум»");
});

test("OW-COMBAT-AMMO-SPECIAL #26c (Q-180): узкие теги «Бури» и «Вспышек» — совместимости ok", () => {
  assert.deepEqual(canLoad({ weapon: boltgun, ammo: "stormBolts" }), { ok: true }, "26c: болтер (bolt, boltgun) + «Буря»");
  assert.deepEqual(canLoad({ weapon: assaultBolter, ammo: "inferno" }), { ok: true }, "26c: штурмовой болтер (bolt) + «Инферно» — всё болтерное");
  assert.deepEqual(canLoad({ weapon: longLas, ammo: "flash" }), { ok: true }, "26c: длиннолаз + «Вспышки»");
});

test("OW-COMBAT-AMMO-SPECIAL #26d (Q-180): узкие теги — несовместимости AMMO_TYPE", () => {
  assert.deepEqual(canLoad({ weapon: assaultBolter, ammo: "stormBolts" }), { ok: false, code: "AMMO_TYPE" }, "26d: штурмовой болтер (bolt) + «Буря» — нет узкого boltgun-тега");
  assert.deepEqual(canLoad({ weapon: lascannon, ammo: "flash" }), { ok: false, code: "AMMO_TYPE" }, "26d: лазпушка (общий las) + «Вспышки» — типы [Ц5] узкие");
});

test("OW-COMBAT-AMMO-SPECIAL #26e (Q-183): дробовик «Потрошитель» без запрета; пистолет «Потрошитель» — 'all' до тегов", () => {
  assert.deepEqual(canLoad({ weapon: ripperShotgun, ammo: "inferno" }), { ok: true }, "26e: дробовик «Потрошитель» (shotgun) + «Инферно» — запрета нет");
  assert.deepEqual(canLoad({ weapon: ripperShotgun, ammo: "shotgunShells" }), { ok: true }, "26e: дробовик «Потрошитель» + пули для дробовика");
  assert.deepEqual(canLoad({ weapon: ripperPistol, ammo: "inferno" }), { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }, "26e: пистолет «Потрошитель» + любой необычный — запрет [Ц23]");
});

// B-064 C-068 (критерии Q-263): верхние записи и поля-массивы/флаги — null/чужие формы — RangeError;
// magIsTracer: null/undefined → false — прежнее поведение (JSDoc `object|null`); loadSpecialAmmo: ammoId null — разрядка
test("OW-COMBAT-AMMO-SPECIAL B-064/C-068: верхние записи, ammo.mods, profile.adds/floors/hitFlags, флаги — null и чужие формы — RangeError", () => {
  for (const bad of [null, Object.assign([], { weapon: { id: "w", tags: [] } }), "p", 7]) {
    assert.throws(() => canLoad(bad), RangeError, `canLoad ${String(typeof bad)} — RangeError`);
    assert.throws(() => bloodletterHit(bad), RangeError, `bloodletterHit ${String(typeof bad)} — RangeError`);
    assert.throws(() => tracerFlame(bad), RangeError, `tracerFlame ${String(typeof bad)} — RangeError`);
  }
  assert.throws(() => bloodletterRaw(3, null), RangeError, "bloodletterRaw p null — RangeError");
  assert.throws(() => tracerDos(2, null), RangeError, "tracerDos p null — RangeError");
  assert.throws(() => vsMachineRaw(3, null), RangeError, "vsMachineRaw p null — RangeError");
  assert.throws(() => applyAmmo(null, "manStopper"), RangeError, "applyAmmo profile null — RangeError");
  assert.throws(() => loadSpecialAmmo(null, "manStopper"), RangeError, "loadSpecialAmmo mag null — RangeError");
  const ammo = ammoById("manStopper");
  assert.throws(() => applyAmmo({ dice: 1, flat: 0, type: "impact" }, { ...ammo, mods: null }), RangeError, "ammo.mods null — RangeError (мутация «вернуть ?? {}» падает)");
  assert.throws(() => applyAmmo({ dice: 1, flat: 0, type: "impact" }, { ...ammo, mods: Object.assign([], {}) }), RangeError, "ammo.mods-массив — RangeError");
  const penAmmo = { id: "x", kind: "modifier", fits: ["basic"], mods: { penAdds: [2] } };
  assert.throws(() => applyAmmo({ dice: 1, flat: 0, type: "impact", adds: null }, penAmmo), RangeError, "profile.adds null — RangeError");
  assert.throws(() => applyAmmo({ dice: 1, flat: 0, type: "impact", floors: null }, { ...penAmmo, mods: { penFloors: [4] } }), RangeError, "profile.floors null — RangeError");
  assert.throws(() => applyAmmo({ dice: 1, flat: 0, type: "impact", hitFlags: null }, { ...penAmmo, mods: { hitFlags: ["shocking"] } }), RangeError, "profile.hitFlags null — RangeError");
  assert.throws(() => bloodletterHit({ dealt: 2, demonic: null }), RangeError, "demonic null — RangeError (мутация «вернуть false» падает)");
  assert.throws(() => bloodletterRaw(3, { marked: true, fromAttack: null }), RangeError, "fromAttack null — RangeError (мутация «вернуть true» падает)");
  assert.throws(() => vsMachineRaw(3, { machine: null, profile: { vsMachine: 2 } }), RangeError, "machine null — RangeError (мутация «вернуть false» падает)");
  assert.equal(magIsTracer(null), false, "mag null — прежнее поведение (false)");
  assert.equal(magIsTracer(undefined), false, "mag undefined — прежнее поведение (false)");
  assert.deepEqual(applyAmmo({ dice: 1, flat: 0, type: "impact" }, penAmmo).profile.adds, [2], "корректный вход — прежнее поведение");
  assert.deepEqual(bloodletterHit({ dealt: 2 }), { bleeding: true, mark: true }, "флаги по умолчанию — прежнее поведение");
});

/* ───────────── C-077: Q-269 R6 / D-148 — форма ammo.mods.add / ammo.mods.remove ───────────── */

test("Q-269 R6 (C-077, D-148): mods.add — запись, mods.remove — string[]; null — RangeError", () => {
  const weapon = { id: "weapon", damage: { flat: 0 } };
  const ammo = { id: "custom", kind: "modifier", fits: ["weapon"], mods: { add: { tearing: true }, remove: ["accurate"] } };
  const ok = applyAmmo(weapon, ammo);
  assert.equal(ok.profile.tearing, true, "add работает (прежнее поведение)");
  assert.equal("accurate" in ok.profile, false, "remove работает (прежнее поведение)");
  assert.throws(() => applyAmmo(weapon, { ...ammo, mods: { add: null, remove: null } }), RangeError, "mods.add/remove null — RangeError (R6, D-146)");
  assert.throws(() => applyAmmo(weapon, { ...ammo, mods: { remove: [1] } }), RangeError, "remove не строки — RangeError");
  assert.deepEqual(applyAmmo(weapon, { ...ammo, mods: {} }).profile, { ...weapon }, "пустые mods — профиль без изменений");
});
