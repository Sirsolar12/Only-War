import { makeItemDoc } from "../pack-helpers.mjs";

const ZERO_CHARS = () => ({ ws: 0, bs: 0, s: 0, t: 0, ag: 0, int: 0, per: 0, wp: 0, fel: 0 });
const chars = (patch = {}) => ({ ...ZERO_CHARS(), ...patch });

/* -------------------------------------------------------------------------- */
/*  1. Regiment Options (`regiment-options` pack — Chapter II, Tables 2-1..5) */
/* -------------------------------------------------------------------------- */

export function buildRegimentOptionDocs() {
  const entries = [
    // --- Home Worlds & Origins (Table 2-1) ---
    {
      slug: "highborn",
      name: "Аристократия",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["fel", "int", "ws"] }],
      woundsModifier: -1,
      skills: ["Обыденное знание (Администратум)", "Сбор информации", "Язык (Высокий готик)"],
      talents: ["Аура власти или Связи (Аристократия)"],
      page: "48",
      description: "<p><strong>Плавная речь:</strong> не получают «Язык (Низкий готик)» при создании, но свободно говорят на нём без тестов.</p><p><strong>Изобилие ресурсов:</strong> стартовый уровень снабжения отделения +10.</p><p><strong>Долг и честь:</strong> -10 на Обаяние, Сбор информации и Обман с простолюдинами; +10 со знатью и властями.</p><p><strong>Стартовые раны:</strong> -1.</p>"
    },
    {
      slug: "imperial-world",
      name: "Имперский мир",
      optionType: "homeWorld",
      cost: 1,
      characteristicModifiers: chars({ wp: 3 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["ws", "bs", "s", "t", "ag", "int", "per", "fel"] }],
      woundsModifier: 0,
      skills: ["Обыденное знание (Империум)", "Обыденное знание (Имперская вера)", "Язык (Низкий готик)"],
      talents: ["Ненависть (Мутанты)"],
      page: "49",
      description: "<p><strong>Блаженное неведение:</strong> штраф -5 на все тесты умения «Запретное знание».</p><p><strong>Убей мутанта:</strong> талант «Ненависть (Мутанты)».</p>"
    },
    {
      slug: "penitent",
      name: "Кающиеся грешники",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["fel", "t", "wp"] }],
      woundsModifier: 2,
      skills: ["Запугивание", "Обыденное знание (Имперская вера)", "Обыденное знание (Экклезиархия)", "Язык (Низкий готик)"],
      talents: ["Стальные нервы или Ортопраксия или Непоколебимая вера"],
      page: "49",
      description: "<p><strong>Лишь одной жизнью можно пожертвовать:</strong> простой (+10) тест Силы Воли, чтобы отступить из боя или сберечь собственную жизнь.</p><p><strong>Неуёмное рвение:</strong> переброс проваленных тестов Обаяния для разжигания религиозного рвения или ненависти.</p><p><strong>Стартовые раны:</strong> +2.</p>"
    },
    {
      slug: "death-world",
      name: "Мир смерти",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["per", "s", "t"] }],
      woundsModifier: 2,
      skills: ["Выживание (+10)"],
      talents: ["Чуткий сон или Молниеносные рефлексы или Сопротивляемость (Токсины)"],
      page: "50",
      description: "<p><strong>Неграмотные:</strong> говорят на Низком готике, но не умеют читать и писать без изучения умения.</p><p><strong>Недоверие к чужакам:</strong> штраф -10 на социальные тесты в официальной обстановке и с чужаками.</p><p><strong>Стартовые раны:</strong> +2.</p>"
    },
    {
      slug: "fortress-world",
      name: "Мир-крепость",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["bs", "wp", "t"] }],
      woundsModifier: 0,
      skills: ["Обыденное знание (Война)", "Обыденное знание (Империум)", "Обыденное знание (Имперская Гвардия)", "Язык (Низкий готик)"],
      talents: ["Стальные нервы или Спринт", "Ненависть (Избранный враг)"],
      page: "51",
      description: "<p><strong>Взращённые для войны:</strong> средний (+0) тест Силы Воли, чтобы действовать против уставов Имперской Гвардии.</p><p><strong>Ненавистный враг:</strong> талант «Ненависть» против врага родного мира; простой (+10) тест Силы Воли, чтобы не атаковать при встрече.</p>"
    },
    {
      slug: "hive-world",
      name: "Мир-улей",
      optionType: "homeWorld",
      cost: 3,
      characteristicChoices: [{ amount: 3, count: 2, options: ["ag", "fel", "per"] }],
      woundsModifier: -1,
      skills: ["Обман", "Обыденное знание (Империум)", "Язык (Низкий готик)"],
      talents: ["Обострённые чувства (Слух) или Паранойя или Непримечательный"],
      page: "52",
      description: "<p><strong>Привычка к толпе:</strong> толпа не считается пересечённой местностью.</p><p><strong>Привязанный к улью:</strong> -10 на тесты Выживания вне искусственных сооружений.</p><p><strong>Стартовые раны:</strong> -1.</p>"
    },
    {
      slug: "schola-progenium",
      name: "Схола Прогениум",
      optionType: "homeWorld",
      cost: 3,
      characteristicModifiers: chars({ wp: 3 }),
      characteristicChoices: [{ amount: 3, count: 1, options: ["ws", "bs"] }],
      woundsModifier: 1,
      skills: ["Обыденное знание (Война)", "Обыденное знание (Империум)", "Обыденное знание (Имперская Гвардия)", "Язык (Высокий готик) (+10)", "Язык (Низкий готик) (+10)"],
      talents: ["Аура власти или Непоколебимая вера"],
      page: "52",
      description: "<p><strong>Лишь смерть окончит служение:</strong> суровая выучка Схолы Прогениум даёт талант «Аура власти» или «Непоколебимая вера» и +1 рану.</p>"
    },
    {
      slug: "penal-colony",
      name: "Штрафная колония",
      optionType: "homeWorld",
      cost: 2,
      characteristicChoices: [{ amount: 3, count: 2, options: ["ag", "s", "t"] }],
      woundsModifier: 1,
      kitPointsBonus: -15,
      skills: ["Запугивание", "Язык (Низкий готик)"],
      talents: ["Связи (Преступный мир) или Уличный боец"],
      page: "53",
      description: "<p><strong>Барыги:</strong> +10 на тесты снабжения для получения контрабанды и нелегальных товаров.</p><p><strong>Негодяи и отбросы:</strong> бюджет стандартного полкового набора снижен на 15 очков (до базовых 15).</p><p><strong>Стартовые раны:</strong> +1.</p>"
    },

    // --- Commanding Officers (Table 2-2) ---
    {
      slug: "commander-supine",
      name: "Бездеятельный",
      optionType: "commandingOfficer",
      cost: 1,
      skills: ["Обыденное знание (Имперская вера)", "Обыденное знание (Экклезиархия)"],
      page: "54",
      description: "<p>Безынициативный, но верный командир. Солдатам остаётся уповать на Имперскую веру.</p>"
    },
    {
      slug: "commander-maverick",
      name: "Бунтарь",
      optionType: "commandingOfficer",
      cost: 2,
      talents: ["Сопротивляемость (Страх)"],
      page: "54",
      description: "<p>Непредсказуемый народный любимец, за которым солдаты идут в огонь и в воду.</p>"
    },
    {
      slug: "commander-melancholic",
      name: "Меланхолик",
      optionType: "commandingOfficer",
      cost: 2,
      talents: ["Аура власти"],
      page: "54",
      description: "<p>Опалённый войной задумчивый командир; подчинённые привыкли брать инициативу в свои руки.</p>"
    },
    {
      slug: "commander-sanguine",
      name: "Оптимист",
      optionType: "commandingOfficer",
      cost: 2,
      talents: ["Крепкий орешек"],
      page: "54",
      description: "<p>Амбициозный полковник, вдохновляющий солдат выкладываться на пределе возможностей.</p>"
    },
    {
      slug: "commander-bilious",
      name: "Параноик",
      optionType: "commandingOfficer",
      cost: 2,
      talents: ["Паранойя"],
      page: "55",
      description: "<p>Подозрительный командир, превозносящий постоянную бдительность и настороженность.</p>"
    },
    {
      slug: "commander-circumspect",
      name: "Перестраховщик",
      optionType: "commandingOfficer",
      cost: 2,
      talents: ["Дальновидность"],
      page: "55",
      description: "<p>Осторожный тактик, приучивший солдат тщательно оценивать обстановку перед ударом.</p>"
    },
    {
      slug: "commander-fixed",
      name: "Упрямец",
      optionType: "commandingOfficer",
      cost: 1,
      skills: ["Командование"],
      page: "55",
      description: "<p>Непоколебимый в своих решениях полковник, обучающий солдат твёрдой субординации.</p>"
    },
    {
      slug: "commander-phlegmatic",
      name: "Флегматик",
      optionType: "commandingOfficer",
      cost: 1,
      skills: ["Обыденное знание (Имперская Гвардия)", "Обыденное знание (Война)"],
      page: "55",
      description: "<p>Немногословный профессионал, отдающий выверенные до мелочей приказы.</p>"
    },
    {
      slug: "commander-choleric",
      name: "Холерик",
      optionType: "commandingOfficer",
      cost: 2,
      talents: ["Мгновенная реакция"],
      page: "55",
      description: "<p>Решительный воин с передовой; его подчинённые всегда готовы мгновенно вступить в бой.</p>"
    },

    // --- Regiment Types (Table 2-3) ---
    {
      slug: "drop-troops",
      name: "Десантный полк",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ ag: 3, fel: -3 }),
      skills: ["Управление (Воздушный транспорт)"],
      talents: ["Мягкое падение"],
      kitItems: ["Лазкарабин", "Батарея (основная) x4", "Гвардейский флак-доспех", "Респиратор", "Гравишют", "Фраг-граната x2", "Дымовая граната x2"],
      page: "56",
      description: "<p>Узкоспециализированные воздушно-десантные части, высаживающиеся на гравишютах глубоко в тыл врага.</p>"
    },
    {
      slug: "hunter-killer",
      name: "Истребительный полк",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ bs: 3, s: -3 }),
      skills: ["Управление (Наземный транспорт)"],
      talents: ["Сопротивляемость (Страх)"],
      kitItems: ["Шагоход «Страж» или танк «Цербер» (на отделение)"],
      page: "56",
      description: "<p>Мобильные противотанковые и ударные экипажи шагоходов «Страж» и огнемётных машин «Цербер».</p>"
    },
    {
      slug: "light-infantry",
      name: "Полк лёгкой пехоты",
      optionType: "regimentType",
      cost: 2,
      characteristicModifiers: chars({ ag: 3, t: -3 }),
      skills: ["Навигация (Наземная)"],
      talents: ["Спринт"],
      kitItems: ["Лазкарабин", "Батарея (основная) x4", "Флак-жилет", "Флак-шлем", "Фраг-граната x2", "Дымовая граната x2"],
      page: "56",
      description: "<p>Манёвренные застрельщики и мастера засад на пересечённой местности.</p>"
    },
    {
      slug: "line-infantry",
      name: "Полк линейной пехоты",
      optionType: "regimentType",
      cost: 2,
      characteristicModifiers: chars({ s: 3, int: -3 }),
      skills: ["Атлетика"],
      talents: ["Быстрая перезарядка"],
      kitItems: ["Лазган М36", "Батарея (основная) x4", "Гвардейский флак-доспех", "Фраг-граната x2", "Крак-граната x2"],
      page: "57",
      description: "<p>Становой хребет Имперской Гвардии, опора любого наступления и любой обороны.</p>"
    },
    {
      slug: "mechanised-infantry",
      name: "Полк механизированной пехоты",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ ag: 3, per: -3 }),
      skills: ["Управление (Наземный транспорт)"],
      talents: ["Быстрая перезарядка"],
      kitItems: ["Лазган М36", "Батарея (основная) x4", "Гвардейский флак-доспех", "Фраг-граната x2", "Крак-граната x2", "БМП «Химера» (на отделение)"],
      page: "57",
      description: "<p>Мотострелковые подразделения «Бронированного кулака», идущие в бой на БМП «Химера».</p>"
    },
    {
      slug: "siege-infantry",
      name: "Полк осадной пехоты",
      optionType: "regimentType",
      cost: 2,
      characteristicModifiers: chars({ t: 3, int: -3 }),
      skills: ["Технология"],
      talents: ["Стальные нервы"],
      kitItems: ["Лазган М36", "Батарея (основная) x6", "Гвардейский флак-доспех", "Респиратор", "Пехотная лопатка", "Фраг-граната x2", "Фотонная граната x2"],
      page: "57",
      description: "<p>Мастера траншейной войны и многолетних осадных операций.</p>"
    },
    {
      slug: "recon-regiment",
      name: "Полк разведки",
      optionType: "regimentType",
      cost: 3,
      characteristicModifiers: chars({ per: 3, wp: -3 }),
      skills: ["Бдительность"],
      talents: ["Боевое чутьё"],
      kitItems: ["Магнокль", "Шагоход «Страж» или БМП «Химера» (на отделение)"],
      page: "58",
      description: "<p>Передовые разведывательные отряды, действующие далеко впереди основных сил.</p>"
    },
    {
      slug: "armoured-regiment",
      name: "Танковый полк",
      optionType: "regimentType",
      cost: 4,
      characteristicModifiers: chars({ ws: -3, int: 3 }),
      skills: ["Управление (Наземный транспорт)"],
      talents: ["Ритуал освобождения"],
      kitItems: ["Комби-инструмент", "Танк «Леман Русс» (на отделение)"],
      page: "58",
      description: "<p>Стальной кулак Имперской Гвардии, ведущий в бой могучие танки «Леман Русс».</p>"
    },

    // --- Training Doctrines (Table 2-4) ---
    {
      slug: "survivalists",
      name: "Выживальщики",
      optionType: "trainingDoctrine",
      cost: 4,
      aptitude: "ag",
      page: "58",
      description: "<p>Склонность: Ловкость. Переброс проваленных тестов Выживания и Навигации (Наземная) в избранном типе местности.</p>"
    },
    {
      slug: "iron-discipline-doctrine",
      name: "Железная дисциплина (Доктрина)",
      optionType: "trainingDoctrine",
      cost: 3,
      aptitude: "wp",
      page: "59",
      description: "<p>Склонность: Сила Воли. Непреклонная верность долгу и командованию.</p>"
    },
    {
      slug: "hardened-fighters",
      name: "Закалённые бойцы",
      optionType: "trainingDoctrine",
      cost: 2,
      characteristicModifiers: chars({ ws: 2 }),
      talents: ["Уличный боец"],
      kitItems: ["Монозаточка на стандартное оружие ближнего боя"],
      page: "59",
      description: "<p>+2 к Ближнему бою, талант «Уличный боец» и монозаточка для полкового клинка.</p>"
    },
    {
      slug: "favoured-foe",
      name: "Заклятый враг",
      optionType: "trainingDoctrine",
      cost: 3,
      skills: ["Запретное знание (Избранный враг)"],
      talents: ["Ненависть (Избранный враг)"],
      page: "59",
      description: "<p>Полк специализируется на истреблении конкретного врага Человечества.</p>"
    },
    {
      slug: "die-hards",
      name: "Крепкие орешки",
      optionType: "trainingDoctrine",
      cost: 3,
      aptitude: "t",
      page: "59",
      description: "<p>Склонность: Выносливость. Бойцы смело встречают любые ужасы войны лицом к лицу.</p>"
    },
    {
      slug: "sharpshooters",
      name: "Меткие стрелки",
      optionType: "trainingDoctrine",
      cost: 4,
      aptitude: "bs",
      talents: ["Меткий выстрел"],
      page: "59",
      description: "<p>Склонность: Дальний бой и стартовый талант «Меткий выстрел».</p>"
    },
    {
      slug: "close-order-drill",
      name: "Строевая подготовка",
      optionType: "trainingDoctrine",
      cost: 2,
      talents: ["Боевое построение или Плечом к плечу"],
      page: "59",
      description: "<p>Солдаты обучены действовать плотным строем плечом к плечу со своими товарищами.</p>"
    },

    // --- Special Equipment Doctrines (Table 2-5) ---
    {
      slug: "cyber-enhanced",
      name: "Аугментика",
      optionType: "equipmentDoctrine",
      cost: 2,
      page: "60",
      description: "<p>Давние связи с Адептус Механикус: бонус +10 на все тесты снабжения для получения бионики и имплантатов.</p>"
    },
    {
      slug: "combat-drugs",
      name: "Боевые наркотики",
      optionType: "equipmentDoctrine",
      cost: 2,
      kitItems: ["Инъектор", "Стимм x5 (или Озверин x3)"],
      page: "60",
      description: "<p>В стандартный полковой набор входят инъектор и боевые стимуляторы.</p>"
    },
    {
      slug: "demolitions",
      name: "Взрывчатка",
      optionType: "equipmentDoctrine",
      cost: 3,
      page: "60",
      description: "<p>Бонус +10 на все тесты снабжения для получения гранат, ракет, взрывчатки и специальных танковых снарядов.</p>"
    },
    {
      slug: "warrior-weapons",
      name: "Оружие воинов",
      optionType: "equipmentDoctrine",
      cost: 3,
      skills: ["Парирование"],
      kitItems: ["Лазпистолет", "Батарея (пистолетная) x2", "Меч"],
      page: "60",
      description: "<p>Умение «Парирование»; главное оружие заменяется на лазпистолет и низкотехнологичное клинковое оружие.</p>"
    },
    {
      slug: "scavengers",
      name: "Трофеи",
      optionType: "equipmentDoctrine",
      cost: 3,
      page: "60",
      description: "<p>По желанию +10 к любому тесту снабжения, но при выпадении дубля мародёрство привлекает внимание начальства или Муниторума.</p>"
    },
    {
      slug: "chameleoline",
      name: "Хамелеолин",
      optionType: "equipmentDoctrine",
      cost: 3,
      kitItems: ["Хамелеолиновый плащ"],
      page: "61",
      description: "<p>Полк оснащён хамелеолиновыми плащами или маскировочным покрытием брони (+20 к Скрытности).</p>"
    },
    {
      slug: "well-provisioned",
      name: "Хорошее снабжение",
      optionType: "equipmentDoctrine",
      cost: 3,
      kitItems: ["Дополнительные магазины x2", "Дополнительные пайки (2 недели)", "Дополнительные гранаты"],
      page: "61",
      description: "<p>Увеличенный боекомплект, рационы и +10 к тестам снабжения на топливо и запчасти для полковой техники.</p>"
    },

    // --- Regimental Drawbacks (Bonus Creation Points) ---
    {
      slug: "drawback-the-few",
      name: "Немногочисленный полк",
      optionType: "drawback",
      cost: -5,
      page: "62",
      description: "<p>Даёт +5 очков создания полка. Пополнения для замены павших товарищей требуют сложного (-20) теста снабжения.</p>"
    },
    {
      slug: "drawback-tainted-honour",
      name: "Запятнанная честь",
      optionType: "drawback",
      cost: -3,
      page: "62",
      description: "<p>Даёт +3 очка создания полка. Полк опозорен былым проступком: штраф -10 на социальные тесты с другими частями Гвардии и Комиссариатом.</p>"
    },
    {
      slug: "drawback-lost-homeworld",
      name: "Потерянный родной мир",
      optionType: "drawback",
      cost: -4,
      woundsModifier: 0,
      page: "62",
      description: "<p>Даёт +4 очка создания полка. Родной мир полка уничтожен; пополнения приходят только за счёт слияния с чужими частями.</p>"
    },
    {
      slug: "drawback-mistrust-of-psykers",
      name: "Недоверие к псайкерам",
      optionType: "drawback",
      cost: -2,
      page: "62",
      description: "<p>Даёт +2 очка создания полка. Штраф -10 на все тесты взаимодействия с псайкерами; полк не включает санкционированных псайкеров без приказа штаба.</p>"
    },
    {
      slug: "drawback-poorly-provisioned",
      name: "Скудное снабжение",
      optionType: "drawback",
      cost: -3,
      kitPointsBonus: -10,
      page: "62",
      description: "<p>Даёт +3 очка создания полка, но снижает стартовый бюджет стандартного набора на 10 очков.</p>"
    },
    {
      slug: "drawback-warp-delayed",
      name: "Задержанные Варпом",
      optionType: "drawback",
      cost: -2,
      page: "62",
      description: "<p>Даёт +2 очка создания полка. Полк провёл десятилетия или века в перелёте Варпа; его снаряжение и уставы устарели (-5 к снабжению).</p>"
    }
  ];

  return entries.map((e, idx) =>
    makeItemDoc({
      pack: "regiment-options",
      slug: e.slug,
      name: e.name,
      type: "regimentOption",
      img: "icons/svg/shield.svg",
      sort: (idx + 1) * 100,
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
        source: { book: "core", page: e.page },
        description: e.description
      }
    })
  );
}

