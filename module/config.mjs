/**
 * Canonical constants, enums, and rule tables for Only War (Foundry VTT v14).
 * Covers Core Rulebook + Hammer of the Emperor + Shield of Humanity + Brothers in Arms.
 */
export const SYSTEM_ID = "only-war";

export const ONLY_WAR = {};

/** Source books */
ONLY_WAR.SOURCE_BOOKS = {
  core: "ONLY_WAR.SourceBook.core",
  hammer: "ONLY_WAR.SourceBook.hammer",
  shield: "ONLY_WAR.SourceBook.shield",
  brothers: "ONLY_WAR.SourceBook.brothers",
  custom: "ONLY_WAR.SourceBook.custom"
};

/** 9 Characteristics (Table 3-15) */
ONLY_WAR.CHARACTERISTICS = {
  ws: { label: "ONLY_WAR.Characteristic.ws.label", abbr: "ONLY_WAR.Characteristic.ws.abbr", bonusAbbr: "ONLY_WAR.Characteristic.ws.bonus", aptitude1: "ws", aptitude2: "offence" },
  bs: { label: "ONLY_WAR.Characteristic.bs.label", abbr: "ONLY_WAR.Characteristic.bs.abbr", bonusAbbr: "ONLY_WAR.Characteristic.bs.bonus", aptitude1: "bs", aptitude2: "finesse" },
  s:  { label: "ONLY_WAR.Characteristic.s.label",  abbr: "ONLY_WAR.Characteristic.s.abbr",  bonusAbbr: "ONLY_WAR.Characteristic.s.bonus",  aptitude1: "s",  aptitude2: "offence" },
  t:  { label: "ONLY_WAR.Characteristic.t.label",  abbr: "ONLY_WAR.Characteristic.t.abbr",  bonusAbbr: "ONLY_WAR.Characteristic.t.bonus",  aptitude1: "t",  aptitude2: "defence" },
  ag: { label: "ONLY_WAR.Characteristic.ag.label", abbr: "ONLY_WAR.Characteristic.ag.abbr", bonusAbbr: "ONLY_WAR.Characteristic.ag.bonus", aptitude1: "ag", aptitude2: "finesse" },
  int:{ label: "ONLY_WAR.Characteristic.int.label",abbr: "ONLY_WAR.Characteristic.int.abbr",bonusAbbr: "ONLY_WAR.Characteristic.int.bonus",aptitude1: "int",aptitude2: "knowledge" },
  per:{ label: "ONLY_WAR.Characteristic.per.label",abbr: "ONLY_WAR.Characteristic.per.abbr",bonusAbbr: "ONLY_WAR.Characteristic.per.bonus",aptitude1: "per",aptitude2: "fieldcraft" },
  wp: { label: "ONLY_WAR.Characteristic.wp.label", abbr: "ONLY_WAR.Characteristic.wp.abbr", bonusAbbr: "ONLY_WAR.Characteristic.wp.bonus", aptitude1: "wp", aptitude2: "psyker" },
  fel:{ label: "ONLY_WAR.Characteristic.fel.label",abbr: "ONLY_WAR.Characteristic.fel.abbr",bonusAbbr: "ONLY_WAR.Characteristic.fel.bonus",aptitude1: "fel",aptitude2: "social" }
};

ONLY_WAR.CHARACTERISTIC_KEYS = Object.freeze(Object.keys(ONLY_WAR.CHARACTERISTICS));

/** Characteristic Advance steps (0..4 => +0..+20) */
ONLY_WAR.CHARACTERISTIC_ADVANCE_LABELS = {
  0: "ONLY_WAR.Advance.none",
  1: "ONLY_WAR.Advance.simple",
  2: "ONLY_WAR.Advance.intermediate",
  3: "ONLY_WAR.Advance.trained",
  4: "ONLY_WAR.Advance.expert"
};

/** Table 3-14: Characteristic XP costs by matching aptitudes (2, 1, 0) for steps 1..4 */
ONLY_WAR.CHARACTERISTIC_XP_COSTS = {
  2: [100, 250, 500, 750],
  1: [250, 500, 750, 1000],
  0: [500, 750, 1000, 2500]
};

/** 19 Aptitudes (Tables 3-13, 3-15, 3-17) */
ONLY_WAR.APTITUDES = {
  general: "ONLY_WAR.Aptitude.general",
  ws: "ONLY_WAR.Aptitude.ws",
  bs: "ONLY_WAR.Aptitude.bs",
  s: "ONLY_WAR.Aptitude.s",
  t: "ONLY_WAR.Aptitude.t",
  ag: "ONLY_WAR.Aptitude.ag",
  int: "ONLY_WAR.Aptitude.int",
  per: "ONLY_WAR.Aptitude.per",
  wp: "ONLY_WAR.Aptitude.wp",
  fel: "ONLY_WAR.Aptitude.fel",
  offence: "ONLY_WAR.Aptitude.offence",
  finesse: "ONLY_WAR.Aptitude.finesse",
  defence: "ONLY_WAR.Aptitude.defence",
  psyker: "ONLY_WAR.Aptitude.psyker",
  tech: "ONLY_WAR.Aptitude.tech",
  knowledge: "ONLY_WAR.Aptitude.knowledge",
  leadership: "ONLY_WAR.Aptitude.leadership",
  fieldcraft: "ONLY_WAR.Aptitude.fieldcraft",
  social: "ONLY_WAR.Aptitude.social"
};

ONLY_WAR.APTITUDE_KEYS = Object.freeze(Object.keys(ONLY_WAR.APTITUDES));

/** Skill Ranks (Table 4-1: 0 Untrained -20, 1 Known +0, 2 Trained +10, 3 Experienced +20, 4 Veteran +30) */
ONLY_WAR.SKILL_RANKS = {
  0: { label: "ONLY_WAR.SkillRank.untrained", modifier: -20 },
  1: { label: "ONLY_WAR.SkillRank.known", modifier: 0 },
  2: { label: "ONLY_WAR.SkillRank.trained", modifier: 10 },
  3: { label: "ONLY_WAR.SkillRank.experienced", modifier: 20 },
  4: { label: "ONLY_WAR.SkillRank.veteran", modifier: 30 }
};

/** Table 3-16: Skill XP costs by matching aptitudes (2, 1, 0) for ranks 1..4 */
ONLY_WAR.SKILL_XP_COSTS = {
  2: [100, 200, 300, 400],
  1: [200, 400, 600, 800],
  0: [300, 600, 900, 1200]
};

/** Table 3-18: Talent XP costs by tier (1..3) and matching aptitudes (2, 1, 0) */
ONLY_WAR.TALENT_XP_COSTS = {
  1: { 2: 200, 1: 300, 0: 600 },
  2: { 2: 300, 1: 450, 0: 900 },
  3: { 2: 400, 1: 600, 0: 1200 }
};

/**
 * Supplements Table 3-4 «Стоимость приказов»: tier 1 = простой, tier 2 = ветеранский
 * (veteran orders need the «Товарищ-ветеран» talent). There is no third tier.
 */
ONLY_WAR.ORDER_XP_COSTS = {
  1: { 2: 300, 1: 450, 0: 900 },
  2: { 2: 400, 1: 600, 0: 1200 }
};

/** Skill Descriptors (Chapter IV) */
ONLY_WAR.SKILL_DESCRIPTORS = {
  combat: "ONLY_WAR.SkillDescriptor.combat",
  interaction: "ONLY_WAR.SkillDescriptor.interaction",
  investigation: "ONLY_WAR.SkillDescriptor.investigation",
  movement: "ONLY_WAR.SkillDescriptor.movement",
  crafting: "ONLY_WAR.SkillDescriptor.crafting",
  operator: "ONLY_WAR.SkillDescriptor.operator"
};

