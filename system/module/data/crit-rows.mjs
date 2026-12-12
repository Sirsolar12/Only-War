/**
 * Строки таблиц критического урона 8-7…8-22: выборка, «происходит описанное выше», привязка конечности,
 * броски костей эффектов при наложении (OW-COMBAT-CRITICAL пп. 4–5; данные — карточки CRIT-*).
 */
import { ENERGY_ROWS } from "./crit-rows/energy.mjs";
import { EXPLOSIVE_ROWS } from "./crit-rows/explosive.mjs";
import { IMPACT_ROWS } from "./crit-rows/impact.mjs";
import { RENDING_ROWS } from "./crit-rows/rending.mjs";
import { optionalObject, requireRecord } from "./validate.mjs";

const ROWS = { ...ENERGY_ROWS, ...EXPLOSIVE_ROWS, ...IMPACT_ROWS, ...RENDING_ROWS };
const LIMB_TABLES = new Set(["table-8-7", "table-8-10", "table-8-11", "table-8-14", "table-8-15", "table-8-18", "table-8-19", "table-8-22"]);
const ARM_TABLES = new Set(["table-8-7", "table-8-11", "table-8-15", "table-8-19"]);
const ZONES = { arm: ["rightArm", "leftArm"], leg: ["rightLeg", "leftLeg"] };
const NESTED = ["onFail", "onSuccess", "onTrue", "onFalse", "effects"];

function expand(tableId, row) {
  const data = ROWS[tableId];
  if (!data) throw new RangeError(`нет построчных данных для ${tableId}`);
  const list = data[row];
  if (!list) throw new RangeError(`${tableId}: строка ${row} вне 1–10`);
  const out = [];
  for (const e of list) {
    if (e.kind === "includesPrevious") {
      if (row === 1) throw new RangeError(`${tableId}/1: «описанное выше» без предыдущей строки`);
      out.push(...expand(tableId, row - 1));
    } else out.push(e);
  }
  return out;
}

function bind(e, ctx) {
  if (e.kind === "area" || e.kind === "hazard") return { ...e, source: "crit", origin: ctx.origin };
  const o = { ...e, source: "crit", origin: ctx.origin };
  if (o.limb === "hit") o.limb = ctx.zone;
  if (o.hand === "hit") o.hand = ctx.zone;
  for (const k of NESTED) if (Array.isArray(o[k])) o[k] = o[k].map((x) => bind(x, ctx));
  if (Array.isArray(o.bands)) o.bands = o.bands.map((b) => ({ ...b, effects: b.effects.map((x) => bind(x, ctx)) }));
  return o;
}

/**
 * Эффекты строки таблицы (п. 5): упорядоченный список в порядке текста, `includesPrevious` раскрыт
 * (эффекты предыдущей строки, затем новые), `limb: 'hit'` заменён зоной попадания, у каждого эффекта
 * `source: 'crit'` и `origin: { tableId, row, applicationId }` (п. 4 «Происхождение», ревью Q-141/Q-145:
 * `applicationId` — непустой идентификатор конкретного применения строки, выдаёт вызывающая сторона;
 * применение = один вызов `critRowEffects`). Эффекты `area`/`hazard` касаются других — внутрь не заходит.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: Таблицы 8-7…8-22, «происходит описанное выше»
 * @param {{tableId: string, row: number, applicationId: string}} pick результат `critTable` + идентификатор применения
 * @param {{zone?: string}} [opts] зона попадания (`rightArm` …) — обязательна для таблиц рук и ног
 * @returns {object[]}
 * @throws {RangeError} нет данных таблицы; строка вне 1–10; зона не подходит таблице;
 *   `applicationId` отсутствует или пустая строка
 */