/* -------------------------------------------------------------------------- */
/*  2. Specialties (`specialties` pack — Chapter III, 12 Core Specialties)    */
/* -------------------------------------------------------------------------- */

export function buildSpecialtyDocs() {
  const entries = [
    {
      slug: "heavy-gunner",
      name: "Специалист по тяжёлому вооружению",
      tier: "core",
      startingXpBudget: 600,
      characteristicBonus: { key: "t", amount: 5, choices: [] },
      aptitudes: ["per", "t", "bs", "defence", "offence", "fel"],
      woundsBase: 10,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: ["Запугивание", "Обыденное знание (Война)", "Обыденное знание (Имперская Гвардия)"],
      startingTalents: ["Владение оружием (Низкотехнологичное)", "Владение оружием (Тяжёлое)", "Железная челюсть"],
      startingGear: ["Тяжёлый стаббер (или Ракетная установка с 5 фраг-ракетами)"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Атлетика", "Выживание"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] }
      ],
      page: "74",
      description: "<p>Гвардейцы, владеющие тяжёлым оружием огневой поддержки и противотанковыми комплексами отделения.</p>"
    },
    {
      slug: "medic",
      name: "Военный врач",
      tier: "core",
      startingXpBudget: 600,
      characteristicBonus: { key: "int", amount: 5, choices: [] },
      aptitudes: ["per", "bs", "knowledge", "int", "fieldcraft", "wp"],
      woundsBase: 8,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: ["Медика", "Учёное знание (Химия)"],
      startingTalents: ["Владение оружием (Низкотехнологичное)"],
      startingGear: ["Диагностор", "Инъектор", "Медицинский набор"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Проницательность", "Ремесло (Химик)"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] },
        { label: "Выбор таланта", count: 1, options: ["Ледяное сердце", "Страдалец"] }
      ],
      page: "76",
      description: "<p>Полевые медики отделения, спасающие жизни товарищей под шквальным огнём врага.</p>"
    },
    {
      slug: "operator",
      name: "Водитель",
      tier: "core",
      startingXpBudget: 600,
      characteristicBonus: { key: "ag", amount: 5, choices: [] },
      aptitudes: ["bs", "int", "ag", "fieldcraft", "tech", "fel"],
      woundsBase: 6,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: ["Управление (Наземный транспорт)", "Технология"],
      startingTalents: ["Владение оружием (Низкотехнологичное)", "Ритуал освобождения"],
      startingGear: ["Ауспик", "Блок мыслеуправления (БМУ)", "Комби-инструмент", "Инфопланшет", "Лазерный резак"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Обыденное знание (Техника)", "Навигация (Наземная)"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] }
      ],
      page: "78",
      description: "<p>Механики-водители и пилоты боевой техники Имперской Гвардии.</p>"
    },
    {
      slug: "sergeant",
      name: "Сержант",
      tier: "core",
      startingXpBudget: 600,
      characteristicBonus: { key: "fel", amount: 5, choices: [] },
      aptitudes: ["ws", "per", "t", "defence", "leadership", "s", "fel"],
      woundsBase: 10,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: ["Командование"],
      startingTalents: ["Владение оружием (Низкотехнологичное)", "Владение оружием (Цепное)"],
      startingGear: ["Лазпистолет", "Цепной меч"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Навигация (Наземная)", "Учёное знание (Тактика Империалис)"] },
        { label: "Выбор таланта командования", count: 1, options: ["Аура власти", "Железная дисциплина"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] }
      ],
      page: "80",
      description: "<p>Уважаемые унтер-офицеры и командиры отделений, ведущие бойцов личным примером и общими приказами.</p>"
    },
    {
      slug: "weapon-specialist",
      name: "Стрелок",
      tier: "core",
      startingXpBudget: 600,
      characteristicBonus: { key: "bs", amount: 5, choices: ["ws", "bs"] },
      aptitudes: ["ws", "bs", "finesse", "ag", "fieldcraft", "fel"],
      woundsBase: 8,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: ["Навигация (Наземная)", "Обыденное знание (Война)", "Обыденное знание (Имперская Гвардия)"],
      startingTalents: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)", "Владение оружием (Низкотехнологичное)"],
      startingGear: ["Лазган М36 (Хорошее качество)", "Фраг-граната x4"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Атлетика", "Выживание"] },
        { label: "Выбор стрелкового таланта", count: 1, options: ["Шквал лазогня", "Быстрая перезарядка"] }
      ],
      page: "82",
      description: "<p>Основа любого гвардейского отделения — меткие стрелки и мастера специального оружия.</p>"
    },
    {
      slug: "commissar",
      name: "Комиссар",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "fel", amount: 5, choices: [] },
      aptitudes: ["ws", "per", "finesse", "leadership", "ag", "wp", "fel"],
      woundsBase: 10,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: ["Обыденное знание (Имперская Гвардия)", "Учёное знание (Тактика Империалис)"],
      startingTalents: ["Аура власти", "Владение оружием (Болтерное)", "Владение оружием (Цепное)"],
      startingGear: ["Цепной меч (Хорошее качество)", "Болт-пистолет (Хорошее качество)", "Комиссарская униформа"],
      startingOrders: [],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Командование", "Запугивание"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] },
        { label: "Выбор таланта воли", count: 1, options: ["Ледяное сердце", "Непоколебимая вера"] }
      ],
      page: "84",
      description: "<p>Политический офицер Оффицио Префектус, поддерживающий железную дисциплину и боевой дух отделения. Не имеет товарища.</p>"
    },
    {
      slug: "ministorum-priest",
      name: "Священник Министорума",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "fel", amount: 5, choices: [] },
      aptitudes: ["ws", "per", "leadership", "social", "s", "wp", "fel"],
      woundsBase: 9,
      hasComrade: true,
      comradeType: "guardsman",
      startingSkills: ["Запретное знание (Ересь)", "Обыденное знание (Экклезиархия)", "Учёное знание (Имперская вера)"],
      startingTalents: ["Владение оружием (Зажигательное)", "Владение оружием (Низкотехнологичное)", "Владение оружием (Цепное)", "Ненависть (Еретики)", "Непоколебимая вера"],
      startingGear: ["Ряса Экклезиархии", "Огнемёт", "Цепной меч", "Памятка имперского гвардейца"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Обаяние", "Сбор информации"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] }
      ],
      page: "86",
      description: "<p>Полевой проповедник Адептус Министорум, несущий врагам Императора очищающее пламя и праведную ярость.</p>"
    },
    {
      slug: "ogryn",
      name: "Огрин",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "s", amount: 10, choices: [] },
      aptitudes: ["ws", "t", "bs", "defence", "offence", "s"],
      woundsBase: 25,
      hasComrade: true,
      comradeType: "ogryn",
      startingSkills: [],
      startingTalents: ["Владение оружием (Стаб)", "Владение оружием (Тяжёлое)"],
      startingTraits: ["Автостабилизация", "Коренастое", "Неуклюжий (Нелюдь)", "Но там темно!", "Размер (5)", "Сверхъестественная Выносливость (+2)", "Сверхъестественная Сила (+2)"],
      startingGear: ["Дробовик «Потрошитель»", "Фраг-граната x3"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Запугивание", "Выживание"] },
        { label: "Выбор таланта", count: 1, options: ["Крепкий орешек", "Железная челюсть"] }
      ],
      page: "88",
      description: "<p>Могучий нелюдь-здоровяк (+10 Сил, +10 Вын, -15 Инт, -10 Лов), сокрушающий врагов в первых рядах атаки.</p>"
    },
    {
      slug: "ratling",
      name: "Ратлинг",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "per", amount: 10, choices: [] },
      aptitudes: ["per", "bs", "finesse", "ag", "social", "fieldcraft", "fel"],
      woundsBase: 5,
      hasComrade: true,
      comradeType: "ratling",
      startingSkills: ["Обман", "Ремесло (Повар)"],
      startingTalents: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)", "Меткий выстрел"],
      startingTraits: ["Размер (3)"],
      startingGear: ["Длиннолаз (Хорошее качество)", "Хамелеолиновый плащ"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Бдительность", "Скрытность"] },
        { label: "Выбор таланта чувств", count: 1, options: ["Обострённые чувства (Зрение)", "Чуткий сон"] }
      ],
      page: "90",
      description: "<p>Низкорослый нелюдь-снайпер (+10 Вос, +10 Тов, -10 Вын), непревзойдённый стрелок и полковой добытчик.</p>"
    },
    {
      slug: "sanctioned-psyker",
      name: "Санкционированный псайкер",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "wp", amount: 5, choices: [] },
      aptitudes: ["per", "knowledge", "int", "psyker", "wp", "s"],
      woundsBase: 8,
      hasComrade: true,
      comradeType: "psyker",
      startingSkills: ["Запретное знание (Псайкеры)", "Обыденное знание (Адептус Астра Телепатика)", "Психическое чутьё", "Учёное знание (Криптология)"],
      startingTalents: ["Владение оружием (Низкотехнологичное)", "Обострённые чувства (Слух)"],
      startingTraits: ["Псайкер"],
      startingGear: ["Инфопланшет", "Психофокус", "Посох (Высшее качество)"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] }
      ],
      page: "92",
      description: "<p>Одарённый санкционат Схоластики Псайкана (Пси-рейтинг 2 и психосилы на сумму до 400 ОО).</p>"
    },
    {
      slug: "tech-priest-enginseer",
      name: "Техножрец-машиновед",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "int", amount: 5, choices: [] },
      aptitudes: ["ws", "t", "bs", "knowledge", "int", "s", "wp", "tech"],
      woundsBase: 8,
      hasComrade: true,
      comradeType: "servitor",
      startingSkills: ["Запретное знание (Адептус Механикус)", "Обыденное знание (Адептус Механикус)", "Обыденное знание (Техника)", "Технология"],
      startingTalents: ["Владение оружием (Силовое)", "Механодендрит (Вспомогательный)", "Механодендрит (Оружейный)"],
      startingTraits: ["Имплантаты Механикус"],
      startingGear: ["Священное масло", "Инфопланшет", "Комби-инструмент", "Блок мыслеуправления (БМУ)", "Ремесленный механодендрит"],
      startingOrders: ["Огонь!", "В бой!", "В укрытие!"],
      choiceGroups: [
        { label: "Выбор умения", count: 1, options: ["Запретное знание (Археотех)", "Логика"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] },
        { label: "Выбор таланта", count: 1, options: ["Ледяное сердце", "Ритуал освобождения"] }
      ],
      page: "94",
      description: "<p>Посвящённый жрец Адептус Механикус в сопровождении сервитора, исцеляющий гнев машинных духов.</p>"
    },
    {
      slug: "storm-trooper",
      name: "Штурмовик",
      tier: "support",
      startingXpBudget: 300,
      characteristicBonus: { key: "t", amount: 5, choices: [] },
      aptitudes: ["t", "bs", "finesse", "ag", "offence", "fieldcraft"],
      woundsBase: 12,
      hasComrade: false,
      comradeType: "guardsman",
      startingSkills: ["Бдительность", "Учёное знание (Тактика Империалис)", "Скрытность"],
      startingTalents: ["Владение оружием (Низкотехнологичное)", "Нокдаун"],
      startingGear: ["Пробивной лазган (Хорошее качество)", "Панцирный доспех штурмовика"],
      startingOrders: [],
      choiceGroups: [
        { label: "Выбор умения 1", count: 1, options: ["Запугивание", "Безопасность"] },
        { label: "Выбор умения 2", count: 1, options: ["Уклонение", "Парирование"] },
        { label: "Выбор таланта", count: 1, options: ["Быстрое выхватывание", "Быстрая перезарядка"] },
        { label: "Выбор владения оружием", count: 1, options: ["Владение оружием (Лазерное)", "Владение оружием (Стаб)"] }
      ],
      page: "96",
      description: "<p>Элитный выпускник Схолы Прогениум, вооружённый пробивным лазганом и панцирным доспехом. Действует без товарища.</p>"
    }
  ];

  return entries.map((e, idx) =>
    makeItemDoc({
      pack: "specialties",
      slug: e.slug,
      name: e.name,
      type: "specialty",
      img: "icons/svg/combat.svg",
      sort: (idx + 1) * 100,
      system: {
        tier: e.tier,
        transitionCost: 0,
        startingXpBudget: e.startingXpBudget,
        prerequisites: "",
        characteristicBonus: e.characteristicBonus,
        aptitudes: e.aptitudes,
        woundsBase: e.woundsBase,
        hasComrade: e.hasComrade,
        comradeType: e.comradeType,
        startingSkills: e.startingSkills,
        startingTalents: e.startingTalents,
        startingTraits: e.startingTraits ?? [],
        startingGear: e.startingGear,
        startingOrders: e.startingOrders,
        choiceGroups: e.choiceGroups,
        source: { book: "core", page: e.page },
        description: e.description
      }
    })
  );
}

