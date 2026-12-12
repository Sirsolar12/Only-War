/**
 * Пост-уронные особенности оружия при попадании (OW-COMBAT-QUALITY-ONHIT, пп. 0–9):
 * «Калечащее», «Токсичное», «Огненное» (включая кость приказа священника D-112 «а»),
 * «Галлюциногенное» (Таблица 6-7), «Оглушающее», «Шоковое», «Опутывающее», «Освященное».
 * Стыки — только живыми импортами: `dice/auto`, `dice/modifiers`, `critical` (п. 0 — запись урона),
 * `crit-rows` (эффекты строк), `fire` (возгорание), `fatigue`. Формулы соседей не дублируются.
 * @rule OW-COMBAT-QUALITY-ONHIT
 */
import { resolveRolledTest } from "../dice/auto.mjs";
import { testTarget } from "../dice/modifiers.mjs";
import { resolveHitDamage } from "./critical.mjs";
import { critRowEffects } from "./crit-rows.mjs";
import { ignite } from "./fire.mjs";
import { FATIGUE_PENALTY } from "./fatigue.mjs";

import { optionalObject, optionalArray, optionalBool } from "./validate.mjs";

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v); // Q-263 (C-069)
const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-QUALITY-ONHIT)`); };
const isBool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };
const isInt = (v, name, min = 0, max = Infinity) => {
  if (!Number.isInteger(v) || v < min || v > max) fail(`${name} должен быть целым ${min}…${max === Infinity ? "∞" : max}: ${v}`);
  return v;
};
const modValues = (mods, name = "mods") => {
  if (mods === undefined) return [];
  if (!Array.isArray(mods)) fail(`${name} — массив { quality, value }`); // Q-263 (C-069): null — RangeError
  return mods.map((m, i) => {
    if (!m || typeof m !== "object" || Array.isArray(m)) fail(`${name}[${i}] должен быть { quality, value }`);
    if (typeof m.quality !== "string" || m.quality.length === 0) fail(`${name}[${i}].quality: ${m.quality}`);
    return isInt(m.value, `${name}[${i}].value`, -10000, 10000);
  });
};

/** Зоны, которые защищает полевое укрепление (ARMOUR п. 0, D-053; набор совпадает с `armour.mjs`). */
const PIT_ZONES = new Set(["body", "rightLeg", "leftLeg"]);
const ZONES = new Set(["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"]);
/** Длительность «Калечащего»: до конца боя или до полного исцеления (`isEffectActive`, CRITICAL п. 4). */
const CRIPPLE_DURATION = Object.freeze({ firstOf: ["endOfCombat", "untilHealed"] });

/* ───────────── п. 0: два уровня попадания ───────────── */

/**
 * Признак `hit` (п. 0, ревью Q-174/Q-177): прямое попадание с броском урона —
 * `hit = landed ∧ ¬cancelled ∧ ¬stoppedByCover` по выходу `resolveArmourHit` (ARMOUR п. 0, шаг 5 —
 * флаги всегда `boolean`, C-032); безуронное (болас, лассо, площадное без `raw`) — укрытие не
 * проверяется (нет `raw`), но отмена полевым укреплением применяется — она по зоне и виду попадания
 * (D-053, ревью Q-177): `hit = landed ∧ ¬(inFieldPit ∧ зона ∈ {body, legs} ∧ ¬blast ∧ ¬spray)`.
 * `dealt = 0` после брони и БВ — попадание цели достигло и остаётся `hit` (п. 4).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ landed, cancelled?, stoppedByCover?, zone?, inFieldPit?, blast?, spray? }` —
 *   `cancelled`/`stoppedByCover` присутствуют (обоими `boolean`) для попадания с броском урона;
 *   `zone`/`inFieldPit`/`blast`/`spray` — для безуронного
 * @returns {boolean}
 * @throws {RangeError} `landed` не boolean; флаги ARMOUR заданы не обоими `boolean`; зона неизвестна
 */
export function hitFlag(p = {}) {
  p = optionalObject(p, "hitFlag"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.landed, "landed");
  const hasArmourFlags = p.cancelled !== undefined || p.stoppedByCover !== undefined;
  if (hasArmourFlags) {
    isBool(p.cancelled, "cancelled (ARMOUR п. 0, шаг 5 — всегда boolean)");
    isBool(p.stoppedByCover, "stoppedByCover (ARMOUR п. 0, шаг 5 — всегда boolean)");
    return p.landed && !p.cancelled && !p.stoppedByCover; // п. 0, ревью Q-174
  }
  if (p.zone !== undefined && !ZONES.has(p.zone)) fail(`неизвестная зона: ${p.zone}`);
  const pit = p.inFieldPit === true && PIT_ZONES.has(p.zone) && p.blast !== true && p.spray !== true; // D-053
  return p.landed && !pit; // безуронное: укрытие не проверяется (нет raw), яма — по зоне и виду
}

/* ───────────── п. 2: «Калечащее (X)» ───────────── */

