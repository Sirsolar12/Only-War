/**
 * Static game configuration for Only War. Imported by the data models (to build their schemas) and
 * exposed at runtime as `CONFIG.ONLY_WAR` (see the init hook in only-war.mjs) so that other packages
 * can read or extend it.
 *
 * Label values are localization keys, never display text. Localize them at render time.
 * Rule references: Only War Core Rulebook (рус. перевод) — характеристики (гл. III), умения (табл. 3-17),
 * склонности (гл. III «Склонности»), сложность тестов (табл. 1-3), передвижение (табл. 1-4).
 */
export const SYSTEM_ID = "only-war";

/**
 * The nine characteristics («Характеристики», стр. «Шаг 1: Генерация характеристик»).
 * Each value is 1–100; the bonus is floor(value / 10) and is derived in the data model.
 * `aptitude` is the characteristic's own aptitude; `pairedAptitude` is the second aptitude from table 3-15.
 */
export const CHARACTERISTICS = {
  ws: {
    label: "ONLY_WAR.Characteristic.ws.label",
    abbr: "ONLY_WAR.Characteristic.ws.abbr",
    aptitude: "ws",
    pairedAptitude: "attack"
  },
  bs: {
    label: "ONLY_WAR.Characteristic.bs.label",
    abbr: "ONLY_WAR.Characteristic.bs.abbr",
    aptitude: "bs",
    pairedAptitude: "finesse"
  },
  s: {
    label: "ONLY_WAR.Characteristic.s.label",
    abbr: "ONLY_WAR.Characteristic.s.abbr",
    aptitude: "s",
    pairedAptitude: "attack"
  },
  t: {
    label: "ONLY_WAR.Characteristic.t.label",
    abbr: "ONLY_WAR.Characteristic.t.abbr",
    aptitude: "t",
    pairedAptitude: "defense"
  },
  ag: {
    label: "ONLY_WAR.Characteristic.ag.label",
    abbr: "ONLY_WAR.Characteristic.ag.abbr",
    aptitude: "ag",
    pairedAptitude: "finesse"
  },
  int: {
    label: "ONLY_WAR.Characteristic.int.label",
    abbr: "ONLY_WAR.Characteristic.int.abbr",
    aptitude: "int",
    pairedAptitude: "knowledge"
  },
  per: {
    label: "ONLY_WAR.Characteristic.per.label",
    abbr: "ONLY_WAR.Characteristic.per.abbr",
    aptitude: "per",
    pairedAptitude: "fieldcraft"
  },
  wp: {
    label: "ONLY_WAR.Characteristic.wp.label",
    abbr: "ONLY_WAR.Characteristic.wp.abbr",
    aptitude: "wp",
    pairedAptitude: "psyker"
  },
  fel: {
    label: "ONLY_WAR.Characteristic.fel.label",
    abbr: "ONLY_WAR.Characteristic.fel.abbr",
    aptitude: "fel",
    pairedAptitude: "communication"
  }
};

/**
 * All 19 aptitudes («Склонности», гал. III). `universal` is possessed by every character implicitly
 * and is therefore not stored on the Actor; the rest are the boolean fields of `system.aptitudes`.
 */
export const APTITUDES = {
  universal: { label: "ONLY_WAR.Aptitude.universal.label" },
  ws: { label: "ONLY_WAR.Aptitude.ws.label" },
  bs: { label: "ONLY_WAR.Aptitude.bs.label" },
  s: { label: "ONLY_WAR.Aptitude.s.label" },
  t: { label: "ONLY_WAR.Aptitude.t.label" },
  ag: { label: "ONLY_WAR.Aptitude.ag.label" },
  int: { label: "ONLY_WAR.Aptitude.int.label" },
  per: { label: "ONLY_WAR.Aptitude.per.label" },
  wp: { label: "ONLY_WAR.Aptitude.wp.label" },
  fel: { label: "ONLY_WAR.Aptitude.fel.label" },
  defense: { label: "ONLY_WAR.Aptitude.defense.label" },
  knowledge: { label: "ONLY_WAR.Aptitude.knowledge.label" },
  finesse: { label: "ONLY_WAR.Aptitude.finesse.label" },
  leadership: { label: "ONLY_WAR.Aptitude.leadership.label" },
  attack: { label: "ONLY_WAR.Aptitude.attack.label" },
  communication: { label: "ONLY_WAR.Aptitude.communication.label" },
  fieldcraft: { label: "ONLY_WAR.Aptitude.fieldcraft.label" },
  psyker: { label: "ONLY_WAR.Aptitude.psyker.label" },
  technical: { label: "ONLY_WAR.Aptitude.technical.label" }
};

