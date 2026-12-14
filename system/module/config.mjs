/**
 * Константы системы: только идентификаторы и ключи локализации.
 *
 * ВАЖНО (D-012, «нет цитаты — нет кода»): числа правил (модификаторы сложности, ранги умений,
 * стоимость опыта, связь умение → характеристика/склонности и т. п.) здесь НЕ задаются.
 * Они появятся в фазах 1–2 из проверенных карточек `rules-spec/` и таблиц,
 * сгенерированных из хранилища (`system/module/data/tables/*.json`).
 *
 * Идентификаторы и русские термины — по `.agents/GLOSSARY.md`.
 */

/**
 * Построить словарь `{ id: { label, abbr? } }` с ключами локализации по шаблону.
 * Словарь без прототипа (`Object.create(null)`): унаследованные имена `toString`/`constructor`
 * не являются собственными ключами, поэтому любая проверка choices (`value in choices`,
 * `choices[value] !== undefined`, `includes`) отвергает их. D-149/R3 (C-085): схема не должна
 * зависеть от прототипа — `choices` — либо массив собственных id (`Object.keys`), либо словарь
 * без прототипа (D-151).
 * @returns {Record<string, {label: string, abbr?: string}>}
 */
const dict = (prefix, ids, { abbr = false } = {}) =>
  Object.freeze(Object.assign(Object.create(null), Object.fromEntries(ids.map(id => [id, Object.freeze({
    label: `OW.${prefix}.${id}.label`,
    ...(abbr ? { abbr: `OW.${prefix}.${id}.abbr` } : {})
  })]))));

export const SYSTEM_ID = "only-war";

export const OW = Object.freeze({
  /** Характеристики (GLOSSARY: «Характеристики»). */
  characteristics: dict("Characteristic", ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"], { abbr: true }),

  /** Умения (GLOSSARY: «Умения»). Характеристики и склонности умений — из карточки по Таблице 3-17 (фаза 1). */
  skills: dict("Skill", [
    "acrobatics", "athletics", "awareness", "security", "survival", "interrogation", "forbiddenLore",
    "intimidate", "command", "sleightOfHand", "logic", "medicae", "navigate", "charm", "deceive",
    "commonLore", "parry", "scrutiny", "psyniscience", "trade", "inquiry", "stealth", "techUse",
    "commerce", "dodge", "operate", "scholasticLore", "linguistics"
  ]),

  /** Склонности (GLOSSARY: «Склонности»). */
  aptitudes: dict("Aptitude", [
    "general", "ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel",
    "defence", "knowledge", "finesse", "leadership", "offence", "social", "fieldcraft", "psyker", "tech"
  ]),

  /** Зоны попадания (OW-COMBAT-HIT-LOCATION). */
  hitLocations: dict("HitLocation", ["head", "rightArm", "leftArm", "body", "rightLeg", "leftLeg"]),

  /** Типы урона. */
  damageTypes: dict("DamageType", ["energy", "explosive", "impact", "rending"], { abbr: true }),

  /** Классы оружия. */
  weaponClasses: dict("WeaponClass", ["melee", "thrown", "pistol", "basic", "heavy", "vehicle"]),

  /** Типы брони (п. 1.3; то же множество, что в правом data/armour.mjs). @rule OW-UI-ATTACK-SLICE */
  armourTypes: dict("ArmourType", ["primitive", "flak", "carapace", "other"]),

  /** Доступность (Таблица 6-2; порядок важен — от самой доступной к уникальной). */
  availability: dict("Availability", [
    "ubiquitous", "abundant", "plentiful", "common", "average", "scarce",
    "rare", "veryRare", "extremelyRare", "nearUnique", "unique"
  ]),

  /** Качество снаряжения. */
  craftsmanship: dict("Craftsmanship", ["poor", "common", "good", "best"]),

  /**
   * Особенности оружия (06 Арсенал/07, заметки «06 Арсенал/Особенности оружия/»). Ключи — id,
   * которые читают модули движка плоско (`weapon.<id>`) или вложенно (`weapon.traits.<id>`);
   * признаки существ (`daemonic`, `incorporeal`, `multipleArms`, …) — не здесь (OW-DATA-ITEM п. 2,
   * Q-262 B3). Значение — `X` особенности «(Х)» или `null`. «Неточное» (Inaccurate) движок не
   * читает — в реестре его нет. Полный список «id → заметка» — в отчёте исполнителя C-073.
   * @rule OW-DATA-ITEM
   */
  weaponQualities: dict("WeaponQuality", [
    "razorSharp", "blast", "hallucinogenic", "flexible", "unwieldy", "smoke", "crippling",
    "corrosive", "lance", "maximal", "melta", "indirect", "reliable", "unreliable", "unbalanced",
    "defensive", "concussive", "flame", "ogrynProof", "snare", "sanctified", "overheats",
    "recharge", "primitive", "proven", "force", "scatter", "tearing", "felling", "spray",
    "balanced", "powerField", "twinLinked", "toxic", "accurate", "shocking", "storm", "haywire",
  ]),

  /** Типы элементов правил `system.rules` (AUTOMATION.md §4; в фазе 1 — три из одиннадцати). @rule OW-DATA-ITEM */
  ruleTypes: dict("RuleType", ["modifier", "situational", "note"]),

  /** Типы действий. */
  actionTypes: dict("ActionType", ["full", "half", "free", "reaction"]),

  /** Сложность тестов (Таблица 1-3): только ключи; модификаторы — из карточки OW-CORE-DIFFICULTY (фаза 2). */
  difficulties: dict("Difficulty", [
    "trivial", "elementary", "simple", "easy", "routine", "ordinary",
    "challenging", "difficult", "hard", "veryHard", "arduous", "punishing", "hellish"
  ])
});