/** 28 Canonical Skills (Table 3-17 & Chapter IV) */
ONLY_WAR.SKILLS = {
  acrobatics:     { label: "ONLY_WAR.Skill.acrobatics",     characteristic: "ag",  aptitude1: "ag",  aptitude2: "general",    specialist: false },
  athletics:      { label: "ONLY_WAR.Skill.athletics",      characteristic: "s",   aptitude1: "s",   aptitude2: "general",    specialist: false },
  awareness:      { label: "ONLY_WAR.Skill.awareness",      characteristic: "per", aptitude1: "per", aptitude2: "fieldcraft", specialist: false },
  charm:          { label: "ONLY_WAR.Skill.charm",          characteristic: "fel", aptitude1: "fel", aptitude2: "social",     specialist: false },
  command:        { label: "ONLY_WAR.Skill.command",        characteristic: "fel", aptitude1: "fel", aptitude2: "leadership", specialist: false },
  commerce:       { label: "ONLY_WAR.Skill.commerce",       characteristic: "int", aptitude1: "int", aptitude2: "knowledge",  specialist: false },
  commonLore:     { label: "ONLY_WAR.Skill.commonLore",     characteristic: "int", aptitude1: "int", aptitude2: "general",    specialist: true  },
  deceive:        { label: "ONLY_WAR.Skill.deceive",        characteristic: "fel", aptitude1: "fel", aptitude2: "social",     specialist: false },
  dodge:          { label: "ONLY_WAR.Skill.dodge",          characteristic: "ag",  aptitude1: "ag",  aptitude2: "defence",    specialist: false },
  forbiddenLore:  { label: "ONLY_WAR.Skill.forbiddenLore",  characteristic: "int", aptitude1: "int", aptitude2: "knowledge",  specialist: true  },
  inquiry:        { label: "ONLY_WAR.Skill.inquiry",        characteristic: "fel", aptitude1: "fel", aptitude2: "social",     specialist: false },
  interrogation:  { label: "ONLY_WAR.Skill.interrogation",  characteristic: "wp",  aptitude1: "wp",  aptitude2: "social",     specialist: false },
  intimidate:     { label: "ONLY_WAR.Skill.intimidate",     characteristic: "s",   aptitude1: "s",   aptitude2: "social",     specialist: false },
  linguistics:    { label: "ONLY_WAR.Skill.linguistics",    characteristic: "int", aptitude1: "int", aptitude2: "general",    specialist: true  },
  logic:          { label: "ONLY_WAR.Skill.logic",          characteristic: "int", aptitude1: "int", aptitude2: "knowledge",  specialist: false },
  medicae:        { label: "ONLY_WAR.Skill.medicae",        characteristic: "int", aptitude1: "int", aptitude2: "fieldcraft", specialist: false },
  navigate:       { label: "ONLY_WAR.Skill.navigate",       characteristic: "int", aptitude1: "int", aptitude2: "fieldcraft", specialist: true  },
  operate:        { label: "ONLY_WAR.Skill.operate",        characteristic: "ag",  aptitude1: "ag",  aptitude2: "fieldcraft", specialist: true  },
  parry:          { label: "ONLY_WAR.Skill.parry",          characteristic: "ws",  aptitude1: "ws",  aptitude2: "defence",    specialist: false },
  psyniscience:   { label: "ONLY_WAR.Skill.psyniscience",   characteristic: "per", aptitude1: "per", aptitude2: "psyker",     specialist: false },
  scholasticLore: { label: "ONLY_WAR.Skill.scholasticLore", characteristic: "int", aptitude1: "int", aptitude2: "knowledge",  specialist: true  },
  scrutiny:       { label: "ONLY_WAR.Skill.scrutiny",       characteristic: "per", aptitude1: "per", aptitude2: "general",    specialist: false },
  security:       { label: "ONLY_WAR.Skill.security",       characteristic: "int", aptitude1: "int", aptitude2: "tech",       specialist: false },
  sleightOfHand:  { label: "ONLY_WAR.Skill.sleightOfHand",  characteristic: "ag",  aptitude1: "ag",  aptitude2: "knowledge",  specialist: false },
  stealth:        { label: "ONLY_WAR.Skill.stealth",        characteristic: "ag",  aptitude1: "ag",  aptitude2: "fieldcraft", specialist: false },
  survival:       { label: "ONLY_WAR.Skill.survival",       characteristic: "per", aptitude1: "per", aptitude2: "fieldcraft", specialist: false },
  techUse:        { label: "ONLY_WAR.Skill.techUse",        characteristic: "int", aptitude1: "int", aptitude2: "tech",       specialist: false },
  trade:          { label: "ONLY_WAR.Skill.trade",          characteristic: "int", aptitude1: "int", aptitude2: "general",    specialist: true  }
};

/** Test Difficulties (Table 1-3) */
ONLY_WAR.DIFFICULTIES = {
  trivial:     { label: "ONLY_WAR.Difficulty.trivial",     modifier: 60 },
  elementary:  { label: "ONLY_WAR.Difficulty.elementary",  modifier: 50 },
  simple:      { label: "ONLY_WAR.Difficulty.simple",      modifier: 40 },
  easy:        { label: "ONLY_WAR.Difficulty.easy",        modifier: 30 },
  routine:     { label: "ONLY_WAR.Difficulty.routine",     modifier: 20 },
  ordinary:    { label: "ONLY_WAR.Difficulty.ordinary",    modifier: 10 },
  challenging: { label: "ONLY_WAR.Difficulty.challenging", modifier: 0 },
  difficult:   { label: "ONLY_WAR.Difficulty.difficult",   modifier: -10 },
  hard:        { label: "ONLY_WAR.Difficulty.hard",        modifier: -20 },
  veryHard:    { label: "ONLY_WAR.Difficulty.veryHard",    modifier: -30 },
  arduous:     { label: "ONLY_WAR.Difficulty.arduous",     modifier: -40 },
  punishing:   { label: "ONLY_WAR.Difficulty.punishing",   modifier: -50 },
  hellish:     { label: "ONLY_WAR.Difficulty.hellish",     modifier: -60 }
};

/** Creature & Vehicle Sizes (Table 5-6) */
ONLY_WAR.SIZES = {
  1:  { label: "ONLY_WAR.Size.miniscule",  hitModifier: -30, stealthModifier: 30,  movementDelta: -3 },
  2:  { label: "ONLY_WAR.Size.puny",       hitModifier: -20, stealthModifier: 20,  movementDelta: -2 },
  3:  { label: "ONLY_WAR.Size.scrawny",    hitModifier: -10, stealthModifier: 10,  movementDelta: -1 },
  4:  { label: "ONLY_WAR.Size.average",    hitModifier: 0,   stealthModifier: 0,   movementDelta: 0 },
  5:  { label: "ONLY_WAR.Size.hulking",    hitModifier: 10,  stealthModifier: -10, movementDelta: 1 },
  6:  { label: "ONLY_WAR.Size.enormous",   hitModifier: 20,  stealthModifier: -20, movementDelta: 2 },
  7:  { label: "ONLY_WAR.Size.massive",    hitModifier: 30,  stealthModifier: -30, movementDelta: 3 },
  8:  { label: "ONLY_WAR.Size.immense",    hitModifier: 40,  stealthModifier: -40, movementDelta: 4 },
  9:  { label: "ONLY_WAR.Size.monumental", hitModifier: 50,  stealthModifier: -50, movementDelta: 5 },
  10: { label: "ONLY_WAR.Size.titanic",    hitModifier: 60,  stealthModifier: -60, movementDelta: 6 }
};

