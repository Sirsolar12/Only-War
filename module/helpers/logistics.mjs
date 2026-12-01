import { ONLY_WAR } from "../config.mjs";
import { RULEBOOK_TABLES } from "../data/tables/rulebook-tables.mjs";
import { evaluateD100 } from "./rules.mjs";

/**
 * Chapter VI «Логистика» (Core Rulebook p. 157-163).
 *
 * Two different tests use the squad's Logistics Rating (Table 6-1):
 * - «Тест снабжения» for an item the squad seeks on its own initiative. Table 6-2 gives
 *   four stacking modifiers: availability by the number of regiments in the warzone, the time the
 *   regiment has spent at the front, how long the warzone has been active and the situation at the
 *   front, plus +20 when the item is standard kit of a regiment in the same warzone. The regiment's
 *   favoured weapons give +10 («Излюбленное оружие», ch. II) and craftsmanship modifies the test by
 *   Table 6-6.
 * - «Запрашиваемое снаряжение» at the start of a mission: an Ordinary (+10) test modified only by
 *   Table 6-3 (situation at the front, mission importance); availability does not apply. Table 6-4
 *   reads the degrees of success or failure, Table 6-5 supplies random gear.
 */

/** Table 6-2 column for the number of regiments in the warzone. */
export const FORCE_SIZE_KEYS = Object.freeze(["company", "regiment", "several"]);

/**
 * Modifier from Table 6-2 for `availability` with `forceSize` regiments in the warzone.
 * @returns {{automatic:boolean, gmDecides:boolean, modifier:number}}
 */
export function availabilityModifier(availability = "common", forceSize = "regiment") {
  const row = ONLY_WAR.AVAILABILITIES[availability]?.logistics ?? ONLY_WAR.AVAILABILITIES.common.logistics;
  const column = FORCE_SIZE_KEYS.includes(forceSize) ? forceSize : "regiment";
  const value = row[column];
  if (value === "auto") return { automatic: true, gmDecides: false, modifier: 0 };
  if (value === "gm") return { automatic: false, gmDecides: true, modifier: 0 };
  return { automatic: false, gmDecides: false, modifier: Number(value) || 0 };
}

const clampTarget = raw => Math.max(1, Math.min(100, raw));

/**
 * Target for a «Тест снабжения» (Table 6-2, 6-6, favoured weapons).
 * @param {object} p
 * @param {number} p.rating            Logistics Rating of the squad (Table 6-1).
 * @param {string} p.availability      Key of `ONLY_WAR.AVAILABILITIES`.
 * @param {string} [p.craftsmanship]   Key of `ONLY_WAR.CRAFTSMANSHIP` (Table 6-6).
 * @param {string} [p.forceSize]       company | regiment | several.
 * @param {string} [p.regimentTime]    Key of `ONLY_WAR.FRONT_TIME` — time the regiment has been at this front.
 * @param {string} [p.warzoneAge]      Key of `ONLY_WAR.FRONT_TIME` — how long the warzone has been active.
 * @param {string} [p.frontSituation]  Key of `ONLY_WAR.FRONT_SITUATIONS`.
 * @param {boolean} [p.inNearbyKit]    Item is standard kit of a regiment in this warzone (+20).
 * @param {boolean} [p.isFavoured]     Regiment favoured weapon or its ammunition (+10).
 * @param {number} [p.situationalMod]  Other GM modifiers (e.g. the quartermaster's attitude).
 */
