import { makeItemDoc } from "../pack-helpers.mjs";

const qMap = (...pairs) => {
  const out = {};
  for (const [k, v = null] of pairs) out[k] = { value: v === null ? null : Number(v) };
  return out;
};

/* ========================================================================== */
/*  1. STAGE 6 PRESET SKILLS (`skills` pack — 3 entries)                      */
/* ========================================================================== */

export function buildStage6SkillDocs(startSort = 9000) {
  const specs = [
    ["trade-mason", "trade", "Ремесло (Зодчий)", "int", "int", "general", "Зодчий", "brothers", "65"],
    ["trade-remembrancer", "trade", "Ремесло (Летописец)", "int", "int", "social", "Летописец", "brothers", "47"],
    ["common-lore-spinward-front", "commonLore", "Обыденное знание (Внешний фронт)", "int", "int", "general", "Внешний фронт", "brothers", "58"]
  ];

  return specs.map(([slug, key, name, characteristic, aptitude1, aptitude2, specialization, book, page], idx) =>
    makeItemDoc({
      pack: "skills",
      slug,
      name,
      type: "skill",
      img: "icons/svg/book.svg",
      sort: startSort + idx * 100,
      system: {
        key,
        characteristic,
        aptitude1,
        aptitude2,
        isSpecialist: true,
        specialization,
        rank: 1,
        freeRanks: 0,
        bonus: 0,
        xpPaid: null,
        descriptors: [],
        source: { book, page },
        description: `<p>Специализированный навык «${name}» («Братья по оружию»).</p>`
      }
    })
  );
}

/* ========================================================================== */
/*  2. STAGE 6 TALENTS (`talents` pack — 13 entries)                          */
/* ========================================================================== */

