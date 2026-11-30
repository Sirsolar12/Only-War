import { makeItemDoc } from "../pack-helpers.mjs";

/**
 * Stage 5 Advanced Specialties (`specialties` pack — 22 entries):
 * - «Молот Императора» (Hammer of the Emperor), Ch. II: 9 Guardsman Advanced Specialties
 * - «Щит Человечества» (Shield of Humanity), Ch. II: 13 Support Specialist Advanced Specialties
 */
export function buildStage5SpecialtyDocs(startSort = 2000) {
  const entries = [
    /* ====================================================================== */
    /*  1. HAMMER OF THE EMPEROR — 9 Guardsman Advanced Specialties           */
    /* ====================================================================== */
    {
      slug: "adv-brawler",
      name: "Боец",
      book: "hammer",
      page: "42",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["ws", "t", "finesse", "ag", "offence", "s"],
      comradeType: "guardsman",
      startingGear: ["Мононож высшего качества"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Амбидекстрия и Уличный боец", "Боксёр"] },
        { label: "Специальное оружие", count: 1, options: ["Двуручное оружие высшего качества", "Цепной меч хорошего качества", "Силовая булава среднего качества"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Ожесточённый штурмовик и кулачный забияка отделения, берущий на себя самых свирепых и крупных врагов в рукопашной схватке.</p>"
    },
    {
      slug: "adv-breacher",
      name: "Бомбист",
      book: "hammer",
      page: "46",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["t", "int", "finesse", "ag", "wp", "tech"],
      comradeType: "guardsman",
      startingGear: [
        "Подрывной заряд",
        "Фраг-граната (x2)",
        "Растяжка (x2)",
        "Комби-инструмент",
        "Респиратор (Изолирующий противогаз)"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Ритуал освобождения и Сопротивляемость (Страх)", "Модификация боеприпасов"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Подрывник и осадный сапёр, обрушивающий стены дотов, закладывающий минные ловушки и проламывающий оборону неприятеля.</p>"
    },
    {
      slug: "adv-commander",
      name: "Герой",
      book: "hammer",
      page: "50",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["ws", "t", "int", "leadership", "social", "fel"],
      comradeType: "guardsman",
      startingGear: ["Громкоговоритель"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Аура власти и Боевое построение", "Вдохновляющие слова"] },
        { label: "Клинковое оружие", count: 1, options: ["Цепной меч высшего качества", "Силовой меч среднего качества"] },
        { label: "Табельный пистолет", count: 1, options: ["Лазпистолет высшего качества", "Болт-пистолет среднего качества"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Пламенный фронтовой лидер и пример доблести, вокруг которого сплачиваются товарищи и целые взводы под шквальным огнём.</p>"
    },
    {
      slug: "adv-master-of-ordnance",
      name: "Мастер-артиллерист",
      book: "hammer",
      page: "54",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["per", "int", "leadership", "ag", "offence", "fel"],
      comradeType: "guardsman",
      startingGear: ["Миномёт хорошего качества", "Глушащие наушники", "Ручной целеуказатель"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Аура власти и Боевое чутьё", "Рассчитанный артобстрел"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Передовой корректировщик и мастер навесного огня, наводящий на врага миномётные залпы, гаубичные батареи и орбитальные удары.</p>"
    },
    {
      slug: "adv-sharpshooter",
      name: "Пехотный снайпер",
      book: "hammer",
      page: "58",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["per", "bs", "finesse", "ag", "offence", "fel"],
      comradeType: "guardsman",
      startingGear: [],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Обострённые чувства (Зрение) и Меткий выстрел", "Залп лазганов"] },
        { label: "Специальное оружие", count: 1, options: ["Лазган «Триплекс» хорошего качества", "Длиннолаз хорошего качества", "Ракетная установка хорошего качества"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Меткий марксман отделения, поражающий офицеров, пулемётчиков и уязвимые узлы техники одним выверенным выстрелом.</p>"
    },
    {
      slug: "adv-field-chirurgeon",
      name: "Полевой хирургеон",
      book: "hammer",
      page: "62",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["bs", "defence", "knowledge", "int", "wp", "fel"],
      comradeType: "guardsman",
      startingGear: ["Диагностор", "Инъектор", "Полевой шовный пакет (x4)"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Медитация и Страдалец", "Мгновенная перевязка"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Закалённый окопный хирург, вытаскивающий однополчан с того света прямо в грязи воронок под рёв канонады.</p>"
    },
    {
      slug: "adv-scout",
      name: "Разведчик",
      book: "hammer",
      page: "66",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["ws", "per", "ag", "offence", "fieldcraft", "s"],
      comradeType: "guardsman",
      startingGear: [
        "Дымовая граната (x4)",
        "Хамелеолиновый плащ",
        "Магнокль (Полевой бинокль)",
        "Мононож высшего качества"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Быстрое выхватывание и Верный удар", "Засада"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Неуловимый следопыт и мастер глубинной разведки, бесшумно снимающий часовых в тылу врага.</p>"
    },
    {
      slug: "adv-sentry",
      name: "Страж",
      book: "hammer",
      page: "70",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["per", "t", "bs", "int", "finesse", "offence"],
      comradeType: "guardsman",
      startingGear: ["Автоган высшего качества"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Боевое чутьё и Владение оружием (Тяжёлое)", "Неусыпный страж"] },
        { label: "Тяжёлое оружие заслона", count: 1, options: ["Тяжёлый стаббер высшего качества", "Тяжёлый болтер хорошего качества", "Мультилазер среднего качества"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Несокрушимый мастер заградительного огня и контроля сектора, превращающий любую позицию в неприступный бастион.</p>"
    },
    {
      slug: "adv-tank-ace",
      name: "Танковый ас",
      book: "hammer",
      page: "74",
      prerequisites: "Гвардейская специальность, веха 2500 ОО",
      aptitudes: ["per", "leadership", "ag", "wp", "tech", "fel"],
      comradeType: "guardsman",
      startingGear: [
        "Ауспик (Биосканер)",
        "Комби-инструмент",
        "Инфопланшет",
        "Лазпистолет хорошего качества"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Молниеносные рефлексы и Ритуал освобождения", "На пределе возможного"] }
      ],
      description: "<p><strong>Продвинутая гвардейская специальность («Молот Императора»).</strong> Виртуозный командир и механик-водитель бронемашины, слившийся воедино со стальным зверем и своим экипажем.</p>"
    },

    /* ====================================================================== */
    /*  2. SHIELD OF HUMANITY — 13 Support Specialist Advanced Specialties    */
    /* ====================================================================== */
    {
      slug: "adv-crimson-exemplar",
      name: "Багряный идеал",
      book: "shield",
      page: "38",
      prerequisites: "Техножрец-Машиновед, веха 2500 ОО",
      aptitudes: ["ws", "t", "bs", "int", "offence", "s", "tech"],
      comradeType: "servitor",
      startingGear: [
        "Лазерная винтовка Станков высшего качества",
        "Силовой топор Омниссии",
        "Багряный доспех",
        "Оружейный БМУ",
        "Священное масло"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Медитация и Оружейник", "Знаток интегрированного оружия"] },
        { label: "Механодендрит", count: 1, options: ["Оружейный механодендрит", "Ремесленный (Вспомогательный) механодендрит"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Механикус («Щит Человечества»).</strong> Элитный венаторий Багряной гвардии Станков, несущий гибель врагам Омниссии мощью интегрированного оружия и боевой аугментики.</p>"
    },
    {
      slug: "adv-architectus-magna",
      name: "Великий зодчий",
      book: "shield",
      page: "42",
      prerequisites: "Техножрец-Машиновед, веха 2500 ОО",
      aptitudes: ["bs", "defence", "int", "ag", "s", "wp", "tech"],
      comradeType: "servitor",
      startingGear: [
        "Священное масло",
        "Инфопланшет",
        "Комби-инструмент",
        "Черепное бронирование",
        "Блок мыслеуправления (БМУ)",
        "Бионические лёгкие"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Молниеносные рефлексы и Сопротивляемость (Страх)", "Ускоренный ремонт"] },
        { label: "Механодендрит", count: 1, options: ["Оружейный механодендрит", "Ремесленный (Вспомогательный) механодендрит"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Механикус («Щит Человечества»).</strong> Посвящённый хранитель боевых машин и сверхтяжёлых танков, напрямую соединяющий свой разум с духом бронетехники через БМУ.</p>"
    },
    {
      slug: "adv-enginseer-prime",
      name: "Машиновед-примас",
      book: "shield",
      page: "46",
      prerequisites: "Техножрец-Машиновед, веха 2500 ОО",
      aptitudes: ["per", "t", "bs", "knowledge", "int", "wp", "tech"],
      comradeType: "servitor",
      startingGear: [
        "Священное масло",
        "Инфопланшет",
        "Силовой топор Омниссии",
        "Улучшение калькулуса логи",
        "Оружейный механодендрит",
        "Манипуляторный механодендрит",
        "Ремесленный (Вспомогательный) механодендрит"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Зов железа и Связи (Адептус Механикус)", "Полевой машиновед"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Механикус («Щит Человечества»).</strong> Старший фронтовой техножрец и повелитель когорты боевых и инженерных сервиторов, координирующий их единым когитаторным разумом.</p>"
    },
    {
      slug: "adv-bone-ead",
      name: "Башковитый",
      book: "shield",
      page: "50",
      prerequisites: "Огрин, веха 2500 ОО",
      aptitudes: ["ws", "t", "bs", "leadership", "offence", "s"],
      comradeType: "guardsman",
      startingGear: [
        "Кортикальный имплантат «Башковитого» хорошего качества",
        "Фраг-граната (x2)",
        "Крак-граната"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Амбидекстрия и Сопротивляемость (Страх)", "Авторитетный огрин"] },
        { label: "Оружие командира огринов", count: 1, options: ["Дробовик «Потрошитель» хорошего качества", "Шоковая дубинка хорошего качества и Болтер"] }
      ],
      description: "<p><strong>Продвинутая специальность Огрина («Щит Человечества»).</strong> Прошедший биохимическое улучшение мозга сержант-огрин, способный понимать тактические приказы и вести сородичей и людей в атаку.</p>"
    },
    {
      slug: "adv-bully",
      name: "Вышибала",
      book: "shield",
      page: "54",
      prerequisites: "Огрин, веха 2500 ОО",
      aptitudes: ["ws", "t", "offence", "fieldcraft", "s", "wp"],
      comradeType: "guardsman",
      startingGear: ["Фраг-граната (x2)"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Неистовство и Крепкий орешек", "Гневный защитник"] },
        { label: "Оружие крушителя", count: 1, options: ["Кулак-крушитель хорошего качества", "Двуручное оружие хорошего качества", "Боевой молот высшего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Огрина («Щит Человечества»).</strong> Живой таран в неостановимом неистовстве, проламывающий ряды нобов и хаоситов ради защиты своих «малышей»-сослуживцев.</p>"
    },
    {
      slug: "adv-gun-lugger",
      name: "Пушкарь",
      book: "shield",
      page: "58",
      prerequisites: "Огрин, веха 2500 ОО",
      aptitudes: ["ws", "per", "bs", "defence", "offence", "s"],
      comradeType: "guardsman",
      startingGear: ["Фраг-граната (x5)"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Владение оружием (Болтерное) и Владение оружием (Лазерное)", "Огневой натиск"] },
        { label: "Тяжёлое орудие", count: 1, options: ["Тяжёлый болтер хорошего качества", "Мультилазер хорошего качества", "Дробовик «Потрошитель» высшего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Огрина («Щит Человечества»).</strong> Ходячая артиллерийская платформа, поливающая врага свинцом и лазером прямо на бегу с тяжёлым орудием наперевес.</p>"
    },
    {
      slug: "adv-longshooter",
      name: "Парень не промах",
      book: "shield",
      page: "62",
      prerequisites: "Ратлинг, веха 2500 ОО",
      aptitudes: ["per", "bs", "finesse", "ag", "offence", "fieldcraft", "wp"],
      comradeType: "ratling",
      startingGear: ["Хамелеолиновый плащ", "Магнокль (Полевой бинокль)"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Медитация и Подскок", "Чем больше шкаф…"] },
        { label: "Снайперское оружие", count: 1, options: ["Игольчатая снайперская винтовка хорошего качества", "Длиннолаз высшего качества", "Снайперская винтовка высшего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Ратлинга («Щит Человечества»).</strong> Легендарный нелюдь-снайпер и охотник на гигантов, поражающий чудовищ и вражеских снайперов в самые уязвимые сочленения брони.</p>"
    },
    {
      slug: "adv-trailblazer",
      name: "Следопыт",
      book: "shield",
      page: "66",
      prerequisites: "Ратлинг, веха 2500 ОО",
      aptitudes: ["ws", "finesse", "ag", "offence", "fieldcraft", "s", "fel"],
      comradeType: "ratling",
      startingGear: ["Дробовик хорошего качества", "Мононож"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Мягкое падение и Разоружение", "Бывалый путешественник"] },
        { label: "Винтовка разведчика", count: 1, options: ["Длиннолаз хорошего качества", "Снайперская винтовка хорошего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Ратлинга («Щит Человечества»).</strong> Пронырливый первопроходец, лазутчик и карманник, способный провести отделение любой тропой и «одолжить» всё необходимое.</p>"
    },
    {
      slug: "adv-fixer",
      name: "Шеф",
      book: "shield",
      page: "70",
      prerequisites: "Ратлинг, веха 2500 ОО",
      aptitudes: ["bs", "int", "finesse", "leadership", "ag", "social", "fel"],
      comradeType: "ratling",
      startingGear: ["Хамелеолиновый плащ", "Кухонные принадлежности"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Боевое чутьё и Полиглот", "Снабжение по-ратлингски"] },
        { label: "Оружие дельца", count: 1, options: ["Длиннолаз хорошего качества", "Снайперская винтовка хорошего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Ратлинга («Щит Человечества»).</strong> Негласный король чёрного рынка, кашевар и главарь ватаги подельников-ратлингов, достающий дефицитное снаряжение из-под земли.</p>"
    },
    {
      slug: "adv-confessor-militant",
      name: "Пастырь-эрудит",
      book: "shield",
      page: "74",
      prerequisites: "Священник Министорума, веха 2500 ОО",
      aptitudes: ["ws", "per", "knowledge", "int", "social", "wp", "fel"],
      comradeType: "guardsman",
      startingGear: [
        "Ряса Министорума",
        "Розарий",
        "Священные писания",
        "Учёные труды"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Мнемоник и Полиглот", "Исповедник"] },
        { label: "Оружие пастыря", count: 1, options: ["Болтер хорошего качества", "Огнемёт хорошего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Министорум («Щит Человечества»).</strong> Учёный богослов и духовник полка, знающий слабости ксеносов и еретиков по древним трактатам и исцеляющий души солдат от безумия.</p>"
    },
    {
      slug: "adv-chantor-of-penitence",
      name: "Песнопевец покаяний",
      book: "shield",
      page: "78",
      prerequisites: "Священник Министорума, веха 2500 ОО",
      aptitudes: ["t", "bs", "defence", "leadership", "s", "wp", "fel"],
      comradeType: "guardsman",
      startingGear: [
        "Священные одеяния",
        "Священные писания",
        "Громкоговоритель"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Боевое построение и Владение оружием (Болтерное)", "Крепок верой"] },
        { label: "Оружие покаяния", count: 1, options: ["Болтер высшего качества", "Силовой меч хорошего качества и Болт-пистолет высшего качества"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Министорум («Щит Человечества»).</strong> Непреклонный предводитель кающихся грешников, ведущий хор фанатиков сквозь ураганный огонь под громогласные гимны искупления.</p>"
    },
    {
      slug: "adv-incinerant-priest",
      name: "Пламенный проповедник",
      book: "shield",
      page: "82",
      prerequisites: "Священник Министорума, веха 2500 ОО",
      aptitudes: ["ws", "ag", "offence", "social", "s", "wp", "fel"],
      comradeType: "guardsman",
      startingGear: ["Ряса Министорума", "Священные писания"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Заразительная отвага и Верный удар", "Осуждающая литания"] },
        { label: "Оружие очищения", count: 1, options: ["Потрошитель (Эвисцератор) хорошего качества", "Цепной меч хорошего качества и Ручной огнемёт хорошего качества", "Пирофорный наруч"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Министорум («Щит Человечества»).</strong> Неистовый факелоносец Имперской веры, выжигающий скверну святым прометием и ревущим цепным клинком.</p>"
    },
    {
      slug: "adv-prelate-at-arms",
      name: "Прелат-воин",
      book: "shield",
      page: "86",
      prerequisites: "Священник Министорума, веха 2500 ОО",
      aptitudes: ["ws", "t", "wp", "leadership", "offence", "fel"],
      comradeType: "guardsman",
      startingGear: [
        "Панцирный доспех штурмовика",
        "Священные писания",
        "Громкоговоритель"
      ],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Яростный натиск и Плечом к плечу", "Жажда отмщения"] },
        { label: "Оружие прелата", count: 1, options: ["Цепной топор «Гнев пуританина»", "Дробовик"] }
      ],
      description: "<p><strong>Продвинутая специальность Адептус Министорум («Щит Человечества»).</strong> Закованный в панцирь воинственный иерарх в первой шеренге штурма (при переходе по выбору игрока склонность «Сила Воли» может быть заменена на «Интеллект»).</p>"
    }
  ];

  return entries.map((s, idx) =>
    makeItemDoc({
      pack: "specialties",
      slug: s.slug,
      name: s.name,
      type: "specialty",
      img: "icons/svg/combat.svg",
      sort: startSort + idx * 100,
      system: {
        tier: "advanced",
        transitionCost: 0,
        startingXpBudget: 0,
        prerequisites: s.prerequisites,
        characteristicBonus: { key: "", amount: 0, choices: [] },
        aptitudes: s.aptitudes,
        woundsBase: 0,
        hasComrade: true,
        comradeType: s.comradeType,
        startingSkills: s.startingSkills ?? [],
        startingTalents: s.startingTalents ?? [],
        startingTraits: s.startingTraits ?? [],
        startingGear: s.startingGear ?? [],
        startingOrders: s.startingOrders ?? [],
        choiceGroups: s.choiceGroups ?? [],
        source: { book: s.book, page: s.page },
        description: s.description
      }
    })
  );
}

/**
 * Stage 5 Orders, Comrade/Specialist Advances, Riding Manoeuvres & Servitor Directives (`orders` pack):
 * - 51 Unique Advances from all 22 Advanced Specialties
 * - 13 General & Veteran Orders (Hammer Table 3-5)
 * - 9 Mounted Combat Manoeuvres / Riding Actions (Hammer Ch. III)
 * - 16 Specialist Orders (Shield Tables 3-5..3-8)
 * - 12 Servitor Directives (Shield Table 3-9)
 */
export function buildStage5OrderDocs(startSort = 4000) {
  const entries = [
    /* ====================================================================== */
    /*  1. HAMMER ADVANCED SPECIALTY COMRADE ADVANCES (20)                    */
    /* ====================================================================== */
    { slug: "two-against-the-odds", name: "Два бойца", book: "hammer", page: "44", orderType: "comrade", action: "passive", xpCost: 400, prerequisites: "Специальность: Боец", description: "<p>В контакте с товарищем враги не получают бонусов за численное превосходство против Бойца, а сам он сохраняет реакции даже застигнутым врасплох.</p>" },
    { slug: "watch-my-back", name: "Прикрой мне спину!", book: "hammer", page: "44", orderType: "comrade", action: "half", xpCost: 300, prerequisites: "Специальность: Боец", description: "<p>До начала следующего хода враги получают -10 к Ближнему бою по Бойцу, а Боец получает 1 дополнительную реакцию на Парирование или Уклонение.</p>" },
    { slug: "steady-hand", name: "Твёрдая рука", book: "hammer", page: "48", orderType: "comrade", action: "passive", xpCost: 300, prerequisites: "Специальность: Бомбист", description: "<p>В контакте с товарищем Бомбист уменьшает ступени провала на тестах взрывотехники («Технология») на свой Бонус Ловкости (до минимума 1).</p>" },
    { slug: "volatile-surprise", name: "Взрывной сюрприз", book: "hammer", page: "48", orderType: "comrade", action: "half", requiresCohesion: false, xpCost: 400, prerequisites: "Специальность: Бомбист", description: "<p>Бомбист посылает товарища заложить взрывчатку, проходя тест «Технологии» со штрафом -10 в точке нахождения товарища.</p>" },
    { slug: "born-leader", name: "Прирождённый лидер", book: "hammer", page: "52", orderType: "squad", action: "passive", requiresCohesion: false, xpCost: 400, prerequisites: "Специальность: Герой", description: "<p>Герой получает одного дополнительного товарища (можно приобретать до 4 раз).</p>" },
    { slug: "back-them-up", name: "Помоги ему!", book: "hammer", page: "52", orderType: "squad", action: "free", requiresCohesion: false, xpCost: 400, prerequisites: "Специальность: Герой", description: "<p>Герой временно прикомандировывает своих товарищей к другим персонажам отделения (+5 к их тестам против Страха и Подавления за каждого товарища).</p>" },
    { slug: "dig-in", name: "Окапывайся!", book: "hammer", page: "52", orderType: "squad", action: "free", requiresCohesion: false, requiresTest: true, skillKey: "command", characteristic: "fel", difficulty: "challenging", xpCost: 500, prerequisites: "Специальность: Герой", description: "<p>Средний (+0) тест «Командования»: товарищи сооружают укрытия (+4 Очка Брони укрытия для союзников в контакте с товарищами).</p>" },
    { slug: "flank-them", name: "Обходи их!", book: "hammer", page: "52", orderType: "squad", action: "free", requiresCohesion: false, requiresTest: true, skillKey: "command", characteristic: "fel", difficulty: "challenging", xpCost: 500, prerequisites: "Специальность: Герой", description: "<p>Средний (+0) тест «Командования»: товарищи заходят во фланг, давая отделению +10 к атакам и принуждая врагов к тесту подавления.</p>" },
    { slug: "mortar-strike", name: "Миномётный удар", book: "hammer", page: "56", orderType: "comrade", action: "full", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Мастер-артиллерист", description: "<p>Мастер-артиллерист ведёт навесной огонь из оружия товарища с закрытой позиции на расстоянии вокс-связи, используя собственные характеристики.</p>" },
    { slug: "artillery-signal", name: "Сигнал артиллерии", book: "hammer", page: "56", orderType: "comrade", action: "full", requiresTest: true, skillKey: "command", characteristic: "fel", difficulty: "difficult", xpCost: 600, prerequisites: "Специальность: Мастер-артиллерист", description: "<p>Раз за сцену товарищ выпускает сигнальную ракету, вызывая залп полковой артиллерии (3к10+10 В, ББ 6, Взрыв 10) по указанным координатам.</p>" },
    { slug: "sharpshooter-spotter", name: "Наводчик (Пехотный снайпер)", book: "hammer", page: "60", orderType: "comrade", action: "passive", xpCost: 300, prerequisites: "Специальность: Пехотный снайпер", description: "<p>В контакте с товарищем Пехотный снайпер получает бонусы от действия «Прицеливание», совершённого его товарищем.</p>" },
    { slug: "pinpoint-guidance", name: "Точное наведение", book: "hammer", page: "60", orderType: "comrade", action: "half", xpCost: 400, prerequisites: "Специальность: Пехотный снайпер", description: "<p>До конца хода любое стрелковое оружие Пехотного снайпера получает особенность «Точное» (или «Разящее (2)», если уже было Точным).</p>" },
    { slug: "rapid-intervention", name: "Быстрое вмешательство", book: "hammer", page: "64", orderType: "comrade", action: "half", requiresCohesion: false, requiresTest: true, skillKey: "medicae", characteristic: "int", difficulty: "routine", xpCost: 300, prerequisites: "Специальность: Полевой хирургеон", description: "<p>Рутинный (+20) тест «Медики»: товарищ стабилизирует раненого союзника, приостанавливая кровопотерю и эффекты смерти на время боя.</p>" },
    { slug: "its-not-as-bad", name: "Всё не так уж плохо...", book: "hammer", page: "64", orderType: "comrade", action: "full", requiresTest: true, skillKey: "medicae", characteristic: "int", difficulty: "difficult", xpCost: 600, prerequisites: "Специальность: Полевой хирургеон", description: "<p>Трудный (-10) тест «Медики» с помощью товарища позволяет пациенту временно игнорировать штрафы от критического урона до конца сцены.</p>" },
    { slug: "terrain-expert", name: "Землепроходец", book: "hammer", page: "68", orderType: "comrade", action: "passive", xpCost: 300, prerequisites: "Специальность: Разведчик", description: "<p>В контакте с товарищем Разведчик получает +10 к «Скрытности» и «Выживанию», а враги несут штраф -20 на выслеживание отряда.</p>" },
    { slug: "silent-ambush", name: "Бесшумная засада", book: "hammer", page: "68", orderType: "comrade", action: "half", xpCost: 400, prerequisites: "Специальность: Разведчик", description: "<p>В контакте с товарищем следующая рукопашная атака Разведчика по беззаботной цели бесшумна и наносит двойной Бонус Ловкости к урону.</p>" },
    { slug: "unblinking-watcher", name: "Недреманное око", book: "hammer", page: "72", orderType: "comrade", action: "passive", xpCost: 400, prerequisites: "Специальность: Страж", description: "<p>В контакте с товарищем действия «Контроль сектора» и «Огонь на подавление» Стража накрывают сектор 90° вместо обычных 45°.</p>" },
    { slug: "hammering-storm", name: "Беспощадный обстрел", book: "hammer", page: "72", orderType: "comrade", action: "full", xpCost: 500, prerequisites: "Специальность: Страж", description: "<p>Сосредоточенная очередь Стража и товарища увеличивает бронебойность оружия на +1 за каждое попадание по цели или укрытию.</p>" },
    { slug: "crack-manoeuvring", name: "Резкий разворот", book: "hammer", page: "76", orderType: "comrade", action: "passive", xpCost: 400, prerequisites: "Специальность: Танковый ас", description: "<p>Когда Танковый ас и его товарищ находятся в одной машине, водитель получает +10 ко всем тестам маневрирования и уклонения техники.</p>" },
    { slug: "line-up-the-shot", name: "Готовься к залпу!", book: "hammer", page: "76", orderType: "comrade", action: "half", xpCost: 400, prerequisites: "Специальность: Танковый ас", description: "<p>Наводка по целеуказанию товарища даёт всем бортовым стрелкам машины +10 к попаданию и +2 к бронебойности по выбранной цели до конца раунда.</p>" },

    /* ====================================================================== */
    /*  2. SHIELD ADVANCED SPECIALTY ADVANCES (31)                            */
    /* ====================================================================== */
    { slug: "integrated-weapon-systems", name: "Интегрированные оружейные системы", book: "shield", page: "40", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Багряный идеал", description: "<p>Одно выбранное основное или рукопашное оружие Багряного идеала навсегда переделывается в Интегрированное оружие, питающееся от конденсаторной катушки.</p>" },
    { slug: "target-lock", name: "Захват цели", book: "shield", page: "40", orderType: "servitorDirective", action: "full", requiresTest: true, skillKey: "techUse", characteristic: "int", difficulty: "challenging", xpCost: 600, prerequisites: "Специальность: Багряный идеал", description: "<p>Раз за сцену сервитор помечает цель: выстрел интегрированным оружием получает «Точное» и +2 × Бонус Интеллекта к урону.</p>" },
    { slug: "rite-of-synchronised-steel", name: "Ритуал синхронизированной стали", book: "shield", page: "44", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Великий зодчий", description: "<p>Подключившись к технике через БМУ, Великий зодчий использует свой Интеллект вместо Ловкости для всех тестов «Управления».</p>" },
    { slug: "stir-spirits-of-iron", name: "За работу, духи железа!", book: "shield", page: "44", orderType: "servitorDirective", action: "full", requiresTest: true, skillKey: "techUse", characteristic: "int", difficulty: "challenging", xpCost: 400, prerequisites: "Специальность: Великий зодчий", description: "<p>Средний (+0) тест «Технологии» в машине вместе с сервитором: временно даёт машине +5 м скорости, +4 брони или +10 к стрельбе орудий.</p>" },
    { slug: "redundant-systems", name: "Резервные системы", book: "shield", page: "48", orderType: "servitorDirective", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Машиновед-примас", description: "<p>Машиновед-примас получает дополнительного товарища-сервитора (можно приобретать число раз до Бонуса Интеллекта).</p>" },
    { slug: "coordination-algorithms", name: "Алгоритмы координации", book: "shield", page: "48", orderType: "servitorDirective", action: "passive", xpCost: 400, prerequisites: "Специальность: Машиновед-примас", description: "<p>Каждый дополнительный сервитор в контакте даёт ещё +5 к тестам «Технологии» и ускоряет полевой ремонт.</p>" },
    { slug: "machine-lord", name: "Властелин машин", book: "shield", page: "48", orderType: "servitorDirective", action: "half", requiresTest: true, skillKey: "techUse", characteristic: "int", difficulty: "challenging", xpCost: 600, prerequisites: "Специальность: Машиновед-примас", description: "<p>Средний (+0) тест «Технологии»: прямое управление позволяет нескольким сервиторам одновременно выполнить боевые директивы в один ход.</p>" },
    { slug: "improved-dexterity", name: "Хваткие пальцы", book: "shield", page: "52", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Башковитый", description: "<p>Башковитый использует основное, метательное и рукопашное оружие без штрафа «Неуклюжий» и может держать двуручное оружие людей в одной руке.</p>" },
    { slug: "enhanced-intellect", name: "Повышенный интеллект", book: "shield", page: "52", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Башковитый", description: "<p>Бонус +10 ко всем тестам «Командования» и «Запугивания» при руководстве как огринами, так и обычными гвардейцами.</p>" },
    { slug: "brutal-encouragement", name: "Захватывающая жестокость", book: "shield", page: "52", orderType: "comrade", action: "half", xpCost: 400, prerequisites: "Специальность: Башковитый", description: "<p>Радостный рёв товарища после сокрушительного удара Башковитого даёт союзникам +10 против Страха и Подавления до конца следующего хода.</p>" },
    { slug: "escalating-rage", name: "Закипающий гнев", book: "shield", page: "56", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 400, prerequisites: "Специальность: Вышибала", description: "<p>Когда союзник в 10 м получает критический урон, Вышибала в неистовстве увеличивает «Сверхъестественную Силу» и «Выносливость» на +1 до конца боя.</p>" },
    { slug: "shattering-blow", name: "Бешеный удар", book: "shield", page: "56", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 600, prerequisites: "Специальность: Вышибала", description: "<p>Праведный гнев Вышибалы в ближнем бою накрывает ударной волной все цели вокруг в радиусе Бонуса Силы метров (1к10 + БС У).</p>" },
    { slug: "ballistic-fury", name: "Бешеный стрелок", book: "shield", page: "60", orderType: "comrade", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Пушкарь", description: "<p>Пушкарь может стрелять из любого тяжёлого оружия без «Огриноустойчивого» (игнорируя «Неуклюжий»), но при осечке рискует повредить оружие в кулаках.</p>" },
    { slug: "guiding-fire", name: "Направляющий огонь", book: "shield", page: "60", orderType: "comrade", action: "full", xpCost: 500, prerequisites: "Специальность: Пушкарь", description: "<p>Товарищ трассерами помечает цель: до конца хода Пушкарь удваивает число ступеней успеха при стрельбе очередью по этой цели.</p>" },
    { slug: "countersnipe", name: "Контрснайпер", book: "shield", page: "64", orderType: "comrade", action: "full", xpCost: 300, prerequisites: "Специальность: Парень не промах", description: "<p>Товарищ засекает вспышки выстрелов: до следующего хода снайпер может потратить Реакцию на ответный выстрел по стрелявшему врагу.</p>" },
    { slug: "weak-spot", name: "Слабое место", book: "shield", page: "64", orderType: "comrade", action: "full", xpCost: 400, prerequisites: "Специальность: Парень не промах", description: "<p>Пристрелочный выстрел товарища скалывает броню: объявленный выстрел снайпера в этом ходу получает +Бонус Восприятия к Бронебойности.</p>" },
    { slug: "convenient-distraction", name: "Своевременное отвлечение", book: "shield", page: "68", orderType: "comrade", action: "half", requiresTest: true, skillKey: "stealth", characteristic: "ag", difficulty: "challenging", xpCost: 500, prerequisites: "Специальность: Следопыт", description: "<p>Товарищ отвлекает врагов в 10 м: при успехе состязательной «Скрытности» враги считаются беззаботными для следующей атаки Следопыта.</p>" },
    { slug: "blatant-theft", name: "Наглый воришка", book: "shield", page: "68", orderType: "comrade", action: "half", requiresTest: true, skillKey: "sleightOfHand", characteristic: "ag", difficulty: "challenging", xpCost: 300, prerequisites: "Специальность: Следопыт", description: "<p>Подельник отвлекает цель в 3 м, позволяя Следопыту незаметно срезать гранату, магазин или кошель состязательной «Ловкостью рук» (+20).</p>" },
    { slug: "notorious-pilferer", name: "Полные карманы краденого", book: "shield", page: "68", orderType: "comrade", action: "full", xpCost: 400, prerequisites: "Специальность: Следопыт", description: "<p>Раз за сессию товарищ Следопыта достаёт из бездонных карманов любой неучтённый предмет доступности «Обычный» или выше.</p>" },
    { slug: "helping-hands", name: "Руки помощи", book: "shield", page: "72", orderType: "squad", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Шеф", description: "<p>Шеф получает дополнительного товарища-ратлинга (можно приобретать число раз до Бонуса Товарищества).</p>" },
    { slug: "bravado-and-bluster", name: "Хвастовство и бравада", book: "shield", page: "72", orderType: "comrade", action: "passive", xpCost: 500, prerequisites: "Специальность: Шеф", description: "<p>Каждый помогающий товарищ даёт Шефу +10 к тестам «Обаяния», «Обмана», «Торговли» и «Запугивания».</p>" },
    { slug: "feigned-flank", name: "Ложный обход", book: "shield", page: "72", orderType: "squad", action: "free", requiresTest: true, skillKey: "deceive", characteristic: "fel", difficulty: "difficult", xpCost: 300, prerequisites: "Специальность: Шеф", description: "<p>В начале боя ватага товарищей поднимает шум на фланге (+10 к Обману за каждого товарища), заставляя врагов развернуться от основного удара.</p>" },
    { slug: "walking-archive", name: "Ходячая библиотека", book: "shield", page: "76", orderType: "comrade", action: "passive", xpCost: 400, prerequisites: "Специальность: Пастырь-эрудит", description: "<p>С помощью товарища-служки Пастырь-эрудит получает +20 ко всем тестам «Языка», «Обыденного», «Учёного» и «Запретного знания».</p>" },
    { slug: "record-keeper", name: "Архивариус", book: "shield", page: "76", orderType: "comrade", action: "passive", xpCost: 300, prerequisites: "Специальность: Пастырь-эрудит", description: "<p>Бонус +20 ко всем тестам Интеллекта при припоминании фактов талантом «Мнемоник» в присутствии товарища.</p>" },
    { slug: "know-the-heretic", name: "Знай еретика, убей еретика!", book: "shield", page: "76", orderType: "squad", action: "full", requiresTest: true, skillKey: "scholasticLore", characteristic: "int", difficulty: "hard", xpCost: 500, prerequisites: "Специальность: Пастырь-эрудит", description: "<p>Раз за сцену сложный (-20) тест Знания о враге даёт всему отделению талант «Ненависть» и +2 к урону против этого вида врагов до конца боя.</p>" },
    { slug: "gather-the-penitents", name: "Пастырь грешников", book: "shield", page: "80", orderType: "squad", action: "passive", requiresCohesion: false, xpCost: 300, prerequisites: "Специальность: Песнопевец покаяний", description: "<p>Песнопевец покаяний получает дополнительного товарища-кающегося (можно приобретать число раз до Бонуса Товарищества).</p>" },
    { slug: "annihilate-them", name: "Уничтожить их!", book: "shield", page: "80", orderType: "squad", action: "full", requiresTest: true, skillKey: "command", characteristic: "fel", difficulty: "difficult", xpCost: 500, prerequisites: "Специальность: Песнопевец покаяний", description: "<p>Трудный (-10) тест «Командования» (+10 за каждого товарища в хоре): атаки Песнопевца и союзников получают «Разрывное» до конца следующего хода.</p>" },
    { slug: "brimstone-rhetoric", name: "Пламенная риторика", book: "shield", page: "84", orderType: "comrade", action: "passive", xpCost: 400, prerequisites: "Специальность: Пламенный проповедник", description: "<p>Союзники в контакте с товарищем проповедника добавляют +2 к критическому урону огненным, цепным и освящённым оружием.</p>" },
    { slug: "blazing-exemplar", name: "Сияющий образец", book: "shield", page: "84", orderType: "comrade", action: "half", xpCost: 300, prerequisites: "Специальность: Пламенный проповедник", description: "<p>Если проповедник вызывает праведный гнев в этом ходу, все союзники в контакте с его товарищем получают праведный гнев на 9–10 до конца следующего хода.</p>" },
    { slug: "do-not-falter", name: "Не трусить!", book: "shield", page: "88", orderType: "comrade", action: "half", xpCost: 300, prerequisites: "Специальность: Прелат-воин", description: "<p>При применении «Вдохновления» Прелатом-воином все воодушевлённые союзники получают временные раны и иммунитет к Подавлению на 1 раунд.</p>" },
    { slug: "pietys-reward", name: "Воздаяние благочестивому", book: "shield", page: "88", orderType: "comrade", action: "passive", xpCost: 300, prerequisites: "Специальность: Прелат-воин", description: "<p>Когда видимый союзник тратит Очко Судьбы, Прелат-воин сложным (-20) тестом «Командования» дарует ему бонус +10 ко всем тестам на следующий ход.</p>" },

    /* ====================================================================== */
    /*  3. HAMMER TABLE 3-5 — 13 General & Veteran Orders                     */
    /*     (tier: 1 => 300/450/900 XP; tier: 2 Veteran => 400/600/1200 XP)    */
    /* ====================================================================== */
    { slug: "forward-to-glory", name: "Вперёд, к славе!", book: "hammer", page: "95", orderType: "comrade", action: "free", tier: 1, aptitude1: "fel", aptitude2: "offence", xpCost: 0, prerequisites: "Заразительная отвага", description: "<p>Товарищ устремляется в атаку вместе с персонажем, добавляя дополнительно +10 к Ближнему бою и +2 к урону при Натиске.</p>" },
    { slug: "bail-me-out", name: "Выручай!", book: "hammer", page: "95", orderType: "comrade", action: "free", tier: 2, aptitude1: "ws", aptitude2: "defence", xpCost: 0, prerequisites: "Товарищ-ветеран", description: "<p>Ветеранский приказ: товарищ-ветеран выдёргивает персонажа из-под удара, позволяя перебросить проваленный тест Уклонения или Парирования.</p>" },
    { slug: "eyes-open", name: "Не спать!", book: "hammer", page: "95", orderType: "squad", action: "free", tier: 1, aptitude1: "per", aptitude2: "fieldcraft", requiresCohesion: false, xpCost: 0, prerequisites: "Боевое чутьё", description: "<p>Общий приказ: предупреждение о засаде позволяет союзникам и товарищам действовать нормально в раунде внезапности при успешном тесте Бдительности.</p>" },
    { slug: "distracting-strike", name: "Отвлекающий удар", book: "hammer", page: "96", orderType: "comrade", action: "half", tier: 1, aptitude1: "ws", aptitude2: "offence", xpCost: 0, prerequisites: "Плечом к плечу", description: "<p>Ложный выпад товарища позволяет персонажу совершить действие «Финт» в качестве Свободного действия в этом ходу.</p>" },
    { slug: "keep-firing", name: "Пали без остановки!", book: "hammer", page: "96", orderType: "comrade", action: "full", tier: 1, aptitude1: "bs", aptitude2: "leadership", xpCost: 0, prerequisites: "Командование +10, Залп лазганов", description: "<p>Концентрированный шквальный огонь с товарищем накладывает дополнительный штраф -20 на тест Подавления огнём у противника.</p>" },
    { slug: "patch-me-up", name: "Подлатай меня", book: "hammer", page: "96", orderType: "comrade", action: "half", tier: 2, aptitude1: "general", aptitude2: "knowledge", xpCost: 0, prerequisites: "Товарищ-ветеран", description: "<p>Ветеранский приказ: товарищ-ветеран немедленно перетягивает рану персонажа жгутом, останавливая эффект «Кровопотери».</p>" },
    { slug: "play-dead", name: "Прикинься мёртвым!", book: "hammer", page: "96", orderType: "comrade", action: "full", tier: 1, aptitude1: "general", aptitude2: "social", xpCost: 0, prerequisites: "Обман", description: "<p>Товарищ падает и правдоподобно притворяется убитым (используя «Обман» персонажа против «Бдительности» врагов), избегая обстрела.</p>" },
    { slug: "decoy-order", name: "Приманка", book: "hammer", page: "96", orderType: "comrade", action: "half", tier: 1, aptitude1: "fel", aptitude2: "leadership", xpCost: 0, prerequisites: "Аура власти", description: "<p>Товарищ отвлекает огонь врага на себя из укрытия, накладывая на противников штраф -10 на атаки по самому персонажу до следующего хода.</p>" },
    { slug: "stand-watch", name: "Стой на страже", book: "hammer", page: "97", orderType: "comrade", action: "full", tier: 1, aptitude1: "per", aptitude2: "defence", xpCost: 0, prerequisites: "Неусыпный страж", description: "<p>Товарищ берёт сектор на прицел: персонаж получает +20 к Бдительности против обхода с фланга и может немедленно развернуться к угрозе.</p>" },
    { slug: "tactical-withdrawal", name: "Тактическое отступление", book: "hammer", page: "97", orderType: "squad", action: "free", tier: 1, aptitude1: "int", aptitude2: "leadership", requiresCohesion: false, requiresTest: true, skillKey: "command", characteristic: "fel", difficulty: "challenging", xpCost: 0, prerequisites: "Боевое построение", description: "<p>Общий приказ: средний (+0) тест «Командования» позволяет всему отделению организованно выйти из ближнего боя без свободных ударов врага.</p>" },
    { slug: "bring-it-down", name: "Убьём эту хрень!", book: "hammer", page: "97", orderType: "comrade", action: "full", tier: 2, aptitude1: "per", aptitude2: "finesse", xpCost: 0, prerequisites: "Меткий выстрел, Товарищ-ветеран", description: "<p>Ветеранский приказ: при совместном огне по цели Размера (5) и выше оружие персонажа получает +2 к урону и +2 к Бронебойности.</p>" },
    { slug: "push-through-it", name: "Через «не могу»!", book: "hammer", page: "97", orderType: "comrade", action: "half", tier: 2, aptitude1: "fel", aptitude2: "social", xpCost: 0, prerequisites: "Товарищ-ветеран", description: "<p>Ветеранский приказ: товарищ-ветеран превозмогает ранение и боль, игнорируя ограничения скорости передвижения и бега до конца сцены.</p>" },
    { slug: "breach-and-clear", name: "Штурм помещения", book: "hammer", page: "97", orderType: "comrade", action: "half", tier: 2, aptitude1: "ag", aptitude2: "offence", xpCost: 0, prerequisites: "Товарищ-ветеран", description: "<p>Ветеранский приказ: при врывании в комнату или бункер товарищ-ветеран прикрывает мёртвые зоны (+10 к Инициативе и атаке, отмена «Контроля сектора» у одного врага).</p>" },

    /* ====================================================================== */
    /*  4. HAMMER CH. III — 9 Mounted Combat Manoeuvres (granted free rules)  */
    /* ====================================================================== */
    { slug: "mount-evasive-riding", name: "Верховой манёвр: Вольтижировка", book: "hammer", page: "124", orderType: "comrade", action: "full", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "challenging", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Средний (+0) тест «Выживания»: скакун петляет на полном скаку; враги получают штраф -20 (-10 за доп. ступени успеха) на стрельбу по всаднику и зверю.</p>" },
    { slug: "mount-soaring-leap", name: "Верховой манёвр: Высокий прыжок", book: "hammer", page: "124", orderType: "comrade", action: "full", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "challenging", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Средний (+0) тест «Выживания»: скакун перепрыгивает траншею, баррикаду или строй пехоты на дистанцию Бонуса Силы скакуна метров.</p>" },
    { slug: "mount-gallop", name: "Верховой манёвр: Галоп", book: "hammer", page: "124", orderType: "comrade", action: "full", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "difficult", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Трудный (-10) тест «Выживания»: скакун несётся со скоростью Бега + Бонус Ловкости метров за каждую дополнительную ступень успеха.</p>" },
    { slug: "mount-dismount", name: "Верховой манёвр: Оседлать / Спешиться", book: "hammer", page: "125", orderType: "comrade", action: "full", xpCost: 0, grantedFree: true, prerequisites: "Боевой скакун", description: "<p>Взобраться в седло или спешиться за Полное действие (или Частичное с талантом «Искусный наездник»).</p>" },
    { slug: "mount-rearing-strike", name: "Верховой манёвр: Отработанный удар", book: "hammer", page: "125", orderType: "comrade", action: "half", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "challenging", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Средний (+0) тест «Выживания»: всадник поднимает зверя на дыбы, заставляя скакуна нанести удар копытами, клыками или рогами.</p>" },
    { slug: "mount-sidestep", name: "Верховой манёвр: Отскок", book: "hammer", page: "125", orderType: "comrade", action: "reaction", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "arduous", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Реакция: напряжённый (-40, или -20 с «Искусным наездником») тест «Выживания» позволяет увести и всадника, и скакуна из-под атаки и сместиться на 2 м.</p>" },
    { slug: "mount-canter", name: "Верховой манёвр: Рысь", book: "hammer", page: "125", orderType: "comrade", action: "half", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Ровный аллюр на Частичное или Полное перемещение скакуна без штрафов на стрельбу у опытного кавалериста.</p>" },
    { slug: "mount-crushing-charge", name: "Верховой манёвр: Сокрушительный натиск", book: "hammer", page: "125", orderType: "comrade", action: "full", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "challenging", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Таранная кавалерийская атака (+20 к ББ, Бонус Силы скакуна добавляется к урону оружия ближнего боя всадника вместо его собственного БС!).</p>" },
    { slug: "mount-strike-and-fade", name: "Верховой манёвр: Ударь и отступай", book: "hammer", page: "126", orderType: "comrade", action: "full", requiresTest: true, skillKey: "survival", characteristic: "per", difficulty: "difficult", xpCost: 0, grantedFree: true, prerequisites: "Верхом на скакуне", description: "<p>Трудный (-10) тест «Выживания»: всадник проносится мимо цели на полной скорости, рубит с седла и выходит из боя без свободных атак врага.</p>" },

    /* ====================================================================== */
    /*  5. SHIELD TABLES 3-5..3-8 — 16 Specialist Orders                      */
    /* ====================================================================== */
    // Tech-Priest Orders (Table 3-5)
    { slug: "shield-burning-chariot", name: "Защити колесницу полыхающую", book: "shield", page: "91", orderType: "comrade", action: "full", tier: 1, aptitude1: "int", aptitude2: "tech", xpCost: 0, prerequisites: "Адептус Механикус, Технология +10", description: "<p>Товарищ или сервитор бросается сбивать пламя внутри боевой машины, туша пожар без траты действий самим Машиноведом.</p>" },
    { slug: "unlock-machine-secrets", name: "Раскрой тайны Машины", book: "shield", page: "91", orderType: "comrade", action: "full", tier: 1, aptitude1: "int", aptitude2: "tech", xpCost: 0, prerequisites: "Адептус Механикус, Обыденное знание (Адептус Механикус) +20, Запретное знание (Археотех)", description: "<p>Совместный техноритуал с товарищем даёт +20 к изучению и активации древнего археотеха или ксеноустройств.</p>" },
    { slug: "appease-machine-spirits", name: "Уважь машинных духов", book: "shield", page: "91", orderType: "comrade", action: "half", tier: 1, aptitude1: "int", aptitude2: "tech", xpCost: 0, prerequisites: "Обыденное знание (Адептус Механикус), Технология +10", description: "<p>Товарищ воскуряет благовония и читает кантики, давая +10 и +1 ступень успеха к следующему тесту «Технологии» персонажа.</p>" },
    { slug: "honour-thy-weapon", name: "Чти оружие своё", book: "shield", page: "91", orderType: "comrade", action: "half", tier: 1, aptitude1: "bs", aptitude2: "tech", xpCost: 0, prerequisites: "Обыденное знание (Адептус Механикус, Техника)", description: "<p>Товарищ мгновенно устраняет Осечку и перезаряжает оружие в руках персонажа.</p>" },

    // Ministorum Priest Orders (Table 3-6)
    { slug: "let-the-creed-resound", name: "Да звучит молитва!", book: "shield", page: "92", orderType: "squad", action: "passive", tier: 1, aptitude1: "fel", aptitude2: "leadership", requiresCohesion: false, xpCost: 0, prerequisites: "Священник Министорума, Командование +10", description: "<p>Товарищ вторит проповеди священника, удваивая радиус всех его способностей «Командования», «Вдохновления» и общих приказов.</p>" },
    { slug: "await-not-death", name: "Не ждите смерти!", book: "shield", page: "92", orderType: "squad", action: "free", tier: 1, aptitude1: "fel", aptitude2: "leadership", requiresCohesion: false, xpCost: 0, prerequisites: "Священник Министорума, Командование +10", description: "<p>Общий приказ: охваченные религиозным экстазом товарищи отделения закрывают грудью своих персонажей от смертельных попаданий до конца раунда.</p>" },
    { slug: "fear-not-the-foe", name: "Не страшитесь врага!", book: "shield", page: "92", orderType: "squad", action: "free", tier: 1, aptitude1: "fel", aptitude2: "leadership", requiresCohesion: false, xpCost: 0, prerequisites: "Священник Министорума или 10+ очков безумия", description: "<p>Общий приказ: пламенный гимн немедленно выводит всех товарищей отделения из состояния Подавления огнём и Страха.</p>" },
    { slug: "purge-with-flame", name: "Очистить огнём!", book: "shield", page: "92", orderType: "comrade", action: "full", tier: 1, aptitude1: "bs", aptitude2: "offence", xpCost: 0, prerequisites: "Учёное знание (Имперская вера), Владение оружием (Зажигательное)", description: "<p>Товарищ подаёт прометий под давлением: дистанция огнемёта персонажа увеличивается на +10 м, а враги получают -10 на Ловкость против возгорания.</p>" },

    // Ogryn Orders (Table 3-7)
    { slug: "keep-shootin", name: "Жми на спуск!", book: "shield", page: "93", orderType: "comrade", action: "half", tier: 1, aptitude1: "bs", aptitude2: "offence", xpCost: 0, prerequisites: "Сила 35, товарищ-огрин", description: "<p>Товарищ-огрин обрушивает на врага оглушительный шквал стрельбы, добавляя +10 к Дальнему бою и накладывая штраф -10 на Подавление у целей.</p>" },
    { slug: "clobber-em", name: "Колошмать его!", book: "shield", page: "93", orderType: "comrade", action: "half", tier: 1, aptitude1: "ws", aptitude2: "offence", xpCost: 0, prerequisites: "Огрин, товарищ-огрин, Неистовство", description: "<p>Два огрина одновременно крушат одну цель в рукопашной: +10 к ББ и дополнительно +4 к урону.</p>" },
    { slug: "get-behind-me", name: "Прячься за меня!", book: "shield", page: "93", orderType: "comrade", action: "half", tier: 1, aptitude1: "t", aptitude2: "defence", xpCost: 0, prerequisites: "Выносливость 50, Огрин, товарищ не-огрин", description: "<p>Могучий Огрин заслоняет маленького товарища своим телом, предоставляя ему укрытие с Очками Брони равными Бонусу Выносливости Огрина.</p>" },
    { slug: "knock-em-down", name: "Свали его!", book: "shield", page: "93", orderType: "comrade", action: "half", tier: 1, aptitude1: "s", aptitude2: "offence", xpCost: 0, prerequisites: "Сила 45, Огрин", description: "<p>Товарищ-огрин с разбегу сбивает противника с ног (цель проходит трудный -10 тест Силы или падает ничком).</p>" },

    // Ratling Orders (Table 3-8)
    { slug: "eyes-on-target", name: "Вижу врага!", book: "shield", page: "94", orderType: "squad", action: "free", tier: 1, aptitude1: "per", aptitude2: "fieldcraft", requiresCohesion: false, xpCost: 0, prerequisites: "Восприятие 40, Ратлинг", description: "<p>Общий приказ: зоркий Ратлинг предупреждает всё отделение о скрытом противнике, отменяя его маскировку и бонусы внезапности.</p>" },
    { slug: "throw-em-off-balance", name: "Выведем его из равновесия!", book: "shield", page: "94", orderType: "comrade", action: "half", tier: 1, aptitude1: "ag", aptitude2: "finesse", xpCost: 0, prerequisites: "Ловкость 40, товарищ-ратлинг", description: "<p>Товарищ-ратлинг метким выстрелом сбивает шаг цели: при ранении противник проходит тест Выносливости или оказывается Оглушён на 1 раунд.</p>" },
    { slug: "never-know-what-hit-em", name: "Они никогда не узнают, что убило их!", book: "shield", page: "94", orderType: "comrade", action: "half", tier: 1, aptitude1: "ag", aptitude2: "fieldcraft", xpCost: 0, prerequisites: "Ратлинг, товарищ-ратлинг, Скрытность +10", description: "<p>Товарищ маскирует вспышку и эхо выстрела: снайпер остаётся полностью незамеченным даже после результативной стрельбы.</p>" },
    { slug: "range-elevation-windage", name: "Расстояние, высота, поправка на ветер?", book: "shield", page: "94", orderType: "comrade", action: "full", tier: 1, aptitude1: "bs", aptitude2: "fieldcraft", xpCost: 0, prerequisites: "Восприятие 35, товарищ-ратлинг", description: "<p>Баллистический расчёт товарища-ратлинга отменяет все штрафы за дистанцию и ветер и добавляет +10 к одиночному выстрелу.</p>" },

    /* ====================================================================== */
    /*  6. SHIELD TABLE 3-9 — 12 Servitor Directives                          */
    /* ====================================================================== */
    { slug: "directive-emergency-overdrive", name: "Директива: Аварийная перегрузка", book: "shield", page: "95", orderType: "servitorDirective", action: "full", tier: 1, aptitude1: "int", aptitude2: "tech", xpCost: 0, prerequisites: "Товарищ-сервитор, Технология +10", description: "<p>Сервитор перегружает контуры жизнеобеспечения, временно игнорируя штрафы от ранений и удваивая силовые показатели до конца сцены.</p>" },
    { slug: "directive-combat-mnemo-analysis", name: "Директива: Боевой мнемоанализ", book: "shield", page: "95", orderType: "servitorDirective", action: "full", tier: 1, aptitude1: "per", aptitude2: "knowledge", xpCost: 0, prerequisites: "Товарищ-сервитор, Проницательность +10", description: "<p>Когитатор сервитора просчитывает траектории врага, давая хозяину +10 к Уклонению/Парированию и атакам по изученной цели.</p>" },
    { slug: "directive-incendiary-purge", name: "Директива: Инициация огненной зачистки", book: "shield", page: "95", orderType: "servitorDirective", action: "half", tier: 0, aptitude1: "general", aptitude2: "general", xpCost: 0, grantedFree: true, prerequisites: "Стрелковый сервитор «Инсендио» (базовая)", description: "<p>Базовая директива «Инсендио»: сервитор выпускает струю пламени из встроенного огнемёта (20 м, 1к10+4 Э, ББ 2, Огненное, Распыляющее).</p>" },
    { slug: "directive-heavy-suppression", name: "Директива: Плотный заградительный огонь", book: "shield", page: "96", orderType: "servitorDirective", action: "full", tier: 1, aptitude1: "bs", aptitude2: "offence", xpCost: 0, prerequisites: "Стрелковый сервитор юпитерской модели", description: "<p>Улучшенная директива: юпитерский сервитор ведёт огонь на подавление (-20 к СВ врагов) в секторе 45° из главного калибра.</p>" },
    { slug: "directive-heavy-offensive-fire", name: "Директива: Плотный наступательный огонь", book: "shield", page: "96", orderType: "servitorDirective", action: "full", tier: 0, aptitude1: "general", aptitude2: "general", xpCost: 0, grantedFree: true, prerequisites: "Стрелковый сервитор юпитерской модели (базовая)", description: "<p>Базовая директива юпитерской модели: сервитор открывает огонь на поражение из интегрированного тяжёлого орудия (ДБ 40, или 55 у Преторианца).</p>" },
    { slug: "directive-bastion-protocols", name: "Директива: Протоколы «Бастион»", book: "shield", page: "96", orderType: "servitorDirective", action: "half", tier: 1, aptitude1: "int", aptitude2: "defence", xpCost: 0, prerequisites: "Товарищ-сервитор", description: "<p>Сервитор встаёт живым бронещитом перед техножрецом, перехватывая направленные в хозяина дистанционные и рукопашные попадания.</p>" },
    { slug: "directive-armour-degradation", name: "Директива: Протоколы снижения брони", book: "shield", page: "96", orderType: "servitorDirective", action: "half", tier: 1, aptitude1: "ws", aptitude2: "offence", xpCost: 0, prerequisites: "Шахтёрский сервитор модели Станков", description: "<p>Улучшенная директива: алмазные буры сервитора вгрызаются в панцирь врага, увеличивая Бронебойность атак хозяина на +4 и скалывая 1к5 брони.</p>" },
    { slug: "directive-obstacle-clearance", name: "Директива: Процедура устранения преград", book: "shield", page: "96", orderType: "servitorDirective", action: "full", tier: 0, aptitude1: "general", aptitude2: "general", xpCost: 0, grantedFree: true, prerequisites: "Шахтёрский сервитор модели Станков (базовая)", description: "<p>Базовая директива шахтёрского сервитора: адамантиевые буры проделывают проход в каменной или пласталевой стене.</p>" },
    { slug: "directive-precision-bombardment", name: "Директива: Совершение высокоточного обстрела", book: "shield", page: "97", orderType: "servitorDirective", action: "full", tier: 1, aptitude1: "bs", aptitude2: "finesse", xpCost: 0, prerequisites: "Стрелковый сервитор юпитерской модели", description: "<p>Улучшенная директива: когитаторная наводка даёт юпитерскому сервитору +10 к ДБ и отменяет штраф стрельбы по целям в укрытии или ближнем бою.</p>" },
    { slug: "directive-gladius-ultra", name: "Директива: Схема атаки «Гладиус Ультра»", book: "shield", page: "97", orderType: "servitorDirective", action: "half", tier: 0, aptitude1: "general", aptitude2: "general", xpCost: 0, grantedFree: true, prerequisites: "Боевой сервитор «Клипей» (базовая)", description: "<p>Базовая директива «Клипея»: сервитор разит врага встроенным силовым электрогладием (ББ 45, 1к10+10 Э, ББ 5, Силовое поле, Шоковое).</p>" },
    { slug: "directive-pugnis-furioso", name: "Директива: Схема атаки «Пугнис Фуриозо»", book: "shield", page: "97", orderType: "servitorDirective", action: "half", tier: 0, aptitude1: "general", aptitude2: "general", xpCost: 0, grantedFree: true, prerequisites: "Боевой сервитор «Пугнис» (базовая)", description: "<p>Базовая директива «Пугниса»: сервитор обрушивает на противника град ударов парными сервокулаками (2к10+6 У, ББ 6).</p>" },
    { slug: "directive-interception", name: "Директива: Схема маневрирования «Перехват»", book: "shield", page: "97", orderType: "servitorDirective", action: "full", tier: 1, aptitude1: "ws", aptitude2: "defence", xpCost: 0, prerequisites: "Боевой сервитор «Клипей»", description: "<p>Улучшенная директива: «Клипей» перехватывает любого врага, пытающегося совершить Натиск на хозяина, останавливая его контрударом электрогладия.</p>" }
  ];

  return entries.map((o, idx) =>
    makeItemDoc({
      pack: "orders",
      slug: o.slug,
      name: o.name,
      type: "order",
      img: o.orderType === "servitorDirective" ? "icons/svg/gears.svg" : "icons/svg/horn.svg",
      sort: startSort + idx * 100,
      system: {
        orderType: o.orderType ?? "comrade",
        action: o.action ?? "half",
        tier: o.tier ?? 0,
        aptitude1: o.aptitude1 ?? "leadership",
        aptitude2: o.aptitude2 ?? "general",
        requiresCohesion: o.requiresCohesion ?? true,
        requiresTest: Boolean(o.requiresTest),
        skillKey: o.skillKey ?? "command",
        characteristic: o.characteristic ?? "fel",
        difficulty: o.difficulty ?? "challenging",
        xpCost: o.xpCost ?? 300,
        prerequisites: o.prerequisites ?? "",
        active: false,
        grantedFree: Boolean(o.grantedFree),
        xpPaid: null,
        source: { book: o.book, page: o.page },
        description: o.description
      }
    })
  );
}
