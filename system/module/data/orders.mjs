/**
 * Приказы товарищу (OW-COMBAT-ORDERS, пп. 0–7): отдача приказа и ограничения (п. 1), «Огонь!»
 * с хранением и фильтрацией грантов (п. 2), «В бой!» (п. 3), «В укрытие!» (п. 4), обстоятельства
 * (п. 5), задачи (п. 6), состояния и исцеление (п. 7).
 * Стыки — только живыми импортами: `contact` (контакт, передвижение по приказу), `actions`
 * (бюджет товарища — validateTurn), `ammo-special` (трассирующий магазин), `dice/auto`
 * (брошенный тест 01/100), `dice/modifiers` (цель теста, предел ±60). Формулы соседей
 * не дублируются: кость приказа священника — `quality-damage.mjs` п. 5а (C-018) и
 * `quality-onhit.mjs` п. 4 (C-036), один бросок на атаку; подавление — `suppression.mjs`.
 * @rule OW-COMBAT-ORDERS
 */
import { optionalObject, requireRecord, requireObject, requireArray, optionalBool } from "./validate.mjs";
import { inContact, orderContact, isMoveOrder } from "./contact.mjs";
import { validateTurn, canActOutOfTurn, ACTION_CATALOG } from "./actions.mjs";
import { magIsTracer } from "./ammo-special.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";
import { DIFFICULTIES, testTarget } from "../dice/modifiers.mjs";

const fail = (m) => { throw new RangeError(`${m} (OW-COMBAT-ORDERS)`); };
const isBool = (v, name) => { if (typeof v !== "boolean") fail(`${name} должен быть boolean: ${v}`); return v; };
const isInt = (v, name, min = 0, max = Infinity) => {
  if (!Number.isInteger(v) || v < min || v > max) fail(`${name} должен быть целым ${min}…${max === Infinity ? "∞" : max}: ${v}`);
  return v;
};
const isStr = (v, name) => { if (typeof v !== "string" || v.length === 0) fail(`${name} должен быть непустой строкой: ${v}`); return v; };

/** Исполнение приказа — атака? («Огонь!», «В бой!», `exec` с подтипом `attack` по каталогу ACTIONS.) @internal */
function isAttackingExecution(id, exec) {
  if (id === "fire" || id === "intoTheFray") return true;
  return Boolean(exec && ACTION_CATALOG[exec.id]?.subtypes?.includes("attack"));
}

/** Базовый бонус «Огня!» [Ц9]. @rule OW-COMBAT-ORDERS */
export const FIRE_ORDER_BONUS = 5;
/** Прибавка трассеров к лучшему гранту «Огня!» [Ц31], ревью Q-161. @rule OW-COMBAT-ORDERS */
export const TRACER_BONUS = 5;
/** Срок исцеления раненого товарища [Ц16]. @rule OW-COMBAT-ORDERS */
export const HEAL_DAYS = 7;
/** «Трудный (−10) тест „Медики“» — модификатор исцеления [Ц16], D-110 «г». @rule OW-COMBAT-ORDERS */
export const MEDICAE_MOD = -10;
/** «Простой (+10)» — модификатор теста «Командования» (Таблица 1-3, Ordinary) [Ц21][Ц23]. @rule OW-COMBAT-ORDERS */
export const COMMAND_TEST_MOD = DIFFICULTIES.ordinary;

const COMRADE_TYPES = new Set(["common", "ogryn", "ratling", "servitor", "veteran"]);
const STATES_COMMON = new Set(["healthy", "wounded", "dead"]);
const STATES_MONSTROUS = new Set(["healthy", "lightlyWounded", "heavilyWounded", "dead"]); // огрин, сервитор-преторианец (ЩЧ с. 97–102)
// Классы сервиторов (ЩЧ с. 99–102, ревью Q-198 B1/Q-199 B1): боевые / стрелковые / рабочий / многозадачный и
// шахтёрский (не относятся ни к боевым, ни к стрелковым, ни к рабочим)
const SERVITOR_KINDS = new Set(["combat", "pugnis", "clypeus", "gunner", "labour", "multitask", "mining"]);
/** Классы, которым допустим корпус «Преторианец» (боевые и стрелковые, [Ц32], ревью Q-200 B4). @internal */
const PRAETORIAN_KINDS = new Set(["combat", "pugnis", "clypeus", "gunner"]);
/** Классы боевых сервиторов (прибавка «В бой!», [Ц26]). @internal */
const COMBAT_SERVITOR_KINDS = new Set(["combat", "pugnis", "clypeus"]);

/** Исполнение приказа — действие товарища из каталога ACTIONS (п. 1.4, [Ц2]). */
const EXEC_ACTIONS = {
  fire: () => ({ id: "standardAttack", mode: "ranged" }), // частичное [Ц9]
  intoTheFray: () => ({ id: "standardAttack", mode: "melee" }), // частичное [Ц10]
  takeCover: () => ({ id: "move", type: "full" }), // полное [Ц11]
  task: () => ({ id: "useSkill", type: "full" }), // задача занимает все действия раунда (п. 6, вывод)
  playDead: () => ({ id: "other", type: "full" }), // «Прикинься мёртвым» — полное действие товарища (п. 1.9, D-132 «б»)
};
/** Передвижение по приказу (CONTACT п. 4, `MOVE_ORDER_IDS`) — тип из каталога ACTIONS. */
const MOVE_EXEC = {
  move: () => ({ id: "move", type: "half" }),
  run: () => ({ id: "run" }),
  disengage: () => ({ id: "disengage" }),
  standUp: () => ({ id: "standUp" }),
  tacticalAdvance: () => ({ id: "tacticalAdvance" }),
};

/** Прибавки владельцев к `bonus` «Огня!» (п. 2, складываются с +5): ветеран [Ц20], стрелковый сервитор-преторианец [Ц27] (без корпуса — +0, Q-198 B2). */
function fireAdds(comrade) {
  let b = 0;
  if (comrade.type === "veteran") b += 5;
  if (comrade.type === "servitor" && comrade.servitorKind === "gunner" && comrade.praetorian === true) b += 10;
  return b;
}

/** Прибавки к тестам Ближнего боя «В бой!» (п. 3): ветеран [Ц20], огрин [Ц22], боевой сервитор-преторианец [Ц26] (без корпуса — +0). */
function frayAdds(comrade) {
  let b = 0;
  if (comrade.type === "veteran") b += 5;
  if (comrade.type === "ogryn") b += 10;
  if (comrade.type === "servitor" && COMBAT_SERVITOR_KINDS.has(comrade.servitorKind) && comrade.praetorian === true) b += 10;
  return b;
}

/**
 * Четыре состояния товарища (OW-COMBAT-SPECIAL-COMRADES п. 1, D-139): огрин [Ц4], сервитор с корпусом
 * «Преторианец» [Ц5], товарищ с полем `fourStages` ∈ {`littleUn`, `zealot`} — «Малыш» Огрина [Ц7],
 * фанатик [Ц6]. Предикат один на обе карточки: ORDERS проверяет им же состояние товарища и поле
 * `fourStages` (п. 0); размещение — здесь, без циклического импорта (карточка-владелец
 * `special-comrades.mjs` реэкспортирует его как свой п. 1).
 * @rule OW-COMBAT-SPECIAL-COMRADES
 * @param {{type?: string, praetorian?: boolean, fourStages?: string}} c товарищ
 * @returns {boolean}
 * @throws {RangeError} `fourStages` иного значения (не `littleUn`/`zealot`)
 */