export function buildStage6TalentDocs(startSort = 32000) {
  const rows = [
    // --- Tier 1 ---
    ["b-weapon-training-force", "Владение оружием (Психосиловое)", 1, "general", "psyker", "Пси-рейтинг", false, false, "brothers", "60", "Позволяет применять психосиловое оружие без штрафа −20 и направлять через него психическую мощь в ближнем бою."],
    ["b-telekinetic-blow", "Телекинетический удар", 1, "s", "psyker", "Пси-рейтинг 2+, психосила «Бросок»", false, false, "brothers", "61", "При Безоглядной атаке или в Захвате средний (+0) встречный тест Силы Воли против Силы цели отбрасывает врага на ПР метров и сбивает с ног."],
    ["b-vulnerability-psychic", "Уязвимость (Психосилы)", 1, "general", "psyker", "", false, false, "brothers", "61", "Надломленная ментальная защита: все тесты Силы Воли для сопротивления вражеским психосилам получают штраф −10."],
    ["b-flagellant", "Флагеллант", 1, "t", "wp", "Епитимья / умерщвление плоти", false, false, "brothers", "112", "Ежедневное самобичевание (1к5 урона без брони) даёт бонус +10 к тестам Силы Воли против Страха, Соблазнов и Порчи на сутки."],

    // --- Tier 2 ---
    ["b-the-flame-inside", "Внутреннее пламя", 2, "wp", "psyker", "Сила Воли 40+, 2+ психосилы Пиромантии", false, false, "brothers", "60", "Очищающий внутренний жар позволяет перебрасывать броски на Мутации и даёт +10 к сопротивлению холоду и скверне плоти."],
    ["b-force-weapon-expertise", "Знаток психосилового оружия", 2, "ws", "psyker", "Ближний бой 40, Пси-рейтинг, Владение оружием (Психосиловое)", false, false, "brothers", "60", "Даёт +5 к Ближнему бою и Парированию с психосиловым оружием, а при активации его пси-удара добавляет +1 дополнительную Ступень Успеха."],
    ["b-mental-rage", "Ментальная ярость", 2, "offence", "psyker", "Неистовство, Пси-рейтинг", false, false, "brothers", "60", "Позволяет творить атакующие психосилы даже в состоянии «Неистовства» с бонусом +1 к эффективному ПР, но каждый бросок вызывает Психические феномены."],
    ["b-through-fire-and-water", "Огонь, вода и медные трубы", 2, "t", "fieldcraft", "Выносливость 40, Сила Воли 40, Выживание (ветеран зон морталис)", false, false, "brothers", "79", "Ветеранский талант зон морталис: персонаж перебрасывает проваленные тесты Выносливости против холода, жары, радиации и токсинов и игнорирует первый уровень Усталости от среды."],

    // --- Tier 3 ---
    ["b-omniscience", "Всеведение", 3, "per", "psyker", "Сила Воли 40+, Психическое чутьё +20, психосила «Предчувствие»", false, false, "brothers", "60", "Трата 1 Очка Судьбы в начале встречи добавляет +ПР к Инициативе и позволяет раз за встречу заменить результат любого своего броска к100 на значение Силы Воли."],
    ["b-force-weapon-mastery", "Мастер психосилового оружия", 3, "ws", "psyker", "Ближний бой 50, Пси-рейтинг, Знаток психосилового оружия", false, false, "brothers", "60", "Удары психосиловым оружием наносят дополнительно +ПР урона и Бронебойности, а направление пси-силы в клинок выполняется как Свободное действие."],
    ["b-fire-proof", "Несгораемый", 3, "t", "psyker", "Пси-рейтинг 6+, психосилы «Огненная форма» и «Пламя узнает своих»", false, false, "brothers", "60", "Полная невосприимчивость к обычному и психическому огню: персонаж не получает урона от огненного оружия и никогда не загорается."],
    ["b-psy-focus-discipline", "Постижение дисциплины", 3, "wp", "psyker", "Пси-рейтинг 4+, 5+ психосил выбранной дисциплины", true, false, "brothers", "61", "Мастерство в выбранной дисциплине (Биомантия, Пиромантия, Прорицание, Телекинез, Телепатия или Эсхатология) даёт +10 к сотворению её сил и +1 к их эффективному ПР."],
    ["b-psy-healing", "Психическое лечение", 3, "int", "psyker", "Пси-рейтинг 3+, 2+ психосилы Биомантии", false, false, "brothers", "61", "При оказании Первой помощи («Медика») биомант дополнительно исцеляет +ПР ран пациенту и может сращивать свежие критические повреждения."]
  ];

  return rows.map(([slug, name, tier, aptitude1, aptitude2, prerequisites, hasSpecialization, stackable, book, page, benefit], idx) =>
    makeItemDoc({
      pack: "talents",
      slug,
      name,
      type: "talent",
      img: "icons/svg/upgrade.svg",
      sort: startSort + idx * 100,
      system: {
        tier,
        aptitude1,
        aptitude2,
        prerequisites,
        specialization: "",
        hasSpecialization,
        stackable,
        rank: 1,
        xpPaid: null,
        benefit,
        source: { book, page },
        description: `<p>${benefit}</p>`
      }
    })
  );
}

/* ========================================================================== */
/*  3. STAGE 6 TRAITS (`traits` pack — 7 entries)                             */
/* ========================================================================== */

export function buildStage6TraitDocs(startSort = 18000) {
  const traits = [
    ["creature-trait-void-accustomed", "Привычка к пустоте", "creature", false, null, "", "brothers", "36", "Существо привычно к невесомости и низкой гравитации, не несёт штрафов при манёврах в вакууме и герметичных отсеках станций."],
    ["creature-trait-echolocation", "Эхолокация", "creature", false, null, "", "brothers", "83", "Ориентация по отражённому звуку и шелесту Варпа позволяет действовать в полной темноте и при слепоте в радиусе 30 метров."],
    ["vehicle-trait-watercraft", "Корабль", "vehicle", false, null, "", "brothers", "117", "Водное судно: передвигается исключительно по рекам, озёрам и морям; потеря целостности корпуса приводит к затоплению."],
    ["vehicle-trait-fortification", "Укрепление", "vehicle", false, null, "", "brothers", "65", "Неподвижное фортификационное сооружение: попадания по нему происходят автоматически (с удвоенной ББ для взрывчатки внутри), критический урон определяется по Таблице 3-3 (разрушение при 15+ крит. урона)."],
    ["aircraft-trait-aircraft", "Самолёт", "aircraft", false, null, "", "brothers", "126", "Атмосферный летательный аппарат Аэронавтики: обязан поддерживать минимальную скорость полёта, использует эшелоны высоты и шаг разворота."],
    ["aircraft-trait-orbital-capable", "Выход на орбиту", "aircraft", false, null, "", "brothers", "134", "Герметичный воздушно-космический аппарат способен подниматься с поверхности планеты на низкую орбиту и совершать орбитальный спуск."],
    ["aircraft-trait-skimmer-mode", "Режим глиссера", "aircraft", false, null, "", "brothers", "134", "Двигатели с изменяемым вектором тяги позволяют переключаться между скоростным самолётным полётом и режимом зависания глиссера у земли."]
  ];

  return traits.map(([slug, name, category, hasRating, rating, specialization, book, page, effect], idx) =>
    makeItemDoc({
      pack: "traits",
      slug,
      name,
      type: "trait",
      img: category === "aircraft" ? "icons/svg/wing.svg" : category === "vehicle" ? "icons/svg/castle.svg" : "icons/svg/aura.svg",
      sort: startSort + idx * 100,
      system: {
        category,
        hasRating,
        rating,
        targetCharacteristic: "",
        specialization,
        source: { book, page },
        description: `<p>${effect}</p>`
      }
    })
  );
}

