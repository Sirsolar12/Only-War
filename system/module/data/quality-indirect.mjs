/**
 * «Навесное (X)» (Indirect) (OW-COMBAT-QUALITY-INDIRECT): стрельба по невидимой цели — штраф −10,
 * полное действие, помощь товарища и целеуказатель (п. 1); точки падения — смещение **каждого**
 * попадания (к10 − БДБ от его точки прицеливания) и промахов (Xк10 м, с товарищем Xк5, от
 * `primaryAim`) по схеме направлений с. 247 (п. 2–3, п. 5, D-119, D-103); осечка — точек падения нет
 * (`impacts = []`), физический исход снаряда задаёт `OW-COMBAT-JAMS` целиком (п. 3, ревью Q-108,
 * D-101 «г»). Попадания приходят **списком** `hitList[]` с точкой каждого (ревью Q-108): одиночный —
 * 1 от ACTIONS п. 6, очереди — распределение BURST-HITS, «Спаренное» — QUALITY-USE п. 2. Взрыв в
 * фактической точке — `OW-COMBAT-QUALITY-AREA` п. 1 (контракт центра Q-106/Q-108: `inBlastCentre`
 * AREA считает по расстоянию до фактической точки — основная цель, отнесённая смещением, вне центра).
 * Выход п. 1 — `testModifiers` рядом с выходом ACTIONS п. 4 (сумма и предел ±60 — один раз,
 * `OW-CORE-DIFFICULTY`, D-016, ревью Q-117); направление паники «Огня» (`fire.mjs`, `directionD10`) —
 * тот же сектор схемы (`scatterDirection`, D-119).
 */

import { optionalObject, optionalArray, optionalBool } from "./validate.mjs";

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-QUALITY-INDIRECT)`); };
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const isStr = (v) => typeof v === "string" && v.length > 0;
const intGE = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`); return v; };
const isBool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };

/** Грань к10 схемы направлений: «0» = 10 (п. 5), остальные 1–10. */
const face10 = (v, name) => {
  if (v === 0) return 10; // «0» = 10 [Ц3]
  intGE(v, name, 1);
  if (v > 10) fail(`${name} вне 1–10 (или 0 = 10): ${v}`);
  return v;
};

/** Действия, к которым применяются штраф −10 и полное действие (п. 1, [Ц2]).
 * @rule OW-COMBAT-QUALITY-INDIRECT
 */
export const INDIRECT_ACTIONS = Object.freeze(new Set(["standardAttack", "semiAuto", "fullAuto"]));
/** Действия, разрешённые по невидимой цели с тем же штрафом −10 (D-127 «л»): тип и так полный. @internal */
const INDIRECT_SHOT_ACTIONS = Object.freeze(new Set(["suppressingFire", "calledShot"]));

/**
 * Схема направлений (п. 5, с. 247; D-119): 8 секторов к10 («0» = 10); «назад-влево» и «назад-вправо»
 * выпадают вдвое чаще (по 20 %). Угол — от «2» по часовой. Ориентация (D-119 «а», «б»): при стрельбе
 * «2» — от стрелка вдоль линии «стрелок → точка прицеливания», за цель (перелёт); «8» — к стрелку
 * (недолёт); без стрелка (отбрасывание, паника горящего, бегство тела, галлюцинации) — «2» куда
 * обращён персонаж. Особые значения — владельцы (`OW-COMBAT-QUALITY-ONHIT`); вертикальная плоскость
 * (невесомость) — вне объёма.
 * @rule OW-COMBAT-QUALITY-INDIRECT
 */
export const SCATTER_DIAGRAM = Object.freeze([
  Object.freeze({ faces: [1], direction: "forwardLeft", angle: 315, label: "вперёд-влево" }),
  Object.freeze({ faces: [2], direction: "forward", angle: 0, label: "вперёд" }),
  Object.freeze({ faces: [3], direction: "forwardRight", angle: 45, label: "вперёд-вправо" }),
  Object.freeze({ faces: [4], direction: "left", angle: 270, label: "влево" }),
  Object.freeze({ faces: [5], direction: "right", angle: 90, label: "вправо" }),
  Object.freeze({ faces: [6, 7], direction: "backLeft", angle: 225, label: "назад-влево" }),
  Object.freeze({ faces: [8], direction: "back", angle: 180, label: "назад" }),
  Object.freeze({ faces: [9, 10], direction: "backRight", angle: 135, label: "назад-вправо" }),
]);

