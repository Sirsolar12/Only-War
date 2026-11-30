import { makeItemDoc } from "../pack-helpers.mjs";

const ZERO_CHARS = () => ({ ws: 0, bs: 0, s: 0, t: 0, ag: 0, int: 0, per: 0, wp: 0, fel: 0 });
const chars = (patch = {}) => ({ ...ZERO_CHARS(), ...patch });

/* ========================================================================== */
/*  1. STAGE 6 REGIMENT OPTIONS (`regiment-options` pack — 11 entries)        */
/* ========================================================================== */

export function buildStage6RegimentOptionDocs(startSort = 14000) {
  const entries = [
    // --- Chapter III, Table 3-1: 8 Commanding Officers ---
    {
      slug: "commander-ascetic",
      name: "Аскет",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 2,
      skills: ["Выживание"],
      talents: ["Крепкое телосложение"],
      description: "<p><strong>Суровый быт:</strong> командующий презирает излишества и делит лишения с рядовыми бойцами. Личный состав закалён голодом и стужей: полк получает умение «Выживание», бонус +10 к тестам Стойкости против лишений, но штраф −10 на запросы предметов роскоши и комфорта.</p>"
    },
    {
      slug: "commander-old-army",
      name: "Военная косточка",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 2,
      skills: ["Обыденное знание (Имперская Гвардия)", "Обыденное знание (Война)"],
      talents: ["Боевое построение"],
      description: "<p><strong>Потомственный офицер:</strong> командир вырос в армейских традициях и безукоризненно чтит устав. Гвардейцы получают талант «Боевое построение» и умения «Обыденное знание (Имперская Гвардия)» и «Обыденное знание (Война)».</p>"
    },
    {
      slug: "commander-beast",
      name: "Зверь",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 1,
      skills: ["Запугивание"],
      talents: ["Сопротивляемость (Страх)"],
      description: "<p><strong>Страшнее врага:</strong> свирепый командир держит полк в железном кулаке жестоких расправ. Солдаты боятся гнева собственного полковника сильнее любого ксеноса: получают «Запугивание» и «Сопротивляемость (Страх)», но страдают от −10 при общении с военными властями вне полка.</p>"
    },
    {
      slug: "commander-embezzler",
      name: "Казнокрад",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 0,
      skills: ["Торговля", "Обман"],
      talents: [],
      description: "<p><strong>Рука руку моет (0 очков):</strong> командир нечист на руку и торгует казённым имуществом, вынуждая бойцов крутиться самим. Гвардейцы получают «Торговлю» и «Обман», но базовые официальные тесты Снабжения получают штраф −5 (зато +10 на подпольный обмен и чёрный рынок).</p>"
    },
    {
      slug: "commander-patron",
      name: "Меценат",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 2,
      skills: ["Обаяние"],
      talents: ["Связи (Аристократия)"],
      kitPointsBonus: 2,
      description: "<p><strong>Покровитель полка:</strong> богатый и влиятельный полковник тратит личные средства и связи на образцовое оснащение своего полка и содержание летописцев. Полк получает «Обаяние», «Связи (Аристократия)» и +2 бонусных очка стандартного набора.</p>"
    },
    {
      slug: "commander-pedant",
      name: "Педант",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 1,
      skills: ["Логика", "Обыденное знание (Администратум)"],
      talents: [],
      description: "<p><strong>Буква устава:</strong> каждый патрон, пуговица и рапорт в полку учтены в трёх экземплярах. Бойцы получают «Логику» и «Обыденное знание (Администратум)», а также бонус +5 к плановым проверкам Снабжения при строгом соблюдении процедур.</p>"
    },
    {
      slug: "commander-choosy",
      name: "Переборчивый",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 2,
      characteristicChoices: [{ amount: 2, count: 1, options: ["ws", "bs", "t", "wp"] }],
      talents: ["Ухо востро"],
      description: "<p><strong>Строгий отбор:</strong> командир лично отсеивает слабых новобранцев, оставляя в строю только отборных солдат (+2 к одной выбранной характеристике и повышенные требования к выучке).</p>"
    },
    {
      slug: "commander-zealot-saint",
      name: "Святоша",
      book: "brothers",
      page: "62",
      optionType: "commandingOfficer",
      cost: 2,
      skills: ["Обыденное знание (Имперская вера)", "Обыденное знание (Экклезиархия)"],
      talents: ["Ненависть (Еретики)"],
      description: "<p><strong>Благочестивое рвение:</strong> день полка начинается и заканчивается совместными молитвами Богу-Императору. Бойцы получают знания Имперской веры и Экклезиархии, а также талант «Ненависть (Еретики)».</p>"
    },

    // --- Chapter III: Chemical Protection Regiment Type ---
    {
      slug: "chem-protection-regiment",
      name: "Полк химической защиты",
      book: "brothers",
      page: "63",
      optionType: "regimentType",
      cost: 4,
      characteristicModifiers: chars({ t: 3, ws: -3 }),
      skills: ["Выживание"],
      talents: ["Сопротивляемость (Токсины)"],
      kitItems: [
        "Лазкарабин",
        "Батарея (основная лазгана) (x4)",
        "Респиратор (Изолирующий противогаз)",
        "Костюм выживания",
        "Детокс (x2)"
      ],
      description: "<p><strong>Воины отравленных зон (+3 Вын, −3 ББ):</strong> специализированные подразделения РХБЗ для ведения боя в зонах морталис, химических болотах и радиоактивных руинах. Получают умение «Выживание», талант «Сопротивляемость (Токсины)», лазкарабин, защитный костюм и респиратор в стандартном наборе.</p>"
    },

    // --- Chapter IV: Imperial Navy Origin & Aeronautica Regiment Type ---
    {
      slug: "imperial-navy-origin",
      name: "Имперский Флот",
      book: "brothers",
      page: "120",
      optionType: "homeWorld",
      cost: 3,
      characteristicModifiers: chars({ ag: 3, int: 3, t: -3 }),
      woundsModifier: -1,
      skills: [
        "Управление (Воздушный транспорт)",
        "Навигация (Воздушная)",
        "Обыденное знание (Империум)",
        "Язык (Низкий готик)"
      ],
      talents: ["Ритуал освобождения"],
      description: "<p><strong>Сыны пустоты и палуб Аэронавтики (+3 Лов, +3 Инт, −3 Вын):</strong> выходцы с боевых кораблей Имперского Флота и орбитальных авиабаз Аэронавтики Империалис. Привычны к перегрузкам и невесомости, получают навыки лётного управления и воздушной навигации, талант «Ритуал освобождения», но −1 к стартовым ранам.</p>"
    },
    {
      slug: "air-regiment-aeronautica",
      name: "Авиаполк",
      book: "brothers",
      page: "121",
      optionType: "regimentType",
      cost: 7,
      characteristicModifiers: chars({ ag: 3, ws: -3 }),
      skills: ["Управление (Воздушный транспорт)", "Навигация (Наземная)"],
      talents: ["На пределе возможного"],
      kitItems: [
        "Лётный бронекомбинезон",
        "Закрытый флак-шлем",
        "Лазпистолет",
        "Батарея (пистолетная) (x2)",
        "Гравишют",
        "Микро-бусина (Личный вокс)"
      ],
      description: "<p><strong>Крылья Императора (+3 Лов, −3 ББ):</strong> авиакрыло Аэронавтики Империалис или полк тактической авиации. Каждый боец обучен пилотированию («Управление (Воздушный транспорт)»), «Навигации (Наземная)» и обладает талантом «На пределе возможного»; эскадрилья располагает приписанным летательным аппаратом (см. табл. 4-3 стандартного набора пилота).</p>"
    }
  ];

  return entries.map((e, idx) =>
    makeItemDoc({
      pack: "regiment-options",
      slug: e.slug,
      name: e.name,
      type: "regimentOption",
      img: "icons/svg/shield.svg",
      sort: startSort + idx * 100,
      system: {
        optionType: e.optionType,
        cost: e.cost,
        characteristicModifiers: e.characteristicModifiers ?? ZERO_CHARS(),
        characteristicChoices: e.characteristicChoices ?? [],
        aptitude: e.aptitude ?? "",
        woundsModifier: e.woundsModifier ?? 0,
        skills: e.skills ?? [],
        talents: e.talents ?? [],
        traits: e.traits ?? [],
        kitItems: e.kitItems ?? [],
        kitPointsBonus: e.kitPointsBonus ?? 0,
        grantsFavouredWeapon: Boolean(e.grantsFavouredWeapon),
        source: { book: e.book, page: e.page },
        description: e.description
      }
    })
  );
}

