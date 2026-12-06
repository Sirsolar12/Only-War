/**
 * Помощь в тестах.
 */
import { optionalBool, requireObject, requireInt, assertTestResult } from "../data/validate.mjs";

/**
 * Каждый помощник делает тест на одну ступень Таблицы 1-3 легче: отдельное слагаемое +10,
 * в том числе при «Тривиальном (+60)»; входит в сумму под пределом ±60 (D-016, D-026).
 * @rule OW-CORE-ASSIST
 */
export const ASSIST_MODIFIER = 10;

/**
 * Помощников не больше двух, если ГМ не разрешил больше.
 * @rule OW-CORE-ASSIST
 */
export const DEFAULT_MAX_HELPERS = 2;

/** Действия, которыми помогать нельзя. */
const FORBIDDEN_ACTIONS = new Set(["reaction", "free"]);

/** Допустимые типы действия помогаемого теста (null — вне структурированного времени). */
const ACTIONS = new Set(["full", "half", "reaction", "free"]);

/**
 * Разобрать помощь к тесту. Бросает только основной персонаж; помощники не бросают.
 * - `test.noAssist` — тесты сопротивления болезням, ядам, страху: помощь запрещена;
 * - помогаемый тест реакцией или свободным действием — помочь нельзя (помощник тратит действие того же типа, D-022);
 * - тест умения (`test.skill` задан): помощник должен владеть умением — ранг ≥ 1;
 * - помогают первые `maxHelpers` подходящих (по умолчанию 2; больше — только с разрешения ГМ).
 * Близость помощника проверяет ГМ.
 * @rule OW-CORE-ASSIST
 * @param {{noAssist?: boolean, skill?: string|null, action?: string|null}} test
 *   action: "full" | "half" | "reaction" | "free" | null (вне структурированного времени)
 * @param {{skillRank?: number}[]} helpers ранг умения помощника (0–4), нужен для теста умения
 * @param {{maxHelpers?: number}} [opts]
 * @returns {{allowed: boolean, reason?: string, modifiers: number[], helpers: object[], rejected: object[], excess: object[], helperAction: string|null}}
 * @throws {RangeError} нет объекта теста, helpers не массив, неизвестное действие, флаг не boolean,
 *   неверный ранг или лимит — ошибка данных
 */
export function resolveAssistance(test, helpers, { maxHelpers = DEFAULT_MAX_HELPERS } = {}) {
  requireInt(maxHelpers, "лимит помощников");
  requireObject(test, "тест");
  if (!Array.isArray(helpers)) throw new RangeError(`помощники должны быть массивом: ${String(helpers)}`);
  helpers.forEach((h, i) => requireObject(h, `помощник ${i}`));
  const action = test.action ?? null;
  if (action !== null && !ACTIONS.has(action)) throw new RangeError(`неизвестный тип действия: ${String(action)}`);
  const noAssist = optionalBool(test.noAssist, "test.noAssist");
  if (test.skill != null && typeof test.skill !== "string") throw new RangeError(`test.skill должен быть строкой или null: ${String(test.skill)}`);
  const none = reason => ({ allowed: false, reason, modifiers: [], helpers: [], rejected: [...helpers], excess: [], helperAction: null });
  if (noAssist) return none("noAssist");
  if (FORBIDDEN_ACTIONS.has(action)) return none("action");
  const skilled = test.skill != null;
  const rejected = [];
  const eligible = [];
  for (const h of helpers) {
    if (skilled) {
      const rank = h.skillRank;
      if (!Number.isInteger(rank) || rank < 0 || rank > 4) throw new RangeError(`ранг умения помощника должен быть целым 0–4: ${rank}`);
      if (rank < 1) { rejected.push(h); continue; }
    }
    eligible.push(h);
  }
  const used = eligible.slice(0, maxHelpers);
  return {
    allowed: used.length > 0,
    ...(used.length ? {} : { reason: "noHelpers" }),
    modifiers: used.map(() => ASSIST_MODIFIER),
    helpers: used,
    rejected,
    excess: eligible.slice(maxHelpers),
    helperAction: used.length ? action : null
  };
}

/**
 * Ступени успеха с помощью: при успехе +1 ступень, сколько бы ни было помощников (D-021); провал не меняется.
 * @rule OW-CORE-ASSIST
 * @param {{success: boolean, dos: number, dof: number, extra: number}} result результат теста
 * @param {number} helpersUsed число фактически помогавших (целое ≥ 0; больше двух — с разрешения ГМ)
 * @throws {RangeError} неполный результат или неверное число помощников
 */
export function applyAssistDegrees(result, helpersUsed) {
  assertTestResult(result);
  requireInt(helpersUsed, "число помощников");
  if (!result.success || helpersUsed === 0) return { ...result };
  return { ...result, dos: result.dos + 1, extra: result.extra + 1 };
}
