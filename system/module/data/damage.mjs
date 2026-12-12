/**
 * Бросок урона одного попадания и его применение против брони, бронебойности и БВ (OW-COMBAT-DAMAGE).
 * Сложная броня (покрытие, укрытие, коррозия, варп) — OW-COMBAT-ARMOUR; запись в раны — OW-CHAR-WOUNDS / CRITICAL п. 0.
 */

import { optionalObject, requireObject } from "./validate.mjs";

const int = (v, name, min = -Infinity) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым${min > -Infinity ? ` ≥ ${min}` : ""}: ${v}`);
  return v;
};
const optRating = (v, name) => (v === undefined || v === null ? null : int(v, name, 1));
const POOLS = new Set(["weapon", "orderBonus"]);

/**
 * Значение кости, заменённой ступенями успеха (шаг 1): `dos`; для кости приказа (`orderBonus`, D-112 «а») — только `dos`;
 * иначе «Примитивное» — `min`, затем «Проверенное» — `max` (D-097 «в»). Отсутствующий рейтинг — пропуск шага.
 * @rule OW-COMBAT-DAMAGE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 244–245: заменить значение одной кости числом ступеней успеха
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Примитивное (Х) (Primitive (X)).md — кость не выше X
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Проверенное (Х) (Proven (X)).md — кость не ниже X
 * @param {{dos: number, pool?: 'weapon'|'orderBonus', primitive?: number|null, proven?: number|null}} p
 * @returns {number}
 */
export function replacedDieValue(p) {
  const { dos, pool = "weapon", primitive = null, proven = null } = optionalObject(p, "replacedDieValue"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  int(dos, "dos", 0);
  if (!POOLS.has(pool)) throw new RangeError(`пул кости: ${pool}`);
  const prim = optRating(primitive, "primitive"), prov = optRating(proven, "proven");
  if (pool === "orderBonus") return dos;
  let v = dos;
  if (prim !== null) v = Math.min(v, prim);
  if (prov !== null) v = Math.max(v, prov);
  return v;
}

/**
 * Сырой урон попадания (шаги 1–2): `Σ dice + flat (+ sb при addSb)`, с необязательной заменой одной кости.
 * Грани для праведного гнева — исходные `dice` (D-031).
 * @rule OW-COMBAT-DAMAGE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 244–245: бросок урона, бонус Силы в ближнем бою и для метательного (кроме гранат)
 * @param {object} p
 * @param {number[]} p.dice значения костей (целые ≥ 1)
 * @param {number} [p.flat=0]
 * @param {boolean} [p.addSb=false] по классу оружия (D-035) или переопределению источника
 * @param {number} [p.sb=0] бонус Силы атакующего
 * @param {number} [p.dos=0] ступени успеха атаки
 * @param {number|null} [p.replaceIndex=null]
 * @param {Array<'weapon'|'orderBonus'>} [p.dicePools]
 * @param {number|null} [p.primitive]
 * @param {number|null} [p.proven]
 * @returns {{raw: number, values: number[], faces: number[], replaced: boolean}}
 * @throws {RangeError} ошибки данных (кость < 1, индекс вне `dice`, длина пулов, отрицательные `sb`/`dos`)
 */
export function rawDamage(p) {
  const { dice, flat = 0, addSb = false, sb = 0, dos = 0, replaceIndex = null, dicePools, primitive = null, proven = null } = optionalObject(p, "rawDamage"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!Array.isArray(dice)) throw new RangeError("dice должен быть массивом"); // Q-263 (C-069): dice обязателен
  dice.forEach((d, i) => int(d, `dice[${i}]`, 1));
  int(flat, "flat");
  if (typeof addSb !== "boolean") throw new RangeError(`addSb должен быть boolean: ${addSb}`);
  int(sb, "sb", 0);
  int(dos, "dos", 0);
  const pools = dicePools === undefined ? dice.map(() => "weapon") : dicePools; // Q-263 (C-069): null — RangeError (не «пул по умолчанию»)
  if (!Array.isArray(pools) || pools.length !== dice.length) throw new RangeError("dicePools: длина должна совпадать с dice");
  pools.forEach((p) => { if (!POOLS.has(p)) throw new RangeError(`пул кости: ${p}`); });
  const values = [...dice];
  if (replaceIndex !== null && replaceIndex !== undefined) {
    if (!Number.isInteger(replaceIndex) || replaceIndex < 0 || replaceIndex >= dice.length) throw new RangeError(`replaceIndex вне dice: ${replaceIndex}`);
    values[replaceIndex] = replacedDieValue({ dos, pool: pools[replaceIndex], primitive, proven });
  } else {
    optRating(primitive, "primitive"); optRating(proven, "proven");
  }
  const raw = values.reduce((a, b) => a + b, 0) + flat + (addSb ? sb : 0);
  return { raw, values, faces: [...dice], replaced: replaceIndex !== null && replaceIndex !== undefined };
}

/**
 * Урон после брони и БВ (шаги 3–4): `effectiveArmour = max(0, armour − pen)`, `dealt = max(0, raw − tb − effectiveArmour)`.
 * @rule OW-COMBAT-DAMAGE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: вычесть ОБ зоны и бонус Выносливости; бронебойность снижает ОБ до 0
 * @param {{raw: number, pen?: number, armour?: number, tb?: number}} p
 * @returns {{effectiveArmour: number, dealt: number}}
 */
export function dealtDamage(p) {
  const { raw, pen = 0, armour = 0, tb = 0 } = optionalObject(p, "dealtDamage"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  int(raw, "raw");
  int(pen, "pen", 0); int(armour, "armour", 0); int(tb, "tb", 0);
  const effectiveArmour = Math.max(0, armour - pen);
  return { effectiveArmour, dealt: Math.max(0, raw - tb - effectiveArmour) };
}

/**
 * Урон всех попаданий одной атаки (D-032): у каждого попадания свои кости, броня и БВ; замена кости ступенями —
 * не более чем у одного попадания атаки.
 * @rule OW-COMBAT-DAMAGE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 244–245: урон каждого попадания
 * @param {object[]} hits входы `rawDamage` + `{ pen, armour, tb }`
 * @returns {Array<{raw: number, values: number[], faces: number[], replaced: boolean, effectiveArmour: number, dealt: number}>}
 * @throws {RangeError} вторая замена кости в той же атаке
 */
export function attackDamage(hits) {
  if (!Array.isArray(hits)) throw new RangeError("hits должен быть массивом");
  hits.forEach((h, i) => requireObject(h, `hits[${i}]`)); // Q-263 (C-069): элементы — записи (null/массив — RangeError)
  const replacing = hits.filter((h) => h.replaceIndex !== null && h.replaceIndex !== undefined).length;
  if (replacing > 1) throw new RangeError("замена кости ступенями — не более одного попадания на атаку (D-032)");
  return hits.map((h) => {
    const r = rawDamage(h);
    return { ...r, ...dealtDamage({ raw: r.raw, pen: h.pen, armour: h.armour, tb: h.tb }) };
  });
}
