import { makeActorDoc, makeJournalDoc } from "../pack-helpers.mjs";

const qMap = (...pairs) => {
  const out = {};
  for (const [k, v = null] of pairs) out[k] = { value: v === null ? null : Number(v) };
  return out;
};
const rof = (single = true, semi = 0, full = 0) => ({ single, semi, full });

function charMap([ws, bs, s, t, ag, int, per, wp, fel], unnatural = {}) {
  const keys = ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"];
  const vals = [ws, bs, s, t, ag, int, per, wp, fel];
  const out = {};
  keys.forEach((k, i) => {
    out[k] = { base: vals[i], advance: 0, modifier: 0, damage: 0, unnatural: unnatural[k] ?? 0 };
  });
  return out;
}

function npcWeapon(slug, name, weaponClass, weaponGroup, range, rofObj, formula, dmgType, pen, clip = 0, reload = "-", qualities = {}, page = "132") {
  return {
    slug,
    name,
    type: "weapon",
    img: weaponClass === "melee" ? "icons/svg/sword.svg" : "icons/svg/gun.svg",
    system: {
      weaponClass,
      weaponGroup,
      range,
      rangeFormula: "",
      rof: rofObj ?? { single: weaponClass !== "melee", semi: 0, full: 0 },
      damage: { formula, type: dmgType, addSB: weaponClass === "melee", maxSB: null },
      penetration: pen,
      clip: { value: clip, max: clip, loadedAmmoId: null },
      reload,
      qualities,
      twoHanded: weaponClass !== "pistol" && weaponClass !== "melee",
      equipped: true,
      mount: { slot: "none", facingArcs: [], crewIndex: null },
      source: { book: "brothers", page },
      description: `<p>${name}</p>`
    }
  };
}

function vehicleWeapon(slug, name, weaponGroup, range, rofObj, formula, dmgType, pen, clip, reload, slot = "turret", arcs = ["front"], qualities = {}, weaponClass = "mounted", page = "132") {
  return {
    slug,
    name,
    type: "weapon",
    img: weaponClass === "bomb" ? "icons/svg/explosion.svg" : "icons/svg/cannon.svg",
    system: {
      weaponClass,
      weaponGroup,
      range,
      rangeFormula: "",
      rof: rofObj,
      damage: { formula, type: dmgType, addSB: false, maxSB: null },
      penetration: pen,
      clip: { value: clip, max: clip, loadedAmmoId: null },
      reload,
      qualities,
      twoHanded: true,
      equipped: true,
      mount: { slot, facingArcs: arcs, crewIndex: 0 },
      source: { book: "brothers", page },
      description: `<p>Бортовое вооружение «${name}» (${slot}).</p>`
    }
  };
}

function npcArmour(name, allAp, armourType = "flak", page = "131") {
  return {
    slug: "npc-armour",
    name,
    type: "armour",
    img: "icons/svg/shield.svg",
    system: {
      armourType,
      locations: { head: allAp, rightArm: allAp, leftArm: allAp, body: allAp, rightLeg: allAp, leftLeg: allAp },
      flakBlastBonus: armourType === "flak",
      maxAgility: null,
      equipped: true,
      source: { book: "brothers", page },
      description: `<p>${name}</p>`
    }
  };
}

function npcSkill(key, name, characteristic, rank = 1, specialization = "", page = "131") {
  return {
    slug: `skill-${key}-${specialization || "base"}`,
    name,
    type: "skill",
    img: "icons/svg/book.svg",
    system: {
      key,
      characteristic,
      isSpecialist: Boolean(specialization),
      specialization,
      rank,
      bonus: 0,
      source: { book: "brothers", page },
      description: `<p>${name}</p>`
    }
  };
}

function npcTrait(slug, name, rating = null, targetCharacteristic = "", category = "creature", page = "132") {
  return {
    slug,
    name,
    type: "trait",
    img: category === "aircraft" ? "icons/svg/wing.svg" : category === "vehicle" ? "icons/svg/castle.svg" : "icons/svg/aura.svg",
    system: {
      category,
      hasRating: rating !== null,
      rating,
      targetCharacteristic,
      specialization: "",
      source: { book: "brothers", page },
      description: `<p>${name}</p>`
    }
  };
}

const airCrew = [
  { id: "pilot", role: "driver", label: "Пилот", actorUuid: null, skillKey: "operate", fallbackTarget: 45 },
  { id: "gunner", role: "gunner", label: "Бортстрелок / Штурман", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }
];
const fortCrew = [
  { id: "garrison", role: "gunner", label: "Гарнизон / Расчёт", actorUuid: null, skillKey: "command", fallbackTarget: 35 }
];

/* ========================================================================== */
/*  1. STAGE 6 NPCS, FORTIFICATIONS, AIRCRAFT & AA VEHICLES (48 Actors)       */
/* ========================================================================== */

