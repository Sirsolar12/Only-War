/**
 * Подавление огнём и контроль сектора (OW-COMBAT-SUPPRESSION): тест подавления (сложность по источнику,
 * внешние модификаторы, криганцы D-074 «в», невосприимчивость, автоуспех сервитора, переброс «Стальных
 * нервов»), состояние «подавлен огнём» (бюджет хода через `actionCaps` ACTIONS п. 2.2a, −20 к ДБ, укрытие,
 * снятие тестом в конце хода, ближний бой), объявление области контроля сектора / огня на подавление,
 * очерёдность выстрела контроля (D-021, «Неусыпный страж», «Аккатран») и признак осечки для тестов подавления
 * (D-074 «а», D-076 «в»). Тест ДБ огня на подавления, число попаданий, цели и зоны — `OW-COMBAT-ACTIONS` п. 6;
 * броня — `OW-COMBAT-ARMOUR` (D-053); осечки — `OW-COMBAT-JAMS`; отмена контроля сектора — `aimAfter` ACTIONS п. 4.2.
 * Состояния (`pinned`, снятие приказами/психосилами, срок контроля, следование сервитора во времени) применяет
 * вызывающая сторона: модуль — чистые функции, вход не мутирует.
 */
import { resolveRolledTest } from "../dice/auto.mjs";
import { testTarget } from "../dice/modifiers.mjs";
import { resolveOpposed } from "../dice/opposed.mjs";
import { isDouble } from "./doubles-comrade.mjs";
import { optionalObject, optionalArray, optionalBool } from "./validate.mjs";
import { canActOutOfTurn } from "./actions.mjs";

const SOURCES = new Set(["suppressingFire", "overwatch", "other"]);
const BURST_MODES = new Set(["semiAuto", "fullAuto"]);
const OW_ACTIONS = new Set(["standardAttack", "semiAuto", "fullAuto"]);
const ARCS = new Set([45, 90]);

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;
const bool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };
const optBool = (v, name) => { if (v !== undefined && typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); };
const int100 = (v, name) => { if (!Number.isInteger(v) || v < 0 || v > 100) fail(`${name} должен быть целым 0–100: ${v}`); return v; };

/** Гранты переброса/дисциплины: массив `{ kind, source }`; вид переброса — `rerollPinning` (п. 0). */
function grantsOf(list) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) fail("grants — массив { kind, source }"); // Q-263 (C-068): null — RangeError
  return list.map((g, i) => {
    if (!g || typeof g !== "object" || Array.isArray(g) || !isStr(g.kind) || !isStr(g.source)) fail(`grants[${i}] — { kind, source }`);
    return g;
  });
}

/** Внешние модификаторы (п. 0): `[{ source, value }]`, `value` — конечное число; условия проверяет владелец. */
function externalsOf(list) {
  if (list === undefined) return [];
  if (!Array.isArray(list)) fail("external — массив { source, value }"); // Q-263 (C-068): null — RangeError
  return list.map((m, i) => {
    if (!m || typeof m !== "object" || Array.isArray(m) || !isStr(m.source)) fail(`external[${i}] — { source, value }`);
    if (typeof m.value !== "number" || !Number.isFinite(m.value)) fail(`external[${i}].value должен быть числом: ${m.value}`);
    return { source: m.source, value: m.value };
  });
}

/**
 * Броски теста (п. 1.3, п. 0): `rolls` — массив из одного или двух к100; два — переброс.
 * Третий и далее — «второй переброс одного теста», ошибка данных.
 */
function rollsOf(ctx, needed) {
  const rolls = optionalArray(ctx.rolls, "ctx.rolls"); // Q-263 (C-068): null/запись — RangeError
  if (rolls.length > 2) fail(`второй переброс одного теста не допускается (rolls: ${rolls.length} бросков)`);
  for (const [i, r] of rolls.entries()) {
    if (!Number.isInteger(r) || r < 1 || r > 100) fail(`rolls[${i}] — к100 (целое 1–100): ${r}`);
  }
  if (needed && rolls.length === 0) fail("нужен бросок к100 (rolls)");
  return rolls;
}

