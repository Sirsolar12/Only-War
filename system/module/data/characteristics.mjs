/**
 * Характеристики: бонус, урон характеристике, итоговое значение с улучшениями.
 */

/**
 * Бонус характеристики — число полных десятков итогового значения.
 * @rule OW-CORE-CHAR-BONUS
 * @param {number} value итоговое значение характеристики
 */
export function characteristicBonus(value) {
  return Math.floor(Math.max(0, value) / 10);
}

/**
 * Значение с учётом урона характеристике: не ниже 0.
 * @rule OW-CORE-CHAR-BONUS
 * @param {number} value  значение до урона
 * @param {number} [damage=0] урон характеристике
 */
export function effectiveCharacteristic(value, damage = 0) {
  return Math.max(0, value - damage);
}
