/**
 * Ступени успеха и провала.
 * @rule OW-CORE-DEGREES
 */

/**
 * Результат теста по броску к100 и цели (характеристика со всеми модификаторами).
 * Успех при `roll ≤ target`; ступени = 1 + полные десятки разности; `extra` — «дополнительные» ступени (сверх первой).
 * Принудительные 01/100 и автоисходы — отдельная карточка (OW-CORE-AUTO-SUCCESS-FAILURE), здесь не учитываются.
 * @rule OW-CORE-DEGREES
 * @param {number} roll    результат к100 (1–100)
 * @param {number} target  цель теста (может быть < 1 или > 100)
 * @returns {{success: boolean, dos: number, dof: number, extra: number}}
 */
export function computeDegrees(roll, target) {
  const success = roll <= target;
  const degrees = 1 + Math.floor(Math.abs(target - roll) / 10);
  return { success, dos: success ? degrees : 0, dof: success ? 0 : degrees, extra: degrees - 1 };
}
