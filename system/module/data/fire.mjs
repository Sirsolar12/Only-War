/**
 * OW-COMBAT-FIRE — состояние «Огонь»: возгорание (эффект `ignite` от критов и «Огненного»,
 * пребывание в огне), урон горения, тест Силы Воли и паника, сбивание пламени и помощь
 * (карточка `rules-spec/08-combat/FIRE.md`, снимок 56419242). Эффект `ignite` накладывают
 * криты (`OW-COMBAT-CRIT-ENERGY`) и «Огненное» (`OW-COMBAT-QUALITY-ONHIT`, draft) — вход
 * вызывающей стороны; направление паники — схема D-119 (`OW-COMBAT-QUALITY-INDIRECT` п. 5) —
 * вход. Защита от горения — `OW-COMBAT-ARMOUR` п. 5 (`burnAP`: только «Машина», D-041);
 * раны/криты — `OW-COMBAT-CRITICAL` п. 0; усталость — `OW-COMBAT-FATIGUE`. Все функции чистые;
 * ошибки данных — `RangeError`.
 */
import { testTarget } from "../dice/modifiers.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";
import { d5FromD10, splitDamage, assertWounds } from "./wounds.mjs";
import { critIncrement, critTable } from "./critical.mjs";
import { burnAP } from "./armour.mjs";
import { applyFatigue, fatigueModifier } from "./fatigue.mjs";
import { scatterDirection } from "./quality-indirect.mjs"; // B-032 O2: та же схема направлений D-119
import { optionalObject, optionalArray } from "./validate.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const intGE = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) fail(`${name}: ${v} — целое ≥ ${min}`);
  return v;
};
const int100 = (v, name) => {
  intGE(v, name, 1);
  if (v > 100) fail(`${name}: ${v} — целое 1–100`);
  return v;
};
const d10face = (v, name) => (intGE(v, name, 1) > 10 ? fail(`${name}: ${v} — грань к10 1–10`) : v);
const optBool = (v, name) => {
  if (v !== undefined && typeof v !== "boolean") fail(`${name}: ${v} — требуется boolean`);
  return v === true;
};
const DICE_15 = /^1к(5|10)$/;

/* ───────────── п. 0: состояние и иммунитет ───────────── */

/**
 * Источник возгорания (п. 1): `{ kind, flame?, extraDamage?, wpMod?, extinguishBase? }`.
 * Виды: обычный прометий/огнемёт (умолчания), пирофорный наруч [Ц5] (`extraDamage: ['1к10']`,
 * `extinguishBase: 0`), алхимический прометий (`wpMod: −20`), крит. `flame` — горение вызвано
 * особенностью «Огненное» (D-107 «б»: к5 приказа священника — только к урону горения «Огненного»).
 * @rule OW-COMBAT-FIRE
 * @internal
 * @param {object} source
 * @returns {object} нормализованный источник
 * @throws {RangeError} источник не по контракту
 */
function normalizeSource(source) {
  if (!source || typeof source !== "object" || Array.isArray(source)) fail("source: требуется объект источника возгорания");
  if (typeof source.kind !== "string" || source.kind.length === 0) fail("source.kind: непустая строка (вид источника)");
  const extra = optionalArray(source.extraDamage, "source.extraDamage"); // Q-263 (C-068): null/запись — RangeError, отсутствие — []
  for (const [i, e] of extra.entries()) {
    if (typeof e !== "string" || !DICE_15.test(e)) fail(`source.extraDamage[${i}]: ${e} — строка «1к10» или «1к5»`);
  }
  if (source.wpMod !== undefined && !Number.isInteger(source.wpMod)) fail(`source.wpMod: ${source.wpMod} — целое`);
  if (source.extinguishBase !== undefined && (!Number.isInteger(source.extinguishBase) || source.extinguishBase > 0)) {
    fail(`source.extinguishBase: ${source.extinguishBase} — целое ≤ 0`);
  }
  return {
    kind: source.kind,
    flame: source.flame === true,
    extraDamage: [...extra],
    wpMod: source.wpMod ?? 0,
    extinguishBase: source.extinguishBase ?? -20, // [Ц4]: сложный (−20) тест по умолчанию
  };
}

