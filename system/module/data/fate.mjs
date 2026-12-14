/**
 * Очки судьбы: запас, траты, сжигание, награды.
 * Состояние: `{max, value, temporary}` — постоянный запас (0 ≤ value ≤ max ≤ 5) и разовые очки
 * `temporary[] = {source, expires: "scene"|"session", burnable: false}` (D-027).
 */
import table313 from "./tables/table-3-13.mjs";
import { d5FromD10, healNormalDamage } from "./wounds.mjs";
import { optionalBool, optionalObject, requireObject, assertTestResult } from "./validate.mjs";

/** Строки Таблицы 3-13: [от, до, очки]. */
const START = table313.rows.map(([range, pts]) => {
  const [lo, hi = lo] = range.split(/[-–]/).map(Number);
  return [lo, hi, Number(pts)];
});

const EXPIRES = new Set(["scene", "session"]);

/**
 * Предел постоянного максимума: не более пяти очков (с. 281); разовые очки его не ограничивают (D-028).
 * @rule OW-CHAR-FATE
 */
export const FATE_MAX_LIMIT = 5;

/**
 * Модификатор теста за очко судьбы (заявляется до броска; входит в предел ±60).
 * @rule OW-CHAR-FATE
 */
export const FATE_TEST_BONUS = 10;

/**
 * Бросок инициативы за очко судьбы считается равным 10.
 * @rule OW-CHAR-FATE
 */
export const FATE_INITIATIVE_ROLL = 10;

/**
 * Стартовые очки судьбы по Таблице 3-13: 1–7 → 1, 8–9 → 2, 10 → 3.
 * @rule OW-CHAR-FATE
 * @param {number} d10 бросок к10
 * @throws {RangeError} к10 вне 1–10
 */
export function startingFate(d10) {
  const row = START.find(([lo, hi]) => Number.isInteger(d10) && d10 >= lo && d10 <= hi);
  if (!row) throw new RangeError(`к10 должен быть целым 1–10: ${d10}`);
  return row[2];
}

/**
 * Проверить состояние очков судьбы.
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 * @throws {RangeError} неверное состояние — ошибка данных
 */
export function assertFate(f) {
  const { max, value, temporary = [] } = requireObject(f, "fate"); // Q-263 (C-069): null/декорированный массив — RangeError
  if (!Number.isInteger(max) || max < 0 || max > FATE_MAX_LIMIT) throw new RangeError(`fate.max должен быть целым 0–${FATE_MAX_LIMIT}: ${max}`);
  if (!Number.isInteger(value) || value < 0 || value > max) throw new RangeError(`fate.value должен быть целым 0…max: ${value}`);
  if (!Array.isArray(temporary)) throw new RangeError("fate.temporary должен быть массивом");
  for (const t of temporary) {
    if (!t || typeof t !== "object" || Array.isArray(t) || typeof t.source !== "string" || !EXPIRES.has(t.expires)) throw new RangeError(`неверное разовое очко: ${JSON.stringify(t)}`); // Q-263 (C-069): элемент — запись
    // Разовые очки не сжигаются (D-027; Священник — с. 91): признак обязателен и равен false.
    if (t.burnable !== false) throw new RangeError(`разовое очко должно иметь burnable: false: ${JSON.stringify(t)}`);
  }
  return { max, value, temporary };
}

/**
 * Доступно очков: постоянные непотраченные + разовые.
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 */
export function availableFate(f) {
  const { value, temporary } = assertFate(f);
  return value + temporary.length;
}

/**
 * Потратить очко: −1 из пула, который выбрал игрок (`"permanent"` или разовое очко с индексом `index`).
 * Трата без расхода (D-030): если активны источники с порогом к10 («Зачарованные» — 9, «Божественный повар» — 10;
 * условия проверяют их карточки), бросается один к10; результат ≥ наименьшего порога — эффект срабатывает,
 * очко не списывается. К сжиганию не применяется.
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 * @param {{pool?: "permanent"|"temporary", index?: number, thresholds?: number[], d10?: number}} [opts]
 * @returns {{state: object, deducted: boolean, rolled: boolean} | null} null — в выбранном пуле нет очков
 *   (постоянных `value = 0` или пустой `temporary`)
 * @throws {RangeError} порог/к10 вне 1–10, нет к10 при активных порогах; индекс не целое ≥ 0
 *   или указывает за пределы непустого `temporary` (ошибка данных, а не «нет очка»)
 */
