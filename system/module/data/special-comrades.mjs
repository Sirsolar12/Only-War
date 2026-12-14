/**
 * Особые товарищи: четыре состояния (огрин, преторианец, фанатик, «Малыш»), общий срок исцеления,
 * «Клипей» — защитное поле, электрогладий, директивы «Гладиус Ультра» и «Перехват», общее правило
 * приказов атаковать (OW-COMBAT-SPECIAL-COMRADES; D-139 «а»–«е», D-141 «а»–«г»).
 *
 * Стыки — живые, формулы соседей не дублируются: отдача директив — `giveOrder` (OW-COMBAT-ORDERS
 * п. 1), бюджет товарища и проверка хода персонажа — `validateTurn` (OW-COMBAT-ACTIONS), переходы
 * обычного товарища — `applyComradeHit` (OW-COMBAT-DOUBLES-COMRADE), контакт — `inContact`
 * (OW-COMBAT-CONTACT), порог укрытия — вход `stoppedByCover` = ¬`comradeHit` выхода
 * `resolveArmourHit` (OW-COMBAT-ARMOUR п. 7), автопробел 01/100 и предел ±60 — `resolveRolledTest`/
 * `testTarget` (OW-CORE-AUTO-SUCCESS-FAILURE, OW-CORE-DIFFICULTY D-016). Константы теста «Медики»
 * (`MEDICAE_MOD`, трудный −10) и срок `HEAL_DAYS` — OW-COMBAT-ORDERS.
 */

import { validateTurn } from "./actions.mjs";
import { optionalObject, optionalArray, optionalBool, requireRecord, requireObject } from "./validate.mjs";
import { giveOrder, hasFourStages, HEAL_DAYS } from "./orders.mjs";
import { applyComradeHit } from "./doubles-comrade.mjs";
import { inContact } from "./contact.mjs";
import { testTarget } from "../dice/modifiers.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;
const isInt = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) fail(`${name} должен быть целым ≥ ${min}: ${v}`);
  return v;
};

/**
 * Форма журнала приказов `ordersThisTurn` — та же, что на входе `giveOrder` (ORDERS п. 1, OR-02/OR-03):
 * массив записей `{ comrade, order, kind }`, вложенный `group` — запись `{ instance, max }`.
 * Вызывается обёртками до их ранних возвратов — форма всего входа до веток (D-149), полная
 * проверка остаётся за единственным владельцем `giveOrder`.
 * @internal
 */
function assertOrdersThisTurnForm(list, fn) {
  if (list === undefined) return; // необязательный (JSDoc «?»)
  if (!Array.isArray(list)) fail(`${fn}: ordersThisTurn должен быть массивом: ${String(list)}`);
  for (const [i, e] of list.entries()) {
    if (!e || typeof e !== "object" || Array.isArray(e)) fail(`ordersThisTurn[${i}] — запись приказа { kind, order, comrade, group? }`);
    if (!isStr(e.comrade)) fail(`ordersThisTurn[${i}].comrade должен быть непустой строкой`);
    if (!isStr(e.order)) fail(`ordersThisTurn[${i}].order должен быть непустой строкой`);
    if (!isStr(e.kind)) fail(`ordersThisTurn[${i}].kind должен быть непустой строкой`);
    if (e.group !== undefined) {
      if (!e.group || typeof e.group !== "object" || Array.isArray(e.group)) fail(`ordersThisTurn[${i}].group — объект { instance, max }`);
      if (!isStr(e.group.instance)) fail(`ordersThisTurn[${i}].group.instance должен быть непустой строкой`);
      isInt(e.group.max, `ordersThisTurn[${i}].group.max`, 1);
    }
  }
}


const comradeOf = (c, name = "comrade") => {
  if (!c || typeof c !== "object" || Array.isArray(c)) fail(`${name} должен быть объектом`);
  return c;
};

/** Наборы состояний п. 0/1: у товарища с четырьмя состояниями — без `wounded`, с `lightly`/`heavily`. */
const FOUR_STATES = ["healthy", "lightlyWounded", "heavilyWounded", "dead"];
const COMMON_STATES = ["healthy", "wounded", "dead"];
// Наборы п. 0 из карточки ORDERS/SPECIAL-COMRADES (у orders.mjs они приватные, дубль без цикла):
const COMRADE_TYPES = new Set(["common", "ogryn", "ratling", "servitor", "veteran"]);
const SERVITOR_KINDS = new Set(["combat", "pugnis", "clypeus", "gunner", "labour", "multitask", "mining"]);