/**
 * Исход теста по броскам (п. 1.3, п. 0): 01/100 — `resolveRolledTest` (D-014); провал при гранте
 * `rerollPinning` — переброс (`rolls[1]`, обязателен), результат переброса окончательный.
 */
function resolveRolls(rolls, grants, target) {
  const [first, reroll] = rolls;
  let finalRoll = first;
  let deg = resolveRolledTest(first, target);
  if (!deg.success && grants.some((g) => g.kind === "rerollPinning")) {
    if (reroll === undefined) fail("грант rerollPinning: проваленный тест — нужен бросок переброса (rolls[1])");
    finalRoll = reroll;
    deg = resolveRolledTest(reroll, target);
  }
  return { finalRoll, result: deg.success ? "pass" : "fail" };
}

/**
 * Товарищ (п. 1.5, ревью 2): передаётся всегда, когда у персонажа есть товарищ, — в том числе вне области;
 * все признаки — явно (false не подставляется, как в `OW-COMBAT-DOUBLES-COMRADE`).
 */
function comradeOf(comrade) {
  if (comrade === undefined) return null; // «товарища нет» — только отсутствие поля (ответ аналитика C-068; явный null — RangeError)
  if (!comrade || typeof comrade !== "object" || Array.isArray(comrade)) fail("comrade должен быть объектом { inArea, pinned, immune, autoPass, engaged }");
  for (const k of ["inArea", "pinned", "immune", "autoPass", "engaged"]) {
    if (typeof comrade[k] !== "boolean") fail(`comrade.${k} обязателен и должен быть boolean (не подставлять false): ${comrade[k]}`);
  }
  return comrade;
}

/**
 * Тест подавления (п. 1): сложность по источнику (огонь на подавление −10/−20, контроль сектора +0,
 * прочее — `difficulty` источника), внешние модификаторы (п. 0), криганцы (D-074 «в» — штрафы отбрасываются),
 * предел ±60 (`OW-CORE-DIFFICULTY`, D-016), один общий бросок персонажа (переброс — его гранты).
 * Исходы раздельные: `self` — персонаж, `comrade` — товарищ (п. 1.5, «Железная дисциплина» п. 5.2);
 * `followsController` — только при товарище-сервиторе (`comrade.autoPass`, п. 1.6, ревью 3–4).
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Боевые условия/Подавление огнём.md — с. 246: средний тест Силы Воли
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — трудный (−10) / сложный (−20)
 * @see Only War — Книга правил/08 Бой/Действия/Контроль сектора (Overwatch).md — средний (+0) тест
 * @see Only War — Книга правил/08 Бой/19 Исполнение приказов.md — товарищ: исход по броску персонажа
 * @param {object} ctx `{ wp, source, burstMode?, difficulty?, inArea?, comrade?, external?, kriegDoctrine?,
 *   immune?, autoPass?, alreadyPinned?, engaged?, grants?, rolls, round?, shooterId? }`
 * @returns {{target: number, rolled: boolean, finalRoll?: number, result?: 'pass'|'fail',
 *   self: 'pass'|'fail'|'immune'|'noChange'|null, comrade?: 'pass'|'fail'|'immune'|'noChange'|null,
 *   followsController?: boolean, pinned: object|null}}
 * @throws {RangeError} ошибки данных (п. «Ошибки данных» карточки); при нужном броске без `rolls` — тоже
 */
