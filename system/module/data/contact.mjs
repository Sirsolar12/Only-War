/**
 * Контакт с товарищем (OW-COMBAT-CONTACT): предикат `inContact` (п. 1), требование контакта при
 * отдаче приказа (п. 2), защита товарища в контакте от прямого выбора целью (п. 2), следование
 * «след в след» `followMove` (п. 3), передвижение по приказу и автоследование сервитора (п. 4),
 * «далеко друг от друга» `gmControlled` (п. 5).
 * Контакт — **предикат**, а не состояние (D-109 «б»): вычисляется в момент проверки, «разрыв» и
 * «восстановление» не стоят действий. Особые перенаправляющие приказы («Телохранитель», «Выручай!»,
 * «Не ждите смерти!») и выгода грантов в момент теста (`OW-COMBAT-ORDERS` п. 2) — владельцы: отсюда
 * им поставляется только `inContact`.
 */
import { validateTurn } from "./actions.mjs";
import { optionalObject, optionalArray, requireObject } from "./validate.mjs";

const fail = (msg) => { throw new RangeError(msg); };

/** Базовый радиус контакта, м [Ц1]. */
const BASE_RANGE = 5;

/**
 * Буквальный предел конца следования, м (п. 3): ровно 5 м — даже при расширенном радиусе
 * контакта (ревью Q-161: конец в 6 м — `FOLLOW_END_OUT_OF_RANGE` при радиусе фронтира 15).
 * @rule OW-COMBAT-CONTACT
 */
export const FOLLOW_END_RANGE = 5;

/**
 * Действия передвижения, доступные товарищу по приказу персонажа (п. 4): «Отступление», «Движение»,
 * «Бег», «Подъём на ноги», «Тактическое перемещение» — и в контакте (D-109 «а»), и вне контакта [Ц5]
 * (исключение из требования [Ц6]).
 * @rule OW-COMBAT-CONTACT
 */
export const MOVE_ORDER_IDS = Object.freeze(new Set(["disengage", "move", "run", "standUp", "tacticalAdvance"]));

/** Является ли действие действием передвижения по приказу (п. 4, `MOVE_ORDER_IDS`).
 * @rule OW-COMBAT-CONTACT
 */
export function isMoveOrder(id) {
  return MOVE_ORDER_IDS.has(id);
}

/**
 * Радиус контакта (п. 1): `max(5, …rangeMods.range)`; несколько источников — наибольший радиус
 * (модификаторы не складываются). Условия источников (фронтир 15 [Ц12], ведомый на боевом вылете
 * 500 [Ц13]) проверяет владелец.
 * @rule OW-COMBAT-CONTACT
 * @see Only War — Дополнения/Молот Императора/01 Герои Империума/28 Новые родные миры и происхождения.md — радиус фронтира 15
 * @see Only War — Дополнения/Братья по оружию/04 Аэронавтика Империалис/12 Персонажи Аэронавтики.md — ведомый 500 м
 * @param {Array<{source: string, range: number}>} rangeMods радиусы от владельцев
 * @returns {number} радиус контакта, м (≥ 5)
 * @throws {RangeError} `rangeMods` не массив или элемент без строки `source` / числа `range ≥ 5`
 */
export function contactRange(rangeMods) {
  rangeMods = optionalArray(rangeMods, "rangeMods"); // Q-263 (C-069): null/запись — RangeError, отсутствие — []
  if (!Array.isArray(rangeMods)) fail(`rangeMods должен быть массивом: ${rangeMods}`);
  let range = BASE_RANGE;
  rangeMods.forEach((m, i) => {
    if (!m || typeof m !== "object" || Array.isArray(m)) fail(`rangeMods[${i}] должен быть объектом { source, range }`);
    if (typeof m.source !== "string" || m.source.length === 0) fail(`rangeMods[${i}].source: ${m.source}`);
    if (typeof m.range !== "number" || !Number.isFinite(m.range) || m.range < BASE_RANGE) fail(`rangeMods[${i}].range: ${m.range} (радиусы источников ≥ 5)`);
    range = Math.max(range, m.range);
  });
  return range;
}

