/**
 * Итоговая бронебойность одного попадания (OW-COMBAT-PENETRATION): база профиля, «Лэнс», удвоения, бонусы,
 * раздельные значения против укрытия и против брони зоны. Вычитание — OW-COMBAT-ARMOUR.
 */

import { optionalObject, requireObject } from "./validate.mjs";

const isInt = (v, min = -Infinity) => Number.isInteger(v) && v >= min;
const int = (v, name, min = -Infinity) => {
  if (!isInt(v, min)) throw new RangeError(`${name} должен быть целым${min > -Infinity ? ` ≥ ${min}` : ""}: ${v}`);
  return v;
};
const bool = (v, name) => {
  if (typeof v !== "boolean") throw new RangeError(`${name} должен быть boolean: ${v}`);
  return v;
};
const intList = (v, name, min) => {
  if (v === undefined) return [];
  if (!Array.isArray(v)) throw new RangeError(`${name} должен быть массивом`); // Q-263 (C-069): null/запись — RangeError
  v.forEach((x, i) => int(x, `${name}[${i}]`, min));
  return v;
};

/**
 * Итоговая ББ попадания (алгоритм пп. 1–7; маршрут `coverOnly` — товарищ под «В укрытие!», без зоны и брони).
 * @rule OW-COMBAT-PENETRATION
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 245: бронебойность снижает ОБ, не ниже 0
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Лэнс (Lance).md — ББ растёт на своё значение за каждую ступень
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Мельта (Melta).md — ББ вдвое на короткой дистанции
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Бритвенной остроты (Razor Sharp).md — ББ вдвое при 3+ ступенях
 * @param {object} p
 * @param {{table: number, floors?: number[], adds?: number[]}} p.profile
 * @param {{lance?: boolean, melta?: boolean, razorSharp?: boolean}} [p.traits]
 * @param {number|null} p.dos ступени успеха теста на попадание или `null` (теста нет)
 * @param {boolean} [p.shortRange=false]
 * @param {number[]} [p.bonuses] ситуативные бонусы, применимые к этому попаданию (D-045, D-050)
 * @param {{perHit: number, max: number}|null} [p.escalation]
 * @param {number} [p.hitIndex] номер нанесённого попадания (обязателен при `escalation`)
 * @param {'normal'|'coverOnly'} [p.route='normal']
 * @param {{halvePen: boolean, zoneViscous: boolean}} [p.target] только при `normal`
 * @returns {{base: number, profile: number, afterLance: number, factorCover: number, factorArmour: number|null,
 *   bonus: number, cover: number, armour: number|null, armourNoViscous: number|null}}
 * @throws {RangeError} ошибки данных карточки
 */
export function hitPenetration(p = {}) {
  const { profile, dos, shortRange = false, escalation = null, hitIndex, route = "normal", target } = optionalObject(p, "hitPenetration"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const traits = optionalObject(p.traits, "p.traits"); // Q-263 (C-069): null/массив — RangeError, отсутствие — {}
  const bonuses = p.bonuses === undefined ? [] : p.bonuses; // null/запись — RangeError внутри intList
  requireObject(profile, "profile"); // Q-263 (C-069): декорированный массив — RangeError
  const table = int(profile.table, "profile.table", 0);
  const floors = intList(profile.floors, "profile.floors", 0); // Q-263 (C-069): null — RangeError
  const adds = intList(profile.adds, "profile.adds"); // Q-263 (C-069): null — RangeError
  const lance = bool(traits.lance ?? false, "traits.lance");
  const melta = bool(traits.melta ?? false, "traits.melta");
  const razorSharp = bool(traits.razorSharp ?? false, "traits.razorSharp");
  if (dos !== null) int(dos, "dos", 1);
  bool(shortRange, "shortRange");
  intList(bonuses, "bonuses", 0);
  if (escalation !== null) {
    if (typeof escalation !== "object" || Array.isArray(escalation)) throw new RangeError("escalation: null или { perHit, max }"); // Q-263 (C-069): массив — RangeError
    int(escalation.perHit, "escalation.perHit", 0);
    int(escalation.max, "escalation.max", 0);
    if (hitIndex === undefined) throw new RangeError("hitIndex обязателен при escalation");
  }
  if (hitIndex !== undefined) int(hitIndex, "hitIndex", 1);
  if (route !== "normal" && route !== "coverOnly") throw new RangeError(`route: ${route}`);
  if (route === "coverOnly" && target !== undefined) throw new RangeError("coverOnly: у товарища нет зоны и брони — target недопустим");
  let halvePen = false, zoneViscous = false;
  if (route === "normal") {
    if (!target || typeof target !== "object" || Array.isArray(target)) throw new RangeError("target обязателен при route normal"); // Q-263 (C-069): декорированный массив — RangeError
    halvePen = bool(target.halvePen, "target.halvePen");
    zoneViscous = bool(target.zoneViscous, "target.zoneViscous");
  }

  const base = Math.max(table, ...floors);
  const P = Math.max(0, base + adds.reduce((a, b) => a + b, 0));
  const L = lance && dos !== null ? P * (1 + dos) : P;
  const mMelta = melta && shortRange ? 2 : 1;
  const razor = razorSharp && dos !== null && dos >= 3;
  const fCover = mMelta * (razor ? 2 : 1);
  const B = bonuses.reduce((a, b) => a + b, 0)
    + (escalation ? Math.min((hitIndex - 1) * escalation.perHit, escalation.max) : 0);
  const cover = L * fCover + B;
  if (route === "coverOnly") {
    return { base, profile: P, afterLance: L, factorCover: fCover, factorArmour: null, bonus: B, cover, armour: null, armourNoViscous: null };
  }
  const fArmour = mMelta * (razor && !zoneViscous ? 2 : 1);
  const halve = (x) => (halvePen ? Math.ceil(x / 2) : x);
  return {
    base, profile: P, afterLance: L, factorCover: fCover, factorArmour: fArmour, bonus: B, cover,
    armour: halve(L * fArmour + B), armourNoViscous: halve(L * fCover + B),
  };
}

/**
 * «Мастер мельта-оружия»: `2 × floor((dos − 1) / 2)` (D-046).
 * @rule OW-COMBAT-PENETRATION
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/Таланты/Мастер мельта-оружия (Melta Weapon Mastery).md — +2 ББ за каждые две ступени сверх первой
 * @param {number} dos целое ≥ 1
 * @returns {number}
 */
export function meltaMasteryBonus(dos) {
  int(dos, "dos", 1);
  return 2 * Math.floor((dos - 1) / 2);
}

/**
 * «Громовой удар»: `ceil(sb / 2)` (D-045).
 * @rule OW-COMBAT-PENETRATION
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Громовой удар (Hammer Blow).md — +половина бонуса Силы к ББ
 * @param {number} sb бонус Силы (с учётом сверхъестественной Силы)
 * @returns {number}
 */
export function hammerBlowBonus(sb) {
  int(sb, "sb", 0);
  return Math.ceil(sb / 2);
}