/** Table 1-5: Narrative Movement by Effective Agility Bonus (0..10) */
ONLY_WAR.NARRATIVE_MOVEMENT = {
  0:  { minute: 12,  hour: 0.75, day: 7 },
  1:  { minute: 24,  hour: 1.5,  day: 15 },
  2:  { minute: 48,  hour: 3,    day: 30 },
  3:  { minute: 72,  hour: 4,    day: 40 },
  4:  { minute: 96,  hour: 6,    day: 60 },
  5:  { minute: 120, hour: 7,    day: 70 },
  6:  { minute: 144, hour: 9,    day: 90 },
  7:  { minute: 168, hour: 10,   day: 100 },
  8:  { minute: 192, hour: 12,   day: 120 },
  9:  { minute: 216, hour: 13,   day: 130 },
  10: { minute: 240, hour: 14,   day: 140 }
};

/** Table 1-7: Carrying, Lifting, and Pushing Weights (kg) by SB + TB (0..20) */
ONLY_WAR.CARRYING_WEIGHTS = {
  0:  { carry: 0.9,  lift: 2.25, push: 4.5 },
  1:  { carry: 2.25, lift: 4.5,  push: 9 },
  2:  { carry: 4.5,  lift: 9,    push: 18 },
  3:  { carry: 9,    lift: 18,   push: 36 },
  4:  { carry: 18,   lift: 36,   push: 72 },
  5:  { carry: 27,   lift: 54,   push: 108 },
  6:  { carry: 36,   lift: 72,   push: 144 },
  7:  { carry: 45,   lift: 90,   push: 180 },
  8:  { carry: 56,   lift: 112,  push: 224 },
  9:  { carry: 67,   lift: 134,  push: 268 },
  10: { carry: 78,   lift: 156,  push: 312 },
  11: { carry: 90,   lift: 180,  push: 360 },
  12: { carry: 112,  lift: 224,  push: 448 },
  13: { carry: 225,  lift: 450,  push: 900 },
  14: { carry: 337,  lift: 674,  push: 1348 },
  15: { carry: 450,  lift: 900,  push: 1800 },
  16: { carry: 675,  lift: 1350, push: 2700 },
  17: { carry: 900,  lift: 1800, push: 3600 },
  18: { carry: 1350, lift: 2700, push: 5400 },
  19: { carry: 1800, lift: 3600, push: 7200 },
  20: { carry: 2250, lift: 4500, push: 9000 }
};

/** Action Lengths */
ONLY_WAR.ACTION_TYPES = {
  free: "ONLY_WAR.Action.free",
  half: "ONLY_WAR.Action.half",
  full: "ONLY_WAR.Action.full",
  "2full": "ONLY_WAR.Action.2full",
  "3full": "ONLY_WAR.Action.3full",
  reaction: "ONLY_WAR.Action.reaction",
  extended: "ONLY_WAR.Action.extended",
  passive: "ONLY_WAR.Action.passive"
};

/** Damage Types */
ONLY_WAR.DAMAGE_TYPES = {
  energy:    { label: "ONLY_WAR.DamageType.energy",    code: "ONLY_WAR.DamageTypeCode.energy" },
  impact:    { label: "ONLY_WAR.DamageType.impact",    code: "ONLY_WAR.DamageTypeCode.impact" },
  rending:   { label: "ONLY_WAR.DamageType.rending",   code: "ONLY_WAR.DamageTypeCode.rending" },
  explosive: { label: "ONLY_WAR.DamageType.explosive", code: "ONLY_WAR.DamageTypeCode.explosive" },
  warp:      { label: "ONLY_WAR.DamageType.warp",      code: "ONLY_WAR.DamageType.warp" }
};

/** Creature Hit Locations (Table 8-3) */
ONLY_WAR.HIT_LOCATIONS = {
  head:     { label: "ONLY_WAR.HitLocation.head",     min: 1,  max: 10, group: "head" },
  rightArm: { label: "ONLY_WAR.HitLocation.rightArm", min: 11, max: 20, group: "arm" },
  leftArm:  { label: "ONLY_WAR.HitLocation.leftArm",  min: 21, max: 30, group: "arm" },
  body:     { label: "ONLY_WAR.HitLocation.body",     min: 31, max: 70, group: "body" },
  rightLeg: { label: "ONLY_WAR.HitLocation.rightLeg", min: 71, max: 85, group: "leg" },
  leftLeg:  { label: "ONLY_WAR.HitLocation.leftLeg",  min: 86, max: 100, group: "leg" }
};

ONLY_WAR.HIT_LOCATION_KEYS = Object.freeze(Object.keys(ONLY_WAR.HIT_LOCATIONS));

/** Table 8-2: Multiple Hit Location progressions (1st, 2nd, 3rd, 4th, 5th, 6th+ hit) */
ONLY_WAR.MULTIPLE_HIT_CHAINS = {
  head: ["head", "head", "arm", "body", "arm", "body"],
  arm:  ["arm", "arm", "body", "head", "body", "arm"],
  body: ["body", "body", "arm", "head", "arm", "body"],
  leg:  ["leg", "leg", "body", "arm", "head", "body"]
};

/** Vehicle Hit Locations (Table 8-24) */
ONLY_WAR.VEHICLE_HIT_LOCATIONS = {
  motiveSystems: { label: "ONLY_WAR.VehicleLocation.motiveSystems", min: 1,  max: 20 },
  hull:          { label: "ONLY_WAR.VehicleLocation.hull",          min: 21, max: 60 },
  weapon:        { label: "ONLY_WAR.VehicleLocation.weapon",        min: 61, max: 80 },
  turret:        { label: "ONLY_WAR.VehicleLocation.turret",        min: 81, max: 100 }
};

/** Vehicle faults / «поломки» (Core pp. 274-276). */
ONLY_WAR.VEHICLE_FAULTS = {
  motiveImpaired:     "ONLY_WAR.VehicleFault.motiveImpaired",
  motiveCrippled:     "ONLY_WAR.VehicleFault.motiveCrippled",
  motiveDestroyed:    "ONLY_WAR.VehicleFault.motiveDestroyed",
  weaponLocked:       "ONLY_WAR.VehicleFault.weaponLocked",
  turretLocked:       "ONLY_WAR.VehicleFault.turretLocked",
  weaponDisabled:     "ONLY_WAR.VehicleFault.weaponDisabled",
  weaponDestroyed:    "ONLY_WAR.VehicleFault.weaponDestroyed",
  targetingDestroyed: "ONLY_WAR.VehicleFault.targetingDestroyed",
  fireDamaged:        "ONLY_WAR.VehicleFault.fireDamaged",
  vehicleDestroyed:   "ONLY_WAR.VehicleFault.vehicleDestroyed"
};

/**
 * Availability with its Table 6-2 «Доступность предметов на фронте» modifiers to a «Тест снабжения»
 * for each column (company or smaller / one regiment / several regiments in the warzone).
 * "auto" = «Автоматически» (no test), "gm" = «По решению Мастера».
 */
