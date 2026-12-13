/**
 * Особенности оружия — «Спаренное» и «Огриноустойчивое» (OW-COMBAT-QUALITY-USE): бонус к тесту атаки +20
 * (п. 1) собственным выходом `testModifiers` рядом с выходом ACTIONS п. 4 (сумма и предел ±60 —
 * OW-CORE-DIFFICULTY, D-016); дополнительное попадание при 2+ ступенях сверх потолка режима (п. 2,
 * D-096 «г», D-098 «д»); удвоение времени перезарядки до талантов (п. 3, D-098 «е») — расчёт через
 * `ammo.mjs` (`reloadHalf`, OW-COMBAT-AMMO п. 3); допуск «Неуклюжего» к оружию (п. 4, [Ц2][Ц3]).
 * «Спаренное» + «Распыляющее» — только удвоение перезарядки (ревью Q-105): теста попадания нет, пп. 1–2
 * не применяются. Расход боеприпасов не удваивается (вывод).
 * @rule OW-COMBAT-QUALITY-USE
 */

import { reloadHalf } from "./ammo.mjs";

/** Ошибка данных карточки. @internal */
import { optionalObject, optionalArray } from "./validate.mjs";
const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-QUALITY-USE)`); };
/** Объект (не массив, не null). @internal */
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
/** Необязательный boolean: не undefined/null → обязан быть boolean. @internal */
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v === true; };
/** Необязательная непустая строка. @internal */
const optStr = (v, name) => { if (v !== undefined && v !== null && (typeof v !== "string" || v.length === 0)) fail(`${name} — непустая строка: ${v}`); return v; };
/** Целое ≥ min. @internal */
const intGE = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`); return v; };

/**
 * Бонус к тесту атаки «Спаренного» (п. 1): `twinLinked` ∧ `barrelsFiring ≥ 2` ∧ не «Распыляющее» →
 * `testModifiers: [{ source: 'twinLinked', value: +20 }]` — один раз на атаку [Ц1]. Это **не** вход
 * `attackTestModifiers` (ACTIONS п. 4): вызывающая кладёт оба списка рядом в общий список модификаторов
 * теста атаки. `barrelsFiring` — сколько стволов стреляет (по умолчанию все стволы профиля, ≥ 2); выведенный
 * из строя ствол или одиночный ствол — бонуса нет (вывод из [Ц1]). Только дистанционные атаки («стреляет»);
 * для «Распыляющего» теста ДБ и ступеней нет — передавайте `spray: true` (или не вызывайте) [ревью Q-105].
 * @rule OW-COMBAT-QUALITY-USE
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Спаренное (Twin-linked).md — с. 168
 * @param {object} p `{ weapon, barrelsFiring, spray? }` — `barrelsFiring` ≥ 0
 * @returns {{testModifiers: Array<{source: 'twinLinked', value: 20}>}}
 * @throws {RangeError} неверные входы
 */
