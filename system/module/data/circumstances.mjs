/**
 * Боевые условия (OW-COMBAT-CIRCUMSTANCES): полосы дистанции, допустимость атаки, вовлечённость в ближний бой,
 * модификаторы условий к тестам ББ/ДБ/избегания/«Скрытности», беспомощная цель (автоуспех, два броска урона).
 * Сумма и предел ±60 — `OW-CORE-DIFFICULTY` (D-016, здесь не применяется); внезапность (+30) — `OW-COMBAT-ACTIONS` п. 4.6.
 * @rule OW-COMBAT-CIRCUMSTANCES
 */

const BANDS = ["pointBlank", "short", "normal", "long", "extreme", "outOfRange"];
const MELEE_TESTS = ["meleeAttack", "meleeOpposed", "parry", "meleeOther"];
const VS_TARGET_TESTS = ["meleeAttack", "meleeOpposed", "rangedAttack"];
const SIZE_MOD = { 1: -30, 2: -20, 3: -10, 4: 0, 5: 10, 6: 20, 7: 30, 8: 40, 9: 50, 10: 60 }; // Таблица 5-6 [Ц27]
const TERRAINS = ["none", "difficult", "veryDifficult"];
const HIDDEN_IN = ["none", "darkness", "obscured"];

import { optionalObject } from "./validate.mjs";

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-CIRCUMSTANCES)`); };
const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); };
const intGte = (v, name, min) => { if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`); return v; };

/** Все элементы — объекты со строковым `kind` (форма грантов `actions.mjs`). */
function assertGrants(list, name) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) fail(`${name} — массив грантов`); // Q-263 (C-069): null — RangeError
  for (const g of list) if (!isObj(g) || typeof g.kind !== "string") fail(`${name}: каждый грант — объект со строковым kind`);
  return list;
}
const hasGrant = (list, kind) => list.some((g) => g.kind === kind);
/** Проверка дескриптора персонажа (п. 3): объект с булевыми флагами. */
function assertDescriptor(d, name) {
  if (!isObj(d)) fail(`${name} — объект { hostile, adjacent, conscious }`);
  optBool(d.hostile, `${name}.hostile`);
  optBool(d.adjacent, `${name}.adjacent`);
  optBool(d.conscious, `${name}.conscious`);
  return d;
}

/** Все элементы — объекты (дескрипторы персонажей п. 3). */
function assertDescriptors(list, name) {
  if (!Array.isArray(list)) fail(`${name} — массив`);
  for (let i = 0; i < list.length; i++) assertDescriptor(list[i], `${name}[${i}]`);
  return list;
}

/**
 * Полоса дистанции выстрела (п. 1). Полосы взаимоисключающие (D-080 «а»): в упор не складывается с короткой.
 * Границы: ровно `range / 2` — `normal` («менее чем половины»), если не попало в `pointBlank`; ровно `2 × range` —
 * `normal`, ровно `3 × range` — `long`, ровно `4 × range` — `extreme` («более чем», «не превышающем») [Ц1]–[Ц5].
 * Грант `{ kind: 'rangeShift' }` (приказ ратлингов [Ц37]): `> 4 × range` → `extreme` (стрелять можно),
 * `3 × range < d ≤ 4 × range` → `long`; остальные полосы не меняются.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @see Only War — Книга правил/06 Арсенал/06 Оружие.md — с. 163–164: четырёхкратная дистанция, пистолеты в ближнем бою
 * @param {object} p `{ distance, range, attackerEngaged?, pistol?, scatter?, grants? }`
 * @returns {{band: string, pistolInMelee: boolean, traitBand: string, shortRange: boolean}}
 *   `band` — полоса модификатора/допустимости; `pistolInMelee` — пистолет в ближнем бою (модификатора дистанции нет [Ц6]);
 *   `traitBand` — полоса для особенностей оружия («Разброс» в ближнем бою пистолета «считается в упор» [Ц6]);
 *   `shortRange` — геометрическая короткая дистанция для `OW-COMBAT-PENETRATION` («Мельта»), не зависит от `pistolInMelee`
 * @throws {RangeError} distance < 0, range ≤ 0, неверные флаги/гранты
 */
