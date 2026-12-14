/**
 * Скорость передвижения в структурированном времени.
 */
import table14 from "./tables/table-1-4.mjs";
import table56 from "./tables/table-5-6.mjs";
import { optionalBool, optionalObject } from "./validate.mjs";

const cell = s => (String(s).trim() === "½" ? 0.5 : Number(s));

/** Строки Таблицы 1-4 по бонусу Ловкости 0–10. */
const ROWS = new Map(table14.rows.map(([b, half, full, charge, run]) =>
  [Number(b), { half: cell(half), full: cell(full), charge: cell(charge), run: cell(run) }]));

/** Модификатор базовой скорости по Таблице 5-6 («БЛ-3» … «БЛ+6»), индекс = размер. */
const SIZE_MODS = new Map(table56.rows.map(row => {
  const size = Number(row[0].match(/\((\d+)\)/)[1]);
  const m = row[3].replace(/\s+/g, "").match(/^БЛ([+-]\d+)?$/);
  return [size, m && m[1] ? Number(m[1]) : 0];
}));

/**
 * Модификатор размера к базовой скорости (Таблица 5-6): размер 1 → −3 … 10 → +6.
 * @rule OW-CORE-MOVEMENT
 * @param {number} size размер 1–10
 * @throws {RangeError} размер вне 1–10
 */
export function sizeMovementModifier(size) {
  if (!SIZE_MODS.has(size)) throw new RangeError(`размер должен быть целым 1–10: ${size}`);
  return SIZE_MODS.get(size);
}

/**
 * База скорости: `B = БЛ + модификатор размера`, затем «Четвероногое» (D-026): `B × 2`,
 * и +2 за каждую пару ног сверх двух пар. Строка «Правил переноса» не применяется.
 * БЛ передаётся с учётом сверхъестественной Ловкости (OW-CORE-UNNATURAL).
 * B < 0 не обрезается здесь — см. movementRates (D-019).
 * @rule OW-CORE-MOVEMENT
 * @param {number} agilityBonus бонус Ловкости (целое ≥ 0)
 * @param {number} [size=4] размер
 * @param {{quadrupedLegs?: number|null}} [opts] число ног существа с особенностью «Четвероногое» (чётное ≥ 4)
 * @throws {RangeError} неверные данные
 */
export function movementBase(agilityBonus, size = 4, opts = {}) {
  const { quadrupedLegs = null } = optionalObject(opts, "movementBase.opts"); // Q-263 (C-069): null/массив — RangeError
  if (!Number.isInteger(agilityBonus) || agilityBonus < 0) throw new RangeError(`БЛ должен быть целым ≥ 0: ${agilityBonus}`);
  let b = agilityBonus + sizeMovementModifier(size);
  if (quadrupedLegs !== null) {
    if (!Number.isInteger(quadrupedLegs) || quadrupedLegs < 4 || quadrupedLegs % 2) {
      throw new RangeError(`у «Четвероногого» число ног — чётное ≥ 4: ${quadrupedLegs}`);
    }
    b = b * 2 + 2 * ((quadrupedLegs - 4) / 2);
  }
  return b;
}

/**
 * Дистанции в метрах (Таблица 1-4): половинная, полная, натиск, бег.
 * - B ≤ 0 → строка 0: ½ / 1 / 2 / 3 (D-019 для B < 0);
 * - B 1–10 → строка таблицы; B > 10 → B / 2B / 3B / 6B (D-022);
 * - пересечённая местность: все дистанции × ½; при натиске или беге — средний (+0) тест Ловкости,
 *   провал → персонаж падает (`chargeRunTest`).
 * @rule OW-CORE-MOVEMENT
 * @param {number} base B из movementBase
 * @param {{difficultTerrain?: boolean}} [opts]
 * @returns {{half: number, full: number, charge: number, run: number,
 *   chargeRunTest: {characteristic: "ag", difficulty: number, onFailure: "fall"} | null}}
 * @throws {RangeError} B не целое; difficultTerrain не boolean
 */
export function movementRates(base, opts = {}) {
  const { difficultTerrain: dtRaw } = optionalObject(opts, "movementRates.opts"); // Q-263 (C-069): null/массив — RangeError
  if (!Number.isInteger(base)) throw new RangeError(`база скорости должна быть целым: ${base}`);
  const difficultTerrain = optionalBool(dtRaw, "difficultTerrain");
  const b = Math.max(0, base);
  const row = b <= 10 ? ROWS.get(b) : { half: b, full: 2 * b, charge: 3 * b, run: 6 * b };
  const k = difficultTerrain ? 0.5 : 1;
  return {
    half: row.half * k, full: row.full * k, charge: row.charge * k, run: row.run * k,
    chargeRunTest: difficultTerrain ? { characteristic: "ag", difficulty: 0, onFailure: "fall" } : null
  };
}

/**
 * Пересечённая ли местность для персонажа. ГМ отмечает местность пересечённой; если причина — только толпа,
 * а у персонажа есть исключение источника (ульевики; полк мордианцев — `reviewed:`), толпа пересечённой
 * местностью не считается, и теста Ловкости из-за неё нет.
 * @rule OW-CORE-MOVEMENT
 * @param {{difficult?: boolean, crowdOnly?: boolean, crowdImmune?: boolean}} terrain
 * @returns {boolean}
 * @throws {RangeError} флаг не boolean
 */
export function isDifficultTerrain(t = {}) {
  const { difficult, crowdOnly, crowdImmune } = optionalObject(t, "isDifficultTerrain"); // Q-263 (C-069): null/массив — RangeError
  const d = optionalBool(difficult, "difficult");
  const only = optionalBool(crowdOnly, "crowdOnly");
  const immune = optionalBool(crowdImmune, "crowdImmune");
  return d && !(only && immune);
}
