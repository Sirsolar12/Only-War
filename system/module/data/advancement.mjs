/**
 * Стоимость опыта: улучшения характеристик (Таблица 3-14), ранги умений (3-16), таланты (3-18).
 * Числа читаются из таблиц, сгенерированных из хранилища.
 */
import table314 from "./tables/table-3-14.mjs";
import table315 from "./tables/table-3-15.mjs";
import table316 from "./tables/table-3-16.mjs";
import table318 from "./tables/table-3-18.mjs";
import { APTITUDE_BY_NAME, APTITUDE_COUNT_BY_WORD, CHARACTERISTIC_BY_NAME, parseNumber } from "./names.mjs";

/** Таблица стоимости → { n: [цена уровня 1, 2, …] }. */
const costMatrix = table => Object.freeze(Object.fromEntries(table.rows.map(([word, ...cells]) =>
  [APTITUDE_COUNT_BY_WORD[word], Object.freeze(cells.map(parseNumber))])));

const CHAR_COSTS = costMatrix(table314);
const SKILL_COSTS = costMatrix(table316);
const TALENT_COSTS = costMatrix(table318);

/**
 * Пары склонностей характеристик (Таблица 3-15).
 * @rule OW-CHAR-ADVANCE
 * @type {Readonly<Record<string, string[]>>}
 */
export const CHARACTERISTIC_APTITUDES = Object.freeze(Object.fromEntries(table315.rows.map(([name, a1, a2]) =>
  [CHARACTERISTIC_BY_NAME[name], Object.freeze([APTITUDE_BY_NAME[a1], APTITUDE_BY_NAME[a2]])])));

/**
 * Сколько из склонностей покупки (пары характеристики, умения или таланта) есть у персонажа: 0, 1 или 2.
 * @rule OW-CHAR-ADVANCE
 * @param {string[]} required склонности покупки
 * @param {string[]} owned    склонности персонажа
 */
export function countMatchingAptitudes(required, owned) {
  const set = new Set(owned);
  return required.filter(a => set.has(a)).length;
}

/**
 * Цена следующего улучшения характеристики (Таблица 3-14). Покупка только по порядку.
 * @rule OW-CHAR-ADVANCE
 * @param {number} n               совпавших склонностей (0–2)
 * @param {number} currentAdvance  уже куплено уровней (0–4)
 * @returns {number|null} цена в ОО; `null`, если все четыре уровня куплены
 */
export function characteristicAdvanceCost(n, currentAdvance) {
  return CHAR_COSTS[n]?.[currentAdvance] ?? null;
}

/**
 * Итоговая характеристика: база + 5 за каждый купленный уровень + прочие модификаторы.
 * @rule OW-CHAR-ADVANCE
 * @param {number} base
 * @param {number} advance  куплено уровней (0–4)
 * @param {number} [other=0]
 */
export function characteristicTotal(base, advance, other = 0) {
  if (!Number.isInteger(advance) || advance < 0 || advance > 4) throw new RangeError(`advance должен быть целым 0…4: ${advance}`);
  return base + 5 * advance + other;
}

/**
 * Цена следующего ранга умения (Таблица 3-16). Покупка только по порядку: из `currentRank` в `currentRank + 1`.
 * @rule OW-SKILL-COST
 * @param {number} n            совпавших склонностей умения (0–2)
 * @param {number} currentRank  текущий ранг (0–4)
 * @returns {number|null} цена в ОО; `null`, если ранг 4 уже есть
 */
export function skillRankCost(n, currentRank) {
  return SKILL_COSTS[n]?.[currentRank] ?? null;
}

/**
 * Цена таланта (Таблица 3-18). Повторная покупка многократного таланта — та же полная цена.
 * Психосилы сюда не относятся: их цена — в описании силы.
 * @rule OW-TALENT-COST
 * @param {number} n     совпавших склонностей таланта (0–2)
 * @param {number} tier  уровень таланта (1–3)
 * @returns {number|null}
 */
export function talentCost(n, tier) {
  return TALENT_COSTS[n]?.[tier - 1] ?? null;
}
