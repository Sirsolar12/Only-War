/**
 * Regiment creation content (Only War Core Rulebook, гл. II «Создание полка»).
 *
 * Labels are localization keys; rules notes are verbatim data from the Russian rulebook
 * (content, not UI chrome — like compendium descriptions).
 *
 * Budget: 12 points («Полк располагает суммой в 12 очков»). One regiment type (exactly one),
 * max 3 doctrines total («Всего полк может иметь не более трёх доктрин»).
 * Extra standard-kit gear: 30 points + 2 per unspent creation point («Дополнительное снаряжение»).
 */

export const REGIMENT_POINTS = 12;
export const EXTRA_KIT_POINTS = 30;
export const EXTRA_KIT_POINTS_PER_LEFTOVER = 2;
export const MAX_DOCTRINES = 3;

/**
 * Homeworlds / origins (табл. 2-1).
 * characteristicMods.fixed — always applied; characteristicMods.choice — player picks `count`
 * of `options` for their character («предоставляет персонажам прибавки к двум характеристикам из трёх»).
 */
export const HOMEWORLDS = {
  aristocracy: {
    label: "ONLY_WAR.Homeworld.aristocracy",
    cost: 3,
    characteristicMods: { choice: { count: 2, options: ["fel", "int", "ws"], mod: 3 } },
    skills: [
      { key: "commonLore", specialization: "Администратум", rank: 1 },
      { key: "inquiry", rank: 1 },
      { key: "language", specialization: "Высокий готик", rank: 1 }
    ],
    talents: [
      { choose: ["Аура власти", "Связи (Аристократия)"] }
    ],
    woundsMod: -1,
    notes: [
      "Плавная речь: не получают умение «Язык (Низкий готик)», но говорят на нём без тестов.",
      "Изобилие ресурсов: уровень снабжения отделения на старте выше на 10 очков.",
      "Долг и честь: −10 на «Обаяние», «Сбор информации», «Обман» с неблагородными; +10 со знатью/властями."
    ]
  },
  imperialWorld: {
    label: "ONLY_WAR.Homeworld.imperialWorld",
    cost: 1,
    characteristicMods: {
      fixed: { wp: 3 },
      choice: { count: 1, options: ["ws", "bs", "s", "t", "ag", "int", "per", "fel"], mod: 3 }
    },
    skills: [
      { key: "commonLore", specialization: "Империум, Имперская вера", rank: 1 },
      { key: "language", specialization: "Низкий готик", rank: 1 }
    ],
    talents: [
      { choose: ["Ненависть (Мутанты)"] }
    ],
    woundsMod: 0,
    notes: [
      "Блаженное неведение: −5 на все тесты «Запретного знания»."
    ]
  },
  penitent: {
    label: "ONLY_WAR.Homeworld.penitent",
    cost: 3,
    characteristicMods: { choice: { count: 2, options: ["fel", "t", "wp"], mod: 3 } },
    skills: [
      { key: "intimidation", rank: 1 },
      { key: "commonLore", specialization: "Имперская вера, Экклезиархия", rank: 1 },
      { key: "language", specialization: "Низкий готик", rank: 1 }
    ],
    talents: [
      { choose: ["Стальные нервы", "Ортопраксия", "Непоколебимая вера"] }
    ],
    woundsMod: 2,
    notes: [
      "Лишь одной жизнью можно пожертвовать: простой (+10) тест Силы Воли, чтобы отступить из боя.",
      "Неуёмное рвение: перебрасывают провалённые тесты «Обаяния» для разжигания религиозного рвения."
    ]
  },
  deathWorld: {
    label: "ONLY_WAR.Homeworld.deathWorld",
    cost: 3,
    characteristicMods: { choice: { count: 2, options: ["per", "s", "t"], mod: 3 } },
    skills: [
      { key: "survival", rank: 2 }
    ],
    talents: [
      { choose: ["Чуткий сон", "Молниеносные рефлексы", "Сопротивляемость (Токсины)"] }
    ],
    woundsMod: 2,
    notes: [
      "Неграмотные: не получают «Язык (Низкий готик)», но говорят на нём без тестов.",
      "Недоверие к чужакам: −10 на социальные тесты в официальной обстановке и от не-уроженцев миров смерти."
    ]
  },
  fortressWorld: {
    label: "ONLY_WAR.Homeworld.fortressWorld",
    cost: 3,
    characteristicMods: { choice: { count: 2, options: ["bs", "wp", "t"], mod: 3 } },
    skills: [
      { key: "commonLore", specialization: "Война, Империум, Имперская Гвардия", rank: 1 },
      { key: "language", specialization: "Низкий готик", rank: 1 }
    ],
    talents: [
      { choose: ["Стальные нервы", "Спринт"] },
      { choose: ["Ненависть (враг мира-крепости)"] }
    ],
    woundsMod: 0,
    notes: [
      "Взращённые для войны: средний (+0) тест Силы Воли, чтобы действовать против правил и уставов.",
      "Ненавистный враг: укажите врага, против которого был основан мир-крепость."
    ]
  },
  hiveWorld: {
    label: "ONLY_WAR.Homeworld.hiveWorld",
    cost: 3,
    characteristicMods: { choice: { count: 2, options: ["ag", "fel", "per"], mod: 3 } },
    skills: [
      { key: "deceive", rank: 1 },
      { key: "commonLore", specialization: "Империум", rank: 1 },
      { key: "language", specialization: "Низкий готик", rank: 1 }
    ],
    talents: [
      { choose: ["Обострённые чувства (Слух)", "Паранойя", "Непримечательный"] }
    ],
    woundsMod: -1,
    notes: [
      "Привычка к толпе: толпа не считается пересечённой местностью.",
      "Привязанный к улью: −10 на «Выживание» вне закрытых помещений."
    ]
  },
  schola: {
    label: "ONLY_WAR.Homeworld.schola",
    cost: 3,
    characteristicMods: {
      fixed: { wp: 3 },
      choice: { count: 1, options: ["ws", "bs"], mod: 3 }
    },
    skills: [
      { key: "commonLore", specialization: "Война, Империум, Имперская Гвардия", rank: 1 },
      { key: "language", specialization: "Высокий готик", rank: 2 },
      { key: "language", specialization: "Низкий готик", rank: 2 }
    ],
    talents: [
      { choose: ["Аура власти", "Непоколебимая вера"] }
    ],
    woundsMod: 1,
    notes: []
  },
  penalColony: {
    label: "ONLY_WAR.Homeworld.penalColony",
    cost: 2,
    characteristicMods: { choice: { count: 2, options: ["ag", "s", "t"], mod: 3 } },
    skills: [
      { key: "intimidation", rank: 1 },
      { key: "language", specialization: "Низкий готик", rank: 1 }
    ],
    talents: [
      { choose: ["Связи (Преступный мир)", "Уличный боец"] }
    ],
    woundsMod: 1,
    notes: [
      "Барыги: +10 на тесты снабжения нелегальных/контрабандных товаров.",
      "Негодяи и отбросы: полк имеет лишь 15 очков на стандартный полковой набор."
    ]
  }
};