export function rangeBand(p = {}) {
  const { distance, range, attackerEngaged, pistol, scatter, grants } = optionalObject(p, "rangeBand"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (typeof distance !== "number" || !Number.isFinite(distance) || distance < 0) fail(`distance — число ≥ 0: ${distance}`);
  if (typeof range !== "number" || !Number.isFinite(range) || range <= 0) fail(`range — число > 0: ${range}`);
  optBool(attackerEngaged, "attackerEngaged");
  optBool(pistol, "pistol");
  optBool(scatter, "scatter");
  const gs = assertGrants(grants, "grants");
  const shift = hasGrant(gs, "rangeShift");
  const pbLimit = range / 2 < 3 ? 1 : 2; // «в упор» 2 м; при короткой дистанции оружия меньше 3 м — 1 м [Ц4]
  let band;
  if (distance > 4 * range) band = shift ? "extreme" : "outOfRange";
  else if (distance > 3 * range) band = shift ? "long" : "extreme";
  else if (distance > 2 * range) band = "long";
  else if (distance <= pbLimit) band = "pointBlank";
  else if (distance < range / 2) band = "short";
  else band = "normal";
  const pistolInMelee = pistol === true && attackerEngaged === true;
  const traitBand = pistolInMelee && scatter === true ? "pointBlank" : band;
  return { band, pistolInMelee, traitBand, shortRange: distance < range / 2 };
}

/**
 * Допустимость атаки (п. 2) [Ц7]. Запрет выбора цели от владельца (`attackBans[]`, п. 2, D-132 «г»,
 * B-056/B-052: «Безобидный» — `{ source: 'overlooked', until: 'turn' }`, «Прикинься мёртвым» вне
 * контакта — `{ source: 'playDead', until: 'state' }`) — непустой список **этой пары** атакующий–цель
 * → `TARGET_DETERRED`, проверяется **первым**; площадкиные попадания по цели — по общим правилам.
 * Ближняя — только при вовлечённости с целью либо цели без сознания рядом
 * (`canMeleeTarget`, ревью Q-119, D-118 «г»). Дальняя из ближнего боя — только пистолет или грант
 * `{ kind: 'rangedWhileEngaged' }` («Бич Божий» [Ц38]); метательное оружие и гранаты — не пистолеты.
 * Дальняя вне `4 × range` — `OUT_OF_RANGE` [Ц5]. Порядок: TARGET_DETERRED → melee → ENGAGED_RANGED → OUT_OF_RANGE.
 * Видимость/стрельба наугад — решение Мастера (OW-UI-*); атаки по технике — карточка техники.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 242–244: подтверждение атаки
 * @param {object} p `{ kind: 'melee'|'ranged', attackerEngaged?, engagedWithTarget?, targetAdjacentUnconscious?, pistol?, band?, grants?, attackBans? }`
 * @param {Array<{source: string, until: 'turn'|'state'}>} [p.attackBans=[]] запреты выбора этой цели
 *   для этой пары (владельцы состояний/талантов, п. 2); `until: 'turn'` — до конца хода атакующего,
 *   `'state'` — пока владелец не снимет; иное значение — `RangeError`
 * @returns {{ok: true}|{ok: false, code: 'TARGET_DETERRED'|'NOT_ENGAGED'|'ENGAGED_RANGED'|'OUT_OF_RANGE'}}
 * @throws {RangeError} kind не melee/ranged, неверные флаги/гранты/запреты
 */
export function attackPermission(p = {}) {
  const { kind, attackerEngaged, engagedWithTarget, targetAdjacentUnconscious, pistol, band, grants, attackBans } = optionalObject(p, "attackPermission"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (kind !== "melee" && kind !== "ranged") fail(`kind: ${kind} (melee | ranged)`);
  optBool(attackerEngaged, "attackerEngaged");
  optBool(engagedWithTarget, "engagedWithTarget");
  optBool(targetAdjacentUnconscious, "targetAdjacentUnconscious");
  optBool(pistol, "pistol");
  // Запрет выбора цели от владельца (п. 2, D-132 «г», B-056/B-052): непустой список пары
  // атакующий–цель → TARGET_DETERRED, проверяется первым; элементы { source, until: 'turn' | 'state' }
  const bans = attackBans === undefined ? [] : attackBans; // Q-263 (C-069): null — RangeError (не «нет запретов»)
  if (!Array.isArray(bans)) fail(`attackBans должен быть массивом: ${bans}`);
  bans.forEach((b, i) => {
    if (!b || typeof b !== "object" || Array.isArray(b) || typeof b.source !== "string" || b.source.length === 0) {
      fail(`attackBans[${i}] должен быть объектом { source, until }: ${b}`);
    }
    if (b.until !== "turn" && b.until !== "state") fail(`attackBans[${i}].until: ${b.until} (turn | state)`);
  });
  if (bans.length > 0) return { ok: false, code: "TARGET_DETERRED" }; // «Безобидный», «Прикинься мёртвым» и др. — владельцы
  const gs = assertGrants(grants, "grants");
  if (kind === "melee") {
    const canMeleeTarget = engagedWithTarget === true || targetAdjacentUnconscious === true;
    if (!canMeleeTarget) return { ok: false, code: "NOT_ENGAGED" };
  } else {
    if (attackerEngaged === true && pistol !== true && !hasGrant(gs, "rangedWhileEngaged")) return { ok: false, code: "ENGAGED_RANGED" };
    if (band === "outOfRange") return { ok: false, code: "OUT_OF_RANGE" };
  }
  return { ok: true };
}

/**
 * Вовлечённость двух персонажей (п. 3): враждебны, стоят рядом и оба в сознании (D-118 «г» — враг без сознания
 * рядом никого не вовлекает и сам не вовлечён). Смежность (клетки, досягаемость) — вызывающая сторона.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @see Only War — Книга правил/08 Бой/Боевые условия/Вовлечённость в ближний бой.md — с. 246
 * @param {object} a `{ hostile, adjacent, conscious }` — булевы признаки (отсутствие `conscious` = в сознании)
 * @param {object} b — то же для второго персонажа
 * @returns {boolean}
 * @throws {RangeError} a/b не объекты
 */
export function engaged(a, b) {
  if (!isObj(a) || !isObj(b)) fail("engaged: оба участника — объекты { hostile, adjacent, conscious }");
  optBool(a.hostile, "a.hostile"); optBool(a.adjacent, "a.adjacent"); optBool(a.conscious, "a.conscious");
  optBool(b.hostile, "b.hostile"); optBool(b.adjacent, "b.adjacent"); optBool(b.conscious, "b.conscious");
  return a.hostile === true && b.hostile === true && a.adjacent === true && b.adjacent === true
    && a.conscious !== false && b.conscious !== false;
}

/**
 * Вовлечённость персонажа хоть с кем-то (п. 3, выход для других карточек): существует враг с `engaged(x, e)`.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @param {object} x — признаки персонажа
 * @param {Array<object>} enemies — признаки врагов
 * @returns {boolean}
 * @throws {RangeError} x не объект, enemies не массив
 */
export function isEngaged(x, enemies) {
  assertDescriptor(x, "x");
  const es = enemies === undefined ? [] : enemies; // Q-263 (C-069): null — RangeError (не «врагов нет»)
  assertDescriptors(es, "enemies");
  return es.some((e) => engaged(x, e));
}

/**
 * Участники ближнего боя цели (п. 3, выход для других карточек): цель и все, кто с ней вовлечён.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @param {object} target — признаки цели
 * @param {Array<object>} enemies — признаки окружающих
 * @returns {Array<object>} `[target, ...вовлечённые с ней враги]`
 * @throws {RangeError} target не объект, enemies не массив
 */
export function meleeParticipants(target, enemies) {
  assertDescriptor(target, "target");
  const es = assertDescriptors(enemies === undefined ? [] : enemies, "enemies"); // Q-263 (C-069): null — RangeError
  return [target, ...es.filter((e) => engaged(target, e))];
}

/**
 * Состязательный тест против беспомощной цели — адаптер п. 5 (ревью 2): у стороны с автоуспехом броска нет,
 * поэтому `resolveOpposed` (`OW-CORE-OPPOSED`) не вызывается. Шаги по `OW-CORE-OPPOSED` без броска: провал другой
 * стороны → победа стороны с автоуспехом; иначе больше `dos` → победа; равные `dos` — больше `bonus`; равны —
 * внутренний исход `gmDecision` (решает Мастер; число за несуществующий бросок не придумывается) (❓ Пробелы).
 * Исходы шагов 2–4 передаются в `OW-COMBAT-MANOEUVRES` как `opposed` формы `resolveOpposed`;
 * `gmDecision` владельцу приёма не передаётся (ревью 3). `bothFailed` невозможен, `reroll` не применяется.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @see Only War — Книга правил/08 Бой/Боевые условия/Беспомощность.md — с. 246
 * @param {object} p `{ auto: {dos, bonus?}, other: {success, auto?, dos?, bonus?, roll?} }` — `roll` другой стороны
 *   принимается, но не сравнивается; `other.auto: true` — автоуспех и у другой стороны (форма п. 5: «то же без
 *   броска у обеих», тогда `other.success` обязателен и истинен, `other.dos` ≥ 1)
 * @returns {{winner: 'a'|'b', outcome: 'win', dos: number}|{winner: null, outcome: 'gmDecision'}} — `winner` — победитель,
 *   `dos` — собственные ступени победителя (у стороны с автоуспехом — `degrees`)
 * @throws {RangeError} неверная форма сторон
 */
export function resolveOpposedVsHelpless(p = {}) {
  const { auto, other } = optionalObject(p, "resolveOpposedVsHelpless"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!isObj(auto) || !isObj(other)) fail("нужны { auto: {dos, bonus}, other: {success, dos, bonus} }");
  intGte(auto.dos, "auto.dos", 1);
  if (auto.bonus !== undefined) intGte(auto.bonus, "auto.bonus", 0);
  if (other.auto !== undefined && other.auto !== null && typeof other.auto !== "boolean") fail(`other.auto должен быть boolean: ${other.auto}`);
  const bAuto = other.auto === true; // D-127 «г»: автоуспех у обеих сторон (п. 5, «то же без броска у обеих»)
  if (bAuto && other.success !== true) fail("other.auto: true — только при other.success: true (п. 5)");
  if (bAuto) intGte(other.dos, "other.dos", 1); // ступени автоуспеха другой стороны — её degrees ≥ 1
  if (!bAuto && typeof other.success !== "boolean") fail("other.success должен быть boolean");
  if (other.roll !== undefined && other.roll !== null) {
    if (typeof other.roll !== "number" || !Number.isFinite(other.roll)) fail(`other.roll: ${other.roll} (число)`);
  }
  const otherBonus = other.bonus === undefined ? 0 : other.bonus; // Q-263 (C-069): null — RangeError (intGte ниже)
  intGte(other.dos === undefined ? 0 : other.dos, "other.dos", 0);
  intGte(otherBonus, "other.bonus", 0);
  if (!bAuto && !other.success) return { winner: "a", outcome: "win", dos: auto.dos }; // шаг 2
  if (other.dos > auto.dos) return { winner: "b", outcome: "win", dos: other.dos }; // шаг 3
  if (other.dos < auto.dos) return { winner: "a", outcome: "win", dos: auto.dos };
  const autoBonus = auto.bonus === undefined ? 0 : auto.bonus; // Q-263 (C-069): null — RangeError
  if (otherBonus > autoBonus) return { winner: "b", outcome: "win", dos: other.dos }; // шаг 3, bonus
  if (autoBonus > otherBonus) return { winner: "a", outcome: "win", dos: auto.dos };
  if (bAuto) return { winner: null, outcome: "gmDecision" }; // шаг 4, D-127 «г»: автоуспех у обеих — полная ничья, Мастер
  return { winner: "a", outcome: "win", dos: auto.dos }; // шаг 4, D-127 «г»: полная ничья dos и bonus — побеждает сторона с автоуспехом
}

/**
 * Модификаторы условий к тестам (п. 4). Вид теста `test` (п. 0): `meleeAttack`, `meleeOpposed`, `parry`,
 * `meleeOther`, `rangedAttack`, `rangedArea`, `rangedOther`, `dodge`, `stealth`; иной вид — модификаторов нет.
 * Условия «тесты ББ персонажа» (высота, превосходство, сбит сам, темнота, погода, местность) — на все тесты ББ
 * (D-080 «г»); условия «против цели» — на `meleeAttack`/`meleeOpposed`/`rangedAttack`; темнота и погода — на все
 * тесты ДБ, кроме `rangedArea` (D-081 «в», «г»); местность — на тесты ББ и `dodge`; `stealth` — только `hiddenIn`.
 * Беспомощная цель (п. 5): `meleeAttack`/`meleeOpposed` → `forced = { success: true, degrees: max(1, wsBonus) }`
 * [Ц17] (D-082 «б»); попадания `meleeAttack` → `damageRolls: 2` (D-080 «е»). Дальние атаки по беспомощной — обычный тест.
 * @rule OW-COMBAT-CIRCUMSTANCES
 * @see Only War — Книга правил/08 Бой/10 Боевые условия.md — с. 245–249, Таблицы 8-4, 8-5
 * @param {object} input `{ test, self?, env?, range?, surpriseBonusApplied?, target?, numbers?, attacker?, opponentGrants?, grants? }`
 *   — `range` (выход п. 1) обязателен при `rangedAttack`; `surpriseBonusApplied` (bool) — при `target.unaware`
 *   (ревью Q-136); `target` — при `meleeAttack`/`meleeOpposed`/`rangedAttack`; `attacker.wsBonus` — при
 *   `meleeAttack`/`meleeOpposed` против `target.helpless` (ревью 1); `numbers` — `{own, enemy}` или null
 * @returns {{modifiers: Array<{id: string, value: number, source: string}>, forced: null|{success: true, degrees: number},
 *   damageRolls: 1|2, outnumbered: boolean}} — `modifiers` уходят как `external` в тест; `forced` — вход движка
 *   теста в форме `OW-CORE-AUTO-SUCCESS-FAILURE`; `outnumbered` — признак для «Плечом к плечу» (D-082 «а»), false вне тестов ББ
 * @throws {RangeError} отсутствующий обязательный вход, `size` вне 1–10, `weatherValue > 0`, `numbers` с нулём,
 *   `attacker.wsBonus` не целое ≥ 0 (когда нужен), неверные перечисления/гранты
 */
export function circumstanceModifiers(input = {}) {
  input = optionalObject(input, "circumstanceModifiers"); // Q-263 (C-069): null/массив — RangeError
  const { test } = input;
  if (test !== undefined && test !== null && typeof test !== "string") fail(`test должен быть строкой: ${test}`);
  const isMelee = MELEE_TESTS.includes(test);
  const vsTarget = VS_TARGET_TESTS.includes(test);
  const gs = assertGrants(input.grants, "grants");
  const ogs = assertGrants(input.opponentGrants, "opponentGrants");
  const out = { modifiers: [], forced: null, damageRolls: 1, outnumbered: false };
  const push = (id, value, source) => { if (value !== 0) out.modifiers.push({ id, value, source }); };

  if (test === "rangedArea" || !isMelee && !vsTarget && test !== "rangedOther" && test !== "dodge" && test !== "stealth") {
    return out; // огонь на подавление (D-081 «в») или иной вид теста — модификаторов условий нет
  }

  const self = input.self === undefined ? {} : input.self; // Q-263 (C-069): null — RangeError (не «без условий»)
  if (!isObj(self)) fail("self должен быть объектом");
  optBool(self.prone, "self.prone"); optBool(self.highGround, "self.highGround"); optBool(self.blind, "self.blind");
  if (self.terrain !== undefined && !TERRAINS.includes(self.terrain)) fail(`self.terrain: ${self.terrain}`);
  if (self.hiddenIn !== undefined && !HIDDEN_IN.includes(self.hiddenIn)) fail(`self.hiddenIn: ${self.hiddenIn}`);
  const env = input.env === undefined ? {} : input.env; // Q-263 (C-069): null — RangeError
  if (!isObj(env)) fail("env должен быть объектом");
  optBool(env.darkness, "env.darkness"); optBool(env.weather, "env.weather");
  const weatherValue = env.weatherValue === undefined ? -20 : env.weatherValue; // по умолчанию −20 [Ц32]; Q-263 (C-069): null — RangeError (intGte ниже)
  intGte(weatherValue, "env.weatherValue", -1000); // целое
  if (weatherValue > 0) fail(`env.weatherValue — целое ≤ 0: ${weatherValue}`);

  let target = null;
  if (vsTarget) {
    if (!isObj(input.target)) fail(`target обязателен при ${test}`);
    target = input.target;
    for (const k of ["unaware", "stunned", "prone", "helpless", "engaged", "engagedWithSelf", "meleeHasDisabled", "obscured", "dim", "fullyConcealed"]) {
      optBool(target[k], `target.${k}`);
    }
    if (target.size !== undefined && (!Number.isInteger(target.size) || target.size < 1 || target.size > 10)) {
      fail(`target.size вне 1–10: ${target.size}`);
    }
    if (target.unaware === true && typeof input.surpriseBonusApplied !== "boolean") {
      fail("surpriseBonusApplied (bool) обязателен при target.unaware (ревью Q-136)"); // [Ц14], D-080 «в»
    }
  }
  let range = null;
  if (test === "rangedAttack") {
    if (!isObj(input.range)) fail("range (выход п. 1) обязателен при rangedAttack");
    range = input.range;
    if (!BANDS.includes(range.band)) fail(`range.band: ${range.band}`);
    optBool(range.pistolInMelee, "range.pistolInMelee");
    if (range.traitBand !== undefined && (!BANDS.includes(range.traitBand))) fail(`range.traitBand: ${range.traitBand}`);
  }
  const numbers = input.numbers ?? null;
  if (numbers !== null) {
    if (!isObj(numbers)) fail("numbers — {own, enemy} или null");
    intGte(numbers.own, "numbers.own", 1);
    intGte(numbers.enemy, "numbers.enemy", 1); // «numbers с нулём» — ошибка данных
  }
  const attacker = input.attacker ?? null;
  const needForced = vsTarget && test !== "rangedAttack" && target.helpless === true;
  if (attacker !== null) {
    if (!isObj(attacker)) fail("attacker должен быть объектом");
    if (needForced || attacker.wsBonus !== undefined) intGte(attacker.wsBonus, "attacker.wsBonus", 0);
  }
  if (needForced && (attacker === null || attacker.wsBonus === undefined)) {
    fail("attacker.wsBonus обязателен при meleeAttack/meleeOpposed против target.helpless (ревью 1)");
  }

  // 4.1 Дистанция [Ц1]–[Ц6], D-080 «а»
  if (test === "rangedAttack" && range.pistolInMelee !== true && range.band !== "outOfRange") {
    let v = { pointBlank: 30, short: 10, normal: 0, long: -10, extreme: -30 }[range.band];
    if ((range.band === "long" || range.band === "extreme") && hasGrant(gs, "ignoreLongRange")) v = 0; // «Меткий стрелок» [Ц35], прицел [Ц36]
    if (range.band === "pointBlank" && target.engagedWithSelf === true) v = 0; // стреляет только пистолет — уже pistolInMelee
    push("range", v, `дистанция: ${range.band}`);
  }

  if (vsTarget) {
    // 4.2 Условия цели
    if (target.unaware === true && input.surpriseBonusApplied === false) push("unawareTarget", 30, "беззаботная цель [Ц13]");
    if (target.stunned === true) push("stunnedTarget", 20, "оглушённая цель [Ц15]");
    if (target.prone === true) {
      if (test === "rangedAttack") {
        const tb = range.traitBand ?? range.band;
        if (tb !== "pointBlank") push("proneTarget", -10, "цель сбита с ног [Ц19]"); // в упор — без −10
      } else push("proneTarget", 10, "цель сбита с ног [Ц19]");
    }
    if (test !== "meleeOpposed" && target.size !== undefined) {
      push("size", SIZE_MOD[target.size], `размер цели ${target.size} (Таблица 5-6 [Ц27], D-080 «б»)`); // состязательные размер не получают
    }
    if (test === "rangedAttack" && target.engaged === true && target.engagedWithSelf !== true && target.meleeHasDisabled !== true
      && !hasGrant(gs, "ignoreShootingIntoMelee")) {
      push("shootingIntoMelee", -20, "стрельба по участнику ближнего боя [Ц11], D-080 «д»");
    }
    if (test === "rangedAttack" && (target.obscured === true || (target.dim === true && !hasGrant(gs, "ignoreDim")))) {
      // D-127 «д»: тень = полутьма (`target.dim`, снимается `ignoreDim` — «Ночное зрение», тепловизор);
      // `target.obscured` — туман, дымка, дым. Одно условие −20 (оба флага — по-прежнему один штраф)
      push("targetObscured", -20, target.obscured ? "туман, дымка или дым [Ц29], D-081 «а»" : "тень или полутьма [Ц30], D-081 «а»"); // одно условие
    }
    if (test === "rangedAttack" && target.fullyConcealed === true) push("fullyConcealed", -30, "цель полностью скрыта [Ц31]");
  }

  // 4.3 Окружение и собственное положение
  // D-131 «б»: к слепому (self.blind — состояние blind CONDITIONS п. 2) штраф темноты не
  // применяется — действует только штраф слепоты (35d, кейс 2h CONDITIONS)
  const ignoreDark = self.blind === true || hasGrant(gs, "ignoreDim") || hasGrant(gs, "ignoreDarkness"); // «Ночное зрение» [Ц40], тепловизор [Ц41]
  if (env.darkness === true && !ignoreDark) {
    if (isMelee) {
      let v = -20;
      if (test === "meleeAttack" && hasGrant(gs, "blindFighting")) v = Math.ceil(v / 2); // «Бой вслепую» [Ц39]: только meleeAttack
      push("darkness", v, "темнота [Ц28]");
    } else if (test === "rangedAttack" || test === "rangedOther") {
      push("darkness", -30, "темнота [Ц28], D-081 «г»");
    }
  }
  if (env.weather === true && (isMelee || test === "rangedAttack" || test === "rangedOther")) {
    push("weather", weatherValue, "погодные и необычные условия [Ц32], D-081 «г»");
  }
  if (self.terrain === "difficult" || self.terrain === "veryDifficult") {
    const v = self.terrain === "difficult" ? -10 : -30;
    if (isMelee || test === "dodge") push("terrain", v, `труднопроходимый ландшафт: ${self.terrain} [Ц33]`); // одно условие на тест
  }
  if (self.highGround === true && isMelee) push("highGround", 10, "господствующая высота [Ц20]");
  if (self.prone === true) {
    if (isMelee) push("selfProne", -10, "сбит с ног [Ц19]");
    if (test === "dodge" || test === "parry") push("avoidProne", -20, "сбит с ног: избегание атаки [Ц19]"); // парирование: −10 −20 = −30
  }
  if (test === "stealth") {
    if (self.hiddenIn === "darkness") push("hiddenDarkness", 20, "скрыт во тьме [Ц28]");
    else if (self.hiddenIn === "obscured") push("hiddenObscured", 10, "скрыт в тумане, дымке, тени или дыму [Ц29]");
  }

  // 4.4 Численное превосходство (все тесты ББ) [Ц21], D-081 «б»
  if (isMelee && numbers !== null) {
    let b = 0;
    if (numbers.own >= 3 * numbers.enemy) b = 20;
    else if (numbers.own >= 2 * numbers.enemy) b = 10;
    if (b === 0 && hasGrant(gs, "outnumberFloor")) b = 10; // приказ «В бой!» [Ц24] — не меньше превосходства вдвое
    if (hasGrant(ogs, "denyOutnumber")) b = 0; // «Мастер рукопашной» [Ц22], «Два бойца» [Ц23]
    if (b !== 0) push("outnumber", b, "численное превосходство");
    out.outnumbered = b > 0; // D-082 «а»: для «Плечом к плечу» — превосходство вдвое и больше
  }

  // 5. Беспомощная цель [Ц17], D-082 «б»
  if (needForced) {
    out.forced = { success: true, degrees: Math.max(1, attacker.wsBonus) };
    if (test === "meleeAttack") out.damageRolls = 2; // D-080 «е»: урон бросается дважды, вычеты — один раз
  }
  return out;
}
