/**
 * Умения: характеристика, склонности, специализированность; модификатор ранга.
 */
import table41 from "./tables/table-4-1.mjs";
import { SKILL_RANK_IN_CAP, testTarget } from "../dice/modifiers.mjs";
import { countMatchingAptitudes, skillRankCost } from "./advancement.mjs";
import { optionalObject, optionalArray, optionalBool, requireObject } from "./validate.mjs";

const skill = (characteristic, aptitudes, specialist = false) =>
  Object.freeze({ characteristic, aptitudes: Object.freeze(aptitudes), specialist });

/**
 * 28 умений базовой книги в порядке Таблицы 3-17 (тест сверяет склонности с таблицей).
 * Исключения из 3-17: «Обыденное знание» — Интеллект + Универсальная (D-018); «Язык» — опечатка «Обшая» = Универсальная.
 * Характеристика — из заголовков описаний умений; «Управление» — Ловкость (D-008).
 * @rule OW-SKILL-LIST
 */
export const SKILLS = Object.freeze({
  acrobatics: skill("ag", ["ag", "general"]),
  athletics: skill("s", ["s", "general"]),
  awareness: skill("per", ["per", "fieldcraft"]),
  security: skill("int", ["int", "tech"]),
  survival: skill("per", ["per", "fieldcraft"]),
  interrogation: skill("wp", ["wp", "social"]),
  forbiddenLore: skill("int", ["int", "knowledge"], true),
  intimidate: skill("s", ["s", "social"]),
  command: skill("fel", ["fel", "leadership"]),
  sleightOfHand: skill("ag", ["ag", "knowledge"]),
  logic: skill("int", ["int", "knowledge"]),
  medicae: skill("int", ["int", "fieldcraft"]),
  navigate: skill("int", ["int", "fieldcraft"], true),
  charm: skill("fel", ["fel", "social"]),
  deceive: skill("fel", ["fel", "social"]),
  commonLore: skill("int", ["int", "general"], true),
  parry: skill("ws", ["ws", "defence"]),
  scrutiny: skill("per", ["per", "general"]),
  psyniscience: skill("per", ["per", "psyker"]),
  trade: skill("int", ["int", "general"], true),
  inquiry: skill("fel", ["fel", "social"]),
  stealth: skill("ag", ["ag", "fieldcraft"]),
  techUse: skill("int", ["int", "tech"]),
  commerce: skill("int", ["int", "knowledge"]),
  dodge: skill("ag", ["ag", "defence"]),
  operate: skill("ag", ["ag", "fieldcraft"], true),
  scholasticLore: skill("int", ["int", "knowledge"], true),
  linguistics: skill("int", ["int", "general"], true)
});

/** Ранги 1–4 из Таблицы 4-1; штраф без обучения — число из строки ранга 1 («без штрафа -20»). */
const RANK_MODIFIERS = Object.freeze([
  -Math.abs(Number(table41.rows[0][1].match(/-\s?(\d+)/)[1])),
  0,
  ...table41.rows.slice(1).map(([, text]) => Number(text.match(/\+(\d+)/)[1]))
]);

/** Ранг — целое 0…4; иное — ошибка данных, а не игровое правило. */
function assertRank(rank) {
  if (!Number.isInteger(rank) || rank < 0 || rank > 4) throw new RangeError(`ранг умения должен быть целым 0…4: ${rank}`);
}

/**
 * Модификатор ранга умения: 0 → −20, 1 → +0, 2 → +10, 3 → +20, 4 → +30.
 * @rule OW-SKILL-RANKS
 * @param {number} rank целое 0–4
 * @throws {RangeError} ранг вне 0…4 или нецелый
 */
export function skillRankModifier(rank) {
  assertRank(rank);
  return RANK_MODIFIERS[rank];
}

/**
 * Можно ли тестировать умение: специализированное без ранга ≥ 1 — нельзя.
 * @rule OW-SKILL-RANKS
 * @param {{specialist: boolean}} skillData
 * @param {number} rank ранг по нужной специализации (целое 0–4)
 * @throws {RangeError} ранг вне 0…4 или нецелый
 */
export function canTestSkill(skillData, rank) {
  const d = requireObject(skillData, "skillData"); // Q-263 (C-069): null/массив — RangeError
  assertRank(rank);
  return !(optionalBool(d.specialist, "skillData.specialist") && rank < 1); // Q-263 (C-069): не boolean — RangeError
}

/**
 * Цель теста умения: характеристика умения + ранг + прочие модификаторы, предел ±60.
 * Входит ли ранг в предел — `SKILL_RANK_IN_CAP` (D-017, временно). `rankInCap` — только для тестов другой ветки D-017:
 * не передавать его из пользовательских данных или UI без нового решения пользователя.
 * @rule OW-SKILL-RANKS
 * @param {number} characteristicValue значение характеристики умения
 * @param {number} rank целое 0–4
 * @param {number[]} [modifiers=[]]
 * @param {{rankInCap?: boolean}} [opts]
 * @throws {RangeError} ранг вне 0…4 или нецелый
 */