export function pinningTest(ctx) {
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) fail("ctx должен быть объектом");
  if (!SOURCES.has(ctx.source)) fail(`source: ${ctx.source} (suppressingFire | overwatch | other)`);
  const wp = int100(ctx.wp, "wp");
  optBool(ctx.inArea, "inArea");
  optBool(ctx.kriegDoctrine, "kriegDoctrine");
  optBool(ctx.immune, "immune");
  optBool(ctx.autoPass, "autoPass");
  optBool(ctx.alreadyPinned, "alreadyPinned");
  optBool(ctx.engaged, "engaged");
  const inArea = ctx.inArea ?? true;
  const grants = grantsOf(ctx.grants);
  const comrade = comradeOf(ctx.comrade);

  // п. 1.1 — сложность по источнику
  let difficulty;
  if (ctx.source === "suppressingFire") {
    if (!BURST_MODES.has(ctx.burstMode)) fail(`burstMode: ${ctx.burstMode} (semiAuto | fullAuto)`);
    if (ctx.difficulty !== undefined) fail("difficulty при suppressingFire задаёт правило (−10 / −20 по burstMode)");
    difficulty = ctx.burstMode === "fullAuto" ? -20 : -10;
  } else if (ctx.source === "overwatch") {
    if (ctx.difficulty !== undefined) fail("difficulty при overwatch задаёт правило (средний +0)");
    difficulty = 0;
  } else {
    difficulty = ctx.difficulty ?? 0;
  }
  if (!Number.isInteger(difficulty) || difficulty % 10 !== 0 || difficulty < -60 || difficulty > 60) {
    fail(`difficulty: ${difficulty} (целое, кратное 10, в −60…+60 — уровни OW-CORE-DIFFICULTY)`);
  }

  // п. 0 — криганцы (D-074 «в»): штрафы отбрасываются, бонусы сохраняются
  const krieg = ctx.kriegDoctrine === true;
  const diff = krieg && difficulty < 0 ? 0 : difficulty;
  const ext = externalsOf(ctx.external).filter((m) => !krieg || m.value >= 0);
  const { target } = testTarget(wp, [diff, ...ext.map((m) => m.value)]); // п. 1.2, предел ±60 — OW-CORE-DIFFICULTY (D-016)

  // п. 1.3 — кто тестируемый; бросок один — персонажа (его СВ, модификаторы и переброс)
  const charTestable = inArea && ctx.immune !== true && ctx.alreadyPinned !== true && ctx.engaged !== true && ctx.autoPass !== true;
  const comTestable = comrade !== null && comrade.inArea && !comrade.pinned && !comrade.immune && !comrade.autoPass && !comrade.engaged;
  const rolled = charTestable || comTestable;
  const rolls = rollsOf(ctx, rolled);
  const resolved = rolled ? resolveRolls(rolls, grants, target) : null;
  const result = resolved?.result;

  // п. 1.4 — исход персонажа
  let self;
  if (!inArea) self = null;
  else if (ctx.immune === true) self = "immune";
  else if (ctx.alreadyPinned === true || ctx.engaged === true) self = "noChange";
  else if (ctx.autoPass === true) self = "pass";
  else self = result;

  // п. 1.5 — исход товарища (п. 5.1 — только наложение; п. 5.2 — «Железная дисциплина», дубль по D-013)
  let comradeOut = null;
  if (comrade !== null && comrade.inArea) {
    if (comrade.immune) comradeOut = "immune";
    else if (comrade.engaged || comrade.pinned) comradeOut = "noChange";
    else if (comrade.autoPass) comradeOut = "pass";
    else if (result === "fail" && grants.some((g) => g.kind === "ironDiscipline")) {
      comradeOut = isDouble(resolved.finalRoll) ? "fail" : "pass";
    } else comradeOut = result;
  }

  const out = { target, rolled, self, comrade: comradeOut };
  if (resolved) { out.finalRoll = resolved.finalRoll; out.result = result; }

  // п. 1.6 — следование сервитора (ревью 3–4): только у товарища с autoPass, по состоянию персонажа после события
  if (comrade !== null && comrade.autoPass === true) {
    out.followsController = self === "fail" || (ctx.alreadyPinned === true && ctx.engaged !== true && ctx.immune !== true);
  }

  // п. 1.4 / п. 2 — только self меняет состояние персонажа
  if (self === "fail") {
    if (!Number.isInteger(ctx.round) || ctx.round < 1) fail(`round (начало подавления) должен быть целым ≥ 1: ${ctx.round}`);
    if (!isStr(ctx.shooterId)) fail(`shooterId (источник подавления) — непустая строка: ${ctx.shooterId}`);
    out.pinned = { since: ctx.round, byId: ctx.shooterId };
  } else out.pinned = null;
  return out;
}

