/**
 * Сверхъестественная характеристика (X).
 */
import { characteristicBonus } from "./characteristics.mjs";

/**
 * Итоговый X сверхъестественной характеристики из нескольких источников.
 * Источник — `{characteristic, x, stacks, cap, active}` (одна запись на характеристику):
 * - без права сложения (`stacks: false`) — берётся наибольший X (D-026);
 * - со правом сложения (прямое разрешение источника) и без предела — X прибавляются: `S = max(нескл.) + Σ скл.`;
 * - складываемый источник с пределом («Закипающий гнев»: `x` — число срабатываний в сцене, `cap` 8) добавляет
 *   `min(x, max(0, cap − S))`; вклад пересчитывается при любом изменении других источников, порядок не важен (D-029);
 * - неактивный источник (`active: false`) даёт 0.
 * @rule OW-CORE-UNNATURAL
 * @param {{characteristic: string, x: number, stacks?: boolean, cap?: number|null, active?: boolean}[]} sources
 * @param {string} characteristic id характеристики
 * @returns {number}
 * @throws {RangeError} X не целое ≥ 0; предел у нескладываемого источника; два источника с пределом на одну
 *   характеристику (D-029: нужно отдельное решение)
 */
export function unnaturalValue(sources, characteristic) {
  const own = sources.filter(s => s.characteristic === characteristic);
  for (const s of own) {
    if (!Number.isInteger(s.x) || s.x < 0) throw new RangeError(`X источника должен быть целым ≥ 0: ${s.x}`);
    const cap = s.cap ?? null;
    if (cap !== null && (!Number.isInteger(cap) || cap < 0)) throw new RangeError(`предел должен быть целым ≥ 0: ${cap}`);
    if (cap !== null && !s.stacks) throw new RangeError("предел допустим только у складываемого источника");
  }
  const capped = own.filter(s => (s.cap ?? null) !== null);
  if (capped.length > 1) throw new RangeError(`несколько источников с пределом для «${characteristic}» — нужно решение (D-029)`);
  const active = own.filter(s => s.active !== false);
  const plain = active.filter(s => !s.stacks).reduce((m, s) => Math.max(m, s.x), 0);
  const stacked = active.filter(s => s.stacks && (s.cap ?? null) === null).reduce((a, s) => a + s.x, 0);
  const S = plain + stacked;
  const c = active.find(s => (s.cap ?? null) !== null);
  return c ? S + Math.min(c.x, Math.max(0, c.cap - S)) : S;
}

/**
 * Бонус характеристики с X: `floor(value / 10) + X` (не умножается).
 * @rule OW-CORE-UNNATURAL
 * @param {number} value итоговое значение характеристики
 * @param {number} x итоговый X
 */
export function unnaturalBonus(value, x) {
  if (!Number.isInteger(x) || x < 0) throw new RangeError(`X должен быть целым ≥ 0: ${x}`);
  return characteristicBonus(value) + x;
}

/**
 * Успешный тест характеристики (её умений, атак ББ/ДБ): `+ceil(X / 2)` ступеней (D-019). Провал не меняется.
 * Цель теста X не меняет.
 * @rule OW-CORE-UNNATURAL
 * @param {{success: boolean, dos: number, dof: number, extra: number}} result
 * @param {number} x итоговый X связанной характеристики
 */
export function applyUnnaturalDegrees(result, x) {
  if (!Number.isInteger(x) || x < 0) throw new RangeError(`X должен быть целым ≥ 0: ${x}`);
  if (!result.success) return { ...result };
  const add = Math.ceil(x / 2);
  return { ...result, dos: result.dos + add, extra: result.extra + add };
}
