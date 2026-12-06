/**
 * Зона первого попадания (OW-COMBAT-HIT-LOCATION): перестановка цифр броска атаки и Таблица 8-3.
 * Следующие попадания очереди — OW-COMBAT-BURST-HITS; дубль с товарищем — OW-COMBAT-DOUBLES-COMRADE.
 */

import table83 from "./tables/table-8-3.mjs";

const ZONE_BY_NAME = new Map([
  ["Голова", "head"], ["Правая рука", "rightArm"], ["Левая рука", "leftArm"],
  ["Торс", "body"], ["Правая нога", "rightLeg"], ["Левая нога", "leftLeg"],
]);

/** Полосы Таблицы 8-3 из сгенерированных данных книги: «00» = 100. */
const BANDS = table83.rows.map(([range, name]) => {
  const [lo, hi] = range.split("-").map((x) => (x === "00" ? 100 : Number(x)));
  const zone = ZONE_BY_NAME.get(name);
  if (!zone || !Number.isInteger(lo) || !Number.isInteger(hi)) throw new Error(`Таблица 8-3: строка ${range} ${name}`);
  return { lo, hi, zone };
});

const ZONES = new Set(BANDS.map((b) => b.zone));

const d100 = (v, name) => {
  if (!Number.isInteger(v) || v < 1 || v > 100) throw new RangeError(`${name} должен быть целым 1–100: ${v}`);
  return v;
};

/**
 * Перестановка цифр броска (п. «Перестановка»): единицы·10 + десятки; 100 («00») → 100, 01 → 10.
 * @rule OW-COMBAT-HIT-LOCATION
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 242–244: «поменять местами» цифры броска атаки
 * @param {number} roll к100 броска атаки (1–100)
 * @returns {number} 1–100
 * @throws {RangeError} бросок вне 1–100
 */
export function reverseRoll(roll) {
  d100(roll, "roll");
  if (roll === 100) return 100;
  return (roll % 10) * 10 + Math.floor(roll / 10);
}

/**
 * Зона по числу, готовому к сверке с Таблицей 8-3 (без перестановки). Так же — «случайная зона» / «зона броском 1к100».
 * @rule OW-COMBAT-HIT-LOCATION
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 242–244: Таблица 8-3 «Зоны попадания»
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — «случайная зона попадания»
 * @param {number} n 1–100
 * @returns {'head'|'rightArm'|'leftArm'|'body'|'rightLeg'|'leftLeg'}
 * @throws {RangeError} число вне 1–100
 */
export function zoneForNumber(n) {
  d100(n, "locationNumber");
  return BANDS.find((b) => n >= b.lo && n <= b.hi).zone;
}

/**
 * Зона первого попадания атаки. Ровно один источник: `roll` (с перестановкой), `locationNumber` (уже переставленное
 * и изменённое источником — например, талантом «Чем больше шкаф…»; без перестановки) или `spray: true` («Распыляющее»:
 * всегда `body`, D-038). Объявленный выстрел/удар (`calledZone`) — выбранная зона без перестановки; `roll` при нём
 * допускается (бросок атаки), но зону не задаёт.
 * @rule OW-COMBAT-HIT-LOCATION
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 242–244: перестановка, Таблица 8-3, первое попадание
 * @see Only War — Книга правил/08 Бой/Действия/Объявленный выстрелудар (Called Shot).md — зона по выбору атакующего
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Распыляющее (Spray).md — попадание всегда в торс
 * @param {object} p
 * @param {number} [p.roll] к100 броска атаки
 * @param {number} [p.locationNumber] готовое число 1–100
 * @param {boolean} [p.spray=false]
 * @param {string} [p.calledZone] зона объявленного выстрела/удара (атака уже успешна)
 * @returns {'head'|'rightArm'|'leftArm'|'body'|'rightLeg'|'leftLeg'}
 * @throws {RangeError} несовместимые или отсутствующие входы, значения вне диапазона, неизвестная зона
 */
export function hitLocation({ roll, locationNumber, spray = false, calledZone } = {}) {
  if (typeof spray !== "boolean") throw new RangeError(`spray должен быть boolean: ${spray}`);
  const hasRoll = roll !== undefined, hasNumber = locationNumber !== undefined, hasCalled = calledZone !== undefined;
  if (spray) {
    if (hasNumber || hasCalled) throw new RangeError("«Распыляющее»: зона всегда торс — locationNumber / calledZone недопустимы (D-038)");
    return "body";
  }
  if (hasRoll) d100(roll, "roll");
  if (hasCalled) {
    if (hasNumber) throw new RangeError("объявленный выстрел: locationNumber недопустим");
    if (typeof calledZone !== "string" || !ZONES.has(calledZone)) throw new RangeError(`неизвестная зона: ${calledZone}`);
    return calledZone;
  }
  if (hasRoll === hasNumber) throw new RangeError("нужен ровно один вход: roll или locationNumber");
  return zoneForNumber(hasNumber ? locationNumber : reverseRoll(roll));
}
