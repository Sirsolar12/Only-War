/**
 * Усталость.
 */

/**
 * Штраф к тестам при хотя бы одном уровне усталости (не растёт с уровнями).
 * @rule OW-COMBAT-FATIGUE
 */
export const FATIGUE_PENALTY = -10;

/**
 * Модификатор теста от усталости. Входит в сумму модификаторов под пределом ±60.
 * @rule OW-COMBAT-FATIGUE
 * @param {number} level уровни усталости
 * @param {object} [opts] `{ tireless, tasteOfAsh, neverDie }`:
 *   `tireless: true` — грант «Неутомимого» [Ц8] (D-130 «в», B-048) → модификатор 0;
 *   `neverDie: true` — «Неубиваемый» (усталость, D-140 «в», до конца боя) → модификатор 0;
 *   `tasteOfAsh: true` — искажение «Вкус пепла» (D-140 «д») → модификатор −20 (при `tireless` — 0);
 *   счётчик, потеря сознания и отдых — как обычно; флаги не boolean — `RangeError`
 */
export function fatigueModifier(level, { tireless, tasteOfAsh, neverDie } = {}) {
  for (const [name, v] of [["tireless", tireless], ["tasteOfAsh", tasteOfAsh], ["neverDie", neverDie]]) {
    if (v !== undefined && typeof v !== "boolean") throw new RangeError(`${name} должен быть boolean: ${v}`);
  }
  if (tireless === true) return 0; // «Неутомимый» [Ц8]
  if (neverDie === true) return 0; // «Неубиваемый» (усталость), D-140 «в»
  if (tasteOfAsh === true) return level >= 1 ? -20 : 0; // «Вкус пепла», D-140 «д»
  return level >= 1 ? FATIGUE_PENALTY : 0;
}

/**
 * Длительность потери сознания от усталости: 10 − БВ минут, минимум 1 (D-019);
 * искажение «Вкус пепла» (`tasteOfAsh: true`, D-140 «д») — `2 × max(1, 10 − Т)` минут [Ц7].
 * @rule OW-COMBAT-FATIGUE
 * @param {number} toughnessBonus бонус Выносливости
 * @param {object} [opts] `{ tasteOfAsh }` — флаг не boolean — `RangeError`
 */
export function unconsciousMinutes(toughnessBonus, { tasteOfAsh } = {}) {
  if (tasteOfAsh !== undefined && typeof tasteOfAsh !== "boolean") throw new RangeError(`tasteOfAsh должен быть boolean: ${tasteOfAsh}`);
  const minutes = Math.max(1, 10 - toughnessBonus);
  return tasteOfAsh === true ? 2 * minutes : minutes;
}

/**
 * Получить уровни усталости. Больше БВ — без сознания; после пробуждения усталость = БВ.
 * @rule OW-COMBAT-FATIGUE
 * @param {number} toughnessBonus бонус Выносливости (порог)
 * @param {number} current        текущая усталость
 * @param {number} gained         полученные уровни
 * @param {object} [opts] `{ tasteOfAsh, neverDie }`: `tasteOfAsh` — беспамятство ×2 (D-140 «д»);
 *   `neverDie: true` — «Неубиваемый» (усталость, D-140 «в», до конца боя): потери сознания при
 *   `fatigue > Т` нет, счётчик растёт как обычно; по окончании боя — `applyFatigue(Т, fatigue, 0,
 *   { tasteOfAsh })` без `neverDie` (TALANTS-MISC п. 3.4). Флаги не boolean — `RangeError`
 * @returns {{fatigue: number, unconscious: boolean, minutes?: number, wakeFatigue?: number}}
 */
export function applyFatigue(toughnessBonus, current, gained, { tasteOfAsh, neverDie } = {}) {
  for (const [name, v] of [["tasteOfAsh", tasteOfAsh], ["neverDie", neverDie]]) {
    if (v !== undefined && typeof v !== "boolean") throw new RangeError(`${name} должен быть boolean: ${v}`);
  }
  const fatigue = Math.max(0, current + gained);
  if (fatigue <= toughnessBonus || neverDie === true) return { fatigue, unconscious: false };
  return { fatigue, unconscious: true, minutes: unconsciousMinutes(toughnessBonus, { tasteOfAsh }), wakeFatigue: toughnessBonus };
}

/**
 * Отдых: −1 уровень за час; 6 часов подряд снимают всю усталость, включая маршевую (D-024).
 * Усталость форсированного марша при отдыхе короче 6 часов подряд проходит по 1 уровню за 2 часа ([Ц6] карточки).
 * Время без сознания отдыхом не считается ([Ц3]) — его сюда не передавать.
 * @rule OW-COMBAT-FATIGUE
 * @param {number} level  текущая усталость
 * @param {number} hours  полных часов отдыха (без боёв, психосил и выматывающей активности)
 * @param {{consecutive?: boolean, forcedMarch?: boolean}} [opts]
 * @throws {RangeError} нецелые или отрицательные усталость/часы — ошибка данных
 */
export function restFatigue(level, hours, { consecutive = false, forcedMarch = false } = {}) {
  if (!Number.isInteger(level) || level < 0) throw new RangeError(`усталость должна быть целым ≥ 0: ${level}`);
  if (!Number.isInteger(hours) || hours < 0) throw new RangeError(`часы отдыха должны быть целым ≥ 0: ${hours}`);
  if (consecutive && hours >= 6) return 0;
  if (forcedMarch) return Math.max(0, level - Math.floor(hours / 2));
  return Math.max(0, level - hours);
}
