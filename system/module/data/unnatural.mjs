/**
 * Сверхъестественная характеристика (X).
 */
import { characteristicBonus } from "./characteristics.mjs";
import { optionalBool, requireObject, requireInt, assertTestResult } from "./validate.mjs";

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
 * @throws {RangeError} sources не массив; у источника нет `characteristic`; X не целое ≥ 0; `stacks`/`active` не boolean;
 *   предел у нескладываемого источника; два источника с пределом на одну характеристику (D-029: нужно отдельное решение)
 */
export function unnaturalValue(sources, characteristic) {
  if (typeof characteristic !== "string" || !characteristic) throw new RangeError(`id характеристики должен быть непустой строкой: ${String(characteristic)}`);
  if (!Array.isArray(sources)) throw new RangeError(`источники должны быть массивом: ${String(sources)}`);
  // Все источники проверяются до фильтрации: запись без характеристики не должна молча пропасть.
  const norm = sources.map((s, i) => {
    requireObject(s, `источник ${i}`);
    if (typeof s.characteristic !== "string" || !s.characteristic) throw new RangeError(`источник ${i}: characteristic должен быть непустой строкой: ${String(s.characteristic)}`);
    requireInt(s.x, `источник ${i}: X`);
    const stacks = optionalBool(s.stacks, `источник ${i}: stacks`);
    const active = optionalBool(s.active, `источник ${i}: active`, true);
    const cap = s.cap ?? null;
    if (cap !== null) requireInt(cap, `источник ${i}: предел`);
    if (cap !== null && !stacks) throw new RangeError("предел допустим только у складываемого источника");
    return { characteristic: s.characteristic, x: s.x, stacks, active, cap };
  });
  const own = norm.filter(s => s.characteristic === characteristic);
  const capped = own.filter(s => s.cap !== null);
  if (capped.length > 1) throw new RangeError(`несколько источников с пределом для «${characteristic}» — нужно решение (D-029)`);
  const active = own.filter(s => s.active);
  const plain = active.filter(s => !s.stacks).reduce((m, s) => Math.max(m, s.x), 0);
  const stacked = active.filter(s => s.stacks && s.cap === null).reduce((a, s) => a + s.x, 0);
  const S = plain + stacked;
  const c = active.find(s => s.cap !== null);
  return c ? S + Math.min(c.x, Math.max(0, c.cap - S)) : S;
}

/**
 * Бонус характеристики с X: `floor(value / 10) + X` (не умножается).
 * @rule OW-CORE-UNNATURAL
 * @param {number} value итоговое значение характеристики (целое ≥ 0: урон характеристике уже учтён, OW-CORE-CHAR-BONUS)
 * @param {number} x итоговый X
 * @throws {RangeError} value или X не целое ≥ 0
 */
export function unnaturalBonus(value, x) {
  requireInt(value, "значение характеристики");
  requireInt(x, "X");
  return characteristicBonus(value) + x;
}

/**
 * Успешный тест характеристики (её умений, атак ББ/ДБ): `+ceil(X / 2)` ступеней (D-019). Провал не меняется.
 * Цель теста X не меняет.
 * @rule OW-CORE-UNNATURAL
 * @param {{success: boolean, dos: number, dof: number, extra: number}} result
 * @param {number} x итоговый X связанной характеристики
 * @throws {RangeError} неполный результат или X не целое ≥ 0
 */
export function applyUnnaturalDegrees(result, x) {
  assertTestResult(result);
  requireInt(x, "X");
  if (!result.success) return { ...result };
  const add = Math.ceil(x / 2);
  return { ...result, dos: result.dos + add, extra: result.extra + add };
}
