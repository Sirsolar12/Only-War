/**
 * Особенности оружия, меняющие бросок урона (OW-COMBAT-QUALITY-DAMAGE): «Разрывное» (+ «Знаток цепного
 * оружия»), «Проверенное (X)», «Примитивное (X)», «Разящее (X)», «Точное», кость приказа священника
 * (D-112 «а»), замена единицы талантом «Смерть служит праведникам» (D-099, D-102), сведение нескольких
 * источников одной особенности (D-093 «в») и вычисляемые рейтинги (D-097 «б»).
 * Выход попадания — вход `OW-COMBAT-DAMAGE` (`dice[]` + `dicePools[]`, `primitive`/`proven`, кости «Точного»
 * — отдельно, их сумма вызывающая сторона прибавляет к `flat`) и `OW-COMBAT-RIGHTEOUS-FURY` (`faces[]`);
 * «Разящее» даёт действующий БВ попадания (`tb`) для DAMAGE шаг 4 и `OW-COMBAT-CRITICAL` п. 1 («Каменная
 * стена»). Замена кости ступенями — шаг 1 `OW-COMBAT-DAMAGE` (`replacedDieValue`); выбор кости для замены —
 * `replacementTarget` (кости «Точного» не заменяются, D-093 «б»). Замена источником до отбрасывания
 * «Разрывного» (D-099 «а»). Броски передаются как исходные к10 (`rolls`, `accurateRolls`, `orderDie.raw`) —
 * форму входа см. отчёт C-011; модуль — чистые функции без Foundry, вход не мутирует.
 */

import { optionalObject, optionalArray, requireRecord } from "./validate.mjs";

const DICE_POOLS = new Set(["weapon", "accurate", "orderBonus"]);
const SIZES = new Set([10, 5]);

const fail = (msg) => { throw new RangeError(msg); };
const int = (v, name, min, max) => {
  if (!Number.isInteger(v) || v < min || (max !== undefined && v > max)) {
    fail(`${name} должен быть целым в ${min}${max === undefined ? "" : `…${max}`}: ${v}`);
  }
  return v;
};
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); };
const optStr = (v, name) => { if (v !== undefined && (typeof v !== "string" || v.length === 0)) fail(`${name} должен быть непустой строкой: ${v}`); };
const ceilHalf = (raw) => Math.ceil(raw / 2); // к5 из к10 (D-014)
/** Рейтинг особенности, которого нет: `null` (пропуск шага, не 0). */
const optRating = (v, name, max) => (v === undefined || v === null ? null : int(v, name, 1, max));

/** Рейтинги одного вида особенности, переданные карточками источников (уже вычисленные, п. 1). */
function ratingsOf(list, name, max) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) fail(`${name} — массив рейтингов источников`); // Q-263 (C-068): null — RangeError
  return list.map((v, i) => int(v, `${name}[${i}]`, 1, max));
}

/**
 * Ограничить **итог выражения рейтинга** диапазоном 1–10 (п. 1, D-097 «б»): источник, задающий X формулой
 * («Пламя узнает своих»: «Примитивное (10−X)», «Проверенное (X)»), считает результат формулы и передаёт его
 * сюда — ограничивается итог (`clamp(10 − X, 1, 10)`), а не аргументы. ПР 8 → «Примитивное (2)»; ПР 9, 10, 13 →
 * «Примитивное (1)»; ПР 13 → «Проверенное (10)».
 * @rule OW-COMBAT-QUALITY-DAMAGE
 * @see Only War — Дополнения/Братья по оружию/02 Псайкана Милитарум/Психосилы/Пламя узнает своих (The Flame Will Know His Own).md — «Примитивное (10−X)», «Проверенное (X)»
 * @param {number} v итог выражения рейтинга (целое)
 * @returns {number} значение в 1–10
 * @throws {RangeError} не целое
 */
export function clampRating(v) {
  if (!Number.isInteger(v)) fail(`итог выражения рейтинга должен быть целым: ${v}`);
  return Math.max(1, Math.min(10, v));
}

