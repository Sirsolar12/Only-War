/**
 * Очереди (OW-COMBAT-BURST-HITS): модификатор режима, осечка, число попаданий («Штурмовое», «Тщательный уход»),
 * зоны последующих попаданий по Таблице 8-2, проверка переноса попаданий на соседние цели.
 * Расход боеприпасов, «Распыляющее», «Навесное» и сам эффект осечки — карточки особенностей / JAMS.
 */
import table82 from "./tables/table-8-2.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";

const MODES = { semi: 0, full: -10 };
const ROW_KIND = { "Голова": "head", "Рука": "arm", "Торс": "body", "Нога": "leg" };
const ZONE_KIND = { head: "head", rightArm: "arm", leftArm: "arm", body: "body", rightLeg: "leg", leftLeg: "leg" };
const ROWS = Object.fromEntries(table82.rows.map((r) => [ROW_KIND[r[0]], r.map((c) => {
  if (!ROW_KIND[c]) throw new RangeError(`Таблица 8-2: неизвестная зона «${c}»`);
  return ROW_KIND[c];
})]));

const int = (v, name, min = -Infinity) => {
  if (!Number.isInteger(v) || v < min) throw new RangeError(`${name} должен быть целым ≥ ${min}: ${v}`);
  return v;
};
const mode = (m) => {
  if (!Object.hasOwn(MODES, m)) throw new RangeError(`режим очереди: ${m} (semi | full)`);
  return m;
};

/**
 * Модификатор теста режима: короткая +0, длинная −10.
 * @rule OW-COMBAT-BURST-HITS
 * @see Only War — Книга правил/08 Бой/Действия/Короткая очередь (Semi-Auto Burst).md — с. 237: +0
 * @see Only War — Книга правил/08 Бой/Действия/Длинная очередь (Full Auto Burst).md — с. 237: −10
 * @param {'semi'|'full'} m
 * @returns {number}
 */
export function burstModifier(m) {
  return MODES[mode(m)];
}

/**
 * Осечка очереди: 94+; «Ненадёжное» — 91+; «Надёжное» — только немодифицированное 100 (D-034). Оба сразу — ошибка.
 * @rule OW-COMBAT-BURST-HITS
 * @see Only War — Книга правил/08 Бой/Действия/Короткая очередь (Semi-Auto Burst).md — осечка при 94–00
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Ненадёжное (Unreliable).md — осечка с 91, и при очередях
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Надёжное (Reliable).md — осечка только на 100
 * @param {number} roll немодифицированный к100 (1–100)
 * @param {{reliable?: boolean, unreliable?: boolean}} [q]
 * @returns {boolean}
 */
export function burstJammed(roll, { reliable = false, unreliable = false } = {}) {
  if (!Number.isInteger(roll) || roll < 1 || roll > 100) throw new RangeError(`к100 вне 1–100: ${roll}`);
  if (reliable && unreliable) throw new RangeError("«Надёжное» и «Ненадёжное» одновременно");
  if (reliable) return roll === 100;
  return roll >= (unreliable ? 91 : 94);
}

/**
 * Число попаданий очереди. Осечка — автоматический промах (0, D-014) и имеет приоритет над исходом теста.
 * Исход теста — общий разрешитель `resolveRolledTest` (01 — успех с 1 СУ, 100 — провал при любой цели, D-014).
 * Короткая: `1 + floor((dos − 1) / 2)`; длинная: `dos`; «Штурмовое» — ×2; всё — не больше RoF режима.
 * `extraHitDos` — ступени только для подсчёта.
 * @rule OW-COMBAT-BURST-HITS
 * @see Only War — Книга правил/08 Бой/Действия/Короткая очередь (Semi-Auto Burst).md — с. 237: доп. попадание за каждые две доп. ступени
 * @see Only War — Книга правил/08 Бой/Действия/Длинная очередь (Full Auto Burst).md — с. 237: доп. попадание за каждую доп. ступень
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Штурмовое (Storm).md — вдвое больше попаданий, не больше режима
 * @param {object} p
 * @param {'semi'|'full'} p.mode
 * @param {number} p.rof режим огня (≥ 1; 0 / прочерк — режим недоступен)
 * @param {number} p.roll немодифицированный к100
 * @param {number} p.target цель теста со всеми модификаторами
 * @param {number} [p.dosBonus=0] ступени источников «при очереди» (входят в `dos`)
 * @param {number} [p.extraHitDos=0] ступени только для числа попаданий («Тщательный уход»)
 * @param {boolean} [p.storm=false]
 * @param {boolean} [p.reliable=false]
 * @param {boolean} [p.unreliable=false]
 * @returns {{success: boolean, dos: number, jammed: boolean, hits: number, rof: number, storm: boolean}}
 */