/** Regiment commanders (табл. 2-2). Bonuses apply to every member of the regiment. */
export const COMMANDERS = {
  inactive: {
    label: "ONLY_WAR.Commander.inactive",
    cost: 1,
    skills: [{ key: "commonLore", specialization: "Имперская вера, Экклезиархия", rank: 1 }],
    talents: []
  },
  rebel: {
    label: "ONLY_WAR.Commander.rebel",
    cost: 2,
    skills: [],
    talents: [{ choose: ["Сопротивляемость (Страх)"] }]
  },
  melancholic: {
    label: "ONLY_WAR.Commander.melancholic",
    cost: 2,
    skills: [],
    talents: [{ choose: ["Аура власти"] }]
  },
  optimist: {
    label: "ONLY_WAR.Commander.optimist",
    cost: 2,
    skills: [],
    talents: [{ choose: ["Крепкий орешек"] }]
  },
  paranoid: {
    label: "ONLY_WAR.Commander.paranoid",
    cost: 2,
    skills: [],
    talents: [{ choose: ["Паранойя"] }]
  },
  cautious: {
    label: "ONLY_WAR.Commander.cautious",
    cost: 2,
    skills: [],
    talents: [{ choose: ["Дальновидность"] }]
  },
  stubborn: {
    label: "ONLY_WAR.Commander.stubborn",
    cost: 1,
    skills: [{ key: "command", rank: 1 }],
    talents: []
  },
  phlegmatic: {
    label: "ONLY_WAR.Commander.phlegmatic",
    cost: 1,
    skills: [{ key: "commonLore", specialization: "Имперская Гвардия, Война", rank: 1 }],
    talents: []
  },
  choleric: {
    label: "ONLY_WAR.Commander.choleric",
    cost: 2,
    skills: [],
    talents: [{ choose: ["Мгновенная реакция"] }]
  }
};