/**
 * Форма товарища п. 0 для функций модуля: запись с непустым `id`, `type` из набора, boolean
 * `temporary`, корпус/класс/фазы по своим типам, `state` из набора состояния, boolean-флаги
 * (`fieldSpent`, `takeCover`), запись `interdiction` с boolean `spent`. Читаемые поля — строго:
 * неверная форма — ошибка данных, а не «молча нет признака» (B-064, D-148).
 */
function checkComradeBase(c) {
  c = comradeOf(c);
  if (!isStr(c.id)) fail(`comrade.id должен быть непустой строкой: ${String(c.id)}`);
  if (!COMRADE_TYPES.has(c.type)) fail(`comrade.type: ${c.type} (common | ogryn | ratling | servitor | veteran)`);
  if (typeof c.temporary !== "boolean") fail(`comrade.temporary должен быть boolean: ${c.temporary}`);
  if (c.praetorian !== undefined && typeof c.praetorian !== "boolean") fail(`comrade.praetorian должен быть boolean: ${c.praetorian}`);
  if (c.type === "servitor" && c.servitorKind !== undefined && !SERVITOR_KINDS.has(c.servitorKind)) {
    fail(`comrade.servitorKind: ${c.servitorKind} (combat | pugnis | clypeus | gunner | labour | multitask | mining)`);
  }
  const four = hasFourStages(c); // проверяет fourStages (п. 0/1)
  const states = four ? FOUR_STATES : COMMON_STATES;
  if (!states.includes(c.state)) fail(`comrade.state: ${c.state} (${states.join(" | ")})`);
  if (c.fieldSpent !== undefined && typeof c.fieldSpent !== "boolean") fail(`comrade.fieldSpent должен быть boolean: ${c.fieldSpent}`);
  if (c.takeCover !== undefined && typeof c.takeCover !== "boolean") fail(`comrade.takeCover должен быть boolean: ${c.takeCover}`);
  if (c.hiding !== undefined && c.hiding !== "scene") fail(`comrade.hiding: ${c.hiding} ('scene' или поле отсутствует)`);
  if (c.playingDead !== undefined && typeof c.playingDead !== "boolean") fail(`comrade.playingDead должен быть boolean: ${c.playingDead}`);
  if (c.interdiction !== undefined) {
    if (!c.interdiction || typeof c.interdiction !== "object" || Array.isArray(c.interdiction) || typeof c.interdiction.spent !== "boolean") {
      fail("comrade.interdiction — запись { spent: boolean }");
    }
  }
  return c;
}

/** Предикат четырёх состояний — карточка-владелец OW-COMBAT-SPECIAL-COMRADES п. 1; реализация хостится в `orders.mjs` (без циклического импорта). @rule OW-COMBAT-SPECIAL-COMRADES */
export { hasFourStages };

/**
 * Счётчик исцеления после нового ранения (п. 3.1, D-141 «б»): срок **перезапускается** с 7 дней
 * (`HEAL_DAYS` ORDERS) — прежние сокращения теряются (срок от последнего ранения), сделанные тесты
 * остаются учтёнными, новое ранение даёт право ещё на один тест (`wounds + 1`).
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{days?: number, wounds?: number, tests?: number}} [heal] прежний счётчик
 * @returns {{days: number, wounds: number, tests: number}}
 */
export function woundTerm(heal) {
  // B-064 (D-146): heal — необязательная запись; явный null/массив — ошибка данных, не «первое ранение»
  const h = optionalObject(heal, "heal");
  if (h.days !== undefined) isInt(h.days, "heal.days"); // D-149: заданное поле проверяется, даже если вывод берёт HEAL_DAYS
  // Q-263 №3 (C-071, ruling аналитика): `?? 0` формулы — умолчание ОТСУТСТВУЮЩЕГО счётчика
  // (первое ранение); явный null — RangeError (D-146: null ≠ отсутствие)
  return {
    days: HEAL_DAYS,
    wounds: isInt(h.wounds === undefined ? 0 : h.wounds, "heal.wounds") + 1,
    tests: isInt(h.tests === undefined ? 0 : h.tests, "heal.tests"),
  };
}