/**
 * Предикат контакта (п. 1): `distance ≤ range ∧ ¬solidBarrier` [Ц1] («в пределах пяти метров» —
 * включительно). Без хранимого состояния (D-109 «б»): «разрыв» — `false`, «восстановление» — снова
 * `true`, без действия и теста. Псайкеры, призванные психосилами и прочие особые товарищи — по тем
 * же правилам [Ц16].
 * @rule OW-COMBAT-CONTACT
 * @see Only War — Книга правил/08 Бой/18 Контакт.md — с. 260: «в пределах пяти метров»
 * @param {object} p `{ distance, solidBarrier?, rangeMods? }`
 * @param {number} p.distance расстояние персонаж—товарищ, м (≥ 0; меряет карта / Мастер)
 * @param {boolean} [p.solidBarrier=false] их разделяет твёрдая преграда (решает Мастер) [Ц1]
 * @param {Array<{source: string, range: number}>} [p.rangeMods=[]] радиусы владельцев (п. 0)
 * @returns {boolean} в контакте ли пара
 * @throws {RangeError} `distance` не число ≥ 0 (включая NaN), `solidBarrier` не boolean, `rangeMods` невалидны
 */
export function inContact(p = {}) {
  const { distance, solidBarrier = false } = optionalObject(p, "inContact"); // Q-263 (C-069): null/массив — RangeError
  if (typeof distance !== "number" || !Number.isFinite(distance) || distance < 0) fail(`distance: ${distance} (число ≥ 0)`);
  if (typeof solidBarrier !== "boolean") fail(`solidBarrier должен быть boolean: ${solidBarrier}`);
  return distance <= contactRange(p.rangeMods) && !solidBarrier;
}

/**
 * Требование контакта при отдаче приказа (п. 2, шаги 1–2 `OW-COMBAT-ORDERS` п. 1): обычный приказ
 * требует `inContact`, если в описании не сказано обратного [Ц6] → иначе `NOT_IN_CONTACT`;
 * передвижение по приказу (п. 4) и приказы с оговоркой — без требования. Видпередатчик (оба
 * снаряжены, ведущий разрешил) снимает требование только для **отдачи** [Ц15] — флаг
 * `deliverOutOfContact` от карточки снаряжения; выгоды приказа по-прежнему требуют контакта
 * исполнителя в момент теста (D-114 «д», D-112 «б»). `gmControlled` — приказы отклоняются
 * `GM_CONTROLLED` [Ц9] (п. 5).
 * @rule OW-COMBAT-CONTACT
 * @see Only War — Книга правил/08 Бой/19 Исполнение приказов.md — «если в описании не указано обратного»
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/12 Товарищи-сервиторы.md — сервитор поддерживает контакт
 * @param {object} p `{ gmControlled?, inContact, requiresContact?, deliverOutOfContact? }`
 * @param {boolean} [p.gmControlled=false] Мастер управляет товарищем (п. 5)
 * @param {boolean} p.inContact результат `inContact` для этой пары (п. 1)
 * @param {boolean} [p.requiresContact=true] `false` — в описании приказа сказано обратное (передвижение п. 4, приказы «вне контакта» — владельцы)
 * @param {boolean} [p.deliverOutOfContact=false] видпередатчик разрешил отдачу вне контакта [Ц15]
 * @returns {{ok: boolean, code?: "GM_CONTROLLED"|"NOT_IN_CONTACT", outOfContact?: boolean}} `outOfContact: true`
 *   — приказ донесён видпередатчиком вне контакта (выгоды — только при контакте исполнителя, D-112 «б»)
 * @throws {RangeError} любой из флагов не boolean
 */