export function hasFourStages(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) fail("comrade должен быть объектом");
  if (c.type !== undefined && !COMRADE_TYPES.has(c.type)) fail(`comrade.type: ${c.type} (common | ogryn | ratling | servitor | veteran)`);
  if (c.praetorian !== undefined && typeof c.praetorian !== "boolean") fail(`comrade.praetorian должен быть boolean: ${c.praetorian}`);
  if (c.fourStages !== undefined && c.fourStages !== "littleUn" && c.fourStages !== "zealot") {
    fail(`comrade.fourStages: ${c.fourStages} (littleUn | zealot)`);
  }
  return c.type === "ogryn" || (c.type === "servitor" && c.praetorian === true) || c.fourStages !== undefined;
}

function checkComrade(c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) fail("comrade должен быть объектом");
  isStr(c.id, "comrade.id");
  if (!COMRADE_TYPES.has(c.type)) fail(`comrade.type: ${c.type} (common | ogryn | ratling | servitor | veteran)`);
  if (typeof c.temporary !== "boolean") fail(`comrade.temporary должен быть boolean: ${c.temporary}`);
  // корпус «Преторианец» [Ц32]: bool, по умолчанию false — только у боевых и стрелковых сервиторов (ревью Q-200 B4)
  if (c.praetorian !== undefined && typeof c.praetorian !== "boolean") fail(`comrade.praetorian должен быть boolean: ${c.praetorian}`);
  if (c.type === "servitor") {
    if (c.servitorKind !== undefined && !SERVITOR_KINDS.has(c.servitorKind)) {
      fail(`comrade.servitorKind: ${c.servitorKind} (combat | pugnis | clypeus | gunner | labour | multitask | mining)`);
    }
    if (c.praetorian === true && (c.servitorKind === undefined || !PRAETORIAN_KINDS.has(c.servitorKind))) {
      fail(`comrade.praetorian: true — только у боевых и стрелковых (combat | pugnis | clypeus | gunner), у ${c.servitorKind ?? "модели без класса"} — RangeError [Ц32]`);
    }
  }
  // огрин, сервитор-преторианец и товарищ с полем `fourStages` — четыре стадии (SPECIAL-COMRADES п. 1,
  // D-139; «Малыш» и фанатик — [Ц7][Ц6]); сервитор без корпуса — как обычный (Q-198 B2)
  const st = hasFourStages(c) ? STATES_MONSTROUS : STATES_COMMON;
  if (!st.has(c.state)) fail(`comrade.state: ${c.state} (${[...st].join(" | ")})`);
  // грант «Через „не могу“!» [Ц35]: 'scene' (до конца сцены) или поле отсутствует (D-130 «б»)
  if (c.runDespiteWounds !== undefined && c.runDespiteWounds !== "scene") fail(`comrade.runDespiteWounds: ${c.runDespiteWounds} ('scene' или поле отсутствует)`);
  // притворство «Прикинься мёртвым» (п. 1.9, D-132 «б»): bool или поле отсутствует
  if (c.playingDead !== undefined && typeof c.playingDead !== "boolean") fail(`comrade.playingDead должен быть boolean: ${c.playingDead}`);
  // ратлинг вжался в землю (п. 4, [Ц23]): 'scene' или поле отсутствует
  if (c.hiding !== undefined && c.hiding !== "scene") fail(`comrade.hiding: ${c.hiding} ('scene' или поле отсутствует)`);
  // защита (п. 4): флаги boolean, раунд начала защиты — целое ≥ 1
  if (c.inCover !== undefined && typeof c.inCover !== "boolean") fail(`comrade.inCover должен быть boolean: ${c.inCover}`);
  if (c.takeCover !== undefined && typeof c.takeCover !== "boolean") fail(`comrade.takeCover должен быть boolean: ${c.takeCover}`);
  if (c.takeCoverFrom !== undefined && (typeof c.takeCoverFrom !== "number" || !Number.isInteger(c.takeCoverFrom) || c.takeCoverFrom < 1)) {
    fail(`comrade.takeCoverFrom должен быть целым ≥ 1: ${c.takeCoverFrom}`);
  }
  // задача (п. 6): запись { rounds ≥ 1, startedAt ≥ 1 }
  if (c.task !== undefined) {
    if (!c.task || typeof c.task !== "object" || Array.isArray(c.task)) fail("comrade.task — запись { rounds, startedAt }");
    isInt(c.task.rounds, "comrade.task.rounds", 1);
    isInt(c.task.startedAt, "comrade.task.startedAt", 1);
  }
  if (c.turn !== undefined) {
    if (!c.turn || typeof c.turn !== "object" || !Array.isArray(c.turn.actions)) fail("comrade.turn.actions — массив");
  }
  return c;
}

/* ───────────── п. 1: отдача приказа ───────────── */