/**
 * Снятие подавления тестом (п. 2.4): в конце своего хода — средний (+0) тест Силы Воли + `external` (п. 0);
 * лёгкий (+30), если `inCover` **или** `notFiredUpon` — одно облегчение, не суммируется. Окно «не стреляли» —
 * с начала прошлого хода до теста (D-076 «б»), флаг передаёт вызывающая сторона (журнал атак).
 * Успех → `removed: true` — подавление снято со следующего хода (у товарища — вместе, D-074 «г»).
 * Переброс — грант `rerollPinning` (п. 0, «Стальные нервы» называют оба теста).
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Боевые условия/Подавление огнём.md — с. 246: тест в конце хода, +0 / +30
 * @param {object} ctx `{ wp, inCover, notFiredUpon, external?, kriegDoctrine?, grants?, rolls }`
 * @returns {{target: number, rolled: boolean, finalRoll: number, result: 'pass'|'fail', removed: boolean}}
 * @throws {RangeError} ошибки данных; при нужном броске без `rolls` — тоже
 */
export function pinningRecovery(ctx) {
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) fail("ctx должен быть объектом");
  const wp = int100(ctx.wp, "wp");
  const inCover = bool(ctx.inCover, "inCover");
  const notFiredUpon = bool(ctx.notFiredUpon, "notFiredUpon");
  optBool(ctx.kriegDoctrine, "kriegDoctrine");
  const krieg = ctx.kriegDoctrine === true;
  const ext = externalsOf(ctx.external).filter((m) => !krieg || m.value >= 0);
  const difficulty = inCover || notFiredUpon ? 30 : 0; // одно облегчение, не суммируется
  const { target } = testTarget(wp, [difficulty, ...ext.map((m) => m.value)]);
  const grants = grantsOf(ctx.grants);
  const rolls = rollsOf(ctx, true);
  const { finalRoll, result } = resolveRolls(rolls, grants, target);
  return { target, rolled: true, finalRoll, result, removed: result === "pass" };
}

/**
 * Состояние «подавлен огнём» (п. 2.1, 2.3, 5.4): бюджет хода — `actionCaps` для `validateTurn` (ACTIONS п. 2.2a),
 * ограничение передвижения `constraint` и цель движения `moveGoal` (D-118 «в»; геометрия — Мастер / `OW-UI-*`).
 * Персонаж в укрытии — одно частичное действие (любое), покидать укрытие нельзя, кроме отступления; вне
 * укрытия — единственное частичное `move` к ближайшему укрытию (укрытия нет — прочь от источника подавления).
 * Товарищ (п. 5.4): не в укрытии — только `move` к укрытию; в укрытии — не действует (`cap: 'none'`).
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Боевые условия/Подавление огнём.md — с. 246: одно частичное действие, укрытие
 * @see Only War — Книга правил/08 Бой/19 Исполнение приказов.md — товарищ обязан занимать укрытия и не действует
 * @param {{inCover: boolean, coverNearby: boolean, isComrade?: boolean}} ctx
 * @returns {{constraint: 'stayInCover'|'seekCover'|'withdraw'|null, actionCaps: Array<{source: string, cap: string, only?: string[]}>, moveGoal: 'nearestCover'|'awayFromSuppressor'|null}}
 * @throws {RangeError} `inCover` / `coverNearby` / `isComrade` не boolean
 */
