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
 * @param {object} [opts] `{ tireless }` — грант «Неутомимого» [Ц8] (D-130 «в», B-048):
 *   `tireless: true` → модификатор 0; счётчик, потеря сознания и отдых — как обычно
 */
export function fatigueModifier(level, { tireless } = {}) {
  if (tireless !== undefined && typeof tireless !== "boolean") throw new RangeError(`tireless должен быть boolean: ${tireless}`);
  if (tireless === true) return 0; // «Неутомимый» [Ц8]
  return level >= 1 ? FATIGUE_PENALTY : 0;
}

/**
 * Длительность потери сознания от усталости: 10 − БВ минут, минимум 1 (D-019).
 * @rule OW-COMBAT-FATIGUE
 * @param {number} toughnessBonus бонус Выносливости
 */
export function unconsciousMinutes(toughnessBonus) {
  return Math.max(1, 10 - toughnessBonus);
}

/**
 * Получить уровни усталости. Больше БВ — без сознания; после пробуждения усталость = БВ.
 * @rule OW-COMBAT-FATIGUE
 * @param {number} toughnessBonus бонус Выносливости (порог)
 * @param {number} current        текущая усталость
 * @param {number} gained         полученные уровни
 * @returns {{fatigue: number, unconscious: boolean, minutes?: number, wakeFatigue?: number}}
 */
export function applyFatigue(toughnessBonus, current, gained) {
  const fatigue = Math.max(0, current + gained);
  if (fatigue <= toughnessBonus) return { fatigue, unconscious: false };
  return { fatigue, unconscious: true, minutes: unconsciousMinutes(toughnessBonus), wakeFatigue: toughnessBonus };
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