/**
 * Рейтинг «Навесного» (п. 0): число профиля; без числа — запасное значение по D-113
 * (стаб-«Сотрясатель» — 5, как у орудия «Василиск»; «Аккатран Mk III» — 2, как у пехотных миномётов);
 * без числа и без аналога — 1 (D-103 «а»). Особенность снята (экипаж «Василиска», [Ц9]) или её нет —
 * `null`: обычная стрельба, эта карточка не применяется.
 * @rule OW-COMBAT-QUALITY-INDIRECT
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Навесное (Х) (Indirect (X)).md — рейтинг
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/34 Сражения верхом.md — «Сотрясатель» без числа (D-113)
 * @param {object} p `{ profile }` — `profile` — `{ id, indirect }`: `indirect` — число ≥ 1, `true`
 *   (без числа — запасное по D-113/D-103 «а»), `false`/`null`/нет (особенности нет или снята)
 * @returns {number|null} рейтинг X или `null` — обычная стрельба [Ц9]
 * @throws {RangeError} `profile` не объект, `id` не строка, `indirect` — число < 1
 */
export function indirectRating(p = {}) {
  const { profile } = optionalObject(p, "indirectRating"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(profile)) fail("profile должен быть объектом { id, indirect }");
  const ind = profile.indirect;
  if (ind === undefined || ind === null || ind === false) return null; // [Ц9]: без особенности — обычная стрельба
  if (typeof ind === "number") return intGE(ind, "profile.indirect", 1);
  if (ind !== true) fail(`profile.indirect: ${ind} (число ≥ 1, true или false/null)`);
  if (!isStr(profile.id)) fail("profile.id — непустая строка (запасной рейтинг по D-113/D-103 «а»)");
  if (/Василиск|Сотрясатель/.test(profile.id)) return 5; // D-113
  if (/Аккатран/.test(profile.id)) return 2; // D-113
  return 1; // D-103 «а»
}

/**
 * Подготовка атаки по невидимой цели (п. 1): без `knownLocation` атака невозможна
 * (`NO_TARGET_LOCATION`) [Ц2]; иначе выход этой карточки `testModifiers` — `indirect` −10, если нет
 * помощи товарища в контакте ([Ц2][Ц5], D-103 «в»), плюс `gmPenalties` отдельными элементами (ревью
 * Q-117) **только при невидимой цели** (B-032 O1, ревью Q-176 — карточка п. 3: штрафы Мастера
 * относятся к стрельбе по невидимой цели) и целеуказатель `targeter` +20 [Ц7]; сумма и предел ±60 —
 * один раз (`OW-CORE-DIFFICULTY`).
 * Это **не** вход `attackTestModifiers` ACTIONS п. 4 — вызывающая сторона кладёт список рядом. Тип
 * действия — `full` (грант `typeOverride` для ACTIONS) [Ц2]; «Бомбардир» — `half` [Ц8]; помощь
 * товарища меняет только штраф, не тип. Видимая цель — обычный тест и тип (смещение п. 2–3 всё равно
 * действует, D-103 «б»).
 * `suppressingFire` и `calledShot` — разрешены по невидимой цели (D-127 «л», вход `action` п. 0
 * расширен, ревью Q-190 B3) с тем же штрафом −10 (снимается `comradeAssist`); их тип и так полный —
 * `actionType`/`grant` — `null`, «Бомбардир» не действует. Прочие действия вне
 * `INDIRECT_ACTIONS`/`INDIRECT_SHOT_ACTIONS` — `outsideScope`: штраф и полное действие не
 * применяются, видимость — карточка действия (❓ п. 1).
 * @rule OW-COMBAT-QUALITY-INDIRECT
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Навесное (Х) (Indirect (X)).md — с. 176–177
 * @param {object} p `{ action, seesTarget, knownLocation, comradeAssist?, bombardier?, targeter?, gmPenalties? }`
 * @param {string} p.action действие атаки (`standardAttack | semiAuto | fullAuto | suppressingFire | calledShot`)
 * @param {boolean} p.seesTarget видит ли стрелок цель
 * @param {boolean} p.knownLocation знает ли стрелок, где цель (корректировщик, ауспик, союзник [Ц1])
 * @param {boolean} [p.comradeAssist=false] товарищ стрелка в контакте, готовый помочь (D-103 «в»)
 * @param {boolean} [p.bombardier=false] талант «Бомбардир» [Ц8]
 * @param {boolean} [p.targeter=false] грант целеуказателя на этот тест [Ц7]
 * @param {Array<{source: string, value: number}>} [p.gmPenalties] доп. штрафы Мастера [Ц2]
 * @returns {{ok: boolean, code?: "NO_TARGET_LOCATION", outsideScope?: boolean,
 *   testModifiers: Array<{source: string, value: number}>, actionType: "full"|"half"|null,
 *   grant: {kind: "typeOverride", source: "indirect", id: string, type: "full"|"half"}|null}}
 * @throws {RangeError} `action`/флаги неверны, элемент `gmPenalties` без `source`/`value`
 */
