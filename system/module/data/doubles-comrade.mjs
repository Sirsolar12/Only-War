/**
 * Дубль при атаке — попадание в товарища цели (OW-COMBAT-DOUBLES-COMRADE).
 * Дубль (11, 22, …, 99; 100 не дубль, D-013) в успешной атаке переносит первое попадание на товарища
 * изначальной цели: досягаемого, в контакте с ней; при нескольких — случайного (D-036, D-039); товарищ
 * под приказом «Прячься за меня!» не получает попадание — оно уходит в персонажа (D-036).
 * Зоны попаданий по цели после ухода первого товарищу — новая серия (D-033): первое по перевёрнутому
 * броску атаки (`OW-COMBAT-HIT-LOCATION`), далее колонки Таблицы 8-2 (`OW-COMBAT-BURST-HITS`).
 * Состояния товарища: здоров → ранен → мёртв; переходы для товарища-огрина (четыре состояния) — его карточка.
 * Реакции против попадания по товарищу, обращающие правила (улучшение псайкера, приказ священника),
 * расход hits по RoF и урон — карточки умений / владельцев; сюда приходит готовое число попаданий.
 */
import { resolveRolledTest } from "../dice/auto.mjs";
import { reverseRoll, zoneForNumber } from "./hit-location.mjs";
import { burstZones } from "./burst-hits.mjs";
import { optionalObject } from "./validate.mjs";

const COMRADE_STATES = new Set(["healthy", "wounded", "dead"]);

const d100 = (v, name) => {
  if (!Number.isInteger(v) || v < 1 || v > 100) throw new RangeError(`${name} должен быть целым 1–100: ${v}`);
  return v;
};

/** Элемент `comrades[]` обязан нести все три признака явно — false не подставляется (тест 21 карточки). */
function comradeBools(c, i) {
  if (!c || typeof c !== "object" || Array.isArray(c)) throw new RangeError(`comrades[${i}] должен быть объектом { inContact, reachable, protected, playingDead? }`);
  for (const k of ["inContact", "reachable", "protected"]) {
    if (typeof c[k] !== "boolean") throw new RangeError(`comrades[${i}].${k} обязателен и должен быть boolean (не подставлять false): ${c[k]}`);
  }
  // «Прикинься мёртвым» (ORDERS п. 1.9, D-132): необязательный вход, но заданный — только boolean
  if (c.playingDead !== undefined && typeof c.playingDead !== "boolean") {
    throw new RangeError(`comrades[${i}].playingDead должен быть boolean: ${c.playingDead}`);
  }
}

/** Один розыгрыш инъекции случайности; значение обязано быть в [0, 1). */
function drawRng(rng, what) {
  if (typeof rng !== "function") throw new RangeError(`${what}: нужен rng (функция-инъекция случайности)`);
  const v = rng();
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0 || v >= 1) throw new RangeError(`${what}: rng() должен быть в [0, 1): ${v}`);
  return v;
}

/**
 * Дубль на костях: одинаковые цифры десятков и единиц — 11, 22, …, 99 [Ц1][Ц2]. 100 («00») дублем
 * не считается (D-013); 01–09 — не дубли (цифры 0 и 1…9 различны). Тот же признак используют другие
 * правила «дубля» (снабжение, психосилы и др.) — их карточки.
 * @rule OW-COMBAT-DOUBLES-COMRADE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 242–244: «на костях выпал дубль»
 * @param {number} roll немодифицированный бросок к100 (1–100)
 * @returns {boolean}
 * @throws {RangeError} бросок вне 1–100 или не целое
 */
export function isDouble(roll) {
  d100(roll, "roll");
  return roll >= 11 && roll <= 99 && roll % 11 === 0;
}