export function critRowEffects(p = {}, opts = {}) {
  const { tableId, row, applicationId } = optionalObject(p, "critRowEffects"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const { zone } = optionalObject(opts, "critRowEffects.opts"); // Q-263 (C-069): null/массив — RangeError
  if (typeof applicationId !== "string" || applicationId.length === 0) {
    throw new RangeError(`applicationId — непустая строка (идентификатор конкретного применения строки, п. 4): ${JSON.stringify(applicationId)}`);
  }
  if (!Number.isInteger(row) || row < 1 || row > 10) throw new RangeError(`строка ${row} вне 1–10`);
  let z = null;
  if (LIMB_TABLES.has(tableId)) {
    const allowed = ARM_TABLES.has(tableId) ? ZONES.arm : ZONES.leg;
    if (!allowed.includes(zone)) throw new RangeError(`${tableId}: зона ${zone} — ожидается ${allowed.join(" / ")}`);
    z = zone;
  }
  return expand(tableId, row).map((e) => bind(e, { zone: z, origin: { tableId, row, applicationId } }));
}

const DICE = /^(\d+)к(5|10)(?:([+\-−])(\d+))?$/;

/**
 * Значение с костями (п. 4: бросается при наложении; к5 = к10 / 2 вверх, D-014).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/01 Игровой процесс/01 Игровые кости.md — с. 25: к5 — к10, делённый пополам с округлением вверх
 * @param {number|string} amount число или «NкF±M» (F — 5 или 10)
 * @param {() => number} d10 натуральный бросок к10 (1–10)
 * @returns {number}
 */
export function rollAmount(amount, d10) {
  if (Number.isInteger(amount)) return amount;
  const m = typeof amount === "string" ? DICE.exec(amount) : null;
  if (!m) throw new RangeError(`не кости: ${amount}`);
  let sum = 0;
  for (let i = 0; i < Number(m[1]); i++) {
    const v = d10();
    if (!Number.isInteger(v) || v < 1 || v > 10) throw new RangeError(`к10 вне 1–10: ${v}`);
    sum += m[2] === "5" ? Math.ceil(v / 2) : v;
  }
  if (m[3]) sum += (m[3] === "+" ? 1 : -1) * Number(m[4]);
  return sum;
}

const TIME_KEYS = ["rounds", "minutes", "hours", "days", "weeks"];

function rollDuration(d, d10) {
  if (d === undefined || typeof d === "string") return d;
  if (Array.isArray(d?.firstOf)) return { firstOf: d.firstOf.map((x) => rollDuration(x, d10)) };
  const key = TIME_KEYS.find((k) => Object.hasOwn(d, k));
  if (key) return { [key]: rollAmount(d[key], d10) };
  return d;
}

const CONDITIONAL = new Set(["testOrElse", "chance", "roll", "limbLossTest", "when"]);
const SET_CONDITIONS = { ">": (a, b) => a > b, ">=": (a, b) => a >= b, "<": (a, b) => a < b, "<=": (a, b) => a <= b };

/**
 * Бросить кости наложенного эффекта (`amount`, `value`, `metres`, `duration`), в порядке: amount/value/metres,
 * затем срок. `fatigue.amount = 'knockbackCeil'` (8-12/2) остаётся — см. `knockbackFatigue`.
 * `area`/`hazard` не трогает (их кости — у Мастера / карты). Условные эффекты сначала разрешить (`settleCritEffects`).
 * `unconscious` без срока — 10 минут (п. 4, [Ц21]).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: кости в эффектах строк
 * @see Only War — Книга правил/08 Бой/Состояния/Потеря сознания.md — без указанной длительности — 10 минут
 * `charSet` с `condition` (8-9/7, D-086 «а», ревью Q-139): условие проверяется по **текущему** значению
 * (`opts.current`, с временными эффектами) **до** броска; не выполнено — кость не бросается, возврат `{ …, skipped: true }`.
 * @param {object} effect
 * @param {() => number} d10
 * @param {{current?: number}} [opts] текущее значение характеристики — обязательно для `charSet` с `condition`
 * @returns {object}
 * @throws {RangeError} условный эффект; неверные кости; нет `current` для условного `charSet`
 */
export function rollEffectDice(effect, d10, opts = {}) {
  effect = requireRecord(effect, "effect"); // C-072 (ответ аналитика C-069): null/массив/строка — RangeError до чтения полей
  opts = optionalObject(opts, "rollEffectDice.opts"); // Q-263 (C-069): null/массив — RangeError
  if (CONDITIONAL.has(effect.kind)) throw new RangeError(`${effect.kind}: сначала разрешить ветви`);
  if (effect.kind === "area" || effect.kind === "hazard") return effect;
  if (effect.kind === "charSet" && effect.condition) {
    const test = SET_CONDITIONS[effect.condition.op];
    if (!test) throw new RangeError(`условие charSet: ${effect.condition.op}`);
    if (!Number.isFinite(opts.current)) throw new RangeError("charSet с условием: нужно текущее значение (opts.current)");
    if (!test(opts.current, effect.condition.value)) return { ...effect, skipped: true };
  }
  const o = { ...effect };
  for (const k of ["amount", "value", "metres"]) {
    if (o[k] !== undefined && o[k] !== "knockbackCeil") o[k] = rollAmount(o[k], d10);
  }
  if (o.kind === "unconscious" && o.duration === undefined) o.duration = { minutes: 10 };
  if (o.duration !== undefined) o.duration = rollDuration(o.duration, d10);
  return o;
}

/**
 * 8-12/2: уровни усталости за каждый **начатый** фактически пролетенный метр (D-123 «в»).
 * @rule OW-COMBAT-CRIT-EXPLOSIVE
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — Таблица 8-12/2: уровень усталости за каждый пролетенный метр
 * @param {number} flown фактическая дистанция полёта, м (≥ 0, может быть дробной)
 */
export function knockbackFatigue(flown) {
  if (typeof flown !== "number" || !Number.isFinite(flown) || flown < 0) throw new RangeError(`дистанция полёта: ${flown}`);
  return Math.ceil(flown);
}