/** Aptitude keys that live on `system.aptitudes` (everything except the implicit `universal`). */
export const STORED_APTITUDES = Object.keys(APTITUDES).filter(key => key !== "universal");

/**
 * The 28 skills (табл. 3-17). The characteristic's own aptitude is implied by `characteristic`
 * and is not repeated here. `specialized: true` — the skill may only be used with rank ≥ 1.
 */
export const SKILLS = {
  acrobatics: { label: "ONLY_WAR.Skill.acrobatics.label", characteristic: "ag", aptitude: "universal" },
  athletics: { label: "ONLY_WAR.Skill.athletics.label", characteristic: "s", aptitude: "s" },
  awareness: { label: "ONLY_WAR.Skill.awareness.label", characteristic: "per", aptitude: "fieldcraft" },
  security: { label: "ONLY_WAR.Skill.security.label", characteristic: "int", aptitude: "technical", specialized: true },
  survival: { label: "ONLY_WAR.Skill.survival.label", characteristic: "per", aptitude: "fieldcraft" },
  interrogation: { label: "ONLY_WAR.Skill.interrogation.label", characteristic: "wp", aptitude: "communication" },
  forbiddenLore: { label: "ONLY_WAR.Skill.forbiddenLore.label", characteristic: "int", aptitude: "knowledge", specialized: true },
  intimidation: { label: "ONLY_WAR.Skill.intimidation.label", characteristic: "s", aptitude: "communication" },
  command: { label: "ONLY_WAR.Skill.command.label", characteristic: "fel", aptitude: "leadership" },
  dexterity: { label: "ONLY_WAR.Skill.dexterity.label", characteristic: "ag", aptitude: "knowledge" },
  logic: { label: "ONLY_WAR.Skill.logic.label", characteristic: "int", aptitude: "knowledge" },
  medicae: { label: "ONLY_WAR.Skill.medicae.label", characteristic: "int", aptitude: "fieldcraft" },
  navigation: { label: "ONLY_WAR.Skill.navigation.label", characteristic: "int", aptitude: "fieldcraft", specialized: true },
  charm: { label: "ONLY_WAR.Skill.charm.label", characteristic: "fel", aptitude: "communication" },
  deceive: { label: "ONLY_WAR.Skill.deceive.label", characteristic: "fel", aptitude: "communication" },
  commonLore: { label: "ONLY_WAR.Skill.commonLore.label", characteristic: "int", aptitude: "knowledge", specialized: true },
  parry: { label: "ONLY_WAR.Skill.parry.label", characteristic: "ws", aptitude: "defense" },
  scrutiny: { label: "ONLY_WAR.Skill.scrutiny.label", characteristic: "per", aptitude: "universal" },
  psyniscience: { label: "ONLY_WAR.Skill.psyniscience.label", characteristic: "per", aptitude: "psyker" },
  trade: { label: "ONLY_WAR.Skill.trade.label", characteristic: "int", aptitude: "universal", specialized: true },
  inquiry: { label: "ONLY_WAR.Skill.inquiry.label", characteristic: "fel", aptitude: "communication" },
  stealth: { label: "ONLY_WAR.Skill.stealth.label", characteristic: "ag", aptitude: "fieldcraft" },
  techUse: { label: "ONLY_WAR.Skill.techUse.label", characteristic: "int", aptitude: "technical" },
  barter: { label: "ONLY_WAR.Skill.barter.label", characteristic: "int", aptitude: "knowledge" },
  dodge: { label: "ONLY_WAR.Skill.dodge.label", characteristic: "ag", aptitude: "defense" },
  drive: { label: "ONLY_WAR.Skill.drive.label", characteristic: "ag", aptitude: "fieldcraft", specialized: true },
  scholasticLore: { label: "ONLY_WAR.Skill.scholasticLore.label", characteristic: "int", aptitude: "knowledge", specialized: true },
  language: { label: "ONLY_WAR.Skill.language.label", characteristic: "int", aptitude: "universal", specialized: true }
};