ONLY_WAR.AVAILABILITIES = {
  ubiquitous:    { label: "ONLY_WAR.Availability.ubiquitous",    logistics: { company: 30,   regiment: "auto", several: "auto" } },
  abundant:      { label: "ONLY_WAR.Availability.abundant",      logistics: { company: 20,   regiment: 30,     several: "auto" } },
  plentiful:     { label: "ONLY_WAR.Availability.plentiful",     logistics: { company: 10,   regiment: 20,     several: 30 } },
  common:        { label: "ONLY_WAR.Availability.common",        logistics: { company: 0,    regiment: 10,     several: 20 } },
  average:       { label: "ONLY_WAR.Availability.average",       logistics: { company: -10,  regiment: 0,      several: 10 } },
  scarce:        { label: "ONLY_WAR.Availability.scarce",        logistics: { company: -20,  regiment: -10,    several: 0 } },
  rare:          { label: "ONLY_WAR.Availability.rare",          logistics: { company: -30,  regiment: -20,    several: -10 } },
  veryRare:      { label: "ONLY_WAR.Availability.veryRare",      logistics: { company: -40,  regiment: -30,    several: -20 } },
  extremelyRare: { label: "ONLY_WAR.Availability.extremelyRare", logistics: { company: -50,  regiment: -40,    several: -30 } },
  nearUnique:    { label: "ONLY_WAR.Availability.nearUnique",    logistics: { company: -60,  regiment: -50,    several: -40 } },
  unique:        { label: "ONLY_WAR.Availability.unique",        logistics: { company: "gm", regiment: -60,    several: -50 } }
};

/** Craftsmanship (Table 6-6 & 6-18) */
ONLY_WAR.CRAFTSMANSHIP = {
  poor:   { label: "ONLY_WAR.Craftsmanship.poor",   forceFieldOverload: 15, logisticsModifier: 20 },
  common: { label: "ONLY_WAR.Craftsmanship.common", forceFieldOverload: 10, logisticsModifier: 0 },
  good:   { label: "ONLY_WAR.Craftsmanship.good",   forceFieldOverload: 5,  logisticsModifier: -30 },
  best:   { label: "ONLY_WAR.Craftsmanship.best",   forceFieldOverload: 1,  logisticsModifier: -50 }
};

/** Attack Modes (Chapter VIII, pp. 15–16) */
ONLY_WAR.ATTACK_MODES = {
  standard:    { label: "ONLY_WAR.AttackMode.standard",    modifier: 10,  melee: true,  ranged: true },
  semi:        { label: "ONLY_WAR.AttackMode.semi",        modifier: 0,   melee: false, ranged: true },
  full:        { label: "ONLY_WAR.AttackMode.full",        modifier: -10, melee: false, ranged: true },
  suppressing: { label: "ONLY_WAR.AttackMode.suppressing", modifier: -20, melee: false, ranged: true },
  calledShot:  { label: "ONLY_WAR.AttackMode.calledShot",  modifier: -20, melee: true,  ranged: true },
  swift:       { label: "ONLY_WAR.AttackMode.swift",       modifier: 0,   melee: true,  ranged: false },
  lightning:   { label: "ONLY_WAR.AttackMode.lightning",   modifier: -10, melee: true,  ranged: false },
  charge:      { label: "ONLY_WAR.AttackMode.charge",      modifier: 20,  melee: true,  ranged: false },
  allOut:      { label: "ONLY_WAR.AttackMode.allOut",      modifier: 30,  melee: true,  ranged: false },
  guarded:     { label: "ONLY_WAR.AttackMode.guarded",     modifier: -10, melee: true,  ranged: true }
};

/** Aim Action Modifiers */
ONLY_WAR.AIM_MODES = {
  none: { label: "ONLY_WAR.Aim.none", modifier: 0 },
  half: { label: "ONLY_WAR.Aim.half", modifier: 10 },
  full: { label: "ONLY_WAR.Aim.full", modifier: 20 }
};

/** Range Brackets (Table 8-5) */
ONLY_WAR.RANGE_BRACKETS = {
  pointBlank: { label: "ONLY_WAR.RangeBracket.pointBlank", modifier: 30 },
  short:      { label: "ONLY_WAR.RangeBracket.short",      modifier: 10 },
  normal:     { label: "ONLY_WAR.RangeBracket.normal",     modifier: 0 },
  long:       { label: "ONLY_WAR.RangeBracket.long",       modifier: -10 },
  extreme:    { label: "ONLY_WAR.RangeBracket.extreme",    modifier: -30 }
};

/** Weapon Classes & Groups */
ONLY_WAR.WEAPON_CLASSES = {
  melee:    "ONLY_WAR.WeaponClass.melee",
  pistol:   "ONLY_WAR.WeaponClass.pistol",
  basic:    "ONLY_WAR.WeaponClass.basic",
  heavy:    "ONLY_WAR.WeaponClass.heavy",
  thrown:   "ONLY_WAR.WeaponClass.thrown",
  grenade:  "ONLY_WAR.WeaponClass.grenade",
  exotic:   "ONLY_WAR.WeaponClass.exotic",
  mounted:  "ONLY_WAR.WeaponClass.mounted",
  ordnance: "ONLY_WAR.WeaponClass.ordnance",
  bomb:     "ONLY_WAR.WeaponClass.bomb"
};

ONLY_WAR.WEAPON_GROUPS = {
  las:             "ONLY_WAR.WeaponGroup.las",
  solidProjectile: "ONLY_WAR.WeaponGroup.solidProjectile",
  bolt:            "ONLY_WAR.WeaponGroup.bolt",
  plasma:          "ONLY_WAR.WeaponGroup.plasma",
  melta:           "ONLY_WAR.WeaponGroup.melta",
  flame:           "ONLY_WAR.WeaponGroup.flame",
  launcher:        "ONLY_WAR.WeaponGroup.launcher",
  lowTech:         "ONLY_WAR.WeaponGroup.lowTech",
  chain:           "ONLY_WAR.WeaponGroup.chain",
  power:           "ONLY_WAR.WeaponGroup.power",
  force:           "ONLY_WAR.WeaponGroup.force",
  shock:           "ONLY_WAR.WeaponGroup.shock",
  exotic:          "ONLY_WAR.WeaponGroup.exotic",
  explosive:       "ONLY_WAR.WeaponGroup.explosive",
  artillery:       "ONLY_WAR.WeaponGroup.artillery"
};

/** Las Weapon Variable Setting Modes */
ONLY_WAR.LAS_MODES = {
  standard:   { label: "ONLY_WAR.LasMode.standard",   ammoMultiplier: 1, damageBonus: 0, penBonus: 0 },
  overcharge: { label: "ONLY_WAR.LasMode.overcharge", ammoMultiplier: 2, damageBonus: 1, penBonus: 0 },
  overload:   { label: "ONLY_WAR.LasMode.overload",   ammoMultiplier: 4, damageBonus: 2, penBonus: 2 }
};

