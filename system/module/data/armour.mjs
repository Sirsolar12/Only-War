/**
 * Броня, укрытие, коррозия, горение и варп-оружие для одного попадания (OW-COMBAT-ARMOUR).
 * Чистые функции: состояние доспехов и укрытия не мутируется — изменения возвращаются новыми объектами.
 * `raw` — DAMAGE шаги 1–2 (`rawDamage`), ББ — PENETRATION (`hitPenetration`); запись ран — RIGHTEOUS-FURY / CRITICAL п. 0.
 */

import { requireObject, optionalObject, optionalArray, requireRecord, optionalBool, show } from "./validate.mjs";

const ZONE_SET = new Set(["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"]);
const ARMS = new Set(["rightArm", "leftArm"]);
const TYPES = new Set(["primitive", "flak", "carapace", "other"]);
const QUALITIES = new Set(["poor", "common", "good", "best"]);
const WHEN = new Set(["always", "blastNotCentre", "grenadeOrShrapnelNotCentre", "shrapnel"]);
const PIT_ZONES = new Set(["body", "rightLeg", "leftLeg"]);

const int = (v, name, min = -Infinity) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым${min > -Infinity ? ` ≥ ${min}` : ""}: ${show(v)}`); // show: D-157 п. 2
  return v;
};
const flag = (v, name) => {
  if (v === undefined) return false;
  if (typeof v !== "boolean") throw new RangeError(`${name} должен быть boolean: ${show(v)}`); // show: D-157 п. 2
  return v;
};
const zoneOf = (z, name = "zone") => {
  if (typeof z !== "string" || !ZONE_SET.has(z)) throw new RangeError(`${name}: неизвестная зона ${show(z)}`); // show: D-157 п. 2
  return z;
};
const zoneList = (list, name) => {
  if (!Array.isArray(list)) throw new RangeError(`${name} должен быть массивом зон`);
  list.forEach((z) => zoneOf(z, name));
  return list;
};
const own = (obj, key) => obj !== null && typeof obj === "object" && Object.hasOwn(obj, key);

/* ───────────── проверка входа ───────────── */

function checkPiece(p, i) {
  const n = `pieces[${i}]`;
  if (!p || typeof p !== "object" || Array.isArray(p)) throw new RangeError(`${n}: доспех должен быть объектом`);
  zoneList(p.zones, `${n}.zones`);
  if (typeof p.ap === "number") int(p.ap, `${n}.ap`, 0);
  else if (p.ap && typeof p.ap === "object") {
    for (const [z, v] of Object.entries(p.ap)) {
      if (!p.zones.includes(z)) throw new RangeError(`${n}.ap: зона ${z} вне zones`);
      int(v, `${n}.ap.${z}`, 0);
    }
    for (const z of p.zones) if (!own(p.ap, z)) throw new RangeError(`${n}.ap: нет значения для зоны ${z}`);
  } else throw new RangeError(`${n}.ap: целое или { зона: целое }`);
  if (p.type !== undefined && !TYPES.has(p.type)) throw new RangeError(`${n}.type: ${p.type}`);
  if (p.quality !== undefined && !QUALITIES.has(p.quality)) throw new RangeError(`${n}.quality: ${p.quality}`);
  if (p.layer !== undefined) int(p.layer, `${n}.layer`);
  for (const [z, v] of Object.entries(optionalObject(p.corrosion, `${n}.corrosion`))) { // B-064/C-067: null — RangeError
    zoneOf(z, `${n}.corrosion`);
    int(v, `${n}.corrosion.${z}`, 0);
  }
  for (const z of optionalArray(p.erased, `${n}.erased`)) { // B-064/C-067: null/запись — RangeError
    zoneOf(z, `${n}.erased`);
    if (!p.zones.includes(z)) throw new RangeError(`${n}.erased: зона ${z} вне zones`);
  }
  flag(p.viscous, `${n}.viscous`);
  flag(p.warded, `${n}.warded`);
  for (const [j, m] of optionalArray(p.mods, `${n}.mods`).entries()) { // B-064/C-067: null/запись — RangeError
    const mm = requireObject(m, `${n}.mods[${j}]`); // Q-266 R3/C-076: элемент — запись
    int(mm.amount, `${n}.mods[${j}].amount`);
    if (mm.zones !== "all") zoneList(mm.zones, `${n}.mods[${j}].zones`);
    if (!WHEN.has(mm.when)) throw new RangeError(`${n}.mods[${j}].when: ${mm.when}`);
  }
}

function checkPieces(pieces) {
  if (!Array.isArray(pieces)) throw new RangeError("pieces должен быть массивом");
  pieces.forEach(checkPiece);
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) {
      const a = pieces[i], b = pieces[j];
      if (a.zones.some((z) => b.zones.includes(z)) && (a.layer ?? 0) === (b.layer ?? 0)) {
        throw new RangeError(`pieces[${i}] и pieces[${j}]: одинаковый layer у доспехов с общей зоной (D-043)`);
      }
    }
  }
}

function checkWearer(w) {
  if (!w || typeof w !== "object" || Array.isArray(w)) throw new RangeError("wearer должен быть объектом");
  if (w.natural !== undefined) int(w.natural, "wearer.natural", 0); // B-064/C-067: null — RangeError
  if (w.machine !== undefined) int(w.machine, "wearer.machine", 0); // B-064/C-067: null — RangeError
  for (const [i, im] of optionalArray(w.implants, "wearer.implants").entries()) { // B-064/C-067: null/запись — RangeError
    const imm = requireObject(im, `wearer.implants[${i}]`); // Q-266 R3/C-076: элемент — запись
    int(imm.amount, `wearer.implants[${i}].amount`, 0);
    zoneList(imm.zones, `wearer.implants[${i}].zones`);
    flag(imm.warded, `wearer.implants[${i}].warded`);
  }
  for (const [i, s] of optionalArray(w.shields, "wearer.shields").entries()) { // B-064/C-067: null/запись — RangeError
    const ss = requireObject(s, `wearer.shields[${i}]`); // Q-266 R3/C-076: элемент — запись
    int(ss.ap, `wearer.shields[${i}].ap`, 0);
    if (!ARMS.has(ss.arm)) throw new RangeError(`wearer.shields[${i}].arm: щит только на руке, не ${ss.arm}`);
    flag(ss.warded, `wearer.shields[${i}].warded`);
  }
  for (const k of ["isPC", "armourMonger", "deflectShot", "readyMeleeWeapon", "synthskin", "inFieldPit", "sabatorum",
    "naturalWarded", "machineWarded", "synthskinWarded"]) flag(w[k], `wearer.${k}`);
  if (w.wsBonus !== undefined) int(w.wsBonus, "wearer.wsBonus", 0); // D-149/C-076: форма заданного — не только при deflectShot
}

function checkCover(cover, needZones) {
  if (cover === undefined || cover === null) return;
  if (typeof cover !== "object" || Array.isArray(cover)) throw new RangeError("cover должен быть объектом"); // Q-266 R3/D-146
  for (const key of ["main", "gunShield"]) {
    const s = cover[key];
    if (s === null || s === undefined) continue;
    if (typeof s !== "object" || Array.isArray(s)) throw new RangeError(`cover.${key}: источник — объект`); // Q-266 R3
    int(s.ap, `cover.${key}.ap`, 0);
    if (s.wear !== undefined) int(s.wear, `cover.${key}.wear`, 0); // B-064/C-067: null — RangeError
    if (key === "gunShield" && s.ap !== 4) throw new RangeError(`cover.gunShield.ap должен быть 4: ${s.ap}`);
    if (needZones || s.zones !== undefined) zoneList(s.zones, `cover.${key}.zones`); // общий маршрут — zones обязательны; товарищ (D-049) — зоны источников не используются
    flag(s.warded, `cover.${key}.warded`);
  }
  flag(cover.heroPosition, "cover.heroPosition");
}

/* ───────────── пп. 1–3: ОБ зоны ───────────── */

const apAt = (piece, zone) => (typeof piece.ap === "number" ? piece.ap : piece.ap[zone]);
const modZones = (m, piece) => (m.zones === "all" ? piece.zones : m.zones);

/**
 * Постоянный ОБ доспеха на зоне (п. 1): табличный + постоянные `mods` + высшее качество + «Бронник» − коррозия.
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/06 Арсенал/28 Доспехи.md — с. 190–192: очки брони по зонам
 * @see Only War — Книга правил/06 Арсенал/05 Качество снаряжения.md — высшее качество +1 ОБ
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Бронник (Armour-Monger).md — +1 ОБ носимых доспехов
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Коррозийное (Corrosive).md — коррозия снижает ОБ доспеха
 * @param {object} piece доспех (`zones`, `ap`, `quality`, `mods`, `corrosion`)
 * @param {string} zone
 * @param {{armourMonger?: boolean}} [wearer]
 * @returns {number} может быть ≤ 0
 */
export function permAP(piece, zone, wearer = {}) {
  piece = requireObject(piece, "piece"); // B-064/C-067: null/массив/примитив — RangeError
  wearer = optionalObject(wearer, "wearer"); // B-064/C-067: отсутствие → {}, null — RangeError
  checkPiece(piece, 0); // Q-266 R3/C-076: полная форма доспеха п. 1 (ap/zones обязательны)
  zoneOf(zone);
  if (!piece.zones.includes(zone)) return 0;
  const mods = optionalArray(piece.mods, "piece.mods").filter((m) => m.when === "always" && modZones(m, piece).includes(zone))
    .reduce((a, m) => a + m.amount, 0);
  const corrosion = optionalObject(piece.corrosion, "piece.corrosion"); // B-064/C-067: null — RangeError
  optionalBool(wearer.armourMonger, "wearer.armourMonger"); // Q-266 R3: флаг, не truthy
  return apAt(piece, zone) + mods + (piece.quality === "best" ? 1 : 0) + (wearer.armourMonger === true ? 1 : 0)
    - (corrosion[zone] ?? 0);
}

/**
 * Стёрт ли доспех на зоне коррозией (п. 1): зона в `erased` или коррозия > 0 при `permAP ≤ 0`.
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Коррозийное (Corrosive).md — доспех, ОБ которого упал до 0, не защищает до ремонта
 * @param {object} piece
 * @param {string} zone
 * @param {object} [wearer]
 * @returns {boolean}
 */
export function isErased(piece, zone, wearer = {}) {
  piece = requireObject(piece, "piece"); // B-064/C-067: null/массив/примитив — RangeError
  wearer = optionalObject(wearer, "wearer"); // B-064/C-067: отсутствие → {}, null — RangeError
  checkPiece(piece, 0); // Q-266 R3/C-076: полная форма доспеха п. 1
  zoneOf(zone);
  if (optionalArray(piece.erased, "piece.erased").includes(zone)) return true;
  return (optionalObject(piece.corrosion, "piece.corrosion")[zone] ?? 0) > 0 && permAP(piece, zone, wearer) <= 0;
}

/**
 * Фиксация стирания (п. 1, D-049): добавляет в `erased` зоны с коррозией и `permAP ≤ 0`; никогда не удаляет.
 * Вызывать после изменения коррозии и после любого изменения составляющих `permAP` (данные актёра/предмета).
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Коррозийное (Corrosive).md — стёртый доспех не восстанавливается без ремонта
 * @param {object} piece
 * @param {object} [wearer]
 * @returns {object} новый доспех (тот же объект, если ничего не изменилось)
 */
export function syncErased(piece, wearer = {}) {
  checkPiece(piece, 0);
  wearer = optionalObject(wearer, "wearer"); // B-064/C-076: отсутствие → {}, null/массив — RangeError (до веток коррозии)
  const erased = new Set(piece.erased ?? []);
  const before = erased.size;
  for (const z of piece.zones) {
    if ((piece.corrosion?.[z] ?? 0) > 0 && permAP(piece, z, wearer) <= 0) erased.add(z);
  }
  return erased.size === before ? piece : { ...piece, erased: piece.zones.filter((z) => erased.has(z)) };
}

function conditional(piece, hit) {
  const blastNotCentre = hit.blast && !hit.inBlastCentre;
  let c = 0;
  if (piece.quality === "good" && hit.firstAttackThisRound) c += 1;
  if (piece.type === "flak" && blastNotCentre) c += 1;
  for (const m of piece.mods ?? []) {
    const ok = m.when === "blastNotCentre" ? blastNotCentre
      : m.when === "grenadeOrShrapnelNotCentre" ? (hit.shrapnel || (hit.grenade && hit.blast)) && !hit.inBlastCentre
        : m.when === "shrapnel" ? hit.shrapnel : false;
    if (ok) c += m.amount;
  }
  return c;
}

function pieceAP(piece, zone, wearer, hit) {
  if (!piece.zones.includes(zone) || isErased(piece, zone, wearer)) return 0;
  return Math.max(0, permAP(piece, zone, wearer) + conditional(piece, hit));
}

function zoneBreakdown(zone, pieces, wearer, hit) {
  const covering = pieces.filter((p) => p.zones.includes(zone) && !isErased(p, zone, wearer));
  const worn = covering.reduce((m, p) => Math.max(m, pieceAP(p, zone, wearer, hit)), 0);
  const implants = (wearer.implants ?? []).filter((im) => im.zones.includes(zone)).reduce((a, im) => a + im.amount, 0);
  const innate = Math.max(wearer.natural ?? 0, wearer.machine ?? 0, implants);
  const shields = (wearer.shields ?? []).filter((s) => zone === "body" || zone === s.arm).reduce((a, s) => a + s.ap, 0);
  const deflect = wearer.deflectShot && wearer.readyMeleeWeapon && ((hit.ranged && hit.primitive) || hit.thrown) ? wearer.wsBonus : 0;
  const skin = wearer.synthskin && covering.length === 0 ? 2 : 0;
  return { covering, worn, innate, shields, deflect, skin, zoneAP0: worn + innate + shields + deflect + skin };
}

/**
 * ОБ зоны без коррозии и укрытия (пп. 1–3; при `hit.warp` — после `warpFilter` п. 5).
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/06 Арсенал/28 Доспехи.md — с. 190–192: из нескольких доспехов на зоне — наибольший
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Природная броня (Х) (Natural Armour (X)).md — складывается с носимой бронёй
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Машина (Х) (Machine (X)).md — складывается с носимой бронёй
 * @see Only War — Книга правил/06 Арсенал/36 Вживляемые системы.md — подкожная и черепная броня
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Отразить стрелу (Deflect Shot).md — +бонус ББ против примитивного дальнего и метательного
 * @see Only War — Книга правил/06 Арсенал/31 Специальная одежда и костюмы.md — синтекожа 2 ОБ без доспеха
 * @param {{zone: string, pieces?: object[], wearer?: object, hit?: object}} p
 * @returns {{worn: number, innate: number, shields: number, deflect: number, skin: number, zoneAP0: number}}
 */
export function zoneArmour(p = {}) {
  p = requireRecord(p, "zoneArmour"); // Q-266 R3: null/декорированный массив — RangeError
  const { zone, pieces = [], wearer = {}, hit: rawHit = {} } = p;
  const hit = optionalObject(rawHit, "hit"); // B-064/C-067: отсутствие → {}, null/массив — RangeError
  for (const k of ["warp", "ranged", "thrown", "primitive", "blast", "grenade", "shrapnel", "inBlastCentre", "firstAttackThisRound"]) {
    flag(hit[k], `hit.${k}`); // D-149/C-076: флаги, которые читает эта функция, — boolean при заданном
  }
  zoneOf(zone);
  checkPieces(pieces);
  checkWearer(wearer);
  const f = hit.warp ? warpFilter({ pieces, wearer }) : { pieces, wearer };
  const { worn, innate, shields, deflect, skin, zoneAP0 } = zoneBreakdown(zone, f.pieces, f.wearer, hit);
  return { worn, innate, shields, deflect, skin, zoneAP0 };
}

/* ───────────── п. 5: варп-оружие ───────────── */

/**
 * Фильтр участия варп-оружия (п. 5, D-114 «л», D-120): остаются только `warded`-источники; «Отразить стрелу» — 0;
 * неучаствующее укрытие — `null`. Возвращает новый вход и признак `excludedOnZone(zone)` (до фильтра на зоне был
 * исключённый источник ОБ — доспех, щит с ОБ > 0, закрывающий зону по п. 3, имплантат зоны с ОБ > 0,
 * ненулевые `natural`/`machine` или применимая `synthskin` без `warded`; ревью Q-137, Q-141, D-125 «а»).
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Варп-оружие (Warp Weapons).md — игнорирует обычную броню и укрытие
 * @param {{pieces?: object[], wearer?: object, cover?: object|null}} p
 * @returns {{pieces: object[], wearer: object, cover: object|null, excludedOnZone: (zone: string) => boolean}}
 */
export function warpFilter(p = {}) {
  p = requireRecord(p, "warpFilter"); // Q-266 R3: null/декорированный массив — RangeError
  const { cover = null } = p;
  let { pieces = [], wearer = {} } = p;
  pieces = optionalArray(pieces, "pieces"); // B-064/C-067: отсутствие → [], null/запись — RangeError
  wearer = optionalObject(wearer, "wearer"); // B-064/C-067: отсутствие → {}, null — RangeError
  checkPieces(pieces); // D-149/C-076: форма заданных pieces/wearer/cover — как у вызывающих сторон
  checkWearer(wearer);
  if (cover !== null && cover !== undefined) checkCover(cover, false);
  const kept = pieces.filter((p) => p.warded === true);
  const dropped = pieces.filter((p) => p.warded !== true);
  const w = {
    ...wearer,
    natural: wearer.naturalWarded ? (wearer.natural ?? 0) : 0,
    machine: wearer.machineWarded ? (wearer.machine ?? 0) : 0,
    synthskin: wearer.synthskinWarded ? wearer.synthskin === true : false, // B-064/C-067: без приведения
    implants: optionalArray(wearer.implants, "wearer.implants").filter((im) => im.warded === true),
    shields: optionalArray(wearer.shields, "wearer.shields").filter((s) => s.warded === true),
    deflectShot: false,
  };
  const c = cover ? {
    ...cover,
    main: cover.main && cover.main.warded === true ? cover.main : null,
    gunShield: cover.gunShield && cover.gunShield.warded === true ? cover.gunShield : null,
  } : cover;
  const innateExcluded = ((wearer.natural ?? 0) > 0 && !wearer.naturalWarded) || ((wearer.machine ?? 0) > 0 && !wearer.machineWarded)
    || (wearer.synthskin === true && !wearer.synthskinWarded); // B-064/C-067: без приведения
  const droppedShields = optionalArray(wearer.shields, "wearer.shields").filter((s) => s.warded !== true && s.ap > 0); // щит с ОБ > 0 — источник зон «body» и своей руки
  const droppedImplants = optionalArray(wearer.implants, "wearer.implants").filter((im) => im.warded !== true && im.amount > 0);
  const excludedOnZone = (zone) => innateExcluded || dropped.some((p) => p.zones.includes(zone))
    || droppedShields.some((s) => zone === "body" || zone === s.arm)
    || droppedImplants.some((im) => im.zones.includes(zone));
  return { pieces: kept, wearer: w, cover: c, excludedOnZone };
}

/**
 * Защита от урона горения (п. 5, D-041): только «Машина»; броня, укрытие и прочее — 0. Варп не затрагивает.
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/08 Бой/Состояния/Огонь.md — с. 258: урон горения без учёта брони
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Машина (Х) (Machine (X)).md — броня машины действует и против огня
 * @param {{machine?: number}} wearer
 * @returns {number}
 */
export function burnAP(wearer = {}) {
  wearer = optionalObject(wearer, "wearer"); // B-064/C-067: отсутствие → {}, null — RangeError
  return wearer.machine === undefined ? 0 : int(wearer.machine, "wearer.machine", 0); // B-064/C-067: null — RangeError
}

/* ───────────── пп. 6–7: укрытие ───────────── */

const cur = (s) => (s ? Math.max(0, s.ap - (s.wear ?? 0)) : 0);

function wearCover(cover, mainCur, shieldCur) {
  if (mainCur > 0) return { ...cover, main: { ...cover.main, wear: (cover.main.wear ?? 0) + 1 } };
  if (shieldCur > 0) return { ...cover, gunShield: { ...cover.gunShield, wear: (cover.gunShield.wear ?? 0) + 1 } };
  return cover;
}

/**
 * Укрытие на зоне попадания (п. 6): источники по своим зонам, позиция героя, ББ против укрытия, «Дум-дум».
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/08 Бой/Боевые условия/Укрытие.md — с. 246: ОБ укрытия вычитается первым, укрытие теряет 1 ОБ
 * @see Only War — Дополнения/Молот Императора/02 Полевая тренировка/13 Герой.md — укреплённая позиция +2 ОБ укрытия
 * @param {{zone: string, cover?: object|null, wearer?: object, hit?: object}} p
 * @returns {{mainCur: number, shieldCur: number, hero: number, coverTotal: number, active: boolean, coverAP: number}}
 * @throws {RangeError} неизвестная зона; `hit.penCover` отсутствует или вне целых ≥ 0 (D-054, ревью Q-142)
 */
export function coverAt(p = {}) {
  p = requireRecord(p, "coverAt"); // Q-266 R3: null/декорированный массив — RangeError
  const { zone, cover = null, wearer = {}, hit: rawHit = {} } = p;
  const hit = optionalObject(rawHit, "hit"); // B-064/C-067: отсутствие → {}, null/массив — RangeError
  zoneOf(zone);
  int(hit.penCover, "hit.penCover", 0); // D-054: penCover обязателен и в автономном вызове (кейс 68d, ревью Q-142)
  flag(hit.ignoreCover, "hit.ignoreCover"); // D-149/C-076: читаемые флаги — boolean при заданном
  flag(hit.doubleAP, "hit.doubleAP");
  checkWearer(wearer); // Q-266 R3: wearer.isPC — флаг носильщика (форма как у zoneArmour)
  if (cover !== null && cover !== undefined) checkCover(cover, true); // Q-266 R3: форма укрытия
  const mainCur = cover?.main && cover.main.zones.includes(zone) ? cur(cover.main) : 0;
  const shieldCur = cover?.gunShield && cover.gunShield.zones.includes(zone) ? cur(cover.gunShield) : 0;
  const hero = cover?.heroPosition && wearer.isPC && mainCur + shieldCur > 0 ? 2 : 0;
  const coverTotal = mainCur + shieldCur + hero;
  const active = coverTotal > 0 && !hit.ignoreCover;
  const apMul = hit.doubleAP ? 2 : 1;
  const coverAP = active ? Math.max(0, apMul * coverTotal - hit.penCover) : 0;
  return { mainCur, shieldCur, hero, coverTotal, active, coverAP };
}

/* ───────────── п. 0: маршрут попадания ───────────── */

/**
 * Часть укрытия (OW-COMBAT-ARMOUR, `checkCover`): `ap` обязателен (форма — карточка).
 * @typedef {{ap: number, zones?: Array<string>, wear?: number, warded?: boolean}} CoverPiece
 */
/**
 * Укрытие (OW-COMBAT-ARMOUR, `checkCover`).
 * @typedef {{main?: CoverPiece|null, gunShield?: CoverPiece|null, heroPosition?: boolean}} Cover
 */
/**
 * Форма цели для маршрута брони — `target` в JAMS (D-153 п. 4, C-088): владелец формы —
 * `OW-COMBAT-ARMOUR` (чтение `resolveArmourHit`), потребитель — `jams.mjs` через `import()`.
 * @typedef {{tb?: number, pieces?: Array<{ap: number}>, wearer?: Record<string, number|boolean|string>, cover?: Cover|null}} Target
 */

/**
 * Обработка одного попадания по броне (п. 0): маршрут (яма, горение, товарищ, общий), укрытие, ОБ зоны, коррозия,
 * выбор ББ «Вязкой», `dealtTotal`. Возвращает новые `pieces` и `cover` (коррозия, стирание, износ).
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: вычесть ОБ зоны и БВ
 * @see Only War — Книга правил/08 Бой/Боевые условия/Укрытие.md — с. 246: укрытие до брони, износ
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Коррозийное (Corrosive).md — 1к10 коррозии, излишек — урон без БВ
 * @see Only War — Книга правил/08 Бой/19 Исполнение приказов.md — «В укрытие!»: товарищ не ранен, если урон ≤ K + укрытие
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/11 Товарищи-ратлинги.md — ратлинг K = 6
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — укрытие не ухудшается
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Распыляющее (Spray).md — укрытие не действует
 * @see Only War — Книга правил/07 Психосилы/Прорицание/Идеальный расчет (Perfect Timing).md — укрытие игнорируется
 * @see Only War — Книга правил/06 Арсенал/26 Необычные боеприпасы.md — «Дум-дум»: ОБ и укрытие вдвое
 * @see Only War — Дополнения/Братья по оружию/03 Жизнь гвардейца/28 Разнообразие моделей брони и боевой техники.md — «Вязкая» отменяет «Бритвенной остроты»
 * @param {object} p
 * @param {string} [p.zone] обязательна на общем маршруте
 * @param {number} [p.raw] DAMAGE шаги 1–2 (не нужен на маршруте горения и товарища без приказа)
 * @param {number} [p.tb] БВ цели (общий маршрут)
 * @param {object} [p.hit] флаги и `penCover` / `penArmour` / `penArmourNoViscous`
 * @param {object[]} [p.pieces]
 * @param {object} [p.wearer]
 * @param {object|null} [p.cover]
 * @param {{takeCover: boolean, K?: number}} [p.comrade]
 * @param {number} [p.corrosionRoll] к10 коррозии — обязателен, только если коррозия срабатывает
 * @returns {object} `{ route, … }` — см. карточку п. 0, пп. 5, 7
 * @throws {RangeError} ошибки данных карточки
 */
export function resolveArmourHit(p = {}) {
  p = requireRecord(p, "resolveArmourHit"); // Q-266 R3: null/декорированный массив — RangeError
  const { zone, raw, tb, hit: rawHit = {}, pieces = [], wearer = {}, cover = null, comrade, corrosionRoll } = p;
  const hit = optionalObject(rawHit, "hit"); // B-064/C-067: отсутствие → {}, null/массив — RangeError
  for (const k of ["warp", "ranged", "thrown", "primitive", "blast", "grenade", "shrapnel", "inBlastCentre", "firstAttackThisRound",
    "corrosive", "burning", "spray", "ignoreCover", "suppressing", "doubleAP"]) flag(hit[k], `hit.${k}`);
  if (zone !== undefined) zoneOf(zone);
  // D-149/C-076: форма всего заданного входа — до ранних возвратов маршрутов (burning/comrade/яма):
  // заданные raw/tb/pen*/comrade/cover/corrosionRoll проверяются, даже если маршрут их не читает
  if (raw !== undefined) int(raw, "raw");
  if (tb !== undefined) int(tb, "tb", 0);
  for (const k of ["penCover", "penArmour", "penArmourNoViscous"]) if (hit[k] !== undefined) int(hit[k], `hit.${k}`, 0);
  checkPieces(pieces);
  checkWearer(wearer);
  if (comrade !== undefined) {
    if (!comrade || typeof comrade !== "object" || Array.isArray(comrade)) throw new RangeError("comrade должен быть объектом");
    flag(comrade.takeCover, "comrade.takeCover");
    if (comrade.K !== undefined && comrade.K !== 3 && comrade.K !== 6) throw new RangeError(`comrade.K должен быть 3 или 6: ${comrade.K}`);
  }
  if (cover !== null && cover !== undefined) checkCover(cover, false);
  if (corrosionRoll !== undefined) {
    const cr = int(corrosionRoll, "corrosionRoll", 1);
    if (cr > 10) throw new RangeError(`corrosionRoll вне 1–10: ${cr}`);
  }
  const apMul = hit.doubleAP ? 2 : 1;

  if (hit.burning) return { route: "burning", burnAP: burnAP(wearer) };

  if (comrade !== undefined) {
    if (wearer.inFieldPit) throw new RangeError("товарищ в полевом укреплении не определён (у товарища нет зоны, D-049)");
    if (!comrade.takeCover) return { route: "comrade", comradeHit: true, cover };
    int(hit.penCover, "hit.penCover", 0);
    int(raw, "raw");
    const c = hit.warp ? warpFilter({ cover }).cover : cover;
    const mainCur = cur(c?.main), shieldCur = cur(c?.gunShield);
    const has = mainCur + shieldCur > 0 && !hit.ignoreCover;
    const coverAP = has ? Math.max(0, apMul * (mainCur + shieldCur) - hit.penCover) : 0;
    let newCover = cover;
    if (has && raw > coverAP && !hit.suppressing) {
      newCover = mainCur > 0 ? { ...cover, main: { ...cover.main, wear: (cover.main.wear ?? 0) + 1 } }
        : { ...cover, gunShield: { ...cover.gunShield, wear: (cover.gunShield.wear ?? 0) + 1 } };
    }
    return { route: "comrade", coverAP, comradeHit: raw > comrade.K + coverAP, cover: newCover };
  }

  // общий маршрут
  if (zone === undefined) throw new RangeError("zone обязательна на общем маршруте");
  for (const k of ["penCover", "penArmour", "penArmourNoViscous"]) int(hit[k], `hit.${k}`, 0);
  int(raw, "raw");
  int(tb, "tb", 0);
  checkCover(cover, true);

  if (wearer.inFieldPit && PIT_ZONES.has(zone) && !hit.blast && !hit.spray) {
    return { route: "general", cancelled: true, stoppedByCover: false, dealtTotal: 0, pieces, cover }; // T-001: флаги всегда явные
  }

  const f = hit.warp ? warpFilter({ pieces, wearer, cover }) : { pieces, wearer, cover, excludedOnZone: () => false };
  const index = f.pieces.map((p) => pieces.indexOf(p));

  // 2. укрытие
  const cv = coverAt({ zone, cover: f.cover, wearer: f.wearer, hit });
  let rawAfter = raw, newCover = cover;
  if (cv.active) {
    if (raw <= cv.coverAP || raw <= 0) {
      return { route: "general", cancelled: false, stoppedByCover: true, coverAP: cv.coverAP, dealtTotal: 0, pieces, cover }; // T-001
    }
    rawAfter = raw - cv.coverAP;
    if (!hit.suppressing) {
      const worn = wearCover(f.cover, cv.mainCur, cv.shieldCur);
      newCover = { ...cover, main: worn.main === f.cover.main ? cover.main : worn.main,
        gunShield: worn.gunShield === f.cover.gunShield ? cover.gunShield : worn.gunShield };
    }
  }

  // 3. ОБ зоны и коррозия
  let fp = f.pieces;
  let br = zoneBreakdown(zone, fp, f.wearer, hit);
  let zoneAP = br.zoneAP0, excess = 0, corrosion = null;
  if (hit.corrosive && !hit.suppressing) {
    // п. 5 (D-125 «а»): источник ОБ зоны — доспех с зоной (стёртый или нет), щит с ОБ > 0, закрывающий зону
    // по п. 3, имплантат зоны с ОБ > 0, natural / machine > 0, применимая синтекожа; участвующий — оставшийся
    // после фильтра. Ветки по первому подходящему пункту: A → B (участвующий) → нет (только исключённые) → B.
    const shieldsOn = (f.wearer.shields ?? []).some((s) => s.ap > 0 && (zone === "body" || zone === s.arm));
    const implantsOn = (f.wearer.implants ?? []).some((im) => im.amount > 0 && im.zones.includes(zone));
    const participating = fp.some((p) => p.zones.includes(zone)) || shieldsOn || implantsOn
      || (f.wearer.natural ?? 0) > 0 || (f.wearer.machine ?? 0) > 0 || f.wearer.synthskin === true;
    let branch;
    if (br.covering.length > 0) branch = "A";
    else if (participating) branch = "B"; // исключённые источники на это не влияют (69m)
    else if (f.excludedOnZone(zone)) branch = null; // только исключённые → коррозия не срабатывает (D-120 «б», 69b/69l)
    else branch = "B"; // источников нет → Z = 0 (69l: нога)
    if (branch) {
      const c = int(corrosionRoll, "corrosionRoll", 1);
      if (c > 10) throw new RangeError(`corrosionRoll вне 1–10: ${c}`);
      let r, Z;
      if (branch === "A") {
        const P = br.covering.reduce((best, p) => {
          if (!best) return p;
          const a = pieceAP(p, zone, f.wearer, hit), b = pieceAP(best, zone, f.wearer, hit);
          return a > b || (a === b && (p.layer ?? 0) > (best.layer ?? 0)) ? p : best;
        }, null);
        const a = Math.max(0, permAP(P, zone, f.wearer));
        const updated = syncErased({ ...P, corrosion: { ...(P.corrosion ?? {}), [zone]: (P.corrosion?.[zone] ?? 0) + c } }, f.wearer);
        r = Math.max(0, c - a);
        fp = fp.map((p) => (p === P ? updated : p));
        br = zoneBreakdown(zone, fp, f.wearer, hit);
        Z = br.zoneAP0;
        corrosion = { branch, piece: index[f.pieces.indexOf(P)], roll: c, absorbed: Math.min(c, a) };
      } else {
        r = c;
        Z = br.zoneAP0;
        corrosion = { branch, piece: null, roll: c, absorbed: 0 };
      }
      zoneAP = Math.max(0, Z - r);
      excess = Math.max(0, r - Z);
    } else corrosion = { branch: null, piece: null, roll: null, absorbed: 0 };
  }

  // 4. ББ «Вязкой» и урон
  const penA = br.covering.some((p) => p.viscous) ? hit.penArmour : hit.penArmourNoViscous;
  const dealt = Math.max(0, rawAfter - tb - Math.max(0, apMul * zoneAP - penA));
  const newPieces = pieces.map((p, i) => {
    const j = index.indexOf(i);
    return j >= 0 ? fp[j] : p;
  });
  return {
    route: "general", cancelled: false, stoppedByCover: false, coverAP: cv.coverAP, rawAfterCover: rawAfter,
    zoneAP, excess, penA, dealt, dealtTotal: dealt + excess, corrosion, pieces: newPieces, cover: newCover,
  }; // T-001: флаги всегда явные — дошло до шагов 3–4 (даже при dealtTotal = 0), укрытие не остановило
}

/* ───────────── пп. 8–9 ───────────── */

/**
 * Зона по Таблице 3-12 панциря Сабаторума (п. 8, исправление D-035): 01–05 голова, 06–10 правая рука,
 * 11–14 левая рука, 15–70 торс, 71–85 правая нога, 86–00 левая нога. Число — как в OW-COMBAT-HIT-LOCATION.
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Дополнения/Братья по оружию/03 Жизнь гвардейца/25 Доспехи.md — Таблица 3-12, лёгкий панцирь Сабаторума
 * @param {number} n 1–100 (переставленное число)
 * @returns {string}
 */
export function sabatorumZone(n) {
  int(n, "locationNumber", 1);
  if (n > 100) throw new RangeError(`locationNumber вне 1–100: ${n}`);
  return n <= 5 ? "head" : n <= 10 ? "rightArm" : n <= 14 ? "leftArm" : n <= 70 ? "body" : n <= 85 ? "rightLeg" : "leftLeg";
}

/**
 * Производные штрафы носимой брони (п. 9): −30 к «Скрытности» при табличном ОБ > 7 на любой зоне; −10 к Ловкости
 * при доспехе низкого качества.
 * @rule OW-COMBAT-ARMOUR
 * @see Only War — Книга правил/06 Арсенал/28 Доспехи.md — с. 190–192: тяжёлая броня −30 к «Скрытности»
 * @see Only War — Книга правил/06 Арсенал/05 Качество снаряжения.md — доспех низкого качества −10 к Ловкости
 * @param {object[]} pieces
 * @returns {{stealth: number, agility: number}}
 */
export function armourPenalties(pieces) {
  checkPieces(pieces);
  const heavy = pieces.some((p) => p.zones.some((z) => apAt(p, z) > 7));
  const poor = pieces.some((p) => p.quality === "poor");
  return { stealth: heavy ? -30 : 0, agility: poor ? -10 : 0 };
}

