/**
 * Раны, обычный и критический урон (учёт на листе, D-022).
 */

const int = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${v}`);
  return v;
};

/**
 * 1к5 — к10, делённый на 2 с округлением вверх (D-014).
 * @rule OW-CHAR-WOUNDS
 * @param {number} d10 результат к10 (1–10)
 * @throws {RangeError} к10 вне 1–10
 */
export function d5FromD10(d10) {
  if (!Number.isInteger(d10) || d10 < 1 || d10 > 10) throw new RangeError(`к10 должен быть целым 1–10: ${d10}`);
  return Math.ceil(d10 / 2);
}

/**
 * Стартовые раны: база специальности + 1к5 + модификатор полка/происхождения.
 * @rule OW-CHAR-WOUNDS
 * @param {number} base     база специальности
 * @param {number} d10      бросок к10 для 1к5
 * @param {number} [modifier=0] сумма модификаторов полка и происхождения (может быть отрицательной)
 * @throws {RangeError} неверные данные; итог < 0 — недопустимый `wounds.max` (без молчаливого обрезания)
 */
export function startingWounds(base, d10, modifier = 0) {
  int(base, "база ран");
  if (!Number.isInteger(modifier)) throw new RangeError(`модификатор ран должен быть целым: ${modifier}`);
  const total = base + d5FromD10(d10) + modifier;
  if (total < 0) throw new RangeError(`стартовые раны отрицательны (${base} + к5 + ${modifier} = ${total}) — ошибка данных`);
  return total;
}

/**
 * Проверить состояние ран: `max` ≥ 0, `damage` 0…max, `crit` ≥ 0.
 * @rule OW-CHAR-WOUNDS
 * @param {{max: number, damage: number, crit: number}} w
 * @throws {RangeError} неверное состояние — ошибка данных
 */
export function assertWounds(w) {
  int(w?.max, "wounds.max");
  int(w.damage, "damage");
  int(w.crit, "crit");
  if (w.damage > w.max) throw new RangeError(`damage ${w.damage} больше wounds.max ${w.max}`);
  return w;
}

/**
 * Критически ранен ⇔ `crit > 0`.
 * @rule OW-CHAR-WOUNDS
 * @param {{max: number, damage: number, crit: number}} w
 */
export function isCriticallyWounded(w) {
  return assertWounds(w).crit > 0;
}

/**
 * Получить `n` урона. `crit = 0`: урон копится в `damage`, излишек сверх `wounds.max` — в `crit` (D-019).
 * `crit > 0`: весь урон идёт в `crit`. Максимум ран не меняется.
 * @rule OW-CHAR-WOUNDS
 * @param {{max: number, damage: number, crit: number}} w
 * @param {number} n урон (целое ≥ 0)
 * @returns {{max: number, damage: number, crit: number}} новое состояние
 */
export function applyDamage(w, n) {
  assertWounds(w);
  int(n, "урон");
  if (w.crit > 0) return { ...w, crit: w.crit + n };
  const total = w.damage + n;
  if (total <= w.max) return { ...w, damage: total };
  return { ...w, damage: w.max, crit: total - w.max };
}

/**
 * Лечение, которое «не работает на критический урон»: уменьшает только `damage`, `crit` не меняется (D-022).
 * @rule OW-CHAR-WOUNDS
 * @param {{max: number, damage: number, crit: number}} w
 * @param {number} n вылеченный урон (целое ≥ 0)
 */
export function healNormalDamage(w, n) {
  assertWounds(w);
  int(n, "лечение");
  return { ...w, damage: Math.max(0, w.damage - n) };
}