export function computeAcquisitionTest({
  rating = 10,
  availability = "common",
  craftsmanship = "common",
  forceSize = "regiment",
  regimentTime = "months3to6",
  warzoneAge = "months3to6",
  frontSituation = "stalemate",
  inNearbyKit = false,
  isFavoured = false,
  situationalMod = 0
} = {}) {
  const avail = availabilityModifier(availability, forceSize);
  const parts = [
    { key: "availability", value: avail.modifier },
    { key: "craftsmanship", value: ONLY_WAR.CRAFTSMANSHIP[craftsmanship]?.logisticsModifier ?? 0 },
    { key: "regimentTime", value: ONLY_WAR.FRONT_TIME[regimentTime]?.modifier ?? 0 },
    { key: "warzoneAge", value: ONLY_WAR.FRONT_TIME[warzoneAge]?.modifier ?? 0 },
    { key: "frontSituation", value: ONLY_WAR.FRONT_SITUATIONS[frontSituation]?.modifier ?? 0 },
    { key: "inNearbyKit", value: inNearbyKit ? 20 : 0 },
    { key: "favoured", value: isFavoured ? 10 : 0 },
    { key: "situational", value: Number(situationalMod) || 0 }
  ];
  const totalModifier = parts.reduce((sum, p) => sum + p.value, 0);
  const rawTarget = Number(rating) + totalModifier;
  return {
    rating: Number(rating),
    automatic: avail.automatic,
    gmDecides: avail.gmDecides,
    parts,
    totalModifier,
    rawTarget,
    effectiveTarget: clampTarget(rawTarget)
  };
}

/**
 * Magazines that come with a successful «Тест снабжения» (Core p. 158): a weapon that uses ammunition
 * comes with 1 magazine +1 per DoS after the first; ammunition sought on its own gives 2 magazines
 * +1 per DoS after the first.
 */
export function acquiredMagazines({ dos = 1, isAmmunition = false, usesAmmunition = true } = {}) {
  const extra = Math.max(0, Math.trunc(dos) - 1);
  if (isAmmunition) return 2 + extra;
  return usesAmmunition ? 1 + extra : 0;
}

/**
 * Resolve a «Тест снабжения» from a d100 roll. Items whose availability is «Автоматически» for this
 * force size need no roll; «По решению Мастера» cannot be rolled.
 */
export function resolveAcquisition(params = {}, d100 = 50) {
  const test = computeAcquisitionTest(params);
  if (test.automatic) {
    return { ...test, success: true, dos: 1, dof: 0, rolled: false };
  }
  const outcome = evaluateD100(d100, test.effectiveTarget);
  return { ...test, ...outcome, rolled: true };
}

/** «Запрашиваемое снаряжение»: the test starts Ordinary (+10) and uses Table 6-3 only. */
export function computeRequisitionTest({
  rating = 10,
  frontSituation = "stalemate",
  missionImportance = "low",
  situationalMod = 0
} = {}) {
  const parts = [
    { key: "base", value: 10 },
    { key: "frontSituation", value: ONLY_WAR.FRONT_SITUATIONS[frontSituation]?.modifier ?? 0 },
    { key: "missionImportance", value: ONLY_WAR.MISSION_IMPORTANCE[missionImportance]?.modifier ?? 0 },
    { key: "situational", value: Number(situationalMod) || 0 }
  ];
  const totalModifier = parts.reduce((sum, p) => sum + p.value, 0);
  const rawTarget = Number(rating) + totalModifier;
  return { rating: Number(rating), parts, totalModifier, rawTarget, effectiveTarget: clampTarget(rawTarget) };
}