export function pinnedState(o = {}) {
  const { inCover, coverNearby, isComrade = false } = optionalObject(o, "pinnedState"); // Q-263 (C-068): null/массив — RangeError
  bool(inCover, "inCover");
  bool(coverNearby, "coverNearby");
  bool(isComrade, "isComrade");
  if (isComrade) {
    if (inCover) return { constraint: null, actionCaps: [{ source: "pinned", cap: "none" }], moveGoal: null };
    return {
      constraint: null,
      actionCaps: [{ source: "pinned", cap: "oneHalf", only: ["move"] }],
      moveGoal: coverNearby ? "nearestCover" : "awayFromSuppressor",
    };
  }
  if (inCover) return { constraint: "stayInCover", actionCaps: [{ source: "pinned", cap: "oneHalf" }], moveGoal: null };
  return {
    constraint: coverNearby ? "seekCover" : "withdraw",
    actionCaps: [{ source: "pinned", cap: "oneHalf", only: ["move"] }],
    moveGoal: coverNearby ? "nearestCover" : "awayFromSuppressor",
  };
}

/**
 * −20 к тестам Дальнего боя подавленного (п. 2.2) — модификатор к любому тесту ДБ; сумма с модификаторами
 * действия (`attackTestModifiers`, `OW-COMBAT-ACTIONS` п. 4) и предел ±60 — `OW-CORE-DIFFICULTY`.
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Боевые условия/Подавление огнём.md — с. 246: штраф −20 на тесты Дальнего боя
 * @returns {Array<{source: string, value: number}>}
 */
export function pinnedDbModifiers() {
  return [{ source: "pinned", value: -20 }];
}

/**
 * Подавленный не может сам вступить в ближний бой ради сброса (п. 2.5): `move` в контакт с врагом —
 * `PINNED_ENGAGE` (Мастер может разрешить, `OW-UI-*` — тогда вызывающая сторона не применяет запрет).
 * Втянут врагом — подавление снято (`pinned = null`, применяет вызывающая сторона).
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Боевые условия/Подавление огнём.md — с. 246: вовлечённый в ближний бой сбрасывает подавление
 * @param {{engagesEnemy: boolean}} ctx `engagesEnemy` — приведёт ли движение в контакт с врагом (карта / Мастер)
 * @returns {{ok: boolean, code?: 'PINNED_ENGAGE'}}
 * @throws {RangeError} `engagesEnemy` не boolean
 */