/**
 * Куда попадает атака при дубле (п. «Формализация»). Успех теста — `resolveRolledTest` (01 — успех,
 * 100 — провал, D-014; дубль работает только при успешной атаке [Ц1][Ц2]). Порядок (D-036, D-039):
 * фильтр `inContact` → фильтр `reachable` (недосягаемые для атакующего исключены до выбора, [Ц3]) →
 * случайный выбор среди досягаемых в контакте, включая защищённых ([Ц8]) → если выбран защищённый
 * («Прячься за меня!»), попадание уходит в персонажа ([Ц9]). При пустом пуле rng не вызывается.
 * Несколько попаданий: товарищу — первое (D-015), остальные — изначальной цели [Ц2]; попадания по
 * цели — новая серия зон (D-033): первое по перевёрнутому броску атаки, далее колонки 2, 3, …
 * Таблицы 8-2 (`burstZones`, стороне руки/ноги нужен rng). Одиночная атака без перенаправления
 * считает зоны вызвавшая цепочка атаки (`hitLocation`), здесь `targetZones: null`.
 * @rule OW-COMBAT-DOUBLES-COMRADE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — с. 242–244: дубль → товарищ, «если он есть и находится в контакте»
 * @see Only War — Книга правил/08 Бой/20 Атаки по товарищам.md — с. 261–262: одно попадание товарищу, реакции, стена
 * @see Only War — Дополнения/Щит Человечества/02 Подготовка специалистов/15 Тактика машиноведов-примасов.md — с. 43–45: пострадавший выбирается случайно
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/06 Приказы огринов.md — с. 91–92: «Прячься за меня!»
 * @param {object} ctx `{ roll, target, comrades?, totalHits?, rng? }`
 * @param {number} ctx.roll немодифицированный бросок к100 (1–100)
 * @param {number} ctx.target модифицированная цель теста (успех при roll ≤ target, 01/100 принудительно)
 * @param {Array<{inContact: boolean, reachable: boolean, protected: boolean, playingDead?: boolean}>} [ctx.comrades=[]]
 *   товарищи изначальной цели; `inContact` — контакт с целью (до 5 м и без твёрдой преграды, считает
 *   вызывающий код), `reachable` — досягаемость для атакующего (решение Мастера), `protected` — под
 *   приказом «Прячься за меня!» (ставит карточка приказа); все три поля обязательны (тест 21);
 *   `playingDead` — притворяется мёртвым («Прикинься мёртвым», ORDERS п. 1.9, D-132, B-052):
 *   необязательный bool (по умолчанию нет) — попадание по нему только при броске «11», при любом
 *   другом дубле — в персонажа; вместе с `protected` — персонаж при любом дубле
 * @param {number} [ctx.totalHits=1] сколько попаданий нанесла атака (после RoF/«Штурмового» — `burstHits`)
 * @param {() => number} [ctx.rng] инъекция случайности: выбор товарища и стороны руки/ноги в новой серии
 * @returns {{success: boolean, isDouble: boolean, comradeHits: 0|1, comradeIndex: number|null,
 *   characterHits: number, targetZones: string[]|null}}
 *   `characterHits` — попадания по изначальной цели (персонажу); `targetZones` — новая серия зон по
 *   цели (D-033), только при перенаправлении и characterHits > 0
 * @throws {RangeError} ошибки данных: roll/target, `comrades` не массив или элемент без любого из трёх
 *   полей, `totalHits` не целое ≥ 1, rng не функция (при выборе) или вне [0, 1)
 */
export function resolveDouble(ctx = {}) {
  ctx = optionalObject(ctx, "resolveDouble"); // Q-263 (C-069): null/массив — RangeError
  const { roll, target, rng } = ctx;
  const totalHits = ctx.totalHits === undefined ? 1 : ctx.totalHits; // Q-269 R5/C-078: null ≠ умолчание (D-146)
  if (!Number.isInteger(totalHits) || totalHits < 1) throw new RangeError(`totalHits должен быть целым ≥ 1: ${totalHits}`);
  const comrades = ctx.comrades === undefined ? [] : ctx.comrades; // Q-263 (C-069): null — RangeError
  if (!Array.isArray(comrades)) throw new RangeError(`comrades должен быть массивом: ${comrades}`);
  comrades.forEach((c, i) => comradeBools(c, i));
  const test = resolveRolledTest(roll, target);
  const dbl = isDouble(roll);
  const out = {
    success: test.success,
    isDouble: dbl,
    comradeHits: 0,
    comradeIndex: null,
    characterHits: test.success ? totalHits : 0,
    targetZones: null,
  };
  if (!test.success || !dbl) return out; // дубль работает только при успешной атаке [Ц1][Ц2]

  // фильтрация: inContact → reachable (недосягаемые исключены до выбора, D-039)
  const pool = [];
  comrades.forEach((c, i) => {
    if (c.inContact && c.reachable) pool.push(i);
  });
  if (pool.length === 0) return out; // досягаемых нет — попадание в персонажа (D-039); rng не вызывается
  const v = drawRng(rng, "выбор товарища"); // равновероятно среди досягаемых, включая защищённых [Ц8]
  const picked = pool[Math.floor(v * pool.length)];
  if (comrades[picked].protected) return out; // «Прячься за меня!»: попадание уходит в персонажа [Ц9], D-036
  // «Прикинься мёртвым» (ORDERS п. 1.9, D-132, B-052): притворяющийся получает попадание только при «11»,
  // при любом другом дубле — в персонажа; protected сильнее — персонаж при любом дубле (кейс 27)
  if (comrades[picked].playingDead === true && roll !== 11) return out;

  out.comradeHits = 1;
  out.comradeIndex = picked;
  out.characterHits = totalHits - 1; // товарищу — первое попадание (D-015), остальные — изначальной цели [Ц2]
  if (out.characterHits > 0) {
    const first = zoneForNumber(reverseRoll(roll)); // новая серия (D-033): первое — по перевёрнутому броску атаки
    out.targetZones = burstZones({ hits: out.characterHits, first, rng }); // далее — колонки 2, 3, … Таблицы 8-2
  }
  return out;
}

