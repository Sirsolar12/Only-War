/**
 * Разбор и показ урона оружия (`OW-DATA-ITEM` п. 2; D-147 — урон отдельными полями, строковой
 * формулы нет). Запись книги «1к10+3 Э» [Ц2] ↔ поля `{ n, s, flat, type }`. Чистые функции:
 * вход не меняется, неверная запись — `RangeError`, а не приведение (B-064).
 * @rule OW-DATA-ITEM
 */
import { requireRecord, requireInt } from "./validate.mjs";

/** Буква типа урона → id из `CONFIG.OW.damageTypes` [Ц1]: других типов нет. @internal */
const TYPE_LETTERS = Object.freeze({ "Э": "energy", "В": "explosive", "У": "impact", "Р": "rending" });

/**
 * Разбор записи урона профиля [Ц2]: формат `<n>к<5|10>[±<flat>]␣?<Э|В|У|Р>[␣?*]`. Буква типа
 * **обязательна** (у всех числовых записей урона в таблицах главы VI тип указан — ревью Q-261 B4);
 * необязательны только `±<flat>`, сноска `*` и пробелы (вокруг знака, перед буквой и перед `*`).
 * `*` → `footnote: true` (сноска к профилю; смысл переносит импорт фазы 3). Всё прочее —
 * `RangeError`: в том числе `*` вместо урона (гранатомёт, миномёт), `-` (урона нет: болас,
 * дымовая граната) и рейтинг особенности «Взрыв (10+1к10)» — представление оружия «без урона» и
 * «урон от боеприпаса» — импорт фазы 3 (B-065); подменять их `1к10` или нулём нельзя.
 * @rule OW-DATA-ITEM
 * @param {string} text запись урона из профиля книги
 * @returns {{n: number, s: number, flat: number, type: string, footnote: boolean}}
 * @throws {RangeError} запись не распознана или тип урона не указан
 */
export function parseDamage(text) {
  if (typeof text !== "string") throw new RangeError(`parseDamage: ожидается строка урона: ${String(text)}`);
  const m = /^(\d+)к(5|10)(?:\s*([+-])\s*(\d+))?\s*([ЭВУР])(\s*\*)?$/.exec(text);
  if (!m) throw new RangeError(`parseDamage: запись урона не распознана: «${text}»`);
  // D-149 (кейс 37): числа — безопасные целые JS (вне диапазона — RangeError, не молчаливая
  // потеря точности); n ≥ 1 — requireInt
  const safeInt = (digits, name) => {
    const v = Number(digits);
    if (!Number.isSafeInteger(v)) throw new RangeError(`${name}: вне диапазона безопасных целых JS: ${digits}`);
    return v;
  };
  const n = requireInt(safeInt(m[1], "damage.n"), "damage.n", 1);
  const flat = m[3] === undefined ? 0 : (m[3] === "-" ? -1 : 1) * safeInt(m[4], "damage.flat");
  return { n, s: Number(m[2]), flat, type: TYPE_LETTERS[m[5]], footnote: m[6] !== undefined };
}

/**
 * Показ урона без типа: «1к10+3», «2к10», «1к10-2». Это **компонент** записи — сам по себе он не
 * вход `parseDamage`; лист показывает его и сокращение типа из `CONFIG.OW.damageTypes` [Ц2].
 * Модель оружия кладёт `damage.formula = formatDamage(damage)` в `prepareDerivedData`.
 * @rule OW-DATA-ITEM
 * @param {{n: number, s: number, flat: number}} damage поля урона оружия
 * @returns {string}
 * @throws {RangeError} поля не целые / кость не к5 или к10 (D-014)
 */
export function formatDamage(damage) {
  requireRecord(damage, "damage");
  const n = requireInt(damage.n, "damage.n", 1);
  const s = requireInt(damage.s, "damage.s", 5);
  if (s !== 5 && s !== 10) throw new RangeError(`damage.s должен быть 5 или 10: ${String(damage.s)}`);
  // D-149 (кейс 37): безопасные целые — иначе показ «1к10+1e+42» научной записью (Q-270)
  if (!Number.isInteger(n) || !Number.isSafeInteger(n)) throw new RangeError(`damage.n должен быть безопасным целым: ${String(damage.n)}`);
  if (!Number.isSafeInteger(s)) throw new RangeError(`damage.s должен быть безопасным целым: ${String(damage.s)}`);
  if (!Number.isInteger(damage.flat)) throw new RangeError(`damage.flat должен быть целым: ${String(damage.flat)}`);
  if (!Number.isSafeInteger(damage.flat)) throw new RangeError(`damage.flat должен быть безопасным целым: ${String(damage.flat)}`);
  const sign = damage.flat > 0 ? `+${damage.flat}` : damage.flat < 0 ? `-${Math.abs(damage.flat)}` : "";
  return `${n}к${s}${sign}`;
}