export function indirectAttack(p = {}) {
  p = optionalObject(p, "indirectAttack"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const { action, seesTarget, gmPenalties = [] } = p;
  if (!isStr(action)) fail(`action: ${action}`);
  isBool(seesTarget, "seesTarget");
  optionalBool(p.knownLocation, "knownLocation"); // Q-263 (C-069): не boolean — RangeError
  optionalBool(p.comradeAssist, "comradeAssist"); // Q-263 (C-069): null/строка — RangeError
  optionalBool(p.bombardier, "bombardier");
  optionalBool(p.targeter, "targeter");
  if (!Array.isArray(gmPenalties)) fail(`gmPenalties должен быть массивом: ${gmPenalties}`);
  const mods = [];
  const isShot = INDIRECT_SHOT_ACTIONS.has(action); // suppressingFire/calledShot — D-127 «л»
  if (!INDIRECT_ACTIONS.has(action) && !isShot) {
    return { ok: true, outsideScope: true, testModifiers: mods, actionType: null, grant: null }; // ❓ п. 1 — карточка действия
  }
  if (!seesTarget && p.knownLocation !== true) return { ok: false, code: "NO_TARGET_LOCATION" }; // [Ц2]
  if (!seesTarget && !p.comradeAssist) mods.push({ source: "indirect", value: -10 }); // [Ц2][Ц5], D-127 «л» — и для suppressingFire/calledShot
  if (p.targeter === true) mods.push({ source: "targeter", value: 20 }); // [Ц7]
  gmPenalties.forEach((m, i) => {
    if (!isObj(m) || !isStr(m.source) || typeof m.value !== "number" || !Number.isFinite(m.value)) {
      fail(`gmPenalties[${i}] должен быть { source, value }`);
    }
    if (seesTarget) return; // B-032 O1: штрафы Мастера — только при невидимой цели (п. 3, Q-176); валидация — всегда
    mods.push({ source: m.source, value: m.value }); // ревью Q-117: отдельные элементы того же списка
  });
  // suppressingFire/calledShot: тип каталожный полный — typeOverride не выдаётся, «Бомбардир» не уменьшает (D-127 «л»)
  const actionType = isShot ? null : seesTarget ? null : p.bombardier ? "half" : "full"; // [Ц2], [Ц8]; D-103 «б»
  const grant = actionType ? { kind: "typeOverride", source: "indirect", id: action, type: actionType } : null;
  return { ok: true, testModifiers: mods, actionType, grant };
}

/**
 * Сектор схемы направлений (п. 5, D-119): грань к10 («0» = 10) → направление, угол от «2» и подпись.
 * Тот же сектор использует паника горящего (`fire.mjs`, `directionD10`, D-119) и отбрасывание.
 * @rule OW-COMBAT-QUALITY-INDIRECT
 * @see Only War — Книга правил/08 Бой/Боевые условия/Промахи и разброс.md — с. 247, рисунок схемы
 * @param {number} roll грань к10 (1–10; 0 = 10)
 * @returns {{roll: number, direction: string, angle: number, label: string}} направление и угол (°) от «2» по часовой
 * @throws {RangeError} грань вне 0–10
 */
export function scatterDirection(roll) {
  const face = face10(roll, "roll");
  const sector = SCATTER_DIAGRAM.find((s) => s.faces.includes(face));
  return { roll: face, direction: sector.direction, angle: sector.angle, label: sector.label };
}

/** Сектор по грани + расстояние смещения попадания: `max(0, к10 − bsBonus)` м (п. 2, [Ц3]). */
function shifted(roll, bsBonus) {
  const sector = scatterDirection(roll);
  return { ...sector, distance: Math.max(0, sector.roll - bsBonus) };
}

/**
 * Смещение попаданий (п. 2) [Ц3][Ц6]: для **каждого** элемента `hitList` — один бросок к10 («0» = 10):
 * направление — сектор схемы; расстояние `max(0, к10 − bsBonus)` м от **его** `aimPoint` (D-103 «б» —
 * всегда, даже при видимой цели). Расстояние 0 — попадание в саму цель. Назначенные разным целям
 * попадания смещаются каждое от своей точки (очереди BURST-HITS, «Спаренное»). «Бомбардир»: два
 * броска, игрок выбирает один целиком (направление и расстояние из одного броска) [Ц8] — без `chosen`
 * возвращаются `options` и `pending: true`, выбор делает вызывающая сторона.
 * @rule OW-COMBAT-QUALITY-INDIRECT
 * @param {object} p `{ hitList, bsBonus, rolls, bombardierRolls?, chosen? }`
 * @param {Array<{hitId: string, aimPoint: object}>} p.hitList итоговые попадания атаки с точкой каждого (п. 0)
 * @param {number} p.bsBonus бонус Дальнего боя стрелка (не БС — кейс 7a)
 * @param {number[]} p.rolls грань к10 каждого попадания (1–10; 0 = 10)
 * @param {Array<[number, number]>} [p.bombardierRolls] пары граней «Бомбардира» [Ц8]
 * @param {Array<number>} [p.chosen] выбор игрока: индекс 0|1 для каждого попадания (без — `pending`)
 * @returns {{impacts: Array<{kind: "hit", hitId: string, from: object, roll: number, direction: string,
 *   angle: number, distance: number, options?: Array<object>, chosen?: number, pending?: boolean}>}}
 * @throws {RangeError} длины массивов не совпадают, грани/выбор вне диапазонов, `bsBonus` < 0
 */
export function shiftHits(p = {}) {
  p = optionalObject(p, "shiftHits"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const { hitList, bsBonus, rolls, bombardierRolls = null, chosen = [] } = p;
  const chosenList = optionalArray(chosen, "p.chosen"); // Q-263 (C-069): null/запись — RangeError
  if (!Array.isArray(hitList)) fail(`hitList должен быть массивом: ${hitList}`);
  intGE(bsBonus, "bsBonus", 0);
  if (!Array.isArray(rolls)) fail(`rolls должен быть массивом граней к10: ${rolls}`);
  if (rolls.length !== hitList.length) fail(`rolls: ${rolls.length} граней на ${hitList.length} попаданий`);
  if (bombardierRolls !== null && (!Array.isArray(bombardierRolls) || bombardierRolls.length !== hitList.length)) {
    fail("bombardierRolls — пары граней по попаданию («Бомбардир» [Ц8])");
  }
  hitList.forEach((h, i) => {
    if (!isObj(h) || !isStr(h.hitId) || h.aimPoint === undefined || h.aimPoint === null) {
      fail(`hitList[${i}] должен быть { hitId, aimPoint } (п. 0, ревью Q-108)`);
    }
  });
  const impacts = hitList.map((h, i) => {
    const base = { kind: "hit", hitId: h.hitId, from: h.aimPoint };
    if (bombardierRolls !== null) {
      const pair = bombardierRolls[i].map((r) => shifted(r, bsBonus));
      if (chosenList[i] === undefined) return { ...base, options: pair, pending: true }; // выбор игрока [Ц8]
      if (chosenList[i] !== 0 && chosenList[i] !== 1) fail(`chosen[${i}]: ${chosenList[i]} (0 | 1)`);
      return { ...base, ...pair[chosenList[i]], options: pair, chosen: chosenList[i] };
    }
    return { ...base, ...shifted(rolls[i], bsBonus) };
  });
  return { impacts };
}

/**
 * Точки падения промахов (п. 3) [Ц4][Ц5]: `misses = max(0, shotsFired − hitList.length)` считает
 * вызывающая сторона (`scatterImpacts`); для каждого промаха — направление к10 по схеме, расстояние
 * `Xк10` м, с `comradeAssist` — `Xк5` м, от `primaryAim` (исходная точка цели атаки). Доп. попадание
 * «Спаренного» сверх режима даёт `misses = 0`. «Бомбардир»: два броска (направление и расстояние
 * вместе), выбор игрока [Ц8].
 * @rule OW-COMBAT-QUALITY-INDIRECT
 * @param {object} p `{ indirect, misses, primaryAim, comradeAssist?, directionRolls, distanceRolls, bombardierRolls?, chosen? }`
 * @param {number} p.indirect рейтинг «Навесного (X)» (≥ 1)
 * @param {number} p.misses число промахов (≥ 0)
 * @param {object} p.primaryAim исходная точка цели атаки (для промахов)
 * @param {boolean} [p.comradeAssist=false] помощь товарища — к5 вместо к10 [Ц5]
 * @param {number[]} p.directionRolls грань к10 направления каждого промаха
 * @param {Array<number[]>} p.distanceRolls грани `X` костей расстояния каждого промаха (к10; с товарищем к5 — 1–5)
 * @param {Array<{directionRoll: number[], distanceRolls: number[][]}>} [p.bombardierRolls] пары бросков «Бомбардира»:
 *   `directionRoll: [d1, d2]`, `distanceRolls: [грани1, грани2]` (направление и расстояние вместе) [Ц8]
 * @param {Array<number>} [p.chosen] выбор игрока 0|1 (без — `pending`)
 * @returns {{impacts: Array<{kind: "miss", from: object, roll: number, direction: string, angle: number,
 *   distance: number, options?: Array<object>, chosen?: number, pending?: boolean}>}}
 * @throws {RangeError} `indirect` < 1, длины не совпадают, грани вне диапазонов
 */
export function missImpacts(p = {}) {
  p = optionalObject(p, "missImpacts"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const { indirect, misses, primaryAim, comradeAssist = false, directionRolls, distanceRolls, bombardierRolls = null, chosen = [] } = p;
  const chosenList = optionalArray(chosen, "p.chosen"); // Q-263 (C-069): null/запись — RangeError
  intGE(indirect, "indirect", 1);
  intGE(misses, "misses", 0);
  if (primaryAim === undefined || primaryAim === null) fail("primaryAim обязателен (промахи смещаются от него, п. 3)");
  isBool(comradeAssist, "comradeAssist");
  if (!Array.isArray(directionRolls) || !Array.isArray(distanceRolls)) fail("directionRolls/distanceRolls — массивы");
  if (directionRolls.length !== misses || distanceRolls.length !== misses) {
    fail(`directionRolls/distanceRolls: по ${misses} промахам, а не ${directionRolls.length}/${distanceRolls.length}`);
  }
  if (bombardierRolls !== null && (!Array.isArray(bombardierRolls) || bombardierRolls.length !== misses)) {
    fail("bombardierRolls — пары бросков по промахам («Бомбардир» [Ц8])");
  }
  const distFaces = (faces, what) => {
    if (!Array.isArray(faces) || faces.length !== indirect) fail(`${what}: ${indirect} граней к${comradeAssist ? 5 : 10}`);
    faces.forEach((f, j) => {
      if (comradeAssist) {
        intGE(f, `${what}[${j}]`, 1);
        if (f > 5) fail(`${what}[${j}] вне 1–5: ${f}`);
      } else face10(f, `${what}[${j}]`);
    });
    return faces.reduce((a, b) => a + b, 0);
  };
  const impacts = [];
  for (let i = 0; i < misses; i++) {
    const base = { kind: "miss", from: primaryAim };
    if (bombardierRolls !== null) {
      const b = bombardierRolls[i];
      if (!isObj(b) || !Array.isArray(b.directionRoll) || b.directionRoll.length !== 2
        || !Array.isArray(b.distanceRolls) || b.distanceRolls.length !== 2) {
        fail(`bombardierRolls[${i}] должен быть { directionRoll: [d1, d2], distanceRolls: [грани1, грани2] } («Бомбардир» [Ц8])`);
      }
      const options = b.directionRoll.map((d, k) => ({
        ...scatterDirection(d),
        distance: distFaces(b.distanceRolls[k], `bombardierRolls[${i}].distanceRolls[${k}]`),
      }));
      if (chosenList[i] === undefined) { impacts.push({ ...base, options, pending: true }); continue; } // выбор игрока [Ц8]
      if (chosenList[i] !== 0 && chosenList[i] !== 1) fail(`chosen[${i}]: ${chosenList[i]} (0 | 1)`);
      impacts.push({ ...base, ...options[chosenList[i]], options, chosen: chosenList[i] });
      continue;
    }
    impacts.push({ ...base, ...scatterDirection(directionRolls[i]), distance: distFaces(distanceRolls[i], `distanceRolls[${i}]`) });
  }
  return { impacts };
}

/** Осечка «Навесного»: заклинившее оружие или неразорвавшийся/детонировавший снаряд (п. 3, ревью Q-108). */
function isJammed(jam) {
  if (jam === null || jam === undefined) return false;
  if (!isObj(jam)) fail(`jam должен быть объектом (выход resolveJam, OW-COMBAT-JAMS) или null: ${jam}`);
  isBool(jam.jammed, "jam.jammed");
  return jam.jammed === true || jam.dud != null; // ревью Q-108: не один флаг jammed
}

/**
 * Точки падения всей атаки (п. 2–3): попадания — `shiftHits` (п. 2), промахи — `missImpacts` (п. 3);
 * **осечка** (`jam.jammed` или задан `jam.dud` — ревью Q-108) — точек падения нет: `impacts = []`,
 * расход — полная стоимость (D-101 «г», OW-COMBAT-AMMO), но списанный боезапас не равен упавшим
 * снарядам: физический исход — только JAMS (`dud: 'dud'` — потерян; `'barrel'`/`detonation` — взрыв
 * у стрелка по `OW-COMBAT-QUALITY-AREA` п. 1, `detonationRaw` вполсилы, оружие уничтожено).
 * `forcedMiss` без `jammed`/`dud` (высшее качество, JAMS п. 2.3) — обычный промах [Ц4].
 * @rule OW-COMBAT-QUALITY-INDIRECT
 * @see Only War — Книга правил/06 Арсенал/16 Гранаты, ракеты и мины.md — с. 178–180: неразорвавшиеся снаряды
 * @param {object} p `{ jam?, shotsFired, hitList, primaryAim, indirect, bsBonus, comradeAssist?,
 *   hitRolls, missDirectionRolls, missDistanceRolls, bombardierHitRolls?, bombardierMissRolls?, chosenHit?, chosenMiss? }`
 * @param {object|null} [p.jam] выход `resolveJam` (`{ jammed, forcedMiss, dud, detonation, destroyed }`, п. 0)
 * @param {number} p.shotsFired выстрелы режима (от OW-COMBAT-AMMO)
 * @returns {{jammed: boolean, misses: number, impacts: Array<object>}} попадания и промахи (п. 2–3)
 * @throws {RangeError} неверные входы (как у `shiftHits`/`missImpacts`), `shotsFired` < 0
 */
export function scatterImpacts(p = {}) {
  p = optionalObject(p, "scatterImpacts"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const { jam = null, shotsFired, hitList, primaryAim, indirect, bsBonus, comradeAssist = false,
    hitRolls, missDirectionRolls, missDistanceRolls,
    bombardierHitRolls = null, bombardierMissRolls = null, chosenHit = [], chosenMiss = [] } = p;
  if (isJammed(jam)) return { jammed: true, misses: 0, impacts: [] }; // п. 3: точек падения нет (Q-108)
  intGE(shotsFired, "shotsFired", 0);
  const hits = shiftHits({ hitList, bsBonus, rolls: hitRolls, bombardierRolls: bombardierHitRolls, chosen: chosenHit });
  const misses = Math.max(0, shotsFired - hitList.length); // [Ц4]; «Спаренное» сверх режима — misses ≥ 0
  const miss = missImpacts({ indirect, misses, primaryAim, comradeAssist, directionRolls: missDirectionRolls, distanceRolls: missDistanceRolls, bombardierRolls: bombardierMissRolls, chosen: chosenMiss });
  return { jammed: false, misses, impacts: [...hits.impacts, ...miss.impacts] };
}