/**
 * Отдача приказа (п. 1): проверки [Ц1]–[Ц2] и лимитов хода [Ц18][Ц19]; исполнение — действие
 * товарища по бюджету ACTIONS (п. 1.4, [Ц2]); выходы — гранты «Огня!» (п. 2) и «В бой!» (п. 3),
 * состояние «В укрытия!» (п. 4), задача (п. 6). Общие приказы (п. 1.7) действий не требуют —
 * бонусы на весь раунд считают карточки специальностей [Ц3]. Приказ специальности или общие
 * приказы — данные владельцев (фаза 8): `kind` проверяется, содержимое — нет.
 * @rule OW-COMBAT-ORDERS
 * @see Only War — Книга правил/08 Бой/19 Исполнение приказов.md — с. 260–261
 * @param {object} p `{ order: {id, kind, tier?, servitors?, group?}, comrade, ordersThisTurn?, contact, canDeliver?,
 *   canHear?, turnIndex?, round?, opponent?, coverReachable?, commandRoll?, commandValue?, task? }`
 * @param {{id: string, kind: 'common'|'specialty'|'general'|'acquired'|'directive', tier?: 'simple'|'veteran',
 *   servitors?: boolean, group?: {instance: string, max: number}}} p.order id приказа
 *   (`fire` | `intoTheFray` | `takeCover` | `task` | `playDead` | `tacticalRepositioning` |
 *   члены `MOVE_ORDER_IDS`) и вид; `kind: 'acquired'` — приобретаемые приказы «Молота Императора»
 *   («не считаются обычными», D-132): `tier` обязателен (`simple` | `veteran`, иначе `RangeError`),
 *   `veteran` исполняет только товарищ-ветеран, лимиты специальности и D-114 «а» не применяются;
 *   `servitors: true` — владелец подтверждает директиву сервиторов или приказ, прямо названный
 *   для сервиторов [Ц24] (решает владелец, ревью Q-198 B1/Q-199 B2/Q-200 B4); `group` — групповой
 *   приказ специальности п. 1.8 (D-130 «а», B-055): `instance` — непустая строка, `max` — целое ≥ 1;
 *   `kind: 'directive'` — модельная директива товарища-сервитора (D-141 «в», ревью Q-217): свойство
 *   модели, не приказ специальности — лимит п. 1.5 не расходует, требует `servitors: true`,
 *   временным товарищам — `ORDER_NOT_ALLOWED`; содержимое — владельцы директив
 *   (`OW-COMBAT-SPECIAL-COMRADES` пп. 7–8: «Гладиус Ультра», «Перехват»)
 * @param {object} p.comrade `{ id, type, servitorKind?, praetorian?, temporary, state, runDespiteWounds?,
 *   turn?, inCover?, takeCover?, takeCoverFrom?, hiding?, task? }`; `praetorian` — корпус
 *   «Преторианец» [Ц32] (bool, по умолчанию false — только у боевых и стрелковых); `runDespiteWounds` —
 *   грант «Через „не могу“!» [Ц35] (`'scene'`, D-130 «б»)
 * @param {Array<{comrade: string, order: string, kind: string, group?: {instance: string, max: number}}>} [p.ordersThisTurn=[]]
 *   журнал **принятых** приказов этого хода (п. 1.8: `group` — у принятых исполнителей группового приказа)
 * @param {object} [p.contact] вход `inContact` (contact.mjs п. 1): `{ distance, solidBarrier?, rangeMods?,
 *   gmControlled?, deliverOutOfContact? }` — **необязателен только у `kind: 'general'`** (общие приказы
 *   контакта не проверяют, D-148); у остальных видов отсутствие — `RangeError`
 * @param {boolean} p.canDeliver приказ можно донести (слышит, жесты, вокс) [Ц1]
 * @param {boolean} [p.canHear] товарищ слышит персонажа (не жесты); обязателен (boolean) только для
 *   приказов, требующих слуха (`playDead`, п. 1.9 — иначе `RangeError`), ¬canHear → `CANNOT_HEAR` (D-133)
 * @param {number} [p.turnIndex=0] число несвободных действий, завершённых персонажем к моменту
 *   приказа; `afterIndex` гранта «Огня!» (п. 2, D-110 «б»)
 * @param {number} [p.round] текущий раунд (для `takeCoverFrom` п. 4 и задач п. 6)
 * @param {string} [p.opponent] противник для «В бой!» (п. 3)
 * @param {boolean} [p.coverReachable] подходящее укрытие в прямой досягаемости (решает Мастер, п. 4)
 * @param {number} [p.commandRoll] к100 персонажа для теста «Командования» (огрин «В укрытие!» [Ц21])
 * @param {number} [p.commandValue] значение «Командования» персонажа
 * @param {{rounds: number, helpers?: number, testMod?: number}} [p.task] задача (п. 6): раунды Мастера,
 *   помощники [Ц13], модификатор требуемого теста (`testMod ≤ 0` — слишком трудна [Ц14])
 * @param {{id: string, type?: string, mode?: string}} [p.exec] действие исполнения приказа
 *   специальности (п. 1.4 — его карточка тратит указанное действие товарища); обычные приказы
 *   исполняются сами (частичное — «Огонь!», «В бой!»; полное — «В укрытие!», задача, «Бег»)
 * @returns {{ok: boolean, code?: string, comrade?: object, grant?: object, ordersThisTurn?: Array,
 *   outOfContact?: boolean, test?: object, general?: boolean, playingDeadEnded?: boolean}}
 *   гранты и обновлённое состояние товарища; `playingDeadEnded: true` — принятый приказ снял
 *   притворство «Прикинься мёртвым» (п. 1.1, D-133); для «Тактического отступления» (п. 1.7) при
 *   успехе — `grant` typeOverride `disengage` `free` отдающему, «Отступление» остальных —
 *   `repositionOutOfTurn` (вне хода, долг `oneHalf` в следующем ходу)
 * @throws {RangeError} невалидные `order`, `comrade`, `contact`, `canDeliver`, `task`
 */