/* ========================================================================== */
/*  2. STAGE 6 SPECIALTIES (`specialties` pack — 14 entries)                  */
/*     - 9 Support Advanced Specialties (Ch. I)                               */
/*     - 1 Support Specialty: «Летописец» (Ch. I)                             */
/*     - 4 Aeronautica Imperialis Aircrew Specialties (Ch. IV)                */
/* ========================================================================== */

export function buildStage6SpecialtyDocs(startSort = 6000) {
  const entries = [
    // --- 9 Advanced Specialties (Chapter I) ---
    {
      slug: "adv-vigil",
      name: "Вигил",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Комиссар, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["per", "bs", "knowledge", "int", "social", "fieldcraft", "wp"],
      woundsBase: 0,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Болт-пистолет", "Комиссарская униформа", "Кандалы / Наручники (x2)", "Шоковая дубинка"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Связи (Адептус Арбитрес) и Мнемоник", "Ухо востро"] },
        { label: "Табельное оружие Вигилантума", count: 1, options: ["Цепной меч", "Шоковый тесак", "Болт-пистолет"] }
      ],
      page: "10",
      description: "<p><strong>Продвинутая специальность Комиссара («Братья по оружию»).</strong> Полевой контрразведчик и дознаватель Вигилантума, выкорчёвывающий шпионов Северова домината, культистов Хаоса и зачинщиков мятежа в рядах Гвардии и СПО.</p>"
    },
    {
      slug: "adv-staff-commissar",
      name: "Штабной комиссар",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Комиссар, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["bs", "defence", "knowledge", "int", "social", "fel"],
      woundsBase: 0,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Болт-пистолет", "Цепной меч", "Комиссарская униформа", "Командирский инфопланшет"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Пугающий голос и Мнемоник", "Влияние на Муниторум"] }
      ],
      page: "14",
      description: "<p><strong>Продвинутая специальность Комиссара («Братья по оружию»).</strong> Политический офицер при штабе полка или бригады, владеющий оперативными сводками театра военных действий, рычагами снабжения Муниторума и правом корректировать боевые задачи.</p>"
    },
    {
      slug: "adv-executioner",
      name: "Экзекутор",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Комиссар, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["ws", "t", "leadership", "offence", "fieldcraft", "wp", "fel"],
      woundsBase: 0,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Болт-пистолет", "Комиссарская униформа", "Перевязь человекобомбы"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Боевое построение и Железная дисциплина", "Окончательный приговор и Враг (Штрафники)"] },
        { label: "Орудие взыскания", count: 1, options: ["Цепной меч", "Шоковая булава"] }
      ],
      page: "18",
      description: "<p><strong>Продвинутая специальность Комиссара («Братья по оружию»).</strong> Надзиратель штрафников и смертников в взрывных ошейниках, ведущий приговорённых искупать вину кровью на самых гиблых участках передовой.</p>"
    },
    {
      slug: "adv-canonarch",
      name: "Канонарх",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Санкционированный псайкер, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["per", "defence", "finesse", "leadership", "psyker", "wp", "fel"],
      woundsBase: 0,
      hasComrade: true,
      comradeType: "disciple",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Болт-пистолет", "Посох высшего качества", "Психофокус", "Боевой нож", "Микро-бусина (Личный вокс)"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Аура власти и Ледяное сердце", "Варп-блок"] }
      ],
      page: "22",
      description: "<p><strong>Продвинутая специальность Санкционированного псайкера («Братья по оружию»).</strong> Наставник и регент боевого хора псайкеров Схоластики Псайкана, объединяющий мощь учеников и мистиков в едином сокрушительном воззвании (в вопросах жалованья приравнен к офицерам).</p>"
    },
    {
      slug: "adv-templar",
      name: "Храмовник",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Санкционированный псайкер, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["ws", "offence", "finesse", "ag", "psyker", "s", "wp"],
      woundsBase: 0,
      hasComrade: false,
      comradeType: "psyker",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Боевой нож", "Психофокус"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Верный удар и Контратака", "Знаток психосилового оружия"] },
        { label: "Табельный пистолет", count: 1, options: ["Болт-пистолет", "Лазпистолет высшего качества"] },
        { label: "Психосиловое оружие Храма", count: 1, options: ["Психосиловой меч", "Психосиловой посох"] }
      ],
      page: "26",
      description: "<p><strong>Продвинутая специальность Санкционированного псайкера («Братья по оружию»).</strong> Смертоносный воин-фехтовальщик Храма Псайкана, соединяющий клинковое искусство с психической мощью своего психосилового меча.</p>"
    },
    {
      slug: "adv-eschatologist",
      name: "Эсхатолог",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Санкционированный псайкер, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["defence", "knowledge", "int", "psyker", "wp", "fel"],
      woundsBase: 0,
      hasComrade: true,
      comradeType: "zealot",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Пробивной лазпистолет", "Психофокус", "Боевой нож", "Инфопланшет"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Крепок верой и Страдалец", "Мастер-оратор"] }
      ],
      page: "30",
      description: "<p><strong>Продвинутая специальность Санкционированного псайкера («Братья по оружию»).</strong> Апокалиптический проповедник и медиум Схоластики Псайкана, открывающий доступ к тайной психической дисциплине «Эсхатология» и взывающий к духам павших братьев по оружию.</p>"
    },
    {
      slug: "adv-saboteur",
      name: "Диверсант Оффицио Сабаторум",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Штурмовик, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["per", "bs", "int", "finesse", "ag", "fieldcraft", "tech"],
      woundsBase: 0,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Сервочереп Сабаторума", "Глушитель"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Засада и Модификация боеприпасов", "Дальновидность"] },
        { label: "Бесшумное оружие Сабаторума", count: 1, options: ["Пробивной лазган", "Штурмстаббер"] },
        { label: "Броня оперативника", count: 1, options: ["Лёгкий панцирь Сабаторума", "Панцирный доспех штурмовика"] }
      ],
      page: "34",
      description: "<p><strong>Продвинутая специальность Штурмовика («Братья по оружию»).</strong> Засекреченный оперативник Оффицио Сабаторум с вживлённым ментальным предохранителем и боевым сервочерепом, сеющий хаос и ужас в глубоком тылу врага и на пустотных станциях.</p>"
    },
    {
      slug: "adv-black-beret",
      name: "Чёрный берет",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Штурмовик, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["ws", "per", "t", "bs", "fieldcraft", "s", "fel"],
      woundsBase: 0,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Пробивной лазган", "Штык / Цепной штык", "Панцирный доспех штурмовика", "Чёрный берет"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Кулачный боец и Заразительная отвага", "Борец"] },
        { label: "Оружие ближнего боя", count: 1, options: ["Боевой нож", "Кастет / Боевые перчатки"] }
      ],
      page: "38",
      description: "<p><strong>Продвинутая специальность Штурмовика («Братья по оружию»).</strong> Отчаянный сорвиголова и душа фронтового братства среди выпускников Схолы Прогениум, получающий временные очки Судьбы за дерзкие подвиги и принимающий под своё крыло товарищей павших сослуживцев.</p>"
    },
    {
      slug: "adv-progeny-of-the-imperium",
      name: "Сын Империума",
      tier: "advanced",
      startingXpBudget: 0,
      prerequisites: "Штурмовик, веха 2500 ОО",
      characteristicBonus: { key: "", amount: 0, choices: [] },
      aptitudes: ["bs", "defence", "knowledge", "finesse", "leadership", "offence", "wp"],
      woundsBase: 0,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: [],
      startingTalents: [],
      startingGear: ["Пробивной лазган", "Панцирный доспех штурмовика", "Командирский инфопланшет"],
      choiceGroups: [
        { label: "Новые таланты", count: 1, options: ["Ледяное сердце и Чуткий сон", "Вложенные знания"] }
      ],
      page: "42",
      description: "<p><strong>Продвинутая специальность Штурмовика («Братья по оружию»).</strong> Идеологически перекованный образец безупречного солдата Схолы Прогениум (сбрасывает 2к10+5 Безумия при переходе), ведущий в бой целые отделения тактическими командами штурмовиков.</p>"
    },

    // --- Support Specialty: Remembrancer («Летописец», Ch. I) ---
    {
      slug: "remembrancer",
      name: "Летописец",
      tier: "support",
      startingXpBudget: 0,
      prerequisites: "",
      characteristicBonus: { key: "fel", amount: 5, choices: ["fel", "ag"] },
      aptitudes: ["per", "knowledge", "int", "ag", "social", "fieldcraft", "fel"],
      woundsBase: 7,
      hasComrade: false,
      comradeType: "custom",
      startingSkills: [
        "Бдительность",
        "Обаяние",
        "Проницательность",
        "Ремесло (Летописец)",
        "Сбор информации",
        "Уклонение",
        "Язык (Высокий готик)"
      ],
      startingTalents: ["Непримечательный", "Владение оружием (Лазерное)"],
      startingGear: ["Лазпистолет", "Инфопланшет", "Пикт-рекордер", "Лёгкий флак-плащ"],
      choiceGroups: [
        {
          label: "Предыстория летописца («Полковой хронист» даёт 300 стартовых ОО)",
          count: 1,
          options: [
            "Полковой хронист (Связи: Имперская Гвардия)",
            "Беглый художник (Обман и Скрытность)",
            "Вольная птица (Торговля)",
            "Личный биограф (Связи: Аристократия)",
            "Осведомитель и соглядатай (Безопасность)",
            "Эрудит (Писчая рука и Логика)"
          ]
        }
      ],
      page: "46",
      description: "<p><strong>Приписанный специалист («Братья по оружию», Глава I).</strong> Фронтовой корреспондент, поэт, пикт-хроникёр или биограф командного состава. Не имеет товарища, получает начальный гонорар <strong>100 + 2к10 тронных золотых</strong> (табл. 1-1); стоимость создания составляет 600 ОО, либо <strong>300 ОО</strong> при выборе предыстории «Полковой хронист».</p>"
    },

    // --- 4 Aeronautica Imperialis Specialties (Ch. IV) ---
    {
      slug: "aero-fighter-pilot",
      name: "Пилот Аэронавтики (Водитель)",
      tier: "aeronautica",
      startingXpBudget: 600,
      prerequisites: "Авиаполк / Аэронавтика Империалис",
      characteristicBonus: { key: "ag", amount: 5, choices: [] },
      aptitudes: ["bs", "per", "int", "ag", "fieldcraft", "tech"],
      woundsBase: 6,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: [
        "Управление (Воздушный транспорт) +10",
        "Навигация (Воздушная)",
        "Технология",
        "Бдительность"
      ],
      startingTalents: ["Ритуал освобождения", "На пределе возможного"],
      startingGear: ["Лётный бронекомбинезон", "Закрытый флак-шлем", "Лазпистолет", "Гравишют", "Авгур-спаситель"],
      choiceGroups: [
        { label: "Лётная специализация", count: 1, options: ["Ас", "Лихач"] }
      ],
      page: "123",
      description: "<p><strong>Лётная специальность Аэронавтики («Братья по оружию», Глава IV).</strong> Ведущий пилот перехватчиков «Молния» и «Гром» либо десантно-штурмовых «Валькирий», в паре со вторым пилотом или штурманом выполняющий фигуры высшего пилотажа.</p>"
    },
    {
      slug: "aero-turret-gunner",
      name: "Бортстрелок Аэронавтики (Стрелок)",
      tier: "aeronautica",
      startingXpBudget: 600,
      prerequisites: "Авиаполк / Аэронавтика Империалис",
      characteristicBonus: { key: "bs", amount: 5, choices: ["bs", "per"] },
      aptitudes: ["bs", "per", "finesse", "ag", "offence", "fieldcraft"],
      woundsBase: 8,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: [
        "Бдительность +10",
        "Управление (Воздушный транспорт)",
        "Уклонение"
      ],
      startingTalents: ["Владение оружием (Тяжёлое)", "Владение оружием (Лазерное)", "Бомбардир"],
      startingGear: ["Лётный бронекомбинезон", "Закрытый флак-шлем", "Лазкарабин", "Гравишют"],
      choiceGroups: [
        { label: "Огневая подготовка", count: 1, options: ["Быстрая перезарядка", "Меткий выстрел"] }
      ],
      page: "124",
      description: "<p><strong>Лётная специальность Аэронавтики («Братья по оружию», Глава IV).</strong> Оператор турельных установок, бомбардир и мастер воздушного заградительного огня на тяжёлых бомбардировщиках «Мародёр» и ударных «Вендеттах».</p>"
    },
    {
      slug: "aero-squadron-leader",
      name: "Командир звена Аэронавтики (Сержант)",
      tier: "aeronautica",
      startingXpBudget: 600,
      prerequisites: "Авиаполк / Аэронавтика Империалис",
      characteristicBonus: { key: "fel", amount: 5, choices: ["fel", "per"] },
      aptitudes: ["bs", "per", "defence", "leadership", "ag", "fel"],
      woundsBase: 10,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: [
        "Командование +10",
        "Навигация (Воздушная)",
        "Управление (Воздушный транспорт)",
        "Учёное знание (Тактика Империалис)"
      ],
      startingTalents: ["Железная дисциплина", "Аура власти"],
      startingGear: ["Лётный бронекомбинезон", "Закрытый флак-шлем", "Болт-пистолет", "Цепной меч", "Командирский инфопланшет"],
      choiceGroups: [],
      page: "124",
      description: "<p><strong>Лётная специальность Аэронавтики («Братья по оружию», Глава IV).</strong> Командир воздушного звена или многоместного ракетоносца, координирующий строи истребителей и штурмовые заходы по вокс-сети.</p>"
    },
    {
      slug: "aero-enginseer",
      name: "Техножрец-авиатехник",
      tier: "aeronautica",
      startingXpBudget: 300,
      prerequisites: "Авиаполк / Адептус Механикус",
      characteristicBonus: { key: "int", amount: 5, choices: [] },
      aptitudes: ["bs", "t", "knowledge", "int", "ag", "wp", "tech"],
      woundsBase: 8,
      hasComrade: true,
      comradeType: "servitor",
      startingSkills: [
        "Технология +10",
        "Управление (Воздушный транспорт)",
        "Обыденное знание (Адептус Механикус)",
        "Обыденное знание (Техника)",
        "Язык (Технолингва)"
      ],
      startingTalents: ["Посвящённый техник", "Ритуал освобождения", "Владение оружием (Лазерное)"],
      startingTraits: ["Имплантаты Механикус"],
      startingGear: ["Лазпистолет", "Священные одеяния Экклезиархии", "Комби-инструмент", "Священное масло"],
      choiceGroups: [
        { label: "Механодендрит полётной палубы", count: 1, options: ["Ремесленный (Вспомогательный) механодендрит", "Манипуляторный механодендрит"] }
      ],
      page: "125",
      description: "<p><strong>Лётная специальность Адептус Механикус («Братья по оружию», Глава IV).</strong> Бортинженер и хранитель пламенных духов турбин Аэронавтики Империалис, укрощающий отказы систем прямо в пикирующем самолёте.</p>"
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
        tier: s.tier,
        transitionCost: 0,
        startingXpBudget: s.startingXpBudget,
        prerequisites: s.prerequisites,
        characteristicBonus: s.characteristicBonus,
        aptitudes: s.aptitudes,
        woundsBase: s.woundsBase,
        hasComrade: s.hasComrade,
        comradeType: s.comradeType,
        startingSkills: s.startingSkills ?? [],
        startingTalents: s.startingTalents ?? [],
        startingTraits: s.startingTraits ?? [],
        startingOrders: s.startingOrders ?? [],
        startingGear: s.startingGear ?? [],
        choiceGroups: s.choiceGroups ?? [],
        recommendedAdvances: [],
        source: { book: "brothers", page: s.page },
        description: s.description
      }
    })
  );
}