/** Weapon Special Qualities (Chapter VI + Supplements) */
ONLY_WAR.WEAPON_QUALITIES = {
  accurate:       { label: "ONLY_WAR.Quality.accurate",       parametric: false },
  antiAir:        { label: "ONLY_WAR.Quality.antiAir",        parametric: false },
  balanced:       { label: "ONLY_WAR.Quality.balanced",       parametric: false },
  blast:          { label: "ONLY_WAR.Quality.blast",          parametric: true },
  bomb:           { label: "ONLY_WAR.Quality.bomb",           parametric: false },
  concussive:     { label: "ONLY_WAR.Quality.concussive",     parametric: true },
  corrosive:      { label: "ONLY_WAR.Quality.corrosive",      parametric: false },
  crippling:      { label: "ONLY_WAR.Quality.crippling",      parametric: true },
  defensive:      { label: "ONLY_WAR.Quality.defensive",      parametric: false },
  felling:        { label: "ONLY_WAR.Quality.felling",        parametric: true },
  flame:          { label: "ONLY_WAR.Quality.flame",          parametric: false },
  flexible:       { label: "ONLY_WAR.Quality.flexible",       parametric: false },
  force:          { label: "ONLY_WAR.Quality.force",          parametric: false },
  gravitic:       { label: "ONLY_WAR.Quality.gravitic",       parametric: false },
  hallucinogenic: { label: "ONLY_WAR.Quality.hallucinogenic", parametric: true },
  haywire:        { label: "ONLY_WAR.Quality.haywire",        parametric: true },
  inaccurate:     { label: "ONLY_WAR.Quality.inaccurate",     parametric: false },
  indirect:       { label: "ONLY_WAR.Quality.indirect",       parametric: true },
  integrated:     { label: "ONLY_WAR.Quality.integrated",     parametric: false },
  lance:          { label: "ONLY_WAR.Quality.lance",          parametric: false },
  maximal:        { label: "ONLY_WAR.Quality.maximal",        parametric: false },
  melta:          { label: "ONLY_WAR.Quality.melta",          parametric: false },
  ogrynProof:     { label: "ONLY_WAR.Quality.ogrynProof",     parametric: false },
  overheats:      { label: "ONLY_WAR.Quality.overheats",      parametric: false },
  powerField:     { label: "ONLY_WAR.Quality.powerField",     parametric: false },
  primitive:      { label: "ONLY_WAR.Quality.primitive",      parametric: true },
  proven:         { label: "ONLY_WAR.Quality.proven",         parametric: true },
  razorSharp:     { label: "ONLY_WAR.Quality.razorSharp",     parametric: false },
  recharge:       { label: "ONLY_WAR.Quality.recharge",       parametric: false },
  reliable:       { label: "ONLY_WAR.Quality.reliable",       parametric: false },
  sanctified:     { label: "ONLY_WAR.Quality.sanctified",     parametric: false },
  scatter:        { label: "ONLY_WAR.Quality.scatter",        parametric: false },
  shocking:       { label: "ONLY_WAR.Quality.shocking",       parametric: false },
  smoke:          { label: "ONLY_WAR.Quality.smoke",          parametric: true },
  snare:          { label: "ONLY_WAR.Quality.snare",          parametric: true },
  spray:          { label: "ONLY_WAR.Quality.spray",          parametric: false },
  storm:          { label: "ONLY_WAR.Quality.storm",          parametric: false },
  tainted:        { label: "ONLY_WAR.Quality.tainted",        parametric: false },
  tearing:        { label: "ONLY_WAR.Quality.tearing",        parametric: false },
  toxic:          { label: "ONLY_WAR.Quality.toxic",          parametric: true },
  twinLinked:     { label: "ONLY_WAR.Quality.twinLinked",     parametric: false },
  unbalanced:     { label: "ONLY_WAR.Quality.unbalanced",     parametric: false },
  unreliable:     { label: "ONLY_WAR.Quality.unreliable",     parametric: false },
  unwieldy:       { label: "ONLY_WAR.Quality.unwieldy",       parametric: false },
  vengeful:       { label: "ONLY_WAR.Quality.vengeful",       parametric: true }
};

/** Vehicle / Aircraft Mount Slots & Facing Arcs */
ONLY_WAR.MOUNT_SLOTS = {
  none:         "ONLY_WAR.MountSlot.none",
  turret:       "ONLY_WAR.MountSlot.turret",
  hull:         "ONLY_WAR.MountSlot.hull",
  sponsonLeft:  "ONLY_WAR.MountSlot.sponsonLeft",
  sponsonRight: "ONLY_WAR.MountSlot.sponsonRight",
  pintle:       "ONLY_WAR.MountSlot.pintle",
  nose:         "ONLY_WAR.MountSlot.nose",
  wing:         "ONLY_WAR.MountSlot.wing",
  tail:         "ONLY_WAR.MountSlot.tail",
  bombBay:      "ONLY_WAR.MountSlot.bombBay"
};

ONLY_WAR.FACING_ARCS = {
  front: "ONLY_WAR.FacingArc.front",
  left:  "ONLY_WAR.FacingArc.left",
  right: "ONLY_WAR.FacingArc.right",
  rear:  "ONLY_WAR.FacingArc.rear",
  all:   "ONLY_WAR.FacingArc.all"
};

/** Ammunition, Armour, Gear, Cybernetics, Modifications */
ONLY_WAR.AMMO_TYPES = {
  standard:         "ONLY_WAR.AmmoType.standard",
  special:          "ONLY_WAR.AmmoType.special",
  ordnanceShell:    "ONLY_WAR.AmmoType.ordnanceShell",
  lanceTip:         "ONLY_WAR.AmmoType.lanceTip",
  aircraftOrdnance: "ONLY_WAR.AmmoType.aircraftOrdnance"
};

ONLY_WAR.ARMOUR_TYPES = {
  flak:       "ONLY_WAR.ArmourType.flak",
  mesh:       "ONLY_WAR.ArmourType.mesh",
  carapace:   "ONLY_WAR.ArmourType.carapace",
  power:      "ONLY_WAR.ArmourType.power",
  primitive:  "ONLY_WAR.ArmourType.primitive",
  mundane:    "ONLY_WAR.ArmourType.mundane",
  suit:       "ONLY_WAR.ArmourType.suit",
  forceField: "ONLY_WAR.ArmourType.forceField"
};

ONLY_WAR.GEAR_CATEGORIES = {
  clothing: "ONLY_WAR.GearCategory.clothing",
  tool:     "ONLY_WAR.GearCategory.tool",
  drug:     "ONLY_WAR.GearCategory.drug",
  medical:  "ONLY_WAR.GearCategory.medical",
  comms:    "ONLY_WAR.GearCategory.comms",
  survival: "ONLY_WAR.GearCategory.survival",
  ration:   "ONLY_WAR.GearCategory.ration",
  kit:      "ONLY_WAR.GearCategory.kit",
  relic:    "ONLY_WAR.GearCategory.relic",
  trophy:   "ONLY_WAR.GearCategory.trophy",
  misc:     "ONLY_WAR.GearCategory.misc"
};

ONLY_WAR.CYBERNETIC_LOCATIONS = {
  head:     "ONLY_WAR.HitLocation.head",
  rightArm: "ONLY_WAR.HitLocation.rightArm",
  leftArm:  "ONLY_WAR.HitLocation.leftArm",
  body:     "ONLY_WAR.HitLocation.body",
  rightLeg: "ONLY_WAR.HitLocation.rightLeg",
  leftLeg:  "ONLY_WAR.HitLocation.leftLeg",
  internal: "ONLY_WAR.CyberneticLocation.internal",
  implant:  "ONLY_WAR.CyberneticLocation.implant"
};

ONLY_WAR.MODIFICATION_TARGETS = {
  weapon:        "ONLY_WAR.ModTarget.weapon",
  vehicle:       "ONLY_WAR.ModTarget.vehicle",
  aircraft:      "ONLY_WAR.ModTarget.aircraft",
  armour:        "ONLY_WAR.ModTarget.armour",
  fortification: "ONLY_WAR.ModTarget.fortification"
};

ONLY_WAR.MODIFICATION_SLOTS = {
  sight:       "ONLY_WAR.ModSlot.sight",
  barrel:      "ONLY_WAR.ModSlot.barrel",
  stock:       "ONLY_WAR.ModSlot.stock",
  grip:        "ONLY_WAR.ModSlot.grip",
  underbarrel: "ONLY_WAR.ModSlot.underbarrel",
  ammoFeed:    "ONLY_WAR.ModSlot.ammoFeed",
  hull:        "ONLY_WAR.ModSlot.hull",
  engine:      "ONLY_WAR.ModSlot.engine",
  avionics:    "ONLY_WAR.ModSlot.avionics",
  other:       "ONLY_WAR.ModSlot.other"
};