/** Целостность счётчика `heal` (п. 0): `{ days, wounds, tests }`, целые ≥ 0 — только у раненого с четырьмя состояниями. */
function checkHeal(heal) {
  if (!heal || typeof heal !== "object" || Array.isArray(heal)) fail("heal — счётчик { days, wounds, tests }");
  isInt(heal.days, "heal.days");
  isInt(heal.wounds, "heal.wounds");
  isInt(heal.tests, "heal.tests");
}

/**
 * Согласованность `heal` с состоянием (п. 0, ревью Q-253 B5): счётчик есть только у раненого
 * (`lightlyWounded` / `heavilyWounded`) товарища с четырьмя состояниями. Проверка сочетания
 * `state` / `hasFourStages` / `heal` выполняется **до** ранних выходов (ревью Q-254): `dead` или
 * `healthy` с заданным `heal` — ошибка данных, а не «без изменений»/успешное лечение.
 * @internal
 */
function checkHealConsistency(c) {
  if (c.heal === undefined) return;
  // B-064/B5 (Q-258): явный null/массив/примитив вместо счётчика — ошибка данных, а не «без изменений»
  checkHeal(c.heal);
  if (!hasFourStages(c) || (c.state !== "lightlyWounded" && c.state !== "heavilyWounded")) {
    fail(`heal — только у раненого (lightlyWounded | heavilyWounded) товарища с четырьмя состояниями, state: ${c.state}`);
  }
}

/** Удаление поля (иммутабельно): `heal`/`interdiction` удаляются при выздоровлении/смерти (п. 2.5, п. 3). */
const without = (obj, key) => {
  const copy = { ...obj };
  delete copy[key];
  return copy;
};

/**
 * Единая точка любого попадания по товарищу (п. 2): дубль, область «Взрыва»/«Распыляющего», атака
 * вне контакта, перенаправленный «Натиск». Порядок: мёртв — без изменений → укрытие «В укрытие!»
 * (`stoppedByCover` = ¬`comradeHit` выхода ARMOUR п. 7, D-141 «а»; попадание до поля не дошло,
 * поле не тратится) → защитное поле «Клипея» (первое попадание боя, кроме мгновенного убийства,
 * D-139 «б» [Ц9]) → мгновенное убийство Мастера (`dead` [Ц2], поле его не останавливает) →
 * переход состояния: четыре стадии по одной за попадание [Ц4][Ц5][Ц6][Ц7] или `applyComradeHit`
 * OW-COMBAT-DOUBLES-COMRADE [Ц1]; счётчик исцеления — только у четырёх состояний (п. 2.5).
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {object} comrade товарищ п. 0 (`state`, `servitorKind?`, `praetorian?`, `fourStages?`, `fieldSpent?`, `heal?`, `takeCover?`)
 * @param {{gmInstantKill?: boolean, stoppedByCover?: boolean}} [o] `stoppedByCover` — **условно
 *   обязательный** вход без безусловного умолчания (ревью Q-226 B1): при `takeCover: true`
 *   отсутствие → `RangeError`, при `takeCover ≠ true` отсутствие → `false`; явный `false` и
 *   отсутствие различаются
 * @returns {{comrade: object, absorbed: boolean}} новое состояние товарища; `absorbed` — поле «Клипея» остановило попадание
 * @throws {RangeError} `gmInstantKill`/`stoppedByCover` не boolean; `stoppedByCover` не задан при `takeCover: true`; `state` вне набора п. 1; `heal` при `state` вне `lightlyWounded`/`heavilyWounded` или без четырёх состояний (п. 0, ревью Q-253 B5)
 */