/* ========================================================================== */
/*  3. STAGE 6 ORDERS, SPECIALIST ADVANCES, DUELS & AERIAL MANOEUVRES (36)    */
/* ========================================================================== */

export function buildStage6OrderDocs(startSort = 14000) {
  const entries = [
    // --- Chapter I: Vigil («Вигил») ---
    {
      slug: "vigil-good-bad-interrogator",
      name: "Хороший дознаватель, плохой дознаватель",
      page: "12",
      orderType: "comrade",
      action: "passive",
      xpCost: 400,
      prerequisites: "Вигил",
      description: "<p><strong>Пассивное улучшение (400 ОО):</strong> вигил ведёт допрос вместе с напарником (персонажем или НИП), распределяя роли доброго («Обаяние» / «Обман») и злого («Запугивание») следователя; итоговый результат «Допроса» определяется суммой их ступеней успеха за вычетом суммы ступеней провала.</p>"
    },
    {
      slug: "vigil-intelligencers",
      name: "Осведомители",
      page: "12",
      orderType: "squad",
      action: "extended",
      xpCost: 500,
      requiresTest: true,
      skillKey: "command",
      difficulty: "challenging",
      prerequisites: "Вигил",
      description: "<p><strong>Приказ Вигила (500 ОО):</strong> средний (+0) тест «Командования» (−5 за каждого задействованного товарища других персонажей, кроме сервиторов). Разосланные товарищи собирают слухи, давая вигилу +5 к «Сбору информации» за каждого осведомителя (+15 при подходящем характере).</p>"
    },

    // --- Chapter I: Staff Commissar («Штабной комиссар») ---
    {
      slug: "staff-commissar-telltale-data",
      name: "Красноречивые данные",
      page: "16",
      orderType: "squad",
      action: "passive",
      xpCost: 400,
      prerequisites: "Штабной комиссар",
      description: "<p><strong>Пассивное улучшение (400 ОО):</strong> штабной комиссар применяет модификатор важности задания (табл. 6-3 БКП) в качестве бонуса к социальным тестам на военных советах, переговорах с командирами и запросах подкреплений или снабжения.</p>"
    },
    {
      slug: "staff-commissar-insight",
      name: "Озарение",
      page: "16",
      orderType: "squad",
      action: "passive",
      xpCost: 300,
      prerequisites: "Штабной комиссар",
      description: "<p><strong>Пассивное улучшение (300 ОО):</strong> на предпоходном инструктаже рутинный (+20) тест «Учёного знания (Тактика Империалис)» позволяет сформулировать второстепенную тактическую цель операции и добавить 2 дополнительных предмета в список запрашиваемого снаряжения.</p>"
    },

    // --- Chapter I: Executioner («Экзекутор») ---
    {
      slug: "executioner-one-more-condemned",
      name: "Ещё один смертник",
      page: "20",
      orderType: "comrade",
      action: "passive",
      xpCost: 400,
      prerequisites: "Экзекутор (до 5 раз)",
      description: "<p><strong>Пассивное улучшение (400 ОО):</strong> экзекутор получает дополнительного товарища-штрафника (приобретается до 5 раз по правилам «Многочисленных товарищей»).</p>"
    },
    {
      slug: "executioner-you-are-guilty",
      name: "Виновен!",
      page: "20",
      orderType: "comrade",
      action: "passive",
      xpCost: 200,
      prerequisites: "Экзекутор (до 5 раз)",
      description: "<p><strong>Пассивное улучшение (200 ОО):</strong> экзекутор вправе временно переводить товарищей других бойцов отделения (кроме сервиторов) под своё личное начало (до X одновременно, где X — число покупок улучшения), сохраняя статус «Товарища-ветерана».</p>"
    },
    {
      slug: "executioner-redeem-by-blood",
      name: "Искупите вину кровью!",
      page: "20",
      orderType: "comrade",
      action: "full",
      xpCost: 300,
      requiresTest: true,
      skillKey: "command",
      difficulty: "challenging",
      prerequisites: "Экзекутор",
      description: "<p><strong>Приказ Экзекутора (300 ОО, Полное действие):</strong> тест «Командования» или «Запугивания» (+0, −5 за каждого смертника). Товарищи бросаются в отчаянную атаку: враги получают +5 за смертника к атакам по ним и −5 за смертника при атаках по остальным целям (при провале показательная казнь даёт автоуспех с 1к5 СУ).</p>"
    },
    {
      slug: "executioner-living-shields",
      name: "Живые щиты",
      page: "20",
      orderType: "comrade",
      action: "full",
      xpCost: 400,
      prerequisites: "Экзекутор",
      description: "<p><strong>Приказ Экзекутора (400 ОО, Полное действие):</strong> назначенные штрафники прикрывают выбранных персонажей игроков, позволяя тем перебрасывать проваленные тесты «Уклонения» (при успешном перебросе удар принимает на себя товарищ-штрафник).</p>"
    },

    // --- Chapter I: Canonarch («Канонарх») ---
    {
      slug: "canonarch-regent-of-choir",
      name: "Регент хора",
      page: "24",
      orderType: "comrade",
      action: "passive",
      xpCost: 600,
      prerequisites: "Канонарх (до БСВ раз)",
      description: "<p><strong>Пассивное улучшение (600 ОО):</strong> канонарх получает дополнительного товарища в свой хор (до Бонуса Силы Воли раз; при первой покупке может бесплатно взять «Ученика» или «Мистика»).</p>"
    },
    {
      slug: "canonarch-sweep-invocation",
      name: "Общее воззвание",
      page: "24",
      orderType: "comrade",
      action: "full",
      xpCost: 500,
      prerequisites: "Канонарх",
      description: "<p><strong>Приказ Канонарха (500 ОО, Полное действие):</strong> каждый член хора в контакте даёт канонарху +5 к тесту сотворения психосилы в этот ход и +1 дополнительную Ступень Успеха при успехе (+5 к броскам Психических феноменов за каждого участника хора).</p>"
    },
    {
      slug: "canonarch-gambit",
      name: "Гамбит",
      page: "24",
      orderType: "comrade",
      action: "full",
      xpCost: 200,
      requiresTest: true,
      skillKey: "command",
      difficulty: "difficult",
      prerequisites: "Канонарх, Общее воззвание",
      description: "<p><strong>Приказ Канонарха (200 ОО):</strong> при выпадении Опасностей Варпа во время «Общего воззвания» трудный (−10) тест «Командования» перенаправляет прорыв Варпа с канонарха на выбранного члена хора в контакте.</p>"
    },

    // --- Chapter I: Templar («Храмовник») ---
    {
      slug: "templar-lone-warrior",
      name: "Одиночка",
      page: "28",
      orderType: "comrade",
      action: "passive",
      xpCost: 200,
      prerequisites: "Храмовник",
      description: "<p><strong>Пассивное улучшение (200 ОО):</strong> когда храмовник сражается без товарища, он добавляет половину своего базового Пси-рейтинга (округляя вверх) к броскам Инициативы.</p>"
    },

    // --- Chapter I: Eschatologist («Эсхатолог») ---
    {
      slug: "eschatologist-prophetic-dream",
      name: "Вещий сон",
      page: "32",
      orderType: "comrade",
      action: "extended",
      xpCost: 500,
      prerequisites: "Эсхатолог",
      description: "<p><strong>Улучшение Эсхатолога (500 ОО, 1к5 часов):</strong> погружает товарища и до БСВ союзников в апокалиптический транс. Пробудившиеся получают 1 очко Безумия или Порчи, но до конца сессии обретают таланты «Страдалец», «Сопротивляемость (Страх)» и общую «Ненависть», а эсхатолог получает +10 к Товариществу при общении с ними.</p>"
    },
    {
      slug: "eschatologist-madmans-conviction",
      name: "Убеждённость безумца",
      page: "32",
      orderType: "comrade",
      action: "passive",
      xpCost: 300,
      prerequisites: "Эсхатолог",
      description: "<p><strong>Пассивное улучшение (300 ОО):</strong> непоколебимая одержимость Концом времён даёт эсхатологу +10 / +20 / +30 (при малом / тяжёлом / остром расстройстве) к социальным тестам при проповедях, вербовке сторонников и требовании жертвенной помощи.</p>"
    },

    // --- Chapter I: Saboteur («Диверсант Оффицио Сабаторум») ---
    {
      slug: "saboteur-void-training",
      name: "Программа подготовки пустотного диверсанта",
      page: "36",
      orderType: "squad",
      action: "passive",
      xpCost: 400,
      prerequisites: "Диверсант Оффицио Сабаторум",
      description: "<p><strong>Пассивное улучшение (400 ОО):</strong> даёт особенность привычки к пустоте (+1 к Инициативе в невесомости, если уже была) и право заменять специальный комплект на пустотный набор: «Доспех пустотного диверсанта», бесшумный пробивной лазган или «Штурмстаббер» с пустотными патронами и «Сервочереп Сабаторума».</p>"
    },
    {
      slug: "saboteur-high-access",
      name: "Высокий допуск",
      page: "36",
      orderType: "squad",
      action: "passive",
      xpCost: 400,
      prerequisites: "Диверсант Оффицио Сабаторум",
      description: "<p><strong>Пассивное улучшение (400 ОО):</strong> добавляет в личное снаряжение «Экзекватуру» и раз за игровую встречу даёт бонус +20 к официальному тесту Снабжения по каналам Оффицио Сабаторум.</p>"
    },

    // --- Chapter I: Black Beret («Чёрный берет») ---
    {
      slug: "black-beret-emperor-loves-heroes",
      name: "Императору дороги храбрецы",
      page: "40",
      orderType: "squad",
      action: "passive",
      xpCost: 400,
      prerequisites: "Чёрный берет",
      description: "<p><strong>Пассивное улучшение (400 ОО):</strong> совершая безрассудно смелый и героический поступок с риском для жизни, чёрный берет получает 1 временное Очко Судьбы до конца текущей сцены (нельзя сжигать).</p>"
    },
    {
      slug: "black-beret-come-to-me",
      name: "Со мной не пропадёшь!",
      page: "40",
      orderType: "squad",
      action: "half",
      xpCost: 300,
      prerequisites: "Чёрный берет",
      description: "<p><strong>Общий приказ (300 ОО, Частичное действие):</strong> когда сослуживец выходит из строя (Страх, Подавление, Оглушение, Потеря сознания или Крит. урон), чёрный берет берёт его товарища (включая огринов, ратлингов и ветеранов, до БТ одновременно) под своё начало до конца сцены.</p>"
    },

    // --- Chapter I: Progeny of the Imperium («Сын Империума») ---
    {
      slug: "progeny-special-operations",
      name: "Привычка к снаряжению",
      page: "44",
      orderType: "squad",
      action: "passive",
      xpCost: 300,
      prerequisites: "Сын Империума",
      description: "<p><strong>Пассивное улучшение (300 ОО):</strong> пробивные лазганы, пробивные лазпистолеты и ручные мультилазеры в руках персонажа обретают свойство «Разрывающее», а носимые панцирные доспехи считаются на 1 ступень Качества выше.</p>"
    },
    {
      slug: "progeny-storm-trooper-doctrines",
      name: "Доктрины штурмовиков",
      page: "44",
      orderType: "squad",
      action: "passive",
      xpCost: 700,
      prerequisites: "Сын Империума",
      description: "<p><strong>Пассивное / Команды (700 ОО):</strong> персонаж получает статус тактического командира и открывает особые штурмовые команды отделения: «Остриё копья», «Направленный огневой шквал» и «Сторож братьям своим».</p>"
    },
    {
      slug: "progeny-spearhead",
      name: "Остриё копья",
      page: "44",
      orderType: "squad",
      action: "free",
      xpCost: 0,
      grantedFree: true,
      prerequisites: "Сын Империума, Доктрины штурмовиков",
      description: "<p><strong>Команда Штурмовиков (Свободное действие при Натиске):</strong> ведомое подразделение проходит сложный (−20) тест ДБ (+5 × численность): за каждую СУ командир получает +10 к Уклонению до следующего хода, а каждые 3 СУ наносят попадание по цели натиска.</p>"
    },
    {
      slug: "progeny-directed-firestorm",
      name: "Направленный огневой шквал",
      page: "45",
      orderType: "squad",
      action: "full",
      xpCost: 0,
      grantedFree: true,
      requiresTest: true,
      skillKey: "command",
      difficulty: "difficult",
      prerequisites: "Сын Империума, Доктрины штурмовиков",
      description: "<p><strong>Команда Штурмовиков (Полное действие; Частичное и +0 для штурмовиков):</strong> трудный (−10) тест «Командования» или «Тактики Империалис» (+численность): каждая СУ наносит точечное попадание главным оружием отряда по указанной цели, игнорируя частичное укрытие.</p>"
    },
    {
      slug: "progeny-keeper-of-brethren",
      name: "Сторож братьям своим",
      page: "45",
      orderType: "squad",
      action: "reaction",
      xpCost: 0,
      grantedFree: true,
      requiresTest: true,
      skillKey: "command",
      difficulty: "challenging",
      prerequisites: "Сын Империума, Доктрины штурмовиков",
      description: "<p><strong>Команда Штурмовиков (Реакция при Внезапности):</strong> средний (+0) тест «Командования» при попадании отряда в засаду позволяет бойцам немедленно преодолеть замешательство и ответить встречным залпом по засадчикам.</p>"
    },

    // --- Chapter I: Remembrancer («Летописец») ---
    {
      slug: "remembrancer-power-of-words",
      name: "Сила слова",
      page: "50",
      orderType: "squad",
      action: "passive",
      xpCost: 300,
      prerequisites: "Летописец",
      description: "<p><strong>Пассивное улучшение (300 ОО):</strong> при каждом повышении или снижении Уровня снабжения отделения трудный (−10) тест «Ремесла (Летописец)» увеличивает прирост снабжения на +1 или уменьшает его потерю на 1.</p>"
    },
    {
      slug: "remembrancer-mayday",
      name: "На помощь!",
      page: "50",
      orderType: "squad",
      action: "half",
      xpCost: 300,
      prerequisites: "Летописец",
      description: "<p><strong>Приказ Летописца (300 ОО, Частичное действие, 1 раз за бой):</strong> ближайший союзный персонаж или товарищ немедленно вне очереди совершает одно свободное Частичное действие для защиты или спасения летописца.</p>"
    },

    // --- Chapter II: Eschatology Brother-in-Arms Order ---
    {
      slug: "eschatology-death-to-enemies",
      name: "Смерть врагам!",
      page: "58",
      orderType: "comrade",
      action: "half",
      xpCost: 0,
      grantedFree: true,
      prerequisites: "Психосила «Брат по оружию»",
      description: "<p><strong>Особый приказ духу «Брата по оружию» (Частичное действие):</strong> призванный эсхатологом призрачный гвардеец яростно обрушивается на указанного врага в ближнем или дальнем бою, нанося призрачный урон с ББ, равной ПР псайкера.</p>"
    },

    // --- Chapter I: Duels («Поединки», 2 Duel Stances) ---
    {
      slug: "duel-challenge",
      name: "Вызов на поединок",
      page: "51",
      orderType: "duelStance",
      action: "half",
      tier: 1,
      aptitude1: "ws",
      aptitude2: "social",
      xpCost: 150,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "intimidate",
      characteristic: "fel",
      difficulty: "challenging",
      prerequisites: "Ближний бой 35 или Командование",
      description: "<p><strong>Поединок (Частичное действие):</strong> встречный тест «Командования», «Запугивания» или «Обаяния» против Силы Воли вражеского командира/чемпиона в пределах видимости. Проигравший вызов трус несёт штраф −10 к СВ и Командованию (а его подчинённые теряют бонусы лидера), тогда как принятый вызов связывает обоих в честной «Дуэли» один на один.</p>"
    },
    {
      slug: "duel-stance",
      name: "Дуэль",
      page: "51",
      orderType: "duelStance",
      action: "free",
      tier: 1,
      aptitude1: "ws",
      aptitude2: "finesse",
      xpCost: 200,
      requiresCohesion: false,
      prerequisites: "Парирование",
      description: "<p><strong>Стойка поединщика (Свободное действие в поединке 1 на 1):</strong> пока ни одна сторона не вмешивается извне, дуэлянт получает +10 к Парированию против своего визави и +1 Ступень Успеха при встречных рукопашных проверках; нарушение чести поединка соратниками лишает сторону боевого духа (−10 к СВ отряда).</p>"
    },

    // --- Chapter IV: 8 Aerial Manoeuvres («Воздушные манёвры», orderType: "aerialManoeuvre") ---
    {
      slug: "aerial-accelerate-decelerate",
      name: "Воздушный манёвр: Ускорение / Замедление",
      page: "128",
      orderType: "aerialManoeuvre",
      action: "half",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "fieldcraft",
      xpCost: 100,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "challenging",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (+0, Частичное действие):</strong> пилот резко прибавляет тягу форсажных камер или выпускает тормозные щитки, изменяя текущую воздушную скорость самолёта на ±1к5 + СУ тактических единиц до следующего хода.</p>"
    },
    {
      slug: "aerial-immelmann",
      name: "Воздушный манёвр: Иммельман",
      page: "128",
      orderType: "aerialManoeuvre",
      action: "full",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "finesse",
      xpCost: 150,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "hard",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (−20, Полное действие):</strong> полупетля с переворотом через крыло! При успехе самолёт набирает 1 эшелон высоты и разворачивается на 180° на месте, сбрасывая преследователя с хвоста.</p>"
    },
    {
      slug: "aerial-sharp-turn",
      name: "Воздушный манёвр: Резкий разворот",
      page: "129",
      orderType: "aerialManoeuvre",
      action: "half",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "fieldcraft",
      xpCost: 100,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "difficult",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (−10, Частичное действие):</strong> пилот закладывает вираж с экстремальной перегрузкой, сокращая обязательный «Шаг разворота» самолёта вдвое (экипаж проходит проверку Стойкости от перегрузки при 3+ СУ).</p>"
    },
    {
      slug: "aerial-sideslip",
      name: "Воздушный манёвр: Скольжение",
      page: "129",
      orderType: "aerialManoeuvre",
      action: "half",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "defence",
      xpCost: 100,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "challenging",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (+0, Частичное действие):</strong> скольжение на крыло смещает машину вбок на расстояние до Тактической скорости без смены курса, уводя самолёт с линии зенитного огня (+10 к Уклонению от наземной ПВО).</p>"
    },
    {
      slug: "aerial-erratic-manoeuvring",
      name: "Воздушный манёвр: Хаотичное маневрирование",
      page: "129",
      orderType: "aerialManoeuvre",
      action: "full",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "defence",
      xpCost: 150,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "difficult",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (−10, Полное действие):</strong> каскад бочек и нырков накладывает штраф −10 за каждую СУ (до −30) на все стрелковые атаки противников по этому самолёту, но бортстрелки самой машины также получают штраф −20.</p>"
    },
    {
      slug: "aerial-tailing",
      name: "Воздушный манёвр: Сесть на хвост",
      page: "130",
      orderType: "aerialManoeuvre",
      action: "full",
      tier: 2,
      aptitude1: "ag",
      aptitude2: "offence",
      xpCost: 200,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "challenging",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (Встречный тест Пилотирования, Полное действие):</strong> заняв позицию в кормовой полусфере вражеского самолёта, победивший пилот получает бонус угла захода +20 ко всем атакам курсовым оружием по жертве на следующий раунд!</p>"
    },
    {
      slug: "aerial-banking-turn",
      name: "Воздушный манёвр: Вираж",
      page: "130",
      orderType: "aerialManoeuvre",
      action: "half",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "fieldcraft",
      xpCost: 100,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "challenging",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (+0, Частичное действие):</strong> плавный координированный разворот на 90° после прохождения шага разворота без потери скорости и без штрафа для бортовых стрелков.</p>"
    },
    {
      slug: "aerial-other-manoeuvres",
      name: "Воздушный манёвр: Прочие манёвры",
      page: "130",
      orderType: "aerialManoeuvre",
      action: "full",
      tier: 1,
      aptitude1: "ag",
      aptitude2: "fieldcraft",
      xpCost: 100,
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "operate",
      characteristic: "ag",
      difficulty: "challenging",
      prerequisites: "Управление (Воздушный транспорт)",
      description: "<p><strong>Воздушный манёвр (+0..−30, Полное действие):</strong> бреющий проход над верхушками деревьев, посадка под огнём, выход из штопора или заход на бомбометание с пикирования (+10 к точности сброса бомб при успехе).</p>"
    }
  ];

  return entries.map((o, idx) =>
    makeItemDoc({
      pack: "orders",
      slug: o.slug,
      name: o.name,
      type: "order",
      img: o.orderType === "aerialManoeuvre"
        ? "icons/svg/wing.svg"
        : o.orderType === "duelStance"
          ? "icons/svg/sword.svg"
          : "icons/svg/horn.svg",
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
        source: { book: "brothers", page: o.page },
        description: o.description
      }
    })
  );
}
