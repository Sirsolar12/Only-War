/**
 * Праведный гнев (OW-COMBAT-RIGHTEOUS-FURY): триггер по граням костей урона, порог, бросок по таблице критов
 * или 1 урон при непробитии, опции Мастера. Строку таблицы и эффект выбирают CRITICAL / crit-rows.
 */

import { optionalObject, optionalBool } from "./validate.mjs";

const int = (v, name, min = -Infinity, max = Infinity) => {
  if (!Number.isInteger(v) || v < min || v > max) throw new RangeError(`${name} должен быть целым в [${min}, ${max}]: ${v}`);
  return v;
};
const ORIGINS = new Set(["rolled", "setBySource"]);
const SCOPES = new Set(["all", "pcAndNamed"]);

/**
 * Действующий порог гнева (D-034): минимум порогов источников, по умолчанию 10; без нижней границы; > 10 — ошибка.
 * @rule OW-COMBAT-RIGHTEOUS-FURY
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: праведный гнев при «10» на кости урона
 * @see Only War — Книга правил/06 Арсенал/16 Гранаты, ракеты и мины.md — крак против техники: гнев на 9–10
 * @param {number[]} [thresholds] пороги источников
 * @returns {number}
 */
export function furyThreshold(thresholds = []) {
  if (!Array.isArray(thresholds)) throw new RangeError("thresholds должен быть массивом");
  thresholds.forEach((t, i) => int(t, `thresholds[${i}]`, -Infinity, 10));
  return Math.min(10, ...thresholds);
}

/**
 * Сработал ли гнев у попадания (D-031, D-032): успешное попадание и грань с `furyEligible` ≥ порога.
 * Грань к5 — грань её к10 (D-014, D-036); замена ступенями — не грань; `setBySource` («Смерть служит праведникам») — грань.
 * @rule OW-COMBAT-RIGHTEOUS-FURY
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: после успешного попадания, «10» на любой кости урона
 * @see Only War — Книга правил/01 Игровой процесс/01 Игровые кости.md — к5: к10 пополам, «10» видна
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — безоружный урон: гнев по «10» на к10
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Точное (Accurate).md — дополнительные кости гнев не вызывают
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Примитивное (Х) (Primitive (X)).md — гнев по обычным правилам
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/Таланты/Смерть служит праведникам (Death Serves the Righteous).md — «1» считается «10»
 * @param {{success: boolean, faces: Array<{face: number, origin?: 'rolled'|'setBySource', furyEligible: boolean}>, threshold?: number}} p
 * @returns {boolean}
 * @throws {RangeError} грань вне 1–10, нет `furyEligible`, порог > 10
 */