function assertState(burning) {
  if (!burning || typeof burning !== "object" || Array.isArray(burning)) fail("burning: требуется состояние burning или null");
  if (!Array.isArray(burning.sources) || burning.sources.length === 0) fail("burning.sources: непустой массив видов источников");
  for (const s of burning.sources) { // Q-269/C-077: вид источника — непустая строка (normalizeSource)
    if (typeof s !== "string" || s.length === 0) fail("burning.sources[]: непустые строки");
  }
  if (!burning.mods || typeof burning.mods !== "object" || Array.isArray(burning.mods)) fail("burning.mods: объект модов");
  if (!Array.isArray(burning.mods.extraDamage)) fail("burning.mods.extraDamage: массив костей");
  for (const [i, e] of burning.mods.extraDamage.entries()) {
    if (typeof e !== "string" || !DICE_15.test(e)) fail(`burning.mods.extraDamage[${i}]: ${e} — строка «1к10» или «1к5»`);
  }
  if (!Number.isInteger(burning.mods.wpMod)) fail(`burning.mods.wpMod: ${burning.mods.wpMod} — целое`);
  if (!Number.isInteger(burning.mods.extinguishBase) || burning.mods.extinguishBase > 0) fail(`burning.mods.extinguishBase: ${burning.mods.extinguishBase} — целое ≤ 0`);
  if (typeof burning.flame !== "boolean") fail("burning.flame — boolean"); // Q-269/C-077: форма состояния
  const m = burning.mods;
  if (!m || typeof m !== "object" || Array.isArray(m)) fail("burning.mods: требуется объект"); // Q-269/C-077: декорированный массив — RangeError
  if (!Array.isArray(m.extraDamage)) fail("burning.mods.extraDamage: массив костей");
  if (!Number.isInteger(m.wpMod)) fail("burning.mods.wpMod: целое");
  if (!Number.isInteger(m.extinguishBase)) fail("burning.mods.extinguishBase: целое");
}

/**
 * Иммунитет к огню (п. 0): `fire ∈ immune` («Несгораемый», БпО с. 54) — возгорание не
 * накладывается, состояние не возникает; урона пребывания в огне нет (ревью Q-111).
 * @rule OW-COMBAT-FIRE
 * @internal
 * @param {string[]} immune
 * @returns {boolean}
 * @throws {RangeError} `immune` не массив
 */
function fireImmune(immune) {
  immune = optionalArray(immune, "immune"); // Q-263 (C-068): null — RangeError, отсутствие — []
  if (!Array.isArray(immune)) fail("immune: требуется массив");
  for (const k of immune) if (typeof k !== "string" || k.length === 0) fail("immune[]: непустые строки"); // Q-269/C-077 (D-149)
  return immune.includes("fire");
}

/* ───────────── п. 1: возгорание ───────────── */

/**
 * Наложение эффекта `ignite` (п. 1, [Ц1], D-096 «д», D-107 «а»): тест за **каждое** попадание/
 * эффект, в том числе по уже горящему. Провал или отсутствие теста — возгорание: не горящий
 * получает состояние; уже горящий — **слияние** вида источника (`sources[]` + `mods`), повторный
 * вид ничего не добавляет. Провал теста по уже горящему — слияние без нового состояния (B-030 O3):
 * `applied: true` при слиянии нового вида; повторный вид — no-op (`applied: false`) — поведение не
 * меняется. `extraDamage` — по записи на вид; `wpMod` — сумма по видам;
 * `extinguishBase` — наименьшее (самое трудное); `flame` — «или». Иммунитет `fire` — не
 * накладывается (п. 0). Временные модификаторы чужих эффектов (приказ священника) — не сливаются,
 * приходят в расчёты от вызывающей стороны (п. 0). Поле `since` состояния — необязательное
 * (B-030 O4): без `ctx.since` состояние не содержит `since` (форма п. 0 задаёт его опционально).
 * @rule OW-COMBAT-FIRE
 * @see Only War — Книга правил/08 Бой/Состояния/Огонь.md — с. 257: загореться сразу от выстрела или от эффектов крита
 * @param {{burning?: object|null, source: object, test?: {success: boolean}, immune?: string[], since?: number}} ctx
 * @returns {{burning: object|null, applied: boolean}}
 * @throws {RangeError} источник/тест не по контракту
 */