export function comradeHit(comrade, o = {}) {
  o = requireRecord(o, "comradeHit"); // B-064: null/декорированный массив второго аргумента — RangeError
  const c = checkComradeBase(comrade);
  if (o.gmInstantKill !== undefined && typeof o.gmInstantKill !== "boolean") fail(`gmInstantKill должен быть boolean: ${o.gmInstantKill}`);
  const gm = o.gmInstantKill ?? false;
  const four = hasFourStages(c); // проверяет и поле fourStages (п. 0)
  const states = four ? FOUR_STATES : COMMON_STATES;
  if (!states.includes(c.state)) fail(`comrade.state: ${c.state} (${states.join(" | ")})`);
  checkHealConsistency(c); // п. 0 (B5): до ранних выходов п. 2.1–2.2 — `dead` с `heal` — ошибка данных
  let coverStopped = false;
  if (o.stoppedByCover !== undefined) {
    if (typeof o.stoppedByCover !== "boolean") fail(`stoppedByCover должен быть boolean: ${o.stoppedByCover}`);
    coverStopped = o.stoppedByCover;
  } else if (c.takeCover === true) {
    fail("stoppedByCover обязателен при comrade.takeCover: true (п. 2.1a, ревью Q-226 B1 — без молчаливого false)");
  }
  if (c.state === "dead") return { comrade: c, absorbed: false }; // п. 2.1: поле не тратится
  if (coverStopped) return { comrade: c, absorbed: false }; // п. 2.1a: попадание до поля не дошло (D-141 «а»)
  if (c.servitorKind === "clypeus" && !gm && c.fieldSpent !== true) {
    return { comrade: { ...c, fieldSpent: true }, absorbed: true }; // п. 2.2 (D-139 «б»): состояние не меняется
  }
  if (gm) return { comrade: { ...without(c, "heal"), state: "dead" }, absorbed: false }; // п. 2.3 [Ц2]
  if (four) {
    const next = { healthy: "lightlyWounded", lightlyWounded: "heavilyWounded", heavilyWounded: "dead" }[c.state];
    if (next === "dead") return { comrade: { ...without(c, "heal"), state: "dead" }, absorbed: false }; // п. 2.5: heal удаляется
    return { comrade: { ...c, state: next, heal: woundTerm(c.heal) }, absorbed: false }; // пп. 2.4–2.5
  }
  return { comrade: { ...c, state: applyComradeHit(c.state) }, absorbed: false }; // п. 2.4 [Ц1]
}

/**
 * Исцеление товарища с четырьмя состояниями (п. 3, D-139 «а»): `healthy` целиком через 7 дней после
 * **последнего** ранения, с любой стадии; промежуточного `heavilyWounded → lightlyWounded` нет [Ц3].
 * Тест «Медики» — **один на каждое** ранение (D-110 «г»), трудный (−10, `MEDICAE_MOD` ORDERS —
 * модификатор теста отдающего; сюда приходит готовый `dos`):
 * `tests ≥ wounds` → `ALREADY_TREATED`; `dos = 0` (провал) — срок не меняется, тест истрачен;
 * `dos ≥ 1` — `days = max(0, days − dos)`; `days = 0` → `healthy`, `heal` удаляется.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{comrade: object, dos: number}} p товарищ с четырьмя состояниями и счётчиком `heal`
 * @returns {{ok: boolean, code?: string, comrade?: object}}
 * @throws {RangeError} несогласованный `heal` (п. 0, B5); не `hasFourStages` или нет `heal` (обычный товарищ — `healWound` ORDERS); `dos`/`heal` вне контракта
 */
export function healMedicae(p = {}) {
  p = requireRecord(p, "healMedicae"); // B-064: null/декорированный массив — RangeError
  const c = checkComradeBase(p.comrade);
  const dos = isInt(p.dos, "dos");
  checkHealConsistency(c); // п. 0 (B5): `healthy`/`dead` с `heal` — ошибка данных
  if (!hasFourStages(c) || !c.heal) fail("healMedicae — только раненый товарищ с четырьмя состояниями (обычный — healWound ORDERS п. 7)");
  checkHeal(c.heal);
  if (c.heal.tests >= c.heal.wounds) return { ok: false, code: "ALREADY_TREATED" };
  const heal = { days: c.heal.days, wounds: c.heal.wounds, tests: c.heal.tests + 1 };
  if (dos >= 1) heal.days = Math.max(0, heal.days - dos);
  if (heal.days === 0) return { ok: true, comrade: { ...without(c, "heal"), state: "healthy" } }; // сразу с тяжёлой стадии
  return { ok: true, comrade: { ...c, heal } };
}

/**
 * Прошло `days` дней (п. 3.3): `heal.days = max(0, days − days)`; 0 → `healthy`, `heal` удаляется.
 * Без счётчика (здоров, мёртв, обычный товарищ) — без изменений; согласованность заданного
 * счётчика с состоянием проверяется **до** этого выхода (п. 0, ревью Q-253 B5).
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{comrade: object, days: number}} p
 * @returns {object} товарищ (возможно, тот же объект — изменений нет)
 * @throws {RangeError} `days` не целое ≥ 0; `heal` при `state` вне `lightlyWounded`/`heavilyWounded` или без четырёх состояний (п. 0, B5)
 */