/**
 * Состояние товарища после попадания (общий случай): `healthy → wounded`, `wounded → dead` [Ц6];
 * особо мощное попадание по решению Мастера (`gmInstantKill`) убивает сразу, неважно здоров он или
 * ранен [Ц7]. Товарищ-огрин имеет четыре состояния [Ц10] — переходы для него считает его карточка;
 * эта функция выдаёт только «попадание по товарищу X» в общем правиле.
 * @rule OW-COMBAT-DOUBLES-COMRADE
 * @see Only War — Книга правил/08 Бой/20 Атаки по товарищам.md — с. 261–262: «здоров», «ранен», «мёртв»
 * @param {'healthy'|'wounded'|'dead'} state текущее состояние товарища
 * @param {{gmInstantKill?: boolean}} [opts]
 * @returns {'healthy'|'wounded'|'dead'} новое состояние
 * @throws {RangeError} состояние вне трёх известных, gmInstantKill не boolean
 */
export function applyComradeHit(state, o = {}) {
  const { gmInstantKill = false } = optionalObject(o, "applyComradeHit.opts"); // Q-263 (C-069): null/массив — RangeError
  if (!COMRADE_STATES.has(state)) throw new RangeError(`состояние товарища: ${state} (healthy | wounded | dead)`);
  if (typeof gmInstantKill !== "boolean") throw new RangeError(`gmInstantKill должен быть boolean: ${gmInstantKill}`);
  if (gmInstantKill === true) return "dead"; // [Ц7]
  return state === "healthy" ? "wounded" : "dead"; // [Ц6]; «мёртв» остаётся мёртвым
}

/**
 * Товарищи, задетые площадной атакой («Взрыв», «Распыляющее»): задеваются все угодившие в область,
 * независимо от дубля [Ц4] — кроме товарища под приказом «Прячься за меня!» ([Ц9]): никакие атаки по
 * нему не попадают, а его попадание перенаправляется в персонажа. Расчёт площади и учёт
 * перенаправления в уже накрывшей персонажа атаке — карточки приказа и площадных атак; эта функция
 * выдаёт только распределение по товарищам.
 * @rule OW-COMBAT-DOUBLES-COMRADE
 * @see Only War — Книга правил/08 Бой/20 Атаки по товарищам.md — с. 261–262: «автоматически попадают во всех»
 * @see Only War — Дополнения/Щит Человечества/03 Пламя битвы/06 Приказы огринов.md — с. 91–92: защищённый не задет
 * @param {{comrades: Array<{inContact: boolean, reachable: boolean, protected: boolean}>}} opts
 *   `comrades` — товарищи, накрытые областью атаки (накрытие считает вызывающий код)
 * @returns {{hitIndexes: number[], protectedIndexes: number[], redirectedHits: number}} индексы в
 *   исходном массиве: задетые, защищённые и число попаданий, уходящих в персонажа
 * @throws {RangeError} `comrades` не массив или элемент без любого из трёх полей
 */
export function blastComrades(opts = {}) {
  opts = optionalObject(opts, "blastComrades"); // Q-263 (C-069): null/массив — RangeError
  const { comrades } = opts;
  if (!Array.isArray(comrades)) throw new RangeError(`comrades должен быть массивом: ${comrades}`);
  const hitIndexes = [];
  const protectedIndexes = [];
  comrades.forEach((c, i) => {
    comradeBools(c, i);
    if (c.protected) protectedIndexes.push(i);
    else hitIndexes.push(i);
  });
  return { hitIndexes, protectedIndexes, redirectedHits: protectedIndexes.length }; // [Ц4], [Ц9]
}