export function ignite(ctx) {
  ctx = optionalObject(ctx, "ignite"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const current = ctx.burning ?? null;
  if (current !== null) assertState(current);
  if (fireImmune(optionalArray(ctx.immune, "ctx.immune"))) return { burning: current, applied: false }; // п. 0; Q-263 (C-068): immune null — RangeError
  if (ctx.since !== undefined && (!Number.isInteger(ctx.since) || ctx.since < 1)) fail("since: целое ≥ 1 (метка раунда)"); // Q-269/C-077 (D-149)
  const source = normalizeSource(ctx.source);
  if (ctx.test !== undefined) {
    if (ctx.test?.success !== true && ctx.test?.success !== false) fail("test: { success: boolean } или отсутствует");
    if (ctx.test.success === true) return { burning: current, applied: false }; // тест пройден — не загорелся
  }
  if (current === null) {
    return {
      applied: true,
      burning: {
        ...(ctx.since === undefined ? {} : { since: ctx.since }),
        sources: [source.kind],
        flame: source.flame,
        mods: { extraDamage: source.extraDamage, wpMod: source.wpMod, extinguishBase: source.extinguishBase },
      },
    };
  }
  if (current.sources.includes(source.kind)) return { burning: current, applied: false }; // D-107 «а»: повторный вид ничего не добавляет
  return {
    applied: true,
    burning: {
      ...current,
      sources: [...current.sources, source.kind],
      flame: current.flame || source.flame, // D-107 «б»: «или»
      mods: {
        extraDamage: [...current.mods.extraDamage, ...source.extraDamage], // по записи на вид
        wpMod: current.mods.wpMod + source.wpMod, // сумма по разным видам
        extinguishBase: Math.min(current.mods.extinguishBase, source.extinguishBase), // наименьшее — самое трудное
      },
    },
  };
}

/**
 * Тест возгорания от пребывания в огне (п. 1, [Ц1]): был в огне в раунде `r − 1` и в раунде `r` →
 * в начале своего хода в раунде `r` средний (+0) тест Ловкости; провал → `burning` (источник
 * «пожар»). Иммунитет `fire` — теста нет. Привязка к началу хода — вывод карточки.
 * @rule OW-COMBAT-FIRE
 * @param {{inFireLastRound?: boolean, inFireThisRound?: boolean, agility: number, roll?: number,
 *   burning?: object|null, immune?: string[], since?: number}} ctx
 * @returns {{needed: boolean, target?: number, success?: boolean, ignited?: boolean, burning?: object|null, immune?: boolean}}
 * @throws {RangeError} вход не по контракту
 */
export function exposureCheck(ctx) {
  ctx = optionalObject(ctx, "exposureCheck"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  if (fireImmune(optionalArray(ctx.immune, "ctx.immune"))) return { needed: false, immune: true }; // п. 0, кейс 21e; Q-263 (C-068): immune null — RangeError
  const last = optBool(ctx.inFireLastRound, "inFireLastRound");
  const now = optBool(ctx.inFireThisRound, "inFireThisRound");
  if (!(last && now)) return { needed: false, ignited: false, burning: ctx.burning ?? null }; // [Ц1]: два раунда подряд
  const agility = intGE(ctx.agility, "agility");
  const roll = ctx.roll === undefined ? undefined : int100(ctx.roll, "roll");
  const test = resolveRolledTest(roll, agility);
  if (test.success) return { needed: true, target: agility, success: true, ignited: false, burning: ctx.burning ?? null };
  const { burning } = ignite({ burning: ctx.burning ?? null, source: { kind: "fire" }, immune: optionalArray(ctx.immune, "ctx.immune"), since: ctx.since }); // Q-263 (C-068): immune null — RangeError
  return { needed: true, target: agility, success: false, ignited: true, burning };
}

/**
 * Урон пребывания в огне (п. 1, D-114 «и»): в начале хода персонажа, который в этом раунде в огне
 * (и не горит — D-120 «д»: урон горения к нему не прибавляется, кейс 21f), — 1к10 энергетического
 * урона в торс по маршруту горения п. 2.1 (броня — только «Машина» D-041, БВ вычитается, без
 * гнева); усталости и теста СВ нет. `fire ∈ immune` → урона нет (ревью Q-111, кейс 21e).
 * Необязательный `ctx.burning` (состояние горения или отсутствует, B-030 O1): непустое состояние —
 * урона пребывания нет (`{raw: 0, burnAP: 0, n: 0, burning: true}`, кейс 21g) — горящий в огне
 * получает только урон горения (D-120 «д»); вызывать `exposureDamage` для горящего больше не нужно.
 * @rule OW-COMBAT-FIRE
 * @param {{d10: number, wearer?: object, tb: number, wounds: object, immune?: string[],
 *   burning?: object|null}} ctx
 * @returns {{raw: number, burnAP: number, n: number, normal?: number, overflow?: number,
 *   critTotal?: number, tableId?: string, row?: number, immune?: boolean}}
 * @throws {RangeError} вход не по контракту
 */
export function exposureDamage(ctx) {
  ctx = optionalObject(ctx, "exposureDamage"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  if (fireImmune(optionalArray(ctx.immune, "ctx.immune"))) return { raw: 0, burnAP: 0, n: 0, immune: true }; // кейс 21e; Q-263 (C-068): immune null — RangeError
  if (ctx.burning !== undefined && ctx.burning !== null) {
    assertState(ctx.burning);
    return { raw: 0, burnAP: 0, n: 0, burning: true }; // D-120 «д»: горящий в огне — только урон горения (кейс 21g)
  }
  const d10 = d10face(ctx.d10, "d10");
  const wounds = ctx.wounds;
  assertWounds(wounds);
  const tb = intGE(ctx.tb, "tb");
  const burn = burnAP(optionalObject(ctx.wearer, "ctx.wearer")); // Q-263 (C-068): null/массив — RangeError; только «Машина» (D-041), OW-COMBAT-ARMOUR п. 5
  const n = Math.max(0, d10 - burn - tb);
  const out = { raw: d10, burnAP: burn, n };
  if (n > 0) {
    const { normal, overflow } = splitDamage(wounds, n);
    const critTotal = wounds.crit + critIncrement({ overflow, attack: { kind: "other" } }); // не атака — гнева нет
    Object.assign(out, { normal, overflow, critTotal });
    if (critTotal >= 1) Object.assign(out, critTable({ damageType: "energy", zone: "body", total: critTotal }));
  }
  return out;
}

/* ───────────── п. 2: начало хода горящего (D-105 «б») ───────────── */

/**
 * Начало хода горящего (п. 2, D-105 «б»):
 * 1. **Урон** [Ц2][Ц5][Ц6]: `raw = 1к10 + Σ extraDamage + (flame ∧ flameBonus ? 1к5 : 0)`
 *    (D-107 «б»); энергетический, зона `body`; маршрут горения — `OW-COMBAT-ARMOUR` п. 5
 *    (`burnAP` — только «Машина»), БВ вычитается → `n = max(0, raw − burnAP − tb)`;
 *    `n > 0` → конвейер `OW-COMBAT-CRITICAL` п. 0 (энергетические криты, торс); гнева нет.
 * 2. **Усталость**: +1 (`OW-COMBAT-FATIGUE`), возможна потеря сознания (D-105 «а»).
 * 3. **Тест Силы Воли** (+0 + `mods.wpMod` + −10 за усталость + прочие) [Ц3] — только если может
 *    действовать (не без сознания после усталости, не оглушён). Провал (D-105 «в») — паника:
 *    единственное действие — `run` (полное) в направлении к10 (схема D-119 — вход);
 *    реакций нет до начала следующего хода (D-107 «в»); бег невозможен (схвачен, обездвижен) —
 *    ход пропадает.
 * @rule OW-COMBAT-FIRE
 * @see Only War — Книга правил/08 Бой/Состояния/Огонь.md — с. 257–258: урон и усталость каждый ход, тест СВ в начале
 * @param {{burning: object, d10: number, extraFaces?: number[], flameBonusD10?: number,
 *   wearer?: object, tb: number, wounds: object, fatigue: number, wp: number, wpRoll?: number,
 *   wpMods?: number[], canAct?: boolean, tireless?: boolean, tasteOfAsh?: boolean, neverDie?: boolean,
 *   directionD10?: number, runImpossible?: boolean}} ctx
 *   `directionD10` — грань к10 направления паники (D-119), «0» = 10 — та же схема, что разброс
 *   (B-032 O2, `scatterDirection`); провал теста СВ без `directionD10` — ошибка данных;
 *   `tireless` — грант «Неутомимого» [Ц8] (D-130 «в», B-048): усталость не штрафует тест СВ (21i);
 *   `tasteOfAsh` — «Вкус пепла» (D-140 «д»): −20 к тесту СВ, беспамятство ×2 (21j, 21l);
 *   `neverDie` — «Неубиваемый» (усталость, D-140 «в», до конца боя): тест СВ без штрафа, потери
 *   сознания нет (21k, 21m); оба передаются и в `applyFatigue`, и в `fatigueModifier` (п. 2.2–2.3)
 * @returns {{damage: object, fatigue: object, wp: object}}
 * @throws {RangeError} состояние/вход не по контракту; `extraFaces` не по числу костей
 */
export function burningTurn(ctx) {
  ctx = optionalObject(ctx, "burningTurn"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const burning = ctx.burning;
  assertState(burning);
  const d10 = d10face(ctx.d10, "d10");
  const wounds = ctx.wounds;
  assertWounds(wounds);
  const tb = intGE(ctx.tb, "tb");
  const extra = burning.mods.extraDamage;
  const faces = optionalArray(ctx.extraFaces, "ctx.extraFaces"); // Q-263 (C-068): null/запись — RangeError, отсутствие — []
  if (faces.length !== extra.length) fail(`extraFaces: ${faces.length} граней на ${extra.length} костей extraDamage`);
  let raw = d10;
  extra.forEach((e, i) => {
    const face = d10face(faces[i], `extraFaces[${i}]`);
    raw += e.endsWith("к5") ? d5FromD10(face) : face; // D-014: к5 = к10/2 вверх
  });
  if (burning.flame && ctx.flameBonusD10 !== undefined) { // D-107 «б»: к5 приказа — только у «Огненного»
    raw += d5FromD10(d10face(ctx.flameBonusD10, "flameBonusD10"));
  }
  const burn = burnAP(optionalObject(ctx.wearer, "ctx.wearer")); // Q-263 (C-068): null/массив — RangeError
  const n = Math.max(0, raw - burn - tb);
  const damage = { raw, burnAP: burn, n };
  if (n > 0) {
    const { normal, overflow } = splitDamage(wounds, n);
    const critTotal = wounds.crit + critIncrement({ overflow, attack: { kind: "other" } }); // не атака — гнева нет
    Object.assign(damage, { normal, overflow, critTotal });
    if (critTotal >= 1) Object.assign(damage, critTable({ damageType: "energy", zone: "body", total: critTotal }));
  }
  const tireless = optBool(ctx.tireless, "tireless"); // «Неутомимый», B-057 — как tasteOfAsh/neverDie
  const tasteOfAsh = optBool(ctx.tasteOfAsh, "tasteOfAsh"); // «Вкус пепла», D-140 «д»
  const neverDie = optBool(ctx.neverDie, "neverDie"); // «Неубиваемый» (усталость), D-140 «в»
  const f = applyFatigue(tb, ctx.fatigue === undefined ? 0 : intGE(ctx.fatigue, "fatigue"), 1, { tasteOfAsh, neverDie }); // D-105 «а»; Q-269/C-077 (D-146): null ≠ 0
  const fatigue = { fatigue: f.fatigue, unconscious: f.unconscious };
  if (f.unconscious) fatigue.minutes = f.minutes;
  const canAct = optBool(ctx.canAct, "canAct");
  const wp = { needed: canAct && !f.unconscious }; // вывод: без сознания/оглушён — теста нет
  if (wp.needed) {
    intGE(ctx.wp, "wp");
    const wpRoll = ctx.wpRoll === undefined ? undefined : int100(ctx.wpRoll, "wpRoll");
    const mods = optionalArray(ctx.wpMods, "ctx.wpMods"); // Q-263 (C-068): null/запись — RangeError, отсутствие — []
    if (!mods.every((m) => Number.isInteger(m))) fail("wpMods: массив целых модификаторов");
    const target = testTarget(ctx.wp, [burning.mods.wpMod, fatigueModifier(f.fatigue, { tireless, tasteOfAsh, neverDie }), ...mods]).target; // −10 за усталость (FATIGUE); «Неутомимый» [Ц8] — 0 (D-130 «в», 21i); «Вкус пепла» −20 / «Неубиваемый» 0 (D-140, 21j–21m)
    const test = resolveRolledTest(wpRoll, target);
    Object.assign(wp, { target, success: test.success });
    if (!test.success) {
      // B-032 O2: грань к10 направления паники — та же схема D-119, что и разброс: «0» = 10
      // (scatterDirection, QUALITY-INDIRECT п. 5); грани урона к10 — по-прежнему 1–10 (d10face)
      const directionD10 = ctx.directionD10 === undefined ? fail("directionD10: грань к10 направления паники (D-119)") : scatterDirection(ctx.directionD10).roll;
      wp.panic = {
        action: { id: "run", type: "full", subtypes: ["move"], directionD10 }, // D-105 «в»: «Бег», направление — вход (D-119)
        reactionsBanned: [{ source: "firePanic", until: "state" }], // D-107 «в»: до начала следующего хода (снимает вызывающая сторона)
        turnLost: optBool(ctx.runImpossible, "runImpossible"), // п. 2.3 (вывод): схвачен, обездвижен — ход пропадает
      };
    }
  }
  return { damage, fatigue, wp };
}

/* ───────────── п. 3 и п. 3а: сбить пламя ───────────── */

function extinguishTarget(burning, agility, mods) {
  assertState(burning);
  const a = intGE(agility, "agility");
  const list = optionalArray(mods, "ctx.mods"); // Q-263 (C-068): null/запись — RangeError, отсутствие — []
  return testTarget(a, [burning.mods.extinguishBase, ...list]).target; // [Ц4]/[Ц5]/[Ц6]
}

/**
 * Сбить пламя (п. 3, [Ц4], D-107 «г»): действие `{id: 'other', type: 'full', purpose: 'extinguish'}`
 * (OW-COMBAT-ACTIONS «Другие действия»); тест Ловкости: `extinguishBase` состояния (−20;
 * пирофорный наруч +0 [Ц5]) + `Σ extinguishMods` (усталость −10, приказ священника −20 [Ц6],
 * модификаторы Мастера). Успех → `burning = null`; усталость остаётся (D-105 «а»). После попытки
 * (успех **или** провал) персонаж сбит с ног — `prone`.
 * @rule OW-COMBAT-FIRE
 * @param {{burning: object, agility: number, mods?: number[], roll: number}} ctx
 * @returns {{action: object, target: number, success: boolean, extinguished: boolean, burning: object|null, prone: boolean}}
 * @throws {RangeError} состояние/вход не по контракту
 */
export function extinguish(ctx) {
  ctx = optionalObject(ctx, "extinguish"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const target = extinguishTarget(ctx.burning, ctx.agility, ctx.mods);
  const roll = int100(ctx.roll, "roll");
  const test = resolveRolledTest(roll, target);
  return {
    action: { id: "other", type: "full", purpose: "extinguish" },
    target,
    success: test.success,
    extinguished: test.success,
    burning: test.success ? null : ctx.burning,
    prone: true, // D-107 «г»: после попытки — сбит с ног
  };
}

/**
 * Помощь горящему (п. 3а, D-114 «з»): другой персонаж рядом тратит полное действие
 * `{id: 'other', type: 'full', purpose: 'extinguishOther'}` и проходит **свой** тест Ловкости
 * (`extinguishBase` горящего + `Σ extinguishMods` — приказ священника −20 [Ц6] — и условия
 * Мастера). Успех → `burning = null` у горящего; помощник не сбит с ног, положение горящего не
 * меняется; провал — ничего (повтор в следующий ход).
 * @rule OW-COMBAT-FIRE
 * @param {{burning: object, agility: number, mods?: number[], roll: number}} ctx
 * @returns {{action: object, target: number, success: boolean, extinguished: boolean, burning: object|null, helperProne: boolean}}
 * @throws {RangeError} состояние/вход не по контракту
 */
export function extinguishOther(ctx) {
  ctx = optionalObject(ctx, "extinguishOther"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const target = extinguishTarget(ctx.burning, ctx.agility, ctx.mods);
  const roll = int100(ctx.roll, "roll");
  const test = resolveRolledTest(roll, target);
  return {
    action: { id: "other", type: "full", purpose: "extinguishOther" },
    target,
    success: test.success,
    extinguished: test.success,
    burning: test.success ? null : ctx.burning,
    helperProne: false, // вывод п. 3а: prone — следствие катания самого горящего
  };
}