export function spendFate(f, o = {}) {
  const { pool = "permanent", index = 0, thresholds = [], d10 } = optionalObject(o, "spendFate.opts"); // Q-263 (C-069): null/массив — RangeError
  const s = assertFate(f);
  if (pool !== "permanent" && pool !== "temporary") throw new RangeError(`неизвестный пул: ${pool}`);
  if (!Array.isArray(thresholds)) throw new RangeError(`пороги должны быть массивом: ${String(thresholds)}`);
  if (pool === "temporary" && (!Number.isInteger(index) || index < 0)) throw new RangeError(`индекс разового очка должен быть целым ≥ 0: ${String(index)}`);
  // D-149 (C-080): пороги и к10 — форма входа, проверяется до семантического возврата null
  // («очка нет»): невалидная форма не «тихо» принимает отказ ветки
  for (const t of thresholds) if (!Number.isInteger(t) || t < 1 || t > 10) throw new RangeError(`порог к10 должен быть целым 1–10: ${t}`);
  const rolled = thresholds.length > 0;
  if (rolled && !(Number.isInteger(d10) && d10 >= 1 && d10 <= 10)) throw new RangeError(`нужен к10 1–10: ${d10}`);
  if (pool === "permanent" && s.value < 1) return null;
  if (pool === "temporary" && s.temporary.length === 0) return null;
  if (pool === "temporary" && index >= s.temporary.length) throw new RangeError(`нет разового очка с индексом ${index} (всего ${s.temporary.length})`);
  const kept = rolled && d10 >= Math.min(...thresholds);
  if (kept) return { state: { ...s, temporary: [...s.temporary] }, deducted: false, rolled };
  const state = pool === "permanent"
    ? { ...s, value: s.value - 1, temporary: [...s.temporary] }
    : { ...s, temporary: s.temporary.filter((_, i) => i !== index) };
  return { state, deducted: true, rolled };
}

/**
 * Сжечь очко: только постоянный запас (D-027) — `max − 1`, затем `value = min(value, max)`.
 * Разовые очки не меняются. Уже потраченное очко сжечь можно. При `max = 0` — недоступно.
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 * @returns {object|null} новое состояние или null
 */
export function burnFate(f) {
  const s = assertFate(f);
  if (s.max < 1) return null;
  const max = s.max - 1;
  return { ...s, max, value: Math.min(s.value, max), temporary: [...s.temporary] };
}

/**
 * Награда ГМ (D-022): постоянная — `max + 1` и `value + 1` (D-026), только пока `max < 5` (D-028);
 * разовая — +1 разовое очко до конца сессии (D-027).
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 * @param {"permanent"|"temporary"} kind
 * @returns {object|null} новое состояние или null (постоянная награда при max 5)
 */
export function rewardFate(f, kind) {
  const s = assertFate(f);
  if (kind === "permanent") {
    if (s.max >= FATE_MAX_LIMIT) return null;
    return { ...s, max: s.max + 1, value: s.value + 1, temporary: [...s.temporary] };
  }
  if (kind === "temporary") return addTemporaryFate(s, { source: "gm", expires: "session" });
  throw new RangeError(`неизвестный вид награды: ${kind}`);
}

/**
 * Добавить разовое очко (награда ГМ, Священник Министорума — до конца сцены). Разовые очки не сжигаются (D-027).
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 * @param {{source: string, expires: "scene"|"session"}} point
 */
