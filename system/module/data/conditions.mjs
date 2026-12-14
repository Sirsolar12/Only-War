/**
 * OW-COMBAT-CONDITIONS — состояния персонажа: кровотечение, слепота/глухота, бесполезные конечности
 * и риск их потери, ампутация, падение, удушье, вакуум, потеря сознания (карточка
 * `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md`, снимок 5711117). Экземпляры эффектов создаёт
 * `OW-COMBAT-CRITICAL` (`critical-effects.mjs`, `crit-rows.mjs` — `critRowEffects` с
 * `origin.applicationId`); здесь — что состояния делают и как снимаются. Урон состояний маршрутизируется
 * по `OW-COMBAT-CRITICAL` п. 0 (`wounds.mjs` splitDamage, `critical.mjs` critTable), броня состояний
 * (падение — «никакая, БВ вычитается»; вакуум — «ни броня, ни БВ») учитывается здесь. Огонь —
 * `OW-COMBAT-FIRE` (вход вызывающей стороны). Все функции чистые; ошибки данных — `RangeError`.
 */
import { testTarget } from "../dice/modifiers.mjs";
import { resolveRolledTest, resolveForcedTest } from "../dice/auto.mjs";
import { d5FromD10, splitDamage, assertWounds } from "./wounds.mjs";
import { critIncrement, critTable } from "./critical.mjs";
import { critRowEffects } from "./crit-rows.mjs";
import { skillTestTarget } from "./skills.mjs";
import { applyFatigue } from "./fatigue.mjs";
import { zoneForNumber } from "./hit-location.mjs";
import { characteristicBonus } from "./characteristics.mjs";
import { requireRecord, requireArray, requireObject, optionalObject, optionalArray, optionalBool, show } from "./validate.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const intGE = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) fail(`${name}: ${show(v)} — целое ≥ ${min}`);
  return v;
};
const numGE = (v, name, min = 0) => {
  if (typeof v !== "number" || !Number.isFinite(v) || v < min) fail(`${name}: ${show(v)} — число ≥ ${min}`);
  return v;
};
const numArray = (v, name) => {
  const a = optionalArray(v, name);
  for (const [i, m] of a.entries()) numGE(m, `${name}[${i}]`, -Infinity); // D-152 (находка фаззера C-088): элементы — числа
  return a;
};
const num = (v, name) => {
  if (typeof v !== "number" || !Number.isFinite(v)) fail(`${name}: ${show(v)} — конечное число (отсчёт часов: раунды/минуты)`);
  return v;
};
const int100 = (v, name) => {
  intGE(v, name, 1);
  if (v > 100) fail(`${name}: ${show(v)} — целое 1–100`);
  return v;
};
const d10face = (v, name) => intGE(v, name, 1) > 10 ? fail(`${name}: ${show(v)} — грань к10 1–10`) : v;
const optBool = (v, name) => {
  if (v !== undefined && typeof v !== "boolean") fail(`${name}: ${show(v)} — требуется boolean`);
  return v === true;
};

/* ───────────── п. 0: иммунитеты ───────────── */

/**
 * Иммунитет к состоянию (п. 0): `immune[]` — из особенностей, мутаций, снаряжения
 * (`breath` — «Машина»/«Неумирающее», `vacuum` — то же, `bleeding` — мутация).
 * @rule OW-COMBAT-CONDITIONS
 * @internal
 * @param {string[]} immune
 * @param {string} kind
 * @returns {boolean}
 */
/** Форма состояния breathHold (п. 6) — то, что возвращают startBreathHold/breathHoldTick (Q-269/C-077). */
function assertBreathHoldState(s, name = "state") {
  if (!s || typeof s !== "object" || Array.isArray(s) || s.kind !== "breathHold") fail(`${name}: состояние breathHold (п. 6)`);
  if (s.mode !== "conserve" && s.mode !== "active") fail(`${name}.mode: ${show(s.mode)} вне conserve|active`);
  if (!Number.isInteger(s.t) || s.t < 0) fail(`${name}.t — целое ≥ 0`);
  if (!Number.isInteger(s.tb) || s.tb < 1) fail(`${name}.tb — целое ≥ 1`);
  if (!Number.isInteger(s.limit) || s.limit < 1) fail(`${name}.limit — целое ≥ 1`);
  if (typeof s.spent !== "number" || !Number.isFinite(s.spent) || s.spent < 0) fail(`${name}.spent — число ≥ 0`);
  if (typeof s.oxygen !== "boolean") fail(`${name}.oxygen — boolean`); // Q-269/C-077: обязательное поле состояния (п. 6)
  if (s.start !== undefined && typeof s.start !== "number") fail(`${name}.start — число`);
  return s;
}

/** Форма origin строки крита (OW-COMBAT-CRITICAL п. 4): `{tableId, row, applicationId}` (Q-269/C-077). */
function assertOrigin(origin, name = "origin") {
  if (!origin || typeof origin !== "object" || Array.isArray(origin)) fail(`${name}: запись { tableId, row, applicationId }`);
  if (typeof origin.tableId !== "string" || origin.tableId.length === 0) fail(`${name}.tableId: непустая строка`);
  if (!Number.isInteger(origin.row) || origin.row < 1) fail(`${name}.row — целое ≥ 1`);
  if (typeof origin.applicationId !== "string" || origin.applicationId.length === 0) fail(`${name}.applicationId: непустая строка`);
  return origin;
}

/** Форма экземпляра состояния в `instances` (п. 0/1): запись с `kind`; у bleeding — source/origin (Q-269/C-077). */
function assertInstance(x, name) {
  if (!x || typeof x !== "object" || Array.isArray(x) || typeof x.kind !== "string" || x.kind.length === 0) {
    fail(`${name}: запись с непустым kind`); // Q-269/C-077: null/декорированный массив — RangeError
  }
  if (x.kind === "bleeding") {
    if (typeof x.source !== "string" || x.source.length === 0) fail(`${name}.source: непустая строка`); // Q-269/C-077: обязателен (п. 4 CRITICAL)
    assertOrigin(x.origin, `${name}.origin`); // Q-269/C-077: обязателен (п. 4.1 — дедуп по applicationId)
  }
  return x;
}

function hasImmunity(immune, kind) {
  if (!Array.isArray(immune)) fail("immune: требуется массив");
  for (const k of immune) if (typeof k !== "string" || k.length === 0) fail("immune[]: непустые строки"); // Q-269/C-077: форма заданного (D-149)
  return immune.includes(kind);
}

/**
 * Происхождение эффекта строки (OW-COMBAT-CRITICAL п. 4): `applicationId` выдаёт вызывающая
 * сторона; здесь форма читается (дедуп bleeding по applicationId, п. 4.1).
 * @typedef {{tableId: string, row: number, applicationId: string}} Origin
 */
/**
 * Эффект bleeding для наложения (п. 1): `source`/`origin` — при заданном (п. 4 CRITICAL).
 * @typedef {{kind: 'bleeding', source?: string, origin?: Origin}} BleedingEffect
 */
/**
 * Экземпляр состояния в `instances` (п. 0/1): для `kind: 'bleeding'` код требует `source` и
 * `origin` (п. 4 CRITICAL); набор `kind` не закрыт — обычное объединение (D-154 п. 4).
 * @typedef {{kind: 'bleeding', source: string, origin: Origin}|{kind: string}} Instance
 */
/**
 * Состояние задержки дыхания (п. 6) — то, что возвращают `startBreathHold`/`breathHoldTick`.
 * @typedef {{kind: 'breathHold', mode: 'conserve'|'active', t: number, tb: number, limit: number, spent: number, oxygen: boolean, start?: number}} BreathHoldState
 */