export function giveOrder(p = {}) {
  p = requireRecord(p, "giveOrder"); // Q-263 №6 (C-071): null/декорированный массив — RangeError
  const order = requireRecord(p.order, "order"); // Q-263 №6 (C-071): массив-запись — RangeError (не «распаковка»)
  isStr(order.id, "order.id");
  if (!["common", "specialty", "general", "acquired", "directive"].includes(order.kind)) fail(`order.kind: ${order.kind} (common | specialty | general | acquired | directive)`);
  // п. 0 (D-132): приобретаемые приказы «Молота Императора» — kind 'acquired' с tier simple|veteran
  if (order.kind === "acquired" && !["simple", "veteran"].includes(order.tier)) {
    fail(`order.tier: ${order.tier} (simple | veteran) — обязателен для kind 'acquired'`);
  }
  optionalBool(order.servitors, "order.servitors"); // Q-263 №6 (C-071): строка/null — RangeError (не ORDER_NOT_ALLOWED)
  // tier — только 'simple' | 'veteran' (п. 0 D-132); проверка формы при любом kind, обязательность — для 'acquired'
  if (order.tier !== undefined && !["simple", "veteran"].includes(order.tier)) {
    fail(`order.tier: ${order.tier} (simple | veteran)`);
  }
  const comrade = checkComrade(p.comrade);
  // Q-268 R3: заданные optional-поля проверяются на входе, до веток с ранним возвратом (общий приказ
  // не доходит до проверок task/coverReachable ниже) — неверная форма не «тихо проходит»
  const taskInput = p.task === undefined ? undefined : optionalObject(p.task, "task");
  if (taskInput !== undefined) {
    isInt(taskInput.rounds, "task.rounds", 1);
    if (taskInput.helpers !== undefined) isInt(taskInput.helpers, "task.helpers", 0);
    if (taskInput.testMod !== undefined && (typeof taskInput.testMod !== "number" || !Number.isFinite(taskInput.testMod))) {
      fail(`task.testMod должен быть числом: ${taskInput.testMod}`);
    }
  }
  optionalBool(p.coverReachable, "coverReachable"); // Q-263 №6 (C-071): строка/null — RangeError (не NO_COVER)
  if (p.canHear !== undefined && typeof p.canHear !== "boolean") fail(`canHear должен быть boolean: ${p.canHear}`);
  if (p.turnIndex !== undefined) isInt(p.turnIndex, "turnIndex", 0); // Q-263 №6 (C-071): null — RangeError
  if (p.round !== undefined) isInt(p.round, "round", 1);
  if (p.opponent !== undefined && (typeof p.opponent !== "string" || p.opponent.length === 0)) fail(`opponent должен быть непустой строкой: ${String(p.opponent)}`);
  // п. 0 (остатки C-066, ответ аналитика): contact — необязательная запись (отсутствие → {}), явный null/массив/примитив — RangeError
  const contact = optionalObject(p.contact, "contact");
  optionalBool(contact.gmControlled, "contact.gmControlled"); // Q-263 №6 (C-071): строка — RangeError (CONTACT п. 5)
  isBool(p.canDeliver, "canDeliver");
  // OR-02 (ревью Q-255): явный null — не «поле отсутствует» (иначе тихо теряется история лимита);
  // элемент журнала — запись-объект (нативный TypeError на e.kind недопустим)
  const ordersThisTurn = p.ordersThisTurn === undefined ? [] : p.ordersThisTurn;
  if (!Array.isArray(ordersThisTurn)) fail("ordersThisTurn — массив");
  for (const [i, e] of ordersThisTurn.entries()) {
    if (!e || typeof e !== "object" || Array.isArray(e)) fail(`ordersThisTurn[${i}] — запись приказа { kind, order, comrade, group? }`);
    isStr(e.comrade, `ordersThisTurn[${i}].comrade`);
    isStr(e.order, `ordersThisTurn[${i}].order`);
    isStr(e.kind, `ordersThisTurn[${i}].kind`);
    // OR-03 (Q-258): вложенный group записи журнала — запись с instance/max, а не произвольное значение
    if (e.group !== undefined) {
      if (!e.group || typeof e.group !== "object" || Array.isArray(e.group)) fail(`ordersThisTurn[${i}].group — объект { instance, max }`);
      isStr(e.group.instance, `ordersThisTurn[${i}].group.instance`);
      isInt(e.group.max, `ordersThisTurn[${i}].group.max`, 1);
    }
  }
  const id = order.id;

  // п. 1.7: общие приказы — действий товарищей не требуют, бонусы на весь раунд [Ц3] — карточки специальностей
  if (order.kind === "general") {
    // «Тактическое отступление» (D-132 «в», B-054): свободное действие отдающего (талант — владелец)
    // + Средний (+0) тест «Командования»; только при успехе — гранты «Отступления» (п. 1.7)
    if (id === "tacticalRepositioning") {
      if (typeof p.commandValue !== "number" || !Number.isFinite(p.commandValue)) fail("commandValue обязателен для «Тактического отступления» (п. 1.7)");
      const target = testTarget(p.commandValue, [0]).target; // «Средний (+0)» — сложность не названа иначе (п. 1.7)
      const t = resolveRolledTest(isInt(p.commandRoll, "commandRoll", 1, 100), target);
      if (!t.success) return { ok: false, code: "COMMAND_FAILED", test: { target, roll: p.commandRoll, dos: 0, dof: t.dof } }; // провал — эффекта нет
      return {
        ok: true,
        general: true,
        test: { target, roll: p.commandRoll, dos: t.dos, dof: 0 },
        // грант отдающему — «Отступление» свободным действием в своём ходу (ACTIONS п. 2.0);
        // остальные персонажи в контакте — вне хода через repositionOutOfTurn (внизу)
        grant: { kind: "typeOverride", id: "disengage", type: "free", source: "tacticalRepositioning" },
      };
    }
    return { ok: true, general: true };
  }

  // п. 1.1: управление Мастера, доставка [Ц1], слух (D-133), смерть
  if (contact.gmControlled === true) return { ok: false, code: "GM_CONTROLLED" }; // CONTACT п. 5
  if (p.canDeliver !== true) return { ok: false, code: "CANNOT_DELIVER" }; // [Ц1]
  // п. 0/1.1 (D-133, ревью Q-203 B5): приказ, требующий слуха («Прикинься мёртвым», п. 1.9; директива
  // «Гладиус Ультра» — SPECIAL-COMRADES п. 7, D-139), — canHear обязателен (иначе RangeError);
  // ¬canHear → CANNOT_HEAR (жестов недостаточно)
  if (id === "playDead" || id === "gladiusUltra") {
    if (typeof p.canHear !== "boolean") fail(`canHear обязателен (boolean) для ${id === "playDead" ? "«Прикинься мёртвым» (п. 1.9)" : "«Гладиуса Ультра» (OW-COMBAT-SPECIAL-COMRADES п. 7)"}`);
    if (p.canHear !== true) return { ok: false, code: "CANNOT_HEAR" };
  }
  if (comrade.state === "dead") return { ok: false, code: "COMRADE_DEAD" };
  // [Ц23]: ратлинг вжался в землю — не исполняет никаких других приказов
  if (comrade.hiding === "scene") return { ok: false, code: "RATLING_HIDING" };

  // п. 1.2: контакт — через contact.mjs (п. 2; передвижение по приказу — там же п. 4); «Прикинься
  // мёртвым» (п. 1.9) и директива «Гладиус Ультра» (SPECIAL-COMRADES п. 7, D-139) — исключения:
  // контакт не требуется; «Перехват» — по общему правилу
  const ct = orderContact({
    gmControlled: false,
    inContact: inContact(contact),
    requiresContact: !isMoveOrder(id) && id !== "playDead" && id !== "gladiusUltra",
    deliverOutOfContact: contact.deliverOutOfContact === true,
  });
  if (!ct.ok) return { ok: false, code: ct.code }; // NOT_IN_CONTACT [Ц6]

  // п. 1.5: временным товарищам — только обычные приказы [Ц19] (проверка остаётся раньше допуска сервиторов, 7c)
  if (comrade.temporary === true && order.kind !== "common") return { ok: false, code: "ORDER_NOT_ALLOWED" };
  // п. 0 (D-132): ветеранский приобретаемый приказ исполняет только товарищ-ветеран
  if (order.tier === "veteran" && comrade.type !== "veteran") return { ok: false, code: "ORDER_NOT_ALLOWED" };
  // п. 1.6: сервиторы — обычные приказы, директивы сервиторов и приказы, прямо названные для
  // сервиторов [Ц24]: kind ≠ common допустим только при order.servitors === true (7c/7c2/7c3);
  // «Пугнис» и «Клипей» не исполняют «Огонь!» [Ц25][Ц34]; рабочий «неспособен атаковать врагов»
  // [Ц28] — любой приказ с атакующим исполнением → ORDER_NOT_ALLOWED (7f)
  if (comrade.type === "servitor") {
    if (order.kind !== "common" && order.servitors !== true) return { ok: false, code: "ORDER_NOT_ALLOWED" };
    if (id === "fire" && (comrade.servitorKind === "pugnis" || comrade.servitorKind === "clypeus")) return { ok: false, code: "ORDER_NOT_ALLOWED" };
    if (comrade.servitorKind === "labour" && isAttackingExecution(id, p.exec)) return { ok: false, code: "ORDER_NOT_ALLOWED" };
  }
  // п. 1.5 (D-114 «а»): одному товарищу — не больше одного «Огня!» ИЛИ «В бой!» за ход [Ц18]
  if ((id === "fire" || id === "intoTheFray")
    && ordersThisTurn.some((e) => e.comrade === comrade.id && (e.order === "fire" || e.order === "intoTheFray"))) {
    return { ok: false, code: "ORDER_LIMIT" };
  }
  // п. 1.5/1.8 [Ц19]: не больше одного приказа специальности за ход всего (28a) — одному товарищу
  // неважно; групповой приказ (order.group, п. 1.8) — все вызовы с тем же instance в этом ходу
  // считаются одним приказом; группа хода неизменяема, фиксируется первым принятым исполнителем
  // (ревью Q-199 B3); отказ исполнитель места не занимает (журнал — только принятые)
  let acceptedGroup = null;
  if (order.kind === "specialty") {
    const spec = ordersThisTurn.filter((e) => e.kind === "specialty");
    if (order.group !== undefined) { // OR-01 (ревью Q-255): явный null — не «поле отсутствует»
      const g = order.group;
      if (!g || typeof g !== "object" || Array.isArray(g)) fail("order.group — объект { instance, max }");
      isStr(g.instance, "order.group.instance");
      isInt(g.max, "order.group.max", 1);
      // OR-03 (ревью Q-255): сверяются все записи того же instance в журнале, не только первая —
      // противоречивое сохранённое состояние (другой order.id или max) — ошибка данных
      const same = spec.filter((e) => e.group !== undefined && e.group.instance === g.instance);
      for (const rec of same) {
        if (rec.order !== id || rec.group.max !== g.max) {
          fail(`order.group ${g.instance}: группа хода неизменяема (принята с order ${rec.order}, max ${rec.group.max})`); // 7g
        }
      }
      const first = same[0];
      if (!first && spec.length > 0) return { ok: false, code: "ORDER_LIMIT" }; // 28a; specialty с другим instance/без group после принятого группового
      if (first) {
        if (same.length >= g.max) return { ok: false, code: "ORDER_LIMIT" }; // 7d/7g: max исполнителей
        if (same.some((e) => e.comrade === comrade.id)) {
          return { ok: false, code: "ORDER_LIMIT" }; // 7d: без повторов исполнителей
        }
      }
      acceptedGroup = { instance: g.instance, max: g.max }; // запись группы хода у принятого исполнителя (первая — фиксирует)
    } else if (spec.length > 0) {
      return { ok: false, code: "ORDER_LIMIT" }; // 28a: одиночный приказ специальности после любого принятого specialty
    }
  }

  // п. 1.3: стоимость — свободное действие без теста [Ц2]; огрину «В укрытие!» — Простой (+10) «Командования» [Ц21]
  if (id === "takeCover" && comrade.type === "ogryn") {
    if (typeof p.commandValue !== "number" || !Number.isFinite(p.commandValue)) fail("commandValue обязателен для «В укрытия!» огрину [Ц21]");
    const target = testTarget(p.commandValue, [COMMAND_TEST_MOD]).target;
    const t = resolveRolledTest(isInt(p.commandRoll, "commandRoll", 1, 100), target);
    if (!t.success) return { ok: false, code: "COMMAND_FAILED", test: { target, roll: p.commandRoll, dos: 0, dof: t.dof } }; // приказ не отдан
  }
  // п. 6: задача — только простая [Ц14]; длительность с помощниками [Ц13] (форма task проверена на входе, Q-268 R3)
  let taskRounds;
  if (id === "task") {
    const t = taskInput ?? {};
    const res = comradeTask({ rounds: t.rounds, helpers: t.helpers, testMod: t.testMod });
    if (!res.ok) return { ok: false, code: res.code };
    taskRounds = res.rounds;
  }
  // п. 4: укрытия в прямой досягаемости нет — NO_COVER, действие не тратится (вывод; форма проверена на входе, Q-268 R3)
  if (id === "takeCover" && p.coverReachable !== true) return { ok: false, code: "NO_COVER" };
  // п. 7 [Ц15]: раненый не бегает (грант «Через „не могу“!» [Ц35] снимает запрет — D-130 «б»)
  if (id === "run" && !canRun(comrade)) return { ok: false, code: "COMRADE_WOUNDED" };
  // п. 6 (вывод): занятый задачей тратит все действия — новые приказы не исполняются [Ц2]
  if (id !== "task" && comrade.task && p.round !== undefined && p.round < comrade.task.startedAt + comrade.task.rounds) {
    return { ok: false, code: "COMRADE_NO_ACTIONS" };
  }

  // п. 1.4: товарищ немедленно исполняет, тратя указанное действие [Ц2]; бюджета не хватает — приказ не отдаётся
  const exec = p.exec ?? (EXEC_ACTIONS[id] ?? MOVE_EXEC[id])?.();
  if (!exec && (order.kind === "common" || order.kind === "directive")) {
    fail(`неизвестный ${order.kind === "common" ? "обычный" : "модельный"} приказ: ${id} (действие исполнения обязательно)`);
  }
  if (p.exec !== undefined && (!p.exec || typeof p.exec !== "object" || Array.isArray(p.exec) || typeof p.exec.id !== "string")) {
    fail("exec — объект { id, ... } из каталога ACTIONS (действие приказа специальности)");
  }
  if (id === "intoTheFray" && p.opponent === undefined) fail("opponent обязателен для «В бой!» (п. 3)");
  // ход товарища — запись { actions } (validateTurn): декорированный массив — RangeError (D-146)
  const turn = comrade.turn === undefined ? { actions: [] } : requireRecord(comrade.turn, "comrade.turn");
  let turn2 = turn;
  if (exec) {
    const res = validateTurn({ ...turn, actions: [...turn.actions, exec] }); // бюджет товарища по ACTIONS
    if (!res.ok) {
      const budget = res.errors.some((e) => ["FULL_PLUS_HALF", "TOO_MANY", "CAPPED"].includes(e.code));
      const same = res.errors.some((e) => e.code === "SAME_HALF");
      return { ok: false, code: budget || !same ? "COMRADE_NO_ACTIONS" : "SAME_HALF" };
    }
    turn2 = { ...turn, actions: [...turn.actions, exec] };
  }

  const turnIndex = p.turnIndex === undefined ? 0 : p.turnIndex; // форма проверена на входе (Q-268 R3)
  const round = p.round;
  const updated = { ...comrade, turn: turn2 };
  const entry = { comrade: comrade.id, order: id, kind: order.kind }; // журнал — только принятые
  if (acceptedGroup) entry.group = acceptedGroup; // группа хода — у принятого исполнителя (п. 1.8)
  const out = { ok: true, comrade: updated, ordersThisTurn: [...ordersThisTurn, entry] };
  if (ct.outOfContact === true) out.outOfContact = true; // видпередатчик [Ц15]: выгоды — только при контакте исполнителя
  if (id === "fire") {
    out.grant = { kind: "fireOrder", bonus: FIRE_ORDER_BONUS + fireAdds(comrade), afterIndex: turnIndex, executor: comrade.id, until: "endOfTurn" };
  } else if (id === "intoTheFray") {
    // п. 3 [Ц10]: грант для CIRCUMSTANCES п. 4.4; прибавки владельцев — meleeBonus (п. 3)
    out.grant = { kind: "outnumberFloor", opponent: p.opponent, executor: comrade.id, source: "intoTheFray", meleeBonus: frayAdds(comrade) };
  } else if (id === "takeCover") {
    // п. 4 [Ц11]: ныряет сейчас; защита — со следующего раунда (ARMOUR п. 7)
    if (round === undefined) fail("round обязателен для «В укрытия!» (п. 4)");
    isInt(round, "round", 1);
    out.comrade = { ...updated, inCover: true, takeCover: false, takeCoverFrom: round + 1 };
  } else if (id === "task") {
    // п. 6: занят задачей назначенное число раундов (все его действия)
    if (round === undefined) fail("round обязателен для задачи (п. 6)");
    isInt(round, "round", 1);
    out.comrade = { ...updated, task: { rounds: taskRounds, startedAt: round } };
  } else if (isMoveOrder(id)) {
    // D-110 «а»: любое перемещение товарища снимает укрытие
    out.comrade = endCoverByMove(updated);
  } else if (id === "playDead") {
    // п. 1.9 (D-132 «б», B-052): товарищ притворяется мёртвым — не двигается и не действует сам;
    // притворство длится до следующего (принятого) приказа персонажа этому товарищу
    out.comrade = { ...updated, playingDead: true };
  }
  // п. 1.1 (D-132 «б», D-133): притворство снимает только принятый приказ — прошедший все проверки
  // п. 1 и записанный в журнал; отклонённая попытка (любой код отказа) притворство не снимает.
  // Повторный «Прикинься мёртвым» — конец старого притворства и начало нового (кейс 33)
  if (comrade.playingDead === true) {
    out.playingDeadEnded = true;
    out.comrade = { ...out.comrade, playingDead: id === "playDead" };
  }
  return out;
}

