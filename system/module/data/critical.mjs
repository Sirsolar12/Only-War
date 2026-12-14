/**
 * Критический урон попадания: прибавки талантов, выбор таблицы и строки, конвейер записи
 * (OW-COMBAT-CRITICAL пп. 0–2). Эффекты строк (словарь п. 5, фильтры п. 6) — отдельные модули.
 */

import { splitDamage, commitDamage, assertWounds } from "./wounds.mjs";
import { optionalObject, optionalArray, optionalBool, requireObject } from "./validate.mjs";

const int = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${v}`);
  return v;
};

const ATTACK_KINDS = new Set(["melee", "ranged", "other"]);

/**
 * Крит. урон попадания с прибавками талантов (OW-COMBAT-CRITICAL п. 1, порядок D-083 «б»).
 * `overflow = 0` → 0: таланты не срабатывают.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: урон сверх ран — критический
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Калечащий выстрел (Crack Shot).md — с. 139: +2 крит. урона дальним боем
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Калечащий удар (Crippling Strike).md — +2 крит. урона ближним боем
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Уличный боец (Street Fighting).md — + половина бонуса ББ (вверх)
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Каменная стена (True Grit).md — с. 139: крит. урон − БВ, минимум 1
 * @param {object} p
 * @param {number} p.overflow превышение из `splitDamage` (целое ≥ 0)
 * @param {{kind: 'melee'|'ranged'|'other', streetFightingWeapon?: boolean}} p.attack
 * @param {{talents?: string[], wsBonus?: number}} [p.attacker] таланты `crackShot`, `cripplingStrike`, `streetFighting`
 * @param {{trueGrit?: boolean, tb?: number}} [p.target] `tb` — действующий БВ этого попадания (после «Разящего»)
 * @returns {number} `critAdded`
 * @throws {RangeError} неверные данные
 */
export function critIncrement(p) {
  const { overflow } = optionalObject(p, "critIncrement"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const attack = optionalObject(p?.attack, "p.attack"); // Q-263 (C-069): null/массив — RangeError
  const attacker = optionalObject(p?.attacker, "p.attacker"); // Q-263 (C-069): null/массив — RangeError, отсутствие — {}
  const target = optionalObject(p?.target, "p.target"); // Q-263 (C-069)
  int(overflow, "overflow");
  if (!ATTACK_KINDS.has(attack.kind)) throw new RangeError(`attack.kind должен быть melee | ranged | other: ${attack?.kind}`);
  const talents = new Set(optionalArray(attacker.talents, "attacker.talents")); // Q-263 (C-069): null/запись — RangeError, отсутствие — []
  if (overflow === 0) return 0;
  let x = overflow;
  if (talents.has("crackShot") && attack.kind === "ranged") x += 2;
  if (talents.has("cripplingStrike") && attack.kind === "melee") x += 2;
  if (talents.has("streetFighting") && attack.kind === "melee" && optionalBool(attack.streetFightingWeapon, "attack.streetFightingWeapon")) { // Q-263 (C-069): не boolean — RangeError
    x += Math.ceil(int(attacker.wsBonus, "wsBonus") / 2);
  }
  if (optionalBool(target.trueGrit, "target.trueGrit")) x = Math.max(1, x - int(target.tb, "tb")); // Q-263 (C-069): не boolean — RangeError
  return x;
}

const LIMB = { head: "head", body: "body", rightArm: "arm", leftArm: "arm", rightLeg: "leg", leftLeg: "leg" };
const TABLES = {
  energy: { arm: 7, body: 8, head: 9, leg: 10 },
  explosive: { arm: 11, body: 12, head: 13, leg: 14 },
  impact: { arm: 15, body: 16, head: 17, leg: 18 },
  rending: { arm: 19, body: 20, head: 21, leg: 22 },
};

/**
 * Таблица и строка критического эффекта (OW-COMBAT-CRITICAL п. 2).
 * Тип `null` — ударный; строка `min(total, 10)` («10+»). Своя таблица источника (`table`) заменяет выбор по типу и зоне.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: Таблицы 8-7…8-22 по типу урона и зоне, строка = накопленный крит. урон, «10+»
 * @see Only War — Книга правил/06 Арсенал/06 Оружие.md — типы урона Э / В / У / Р в профиле
 * @param {object} p
 * @param {'energy'|'explosive'|'impact'|'rending'|null} [p.damageType]
 * @param {'head'|'rightArm'|'leftArm'|'body'|'rightLeg'|'leftLeg'} [p.zone] обязательна без `table`
 * @param {number} p.total накопленный крит. урон после попадания (целое ≥ 1)
 * @param {string} [p.table] id своей таблицы источника (например, `table-3-23`)
 * @returns {{tableId: string, row: number}}
 * @throws {RangeError} нет зоны, неизвестный тип, `total < 1`
 */
export function critTable(p) {
  const { damageType = null, zone, total, table } = optionalObject(p, "critTable"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  int(total, "total", 1);
  const row = Math.min(total, 10);
  if (table !== undefined) {
    if (typeof table !== "string" || !table) throw new RangeError(`table должен быть id таблицы: ${table}`);
    return { tableId: table, row };
  }
  const type = damageType ?? "impact";
  if (typeof type !== "string" || !Object.hasOwn(TABLES, type)) throw new RangeError(`неизвестный тип урона: ${damageType}`);
  const limb = typeof zone === "string" && Object.hasOwn(LIMB, zone) ? LIMB[zone] : null;
  if (!limb) throw new RangeError(`зона попадания не задана или неизвестна: ${zone}`);
  return { tableId: `table-8-${TABLES[type][limb]}`, row };
}

/**
 * Конвейер записи одного попадания (OW-COMBAT-CRITICAL п. 0, шаги 2–5): разделение, крит. урон с талантами,
 * одна запись, выбор строки для новой суммы `crit`. Шаги 1а («Багряный медальон»: первый урон за
 * бой −1, вход `target.firstDamageGuard`, выход `firstDamageGuardUsed` — D-132, B-041) и 1б
 * (временные раны: `target.tempWounds` поглощают до `splitDamage`, выходы `absorbed`/`tempWoundsLeft` —
 * D-132, B-053), порядок 1 → 1а → 1б → 2. Выход `received` — `n` после шагов 1 и 1а, до 1б — порог
 * пост-уронных эффектов OW-COMBAT-QUALITY-ONHIT (D-133 «в»/«г», D-134 «в»); поглощённое временными
 * ранами — полученный урон (в `received` не вычитается). Недостигшее попадание (отменено укреплением,
 * остановлено укрытием) конвейер не вызывает — `received` нет, медаль не расходуется (D-135).
 * «Долг превыше рассудка» (`dutyBeyondReason`): записи нет, шаги 1а/1б не действуют,
 * строка — по `w.crit + critAdded` до попадания (D-088), события нет. Применение эффекта — вызывающая сторона.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/12 Раны.md — с. 249–250: обычные раны, затем критический урон
 * @see Only War — Дополнения/Братья по оружию/02 Псайкана Милитарум/Психосилы/Долг превыше рассудка (Duty Over Sanity).md — с. 51: урон не записывается
 * @param {object} p
 * @param {{max: number, damage: number, crit: number}} p.wounds состояние ран цели
 * @param {number} p.n урон к записи (ARMOUR п. 0 / RF; целое ≥ 0)
 * @param {object} p.attack `{ kind, streetFightingWeapon?, damageType?, zone, table? }`
 * @param {object} [p.attacker]
 * @param {object} [p.target] `firstDamageGuard` (bool, шаг 1а — «Багряный медальон», D-132) и
 *   `tempWounds` (целое ≥ 0, шаг 1б — запас полевого хирургеона, D-132); прочие поля — п. 1
 * @param {boolean} [p.dutyBeyondReason=false]
 * @returns {{wounds: object, normal: number, overflow: number, critAdded: number,
 *   effect: {tableId: string, row: number}|null, critDamageReceived: boolean, received: number,
 *   absorbed: number, tempWoundsLeft: number, firstDamageGuardUsed?: boolean}}
 *   `received` — `n` после шагов 1 и 1а, до шага 1б (порог пост-уронных эффектов QUALITY-ONHIT,
 *   D-134 «в»); `absorbed`/`tempWoundsLeft` — поглощение временными ранами (шаг 1б);
 *   `firstDamageGuardUsed: true` — только когда медальон сработал
 */
export function resolveHitDamage(p) {
  const { wounds, n, attack, dutyBeyondReason = false } = optionalObject(p, "resolveHitDamage"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const attacker = optionalObject(p?.attacker, "p.attacker"); // Q-263 (C-069)
  const target = optionalObject(p?.target, "p.target"); // Q-263 (C-069)
  requireObject(attack, "p.attack"); // Q-263 (C-069): null/массив — RangeError
  assertWounds(wounds);
  // шаг 1а — «Багряный медальон» (D-132, B-041): первый урон за бой −1 до минимума 0; при n = 0 не срабатывает.
  // Действует на любой урон ранам, записываемый конвейером: при «Долге превыше рассудка» записи нет — не срабатывает
  if (target.firstDamageGuard !== undefined && typeof target.firstDamageGuard !== "boolean") {
    throw new RangeError(`target.firstDamageGuard должен быть boolean: ${target.firstDamageGuard}`);
  }
  const tempWounds = int(target.tempWounds ?? 0, "target.tempWounds");
  let rest = int(n, "n");
  const out = {};
  if (!dutyBeyondReason && target.firstDamageGuard === true && rest > 0) {
    rest -= 1;
    out.firstDamageGuardUsed = true; // владелец снимает признак до конца боя
  }
  // выход received — порог пост-уронных эффектов («Шоковое», «Калечащее», «Токсичное»): после 1 и 1а, до 1б (D-134 «в»)
  const received = rest;
  // шаг 1б — временные раны (D-132, B-053): поглощают до splitDamage, крит. урон не снимают; поглощённое —
  // полученный урон (в received не вычитается, D-133 «г»)
  const absorbed = !dutyBeyondReason && tempWounds > 0 && rest > 0 ? Math.min(tempWounds, rest) : 0;
  rest -= absorbed;
  const { normal, overflow } = splitDamage(wounds, rest);
  const critAdded = critIncrement({ overflow, attack, attacker, target });
  const after = dutyBeyondReason ? wounds : commitDamage(wounds, normal, critAdded);
  const effect = critAdded > 0
    ? critTable({ damageType: attack.damageType ?? null, zone: attack.zone, total: wounds.crit + critAdded, table: attack.table })
    : null;
  return {
    wounds: after,
    normal,
    overflow,
    critAdded,
    effect,
    critDamageReceived: !dutyBeyondReason && critAdded > 0,
    received,
    absorbed,
    tempWoundsLeft: tempWounds - absorbed,
    ...out,
  };
}