export function orderContact(p = {}) {
  const { gmControlled = false, requiresContact = true, deliverOutOfContact = false } = optionalObject(p, "orderContact"); // Q-263 (C-069): null/массив — RangeError
  if (typeof gmControlled !== "boolean") fail(`gmControlled должен быть boolean: ${gmControlled}`);
  if (typeof requiresContact !== "boolean") fail(`requiresContact должен быть boolean: ${requiresContact}`);
  if (typeof deliverOutOfContact !== "boolean") fail(`deliverOutOfContact должен быть boolean: ${deliverOutOfContact}`);
  if (typeof p.inContact !== "boolean") fail(`inContact должен быть boolean: ${p.inContact}`);
  if (gmControlled) return { ok: false, code: "GM_CONTROLLED" }; // п. 5 [Ц9]
  if (!requiresContact) return { ok: true }; // оговорка в описании: передвижение п. 4 [Ц5][Ц7], приказы «вне контакта» — владельцы
  if (!p.inContact) {
    return deliverOutOfContact ? { ok: true, outOfContact: true } : { ok: false, code: "NOT_IN_CONTACT" }; // [Ц6] / видпередатчик [Ц15]
  }
  return { ok: true };
}

/**
 * Прямой выбор товарища целью атаки (п. 2, общее правило): товарищ **в контакте** поражается только
 * дублем атаки по персонажу (`OW-COMBAT-DOUBLES-COMRADE`) или оружием по площади [Ц10] — `COMRADE_PROTECTED`;
 * вне контакта — цель по общим правилам [Ц11]. Особые приказы, **перенаправляющие** атаки по персонажу
 * («Телохранитель», «Выручай!», «Не ждите смерти!»), — приоритет особых источников: их маршрут задаёт
 * владелец, отсюда приходит только `inContact` (ревью Q-095).
 * @rule OW-COMBAT-CONTACT
 * @see Only War — Книга правил/08 Бой/20 Атаки по товарищам.md — с. 261–262
 * @param {object} p `{ inContact }`
 * @param {boolean} p.inContact результат `inContact` для этой пары (п. 1)
 * @returns {{canTargetDirectly: boolean, code?: "COMRADE_PROTECTED"}}
 * @throws {RangeError} `inContact` не boolean
 */
export function directTarget(p = {}) {
  const q = optionalObject(p, "directTarget"); // Q-263 (C-069): null/массив — RangeError
  if (typeof q.inContact !== "boolean") fail(`inContact должен быть boolean: ${q.inContact}`);
  return q.inContact ? { canTargetDirectly: false, code: "COMRADE_PROTECTED" } : { canTargetDirectly: true };
}