/**
 * Skill ranks (табл. 4-1). Rank 0 = untrained: −20 to tests, and specialized skills may not be used at all.
 * Only the maximum bonus applies.
 */
export const SKILL_RANKS = [
  { rank: 0, label: "ONLY_WAR.SkillRank.0", bonus: -20 },
  { rank: 1, label: "ONLY_WAR.SkillRank.1", bonus: 0 },
  { rank: 2, label: "ONLY_WAR.SkillRank.2", bonus: 10 },
  { rank: 3, label: "ONLY_WAR.SkillRank.3", bonus: 20 },
  { rank: 4, label: "ONLY_WAR.SkillRank.4", bonus: 30 }
];

/** Test difficulty modifiers (табл. 1-3). The total modifier of a test is clamped to ±60. */
export const DIFFICULTIES = {
  trivial: { label: "ONLY_WAR.Difficulty.trivial", modifier: 60 },
  elementary: { label: "ONLY_WAR.Difficulty.elementary", modifier: 50 },
  simple: { label: "ONLY_WAR.Difficulty.simple", modifier: 40 },
  easy: { label: "ONLY_WAR.Difficulty.easy", modifier: 30 },
  routine: { label: "ONLY_WAR.Difficulty.routine", modifier: 20 },
  ordinary: { label: "ONLY_WAR.Difficulty.ordinary", modifier: 10 },
  challenging: { label: "ONLY_WAR.Difficulty.challenging", modifier: 0 },
  difficult: { label: "ONLY_WAR.Difficulty.difficult", modifier: -10 },
  hard: { label: "ONLY_WAR.Difficulty.hard", modifier: -20 },
  veryHard: { label: "ONLY_WAR.Difficulty.veryHard", modifier: -30 },
  arduous: { label: "ONLY_WAR.Difficulty.arduous", modifier: -40 },
  punishing: { label: "ONLY_WAR.Difficulty.punishing", modifier: -50 },
  hellish: { label: "ONLY_WAR.Difficulty.hellish", modifier: -60 }
};

/** Weapon classes for `weapon` items. */
export const WEAPON_CLASSES = {
  melee: "ONLY_WAR.WeaponClass.melee",
  ranged: "ONLY_WAR.WeaponClass.ranged"
};

/** Hit zones for `armor` items (табл. «Зоны попадания»). */
export const ARMOR_ZONES = {
  head: "ONLY_WAR.ArmorZone.head",
  torso: "ONLY_WAR.ArmorZone.torso",
  arms: "ONLY_WAR.ArmorZone.arms",
  legs: "ONLY_WAR.ArmorZone.legs"
};

/** Item types grouped for the inventory tab of the actor sheet, in display order. */
export const ITEM_GROUP_ORDER = ["skill", "talent", "trait", "weapon", "armor", "gear"];

export const SYSTEM = {
  id: SYSTEM_ID,
  characteristics: CHARACTERISTICS,
  aptitudes: APTITUDES,
  storedAptitudes: STORED_APTITUDES,
  skills: SKILLS,
  skillRanks: SKILL_RANKS,
  difficulties: DIFFICULTIES,
  weaponClasses: WEAPON_CLASSES,
  armorZones: ARMOR_ZONES,
  itemGroupOrder: ITEM_GROUP_ORDER
};
