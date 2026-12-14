/**
 * Урон характеристикам, постоянные потери и Таблица 8-6 (OW-COMBAT-CRITICAL п. 8).
 * Состояние характеристики: `{ base, permLoss, damage, locks? }`; `current = base − permLoss − damage`, не ниже 0.
 * `locks` — необязательные порции без восстановления (B-044, D-142 «а»–«в», [Ц30]–[Ц32]):
 * `{ amount, source, until }`, `until` ∈ {`woundsHealed`, `event`}; восстанавливается только
 * свободная часть (`damage − Σ amount`); `applyCharLoss` срезает сначала свободную часть, затем
 * порции с последней добавленной; `charSet { permanent }` (`damage = 0`) удаляет все порции.
 */

import { optionalBool, requireObject, requireRecord, show } from "./validate.mjs";
import { characteristicBonus } from "./characteristics.mjs";

const CHARS = new Set(["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"]);

const int = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${show(v)}`);
  return v;
};

const LOCK_UNTIL = new Set(["woundsHealed", "event"]);

/**
 * Состояние характеристики (п. 8, OW-COMBAT-CRITICAL): `current = base − permLoss − damage`
 * не ниже 0; `locks` — порции без восстановления (B-044, D-142 «а»).
 * @typedef {{base: number, permLoss: number, damage: number, locks?: Array<Lock>}} CharState
 */
/**
 * Порция без восстановления (B-044, D-142 «а», [Ц30]–[Ц32]): `amount` ≥ 1, `Σ amount ≤ damage`.
 * @typedef {{amount: number, source: string, until: 'woundsHealed'|'event'}} Lock
 */
/**
 * Вход порции `lock` `applyCharDamage` (п. 8): для `woundsHealed` — `wounds` (состояние ран
 * после ран этого же источника) обязателен; для `event` — не нужен (D-153 п. 1: размеченное
 * объединение по `until`).
 * @typedef {{source: string, until: 'woundsHealed', wounds: {damage: number, crit: number}}|{source: string, until: 'event'}} LockParam
 */

/**
 * Проверить вход ран `{ damage, crit }` (как в OW-CHAR-WOUNDS; `max` здесь не участвует).
 * @internal
 */
function assertWoundsShallow(w, name = "wounds") {
  // CD-01 (ревью Q-255): массив — не запись { damage, crit }
  if (!w || typeof w !== "object" || Array.isArray(w)) throw new RangeError(`${name} должен быть объектом { damage, crit }: ${show(w)}`);
  int(w.damage, `${name}.damage`);
  int(w.crit, `${name}.crit`);
  return w;
}

/**
 * Проверить вход порции `lock` (`applyCharDamage`): непустой `source`, `until`, для
 * `woundsHealed` — `wounds` (состояние ран после ран этого же источника).
 * @internal
 */
function assertLockParam(lock) {
  // CD-01 (ревью Q-255): массив — не запись { source, until }
  if (!lock || typeof lock !== "object" || Array.isArray(lock)) throw new RangeError(`lock должен быть объектом { source, until, wounds? }: ${show(lock)}`);
  if (typeof lock.source !== "string" || lock.source.length === 0) throw new RangeError(`lock.source должен быть непустой строкой: ${show(lock.source)}`);
  if (!LOCK_UNTIL.has(lock.until)) throw new RangeError(`lock.until: ${show(lock.until)} ('woundsHealed' | 'event')`);
  if (lock.until === "woundsHealed") assertWoundsShallow(lock.wounds, "lock.wounds");
  return lock;
}

/**
 * Проверить состояние: `permLoss ≤ base`, `damage ≤ base − permLoss`; при `locks` — порции
 * `{ amount ≥ 1, source, until }`, `until` ∈ {`woundsHealed`, `event`}, `Σ amount ≤ damage`
 * (B-044, D-142).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @throws {RangeError} нарушен инвариант
 */
export function assertCharState(c) {
  c = requireRecord(c, "characteristic"); // Q-263 №5 (C-071): null/массив — RangeError (не TypeError/int от undefined)
  int(c.base, "base");
  int(c.permLoss, "permLoss");
  int(c.damage, "damage");
  if (c.permLoss > c.base) throw new RangeError(`permLoss ${c.permLoss} больше base ${c.base}`);
  if (c.damage > c.base - c.permLoss) throw new RangeError(`damage ${c.damage} больше base − permLoss`);
  if (c.locks !== undefined) { // порции без восстановления (B-044, D-142)
    if (!Array.isArray(c.locks)) throw new RangeError(`locks должен быть массивом: ${show(c.locks)}`);
    let sum = 0;
    for (const l of c.locks) {
      // CD-01 (ревью Q-255): массив — не запись порции { amount, source, until }
      if (!l || typeof l !== "object" || Array.isArray(l)) throw new RangeError("locks: порция должна быть объектом { amount, source, until }");
      int(l.amount, "locks.amount", 1);
      if (typeof l.source !== "string" || l.source.length === 0) throw new RangeError(`locks.source должен быть непустой строкой: ${show(l.source)}`);
      if (!LOCK_UNTIL.has(l.until)) throw new RangeError(`locks.until: ${show(l.until)} ('woundsHealed' | 'event')`);
      sum += l.amount;
    }
    if (sum > c.damage) throw new RangeError(`Σ amount порций ${sum} больше damage ${c.damage}`);
  }
  return c;
}

const lockSum = (c) => (c.locks ?? []).reduce((s, l) => s + l.amount, 0);

/**
 * Текущее значение (п. 8): `base − permLoss − damage`; при `charHalve` — половина вверх после урона и потерь
 * (D-114 «к», D-047); временный `charSet` (последний действующий, п. 4) задаёт значение.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @param {{halved?: boolean, setValue?: number|null}} [mods]
 * @returns {number}
 * @throws {RangeError} одновременно `halved` и `setValue` — порядок карточкой не задан
 */
export function currentCharValue(c, mods = {}) {
  mods = requireObject(mods, "mods"); // Q-263 №5 (C-071): null/массив — RangeError, отсутствие — {}
  const halved = optionalBool(mods.halved, "mods.halved"); // Q-268 R2: заданный не-boolean — RangeError
  const { setValue = null } = mods;
  assertCharState(c);
  if (halved === true && setValue !== null) throw new RangeError("charHalve вместе с временным charSet — порядок карточкой не задан");
  if (setValue !== null) return int(setValue, "charSet.value");
  const v = c.base - c.permLoss - c.damage;
  return halved === true ? Math.ceil(v / 2) : v;
}

/**
 * Бонус от текущего значения (п. 8, `OW-CORE-CHAR-BONUS`; сверхъестественная характеристика — вызывающая сторона).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @param {{halved?: boolean, setValue?: number|null}} [mods] см. `currentCharValue`
 */
export function currentCharBonus(c, mods = {}) {
  return characteristicBonus(currentCharValue(c, mods)); // явный null/массив — RangeError внутри
}

/**
 * Временный урон: `damage = min(damage + a, base − permLoss)`.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @param {number} a
 * @param {{lock?: LockParam}} [options] порция `lock` — по п. 8 (D-153 п. 1: размеченное объединение по `until`)
 */
export function applyCharDamage(c, a, options = {}) {
  assertCharState(c);
  int(a, "урон характеристике");
  // CD-02 (ревью Q-255): явный null — RangeError, а не нативный TypeError деструктуризации;
  // отсутствие третьего аргумента — как раньше ({})
  if (!options || typeof options !== "object" || Array.isArray(options)) throw new RangeError(`options должен быть объектом { lock? }: ${show(options)}`);
  const { lock } = options;
  const damage = Math.min(c.damage + a, c.base - c.permLoss);
  if (lock === undefined) return { ...c, damage }; // прежнее поведение
  // порция без восстановления (D-142 «а»): на фактически добавленный урон; 0 — порции нет;
  // woundsHealed при ранах { damage + crit = 0 } — условие уже выполнено, урон свободный (кейс 57)
  assertLockParam(lock);
  const added = damage - c.damage;
  const locks = [...(c.locks ?? [])];
  if (added >= 1 && !(lock.until === "woundsHealed" && lock.wounds.damage + lock.wounds.crit === 0)) {
    locks.push({ amount: added, source: lock.source, until: lock.until });
  }
  return { ...c, damage, locks };
}

/**
 * Постоянная потеря (D-085): записывается целиком до базы, затем временный урон обрезается.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @param {number} a
 */
export function applyCharLoss(c, a) {
  assertCharState(c);
  int(a, "потеря характеристики");
  const permLoss = Math.min(c.permLoss + a, c.base);
  let damage = c.damage;
  let locks = c.locks;
  const overflow = damage - (c.base - permLoss);
  if (overflow > 0) { // D-142 «в»: сначала свободная часть, затем порции с последней добавленной
    const trimFree = Math.min(overflow, damage - lockSum(c));
    damage -= trimFree;
    let remaining = overflow - trimFree;
    if (remaining > 0 && locks !== undefined) {
      locks = [...locks];
      for (let i = locks.length - 1; i >= 0 && remaining > 0; i--) {
        const cut = Math.min(remaining, locks[i].amount);
        remaining -= cut;
        damage -= cut; // срезанная часть порции уходит из damage вместе с порцией
        const amount = locks[i].amount - cut;
        locks[i] = amount >= 1 ? { ...locks[i], amount } : null; // инвариант amount ≥ 1
      }
      locks = locks.filter(Boolean);
    }
  }
  const out = { ...c, permLoss, damage };
  if (locks !== undefined) out.locks = locks;
  return out;
}

/**
 * Восстановление: каждый час 1 очко временного урона (D-083 «ж»); постоянные потери не восстанавливаются.
 * Вызывать для каждой повреждённой характеристики отдельно.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @param {number} hours целые часы
 */
export function recoverCharDamage(c, hours) {
  assertCharState(c);
  int(hours, "часы");
  return { ...c, damage: c.damage - Math.min(hours, c.damage - lockSum(c)) }; // порции не восстанавливаются
}

/* ───────────── п. 8: снятие порций (B-044, D-142 «б»; вызов — обязанность вызывающей стороны) ───────────── */

/**
 * Снятие порций `until: 'woundsHealed'` (D-142 «б», ревью Q-236 B1, [Ц30]): при ранах
 * `{ damage + crit = 0 }` (раны полностью исцелены) удаляет **все** такие порции — их урон
 * становится свободным; иначе — без изменений. Стык обязателен (OW-COMBAT-CRITICAL «Стыки»):
 * каждая операция, уменьшающая урон ран персонажа (`healNormalDamage` `wounds.mjs`, лечение
 * карточками, очко судьбы и т. п.), в тот же момент вызывает эту функцию с новым состоянием ран
 * для каждой характеристики с порциями — независимо от часового восстановления. Снятая порция
 * не возвращается новым ранением (заблокировать урон может только новый источник, кейс 56).
 * @rule OW-COMBAT-CRITICAL
 * @param {CharState} c
 * @param {{damage: number, crit: number}} wounds состояние ран после операции (OW-CHAR-WOUNDS)
 * @returns {object} новое состояние характеристики (порции `woundsHealed` сняты или без изменений)
 * @throws {RangeError} `wounds` не `{ damage, crit }` — целые ≥ 0
 */
export function releaseWoundsHealed(c, wounds) {
  assertCharState(c);
  assertWoundsShallow(wounds);
  if (c.locks === undefined || wounds.damage + wounds.crit > 0) return { ...c };
  return { ...c, locks: c.locks.filter((l) => l.until !== "woundsHealed") };
}

/**
 * Снятие порций события (D-142 «б», [Ц31][Ц32]): удаляет порции этого `source` с
 * `until: 'event'`; порции `woundsHealed` этим вызовом не снимаются (только
 * `releaseWoundsHealed`); нет таких порций — без изменений.
 * @rule OW-COMBAT-CRITICAL
 * @param {CharState} c
 * @param {string} source непустой источник порции
 * @returns {object} новое состояние характеристики
 * @throws {RangeError} `source` не непустая строка
 */
export function unlockCharDamage(c, source) {
  assertCharState(c);
  if (typeof source !== "string" || source.length === 0) throw new RangeError(`source должен быть непустой строкой: ${show(source)}`);
  if (c.locks === undefined) return { ...c };
  return { ...c, locks: c.locks.filter((l) => !(l.source === source && l.until === "event")) };
}

const CONDITIONS = {
  ">": (a, b) => a > b, ">=": (a, b) => a >= b, "<": (a, b) => a < b, "<=": (a, b) => a <= b,
};

/**
 * `charSet { permanent: true }` (D-086 «а»): условие строки — по текущему значению; при применении
 * `permLoss = base − value`, `damage = 0`. Условие не выполнено — состояние без изменений.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, восстановление, Таблица 8-6
 * @param {CharState} c
 * @param {number} value
 * @param {{op: '>'|'>='|'<'|'<=', value: number}|null} [condition]
 * @param {{halved?: boolean, setValue?: number|null}} [mods] действующие модификаторы текущего значения (ревью Q-135):
 *   условие проверяется по `currentCharValue(c, mods)` — с временным `charSet` / `charHalve`
 * @returns {{state: object, applied: boolean}}
 */
export function applyPermanentCharSet(c, value, condition = null, mods = {}) {
  assertCharState(c);
  mods = requireObject(mods, "mods"); // D-152: форма mods — запись, даже без condition (находка фаззера C-088)
  optionalBool(mods.halved, "mods.halved"); // форма поля — как в currentCharValue (D-152)
  if (mods.setValue !== undefined && mods.setValue !== null) int(mods.setValue, "charSet.value"); // number | null
  int(value, "charSet.value");
  if (value > c.base) throw new RangeError(`charSet ${value} больше base ${c.base}`);
  // D-150: условие — запись { op, value } или null/отсутствие; false/0/"" — неверная форма (RangeError)
  if (condition !== undefined && condition !== null) {
    if (typeof condition !== "object" || Array.isArray(condition)) throw new RangeError(`условие charSet — запись { op, value }: ${show(condition)}`);
    // typeof-гард до обращения по ключу: объект без прототипа бросил бы TypeError при
    // ToPropertyKey (D-157 п. 2, находка фаззера C-088) — сообщение только через show()
    const test = typeof condition.op === "string" ? CONDITIONS[condition.op] : undefined;
    if (!test) throw new RangeError(`условие charSet: ${show(condition.op)}`);
    if (!Number.isInteger(condition.value)) throw new RangeError(`условие charSet: value должен быть целым: ${show(condition.value)}`);
    if (!test(currentCharValue(c, mods), condition.value)) return { state: c, applied: false };
  }
  // damage = 0 — порции не имеют смысла: удаляются (D-142 «в»; без порций — прежний вид состояния)
  const state = { ...c, permLoss: c.base - value, damage: 0 };
  if (c.locks !== undefined) state.locks = [];
  return { state, applied: true };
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
 * @param {'ws'|'bs'|'s'|'t'|'ag'|'int'|'per'|'wp'|'fel'} char
 * @param {number} current
 * @returns {object|null}
 */
export function zeroCharEffect(char, current) {
  if (!CHARS.has(char)) throw new RangeError(`неизвестная характеристика: ${show(char)}`);
  int(current, "текущее значение");
  return current === 0 ? { ...ZERO[char] } : null;
}