/**
 * Следование «след в след» (п. 3) [Ц2]: персонаж тратит действие на передвижение, товарищ **в контакте
 * в момент траты** (до перемещения) и не `gmControlled` — он (по выбору игрока) тратит **частичное**
 * действие `followMove` (каталог `OW-COMBAT-ACTIONS` п. 1, ревью Q-103) и совершает **то же**
 * перемещение, независимо от пройденного персонажем расстояния (в т. ч. за «Бег»). Конец перемещения —
 * `endDistance ≤ 5` м от персонажа **буквально**, даже при большем радиусе контакта [Ц2]; иначе
 * `FOLLOW_END_OUT_OF_RANGE`. Бюджет товарища — по `OW-COMBAT-ACTIONS`: второе `followMove` в том же
 * ходу — `SAME_HALF` (п. 3 ACTIONS), при исчерпанном бюджете — `COMRADE_NO_ACTIONS`; гранты вне
 * бюджета **персонажа** («Партизанская война») на бюджет товарища не переносятся (ревью Q-100).
 * Догнать персонажа товарищ может другим действием — приказом «Движение»/«Бег» (п. 4), это другое `id`.
 * @rule OW-COMBAT-CONTACT
 * @see Only War — Книга правил/08 Бой/18 Контакт.md — с. 260: «тратит частичное действие… на то же перемещение»
 * @param {object} p `{ moveId, distance, endDistance, solidBarrier?, rangeMods?, gmControlled?, comrade }`
 * @param {string} p.moveId `id` действия передвижения персонажа (`run` и прочие) — **обязателен**
 *   (D-129 «б»): при `run` раненый товарищ (`wounded`/`heavilyWounded`) не следует
 * @param {number} p.distance расстояние до товарища **до** перемещения персонажа, м (в момент траты)
 * @param {number} p.endDistance расстояние товарища от персонажа в конце его перемещения, м
 * @param {boolean} [p.solidBarrier=false] твёрдая преграда (п. 1)
 * @param {Array<{source: string, range: number}>} [p.rangeMods=[]] радиусы владельцев (п. 1)
 * @param {boolean} [p.gmControlled=false] Мастер управляет товарищем (п. 5)
 * @param {{state?: string, runDespiteWounds?: 'scene', turn?: object}} p.comrade товарищ; `state` —
 *   обязателен при `moveId === 'run'` без гранта (Q-190 B5); `runDespiteWounds: 'scene'` — грант
 *   «Через „не могу“!» [Ц35] (D-130 «б»): раненый следует за «Бегом», состояние не меняется;
 *   `turn` — уже потраченные им действия этого хода
 *   (`{ actions, grants?, sustain?, actionCaps? }`, вход `validateTurn` `OW-COMBAT-ACTIONS`)
 * @returns {{ok: boolean, code?: "NOT_IN_CONTACT"|"GM_CONTROLLED"|"COMRADE_WOUNDED"|"SAME_HALF"|"COMRADE_NO_ACTIONS"|"FOLLOW_END_OUT_OF_RANGE",
 *   action?: {id: "followMove", type: "half"}}} при `ok` — потраченное действие товарища (добавить в `comrade.turn.actions`);
 *   `COMRADE_WOUNDED` — раненый за «Бегом» не следует (отстаёт, D-129 «б»)
 * @throws {RangeError} `moveId` отсутствует, `distance`/`endDistance` не числа ≥ 0, `gmControlled` не boolean,
 *   `comrade.state` отсутствует при `run`, `comrade.turn` невалиден
 */
export function followMove(p = {}) {
  const { endDistance, gmControlled = false, comrade } = optionalObject(p, "followMove"); // Q-263 (C-069): null/массив — RangeError
  if (typeof p.moveId !== "string" || p.moveId.length === 0) fail(`moveId: ${p.moveId} — id действия передвижения персонажа обязателен (D-129 «б»)`);
  if (!inContact(p)) return { ok: false, code: "NOT_IN_CONTACT" }; // контакт в момент траты (до перемещения), [Ц5]
  if (typeof gmControlled !== "boolean") fail(`gmControlled должен быть boolean: ${gmControlled}`);
  if (gmControlled) return { ok: false, code: "GM_CONTROLLED" }; // действия товарища определяет Мастер (п. 5)
  if (!comrade || typeof comrade !== "object" || Array.isArray(comrade)) fail(`comrade должен быть объектом { turn? }: ${comrade}`);
  // «Прикинься мёртвым» (ORDERS п. 1.9, D-132, B-052): притворяющийся не двигается сам — следование
  // запрещено до проверки ранения; не boolean — RangeError
  if (comrade.playingDead !== undefined && typeof comrade.playingDead !== "boolean") {
    fail(`comrade.playingDead должен быть boolean: ${comrade.playingDead}`);
  }
  if (comrade.playingDead === true) return { ok: false, code: "COMRADE_PLAYING_DEAD" };
  // D-129 «б» (бэклог B-029): раненый (не может бегать — canRun, ORDERS п. 7) за «Бегом» персонажа не следует;
  // проверка после NOT_IN_CONTACT/GM_CONTROLLED, до бюджета. state обязателен при run (Q-190 B5: пропуск
  // данных не должен обходить запрет); набор состояний — копия ORDERS п. 7 (импорт orders.mjs в contact.mjs
  // недопустим — цикл зависимостей)
  if (p.moveId === "run") {
    // «Через „не могу“!» [Ц35]: грант runDespiteWounds: 'scene' снимает запрет (D-130 «б») — копия
    // canRun (ORDERS п. 7; импорт orders.mjs недопустим — цикл, ревью кода Q-194 O2)
    if (comrade.runDespiteWounds !== undefined && comrade.runDespiteWounds !== "scene") fail(`comrade.runDespiteWounds: ${comrade.runDespiteWounds} ('scene' или поле отсутствует)`);
    if (comrade.runDespiteWounds !== "scene") {
      if (typeof comrade.state !== "string" || comrade.state.length === 0) fail("comrade.state обязателен при moveId 'run' (D-129 «б», Q-190 B5)");
      if (comrade.state === "wounded" || comrade.state === "heavilyWounded") return { ok: false, code: "COMRADE_WOUNDED" }; // отстаёт
    }
  }
  const turn = comrade.turn === undefined ? { actions: [] } : comrade.turn; // Q-263 (C-069): null — RangeError (не «нет действий»)
  requireObject(turn, "comrade.turn"); // Q-263 (C-069): декорированный массив — RangeError
  if (!Array.isArray(turn.actions)) fail(`comrade.turn.actions — массив: ${turn.actions}`);
  const action = { id: "followMove", type: "half" };
  const res = validateTurn({ ...turn, actions: [...turn.actions, action] }); // бюджет товарища по ACTIONS
  if (!res.ok) {
    const budget = res.errors.some((e) => ["FULL_PLUS_HALF", "TOO_MANY", "CAPPED"].includes(e.code));
    const same = res.errors.some((e) => e.code === "SAME_HALF");
    return { ok: false, code: budget || !same ? "COMRADE_NO_ACTIONS" : "SAME_HALF" }; // бюджет исчерпан / два одинаковых частичных
  }
  if (typeof endDistance !== "number" || !Number.isFinite(endDistance) || endDistance < 0) fail(`endDistance: ${endDistance} (число ≥ 0)`);
  if (endDistance > FOLLOW_END_RANGE) return { ok: false, code: "FOLLOW_END_OUT_OF_RANGE" }; // конец — в 5 м буквально [Ц2]
  return { ok: true, action };
}