export function healTick(p = {}) {
  p = requireRecord(p, "healTick"); // B-064: null/декорированный массив — RangeError
  const days = isInt(p.days, "days");
  const c = checkComradeBase(p.comrade);
  checkHealConsistency(c); // п. 0 (B5): до раннего выхода — `dead` с `heal` — ошибка данных, а не «без изменений»
  if (!c.heal) return c;
  checkHeal(c.heal);
  const left = Math.max(0, c.heal.days - days);
  if (left === 0) return { ...without(c, "heal"), state: "healthy" };
  return { ...c, heal: { ...c.heal, days: left } };
}

/** Сброс защитного поля к новому бою (п. 4.3): `fieldSpent: false` — вызывает вызывающая сторона в начале каждого боя. @rule OW-COMBAT-SPECIAL-COMRADES */
export function newBattle(comrade) {
  return { ...checkComradeBase(comrade), fieldSpent: false };
}

/** ББ «Клипея» в приказах атаковать (п. 5, D-139 «е» [Ц8]): базовый 40, корпус «Преторианец» 55. @rule OW-COMBAT-SPECIAL-COMRADES */
export const CLYPEUS_WS = { base: 40, praetorian: 55 };

/**
 * ББ «Клипея» (п. 5): 55 при корпусе «Преторианец», иначе 40; состояние ранения ББ не меняет (п. 1).
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{praetorian?: boolean}} comrade
 * @returns {number}
 */
export function clypeusWS(comrade) {
  return checkComradeBase(comrade).praetorian === true ? CLYPEUS_WS.praetorian : CLYPEUS_WS.base;
}

/** Интегрированный электрогладий «Клипея» (п. 5, D-139 «е» [Ц8]): 1к10+10 Э, бонус Силы не прибавляется (`addSb: false`), БП 5, «Силовое поле» (EVASION п. 4.5), «Шоковое» (QUALITY-ONHIT). @rule OW-COMBAT-SPECIAL-COMRADES */
export const CLYPEUS_GLADIUS = { id: "clypeusGladius", mode: "melee", damage: { dice: 1, faces: 10, flat: 10, addSb: false }, damageType: "energy", pen: 5, traits: { powerField: true, shocking: true } };

/** Действие отдачи приказа атаковать — свободное с подтипом «Атака» (п. 6.1 [Ц17][Ц18]); запись в ход персонажа даёт `ATTACK_LIMIT` последующим атакам (ACTIONS). @rule OW-COMBAT-SPECIAL-COMRADES */
export const ATTACK_ORDER_ACTION = { id: "other", type: "free", subtypes: ["attack"] };

/** Действие отдачи директивы без атаки («Перехват») — свободное без подтипов (п. 6.1a, ревью Q-217 B2). @rule OW-COMBAT-SPECIAL-COMRADES */
export const DIRECTIVE_ACTION = { id: "other", type: "free", subtypes: [] };

const checkPcTurn = (pcTurn) => {
  if (!pcTurn || typeof pcTurn !== "object" || Array.isArray(pcTurn) || !Array.isArray(pcTurn.actions)) {
    fail("pcTurn — ход персонажа { actions: [...] }");
  }
  return pcTurn;
};

/**
 * Проверка отдачи приказа атаковать (п. 6.1): `validateTurn` хода персонажа с добавленным
 * `ATTACK_ORDER_ACTION` — **любая** ошибка → `{ ok: false, code: <код первой ошибки> }`
 * (`ATTACK_LIMIT` — персонаж уже атаковал, `CAPPED` — долг «Спасителя», `SURPRISED` и прочие,
 * ревью Q-217 B2); приказ не отдан, бюджет и журнал товарища не тронуты. Проверка — **до** ORDERS.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {object} pcTurn ход персонажа `{ actions: [...], actionCaps?, surprisedThisRound?, … }`
 * @returns {{ok: boolean, code?: string, pcAction?: object}}
 * @throws {RangeError} `pcTurn` без массива `actions`
 */
export function attackOrderCheck(pcTurn) {
  const t = checkPcTurn(pcTurn);
  const r = validateTurn({ ...t, actions: [...t.actions, ATTACK_ORDER_ACTION] });
  return r.ok ? { ok: true, pcAction: ATTACK_ORDER_ACTION } : { ok: false, code: r.errors[0].code };
}

