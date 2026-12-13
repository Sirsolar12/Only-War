/**
 * Инициатива и структура времени боя (OW-COMBAT-INITIATIVE): значение инициативы `rollInitiative` —
 * один раз в начале первого раунда [Ц4][Ц10], единственное исключение — `gmReinitiative` Мастера
 * (D-121, п. 1); порядок `initiativeOrder` по убыванию, ничья — больший `agBInit` (всегда бонус
 * Ловкости, D-111 «б»), затем переброс к10 (D-111 «в» — фиксировано на весь бой, кроме события
 * Мастера); внезапность — раунд 1 (и дополнительный раунд после `gmReinitiative`): захваченные без
 * хода и реакций (`effectiveSurprised` ACTIONS п. 2.1), по ним +30 — выход ACTIONS п. 4.6
 * (`attackTestModifiers`), CIRCUMSTANCES получает `surpriseBonusApplied` (D-080 «в», Q-161);
 * «Штурм помещения» — враги ниже персонажа захвачены, отдаётся до броска [Ц22][Ц23]; конец раунда —
 * снятие эффектов `expire: 'endOfRound'` [Ц7]; новые участники вставляются на место [Ц10]; всадник
 * и скакун — одно значение [Ц25]; группа NPC — общий бросок, свои бонус и моды (Q-098) — вызывающая
 * сторона передаёт один `roll` каждому.
 */

import { effectiveSurprised } from "./actions.mjs";
import { optionalObject, optionalBool } from "./validate.mjs";

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-INITIATIVE)`); };
const isStr = (v) => typeof v === "string" && v.length > 0;
const intGE = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`); return v; };
const isBool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };
const isObj = (v) => v !== null && typeof v !== "undefined" && typeof v === "object" && !Array.isArray(v);

/** Один розыгрыш инъекции случайности в [0, 1). */
function rng10(rng, what) {
  if (typeof rng !== "function") fail(`${what}: нужен rng (функция-инъекция случайности)`);
  const x = rng();
  if (!Number.isFinite(x) || x < 0 || x >= 1) fail(`${what}: rng() должен быть в [0, 1): ${x}`);
  return 1 + Math.floor(x * 10);
}

/** Участник порядка: `{ id, init, agBInit }` — `agBInit` всегда бонус Ловкости (D-111 «б»). */
function assertActor(a, i) {
  if (!isObj(a)) fail(`actors[${i}] должен быть объектом { id, init, agBInit }`);
  if (!isStr(a.id)) fail(`actors[${i}].id: ${a.id}`);
  intGE(a.init, `actors[${i}].init`, -10000);
  intGE(a.agBInit, `actors[${i}].agBInit`, 0);
  return a;
}

/** Корректировки бонуса Ловкости средой (п. 2): перегруз −2 [Ц17], низкая гравитация +2 [Ц18], высокая −2 не ниже 1 [Ц19]. */
function envAdjusted(agB, p) {
  const delta = (p.overload === true ? -2 : 0) + (p.lowGrav === true ? 2 : 0) + (p.highGrav === true ? -2 : 0);
  return p.highGrav === true ? Math.max(1, agB + delta) : Math.max(0, agB + delta);
}