/**
 * Автоследование товарища-сервитора (п. 4) [Ц14]: если сервитору не приказано обратного, он сам
 * движется, сохраняя контакт, — при каждом передвижении персонажа выполняется п. 3 без приказа
 * (тратит то же частичное действие). Приказ «иначе» отключает `autoFollow` до отмены (`disabled`).
 * @rule OW-COMBAT-CONTACT
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/12 Товарищи-сервиторы.md — единственное исключение из послушания
 * @param {object} p аргументы `followMove` (п. 3) плюс `disabled?`
 * @param {boolean} [p.disabled=false] активен приказ «иначе» (сервитор не следует)
 * @returns {object} как `followMove`; при отключённом — `{ ok: false, code: "AUTO_FOLLOW_OFF" }`
 * @throws {RangeError} как `followMove`; `disabled` не boolean
 */
export function autoFollow(p = {}) {
  const { disabled = false, ...rest } = optionalObject(p, "autoFollow"); // Q-263 (C-069): null/массив — RangeError
  if (typeof disabled !== "boolean") fail(`disabled должен быть boolean: ${disabled}`);
  if (disabled) return { ok: false, code: "AUTO_FOLLOW_OFF" }; // приказ «иначе» — до отмены [Ц14]
  return followMove(rest);
}

/**
 * Число товарищей персонажа в контакте (п. 1) — для владельцев, считающих «товарищей в контакте»
 * (например, «Герой», кейс 22). Каждый элемент считает `inContact` со своими `distance` /
 * `solidBarrier` / `rangeMods`.
 * @rule OW-COMBAT-CONTACT
 * @param {Array<object>} comrades описания пар `{ distance, solidBarrier?, rangeMods? }`
 * @returns {number} сколько товарищей в контакте
 * @throws {RangeError} `comrades` не массив или элемент невалиден (как `inContact`)
 */
export function countInContact(comrades) {
  if (!Array.isArray(comrades)) fail(`comrades должен быть массивом: ${comrades}`);
  return comrades.filter((c) => inContact(c)).length;
}