export function burstHits({ mode: m, rof, roll, target, dosBonus = 0, extraHitDos = 0, storm = false, reliable = false, unreliable = false }) {
  mode(m);
  if (!Number.isInteger(rof) || rof < 1) throw new RangeError(`RoF режима ${m}: ${rof} — режим недоступен`);
  int(dosBonus, "dosBonus", 0);
  int(extraHitDos, "extraHitDos", 0);
  if (!Number.isFinite(target)) throw new RangeError(`цель: ${target}`);
  const jammed = burstJammed(roll, { reliable, unreliable });
  const deg = resolveRolledTest(roll, target);
  const success = deg.success && !jammed;
  const dos = success ? deg.dos + dosBonus : 0;
  if (!success) return { success: false, dos: 0, jammed, hits: 0, rof, storm };
  const d = dos + extraHitDos;
  const base = m === "semi" ? 1 + Math.floor((d - 1) / 2) : d;
  return { success, dos, jammed, hits: Math.min(rof, storm ? 2 * base : base), rof, storm };
}

/**
 * Зоны попаданий очереди в изначальную цель: первое — зона `OW-COMBAT-HIT-LOCATION`, n-е — колонка `(n − 1) mod 6`
 * строки Таблицы 8-2 по типу первой зоны (D-016). «Рука» / «Нога» после первого — сторона 50/50: `sideOverride[n]`
 * (решение ГМ, n с 1) или `rng()` ∈ [0, 1): < 0.5 — левая, иначе правая. `rng()` — конечное число, иначе
 * `RangeError`; `first` — только собственный ключ таблицы зон, иначе `RangeError`.
 * @rule OW-COMBAT-BURST-HITS
 * @see Only War — Книга правил/08 Бой/Действия/Длинная очередь (Full Auto Burst).md — Таблица 8-2 «Множественные попадания»
 * @param {object} p
 * @param {number} p.hits число попаданий в изначальную цель (≥ 0)
 * @param {'head'|'rightArm'|'leftArm'|'body'|'rightLeg'|'leftLeg'} p.first
 * @param {() => number} [p.rng]
 * @param {Record<number, 'left'|'right'>} [p.sideOverride]
 * @returns {string[]}
 */
export function burstZones({ hits, first, rng, sideOverride = {} }) {
  int(hits, "hits", 0);
  if (!Object.hasOwn(ZONE_KIND, first)) throw new RangeError(`зона первого попадания: ${first}`);
  const kind = ZONE_KIND[first];
  const out = [];
  for (let n = 1; n <= hits; n++) {
    if (n === 1) { out.push(first); continue; }
    const k = ROWS[kind][(n - 1) % 6];
    if (k === "head" || k === "body") { out.push(k); continue; }
    let side = sideOverride[n];
    if (side === undefined) {
      if (typeof rng !== "function") throw new RangeError(`попадание ${n}: нужна сторона (rng или sideOverride)`);
      const v = rng();
      if (!Number.isFinite(v) || v < 0 || v >= 1) throw new RangeError(`rng вне [0, 1): ${v}`);
      side = v < 0.5 ? "left" : "right";
    }
    if (side !== "left" && side !== "right") throw new RangeError(`sideOverride[${n}]: ${side}`);
    out.push(`${side}${k === "arm" ? "Arm" : "Leg"}`);
  }
  return out;
}

/**
 * Проверка назначений попаданий очереди: первое — в изначальную цель; каждое следующее — в неё или в цель
 * в пределах `spreadRadius` (2 м; «Свинцовый дождь» — 5 м, условие проверяет его карточка), поразить которую не сложнее.
 * @rule OW-COMBAT-BURST-HITS
 * @see Only War — Книга правил/08 Бой/Действия/Длинная очередь (Full Auto Burst).md — доп. попадания на цели в 2 м, если не сложнее
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Свинцовый дождь (Storm of Iron).md — 5 м
 * @param {Array<{primary?: boolean, distance?: number, harder?: boolean}>} assignments по попаданию; `distance` — от изначальной цели, м
 * @param {{spreadRadius?: number}} [o]
 * @returns {true}
 * @throws {RangeError} первое не в изначальную; цель дальше радиуса или сложнее
 */
export function validateSpread(assignments, { spreadRadius = 2 } = {}) {
  if (!Array.isArray(assignments)) throw new RangeError("назначения — массив");
  if (typeof spreadRadius !== "number" || !(spreadRadius >= 0)) throw new RangeError(`spreadRadius: ${spreadRadius}`);
  assignments.forEach((a, i) => {
    if (a.primary) return;
    if (i === 0) throw new RangeError("первое попадание — в изначальную цель");
    if (typeof a.distance !== "number" || !(a.distance >= 0)) throw new RangeError(`попадание ${i + 1}: distance ${a.distance}`);
    if (a.distance > spreadRadius) throw new RangeError(`попадание ${i + 1}: ${a.distance} м > ${spreadRadius} м`);
    if (a.harder) throw new RangeError(`попадание ${i + 1}: цель сложнее изначальной`);
  });
  return true;
}