/**
 * Проверка отдачи директивы без атаки (п. 6.1a, ревью Q-217 B2): как `attackOrderCheck`, но с
 * `DIRECTIVE_ACTION` (без подтипов) — подтипа «Атака» у персонажа не появляется.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {object} pcTurn ход персонажа `{ actions: [...], actionCaps?, … }`
 * @returns {{ok: boolean, code?: string, pcAction?: object}}
 * @throws {RangeError} `pcTurn` без массива `actions`
 */
export function directiveCheck(pcTurn) {
  const t = checkPcTurn(pcTurn);
  const r = validateTurn({ ...t, actions: [...t.actions, DIRECTIVE_ACTION] });
  return r.ok ? { ok: true, pcAction: DIRECTIVE_ACTION } : { ok: false, code: r.errors[0].code };
}

const checkClypeus = (comrade) => {
  const c = checkComradeBase(comrade); // форма п. 0 — ошибка данных (не ORDER_NOT_ALLOWED)
  if (c.type !== "servitor" || c.servitorKind !== "clypeus") return { ok: false, code: "ORDER_NOT_ALLOWED" }; // п. 7.1 [Ц11][Ц12]
  return null;
};

/**
 * «Гладиус Ультра» (п. 7, D-139 «в» [Ц10][Ц12][Ц13]) — базовая директива «Клипея», приказ атаковать
 * (**частичное** действие товарища): допуск модели → `targetInReach` → `attackOrderCheck` →
 * `giveOrder` (`{ id: 'gladiusUltra', kind: 'directive', servitors: true }`, исполнение —
 * `standardAttack` melee; **слух обязателен**, **контакт не требуется** — исключение ORDERS п. 1.2).
 * Успех → выход ORDERS плюс `pcAction` и `attack`: ББ `clypeusWS`, `testModifiers` — `gladiusUltra`
 * +10 только в контакте в момент отдачи [Ц13]; стандартная атака +10 — ACTIONS п. 4, не здесь
 * (итог: 40 + 10 + 10 = 60, преторианец 75). Проверки 1–3 до ORDERS — отказ не тратит действие
 * товарища и в журнал не пишется.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{comrade: object, pcTurn: object, ordersThisTurn?: Array, contact: object, canDeliver: boolean,
 *   canHear: boolean, targetInReach: boolean, turnIndex?: number, round?: number}} p
 * @returns {{ok: boolean, code?: string, comrade?, ordersThisTurn?, pcAction?, attack?}} как `giveOrder` плюс `pcAction`/`attack`
 * @throws {RangeError} ошибки данных товарища/контакта, `canHear` не boolean, `targetInReach` не boolean, `pcTurn` без `actions`
 */