/** Источник долга `oneHalf` следующего хода после «Тактического отступления» (п. 1.7, D-132 «в»). @rule OW-COMBAT-ORDERS */
export const REPOSITIONING_SOURCE = "tacticalRepositioning";

/**
 * «Отступление» вне своего хода для получателя «Тактического отступления» (п. 1.7, D-133, ревью Q-203 B3):
 * исполняется сразу, вне `validateTurn` (как грант crit-8-17 вне своего хода), допустимость действия —
 * `canUseAction` ACTIONS п. 5 (вызывающая сторона); получатель сначала проходит `canActOutOfTurn` —
 * при долге `cap: 'all'` («Спаситель») → `CAPPED`: не отступает и долга `oneHalf` не получает.
 * Воспользовавшийся в следующем своём ходу — `actionCaps: [{ source: 'tacticalRepositioning', cap: 'oneHalf' }]`.
 * @rule OW-COMBAT-ORDERS
 * @param {{actionCaps?: Array<{source: string, cap: string, only?: string[]}>}} p действующие ограничения
 *   этого раунда получателя (п. 2a ACTIONS; весь раунд — долг «Спасителя»)
 * @returns {{ok: boolean, code?: string, nextTurnCaps?: Array<{source: string, cap: string}>}}
 * @throws {RangeError} ошибки данных `actionCaps` (ACTIONS `canActOutOfTurn`)
 */