/**
 * Сведение нескольких источников одной особенности (п. 1, D-093 «в»): «Проверенное» и «Разящее» — наибольший
 * X, «Примитивное» — наименьший; рейтинги не складываются. Источник, который сам велит «увеличить рейтинг»
 * (Таблица 3-24 МИ), считает итоговый X до передачи сюда (через `clampRating` — D-097 «б»).
 * @rule OW-COMBAT-QUALITY-DAMAGE
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Проверенное (Х) (Proven (X)).md — с. 167
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/29 Создание модели.md — Таблица 3-24: «увеличьте рейтинг»
 * @param {{proven?: number[], primitive?: number[], felling?: number[]}} sources рейтинги по источникам
 * @returns {{proven: number|null, primitive: number|null, felling: number|null}}
 * @throws {RangeError} рейтинг вне диапазона (proven/primitive 1–10, felling ≥ 1)
 */
export function reduceQualities(sources) {
  sources = optionalObject(sources, "reduceQualities"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const proven = ratingsOf(sources.proven, "proven", 10);
  const primitive = ratingsOf(sources.primitive, "primitive", 10);
  const felling = ratingsOf(sources.felling, "felling", undefined);
  return {
    proven: proven.length ? Math.max(...proven) : null,
    primitive: primitive.length ? Math.min(...primitive) : null,
    felling: felling.length ? Math.max(...felling) : null,
  };
}

/**
 * «Точное», тест атаки (п. 5.1): `accurate` ∧ `ranged` ∧ `aimApplied` → модификатор +10 сверх бонуса
 * прицеливания, при любом режиме огня; предел ±60 — `OW-CORE-DIFFICULTY` (D-016). `aimApplied` — бонус
 * прицеливания применён к этой атаке (`OW-COMBAT-ACTIONS` п. 4.2); при «Неточном» (`aimBonusSuppressed`) его нет.
 * @rule OW-COMBAT-QUALITY-DAMAGE
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Точное (Accurate).md — с. 168: дополнительный +10 при прицеливании
 * @param {{accurate?: boolean, ranged: boolean, aimApplied: boolean, mode?: string}} ctx
 * @returns {Array<{source: string, value: number}>} пусто, если условия не выполнены
 * @throws {RangeError} `accurate` у профиля не дальнобойного (п. 5.2)
 */
export function accurateTestModifiers(ctx) {
  ctx = optionalObject(ctx, "accurateTestModifiers"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  optBool(ctx.accurate, "accurate");
  optBool(ctx.ranged, "ranged");
  optBool(ctx.aimApplied, "aimApplied");
  optStr(ctx.mode, "mode");
  if (ctx.accurate === true && ctx.ranged !== true) fail("«Точное» у профиля не дальнобойного — ошибка данных (п. 5.2)");
  if (ctx.accurate === true && ctx.ranged === true && ctx.aimApplied === true) return [{ source: "accurate", value: 10 }];
  return [];
}

/**
 * Число доп. костей к10 «Точного» (п. 5.2): `accurate` ∧ `ranged` ∧ `aimApplied` ∧ `mode = single` ∧
 * (`weaponClass = basic` ∨ `accurateAsBasic` — «Профессиональный стрелок») ∧ `hit` → `m = min(2, floor(dos / 2))`.
 * Кости получает каждое попадание одиночного выстрела (D-096 «г»); `dos` — общие ступени теста.
 * @rule OW-COMBAT-QUALITY-DAMAGE
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Точное (Accurate).md — с. 168: 1к10 за каждые две ступени, до 2к10
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/Таланты/Профессиональный стрелок (Versatile Shooter).md — пистолет/тяжёлое/станковое как основное
 * @param {{accurate?: boolean, ranged: boolean, aimApplied: boolean, mode: string, weaponClass?: string,
 *   accurateAsBasic?: boolean, hit: boolean, dos: number}} ctx
 * @returns {number} 0–2
 * @throws {RangeError} `accurate` у профиля не дальнобойного; нечисловые `dos`
 */
export function accurateBonusCount(ctx) {
  ctx = optionalObject(ctx, "accurateBonusCount"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const mods = accurateTestModifiers(ctx); // валидация «Точного» у профиля не дальнобойного
  const dos = ctx.dos === undefined ? 0 : int(ctx.dos, "dos", 0); // Q-269/C-077 (D-146): null ≠ 0
  optStr(ctx.weaponClass, "weaponClass");
  optBool(ctx.accurateAsBasic, "accurateAsBasic");
  optBool(ctx.hit, "hit");
  if (!mods.length) return 0;
  if (ctx.mode !== "single" || ctx.hit !== true) return 0;
  if (ctx.weaponClass !== "basic" && ctx.accurateAsBasic !== true) return 0;
  return Math.min(2, Math.floor(dos / 2));
}

/**
 * Попадание (п. 0–3, 5.2, 5а, 6): бросок `k = n + (tearing ? 1 + tearingExtra : 0)` костей профиля
 * (`rolls` — исходные к10), отбрасывание наименьших граней («Разрывное», порядок ничьей D-097 «а» / D-102),
 * значения «Примитивное» → «Проверенное» (D-093 «г»), замена единицы источником до отбрасывания (D-099 «а»),
 * кость приказа (D-112 «а»), доп. кости «Точного» (отдельно, `furyEligible: false`), действующий БВ с
 * «Разящим». Замена кости ступенями — шаг 1 `OW-COMBAT-DAMAGE` по выходам `dice`/`dicePools`/`primitive`/`proven`.
 * @rule OW-COMBAT-QUALITY-DAMAGE
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Разрывное (Tearing).md — с. 167: доп. кость, отбрасывается наименьшая
 * @see Only War — Книга правил/06 Арсенал/Особенности оружия/Разящее (Х) (Felling (X)).md — с. 167: только сверхъестественная Выносливость
 * @see Only War — Дополнения/Молот Императора/03 Правила войны/Таланты/Смерть служит праведникам (Death Serves the Righteous).md — единица → десятка до отбрасывания
 * @param {object} ctx `{ profile: {n, s}, rolls, tearing?, tearingExtra?, proven?, primitive?, felling?, accurate?,
 *   ranged, aimApplied, mode, weaponClass?, accurateAsBasic?, dos, hit, sourceSet?, orderDie?, accurateRolls?, t, ut? }`
 * @returns {{dice: number[], dicePools: Array<'weapon'|'orderBonus'>, primitive: number|null, proven: number|null,
 *   accurateDice: number[], values: number[], pools: Array<'weapon'|'orderBonus'|'accurate'>,
 *   faces: Array<{face: number, origin: 'rolled'|'setBySource', furyEligible: boolean}>, tb: number}}
 * @throws {RangeError} ошибки данных (п. 0): рейтинги вне диапазона, `n` < 1 / нецелое, `tearingExtra` без
 *   `tearing`, «Точное» у не дальнобойного профиля, длина `rolls`/`accurateRolls`, `sourceSet` вне условий
 */
export function resolveHit(ctx) {
  ctx = optionalObject(ctx, "resolveHit"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const { n, s } = optionalObject(ctx.profile, "ctx.profile"); // Q-263 (C-068): null/массив — RangeError
  int(n, "n костей профиля", 1);
  if (!SIZES.has(s)) fail(`размер кости: ${s} (10 | 5)`);
  const tearing = ctx.tearing === true;
  optBool(ctx.tearing, "tearing");
  optBool(ctx.accurate, "accurate");
  optBool(ctx.ranged, "ranged");
  optBool(ctx.aimApplied, "aimApplied");
  optBool(ctx.hit, "hit");
  optBool(ctx.accurateAsBasic, "accurateAsBasic");
  optStr(ctx.mode, "mode");
  optStr(ctx.weaponClass, "weaponClass");
  if (typeof ctx.ranged !== "boolean") fail(`ranged должен быть boolean: ${ctx.ranged}`);
  if (typeof ctx.aimApplied !== "boolean") fail(`aimApplied должен быть boolean: ${ctx.aimApplied}`);
  if (typeof ctx.hit !== "boolean") fail(`hit должен быть boolean: ${ctx.hit}`);
  const tearingExtra = ctx.tearingExtra === undefined ? 0 : int(ctx.tearingExtra, "tearingExtra", 0, 1); // Q-263 (C-068): null — RangeError
  if (tearingExtra !== 0 && !tearing) fail("tearingExtra без «Разрывного» — ошибка данных");
  if (ctx.accurate === true && ctx.ranged !== true) fail("«Точное» у профиля не дальнобойного — ошибка данных (п. 5.2)");
  const proven = optRating(ctx.proven, "proven", 10);
  const primitive = optRating(ctx.primitive, "primitive", 10);
  const felling = ctx.felling === undefined || ctx.felling === null ? 0 : int(ctx.felling, "felling", 1);
  const t = int(ctx.t, "t (Выносливость цели)", 0);
  const ut = ctx.ut === undefined || ctx.ut === null ? 0 : int(ctx.ut, "ut (сверхъестественная Выносливость)", 0);

  // п. 5.2 — доп. кости «Точного»
  const m = accurateBonusCount(ctx);
  const accurateRolls = optionalArray(ctx.accurateRolls, "ctx.accurateRolls"); // Q-263 (C-068): null/запись — RangeError, отсутствие — []
  if (accurateRolls.length !== m) fail(`accurateRolls: нужно ровно ${m} исходных к10 доп. костей «Точного»`);
  accurateRolls.forEach((r, i) => int(r, `accurateRolls[${i}]`, 1, 10));

  // п. 0 / п. 2.1 — кости профиля и замена источником
  const k = n + (tearing ? 1 + tearingExtra : 0);
  const rolls = ctx.rolls;
  if (!Array.isArray(rolls) || rolls.length !== k) fail(`rolls: нужно ровно ${k} исходных к10 костей профиля (n = ${n}${tearing ? ` + 1${tearingExtra ? " + 1 (цепное)" : ""} «Разрывного»` : ""})`);
  rolls.forEach((r, i) => int(r, `rolls[${i}]`, 1, 10));
  const sourceSet = ctx.sourceSet;
  if (sourceSet !== undefined) {
    if (!sourceSet || typeof sourceSet !== "object" || Array.isArray(sourceSet)) fail("sourceSet — { pool, index } или отсутствует"); // Q-263 (C-068): null — RangeError
    if (!DICE_POOLS.has(sourceSet.pool)) fail(`sourceSet.pool: ${sourceSet.pool} (weapon | accurate | orderBonus)`);
    int(sourceSet.index, "sourceSet.index", 0);
    if (ctx.ranged !== true) fail("sourceSet: «Смерть служит праведникам» — только дистанционная атака");
  }
  const orderDie = ctx.orderDie;
  if (orderDie !== undefined) {
    if (!orderDie || typeof orderDie !== "object" || Array.isArray(orderDie)) fail("orderDie — { raw } или отсутствует"); // Q-263 (C-068): null — RangeError
    int(orderDie.raw, "orderDie.raw", 1, 10);
  }
  if (sourceSet) {
    const rawOf = (pool, i) => {
      if (pool === "weapon") {
        if (i >= k) fail(`sourceSet.index вне костей профиля: ${i}`);
        return rolls[i];
      }
      if (pool === "accurate") {
        if (m === 0 || i >= m) fail(`sourceSet.index вне доп. костей «Точного»: ${i}`);
        return accurateRolls[i];
      }
      if (orderDie === undefined) fail("sourceSet.pool orderBonus без orderDie");
      if (i !== 0) fail(`sourceSet.index у кости приказа: ${i} (у попадания не больше одной кости приказа)`);
      return orderDie.raw;
    };
    if (rawOf(sourceSet.pool, sourceSet.index) !== 1) fail(`sourceSet: талант меняет только исходную к10 = 1 (D-099 «б»), pool ${sourceSet.pool}`);
  }

  // п. 2.1 — бросок костей профиля и замена источником (до отбрасывания, D-099 «а»)
  const dice = rolls.map((raw) => ({ raw, face: s === 10 ? raw : ceilHalf(raw), origin: "rolled", furyFace: raw, originRank: 0 }));
  if (sourceSet && sourceSet.pool === "weapon") {
    const d = dice[sourceSet.index];
    d.origin = "setBySource";
    d.face = s; // к10 → 10, к5 → 5
    d.furyFace = 10;
    d.originRank = 1;
  }

  // п. 2.2 — отбрасывание «Разрывного»: наименьшие грани; ничья — меньший furyFace (D-097 «а»),
  // затем незаменённая (originRank 0 — D-102). Кости остаются в порядке броска.
  let kept = dice;
  if (tearing) {
    const discarded = new Set(
      [...dice.keys()]
        .sort((a, b) => dice[a].face - dice[b].face || dice[a].furyFace - dice[b].furyFace || dice[a].originRank - dice[b].originRank)
        .slice(0, 1 + tearingExtra),
    );
    kept = dice.filter((_, i) => !discarded.has(i));
  }

  // п. 3 — значения: face, затем «Примитивное» (min), затем «Проверенное» (max); furyFace не меняется
  const clampDie = (v) => {
    let x = v;
    if (primitive !== null) x = Math.min(x, primitive);
    if (proven !== null) x = Math.max(x, proven);
    return x;
  };
  const weaponOut = kept.map((d) => ({ value: clampDie(d.face), die: d }));

  // п. 5а — кость приказа священника (D-112 «а»)
  let orderOut = null;
  if (orderDie !== undefined && orderDie !== null) {
    let face = ceilHalf(orderDie.raw);
    let origin = "rolled";
    let furyFace = orderDie.raw;
    if (sourceSet && sourceSet.pool === "orderBonus") {
      face = 5;
      origin = "setBySource";
      furyFace = 10;
    }
    orderOut = { value: face, furyFace, origin };
  }

  // п. 5.2 — кости «Точного»: без «Разрывного», «Примитивного», «Проверенного» и замены ступенями;
  // замена источником — 10, но furyEligible остаётся false
  const accurateOut = accurateRolls.map((raw, i) => {
    const set = sourceSet !== undefined && sourceSet !== null && sourceSet.pool === "accurate" && sourceSet.index === i;
    return { value: set ? 10 : raw, face: set ? 10 : raw, origin: set ? "setBySource" : "rolled" };
  });

  const diceVals = weaponOut.map((x) => x.value);
  const dicePools = weaponOut.map(() => "weapon");
  if (orderOut) {
    diceVals.push(orderOut.value);
    dicePools.push("orderBonus");
  }
  const values = [...diceVals, ...accurateOut.map((a) => a.value)];
  const pools = [...dicePools, ...accurateOut.map(() => "accurate")];
  const faces = [
    ...weaponOut.map((x) => ({ face: x.die.furyFace, origin: x.die.origin, furyEligible: true })), // п. 3, D-093 «а»
    ...(orderOut ? [{ face: orderOut.furyFace, origin: orderOut.origin, furyEligible: true }] : []), // п. 5а.4
    ...accurateOut.map((a) => ({ face: a.face, origin: a.origin, furyEligible: false })), // п. 5.2
  ];

  // п. 6 — «Разящее»: действующий БВ этого попадания; только сверхъестественная часть, не ниже 0
  const tb = Math.floor(t / 10) + Math.max(0, ut - felling);
  return {
    dice: diceVals,
    dicePools,
    primitive,
    proven,
    accurateDice: accurateOut.map((a) => a.value),
    values,
    pools,
    faces,
    tb,
  };
}

/**
 * Выбор кости для замены ступенями (п. 4): заменяются только оставшиеся кости оружия (`weapon`) и кость
 * приказа (`orderBonus`, D-112 «а»); кости «Точного» — нет (D-093 «б») — попытка заменит их — ошибка данных.
 * Возвращает пул и индекс кости во входе `dice[]` шага 1 `OW-COMBAT-DAMAGE` (`rawDamage`).
 * @rule OW-COMBAT-QUALITY-DAMAGE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 244–245: заменить значение одной кости числом ступеней
 * @param {object} hit выход `resolveHit`
 * @param {number} index номер кости в `hit.values` / `hit.pools`
 * @returns {{pool: 'weapon'|'orderBonus', index: number}}
 * @throws {RangeError} индекс вне костей попадания; кость «Точного»; неверная форма `hit`
 */
export function replacementTarget(hit, index) {
  hit = requireRecord(hit, "hit"); // Q-263 (C-068): null/декорированный массив — RangeError
  if (!Array.isArray(hit.pools) || !Array.isArray(hit.values) || hit.pools.length !== hit.values.length) {
    fail("replacementTarget: нужен выход resolveHit (values[] + pools[])");
  }
  for (const [i, p] of hit.pools.entries()) { // Q-269/C-077: форма выхода resolveHit (D-149)
    if (!DICE_POOLS.has(p)) fail(`hit.pools[${i}]: ${p} (weapon | accurate | orderBonus)`);
    if (!Number.isInteger(hit.values[i]) || hit.values[i] < 1 || hit.values[i] > 10) fail(`hit.values[${i}] — грань к10`);
  }
  int(index, "index", 0);
  if (index >= hit.pools.length) fail(`index вне костей попадания: ${index} из ${hit.pools.length}`);
  const pool = hit.pools[index];
  if (pool === "accurate") fail("кости «Точного» ступенями не заменяются (D-093 «б», п. 4)");
  let damageIndex = 0;
  for (let x = 0; x < index; x++) if (hit.pools[x] !== "accurate") damageIndex++;
  return { pool, index: damageIndex };
}
