/**
 * Character specialties (Only War Core Rulebook, гл. III «Создание персонажа»).
 *
 * Five Guardsman archetypes (600 starting XP) and seven attached specialists (300 XP).
 * Labels are localization keys; talent/trait/gear names are verbatim rulebook data
 * (they become item names and notes, like compendium content).
 *
 * `characteristicMods.fixed` — always applied; `characteristicMods.choice` — pick `count`
 * of `options` («+5 к Ближнему ИЛИ Дальнему бою»).
 * `aptitudes` — starting aptitudes («Стартовые склонности»). Duplicate aptitudes from other
 * sources (regiment doctrines) are replaced by a characteristic-named aptitude («Склонности»).
 * `skills` / `talents` — granted automatically; `skillChoices` / `talentChoices` — pick one per group.
 * `woundsBase` — base wounds before the 1d5 roll («Количество ран: N+1к5»).
 */

export const SPECIALTIES = {
  driver: {
    label: "ONLY_WAR.Specialty.driver",
    specialist: false,
    characteristicMods: { fixed: { ag: 5 } },
    aptitudes: ["bs", "int", "ag", "fieldcraft", "technical", "fel"],
    skills: [
      { key: "drive", specialization: "Наземный транспорт", rank: 1 },
      { key: "techUse", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "commonLore", specialization: "Техника", rank: 1 },
        { key: "navigation", specialization: "Наземная", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Лазерное или Стаб; Низкотехнологичное)"] },
      { choose: ["Ритуал освобождения"] }
    ],
    traits: [],
    gear: ["ауспик/сканер", "блок мыслеуправления среднего качества", "комби-инструмент", "инфопланшет", "лазерный резак"],
    woundsBase: 6
  },
  medic: {
    label: "ONLY_WAR.Specialty.medic",
    specialist: false,
    characteristicMods: { fixed: { int: 5 } },
    aptitudes: ["per", "bs", "knowledge", "int", "fieldcraft", "wp"],
    skills: [
      { key: "medicae", rank: 1 },
      { key: "scholasticLore", specialization: "Химия", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "scrutiny", rank: 1 },
        { key: "trade", specialization: "Химик", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Лазерное или Стаб; Низкотехнологичное)"] },
      { choose: ["Ледяное сердце", "Страдалец"] }
    ],
    traits: [],
    gear: ["диагностор", "инъектор", "медицинский набор"],
    woundsBase: 8
  },
  sergeant: {
    label: "ONLY_WAR.Specialty.sergeant",
    specialist: false,
    characteristicMods: { fixed: { fel: 5 } },
    aptitudes: ["ws", "per", "t", "defense", "leadership", "s", "fel"],
    skills: [
      { key: "command", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "navigation", specialization: "Наземная", rank: 1 },
        { key: "scholasticLore", specialization: "Тактика Империалис", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Аура власти", "Железная дисциплина"] },
      { choose: ["Владение оружием (Лазерное или Стаб; Низкотехнологичное, Цепное)"] }
    ],
    traits: [],
    gear: ["лазерный пистолет среднего качества", "цепной меч среднего качества"],
    woundsBase: 10
  },
  heavyWeapons: {
    label: "ONLY_WAR.Specialty.heavyWeapons",
    specialist: false,
    characteristicMods: { fixed: { t: 5 } },
    aptitudes: ["per", "t", "bs", "defense", "attack", "fel"],
    skills: [
      { key: "intimidation", rank: 1 },
      { key: "commonLore", specialization: "Война, Имперская Гвардия", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "athletics", rank: 1 },
        { key: "survival", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Лазерное или Стаб; Низкотехнологичное, Тяжелое; +1 любое, кроме Экзотического)"] },
      { choose: ["Железная челюсть"] }
    ],
    traits: [],
    gear: ["ракетная установка среднего качества с 5 фраг-ракетами ИЛИ тяжёлый стаббер среднего качества ИЛИ излюбленное полковое оружие среднего качества (тяжелое)"],
    woundsBase: 10
  },
  gunslinger: {
    label: "ONLY_WAR.Specialty.gunslinger",
    specialist: false,
    characteristicMods: { choice: { count: 1, options: ["ws", "bs"], mod: 5 } },
    aptitudes: ["ws", "bs", "finesse", "ag", "fieldcraft", "fel"],
    skills: [
      { key: "navigation", specialization: "Наземная", rank: 1 },
      { key: "commonLore", specialization: "Война, Имперская Гвардия", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "athletics", rank: 1 },
        { key: "survival", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (любые 3, кроме тяжёлого и экзотического)"] },
      { choose: ["Шквал лазогня", "Быстрая перезарядка"] }
    ],
    traits: [],
    gear: ["4 фраг-гранаты ИЛИ 4 крак-гранаты", "лазган хорошего качества ИЛИ огнемёт среднего качества ИЛИ дробовик среднего качества ИЛИ излюбленное полковое оружие среднего качества (основное)"],
    woundsBase: 8
  },
  commissar: {
    label: "ONLY_WAR.Specialty.commissar",
    specialist: true,
    characteristicMods: { fixed: { fel: 5 } },
    aptitudes: ["ws", "per", "finesse", "leadership", "ag", "wp", "fel"],
    skills: [
      { key: "commonLore", specialization: "Имперская Гвардия", rank: 1 },
      { key: "scholasticLore", specialization: "Тактика Империалис", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "command", rank: 1 },
        { key: "intimidation", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Аура власти"] },
      { choose: ["Владение оружием (Болтерное; Лазерное или Стаб; Цепное)"] },
      { choose: ["Ледяное сердце", "Непоколебимая вера"] }
    ],
    traits: [],
    gear: ["цепной меч хорошего качества", "болт-пистолет хорошего качества", "комиссарская униформа"],
    woundsBase: 10
  },
  ogryn: {
    label: "ONLY_WAR.Specialty.ogryn",
    specialist: true,
    characteristicMods: { fixed: { s: 10, t: 10, int: -15, ag: -10 } },
    aptitudes: ["ws", "t", "bs", "defense", "attack", "s"],
    skills: [],
    skillChoices: [
      [
        { key: "intimidation", rank: 1 },
        { key: "survival", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Стаб, Тяжёлое)"] },
      { choose: ["Крепкий орешек", "Железная челюсть"] }
    ],
    traits: ["Автостабилизация", "Коренастый", "Неуклюжий", "Но там темно!", "Размер (5) (Крупный)", "Сверхъестественная Выносливость (+2)", "Сверхъестественная Сила (+2)"],
    gear: ["дробовик «Потрошитель» среднего качества", "1к5 фраг-гранат"],
    woundsBase: 25
  },
  ratling: {
    label: "ONLY_WAR.Specialty.ratling",
    specialist: true,
    characteristicMods: { fixed: { per: 10, fel: 10, t: -10 } },
    aptitudes: ["per", "bs", "finesse", "ag", "communication", "fieldcraft", "fel"],
    skills: [
      { key: "deceive", rank: 1 },
      { key: "trade", specialization: "Повар", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "awareness", rank: 1 },
        { key: "stealth", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Лазерное, Стаб)"] },
      { choose: ["Меткий выстрел"] },
      { choose: ["Обострённые чувства (Зрение или Обоняние или Вкус)", "Чуткий сон"] }
    ],
    traits: ["Размер (Небольшой)"],
    gear: ["длиннолаз хорошего качества ИЛИ снайперская винтовка хорошего качества с оптическим прицелом", "хамелеолиновый плащ"],
    woundsBase: 5
  },
  sanctionedPsyker: {
    label: "ONLY_WAR.Specialty.sanctionedPsyker",
    specialist: true,
    characteristicMods: { fixed: { wp: 5 } },
    aptitudes: ["per", "knowledge", "int", "psyker", "wp", "s"],
    skills: [
      { key: "forbiddenLore", specialization: "Псайкеры", rank: 1 },
      { key: "commonLore", specialization: "Адептус Астра Телепатика", rank: 1 },
      { key: "psyniscience", rank: 1 },
      { key: "scholasticLore", specialization: "Криптология", rank: 1 }
    ],
    skillChoices: [],
    talents: [
      { choose: ["Владение оружием (Лазерное или Стаб; Низкотехнологичное)"] },
      { choose: ["Обострённые чувства (Слух)"] },
      { choose: ["Психосилы на сумму до 400 ОО (выбор игрока)"] }
    ],
    traits: ["Псайкер"],
    gear: ["инфопланшет", "психофокус", "посох высшего качества"],
    woundsBase: 8,
    notes: ["Психосилы приобретаются отдельно (гл. VII) — выберите силы на сумму до 400 ОО."]
  },
  priest: {
    label: "ONLY_WAR.Specialty.priest",
    specialist: true,
    characteristicMods: { fixed: { fel: 5 } },
    aptitudes: ["ws", "per", "leadership", "communication", "s", "wp", "fel"],
    skills: [
      { key: "forbiddenLore", specialization: "Ересь", rank: 1 },
      { key: "commonLore", specialization: "Экклезиархия", rank: 1 },
      { key: "scholasticLore", specialization: "Имперская вера", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "charm", rank: 1 },
        { key: "inquiry", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Зажигательное, Низкотехнологичное; Лазерное или Стаб; Цепное)"] },
      { choose: ["Ненависть (Любая)"] },
      { choose: ["Непоколебимая вера"] }
    ],
    traits: [],
    gear: ["ряса Экклезиархии", "огнемёт среднего качества", "цепной меч среднего качества", "священные писания"],
    woundsBase: 9
  },
  techPriest: {
    label: "ONLY_WAR.Specialty.techPriest",
    specialist: true,
    characteristicMods: { fixed: { int: 5 } },
    aptitudes: ["ws", "t", "bs", "knowledge", "int", "s", "wp", "technical"],
    skills: [
      { key: "forbiddenLore", specialization: "Адептус Механикус", rank: 1 },
      { key: "commonLore", specialization: "Адептус Механикус, Техника", rank: 1 },
      { key: "techUse", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "forbiddenLore", specialization: "Археотех", rank: 1 },
        { key: "logic", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Владение оружием (Лазерное или Стаб; Силовое)"] },
      { choose: ["Ледяное сердце", "Ритуал освобождения"] },
      { choose: ["Механодендрит (Вспомогательный, Оружейный)"] }
    ],
    traits: ["Имплантаты Механикус"],
    gear: ["священные масла", "инфопланшет", "комби-инструмент", "один ремесленный или стрелковый механодендрит на выбор"],
    woundsBase: 8
  },
  stormtrooper: {
    label: "ONLY_WAR.Specialty.stormtrooper",
    specialist: true,
    characteristicMods: { fixed: { t: 5 } },
    aptitudes: ["t", "bs", "finesse", "ag", "attack", "fieldcraft"],
    skills: [
      { key: "awareness", rank: 1 },
      { key: "stealth", rank: 1 },
      { key: "scholasticLore", specialization: "Тактика Империалис", rank: 1 }
    ],
    skillChoices: [
      [
        { key: "intimidation", rank: 1 },
        { key: "security", rank: 1 }
      ],
      [
        { key: "dodge", rank: 1 },
        { key: "parry", rank: 1 }
      ]
    ],
    talents: [
      { choose: ["Быстрое выхватывание", "Быстрая перезарядка"] },
      { choose: ["Владение оружием (Лазерное или Стаб; Низкотехнологичное)"] },
      { choose: ["Нокдаун"] }
    ],
    traits: [],
    gear: ["пробивной лазган хорошего качества", "панцирный доспех штурмовика"],
    woundsBase: 12
  }
};

/** Starting XP: guardsmen 600, attached specialists 300 («Стартовый опыт»). */
export function startingXP(specialtyKey) {
  return SPECIALTIES[specialtyKey]?.specialist ? 300 : 600;
}