export function repositionOutOfTurn(p = {}) {
  p = requireRecord(p, "repositionOutOfTurn"); // Q-268 R1: верхний аргумент — запись (null/декорированный массив — RangeError)
  const actionCaps = p.actionCaps === undefined ? [] : requireArray(p.actionCaps, "actionCaps");
  for (const [i, c] of actionCaps.entries()) {
    if (!c || typeof c !== "object" || Array.isArray(c)) fail(`actionCaps[${i}] — запись { source, cap, only? }`);
    isStr(c.source, `actionCaps[${i}].source`);
  }
  if (!canActOutOfTurn({ actionCaps }).ok) return { ok: false, code: "CAPPED" }; // не отступает, долга нет
  return { ok: true, nextTurnCaps: [{ source: REPOSITIONING_SOURCE, cap: "oneHalf" }] };
}

/* ───────────── п. 2–3: хранение и фильтрация грантов ───────────── */

/**
 * Отбор применимых грантов перед каждым тестом (п. 2, ревью Q-101/Q-103/Q-170): из хранимых
 * грантов ORDERS отбираются только применимые — у исполнителя контакт **в момент теста**
 * (D-112 «б»; разрыв контакта грант не удаляет, вернулся — действует снова). «Огонь!» →
 * собственный выход `testModifiers: [{ source: 'fireOrder', value }]` — единственный элемент,
 * `value = max(bonus) + tracer` (D-123 «а» — только лучший применимый грант целиком; трассеры
 * [Ц31] — прибавка стрелка, проверяется в момент теста по заряженному магазину
 * `ammo-special.mjs`); это не вход `attackTestModifiers` ACTIONS п. 4 — вызывающая сторона
 * кладёт список рядом, сумму и предел ±60 считает один раз `OW-CORE-DIFFICULTY` (D-016).
 * «В бой!» → `grants` для входа CIRCUMSTANCES п. 4.4 — только тесты против `opponent` (B-027);
 * прибавка владельца (`meleeBonus` п. 3) — модификатор `{ source: 'intoTheFray', value }`,
 * лучший из применимых (по аналогии с D-123 «а»), к тестам Ближнего боя против `opponent`.
 * @rule OW-COMBAT-ORDERS
 * @param {object} p `{ grants, contacts, testKind?, testIndex?, opponent?, mag?, tracer? }`
 * @param {Array<object>} p.grants хранимые гранты (`fireOrder`, `outnumberFloor`)
 * @param {Object<string, {distance: number, solidBarrier?: boolean, rangeMods?: Array}>} p.contacts
 *   исполнитель → вход `inContact` на момент теста
 * @param {'ranged'|'melee'} [p.testKind] вид теста: ДБ («Огонь!») или ББ («В бой!»); прочие — гранты без модификаторов
 * @param {number} [p.testIndex] номер слота действия теста в ходе персонажа; «Огонь!» применяется
 *   к тестам, начатым после `afterIndex` (D-110 «б», не только атака)
 * @param {string} [p.opponent] противник теста (цель атаки или состязательного; атакующий — для «Парирования»)
 * @param {object|null} [p.mag] заряженный магазин оружия теста (`special` — OW-COMBAT-AMMO п. 0)
 * @param {boolean} [p.tracer] готовый признак трассирующих боеприпасов этого теста [Ц31]
 * @returns {{testModifiers: Array<{source: string, value: number}>, grants: Array<object>}}
 * @throws {RangeError} невалидные гранты, `testIndex`, `bonus`/`meleeBonus`
 */
export function applicableOrders(p = {}) {
  p = requireRecord(p, "applicableOrders"); // Q-263 №6 (C-071): null/декорированный массив — RangeError
  const grants = requireArray(p.grants, "grants"); // Q-263 №6 (C-071): grants обязательны — отсутствие/null/запись — RangeError
  optionalBool(p.tracer, "tracer"); // Q-268 R4: форма optional boolean — на входе, независимо от применимого огня
  if (p.testIndex !== undefined) isInt(p.testIndex, "testIndex", 0); // номер слота действия теста
  if (p.testKind !== undefined && p.testKind !== "ranged" && p.testKind !== "melee") fail(`testKind: ${p.testKind} (ranged | melee)`);
  if (p.opponent !== undefined && (typeof p.opponent !== "string" || p.opponent.length === 0)) fail(`opponent должен быть непустой строкой: ${String(p.opponent)}`);
  const contacts = requireObject(p.contacts, "contacts"); // Q-263 №6 (C-071): contacts обязательны — запись
  // Q-263 №6 (C-071): каждая запись контакта — запись (массив — RangeError сразу, не лениво при обращении)
  for (const [k, c] of Object.entries(contacts)) requireObject(c, `contacts[${k}]`);
  const inContactNow = (executorId) => {
    const c = contacts[executorId];
    return c !== undefined ? inContact(c) : false; // D-112 «б»: контакт в момент теста
  };
  const fires = [];
  const frays = [];
  for (const raw of grants) {
    const g = requireRecord(raw, "grants[]"); // Q-263 №6 (C-071): элемент — запись (декорированный массив — RangeError)
    if (typeof g.kind !== "string") fail("grants: каждый грант — объект со строковым kind");
    if (g.kind === "fireOrder") {
      isStr(g.executor, "grant.executor"); // Q-268 R5: форма гранта — не «молча не в контакте»
      if (p.testKind !== "ranged") continue; // [Ц9]: ко всем тестам Дальнего боя
      isInt(g.afterIndex, "grant.afterIndex", 0);
      if ((p.testIndex ?? 0) < g.afterIndex) continue; // D-110 «б»: начатым после приказа
      if (!inContactNow(g.executor)) continue; // D-112 «б»
      fires.push(g);
    } else if (g.kind === "outnumberFloor") {
      isStr(g.executor, "grant.executor");
      isStr(g.opponent, "grant.opponent");
      isStr(g.source, "grant.source"); // форма гранта п. 0: { kind, opponent, executor, source, meleeBonus }
      isInt(g.meleeBonus, "grant.meleeBonus", 0); // форма гранта «В бой!» (п. 3) — при любом testKind
      if (g.opponent !== p.opponent) continue; // B-027: только против назначенного противника
      if (!inContactNow(g.executor)) continue; // D-112 «б»
      frays.push(g);
    }
  }
  const out = { testModifiers: [], grants: frays };
  if (fires.length > 0) {
    const best = Math.max(...fires.map((g) => isInt(g.bonus, "grant.bonus", 0))); // D-123 «а»
    const tracer = (optionalBool(p.tracer, "tracer") === true || magIsTracer(p.mag ?? null)) ? TRACER_BONUS : 0; // [Ц31], Q-161; Q-263 №6 (C-071): строка — RangeError
    out.testModifiers.push({ source: "fireOrder", value: best + tracer });
  }
  if (p.testKind === "melee" && frays.length > 0) {
    const best = Math.max(...frays.map((g) => g.meleeBonus)); // форма проверена на входе
    if (best > 0) out.testModifiers.push({ source: "intoTheFray", value: best }); // п. 3 [Ц20][Ц22][Ц26]
  }
  return out;
}

/**
 * Число исполнителей «Огня!» этого хода — вход таланта «Залп лазганов» (+1 за товарища, макс. +3)
 * [Ц30] и данных владельцев; считают вызывающие карточки.
 * @rule OW-COMBAT-ORDERS
 * @param {Array<object>} grants гранты ORDERS
 * @returns {number}
 * @throws {RangeError} `grants` не массив
 */
