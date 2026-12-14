/**
 * Раны, обычный и критический урон (учёт на листе, D-022).
 */

import { requireObject, show } from "./validate.mjs";

const int = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${show(v)}`); // D-152 (находка фаззера C-088)
  return v;
};

/**
 * 1к5 — к10, делённый на 2 с округлением вверх (D-014).
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/01 Игровой процесс/01 Игровые кости.md — к5: к10 пополам вверх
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
 * @see Only War — Книга правил/03 Создание персонажа/19 Количество ран.md — база специальности + 1к5 + модификаторы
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
 * Состояние ран (OW-CHAR-WOUNDS): `max` — максимум, `damage`/`crit` — текущий урон;
 * `damage ≤ max`. Форма владельца для `import()` (D-153 п. 4, C-088).
 * @typedef {{max: number, damage: number, crit: number}} Wounds
 */

/**
 * Проверить состояние ран: `max` ≥ 0, `damage` 0…max, `crit` ≥ 0.
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: раны, критическое ранение
 * @param {{max: number, damage: number, crit: number}} w
 * @throws {RangeError} неверное состояние — ошибка данных
 */
export function assertWounds(w) {
  requireObject(w, "wounds"); // Q-263 (C-069): null/декорированный массив — RangeError
  int(w.max, "wounds.max");
  int(w.damage, "damage");
  int(w.crit, "crit");
  if (w.damage > w.max) throw new RangeError(`damage ${show(w.damage)} больше wounds.max ${show(w.max)}`); // D-152 (находка фаззера C-088): null-proto → TypeError без show
  return w;
}

/**
 * Критически ранен ⇔ `crit > 0`.
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: раны, критическое ранение
 * @param {{max: number, damage: number, crit: number}} w
 */
export function isCriticallyWounded(w) {
  return assertWounds(w).crit > 0;
}

/**
 * Получить `n` урона. `crit = 0`: урон копится в `damage`, излишек сверх `wounds.max` — в `crit` (D-019).
 * `crit > 0`: весь урон идёт в `crit`. Максимум ран не меняется.
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: раны, критическое ранение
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
 * Разделить урон попадания на обычный и превышение, не меняя состояние (D-019, D-022; OW-COMBAT-CRITICAL п. 0, шаг 2).
 * `crit = 0`: `normal = min(n, max − damage)`, `overflow = n − normal`; `crit > 0`: `normal = 0`, `overflow = n`.
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: раны, затем критический урон
 * @param {{max: number, damage: number, crit: number}} w
 * @param {number} n урон к записи (целое ≥ 0)
 * @returns {{normal: number, overflow: number}}
 */
export function splitDamage(w, n) {
  assertWounds(w);
  int(n, "урон");
  if (w.crit > 0) return { normal: 0, overflow: n };
  const normal = Math.min(n, w.max - w.damage);
  return { normal, overflow: n - normal };
}

/**
 * Одна запись урона попадания: `damage += normal`, `crit += critAdded` (OW-COMBAT-CRITICAL п. 0, шаг 4).
 * `critAdded` — итог крит. урона попадания (превышение с прибавками талантов, OW-COMBAT-CRITICAL п. 1).
 * Без талантов `commitDamage(w, normal, overflow)` из `splitDamage(w, n)` равно `applyDamage(w, n)`.
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: раны, затем критический урон
 * @param {{max: number, damage: number, crit: number}} w
 * @param {number} normal   обычный урон (целое ≥ 0)
 * @param {number} critAdded прибавка крит. урона (целое ≥ 0)
 * @returns {{max: number, damage: number, crit: number}} новое состояние
 * @throws {RangeError} `damage + normal > max`; обычный урон при `crit > 0`; крит. урон, пока обычный не заполнен
 */
export function commitDamage(w, normal, critAdded) {
  assertWounds(w);
  int(normal, "обычный урон");
  int(critAdded, "крит. урон");
  if (w.crit > 0 && normal > 0) throw new RangeError(`критически раненый не получает обычный урон: normal ${normal}`);
  const damage = w.damage + normal;
  if (damage > w.max) throw new RangeError(`damage ${damage} больше wounds.max ${w.max}`);
  if (critAdded > 0 && w.crit === 0 && damage < w.max) {
    throw new RangeError(`крит. урон ${critAdded} при незаполненных ранах (${damage}/${w.max})`);
  }
  return { ...w, damage, crit: w.crit + critAdded };
}

/**
 * Лечение, которое «не работает на критический урон»: уменьшает только `damage`, `crit` не меняется (D-022).
 * @rule OW-CHAR-WOUNDS
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: раны, критическое ранение
 * @param {{max: number, damage: number, crit: number}} w
 * @param {number} n вылеченный урон (целое ≥ 0)
 */
export function healNormalDamage(w, n) {
  assertWounds(w);
  int(n, "лечение");
  return { ...w, damage: Math.max(0, w.damage - n) };
}
