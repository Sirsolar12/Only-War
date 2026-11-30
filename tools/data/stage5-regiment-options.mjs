import { makeItemDoc } from "../pack-helpers.mjs";

const ZERO_CHARS = () => ({ ws: 0, bs: 0, s: 0, t: 0, ag: 0, int: 0, per: 0, wp: 0, fel: 0 });
const chars = (patch = {}) => ({ ...ZERO_CHARS(), ...patch });

/**
 * Stage 5 Regiment Options (`regiment-options` pack):
 * - «Молот Императора» (Hammer of the Emperor), Tables 1-1..1-5
 * - «Щит Человечества» (Shield of Humanity), Tables 1-1..1-5
 */
export function buildStage5RegimentOptionDocs(startSort = 6000) {
  const entries = [
    /* ====================================================================== */
    /*  1. HOME WORLDS & ORIGINS — Hammer of the Emperor (Table 1-1)          */
    /* ====================================================================== */
    {
      slug: "agri-world",
      name: "Агромир",
      book: "hammer",
      page: "28",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["t", "s", "fel"] }],
      woundsModifier: 2,
      skills: ["Управление (Наземный транспорт)", "Учёное знание (Бестиарий)", "Язык (Низкий готик)"],
      talents: [],
      description: "<p><strong>Едины с землёй:</strong> +10 к Выживанию на открытой природе; штраф -10 к Скрытности и Бдительности в ульях и плотной городской застройке.</p><p><strong>Сила многих:</strong> в контакте с товарищем получает дополнительный бонус +5 к защите при приказе «В укрытие!».</p><p><strong>Стартовые раны:</strong> +2.</p>"
    },
    {
      slug: "feral-world",
      name: "Дикий мир",
      book: "hammer",
      page: "28",
      optionType: "homeWorld",
      cost: 4,
      characteristicChoices: [{ amount: 3, count: 2, options: ["ws", "ag", "s"] }],
      woundsModifier: 2,
      skills: ["Бдительность", "Парирование", "Запугивание"],
      talents: ["Владение оружием (Низкотехнологичное)"],
      description: "<p><strong>Неграмотные:</strong> говорят на племенном диалекте/Низком готике, но не умеют читать и писать без изучения «Языка».</p><p><strong>Примитивная дикость:</strong> в ближнем бою низкотехнологичное оружие теряет особенность «Примитивное»; штраф -10 к Технологии и Общению с формальными имперскими чинами.</p><p><strong>Стартовые раны:</strong> +2.</p>"
    },
    {
      slug: "forge-world",
      name: "Мир-кузница",
      book: "hammer",
      page: "29",
      optionType: "homeWorld",
      cost: 4,
      characteristicChoices: [{ amount: 3, count: 2, options: ["int", "per", "t"] }],
      woundsModifier: -1,
      skills: [
        "Обыденное знание (Адептус Механикус)",
        "Обыденное знание (Техника)",
        "Логика",
        "Язык (Низкий готик)",
        "Язык (Технолингва)"
      ],
      talents: ["Связи (Адептус Механикус)", "Ритуал освобождения или Оружейник"],
      description: "<p><strong>Благословлённые Омниссией:</strong> связь с техножречеством даёт талант «Связи (Адептус Механикус)» и «Ритуал освобождения» или «Оружейник».</p><p><strong>Чуждые Экклезиархии:</strong> штраф -10 на социальные тесты с набожными слугами Министорума.</p><p><strong>Стартовые раны:</strong> -1.</p>"
    },
    {
      slug: "frontier-world",
      name: "Мир-фронтир",
      book: "hammer",
      page: "30",
      optionType: "homeWorld",
      cost: 4,
      characteristicChoices: [{ amount: 3, count: 2, options: ["per", "bs", "ag"] }],
      woundsModifier: 0,
      skills: ["Бдительность", "Выживание", "Логика", "Навигация (Наземная)", "Язык (Низкий готик)"],
      talents: ["Боевое чутьё или Быстрое выхватывание"],
      description: "<p><strong>Жизнь на краю света:</strong> полагаются лишь на себя (+10 к Выживанию и полевому ремонту без снабжения, но штраф -10 на взаимодействие с военными властями и комиссарами).</p>"
    },
    {
      slug: "feudal-world",
      name: "Феодальный мир",
      book: "hammer",
      page: "30",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["ws", "t", "s"] }],
      woundsModifier: 1,
      skills: ["Атлетика", "Обыденное знание (Война)"],
      talents: ["Поединщик или Плечом к плечу"],
      description: "<p><strong>Рыцарская выучка и сословность:</strong> неграмотны на старте, с подозрением относятся к сложной технике (-10 к Технологии), но закалены клинковой войной.</p><p><strong>Стартовые раны:</strong> +1.</p>"
    },
    {
      slug: "mining-colony",
      name: "Шахтёрская колония",
      book: "hammer",
      page: "31",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["per", "t", "ag"] }],
      woundsModifier: 1,
      skills: ["Бдительность", "Обыденное знание (Техника)", "Технология", "Язык (Низкий готик)"],
      talents: ["Обострённые чувства (Слух) или Сопротивляемость (Токсины)"],
      description: "<p><strong>Привычка к темноте:</strong> штрафы за слабое освещение и темноту уменьшаются вдвое; на ярком дневном свету без защитных очков получают штраф -10 на зрение.</p><p><strong>Стартовые раны:</strong> +1.</p>"
    },

    /* ====================================================================== */
    /*  2. HOME WORLDS & ORIGINS — Shield of Humanity (Table 1-1)             */
    /* ====================================================================== */
    {
      slug: "ratling-world",
      name: "Мир ратлингов",
      book: "shield",
      page: "22",
      optionType: "homeWorld",
      cost: 3,
      characteristicModifiers: chars({ ag: 5, per: 10, fel: 5, s: -5, t: -10 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["ag", "per", "fel"] }],
      woundsModifier: -3,
      skills: ["Бдительность", "Обман", "Ремесло (Повар)", "Язык (Низкий готик)"],
      talents: ["Меткий выстрел", "Обострённые чувства (Зрение)"],
      traits: ["Размер (3)"],
      description: "<p><strong>Нелюди-ратлинги:</strong> полк целиком укомплектован ратлингами («Размер (3)», природная меткость и острые чувства; приписанные специалисты — преимущественно ратлинги).</p><p><strong>Стартовые раны:</strong> -3.</p>"
    },
    {
      slug: "shrine-world",
      name: "Мир-храм",
      book: "shield",
      page: "23",
      optionType: "homeWorld",
      cost: 3,
      characteristicModifiers: chars({ fel: 3 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["ws", "wp"] }],
      woundsModifier: 0,
      skills: ["Обыденное знание (Имперская вера)", "Обыденное знание (Экклезиархия)", "Язык (Низкий готик)"],
      talents: ["Ненависть (Еретики)", "Непоколебимая вера или Оружие ненависти"],
      description: "<p><strong>Дар ненависти и пламя веры:</strong> уроженцы паломнических миров Экклезиархии черпают несгибаемую решимость в молитвах Богу-Императору.</p>"
    },
    {
      slug: "lathe-worlds",
      name: "Миры-Станки",
      book: "shield",
      page: "24",
      optionType: "homeWorld",
      cost: 4,
      characteristicModifiers: chars({ int: 3 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["bs", "per"] }],
      woundsModifier: 0,
      skills: [
        "Логика",
        "Обыденное знание (Адептус Механикус)",
        "Обыденное знание (Техника)",
        "Технология (+10)",
        "Язык (Низкий готик)",
        "Язык (Технолингва)"
      ],
      talents: ["Владение экзотическим оружием (Интегрированное оружие)"],
      traits: ["Имплантаты Механикус"],
      description: "<p><strong>Истинная плоть Станков:</strong> багряные гвардейцы и скитарии каликсидских Станков обладают «Имплантатами Механикус» с усиленной конденсаторной катушкой для питания интегрированного оружия.</p>"
    },
    {
      slug: "ogryn-world",
      name: "Огринский мир",
      book: "shield",
      page: "25",
      optionType: "homeWorld",
      cost: 5,
      characteristicModifiers: chars({ s: 10, t: 10, ag: -10, int: -15 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["s", "t"] }],
      woundsModifier: 15,
      skills: ["Выживание", "Запугивание"],
      talents: ["Крепкий орешек или Железная челюсть"],
      traits: [
        "Автостабилизация",
        "Размер (5)",
        "Коренастое",
        "Сверхъестественная Сила (+2)",
        "Сверхъестественная Выносливость (+2)",
        "Неуклюжий (Нелюдь)",
        "Но там темно!"
      ],
      description: "<p><strong>Полк нелюдей-огринов:</strong> могучие великаны с суровых планет высокой гравитации («Размер (5)», Сверхъестественные Сила и Выносливость +2, Автостабилизация).</p><p><strong>Стартовые раны:</strong> +15.</p>"
    },
    {
      slug: "post-cataclysmic-world",
      name: "Постапокалиптический мир",
      book: "shield",
      page: "26",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["ws", "bs", "per"] }],
      woundsModifier: 0,
      skills: ["Бдительность", "Выживание", "Язык (Низкий готик)"],
      talents: ["Сопротивляемость (Радиация)"],
      description: "<p><strong>Изобретательные мародёры пепла:</strong> +10 к Выживанию при поиске воды/пищи и +10 к Технологии при сборке и починке из подручного хлама; начинают игру с 1к5 очками безумия.</p>"
    },
    {
      slug: "void-born",
      name: "Пустота",
      book: "shield",
      page: "26",
      optionType: "homeWorld",
      cost: 3,
      characteristicModifiers: chars({ wp: 3 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["ag", "per"] }],
      woundsModifier: -1,
      skills: [
        "Навигация (Звёздная)",
        "Обыденное знание (Техника)",
        "Технология",
        "Управление (Воздушный транспорт)",
        "Язык (Низкий готик)"
      ],
      talents: [],
      description: "<p><strong>Зачарованные пустотники:</strong> при трате Очка Судьбы бросьте 1к10 — на 9+ очко не тратится; без штрафов в невесомости, но -10 на Товарищество с уроженцами планет.</p><p><strong>Стартовые раны:</strong> -1.</p>"
    },

    /* ====================================================================== */
    /*  3. REGIMENT TYPES — Hammer (Table 1-2) & Shield (Table 1-2)           */
    /* ====================================================================== */
    {
      slug: "artillery-regiment",
      name: "Артиллерийский полк",
      book: "hammer",
      page: "32",
      optionType: "regimentType",
      cost: 4,
      characteristicModifiers: chars({ bs: 3, t: -3 }),
      skills: ["Навигация (Наземная)"],
      talents: ["Бомбардир"],
      kitItems: ["Лазкарабин", "Магнокль", "Миномёт", "Ранцевая вокс-станция"],
      description: "<p>Полки дальнобойной огневой поддержки, вооружённые батареями «Василисков», тяжёлых миномётов и гаубиц «Сотрясатель».</p>"
    },
    {
      slug: "grenadiers-regiment",
      name: "Гренадерский полк",
      book: "hammer",
      page: "32",
      optionType: "regimentType",
      cost: 4,
      characteristicModifiers: chars({ bs: 3, t: 3, per: -3 }),
      skills: ["Технология"],
      talents: ["Бомбардир"],
      kitItems: ["Подствольный гранатомёт", "Фраг-граната", "Крак-граната", "Лёгкий панцирный доспех", "Глушащие наушники"],
      description: "<p>Тяжёлая штурмовая пехота в панцирной броне, взламывающая укрепления противника гранатами и сосредоточенным огнём.</p>"
    },
    {
      slug: "guerrilla-regiment",
      name: "Партизанский полк",
      book: "hammer",
      page: "32",
      optionType: "regimentType",
      cost: 4,
      characteristicModifiers: chars({ per: 3, fel: -3 }),
      skills: ["Скрытность"],
      talents: ["Засада"],
      kitItems: ["Лазкарабин", "Светошумовая граната (x2)", "Оглушающая граната (x2)", "Фраг-граната (x2)"],
      description: "<p>Мастера рейдов по тылам, диверсий, засад и нетрадиционной войны малыми автономными группами.</p>"
    },
    {
      slug: "rough-rider-regiment",
      name: "Полк лихих всадников",
      book: "hammer",
      page: "33",
      optionType: "regimentType",
      cost: 5,
      characteristicModifiers: chars({ ag: 3, bs: -3 }),
      skills: ["Выживание"],
      talents: ["Мягкое падение"],
      kitItems: ["Охотничье копьё", "Лазпистолет", "Флак-жилет", "Флак-шлем", "Седло и упряжь"],
      description: "<p>Стремительная ударная кавалерия Имперской Гвардии верхом на конях, мукаали, гроксах или экзотических боевых зверях, вооружённая взрывными охотничьими копьями.</p>"
    },
    {
      slug: "recon-walker-regiment",
      name: "Полк разведывательных шагоходов",
      book: "hammer",
      page: "33",
      optionType: "regimentType",
      cost: 8,
      characteristicModifiers: chars({ ag: 6, t: -6 }),
      skills: ["Управление (Наземный транспорт)", "Технология"],
      talents: ["На пределе возможного", "Охотник на танки"],
      kitItems: ["Магнокль"],
      description: "<p>Эскадроны пилотов шагоходов «Часовой» (по одному разведывательному «Часовому» на бойца), действующие на острие наступления в сложнейшем рельефе.</p>"
    },
    {
      slug: "mechanised-recon-regiment",
      name: "Полк механизированной разведки",
      book: "shield",
      page: "27",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ per: 3, t: -3 }),
      skills: ["Бдительность"],
      talents: ["Молниеносные рефлексы"],
      kitItems: ["Магнокль"],
      description: "<p>Дозорные экипажи на быстроходных разведывательных машинах «Саламандра» (одна машина на отделение), вскрывающие позиции врага для главных сил.</p>"
    },
    {
      slug: "rapid-recon-regiment",
      name: "Полк мобильной разведки",
      book: "shield",
      page: "27",
      optionType: "regimentType",
      cost: 8,
      characteristicModifiers: chars({ ag: 3, t: -3 }),
      skills: ["Технология", "Управление (Наземный транспорт)"],
      talents: ["Боевое чутьё или Ускоренный ремонт"],
      kitItems: ["Магнокль"],
      description: "<p>Сверхманёвренные эскадроны штурмовых внедорожников «Таурос» и «Таурос Венатор» (машина на каждого бойца или «Венатор» на двоих).</p>"
    },
    {
      slug: "super-heavy-armoured-regiment",
      name: "Полк сверхтяжёлых танков",
      book: "shield",
      page: "28",
      optionType: "regimentType",
      cost: 7,
      characteristicModifiers: chars({ wp: 3, ws: -3 }),
      skills: ["Управление (Наземный транспорт)"],
      talents: ["Ритуал освобождения"],
      kitItems: ["Комби-инструмент"],
      description: "<p>Элитные экипажи исполинских сухопутных линкоров — «Гибельного клинка», «Меча мрака» или «Владыки бури» (один сверхтяжёлый танк на отделение).</p>"
    },
    {
      slug: "salvage-and-recovery-regiment",
      name: "Ремонтно-эвакуационный полк",
      book: "shield",
      page: "28",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ int: 3, s: -3 }),
      skills: ["Управление (Наземный транспорт)"],
      talents: ["Полевой машиновед или Стальные нервы"],
      kitItems: ["Комби-инструмент"],
      description: "<p>Инженерно-ремонтные части на тягачах БРЭМ «Атлант», возвращающие подбитые танки в строй прямо под огнём врага (+10 к ремонту техники).</p>"
    },
    {
      slug: "close-assault-regiment",
      name: "Ударный полк",
      book: "shield",
      page: "29",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ ws: 3, int: -3 }),
      skills: ["Уклонение"],
      talents: ["Молниеносные рефлексы"],
      kitItems: ["Боевой дробовик", "Гвардейский флак-доспех"],
      description: "<p>Штурмовые части ближнего боя для яростной зачистки траншей, абордажа и городских укреплений.</p>"
    },

    /* ====================================================================== */
    /*  4. TRAINING DOCTRINES — Hammer (Table 1-3) & Shield (Table 1-3)       */
    /* ====================================================================== */
    {
      slug: "close-quarters-battle",
      name: "Бойцы ближнего боя",
      book: "hammer",
      page: "34",
      optionType: "trainingDoctrine",
      cost: 5,
      talents: ["Мастер рукопашной или Плечом к плечу"],
      kitItems: ["Лазкарабин", "Мононож", "Лёгкий панцирный доспех"],
      description: "<p>+10 ко всем тестам Ближнего боя в тесных коридорах, бункерах и плотной застройке; лазкарабин оснащён модификацией «Компактная».</p>"
    },
    {
      slug: "anti-armour",
      name: "Бронебойщики",
      book: "hammer",
      page: "34",
      optionType: "trainingDoctrine",
      cost: 4,
      skills: ["Обыденное знание (Техника)"],
      talents: ["Охотник на танки"],
      grantsFavouredWeapon: true,
      description: "<p>Специалисты по уничтожению вражеской бронетехники: дополнительно +2 к бронебойности против машин и переброс 1 на урон по технике.</p>"
    },
    {
      slug: "skirmishers",
      name: "Застрельщики",
      book: "hammer",
      page: "34",
      optionType: "trainingDoctrine",
      cost: 4,
      aptitude: "ag",
      talents: ["Засада или Искусный наездник"],
      description: "<p>Мастера тактики «ударил-отступил»: дополнительные бонусы при атаке застигнутых врасплох врагов и манёвренном отходе.</p>"
    },
    {
      slug: "anti-aircraft",
      name: "Зенитчики",
      book: "hammer",
      page: "34",
      optionType: "trainingDoctrine",
      cost: 4,
      aptitude: "bs",
      talents: ["Свинцовый дождь"],
      description: "<p>Дополнительный бонус +10 к Дальнему бою при стрельбе по самолётам, глиссерам и летающим существам.</p>"
    },
    {
      slug: "infiltrators",
      name: "Лазутчики",
      book: "hammer",
      page: "35",
      optionType: "trainingDoctrine",
      cost: 4,
      skills: ["Скрытность"],
      talents: ["Бой вслепую"],
      description: "<p>При совместной скрытности отделения двое и более бойцов могут использовать наилучший показатель Ловкости в группе для тестов «Скрытности».</p>"
    },
    {
      slug: "heavy-lancers",
      name: "Тяжёлая кавалерия",
      book: "hammer",
      page: "35",
      optionType: "trainingDoctrine",
      cost: 5,
      aptitude: "ws",
      talents: ["Неостановимый натиск"],
      kitItems: ["Охотничье копьё"],
      description: "<p>Ударные панцирные кавалеристы: сокрушительный таранный натиск копьём сбивает пехоту с ног.</p>"
    },
    {
      slug: "defenders-of-the-faith",
      name: "Защитники веры",
      book: "shield",
      page: "29",
      optionType: "trainingDoctrine",
      cost: 2,
      characteristicModifiers: chars({ wp: 3 }),
      skills: ["Обыденное знание (Имперская вера)", "Обыденное знание (Экклезиархия)"],
      talents: ["Непоколебимая вера"],
      description: "<p>Солдаты, воспитанные в пламенном благочестии и непоколебимой верности Имперскому Культу.</p>"
    },
    {
      slug: "defenders-of-the-omnissiah",
      name: "Защитники Омниссии",
      book: "shield",
      page: "29",
      optionType: "trainingDoctrine",
      cost: 3,
      aptitude: "tech",
      skills: ["Обыденное знание (Адептус Механикус)", "Технология"],
      talents: ["Ритуал освобождения"],
      description: "<p>Полки, связанные священными клятвами с Культом Машины и обученные литаниям ухода за духами оружия (склонность «Техника»).</p>"
    },
    {
      slug: "crusaders-doctrine",
      name: "Крестоносцы",
      book: "shield",
      page: "30",
      optionType: "trainingDoctrine",
      cost: 3,
      characteristicModifiers: chars({ ws: 2 }),
      talents: ["Неистовство", "Ненависть (Еретики)"],
      description: "<p>Фанатичные воины священного похода, несущие праведную ярость Бога-Императора еретикам и ксеносам.</p>"
    },
    {
      slug: "demolitionists",
      name: "Подрывники",
      book: "shield",
      page: "30",
      optionType: "trainingDoctrine",
      cost: 4,
      characteristicModifiers: chars({ int: 2 }),
      skills: ["Технология", "Управление (Наземный транспорт)"],
      talents: ["Стальные нервы"],
      kitItems: ["Респиратор (Изолирующий противогаз)", "Подрывной заряд"],
      description: "<p>Осадные подрывники с самоходной танкеткой «Циклоп» на отделение и бонусом +10 ко всем тестам взрывотехники.</p>"
    },
    {
      slug: "sappers",
      name: "Сапёры",
      book: "shield",
      page: "30",
      optionType: "trainingDoctrine",
      cost: 3,
      characteristicModifiers: chars({ int: 2 }),
      skills: ["Безопасность", "Ремесло (Техномат)", "Технология"],
      talents: ["Ритуал освобождения"],
      kitItems: ["Лазерный резак"],
      description: "<p>Военные инженеры и минёры: +10 к возведению и подрыву укреплений, прокладке подкопов и обезвреживанию ловушек.</p>"
    },
    {
      slug: "snipers-doctrine",
      name: "Снайперы",
      book: "shield",
      page: "30",
      optionType: "trainingDoctrine",
      cost: 2,
      characteristicModifiers: chars({ bs: 2 }),
      talents: ["Меткий стрелок"],
      kitItems: ["Длиннолаз"],
      description: "<p>Полковая школа меткой стрельбы на сверхдальние дистанции из длиннолазов и снайперских винтовок.</p>"
    },

    /* ====================================================================== */
    /*  5. SPECIAL EQUIPMENT DOCTRINES — Hammer (1-4) & Shield (1-4)          */
    /* ====================================================================== */
    {
      slug: "combat-mounts-doctrine",
      name: "Боевые скакуны",
      book: "hammer",
      page: "35",
      optionType: "equipmentDoctrine",
      cost: 5,
      kitItems: ["Седло и упряжь", "Полевой паёк (недельный запас)"],
      description: "<p>Каждый боец полка обеспечен объезженным боевым скакуном, седлом, упряжью, двумя седельными сумками и двухнедельным фуражом.</p>"
    },
    {
      slug: "breacher-equipment",
      name: "Инженерно-штурмовое снаряжение",
      book: "hammer",
      page: "36",
      optionType: "equipmentDoctrine",
      cost: 6,
      kitItems: ["Лазкарабин", "Комби-инструмент", "Инфопланшет", "Шанцевый инструмент 9-70", "Лазерный резак", "Подрывной заряд"],
      description: "<p>Полный комплект осадных штурмовиков: шанцевый инструмент 9-70, комби-инструмент, инфопланшет, лазерный резак, осадный ауспик и 6 подрывных зарядов («Аид» на отделение по решению ведущего).</p>"
    },
    {
      slug: "covert-strike-gear",
      name: "Снаряжение диверсантов",
      book: "hammer",
      page: "36",
      optionType: "equipmentDoctrine",
      cost: 5,
      kitItems: ["Синтекожа (Бодиглав)", "Тепловизионные очки"],
      description: "<p>Костюм из синтекожи и тепловизионные очки каждому бойцу, а также +10 к Снабжению на хамелеолин, глушители, гравишюты, ауспики и взрывчатку.</p>"
    },
    {
      slug: "forward-observation-gear",
      name: "Снаряжение для передового наблюдения",
      book: "hammer",
      page: "36",
      optionType: "equipmentDoctrine",
      cost: 4,
      kitItems: ["Магнокль (Полевой бинокль)", "Хамелеолиновый плащ", "Ручной целеуказатель", "Пикт-рекордер"],
      description: "<p>Аппаратура корректировщиков артогня и глубинной разведки: магнокль, хамелеолиновый плащ и ручной целеуказатель каждому бойцу + два пикт-рекордера на отделение.</p>"
    },
    {
      slug: "vox-warfare-suite",
      name: "Средства вокс-электронной борьбы",
      book: "hammer",
      page: "36",
      optionType: "equipmentDoctrine",
      cost: 4,
      kitItems: ["Инфопланшет", "Микро-бусина (Личный вокс)", "Комби-инструмент", "Ауспик (Биосканер)", "Ранцевая вокс-станция"],
      description: "<p>Комплекс радиоперехвата и постановки помех: инфопланшет, микро-бусина и электроинструменты каждому бойцу; вокс-станция, 2 ауспика и подавитель вокс-сигнала на отделение.</p>"
    },
    {
      slug: "automated-artillery",
      name: "Автоматизированная артиллерия",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 2,
      kitItems: [],
      description: "<p>Каждому отделению придана автоматическая сторожевая орудийная турель «Тарантул».</p>"
    },
    {
      slug: "sabre-battery",
      name: "Батареи «Сабель»",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 3,
      kitItems: [],
      description: "<p>Каждый боец расчёта обеспечен оборонительной орудийной платформой «Сабля» со спаренным вооружением.</p>"
    },
    {
      slug: "breaching-augurs",
      name: "Бурильная техника",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 2,
      kitItems: [],
      description: "<p>Отделению придана подземная мельта-бурильная машина «Аид» для внезапных прорывов сквозь скалы и бункеры.</p>"
    },
    {
      slug: "bounties-of-the-machine-cult",
      name: "Дары культа Машины",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 3,
      kitItems: [],
      description: "<p>Древние пакты с Адептус Механикус дают полку бонус +10 ко всем тестам Снабжения на получение силового, плазменного и мельта-оружия.</p>"
    },
    {
      slug: "cyber-enhanced-shield",
      name: "Кибернетические улучшения (Адептус Механикус)",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 3,
      kitItems: ["Бионическая рука", "Черепное бронирование"],
      description: "<p>Каждый боец полка начинает службу с двумя кибернетическими имплантатами среднего качества или одним имплантатом хорошего качества.</p>"
    },
    {
      slug: "ogryn-weapons-doctrine",
      name: "Огринское оружие",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 1,
      kitItems: [],
      description: "<p>+10 ко всем тестам Снабжения на «Огриноустойчивое» оружие; персонажи-огрины получают дробовик «Потрошитель» среднего качества и 4 магазина в стандартный набор.</p>"
    },
    {
      slug: "sacred-relics-doctrine",
      name: "Священные реликвии",
      book: "shield",
      page: "31",
      optionType: "equipmentDoctrine",
      cost: 1,
      kitItems: ["Священные писания"],
      description: "<p>Отделение несёт в бой чтимый реликварий со святыми мощами (+10 против Страха и Подавления в радиусе видимости ковчега; утрата реликвии грозит бесчестьем).</p>"
    },
    {
      slug: "servitor-accompaniment",
      name: "Сервиторы-сопровождающие",
      book: "shield",
      page: "32",
      optionType: "equipmentDoctrine",
      cost: 2,
      kitItems: [],
      description: "<p>Гвардейцы этого полка вправе брать товарищей-сервиторов (многозадачных или рабочих моделей) вместо обычных товарищей-пехотинцев.</p>"
    },

    /* ====================================================================== */
    /*  6. REGIMENT DRAWBACKS — Hammer (Table 1-5) & Shield (Table 1-5)       */
    /*     (Stored with negative `cost` so RegimentWizard adds bonus points!) */
    /* ====================================================================== */
    {
      slug: "chivalric",
      name: "Культ рыцарства",
      book: "hammer",
      page: "37",
      optionType: "drawback",
      cost: -3,
      description: "<p><strong>Кодекс чести (+3 очка полка):</strong> трудный (-10) тест Силы Воли перед любой попыткой применить «Обман», ударить в спину или устроить нечестную засаду.</p>"
    },
    {
      slug: "few-in-number",
      name: "Малочисленные",
      book: "hammer",
      page: "37",
      optionType: "drawback",
      cost: -5,
      description: "<p><strong>Ограниченная численность (+5 очков полка):</strong> для восполнения павших товарищей отделение обязано пройти сложный (-20) тест Снабжения в бою или простой (+10) в тылу.</p>"
    },
    {
      slug: "mistrusted",
      name: "Недостойные доверия",
      book: "hammer",
      page: "37",
      optionType: "drawback",
      cost: -3,
      description: "<p><strong>Дурная репутация (+3 очка полка):</strong> штраф -10 ко всем тестам Товарищества с другими полками Гвардии, чинами Муниторума и местными властями.</p>"
    },
    {
      slug: "poorly-led",
      name: "Неумелое командование",
      book: "hammer",
      page: "38",
      optionType: "drawback",
      cost: -5,
      description: "<p><strong>Приказы дураков (+5 очков полка):</strong> штраф -10 ко всем тестам «Командования» в бою и регулярные бездарные приказы высшего штаба.</p>"
    },
    {
      slug: "dishonoured",
      name: "Обесчещенные",
      book: "hammer",
      page: "38",
      optionType: "drawback",
      cost: -3,
      description: "<p><strong>В поисках искупления (+3 очка полка):</strong> в бою трудный (-10) тест Силы Воли, чтобы отступить или сдать позицию (преодоление приказа приносит 1к5-2 очков безумия, мин. 1).</p>"
    },
    {
      slug: "doomed",
      name: "Обречённые",
      book: "hammer",
      page: "38",
      optionType: "drawback",
      cost: -7,
      description: "<p><strong>Ходячие мертвецы (+7 очков полка):</strong> бойцы полка не могут сжигать Очки Судьбы для спасения от верной гибели и получают штраф -10 к тестам Снабжения и выживания при бедствиях.</p>"
    },
    {
      slug: "poorly-provisioned",
      name: "Плохое снабжение",
      book: "hammer",
      page: "38",
      optionType: "drawback",
      cost: -4,
      kitPointsBonus: -10,
      description: "<p><strong>Недовооружённые и голодные (+4 очка полка):</strong> вдвое меньше стандартного боекомплекта и пайков, штраф -10 к тестам Снабжения и -10 очков стандартного полкового набора.</p>"
    },
    {
      slug: "regimental-rivalry",
      name: "Полковая вражда",
      book: "hammer",
      page: "39",
      optionType: "drawback",
      cost: -2,
      talents: ["Ненависть (Соперничающий полк)"],
      description: "<p><strong>Кровная вражда (+2 очка полка):</strong> таланты «Враг» и «Ненависть» к выбранному полку Имперской Гвардии; тест Силы Воли при встрече, чтобы не затеять драку.</p>"
    },
    {
      slug: "lost-home-world",
      name: "Потерянная родина",
      book: "hammer",
      page: "39",
      optionType: "drawback",
      cost: -5,
      talents: ["Ненависть (Погубители родины)"],
      description: "<p><strong>Вина выживших (+5 очков полка):</strong> родной мир уничтожен; бойцы начинают с 1к10 очками безумия, а павших товарищей невозможно восполнить земляками.</p>"
    },
    {
      slug: "condemned",
      name: "Приговорённые",
      book: "hammer",
      page: "40",
      optionType: "drawback",
      cost: -6,
      talents: ["Ледяное сердце или Неистовство или Паранойя или Яростный натиск"],
      kitItems: ["Ошейник со взрывчаткой"],
      description: "<p><strong>Штрафники без прощения (+6 очков полка):</strong> штраф -20 к Товариществу с властями и другими полками, -20 к Снабжению, ошейники со взрывчаткой и самые смертельные задания.</p>"
    },
    {
      slug: "scarred-by-loss",
      name: "Сломленные потерями",
      book: "hammer",
      page: "40",
      optionType: "drawback",
      cost: -2,
      description: "<p><strong>Психическая травма (+2 очка полка):</strong> 1к10 стартовых очков безумия; при провале теста Силы Воли на 3+ ступени боец оглушён до конца следующего хода.</p>"
    },
    {
      slug: "cloud-of-suspicion",
      name: "Тень подозрений",
      book: "hammer",
      page: "41",
      optionType: "drawback",
      cost: -3,
      talents: ["Паранойя"],
      description: "<p><strong>Под надзором (+3 очка полка):</strong> талант «Враг (Инквизиция / Адептус Арбитес / Комиссариат)» и «Паранойя»; любая неудача привлекает карательное расследование.</p>"
    },
    {
      slug: "honour-bound",
      name: "Честь прежде всего",
      book: "hammer",
      page: "41",
      optionType: "drawback",
      cost: -4,
      description: "<p><strong>Гордость превыше разума (+4 очка полка):</strong> трудный (-10) тест Силы Воли, чтобы отвергнуть вызов на поединок или стерпеть оскорбление чести полка.</p>"
    },
    {
      slug: "iconoclasts",
      name: "Вольнодумцы",
      book: "shield",
      page: "32",
      optionType: "drawback",
      cost: -3,
      description: "<p><strong>В тени света Императора (+3 очка полка):</strong> подозрение Экклезиархии накладывает штраф -10 на социальные тесты со священниками и набожными имперцами.</p>"
    },
    {
      slug: "primitives-drawback",
      name: "Дикари",
      book: "shield",
      page: "32",
      optionType: "drawback",
      cost: -5,
      description: "<p><strong>Безнадёжные дикари (+5 очков полка):</strong> штраф -5 на тесты Ближнего и Дальнего боя с любым оружием сложнее низкотехнологичного (даже при наличии Владения оружием).</p>"
    },
    {
      slug: "warp-delayed",
      name: "Затерявшиеся в Варпе",
      book: "shield",
      page: "33",
      optionType: "drawback",
      cost: -4,
      description: "<p><strong>В списках не значатся (+4 очка полка):</strong> любой дубль на тесте Снабжения означает автоматический провал из-за бюрократической путаницы эпох; старт с 1к5 очками безумия.</p>"
    },
    {
      slug: "tainted-drawback",
      name: "Осквернённые",
      book: "shield",
      page: "33",
      optionType: "drawback",
      cost: -3,
      description: "<p><strong>Прикосновение Варпа (+3 очка полка):</strong> бойцы начинают игру с 1к10 очками порчи и штрафом -10 на сопротивление скверне Губительных Сил.</p>"
    },
    {
      slug: "traitors-drawback",
      name: "Предатели",
      book: "shield",
      page: "33",
      optionType: "drawback",
      cost: -5,
      talents: ["Связи (Ренегаты)"],
      description: "<p><strong>Враги Империума (+5 очков полка):</strong> мятежный или сепаратистский полк (например, Северова Домината): снабжение Муниторума недоступно (база 0, -10), «Враг (Имперская Гвардия)».</p>"
    },
    {
      slug: "conscripts",
      name: "Призывники",
      book: "shield",
      page: "34",
      optionType: "drawback",
      cost: -3,
      description: "<p><strong>Недобровольцы (+3 очка полка):</strong> насильно согнанные рекруты получают штраф -10 на тесты Страха и Подавления огнём, когда поблизости нет командира или комиссара.</p>"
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