/* ========================================================================== */
/*  4. STAGE 6 PSYCHIC POWERS (`psychic-powers` pack — 23 entries)            */
/*     - 3 Biomancy, 3 Pyromancy, 3 Divination, 3 Telekinesis, 3 Telepathy    */
/*     - 7 Eschatology («Эсхатология») + 1 Templar («Пси-меченосец»)          */
/* ========================================================================== */

export function buildStage6PsychicPowerDocs(startSort = 5000) {
  const defaultAttack = {
    enabled: false,
    mode: "bolt",
    damageFormula: "1d10",
    damagePerPR: 0,
    damageType: "energy",
    penetration: 0,
    penPerPR: 0,
    qualities: {}
  };

  const powers = [
    // --- BIOMANCY (3) ---
    {
      slug: "bia-agony",
      name: "Агония",
      discipline: "biomancy",
      xpCost: 300,
      prerequisites: "Кара (Биомолния)",
      action: "half",
      difficulty: "difficult",
      characteristic: "wp",
      opposed: true,
      opposedCharacteristic: "wp",
      range: "5 м × ПР",
      sustained: "no",
      subtypes: ["Атака", "Концентрация"],
      page: "52",
      description: "<p>Биомант выворачивает болевые рецепторы жертвы: трудный (−10) встречный тест Силы Воли наносит цели 1 уровень Усталости и Оглушение на 1 раунд (при Полном действии и 3+ СУ — сбивает с ног в судорогах и заставляет выронить предмет).</p>"
    },
    {
      slug: "bia-mimicry",
      name: "Мимикрия",
      discipline: "biomancy",
      xpCost: 500,
      prerequisites: "",
      action: "full",
      difficulty: "challenging",
      characteristic: "wp",
      opposed: false,
      range: "Касание",
      sustained: "half",
      subtypes: ["Концентрация"],
      page: "52",
      description: "<p>Кожа и одежда затронутого союзника сливаются с окружением подобно хамелеолину, давая бонус +5 × ПР к «Скрытности» и накладывая штраф −20 на дистанционные атаки врагов на дистанции свыше 10 м.</p>"
    },
    {
      slug: "bia-sixth-sense",
      name: "Шестое чувство",
      discipline: "biomancy",
      xpCost: 400,
      prerequisites: "Восприятие 40+, Медика",
      action: "full",
      difficulty: "hard",
      characteristic: "per",
      skillKey: "psyniscience",
      opposed: false,
      range: "15 м × ПР",
      sustained: "free",
      subtypes: ["Концентрация"],
      page: "53",
      description: "<p>Псайкер ощущает биение сердец и ток крови всех живых существ в радиусе 15 м × ПР сквозь дым, стены и укрытия, получая иммунитет к Внезапности от живых врагов и +10 к «Бдительности».</p>"
    },

    // --- PYROMANCY (3) ---
    {
      slug: "bia-no-fire-without-smoke",
      name: "Нет огня без дыма",
      discipline: "pyromancy",
      xpCost: 200,
      prerequisites: "",
      action: "half",
      difficulty: "ordinary",
      characteristic: "wp",
      opposed: false,
      range: "5 м × ПР",
      sustained: "half",
      subtypes: ["Концентрация"],
      page: "53",
      description: "<p>Крохотный огонёк исторгает клубы едкого чёрного дыма со свойством «Дымовое (ПР × 2)», скрывая отделение от обзора и вызывая кашель (тест Стойкости или −10 к действиям внутри облака без респиратора).</p>"
    },
    {
      slug: "bia-flame-knows-its-own",
      name: "Пламя узнает своих",
      discipline: "pyromancy",
      xpCost: 400,
      prerequisites: "Самовозгорание",
      action: "full",
      difficulty: "challenging",
      characteristic: "wp",
      opposed: false,
      range: "5 м × ПР",
      sustained: "full",
      subtypes: ["Концентрация"],
      page: "53",
      description: "<p>Псайкер подчиняет пламя вокруг себя: союзники в радиусе действия могут проходить сквозь бушующий огонь и попадать под струи дружественных огнемётов, не получая урона и не загораясь.</p>"
    },
    {
      slug: "bia-cauterise",
      name: "Прижигание",
      discipline: "pyromancy",
      xpCost: 200,
      prerequisites: "",
      action: "half",
      difficulty: "routine",
      characteristic: "wp",
      opposed: false,
      range: "Касание",
      sustained: "no",
      subtypes: ["Концентрация"],
      page: "54",
      description: "<p>Очищающее пламя мгновенно запекает раны: останавливает Кровотечение у цели и выжигает яды/инфекции, нанося 1 ед. прямого урона и принося 1 Усталость от болевого шока.</p>"
    },

    // --- DIVINATION (3) ---
    {
      slug: "bia-gaze-into-past",
      name: "Взгляд в прошлое",
      discipline: "divination",
      xpCost: 200,
      prerequisites: "Восприятие 40",
      action: "full",
      difficulty: "challenging",
      characteristic: "per",
      skillKey: "psyniscience",
      opposed: false,
      range: "Касание",
      sustained: "no",
      subtypes: ["Концентрация"],
      page: "54",
      description: "<p>Психометрия (табл. 2-1 и 2-2): коснувшись предмета, оружия или руин, прорицатель видит отпечатки прошлых событий, владельцев и кровопролитий, связанных с этим местом.</p>"
    },
    {
      slug: "bia-heads-or-tails",
      name: "Орёл или решка",
      discipline: "divination",
      xpCost: 500,
      prerequisites: "Злой рок (Злосчастие)",
      action: "reaction",
      difficulty: "veryHard",
      characteristic: "per",
      skillKey: "psyniscience",
      opposed: false,
      range: "5 м × ПР",
      sustained: "no",
      subtypes: ["Концентрация"],
      page: "55",
      description: "<p>Вмешательство в нити вероятности (Реакция или Частичное действие): псайкер заставляет цель в радиусе действия поменять местами десятки и единицы только что выброшенного к100!</p>"
    },
    {
      slug: "bia-insight-of-inescapable",
      name: "Постижение неотвратимого",
      discipline: "divination",
      xpCost: 200,
      prerequisites: "Предчувствие",
      action: "half",
      difficulty: "hard",
      characteristic: "per",
      skillKey: "psyniscience",
      opposed: false,
      range: "На себя",
      sustained: "no",
      subtypes: ["Концентрация"],
      page: "55",
      description: "<p>Вглядевшись в течения Эмпирея перед броском, псайкер снижает следующий модификатор броска по таблице Психических феноменов на 5 × ПР в течение 1к5 раундов.</p>"
    },

    // --- TELEKINESIS (3) ---
    {
      slug: "bia-ground-shake",
      name: "Дрожь земли",
      discipline: "telekinesis",
      xpCost: 400,
      prerequisites: "Ударная волна",
      action: "2full",
      difficulty: "hard",
      characteristic: "wp",
      opposed: false,
      range: "30 м × ПР",
      sustained: "full",
      subtypes: ["Концентрация"],
      attack: { enabled: true, mode: "blast", damageFormula: "1d10", damagePerPR: 1, damageType: "impact", penetration: 0, penPerPR: 0, qualities: qMap(["blast", 5], ["concussive", 1]) },
      page: "55",
      description: "<p>Земля содрогается и трескается в радиусе 5 × ПР метров: местность становится труднопроходимой, существа проходят тест Ловкости (−5 × ПР) или падают ничком, а укрепления получают 1к10 + ПР осадного урона каждый раунд.</p>"
    },
    {
      slug: "bia-finesse-telekinesis",
      name: "Искусный телекинез",
      discipline: "telekinesis",
      xpCost: 300,
      prerequisites: "Бросок",
      action: "full",
      difficulty: "veryHard",
      characteristic: "wp",
      opposed: false,
      range: "5 м × ПР",
      sustained: "half",
      subtypes: ["Атака", "Концентрация"],
      page: "56",
      description: "<p>Ювелирное манипулирование мелкими механизмами на расстоянии: позволяет выдернуть чеку гранаты на поясе врага, отпереть засов, перерезать провод или нажать спусковой крючок силой мысли.</p>"
    },
    {
      slug: "bia-levitation-ascension",
      name: "Левитация (Вознесение)",
      discipline: "telekinesis",
      xpCost: 500,
      prerequisites: "Бросок",
      action: "full",
      difficulty: "arduous",
      characteristic: "wp",
      opposed: false,
      range: "На себя",
      sustained: "free",
      subtypes: ["Концентрация"],
      page: "56",
      description: "<p>Телекинетический кокон возносит псайкера над полем боя, наделяя особенностью «Парящее (ПР + СУ)» или «Летун (ПР × 2)» и защищая от падения при завершении поддержания («Братья по оружию», Глава II).</p>"
    },

    // --- TELEPATHY (3) ---
    {
      slug: "bia-illusion",
      name: "Иллюзия",
      discipline: "telepathy",
      xpCost: 400,
      prerequisites: "Товарищество 35+, Галлюцинация",
      action: "full",
      difficulty: "challenging",
      characteristic: "fel",
      skillKey: "deceive",
      opposed: true,
      opposedCharacteristic: "per",
      range: "20 м × ПР",
      sustained: "half",
      subtypes: ["Концентрация"],
      page: "56",
      description: "<p>Внушает до ПР целям правдоподобный зрительный, звуковой и осязаемый фантом (модификатор сложности по Таблице 2-3 от +20 за неясный силуэт до −30 за знакомого командира или приказ).</p>"
    },
    {
      slug: "bia-mental-duel",
      name: "Ментальный поединок",
      discipline: "telepathy",
      xpCost: 500,
      prerequisites: "",
      action: "full",
      difficulty: "hard",
      characteristic: "per",
      skillKey: "psyniscience",
      opposed: true,
      opposedCharacteristic: "wp",
      range: "1 км × ПР",
      sustained: "full",
      subtypes: ["Атака", "Концентрация"],
      attack: { enabled: true, mode: "bolt", damageFormula: "1d5", damagePerPR: 1, damageType: "rending", penetration: 99, penPerPR: 0, qualities: {} },
      page: "57",
      description: "<p>Схватка разумов с вражеским псайкером на дистанции до 1 км × ПР: проигравший раунд получает 1к5 + СУ разницы прямого урона по Силе Воли и 1 Усталость, а его поддерживаемые силы прерываются.</p>"
    },
    {
      slug: "bia-mental-net",
      name: "Психическая сеть",
      discipline: "telepathy",
      xpCost: 400,
      prerequisites: "Телепатическая связь",
      action: "full",
      difficulty: "challenging",
      characteristic: "wp",
      opposed: false,
      range: "100 м × ПР",
      sustained: "free",
      subtypes: ["Концентрация"],
      page: "57",
      description: "<p>Объединяет псайкера и до 2 × ПР союзников в единую безмолвную телепатическую сеть: мгновенный обмен мыслями без вокса, общий иммунитет к Внезапности (пока хотя бы один зряч) и +5 к Командованию внутри сети.</p>"
    },

    // --- ESCHATOLOGY («Эсхатология», 7 powers) ---
    {
      slug: "bia-scourge-of-god",
      name: "Бич Божий",
      discipline: "eschatology",
      xpCost: 500,
      prerequisites: "Эсхатолог, Пси-рейтинг 4+",
      action: "full",
      difficulty: "hard",
      characteristic: "wp",
      opposed: false,
      range: "10 м × ПР",
      sustained: "no",
      subtypes: ["Атака", "Концентрация"],
      attack: { enabled: true, mode: "bolt", damageFormula: "2d10", damagePerPR: 2, damageType: "warp", penetration: 0, penPerPR: 2, qualities: qMap(["sanctified"], ["felling", 2]) },
      page: "58",
      description: "<p>Эсхатолог куёт сокрушительный клинок праведного возмездия (модификаторы от тяжести обстановки по Таблице 2-4): поражает врага Человечества 2к10 + (2 × ПР) урона Варпа с ББ = 2 × ПР и свойством «Освящённое».</p>"
    },
    {
      slug: "bia-brother-in-arms",
      name: "Брат по оружию",
      discipline: "eschatology",
      xpCost: 500,
      prerequisites: "Эсхатолог, Пси-рейтинг 4+",
      action: "full",
      difficulty: "veryHard",
      characteristic: "wp",
      opposed: false,
      range: "5 м × ПР",
      sustained: "free",
      subtypes: ["Концентрация"],
      page: "58",
      description: "<p>Взывает к бессмертному духу павших солдат Императора (+5 при «Обыденном знании (Война)»): рядом с псайкером воплощается призрачный гвардеец «Брат по оружию», выступающий его товарищем и исполняющий приказ «Смерть врагам!».</p>"
    },
    {
      slug: "bia-duty-over-sanity",
      name: "Долг превыше рассудка",
      discipline: "eschatology",
      xpCost: 300,
      prerequisites: "Эсхатолог",
      action: "half",
      difficulty: "difficult",
      characteristic: "fel",
      opposed: false,
      range: "10 м × ПР",
      sustained: "half",
      subtypes: ["Концентрация"],
      page: "59",
      description: "<p>Слово эсхатолога заглушает боль и ужас: до ПР союзников в радиусе действия полностью игнорируют эффекты Оглушения, Подавления огнём, Усталости и потери конечностей, продолжая сражаться любой ценой (получая 1 Безумие по окончании).</p>"
    },
    {
      slug: "bia-vengeance-of-martyrs",
      name: "Отмщение убиенных",
      discipline: "eschatology",
      xpCost: 600,
      prerequisites: "Эсхатолог, Пси-рейтинг 4+",
      action: "full",
      difficulty: "veryHard",
      characteristic: "wp",
      opposed: false,
      range: "Радиус 5 м × ПР",
      sustained: "half",
      subtypes: ["Концентрация"],
      page: "59",
      description: "<p>Гнев павших товарищей наполняет оружие живых: все атаки союзников в ауре получают свойство «Освящённое» и бонус к урону и Бронебойности, равный числу раненых или павших в этом бою однополчан (до +ПР).</p>"
    },
    {
      slug: "bia-righteous-death",
      name: "Праведная смерть",
      discipline: "eschatology",
      xpCost: 300,
      prerequisites: "Эсхатолог, Пси-рейтинг 4+",
      action: "reaction",
      difficulty: "hard",
      characteristic: "wp",
      opposed: false,
      range: "Радиус 10 м × ПР",
      sustained: "free",
      subtypes: ["Концентрация"],
      page: "59",
      description: "<p>Реакция при смертельном ранении союзника или товарища: умирающий боец не падает сразу, а совершает один последний полный ход с бонусом +20 ко всем атакам перед тем, как отойти к Золотому Трону.</p>"
    },
    {
      slug: "bia-shield-of-fear",
      name: "Щит страха",
      discipline: "eschatology",
      xpCost: 500,
      prerequisites: "Эсхатолог, Пси-рейтинг 4+",
      action: "full",
      difficulty: "hard",
      characteristic: "wp",
      opposed: false,
      range: "На себя",
      sustained: "half",
      subtypes: ["Концентрация"],
      page: "59",
      description: "<p>Окутывает эсхатолога апокалиптическим ореолом Конца времён: псайкер получает особенность «Страх (2)» (или «Страх (3)» при 4+ СУ), а союзники рядом с ним становятся бесстрашными перед лицом врага.</p>"
    },
    {
      slug: "bia-choir-of-castigation",
      name: "Проклинающий хор",
      discipline: "eschatology",
      xpCost: 400,
      prerequisites: "Эсхатолог, Пси-рейтинг 3+",
      action: "full",
      difficulty: "veryHard",
      characteristic: "wp",
      opposed: false,
      range: "20 м × ПР",
      sustained: "no",
      subtypes: ["Атака", "Концентрация"],
      attack: { enabled: true, mode: "blast", damageFormula: "1d10", damagePerPR: 1, damageType: "impact", penetration: 99, penPerPR: 0, qualities: qMap(["blast", 4], ["shocking"]) },
      page: "60",
      description: "<p>Хор призрачных обвинений обрушивается на врагов в области «Взрыв (ПР)», сокрушая их рассудок: наносит 1к10 + ПР прямого урона без учёта брони со свойством «Шоковое» и накладывает 1 уровень Усталости.</p>"
    },

    // --- TEMPLAR SPECIALIST POWER («Пси-меченосец», Ch. I) ---
    {
      slug: "bia-psy-swordmaster",
      name: "Пси-меченосец",
      discipline: "other",
      xpCost: 900,
      prerequisites: "Храмовник",
      action: "half",
      difficulty: "difficult",
      characteristic: "wp",
      opposed: false,
      range: "На себя",
      sustained: "no",
      subtypes: ["Концентрация"],
      page: "28",
      description: "<p>Уникальная психосила Храмовника (900 ОО): трудный (−10) тест Силы Воли наделяет псайкера на 1 раунд выбранным боевым талантом («Мастер клинков», «Вихрь смерти», «Шаг в сторону» и др.; дополнительные СУ дают ещё таланты до БСВ или продлевают длительность).</p>"
    }
  ];

  return powers.map((p, idx) =>
    makeItemDoc({
      pack: "psychic-powers",
      slug: p.slug,
      name: p.name,
      type: "psychicPower",
      img: "icons/svg/lightning.svg",
      sort: startSort + idx * 100,
      system: {
        discipline: p.discipline,
        subtypes: p.subtypes,
        action: p.action,
        focusPower: {
          characteristic: p.characteristic,
          skillKey: p.skillKey ?? "",
          difficulty: p.difficulty,
          opposed: Boolean(p.opposed),
          opposedCharacteristic: p.opposedCharacteristic ?? "wp",
          opposedSkill: ""
        },
        range: p.range,
        sustained: p.sustained,
        xpCost: p.xpCost,
        prerequisites: p.prerequisites,
        grantedFree: false,
        xpPaid: null,
        attack: p.attack ?? defaultAttack,
        source: { book: "brothers", page: p.page },
        description: p.description
      }
    })
  );
}