export function addTemporaryFate(f, o) {
  const { source, expires } = optionalObject(o, "addTemporaryFate.opts"); // Q-263 (C-069): null/массив — RangeError
  const s = assertFate(f);
  return assertFate({ ...s, temporary: [...s.temporary, { source, expires, burnable: false }] });
}

/**
 * Конец сцены: теряются разовые очки со сроком «до конца сцены» (Священник Министорума).
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 */
export function endSceneFate(f) {
  const s = assertFate(f);
  return { ...s, temporary: s.temporary.filter(t => t.expires !== "scene") };
}

/**
 * Начало новой сессии: `value = max`, разовые очки удаляются.
 * @rule OW-CHAR-FATE
 * @param {{max: number, value: number, temporary?: object[]}} f
 */
export function resetSessionFate(f) {
  const s = assertFate(f);
  return { ...s, value: s.max, temporary: [] };
}

/**
 * Можно ли перебросить тест за очко: только проваленный и только один раз (результат переброса окончателен).
 * @rule OW-CHAR-FATE
 * @param {import("./validate.mjs").TestResult} result полный результат теста `{success, dos, dof, extra}`
 * @param {{rerolledByFate?: boolean}} [opts] тест уже перебрасывали за очко судьбы
 * @throws {RangeError} неполный/противоречивый результат теста или флаг не boolean (при любом исходе)
 */
export function canFateReroll(result, o = {}) {
  const { rerolledByFate } = optionalObject(o, "canFateReroll.opts"); // Q-263 (C-069): null/массив — RangeError
  assertTestResult(result);
  const rerolled = optionalBool(rerolledByFate, "rerolledByFate");
  return !result.success && !rerolled;
}

/**
 * +1 ступень успеха за очко (заявляется после броска) — только на успешный тест (D-019).
 * @rule OW-CHAR-FATE
 * @param {import("./validate.mjs").TestResult} result
 * @returns {object|null} новый результат или null (провал)
 * @throws {RangeError} неполный или противоречивый результат теста
 */
export function fateExtraDegree(result) {
  assertTestResult(result);
  if (!result.success) return null;
  return { ...result, dos: result.dos + 1, extra: result.extra + 1 };
}

/**
 * Лечение за очко: −1к5 обычного урона (к10/2 вверх, D-014); критический урон не меняется (D-022).
 * «Несгибаемый гвоздь»: `1к5 + БВ` и ещё −1 уровень усталости (условие таланта — его карточка).
 * @rule OW-CHAR-FATE
 * @param {{max: number, damage: number, crit: number}} wounds
 * @param {number} d10 бросок к10 для 1к5
 * @param {{aidingResilience?: boolean, toughnessBonus?: number, fatigue?: number}} [opts]
 * @returns {{wounds: object, fatigue: number}}
 */
export function fateHeal(wounds, d10, o = {}) {
  const { aidingResilience: arRaw, toughnessBonus = 0, fatigue = 0 } = optionalObject(o, "fateHeal.opts"); // Q-263 (C-069): null/массив — RangeError
  const aidingResilience = optionalBool(arRaw, "aidingResilience");
  if (!Number.isInteger(fatigue) || fatigue < 0) throw new RangeError(`усталость должна быть целым ≥ 0: ${fatigue}`);
  // D-150: заданный toughnessBonus проверяется всегда, не только при aidingResilience (неиспользование
  // поля в ветке не освобождает от проверки его заданной формы, D-149)
  if (!Number.isInteger(toughnessBonus) || toughnessBonus < 0) throw new RangeError(`БВ должен быть целым ≥ 0: ${toughnessBonus}`);
  const amount = d5FromD10(d10) + (aidingResilience ? toughnessBonus : 0);
  return { wounds: healNormalDamage(wounds, amount), fatigue: aidingResilience ? Math.max(0, fatigue - 1) : fatigue };
}

/**
 * Снять усталость за очко: усталость = 0. (Снять оглушение — флаг состояния, без вычисления.)
 * @rule OW-CHAR-FATE
 */
export function fateClearFatigue() {
  return 0;
}
