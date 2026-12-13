/**
 * Необычные боеприпасы (OW-COMBAT-AMMO-SPECIAL): совместимость загрузки `canLoad` (п. 1 — запрет
 * `noSpecialAmmo` **до** тегов, ревью Q-110/Q-124), один тип на магазин (`special`, п. 0, [Ц1]),
 * профиль с боеприпасом `applyAmmo` (п. 2, тип `modifier` — Таблица 6-15: урон, тип, ББ через
 * `OW-COMBAT-PENETRATION` `adds`/`floors`, особенности, «Вспышка» magSize 1, D-045), боеприпасы с
 * собственным профилем `applyAmmoProfile` (п. 3, Mk XVI [Ц16]; токсичные — дальность ÷ 2 вверх и
 * «Точное» не действует [Ц18], ослепляющие — без урона, тест Лов +10 и `blindRounds` [Ц17][Ц19]),
 * «Кровопийца» (п. 4, D-108 «а»/«б» — кровотечение и метка +2 ко всем последующим попаданиям атак),
 * трассеры (п. 5, D-108 «в» — ½ ступеней вверх только длинной очереди; «Огненное» в упор [Ц13]),
 * «Дум-дум» — `hit.doubleAP` для `OW-COMBAT-ARMOUR` п. 0 (D-051, ревью Q-159), чёрный прометий —
 * `sprayJamFaces` для `OW-COMBAT-JAMS` (D-070), алхимический прометий — моды тестов `OW-COMBAT-FIRE`.
 * Изменения боеприпаса — изменения **профиля** (D-045); выход особенностей — данные для
 * `OW-COMBAT-QUALITY-ONHIT` (draft): `onDamage`, `hitFlags`, `igniteMod`, `burningWpMod`,
 * `pointBlankFlame`. Эффекты двух типов не складываются — один `special` на магазин [Ц1].
 */

