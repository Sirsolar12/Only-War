/**
 * Умения: характеристика, склонности, специализированность; модификатор ранга.
 */
import table41 from "./tables/table-4-1.mjs";
import { SKILL_RANK_IN_CAP, testTarget } from "../dice/modifiers.mjs";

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

/**
 * Модификатор ранга умения: 0 → −20, 1 → +0, 2 → +10, 3 → +20, 4 → +30.
 * @rule OW-SKILL-RANKS
 * @param {number} rank 0–4
 */
export function skillRankModifier(rank) {
  return RANK_MODIFIERS[Math.max(0, Math.min(4, rank))];
}

/**
 * Можно ли тестировать умение: специализированное без ранга ≥ 1 — нельзя.
 * @rule OW-SKILL-RANKS
 * @param {{specialist: boolean}} skillData
 * @param {number} rank ранг по нужной специализации
 */
export function canTestSkill(skillData, rank) {
  return !(skillData.specialist && rank < 1);
}

/**
 * Цель теста умения: характеристика умения + ранг + прочие модификаторы, предел ±60.
 * Входит ли ранг в предел — `SKILL_RANK_IN_CAP` (D-017, временно).
 * @rule OW-SKILL-RANKS
 * @param {number} characteristicValue значение характеристики умения
 * @param {number} rank
 * @param {number[]} [modifiers=[]]
 */
export function skillTestTarget(characteristicValue, rank, modifiers = []) {
  const rankMod = skillRankModifier(rank);
  return SKILL_RANK_IN_CAP
    ? testTarget(characteristicValue, [rankMod, ...modifiers])
    : testTarget(characteristicValue, modifiers, [rankMod]);
}