export function twinLinkedModifiers(p = {}) {
  const { weapon, barrelsFiring, spray = false } = optionalObject(p, "twinLinkedModifiers"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  optBool(weapon.twinLinked, "weapon.twinLinked");
  optBool(spray, "spray");
  intGE(barrelsFiring, "barrelsFiring", 0);
  const active = weapon.twinLinked === true && barrelsFiring >= 2 && spray !== true;
  return { testModifiers: active ? [{ source: "twinLinked", value: 20 }] : [] }; // [Ц1], ревью Q-105
}

/**
 * Дополнительное попадание «Спаренного» (п. 2): `twinLinked` ∧ `barrelsFiring ≥ 2` ∧ `dos ≥ 2` →
 * `hits + 1`, с «Штурмовым» — `+2` (D-098 «д»); сверх потолка режима огня (D-096 «г»). Вход `hits` —
 * базовые попадания: одиночный выстрел и огонь на подавление — `actionHits` (ACTIONS п. 6, с фактическим
 * `hitMultiplier`; ревью Q-127/Q-137 — база здесь повторно не удваивается), обычные очереди — `burstHits`
 * (BURST-HITS по JAMS п. 7 с нейтральными `reliable`/`unreliable`). Вход `jam` — исход `resolveJam`
 * (OW-COMBAT-JAMS п. 7, единственный владелец осечки): при `forcedMiss` попаданий 0, база не считается,
 * доп. попадания нет [ревью Q-114]. Доп. попадание идёт в следующую колонку Таблицы 8-2 (BURST-HITS);
 * избегание — ступень снимает одно попадание (EVASION, `k = 1`, со «Штурмовым» `k = 2`).
 * @rule OW-COMBAT-QUALITY-USE
 * @param {object} p `{ weapon, barrelsFiring, hits, dos, jam? }` — `dos` — ступени теста атаки (провал → 0);
 *   `jam` — исход `resolveJam` или null
 * @returns {{hits: number, extra: number}} итоговые попадания и добавленные «Спаренным»
 * @throws {RangeError} неверные входы
 */
export function twinLinkedHits(p = {}) {
  const { weapon, barrelsFiring, hits, dos, jam = null } = optionalObject(p, "twinLinkedHits"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(weapon)) fail("weapon — объект профиля");
  optBool(weapon.twinLinked, "weapon.twinLinked");
  optBool(weapon.storm, "weapon.storm");
  intGE(barrelsFiring, "barrelsFiring", 0);
  intGE(hits, "hits", 0);
  intGE(dos, "dos", 0); // ступени теста: провал — 0, поэтому «успех» проверять отдельно не требуется
  if (jam !== null && jam !== undefined && !isObj(jam)) fail("jam — исход resolveJam (OW-COMBAT-JAMS п. 7) или null");
  if (optBool(jam?.forcedMiss, "jam.forcedMiss") === true) return { hits: 0, extra: 0 }; // п. 2, ревью Q-114
  const active = weapon.twinLinked === true && barrelsFiring >= 2 && dos >= 2;
  const extra = active ? (weapon.storm === true ? 2 : 1) : 0; // [Ц1], D-096 «г», D-098 «д»
  return { hits: hits + extra, extra };
}

/**
 * Время перезарядки «Спаренного» (п. 3): время профиля удваивается **до** талантов и улучшений
 * (D-098 «е»: сначала удвоение, затем «Ускорение перезарядки», «Быстрая перезарядка», «Тщательный уход
 * и смазка», `reloadAdjust`); свободная перезарядка (0) остаётся 0. Расчёт — `reloadHalf` из `ammo.mjs`
 * (OW-COMBAT-AMMO п. 3) с `twinLinked: true`: возврат `{halfActions, type, grant}` — итог передаётся в
 * ACTIONS как длительность `reload` (> 2 частичных — длительное действие, ACTIONS п. 2, подпункт 6).
 * Расход боеприпасов не удваивается (вывод).
 * @rule OW-COMBAT-QUALITY-USE
 * @param {object} p `{ weapon, carefulCare?, accelerated?, rapidReload?, reloadAdjust? }` — профиль
 *   `weapon.reload`: ЧД / ПД / N / 0 (свободная); таланты — флаги вызывающей (QUALITY-USE draft — входы как данные)
 * @returns {{halfActions: number, type: string|null, grant: object|null}}
 * @throws {RangeError} у профиля нет «Спаренного»; неверный профиль/корректировки
 */
export function twinLinkedReload(p = {}) {
  const { weapon, carefulCare = false, accelerated = false, rapidReload = false, reloadAdjust = [] } = optionalObject(p, "twinLinkedReload"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const adjust = optionalArray(reloadAdjust, "p.reloadAdjust"); // Q-263 (C-069): null/запись — RangeError, отсутствие — []
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (weapon.class !== undefined && typeof weapon.class !== "string") fail(`weapon.class: ${weapon.class} (string)`);
  if (weapon.twinLinked !== true) fail("twinLinkedReload: у профиля нет особенности «Спаренное» [Ц1]");
  if (weapon.reload === 0) return { halfActions: 0, type: "free", grant: null }; // свободная (0) остаётся 0 (п. 3)
  return reloadHalf({ weapon, twinLinked: true, carefulCare, accelerated, rapidReload, reloadAdjust: adjust }); // D-098 «е»
}

/**
 * Допуск оружия с «Неуклюжим» (п. 4): особенность «Неуклюжий» у `actor` ∧ у `weapon` нет
 * «Огриноустойчивого» ∧ нет гранта `clumsyExempt`, покрывающего класс оружия → `{ok: false, code: 'CLUMSY'}`
 * — запрет, а не штраф [Ц3]; иначе `{ok: true}` [Ц2]. Гранты `clumsyExempt {classes[]}` выдают владельцы:
 * «Хваткие пальцы» башковитого — `basic`, `thrown`, `melee`; «Бешеный стрелок» пушкаря — `heavy` (только
 * дистанционное); последствия (поломка при осечке у пушкаря) — карточка специалиста. Проверка — для действий,
 * использующих предмет как оружие (атаки, перезарядка, парирование им); для парирования вызывающая передаёт
 * результат в EVASION как `meleeWeapons[i].canWield` — предмет исключается из `weapons`, но руки остаются
 * заняты — безоружное парирование не открывается (D-063, EVASION 26a). Само «Огриноустойчивое» бонусов не
 * даёт и остальных не ограничивает [Ц2]. Особенность техники «Неуклюжий» (манёвренность) — другое правило.
 * @rule OW-COMBAT-QUALITY-USE
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Огриноустойчивое (Ogryn-Proof).md — с. 166
 * @see Only War — Книга правил/03 Создание персонажа/12 Огрин.md — с. 84–86, особенность «Неуклюжий»
 * @param {object} actor `{ clumsy? }`
 * @param {object} weapon `{ ogrynProof?, class? }` — `class` ∈ basic|melee|pistol|thrown|heavy
 * @param {object} [grants] `{ clumsyExempt?: {classes: string[]} }` — гранты владельца предмета
 * @returns {{ok: true}|{ok: false, code: 'CLUMSY'}}
 * @throws {RangeError} неверные входы
 */
export function canWield(actor, weapon, grants = {}) {
  grants = optionalObject(grants, "canWield.grants"); // Q-263 (C-069): null — RangeError (не «нет грантов»), массив — RangeError
  if (!isObj(actor)) fail("actor — объект персонажа");
  if (!isObj(weapon)) fail("weapon — объект профиля");
  if (grants !== null && !isObj(grants)) fail("grants — объект грантов владельца или отсутствует");
  optBool(actor.clumsy, "actor.clumsy");
  optBool(weapon.ogrynProof, "weapon.ogrynProof");
  optStr(weapon.class, "weapon.class");
  const exempt = grants.clumsyExempt;
  if (exempt !== undefined && !isObj(exempt)) fail("grants.clumsyExempt — {classes: []} (п. 4)");
  if (exempt !== undefined && !Array.isArray(exempt.classes)) fail("grants.clumsyExempt.classes — массив классов (п. 4)");
  const exemptClasses = exempt === undefined ? [] : exempt.classes; // Q-263 (C-069): null — RangeError
  for (const c of optionalArray(exemptClasses, "grants.clumsyExempt.classes")) optStr(c, "grants.clumsyExempt.classes[]");
  if (actor.clumsy !== true) return { ok: true }; // без «Неуклюжего» ограничений нет [Ц2]
  if (weapon.ogrynProof === true) return { ok: true }; // [Ц2] — «без штрафов», по общим правилам
  if (exemptClasses.includes(weapon.class)) return { ok: true }; // грант владельца (п. 4)
  return { ok: false, code: "CLUMSY" }; // [Ц3] — «не могут использовать»: полный запрет
}