/** Table 6-4 «Результаты запросов снаряжения», verbatim. */
export const REQUISITION_RESULT_TEXT = Object.freeze({
  dof4: "Никакое запрошенное снаряжение не выдается. Кроме того, интенданты требуют всех персонажей сдать на склад по одному предмету из стандартного полкового набора.",
  dof3: "Никакое запрошенное снаряжение не выдается. Вместо этого, сделайте три броска по таблице 6-5 «Случайное снаряжение» со штрафом -20, чтобы определить, какое снаряжение вы получили вместо запрошенного.",
  dof2: "Два наиболее важных предмета (по выбору Мастера) из запрошенных не выдаются. Вместо этого, сделайте два броска по таблице 6-5 «Случайное снаряжение» со штрафом -10, чтобы определить, какие предметы вы получили взамен двух не выданных.",
  dof1: "Один предмет (по выбору Мастера) из запрошенных не выдается. Вместо этого, сделайте бросок по таблице 6-5 «Случайное снаряжение», чтобы определить, какие предмет вы получили взамен не выданного.",
  dos1: "Всё запрошенное снаряжение выдается",
  dos2: "В дополнение ко всему запрошенному снаряжению, персонажи получают второй экземпляр одного из запрошенных предметов (предмет выбирается Мастером).",
  dos3: "В дополнение ко всему запрошенному снаряжению, персонажи получают два дополнительных предмета. Сделайте два броска по таблице 6-5 «Случайное снаряжение» с бонусом +10, чтобы определить, какое снаряжение вы получили сверх запрошенного.",
  dos4: "В дополнение ко всему запрошенному снаряжению, персонажи получают два дополнительных предмета. Сделайте два броска по таблице 6-5 «Случайное снаряжение» с бонусом +20, чтобы определить, какое снаряжение вы получили сверх запрошенного."
});

/**
 * Table 6-4 «Результаты запросов снаряжения».
 * @returns {{row:string, issued:"none"|"all", withheld:number, randomRolls:number, randomModifier:number,
 *            extraCopy:boolean, surrenderKitItem:boolean}}
 */
export function requisitionResult({ success, dos = 0, dof = 0 }) {
  const base = { issued: "all", withheld: 0, randomRolls: 0, randomModifier: 0, extraCopy: false, surrenderKitItem: false };
  if (success) {
    if (dos >= 4) return { ...base, row: "dos4", randomRolls: 2, randomModifier: 20 };
    if (dos === 3) return { ...base, row: "dos3", randomRolls: 2, randomModifier: 10 };
    if (dos === 2) return { ...base, row: "dos2", extraCopy: true };
    return { ...base, row: "dos1" };
  }
  if (dof >= 4) return { ...base, row: "dof4", issued: "none", surrenderKitItem: true };
  if (dof === 3) return { ...base, row: "dof3", issued: "none", randomRolls: 3, randomModifier: -20 };
  if (dof === 2) return { ...base, row: "dof2", withheld: 2, randomRolls: 2, randomModifier: -10 };
  return { ...base, row: "dof1", withheld: 1, randomRolls: 1, randomModifier: 0 };
}

/** Table 6-5 «Случайное снаряжение»: verbatim row for a modified d100 total. */
export function lookupRandomGear(total) {
  const rows = RULEBOOK_TABLES["random-gear"].rows;
  const n = Math.trunc(Number(total));
  return rows.find(r => n >= r.min && n <= r.max) ?? (n < rows[0].min ? rows[0] : rows.at(-1));
}

/**
 * Resolve a whole requisition: the test, its Table 6-4 row and every Table 6-5 roll.
 * @param {object} params   See `computeRequisitionTest`.
 * @param {number} d100     The requisition test roll.
 * @param {number[]} randomRolls  Raw d100 results for Table 6-5 (as many as needed).
 */
export function resolveRequisition(params = {}, d100 = 50, randomRolls = []) {
  const test = computeRequisitionTest(params);
  const outcome = evaluateD100(d100, test.effectiveTarget);
  const result = requisitionResult(outcome);
  const randomGear = [];
  for (let i = 0; i < result.randomRolls; i += 1) {
    const raw = Number(randomRolls[i] ?? 50);
    const total = raw + result.randomModifier;
    randomGear.push({ raw, total, row: lookupRandomGear(total) });
  }
  return { ...test, ...outcome, result, randomGear };
}

/**
 * Extra XP for «Влияние на Муниторум» (Core ch. V): 5 × the current Logistics Rating on top of the
 * normal talent cost. Buying it raises the squad's rating by 5 permanently.
 */
export function munitorumInfluenceSurcharge(currentRating = 10) {
  return 5 * Math.max(0, Math.trunc(Number(currentRating) || 0));
}
