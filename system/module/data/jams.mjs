/**
 * Осечки, перегрев, неразорвавшиеся снаряды, отказ цепного и силового оружия, снятие осечки (OW-COMBAT-JAMS).
 * Единственный владелец исхода осечки (`forcedMiss`, `noDamage`), перегрева и отказа питания (п. 7).
 * Пороги очередей 94–00 проверяет `OW-COMBAT-BURST-HITS` — вызывающая сторона вызывает её с нейтральными
 * входами осечки (`reliable: true, unreliable: false`) и игнорирует её `jammed`; порог одиночного выстрела
 * 96–00, «Надёжное»/«Ненадёжное»/качество, перегрев, снаряды и снятие осечки — здесь.
 * Порядок атаки: бросок теста → `resolveJam` → при `forcedMiss` попаданий 0 → иначе `actionHits`/`burstHits`.
 * Ошибки правил — коды (`NOT_JAMMED`, `SEIZED`, `ALREADY_TRIED`, `ONCE_PER_ROUND`, `REQUIREMENT`,
 * `TEST_FAILED`, `INTEGRATED_CONNECTED`, `OVERHEATED`), ошибки данных — `RangeError`.
 */
import { rawDamage } from "./damage.mjs";
import { resolveArmourHit } from "./armour.mjs";
import { optionalArray, optionalObject, optionalBool, requireBool, requireObject, show } from "./validate.mjs";

const QUALITIES = ["poor", "common", "good", "best"];
const INTEGRATED = ["connected", "disconnected"];
const EXPLOSIVE = ["grenade", "launcher"];
const POWERED = ["chain", "power"];
const DAMAGE_TYPES = new Set(["impact", "rending", "explosive", "energy"]);
const AMMO_LOSS = new Set(["all", "none"]);