export function furyTriggered(p) {
  const { success, faces, threshold = 10 } = optionalObject(p, "furyTriggered"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (typeof success !== "boolean") throw new RangeError(`success должен быть boolean: ${success}`);
  int(threshold, "threshold", -Infinity, 10);
  if (!Array.isArray(faces)) throw new RangeError("faces должен быть массивом");
  faces.forEach((f, i) => {
    int(f?.face, `faces[${i}].face`, 1, 10);
    if (typeof f.furyEligible !== "boolean") throw new RangeError(`faces[${i}].furyEligible обязателен (bool)`);
    if (f.origin !== undefined && !ORIGINS.has(f.origin)) throw new RangeError(`faces[${i}].origin: ${f.origin}`);
  });
  return success && faces.some((f) => f.furyEligible && f.face >= threshold);
}

/**
 * Может ли атакующий вызвать гнев при опции `righteousFuryScope` (D-035): `all` — любой; `pcAndNamed` — ИП,
 * именной NPC или NPC с «Печатью Судьбы». Цель не важна.
 * @rule OW-COMBAT-RIGHTEOUS-FURY
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: по желанию Мастера гнев только у игроков и важных NPC
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Печать Судьбы (Х) (Touched by Fates (X)).md — может вызывать гнев
 * @param {'all'|'pcAndNamed'} scope
 * @param {{isPC?: boolean, named?: boolean, touchedByFates?: number}} [attacker]
 * @returns {boolean}
 */
export function furyAllowedFor(scope, attacker) {
  if (!SCOPES.has(scope)) throw new RangeError(`righteousFuryScope: ${scope}`);
  if (scope === "all") return true;
  const a = optionalObject(attacker, "attacker"); // Q-263 (C-069): null/массив — RangeError, отсутствие — {}
  const isPC = optionalBool(a.isPC, "attacker.isPC"); // Q-263 (C-069): не boolean — RangeError
  const named = optionalBool(a.named, "attacker.named");
  if (a.touchedByFates !== undefined) int(a.touchedByFates, "attacker.touchedByFates", 0); // Q-263 (C-069): null/не число — RangeError
  return isPC || named || a.touchedByFates > 0;
}

/**
 * Итог броска гнева (D-037): `max(critRolls) + critRollBonus`; ≤ 0 → `null` (эффекта нет). Таланты крит. урона не влияют.
 * @rule OW-COMBAT-RIGHTEOUS-FURY
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: 1к5 по таблице критических эффектов
 * @param {{critRolls?: number[], critRollBonus?: number}} p `critRolls` — 1 или 2 результата 1к5 одного срабатывания
 * @returns {number|null}
 */
export function furyCritRoll(p) {
  const { critRolls, critRollBonus = 0 } = optionalObject(p, "furyCritRoll"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(critRolls) || critRolls.length < 1 || critRolls.length > 2) throw new RangeError("critRolls: 1 или 2 броска 1к5");
  critRolls.forEach((r, i) => int(r, `critRolls[${i}]`, 1, 5));
  int(critRollBonus, "critRollBonus");
  const v = Math.max(...critRolls) + critRollBonus;
  return v > 0 ? v : null;
}

/**
 * Разрешение гнева одного попадания после брони и БВ: что записать в раны и есть ли эффект.
 * `dealt > 0` — записать `dealt` (WOUNDS / CRITICAL п. 0), эффект гнева — отдельно, крит. урона не добавляет;
 * `dealt ≤ 0` и гнев — 1 урон без ОБ и БВ, без таблицы; «простой NPC умирает» (D-034) — только при `dealt > 0`.
 * @rule OW-COMBAT-RIGHTEOUS-FURY
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: гнев без пробития — 1 урон; эффект гнева не добавляет крит. урона
 * @param {object} p
 * @param {boolean} p.success
 * @param {object[]} p.faces
 * @param {number} [p.threshold=10]
 * @param {number} p.dealt `dealtTotal` из ARMOUR (целое ≥ 0)
 * @param {'all'|'pcAndNamed'} [p.scope='all']
 * @param {object} [p.attacker]
 * @param {{isMinion?: boolean}} [p.target]
 * @param {boolean} [p.minionDeath=false] настройка `righteousFuryMinionDeath`
 * @param {number[]} [p.critRolls] нужны, только если выпадает бросок по таблице
 * @param {number} [p.critRollBonus=0]
 * @returns {{fury: boolean, write: number, ignoreArmourAndTB: boolean, critRoll: number|null, minionDies: boolean}}
 */
export function resolveFury(p) {
  const { success, faces, threshold = 10, dealt, scope = "all", minionDeath = false, critRolls, critRollBonus = 0 } = optionalObject(p, "resolveFury"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const attacker = optionalObject(p?.attacker, "p.attacker"); // Q-263 (C-069): null/массив — RangeError, отсутствие — {}
  const target = optionalObject(p?.target, "p.target"); // Q-263 (C-069)
  int(dealt, "dealt", 0);
  if (typeof minionDeath !== "boolean") throw new RangeError(`minionDeath должен быть boolean: ${minionDeath}`);
  const fury = furyTriggered({ success, faces, threshold }) && furyAllowedFor(scope, attacker);
  if (!fury) return { fury: false, write: dealt, ignoreArmourAndTB: false, critRoll: null, minionDies: false };
  if (dealt <= 0) return { fury: true, write: 1, ignoreArmourAndTB: true, critRoll: null, minionDies: false };
  if (minionDeath && optionalBool(target.isMinion, "target.isMinion")) return { fury: true, write: dealt, ignoreArmourAndTB: false, critRoll: null, minionDies: true }; // Q-263 (C-069): не boolean — RangeError
  return { fury: true, write: dealt, ignoreArmourAndTB: false, critRoll: furyCritRoll({ critRolls, critRollBonus }), minionDies: false };
}