export function buildStage6BestiaryAndVehicleDocs(startSort = 40000) {
  const docs = [];
  let sort = startSort;

  /* ------------------------------------------------------------------------ */
  /*  A. 6 Stage 6 NPCs (`brothers` Ch. I–IV)                                 */
  /* ------------------------------------------------------------------------ */
  const npcs = [
    {
      slug: "brother-in-arms-spectre",
      name: "Брат по оружию",
      classification: "troop",
      size: 4,
      wounds: 10,
      chars: [40, 40, 40, 40, 40, 30, 30, 35, 10],
      items: [
        npcWeapon("spectral-lasgun", "Призрачный лазган и штык", "basic", "las", 100, rof(true, 3, 0), "1d10+3", "warp", 2, 60, "full", qMap(["reliable", null], ["sanctified", null]), "58"),
        npcTrait("from-beyond", "Потустороннее", null, "", "creature", "58"),
        npcTrait("stuff-of-nightmares", "Воплощённый кошмар", null, "", "creature", "58")
      ],
      specialRules: "Воплощённый дух павшего солдата Императора (психосила Эсхатологии «Брат по оружию»): выступает товарищем псайкера и может исполнять приказ «Смерть врагам!».",
      notes: "<p>Безмолвный призрачный гвардеец в истлевшей форме давно минувших войн, откликающийся на призыв Эсхатолога в час отчаянной нужды.</p>"
    },
    {
      slug: "aeronautica-pilot-wingman",
      name: "Лётчик Аэронавтики",
      classification: "troop",
      size: 4,
      wounds: 12,
      chars: [30, 38, 32, 35, 42, 35, 38, 35, 32],
      items: [
        npcWeapon("pilot-laspistol", "Лазпистолет пилота", "pistol", "las", 30, rof(true, 2, 0), "1d10+2", "energy", 0, 30, "half", qMap(["reliable", null]), "131"),
        npcArmour("Лётный бронекомбинезон и закрытый флак-шлем", 4, "flak", "131"),
        npcSkill("operate", "Управление (Воздушная техника)", "ag", 2, "Воздушная техника", "131"),
        npcSkill("navigate", "Навигация (Воздушная)", "int", 1, "Воздушная", "131"),
        npcSkill("awareness", "Бдительность", "per", 1, "", "131")
      ],
      specialRules: "Штатный лётчик или ведомый эскадрильи Имперского Военно-Космического Флота (Глава IV).",
      notes: "<p>Гордый пилот Аэронавтики Империалис в герметичном лётном комбинезоне с гравишютом и авгуром-спасителем.</p>"
    },
    {
      slug: "serena-civilian",
      name: "Мирный житель",
      classification: "troop",
      size: 4,
      wounds: 8,
      chars: [25, 25, 28, 30, 28, 28, 30, 25, 30],
      items: [
        npcWeapon("improvised-club", "Дубинка или рабочий инструмент", "melee", "lowTech", 0, null, "1d10", "impact", 0, 0, "-", qMap(["primitive", 7]), "112"),
        npcSkill("trade", "Ремесло (Колонист)", "int", 1, "Колонист", "112")
      ],
      specialRules: "Невооружённый колонист или рабочий мира Серена (Глава III).",
      notes: "<p>Измученный войной житель прифронтового поселения Внешнего фронта.</p>"
    },
    {
      slug: "severan-court-dragoon",
      name: "Придворный драгун Северова домината",
      classification: "elite",
      size: 4,
      wounds: 15,
      chars: [42, 42, 38, 38, 40, 34, 38, 40, 35],
      items: [
        npcWeapon("dragoon-hellgun", "Пробивной лазган драгуна", "basic", "las", 110, rof(true, 3, 0), "1d10+4", "energy", 7, 30, "2full", {}, "115"),
        npcWeapon("dragoon-sabre", "Мономолекулярная сабля", "melee", "lowTech", 0, null, "1d10+3", "rending", 2, 0, "-", qMap(["balanced", null]), "115"),
        npcArmour("Багрово-золотой панцирный доспех драгуна", 6, "carapace", "115"),
        npcSkill("dodge", "Уклонение", "ag", 1, "", "115"),
        npcSkill("parry", "Парирование", "ws", 1, "", "115"),
        npcSkill("command", "Командование", "fel", 1, "", "115")
      ],
      specialRules: "Отборная гвардия герцога Севера XIII на мире Серена: перебрасывает проваленные тесты против Подавления огнём.",
      notes: "<p>Высокомерный ветеран придворных полков Культы в парадном панцире с гербом Северова домината.</p>"
    },
    {
      slug: "sabatorum-servo-skull-drone",
      name: "Сервочереп Сабаторума (Дрон)",
      classification: "troop",
      size: 2,
      wounds: 6,
      chars: [15, 25, 10, 25, 40, 25, 45, 30, 5],
      items: [
        npcWeapon("self-destruct-charge", "Заряд самоликвидации", "grenade", "explosive", 0, rof(true, 0, 0), "2d10+4", "explosive", 4, 1, "-", qMap(["blast", 3]), "92"),
        npcSkill("stealth", "Скрытность", "ag", 3, "", "92"),
        npcSkill("security", "Безопасность", "int", 2, "", "92"),
        npcSkill("awareness", "Бдительность", "per", 2, "", "92"),
        npcTrait("flier", "Летун", 6, "", "creature", "92"),
        npcTrait("machine", "Машина", 2, "", "creature", "92")
      ],
      specialRules: "Бесшумный разведывательно-диверсионный сервочереп Оффицио Сабаторум.",
      notes: "<p>Матово-чёрный парящий череп с мультиключом, ауспиком, глушилкой вокса и зарядом самоликвидации.</p>"
    },
    {
      slug: "ork-flyboy-ace",
      name: "Орк-ас эскадрильи «Истребил»",
      classification: "elite",
      size: 5,
      wounds: 18,
      chars: [42, 35, 45, 48, 38, 28, 35, 35, 25],
      unnatural: { t: 2 },
      items: [
        npcWeapon("ace-slugga", "Кастомная пуляла", "pistol", "solidProjectile", 20, rof(true, 3, 0), "1d10+4", "impact", 1, 18, "full", qMap(["inaccurate", null]), "155"),
        npcWeapon("ace-choppa", "Лётное рубило", "melee", "lowTech", 0, null, "1d10+3", "rending", 2, 0, "-", qMap(["unbalanced", null]), "155"),
        npcArmour("Кожаный шлем с очками и бронежилет", 3, "flak", "155"),
        npcSkill("operate", "Управление (Воздушная техника)", "ag", 3, "Воздушная техника", "155")
      ],
      specialRules: "Безумный орочий ас воздушного боя (Таблицы 4-7 и 4-8): получает +10 к воздушным манёврам и игнорирует штрафы Перегрузки до −20.",
      notes: "<p>Увешанный трофейными очками и шарфами орк-летун, влюблённый в рёв турбин, скорость и свинцовый дождь «Дакки»!</p>"
    }
  ];

  for (const n of npcs) {
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug: n.slug,
        name: n.name,
        type: "npc",
        img: "icons/svg/mystery-man.svg",
        disposition: n.slug.includes("severan") || n.slug.includes("ork") ? -1 : 1,
        sort,
        items: n.items,
        system: {
          classification: n.classification,
          characteristics: charMap(n.chars, n.unnatural ?? {}),
          wounds: { value: n.wounds, max: n.wounds, critical: 0 },
          fatigue: { value: 0 },
          size: n.size,
          movement: { bonus: 0 },
          initiative: { bonus: 0 },
          psy: { rating: 0, class: "bound" },
          armour: { mode: "items", simple: 0, locations: { head: 0, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 } },
          fearRating: 0,
          autoKillOnRighteousFury: false,
          leaderUuid: null,
          horde: { enabled: false, magnitude: { value: 30, max: 30 } },
          mountRules: { riderUuid: null, saddleBonus: 0 },
          specialRules: n.specialRules,
          notes: n.notes,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  B. 15 Fortifications (`brothers` Ch. III, pp. 64–76)                    */
  /* ------------------------------------------------------------------------ */
  const fortifications = [
    ["fort-dugout", "Землянка", 40, 10, 7, 10, "Гарнизон до 10 солдат", 8, "ordinary", 1, false, "scarce", "69", [], "Углублённое бревенчато-земляное укрытие для защиты отделения от артобстрела и непогоды."],
    ["fort-foxhole", "Стрелковая ячейка", 15, 4, 4, 2, "Гарнизон до 2 солдат", 3, "routine", 0, false, "ubiquitous", "69", [], "Быстро отрываемый окоп для одиночного бойца или расчёта с товарищем (даёт укрытие ОБ 4–8)."],
    ["fort-squad-trench", "Окоп на отделение", 40, 6, 7, 12, "Гарнизон 10–12 солдат", 6, "challenging", 0, false, "abundant", "70", [], "Полнопрофильный стрелковый окоп с бруствером и стрелковой ступенью для пехотного отделения."],
    ["fort-platoon-trench", "Взводная траншея", 80, 8, 8, 40, "Гарнизон до 40 солдат", 12, "challenging", 0, false, "common", "70", [], "Разветвлённая траншейная линия с ходами сообщения и изломами против продольного огня."],
    ["fort-weapon-emplacement", "Огневая точка", 20, 8, 5, 2, "Расчёт тяжёлого оружия (2 бойца)", 5, "ordinary", 0, false, "common", "71", [], "Укреплённое мешками с песком или габионами гнездо для тяжёлого болтера, автопушки или миномёта."],
    ["fort-aegis-defence-line", "Сегмент линии обороны «Эгида»", 15, 12, 5, 2, "2 бойца за сегментом (плюс станковый счетверённый автоган/лазпушка)", 2, "routine", 0, true, "scarce", "71", [], "Модульный сборный пласталевый бруствер Департаменто Муниторум, разворачиваемый за считанные минуты."],
    ["fort-sap-tunnel", "Подземный ход или сапа", 35, 10, 6, 10, "Подземная галерея / подкоп", 10, "difficult", 2, false, "scarce", "72", [], "Подземная минная галерея сапёров для скрытного подхода под стены крепости и закладки подрывных зарядов."],
    ["fort-imperial-bastion", "Бастион", 100, 35, 8, 20, "Гарнизон 20 солдат + крыша с зубцами", 25, "veryHard", 0, true, "veryRare", "73", [vehicleWeapon("bastion-heavy-bolters", "Амбразурные тяжёлые болтеры (×4)", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "sponsonLeft", ["front", "left", "right", "rear"], qMap(["tearing", null]), "mounted", "73")], "Монолитная пласталево-камнебетонная цитадель с четырьмя тяжёлыми болтерами и зенитной площадкой на крыше."],
    ["fort-skyshield-landing-pad", "Посадочная площадка «Небесный щит»", 75, 28, 9, 30, "1 самолёт («Валькирия»/«Молния») или до 30 бойцов", 20, "hard", 0, true, "veryRare", "74", [], "Приподнятая бронированная взлётно-посадочная платформа с поднимающимися экранами (даёт защиту силового поля или укрытия)."],
    ["fort-rockcrete-wall", "Участок камнебетонной стены", 80, 16, 8, 10, "До 10 стрелков на боевом ходу стены", 15, "difficult", 0, true, "rare", "75", [], "Мощная крепостная стена из армированного камнебетона с зубчатым парапетом и воротами."],
    ["fort-redoubt", "Редут", 80, 35, 8, 20, "Гарнизон 20 солдат + 2 орудийных каземата", 22, "veryHard", 1, true, "veryRare", "75", [vehicleWeapon("redoubt-turbo-laser", "Спаренный турболазер или боевые пушки", "las", 600, rof(true, 0, 0), "5d10+12", "energy", 12, 20, "2full", "turret", ["front", "left", "right"], qMap(["blast", 4], ["proven", 3]), "mounted", "75")], "Тяжёлый замкнутый форт линии «Стена мучеников» с толстыми камнебетонными казематами."],
    ["fort-rockcrete-bunker", "Камнебетонный бункер", 60, 35, 7, 12, "Гарнизон до 12 солдат", 16, "hard", 1, true, "rare", "76", [], "Долговременная огневая точка (ДОТ) со смотровыми щелями и герметичной бронедверью (разрушение при 15+ крит. урона)."],
    ["fort-firestorm-redoubt", "Бункер «Огненная буря»", 65, 35, 7, 10, "Гарнизон 10 солдат + автоматические зенитно-противотанковые турели", 18, "hard", 1, true, "veryRare", "76", [vehicleWeapon("firestorm-quad-lascannon", "Спаренные сдвоенные лазпушки «Огненная буря»", "las", 400, rof(true, 2, 0), "5d10+10", "energy", 10, 20, "2full", "turret", ["front", "left", "right"], qMap(["antiAir", null], ["twinLinked", null]), "mounted", "76")], "Автоматизированный противотанковый и зенитный ДОТ с двумя башенными установками сдвоенных лазпушек."],
    ["fort-razorwire", "Колючая проволока", 10, 4, 4, 0, "Заграждение полосой 10×2 м", 2, "easy", 0, false, "plentiful", "68", [], "Спирали бритвенной колючей проволоки: труднопроходимая местность, наносит 1к5+2 Р урона без теста Ловкости/Акробатики."],
    ["fort-tank-traps", "Противотанковые ежи и надолбы", 30, 20, 5, 0, "Противотанковое заграждение 10 м", 4, "ordinary", 0, true, "common", "68", [], "Стальные рельсовые ежи и бетонные «зубы дракона», останавливающие колёсную и гусеничную бронетехнику без бульдозерного отвала."]
  ];

  for (const [slug, name, si, ap, size, passengers, capText, buildMax, buildDiff, undergroundLevels, reinforced, availability, page, extraItems, desc] of fortifications) {
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug,
        name,
        type: "vehicle",
        img: "icons/svg/castle.svg",
        disposition: 0,
        sort,
        items: [npcTrait("vehicle-trait-fortification", "Укрепление", null, "", "vehicle", page), ...extraItems],
        system: {
          category: "fortification",
          locomotion: "stationary",
          structuralIntegrity: { value: si, max: si, critical: 0 },
          armour: { front: ap, side: ap, rear: ap },
          manoeuvrability: 0,
          speed: { tactical: 0, cruising: 0, currentState: "stationary" },
          size,
          carryingCapacity: { passengers, text: capText },
          crew: fortCrew,
          initiative: { bonus: 0 },
          status: {
            onFire: false,
            outOfControl: false,
            immobilised: true,
            hullDown: false,
            openTopped: ap <= 12,
            enclosed: ap > 12
          },
          flight: {
            altitude: "grounded",
            skimmerCapable: false,
            skimmerActive: false,
            orbitalCapable: false,
            turnStepMeters: 0,
            angleBonus: 0,
            gForcePenalty: 0,
            countermeasures: 0
          },
          fortification: {
            criticalLimit: 15,
            buildSuccesses: { value: buildMax, max: buildMax },
            buildDifficulty: buildDiff,
            undergroundLevels,
            reinforced
          },
          availability,
          source: { book: "brothers", page },
          specialRules: "Фортификационное сооружение («Братья по оружию», Глава III, Табл. 3-3: разрушение при 15+ крит. урона).",
          notes: `<p>${desc}</p>`,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  C. 27 Aircraft, AA Platforms & Serena Vehicles (Ch. III & IV)           */
  /* ------------------------------------------------------------------------ */
  const aircraftAndSupport = [
    // --- 12 Imperial Aircraft (Ch. IV pp. 132-140) ---
    ["air-valkyrie", "Штурмовой десантный самолёт «Валькирия»", "aircraft", "aircraft", 30, { front: 30, side: 30, rear: 22 }, 10, 900, 1100, 7, 12, "12 штурмовиков или гвардейцев с гравишютами", true, false, 300, "veryRare", "132", 1,
      [vehicleWeapon("valk-multilaser", "Курсовой мультилазер", "las", 150, rof(false, 0, 5), "2d10+10", "energy", 2, 100, "2full", "nose", ["front"]), vehicleWeapon("valk-rocket-pods", "Блоки неуправляемых ракет (×2)", "launcher", 300, rof(true, 0, 0), "2d10+4", "explosive", 4, 12, "-", "wingLeft", ["front"], qMap(["blast", 5])), vehicleWeapon("valk-door-bolters", "Бортовые тяжёлые болтеры (×2)", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 120, "full", "sponsonLeft", ["left", "right"], qMap(["tearing", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "132"), npcTrait("aircraft-trait-skimmer-mode", "Режим глиссера", null, "", "aircraft", "132")],
      "Легендарный десантно-штурмовой конвертоплан Аэронавтики Империалис, способный как нестись со сверхзвуковой скоростью, так и зависать над зоной высадки в режиме глиссера."],
    ["air-vendetta", "Противотанковый самолёт «Вендетта»", "aircraft", "aircraft", 30, { front: 30, side: 30, rear: 22 }, 10, 900, 1100, 7, 12, "До 12 десантников", true, false, 300, "extremelyRare", "133", 1,
      [vehicleWeapon("vendetta-twin-lascannons", "Три спаренные лазпушки", "las", 450, rof(true, 3, 0), "5d10+10", "energy", 10, 30, "2full", "wingLeft", ["front"], qMap(["proven", 3], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "133"), npcTrait("aircraft-trait-skimmer-mode", "Режим глиссера", null, "", "aircraft", "133")],
      "Истребитель танков и тяжёлых машин на базе «Валькирии», вооружённый сразу шестью сокрушительными лазерными пушками."],
    ["air-vulture", "Ударный самолёт огневой поддержки «Стервятник»", "aircraft", "aircraft", 30, { front: 30, side: 30, rear: 22 }, 10, 900, 1100, 7, 0, "Оружейные пилоны вместо десантного отсека", true, false, 300, "veryRare", "134", 1,
      [vehicleWeapon("vulture-punisher-gatling", "Спаренная роторная пушка «Каратель»", "solidProjectile", 200, rof(false, 0, 20), "1d10+8", "impact", 2, 400, "2full", "nose", ["front"], qMap(["storm", null], ["twinLinked", null])), vehicleWeapon("vulture-hellstrike", "Ракеты «Адский удар»", "launcher", 500, rof(true, 2, 0), "4d10+8", "explosive", 8, 4, "-", "wingRight", ["front"], qMap(["proven", 3])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "134"), npcTrait("aircraft-trait-skimmer-mode", "Режим глиссера", null, "", "aircraft", "134")],
      "Хищный штурмовик непосредственной поддержки пехоты, поливающий окопы врага свинцовым ливнем из двух роторных пушек «Каратель»."],
    ["air-lightning", "Перехватчик «Молния»", "aircraft", "aircraft", 20, { front: 25, side: 22, rear: 18 }, 15, 1500, 2400, 7, 0, "1 пилот (4 ракеты «Адская ярость»)", false, true, 400, "veryRare", "135", 1,
      [vehicleWeapon("lightning-autocannon", "Длинноствольная автопушка", "solidProjectile", 400, rof(true, 2, 5), "3d10+8", "impact", 6, 100, "2full", "nose", ["front"], qMap(["antiAir", null], ["reliable", null])), vehicleWeapon("lightning-lascannons", "Крыльевые спаренные лазпушки", "las", 450, rof(true, 0, 0), "5d10+10", "energy", 10, 20, "2full", "wingLeft", ["front"], qMap(["antiAir", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "135"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "135")],
      "Стремительный и манёвренный перехватчик завоевания превосходства в воздухе, способный подниматься на низкую орбиту."],
    ["air-thunderbolt", "Тяжёлый истребитель «Гром»", "aircraft", "aircraft", 30, { front: 27, side: 27, rear: 22 }, 5, 1300, 2200, 7, 0, "1 пилот (4 ракеты или бомбы)", false, true, 450, "veryRare", "136", 1,
      [vehicleWeapon("tbolt-quad-autocannons", "Четыре курсовые автопушки", "solidProjectile", 350, rof(false, 4, 8), "3d10+8", "impact", 6, 200, "2full", "nose", ["front"], qMap(["antiAir", null], ["twinLinked", null])), vehicleWeapon("tbolt-twin-lascannon", "Спаренная носовая лазпушка", "las", 450, rof(true, 0, 0), "5d10+10", "energy", 10, 20, "2full", "nose", ["front"], qMap(["antiAir", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "136"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "136")],
      "Рабочая лошадка Аэронавтики Империалис: живучий, тяжело бронированный высотный истребитель-перехватчик с мощнейшим залпом."],
    ["air-avenger", "Ударный штурмовик «Мститель»", "aircraft", "aircraft", 20, { front: 30, side: 22, rear: 18 }, 10, 1200, 2000, 7, 0, "Пилот + кормовой стрелок", false, false, 350, "veryRare", "137", 1,
      [vehicleWeapon("avenger-bolt-cannon", "Штурмовая болтерная пушка «Мститель»", "bolt", 250, rof(false, 0, 10), "2d10+10", "explosive", 6, 200, "2full", "nose", ["front"], qMap(["storm", null], ["tearing", null])), vehicleWeapon("avenger-lascannons", "Крыльевые лазпушки (×2)", "las", 400, rof(true, 2, 0), "5d10+10", "energy", 10, 20, "2full", "wingLeft", ["front"], qMap(["proven", 3])), vehicleWeapon("avenger-tail-stubber", "Кормовой оборонительный тяжёлый стаббер", "solidProjectile", 120, rof(false, 0, 8), "1d10+5", "impact", 3, 100, "full", "tail", ["rear"]), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "137")],
      "Священный пикирующий штурмовик, чей грохочущий роторный мега-болтер вскрывает крыши танковых колонн с крутого пике."],
    ["air-marauder-bomber", "Бомбардировщик «Мародёр»", "aircraft", "aircraft", 30, { front: 27, side: 27, rear: 24 }, 0, 1100, 1800, 9, 0, "Экипаж 4–6 + бомбовый отсек на 12 тяжёлых авиабомб", false, true, 600, "extremelyRare", "138", 1,
      [vehicleWeapon("marauder-nose-lascannon", "Носовая спаренная лазпушка", "las", 450, rof(true, 0, 0), "5d10+10", "energy", 10, 30, "2full", "nose", ["front"], qMap(["antiAir", null], ["twinLinked", null])), vehicleWeapon("marauder-turret-bolters", "Верхняя и кормовая турели спаренных тяж. болтеров", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 200, "full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["tearing", null], ["twinLinked", null])), vehicleWeapon("marauder-bomb-bay", "Бомбовая нагрузка «Мародёра»", "explosive", 0, rof(true, 3, 6), "4d10+10", "explosive", 8, 12, "-", "bombBay", ["front"], qMap(["bomb", null], ["blast", 12]), "bomb", "138"), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "138"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "138")],
      "Стратегический фронтовой бомбардировщик Имперского Флота, стирающий в пыль укрепрайоны и заводы ковровыми бомбардировками."],
    ["air-marauder-destroyer", "Штурмовой бомбардировщик «Мародёр Разрушитель»", "aircraft", "aircraft", 32, { front: 29, side: 27, rear: 24 }, 0, 1100, 1800, 9, 0, "Экипаж 4 + 8 ракет «Адский удар» и бомбовый отсек", false, true, 600, "extremelyRare", "139", 1,
      [vehicleWeapon("mdestroyer-nose-autocannons", "Шесть спаренных носовых автопушек", "solidProjectile", 400, rof(false, 6, 10), "3d10+8", "impact", 6, 300, "2full", "nose", ["front"], qMap(["storm", null], ["twinLinked", null])), vehicleWeapon("mdestroyer-tail-assault", "Кормовая спаренная штурмовая пушка", "solidProjectile", 150, rof(false, 0, 10), "1d10+8", "impact", 4, 200, "full", "tail", ["rear"], qMap(["antiAir", null], ["tearing", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "139")],
      "Ночной низковысотный охотник-штурмовик на базе «Мародёра», чья батарея из шести автопушек разносит в щепки мосты, эшелоны и сверхтяжёлые танки."],
    ["air-marauder-vigilant", "Разведчик-целеуказатель «Мародёр Бдительный»", "aircraft", "aircraft", 30, { front: 27, side: 27, rear: 24 }, 5, 1150, 1850, 9, 0, "Экипаж 5 + мощный авгурно-пиктографический комплекс", false, true, 550, "extremelyRare", "139", 1,
      [vehicleWeapon("mvigilant-bolters", "Оборонительные турели тяжёлых болтеров", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 200, "full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "139"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "139")],
      "Высотный самолёт дальней разведки и целеуказания (+30 к разведке и +10 союзной артиллерии/бомбардировщикам по вскрытым целям)."],
    ["air-marauder-colossus", "Осадный бомбардировщик «Мародёр Колосс»", "aircraft", "aircraft", 30, { front: 27, side: 27, rear: 24 }, -5, 1000, 1700, 9, 0, "Экипаж 4 + 1 сверхтяжёлая 5-тонная бомба «Колосс»", false, true, 650, "nearUnique", "139", 1,
      [vehicleWeapon("mcolossus-bomb", "Бомба «Колосс» (5000 кг)", "explosive", 0, rof(true, 0, 0), "6d10+20", "explosive", 16, 1, "-", "bombBay", ["front"], qMap(["bomb", null], ["blast", 25], ["concussive", 8], ["felling", 4], ["proven", 4]), "bomb", "139"), vehicleWeapon("mcolossus-bolters", "Оборонительные тяжёлые болтеры", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 120, "full", "tail", ["rear"], qMap(["antiAir", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "139")],
      "Специализированный ракетоносец-разрушитель бункеров, несущий под брюхом одну циклопическую бетонобойную бомбу «Колосс»."],
    ["air-arvus-lighter", "Лёгкий челнок «Арв»", "aircraft", "aircraft", 30, { front: 22, side: 20, rear: 16 }, -15, 700, 1600, 6, 12, "12 пассажиров или 4 тонны припасов", true, true, 300, "scarce", "140", 1,
      [vehicleWeapon("arvus-multilaser", "Носовой спаренный мультилазер (опционально)", "las", 150, rof(false, 0, 5), "2d10+10", "energy", 2, 80, "2full", "nose", ["front"], qMap(["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "140"), npcTrait("aircraft-trait-skimmer-mode", "Режим глиссера", null, "", "aircraft", "140"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "140")],
      "Неприхотливый пузатый орбитально-атмосферный рабочий челнок Имперского Флота («Свинка»), доставляющий грузы и подкрепления под огнём."],
    ["air-aquila-lander", "Офицерский челнок «Аквила»", "aircraft", "aircraft", 25, { front: 26, side: 24, rear: 20 }, 5, 950, 1900, 6, 7, "До 7 высокопоставленных пассажиров (генералитет, инквизиторы, комиссары)", true, true, 300, "veryRare", "140", 1,
      [vehicleWeapon("aquila-autocannon", "Носовая турельная автопушка или тяж. болтер", "solidProjectile", 300, rof(true, 2, 5), "3d10+8", "impact", 6, 60, "2full", "nose", ["front"]), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "140"), npcTrait("aircraft-trait-skimmer-mode", "Режим глиссера", null, "", "aircraft", "140"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "140")],
      "Величественный курьерский шаттл в форме двуглавого имперского орла для перевозки высшего командования с борта кораблей на передовую."],

    // --- 4 Ork Aircraft (Ch. IV pp. 141-143) ---
    ["air-ork-fighta-bommer", "Орочий «Бомбовоз»", "aircraft", "aircraft", 26, { front: 26, side: 26, rear: 24 }, 15, 1400, 2300, 7, 0, "Пилот-орк + грот-стрелок + гроздья бомб", false, false, 350, "rare", "141", -1,
      [vehicleWeapon("ork-bommer-shootas", "Счетверённые большие пулялы («Дакка!»)", "solidProjectile", 150, rof(false, 4, 10), "1d10+6", "impact", 2, 200, "2full", "nose", ["front"], qMap(["antiAir", null], ["inaccurate", null], ["storm", null], ["twinLinked", null])), vehicleWeapon("ork-burna-bombs", "Жгучие и бум-бомбы", "explosive", 0, rof(true, 2, 0), "3d10+8", "explosive", 6, 6, "-", "bombBay", ["front"], qMap(["bomb", null], ["blast", 10], ["flame", null]), "bomb", "141"), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "141")],
      "Клепаный ревущий орочий истребитель-бомбардировщик (Прочность и Броня 20+2к5), с хохотом пикирующий на имперские окопы!"],
    ["air-ork-deffkopta", "Орочий «Смертолёт»", "aircraft", "skimmer", 15, { front: 18, side: 18, rear: 15 }, 15, 180, 300, 6, 0, "1 безумный орк-летун (открытая кабина)", true, false, 50, "scarce", "142", -1,
      [vehicleWeapon("kopta-rokkits", "Спаренные ракетомёты «Смертолёта»", "launcher", 200, rof(true, 2, 0), "3d10+5", "explosive", 6, 6, "2full", "nose", ["front"], qMap(["twinLinked", null])), vehicleWeapon("kopta-blades", "Вращающиеся винты-мясорубки", "lowTech", 0, rof(true, 0, 0), "2d10+6", "rending", 4, 0, "-", "hull", ["front"], qMap(["tearing", null])), npcTrait("aircraft-trait-skimmer-mode", "Режим глиссера", null, "", "aircraft", "142")],
      "Тарахтящий одноместный вертолёт-глиссер орков-разведчиков, бреющим полётом срубающий головы гвардейцам лопастями винта!"],
    ["air-ork-dakkajet", "Орочья «Истребила»", "aircraft", "aircraft", 21, { front: 21, side: 21, rear: 20 }, 20, 1500, 2500, 7, 0, "1 пилот-орк", false, false, 300, "rare", "142", -1,
      [vehicleWeapon("dakkajet-supa-shootas", "Три спаренные супа-пулялы", "solidProjectile", 200, rof(false, 6, 12), "2d10+6", "impact", 4, 300, "2full", "wingLeft", ["front"], qMap(["antiAir", null], ["storm", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "142")],
      "Безумно быстрый и верткий реактивный перехватчик орков (Прочность и Броня 15+2к5), набитый пулемётами от носа до законцовок крыльев."],
    ["air-ork-guided-grot-bomb", "Орочья «Гротовая бомба»", "aircraft", "aircraft", 15, { front: 10, side: 10, rear: 10 }, 30, 1600, 2600, 5, 0, "1 восторженный (поначалу) пилот-камикадзе грот", false, false, 200, "rare", "143", -1,
      [vehicleWeapon("grot-bomb-warhead", "Таранная боеголовка «Гротовой бомба»", "explosive", 0, rof(true, 0, 0), "5d10+15", "explosive", 12, 1, "-", "nose", ["front"], qMap(["accurate", null], ["blast", 10], ["concussive", 5]), "bomb", "143"), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "143")],
      "Одноразовая крылатая ракета с живым гротом за штурвалом (+30 к Маневренности), наводящаяся прямым тараном в самую гущу имперской техники!"],

    // --- 3 Chaos Aircraft (Ch. IV pp. 144-146) ---
    ["air-chaos-hell-blade", "Истребитель Хаоса «Клинок Ада»", "aircraft", "aircraft", 25, { front: 22, side: 20, rear: 18 }, 20, 1600, 2800, 7, 0, "Сервитор-пилот или демон-дух", false, true, 250, "veryRare", "144", -1,
      [vehicleWeapon("hellblade-helstorm-autocannons", "Спаренные проклятые автопушки «Адский шторм»", "solidProjectile", 400, rof(false, 4, 8), "3d10+8", "impact", 6, 200, "2full", "nose", ["front"], qMap(["antiAir", null], ["tearing", null], ["twinLinked", null])), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "144"), npcTrait("aircraft-trait-orbital-capable", "Выход на орбиту", null, "", "aircraft", "144")],
      "Бритвенно-острый сверхзвуковой перехватчик кузниц Тёмных Механикус, способный закладывать немыслимые для живого человека виражи."],
    ["air-chaos-hell-talon", "Истребитель-бомбардировщик Хаоса «Коготь Ада»", "aircraft", "aircraft", 40, { front: 25, side: 25, rear: 20 }, 10, 900, 2200, 7, 0, "Одержимый экипаж + зажигательно-осколочные бомбы", false, true, 350, "veryRare", "145", -1,
      [vehicleWeapon("helltalon-twin-lascannon", "Носовая спаренная лазпушка", "las", 450, rof(true, 0, 0), "5d10+10", "energy", 10, 30, "2full", "nose", ["front"], qMap(["antiAir", null], ["twinLinked", null])), vehicleWeapon("helltalon-havoc-autocannon", "Курсовая автопушка / гранатомёт «Опустошитель»", "launcher", 300, rof(false, 3, 6), "2d10+6", "explosive", 4, 60, "2full", "wingLeft", ["front"], qMap(["blast", 4])), vehicleWeapon("helltalon-incendiary-bombs", "Проклятые зажигательные бомбы", "flame", 0, rof(true, 2, 4), "3d10+6", "energy", 6, 8, "-", "bombBay", ["front"], qMap(["bomb", null], ["blast", 10], ["flame", null]), "bomb", "145"), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "145")],
      "Хищный ударный самолёт Кровавого Договора и банд Хаоса, сеющий с небес адский пламень и воющие осколки."],
    ["air-chaos-harbinger", "Сверхтяжёлый бомбардировщик Хаоса «Пожиратель»", "aircraft", "aircraft", 150, { front: 45, side: 40, rear: 40 }, -20, 120, 500, 10, 30, "Титанический летающий ковчег (может нести десант или бронетехнику)", false, true, 800, "nearUnique", "146", -1,
      [vehicleWeapon("harbinger-turret-autocannons", "Оборонительные батареи спаренных автопушек", "solidProjectile", 350, rof(false, 4, 8), "3d10+8", "impact", 6, 300, "2full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["proven", 3], ["twinLinked", null])), vehicleWeapon("harbinger-hellfire-bombs", "Ковровый сброс адских и зажигательных авиабомб", "explosive", 0, rof(true, 4, 8), "4d10+12", "explosive", 10, 24, "-", "bombBay", ["front"], qMap(["bomb", null], ["blast", 15], ["flame", null]), "bomb", "146"), npcTrait("aircraft-trait-aircraft", "Самолёт", null, "", "aircraft", "146"), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "146")],
      "Исполинский летающий левиафан Хаоса (Прочность 150!), чья тень закрывает солнце над полем боя."],

    // --- 6 Stationary Anti-Aircraft Platforms (Ch. IV pp. 150-154) ---
    ["aa-hydra-platform", "Зенитная платформа «Гидра»", "fortification", "stationary", 35, { front: 28, side: 28, rear: 28 }, 0, 0, 0, 7, 0, "Расчёт автоматизированного бункера ПВО", false, false, 0, "rare", "150", 1,
      [vehicleWeapon("hydra-platform-quad", "Счетверённые длинноствольные автопушки «Гидра»", "solidProjectile", 600, rof(false, 4, 8), "3d10+8", "impact", 6, 200, "4full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["reliable", null], ["tearing", null], ["twinLinked", null]))],
      "Стационарная зенитная башня «Гидра» с авгурным автосопровождением для прикрытия аэродромов, штабов и артбатарей."],
    ["aa-manticore-platform", "Ракетная платформа «Мантикора»", "fortification", "stationary", 35, { front: 28, side: 28, rear: 28 }, 0, 0, 0, 7, 0, "4 тяжёлые зенитные или фугасные ракеты", false, false, 0, "veryRare", "151", 1,
      [vehicleWeapon("manticore-aa-missiles", "Зенитные ракеты «Небесный орёл» (×4)", "launcher", 2500, rof(true, 2, 0), "4d10+12", "explosive", 10, 4, "-", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["accurate", null], ["blast", 6], ["proven", 3]))],
      "Неподвижная пусковая платформа ПВО дальнего радиуса действия, поражающая вражеские бомбардировщики на любых эшелонах высоты."],
    ["aa-icarus-lascannon", "Зенитная лазпушка «Икар»", "fortification", "stationary", 20, { front: 20, side: 15, rear: 15 }, 0, 0, 0, 6, 0, "Разборный зенитный станок (расчёт 2 гвардейца)", false, false, 0, "rare", "152", 1,
      [vehicleWeapon("icarus-lascannon-gun", "Зенитная лазпушка «Икар»", "las", 600, rof(true, 0, 0), "5d10+10", "energy", 10, 5, "2full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["proven", 3]))],
      "Штатное зенитное лазерное орудие имперских бастионов и линий обороны «Эгида» с системой высотного упреждения."],
    ["aa-quad-autocannon", "Четырёхствольная автопушка", "fortification", "stationary", 20, { front: 18, side: 15, rear: 15 }, 0, 0, 0, 6, 0, "Стационарный лафет (расчёт 2 бойца)", false, false, 0, "scarce", "152", 0,
      [vehicleWeapon("quad-gun-aa", "Четырёхствольная зенитная автопушка", "solidProjectile", 450, rof(false, 4, 8), "3d10+8", "impact", 6, 80, "2full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["twinLinked", null]))],
      "Распространённая скорострельная счетверённая зенитка ИГ и сепаратистов Северова домината."],
    ["aa-ork-flakk-gun", "Орочья зенитка «Небострел»", "fortification", "stationary", 20, { front: 18, side: 16, rear: 14 }, 0, 0, 0, 6, 0, "Расчёт гротов-наводчиков", false, false, 0, "scarce", "153", -1,
      [vehicleWeapon("ork-flakk-kannon", "Спаренные зенитные дакка-пушки «Небострел»", "solidProjectile", 400, rof(false, 4, 10), "2d10+8", "explosive", 4, 120, "2full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["blast", 3], ["inaccurate", null], ["twinLinked", null]))],
      "Груда спаренных крупнокалиберных стволов на вращающейся тумбе, засыпающая небо разрывными снарядами."],
    ["aa-ork-traktor-kannon", "Орочья «Тянучая пушка»", "fortification", "stationary", 25, { front: 20, side: 18, rear: 16 }, 0, 0, 0, 6, 0, "Орк-мек и расчёт гротов", false, false, 0, "veryRare", "154", -1,
      [vehicleWeapon("traktor-beam", "Гравитационный луч «Тянучей пушки»", "exotic", 500, rof(true, 0, 0), "3d10+10", "impact", 10, 10, "full", "turret", ["front", "left", "right", "rear"], qMap(["antiAir", null], ["gravitic", null], ["unreliable", null]))]],

    // --- 2 Serena & Ch. III Special Vehicles (`Макрофургон` & `Моторная лодка`) ---
    ["veh-macro-caravan", "Грузовой автопоезд «Макрофургон»", "ground", "wheeled", 70, { front: 20, side: 16, rear: 14 }, -20, 8, 45, 10, 40, "Титанический сухопутный тягач с бронированными прицепами (десятки тонн груза или взвод охраны)", false, false, 0, "rare", "68", 1,
      [vehicleWeapon("macro-heavy-stubbers", "Башенные тяжёлые стабберы охраны (×2)", "solidProjectile", 120, rof(false, 0, 8), "1d10+5", "impact", 3, 100, "full", "turret", ["front", "left", "right"], qMap(["twinLinked", null]))],
      "Гигантский многоосный колёсно-гусеничный автопоезд снабжения и передвижная база колонистов Внешнего фронта."],
    ["veh-serena-motorboat", "Моторная лодка", "ground", "watercraft", 25, { front: 14, side: 12, rear: 10 }, 5, 14, 55, 6, 10, "До 10 бойцов речного патруля или контрабандистов", false, false, 0, "common", "117", 0,
      [vehicleWeapon("boat-pintle-stubber", "Носовой вертлюжный тяжёлый стаббер", "solidProjectile", 100, rof(false, 0, 8), "1d10+4", "impact", 3, 80, "full", "nose", ["front"]), npcTrait("vehicle-trait-watercraft", "Корабль", null, "", "vehicle", "117")],
      "Лёгкий катер озёр и рек мира Серена (обладает особенностью «Корабль»: потеря Прочности приводит к затоплению)."]
  ];

  for (const row of aircraftAndSupport) {
    const [slug, name, category, locomotion, si, armour, manoeuvrability, tactical, cruising, size, passengers, capText, skimmerCapable, orbitalCapable, turnStepMeters, availability, page, disposition, items, desc = "Коварное зенитное изобретение меков, хватающее пролетающие самолёты силовым лучом и швыряющее их носом в землю!"] = row;
    const isAir = category === "aircraft";
    const isStat = locomotion === "stationary";
    const isBoat = locomotion === "watercraft";
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug,
        name,
        type: "vehicle",
        img: isAir ? "icons/svg/wing.svg" : isBoat ? "icons/svg/anchor.svg" : "icons/svg/tank.svg",
        disposition,
        sort,
        items,
        system: {
          category,
          locomotion,
          structuralIntegrity: { value: si, max: si, critical: 0 },
          armour,
          manoeuvrability,
          speed: { tactical, cruising, currentState: isAir ? "full" : "stationary" },
          size,
          carryingCapacity: { passengers, text: capText },
          crew: isAir ? airCrew : fortCrew,
          initiative: { bonus: isAir ? 4 : 0 },
          status: {
            onFire: false,
            outOfControl: false,
            immobilised: isStat,
            hullDown: false,
            openTopped: slug === "air-ork-deffkopta" || isBoat,
            enclosed: slug !== "air-ork-deffkopta" && !isBoat
          },
          flight: {
            altitude: isAir ? "low" : "grounded",
            skimmerCapable,
            skimmerActive: false,
            orbitalCapable,
            turnStepMeters,
            angleBonus: 0,
            gForcePenalty: 0,
            countermeasures: isAir && disposition >= 0 ? 3 : 0
          },
          fortification: {
            criticalLimit: 15,
            buildSuccesses: { value: 0, max: 10 },
            buildDifficulty: "challenging",
            undergroundLevels: 0,
            reinforced: false
          },
          availability,
          source: { book: "brothers", page },
          specialRules: isAir ? "Летательный аппарат («Братья по оружию», Глава IV «Аэронавтика Империалис»)." : "Техника и ПВО («Братья по оружию»).",
          notes: `<p>${desc}</p>`,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  return docs;
}

/* ========================================================================== */
/*  2. STAGE 6 RULES REFERENCE JOURNALS                                       */
/* ========================================================================== */

export function buildStage6JournalDocs(startSort = 3000) {
  const entries = [
    {
      slug: "brothers-in-arms-reference",
      name: "Дополнение III: «Братья по оружию» — Дуэли, Эсхатология, Укрепления и Жалованье",
      pages: [
        {
          name: "Новые полки, специалисты, поединки и Эсхатология",
          content: `
            <h2>Глава I–II: Новые полки, Дуэли и Псайкеры («Братья по оружию»)</h2>
            <ul>
              <li><strong>Опции создания полка:</strong> Набор из <em>Пустотников</em>, доктрины <em>«Дети подземелий»</em> и <em>«Полковая традиция»</em>, а также 8 архетипов <strong>Командиров полка</strong> (Табл. 3-1: <em>Аскет, Военная косточка, Зверь, Казнокрад, Меценат, Педант, Переборчивый, Святоша</em>).</li>
              <li><strong>Новые специальности:</strong> 9 продвинутых специальностей специалистов поддержки — для Комиссаров (<em>Вигил, Штабной комиссар, Экзекутор</em>), Санкционированных псайкеров (<em>Канонарх, Храмовник, Эсхатолог</em>) и Штурмовиков (<em>Диверсант Оффицио Сабаторум, Чёрный берет, Сын Империума</em>), а также небоевой специалист поддержки <em>Летописец</em> (с предысториями Таблицы 1-1: Полковой хронист начинает с <strong>+300 свободных ОО</strong> и <strong>100 + 2к10 тронов</strong>!).</li>
              <li><strong>Дуэльные стойки:</strong> Четыре боевые стойки для поединков один на один — <em>Агрессивная</em>, <em>Защитная</em>, <em>Мобильная</em> и <em>Точная</em>.</li>
              <li><strong>Психическая дисциплина «Эсхатология»:</strong> Семь апокалиптических психосил на стыке псионики и неистовой веры (<em>«Бич Божий»</em>, <em>«Брат по оружию»</em>, <em>«Долг превыше рассудка»</em>, <em>«Отмщение убиенных»</em>, <em>«Праведная смерть»</em>, <em>«Щит страха»</em>, <em>«Проклинающий хор»</em>), плюс 15 новых сил классических дисциплин и 5 типов <strong>Товарищей псайкера</strong> (<em>Мистик, Надсмотрщик, Санкционированный псайкер, Ученик, Фанатик</em>).</li>
            </ul>
          `
        },
        {
          name: "Укрепления, Зоны морталис, Мутации, Жалованье и Трофеи",
          content: `
            <h2>Глава III: Жизнь гвардейца на передовой</h2>
            <ul>
              <li><strong>Возведение и осада укреплений:</strong> На бланке техники с категорией <em>«Укрепление»</em> доступна панель инженерного возведения (бросок <em>«Ремесла (Зодчий)»</em> или <em>«Технологии»</em> с подсчётом Ступеней Успеха до порога готовности) и порог полного разрушения <strong>15+ критического урона</strong> (Таблица 3-3). Попадания по неподвижным укреплениям автоматические, а подрыв зарядов внутри удваивает Бронебойность!</li>
              <li><strong>Зоны морталис и Таблица 3-8 «Мутации»:</strong> Правила боя в тесных отсеках, токсичных катакомбах и 21 новая мутация Варпа в компендиуме «Травмы и мутации».</li>
              <li><strong>Полковое жалованье и Послужной список:</strong> Во вкладке «Биография» бланка персонажа добавлена панель <strong>«Жалованье и послужной список»</strong> (имперские троны, полковые расписки, бросок выплаты довольствия, звание, награды, взыскания и мемориал павших товарищей!).</li>
            </ul>
          `
        }
      ]
    },
    {
      slug: "aeronautica-imperialis-reference",
      name: "Дополнение IV: «Аэронавтика Империалис» — Воздушный бой, Высоты и Пилотаж",
      pages: [
        {
          name: "Эскадрильи Аэронавтики, Эшелоны высоты и Перегрузки",
          content: `
            <h2>Глава IV: Аэронавтика Империалис</h2>
            <p>Четыре авиационные специальности лётного и технического состава Внешнего фронта (стартовый бюджет <strong>600 ОО</strong> для лётчиков и <strong>300 ОО</strong> для авиатехника): <em>Пилот Аэронавтики (Водитель)</em>, <em>Бортстрелок Аэронавтики (Стрелок)</em>, <em>Командир звена Аэронавтики (Сержант)</em> и <em>Техножрец-авиатехник</em>.</p>
            <ul>
              <li><strong>Шесть эшелонов высоты:</strong> На земле / На бреющем / Малая / Крейсерская / Большая / Орбита (управляются прямо с панели полёта на бланке техники с категорией <em>«Самолёт»</em>).</li>
              <li><strong>12 воздушных манёвров:</strong> <em>Бочка, Выравнивание, Выход из пике, Заход на бомбометание, Иммельман, Кобра, Набор высоты, Ножницы, Петля, Пикирование, Сесть на хвост, Форсаж</em> — выполняются в один клик с бланка самолёта с автоматическим учётом Маневренности машины и штрафа Перегрузки (G-Force)!</li>
              <li><strong>Авиапарк и ПВО:</strong> 12 имперских самолётов («Валькирия», «Вендетта», «Стервятник», «Молния», «Гром», «Мститель», четыре модели «Мародёра», «Арв», «Аквила»), 4 орочьих и 3 хаоситских летательных аппарата, 6 стационарных зенитных платформ («Гидра», «Мантикора», «Икар» и др.) и 19 модификаций самолётов!</li>
            </ul>
          `
        }
      ]
    }
  ];

  return entries.map((j, idx) =>
    makeJournalDoc({
      pack: "rules-reference",
      slug: j.slug,
      name: j.name,
      pages: j.pages,
      sort: startSort + idx * 100
    })
  );
}