/**
 * Значение инициативы (п. 2): `init = roll + bonus + Σ mods`, вычисляется **один раз** в начале
 * первого раунда [Ц4][Ц10]; единственное исключение — `gmReinitiative` (D-121 «а»). `roll`: к10;
 * «Молниеносные рефлексы» — два броска, наибольший [Ц13]; очко судьбы — `roll = 10` (`OW-CHAR-FATE`)
 * [Ц12]. `bonus`: по умолчанию `agBInit` — `agB` с поправками среды (перегруз −2 [Ц17], низкая
 * гравитация +2 [Ц18], высокая −2 не ниже 1 [Ц19]); замены — «Боевое чутьё» `perB` [Ц14], «Боевое
 * построение» `intB` [Ц15]; выбирает игрок (`choose`, по умолчанию движок предлагает наибольший —
 * вывод); поправки среды относятся к бонусу Ловкости и к заменам не применяются (вывод, кейс 8).
 * `mods[] = { source, value }` от владельцев — разные источники складываются, один источник — один
 * раз (вывод). Группа NPC — общий бросок: вызывающая сторона передаёт один `roll` каждому члену
 * ([Ц9], ревью Q-098, кейс 15a); всадник и скакун — одно значение всадника [Ц25] (`riderAndMount`).
 * @rule OW-COMBAT-INITIATIVE
 * @see Only War — Книга правил/08 Бой/06 Инициатива.md — с. 247: к10 + бонус Ловкости
 * @param {object} p `{ roll, roll2?, fate?, agB, perB?, intB?, choose?, overload?, lowGrav?, highGrav?, mods? }`
 * @param {number} p.roll грань к10 (1–10)
 * @param {number} [p.roll2] второй бросок «Молниеносных рефлексов» [Ц13]
 * @param {boolean} [p.fate=false] очко судьбы потрачено на инициативу → `roll = 10` [Ц12]
 * @param {number} p.agB бонус Ловкости (≥ 0)
 * @param {number} [p.perB] бонус Восприятия («Боевое чутьё») [Ц14]
 * @param {number} [p.intB] бонус Интеллекта («Боевое построение») [Ц15]
 * @param {'max'|'ag'|'per'|'int'} [p.choose='max'] выбор игрока; `max` — наибольший (вывод п. 2)
 * @param {boolean} [p.overload=false] перегруз −2 к бонусу Ловкости [Ц17]
 * @param {boolean} [p.lowGrav=false] низкая гравитация +2 [Ц18]
 * @param {boolean} [p.highGrav=false] высокая гравитация −2, не ниже 1 [Ц19]
 * @param {Array<{source: string, value: number}>} [p.mods] модификаторы владельцев (подогнанное +1 — D-111 «а» [Ц20], «Паранойя» +2 [Ц16], «Не спать!» +2 [Ц21] и др.)
 * @returns {{roll: number, bonus: number, bonusFrom: 'ag'|'per'|'int', agBInit: number, mods: Array, init: number}}
 * @throws {RangeError} `roll`/`roll2` вне 1–10, `agB`/`perB`/`intB` < 0, дубликат `source`, неверный `choose`
 */
export function rollInitiative(p = {}) {
  p = optionalObject(p, "rollInitiative"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  let roll = intGE(p.roll, "roll", 1);
  if (roll > 10) fail(`roll вне 1–10: ${roll}`);
  if (p.roll2 !== undefined) {
    const r2 = intGE(p.roll2, "roll2", 1);
    if (r2 > 10) fail(`roll2 вне 1–10: ${r2}`);
    roll = Math.max(roll, r2); // [Ц13]
  }
  if (optionalBool(p.fate, "p.fate") === true) roll = 10; // [Ц12]; Q-263 (C-069): не boolean — RangeError
  optionalBool(p.overload, "p.overload");
  optionalBool(p.lowGrav, "p.lowGrav");
  optionalBool(p.highGrav, "p.highGrav");
  const agB = intGE(p.agB, "agB", 0);
  const agBInit = envAdjusted(agB, p); // поправки среды — только к бонусу Ловкости (вывод п. 2)
  const candidates = { ag: agBInit };
  if (p.perB !== undefined) candidates.per = intGE(p.perB, "perB", 0);
  if (p.intB !== undefined) candidates.int = intGE(p.intB, "intB", 0);
  const choose = p.choose === undefined ? "max" : p.choose; // Q-263 (C-069): null — RangeError (не «max»)
  const bonusFrom = choose === "max"
    ? Object.keys(candidates).reduce((best, k) => (candidates[k] > candidates[best] ? k : best), "ag") // вывод п. 2: наибольший
    : choose;
  if (!(bonusFrom in candidates)) fail(`choose: ${choose} (нет такого бонуса)`);
  const bonus = candidates[bonusFrom];
  if (p.mods !== undefined && !Array.isArray(p.mods)) fail(`mods должен быть массивом: ${p.mods}`);
  const applied = [];
  const seen = new Set();
  for (const [i, m] of (p.mods ?? []).entries()) {
    if (!isObj(m) || !isStr(m.source) || typeof m.value !== "number" || !Number.isInteger(m.value)) {
      fail(`mods[${i}] должен быть { source, value }`);
    }
    if (seen.has(m.source)) continue; // один источник — один раз (вывод п. 2)
    seen.add(m.source);
    applied.push({ source: m.source, value: m.value });
  }
  const init = roll + bonus + applied.reduce((a, m) => a + m.value, 0);
  return { roll, bonus, bonusFrom, agBInit, mods: applied, init };
}

/** Ничья: больший `agBInit` → переброс к10 до различия в группе (п. 3, [Ц10], D-111 «б»). */
function tieOrder(group, rng) {
  if (group.length === 1) return group;
  if (rng === undefined) fail("ничья по init и agBInit: нужен rng для переброса к10 [Ц10]");
  for (;;) {
    const drawn = group.map((a) => ({ a, v: rng10(rng, "переброс к10 ничьей") }));
    const values = drawn.map((x) => x.v);
    if (new Set(values).size === values.length) {
      drawn.sort((x, y) => y.v - x.v);
      return drawn.map((x) => ({ ...x.a, tieBreak: x.v }));
    }
  }
}

/**
 * Порядок ходов (п. 3): по убыванию `init` [Ц5]; ничья — больший `agBInit` (всегда бонус Ловкости,
 * даже если в броске использовалась замена, D-111 «б»), далее переброс к10 до различия [Ц10] —
 * `rng` обязателен при такой ничьей. Порядок фиксирован на весь бой (D-111 «в»); меняют его только
 * `adjustInitiative` (шеф [Ц24]) и `gmReinitiative` (D-121); новые участники — `addParticipant`.
 * @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ actors, rng? }` — `actors` — `{ id, init, agBInit }[]`; `rng` — для переброса ничьей
 * @returns {{order: Array<{id: string, init: number, agBInit: number, tieBreak?: number}>, ids: string[]}} элементы `order` — копии входных объектов (Q-182 O1)
 * @throws {RangeError} неверные участники; ничья с равным `agBInit` без `rng`
 */
export function initiativeOrder(p = {}) {
  p = optionalObject(p, "initiativeOrder"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(p.actors)) fail(`actors должен быть массивом: ${p.actors}`);
  const actors = p.actors.map((a) => ({ ...assertActor(a) })); // копии — входные объекты не мутируются (Q-182 O1)
  const sorted = [...actors].sort((a, b) => b.init - a.init || b.agBInit - a.agBInit);
  const out = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i + 1;
    while (j < sorted.length && sorted[j].init === sorted[i].init && sorted[j].agBInit === sorted[i].agBInit) j++;
    out.push(...tieOrder(sorted.slice(i, j), p.rng)); // группа с равными init и agBInit — переброс [Ц10]
    i = j;
  }
  return { order: out, ids: out.map((a) => a.id) };
}

