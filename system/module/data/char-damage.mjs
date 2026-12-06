/**
 * Урон характеристикам, постоянные потери и Таблица 8-6 (OW-COMBAT-CRITICAL п. 8).
 * Состояние характеристики: `{ base, permLoss, damage }`; `current = base − permLoss − damage`, не ниже 0.
 */

import { characteristicBonus } from "./characteristics.mjs";

const CHARS = new Set(["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"]);

const int = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${v}`);
  return v;
};

/**
 * Проверить состояние: `permLoss ≤ base`, `damage ≤ base − permLoss`.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @throws {RangeError} нарушен инвариант
 */
export function assertCharState(c) {
  int(c?.base, "base");
  int(c.permLoss, "permLoss");
  int(c.damage, "damage");
  if (c.permLoss > c.base) throw new RangeError(`permLoss ${c.permLoss} больше base ${c.base}`);
  if (c.damage > c.base - c.permLoss) throw new RangeError(`damage ${c.damage} больше base − permLoss`);
  return c;
}

/**
 * Текущее значение (п. 8): `base − permLoss − damage`; при `charHalve` — половина вверх после урона и потерь
 * (D-114 «к», D-047); временный `charSet` (последний действующий, п. 4) задаёт значение.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @param {{halved?: boolean, setValue?: number|null}} [mods]
 * @returns {number}
 * @throws {RangeError} одновременно `halved` и `setValue` — порядок карточкой не задан
 */
export function currentCharValue(c, { halved = false, setValue = null } = {}) {
  assertCharState(c);
  if (halved && setValue !== null) throw new RangeError("charHalve вместе с временным charSet — порядок карточкой не задан");
  if (setValue !== null) return int(setValue, "charSet.value");
  const v = c.base - c.permLoss - c.damage;
  return halved ? Math.ceil(v / 2) : v;
}

/**
 * Бонус от текущего значения (п. 8, `OW-CORE-CHAR-BONUS`; сверхъестественная характеристика — вызывающая сторона).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @param {object} [mods] см. `currentCharValue`
 */
export function currentCharBonus(c, mods) {
  return characteristicBonus(currentCharValue(c, mods));
}

/**
 * Временный урон: `damage = min(damage + a, base − permLoss)`.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @param {number} a
 */
export function applyCharDamage(c, a) {
  assertCharState(c);
  int(a, "урон характеристике");
  return { ...c, damage: Math.min(c.damage + a, c.base - c.permLoss) };
}

/**
 * Постоянная потеря (D-085): записывается целиком до базы, затем временный урон обрезается.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @param {number} a
 */
export function applyCharLoss(c, a) {
  assertCharState(c);
  int(a, "потеря характеристики");
  const permLoss = Math.min(c.permLoss + a, c.base);
  return { ...c, permLoss, damage: Math.min(c.damage, c.base - permLoss) };
}

/**
 * Восстановление: каждый час 1 очко временного урона (D-083 «ж»); постоянные потери не восстанавливаются.
 * Вызывать для каждой повреждённой характеристики отдельно.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @param {number} hours целые часы
 */
export function recoverCharDamage(c, hours) {
  assertCharState(c);
  int(hours, "часы");
  return { ...c, damage: Math.max(0, c.damage - hours) };
}

const CONDITIONS = {
  ">": (a, b) => a > b, ">=": (a, b) => a >= b, "<": (a, b) => a < b, "<=": (a, b) => a <= b,
};

/**
 * `charSet { permanent: true }` (D-086 «а»): условие строки — по текущему значению; при применении
 * `permLoss = base − value`, `damage = 0`. Условие не выполнено — состояние без изменений.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c
 * @param {number} value
 * @param {{op: '>'|'>='|'<'|'<=', value: number}|null} [condition]
 * @param {{halved?: boolean, setValue?: number|null}} [mods] действующие модификаторы текущего значения (ревью Q-135):
 *   условие проверяется по `currentCharValue(c, mods)` — с временным `charSet` / `charHalve`
 * @returns {{state: object, applied: boolean}}
 */
export function applyPermanentCharSet(c, value, condition = null, mods = {}) {
  assertCharState(c);
  int(value, "charSet.value");
  if (value > c.base) throw new RangeError(`charSet ${value} больше base ${c.base}`);
  if (condition) {
    const test = CONDITIONS[condition.op];
    if (!test) throw new RangeError(`условие charSet: ${condition.op}`);
    if (!test(currentCharValue(c, mods), condition.value)) return { state: c, applied: false };
  }
  return { state: { ...c, permLoss: c.base - value, damage: 0 }, applied: true };
}

const ZERO = {
  ws: { testsBanned: "ws" },
  bs: { testsBanned: "bs" },
  s: { unconscious: true },
  t: { death: true },
  ag: { paralysed: true, helpless: true, noActions: true },
  int: { coma: true, helpless: true },
  per: { senseless: true, testPenalty: { value: -30, except: ["t"] } },
  wp: { unconscious: true },
  fel: { catatonia: true, testsBanned: "fel" },
};

/**
 * Эффект Таблицы 8-6, пока текущее значение 0 (от любой причины, D-083 «з»); при ≥ 1 снимается,
 * смерть окончательна (D-083 «л»). Восприятие и Сила Воли — D-083 «м».
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {string} char `ws | bs | s | t | ag | int | per | wp | fel`
 * @param {number} current
 * @returns {object|null}
 */
export function zeroCharEffect(char, current) {
  if (!CHARS.has(char)) throw new RangeError(`неизвестная характеристика: ${char}`);
  int(current, "текущее значение");
  return current === 0 ? { ...ZERO[char] } : null;
}