/**
 * Состояние вакуума (п. 7) — то, что возвращает `startVacuum`.
 * @typedef {{kind: 'vacuum', mode: 'sudden'|'gradual', t: number, tb: number, since: number, openSpace: boolean}} VacuumState
 */
/**
 * Эффект строки `limbLossTest` (п. 3): `part` — если проверяли часть, иначе конечность зоны.
 * @typedef {{kind: 'limbLossTest', limb: string, part?: string, mod?: number, origin?: Origin}} LimbLossTestEffect
 */
/**
 * Эффект строки `limbLossProcedure` (п. 4).
 * @typedef {{kind: 'limbLossProcedure', limb: string, part?: string, origin?: Origin}} LimbLossProcedureEffect
 */
/**
 * Эффект ампутации для `amputationSide` (п. 4): `limb` — конечность, `hit` или `null`
 * (головные части); `zone` — зона попадания строки (для `limb: 'hit'`).
 * @typedef {{limb?: string|null, zone?: string|null}} AmputationSideEffect
 */

/* ───────────── п. 1: кровотечение ───────────── */

/**
 * Остановка кровотечения (п. 1.1–1.2, D-106 «а»/«б»): тест «Медики» — самопомощь (своё ход,
 * без затраты действия, в сознании): −10, если других действий в ходу не было, −30, если были;
 * помощь другого (полное действие, в контакте): −10. Перевязочный пакет +30 и прочие модификаторы —
 * `modifiers` вызывающей стороны. Успех → `stopBleeding` (п. 1.3: снимаются все экземпляры —
 * `stopAllBleeding`). Предел ±60 — D-016.
 * @rule OW-COMBAT-CONDITIONS
 * @see Only War — Книга правил/08 Бой/Состояния/Кровотечение.md — с. 256: трудный (−10) / очень сложный (−30) тест
 * @param {{characteristic: number, rank?: number, modifiers?: number[], roll: number,
 *   self?: boolean, acted?: boolean}} ctx
 * @returns {{target: number, success: boolean, dos: number, dof: number, stopBleeding: boolean}}
 * @throws {RangeError} вход не по контракту
 */
export function bleedingHelp(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const { characteristic, roll, self, acted } = ctx;
  intGE(characteristic, "characteristic");
  int100(roll, "roll");
  optionalBool(ctx.self, "ctx.self"); // Q-269 R2/C-077: флаги — boolean при заданном (null — RangeError)
  optionalBool(ctx.acted, "ctx.acted");
  const rank0 = ctx.rank === undefined ? 1 : intGE(ctx.rank, "rank", 0);
  if (rank0 > 4) fail(`rank: ${rank0} — целое 0–4`);
  const mods = [...numArray(ctx.modifiers, "ctx.modifiers")];
  if (self === true) mods.push(acted === true ? -30 : -10); // [Ц1], D-106 «а»
  else mods.push(-10); // D-106 «б»
  const target = skillTestTarget(characteristic, rank0, mods).target;
  const test = resolveRolledTest(roll, target);
  return { target, success: test.success, dos: test.dos, dof: test.dof, stopBleeding: test.success };
}

/**
 * Бросок смерти от кровотечения (п. 1.4, D-106 «а»): в конце хода пострадавшего, если кровотечение
 * не остановлено, к100; 01–10 → смерть (`OW-COMBAT-CRITICAL` п. 7). «Крепкий орешек» [Ц3]: два к100,
 * смерть — только если оба 01–10. Один бросок в раунд независимо от числа экземпляров;
 * `skipBleedRoll` (приказ полевых хирургеонов) — броска нет.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{rolls: number[], dieHard?: boolean, skipBleedRoll?: boolean}|{rolls?: number[], dieHard?: boolean, skipBleedRoll: true}} ctx
 * @returns {{rolled: boolean, died: boolean}}
 * @throws {RangeError} броски не к100; «Крепкий орешек» без двух бросков
 */
export function bleedingDeathRoll(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  optionalBool(ctx.skipBleedRoll, "ctx.skipBleedRoll"); // Q-269 R2/C-077: boolean при заданном
  const rolls = ctx.rolls;
  if (rolls !== undefined) { // форма заданного — до веток (D-149, D-152 п. 2: «до ранних возвратов»)
    if (!Array.isArray(rolls) || rolls.length === 0) fail("rolls: непустой массив бросков к100");
    for (const [i, r] of rolls.entries()) int100(r, `rolls[${i}]`);
  }
  if (ctx.skipBleedRoll === true) return { rolled: false, died: false };
  if (rolls === undefined) fail("rolls: непустой массив бросков к100"); // ветка без skip — бросок обязателен
  const dieHard = optBool(ctx.dieHard, "dieHard");
  if (dieHard && rolls.length !== 2) fail("dieHard: нужны два броска («Крепкий орешек») [Ц3]");
  const died = dieHard ? rolls.every((r) => r <= 10) : rolls.some((r) => r <= 10);
  return { rolled: true, died };
}

/* ───────────── п. 4.1: экземпляры bleeding и недублирование ───────────── */

/**
 * Наложение кровотечения с недублированием (п. 4.1, ревью Q-138/Q-141/Q-145): `effect` — наложенный
 * эффект `{ kind: 'bleeding', source?, origin? }` (для прямой ампутации — `bleedingOfEffect`).
 * Иммунитет `bleeding` (п. 0) — не накладывается. Эффект с крит-происхождением (`origin.applicationId`)
 * не создаёт экземпляра, если в момент наложения действует bleeding с тем же `origin.applicationId`
 * (конкретное применение строки; ампутационное и явное bleeding строки, в любом порядке; surgical —
 * с origin исходной строки); иначе — новый независимый экземпляр. Без крит-происхождения (психосила,
 * москиты, «Кровопийца») — всегда новый экземпляр. `instances` — список действующих экземпляров.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{instances?: Array<Instance>, effect: BleedingEffect, immune?: string[]}} ctx
 * @returns {{instances: Array<Instance>, applied: boolean}}
 * @throws {RangeError} `effect` не bleeding; экземпляры не массив
 */
export function applyBleeding(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const effect = optionalObject(ctx.effect, "ctx.effect"); // Q-269 R2/C-077: effect — запись (JSDoc object), декорированный массив — RangeError
  if (effect.kind !== "bleeding") fail(`effect: kind должен быть bleeding: ${show(effect?.kind)}`);
  if (effect.source !== undefined && (typeof effect.source !== "string" || effect.source.length === 0)) fail("effect.source: непустая строка"); // Q-269/C-077 (D-149)
  if (effect.origin !== undefined) assertOrigin(effect.origin, "effect.origin"); // Q-269/C-077: форма origin (D-146: null — RangeError)
  const instances = [...optionalArray(ctx.instances, "ctx.instances")].map((x, i) => assertInstance(x, `instances[${i}]`)); // Q-269/C-077: форма элементов (D-149); копия — вход не мутируется (R1)
  if (hasImmunity(optionalArray(ctx.immune, "ctx.immune"), "bleeding")) return { instances, applied: false }; // п. 0
  const appId = effect.origin?.applicationId;
  if (appId !== undefined && instances.some((i) => i?.origin?.applicationId === appId)) {
    return { instances, applied: false }; // то же применение строки — дубля нет
  }
  instances.push(effect);
  return { instances, applied: true };
}

/**
 * Кровотечение от потери части (п. 4.1): bleeding эффекта строки, наложившей потерю
 * (`amputation`/`limbLossProcedure` — тот же `origin`).
 * @rule OW-COMBAT-CONDITIONS
 * @internal
 * @param {{kind?: string, source?: string, origin?: Origin}} effect
 * @returns {{kind: 'bleeding', source: string, origin?: Origin}}
 */
