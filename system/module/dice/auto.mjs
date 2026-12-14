/**
 * Автоматический успех на 01 и провал на 100; исход без броска.
 */
import { computeDegrees } from "./degrees.mjs";

/**
 * Результат брошенного теста: 01 — всегда успех, 100 — всегда провал (D-014).
 * Если бросок «по ту сторону» цели — ровно 1 ступень (дополнительные ступени не бывают отрицательными);
 * если 01 и так не выше цели (100 и так выше цели) — ступени обычные (OW-CORE-DEGREES).
 * Отмена итога эффекта после броска (например, «Постижение неотвратимого») — правило источника,
 * результат теста здесь не меняется.
 * @rule OW-CORE-AUTO-SUCCESS-FAILURE
 * @param {number} roll   результат к100, целое 1–100
 * @param {number} target цель теста
 * @returns {{success: boolean, dos: number, dof: number, extra: number, auto: boolean}}
 * @throws {RangeError} бросок вне 1–100 или нечисловая цель — ошибка данных
 */
export function resolveRolledTest(roll, target) {
  if (!Number.isInteger(roll) || roll < 1 || roll > 100) throw new RangeError(`бросок к100 должен быть целым 1–100: ${roll}`);
  if (!Number.isFinite(target)) throw new RangeError(`цель теста должна быть числом: ${target}`);
  const base = computeDegrees(roll, target);
  if (roll === 1 && !base.success) return { success: true, dos: 1, dof: 0, extra: 0, auto: true };
  if (roll === 100 && base.success) return { success: false, dos: 0, dof: 1, extra: 0, auto: true };
  return { ...base, auto: false };
}

/**
 * Исход, объявленный заранее (ГМ или источник): к100 не бросается, 01/100 не проверяются (D-022).
 * Если источник не задаёт число ступеней — 1 ступень успеха или провала (D-026).
 * @rule OW-CORE-AUTO-SUCCESS-FAILURE
 * @param {{success: boolean, degrees?: number}} forced `degrees` — ступени успеха при success, провала иначе
 * @returns {{success: boolean, dos: number, dof: number, extra: number, forced: true}}
 * @throws {RangeError} нет признака исхода или ступени не целое ≥ 1 — ошибка данных источника
 */
export function resolveForcedTest(forced) {
  const { success, degrees = 1 } = forced ?? {};
  if (typeof success !== "boolean") throw new RangeError(`forced.success должен быть true/false: ${success}`);
  if (!Number.isInteger(degrees) || degrees < 1) throw new RangeError(`forced.degrees должен быть целым ≥ 1: ${degrees}`);
  return { success, dos: success ? degrees : 0, dof: success ? 0 : degrees, extra: degrees - 1, forced: true };
}