export function fireOrderCount(grants) {
  if (!Array.isArray(grants)) fail("grants — массив");
  return grants.filter((g) => {
    const rec = requireRecord(g, "grants[]"); // Q-263 №6 (C-071): элемент — запись
    if (typeof rec.kind !== "string") fail("grants: каждый грант — объект со строковым kind");
    return rec.kind === "fireOrder";
  }).length;
}

/* ───────────── п. 4: «В укрытие!» ───────────── */

/**
 * Защита товарища в момент попадания (п. 4 [Ц11]): приказ «В укрытие!» защищает **со следующего
 * раунда** (`takeCoverFrom`), ратлинг под `hiding: 'scene'` — с раунда после того, как вжался
 * [Ц23]. Выход — вход `comrade` маршрута `OW-COMBAT-ARMOUR` п. 7 (`resolveArmourHit`: не ранен
 * при `raw ≤ K + coverAP`, `coverAP` — текущие ОБ укрытия, D-041/D-047/D-053); K = 3, у ратлинга 6
 * (ревью Q-096) — данные товарища, проверяет `armour.mjs`. Без приказа — `takeCover: false` [Ц17].
 * @rule OW-COMBAT-ORDERS
 * @param {object} comrade `{ inCover?, takeCover?, takeCoverFrom?, hiding? }`
 * @param {number} round текущий раунд
 * @returns {boolean} идёт ли попадание по маршруту укрытия п. 7
 * @throws {RangeError} `round` не целое ≥ 1
 */
export function takeCoverNow(comrade, round) {
  isInt(round, "round", 1);
  requireRecord(comrade, "comrade"); // Q-263 №6 (C-071): null/декорированный массив — RangeError
  if (comrade.takeCover !== undefined && typeof comrade.takeCover !== "boolean") fail(`comrade.takeCover должен быть boolean: ${comrade.takeCover}`);
  if (comrade.inCover !== undefined && typeof comrade.inCover !== "boolean") fail(`comrade.inCover должен быть boolean: ${comrade.inCover}`);
  if (comrade.takeCoverFrom !== undefined && (typeof comrade.takeCoverFrom !== "number" || !Number.isInteger(comrade.takeCoverFrom) || comrade.takeCoverFrom < 1)) {
    fail(`comrade.takeCoverFrom должен быть целым ≥ 1: ${comrade.takeCoverFrom}`);
  }
  if (comrade.takeCover === true) return true; // уже действует (со следующего раунда приказа)
  if (comrade.inCover === true && comrade.takeCoverFrom !== undefined && round >= comrade.takeCoverFrom) return true;
  return false;
}

/**
 * Конец защиты при перемещении (п. 4, D-110 «а»): любое перемещение товарища (следование
 * CONTACT п. 3, «Движение», «Бег» и т. п.) снимает `inCover` и `takeCover`; приказы без
 * перемещения защиту сохраняют; повтор — новым приказом. Ратлинг под `hiding: 'scene'`
 * не снимается — состояние держит владелец [Ц23].
 * @rule OW-COMBAT-ORDERS
 * @param {object} comrade состояние товарища
 * @returns {object} обновлённое состояние (новый объект)
 * @throws {RangeError} `comrade` не объект
 */
export function endCoverByMove(comrade) {
  if (!comrade || typeof comrade !== "object" || Array.isArray(comrade)) fail("comrade должен быть объектом");
  if (comrade.hiding !== undefined && comrade.hiding !== "scene") fail(`comrade.hiding: ${comrade.hiding} ('scene' или поле отсутствует)`);
  if (comrade.inCover !== undefined && typeof comrade.inCover !== "boolean") fail(`comrade.inCover должен быть boolean: ${comrade.inCover}`);
  if (comrade.takeCover !== undefined && typeof comrade.takeCover !== "boolean") fail(`comrade.takeCover должен быть boolean: ${comrade.takeCover}`);
  if (comrade.takeCoverFrom !== undefined && (typeof comrade.takeCoverFrom !== "number" || !Number.isInteger(comrade.takeCoverFrom) || comrade.takeCoverFrom < 1)) {
    fail(`comrade.takeCoverFrom должен быть целым ≥ 1: ${comrade.takeCoverFrom}`);
  }
  if (comrade.hiding === "scene") return { ...comrade }; // [Ц23] перемещением не снимается
  return { ...comrade, inCover: false, takeCover: false, takeCoverFrom: undefined };
}

/**
 * Ратлинг вжался в землю (п. 4, [Ц23]): раненый ратлинг + провал Простой (+10) теста
 * «Командования» персонажа — как под «В укрытие!» (`inCover`, защита с проверки —
 * `takeCoverFrom = round + 1`) и `hiding: 'scene'` до конца сцены: иные приказы — отказ,
 * перемещением не снимается. Успех теста или не-ратлинг — без изменений.
 * @rule OW-COMBAT-ORDERS
 * @param {object} p `{ comrade, commandRoll, commandValue, round }`
 * @param {object} p.comrade состояние товарища-ратлинга (`type: 'ratling'`, `state`)
 * @param {number} p.commandRoll к100 персонажа
 * @param {number} p.commandValue значение «Командования» персонажа
 * @param {number} p.round текущий раунд
 * @returns {object} обновлённое состояние товарища (новый объект)
 * @throws {RangeError} невалидный бросок, «Командование» или раунд
 */
export function ratlingHiding(p = {}) {
  p = requireRecord(p, "ratlingHiding"); // Q-268 R1: верхний аргумент — запись (null/декорированный массив — RangeError)
  const c = checkComrade(p.comrade); // форма товарища п. 0 (type/state — ошибка данных, не «не ратлинг»)
  // D-149: форма всего входа до ранних возвратов (как Q-268 R3) — у не-ратлинга и здорового
  // заданные commandRoll/commandValue/round не «тихо» проходят с неверной формой
  isInt(p.round, "round", 1);
  const target = testTarget(isInt(p.commandValue, "commandValue", 0, 100), [COMMAND_TEST_MOD]).target;
  const t = resolveRolledTest(isInt(p.commandRoll, "commandRoll", 1, 100), target);
  if (c.type !== "ratling" || c.state !== "wounded") return { ...c }; // [Ц23]: только раненый ратлинг
  if (t.success) return { ...c };
  return { ...c, hiding: "scene", inCover: true, takeCover: false, takeCoverFrom: p.round + 1 };
}

/* ───────────── п. 5: обстоятельства ───────────── */

/**
 * Страх товарища (п. 5, [Ц5]–[Ц6]): товарищ не проходит тестов страха — результат как у
 * персонажа; по Таблице 9-5 «Шок» товарищ всегда получает 81–00 (паника, бегство) до конца
 * боя или приказа, снимающего страх (снимающий приказ — карточки специальностей, п. 2.6/5.5
 * OW-COMBAT-SUPPRESSION). Невосприимчивый к страху товарищ не проваливает и действует, даже
 * если персонаж под страхом [Ц6].
 * @rule OW-COMBAT-ORDERS
 * @param {object} p `{ pcPassed, fearImmune? }`
 * @param {boolean} p.pcPassed прошёл ли тест страха персонаж
 * @param {boolean} [p.fearImmune=false] у товарища невосприимчивость к страху [Ц6]
 * @returns {{acts: boolean, panic: boolean, shockRow: string|null}} `shockRow: '81-00'` — при панике
 * @throws {RangeError} флаги не boolean
 */