/**
 * Наложение «Калечащего» (п. 2): `hit` ∧ `received ≥ 1` (п. 0 — полученный урон после шагов 1 и 1а
 * конвейера CRITICAL, D-133, D-134 «в») → состояние `crippled { x, zone, source }` [Ц1]
 * с длительностью `firstOf([endOfCombat, untilHealed])`. Одно состояние (D-096 «в»): новый X больше —
 * `x` и `zone` из нового попадания; равный X — `zone` последнего; меньший X ничего не меняет.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, received, x, zone, source?, existing? }`
 * @returns {{crippled: {x: number, zone: string, source: string, duration: object}|null}}
 * @throws {RangeError} `x`/`received` не целые, зона неизвестна
 */
export function applyCrippled(p = {}) {
  p = optionalObject(p, "applyCrippled"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  const received = p.hit ? isInt(p.received, "received", 0) : 0; // D-135: у не-hit received не читается
  const x = isInt(p.x, "x", 0);
  if (p.zone !== undefined && !ZONES.has(p.zone)) fail(`неизвестная зона: ${p.zone}`);
  if (!p.hit || received < 1 || x < 1) return { crippled: p.existing ?? null }; // [Ц1] — не наложено
  const next = { x, zone: p.zone, source: p.source ?? "weapon", duration: CRIPPLE_DURATION };
  const cur = p.existing;
  if (!cur) return { crippled: next };
  if (x > cur.x) return { crippled: next }; // больший X — x и zone из нового попадания (D-096 «в»)
  if (x === cur.x) return { crippled: { ...cur, zone: p.zone, source: next.source } }; // равный — zone последнего
  return { crippled: cur }; // меньший X — без изменений
}

const ACTION_COST = { half: 1, full: 2, free: 0, reaction: 0 };

/**
 * Срабатывание «Калечащего» (п. 2, D-096 «а», «б»): в свой ход, в момент **начала** действия,
 * после которого затраченное время хода превысит одно частичное действие (частичное — 1, полное — 2,
 * свободные и реакции — 0); до разрешения этого действия, не чаще одного раза за ход.
 * Ход строится вызывающей стороной через `OW-COMBAT-ACTIONS` (отвергнутый ход срабатывания не даёт).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ crippled: {x, zone, source, duration}|null, actions: {id?, type}[] }`
 * @returns {{triggered: boolean, damage?: {amount: number, zone: string}}}
 * @throws {RangeError} тип действия неизвестен
 */
export function crippleTrigger(p = {}) {
  p = optionalObject(p, "crippleTrigger"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const c = p.crippled;
  if (!c) return { triggered: false };
  if (!Array.isArray(p.actions)) fail("actions — массив действий хода");
  let spent = 0;
  for (const [i, a] of p.actions.entries()) {
    const cost = ACTION_COST[a?.type];
    if (cost === undefined) fail(`actions[${i}].type: ${a?.type} (half | full | free | reaction)`);
    spent += cost;
    if (spent > 1) return { triggered: true, damage: { amount: c.x, zone: c.zone } }; // до разрешения действия
  }
  return { triggered: false }; // одно частичное не превышено (D-096 «а»)
}

/**
 * Ранящий урон состояния без брони и БВ (пп. 2–3, `woundsDamage`): запись по `OW-COMBAT-CRITICAL`
 * п. 0 с шага 1 (`resolveHitDamage`) — может дать крит. эффект строки. Это не попадание оружием:
 * уклонения и праведного гнева нет (`kind: 'other'`). Шаги 1а/1б конвейера применяются: медальон
 * и временные раны передаются через `p.target` («урон» без оговорок, D-132).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ wounds, amount, damageType, zone, target? }`
 * @param {object} [p.target] `{ firstDamageGuard?, tempWounds? }` цели (шаги 1а/1б CRITICAL п. 0)
 * @returns {object} выход `resolveHitDamage` (`{wounds, normal, overflow, critAdded, effect, received, …}`)
 * @throws {RangeError} раны/зона/шаги 1а–1б не по контракту
 */
export function applyWoundsDamage(p = {}) {
  p = optionalObject(p, "applyWoundsDamage"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isInt(p.amount, "amount", 0);
  if (p.zone !== undefined && !ZONES.has(p.zone)) fail(`неизвестная зона: ${p.zone}`);
  return resolveHitDamage({ wounds: p.wounds, n: p.amount, attack: { kind: "other", damageType: p.damageType ?? null, zone: p.zone }, target: p.target });
}

/* ───────────── п. 3: «Токсичное (X)» ───────────── */

/**
 * «Токсичное (X)» (п. 3): `hit` ∧ `received ≥ 1` (п. 0, D-133) ∧ `toxin ∉ immune` → тест Выносливости `−10·X` [Ц2]
 * (мод. владельцев — `mods`; предел ±60 — D-016 внутри `testTarget`). Провал → `woundsDamage`
 * `1к10` без брони и БВ типом оружия в зону попадания; праведного гнева от этой к10 нет.
 * `toxicOverride` — замена доп. урона/доп. эффекты из профиля существа [Ц2].
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, received, x, t, immune?, mods?, roll, damageRoll?, wounds?, damageType?, zone?, toxicOverride? }`
 * @returns {{applied: boolean, immune?: boolean, test?: object, wounds?: object, effect?: object|null, extraDamage?: number, effects?: object[]}}
 * @throws {RangeError} вход не по контракту
 */
export function toxicHit(p = {}) {
  p = optionalObject(p, "toxicHit"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  const received = p.hit ? isInt(p.received, "received", 0) : 0; // D-135: у не-hit received не читается
  const x = isInt(p.x, "x", 0);
  if (p.zone !== undefined && !ZONES.has(p.zone)) fail(`неизвестная зона: ${p.zone}`);
  if (!p.hit || received < 1) return { applied: false }; // [Ц2]: только попадание с полученным уроном ≥ 1 (D-133, D-134 «в»)
  if (optionalArray(p.immune, "p.immune").includes("toxin")) return { applied: false, immune: true }; // [Ц11] «Демоническое» // Q-263 (C-069): immune null — RangeError, отсутствие — []
  const target = testTarget(p.t, [-10 * x, ...modValues(p.mods)]).target;
  const test = resolveRolledTest(p.roll, target);
  if (test.success) return { applied: true, test: { target, success: true, dos: test.dos, dof: 0 } };
  const o = p.toxicOverride;
  const damage = o?.damage !== undefined ? isInt(o.damage, "toxicOverride.damage", 0) : isInt(p.damageRoll, "damageRoll", 1, 10);
  const out = { applied: true, test: { target, success: false, dos: 0, dof: test.dof }, extraDamage: damage };
  if (o?.damageType !== undefined) out.damageType = o.damageType;
  if (o?.zone !== undefined) out.zone = o.zone;
  if (p.wounds) {
    const rec = applyWoundsDamage({ wounds: p.wounds, amount: damage, damageType: out.damageType ?? p.damageType, zone: out.zone ?? p.zone });
    out.wounds = rec.wounds;
    out.effect = rec.effect; // крит. эффект строки доп. урона возможен; праведного гнева нет (kind 'other')
  }
  if (o?.effects !== undefined) out.effects = o.effects;
  return out;
}

/* ───────────── п. 4: «Огненное» ───────────── */

/**
 * Кость приказа священника (п. 4, D-107 «б»; ЩЧ с. 90–91) — **до урона**, не шаг п. 1: к5 как к10
 * (`raw`), значение `ceil(raw/2)` — отдельный элемент костей урона попадания с пулом `orderBonus`
 * (п. 5а `OW-COMBAT-QUALITY-DAMAGE` — «добавляет её значение в `dice[]`», до брони и БВ). Условия:
 * попадание `landed` (**не** `hit` — решение до проверки укрытия, ревью Q-166), источник —
 * `hit.source = 'weapon'` (не психосила/опасность среды), особенность `flame` этого попадания,
 * цель **горит до этого попадания** (`target.burning ≠ null`) и под приказом (`target.flameOrder`).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ landed, source, flame, target: {burning, flameOrder}, orderRoll }`
 * @returns {{raw: number}|null} `null` — условий нет (кейсы 29–31)
 * @throws {RangeError} `orderRoll` не целое 1–10 при выполненных условиях
 */
export function orderDie(p = {}) {
  p = optionalObject(p, "orderDie"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.landed, "landed");
  const ok = p.landed === true && p.source === "weapon" && p.flame === true
    && p.target !== undefined && isObj(p.target) && p.target.burning != null && p.target.flameOrder === true; // Q-263 (C-069): target — запись
  if (!ok) return null;
  return { raw: isInt(p.orderRoll, "orderRoll", 1, 10) };
}

/**
 * Возгорание цели (п. 4, не техника): `hit` (даже при `dealt = 0`) ∧ `fire ∉ immune` → эффект
 * `ignite` словаря CRITICAL п. 5 [Ц3][Ц10]; сложность не названа → «Средний (+0)»
 * (`OW-CORE-DIFFICULTY`). Уже горящая цель тоже тестируется (D-096 «д»); провал — слияние
 * источников (`OW-COMBAT-FIRE` п. 1, D-107 «а» — `fire.ignite`). `autoIgnite` — без теста
 * («Зачищай и очищай!», «Благословление пламени»). Техника — `vehicleFireTest`.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, flame, t, immune?, mods?, roll?, autoIgnite?, burning?, since?, source? }`
 * @returns {{applied: boolean, test?: object, burning?: object|null, autoIgnite?: boolean}}
 * @throws {RangeError} вход не по контракту; `vehicle` — ветвь техники не здесь
 */
export function flameIgnite(p = {}) {
  p = optionalObject(p, "flameIgnite"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (optionalBool(p.vehicle, "p.vehicle") === true) fail("цель — техника: ветвь vehicleFireTest [Ц4]"); // Q-263 (C-069): не boolean — RangeError
  isBool(p.hit, "hit");
  if (p.flame !== true) return { applied: false, burning: p.burning ?? null };
  if (!p.hit) return { applied: false, burning: p.burning ?? null }; // п. 0: пост-уронные по `hit`
  const target = testTarget(p.t, [0, ...modValues(p.mods)]).target; // «Средний (+0)» + моды владельцев
  const auto = optionalBool(p.autoIgnite, "p.autoIgnite") === true; // Q-263 (C-069): не boolean — RangeError
  const test = auto ? null : resolveRolledTest(p.roll, target);
  const res = ignite({
    burning: p.burning ?? null,
    immune: optionalArray(p.immune, "p.immune"), // Q-269 R5/C-078: null — RangeError, отсутствие — []
    test: test ? { success: test.success } : undefined,
    source: p.source ?? { kind: "weapon", flame: true },
    since: p.since,
  });
  return {
    applied: res.applied,
    burning: res.burning,
    ...(test ? { test: { target, success: test.success, dos: test.dos, dof: test.dof } } : {}),
    ...(auto ? { autoIgnite: true } : {}),
  };
}

/**
 * Возгорание техники (п. 4, [Ц4]): тест «Управления» водителя с бонусом `+armourFacing` —
 * ОБ техники со стороны попадания; провал → возгорание («Пожар!», с. 272). Сам тест — карточке
 * техники; здесь — форма выхода.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, flame, armourFacing }`
 * @returns {{vehicleFireTest: {bonus: number}}|{applied: false}}
 * @throws {RangeError} `armourFacing` не целое
 */
export function vehicleFireTest(p = {}) {
  p = optionalObject(p, "vehicleFireTest"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  if (p.flame !== true || !p.hit) return { applied: false };
  return { vehicleFireTest: { bonus: isInt(p.armourFacing, "armourFacing", -10000, 10000) } }; // [Ц4]
}

/* ───────────── п. 5: «Галлюциногенное (X)» ───────────── */

/**
 * Защита от галлюциногена (п. 5, D-115): `hit.gas` ∧ `respirator` → +30 (+10 при качестве
 * `good`/`best`) и **переброс** проваленного теста (один, итог — второй бросок) [Ц13];
 * `sealedSuit` или `respirator` при негазовом → +20 без переброса [Ц5]; `none` → 0.
 * Источники не складываются — берётся один (форма `breathing` единственная).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ breathing?: 'none'|'respirator'|'sealedSuit', quality?: string, hitGas?: boolean }`
 * @returns {{bonus: number, reroll: boolean}}
 * @throws {RangeError} `breathing` вне множества, качество не `good`/`best`
 */
export function hallucProtection(p = {}) {
  p = optionalObject(p, "hallucProtection"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const b = p.breathing === undefined ? "none" : p.breathing; // Q-263 (C-069): null — RangeError (enum ниже)
  const gas = optionalBool(p.hitGas, "p.hitGas") === true; // Q-263 (C-069): не boolean — RangeError
  if (b === "none") return { bonus: 0, reroll: false };
  if (b === "respirator") {
    if (p.quality !== undefined && !["good", "best"].includes(p.quality)) fail(`breathing.quality: ${p.quality} (good | best)`);
    if (gas) return { bonus: 30 + (p.quality !== undefined ? 10 : 0), reroll: true }; // [Ц13]
    return { bonus: 20, reroll: false }; // негазовый — только +20 особенности (D-115)
  }
  if (b === "sealedSuit") return { bonus: 20, reroll: false }; // [Ц5]
  fail(`breathing: ${b} (none | respirator | sealedSuit)`);
}

const COMPLUSION_ROWS = Object.freeze({
  3: { row: 3, required: "full", action: "attackSurroundings" }, // полное действие, цель меняется каждый раунд
  4: { row: 4, required: "full", action: "randomMove", reactionsAllowed: true },
  0: { row: 0, required: "attackWorm", autoHit: true }, // стоимость — по виду выбранной атаки
  6: { row: 6, required: "moveToCover" }, // без требования к стоимости (вывод ревью Q-104)
});

/**
 * «Галлюциногенное (X)» (п. 5): `hit` ∧ `hallucinogen ∉ immune` → тест Выносливости
 * `−10·X + protection + mods` (предел ±60 — D-016). Провал → к10 по Таблице 6-7 («0» = 10,
 * D-098 «а») → `hallucination { row, duration: rounds(1 + dof) }` [Ц5]. Повторное попадание при
 * действующем состоянии (D-098 «б»): провал продлевает **оставшийся** срок на `1 + dof`, строка
 * прежняя; успех ничего не меняет. Строки 1–2 — привязанное оглушение `stun { linked }`
 * (только при `stun ∉ immune`, ревью Q-113), строка 2 — `dropItem`; строки 3/4/6/0 —
 * `compulsion { row, required }` (ревью Q-104, не `forcedAction`); строка 7 — `target.helpless`.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, x, t, immune?, mods?, breathing?, quality?, hitGas?, roll, rerollRoll?, tableRoll?, existingHallucination?, stateId? }`
 * @returns {object} тест, защита, состояние `hallucination` и эффекты строки
 * @throws {RangeError} вход не по контракту
 */
export function hallucinogenicHit(p = {}) {
  p = optionalObject(p, "hallucinogenicHit"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  const x = isInt(p.x, "x", 0);
  if (!p.hit) return { applied: false };
  if (optionalArray(p.immune, "p.immune").includes("hallucinogen")) return { applied: false, immune: true }; // Q-263 (C-069): immune null — RangeError, отсутствие — []
  const protection = hallucProtection(p);
  const target = testTarget(p.t, [-10 * x, protection.bonus, ...modValues(p.mods)]).target;
  let test = resolveRolledTest(p.roll, target);
  let rerolled = false;
  if (!test.success && protection.reroll) {
    if (p.rerollRoll === undefined) return { applied: true, test: { target, success: false, dos: 0, dof: test.dof }, protection, rerollPending: true };
    test = resolveRolledTest(p.rerollRoll, target);
    rerolled = true;
  }
  if (test.success) return { applied: true, test: { target, success: true, dos: test.dos, dof: 0 }, protection, ...(rerolled ? { rerolled: true } : {}) };
  const dof = test.dof;
  const ex = p.existingHallucination;
  if (ex) { // D-098 «б»: продление оставшегося срока, строка прежняя, новый бросок таблицы не делается
    isInt(ex.row, "existingHallucination.row", 0, 9);
    const rounds = isInt(ex.roundsLeft, "existingHallucination.roundsLeft", 0) + 1 + dof;
    return { applied: true, test: { target, success: false, dos: 0, dof }, protection, row: ex.row, duration: { rounds }, prolonged: true, ...(rerolled ? { rerolled: true } : {}) };
  }
  const roll10 = isInt(p.tableRoll, "tableRoll", 1, 10);
  const row = roll10 === 10 ? 0 : roll10; // «0» = 10 (D-098 «а»)
  const rounds = 1 + dof;
  const id = p.stateId ?? "hallucination";
  const instance = { kind: "hallucination", id, row, duration: { rounds }, source: "weapon" };
  const out = { applied: true, test: { target, success: false, dos: 0, dof }, protection, row, duration: { rounds }, instance, ...(rerolled ? { rerolled: true } : {}) };
  if (row === 1 || row === 2) { // привязанное оглушение (ревью Q-104/Q-113)
    if (!optionalArray(p.immune, "p.immune").includes("stun")) out.stun = { kind: "stun", id: `${id}-stun`, duration: { linked: id }, source: "hallucination" }; // Q-263 (C-069): immune null — RangeError, отсутствие — []
  }
  if (row === 2) out.dropItem = true; // роняет всё, что держит
  if (COMPLUSION_ROWS[row] !== undefined) out.compulsion = COMPLUSION_ROWS[row];
  if (row === 5) out.leapOnly = true; // никаких действий, кроме прыжков на месте
  if (row === 7) out.helpless = true; // `target.helpless` (CIRCUMSTANCES п. 5)
  if (row === 8) out.frenzy = true; // «Неистовство» + атака ближайшего
  if (row === 9) out.fear = 3; // «Страх (3)» для остальных
  return out;
}

/* ───────────── пп. 6–7: «Оглушающее», «Шоковое» ───────────── */

/**
 * «Оглушающее (X)» (п. 6): `hit` → тест Выносливости `−10·X` [Ц6] («Оглушающее (0)» — тест без
 * штрафа); при `stun ∈ immune` теста нет. Провал → `stun { duration: rounds(dof) }`. Независимо от
 * теста: `dealt > sb` → `prone` (CIRCUMSTANCES п. 4) — урон этого попадания после брони и БВ.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, x, dealt, sb, t, immune?, mods?, roll }`
 * @returns {{applied: boolean, prone: boolean, test?: object, stun?: object, noTest?: boolean}}
 * @throws {RangeError} вход не по контракту
 */
export function concussiveHit(p = {}) {
  p = optionalObject(p, "concussiveHit"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  const dealt = isInt(p.dealt, "dealt", 0);
  const sb = isInt(p.sb, "sb", -10000, 10000);
  const x = isInt(p.x, "x", 0);
  if (!p.hit) return { applied: false, prone: false };
  const prone = dealt > sb; // «получает количество урона» > итогового БС — сбит с ног (вывод п. 6)
  if (optionalArray(p.immune, "p.immune").includes("stun")) return { applied: true, prone, noTest: true }; // [Ц12] // Q-263 (C-069): immune null — RangeError, отсутствие — []
  const target = testTarget(p.t, [-10 * x, ...modValues(p.mods)]).target;
  const test = resolveRolledTest(p.roll, target);
  const out = { applied: true, prone, test: { target, success: test.success, dos: test.dos, dof: test.dof } };
  if (!test.success) out.stun = { kind: "stun", duration: { rounds: test.dof }, source: "concussive" };
  return out;
}

/**
 * «Шоковое» (п. 7): `hit` ∧ `received ≥ 1` (п. 0 — полученный урон после шагов 1 и 1а конвейера
 * CRITICAL, до поглощения временными ранами; D-133 «в»/«г», D-134 «в») ∧ `stun ∉ immune` → средний
 * (+0) тест Выносливости [Ц7]; провал → `stun { duration: rounds(dof) }`. Каждое попадание —
 * отдельный тест (D-096 «д»).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, received, t, immune?, mods?, roll }`
 * @returns {{applied: boolean, test?: object, stun?: object}}
 * @throws {RangeError} вход не по контракту
 */
export function shockingHit(p = {}) {
  p = optionalObject(p, "shockingHit"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  const received = p.hit ? isInt(p.received, "received", 0) : 0; // D-135: у не-hit received не читается
  if (!p.hit || received < 1) return { applied: false }; // [Ц7]: только при полученном уроне ≥ 1 (D-133)
  if (optionalArray(p.immune, "p.immune").includes("stun")) return { applied: false, immune: true }; // [Ц12] // Q-263 (C-069): immune null — RangeError, отсутствие — []
  const target = testTarget(p.t, [0, ...modValues(p.mods)]).target;
  const test = resolveRolledTest(p.roll, target);
  const out = { applied: true, test: { target, success: test.success, dos: test.dos, dof: test.dof } };
  if (!test.success) out.stun = { kind: "stun", duration: { rounds: test.dof }, source: "shocking" };
  return out;
}

/* ───────────── п. 8: «Опутывающее (X)» ───────────── */

/**
 * «Опутывающее (X)» (п. 8): `hit` ∧ `snare ∉ immune` → тест Ловкости `−10·X` [Ц8]; провал →
 * `immobilised { x, source }`. Урон не нужен (болас, лассо). Уже обездвиженная (D-100 «е»): новый
 * тест; провал — состояние одно, `x = max(x, X)`; успех — без изменений. Пока обездвижена —
 * `target.helpless` (CIRCUMSTANCES п. 5).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ hit, x, ag, immune?, mods?, roll, existingImmobilised?, source? }`
 * @returns {{applied: boolean, test?: object, immobilised?: object|null}}
 * @throws {RangeError} вход не по контракту
 */
export function snareHit(p = {}) {
  p = optionalObject(p, "snareHit"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  isBool(p.hit, "hit");
  const x = isInt(p.x, "x", 0);
  if (!p.hit) return { applied: false, immobilised: p.existingImmobilised ?? null };
  if (optionalArray(p.immune, "p.immune").includes("snare")) return { applied: false, immune: true, immobilised: p.existingImmobilised ?? null }; // Q-263 (C-069): immune null — RangeError, отсутствие — []
  const target = testTarget(p.ag, [-10 * x, ...modValues(p.mods)]).target;
  const test = resolveRolledTest(p.roll, target);
  if (test.success) return { applied: true, test: { target, success: true, dos: test.dos, dof: 0 }, immobilised: p.existingImmobilised ?? null };
  const ex = p.existingImmobilised;
  if (ex) return { applied: true, test: { target, success: false, dos: 0, dof: test.dof }, immobilised: { ...ex, x: Math.max(ex.x, x) } }; // D-100 «е»
  return {
    applied: true,
    test: { target, success: false, dos: 0, dof: test.dof },
    immobilised: { x, source: p.source ?? "weapon", duration: "untilFreed", helpless: true },
  };
}

/**
 * Попытка освободиться (п. 8, [Ц8], D-098 «г»): тест Силы **или** Ловкости (на выбор) с тем же
 * `−10·X`; попытка — полное действие, одна за ход; успех снимает состояние.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ immobilised: {x, …}|null, attempt: 'str'|'ag', char, roll, attemptsThisTurn? }`
 * @returns {{freed: boolean, immobilised: object|null, test?: object}}
 * @throws {RangeError} второй попытки за ход нет; вид теста вне `str|ag`
 */
export function snareEscape(p = {}) {
  p = optionalObject(p, "snareEscape"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (isInt(p.attemptsThisTurn ?? 0, "attemptsThisTurn", 0) >= 1) fail("попытка освободиться — полное действие, одна за ход (D-098 «г»)");
  if (p.attempt !== "str" && p.attempt !== "ag") fail(`attempt: ${p.attempt} (str | ag)`);
  const im = p.immobilised;
  if (!im) return { freed: false, immobilised: null };
  const target = testTarget(p.char, [-10 * isInt(im.x, "immobilised.x", 0)]).target;
  const test = resolveRolledTest(p.roll, target);
  if (test.success) return { freed: true, immobilised: null, test: { target, success: true, dos: test.dos, dof: 0 } };
  return { freed: false, immobilised: im, test: { target, success: false, dos: 0, dof: test.dof } };
}

/**
 * Ход обездвиженного (п. 8): никаких действий, кроме попыток освободиться — свободные действия и
 * реакции запрещены («никаких действий», [Ц8]).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ immobilised: {x, …}|null, action: 'escapeAttempt'|string }`
 * @returns {{ok: boolean}}
 * @throws {RangeError} действие — не попытка освободиться
 */
export function snareTurnAction(p = {}) {
  p = optionalObject(p, "snareTurnAction"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  if (!p.immobilised) return { ok: true };
  if (p.action !== "escapeAttempt") fail(`обездвиженному разрешены только попытки освободиться, получено: ${p.action} [Ц8]`);
  return { ok: true };
}

/* ───────────── п. 9: «Освященное» ───────────── */

/**
 * БВ цели против «Освященного» (п. 9, [Ц9][Ц11]): флаг `sanctified` известен **до** броска урона и
 * передаётся **до** шага 4 (п. 1.4, ревью Q-104) — «Демоническое (X)» прибавку к БВ не применяет.
 * Флаг для фильтров CRITICAL п. 6 — `attack.sanctified` (`critical-effects.filterCritEffects`).
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} p `{ tb, demonic, sanctified }` — `tb` — БВ из характеристики цели (до прибавки)
 * @returns {{tb: number}}
 * @throws {RangeError} `tb`/`demonic` не целые
 */
export function holyTb(p = {}) {
  p = optionalObject(p, "holyTb"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const tb = isInt(p.tb, "tb", -10000, 10000);
  const demonic = isInt(p.demonic ?? 0, "demonic", 0);
  return { tb: p.sanctified === true ? tb : tb + demonic }; // [Ц11]: прибавка не применяется
}

/* ───────────── п. 1: порядок для одного попадания ───────────── */

const isDeathEffect = (e) => e?.kind === "death";

/**
 * Порядок для одного попадания (п. 1): урон и критический эффект строки записываются **до** тестов
 * особенностей (усталость крита влияет на цель теста, кейс 28m); «Токсичное» (п. 3) — до тестов
 * пп. 4–7; если цель погибла на шаге 1 или от доп. урона п. 3, остальные тесты не проводятся
 * (мёртвым состояния не нужны). Особенности — по пп. 2–8: «Калечащее» (наложение состояния),
 * «Токсичное», «Огненное», «Галлюциногенное», «Оглушающее», «Шоковое», «Опутывающее».
 * «Освященное» (п. 9) — не пост-уронный эффект: флаг передаётся до шага 1 вызывающей стороной.
 * `ctx.received` (D-134 «в»; ревью Q-203 B7, Q-204 B5) — полученный урон этого попадания от
 * `OW-COMBAT-CRITICAL` п. 0 (`n` после шагов 1 и 1а, до поглощения временными ранами): порог
 * пп. 2, 3, 7 — обязателен (целое ≥ 0) при `crippling`, `toxic` или `shocking` у **достигшего**
 * попадания (`hit`), у не-hit не читается (D-135); иначе `RangeError`. Если урон записывается здесь
 * (`ctx.wounds` + `ctx.n`), шаги 1а/1б выполняет внутренний конвейер (`ctx.target` — медальон и
 * временные раны), и `received` берётся из него. Из `dealt` и флагов не выводится.
 * Носителей порога два, по умолчанию `received` (D-136 «г», Q-207 O2): `received` — «Калечащее»,
 * «Токсичное», «Шоковое» (пп. 2, 3, 7 — пороги «получил урон / рану»); `dealt` — только
 * «Оглушающее» (п. 6): условия теста по урону **нет** (тест у достигшего попадания независимо
 * от урона, даже при `dealt = 0`, если `stun ∉ immune`; при иммунитете теста нет, но порог
 * сбивания проверяется — кейс 36), `dealt` обязателен для **порога сбивания** `dealt > sb`
 * (Q-188 O1, ревью Q-209 O2, Q-210 B3).
 * `ctx.dealt` — фактический урон после брони и БВ: обязателен только для «Оглушающего» (порог
 * сбивания `dealt > sb`, `concussive` — Q-188 O1); без него — `RangeError`.
 * @rule OW-COMBAT-QUALITY-ONHIT
 * @param {object} ctx `{ hit, zone, damageType, wounds?, n?, received?, target?, dealt?, applicationId?,
 *   features: {crippling?: {x, source?}, toxic?: {x, roll, damageRoll?, toxicOverride?},
 *   flame?: {t, roll?, autoIgnite?, burning?, source?, mods?}, hallucinogenic?: {x, roll, …},
 *   concussive?: {x, dealt, sb, roll}, shocking?: {roll}, snare?: {x, roll, source?}},
 *   t, immune?, mods?, ...}` — характеристики цели (`t` — текущая, с учётом модификаторов);
 *   `target` — `{ firstDamageGuard?, tempWounds? }` для внутреннего конвейера записи;
 *   `t` корректируется усталостью крит. эффекта строки (п. 1, кейс 28m)
 * @returns {object} запись урона, эффекты крита и результаты каждого теста; `received` —
 * полученный урон внутреннего конвейера записи (есть при `wounds` + `n`)
 * @throws {RangeError} вход не по контракту
 */
export function applyOnHit(ctx = {}) {
  ctx = optionalObject(ctx, "applyOnHit"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const hit = typeof ctx.hit === "boolean" ? ctx.hit : hitFlag(ctx);
  const out = { hit };
  if (!hit) return out; // пп. 2–8 по не-hit не срабатывают (ревью Q-160)
  isInt(ctx.n ?? 0, "n", 0);
  let t = isInt(ctx.t, "t", -10000, 10000);
  const immune = optionalArray(ctx.immune, "ctx.immune"); // Q-269 R5/C-078: null — RangeError, отсутствие — []
  let recReceived; // received из внутреннего конвейера записи (шаги 1/1а/1б CRITICAL п. 0)
  if (ctx.wounds && ctx.n !== undefined) {
    // шаг 1: урон записывается (OW-CHAR-WOUNDS, CRITICAL п. 0), включая крит. эффект строки; шаги 1а/1б —
    // медальон и временные раны цели (D-132), выход received — порог пп. 2, 3, 7 (D-134 «в»)
    const rec = resolveHitDamage({ wounds: ctx.wounds, n: ctx.n, attack: { kind: ctx.attackKind ?? "other", damageType: ctx.damageType, zone: ctx.zone }, target: ctx.target });
    recReceived = rec.received;
    out.received = rec.received;
    out.recorded = { normal: rec.normal, overflow: rec.overflow, critAdded: rec.critAdded };
    out.wounds = rec.wounds;
    if (rec.effect) {
      const effects = critRowEffects({ tableId: rec.effect.tableId, row: rec.effect.row, applicationId: ctx.applicationId ?? "onhit" }, { zone: ctx.zone });
      out.critEffects = effects;
      for (const e of effects) {
        if (e.kind === "fatigue" && typeof e.amount === "number") t += FATIGUE_PENALTY * e.amount; // записано до тестов (28m)
        if (isDeathEffect(e)) { out.dead = true; return out; } // п. 1.3: мёртвым состояния не нужны
      }
    }
  }
  const f = ctx.features ?? {};
  const reqDealt = () => isInt(ctx.dealt, "dealt", 0); // Q-188 O1 (Q-209 O2): условия теста по урону у «Оглушающего» нет — dealt обязателен для порога сбивания dealt > sb
  // D-134 «в»: порог пп. 2, 3, 7 — вход received от CRITICAL п. 0 (или выход внутреннего шага записи);
  // обязателен при достигшем попадании (hit), у не-hit не читается (D-135)
  const reqReceived = () => {
    if (ctx.received !== undefined) return isInt(ctx.received, "received", 0);
    if (recReceived !== undefined) return recReceived;
    return fail("received обязателен (порог полученного урона пп. 2/3/7, D-134 «в»)");
  };
  if (f.crippling !== undefined) out.crippled = applyCrippled({ hit, received: reqReceived(), x: f.crippling.x, zone: ctx.zone, source: f.crippling.source, existing: ctx.existingCrippled }).crippled;
  if (f.toxic !== undefined) {
    out.toxic = toxicHit({ hit, received: reqReceived(), x: f.toxic.x, t, immune, mods: ctx.mods, roll: f.toxic.roll, damageRoll: f.toxic.damageRoll, wounds: ctx.wounds, damageType: ctx.damageType, zone: ctx.zone, toxicOverride: f.toxic.toxicOverride });
    if (out.toxic.applied && out.toxic.wounds && out.toxic.effect) {
      // крит. эффект доп. урона «Токсичного»: усталость — до пп. 4–7; смерть — остальные тесты не проводятся
      const effects = critRowEffects({ tableId: out.toxic.effect.tableId, row: out.toxic.effect.row, applicationId: ctx.applicationId ?? "onhit-toxic" }, { zone: out.toxic.zone ?? ctx.zone });
      out.toxic.critEffects = effects;
      for (const e of effects) {
        if (e.kind === "fatigue" && typeof e.amount === "number") t += FATIGUE_PENALTY * e.amount;
        if (isDeathEffect(e)) { out.dead = true; return out; }
      }
    }
  }
  if (f.flame !== undefined) out.flame = flameIgnite({ hit, flame: true, t, immune, mods: ctx.mods, roll: f.flame.roll, autoIgnite: f.flame.autoIgnite, burning: f.flame.burning, since: f.flame.since, source: f.flame.source, vehicle: f.flame.vehicle });
  if (f.flame?.vehicle === true) out.vehicleFireTest = vehicleFireTest({ hit, flame: true, armourFacing: f.flame.armourFacing }).vehicleFireTest;
  if (f.hallucinogenic !== undefined) out.hallucinogenic = hallucinogenicHit({ hit, x: f.hallucinogenic.x, t, immune, mods: ctx.mods, breathing: f.hallucinogenic.breathing, quality: f.hallucinogenic.quality, hitGas: f.hallucinogenic.hitGas, roll: f.hallucinogenic.roll, rerollRoll: f.hallucinogenic.rerollRoll, tableRoll: f.hallucinogenic.tableRoll, existingHallucination: f.hallucinogenic.existingHallucination, stateId: f.hallucinogenic.stateId });
  if (f.concussive !== undefined) out.concussive = concussiveHit({ hit, x: f.concussive.x, dealt: f.concussive.dealt ?? reqDealt(), sb: f.concussive.sb, t, immune, mods: ctx.mods, roll: f.concussive.roll });
  if (f.shocking !== undefined) out.shocking = shockingHit({ hit, received: reqReceived(), t, immune, mods: ctx.mods, roll: f.shocking.roll });
  if (f.snare !== undefined) out.snare = snareHit({ hit, x: f.snare.x, ag: f.snare.ag ?? t, immune, mods: ctx.mods, roll: f.snare.roll, existingImmobilised: f.snare.existingImmobilised, source: f.snare.source });
  return out;
}