/**
 * Корректировка инициативы (п. 3, [Ц24]): шеф — `−dos` у каждого проигравшего врага; пересортировка
 * по п. 3. Уже ходивший в этом раунде не ходит повторно (вывод); уменьшение `init` повторного хода
 * не даёт (вывод) — планировщик. Изменения характеристик `init` не меняют (D-111 «в»).
 * @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ actors, id, delta, rng? }`
 * @returns {{actors: Array, order: Array, ids: string[]}} новый список (исходный не меняется) и порядок
 * @throws {RangeError} нет участника `id`, `delta` не целое, ничья без `rng`
 */
export function adjustInitiative(p = {}) {
  p = optionalObject(p, "adjustInitiative"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(p.actors)) fail(`actors должен быть массивом: ${p.actors}`);
  const actors = p.actors.map((a) => ({ ...assertActor(a) })); // копии — входные объекты не мутируются (Q-182 O1)
  intGE(p.delta, "delta", -10000);
  const me = actors.find((a) => a.id === p.id);
  if (!me) fail(`adjustInitiative: нет участника ${p.id}`);
  me.init += p.delta; // [Ц24]
  const res = initiativeOrder({ actors, rng: p.rng });
  return { actors: res.order, order: res.order, ids: res.ids };
}

/**
 * Новый участник посреди боя (п. 3): бросок и вставка на своё место [Ц10]; если его место в текущем
 * раунде уже пройдено (`init` больше `init` ходящего сейчас) — первый ход в следующем раунде (вывод,
 * кейс 21). @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ actors, participant: {id, init, agBInit}, currentInit, round }`
 * @returns {{actors: Array, order: Array, ids: string[], firstTurnRound: number}}
 * @throws {RangeError} неверные входы; `round` < 1
 */
export function addParticipant(p = {}) {
  p = optionalObject(p, "addParticipant"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(p.actors)) fail(`actors должен быть массивом: ${p.actors}`);
  const actors = [...p.actors.map(assertActor), assertActor(p.participant, p.actors.length)];
  intGE(p.round, "round", 1);
  const current = intGE(p.currentInit, "currentInit", -10000);
  const res = initiativeOrder({ actors, rng: p.rng });
  const firstTurnRound = p.participant.init > current ? p.round + 1 : p.round; // [Ц10], вывод п. 3
  return { actors: res.order, order: res.order, ids: res.ids, firstTurnRound };
}