/* ========================================================================== */
/*  5. STAGE 6 MUTATIONS (`injuries-mutations` pack — Table 3-8, 21 entries)  */
/* ========================================================================== */

export function buildStage6InjuryMutationDocs(startSort = 6000) {
  const entries = [
    ["bia-mut-chaos-aquila", "Аквила Хаоса", "mutation", "severe", "head", true, "82", "01–05: Из шеи вырастает кричащая и плюющаяся вторая голова-уродец: все тесты врагов, атакующих персонажа или уклоняющихся от его ударов вблизи, получают штраф −10."],
    ["bia-mut-gurgling-throat", "Булькающее горло", "mutation", "minor", "head", true, "82", "06–10: Раздутое и обросшее плёнками горло непрерывно хрипит, но действует как врождённый лёгочный фильтр против газов и токсинов."],
    ["bia-mut-witch-scent", "Ведьмовской нюх", "mutation", "minor", "head", true, "82", "11–15: Противоестественное чутьё дарует умение «Психическое чутьё» (без статуса псайкера) и жгучий талант «Ненависть (Псайкеры)»."],
    ["bia-mut-merman", "Водяной", "mutation", "severe", "body", true, "82", "16–20: Жабры на шее и перепонки между пальцами дают особенность «Амфибия», ежедневную потребность погружаться в воду и отвращение к одежде."],
    ["bia-mut-guardsman-forever", "Гвардеец навсегда", "mutation", "permanent", "body", true, "82", "21–25: Плоть и нервы намертво врастают в надетую униформу и броню: доспех невозможно снять без чудовищной боли, но персонаж становится иммунен к Кровотечению."],
    ["bia-mut-hungry-maw", "Голодная пасть", "mutation", "severe", "head", true, "82", "26–30: Челюсти с клыками дают «Природное оружие (Пасть)» со свойством «Разрывающее» и неутолимую тягу к свежему сырому мясу."],
    ["bia-mut-grotesque-visage", "Гротеск", "mutation", "severe", "body", true, "82", "31–35: Чудовищная асимметрия и лоскутное лицо дают +20 к «Запугиванию», но делают мирное социальное общение почти невозможным."],
    ["bia-mut-gift-and-curse", "Дар и проклятие", "mutation", "permanent", "head", true, "82", "36–40: Пробуждается несвязанный несанкционированный дар: «Псайкер» с Пси-рейтингом, равным половине бонуса Порчи."],
    ["bia-mut-child-of-night", "Дитя ночи", "mutation", "minor", "head", true, "82", "41–45: Бледная кожа и мерцающие глаза дают «Ночное зрение» и +1 к Инициативе во тьме, но пребывание под солнцем вызывает Усталость каждый час."],
    ["bia-mut-doppelganger", "Доппельгангер", "mutation", "severe", "body", true, "82", "46–50: Необратимое искажение плоти делает мутанта как две капли воды похожим на одного из сослуживцев по выбору ведущего."],
    ["bia-mut-seeing-cataracts", "Зрячие бельма", "mutation", "severe", "head", true, "83", "51–55: Глаза затягиваются слепыми бельмами, но шёпот в черепе даёт комбинацию особенностей «Слепое» и «Эхолокация»."],
    ["bia-mut-rat-skinned", "Крысокожий", "mutation", "minor", "body", true, "83", "56–60: Шерсть подульевого зверочеловека обманывает чутье зверей, давая +10 к «Выживанию» и «Скрытности» против животных."],
    ["bia-mut-extra-digits", "Лишние пальцы", "mutation", "minor", "rightArm", true, "83", "61–65: На руках или ногах отрастает 1к5−1 (мин. 1) лишних пальцев — явное клеймо мутанта в глазах Комиссариата и Экклезиархии."],
    ["bia-mut-taint-metastases", "Метастазы скверны", "mutation", "severe", "body", true, "83", "66–70: Плотные опухоли дают «Природную броню (2)» и позволяют зажимать в ране вражеские режущие клинки при успешном тесте Выносливости."],
    ["bia-mut-unholy-mark", "Метка нечестивости", "mutation", "minor", "body", true, "83", "71–75: Пульсирующая руна удваивает первую полученную за встречу Усталость, но даёт +10 к социальным тестам со слугами Хаоса."],
    ["bia-mut-mechanicum-anathema", "Механикум Анафема", "mutation", "permanent", "body", true, "83", "76–80: Организм отторгает любую бионику и имплантаты за 1к10 дней, но взамен обретает талант «Сопротивляемость (Психосилы)»."],
    ["bia-mut-telepathic-node", "Телепатический узел", "mutation", "severe", "head", true, "83", "81–85: Живой нарост в мозгу спонтанно транслирует и ловит мысли; напряжённый (−40, +Очки Безумия) тест Интеллекта позволяет внушать мысли как чужие собственные."],
    ["bia-mut-third-arm", "Третья рука", "mutation", "permanent", "leftArm", true, "83", "86–90: Дарует «Многорукое (3)» и «Автостабилизацию» при удержании тяжёлого оружия тремя руками, но требует перешивки любой брони (−1 ОБ)."],
    ["bia-mut-man-mountain", "Человек-гора", "mutation", "severe", "body", true, "83", "91–95: Бугрящаяся масса мышц даёт «Сверхъестественную Силу (+1)» и «Размер (+1)» ценой −20 к Проницательности и сопротивлению ментальным силам."],
    ["bia-mut-black-blood", "Чёрная кровь", "mutation", "severe", "body", true, "83", "96–99: Едкий чёрный ихор даёт «Токсичное (0)», позволяет смазывать клинки собственной кровью на 1к5 ходов, но накладывает −20 на лечение «Медикой»."],
    ["bia-mut-pure-untainted", "Не видящий зла, не слышащий зла, не говорящий зла", "mutation", "minor", "general", true, "83", "100: Редчайшая чистота плоти: персонаж не получает мутации сейчас и навсегда становится невосприимчив к телесным мутациям Варпа."]
  ];

  return entries.map(([slug, name, injuryType, severity, location, permanent, page, desc], idx) =>
    makeItemDoc({
      pack: "injuries-mutations",
      slug,
      name,
      type: "injury",
      img: "icons/svg/biohazard.svg",
      sort: startSort + idx * 100,
      system: {
        injuryType,
        severity,
        location,
        damageType: "",
        durationText: "",
        healed: false,
        permanent,
        source: { book: "brothers", page },
        description: `<p>${desc}</p>`
      }
    })
  );
}