/** Comrades, Orders, Psykers, NPCs, Vehicles, Specialties, Regiment Options, Injuries */
ONLY_WAR.COMRADE_TYPES = {
  guardsman:        "ONLY_WAR.ComradeType.guardsman",
  servitor:         "ONLY_WAR.ComradeType.servitor",
  ogryn:            "ONLY_WAR.ComradeType.ogryn",
  ratling:          "ONLY_WAR.ComradeType.ratling",
  psyker:           "ONLY_WAR.ComradeType.psyker",
  mystic:           "ONLY_WAR.ComradeType.mystic",
  warden:           "ONLY_WAR.ComradeType.warden",
  sanctionedPsyker: "ONLY_WAR.ComradeType.sanctionedPsyker",
  disciple:         "ONLY_WAR.ComradeType.disciple",
  zealot:           "ONLY_WAR.ComradeType.zealot",
  brotherInArms:    "ONLY_WAR.ComradeType.brotherInArms",
  mount:            "ONLY_WAR.ComradeType.mount",
  custom:           "ONLY_WAR.ComradeType.custom"
};

ONLY_WAR.COMRADE_STATES = {
  healthy: "ONLY_WAR.ComradeState.healthy",
  wounded: "ONLY_WAR.ComradeState.wounded",
  dead:    "ONLY_WAR.ComradeState.dead"
};

ONLY_WAR.ORDER_TYPES = {
  comrade:           "ONLY_WAR.OrderType.comrade",
  squad:             "ONLY_WAR.OrderType.squad",
  servitorDirective: "ONLY_WAR.OrderType.servitorDirective",
  aerialManoeuvre:   "ONLY_WAR.OrderType.aerialManoeuvre",
  duelStance:        "ONLY_WAR.OrderType.duelStance"
};

ONLY_WAR.PSYKER_CLASSES = {
  bound:    "ONLY_WAR.PsykerClass.bound",
  unbound:  "ONLY_WAR.PsykerClass.unbound",
  daemonic: "ONLY_WAR.PsykerClass.daemonic"
};

ONLY_WAR.PSY_MODES = {
  fettered:   "ONLY_WAR.PsyMode.fettered",
  unfettered: "ONLY_WAR.PsyMode.unfettered",
  push:       "ONLY_WAR.PsyMode.push"
};

ONLY_WAR.PSYCHIC_DISCIPLINES = {
  biomancy:    "ONLY_WAR.Discipline.biomancy",
  divination:  "ONLY_WAR.Discipline.divination",
  pyromancy:   "ONLY_WAR.Discipline.pyromancy",
  telekinesis: "ONLY_WAR.Discipline.telekinesis",
  telepathy:   "ONLY_WAR.Discipline.telepathy",
  eschatology: "ONLY_WAR.Discipline.eschatology",
  sanctic:     "ONLY_WAR.Discipline.sanctic",
  malefic:     "ONLY_WAR.Discipline.malefic",
  waaagh:      "ONLY_WAR.Discipline.waaagh",
  other:       "ONLY_WAR.Discipline.other"
};

ONLY_WAR.NPC_CLASSIFICATIONS = {
  troop:     "ONLY_WAR.NpcClass.troop",
  elite:     "ONLY_WAR.NpcClass.elite",
  master:    "ONLY_WAR.NpcClass.master",
  commander: "ONLY_WAR.NpcClass.commander",
  minion:    "ONLY_WAR.NpcClass.minion",
  mount:     "ONLY_WAR.NpcClass.mount"
};

ONLY_WAR.FACTIONS = {
  imperium:        "ONLY_WAR.Faction.imperium",
  severanDominate: "ONLY_WAR.Faction.severanDominate",
  orks:            "ONLY_WAR.Faction.orks",
  chaos:           "ONLY_WAR.Faction.chaos",
  darkEldar:       "ONLY_WAR.Faction.darkEldar",
  tyranids:        "ONLY_WAR.Faction.tyranids",
  xenos:           "ONLY_WAR.Faction.xenos",
  fauna:           "ONLY_WAR.Faction.fauna",
  unaligned:       "ONLY_WAR.Faction.unaligned"
};

ONLY_WAR.VEHICLE_CATEGORIES = {
  ground:        "ONLY_WAR.VehicleCategory.ground",
  walker:        "ONLY_WAR.VehicleCategory.walker",
  skimmer:       "ONLY_WAR.VehicleCategory.skimmer",
  aircraft:      "ONLY_WAR.VehicleCategory.aircraft",
  artillery:     "ONLY_WAR.VehicleCategory.artillery",
  fortification: "ONLY_WAR.VehicleCategory.fortification"
};

ONLY_WAR.LOCOMOTION_TYPES = {
  tracked:    "ONLY_WAR.Locomotion.tracked",
  wheeled:    "ONLY_WAR.Locomotion.wheeled",
  walker:     "ONLY_WAR.Locomotion.walker",
  skimmer:    "ONLY_WAR.Locomotion.skimmer",
  aircraft:   "ONLY_WAR.Locomotion.aircraft",
  watercraft: "ONLY_WAR.Locomotion.watercraft",
  stationary: "ONLY_WAR.Locomotion.stationary"
};

/** Aerial Manoeuvres (Brothers in Arms, Ch. IV) */
ONLY_WAR.AERIAL_MANOEUVRES = {
  accelerate:  { label: "ONLY_WAR.AerialManoeuvre.accelerate",  modifier: 0 },
  immelmann:   { label: "ONLY_WAR.AerialManoeuvre.immelmann",   modifier: -20 },
  sharpTurn:   { label: "ONLY_WAR.AerialManoeuvre.sharpTurn",   modifier: -10 },
  sideslip:    { label: "ONLY_WAR.AerialManoeuvre.sideslip",    modifier: 0 },
  erratic:     { label: "ONLY_WAR.AerialManoeuvre.erratic",     modifier: -10 },
  tailing:     { label: "ONLY_WAR.AerialManoeuvre.tailing",     modifier: 0 },
  bankingTurn: { label: "ONLY_WAR.AerialManoeuvre.bankingTurn", modifier: 0 },
  other:       { label: "ONLY_WAR.AerialManoeuvre.other",       modifier: 0 }
};

ONLY_WAR.SPEED_STATES = {
  stationary: "ONLY_WAR.SpeedState.stationary",
  half:       "ONLY_WAR.SpeedState.half",
  full:       "ONLY_WAR.SpeedState.full",
  floorIt:    "ONLY_WAR.SpeedState.floorIt"
};

ONLY_WAR.ALTITUDE_BANDS = {
  grounded:      "ONLY_WAR.Altitude.grounded",
  napOfTheEarth: "ONLY_WAR.Altitude.napOfTheEarth",
  low:           "ONLY_WAR.Altitude.low",
  high:          "ONLY_WAR.Altitude.high",
  orbital:       "ONLY_WAR.Altitude.orbital"
};

ONLY_WAR.SPECIALTY_TIERS = {
  core:        "ONLY_WAR.SpecialtyTier.core",
  support:     "ONLY_WAR.SpecialtyTier.support",
  advanced:    "ONLY_WAR.SpecialtyTier.advanced",
  hybrid:      "ONLY_WAR.SpecialtyTier.hybrid",
  aeronautica: "ONLY_WAR.SpecialtyTier.aeronautica"
};

ONLY_WAR.REGIMENT_OPTION_TYPES = {
  homeWorld:         "ONLY_WAR.RegimentOption.homeWorld",
  commandingOfficer: "ONLY_WAR.RegimentOption.commandingOfficer",
  regimentType:      "ONLY_WAR.RegimentOption.regimentType",
  trainingDoctrine:  "ONLY_WAR.RegimentOption.trainingDoctrine",
  equipmentDoctrine: "ONLY_WAR.RegimentOption.equipmentDoctrine",
  drawback:          "ONLY_WAR.RegimentOption.drawback"
};