/* -------------------------------------------------------------------------- */
/*  3. Comrade & Squad Orders (`orders` pack — Chapters III & VIII)           */
/* -------------------------------------------------------------------------- */

export function buildOrderDocs() {
  const entries = [
    // Universal Base Comrade Orders (Chapter VIII, p. 261)
    {
      slug: "ranged-volley",
      name: "Огонь!",
      orderType: "comrade",
      action: "half",
      xpCost: 0,
      grantedFree: true,
      prerequisites: "Базовый приказ товарищу",
      page: "261",
      description: "<p>Товарищ равняется с персонажем и ведёт совместный огонь. Игровой персонаж получает бонус <strong>+5</strong> ко всем тестам Дальнего боя в свой ход.</p>"
    },
    {
      slug: "close-quarters",
      name: "В бой!",
      orderType: "comrade",
      action: "half",
      xpCost: 0,
      grantedFree: true,
      prerequisites: "Базовый приказ товарищу",
      page: "261",
      description: "<p>Товарищ помогает в рукопашной, заходя врагу во фланг и предоставляя персонажу бонус <strong>+10</strong> за численное превосходство.</p>"
    },
    {
      slug: "take-cover",
      name: "В укрытие!",
      orderType: "comrade",
      action: "full",
      xpCost: 0,
      grantedFree: true,
      prerequisites: "Базовый приказ товарищу",
      page: "261",
      description: "<p>Товарищ занимает укрытие. Со следующего раунда попавшая в товарища атака не ранит его, если урон не превышает 3 + Очки брони укрытия.</p>"
    },

    // Sergeant Sweep Orders & Advances
    {
      slug: "vox-tech",
      name: "Связист",
      orderType: "squad",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Сержант",
      page: "80",
      description: "<p>Пока товарищ в контакте с Сержантом, все приказы Сержанта действуют на всех товарищей в радиусе действия вокса.</p>"
    },
    {
      slug: "covering-fire",
      name: "Прикрыть огнём!",
      orderType: "squad",
      action: "free",
      xpCost: 200,
      prerequisites: "Специальность: Сержант",
      page: "80",
      description: "<p>Общий приказ: в следующем раунде все игровые персонажи и их товарищи в контакте получают <strong>+10 к Уклонению</strong>.</p>"
    },
    {
      slug: "get-them",
      name: "Взять их!",
      orderType: "squad",
      action: "free",
      xpCost: 200,
      requiresTest: true,
      skillKey: "command",
      characteristic: "fel",
      difficulty: "challenging",
      prerequisites: "Специальность: Сержант",
      page: "80",
      description: "<p>Общий приказ (средний +0 тест Командования): в следующем раунде приказы «Огонь!» и «В бой!» дают дополнительные <strong>+4 урона</strong>.</p>"
    },
    {
      slug: "snap-out-of-it",
      name: "Встать, трусы!",
      orderType: "squad",
      action: "free",
      xpCost: 200,
      requiresTest: true,
      skillKey: "command",
      characteristic: "fel",
      difficulty: "challenging",
      prerequisites: "Специальность: Сержант",
      page: "80",
      description: "<p>Общий приказ (средний +0 тест Командования или Запугивания): все слышащие Сержанта товарищи сбрасывают эффекты страха и подавления огнём.</p>"
    },

    // Heavy Gunner Advances
    {
      slug: "loader",
      name: "Заряжающий",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Специалист по тяжёлому вооружению",
      page: "74",
      description: "<p>В контакте с товарищем персонаж может использовать действия товарища для совместной ускоренной перезарядки оружия.</p>"
    },
    {
      slug: "stabilise",
      name: "Помоги прицелиться!",
      orderType: "comrade",
      action: "full",
      xpCost: 300,
      prerequisites: "Специальность: Специалист по тяжёлому вооружению",
      page: "74",
      description: "<p>Товарищ удерживает тяжёлое оружие: при стрельбе короткой или длинной очередью персонаж получает <strong>+10 к Дальнему бою</strong> вместо обычного модификатора очереди.</p>"
    },

    // Operator Advances
    {
      slug: "gunner",
      name: "Стрелок экипажа",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Водитель",
      page: "78",
      description: "<p>Потратив ход на управление многоместной машиной, Водитель может также совершить одну дистанционную атаку орудием, за которым сидит его товарищ.</p>"
    },
    {
      slug: "put-that-out",
      name: "Туши!",
      orderType: "comrade",
      action: "full",
      xpCost: 300,
      prerequisites: "Специальность: Водитель",
      page: "78",
      description: "<p>Находясь внутри горящей техники, товарищ тратит полное действие и мгновенно снимает с машины все эффекты пожара.</p>"
    },

    // Medic Advances
    {
      slug: "medicae-auxilia",
      name: "Медбрат",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Военный врач",
      page: "76",
      description: "<p>При длительном уходе товарищ оказывает помощь как владеющий «Медикой», а Военврач не получает штрафов за избыток пациентов.</p>"
    },
    {
      slug: "field-treatment",
      name: "Полевое лечение",
      orderType: "comrade",
      action: "half",
      requiresCohesion: false,
      xpCost: 300,
      prerequisites: "Специальность: Военный врач",
      page: "76",
      description: "<p>Переговариваясь с товарищем, Военврач может проводить тесты «Медики» со штрафом -10 на любых персонажей рядом с товарищем.</p>"
    },

    // Weapon Specialist Advances
    {
      slug: "armsman",
      name: "Оруженосец",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Стрелок",
      page: "82",
      description: "<p>В контакте с товарищем Стрелок переключается на любое своё оружие в качестве свободного действия.</p>"
    },
    {
      slug: "hail-of-fire",
      name: "Скоординированный огонь",
      orderType: "comrade",
      action: "half",
      xpCost: 300,
      prerequisites: "Специальность: Стрелок",
      page: "82",
      description: "<p>В контакте с товарищем все цели, атакованные Стрелком в этом ходу, обязаны пройти средний (+0) тест на подавление огнём.</p>"
    },

    // Commissar Advances
    {
      slug: "galvanising-presence",
      name: "Устрашающее присутствие",
      orderType: "squad",
      action: "passive",
      requiresCohesion: false,
      xpCost: 250,
      prerequisites: "Специальность: Комиссар",
      page: "84",
      description: "<p>Применяя «Устрашение» (Командование), Комиссар воздействует на всё отделение (включая ИП) и считается имеющим «Страх (2)».</p>"
    },
    {
      slug: "summary-execution",
      name: "Полевая казнь",
      orderType: "squad",
      action: "half",
      requiresCohesion: false,
      requiresTest: true,
      skillKey: "",
      characteristic: "bs",
      difficulty: "challenging",
      xpCost: 300,
      prerequisites: "Специальность: Комиссар",
      page: "84",
      description: "<p>Если раны видимого ИП падают ниже 0, Комиссар средним (+0) тестом ДБ казнит его товарища: ИП игнорирует эффекты критического урона до конца боя.</p>"
    },

    // Ogryn Advances
    {
      slug: "little-un",
      name: "Малыш",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Огрин",
      page: "88",
      description: "<p>Товарищ Огрина получает дополнительный порог живучести (здоров -> легко ранен -> тяжело ранен -> мёртв).</p>"
    },
    {
      slug: "fierce-loyalty",
      name: "Пылкая преданность",
      orderType: "comrade",
      action: "passive",
      requiresCohesion: false,
      xpCost: 300,
      prerequisites: "Специальность: Огрин",
      page: "88",
      description: "<p>Если товарищ Огрина в ближнем бою вне контакта с Огрином, Огрин впадает в «Неистовство» и получает дополнительно +10 к Силе и Выносливости.</p>"
    },

    // Ratling Advances
    {
      slug: "spotter",
      name: "Наводчик",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Ратлинг",
      page: "90",
      description: "<p>В контакте с товарищем Ратлинг получает бонусы от прицеливания, совершённого товарищем, при стрельбе из «Точного» оружия.</p>"
    },
    {
      slug: "set-up-shot",
      name: "Отвлекающий выстрел",
      orderType: "comrade",
      action: "half",
      xpCost: 300,
      prerequisites: "Специальность: Ратлинг",
      page: "90",
      description: "<p>Товарищ отвлекает цель выстрелом: от следующей дистанционной атаки Ратлинга нельзя уклониться.</p>"
    },

    // Sanctioned Psyker Advances
    {
      slug: "ultimate-sanction",
      name: "Последняя предосторожность",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Санкционированный псайкер",
      page: "92",
      description: "<p>В контакте с товарищем псайкер может получить 1к5 прямого урона (без ОБ и БВ), чтобы перебросить результат по таблице 7-2 «Варп-феномены».</p>"
    },
    {
      slug: "overseer",
      name: "Телохранитель",
      orderType: "comrade",
      action: "full",
      xpCost: 300,
      prerequisites: "Специальность: Санкционированный псайкер",
      page: "92",
      description: "<p>В следующем раунде все атаки по псайкеру в контакте приходятся в его товарища (кроме бросков с дублем).</p>"
    },

    // Ministorum Priest Advances
    {
      slug: "curate",
      name: "Викарий",
      orderType: "comrade",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Священник Министорума",
      page: "86",
      description: "<p>Когда Священник вызывает праведный гнев в ближнем бою, товарищ в контакте дарует временное очко судьбы любому видимому ИП до конца сцены.</p>"
    },
    {
      slug: "righteous-oration",
      name: "Праведная речь",
      orderType: "comrade",
      action: "full",
      xpCost: 300,
      prerequisites: "Специальность: Священник Министорума",
      page: "86",
      description: "<p>Раз за сцену товарищ читает литании: все слышащие его ИП перебрасывают броски урона в следующем раунде.</p>"
    },

    // Tech-Priest Enginseer Advances
    {
      slug: "servo-arm-assist",
      name: "Серворука сервитора",
      orderType: "servitorDirective",
      action: "passive",
      xpCost: 250,
      prerequisites: "Специальность: Техножрец-машиновед",
      page: "94",
      description: "<p>Вместе с сервитором Техножрец получает +10 ко всем тестам «Технологии» для ремонта и тратит на них вдвое меньше времени.</p>"
    },
    {
      slug: "field-repairs",
      name: "Полевой ремонт",
      orderType: "servitorDirective",
      action: "full",
      requiresCohesion: false,
      xpCost: 300,
      prerequisites: "Специальность: Техножрец-машиновед",
      page: "94",
      description: "<p>Поддерживая связь с сервитором, Техножрец проводит тесты «Технологии» со штрафом -10 на любые объекты рядом с сервитором.</p>"
    },

    // Storm Trooper Advances
    {
      slug: "mentor",
      name: "Наставник",
      orderType: "squad",
      action: "full",
      requiresCohesion: false,
      xpCost: 300,
      prerequisites: "Специальность: Штурмовик",
      page: "96",
      description: "<p>Раз за сессию все слышащие Штурмовика члены отделения используют одно выбранное им умение на его ранге до конца сцены.</p>"
    },
    {
      slug: "protector",
      name: "Защитник",
      orderType: "squad",
      action: "passive",
      requiresCohesion: false,
      xpCost: 300,
      prerequisites: "Специальность: Штурмовик",
      page: "96",
      description: "<p>Когда любой товарищ в пределах 10 метров получает смертельное попадание, Штурмовик может принять удар на себя.</p>"
    }
  ];

  return entries.map((e, idx) =>
    makeItemDoc({
      pack: "orders",
      slug: e.slug,
      name: e.name,
      type: "order",
      img: "icons/svg/horn.svg",
      sort: (idx + 1) * 100,
      system: {
        orderType: e.orderType,
        action: e.action,
        tier: 0,
        aptitude1: "leadership",
        aptitude2: "general",
        requiresCohesion: e.requiresCohesion ?? true,
        requiresTest: e.requiresTest ?? false,
        skillKey: e.skillKey ?? "command",
        characteristic: e.characteristic ?? "fel",
        difficulty: e.difficulty ?? "challenging",
        xpCost: e.xpCost,
        prerequisites: e.prerequisites,
        active: false,
        grantedFree: Boolean(e.grantedFree),
        xpPaid: null,
        source: { book: "core", page: e.page },
        description: e.description
      }
    })
  );
}