export function bleedingOfEffect(effect) {
  effect = requireRecord(effect, "effect"); // Q-263 (C-068): null/массив — RangeError
  if (effect.kind !== undefined && (typeof effect.kind !== "string" || effect.kind.length === 0)) fail(`kind: непустая строка: ${show(effect.kind)}`); // D-149/D-152 (находка фаззера C-088)
  if (effect.source !== undefined && (typeof effect.source !== "string" || effect.source.length === 0)) fail("effect.source: непустая строка"); // Q-269/C-077 (D-146): null ≠ "crit"
  if (effect.origin !== undefined) assertOrigin(effect.origin, "effect.origin"); // Q-269/C-077 (D-146): null — RangeError
  return { kind: "bleeding", source: effect.source ?? "crit", ...(effect.origin ? { origin: effect.origin } : {}) };
}

/**
 * Остановка кровотечения (п. 1.3): снимаются все экземпляры (одно состояние — одна перевязка).
 * @rule OW-COMBAT-CONDITIONS
 * @param {Array<{kind?: string, source?: string, origin?: Origin}>} instances
 * @returns {Array<{kind?: string, source?: string, origin?: Origin}>} пустой список
 * @throws {RangeError} экземпляры не массив
 */
export function stopAllBleeding(instances) {
  requireArray(instances, "instances"); // Q-263 (C-068): null/запись — RangeError
  // D-152 (находка фаззера C-088): форма элементов — запись; kind/source — строки при заданных
  for (const [i, x] of instances.entries()) {
    if (!x || typeof x !== "object" || Array.isArray(x)) fail(`instances[${i}]: запись`);
    if (x.kind !== undefined && (typeof x.kind !== "string" || x.kind.length === 0)) fail(`instances[${i}].kind: непустая строка: ${show(x.kind)}`);
    if (x.source !== undefined && (typeof x.source !== "string" || x.source.length === 0)) fail(`instances[${i}].source: непустая строка: ${show(x.source)}`);
    if (x.origin !== undefined) assertOrigin(x.origin, `instances[${i}].origin`);
  }
  return [];
}

/* ───────────── п. 2: слепота и глухота ───────────── */

/**
 * Слепота (п. 2, [Ц4]): тесты ДБ и тесты с тегом `sightBased` — автопровал без броска
 * (`OW-CORE-AUTO-SUCCESS-FAILURE`); ББ и `sightAided` — −30, с «Боем вслепую» [Ц23] (D-130 «в»,
 * B-039) при атаке оружием ближнего боя — ополовиненное с округлением вверх **−15** (`blindFighting`
 * и `meleeAttack` — bool; «Парирование» и прочие тесты ББ — по-прежнему −30, кейс 2g). Штраф темноты
 * к слепому не применяется (D-131 «б» — `self.blind` в CIRCUMSTANCES п. 4.3, кейс 2h). Тег — от карточки умения.
 * Оба входа `blindFighting` / `meleeAttack` необязательны (по умолчанию `false`); заданное
 * не-boolean значение (в т. ч. `null`) — `RangeError`, как у `self.blind` (B-057, кейс 2i).
 * @rule OW-COMBAT-CONDITIONS
 * @param {{kind?: 'melee'|'ranged'|null, tag?: 'sightBased'|'sightAided'|null, base: number,
 *   blindFighting?: boolean, meleeAttack?: boolean}} ctx
 * @returns {{autoFail: boolean, target?: number, test?: object}}
 * @throws {RangeError} `base` не целое ≥ 0; `blindFighting`/`meleeAttack` заданы и не boolean
 */