import { optionalObject, optionalArray, optionalBool } from "./validate.mjs";

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-AMMO-SPECIAL)`); };
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.length > 0;
const isBool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };

/** Проверка боеприпаса (п. 0): `{ id, kind: 'modifier'|'profile', fits[], madeFor?, mods?/damage?… }`. */
function assertAmmo(ammo) {
  if (!isObj(ammo)) fail("ammo должен быть объектом { id, kind, fits, … }");
  if (!isStr(ammo.id)) fail(`ammo.id: ${ammo.id}`);
  if (ammo.kind !== "modifier" && ammo.kind !== "profile") fail(`ammo.kind: ${ammo.kind} (modifier | profile)`);
  if (!Array.isArray(ammo.fits) || !ammo.fits.every(isStr)) fail(`ammo.fits — массив тегов оружия: ${ammo.fits}`);
  if (ammo.madeFor !== undefined && !isStr(ammo.madeFor)) fail(`ammo.madeFor: ${ammo.madeFor}`);
  if (ammo.mods !== undefined && !isObj(ammo.mods)) fail(`ammo.mods: ${ammo.mods} (объект | отсутствует)`);
  return ammo;
}

/** Проверка оружия/профиля: `{ id, tags[], noSpecialAmmo?: 'all'|'exceptMadeFor'|null, … }`. */
function assertWeapon(weapon) {
  if (!isObj(weapon)) fail("weapon должен быть объектом { id, tags, noSpecialAmmo?, … }");
  if (!isStr(weapon.id)) fail(`weapon.id: ${weapon.id}`);
  if (!Array.isArray(weapon.tags) || !weapon.tags.every(isStr)) fail(`weapon.tags — массив тегов: ${weapon.tags}`);
  if (weapon.noSpecialAmmo !== undefined && weapon.noSpecialAmmo !== null
    && weapon.noSpecialAmmo !== "all" && weapon.noSpecialAmmo !== "exceptMadeFor") {
    fail(`weapon.noSpecialAmmo: ${weapon.noSpecialAmmo} (all | exceptMadeFor | null)`);
  }
  return weapon;
}

/** Ключи-особенности профиля, которые переносит и снимает боеприпас (плоские флаги, как в JAMS/QUALITY-*). */
const TRAIT_KEYS = Object.freeze([
  "tearing", "reliable", "accurate", "primitive", "proven", "razorSharp", "toxic", "blast",
  "corrosive", "spray", "flame", "smoke", "shocking", "melta", "lance",
]);

/** Тип боеприпаса — объект (замороженный); `id` → строка таблицы п. 2–3. */
const ammoDef = (id, kind, fits, rest = {}) => Object.freeze({ id, kind, fits, ...rest });

/**
 * Каталог необычных боеприпасов (п. 2–3, Таблица 6-15 и Mk XVI [Ц16]): `mods` — изменения профиля
 * (`damageFlat`, `damageType`, `vsMachine`, `penAdds`/`penFloors`, `add`/`remove` особенности,
 * `attackMod`, `magSize`, `igniteMod`, `burningWpMod`, `onDamage`, `hitFlags`, `sprayJamFaces`,
 * `pointBlankFlame`); у типа `profile` — собственные `damage`/`pen`/`traits` и особые правила
 * (`rangeDivisor` + `accurateOff` — токсичные [Ц18], `blind` — ослепляющие [Ц17][Ц19]).
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @see Only War — Книга правил/06 Арсенал/25 Боеприпасы.md — Таблица 6-15 «Особые боеприпасы»
 */
export const AMMO_CATALOG = Object.freeze({
  "stormBolts": ammoDef("stormBolts", "modifier", ["boltPistol", "boltgun", "heavyBolter"], { mods: { vsMachine: 3, damageType: "energy", add: { shocking: true } } }), // [Ц2], узкие теги — Q-178 B1/Q-180
  "manStopper": ammoDef("manStopper", "modifier", ["stubRevolver", "stubPistol", "sniperRifle", "handCannon", "autopistol", "autogun"], { mods: { penAdds: [3] } }), // [Ц3], id manStopper — Q-178 O3
  "explosiveArrows": ammoDef("explosiveArrows", "modifier", ["bow", "crossbow", "handCrossbow"], { mods: { damageType: "explosive", remove: ["primitive"], attackMod: -10 } }), // [Ц4]: «болты» — арбалетные, bolt нет — Q-178 B1
  "flash": ammoDef("flash", "modifier", ["lasPistol", "lasCarbine", "lasgun", "longLas"], { mods: { damageFlat: 1, penFloors: [4], add: { tearing: true }, remove: ["reliable"], magSize: 1 } }), // [Ц5], узкие теги — Q-180
  "amputator": ammoDef("amputator", "modifier", ["stubRevolver", "stubPistol", "shotgun", "sniperRifle", "handCannon", "autopistol", "autogun"], { mods: { damageFlat: 2 } }), // [Ц6] — Q-178 B1
  "inferno": ammoDef("inferno", "modifier", ["shotgun", "bolt"], { mods: { add: { flame: true } } }), // [Ц7]: все дробовики + болтерное — Q-178 B1
  "bloodletter": ammoDef("bloodletter", "modifier", ["stubRevolver", "stubPistol", "handCannon", "autopistol", "autogun"], { mods: { onDamage: "bloodletter" } }), // [Ц8] — Q-178 B1
  "dumDum": ammoDef("dumDum", "modifier", ["stubRevolver", "stubPistol", "sniperRifle", "handCannon"], { mods: { damageFlat: 2, hitFlags: ["doubleAP"] } }), // [Ц9], Q-159/Q-178 B1
  "hollowPoint": ammoDef("hollowPoint", "modifier", ["stubRevolver", "stubPistol", "sniperRifle", "autopistol", "autogun"], { mods: { damageFlat: 1, penAdds: [1] } }), // [Ц10] — Q-178 B1
  "poisoned": ammoDef("poisoned", "modifier", ["lowTechRanged"], { mods: { add: { toxic: 2 } } }), // [Ц11]: всё низкотехнологичное дистанционное — Q-178 B1
  "shotgunShells": ammoDef("shotgunShells", "modifier", ["shotgun"], { mods: { damageFlat: 1, penAdds: [2], remove: ["spray"] } }), // [Ц12]
  "tracer": ammoDef("tracer", "modifier", ["stub"], { mods: { pointBlankFlame: true } }), // [Ц13]: всё стаб-оружие — Q-178 B1, D-108 «в»
  "alchemicalPromethium": ammoDef("alchemicalPromethium", "modifier", ["flamer"], { mods: { penAdds: [1], igniteMod: -10, burningWpMod: -20 } }), // [Ц14]
  "blackPromethium": ammoDef("blackPromethium", "modifier", ["flamer"], { mods: { add: { smoke: 1 }, sprayJamFaces: [8, 9] } }), // [Ц15], D-070
  "mk16-telescopic": ammoDef("mk16-telescopic", "profile", ["sniperRifle"], {
    damage: { dice: { count: 1, sides: 10 }, flat: 3, type: "impact" }, pen: { table: 4 }, traits: { razorSharp: true, proven: 4 }, // [Ц16]
  }),
  "mk16-explosive": ammoDef("mk16-explosive", "profile", ["sniperRifle"], {
    damage: { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" }, pen: { table: 0 }, traits: { blast: 2 }, // [Ц16]
  }),
  "mk16-toxic": ammoDef("mk16-toxic", "profile", ["sniperRifle"], {
    damage: { dice: { count: 1, sides: 10 }, flat: 1, type: "impact" }, pen: { table: 2 },
    traits: { blast: 1, corrosive: true, toxic: 2 }, rangeDivisor: 2, accurateOff: true, // [Ц16][Ц18], Q-124
  }),
  "mk16-blind": ammoDef("mk16-blind", "profile", ["sniperRifle"], {
    damage: null, pen: { table: 0 }, traits: { blast: 5 }, blind: true, // [Ц17][Ц19]
  }),
});

/** Боеприпас по id каталога (или переданный объект — как есть, с проверкой).
 * @rule OW-COMBAT-AMMO-SPECIAL
 */
export function ammoById(id) {
  if (isObj(id)) return assertAmmo(id);
  const a = AMMO_CATALOG[id];
  if (!a) fail(`ammoById: неизвестный боеприпас ${id}`);
  return a;
}

/**
 * Совместимость загрузки (п. 1, порядок ревью Q-110/Q-124): (1) `weapon.noSpecialAmmo` →
 * `AMMO_SPECIAL_FORBIDDEN` **первым**, до тегов — `'all'` запрещает любой необычный боеприпас
 * (`madeFor` не учитывается: пистолет «Потрошитель» [Ц23], ракеты «Адский удар» [Ц21]);
 * `'exceptMadeFor'` — любой, кроме `ammo.madeFor` = id этого профиля («Кроты» [Ц22]); (2)
 * `ammo.fits ∩ weapon.tags ≠ ∅`, иначе `AMMO_TYPE`. Снайперская винтовка — по своим спискам [Ц20];
 * флотский пистолет — разрешено, но с чужими боеприпасами теряет «Разрывное» [Ц24] — `applyAmmo`.
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} p `{ weapon, ammo }` — `ammo` — id каталога или объект боеприпаса
 * @returns {{ok: boolean, code?: "AMMO_SPECIAL_FORBIDDEN"|"AMMO_TYPE"}}
 * @throws {RangeError} невалидные `weapon`/`ammo`
 */
export function canLoad(p) {
  p = optionalObject(p, "canLoad"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const weapon = assertWeapon(p.weapon);
  const ammo = ammoById(p.ammo);
  const forbid = weapon.noSpecialAmmo;
  if (forbid === "all") return { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }; // [Ц21][Ц23], до тегов
  if (forbid === "exceptMadeFor" && ammo.madeFor !== weapon.id) return { ok: false, code: "AMMO_SPECIAL_FORBIDDEN" }; // [Ц22]
  if (!ammo.fits.some((f) => weapon.tags.includes(f))) return { ok: false, code: "AMMO_TYPE" };
  return { ok: true };
}

/**
 * Один тип боеприпаса на магазин (п. 0, [Ц1]): магазин получает `special: ammoId | null`; попытка
 * зарядить второй тип (`loadSpecialAmmo(mag, другойId)`) — `ONE_SPECIAL_PER_MAG`; тот же тип —
 * no-op; `null` — разрядка поля. Эффекты двух типов не складываются.
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} mag магазин (`OW-COMBAT-AMMO` п. 0; `special` — ammoId | null)
 * @param {string|null} ammoId id боеприпаса каталога (или `null`)
 * @returns {{ok: boolean, code?: "ONE_SPECIAL_PER_MAG", mag?: object}} новый магазин с полем `special`
 * @throws {RangeError} `mag` не объект, `ammoId` не строка/null
 */
export function loadSpecialAmmo(mag, ammoId) {
  if (!isObj(mag)) fail(`mag должен быть объектом магазина: ${mag}`);
  if (ammoId !== null && !isStr(ammoId)) fail(`ammoId: ${ammoId} (строка или null)`);
  if (ammoId !== null && !AMMO_CATALOG[ammoId]) fail(`ammoId: ${ammoId} — нет в каталоге`);
  const current = mag.special ?? null;
  if (current !== null && !isStr(current)) fail(`mag.special: ${current} (строка | null)`);
  if (current !== null && ammoId !== null && current !== ammoId) return { ok: false, code: "ONE_SPECIAL_PER_MAG" }; // [Ц1]
  return { ok: true, mag: { ...mag, special: ammoId } };
}

/**
 * Профиль с боеприпасом (п. 2, тип `modifier`): порядок — профиль оружия (качество, улучшения) →
 * `applyAmmo` (D-045: изменения боеприпаса — изменения **профиля**). Урон — `damage.flat` (+`vsMachine`
 * — прибавка к `raw` по цели с «Машиной», до брони); тип — `damage.type`; ББ — `adds[]`/`floors[]`
 * `OW-COMBAT-PENETRATION`; «получает особенность, которая уже есть, — без изменений; теряет
 * отсутствующую — без изменений»; `magSize` («Вспышка» 1 — `OW-COMBAT-AMMO` п. 0, D-101 «а»);
 * `attackMod` — вклад в тест атаки (`OW-COMBAT-CIRCUMSTANCES`, предел ±60); `igniteMod`/`burningWpMod`
 * — моды тестов `OW-COMBAT-FIRE`; `onDamage`/`hitFlags` — данные для ONHIT/ARMOUR; `sprayJamFaces` —
 * `OW-COMBAT-JAMS` (чёрный прометий, D-070). Флотский пистолет ([Ц24]): `loseTearingForeign` — с чужим
 * боеприпасом (`ammo.id ≠ profile.nativeAmmo`) теряет «Разрывное».
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} profile профиль режима оружия
 * @param {object|string} ammo id каталога или объект боеприпаса (`kind: 'modifier'`)
 * @returns {{profile: object}} новый профиль (исходный не меняется)
 * @throws {RangeError} `ammo.kind ≠ 'modifier'`, невалидный профиль
 */
export function applyAmmo(profile, ammo) {
  if (!isObj(profile)) fail(`profile должен быть объектом профиля: ${profile}`);
  const a = ammoById(ammo);
  if (a.kind !== "modifier") fail(`applyAmmo: боеприпас ${a.id} — тип 'profile' (applyAmmoProfile)`);
  const m = optionalObject(a.mods, "ammo.mods"); // Q-263 (C-068): null/массив — RangeError, отсутствие — {}
  const p = { ...profile };
  if (!isObj(p.damage) && (m.damageFlat !== undefined || m.damageType !== undefined)) fail("profile.damage — объект { dice, flat, type }");
  if (isObj(p.damage) && p.damage.dice !== undefined) {
    if (!isObj(p.damage.dice)) fail("profile.damage.dice — объект { count, sides }");
    if (!Number.isInteger(p.damage.dice.count) || p.damage.dice.count < 0) fail("profile.damage.dice.count — целое >= 0");
    if (!Number.isInteger(p.damage.dice.sides) || p.damage.dice.sides < 1) fail("profile.damage.dice.sides — целое >= 1");
  }
  if (m.damageFlat !== undefined) p.damage = { ...p.damage, flat: (p.damage.flat ?? 0) + m.damageFlat };
  if (m.damageType !== undefined) p.damage = { ...p.damage, type: m.damageType };
  if (m.vsMachine !== undefined) p.vsMachine = (p.vsMachine ?? 0) + m.vsMachine;
  if (m.penAdds !== undefined) p.adds = [...optionalArray(p.adds, "profile.adds"), ...m.penAdds]; // Q-263 (C-068): null — RangeError
  if (m.penFloors !== undefined) p.floors = [...optionalArray(p.floors, "profile.floors"), ...m.penFloors]; // Q-263 (C-068): null — RangeError
  const add = optionalObject(m.add, "ammo.mods.add"); // Q-269 R6/C-077, D-148: add — необязательная запись; null — RangeError, отсутствие — без изменений
  for (const [k, v] of Object.entries(add)) {
    if (!TRAIT_KEYS.includes(k)) fail(`mods.add: неизвестная особенность ${k}`);
    if (p[k] !== undefined && p[k] !== null && p[k] !== false) { /* уже есть — без изменений (вывод п. 2) */ }
    else p[k] = v;
  }
  for (const k of optionalArray(m.remove, "ammo.mods.remove")) { // Q-269 R6/C-077, D-148: remove — необязательный string[]; null — RangeError
    if (!TRAIT_KEYS.includes(k)) fail(`mods.remove: неизвестная особенность ${k}`);
    if (p[k] !== undefined && p[k] !== null) delete p[k]; // теряет отсутствующую — без изменений (вывод п. 2)
  }
  if (m.attackMod !== undefined) p.attackMod = (p.attackMod ?? 0) + m.attackMod;
  if (m.magSize !== undefined) p.magSize = m.magSize;
  if (m.igniteMod !== undefined) p.igniteMod = (p.igniteMod ?? 0) + m.igniteMod;
  if (m.burningWpMod !== undefined) p.burningWpMod = (p.burningWpMod ?? 0) + m.burningWpMod;
  if (m.onDamage !== undefined) p.onDamage = m.onDamage;
  if (m.hitFlags !== undefined) p.hitFlags = [...new Set([...optionalArray(p.hitFlags, "profile.hitFlags"), ...m.hitFlags])]; // Q-263 (C-068): null — RangeError
  if (m.sprayJamFaces !== undefined) p.sprayJamFaces = m.sprayJamFaces;
  if (m.pointBlankFlame === true) p.pointBlankFlame = true;
  if (p.loseTearingForeign === true && p.tearing != null && a.id !== p.nativeAmmo) delete p.tearing; // [Ц24]
  return { profile: p };
}

/**
 * Боеприпас с собственным профилем (п. 3, Mk XVI [Ц16]): урон, ББ и доп. особенности берутся из
 * `ammo.damage`/`ammo.pen`/`ammo.traits`; особенности оружия («Точное» и пр.) сохраняются, если
 * боеприпас не снимает их. Токсичные [Ц18]: дальность ÷ 2 (половина **вверх**, D-045, ревью Q-124),
 * «Точное» не действует — `accurateOff: true` (ни бонус прицеливания, ни доп. кости —
 * `OW-COMBAT-QUALITY-DAMAGE`); ослепляющие [Ц17][Ц19]: `damage: null` — урона нет, «Взрыв (5)» —
 * тест Лов +10 каждому в 5 м, провал → `blind` на `blindRounds` (`OW-COMBAT-CONDITIONS` п. 2).
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} profile профиль оружия (с `range`)
 * @param {object|string} ammo id каталога или объект боеприпаса (`kind: 'profile'`)
 * @returns {{profile: object, range: number, accurateOff: boolean, blind: boolean}}
 * @throws {RangeError} `ammo.kind ≠ 'profile'`, нет `ammo.damage`-ключа, `profile.range` не число
 */
export function applyAmmoProfile(profile, ammo) {
  if (!isObj(profile)) fail(`profile должен быть объектом профиля: ${profile}`);
  const a = ammoById(ammo);
  if (a.kind !== "profile") fail(`applyAmmoProfile: боеприпас ${a.id} — тип 'modifier' (applyAmmo)`);
  if (!("damage" in a) || !isObj(a.pen)) fail(`ammo ${a.id}: тип 'profile' обязан нести damage и pen`);
  const p = { ...profile, damage: a.damage, pen: { ...a.pen }, ...a.traits }; // особенности боеприпаса поверх оружия
  if (a.accurateOff === true) delete p.accurate; // [Ц18]: «Точное» не действует
  if (typeof profile.range !== "number" || !Number.isFinite(profile.range) || profile.range <= 0) {
    fail(`profile.range: ${profile.range} (число > 0 — для дальности токсичных)`);
  }
  const range = a.rangeDivisor !== undefined ? Math.ceil(profile.range / a.rangeDivisor) : profile.range; // D-045: 87,5 → 88
  return { profile: p, range, accurateOff: a.accurateOff === true, blind: a.blind === true };
}

/**
 * Ослепляющие боеприпасы (п. 3, [Ц19], OW-CORE-DEGREES): раунды слепоты по ступеням провала теста
 * Ловкости +10 — `1 + ⌊dof / 10⌋` (dof 21 → 3, dof 10 → 2).
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {number} dof ступени провала (разность бросок − цель, ≥ 1)
 * @returns {number} раунды слепоты (≥ 1)
 * @throws {RangeError} `dof` не целое ≥ 1
 */
export function blindRounds(dof) {
  if (!Number.isInteger(dof) || dof < 1) fail(`dof: ${dof} (целое ≥ 1)`);
  return 1 + Math.floor(dof / 10);
}

/**
 * «Кровопийца» — попадание (п. 4, D-108 «а», [Ц8]): кровотечение (`OW-COMBAT-CONDITIONS` п. 1) **и**
 * метка `bloodletter { until: endOfCombat }` — только если попадание **нанесло урон** после брони и
 * БВ (`dealt > 0`, как «Токсичное» D-096 «д») и цель не «Демоническое» и не «Машина». Повторное
 * попадание метку не усиливает ([Ц8]), снова открывает остановленное кровотечение (новое попадание
 * — новый эффект); иммунитет к кровотечению метку не снимает (вывод п. 4).
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} p `{ dealt, demonic?, machine? }`
 * @returns {{bleeding: boolean, mark: boolean}}
 * @throws {RangeError} `dealt` не число ≥ 0, флаги не boolean
 */
export function bloodletterHit(p) {
  p = optionalObject(p, "bloodletterHit"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const { dealt } = p;
  if (typeof dealt !== "number" || !Number.isFinite(dealt) || dealt < 0) fail(`dealt: ${dealt} (число ≥ 0)`);
  const demonic = optionalBool(p.demonic, "p.demonic"); // Q-263 (C-068): null/строка — RangeError
  const machine = optionalBool(p.machine, "p.machine");
  const applies = dealt > 0 && demonic !== true && machine !== true;
  return { bleeding: applies, mark: applies };
}

/**
 * «Кровопийца» — прибавка к урону (п. 4, D-108 «б»): пока метка есть, **каждое попадание любой
 * атаки** по цели (любой атакующий, любое оружие) получает `raw + 2`; урон не от атак (огонь,
 * падение, вакуум — `fromAttack: false`) — без прибавки. «Последующие атаки» — начиная со
 * следующей: вызывающая сторона не передаёт `marked` попаданию, ставящему метку (другие попадания
 * той же очереди прибавки не получают). Метка логическая — прибавка не накапливается [Ц8].
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {number} raw урон до прибавки (после брони не считается — прибавка к `raw` попадания)
 * @param {object} p `{ marked, fromAttack? }`
 * @returns {number}
 * @throws {RangeError} `raw` не число ≥ 0, `marked`/`fromAttack` не boolean
 */
export function bloodletterRaw(raw, p) {
  p = optionalObject(p, "bloodletterRaw"); // Q-263 (C-068): null/массив — RangeError
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) fail(`raw: ${raw} (число ≥ 0)`);
  const fromAttack = optionalBool(p.fromAttack, "p.fromAttack", true); // Q-263 (C-068): null/строка — RangeError
  isBool(p.marked, "marked");
  return p.marked === true && fromAttack ? raw + 2 : raw;
}

/**
 * Трассирующие пули (п. 5, D-108 «в», [Ц13]): **длинная** очередь (в т. ч. огонь на подавление
 * длинной очередью — вывод) даёт `dos = dos₀ + ⌈dos₀ / 2⌉` от **исходных** ступеней теста атаки;
 * прибавка — ступени для всех целей (`OW-COMBAT-BURST-HITS`, таланты) и не зависит от других
 * прибавок («Шквал лазогня» и т. п. прибавляются сверху, кейс 19). Короткая очередь — без прибавки.
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {number} dos0 исходные ступени теста атаки (≥ 0)
 * @param {object} p `{ longBurst }`
 * @returns {number} ступени с прибавкой трассеров
 * @throws {RangeError} `dos0` не целое ≥ 0, `longBurst` не boolean
 */
export function tracerDos(dos0, p) {
  p = optionalObject(p, "tracerDos"); // Q-263 (C-068): null/массив — RangeError
  if (!Number.isInteger(dos0) || dos0 < 0) fail(`dos0: ${dos0} (целое ≥ 0)`);
  isBool(p.longBurst, "longBurst");
  return p.longBurst ? dos0 + Math.ceil(dos0 / 2) : dos0;
}

/**
 * «Огненное» трассеров (п. 2, [Ц13], D-108 «в»): только на дистанции «в упор»
 * (`OW-COMBAT-CIRCUMSTANCES` п. 1) — флаг особенности для ONHIT/поджога; на короткой дистанции и
 * дальше — нет (поджог предметов с большей дистанции — решение Мастера).
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} p `{ profile, pointBlank }`
 * @returns {boolean}
 * @throws {RangeError} `profile` не объект, `pointBlank` не boolean
 */
export function tracerFlame(p) {
  p = optionalObject(p, "tracerFlame"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(p.profile)) fail("profile должен быть объектом");
  isBool(p.pointBlank, "pointBlank");
  return p.profile.pointBlankFlame === true && p.pointBlank;
}

/**
 * Прибавка «Болтов "Буря"» (п. 2, [Ц2]): `vsMachine` — прибавка к `raw` попадания, если у цели
 * особенность «Машина» (до брони, `OW-COMBAT-DAMAGE`); по остальным целям — нет.
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {number} raw урон попадания (после flat профиля)
 * @param {object} p `{ profile, machine? }`
 * @returns {number} `raw` с прибавкой
 * @throws {RangeError} `raw` не число, `machine` не boolean
 */
export function vsMachineRaw(raw, p) {
  p = optionalObject(p, "vsMachineRaw"); // Q-263 (C-068): null/массив — RangeError
  if (typeof raw !== "number" || !Number.isFinite(raw) || raw < 0) fail(`raw: ${raw} (число ≥ 0)`);
  const machine = optionalBool(p.machine, "p.machine"); // Q-263 (C-068): null/строка — RangeError
  const bonus = (isObj(p.profile) && typeof p.profile.vsMachine === "number" && machine) ? p.profile.vsMachine : 0;
  return raw + bonus;
}

/**
 * Заряжен ли трассирующий магазин (п. 0, [Ц13]; ORDERS п. 2, ревью Q-161): магазин с примесью
 * трассеров считается трассирующим (вывод) — поле `special` = 'tracer'. Проверяется в момент
 * теста и только для **заряженного** магазина: запасной магазин трассеров в снаряжении не
 * считается (ORDERS п. 2).
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @rule OW-COMBAT-ORDERS
 * @param {object|null} [mag] заряженный магазин оружия (OW-COMBAT-AMMO п. 0, поле `special`)
 * @returns {boolean}
 * @throws {RangeError} `mag` не объект и не null/undefined
 */
export function magIsTracer(mag) {
  if (mag === undefined || mag === null) return false;
  if (!isObj(mag)) fail(`mag должен быть объектом магазина или null: ${mag}`);
  // special — строка или null (магазин без особого боеприпаса, OW-COMBAT-AMMO п. 0)
  if (mag.special !== undefined && mag.special !== null && typeof mag.special !== "string") fail(`mag.special должен быть строкой или null: ${String(mag.special)}`);
  return mag.special === "tracer";
}

/**
 * Моды тестов `OW-COMBAT-FIRE` от боеприпаса (п. 2, [Ц14]): `igniteMod` — к тесту на возгорание
 * (алхимический прометий −10); `wpMods` — список к тесту Силы Воли горящего (алхимический прометий
 * −20 — `burningTurn` вход `wpMods`). Без боеприпасных модов — нули/пустой список.
 * @rule OW-COMBAT-AMMO-SPECIAL
 * @param {object} profile применённый профиль (`applyAmmo`)
 * @returns {{igniteMod: number, wpMods: number[]}}
 * @throws {RangeError} `profile` не объект
 */
export function fireMods(profile) {
  if (!isObj(profile)) fail("profile должен быть объектом");
  return {
    igniteMod: typeof profile.igniteMod === "number" ? profile.igniteMod : 0,
    wpMods: typeof profile.burningWpMod === "number" ? [profile.burningWpMod] : [],
  };
}