export function comradeFear(p = {}) {
  p = requireRecord(p, "comradeFear"); // Q-268 R1: верхний аргумент — запись (null/декорированный массив — RangeError)
  isBool(p.pcPassed, "pcPassed");
  const fearImmune = optionalBool(p.fearImmune, "fearImmune"); // Q-263 №6 (C-071): null — RangeError (не false)
  if (fearImmune) return { acts: true, panic: false, shockRow: null }; // [Ц6]
  return { acts: p.pcPassed, panic: !p.pcPassed, shockRow: p.pcPassed ? null : "81-00" }; // [Ц5]
}

/**
 * Безумие и порча товарища за раунд (п. 5, [Ц7], D-110 «в»): очки не учитываются; получившие
 * **за один раунд** ≥ 10 безумия **или** ≥ 10 порчи (раздельно) умирают; меньше — без эффекта.
 * @rule OW-COMBAT-ORDERS
 * @param {object} p `{ insanity, corruption }` — очки, полученные за один раунд (не накопленные)
 * @returns {{dead: boolean}}
 * @throws {RangeError} очки не целые ≥ 0
 */
export function comradeResolveRound(p = {}) {
  p = requireRecord(p, "comradeResolveRound"); // Q-268 R1: верхний аргумент — запись (null/декорированный массив — RangeError)
  // Q-263 №6 (C-071): insanity/corruption обязательны по JSDoc — отсутствие → RangeError (не 0)
  const insanity = isInt(p.insanity, "insanity", 0);
  const corruption = isInt(p.corruption, "corruption", 0);
  return { dead: insanity >= 10 || corruption >= 10 }; // D-110 «в», раздельно
}

/* ───────────── п. 6: задачи ───────────── */

/**
 * Задача товарища (п. 6, [Ц12]–[Ц14]): раунды назначает Мастер; каждый дополнительный товарищ
 * (в т. ч. чужой) сокращает на один раунд — `max(1, N − helpers)` [Ц13]; только простые задачи:
 * требующая теста Средней (+0) или труднее (`testMod ≤ 0`) — `TASK_TOO_HARD` [Ц14].
 * @rule OW-COMBAT-ORDERS
 * @param {object} p `{ rounds, helpers?, testMod? }`
 * @param {number} p.rounds раунды, назначенные Мастером (≥ 1)
 * @param {number} [p.helpers=0] дополнительные товарищи-помощники
 * @param {number} [p.testMod] модификатор сложности требуемого задачей теста; отсутствие — теста нет
 * @returns {{ok: boolean, code?: 'TASK_TOO_HARD', rounds?: number}}
 * @throws {RangeError} невалидные `rounds`, `helpers`, `testMod`
 */
export function comradeTask(p = {}) {
  p = requireRecord(p, "comradeTask"); // Q-263 №6 (C-071): null/декорированный массив — RangeError
  const rounds = isInt(p.rounds, "rounds", 1);
  const helpers = p.helpers === undefined ? 0 : isInt(p.helpers, "helpers", 0); // Q-263 №6 (C-071): null — RangeError
  if (p.testMod !== undefined) {
    if (typeof p.testMod !== "number" || !Number.isFinite(p.testMod)) fail(`testMod должен быть числом: ${p.testMod}`);
    if (p.testMod <= 0) return { ok: false, code: "TASK_TOO_HARD" }; // [Ц14]
  }
  return { ok: true, rounds: Math.max(1, rounds - helpers) }; // [Ц13]
}

/* ───────────── п. 7: состояния и исцеление ───────────── */

/**
 * Может ли товарищ бежать (п. 7, [Ц15]): раненый обычный (`wounded`) и тяжело раненый огрин или
 * сервитор-преторианец (`heavilyWounded`) не могут бежать; `lightlyWounded` — без ограничений
 * (ЩЧ с. 97–98). Переходы состояний ведут владельцы через `OW-COMBAT-DOUBLES-COMRADE`.
 * Значение `runDespiteWounds` — `'scene'` (грант «Через „не могу“!», [Ц35]) или поле отсутствует;
 * иное — `RangeError`, как в проверке товарища п. 0 (B-057, кейс 23c).
 * @rule OW-COMBAT-ORDERS
 * @param {object} comrade `{ state, runDespiteWounds? }`
 * @returns {boolean}
 * @throws {RangeError} `comrade` не объект; `runDespiteWounds` не `'scene'` и задан; `state` вне
 *   набора состояний п. 0 (ревью Q-255 OR-05)
 */
export function canRun(comrade) {
  if (!comrade || typeof comrade !== "object" || Array.isArray(comrade)) fail("comrade должен быть объектом");
  if (comrade.runDespiteWounds !== undefined && comrade.runDespiteWounds !== "scene") fail(`comrade.runDespiteWounds: ${comrade.runDespiteWounds} ('scene' или поле отсутствует)`);
  // OR-05 (ревью Q-255): state вне набора п. 0 — ошибка данных (та же проверка, что в checkComrade),
  // а не «разрешённый бег»
  const st = hasFourStages(comrade) ? STATES_MONSTROUS : STATES_COMMON;
  if (!st.has(comrade.state)) fail(`comrade.state: ${comrade.state} (${[...st].join(" | ")})`);
  // «Через „не могу“!» [Ц35] (D-130 «б», B-051): грант до конца сцены — раненый бежит, состояние не меняется
  if (comrade.runDespiteWounds === "scene") return true;
  return comrade.state !== "wounded" && comrade.state !== "heavilyWounded"; // [Ц15]
}

/**
 * Исцеление раненого товарища (п. 7, [Ц16], D-110 «г»): здоров через `HEAL_DAYS` = 7 дней после
 * ранения; **один** трудный (−10) тест «Медики» на ранение (модификатор `MEDICAE_MOD`): успех
 * сокращает срок на ступени (`dos`), 0 или меньше — здоров сразу; провал — без изменений;
 * повторный тест на то же ранение — `ALREADY_TREATED`. Попадания по товарищу и переходы
 * состояний — `doubles-comrade.mjs` (`applyComradeHit`); товарищ с четырьмя состояниями
 * (`hasFourStages`) — переходы и общий срок исцеления ведёт `special-comrades.mjs`
 * (`healMedicae`/`healTick`, OW-COMBAT-SPECIAL-COMRADES п. 2–3, D-139 «а»).
 * @rule OW-COMBAT-ORDERS
 * @param {object} p `{ healDays?, dos, treated? }`
 * @param {number} [p.healDays=7] остаток дней с момента ранения
 * @param {number} p.dos ступени успеха теста «Медики» (0 — провал)
 * @param {boolean} [p.treated=false] на это ранение тест уже был
 * @returns {{ok: boolean, code?: 'ALREADY_TREATED', healDays: number, healthy: boolean, treated: boolean}}
 * @throws {RangeError} невалидные `healDays`, `dos`
 */
export function healWound(p = {}) {
  p = requireRecord(p, "healWound"); // Q-268 R1: верхний аргумент — запись (null/декорированный массив — RangeError)
  const healDays = p.healDays === undefined ? HEAL_DAYS : isInt(p.healDays, "healDays", 0); // явный null — RangeError (D-146)
  const dos = isInt(p.dos, "dos", 0);
  if (p.treated !== undefined && typeof p.treated !== "boolean") fail(`treated должен быть boolean: ${p.treated}`);
  if (p.treated === true) return { ok: false, code: "ALREADY_TREATED", healDays, healthy: false, treated: true }; // D-110 «г»
  if (dos < 1) return { ok: true, healDays, healthy: false, treated: true }; // провал — без изменений
  const left = Math.max(0, healDays - dos); // успех: − ступени [Ц16]
  return { ok: true, healDays: left, healthy: left <= 0, treated: true }; // ≤ 0 — здоров сразу
}