/** Порог осечки одиночного выстрела [Ц1]. */
const SINGLE_JAM = 96;
/** Порог осечки очереди [Ц3] (у BURST-HITS тот же; здесь — для собранного порога). */
const BURST_JAM = 94;
/** Порог «Ненадёжного» [Ц5]. */
const UNRELIABLE_JAM = 91;
/** «Надёжное» осечка — только немодифицированный 00 (D-034) [Ц4]. */
const RELIABLE_JAM = 100;
/** Порог перегрева [Ц9]. */
const OVERHEAT_HEAT = 91;
/** Порог перегрева у «Посвящённого техника» и «Знатока плазменного» [Ц18][Ц19]. */
const NARROWED_OVERHEAT = 96;
/** Порог отказа питания цепного/силового оружия (D-058) [Ц26][Ц27]. */
const POWERED_FAILURE = 96;
/** Порог детонации «Железоточца» (D-064) [Ц13]. */
const ACID_DETONATION = 7;
/** Дальность действия приказа «Чти оружие своё» [Ц20]. */
const ORDER_RANGE = 5;

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;
const intGte = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${show(v)}`); return v; };

/** Бросок грани через инъекцию rng ∈ [0, 1). */
function die(rng, sides, name) {
  if (typeof rng !== "function") fail(`${name}: нужен rng (функция-инъекция случайности)`);
  const x = rng();
  // show(x): шаблонная интерполяция Symbol/объектов бросает TypeError ещё при построении
  // сообщения — сообщение обязано собираться всегда, а падать должен сам fail (D-156, Q-281,
  // D-157 п. 2: ${v} и String(v) для входных значений запрещены)
  if (!Number.isFinite(x) || x < 0 || x >= 1) fail(`${name}: rng() должен быть в [0, 1): ${show(x)}`);
  return 1 + Math.floor(x * sides);
}

/** Форма профиля урона (ревью 6): `null` или `{ dice: { count, sides }, flat, type }`. */
function assertDamageProfile(damage, name) {
  if (damage === undefined || damage === null) return;
  if (typeof damage !== "object" || Array.isArray(damage)) fail(`${name}: объект { dice: { count, sides }, flat, type } или null (строка вида «2к10 В» не допускается)`);
  const dice = damage.dice;
  if (!dice || typeof dice !== "object" || Array.isArray(dice)) fail(`${name}: нужен dice { count, sides }`);
  intGte(dice.count, `${name}.dice.count`, 1);
  intGte(dice.sides, `${name}.dice.sides`, 1);
  if (!Number.isInteger(damage.flat)) fail(`${name}.flat должен быть целым: ${show(damage.flat)}`);
  if (!DAMAGE_TYPES.has(damage.type)) fail(`${name}.type: ${show(damage.type)} (impact | rending | explosive | energy)`);
}

/** Полный профиль снаряда/гранаты (п. 2.5, контракт взрыва): `{ id, damage, pen, blast, traits[] }`. */
function assertAmmoProfile(ammo) {
  if (!ammo || typeof ammo !== "object" || Array.isArray(ammo)) fail("ammoProfile — объект { id, damage, pen, blast, traits[] }");
  if (!isStr(ammo.id)) fail("ammoProfile.id — непустая строка");
  // Q-266 R1: полный профиль (OW-COMBAT-JAMS п. 2.5) — все пять полей заданы (damage/blast — хотя бы null,
  // damage не undefined); отсутствие обязательного поля нельзя трактовать как допустимое (D-146)
  if (ammo.damage === undefined || !Object.hasOwn(ammo, "damage")
    || ammo.blast === undefined || !Object.hasOwn(ammo, "blast")
    || ammo.pen === undefined || ammo.traits === undefined) {
    fail("ammoProfile — полный профиль { id, damage, pen, blast, traits[] }: все поля заданы (damage/blast — хотя бы null)");
  }
  if (ammo.damage !== null) assertDamageProfile(ammo.damage, "ammoProfile.damage");
  if (ammo.blast !== null && (!Number.isInteger(ammo.blast) || ammo.blast < 0)) fail(`ammoProfile.blast — рейтинг «Взрыва» или null: ${show(ammo.blast)}`);
  intGte(ammo.pen, "ammoProfile.pen", 0); // п. 0: null — RangeError
  if (!Array.isArray(ammo.traits) || !ammo.traits.every(isStr)) fail("ammoProfile.traits — массив строк");
}

/** Сохранённая осечка на оружии (п. 2, «Долговечное состояние»). */
function assertJamObj(jam) {
  if (!jam || typeof jam !== "object" || Array.isArray(jam)) fail("jam — объект { weaponId, source, ammoLossOnClear }");
  if (!isStr(jam.weaponId)) fail("jam.weaponId — непустая строка");
  if (!isStr(jam.source)) fail("jam.source — непустая строка");
  if (!AMMO_LOSS.has(jam.ammoLossOnClear)) fail(`jam.ammoLossOnClear: ${show(jam.ammoLossOnClear)} (all | none)`);
}

/** Форма входа `weapon` (п. 0) для `resolveJam`/`jamConsequences`/`applyJam`/`overheatEffect`. */
function assertWeapon(w) {
  if (!w || typeof w !== "object" || Array.isArray(w)) fail("weapon должен быть объектом");
  if (!isStr(w.id)) fail("weapon.id — непустая строка");
  for (const k of ["reliable", "unreliable", "overheats", "sensitive", "acid", "stub", "plasma"]) optionalBool(w[k], `weapon.${k}`);
  if (w.quality !== undefined && !QUALITIES.includes(w.quality)) fail(`weapon.quality: ${show(w.quality)} (${QUALITIES.join("|")})`);
  if (w.integrated !== undefined && w.integrated !== null && !INTEGRATED.includes(w.integrated)) fail(`weapon.integrated: ${show(w.integrated)} (null | connected | disconnected)`);
  if (w.explosive !== undefined && w.explosive !== null && !EXPLOSIVE.includes(w.explosive)) fail(`weapon.explosive: ${show(w.explosive)} (null | grenade | launcher)`);
  if (w.powered !== undefined && w.powered !== null && !POWERED.includes(w.powered)) fail(`weapon.powered: ${show(w.powered)} (null | chain | power)`);
  if (w.acid === true && !EXPLOSIVE.includes(w.explosive)) fail("acid без explosive — ошибка данных («Железоточец» — тип снаряда)");
  if (w.sprayJamFaces !== undefined && w.sprayJamFaces !== null
    && !(Array.isArray(w.sprayJamFaces) && w.sprayJamFaces.length === 2 && w.sprayJamFaces[0] === 8 && w.sprayJamFaces[1] === 9)) {
    fail("weapon.sprayJamFaces — null (по умолчанию) или [8, 9] (чёрный прометий)");
  }
  if (w.explosive != null) {
    if (w.ammoProfile === undefined || w.ammoProfile === null) fail("explosive: нужен ammoProfile — полный профиль заряженного снаряда (п. 2.5)");
    assertAmmoProfile(w.ammoProfile);
  }
  assertDamageProfile(w.damage, "weapon.damage");
  // Q-263 п. 3 (C-071, ответ аналитика в отчёте C-067): fallbackProfile — необязательная запись;
  // явный null и массив — RangeError (null ≠ «нет запасного профиля» — для этого просто не задаётся)
  if (w.fallbackProfile !== undefined) {
    requireObject(w.fallbackProfile, "weapon.fallbackProfile");
    // D-156 (Q-281): значения Record<string, string|number|boolean|null> — undefined вне JSDoc,
    // неверная форма входа, а не молчаливое «нет значения»
    for (const [k, v] of Object.entries(w.fallbackProfile)) {
      if (v !== null && typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") {
        fail(`weapon.fallbackProfile.${k}: string|number|boolean|null (JSDoc Record): ${show(v)}`);
      }
    }
  }
  if (w.jam !== undefined && w.jam !== null) assertJamObj(w.jam);
}

/**
 * Профиль урона (п. 0): `{ dice: { count, sides }, flat, type }`; «нет профиля» — `null`
 * (объявляется в `@param` конкретной функции, `assertDamageProfile`).
 * @typedef {{dice: {count: number, sides: number}, flat: number, type: 'impact'|'rending'|'explosive'|'energy'}} DamageProfile
 */

/**
 * Полный профиль снаряда/гранаты (п. 2.5): все пять полей заданы (`damage`/`blast` — хотя бы `null`).
 * @typedef {{id: string, damage: DamageProfile|null, pen: number, blast: number|null, traits: Array<string>}} AmmoProfile
 */

/**
 * Сохранённая осечка на оружии (п. 2, «Долговечное состояние»).
 * @typedef {{weaponId: string, source: string, ammoLossOnClear: 'all'|'none'}} JamObj
 */

/**
 * Форма `grants` (п. 0): флаги грантов и остаток масла; необязательные поля проверяет `assertGrants`.
 * @typedef {{initiatedMaintenance?: boolean, plasmaExpertise?: boolean, stubExpertise?: boolean, jamOnMiss?: boolean, technicalKnock?: boolean, symbolOfSanctity?: boolean, makeItWork?: boolean, holyOilShotsLeft?: number}} Grants
 */

/**
 * Форма `traitChanges` (п. 0, шаг 4): `op ∈ {remove, add, degrade}`, `trait` — только у remove/add.
 * @typedef {{op: 'remove', trait: 'reliable'|'unreliable', source?: string}|{op: 'add', trait: 'reliable'|'unreliable', source?: string}|{op: 'degrade', source?: string}} TraitChange
 */

/**
 * Форма входа `weapon` (п. 0) для `resolveJam`/`jamConsequences`/`applyJam`: проверяет `assertWeapon`
 * (профиль урона обязателен у `overheatEffect` — там `damage` без `?`, п. 2.6).
 * @typedef {{id: string, damage?: DamageProfile|null, reliable?: boolean, unreliable?: boolean, overheats?: boolean, sensitive?: boolean, acid?: boolean, stub?: boolean, plasma?: boolean, quality?: 'poor'|'common'|'good'|'best', integrated?: 'connected'|'disconnected'|null, explosive?: 'grenade'|'launcher'|null, powered?: 'chain'|'power'|null, sprayJamFaces?: Array<8|9>|null, ammoProfile?: AmmoProfile, fallbackProfile?: Record<string, string|number|boolean|null>, jam?: JamObj|null}} Weapon
 */


/** Форма входа `grants` (п. 0). */
function assertGrants(g) {
  g = optionalObject(g, "grants"); // п. 0: отсутствие → {}, явный null/массив/примитив — RangeError
  if (typeof g !== "object" || Array.isArray(g)) fail("grants должен быть объектом");
  for (const k of ["initiatedMaintenance", "plasmaExpertise", "stubExpertise", "jamOnMiss", "technicalKnock", "symbolOfSanctity", "makeItWork"]) {
    optionalBool(g[k], `grants.${k}`);
  }
  if (g.holyOilShotsLeft !== undefined && (!Number.isInteger(g.holyOilShotsLeft) || g.holyOilShotsLeft < 0)) {
    fail(`grants.holyOilShotsLeft должен быть целым ≥ 0: ${show(g.holyOilShotsLeft)}`);
  }
  return g;
}

/** Форма `traitChanges` (п. 0, шаг 4): op ∈ {remove, add, degrade}, trait — только у remove/add. */
function assertTraitChanges(list) {
  if (!Array.isArray(list)) fail("traitChanges — массив");
  for (const tc of list) {
    if (!tc || typeof tc !== "object" || Array.isArray(tc)) fail("traitChanges: элемент — объект { op, trait?, source? }"); // Q-281 §3 (C-088): формализация карточки OW-COMBAT-JAMS.md:282 — source?
    if (!["remove", "add", "degrade"].includes(tc.op)) fail(`traitChanges.op: ${show(tc.op)} (remove | add | degrade)`);
    if (tc.op === "degrade") {
      if (tc.trait !== undefined) fail("traitChanges: у degrade trait не задаётся");
    } else if (tc.trait !== "reliable" && tc.trait !== "unreliable") {
      fail(`traitChanges.trait: ${show(tc.trait)} (reliable | unreliable)`);
    }
    if (tc.source !== undefined && !isStr(tc.source)) fail("traitChanges.source — непустая строка");
  }
}

/**
 * Действующие флаги осечки (п. 1). Особенность у оружия только одна [Ц34]: шаги строго по порядку —
 * профиль режима и выданное до качества (шаги 0–0а, «А ну работай!» до качества, D-064 [Ц36]) →
 * качество poor/good/best [Ц6][Ц7][Ц8] — только у дистанционного оружия (`weapon.melee: true` — шаги 1–3 пропускаются, Q-147/кейс 73) → изменения после качества (`traitChanges`, батарея из огня
 * [Ц35]; снятое качеством не восстанавливается) → «осечка при каждом промахе» от грантов [Ц15].
 * Одновременно reliable и unreliable после шагов 0–5 — ошибка данных.
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/06 Арсенал/05 Качество снаряжения.md — с. 162–163: низкое/хорошее/высшее качество
 * @see Only War — Книга правил/14 Часто задаваемые вопросы/Часто задаваемые вопросы.md — с. 397: особенность всегда одна
 * @param {{reliable?: boolean, unreliable?: boolean, melee?: boolean, quality?: 'poor'|'common'|'good'|'best'}} weapon профиль режима и итоговое качество (шаги 0–3)
 * @param {Grants} [grants]
 * @param {Array<TraitChange>} [traitChanges]
 * @returns {{reliable: boolean, unreliable: boolean, jamOnMiss: boolean, neverJam: boolean, neverOverheat: boolean}}
 * @throws {RangeError} неверная форма входа, оба флага одновременно
 */
export function effectiveJamTraits(weapon, grants = {}, traitChanges = []) {
  if (!weapon || typeof weapon !== "object" || Array.isArray(weapon)) fail("weapon должен быть объектом");
  const g = assertGrants(grants);
  assertTraitChanges(traitChanges);
  for (const k of ["reliable", "unreliable"]) optionalBool(weapon[k], `weapon.${k}`);
  optionalBool(weapon.melee, "weapon.melee"); // признак оружия ББ; resolveJam с kind: 'melee' передаёт его сам
  if (weapon.quality !== undefined && !QUALITIES.includes(weapon.quality)) fail(`weapon.quality: ${show(weapon.quality)}`);
  let reliable = weapon.reliable ?? false; // шаг 0: профиль режима и выданное до качества
  let unreliable = weapon.unreliable ?? false;
  let jamOnMiss = false;
  let neverJam = false;
  let neverOverheat = false;
  if (g.makeItWork === true) unreliable = false; // шаг 0а: «А ну работай!» до качества (D-064)
  const quality = weapon.quality ?? "common";
  if (weapon.melee === true) {
    // шаги 1–3 пропускаются: у оружия ближнего боя качество на осечки не влияет
    // (у силового или огненного оружия ББ высшего качества перегрев действует как обычно; Q-147, кейс 73)
  } else if (quality === "poor") { // шаг 1
    if (unreliable) jamOnMiss = true;
    else if (reliable) { reliable = false; unreliable = true; } // D-061
    else unreliable = true;
  } else if (quality === "good") { // шаг 2
    if (unreliable) unreliable = false;
    else reliable = true;
  } else if (quality === "best") { // шаг 3
    neverJam = true;
    neverOverheat = true;
  }
  for (const tc of traitChanges) { // шаг 4: изменения после качества
    if (tc.op === "remove") {
      if (tc.trait === "reliable") reliable = false;
      else unreliable = false;
    } else if (tc.op === "add") {
      if (tc.trait === "reliable") reliable = true;
      else unreliable = true;
    } else if (reliable) reliable = false; // degrade (батарея из огня): особенность одна [Ц34]
    else unreliable = true;
  }
  if (g.jamOnMiss === true) jamOnMiss = true; // шаг 5: «Злосчастие», мороз
  if (reliable && unreliable) fail("reliable и unreliable одновременно после п. 1 — ошибка данных");
  return { reliable, unreliable, jamOnMiss, neverJam, neverOverheat };
}

/** Порог перегрева (п. 2.6): сужается «Знатоком плазменного» [Ц18] и «Посвящённым техником» [Ц19]. */
function overheatFlag(weapon, traits, grants, kind, roll, jamOccurred) {
  if (weapon.overheats !== true || kind === "spray" || traits.neverOverheat === true) return false;
  let oh = roll >= OVERHEAT_HEAT;
  if (oh && grants.plasmaExpertise === true) oh = roll >= NARROWED_OVERHEAT || jamOccurred;
  if (oh && grants.initiatedMaintenance === true) oh = roll >= NARROWED_OVERHEAT;
  return oh;
}

/** Отказ питания цепного/силового оружия (п. 5): опция мира, порог 96, техник — 100. */
function poweredFlag(weapon, grants, settings, roll) {
  if (settings?.poweredMeleeFailure !== true) return false;
  if (weapon.powered !== "chain" && weapon.powered !== "power") return false;
  return roll >= (grants.initiatedMaintenance === true ? RELIABLE_JAM : POWERED_FAILURE);
}

/**
 * Последствия осечки (п. 2.4) — общие для осечки атаки (`resolveJam`) и внешней (`applyJam`, kind `'external'`):
 * промах/отмена урона (кроме `external`), подключённое интегрированное — усталость вместо заклинивания [Ц24],
 * отключённое — потеря всего боезапаса сразу [Ц25], прочее — заклинивание; «Чувствительное» — к10 при `jammed` [Ц23].
 * @rule OW-COMBAT-JAMS
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/14 Дистанционное оружие.md — интегрированное оружие: усталость и боезапас
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/29 Создание модели.md — «Чувствительное»
 * @param {Weapon} weapon
 * @param {'single'|'burst'|'spray'|'external'} kind
 * @param {() => number} [rng] — нужен при `weapon.sensitive` и `jammed`
 * @returns {{forcedMiss: boolean, noDamage: boolean, jammed: boolean, fatigue: number, ammoLostNow: string|null, seized: boolean}}
 * @throws {RangeError} неверная форма входа, `rng` не функция при броске
 */
export function jamConsequences(weapon, kind, rng) {
  if (!["single", "burst", "spray", "external"].includes(kind)) fail(`jamConsequences: kind ${show(kind)}`);
  assertWeapon(weapon);
  // D-149 (C-080): заданный rng — форма входа (JSDoc «нужен при sensitive и jammed» описывает,
  // когда используется, не тип); неверная форма не «тихо» принимается путём без броска
  if (rng !== undefined && typeof rng !== "function") fail(`jamConsequences: rng — функция-инъекция случайности: ${show(rng)}`);
  const res = { forcedMiss: false, noDamage: false, jammed: false, fatigue: 0, ammoLostNow: null, seized: false };
  if (kind !== "external") {
    if (kind === "spray") res.noDamage = true; // выстрел не наносит урона ни одной цели (D-060)
    else res.forcedMiss = true; // автоматический промах при любой цели [Ц1], D-014
  }
  if (weapon.integrated === "connected") res.fatigue = 1; // вместо осечки — усталость, боезапас не теряется
  else {
    res.jammed = true;
    if (weapon.integrated === "disconnected") res.ammoLostNow = "all";
  }
  if (res.jammed && weapon.sensitive === true && die(rng, 10, "к10 «Чувствительного»") === 1) res.seized = true;
  return res;
}

/**
 * Проверка осечки и перегрева (п. 2). Единственный владелец исхода: `jammed` (+ сохраняемая осечка `jam`),
 * `forcedMiss` (обычный промах вместо осечки), `noDamage`, перегрев, неразорвавшийся снаряд, отказ питания.
 * Осечка сравнивается с немодифицированным броском [Ц1][Ц4]; защита — высшее качество и масло (п. 2.3);
 * перегрев не зависит от исхода теста и осечки (D-058). Урон эта карточка не бросает — профиль взрыва
 * передаётся владельцу (`detonation.ammo`), половина — `detonationRaw`.
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/08 Бой/Боевые условия/Осечки.md — с. 246: порог 96–00, автоматический промах
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Перегревающееся (Overheats).md — с. 166: перегрев на 91+
 * @see Only War — Книга правил/06 Арсенал/16 Гранаты, ракеты и мины.md — с. 178–180: неразорвавшиеся снаряды (к10, D-058)
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/12 Гранаты, ракеты и мины.md — «Железоточец» (D-064)
 * @param {{kind: 'single', roll: number, testSuccess: boolean, weapon: Weapon, grants?: Grants, traitChanges?: Array<TraitChange>, shooterId?: string, ammoSpent?: number, rng?: () => number, settings?: {poweredMeleeFailure?: boolean}}|{kind: 'burst', roll: number, testSuccess: boolean, weapon: Weapon, grants?: Grants, traitChanges?: Array<TraitChange>, shooterId?: string, ammoSpent?: number, rng?: () => number, settings?: {poweredMeleeFailure?: boolean}}|{kind: 'spray', weapon: Weapon, sprayDice?: Array<number>, grants?: Grants, traitChanges?: Array<TraitChange>, shooterId?: string, ammoSpent?: number, rng?: () => number, settings?: {poweredMeleeFailure?: boolean}}|{kind: 'melee', roll: number, weapon: Weapon, grants?: Grants, traitChanges?: Array<TraitChange>, rng?: () => number, settings?: {poweredMeleeFailure?: boolean}}} ctx — размеченное объединение по `kind` (D-153 п. 1): `roll` обязателен для single/burst/melee (у «Распыляющего» броска на попадание нет), `testSuccess` — для single/burst, `sprayDice` — только в ветке spray, `shooterId` — при `weapon.explosive` (условие на вложении — вне поля-литерала)
 * @returns {{jammed: boolean, jam: object|null, forcedMiss: boolean, noDamage: boolean, overheat: boolean, fatigue: number,
 *   ammoLostNow: string|null, dud: 'dud'|'detonate'|'barrel'|null, detonation: object|null, itemLost: boolean,
 *   destroyed: boolean, seized: boolean, poweredFailure: boolean, holyOilShotsLeft: number|null, events: object[]}}
 * @throws {RangeError} ошибки данных (п. «Ошибки данных» карточки)
 */
export function resolveJam(ctx) {
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) fail("ctx должен быть объектом");
  const { kind, weapon } = ctx;
  if (!["single", "burst", "spray", "melee"].includes(kind)) fail(`kind: ${show(kind)} (single | burst | spray | melee)`);
  if (kind !== "spray") {
    if (!Number.isInteger(ctx.roll) || ctx.roll < 1 || ctx.roll > 100) fail(`roll должен быть целым 1–100: ${show(ctx.roll)}`);
  } else if (ctx.roll !== undefined && (!Number.isInteger(ctx.roll) || ctx.roll < 1 || ctx.roll > 100)) {
    fail(`roll должен быть целым 1–100: ${show(ctx.roll)}`); // у «Распыляющего» броска на попадание нет — roll не задаётся
  }
  assertWeapon(weapon);
  const grants = assertGrants(ctx.grants);
  const traitChanges = optionalArray(ctx.traitChanges, "ctx.traitChanges"); // п. 0: отсутствие → [], null/запись — RangeError
  assertTraitChanges(traitChanges);
  // D-149 (C-080): заданный rng — форма входа до семантического возврата melee (п. 2.1)
  if (ctx.rng !== undefined && typeof ctx.rng !== "function") fail(`resolveJam: rng — функция-инъекция случайности: ${show(ctx.rng)}`);
  const settings = optionalObject(ctx.settings, "ctx.settings"); // п. 0: отсутствие → {}, null/массив — RangeError
  optionalBool(settings.poweredMeleeFailure, "settings.poweredMeleeFailure");
  if (kind === "spray") {
    if (!Array.isArray(ctx.sprayDice) || !ctx.sprayDice.every((x) => Number.isInteger(x) && x >= 1 && x <= 10)) {
      fail("kind spray: sprayDice — массив натуральных граней костей урона 1–10");
    }
  }
  if (weapon.sprayJamFaces != null && kind !== "spray") fail("sprayJamFaces задаётся только у «Распыляющего» (kind: spray)");
  if (kind === "single" || kind === "burst") {
    if (typeof ctx.testSuccess !== "boolean") fail("testSuccess (boolean) обязателен для single/burst — исход теста без учёта осечки");
  }
  if (weapon.explosive != null && !isStr(ctx.shooterId)) fail("explosive: нужен ctx.shooterId (центр взрыва)");
  const ammoSpent = ctx.ammoSpent === undefined ? (kind === "melee" ? 0 : 1) : ctx.ammoSpent; // п. 0: null — RangeError (intGte ниже)
  intGte(ammoSpent, "ammoSpent", 0);
  const oilStart = grants.holyOilShotsLeft ?? 0; // остаток защиты маслом на начало атаки (п. 2.3)
  const traits = effectiveJamTraits(kind === "melee" ? { ...weapon, melee: true } : weapon, grants, traitChanges);
  const out = {
    jammed: false, jam: null, forcedMiss: false, noDamage: false, overheat: false, fatigue: 0,
    ammoLostNow: null, dud: null, detonation: null, itemLost: false, destroyed: false, seized: false,
    poweredFailure: false, holyOilShotsLeft: null, events: [],
  };

  if (kind === "melee") { // п. 2.1: осечек нет — только перегрев и отказ питания
    out.overheat = overheatFlag(weapon, traits, grants, kind, ctx.roll, false);
    if (out.overheat) out.events.push({ type: "overheat", weaponId: weapon.id });
    out.poweredFailure = poweredFlag(weapon, grants, settings, ctx.roll);
    if (out.poweredFailure) out.events.push({ type: "poweredFailure", weaponId: weapon.id });
    out.holyOilShotsLeft = oilStart > 0 ? oilStart : null; // выстрелов нет — масло не списывается
    return out;
  }

  // п. 2.2: сырая осечка
  let jamRaw;
  if (kind === "spray") {
    const faces = weapon.sprayJamFaces ?? [9]; // «живая» 9; чёрный прометий — 8 и 9 даже у «Надёжного» (D-070) [Ц38]
    jamRaw = (weapon.sprayJamFaces != null || traits.reliable !== true) && ctx.sprayDice.some((x) => faces.includes(x));
  } else {
    let threshold = traits.reliable ? RELIABLE_JAM : traits.unreliable ? UNRELIABLE_JAM : kind === "burst" ? BURST_JAM : SINGLE_JAM;
    if (grants.initiatedMaintenance === true) threshold = RELIABLE_JAM; // «Посвящённый техник» (D-060) [Ц19]
    jamRaw = ctx.roll >= threshold || (traits.jamOnMiss === true && ctx.testSuccess === false); // [Ц6][Ц15], D-060
  }

  // п. 2.3: защита высшим качеством и маслом
  let jamOccurred = false;
  if (jamRaw && (traits.neverJam === true || oilStart > 0)) {
    if (kind !== "spray") out.forcedMiss = true; // обычный промах; у распыляющего урон наносится как обычно (D-061)
  } else if (jamRaw) {
    jamOccurred = true;
  }

  if (jamOccurred) {
    out.events.push({ type: "jam", weaponId: weapon.id, source: "attack" });
    const cons = jamConsequences(weapon, kind, ctx.rng); // п. 2.4
    Object.assign(out, {
      forcedMiss: cons.forcedMiss, noDamage: cons.noDamage, jammed: cons.jammed,
      fatigue: cons.fatigue, ammoLostNow: cons.ammoLostNow, seized: cons.seized,
    });
    if (out.jammed) out.jam = { weaponId: weapon.id, source: "attack", ammoLossOnClear: "all" };
    // п. 2.5: неразорвавшиеся снаряды (к10 — опечатка «к100» в книге, D-058); результат заменяет jammed п. 2.4
    if (weapon.explosive != null && weapon.integrated == null) {
      const roll10 = die(ctx.rng, 10, "к10 неразорвавшегося снаряда");
      const threshold = weapon.acid === true ? ACID_DETONATION : 10; // «Железоточец» — и рукой, и в гранатомёте (D-064) [Ц13]
      if (roll10 < threshold) {
        out.dud = "dud";
        if (weapon.explosive === "grenade") { out.jammed = false; out.itemLost = true; } // заклинивать нечему
      } else {
        out.dud = weapon.explosive === "grenade" ? "detonate" : "barrel";
        out.detonation = { centre: "shooter", shooterId: ctx.shooterId, ammo: weapon.ammoProfile, halve: weapon.explosive === "launcher" };
        if (weapon.explosive === "grenade") { out.jammed = false; out.itemLost = true; }
        else { out.destroyed = true; out.jammed = false; } // взрыв в стволе вполсилы, оружие в негодность [Ц12]
      }
      out.events.push({ type: "dud", weaponId: weapon.id });
    }
    if (out.jammed !== true) out.jam = null; // осечка хранится, пока оружие заклинило
  }

  // п. 2.6: перегрев — независимо от исхода теста и осечки (D-058)
  out.overheat = overheatFlag(weapon, traits, grants, kind, ctx.roll, jamOccurred);
  if (out.overheat) out.events.push({ type: "overheat", weaponId: weapon.id });

  // п. 2.3: масло списывается после каждой атаки по израсходованным патронам (D-059)
  out.holyOilShotsLeft = oilStart > 0 ? Math.max(0, oilStart - ammoSpent) : null;
  return out;
}

/**
 * Урон взрыва вполсилы (п. 2.5): `ceil(rolled / 2)` у детонации в стволе, иначе как брошено.
 * Вызывается владельцем взрыва после броска урона профиля (`OW-COMBAT-DAMAGE` шаги 1–2).
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/06 Арсенал/16 Гранаты, ракеты и мины.md — с. 178: взрывается вполсилы в стволе
 * @param {{ammo: {damage: DamageProfile}, halve: boolean}} detonation выход `resolveJam`
 * @param {number} rolled брошенный урон профиля
 * @returns {number}
 * @throws {RangeError} у профиля `damage: null` (бросок урона не делается) или неверная форма входа
 */
export function detonationRaw(detonation, rolled) {
  if (!detonation || typeof detonation !== "object" || Array.isArray(detonation)) fail("detonation — объект выхода resolveJam");
  const ammo = detonation.ammo;
  if (!ammo || typeof ammo !== "object" || Array.isArray(ammo)) fail("detonation.ammo — профиль снаряда");
  if (ammo.damage === undefined || ammo.damage === null) fail("detonationRaw: у профиля снаряда damage: null — бросок урона не делается");
  assertDamageProfile(ammo.damage, "ammo.damage");
  // D-149 (C-080): halve — обязательный boolean (JSDoc без «?»; карточка п. 2.7: detonation
  // всегда с halve — true «barrel» / false «detonate»); отсутствие — неверная форма
  if (typeof detonation.halve !== "boolean") fail(`detonation.halve должен быть boolean: ${show(detonation.halve)}`);
  intGte(rolled, "rolled", 0);
  return detonation.halve === true ? Math.ceil(rolled / 2) : rolled;
}

/**
 * Особое попадание от перегрева (п. 3): бросок оружия — урона нет (подключённое интегрированное бросить
 * нельзя [Ц32] — код `INTEGRATED_CONNECTED`, урон наносится); иначе особое попадание в стрелка — рука
 * (одноручное — `holdingArm`, двуручное — случайно 50/50), урон профиля **с модификаторами режима**
 * («Максимальный режим» +1к10 [Ц10]) без бонуса Силы, ББ 0, праведного гнева и прочих особенностей нет;
 * обмотки плазмомётчика вычитают 1к10 до ОБ и БВ [Ц31], D-060. Дальше — общий маршрут `OW-COMBAT-ARMOUR`
 * (укрытие игнорируется: оно не стоит между оружием и рукой стрелка); `dealtTotal` записывает в раны
 * `OW-CHAR-WOUNDS`, гнев не проверяется. Остывание: атаковать нельзя до начала раунда `round + 2` [Ц9].
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Перегревающееся (Overheats).md — с. 166: урон в руку, бросок оружия, остывание
 * @see Only War — Дополнения/Братья по оружию/03 Жизнь гвардейца/25 Доспехи.md — обмотки: −1к10
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/14 Дистанционное оружие.md — подключённое интегрированное не бросается
 * @param {{weapon: {id: string, damage: DamageProfile, reliable?: boolean, unreliable?: boolean, overheats?: boolean, sensitive?: boolean, acid?: boolean, stub?: boolean, plasma?: boolean, quality?: 'poor'|'common'|'good'|'best', integrated?: 'connected'|'disconnected'|null, explosive?: 'grenade'|'launcher'|null, powered?: 'chain'|'power'|null, sprayJamFaces?: Array<8|9>|null, ammoProfile?: AmmoProfile, fallbackProfile?: Record<string, string|number|boolean|null>, jam?: JamObj|null}, hands: 'one', holdingArm: 'rightArm'|'leftArm', dropWeapon: boolean, wraps: boolean, round: number, rng?: () => number, target?: import('./armour.mjs').Target}|{weapon: {id: string, damage: DamageProfile, reliable?: boolean, unreliable?: boolean, overheats?: boolean, sensitive?: boolean, acid?: boolean, stub?: boolean, plasma?: boolean, quality?: 'poor'|'common'|'good'|'best', integrated?: 'connected'|'disconnected'|null, explosive?: 'grenade'|'launcher'|null, powered?: 'chain'|'power'|null, sprayJamFaces?: Array<8|9>|null, ammoProfile?: AmmoProfile, fallbackProfile?: Record<string, string|number|boolean|null>, jam?: JamObj|null}, hands: 'two', dropWeapon: boolean, wraps: boolean, round: number, rng?: () => number, target?: import('./armour.mjs').Target}} ctx — размеченное объединение по `hands` (D-153 п. 1): `holdingArm` обязателен при `hands: 'one'`; `rng`/`target` не нужны при `dropWeapon` (бросок оружия — до броска урона, п. 2.6 [Ц9]); заданный `rng` проверяется и там (D-149)
 * @returns {{dropped: boolean, error: string|null, zone: string|null, faces: number[]|null, raw: number|null,
 *   wrapsRoll: number|null, dealtTotal: number|null, cannotAttackUntilRound: number}}
 * @throws {RangeError} ошибки данных
 */
export function overheatEffect(ctx) {
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) fail("ctx должен быть объектом");
  const { weapon, hands, holdingArm, dropWeapon, wraps, round, rng, target = {} } = ctx;
  assertWeapon(weapon);
  if (weapon.damage === undefined || weapon.damage === null) fail("overheatEffect: нужен профиль урона weapon.damage (с модификаторами режима)");
  assertDamageProfile(weapon.damage, "weapon.damage");
  if (hands !== "one" && hands !== "two") fail(`hands: ${show(hands)} (one | two)`);
  if (hands === "one" && holdingArm !== "rightArm" && holdingArm !== "leftArm") fail("hands: one → нужен holdingArm (rightArm | leftArm)");
  // OW-COMBAT-JAMS п. 3: dropWeapon/wraps — обязательные boolean (вход без «?», D-150 R6: без умолчаний)
  requireBool(dropWeapon, "dropWeapon");
  requireBool(wraps, "wraps");
  intGte(round, "round", 0);
  if (!target || typeof target !== "object" || Array.isArray(target)) fail("target — объект { tb, pieces, wearer, cover } стрелка");
  // D-149 (C-080): заданный rng — форма входа до раннего возврата dropWeapon (бросок оружия —
  // свободное действие до броска урона [Ц9]: на этом пути rng не используется, но форма — да)
  if (rng !== undefined && typeof rng !== "function") fail(`overheatEffect: rng — функция-инъекция случайности: ${show(rng)}`);
  const until = round + 2;
  if (dropWeapon === true && weapon.integrated !== "connected") {
    // бросок оружия — свободное действие до броска урона; остывание не отменяет [Ц9]
    return { dropped: true, error: null, zone: null, faces: null, raw: null, wrapsRoll: null, dealtTotal: null, cannotAttackUntilRound: until };
  }
  const zone = hands === "two" ? (die(rng, 2, "сторона руки") === 1 ? "leftArm" : "rightArm") : holdingArm;
  const faces = Array.from({ length: weapon.damage.dice.count }, () => die(rng, weapon.damage.dice.sides, "кость урона"));
  let raw = rawDamage({ dice: faces, flat: weapon.damage.flat }).raw; // шаги 1–2: грани + flat, без бонуса Силы (D-061)
  let wrapsRoll = null;
  if (wraps === true) {
    wrapsRoll = die(rng, 10, "1к10 обмоток");
    raw = Math.max(0, raw - wrapsRoll); // до ОБ руки и БВ [Ц31], D-060
  }
  const armour = resolveArmourHit({
    zone,
    raw,
    tb: intGte(target.tb === undefined ? 0 : target.tb, "target.tb", 0), // п. 0: null — RangeError
    hit: { ignoreCover: true, firstAttackThisRound: false, corrosive: false, penCover: 0, penArmour: 0, penArmourNoViscous: 0 },
    pieces: optionalArray(target.pieces, "target.pieces"), // п. 0: отсутствие → [], null/запись — RangeError
    wearer: optionalObject(target.wearer, "target.wearer"), // п. 0: отсутствие → {}, null/массив — RangeError
    cover: target.cover ?? null,
  });
  return {
    dropped: false,
    error: dropWeapon === true ? "INTEGRATED_CONNECTED" : null, // подключённое интегрированное бросить нельзя [Ц32]
    zone,
    faces,
    raw,
    wrapsRoll,
    dealtTotal: armour.dealtTotal,
    cannotAttackUntilRound: until,
  };
}

/**
 * Можно ли атаковать этим оружием (п. 3, остывание): при `round < weapon.cannotAttackUntilRound` —
 * ошибка `OVERHEATED` (перегрев в раунде R → нельзя в R+1, можно с начала R+2).
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Перегревающееся (Overheats).md — с. 166: до начала второго раунда после перегрева
 * @param {{id: string, cannotAttackUntilRound?: number}} weapon состояние оружия с `cannotAttackUntilRound` (после перегрева)
 * @param {number} round текущий раунд
 * @returns {true}
 * @throws {RangeError} `OVERHEATED` — оружие ещё остывает; неверная форма входа
 */
export function canAttackWith(weapon, round) {
  if (!weapon || typeof weapon !== "object" || Array.isArray(weapon)) fail("weapon должен быть объектом");
  if (!isStr(weapon.id)) fail("weapon.id — непустая строка");
  intGte(round, "round", 0);
  const until = weapon.cannotAttackUntilRound;
  if (until !== undefined && (!Number.isInteger(until) || until < 0)) fail(`weapon.cannotAttackUntilRound — целое ≥ 0: ${show(until)}`);
  if (until !== undefined && round < until) fail(`OVERHEATED: оружие остывает до начала раунда ${show(until)} (п. 3)`);
  return true;
}

/**
 * Снятие осечки (п. 4). Общие проверки: не заклинило — `NOT_JAMMED`, «Чувствительное» — `SEIZED` [Ц23];
 * `jammed: true` без сохранённой осечки `jam` — ошибка данных. Методы: `standard` (полное, тест, после
 * провала — `ALREADY_TRIED`) [Ц1], `ritual` («Ритуал освобождения», частичное, тест, раз в раунд, `canTouch`)
 * [Ц16], `symbol` («Символ святости», свободное в момент осечки, тест, первая за сессию) [Ц21],
 * `order` (приказ «Чти оружие своё», без теста, `sameSquad` обязателен, товарищ ≤ 5 м от владельца оружия и слышит отдающего приказ) [Ц20] (Q-147/Q-152), `oil` (масло, полное,
 * без теста, защита заканчивается) [Ц22]. Успех: осечка снята; боезапас по `jam.ammoLossOnClear`
 * (`all` — магазин в негодность, `none` — остаётся); «Знаток стаб-оружия» — один патрон и перезарядка
 * свободным [Ц17]. Провал теста — оружие остаётся заклинившим [Ц1].
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/08 Бой/Боевые условия/Осечки.md — с. 246: снятие осечки, потеря боезапаса
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Ритуал освобождения (Technical Khock).md — частичное действие
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/19 Улучшения оружия.md — «Символ святости»
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/04 Приказы машиноведов.md — приказ «Чти оружие своё»
 * @param {{method: 'standard', weapon: {id: string, jammed?: boolean, jam?: JamObj|null, seized?: boolean, loaded?: number, stub?: boolean}, grants?: Grants, turnState?: {standardTriedThisTurn?: boolean, ritualUsedThisRound?: boolean, symbolUsedThisSession?: boolean}, testSuccess: boolean, canTouch?: boolean, atJamMoment?: boolean}|{method: 'ritual', weapon: {id: string, jammed?: boolean, jam?: JamObj|null, seized?: boolean, loaded?: number, stub?: boolean}, grants?: Grants, turnState?: {standardTriedThisTurn?: boolean, ritualUsedThisRound?: boolean, symbolUsedThisSession?: boolean}, testSuccess: boolean, canTouch?: boolean, atJamMoment?: boolean}|{method: 'symbol', weapon: {id: string, jammed?: boolean, jam?: JamObj|null, seized?: boolean, loaded?: number, stub?: boolean}, grants?: Grants, turnState?: {standardTriedThisTurn?: boolean, ritualUsedThisRound?: boolean, symbolUsedThisSession?: boolean}, testSuccess: boolean, canTouch?: boolean, atJamMoment?: boolean}|{method: 'order', weapon: {id: string, jammed?: boolean, jam?: JamObj|null, seized?: boolean, loaded?: number, stub?: boolean}, grants?: Grants, turnState?: {standardTriedThisTurn?: boolean, ritualUsedThisRound?: boolean, symbolUsedThisSession?: boolean}, sameSquad: boolean, comradeDistance?: number, comradeHears?: boolean}|{method: 'oil', weapon: {id: string, jammed?: boolean, jam?: JamObj|null, seized?: boolean, loaded?: number, stub?: boolean}, grants?: Grants, turnState?: {standardTriedThisTurn?: boolean, ritualUsedThisRound?: boolean, symbolUsedThisSession?: boolean}}} ctx — размеченное объединение по `method` (D-153 п. 1): `testSuccess` обязателен для standard/ritual/symbol, `sameSquad` — для order (кейс 74), `jam` — при `weapon.jammed: true`
 * @returns {{ok: boolean, code?: string, jammed?: boolean, jam?: object|null, loaded?: number, needsReload?: boolean,
 *   freeReload?: boolean, holyOilShotsLeft?: number|null, symbolUsedThisSession?: true, action?: {type: string, subtypes: string[]}|null}}
 * @throws {RangeError} ошибки данных (`jammed: true` без `jam` и др.)
 */
export function clearJam(ctx) {
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) fail("ctx должен быть объектом");
  const { method, weapon } = ctx;
  if (!["standard", "ritual", "symbol", "order", "oil"].includes(method)) fail(`method: ${show(method)} (standard | ritual | symbol | order | oil)`);
  if (!weapon || typeof weapon !== "object" || Array.isArray(weapon)) fail("weapon должен быть объектом состояния { id, jammed, jam, seized, loaded, stub }");
  if (!isStr(weapon.id)) fail("weapon.id — непустая строка");
  for (const k of ["jammed", "seized", "stub"]) optionalBool(weapon[k], `weapon.${k}`);
  if (weapon.loaded !== undefined && (!Number.isInteger(weapon.loaded) || weapon.loaded < 0)) fail(`weapon.loaded должен быть целым ≥ 0: ${show(weapon.loaded)}`);
  if (weapon.jammed === true) {
    if (weapon.jam === undefined || weapon.jam === null) fail("jammed: true без сохранённой осечки jam — ошибка данных (п. 4)");
    assertJamObj(weapon.jam);
  }
  const grants = assertGrants(ctx.grants);
  const turnState = optionalObject(ctx.turnState, "ctx.turnState"); // п. 0: отсутствие → {}, null/массив — RangeError
  for (const k of ["standardTriedThisTurn", "ritualUsedThisRound", "symbolUsedThisSession"]) optionalBool(turnState[k], `turnState.${k}`);
  // Q-268 R5/фаззер: заданные optional-флаги — boolean (иначе молча «требование не выполнено»)
  for (const k of ["canTouch", "atJamMoment", "comradeHears", "sameSquad", "testSuccess"]) {
    if (ctx[k] !== undefined && typeof ctx[k] !== "boolean") fail(`ctx.${k} должен быть boolean: ${show(ctx[k])}`);
  }
  if (ctx.comradeDistance !== undefined && (typeof ctx.comradeDistance !== "number" || !Number.isFinite(ctx.comradeDistance))) {
    fail(`ctx.comradeDistance должен быть числом: ${show(ctx.comradeDistance)}`);
  }
  const needsTest = method === "standard" || method === "ritual" || method === "symbol";
  if (needsTest && typeof ctx.testSuccess !== "boolean") fail(`testSuccess (boolean) обязателен для метода ${show(method)}`);
  if (method === "order" && typeof ctx.sameSquad !== "boolean") {
    fail("sameSquad (boolean) обязателен для метода order — оружие своё или бойца своего отделения (Q-147, кейс 74)");
  }

  if (weapon.jammed !== true) return { ok: false, code: "NOT_JAMMED" };
  if (weapon.seized === true) return { ok: false, code: "SEIZED" }; // снятие осечки недоступно [Ц23]

  let action = null; // тип действия приказа — карточка приказов
  if (method === "standard") {
    action = { type: "full", subtypes: ["misc"] }; // действие `other`, ACTIONS
    if (turnState.standardTriedThisTurn === true) return { ok: false, code: "ALREADY_TRIED" }; // следующая попытка — в следующем ходу [Ц1]
  } else if (method === "ritual") {
    action = { type: "half", subtypes: ["misc"] };
    if (grants.technicalKnock !== true || ctx.canTouch !== true) return { ok: false, code: "REQUIREMENT" }; // грант и возможность дотронуться [Ц16]
    if (turnState.ritualUsedThisRound === true) return { ok: false, code: "ONCE_PER_ROUND" }; // раз в раунд
  } else if (method === "symbol") {
    action = { type: "free", subtypes: ["misc"] };
    if (grants.symbolOfSanctity !== true || ctx.atJamMoment !== true || turnState.symbolUsedThisSession === true) {
      return { ok: false, code: "REQUIREMENT" }; // символ на оружии, момент осечки, первая за сессию [Ц21]
    }
  } else if (method === "order") {
    if (ctx.sameSquad !== true || !Number.isFinite(ctx.comradeDistance) || ctx.comradeDistance > ORDER_RANGE || ctx.comradeHears !== true) {
      return { ok: false, code: "REQUIREMENT" }; // своё отделение [Ц20]; товарищ не дальше 5 м от владельца оружия и слышит отдающего приказ (Q-152, кейс 74a)
    }
  } else if (method === "oil") {
    action = { type: "full", subtypes: ["misc"] }; // нанесение масла — полное действие [Ц22]
  }

  if (needsTest && ctx.testSuccess === false) {
    return { ok: false, code: "TEST_FAILED", jammed: true, jam: weapon.jam, loaded: weapon.loaded ?? 0, needsReload: false, freeReload: false, holyOilShotsLeft: null, action };
  }
  // успех [Ц1], D-060
  let loaded = weapon.loaded ?? 0;
  let needsReload = false;
  let freeReload = false;
  if (weapon.jam.ammoLossOnClear === "all") {
    if (grants.stubExpertise === true && weapon.stub === true) {
      loaded = Math.max(0, loaded - 1); // «Знаток стаб-оружия»: не весь магазин, а один патрон [Ц17]
      freeReload = true; // перезарядка свободным в составе снятия
    } else {
      loaded = 0;
      needsReload = true;
    }
  } // 'none' — боезапас не теряется (провал теста «Сторожевого»)
  const out = {
    ok: true,
    jammed: false,
    jam: null,
    loaded,
    needsReload,
    freeReload,
    holyOilShotsLeft: method === "oil" ? 0 : null, // после снятия защита масла заканчивается [Ц22]
    action,
  };
  if (method === "symbol") out.symbolUsedThisSession = true; // первая осечка за сессию использована
  return out;
}

/**
 * Внешняя осечка без броска (п. 6): психический феномен 69–71, крит орудия 2, провал теста «Сторожевого».
 * `protection` обязателен: высшее качество (`neverJam` из `effectiveJamTraits`) и масло (сохранённый
 * остаток) защищают и от внешних осечек — тогда ничего не происходит и событие `jam` не испускается
 * (D-061) [Ц8][Ц22]. Иначе — те же последствия, что у осечки атаки, без промаха и урона (атаки нет).
 * @rule OW-COMBAT-JAMS
 * @see Only War — Книга правил/07 Психосилы/08 Психические феномены.md — феномен 69–71 «Презрение машин»
 * @see Only War — Книга правил/08 Бой/26 Атаки по технике.md — крит орудия 2
 * @param {Weapon} weapon состояние оружия (`id`, `sensitive`, `integrated`, ...)
 * @param {{source: string, ammoLossOnClear?: 'all'|'none', protection: {neverJam?: boolean, holyOilShotsLeft: number}, rng?: () => number}} [opts]
 * @returns {{jammed: boolean, jam: object|null, fatigue: number, ammoLostNow: string|null, seized: boolean, events: object[]}}
 * @throws {RangeError} нет `protection`, `ammoLossOnClear` вне {all, none}, неверная форма входа
 */
export function applyJam(weapon, opts = {}) {
  assertWeapon(weapon);
  if (!opts || typeof opts !== "object" || Array.isArray(opts)) fail("applyJam: opts — объект { source, ammoLossOnClear?, protection }");
  const { source, ammoLossOnClear = "all", protection } = opts;
  if (!isStr(source)) fail("applyJam: source — непустая строка (владелец внешней осечки)");
  if (!AMMO_LOSS.has(ammoLossOnClear)) fail(`ammoLossOnClear: ${show(ammoLossOnClear)} (all | none)`);
  if (!protection || typeof protection !== "object" || Array.isArray(protection)) fail("applyJam: protection обязателен { neverJam, holyOilShotsLeft }");
  optionalBool(protection.neverJam, "protection.neverJam");
  intGte(protection.holyOilShotsLeft, "protection.holyOilShotsLeft", 0);
  // D-149 (C-080): заданный rng — форма входа до раннего возврата защиты (высшее качество/масло
  // [Ц8][Ц22]): на этом пути rng не используется, но форма — да
  if (opts.rng !== undefined && typeof opts.rng !== "function") fail(`applyJam: rng — функция-инъекция случайности: ${show(opts.rng)}`);
  if (protection.neverJam === true || protection.holyOilShotsLeft > 0) {
    // высшее качество и масло защищают и от внешних осечек (D-061); масло не расходуется — патроны не тратятся
    return { jammed: false, jam: null, fatigue: 0, ammoLostNow: null, seized: false, events: [] };
  }
  const cons = jamConsequences(weapon, "external", opts.rng);
  return {
    jammed: cons.jammed,
    jam: cons.jammed ? { weaponId: weapon.id, source, ammoLossOnClear } : null,
    fatigue: cons.fatigue,
    ammoLostNow: cons.ammoLostNow,
    seized: cons.seized,
    events: [{ type: "jam", weaponId: weapon.id, source }], // событие — при каждой состоявшейся осечке
  };
}