/** Regiment types (табл. 2-3). Exactly one must be chosen. */
export const REGIMENT_TYPES = {
  airborne: {
    label: "ONLY_WAR.RegimentType.airborne",
    cost: 3,
    characteristicMods: { fixed: { ag: 3, fel: -3 } },
    skills: [{ key: "drive", specialization: "Воздушный транспорт", rank: 1 }],
    talents: [{ choose: ["Мягкое падение"] }],
    kit: "Лазкарабин (главное оружие) и 4 батареи, гвардейский флак-доспех, респиратор, гравишют, 2 фраг-гранаты и 2 дымовые гранаты на персонажа."
  },
  gunship: {
    label: "ONLY_WAR.RegimentType.gunship",
    cost: 3,
    characteristicMods: { fixed: { bs: 3, s: -3 } },
    skills: [{ key: "drive", specialization: "Наземный транспорт", rank: 1 }],
    talents: [{ choose: ["Сопротивляемость (Страх)"] }],
    kit: "Разведывательный шагоход «Страж» или боевая машина поддержки «Цербер» на отделение."
  },
  lightInfantry: {
    label: "ONLY_WAR.RegimentType.lightInfantry",
    cost: 2,
    characteristicMods: { fixed: { ag: 3, t: -3 } },
    skills: [{ key: "navigation", specialization: "Наземная", rank: 1 }],
    talents: [{ choose: ["Спринт"] }],
    kit: "Лазкарабин (главное оружие) и 4 батареи, флак-жилет и флак-шлем, 2 фраг-гранаты и 2 дымовые гранаты на персонажа."
  },
  lineInfantry: {
    label: "ONLY_WAR.RegimentType.lineInfantry",
    cost: 2,
    characteristicMods: { fixed: { s: 3, int: -3 } },
    skills: [{ key: "athletics", rank: 1 }],
    talents: [{ choose: ["Быстрая перезарядка"] }],
    kit: "Лазган М36 (главное оружие) и 4 батареи, гвардейский флак-доспех, 2 фраг-гранаты и 2 крак-гранаты на персонажа."
  },
  mechanized: {
    label: "ONLY_WAR.RegimentType.mechanized",
    cost: 3,
    characteristicMods: { fixed: { ag: 3, per: -3 } },
    skills: [{ key: "drive", specialization: "Наземный транспорт", rank: 1 }],
    talents: [{ choose: ["Быстрая перезарядка"] }],
    kit: "Лазган М36 (главное оружие) и 4 батареи, гвардейский флак-доспех, 2 фраг-гранаты и 2 крак-гранаты на персонажа, «Химера» на отделение."
  },
  siege: {
    label: "ONLY_WAR.RegimentType.siege",
    cost: 2,
    characteristicMods: { fixed: { t: 3, int: -3 } },
    skills: [{ key: "techUse", rank: 1 }],
    talents: [{ choose: ["Стальные нервы"] }],
    kit: "Лазган М36 (главное оружие) и 6 батарей, гвардейский флак-доспех, респиратор, 4 пустых мешка, пехотная лопатка, 2 фраг-гранаты и 2 фотонные гранаты на персонажа."
  },
  scout: {
    label: "ONLY_WAR.RegimentType.scout",
    cost: 3,
    characteristicMods: { fixed: { per: 3, wp: -3 } },
    skills: [{ key: "awareness", rank: 1 }],
    talents: [{ choose: ["Боевое чутьё"] }],
    kit: "«Страж» или «Химера» на отделение; магнокль на персонажа."
  },
  tank: {
    label: "ONLY_WAR.RegimentType.tank",
    cost: 4,
    characteristicMods: { fixed: { ws: -3, int: 3 } },
    skills: [{ key: "drive", specialization: "Наземный транспорт", rank: 1 }],
    talents: [{ choose: ["Ритуал освобождения"] }],
    kit: "Средний танк «Леман Русс» на отделение; благословленный набор инструментов на персонажа."
  }
};