export function gladiusUltra(p = {}) {
  p = requireRecord(p, "gladiusUltra"); // Q-263 №3 (C-071): null/декорированный массив — RangeError
  // D-149: форма **всего** входа — до любых ранних возвратов (ORDER_NOT_ALLOWED «Клипея»,
  // NO_TARGET п. 7.2, код pcTurn п. 7.3); невалидная форма не «тихо» принимает отказ ветки
  const contact = requireObject(p.contact, "contact"); // Q-263 №3 (C-071): массив вместо записи — RangeError
  optionalBool(contact.gmControlled, "contact.gmControlled"); // форма входа giveOrder/CONTACT п. 1
  if (typeof contact.distance !== "number" || !Number.isFinite(contact.distance) || contact.distance < 0) {
    fail(`contact.distance: ${contact.distance} (число ≥ 0)`);
  }
  optionalBool(contact.solidBarrier, "contact.solidBarrier");
  if (contact.rangeMods !== undefined && !Array.isArray(contact.rangeMods)) fail(`contact.rangeMods должен быть массивом: ${String(contact.rangeMods)}`);
  if (typeof p.targetInReach !== "boolean") fail(`targetInReach должен быть boolean: ${p.targetInReach}`);
  if (typeof p.canDeliver !== "boolean") fail(`canDeliver должен быть boolean: ${p.canDeliver}`);
  if (typeof p.canHear !== "boolean") fail("canHear обязателен (boolean) для «Гладиуса Ультра» (OW-COMBAT-SPECIAL-COMRADES п. 7)");
  if (p.turnIndex !== undefined) isInt(p.turnIndex, "turnIndex", 0);
  if (p.round !== undefined) isInt(p.round, "round", 1);
  assertOrdersThisTurnForm(p.ordersThisTurn, "gladiusUltra");
  const pc = attackOrderCheck(p.pcTurn); // п. 7.3: форма pcTurn — до возвратов (код — семантика)
  const notAllowed = checkClypeus(p.comrade);
  if (notAllowed) return notAllowed; // п. 7.1 [Ц11][Ц12] — семантика после форм
  if (!p.targetInReach) return { ok: false, code: "NO_TARGET" }; // п. 7.2 [Ц13]
  if (!pc.ok) return pc;
  const r = giveOrder({ // п. 7.4: слух обязателен (canHear), контакт не требуется — внутри giveOrder
    order: { id: "gladiusUltra", kind: "directive", servitors: true },
    comrade: p.comrade,
    ordersThisTurn: p.ordersThisTurn,
    contact,
    canDeliver: p.canDeliver,
    canHear: p.canHear,
    turnIndex: p.turnIndex,
    round: p.round,
    exec: { id: "standardAttack", mode: "melee" },
  });
  if (!r.ok) return r;
  return {
    ...r,
    pcAction: ATTACK_ORDER_ACTION, // п. 6.1: вызывающая сторона записывает в ход персонажа
    attack: {
      action: "standardAttack",
      mode: "melee",
      ws: clypeusWS(p.comrade),
      testModifiers: inContact(contact) ? [{ source: "gladiusUltra", value: 10 }] : [], // п. 7.5 [Ц13]
      weapon: CLYPEUS_GLADIUS,
    },
  };
}

/**
 * «Перехват» (п. 8.1, D-139 «в» [Ц10][Ц14][Ц16]) — улучшенная директива «Клипея», **полное** действие
 * товарища, **не** приказ атаковать: допуск модели → `directiveCheck` → `giveOrder`
 * (`{ id: 'interdiction', kind: 'directive', servitors: true }`, исполнение — `other` full);
 * **контакт обязателен** (общее правило ORDERS п. 1.2 → `NOT_IN_CONTACT`). Успех →
 * `comrade.interdiction = { spent: false }` и `pcAction` — вызывающая сторона записывает в ход
 * персонажа; снимается `interdictionExpire` в начале следующего хода персонажа (п. 8.3).
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{comrade: object, pcTurn: object, ordersThisTurn?: Array, contact: object, canDeliver: boolean, round?: number}} p
 * @returns {{ok: boolean, code?: string, comrade?, ordersThisTurn?, pcAction?}}
 * @throws {RangeError} ошибки данных товарища/контакта, `pcTurn` без `actions`
 */
export function interdiction(p = {}) {
  p = requireRecord(p, "interdiction"); // Q-263 №3 (C-071, общее правило): null/декорированный массив — RangeError
  // D-149: форма всего входа до ранних возвратов (ORDER_NOT_ALLOWED «Клипея», код pcTurn п. 8.1)
  const contact = requireObject(p.contact, "contact"); // Q-263 №3 (C-071, общее правило): массив — RangeError
  optionalBool(contact.gmControlled, "contact.gmControlled"); // форма входа giveOrder/CONTACT п. 1
  if (typeof contact.distance !== "number" || !Number.isFinite(contact.distance) || contact.distance < 0) {
    fail(`contact.distance: ${contact.distance} (число ≥ 0)`);
  }
  optionalBool(contact.solidBarrier, "contact.solidBarrier");
  if (contact.rangeMods !== undefined && !Array.isArray(contact.rangeMods)) fail(`contact.rangeMods должен быть массивом: ${String(contact.rangeMods)}`);
  if (typeof p.canDeliver !== "boolean") fail(`canDeliver должен быть boolean: ${p.canDeliver}`);
  if (p.round !== undefined) isInt(p.round, "round", 1);
  assertOrdersThisTurnForm(p.ordersThisTurn, "interdiction");
  const pc = directiveCheck(p.pcTurn); // п. 8.1: форма pcTurn — до возвратов (код — семантика)
  const notAllowed = checkClypeus(p.comrade);
  if (notAllowed) return notAllowed; // п. 7.1 [Ц11][Ц12] — семантика после форм
  if (!pc.ok) return pc;
  const r = giveOrder({
    order: { id: "interdiction", kind: "directive", servitors: true },
    comrade: p.comrade,
    ordersThisTurn: p.ordersThisTurn,
    contact,
    canDeliver: p.canDeliver,
    round: p.round,
    exec: { id: "other", type: "full", subtypes: [] },
  });
  if (!r.ok) return r;
  return { ...r, pcAction: DIRECTIVE_ACTION, comrade: { ...r.comrade, interdiction: { spent: false } } };
}

