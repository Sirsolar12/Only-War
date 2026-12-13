/**
 * Сложность тестов и сумма модификаторов с пределом ±60.
 */
import table13 from "../data/tables/table-1-3.mjs";
import { parseNumber } from "../data/names.mjs";

const camel = s => s.trim().split(/\s+/).map((w, i) => (i ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w.toLowerCase())).join("");

/**
 * Модификаторы сложности Таблицы 1-3 по ключам словаря сложностей из config.mjs (ключ = английское название в скобках).
 * @rule OW-CORE-DIFFICULTY
 * @type {Readonly<Record<string, number>>}
 */
export const DIFFICULTIES = Object.freeze(Object.fromEntries(table13.rows
  .map(([name, mod]) => [name.match(/\(([^)]+)\)/)?.[1], parseNumber(mod)])
  .filter(([key, mod]) => key && mod !== null)
  .map(([key, mod]) => [camel(key), mod])));

/**
 * Предел суммы модификаторов: «бонус к тесту не может превышать +60, а штраф не может превышать -60» (гл. IV).
 * Действует на все тесты (D-016).
 * @rule OW-CORE-DIFFICULTY
 */
export const MODIFIER_CAP = 60;

/**
 * Входит ли модификатор ранга умения (и −20 без обучения) в предел ±60.
 * ВРЕМЕННОЕ решение пользователя D-017 — меняется только здесь.
 * @rule OW-CORE-DIFFICULTY
 */
export const SKILL_RANK_IN_CAP = true;

/**
 * Сложить модификаторы и ограничить пределом ±60.
 * @rule OW-CORE-DIFFICULTY
 * @param {number[]} modifiers
 * @returns {{raw: number, total: number, capped: boolean}}
 */
export function sumModifiers(modifiers) {
  if (!Array.isArray(modifiers)) throw new RangeError("modifiers: требуется массив"); // Q-269/C-077 (D-149): элементы — числа
  for (const m of modifiers) if (typeof m !== "number" || !Number.isFinite(m)) throw new RangeError(`modifiers[]: число, получено ${m}`);
  const raw = modifiers.reduce((a, b) => a + b, 0);
  const total = Math.max(-MODIFIER_CAP, Math.min(MODIFIER_CAP, raw));
  return { raw, total, capped: total !== raw };
}

/**
 * Цель теста: характеристика + ограниченная сумма модификаторов (+ модификаторы вне предела, если правило так решило).
 * @rule OW-CORE-DIFFICULTY
 * @param {number} characteristic значение характеристики
 * @param {number[]} modifiers     модификаторы под пределом ±60
 * @param {number[]} [outsideCap=[]] модификаторы вне предела (сейчас не используются: D-016/D-017)
 * @returns {{raw: number, total: number, capped: boolean, target: number}}
 */
export function testTarget(characteristic, modifiers, outsideCap = []) {
  const sum = sumModifiers(modifiers);
  const extra = outsideCap.reduce((a, b) => a + b, 0);
  return { ...sum, target: characteristic + sum.total + extra };
}