/** Training doctrines (табл. 2-4). */
export const TRAINING_DOCTRINES = {
  survivors: {
    label: "ONLY_WAR.TrainingDoctrine.survivors",
    cost: 4,
    aptitude: "ag",
    notes: ["Укажите тип местности (пустыня, джунгли, тундра…): переброс проваленных «Выживания» и «Навигации (Наземная)» в этой местности."]
  },
  ironDiscipline: {
    label: "ONLY_WAR.TrainingDoctrine.ironDiscipline",
    cost: 3,
    aptitude: "wp",
    notes: []
  },
  hardened: {
    label: "ONLY_WAR.TrainingDoctrine.hardened",
    cost: 2,
    characteristicMods: { fixed: { ws: 2 } },
    talents: [{ choose: ["Уличный боец"] }],
    notes: ["Стандартное оружие ближнего боя может получить «Монозаточку» или быть заменено на низкотехнологичное (доступность «Обычное»)."]
  },
  swornEnemy: {
    label: "ONLY_WAR.TrainingDoctrine.swornEnemy",
    cost: 3,
    skills: [{ key: "forbiddenLore", specialization: "выберите врага Империума", rank: 1 }],
    talents: [{ choose: ["Ненависть (выберите врага)"] }],
    notes: ["Укажите одного врага Империума — специализации «Запретного знания» и «Ненависти» связаны с ним."]
  },
  toughNuts: {
    label: "ONLY_WAR.TrainingDoctrine.toughNuts",
    cost: 3,
    aptitude: "t",
    notes: []
  },
  sharpshooters: {
    label: "ONLY_WAR.TrainingDoctrine.sharpshooters",
    cost: 4,
    aptitude: "bs",
    talents: [{ choose: ["Меткий выстрел"] }],
    notes: []
  },
  drill: {
    label: "ONLY_WAR.TrainingDoctrine.drill",
    cost: 2,
    talents: [{ choose: ["Боевое построение", "Плечом к плечу"] }],
    notes: []
  }
};

/** Special equipment doctrines (табл. 2-5). */
export const GEAR_DOCTRINES = {
  augmetics: {
    label: "ONLY_WAR.GearDoctrine.augmetics",
    cost: 2,
    notes: ["+10 на тесты снабжения бионических замен и имплантатов."]
  },
  combatDrugs: {
    label: "ONLY_WAR.GearDoctrine.combatDrugs",
    cost: 2,
    notes: ["В набор добавляется инъектор/ингалятор и 3 дозы озверина или 5 доз стимма."]
  },
  explosives: {
    label: "ONLY_WAR.GearDoctrine.explosives",
    cost: 3,
    notes: ["+10 на тесты снабжения гранат, ракет, взрывчатки и специальных боеприпасов."]
  },
  warriorWeapons: {
    label: "ONLY_WAR.GearDoctrine.warriorWeapons",
    cost: 3,
    skills: [{ key: "parry", rank: 1 }],
    notes: ["Главное оружие заменяется на лазпистолет с 2 батареями и низкотехнологичное оружие среднего качества («Обычное»)."]
  },
  trophies: {
    label: "ONLY_WAR.GearDoctrine.trophies",
    cost: 3,
    notes: ["+10 к любому тесту снабжения; дубль на к100 (22, 33…) — нежелательное внимание начальства."]
  },
  chameleoline: {
    label: "ONLY_WAR.GearDoctrine.chameleoline",
    cost: 3,
    notes: ["Полк снаряжён хамелеолиновыми плащами или бронёй с хамелеолиновым покрытием."]
  },
  goodSupply: {
    label: "ONLY_WAR.GearDoctrine.goodSupply",
    cost: 3,
    notes: ["+2 магазина к главному оружию, +2 недельных пайка, +1 граната каждого типа; +10 на снабжение топливом/запчастями для техники."]
  }
};

/** Universal standard kit («Универсальный стандартный набор»). */
export const STANDARD_KIT = [
  "Комплект униформы",
  "Комплект одежды для плохой погоды",
  "Лазерный пистолет (главное оружие) с двумя батареями",
  "Нож",
  "Флак-жилет",
  "Рюкзак или сумка",
  "Набор простых инструментов",
  "Комплект столовых принадлежностей и фляга для воды",
  "Одеяло и спальный мешок",
  "Перезаряжаемый фонарь",
  "Набор гигиенических принадлежностей",
  "Набор жетонов-когноменов или аналог",
  "«Памятка» или учебник",
  "Запас боевых пайков на две недели"
];