/**
 * Срабатывание «Перехвата» (п. 8.2): враг **впервые** оказывается в пределах 5 м от персонажа
 * (переход внутрь 5 м — определяет вызывающая сторона) при действующей неисчерпанной директиве —
 * `spent: true`, **один перехват на директиву** (D-139 «г»). Тест — Средний (+0) ББ «Клипея»:
 * цель `clypeusWS` + `testModifiers` — **без** +10 стандартной атаки и +10 контакта (D-139 «в»):
 * элемент с `source` `'action'` (ACTIONS п. 4.1, любое значение) или `'gladiusUltra'` (п. 7.5) —
 * `RangeError`; прежние имена `standardAttack`/`contact` не особые (обычные модификаторы, T-011);
 * прочие модификаторы действуют (D-141 «г»), предел ±60 (D-016); автопробел 01/100 (D-014).
 * Успех → `hit = { hits: 1, weapon: CLYPEUS_GLADIUS }` [Ц15] (враг может отменить реакцией
 * избегания, ревью Q-217). `charge: true` — «Натиск» врага перенаправляется в сервитора
 * **независимо** от теста (D-139 «д»): `redirect: { to: comrade.id }`, попадание — `comradeHit`.
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{comrade: object, roll: number, charge: boolean, testModifiers?: Array<{source: string, value: number}>}} p
 * @returns {{triggered: boolean, comrade?, success?, hit?, redirect?}}
 * @throws {RangeError} `roll` вне 1–100, `charge` не boolean, `testModifiers` не массив или элемент с `source` `action`/`gladiusUltra`
 */
export function interdictionTrigger(p = {}) {
  p = requireRecord(p, "interdictionTrigger"); // B-064: null/декорированный массив — RangeError
  const c = checkComradeBase(p.comrade);
  if (!Number.isInteger(p.roll) || p.roll < 1 || p.roll > 100) fail(`бросок к100 должен быть целым 1–100: ${p.roll}`);
  if (typeof p.charge !== "boolean") fail(`charge должен быть boolean: ${p.charge}`);
  const mods = optionalArray(p.testModifiers, "testModifiers"); // B-064: null — не «пустой список»
  for (const m of mods) {
    if (!m || typeof m !== "object" || Array.isArray(m) || !isStr(m.source) || typeof m.value !== "number" || !Number.isFinite(m.value)) {
      fail("testModifiers — элементы { source, value }");
    }
    // п. 8.2 (T-011, ревью Q-232): имена запрета — точные выходы производящих карточек —
    // 'action' (ACTIONS п. 4.1, любое значение: «Перехват» — не действие каталога) и
    // 'gladiusUltra' (+10 контакта, п. 7.5); обстоятельства CIRCUMSTANCES п. 4 не подпадают
    if (m.source === "action" || m.source === "gladiusUltra") fail(`testModifiers: источник ${m.source} в «Перехвате» исключён (D-139 «в», T-011)`);
  }
  if (!c.interdiction || c.interdiction.spent !== false || c.state === "dead") return { triggered: false };
  const target = testTarget(clypeusWS(c), mods.map((m) => m.value)).target; // Средний (+0), предел ±60
  const t = resolveRolledTest(p.roll, target);
  const out = {
    triggered: true,
    comrade: { ...c, interdiction: { spent: true } }, // один перехват на директиву (D-139 «г»)
    success: t.success,
    hit: t.success ? { hits: 1, weapon: CLYPEUS_GLADIUS } : null,
  };
  if (p.charge) out.redirect = { to: c.id }; // перенаправление «Натиска» независимо от теста (D-139 «д»)
  return out;
}

/**
 * Конец директивы (п. 8.3): в начале следующего хода персонажа `interdiction` удаляется [Ц16].
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {object} comrade
 * @returns {object} товарищ без `interdiction`
 */
export function interdictionExpire(comrade) {
  return without(checkComradeBase(comrade), "interdiction");
}