export function blindnessTest(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const { kind, tag } = ctx;
  intGE(ctx.base, "base");
  // D-152 (находка фаззера C-088): значения вне JSDoc-литералов — RangeError, не «тихий» результат
  if (kind !== undefined && kind !== null && kind !== "melee" && kind !== "ranged") fail(`kind: ${show(kind)} вне melee|ranged|null`);
  if (tag !== undefined && tag !== null && tag !== "sightBased" && tag !== "sightAided") fail(`tag: ${show(tag)} вне sightBased|sightAided|null`);
  for (const [name, v] of [["blindFighting", ctx.blindFighting], ["meleeAttack", ctx.meleeAttack]]) {
    if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${show(v)}`);
  }
  const autoFail = kind === "ranged" || tag === "sightBased";
  if (autoFail) return { autoFail: true, test: resolveForcedTest({ success: false }) };
  // «Бой вслепую» [Ц23] (D-130 «в», B-039): только атака оружием ближнего боя (meleeAttack —
  // не «Парирование» и не прочие тесты ББ) — −30 ополовинивается с округлением вверх: −15 (2g)
  const mod = ctx.blindFighting === true && ctx.meleeAttack === true ? -15 : -30;
  return { autoFail: false, target: testTarget(ctx.base, [mod]).target }; // [Ц4]
}

/**
 * Глухота (п. 2, [Ц5]): тесты с тегом `hearingBased` — автопровал; остальное — без изменений.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{tag?: 'hearingBased'|null}} [ctx]
 * @returns {{autoFail: boolean, test?: object}}
 */
export function deafnessTest(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): null/массив — RangeError; без аргумента — {} (закреплено tests/rules: «без ctx — прежнее поведение»)
  if (ctx.tag !== undefined && ctx.tag !== null && ctx.tag !== "hearingBased") fail(`tag: ${show(ctx.tag)} вне hearingBased|null`); // вне JSDoc-литерала — RangeError
  if (ctx.tag === "hearingBased") return { autoFail: true, test: resolveForcedTest({ success: false }) };
  return { autoFail: false };
}

/* ───────────── п. 3: бесполезная конечность и риск потери ───────────── */

const PART_BY_LIMB = { rightArm: "arm", leftArm: "arm", rightLeg: "leg", leftLeg: "leg" };

/**
 * Часть конечности по умолчанию: вся конечность зоны (`arm`/`leg`) — когда строка не задаёт `part`.
 * @rule OW-COMBAT-CONDITIONS
 * @internal
 */
function defaultPart(limb) {
  const p = PART_BY_LIMB[limb];
  if (!p) fail(`limb: ${show(limb)} — конечность зоны (rightArm|leftArm|rightLeg|leftLeg)`);
  return p;
}

function assertEffect(effect) {
  if (!effect || typeof effect !== "object" || effect.kind !== "limbLossTest") {
    fail("effect: эффект limbLossTest строки крита");
  }
  if (typeof effect.limb !== "string" || effect.limb.length === 0) fail("effect.limb: конечность зоны обязательна"); // Q-269/C-077: null — RangeError
  if (effect.origin !== undefined) assertOrigin(effect.origin, "effect.origin"); // Q-269/C-077: форма origin (D-146: null — RangeError)
}

/**
 * Тест потери конечности (`limbLossTest`, п. 3, D-084 «б», [Ц6]): Выносливость + `effect.mod`
 * + бонусы (`bonuses`: помощь персонажа с «Медикой» +20, «Мастер-хирургеон» +20), предел ±60 (D-016).
 * Успех → `limbUseless { limb, part, duration: weeks(1к5+1) }` (часть — та, которую проверяли, или
 * вся конечность зоны) + `onSuccess` строки. Провал → `limbLossProcedure { limb, part }` (операция).
 * @rule OW-COMBAT-CONDITIONS
 * @param {{effect: LimbLossTestEffect, toughness: number, modifiers?: number[], roll: number, weeksD10?: number}} ctx
 * @returns {{outcome: 'limbUseless'|'limbLossProcedure', instance?: object, procedure?: object, onSuccess?: object[], target: number}}
 * @throws {RangeError} эффект не по контракту; `weeksD10` не грань к10 при успехе
 */
export function limbLossResolve(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const effect = optionalObject(ctx.effect, "ctx.effect"); // Q-269/C-077: декорированный массив — RangeError (D-146)
  assertEffect(effect);
  intGE(ctx.toughness, "toughness");
  int100(ctx.roll, "roll");
  if (effect.mod !== undefined && !Number.isInteger(effect.mod)) fail("effect.mod: целое"); // Q-269/C-077 (D-146): null ≠ 0
  const mods = [effect.mod === undefined ? 0 : effect.mod, ...numArray(ctx.modifiers, "ctx.modifiers")];
  const target = testTarget(ctx.toughness, mods).target;
  const test = resolveRolledTest(ctx.roll, target);
  if (ctx.weeksD10 !== undefined) d10face(ctx.weeksD10, "ctx.weeksD10"); // Q-269/C-077 (D-149): форма заданного — до ветки
  if (effect.part !== undefined && (typeof effect.part !== "string" || effect.part.length === 0)) fail(`effect.part: непустая строка: ${show(effect.part)}`); // D-149/D-152 (находка фаззера C-088): null ≠ умолчание
  const part = effect.part === undefined ? defaultPart(effect.limb) : effect.part; // Q-269/C-077 (D-146): null ≠ умолчание
  if (test.success) {
    const weeksD10 = ctx.weeksD10 === undefined ? fail("weeksD10: грань к10 для 1к5+1 недель") : d10face(ctx.weeksD10, "weeksD10");
    return {
      outcome: "limbUseless",
      target,
      instance: {
        kind: "limbUseless", limb: effect.limb, part, duration: { weeks: d5FromD10(weeksD10) + 1 }, // [Ц6]
        ...(effect.origin ? { origin: effect.origin } : {}),
      },
      onSuccess: effect.onSuccess ?? [],
    };
  }
  return {
    outcome: "limbLossProcedure",
    target,
    procedure: {
      kind: "limbLossProcedure", limb: effect.limb, part,
      ...(effect.origin ? { origin: effect.origin } : {}),
    },
  };
}

/**
 * Штрафы отсутствующей (бесполезной) части на время эффекта (п. 3, ревью Q-109) — строка `part`
 * таблицы п. 4: `hand` → щит можно примотать; `arm` → нельзя; `foot` → «Уклонение» доступно;
 * `leg` → недоступно. Скорость — ÷2 вверх ([Ц12]). Держать предметы бесполезной частью нельзя.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{part: 'hand'|'arm'|'foot'|'leg', dominantHand?: boolean, halfMove?: number}} ctx
 * @returns {{twoHandsTests?: number, twoHandedWeapon?: boolean, strapShield?: boolean, wsPenalty?: number,
 *   halfMove?: number, moveActions?: number, mobilityTests?: number, evasion?: boolean}}
 * @throws {RangeError} `part` вне множества; `halfMove` не число ≥ 0 для foot/leg
 */
export function uselessLimbPenalties(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const { part } = ctx;
  if (!["hand", "arm", "foot", "leg"].includes(part)) fail(`part: ${show(part)} вне hand|arm|foot|leg`);
  const dominant = optBool(ctx.dominantHand, "dominantHand");
  if (ctx.halfMove !== undefined) numGE(ctx.halfMove, "halfMove"); // Q-269/C-077 (D-149): форма заданного — до ветки
  if (part === "hand" || part === "arm") {
    return {
      twoHandsTests: -20, // [Ц9]
      twoHandedWeapon: false,
      strapShield: part === "hand", // [Ц9] против [Ц10]
      ...(dominant ? { wsPenalty: -20 } : {}),
    };
  }
  const halfMove = numGE(ctx.halfMove, "halfMove");
  const base = { halfMove: Math.ceil(halfMove / 2), moveActions: -20, mobilityTests: -20 }; // [Ц12]
  return part === "foot" ? { ...base, evasion: true } : { ...base, evasion: false }; // [Ц12] против [Ц13]
}

/* ───────────── п. 3 / п. 4: операция и ампутация ───────────── */

function assertProcedure(effect) {
  if (!effect || typeof effect !== "object" || Array.isArray(effect) || effect.kind !== "limbLossProcedure") {
    fail("effect: эффект limbLossProcedure (п. 3)"); // Q-269/C-077: декорированный массив — RangeError (D-146)
  }
  if (typeof effect.limb !== "string" || effect.limb.length === 0) fail("effect.limb: конечность зоны обязательна"); // Q-269/C-077: null — RangeError
  if (effect.origin !== undefined) assertOrigin(effect.origin, "effect.origin"); // Q-269/C-077: форма origin (D-146: null — RangeError)
}

/**
 * Операция (п. 3, шаги 1–4; D-114 «е», D-106 «ж», ревью Q-131): без медика — откладывается
 * (`limbUseless {…, duration: 'untilSurgery'}`, D-114 «е»). С медиком — полное действие [Ц7],
 * тест «Медики» −10 [Ц6], предел ±60. Успех → `amputation { part, surgical: true }`; провал →
 * ампутация **и** 1к10 режущего без брони и БВ в конечность [Ц6] (D-106 «ж») → `OW-COMBAT-CRITICAL`
 * п. 0: излишек — Таблица режущих критов этой конечности (`applicationId` — новое применение,
 * `critRowEffects`); праведного гнева нет (не атака). Если пациент жив после урона — шаг 4: один раз
 * bleeding с `origin` строки, создавшей операцию (недублирование — п. 4.1); умер — ничего.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{effect: LimbLossProcedureEffect, instances?: Array<Instance>, immune?: string[],
 *   medic?: {characteristic: number, rank?: number, modifiers?: number[]}, roll?: number,
 *   damageD10?: number, wounds?: import('./wounds.mjs').Wounds, applicationId?: string}} ctx
 * @returns {object} отложенная операция или результат шагов 1–4 (см. описание)
 * @throws {RangeError} эффект/вход не по контракту; ранение не по форме; `applicationId` без медика при провале
 */
export function limbLossProcedure(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const { effect } = ctx;
  assertProcedure(effect);
  if (ctx.immune !== undefined) { // форма заданного — до веток (D-149, D-152 п. 2)
    const arr = optionalArray(ctx.immune, "ctx.immune");
    for (const [i, k] of arr.entries()) if (typeof k !== "string" || k.length === 0) fail(`immune[${i}]: непустая строка: ${show(k)}`);
  }
  if (effect.part !== undefined && (typeof effect.part !== "string" || effect.part.length === 0)) fail("effect.part: непустая строка"); // Q-269/C-077 (D-146): null ≠ умолчание
  const part = effect.part === undefined ? defaultPart(effect.limb) : effect.part;
  const medic = ctx.medic === undefined ? undefined : optionalObject(ctx.medic, "ctx.medic"); // Q-269 R2/C-077: medic? — запись; null — RangeError (D-146), не отсутствие
  if (medic === undefined) { // D-114 «е»: операция откладывается
    return {
      deferred: true,
      limbUseless: {
        kind: "limbUseless", limb: effect.limb, part, duration: "untilSurgery",
        ...(effect.origin ? { origin: effect.origin } : {}),
      },
      instances: optionalArray(ctx.instances, "ctx.instances"), // ампутации и нового кровотечения пока нет
    };
  }
  int100(ctx.roll, "roll");
  intGE(medic.characteristic, "medic.characteristic");
  const rank = medic.rank === undefined ? 1 : intGE(medic.rank, "medic.rank", 0);
  if (rank > 4) fail(`medic.rank: ${rank} — целое 0–4`);
  const target = skillTestTarget(medic.characteristic, rank, [-10, ...numArray(medic.modifiers, "medic.modifiers")]).target; // [Ц6]
  const test = resolveRolledTest(ctx.roll, target);
  const amputation = { part, side: amputationSide(effect), surgical: true }; // сторона — из limb эффекта (ревью Q-170)
  if (test.success) {
    // шаг 4: пациент жив (урона нет) → один раз bleeding (п. 4.1)
    const { instances, applied } = applyBleeding({
      instances: optionalArray(ctx.instances, "ctx.instances"),
      effect: bleedingOfEffect(effect),
      immune: optionalArray(ctx.immune, "ctx.immune"),
    });
    return { outcome: "operated", amputation, target, instances, bleedingApplied: applied };
  }
  // шаг 3: провал → ампутация + 1к10 режущего без брони и БВ (D-106 «ж»)
  const d10 = damageD10(ctx.damageD10);
  const wounds = ctx.wounds;
  assertWounds(wounds);
  const { normal, overflow } = splitDamage(wounds, d10);
  const critAdded = critIncrement({ overflow, attack: { kind: "other" } }); // не атака — талантов нет
  const critTotal = wounds.crit + critAdded;
  let tableId = null;
  let row = null;
  let rowEffects = [];
  let died = false;
  if (critTotal >= 1) {
    ({ tableId, row } = critTable({ damageType: "rending", zone: effect.limb, total: critTotal }));
    const appId = ctx.applicationId;
    if (typeof appId !== "string" || appId.length === 0) fail("applicationId: непустая строка (новое применение строки)");
    rowEffects = critRowEffects({ tableId, row, applicationId: appId }, { zone: effect.limb });
    died = rowEffects.some((e) => e.kind === "death"); // п. 7 OW-COMBAT-CRITICAL (прямые эффекты строки)
  }
  let instances = optionalArray(ctx.instances, "ctx.instances");
  let bleedingApplied = false;
  if (!died) { // шаг 4: только живому
    ({ instances, applied: bleedingApplied } = applyBleeding({
      instances, effect: bleedingOfEffect(effect), immune: optionalArray(ctx.immune, "ctx.immune"),
    }));
  }
  return { outcome: "failedOperation", amputation, target, normal, overflow, critAdded, critTotal, tableId, row, rowEffects, died, instances, bleedingApplied };
}

const damageD10 = (v) => (v === undefined ? fail("damageD10: грань к10 урона операции") : d10face(v, "damageD10"));

/* ───────────── п. 4: ампутация — последствия ───────────── */

/**
 * Постоянные последствия ампутации (п. 4.4, [Ц8]–[Ц13]; бионика заменяет — карточка бионики).
 * `hand`/`arm`: −20 тестам обеих рук, двуручное нельзя, щит приматывается только при `hand`;
 * ведущая кисть — −20 к ББ, −10 за каждые 100 опыта (до 0) [Ц9]. `eye`: сама ДБ −10 (бонус
 * пересчитывается, D-106 «г»), −20 тестам со зрением; второй глаз → `blind permanent` [Ц11].
 * `foot`/`leg`: скорость ÷2 вверх, −20 передвижению и подвижности; нога — «Уклонение» недоступно;
 * обе ноги — передвижение 0 [Ц12][Ц13].
 * @rule OW-COMBAT-CONDITIONS
 * @param {{part: 'hand'|'arm'|'eye'|'foot'|'leg', dominantHand?: boolean, xpSpent?: number,
 *   bs?: number, halfMove?: number, bothLegs?: boolean, secondEye?: boolean}} ctx
 * @returns {object} последствия по строке `part` (см. описание)
 * @throws {RangeError} `part` вне множества; недостающие входы строки
 */
export function amputationEffects(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const { part } = ctx;
  if (!["hand", "arm", "eye", "foot", "leg"].includes(part)) fail(`part: ${show(part)} вне hand|arm|eye|foot|leg`);
  const dominant = optBool(ctx.dominantHand, "dominantHand");
  if (ctx.halfMove !== undefined) numGE(ctx.halfMove, "halfMove"); // Q-269/C-077 (D-149): форма заданного — до веток
  if (ctx.bs !== undefined) intGE(ctx.bs, "bs");
  optBool(ctx.secondEye, "secondEye");
  optBool(ctx.bothLegs, "bothLegs");
  if (part === "hand" || part === "arm") {
    const xp = ctx.xpSpent === undefined ? 0 : intGE(ctx.xpSpent, "xpSpent"); // Q-269/C-077 (D-146): null ≠ 0
    return {
      part,
      twoHandsTests: -20, // [Ц9]
      twoHandedWeapon: false,
      strapShield: part === "hand", // [Ц9] против [Ц10]
      ...(dominant ? { wsPenalty: Math.min(0, -20 + Math.floor(xp / 100) * 10) } : {}), // [Ц9]
    };
  }
  if (part === "eye") {
    const bs = intGE(ctx.bs, "bs");
    const newBs = Math.max(0, bs - 10); // D-106 «г»: сама характеристика [Ц11]
    const second = optBool(ctx.secondEye, "secondEye");
    return {
      part,
      charLoss: { char: "bs", amount: 10 },
      bs: newBs,
      bsBonus: characteristicBonus(newBs),
      sightTests: -20,
      ...(second ? { blind: { kind: "blind", duration: "permanent" } } : {}), // [Ц11]
    };
  }
  const halfMove = numGE(ctx.halfMove, "halfMove");
  const both = optBool(ctx.bothLegs, "bothLegs");
  const base = { part, halfMove: both ? 0 : Math.ceil(halfMove / 2), moveActions: -20, mobilityTests: -20 };
  return part === "foot" ? { ...base, evasion: true } : { ...base, evasion: false }; // [Ц12]/[Ц13]
}

const GROUPS = { hand: "armSide", arm: "armSide", foot: "legSide", leg: "legSide" };
const SIZE = { hand: 0, arm: 1, foot: 0, leg: 1 };

/**
 * Потеря части, включённой в уже потерянную **той же стороны** (кисть, затем рука той же стороны), заменяет прежнюю,
 * не складывается (п. 4.4, вывод); обратное — прежняя (большая) сохраняется. Прочие части
 * добавляются; обе кисти/стопы — решает Мастер [Ц9][Ц12] (здесь не проверяется).
 * Список потерянных частей — `[{ part, side }]` (ревью Q-168 O1, кейс 29h): `side` ∈ {left, right} обязателен
 * для `hand`/`arm`/`foot`/`leg` (из зоны попадания строки крита или явно названной конечности), для `eye`
 * необязателен (важно только число потерянных глаз). Поглощение меньшей части — только на той же стороне:
 * перекрёстная потеря (правая кисть, затем левая рука) сохраняет обе записи.
 * @rule OW-COMBAT-CONDITIONS
 * @param {Array<{part: string, side?: string}>} existing потерянные части
 * @param {{part: string, side?: string}} entry новая потерянная часть
 * @returns {Array<{part: string, side?: string}>} обновлённый список
 * @throws {RangeError} список/часть/сторона не по контракту
 */
export function mergeAmputations(existing, entry) {
  requireArray(existing, "existing"); // Q-263 (C-068): null/запись — RangeError
  const list = existing.map((e, i) => ampEntry(e, `existing[${i}]`));
  const add = ampEntry(entry, "entry");
  const group = GROUPS[add.part];
  if (!group) return list.some((p) => p.part === "eye") ? list : [...list, add];
  const same = list.filter((p) => GROUPS[p.part] === group && p.side === add.side);
  if (same.some((p) => SIZE[p.part] >= SIZE[add.part])) return list; // уже потеряно не меньше на той же стороне
  return [...list.filter((p) => !(GROUPS[p.part] === group && p.side === add.side)), add];
}

/** Стороны конечностей (`side` ∈ {left, right}, ревью Q-168 O1). */
const SIDES = new Set(["left", "right"]);

/**
 * Сторона ампутации (п. 4, ревью Q-170): из сохранённой `limb` эффекта (`limbLossProcedure` — шаги 2–3)
 * или из зоны попадания строки крита (`limb: 'hit'` → `zone` `rightArm`/`leftArm`/`rightLeg`/`leftLeg`);
 * преобразование зоны в сторону — `right*` → `right`, `left*` → `left`. Для частей головы (`eye`/`ear`,
 * `limb: null` и без зоны) — `undefined` (важно только число потерянных). `origin.applicationId` и
 * порядок кровотечения не меняются.
 * @rule OW-COMBAT-CONDITIONS
 * @param {AmputationSideEffect} effect эффект ампутации (`{ limb, zone? }`)
 * @param {string|null} [zone] зона попадания строки (если не в самом эффекте; `null` = отсутствие — Q-263 R2/C-077)
 * @returns {'left'|'right'|undefined}
 * @throws {RangeError} конечность/зона без стороны у limb-части, `limb: 'hit'` без зоны
 */
export function amputationSide(effect, zone) {
  effect = requireRecord(effect, "effect"); // Q-263 (C-068): null/массив — RangeError (не тихая head-ветка)
  const limb = effect.limb; // Q-263 (C-068): effect — запись (без опциональной цепочки)
  if (zone !== undefined && zone !== null && typeof zone !== "string") fail("zone: строка"); // Q-269/C-077 (D-149): форма заданного
  if (effect.zone !== undefined && effect.zone !== null && typeof effect.zone !== "string") fail("effect.zone: строка"); // Q-269/C-077 (D-149)
  const z = limb === undefined || limb === null ? zone : limb; // limb — источник; без limb — зона строки
  if (z === undefined || z === null) return undefined; // head-части (eye/ear) — сторона не важна (п. 4)
  if (typeof z !== "string") fail(`limb/zone: ${show(z)} (строка)`);
  if (SIDES.has(z)) return z; // уже нормализованная сторона
  if (z === "hit") {
    const hitZone = zone ?? effect.zone; // зона попадания строки крита
    if (hitZone === undefined) fail("amputation строки крита: limb 'hit' требует зоны попадания (п. 4, ревью Q-170)");
    return amputationSide({ limb: hitZone });
  }
  if (z.startsWith("right")) return "right";
  if (z.startsWith("left")) return "left";
  fail(`сторона ампутации: конечность ${show(z)} без стороны (right* | left*, п. 4)`);
}

/** Валидация записи `[{part, side}]`: `side` обязателен для hand/arm/foot/leg, для eye — нет (кейс 29h). @internal */
function ampEntry(e, name) {
  if (!e || typeof e !== "object" || Array.isArray(e)) fail(`${name}: требуется {part, side?}`);
  const { part } = e;
  if (typeof part !== "string" || (!Object.hasOwn(SIZE, part) && part !== "eye")) fail(`${name}.part: ${show(part)} вне hand|arm|foot|leg|eye`); // D-152 (находка фаззера C-088): не-строка (null-proto) — ToPropertyKey TypeError до fail
  if (part === "eye") {
    if (e.side !== undefined && !SIDES.has(e.side)) fail(`${name}.side: ${show(e.side)} (left | right)`);
    return e.side !== undefined ? { part, side: e.side } : { part };
  }
  if (!SIDES.has(e.side)) fail(`${name}.side обязателен для ${part} (из зоны попадания, left | right): ${show(e.side)}`);
  return { part, side: e.side };
}

/**
 * Культя и задержка исцеления (пп. 4.2–4.3, [Ц8]): уход медика — заживает без теста (D-114 «ж»);
 * иначе к100 ≤ 20 — заживает сама, иначе смерть через `daysD10` дней; восстановление урона —
 * `delayD10 + 2` дней в обоих случаях.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{medicCare?: boolean, d100?: number, daysD10?: number, delayD10: number}} ctx
 * @returns {{heals: boolean, deathInDays?: number, healDelayDays: number}}
 * @throws {RangeError} вход не по контракту
 */
export function stumpCare(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  optionalBool(ctx.medicCare, "ctx.medicCare"); // Q-269 R2/C-077: boolean при заданном (null — не «нет ухода»)
  const delay = d10face(ctx.delayD10, "delayD10");
  const healDelayDays = delay + 2; // [Ц8]
  if (ctx.d100 !== undefined) int100(ctx.d100, "ctx.d100"); // Q-269/C-077 (D-149): форма заданного — до ветки ухода
  if (ctx.daysD10 !== undefined) d10face(ctx.daysD10, "ctx.daysD10");
  if (ctx.medicCare === true) return { heals: true, healDelayDays }; // D-114 «ж»
  int100(ctx.d100, "d100");
  const daysD10 = ctx.daysD10 === undefined ? fail("daysD10: грань к10 (срок смерти)") : d10face(ctx.daysD10, "daysD10");
  if (ctx.d100 <= 20) return { heals: true, healDelayDays }; // [Ц8]
  return { heals: false, deathInDays: daysD10, healDelayDays };
}

/* ───────────── п. 5: падение ───────────── */

/**
 * Урон от падения (п. 5, [Ц14]): `h = max(0, ⌊metres⌋ − (catfall ? agB : 0))` [Ц15] (неполный метр
 * не считается); `raw = 1к10 + h + gmMod − Σ fallReduce` («Амортизация» −1к5), при `fallCap` —
 * min(raw, бросок cap) (левитационная катушка); `fallImmune` → урона нет. Тип ударный; зона —
 * к100 по Таблице 8-3 без перестановки. Броня — никакая (включая «Машину»), БВ вычитается
 * (D-106 «з», сверхъестественная Выносливость — в tb вызывающей стороны): `n = max(0, raw − tb)`.
 * `n > 0` → OW-COMBAT-CRITICAL п. 0 (ударные криты, выпавшая зона); праведного гнева нет.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{metres: number, catfall?: boolean, agB?: number, gmMod?: number, fallReduce?: number[],
 *   fallCap?: number, fallImmune?: boolean, d10: number, zoneRoll: number, tb: number, wounds: import('./wounds.mjs').Wounds}} ctx
 * @returns {{immune?: boolean, h: number|null, raw: number, zone?: string|null, n: number,
 *   normal?: number, overflow?: number, critTotal?: number, tableId?: string, row?: number}}
 * @throws {RangeError} вход не по контракту
 */
export function fallDamage(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const metres = numGE(ctx.metres, "metres");
  const d10 = d10face(ctx.d10, "d10");
  int100(ctx.zoneRoll, "zoneRoll");
  const tb = intGE(ctx.tb, "tb");
  const wounds = ctx.wounds;
  assertWounds(wounds);
  if (optBool(ctx.fallImmune, "fallImmune")) return { immune: true, h: null, raw: 0, n: 0 };
  const catfall = optBool(ctx.catfall, "catfall");
  const agB = catfall ? intGE(ctx.agB, "agB") : 0;
  const reduce = optionalArray(ctx.fallReduce, "ctx.fallReduce"); // Q-263 (C-068): null/запись — RangeError
  if (ctx.gmMod !== undefined && !Number.isInteger(ctx.gmMod)) fail(`gmMod должен быть целым любого знака [Ц14] (ревью Q-168 O4, кейс 19a): ${show(ctx.gmMod)}`); // D-146 (находка фаззера C-088): null ≠ умолчание
  const gmMod = ctx.gmMod ?? 0;
  let raw = d10 + Math.max(0, Math.floor(metres) - agB) + gmMod;
  const h = Math.max(0, Math.floor(metres) - agB);
  raw = Math.max(0, raw - reduce.reduce((a, b) => a + numGE(b, "fallReduce[]"), 0));
  if (ctx.fallCap !== undefined) raw = Math.min(raw, intGE(ctx.fallCap, "fallCap"));
  const zone = zoneForNumber(ctx.zoneRoll); // Таблица 8-3 без перестановки
  const n = Math.max(0, raw - tb); // броня — никакая, БВ вычитается (D-106 «з»)
  const out = { h, raw, zone, n };
  if (n > 0) {
    const { normal, overflow } = splitDamage(wounds, n);
    const critAdded = critIncrement({ overflow, attack: { kind: "other" } });
    const critTotal = wounds.crit + critAdded;
    Object.assign(out, { normal, overflow, critTotal });
    if (critTotal >= 1) {
      const { tableId, row } = critTable({ damageType: null, zone, total: critTotal }); // ударные
      Object.assign(out, { tableId, row });
    }
  }
  return out;
}

/* ───────────── п. 6: удушье ───────────── */

/**
 * Задержка дыхания (п. 6, [Ц16], D-118 «е»): единый запас `limit = БВ`; `conserve` расходует
 * 1 в минуту, `active` — ½ в раунд. Иммунитет `breath` (п. 0) — состояния нет.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{mode: 'conserve'|'active', t: number, tb: number, immune?: string[], start?: number}} ctx
 * @returns {{state: BreathHoldState|null, immune?: boolean}}
 * @throws {RangeError} вход не по контракту
 */
export function startBreathHold(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const mode = ctx.mode;
  if (mode !== "conserve" && mode !== "active") fail(`mode: ${show(mode)} вне conserve|active`);
  intGE(ctx.t, "t");
  intGE(ctx.tb, "tb", 1);
  if (hasImmunity(optionalArray(ctx.immune, "ctx.immune"), "breath")) return { state: null, immune: true }; // [Ц20][Ц21] — форма заданного выше (D-149)
  return {
    state: {
      kind: "breathHold", mode, t: ctx.t, tb: ctx.tb, limit: ctx.tb, spent: 0,
      ...(ctx.start === undefined ? {} : { start: num(ctx.start, "start") }),
      oxygen: false,
    },
  };
}

/**
 * Шаг задержки (п. 6): каждую минуту (`conserve`) / каждый раунд (`active`) тест Выносливости +0
 * (со всеми штрафами — `modifiers`); штраф −10 за усталость добавляет **вызывающая сторона** через
 * `modifiers` (B-028 O3 — модуль сам усталость в тест не прибавляет); провал → +1 усталости
 * (`OW-COMBAT-FATIGUE`: без сознания при усталости сверх БВ на `max(1, 10 − БВ)` минут, D-106 «д»).
 * `spent` += 1 (conserve) / 0.5 (active); `spent ≥ limit` без кислорода → без сознания немедленно,
 * независимо от усталости [Ц16]. Смена режима посреди задержки ничего не пересчитывает (D-118 «е»).
 * @rule OW-COMBAT-CONDITIONS
 * @param {{state: BreathHoldState, roll: number, modifiers?: number[], fatigue?: number}} ctx
 * @returns {{state: BreathHoldState, target: number, success: boolean, spent: number, exhausted: boolean,
 *   fatigue: number, unconscious: boolean, minutes?: number}}
 * @throws {RangeError} состояние/вход не по контракту
 */
export function breathHoldTick(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const s = assertBreathHoldState(optionalObject(ctx.state, "ctx.state")); // Q-269/C-077: форма состояния (D-149)
  const fatigue0 = ctx.fatigue === undefined ? 0 : intGE(ctx.fatigue, "fatigue"); // Q-269/C-077 (D-146): null ≠ умолчание
  int100(ctx.roll, "roll"); // D-149/D-152 (находка фаззера C-088): форма входа — до веток
  const step = s.mode === "conserve" ? 1 : 0.5; // D-118 «е»
  const spent = s.spent + step;
  const target = testTarget(s.t, numArray(ctx.modifiers, "ctx.modifiers")).target;
  const test = resolveRolledTest(ctx.roll, target);
  let fatigue = fatigue0;
  let unconscious = false;
  let minutes;
  if (!test.success) {
    const f = applyFatigue(s.tb, fatigue, 1);
    fatigue = f.fatigue;
    unconscious = f.unconscious;
    minutes = f.minutes;
  }
  const exhausted = spent >= s.limit;
  if (exhausted) { unconscious = true; minutes = undefined; } // [Ц16] — немедленно, независимо от усталости
  return { state: { ...s, spent }, target, success: test.success, spent, exhausted, fatigue, unconscious, minutes };
}

/**
 * Смена режима задержки (п. 6, D-118 «е»): `spent` сохраняется, меняется только скорость расхода.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{state: BreathHoldState, mode: 'conserve'|'active'}} ctx
 * @returns {{state: BreathHoldState}}
 * @throws {RangeError} состояние/режим не по контракту
 */
export function switchBreathMode(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const s = assertBreathHoldState(optionalObject(ctx.state, "ctx.state")); // Q-269/C-077: форма состояния (D-149)
  if (ctx.mode !== "conserve" && ctx.mode !== "active") fail(`mode: ${show(ctx.mode)} вне conserve|active`);
  return { state: { ...s, mode: ctx.mode } }; // spent не трогаем
}

/**
 * Появился кислород (п. 6): состояние снимается; усталость остаётся (у вызывающей стороны).
 * @rule OW-COMBAT-CONDITIONS
 * @param {{state: BreathHoldState}} ctx
 * @returns {{state: null}}
 */
export function breathOxygen(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  assertBreathHoldState(optionalObject(ctx.state, "ctx.state")); // Q-269/C-077: форма состояния (D-149)
  return { state: null };
}

/**
 * Таймер смерти удушья (п. 6, ревью Q-109/Q-118): запускается в первый момент, когда одновременно
 * персонаж без сознания (любая причина) и лишён кислорода: `deathStart = max(unconsciousSince,
 * breathHoldStart)`, `deathAt = deathStart + БВ` единиц текущего режима (минут/раундов).
 * Уже бессознательный, попавший без воздуха, — отсчёт с начала задержки. Исчерпание запаса позже
 * таймер не перезапускает. Кислород до `deathAt` — смерти нет.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{tb: number, mode: 'conserve'|'active', breathHoldStart?: number|null,
 *   unconsciousSince?: number|null}} ctx
 * @returns {{deathStart: number|null, deathAt: number|null, units: 'minutes'|'rounds'|null}}
 * @throws {RangeError} вход не по контракту
 */
export function breathDeathTimer(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  intGE(ctx.tb, "tb", 1);
  const mode = ctx.mode;
  if (mode !== "conserve" && mode !== "active") fail(`mode: ${show(mode)} вне conserve|active`);
  const units = mode === "conserve" ? "minutes" : "rounds";
  if (ctx.breathHoldStart !== undefined && ctx.breathHoldStart !== null && typeof ctx.breathHoldStart !== "number") fail("breathHoldStart: число"); // Q-269/C-077 (D-146): null ≠ отсутствие
  if (ctx.unconsciousSince !== undefined && ctx.unconsciousSince !== null && typeof ctx.unconsciousSince !== "number") fail("unconsciousSince: число");
  const hold = ctx.breathHoldStart === undefined ? null : ctx.breathHoldStart; // Q-269/C-077 (D-146): null — nullable по JSDoc
  const out = ctx.unconsciousSince === undefined ? null : ctx.unconsciousSince;
  if (out === null || hold === null) return { deathStart: null, deathAt: null, units: null };
  const deathStart = Math.max(out, hold);
  return { deathStart, deathAt: deathStart + ctx.tb, units }; // [Ц16]
}

/* ───────────── п. 7: вакуум ───────────── */

/**
 * Вакуум (п. 7, [Ц17][Ц18]): `vacuum ∈ immune` («Машина», «Неумирающее») или герметичный пустотный
 * костюм с запасом воздуха [Ц19] → не действует. Безопасный период: `sudden` — БВ раундов,
 * `gradual` — 2 × БВ раундов. После него (без воздуха) запускается удушье (`breathHold active`, п. 6).
 * @rule OW-COMBAT-CONDITIONS
 * @param {{mode: 'sudden'|'gradual', t: number, tb: number, immune?: string[], suitAir?: boolean,
 *   openSpace?: boolean, round?: number}} ctx
 * @returns {{active: boolean, state?: object, immune?: boolean, suit?: boolean}}
 * @throws {RangeError} вход не по контракту
 */
export function startVacuum(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const mode = ctx.mode; // B-028 O5: валидация mode до проверки suitAir — ошибка данных не маскируется состоянием костюма
  if (mode !== "sudden" && mode !== "gradual") fail(`mode: ${show(mode)} вне sudden|gradual`);
  optBool(ctx.suitAir, "suitAir"); // Q-269/C-077 (D-149): форма заданного — до immune/suit-возвратов
  intGE(ctx.t, "t");
  intGE(ctx.tb, "tb", 1);
  if (ctx.round !== undefined) numGE(ctx.round, "round");
  optBool(ctx.openSpace, "openSpace");
  if (hasImmunity(optionalArray(ctx.immune, "ctx.immune"), "vacuum")) return { active: false, immune: true }; // [Ц20][Ц21]
  if (optBool(ctx.suitAir, "suitAir")) return { active: false, suit: true }; // [Ц19]
  const round = ctx.round === undefined ? 0 : numGE(ctx.round, "round");
  return {
    active: true,
    state: { kind: "vacuum", mode, t: ctx.t, tb: ctx.tb, since: round, openSpace: optBool(ctx.openSpace, "openSpace") },
  };
}

/**
 * Раунд в вакууме (п. 7): безопасный период — ничего. После него: без воздуха — удушье
 * (`breathHoldNeeded` — вызывающая сторона запускает `breathHold active`); в конце каждого раунда
 * декомпрессия `1к10` (`sudden`) / `1к5` (`gradual`) взрывного урона — независимо от кислорода;
 * в открытом космосе — тест Выносливости +0, провал → `1к10` энергетического урона. Урон — ни
 * броня, ни БВ [Ц17] → `n = raw`; зона — торс (вывод); излишек — Таблицы взрывных/энергетических
 * критов; праведного гнева нет.
 * @rule OW-COMBAT-CONDITIONS
 * @param {{state: VacuumState, round: number, hasAir?: boolean, decompressionD10: number,
 *   coldRoll?: number, coldD10?: number, wounds: import('./wounds.mjs').Wounds, modifiers?: number[]}} ctx
 * @returns {{breathHoldNeeded: boolean, decompression: object|null, cold: object|null}}
 * @throws {RangeError} состояние/вход не по контракту
 */
export function vacuumRound(ctx) {
  ctx = requireObject(ctx, "ctx"); // D-152 п. 2 (находка фаззера C-088): обязательный вызов — без аргумента RangeError (Q-263: null/массив — RangeError)
  const s = optionalObject(ctx.state, "ctx.state"); // Q-269/C-077: декорированный массив — RangeError (D-146)
  if (!s || typeof s !== "object" || Array.isArray(s) || s.kind !== "vacuum") fail("state: состояние vacuum (п. 7)");
  if (s.mode !== "sudden" && s.mode !== "gradual") fail("state.mode: вне sudden|gradual"); // Q-269/C-077 (D-149): форма состояния
  if (!Number.isInteger(s.tb) || s.tb < 1) fail("state.tb — целое ≥ 1");
  if (typeof s.since !== "number" || !Number.isFinite(s.since) || s.since < 0) fail("state.since — число ≥ 0");
  if (typeof s.openSpace !== "boolean") fail("state.openSpace — boolean"); // Q-269/C-077: обязательное поле состояния (п. 7)
  if (!Number.isInteger(s.t) || s.t < 0) fail("state.t — целое ≥ 0");
  const round = numGE(ctx.round, "round");
  const wounds = ctx.wounds;
  assertWounds(wounds);
  const d10 = d10face(ctx.decompressionD10, "decompressionD10"); // Q-269/C-077 (D-149): форма входа целиком — до ранних возвратов
  if (ctx.hasAir !== undefined) optBool(ctx.hasAir, "hasAir"); // D-149
  if (ctx.coldRoll !== undefined) int100(ctx.coldRoll, "coldRoll"); // D-149
  if (ctx.coldD10 !== undefined) d10face(ctx.coldD10, "coldD10"); // D-149
  numArray(ctx.modifiers, "ctx.modifiers"); // D-149 + элементы (D-152)
  const safe = s.mode === "sudden" ? s.tb : s.tb * 2; // [Ц17][Ц18]
  if (round <= s.since + safe) return { breathHoldNeeded: false, decompression: null, cold: null };
  const breathHoldNeeded = optBool(ctx.hasAir, "hasAir") === false; // D-106 «е»: п. 6 запускается
  const raw = s.mode === "sudden" ? d10 : d5FromD10(d10); // [Ц17] / [Ц18]
  const { normal, overflow } = splitDamage(wounds, raw);
  const critAdded = critIncrement({ overflow, attack: { kind: "other" } });
  const critTotal = wounds.crit + critAdded;
  const decompression = { raw, n: raw, normal, overflow, critTotal }; // ни броня, ни БВ [Ц17], зона — торс
  if (critTotal >= 1) {
    const { tableId, row } = critTable({ damageType: "explosive", zone: "body", total: critTotal });
    Object.assign(decompression, { tableId, row });
  }
  let cold = null;
  if (s.openSpace && ctx.coldRoll !== undefined) {
    int100(ctx.coldRoll, "coldRoll");
    const target = testTarget(s.t, numArray(ctx.modifiers, "ctx.modifiers")).target;
    const test = resolveRolledTest(ctx.coldRoll, target);
    if (!test.success) {
      const cd = coldD10(ctx.coldD10);
      const c = splitDamage(wounds, cd);
      const cTotal = wounds.crit + critIncrement({ overflow: c.overflow, attack: { kind: "other" } });
      cold = { failed: true, raw: cd, n: cd, normal: c.normal, overflow: c.overflow, critTotal: cTotal };
      if (cTotal >= 1) {
        const { tableId, row } = critTable({ damageType: "energy", zone: "body", total: cTotal });
        Object.assign(cold, { tableId, row });
      }
    } else cold = { failed: false, target };
  }
  return { breathHoldNeeded, decompression, cold };
}

const coldD10 = (v) => (v === undefined ? fail("coldD10: грань к10 урона холода") : d10face(v, "coldD10"));

/* ───────────── п. 8: потеря сознания (сводка) ───────────── */

/**
 * Потеря сознания (п. 8, [Ц22]): длительность из эффекта, по умолчанию 10 минут; действий нет,
 * персонаж беспомощен (`OW-COMBAT-CIRCUMSTANCES` п. 5). Оглушение — `OW-COMBAT-CRITICAL` п. 5
 * (сводка, здесь не дублируется).
 * @rule OW-COMBAT-CONDITIONS
 * @param {{duration?: {minutes: number}}} [ctx]
 * @returns {{duration: object, helpless: boolean}}
 */
export function lossOfConsciousness(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const d = ctx?.duration === undefined ? { minutes: 10 } : optionalObject(ctx.duration, "ctx.duration"); // Q-269 R2/C-077: duration? — запись; null — RangeError (D-146), не умолчание
  if (ctx?.duration !== undefined && (!Number.isInteger(d.minutes) || d.minutes < 1)) fail("duration.minutes — целое ≥ 1"); // Q-269/C-077 (D-149)
  return { duration: d, helpless: true };
}