ONLY_WAR.INJURY_TYPES = {
  criticalInjury: "ONLY_WAR.InjuryType.criticalInjury",
  mentalDisorder: "ONLY_WAR.InjuryType.mentalDisorder",
  malignancy:     "ONLY_WAR.InjuryType.malignancy",
  mutation:       "ONLY_WAR.InjuryType.mutation"
};

ONLY_WAR.INJURY_SEVERITIES = {
  minor:     "ONLY_WAR.InjurySeverity.minor",
  severe:    "ONLY_WAR.InjurySeverity.severe",
  acute:     "ONLY_WAR.InjurySeverity.acute",
  permanent: "ONLY_WAR.InjurySeverity.permanent"
};

ONLY_WAR.TRAIT_CATEGORIES = {
  creature: "ONLY_WAR.TraitCategory.creature",
  vehicle:  "ONLY_WAR.TraitCategory.vehicle",
  aircraft: "ONLY_WAR.TraitCategory.aircraft"
};

/** Round Combat Stances & Tactical Actions (Stage 7) */
ONLY_WAR.COMBAT_STANCES = {
  none:      { label: "ONLY_WAR.Stance.none",      attackMod: 0,   defenseMod: 0,  enemyWsMod: 0,   enemyBsMod: 0,   blocksReactions: false, bonusReactions: 0 },
  allOut:    { label: "ONLY_WAR.Stance.allOut",    attackMod: 20,  defenseMod: 0,  enemyWsMod: 0,   enemyBsMod: 0,   blocksReactions: true,  bonusReactions: 0 },
  guarded:   { label: "ONLY_WAR.Stance.guarded",   attackMod: -10, defenseMod: 10, enemyWsMod: 0,   enemyBsMod: 0,   blocksReactions: false, bonusReactions: 0 },
  defensive: { label: "ONLY_WAR.Stance.defensive", attackMod: 0,   defenseMod: 0,  enemyWsMod: -20, enemyBsMod: 0,   blocksReactions: false, bonusReactions: 1 },
  charge:    { label: "ONLY_WAR.Stance.charge",    attackMod: 20,  defenseMod: 0,  enemyWsMod: 0,   enemyBsMod: 0,   blocksReactions: false, bonusReactions: 0 },
  run:       { label: "ONLY_WAR.Stance.run",       attackMod: 0,   defenseMod: 0,  enemyWsMod: 20,  enemyBsMod: -20, blocksReactions: false, bonusReactions: 0 },
  overwatch: { label: "ONLY_WAR.Stance.overwatch", attackMod: 0,   defenseMod: 0,  enemyWsMod: 0,   enemyBsMod: 0,   blocksReactions: false, bonusReactions: 0 },
  delay:     { label: "ONLY_WAR.Stance.delay",     attackMod: 0,   defenseMod: 0,  enemyWsMod: 0,   enemyBsMod: 0,   blocksReactions: false, bonusReactions: 0 }
};

ONLY_WAR.GRAPPLE_STATES = {
  none:        "ONLY_WAR.Grapple.none",
  controlling: "ONLY_WAR.Grapple.controlling",
  grappled:    "ONLY_WAR.Grapple.grappled"
};

ONLY_WAR.DUEL_STANCES = {
  none:       { label: "ONLY_WAR.DuelStance.none",       wsMod: 0,   parryMod: 0,   dodgeMod: 0,  damageBonus: 0 },
  aggressive: { label: "ONLY_WAR.DuelStance.aggressive", wsMod: 10,  parryMod: -10, dodgeMod: 0,  damageBonus: 2 },
  defensive:  { label: "ONLY_WAR.DuelStance.defensive",  wsMod: -10, parryMod: 15,  dodgeMod: 5,  damageBonus: 0 },
  mobile:     { label: "ONLY_WAR.DuelStance.mobile",     wsMod: 0,   parryMod: 0,   dodgeMod: 15, damageBonus: 0 },
  measured:   { label: "ONLY_WAR.DuelStance.measured",   wsMod: 5,   parryMod: 5,   dodgeMod: 5,  damageBonus: 0 }
};

/** Diagram 8-1 Scatter Compass Directions (1d10) */
ONLY_WAR.SCATTER_DIRECTIONS = {
  1:  { label: "ONLY_WAR.Scatter.nw", angleDeg: 225, dx: -0.707, dy: -0.707 },
  2:  { label: "ONLY_WAR.Scatter.n",  angleDeg: 270, dx: 0,      dy: -1 },
  3:  { label: "ONLY_WAR.Scatter.ne", angleDeg: 315, dx: 0.707,  dy: -0.707 },
  4:  { label: "ONLY_WAR.Scatter.w",  angleDeg: 180, dx: -1,     dy: 0 },
  5:  { label: "ONLY_WAR.Scatter.e",  angleDeg: 0,   dx: 1,      dy: 0 },
  6:  { label: "ONLY_WAR.Scatter.sw", angleDeg: 135, dx: -0.707, dy: 0.707 },
  7:  { label: "ONLY_WAR.Scatter.s",  angleDeg: 90,  dx: 0,      dy: 1 },
  8:  { label: "ONLY_WAR.Scatter.s",  angleDeg: 90,  dx: 0,      dy: 1 },
  9:  { label: "ONLY_WAR.Scatter.se", angleDeg: 45,  dx: 0.707,  dy: 0.707 },
  10: { label: "ONLY_WAR.Scatter.nw", angleDeg: 225, dx: -0.707, dy: -0.707 }
};

/** Canonical 5 Uses of Fate Points + Burning Fate (Chapter IX) */
ONLY_WAR.FATE_USES = {
  preBonus10:    "ONLY_WAR.FateUse.preBonus10",
  reroll:        "ONLY_WAR.FateUse.reroll",
  extraDoS:      "ONLY_WAR.FateUse.extraDoS",
  instantInit10: "ONLY_WAR.FateUse.instantInit10",
  heal1d5:       "ONLY_WAR.FateUse.heal1d5",
  recoverStun:   "ONLY_WAR.FateUse.recoverStun",
  burn:          "ONLY_WAR.FateUse.burn"
};

/** Table 8-14 Cover Presets */
ONLY_WAR.COVER_PRESETS = {
  none:      { label: "ONLY_WAR.Cover.none",      ap: 0,  locations: [] },
  light:     { label: "ONLY_WAR.Cover.light",     ap: 4,  locations: ["body", "rightLeg", "leftLeg"] },
  medium:    { label: "ONLY_WAR.Cover.medium",    ap: 8,  locations: ["body", "rightArm", "leftArm", "rightLeg", "leftLeg"] },
  heavy:     { label: "ONLY_WAR.Cover.heavy",     ap: 16, locations: ["body", "rightArm", "leftArm", "rightLeg", "leftLeg"] },
  fortified: { label: "ONLY_WAR.Cover.fortified", ap: 32, locations: ["head", "body", "rightArm", "leftArm", "rightLeg", "leftLeg"] }
};

/** Planetary Gravity & Atmosphere Presets (Stage 9) */
ONLY_WAR.GRAVITY_LEVELS = {
  zero:   { label: "ONLY_WAR.Gravity.zero",   rangeMult: 2,    carryMult: 4,   fallMult: 0 },
  low:    { label: "ONLY_WAR.Gravity.low",    rangeMult: 1.5,  carryMult: 2,   fallMult: 0.5 },
  normal: { label: "ONLY_WAR.Gravity.normal", rangeMult: 1,    carryMult: 1,   fallMult: 1 },
  high:   { label: "ONLY_WAR.Gravity.high",   rangeMult: 0.5,  carryMult: 0.5, fallMult: 2 }
};