export function skillTestTarget(characteristicValue, rank, modifiers = [], o = {}) {
  const rankInCap = optionalBool(o?.rankInCap, "skillTestTarget.opts.rankInCap", SKILL_RANK_IN_CAP); // Q-263 (C-069): opts — запись (optionalObject ниже), флаг — boolean
  optionalObject(o, "skillTestTarget.opts");
  const mods = optionalArray(modifiers, "modifiers"); // Q-263 (C-069): null/запись — RangeError
  const rankMod = skillRankModifier(rank);
  return rankInCap
    ? testTarget(characteristicValue, [rankMod, ...mods])
    : testTarget(characteristicValue, mods, [rankMod]);
}

/**
 * Ранг умения в хранилище персонажа (`.agents/DATA_MODEL.md` §4.3): обычное — `skills.<id>.rank`,
 * специализированное — `skills.<id>.specialities.<ключ>.rank`; не изученное — 0. Каждая специализация — отдельное умение.
 * @rule OW-SKILL-LIST
 * @param {object} skills    `system.skills` персонажа
 * @param {string} id        id умения
 * @param {string} [speciality] ключ специализации (обязателен для специализированного)
 * @throws {RangeError} специализированное умение без специализации; неизвестное умение; сохранённый ранг не целое 0…4
 */
export function getSkillRank(skills, id, speciality) {
  requireObject(skills, "skills"); // Q-263 (C-069): null/массив — RangeError
  if (!Object.hasOwn(SKILLS, id)) throw new RangeError(`неизвестное умение: ${id}`); // D-149: собственный ключ
  const def = SKILLS[id];
  if (def.specialist && !speciality) throw new RangeError(`умение ${id} специализированное: нужна специализация`);
  const rank = def.specialist ? skills?.[id]?.specialities?.[speciality]?.rank ?? 0 : skills?.[id]?.rank ?? 0;
  assertRank(rank);
  return rank;
}

/**
 * Покупка ранга умения: только следующий по порядку; цена — Таблица 3-16 по числу совпавших склонностей.
 * Специализация покупается отдельно и не затрагивает другие. Списание опыта — забота вызывающего (фаза развития персонажа).
 * @rule OW-SKILL-COST
 * @param {object}   skills    `system.skills` персонажа (не мутируется)
 * @param {string[]} aptitudes склонности персонажа
 * @param {{id: string, speciality?: string, toRank: number}} purchase
 * @returns {{ok: true, cost: number, skills: object} | {ok: false, reason: "specialityRequired"|"notNextRank"|"maxRank", skills: object}}
 *   при отказе `skills` — тот же исходный объект
 * @throws {RangeError} ошибка данных: неизвестное умение, сохранённый ранг не целое 0…4, целевой ранг не целое 0…5
 */
export function purchaseSkillRank(skills, aptitudes, o) {
  const { id, speciality, toRank } = optionalObject(o, "purchaseSkillRank.purchase"); // Q-263 (C-069): null/массив — RangeError
  requireObject(skills, "skills"); // Q-263 (C-069)
  if (!Object.hasOwn(SKILLS, id)) throw new RangeError(`неизвестное умение: ${id}`); // D-149: собственный ключ
  const def = SKILLS[id];
  if (def.specialist && !speciality) return { ok: false, reason: "specialityRequired", skills };
  // Целевой ранг — целое 0…5: запрос 5 при ранге 4 законен и получает отказ «maxRank», всё прочее — ошибка данных.
  if (!Number.isInteger(toRank) || toRank < 0 || toRank > 5) throw new RangeError(`целевой ранг должен быть целым: ${toRank}`);
  const current = getSkillRank(skills, id, speciality);
  if (current >= 4) return { ok: false, reason: "maxRank", skills };
  if (toRank !== current + 1) return { ok: false, reason: "notNextRank", skills };
  const cost = skillRankCost(countMatchingAptitudes(def.aptitudes, aptitudes), current);
  if (typeof cost !== "number") throw new RangeError(`нет цены ранга ${toRank} умения ${id}`);
  const next = structuredClone(skills); // Q-263 (C-069): skills обязателен (requireObject выше)
  const entry = (next[id] ??= { rank: 0 });
  if (def.specialist) {
    entry.specialities ??= {};
    (entry.specialities[speciality] ??= { label: speciality, rank: 0 }).rank = toRank;
  } else entry.rank = toRank;
  return { ok: true, cost, skills: next };
}