/**
 * Extra standard-kit purchases (табл. 2-6). `limit` — book restriction text, `once` — taken once.
 * Interactive shopping is a later iteration; the wizard shows the budget formula.
 */
export const EXTRA_GEAR = [
  { label: "Улучшить качество одного предмета со среднего до хорошего", cost: 5 },
  { label: "Улучшить качество одного предмета с хорошего до высшего", cost: 10 },
  { label: "Заменить лазпистолет на лазкарабин (главное оружие)", cost: 5 },
  { label: "Заменить лазкарабин на лазган М36 (главное оружие)", cost: 5 },
  { label: "Дополнительный нож", cost: 2 },
  { label: "Лазпистолет и 2 батареи (вспомогательное оружие)", cost: 5, once: true },
  { label: "Автопистолет и 2 магазина (вспомогательное оружие)", cost: 8, once: true },
  { label: "Стаб-пистолет и 2 магазина (вспомогательное оружие)", cost: 8, once: true },
  { label: "Стаб-револьвер и 12 патронов (вспомогательное оружие)", cost: 3, once: true },
  { label: "Фраг-граната", cost: 5, limit: "до двух раз" },
  { label: "Дымовая граната", cost: 5, limit: "до двух раз" },
  { label: "Крак-граната", cost: 15, limit: "до двух раз" },
  { label: "Боевой дробовик и 4 магазина (главное оружие)", cost: 10, limit: "линейная/лёгкая/осадная пехота, десантники" },
  { label: "Хроно", cost: 2 },
  { label: "Страховка", cost: 5 },
  { label: "Дополнительный комплект полевой униформы", cost: 2 },
  { label: "Дополнительный комплект парадной униформы", cost: 5 },
  { label: "Фильтры-затычки", cost: 5 },
  { label: "Справочник Муниторума", cost: 3 },
  { label: "Фотовизор или набор фотолинз", cost: 8 },
  { label: "Тепловизор", cost: 15 },
  { label: "Печати чистоты", cost: 8, limit: "только для кающихся грешников" },
  { label: "Респиратор или противогаз", cost: 8 },
  { label: "Костюм для выживания", cost: 8 },
  { label: "Инъектор и одна доза детокса", cost: 15 },
  { label: "Улучшенный медицинский набор на отделение", cost: 15, once: true },
  { label: "Двухнедельный запас пайков", cost: 3 },
  { label: "Доза забоя", cost: 10, limit: "доктрина «Боевые наркотики»" },
  { label: "Доза озверина", cost: 20, limit: "доктрина «Боевые наркотики»" },
  { label: "Инъектор и одна доза стимма", cost: 8 },
  { label: "Ауспик или сканер на отделение", cost: 10, once: true },
  { label: "Кошка", cost: 5 },
  { label: "Магнокль", cost: 8 },
  { label: "Вокс-бусина", cost: 8 },
  { label: "Пикт-писец", cost: 8 },
  { label: "Коробка с 6 крикунами на отделение", cost: 10 },
  { label: "Молчун", cost: 8 },
  { label: "Наводчик", cost: 10, limit: "доктрина «Меткие стрелки»" },
  { label: "Предмет с доступностью «Повсеместный»", cost: 1, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Изобильный»", cost: 2, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Распространённый»", cost: 3, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Обычный»", cost: 5, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Средний»", cost: 8, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Скудный»", cost: 10, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Редкий»", cost: 15, limit: "по решению Мастера" },
  { label: "Предмет с доступностью «Очень редкий»", cost: 20, limit: "по решению Мастера" },
  { label: "Добавить основное оружие к излюбленному списку полка", cost: 10, once: true },
  { label: "Добавить тяжёлое оружие к излюбленному списку полка", cost: 15, once: true }
];

/** Sum of costs of the selected regiment pieces (homeworld + commander + type + doctrines). */
export function regimentSpent({ homeworld, commander, regimentType, trainingDoctrines = [], gearDoctrines = [] } = {}) {
  const cost = entry => entry?.cost ?? 0;
  return cost(HOMEWORLDS[homeworld]) + cost(COMMANDERS[commander]) + cost(REGIMENT_TYPES[regimentType])
    + trainingDoctrines.reduce((sum, key) => sum + cost(TRAINING_DOCTRINES[key]), 0)
    + gearDoctrines.reduce((sum, key) => sum + cost(GEAR_DOCTRINES[key]), 0);
}