/**
 * Повторное определение инициативы Мастером (п. 1, D-121, [Ц10]–[Ц11]): все участники заново бросают
 * по п. 2 (новый `init`, порядок по п. 3); если новый `surprised` не пуст, ближайший раунд —
 * **дополнительный раунд внезапности** (захваченные без хода и реакций, по ним +30). Единственное
 * исключение из «инициатива один раз»: изменение характеристик и подкрепления переброс не дают
 * (D-111 «в», кейс 16c) — событие объявляет только Мастер.
 * @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ actors, rolls, surprised?, rng? }`
 * @param {Array<object>} p.actors участники с входами п. 2 (`{ id, agB, perB?, intB?, choose?, overload?, lowGrav?, highGrav?, mods?, roll2?, fate? }`)
 * @param {object} p.rolls `{ [id]: number | { roll, roll2?, fate? } }` — новые броски каждого
 * @param {string[]} [p.surprised] захваченные в новом раунде внезапности
 * @returns {{inits: Object<string, number>, order: Array, ids: string[], surpriseRoundNext: boolean}}
 * @throws {RangeError} нет броска для участника, неверные входы
 */
export function gmReinitiative(p = {}) {
  p = optionalObject(p, "gmReinitiative"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(p.actors)) fail(`actors должен быть массивом: ${p.actors}`);
  if (!isObj(p.rolls)) fail(`rolls должен быть объектом { [id]: бросок }: ${p.rolls}`);
  const inits = {};
  const enriched = p.actors.map((a, i) => {
    if (!isObj(a) || !isStr(a.id)) fail(`actors[${i}] должен быть объектом с id`);
    const r = p.rolls[a.id];
    if (r === undefined) fail(`gmReinitiative: нет нового броска для ${a.id}`);
    const res = rollInitiative({ ...a, ...(isObj(r) ? r : { roll: r }) }); // п. 2 заново (id в остатке не мешает)
    inits[a.id] = res.init;
    return { id: a.id, init: res.init, agBInit: res.agBInit };
  });
  const res = initiativeOrder({ actors: enriched, rng: p.rng });
  const surprised = p.surprised === undefined ? [] : p.surprised; // Q-263 (C-069): null — RangeError
  if (!Array.isArray(surprised) || !surprised.every(isStr)) fail(`surprised должен быть массивом id: ${surprised}`);
  return { inits, order: res.order, ids: res.ids, surpriseRoundNext: surprised.length > 0 }; // D-121
}

/**
 * Раунд внезапности (п. 1, [Ц11]): захваченные теряют ход и не могут реагировать — **по эффективному
 * состоянию** `effectiveSurprised` ACTIONS п. 2.1 (ревью Q-098), не по списку: неограниченный грант
 * `surpriseExempt` (успешная «Мгновенная реакция») ход возвращает; ограниченный (`scope:
 * 'meleeReactions'`, «Два бойца») — нет, только разрешённые им реакции. Атаки незахваченных по
 * захваченным — +30 (выход ACTIONS п. 4.6 `attackTestModifiers`); флаг `surpriseBonusApplied: true`
 * передаётся в `OW-COMBAT-CIRCUMSTANCES`, чтобы +30 беззаботной цели не начислялся второй раз
 * (D-080 «в», ревью Q-161). Флаг возвращается **безусловно** — сам вызов означает раунд внезапности
 * (в т.ч. дополнительный после `gmReinitiative`), «обычный» раунд флага не имеет (Q-182 O2).
 * Действует в раунде 1 и в дополнительном раунде после `gmReinitiative`.
 * @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ actors }` — `{ id, surprised, grants? }[]` в порядке ходов
 * @returns {{acts: string[], skip: string[], surpriseBonusApplied: boolean}}
 * @throws {RangeError} `actors` не массив, `surprised` не boolean
 */