ONLY_WAR.ATMOSPHERE_TYPES = {
  breathable:  "ONLY_WAR.Atmosphere.breathable",
  extremeCold: "ONLY_WAR.Atmosphere.extremeCold",
  extremeHeat: "ONLY_WAR.Atmosphere.extremeHeat",
  toxic:       "ONLY_WAR.Atmosphere.toxic",
  vacuum:      "ONLY_WAR.Atmosphere.vacuum",
  underwater:  "ONLY_WAR.Atmosphere.underwater",
  radiation:   "ONLY_WAR.Atmosphere.radiation"
};

/** Table 6-2 column: number of regiments in the warzone. */
ONLY_WAR.LOGISTICS_FORCE_SIZES = {
  company:  "ONLY_WAR.Logistics.forceSize.company",
  regiment: "ONLY_WAR.Logistics.forceSize.regiment",
  several:  "ONLY_WAR.Logistics.forceSize.several"
};

/** Table 6-2: time the regiment has been at the front / how long the warzone has been active. */
ONLY_WAR.FRONT_TIME = {
  under3Months: { label: "ONLY_WAR.Logistics.time.under3Months", modifier: -10 },
  months3to6:   { label: "ONLY_WAR.Logistics.time.months3to6",   modifier: 0 },
  months6to12:  { label: "ONLY_WAR.Logistics.time.months6to12",  modifier: 10 },
  years1to5:    { label: "ONLY_WAR.Logistics.time.years1to5",    modifier: 20 },
  over5Years:   { label: "ONLY_WAR.Logistics.time.over5Years",   modifier: 30 }
};

/** Tables 6-2 and 6-3: situation at the front. */
ONLY_WAR.FRONT_SITUATIONS = {
  losingBadly:   { label: "ONLY_WAR.Logistics.front.losingBadly",   modifier: -30 },
  barelyHolding: { label: "ONLY_WAR.Logistics.front.barelyHolding", modifier: -20 },
  stalemate:     { label: "ONLY_WAR.Logistics.front.stalemate",     modifier: -10 },
  respite:       { label: "ONLY_WAR.Logistics.front.respite",       modifier: 30 },
  nearlyWinning: { label: "ONLY_WAR.Logistics.front.nearlyWinning", modifier: 10 },
  dominating:    { label: "ONLY_WAR.Logistics.front.dominating",    modifier: 20 }
};

/** Table 6-3: mission importance (requisitioned gear only). */
ONLY_WAR.MISSION_IMPORTANCE = {
  minor: { label: "ONLY_WAR.Logistics.importance.minor", modifier: -10 },
  low:   { label: "ONLY_WAR.Logistics.importance.low",   modifier: 0 },
  high:  { label: "ONLY_WAR.Logistics.importance.high",  modifier: 10 },
  vital: { label: "ONLY_WAR.Logistics.importance.vital", modifier: 20 }
};

ONLY_WAR.VEHICLE_FORMATIONS = {
  none:        "ONLY_WAR.Formation.none",
  spearhead:   "ONLY_WAR.Formation.spearhead",
  firingLine:  "ONLY_WAR.Formation.firingLine",
  mobileColumn:"ONLY_WAR.Formation.mobileColumn",
  wolfpack:    "ONLY_WAR.Formation.wolfpack",
  artillery:   "ONLY_WAR.Formation.artillery"
};

ONLY_WAR.OPERATION_TYPES = {
  assault:      "ONLY_WAR.OperationType.assault",
  recon:        "ONLY_WAR.OperationType.recon",
  sabotage:     "ONLY_WAR.OperationType.sabotage",
  defense:      "ONLY_WAR.OperationType.defense",
  armouredPush: "ONLY_WAR.OperationType.armouredPush",
  airDrop:      "ONLY_WAR.OperationType.airDrop",
  zoneMortalis: "ONLY_WAR.OperationType.zoneMortalis"
};

/**
 * Foundry VTT v14 Status Effects (keyed object using ActiveEffect V2 `system.changes`).
 */
export const STATUS_EFFECTS = {
  dead: {
    id: "dead",
    name: "ONLY_WAR.Status.dead",
    img: "icons/svg/skull.svg"
  },
  unconscious: {
    id: "unconscious",
    name: "ONLY_WAR.Status.unconscious",
    img: "icons/svg/unconscious.svg"
  },
  stunned: {
    id: "stunned",
    name: "ONLY_WAR.Status.stunned",
    img: "icons/svg/daze.svg"
  },
  prone: {
    id: "prone",
    name: "ONLY_WAR.Status.prone",
    img: "icons/svg/falling.svg",
    system: {
      changes: [
        { key: "system.characteristics.ws.modifier", type: "add", value: "-10", phase: "initial" }
      ]
    }
  },
  pinned: {
    id: "pinned",
    name: "ONLY_WAR.Status.pinned",
    img: "icons/svg/cowled.svg",
    system: {
      changes: [
        { key: "system.characteristics.bs.modifier", type: "add", value: "-20", phase: "initial" }
      ]
    }
  },
  blinded: {
    id: "blinded",
    name: "ONLY_WAR.Status.blinded",
    img: "icons/svg/blind.svg",
    system: {
      changes: [
        { key: "system.characteristics.bs.modifier", type: "override", value: "-999", phase: "initial" }
      ]
    }
  },
  deafened: {
    id: "deafened",
    name: "ONLY_WAR.Status.deafened",
    img: "icons/svg/deaf.svg"
  },
  onFire: {
    id: "onFire",
    name: "ONLY_WAR.Status.onFire",
    img: "icons/svg/fire.svg"
  },
  bleeding: {
    id: "bleeding",
    name: "ONLY_WAR.Status.bleeding",
    img: "icons/svg/blood.svg"
  },
  grappling: {
    id: "grappling",
    name: "ONLY_WAR.Status.grappling",
    img: "icons/svg/net.svg"
  },
  fatigued: {
    id: "fatigued",
    name: "ONLY_WAR.Status.fatigued",
    img: "icons/svg/sleep.svg"
  },
  fearShock: {
    id: "fearShock",
    name: "ONLY_WAR.Status.fearShock",
    img: "icons/svg/terror.svg",
    system: {
      changes: [
        { key: "system.characteristics.ws.modifier", type: "add", value: "-10", phase: "initial" },
        { key: "system.characteristics.bs.modifier", type: "add", value: "-10", phase: "initial" }
      ]
    }
  },
  overwatch: {
    id: "overwatch",
    name: "ONLY_WAR.Status.overwatch",
    img: "icons/svg/target.svg"
  },
  delayed: {
    id: "delayed",
    name: "ONLY_WAR.Status.delayed",
    img: "icons/svg/clockwork.svg"
  },
  snared: {
    id: "snared",
    name: "ONLY_WAR.Status.snared",
    img: "icons/svg/net.svg",
    system: {
      changes: [
        { key: "system.characteristics.ag.modifier", type: "add", value: "-20", phase: "initial" }
      ]
    }
  },
  crippled: {
    id: "crippled",
    name: "ONLY_WAR.Status.crippled",
    img: "icons/svg/bones.svg"
  },
  corroded: {
    id: "corroded",
    name: "ONLY_WAR.Status.corroded",
    img: "icons/svg/acid.svg"
  },
  hallucinating: {
    id: "hallucinating",
    name: "ONLY_WAR.Status.hallucinating",
    img: "icons/svg/eye.svg"
  },
  haywire: {
    id: "haywire",
    name: "ONLY_WAR.Status.haywire",
    img: "icons/svg/lightning.svg"
  }
};