export function pinnedMove(o = {}) {
  const { engagesEnemy } = optionalObject(o, "pinnedMove"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  bool(engagesEnemy, "engagesEnemy");
  return engagesEnemy ? { ok: false, code: "PINNED_ENGAGE" } : { ok: true };
}

/**
 * Очерёдность при совпадении выстрела контроля с действием другого (п. 3.4): сравнение Ловкости
 * (у «Неусыпного стража» — Восприятия [Ц29], и в сравнении, и в состязательном тесте); выше — первым.
 * Равенство → состязательный тест по `OW-CORE-OPPOSED`; лазган «Аккатран Mk IV» даёт +10 к этому тесту
 * контролирующего [Ц32] (не к сравнению). «Оба провалились» (и полное равенство результатов) — переброс
 * обоими до победителя: вызывающая сторона бросает обоим заново и вызывает снова (`outcome: 'bothFailed'`).
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Действия/Контроль сектора (Overwatch).md — с. 239: первым — выше Ловкость, иначе состязательный тест
 * @param {{ag: number, per?: number, vigilant?: boolean, accatran?: boolean, roll?: number}} ow контролирующий
 * @param {{ag: number, roll?: number}} other другой персонаж
 * @returns {{first: 'ow'|'other'|null, opposed: null|{owTarget: number, otherTarget: number, outcome: 'win'|'bothFailed'|null, winner: 'ow'|'other'|null}}}
 * @throws {RangeError} характеристики не целые 0–100; у «Неусыпного стража» нет `per`; брошена только одна сторона
 */
export function overwatchOrder(ow, other) {
  if (!ow || typeof ow !== "object" || Array.isArray(ow)) fail("ow должен быть объектом");
  if (!other || typeof other !== "object" || Array.isArray(other)) fail("other должен быть объектом");
  const ag = int100(ow.ag, "ow.ag");
  const otherAg = int100(other.ag, "other.ag");
  optionalBool(ow.vigilant, "ow.vigilant"); // Q-269 R4/C-077: boolean при заданном — ?? false нормализовал null (D-146)
  optionalBool(ow.accatran, "ow.accatran");
  const char = ow.vigilant === true ? int100(ow.per, "ow.per") : ag;
  if (char !== otherAg) return { first: char > otherAg ? "ow" : "other", opposed: null };
  const owTarget = char + (ow.accatran === true ? 10 : 0);
  const otherTarget = otherAg;
  if (ow.roll === undefined && other.roll === undefined) {
    return { first: null, opposed: { owTarget, otherTarget, outcome: null, winner: null } };
  }
  if ((ow.roll === undefined) !== (other.roll === undefined)) fail("состязательный тест: нужны броски обеих сторон (ow.roll, other.roll)");
  const side = (roll, target, charValue, name) => {
    const deg = resolveRolledTest(int100(roll, `${name}.roll`), target);
    return { success: deg.success, dos: deg.dos, bonus: Math.floor(charValue / 10), roll };
  };
  const res = resolveOpposed(side(ow.roll, owTarget, char, "ow"), side(other.roll, otherTarget, otherAg, "other"));
  if (res.outcome === "win") {
    const winner = res.winner === "a" ? "ow" : "other";
    return { first: winner, opposed: { owTarget, otherTarget, outcome: "win", winner } };
  }
  return { first: null, opposed: { owTarget, otherTarget, outcome: "bothFailed", winner: null } }; // переброс обоими (п. 3.4)
}

/**
 * Объявление области (п. 3.1, п. 4.1): контроль сектора — выбранное действие ∈ {`standardAttack`, `semiAuto`,
 * `fullAuto`} и условие (текст); огонь на подавление — режим стрельбы разрешается при выстреле (п. 4.2–4.3).
 * Область — 45° (90° — «Недреманное око» стража в контакте с товарищем [Ц31], техника «Сторожевой» — карточка
 * техники). Требования оружия — `canUseAction` (`OW-COMBAT-ACTIONS` п. 5); срок, отмена и однократность — п. 3.2–3.3.
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Действия/Контроль сектора (Overwatch).md — с. 239: 45-градусный угол, выбор действия
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — с. 240: 45-градусный угол, оружие с очередями
 * @param {{kind: 'overwatch'|'suppressingFire', arcDeg: number, action?: string, condition?: string}} ctx
 * @returns {{kind: 'overwatch'|'suppressingFire', arcDeg: 45|90, action?: 'standardAttack'|'semiAuto'|'fullAuto', condition?: string}}
 * @throws {RangeError} `kind` не вид действия области; `arcDeg` вне {45, 90}; действие контроля вне трёх допустимых
 */
export function declareAreaAction(ctx = {}) {
  if (!ctx || typeof ctx !== "object" || Array.isArray(ctx)) fail("ctx должен быть объектом");
  if (ctx.kind !== "overwatch" && ctx.kind !== "suppressingFire") fail(`kind: ${ctx.kind} (overwatch | suppressingFire)`);
  if (!ARCS.has(ctx.arcDeg)) fail(`arcDeg: ${ctx.arcDeg} (45 | 90)`);
  const out = { kind: ctx.kind, arcDeg: ctx.arcDeg };
  if (ctx.kind === "overwatch") {
    if (!OW_ACTIONS.has(ctx.action)) fail(`выбранное действие контроля: ${ctx.action} (standardAttack | semiAuto | fullAuto)`);
    out.action = ctx.action;
  }
  if (ctx.condition !== undefined) {
    if (!isStr(ctx.condition)) fail(`condition — непустая строка: ${ctx.condition}`);
    out.condition = ctx.condition;
  }
  return out;
}

/**
 * Срабатывание контроля сектора (п. 3.2, D-134 «б»): выстрел исполняется **вне своего хода** без
 * `validateTurn` — сначала `canActOutOfTurn` (`OW-COMBAT-ACTIONS` п. 2a). Долг «Спасителя»
 * (`cap: 'all'`) → `CAPPED`: выстрела нет, контроль **не снимается** (это не срабатывание —
 * `aimAfter` не вызывается) и истекает как обычно в начале следующего хода персонажа (срок —
 * до начала следующего хода). Иначе выстрел разрешён: выбранное действие ACTIONS п. 5, отмена
 * и прицел — `aimAfter` ACTIONS п. 4.2 (вызывающая сторона).
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Действия/Контроль сектора (Overwatch).md — с. 239: срабатывает один раз
 * @param {{actionCaps?: Array<{source: string, cap: string, only?: string[]}>}} ctx `{ actionCaps }` — долги владельца контроля (ACTIONS п. 2a)
 * @returns {{ok: true} | {ok: false, code: 'CAPPED'}}
 * @throws {RangeError} `actionCaps` не по контракту ACTIONS п. 2a
 */
export function overwatchTrigger(o = {}) {
  const { actionCaps } = optionalObject(o, "overwatchTrigger"); // Q-263 (C-068): null/массив — RangeError
  const r = canActOutOfTurn({ actionCaps });
  return r.ok ? { ok: true } : { ok: false, code: r.code }; // CAPPED — единственный код canActOutOfTurn
}

/**
 * Была ли осечка у огня на подавление / выстрела контроля и режим для сложности тестов подавления
 * (п. 1.1, п. 4.3, п. 3.6; D-074 «а», D-076 «в»). Признак осечки — событие `jam` с `source: 'attack'` в
 * `events[]` результата `OW-COMBAT-JAMS`; не `jammed` (подключённое интегрированное) и не `forcedMiss`
 * (защищённый промах). Тесты есть, если выстрелил хотя бы один ствол без осечки; режим — `fullAuto`, если
 * среди выстреливших без осечки есть длинная очередь, иначе `semiAuto`. Для контроля сектора сложность
 * всегда +0 — `burstMode` вызывающая сторона игнорирует.
 * @rule OW-COMBAT-SUPPRESSION
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — осечка 94–00 (с. 240)
 * @param {Array<{burstMode: 'semiAuto'|'fullAuto', events?: object[]}>} shots по стволу; `events` — из `resolveJam`
 * @returns {{tests: boolean, burstMode: 'semiAuto'|'fullAuto'|null}}
 * @throws {RangeError} пустой список, `burstMode` вне двух режимов, `events` не массив
 */
export function suppressionBurstMode(shots) {
  if (!Array.isArray(shots) || shots.length === 0) fail("shots — непустой массив выстрелов { burstMode, events }");
  let tests = false;
  let full = false;
  for (const [i, s] of shots.entries()) {
    if (!s || typeof s !== "object" || Array.isArray(s)) fail(`shots[${i}] — { burstMode, events }`);
    if (!BURST_MODES.has(s.burstMode)) fail(`shots[${i}].burstMode: ${s.burstMode} (semiAuto | fullAuto)`);
    const events = optionalArray(s.events, `shots[${i}].events`); // Q-263 (C-068): null — RangeError, отсутствие — []
    for (const e of events) { // Q-269/C-077: элементы — записи { type, source } (JSDoc object[])
      if (!e || typeof e !== "object" || Array.isArray(e)) fail(`shots[${i}].events[] — запись события`);
    }
    const jammedShot = events.some((e) => e.type === "jam" && e.source === "attack");
    if (!jammedShot) {
      tests = true;
      if (s.burstMode === "fullAuto") full = true;
    }
  }
  return { tests, burstMode: tests ? (full ? "fullAuto" : "semiAuto") : null };
}