export function surpriseRoundActors(p = {}) {
  p = optionalObject(p, "surpriseRoundActors"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(p.actors)) fail(`actors должен быть массивом: ${p.actors}`);
  const acts = [], skip = [];
  p.actors.forEach((a, i) => {
    if (!isObj(a) || !isStr(a.id)) fail(`actors[${i}] должен быть объектом { id, surprised, grants? }`);
    isBool(a.surprised, `actors[${i}].surprised`);
    const eff = effectiveSurprised({ surprisedThisRound: a.surprised, grants: a.grants === undefined ? [] : a.grants }); // ACTIONS п. 2.1; Q-269 R5/C-078: grants null — RangeError в effectiveSurprised
    (eff ? skip : acts).push(a.id);
  });
  return { acts, skip, surpriseBonusApplied: true }; // D-080 «в», Q-161
}

/**
 * «Штурм помещения» (п. 1, [Ц22]–[Ц23]): приказ отдаётся **до броска инициативы** — после броска
 * `ORDER_NOT_ALLOWED` (кейс 19); захваченными в первом раунде становятся враги с `init` **ниже**
 * персонажа — определяется после броска (кейс 18: персонаж 14, враги 9 и 15 → захвачен только 9).
 * @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ phase, charInit, enemies? }` — `phase: 'beforeRolls' | 'afterRolls'`; `enemies` — `{ id, init }[]`
 * @returns {{ok: boolean, code?: "ORDER_NOT_ALLOWED", surprised?: string[]}}
 * @throws {RangeError} неверные входы
 */
export function roomBreach(p = {}) {
  p = optionalObject(p, "roomBreach"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (p.phase !== "beforeRolls" && p.phase !== "afterRolls") fail(`phase: ${p.phase} (beforeRolls | afterRolls)`);
  if (p.phase === "afterRolls") return { ok: false, code: "ORDER_NOT_ALLOWED" }; // [Ц23], кейс 19
  intGE(p.charInit, "charInit", -10000);
  if (!Array.isArray(p.enemies)) fail(`enemies должен быть массивом: ${p.enemies}`);
  return {
    ok: true,
    surprised: p.enemies.map(assertActor2).filter((e) => e.init < p.charInit).map((e) => e.id), // [Ц22]
  };
}

/** Элемент списка врагов «Штурма помещения»: `{ id, init }`. */
function assertActor2(e, i) {
  if (!isObj(e) || !isStr(e.id)) fail(`enemies[${i}] должен быть { id, init }`);
  intGE(e.init, `enemies[${i}].init`, -10000);
  return e;
}

/**
 * Конец раунда (п. 0, [Ц7]): все эффекты со сроком «до конца раунда» (`expire: 'endOfRound'`)
 * снимаются; прочие остаются. @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ effects }` — список эффектов (`{ expire?: string, … }`)
 * @returns {{effects: Array, expired: Array}} оставшиеся и снятые
 * @throws {RangeError} `effects` не массив; элемент `effects` — не объект (Q-182 O3, как в остальном модуле)
 */
export function endOfRound(p = {}) {
  p = optionalObject(p, "endOfRound"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(p.effects)) fail(`effects должен быть массивом: ${p.effects}`);
  p.effects.forEach((e, i) => {
    if (!isObj(e)) fail(`effects[${i}] должен быть объектом { expire?: string, … }`);
    if (e.expire !== undefined && e.expire !== null && typeof e.expire !== "string") fail(`effects[${i}].expire: ${e.expire} (string | null | отсутствует)`);
  });
  const expired = p.effects.filter((e) => e.expire === "endOfRound");
  return { effects: p.effects.filter((e) => e.expire !== "endOfRound"), expired };
}

/**
 * Всадник и скакун (п. 2, [Ц25]): одно значение инициативы — всадника; скакун ходит на том же месте.
 * @rule OW-COMBAT-INITIATIVE
 * @param {object} p `{ rider: {id, init, agBInit?}, mountId? }`
 * @returns {{rider: object, mount: object}} оба с `init` всадника
 * @throws {RangeError} `rider` без id/init
 */
export function riderAndMount(p = {}) {
  p = optionalObject(p, "riderAndMount"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(p.rider) || !isStr(p.rider.id)) fail("rider должен быть { id, init, agBInit? }");
  intGE(p.rider.init, "rider.init", -10000);
  const rider = p.rider;
  const mountId = p.mountId === undefined ? `${rider.id}-mount` : p.mountId; // Q-263 (C-069): null — RangeError, не «умолчание»
  if (!isStr(mountId)) fail(`mountId: ${mountId} — непустая строка`);
  const mount = { id: mountId, init: rider.init, ...(rider.agBInit !== undefined ? { agBInit: rider.agBInit } : {}) };
  return { rider, mount }; // [Ц25]
}
