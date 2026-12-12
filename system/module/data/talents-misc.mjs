/**
 * Отдельные боевые таланты и эффекты (OW-COMBAT-TALENTS-MISC, D-140):
 * «Огневой натиск» (п. 1), «Несгораемый» (п. 2), «Неубиваемый» (п. 3), «Вкус пепла» (п. 4).
 *
 * Владельцы талантов — флаги `talents` персонажа; искажение `tasteOfAsh` — эффект п. 4 (входы
 * `OW-COMBAT-FATIGUE`, передача при горении — `OW-COMBAT-FIRE` п. 2.2–2.3). Подавление критов
 * и оглушения — `isSuppressed` `OW-COMBAT-CRITICAL` п. 6 (вход `neverDie`); эффективное значение
 * характеристик — `effectiveChar` там же (п. 8, D-141 «д»). Конец боя (`endOfCombat`) отмечает
 * вызывающая сторона: снять гранты → характеристики по `current` → `applyFatigue(T, fatigue, 0,
 * { tasteOfAsh })` без `neverDie` (п. 3.4).
 */

import { optionalArray, requireObject, requireRecord, requireBool } from "./validate.mjs";
import { movementRates } from "./movement.mjs";
import { spendFate, assertFate } from "./fate.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const optBool = (v, name) => {
  if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`);
  return v === true;
};

/* ───────────── п. 1: «Огневой натиск» [Ц1][Ц2] (D-140 «а», B-004) ───────────── */

/**
 * Грант хода владельца таланта (п. 1.1): выдаётся в каждый ход персонажа (ACTIONS п. 2.0 —
 * `id` вне каталога, тип и подтипы — из гранта). Подтипа `attack` у перемещения нет: атака —
 * свободная очередь `ripperChargeShot` (п. 1.3), лимит подтипов ACTIONS п. 4 считает её одну.
 * @rule OW-COMBAT-TALENTS-MISC
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/Таланты/Огневой натиск (Ripper Charge).md
 * @returns {{kind: "extraAction", id: "ripperCharge", type: "full", subtypes: string[], source: "ripperCharge"}}
 */
export function ripperChargeGrant() {
  return { kind: "extraAction", id: "ripperCharge", type: "full", subtypes: ["move"], source: "ripperCharge" };
}

/**
 * Перемещение «Огневого натиска» (п. 1.2, D-140 «а»): по прямой к врагу (`towardEnemy: true` —
 * подтверждает вызывающая сторона / Мастер), **не дальше** дистанции натиска `OW-CORE-MOVEMENT`
 * (база `B = БЛ + (размер − 4)` с прочими модификаторами, натиск `3B`; `B ≤ 0` — особая строка,
 * 2 м); минимума 4 м и требования разбега «Натиска» нет. Пересечённая местность (D-141 «е»):
 * дистанция × ½ и средний (+0) тест Ловкости, как при натиске; провал → `{ ok: true, fell: true }`
 * — персонаж падает (`prone`) там, где упал, свободной очереди нет (п. 1.3 не вызывается).
 * @rule OW-COMBAT-TALENTS-MISC
 * @param {{metres: number, B: number, towardEnemy?: boolean, roughTerrain?: boolean,
 *   agilityTest?: {success: boolean}}} o `metres` — пройденные метры; `agilityTest` — результат
 *   теста Ловкости от вызывающей стороны (обязателен при `roughTerrain: true`)
 * @returns {{ok: boolean, code?: "TOO_FAR"|"NOT_TOWARD_ENEMY", metres: number, fell?: boolean}}
 * @throws {RangeError} `metres` не число ≥ 0; `B` не целое (movementRates); флаги не boolean;
 *   `roughTerrain: true` без `agilityTest`
 */
export function ripperChargeMove(o = {}) {
  // Q-263 №2 (C-071): верхний аргумент — запись (null/декорированный массив — RangeError)
  o = requireRecord(o, "ripperChargeMove");
  const { metres, B, towardEnemy, roughTerrain, agilityTest } = o;
  if (!Number.isFinite(metres) || metres < 0) fail(`metres должен быть числом ≥ 0: ${metres}`);
  optBool(towardEnemy, "towardEnemy");
  const rough = optBool(roughTerrain, "roughTerrain");
  if (rough) {
    // Q-263 №2 (C-071): agilityTest — запись { success: boolean }; массив (даже с success) — RangeError
    const at = requireObject(agilityTest, "agilityTest");
    if (typeof at.success !== "boolean") fail(`agilityTest.success должен быть boolean: ${at.success}`);
  }
  const rates = movementRates(B, { difficultTerrain: rough }); // натиск 3B; B ≤ 0 → 2; ×½ (D-141 «е»)
  if (towardEnemy !== true) return { ok: false, code: "NOT_TOWARD_ENEMY" }; // [Ц1]: по прямой к врагу
  if (metres > rates.charge) return { ok: false, code: "TOO_FAR" };
  if (rough && !agilityTest.success) return { ok: true, metres, fell: true }; // падение — натиск сорван (допущение 2)
  return { ok: true, metres };
}

/**
 * Свободная очередь после перемещения (п. 1.3): если персонаж оказался в радиусе поражения
 * оружием ближнего боя **какого-либо** врага — очереди нет [Ц1]; иначе грант свободного действия
 * `{ kind: 'extraAction', id: 'fullAuto', type: 'free', subtypes: ['attack', 'ranged'],
 * source: 'ripperChargeShot', testMod: 0 }`. Модификатор действия — `testMod: 0` гранта **вместо**
 * −10 длинной очереди (ACTIONS п. 4.1, вход `grantTestMod`); прочие модификаторы — как обычно
 * (п. 4.4, грант `heavyBurstUnbraced` «Бугрящихся бицепсов»). Грант — только следующее действие
 * персонажа в этом ходу: чужие действия и допустимая реакция по гранту с `ownTurn: true` его
 * не снимают, любое другое его действие хода — снимает (вызывающая сторона, допущение 3).
 * Требования длинной очереди (режим, боеприпасы, ACTIONS п. 5; попадания BURST-HITS) — как обычно.
 * @rule OW-COMBAT-TALENTS-MISC
 * @param {{endsInEnemyMeleeReach: boolean}} o врагов в досягаемости ближнего боя в конце перемещения
 * @returns {{grant: object|null, reason?: "IN_MELEE_REACH"}}
 * @throws {RangeError} `endsInEnemyMeleeReach` не boolean
 */
export function ripperChargeShot(o = {}) {
  o = requireRecord(o, "ripperChargeShot"); // Q-263 №2 (C-071): null/декорированный массив — RangeError
  const { endsInEnemyMeleeReach } = o;
  if (typeof endsInEnemyMeleeReach !== "boolean") fail(`endsInEnemyMeleeReach должен быть boolean: ${endsInEnemyMeleeReach}`);
  if (endsInEnemyMeleeReach) return { grant: null, reason: "IN_MELEE_REACH" }; // [Ц1]: очереди нет
  // Прицел сброшен перемещением (не-свободное действие без подтипа attack, ACTIONS п. 4.2):
  // свободная очередь бонуса прицела не получает — модификатор действия 0.
  return { grant: { kind: "extraAction", id: "fullAuto", type: "free", subtypes: ["attack", "ranged"], source: "ripperChargeShot", testMod: 0 } };
}

/* ───────────── п. 2: «Несгораемый» [Ц3] (D-140 «б», B-020) ───────────── */

/**
 * Допуск урона огненной атаки (п. 2.2): `fire ∈ target.immune` ∧ (`attack.flame` — «Огненное»
 * оружие/боеприпас ∨ `attack.psychicFire` — огненная психосила) → `{ admitted: false,
 * reason: 'FIRE_IMMUNE' }`; иначе `{ admitted: true, reason: null }`. **Любое** такое попадание —
 * без урона и без эффектов (огнемёты, зажигательные снаряды, инферно-болты).
 * Порядок (п. 2.3, как `harmAdmission` CREATURE-TRAITS п. 7): сначала получатель каждого попадания,
 * затем допуск для него; недопущенное попадание дальше не обрабатывается (ни HIT-LOCATION, ни
 * ARMOUR, ни урон, ни эффекты, ни крит); прочие получатели той же атаки — как обычно. Крит от
 * **не**огненного попадания со строкой возгорания — строка действует без `ignite` (п. 2.1,
 * фильтр `fireproof` OW-COMBAT-CRITICAL п. 6).
 * @rule OW-COMBAT-TALENTS-MISC
 * @see Only War — Дополнения/Братья по оружию/02 Псайкана Милитарум/Таланты/Несгораемый (Fire-proof).md
 * @param {{target: {immune?: string[]}, attack: {flame?: boolean, psychicFire?: boolean}}} o
 * @returns {{admitted: boolean, reason: "FIRE_IMMUNE"|null}}
 * @throws {RangeError} `attack.flame` / `attack.psychicFire` заданы и не boolean; `target.immune` не массив
 */
export function fireAdmission(o = {}) {
  // Q-263 №2 (C-071): верхний аргумент — запись (null/массив — RangeError, не TypeError при деструктуризации)
  o = requireRecord(o, "fireAdmission");
  const { target, attack } = o;
  // B-064/B2 (Q-258); Q-263 №2 (C-071): карточка задаёт { target, attack } без «необязательно» —
  // отсутствие attack — RangeError; обе записи: null/массив — RangeError
  const atk = requireObject(attack, "attack");
  const tgt = requireObject(target, "target");
  for (const [name, v] of [["flame", atk.flame], ["psychicFire", atk.psychicFire]]) {
    if (v !== undefined && typeof v !== "boolean") fail(`attack.${name} должен быть boolean: ${v}`);
  }
  if (!Array.isArray(tgt.immune)) fail(`target.immune должен быть массивом: ${tgt.immune}`);
  for (const [i, e] of tgt.immune.entries()) {
    if (typeof e !== "string" || e.length === 0) fail(`target.immune[${i}] должен быть непустой строкой: ${String(e)}`); // Q-268 R5
  }
  const fiery = atk.flame === true || atk.psychicFire === true;
  return tgt.immune.includes("fire") && fiery ? { admitted: false, reason: "FIRE_IMMUNE" } : { admitted: true, reason: null };
}

/* ───────────── п. 3: «Неубиваемый» [Ц4][Ц5] (D-140 «в», «г», B-038) ───────────── */

const ND_CATEGORIES = new Set(["wounds", "fatigue", "stun"]);

/**
 * Трата **одного** очка судьбы на **одну** категорию «Неубиваемого» (п. 3.1; другая категория —
 * отдельная трата). Порядок проверок (первая сработавшая — итог, очко не тратится):
 * 1. `RangeError`: `category` ∉ {wounds, fatigue, stun}; `inCombat`, `incapacitated` не boolean;
 *    `active` не массив;
 * 2. `inCombat = false` → `NOT_IN_COMBAT`;
 * 3. `category ∈ active` (уже действует в этом бою) → `ALREADY_ACTIVE` — без траты и без броска;
 * 4. `incapacitated` (считает вызывающая сторона по `effectiveInstances` с `isSuppressed` и уже
 *    активными грантами: действующее **не подавленное** оглушение/беспамятство/беспомощность
 *    Таблицы 8-6; кататония Товарищества 0 — не запрет, ревью Q-227 B1) → `INCAPACITATED` —
 *    без траты, без броска, без гранта;
 * 4a. трата очка судьбы — свободное действие ([Ц2] FATE): `actionCheck` — результат ACTIONS
 *    (`validateTurn` с добавленным `{ id: 'other', type: 'free', subtypes: [] }` в свой ход или
 *    `canActOutOfTurn` вне хода); `actionCheck.ok = false` → `{ ok: false, code }` —
 *    `errors[0].code` выхода `validateTurn` или `code` выхода `canActOutOfTurn`; нет `actionCheck` —
 *    `RangeError`;
 * 5. `spendFate` (OW-CHAR-FATE) → `null` → `NO_FATE`; хук «Трата без расхода» (D-030) действует
 *    как при любой трате: `deducted: false` — очко остаётся, грант всё равно выдаётся.
 *
 * Выход: `{ ok: true, grant: { kind: 'neverDie', category, until: 'endOfCombat' }, fate, deducted,
 * rolled }` — действие на ход (то самое свободное) добавляет вызывающая сторона.
 *
 * Подавление — **не фильтр** (п. 3.2, как стимм): экземпляры хранятся, сроки идут; пока действует
 * грант, подавленные не действуют — и ранее наложенные, и новые этого боя; по окончании боя
 * действуют все неистёкшие. Состав подавления — `isSuppressed` `OW-COMBAT-CRITICAL` п. 6 (вход
 * `neverDie: { wounds, stun }`); `wounds` — только `source: 'crit'` (п. 3.3, без `char` —
 * характеристики по значению через `effectiveChar` п. 8); `stun` — любого источника (п. 3.5);
 * `fatigue` — вход `neverDie: true` FATIGUE (п. 3.4: модификатор 0, потери сознания нет; по
 * окончании боя — `applyFatigue(T, fatigue, 0, { tasteOfAsh })` без `neverDie`). Смерть не
 * предотвращается [Ц4]: `death` строки, обнуление ран — как обычно.
 * @rule OW-COMBAT-TALENTS-MISC
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/Таланты/Неубиваемый (Undying).md
 * @param {{category: "wounds"|"fatigue"|"stun", inCombat: boolean, active: string[],
 *   incapacitated: boolean, actionCheck: object, fate: object, pool?: string, index?: number,
 *   thresholds?: number[], d10?: number}} o
 * @returns {{ok: boolean, code?: string, grant?: {kind: "neverDie", category: string, until: "endOfCombat"},
 *   fate?: object, deducted?: boolean, rolled?: boolean}}
 * @throws {RangeError} входы не по контракту
 */
export function neverDie(o = {}) {
  o = requireRecord(o, "neverDie"); // Q-268 R1: верхний аргумент — запись (null/декорированный массив — RangeError)
  const { category, inCombat, active, incapacitated, actionCheck, fate, pool, index, thresholds, d10 } = o;
  // ── форма всего входа — до семантических возвратов (D-149, C-080; Q-268 R3-класс) ──
  if (!ND_CATEGORIES.has(category)) fail(`category должна быть wounds, fatigue или stun: ${category}`);
  if (typeof inCombat !== "boolean") fail(`inCombat должен быть boolean: ${inCombat}`);
  if (!Array.isArray(active)) fail(`active должен быть массивом категорий: ${active}`);
  for (const [i, a] of active.entries()) {
    if (typeof a !== "string" || a.length === 0) fail(`active[${i}] должен быть непустой строкой: ${String(a)}`); // Q-268 R5
  }
  if (typeof incapacitated !== "boolean") fail(`incapacitated должен быть boolean: ${incapacitated}`);
  const chk = requireObject(actionCheck, "actionCheck"); // Q-263 №2 (C-071): null/массив — RangeError
  requireBool(chk.ok, "actionCheck.ok"); // Q-263 №2 (C-071): ok — boolean результата ACTIONS
  // ревью Q-221 B3, кейс 29; Q-268 R5: errors — массив записей { code } результата ACTIONS
  const errs = optionalArray(chk.errors, "actionCheck.errors");
  for (const [i, e] of errs.entries()) {
    if (!e || typeof e !== "object" || Array.isArray(e)) fail(`actionCheck.errors[${i}] — запись { code }`);
    if (e.code !== undefined && (typeof e.code !== "string" || e.code.length === 0)) fail(`actionCheck.errors[${i}].code должен быть непустой строкой: ${String(e.code)}`);
  }
  assertFate(fate); // fate обязателен (JSDoc) — форма судьбы до возвратов, а не в момент траты
  if (index !== undefined && (!Number.isInteger(index) || index < 0)) fail(`index должен быть целым ≥ 0: ${String(index)}`);
  if (pool !== undefined && pool !== "permanent" && pool !== "temporary") fail(`неизвестный пул: ${pool}`);
  if (thresholds !== undefined) {
    if (!Array.isArray(thresholds)) fail(`пороги должны быть массивом: ${String(thresholds)}`);
    for (const t of thresholds) if (!Number.isInteger(t) || t < 1 || t > 10) fail(`порог к10 должен быть целым 1–10: ${t}`);
    if (thresholds.length > 0 && !(Number.isInteger(d10) && d10 >= 1 && d10 <= 10)) fail(`нужен к10 1–10: ${d10}`);
  }
  // ── семантика (п. 4) ──
  if (inCombat === false) return { ok: false, code: "NOT_IN_COMBAT" };
  if (active.includes(category)) return { ok: false, code: "ALREADY_ACTIVE" }; // одна категория на бой
  if (incapacitated) return { ok: false, code: "INCAPACITATED" }; // ревью Q-225 B1, кейс 36
  if (chk.ok === false) {
    const code = errs[0]?.code ?? chk.code;
    if (typeof code !== "string" || code.length === 0) fail("actionCheck: нет кода ошибки результата ACTIONS (errors[0].code или code)");
    return { ok: false, code };
  }
  const spent = spendFate(fate, { pool, index, thresholds, d10 }); // ревью Q-221 B4, кейсы 30, 38
  if (spent === null) return { ok: false, code: "NO_FATE" };
  return { ok: true, grant: { kind: "neverDie", category, until: "endOfCombat" }, fate: spent.state, deducted: spent.deducted, rolled: spent.rolled };
}

/* ───────────── п. 5: «Быстрое выхватывание» [Ц9] (D-142 «г», B-009) ───────────── */

/**
 * Гранты свободной «Подготовки» владельца таланта (п. 5): по **одному** на каждый подходящий
 * предмет — `{ kind: 'extraAction', id: 'ready', type: 'free', subtypes: ['misc'], item: id,
 * source: 'quickDraw' }` (ACTIONS п. 2.0(б): точный грант на предмет — потребляется пп. 2/2a
 * кейсами 53d/53d2 без изменений ACTIONS; одна ссылка — одно действие, поэтому каждое оружие —
 * не больше одного раза за ход). Подходят: `weaponClass` ∈ {`pistol`, `basic`} или `mode: 'melee'`
 * ∧ `oneHanded: true`; прочее (тяжёлое, двуручное ближнего боя, гранаты и иные предметы) — гранта
 * нет, «Подготовка» по общему правилу (частичное).
 * @rule OW-COMBAT-TALENTS-MISC
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Быстрое выхватывание (Quick Draw).md
 * @param {{items: Array<{id: string, mode?: string, weaponClass?: string, oneHanded?: boolean}>}} o
 *   предметы, которые персонаж выхватывает (не в руках — решает вызывающая сторона); форма —
 *   `OW-COMBAT-TWO-WEAPON` «Руки»
 * @returns {Array<{kind: "extraAction", id: "ready", type: "free", subtypes: string[], item: string, source: "quickDraw"}>}
 * @throws {RangeError} `items` не массив; элемент без непустого `id`; повтор `id`;
 *   `oneHanded` задан и не boolean
 */
export function quickDrawGrants(o = {}) {
  // Q-263 №2 (C-071): верхний аргумент — запись (null/декорированный массив — RangeError)
  o = requireRecord(o, "quickDrawGrants");
  const { items } = o;
  if (!Array.isArray(items)) fail(`items должен быть массивом: ${items}`);
  const seen = new Set();
  const grants = [];
  for (const raw of items) {
    const it = requireRecord(raw, "items[]"); // Q-263 №2 (C-071): элемент — запись (декорированный массив — RangeError)
    if (typeof it.id !== "string" || it.id.length === 0) fail(`item.id должен быть непустой строкой: ${it?.id}`);
    if (it.oneHanded !== undefined && typeof it.oneHanded !== "boolean") fail(`item.oneHanded должен быть boolean: ${it.oneHanded}`);
    if (it.mode !== undefined && (typeof it.mode !== "string" || it.mode.length === 0)) fail(`item.mode должен быть непустой строкой: ${String(it.mode)}`); // Q-268 R5
    if (it.weaponClass !== undefined && (typeof it.weaponClass !== "string" || it.weaponClass.length === 0)) fail(`item.weaponClass должен быть непустой строкой: ${String(it.weaponClass)}`); // Q-268 R5
    if (seen.has(it.id)) fail(`повтор item.id: ${it.id}`);
    seen.add(it.id);
    if (it.weaponClass === "pistol" || it.weaponClass === "basic" || (it.mode === "melee" && it.oneHanded === true)) {
      grants.push({ kind: "extraAction", id: "ready", type: "free", subtypes: ["misc"], item: it.id, source: "quickDraw" });
    }
  }
  return grants;
}
