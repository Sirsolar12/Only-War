import { makeActorDoc } from "../pack-helpers.mjs";

const qMap = (...pairs) => {
  const out = {};
  for (const [k, v = null] of pairs) out[k] = { value: v === null ? null : Number(v) };
  return out;
};
const rof = (single = true, semi = 0, full = 0) => ({ single, semi, full });

function charBlock(vals) {
  const keys = ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"];
  const out = {};
  for (let i = 0; i < keys.length; i += 1) {
    out[keys[i]] = { base: vals[i] ?? 30, advance: 0, modifier: 0, damage: 0, unnatural: 0 };
  }
  return out;
}

function npcWeapon(slug, name, weaponClass, weaponGroup, range, rofObj, formula, type, pen, clip, reload, qualities = {}) {
  const isMelee = weaponClass === "melee";
  return {
    slug,
    name,
    type: "weapon",
    img: "icons/svg/sword.svg",
    system: {
      weaponClass,
      weaponGroup,
      range: isMelee ? 0 : range,
      rangeFormula: "",
      rof: isMelee ? rof(false, 0, 0) : rofObj,
      damage: { formula, type, addSB: isMelee, maxSB: null },
      penetration: pen,
      clip: { value: isMelee ? 0 : clip, max: isMelee ? 0 : clip, loadedAmmoId: null },
      reload: isMelee ? "-" : reload,
      qualities,
      lasMode: "standard",
      maximalActive: false,
      jammed: false,
      twoHanded: weaponClass === "basic" || weaponClass === "heavy",
      requiredTalent: "",
      upgrades: [],
      mount: { slot: "none", facingArcs: [], crewIndex: null },
      quantity: 1,
      weight: 2,
      availability: "common",
      craftsmanship: "common",
      equipped: true,
      stowed: false,
      standardKit: false,
      kitPointCost: 0,
      isRelic: false,
      isTrophy: false,
      pattern: { worldName: "", merits: [], flaws: [] },
      source: { book: "core", page: "352-395" },
      description: `<p>${name}</p>`
    }
  };
}

function vehicleWeapon(slug, name, weaponGroup, range, rofObj, formula, type, pen, clip, reload, slot, arcs, qualities = {}) {
  return {
    slug,
    name,
    type: "weapon",
    img: "icons/svg/cannon.svg",
    system: {
      weaponClass: "mounted",
      weaponGroup,
      range,
      rangeFormula: "",
      rof: rofObj,
      damage: { formula, type, addSB: false, maxSB: null },
      penetration: pen,
      clip: { value: clip, max: clip, loadedAmmoId: null },
      reload,
      qualities,
      lasMode: "standard",
      maximalActive: false,
      jammed: false,
      twoHanded: true,
      requiredTalent: "",
      upgrades: [],
      mount: { slot, facingArcs: arcs, crewIndex: 1 },
      quantity: 1,
      weight: 40,
      availability: "veryRare",
      craftsmanship: "common",
      equipped: true,
      stowed: false,
      standardKit: false,
      kitPointCost: 0,
      isRelic: false,
      isTrophy: false,
      pattern: { worldName: "", merits: [], flaws: [] },
      source: { book: "core", page: "210-217" },
      description: `<p>Бортовое орудие «${name}».</p>`
    }
  };
}

function npcArmour(name, apAll, armourType = "flak", locsOverride = null) {
  const locations = locsOverride ?? {
    head: apAll,
    rightArm: apAll,
    leftArm: apAll,
    body: apAll,
    rightLeg: apAll,
    leftLeg: apAll
  };
  return {
    slug: "armour",
    name,
    type: "armour",
    img: "icons/svg/shield.svg",
    system: {
      armourType,
      locations,
      flakBlastBonus: armourType === "flak",
      maxAgility: null,
      powerArmour: { sbBonus: 0, sizeBonus: 0, powered: true, battery: { value: 10, max: 10 } },
      forceField: { enabled: false, rating: 0, overloadOverride: null, overloaded: false },
      quantity: 1,
      weight: 8,
      availability: "common",
      craftsmanship: "common",
      equipped: true,
      stowed: false,
      standardKit: false,
      kitPointCost: 0,
      isRelic: false,
      isTrophy: false,
      pattern: { worldName: "", merits: [], flaws: [] },
      source: { book: "core", page: "352-395" },
      description: `<p>${name}</p>`
    }
  };
}

function npcSkill(key, name, characteristic, rank = 1, specialization = "") {
  return {
    slug: `skill-${key}-${specialization || "base"}`,
    name,
    type: "skill",
    img: "icons/svg/book.svg",
    system: {
      key,
      characteristic,
      aptitude1: characteristic,
      aptitude2: "general",
      isSpecialist: Boolean(specialization),
      specialization,
      rank,
      freeRanks: 0,
      bonus: 0,
      descriptors: [],
      grantedFree: true,
      xpPaid: 0,
      source: { book: "core", page: "352-395" },
      description: `<p>${name}</p>`
    }
  };
}

function npcTrait(slug, name, rating = null, targetCharacteristic = "", category = "creature") {
  return {
    slug,
    name,
    type: "trait",
    img: category === "vehicle" ? "icons/svg/gears.svg" : "icons/svg/pawprint.svg",
    system: {
      category,
      hasRating: rating !== null,
      rating,
      targetCharacteristic,
      specialization: "",
      source: { book: "core", page: "352-395" },
      description: `<p>${name}</p>`
    }
  };
}

export function buildBestiaryAndVehicleDocs() {
  const docs = [];
  let sort = 100;

  /* ------------------------------------------------------------------------ */
  /*  1. Imperial Guard & Adversary Vehicles (19 Vehicles)                    */
  /* ------------------------------------------------------------------------ */

  const vehicles = [
    {
      slug: "sentinel",
      name: "Разведывательный шагоход «Страж»",
      disposition: 1,
      category: "walker",
      locomotion: "walker",
      si: 20,
      armour: { front: 25, side: 25, rear: 15 },
      manoeuvrability: 10,
      tactical: 12,
      cruising: 45,
      size: 6,
      passengers: 0,
      capText: "Нет (1 пилот)",
      openTopped: true,
      availability: "rare",
      page: "211",
      crew: [{ id: "pilot", role: "driver", label: "Пилот-стрелок", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }],
      items: [
        vehicleWeapon("multilaser", "Мультилазер", "las", 150, rof(false, 0, 5), "2d10+10", "energy", 2, 100, "2full", "hull", ["front"], qMap(["reliable", null])),
        npcTrait("walker-vehicle", "Шагоход", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle")
      ],
      notes: "<p>Быстроходная двуногая разведывательная машина Имперской Гвардии.</p>"
    },
    {
      slug: "chimera",
      name: "БМП «Химера»",
      disposition: 1,
      category: "ground",
      locomotion: "tracked",
      si: 35,
      armour: { front: 30, side: 22, rear: 16 },
      manoeuvrability: 0,
      tactical: 15,
      cruising: 70,
      size: 6,
      passengers: 12,
      capText: "12 пехотинцев (или 6 огринов)",
      openTopped: false,
      availability: "rare",
      page: "212",
      crew: [
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Наводчик башни", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "commander", role: "commander", label: "Командир машины", actorUuid: null, skillKey: "command", fallbackTarget: 40 }
      ],
      items: [
        vehicleWeapon("turret-multilaser", "Башенный мультилазер", "las", 150, rof(false, 0, 5), "2d10+10", "energy", 2, 100, "2full", "turret", ["all"], qMap(["reliable", null])),
        vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])),
        vehicleWeapon("lasgun-arrays", "Бортовые лазганные установки (x6)", "las", 100, rof(true, 3, 0), "1d10+3", "energy", 0, 60, "full", "sponsonLeft", ["left", "right"], qMap(["reliable", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle"),
        npcTrait("amphibious", "Амфибия", null, "", "vehicle")
      ],
      notes: "<p>Основной плавающий бронетранспортёр механизированных полков Астра Милитарум.</p>"
    },
    {
      slug: "hellhound",
      name: "Огнемётный танк «Цербер»",
      disposition: 1,
      category: "ground",
      locomotion: "tracked",
      si: 35,
      armour: { front: 30, side: 22, rear: 16 },
      manoeuvrability: 0,
      tactical: 18,
      cruising: 70,
      size: 6,
      passengers: 0,
      capText: "Нет (баки с прометием)",
      openTopped: false,
      availability: "veryRare",
      page: "213",
      crew: [
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Наводчик пушки «Инферно»", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }
      ],
      items: [
        vehicleWeapon("inferno-cannon", "Огнемётная пушка «Инферно»", "flame", 50, rof(true, 0, 0), "2d10+10", "energy", 6, 20, "3full", "turret", ["all"], qMap(["flame", null], ["spray", null])),
        vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle"),
        npcTrait("extremely-volatile", "Взрывоопасный", null, "", "vehicle")
      ],
      notes: "<p>Штурмовой химический танк на шасси «Химеры», выжигающий бункеры и траншеи врага.</p>"
    },
    {
      slug: "leman-russ-battle-tank",
      name: "Основной боевой танк «Леман Русс»",
      disposition: 1,
      category: "ground",
      locomotion: "tracked",
      si: 55,
      armour: { front: 40, side: 32, rear: 20 },
      manoeuvrability: -10,
      tactical: 12,
      cruising: 35,
      size: 7,
      passengers: 0,
      capText: "Экипаж 4–6 танкистов",
      openTopped: false,
      availability: "veryRare",
      page: "214",
      crew: [
        { id: "commander", role: "commander", label: "Командир танка", actorUuid: null, skillKey: "command", fallbackTarget: 40 },
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Наводчик башенного орудия", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }
      ],
      items: [
        vehicleWeapon("battle-cannon", "Боевое орудие «Леман Русс»", "artillery", 750, rof(true, 0, 0), "3d10+10", "explosive", 8, 12, "full", "turret", ["all"], qMap(["blast", 10], ["concussive", 3], ["reliable", null])),
        vehicleWeapon("hull-lascannon", "Курсовая лазпушка", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 5, "2full", "hull", ["front"], qMap(["proven", 3])),
        vehicleWeapon("sponson-heavy-bolters", "Спонсонные тяжёлые болтеры (пара)", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "sponsonLeft", ["front", "left", "right"], qMap(["tearing", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle"),
        npcTrait("reinforced-armour", "Тяжелобронированный", null, "", "vehicle"),
        npcTrait("rugged", "Простая конструкция", null, "", "vehicle")
      ],
      notes: "<p>Легендарный линейный танк Имперской Гвардии, способный перемолоть любую оборону.</p>"
    },
    {
      slug: "leman-russ-vanquisher",
      name: "Танк-истребитель «Леман Русс Победитель»",
      disposition: 1,
      category: "ground",
      locomotion: "tracked",
      si: 55,
      armour: { front: 40, side: 32, rear: 20 },
      manoeuvrability: -10,
      tactical: 12,
      cruising: 35,
      size: 7,
      passengers: 0,
      capText: "Экипаж 4–6 танкистов",
      openTopped: false,
      availability: "extremelyRare",
      page: "215",
      crew: [
        { id: "commander", role: "commander", label: "Командир танка", actorUuid: null, skillKey: "command", fallbackTarget: 45 },
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Наводчик-снайпер", actorUuid: null, skillKey: "operate", fallbackTarget: 45 }
      ],
      items: [
        vehicleWeapon("vanquisher-cannon", "Противотанковое орудие «Победитель»", "artillery", 900, rof(true, 0, 0), "3d10+10", "impact", 16, 12, "full", "turret", ["all"], qMap(["accurate", null], ["felling", 4])),
        vehicleWeapon("hull-lascannon", "Курсовая лазпушка", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 5, "2full", "hull", ["front"], qMap(["proven", 3])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle"),
        npcTrait("reinforced-armour", "Тяжелобронированный", null, "", "vehicle")
      ],
      notes: "<p>Редкая противотанковая модификация «Лемана Русса» с длинноствольным бронебойным орудием.</p>"
    },
    {
      slug: "hydra",
      name: "Зенитная установка «Гидра»",
      disposition: 1,
      category: "artillery",
      locomotion: "tracked",
      si: 35,
      armour: { front: 30, side: 22, rear: 16 },
      manoeuvrability: 0,
      tactical: 15,
      cruising: 65,
      size: 6,
      passengers: 0,
      capText: "Экипаж 3 человека",
      openTopped: false,
      availability: "veryRare",
      page: "215",
      crew: [
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Зенитчик", actorUuid: null, skillKey: "operate", fallbackTarget: 45 }
      ],
      items: [
        vehicleWeapon("hydra-quad-autocannon", "Счетверённые зенитные автопушки «Гидра»", "solidProjectile", 300, rof(false, 4, 0), "3d10+8", "impact", 6, 80, "2full", "turret", ["all"], qMap(["antiAir", null], ["twinLinked", null], ["reliable", null])),
        vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle")
      ],
      notes: "<p>Самоходная зенитная установка ПВО с предикторами автоматического сопровождения воздушных целей.</p>"
    },
    {
      slug: "basilisk",
      name: "САУ «Василиск»",
      disposition: 1,
      category: "artillery",
      locomotion: "tracked",
      si: 35,
      armour: { front: 30, side: 22, rear: 16 },
      manoeuvrability: 0,
      tactical: 15,
      cruising: 60,
      size: 6,
      passengers: 0,
      capText: "Артиллерийский расчёт 4 чел.",
      openTopped: true,
      availability: "veryRare",
      page: "216",
      crew: [
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Наводчик «Сотрясателя»", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }
      ],
      items: [
        vehicleWeapon("earthshaker-cannon", "Орудие «Сотрясатель»", "artillery", 3500, rof(true, 0, 0), "4d10+10", "explosive", 8, 1, "2full", "hull", ["front"], qMap(["blast", 10], ["concussive", 5], ["indirect", 4])),
        vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle")
      ],
      notes: "<p>Дальнобойная самоходная артиллерийская установка с орудием «Сотрясатель».</p>"
    },
    {
      slug: "manticore",
      name: "РСЗО «Мантикора»",
      disposition: 1,
      category: "artillery",
      locomotion: "tracked",
      si: 35,
      armour: { front: 30, side: 22, rear: 16 },
      manoeuvrability: 0,
      tactical: 15,
      cruising: 60,
      size: 6,
      passengers: 0,
      capText: "Экипаж 2 человека",
      openTopped: false,
      availability: "extremelyRare",
      page: "216",
      crew: [
        { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Оператор ракетного залпа", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }
      ],
      items: [
        vehicleWeapon("storm-eagle-rockets", "Ракеты «Грозовой орёл» (4 пуска)", "launcher", 5000, rof(true, 0, 0), "4d10+8", "explosive", 6, 4, "-", "turret", ["all"], qMap(["blast", 15], ["concussive", 4], ["indirect", 4])),
        vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle")
      ],
      notes: "<p>Тяжёлая ракетная пусковая установка дальнего огневого поражения.</p>"
    },
    {
      slug: "baneblade",
      name: "Сверхтяжёлый танк «Гибельный клинок»",
      disposition: 1,
      category: "ground",
      locomotion: "tracked",
      si: 120,
      armour: { front: 45, side: 38, rear: 30 },
      manoeuvrability: -20,
      tactical: 8,
      cruising: 25,
      size: 8,
      passengers: 0,
      capText: "Экипаж 10 танкистов",
      openTopped: false,
      availability: "nearUnique",
      page: "217",
      crew: [
        { id: "commander", role: "commander", label: "Командир сверхтяжёлого танка", actorUuid: null, skillKey: "command", fallbackTarget: 50 },
        { id: "driver", role: "driver", label: "Старший механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 45 },
        { id: "gunner", role: "gunner", label: "Главный канонир", actorUuid: null, skillKey: "operate", fallbackTarget: 50 }
      ],
      items: [
        vehicleWeapon("baneblade-cannon", "Орудие «Гибельный клинок»", "artillery", 1000, rof(true, 0, 0), "5d10+15", "explosive", 12, 20, "full", "turret", ["all"], qMap(["blast", 15], ["concussive", 5], ["reliable", null])),
        vehicleWeapon("demolisher-cannon", "Штурмовая мортира «Разрушитель»", "artillery", 100, rof(true, 0, 0), "4d10+20", "explosive", 10, 12, "full", "hull", ["front"], qMap(["blast", 10], ["concussive", 5])),
        vehicleWeapon("sponson-lascannons", "Башенные лазпушки спонсонов", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 10, "2full", "sponsonLeft", ["front", "left", "right"], qMap(["proven", 3])),
        vehicleWeapon("twin-heavy-bolters", "Спаренные тяжёлые болтеры (x3)", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 120, "full", "hull", ["front"], qMap(["tearing", null], ["twinLinked", null])),
        npcTrait("super-heavy", "Сверхтяжёлый", null, "", "vehicle"),
        npcTrait("reinforced-armour", "Тяжелобронированный", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle")
      ],
      notes: "<p>Древняя стальная крепость Астра Милитарум, воплощение гнева Императора.</p>"
    },

    // --- Adversary Vehicles (Chapter XI) ---
    {
      slug: "stalk-tank",
      name: "Шагоход-паук Хаоса («Сталк-танк»)",
      disposition: -1,
      category: "walker",
      locomotion: "walker",
      si: 30,
      armour: { front: 30, side: 26, rear: 20 },
      manoeuvrability: 5,
      tactical: 12,
      cruising: 45,
      size: 6,
      passengers: 0,
      capText: "Сервитор-мозг Хаоса",
      openTopped: false,
      availability: "veryRare",
      page: "361",
      crew: [{ id: "pilot", role: "driver", label: "Вживлённый пилот", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }],
      items: [
        vehicleWeapon("pulse-lasers", "Спаренные импульсные мультилазеры", "las", 150, rof(false, 0, 5), "2d10+10", "energy", 3, 100, "2full", "turret", ["front"], qMap(["twinLinked", null])),
        npcTrait("walker-vehicle", "Шагоход", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle")
      ],
      notes: "<p>Многоногий бронешагоход армий предателей.</p>"
    },
    {
      slug: "chaos-defiler",
      name: "Демоническая машина «Осквернитель»",
      disposition: -1,
      category: "walker",
      locomotion: "walker",
      si: 50,
      armour: { front: 35, side: 35, rear: 25 },
      manoeuvrability: 0,
      tactical: 10,
      cruising: 30,
      size: 7,
      passengers: 0,
      capText: "Демоническая сущность",
      openTopped: false,
      availability: "extremelyRare",
      page: "362",
      crew: [{ id: "daemon", role: "driver", label: "Скованный демон", actorUuid: null, skillKey: "operate", fallbackTarget: 45 }],
      items: [
        vehicleWeapon("defiler-battle-cannon", "Боевая пушка «Осквернителя»", "artillery", 750, rof(true, 0, 0), "3d10+10", "explosive", 8, 20, "full", "turret", ["all"], qMap(["blast", 10], ["concussive", 3])),
        vehicleWeapon("reaper-autocannon", "Спаренная автопушка «Жнец»", "solidProjectile", 300, rof(true, 3, 0), "3d10+8", "impact", 6, 40, "2full", "sponsonRight", ["front", "right"], qMap(["twinLinked", null])),
        vehicleWeapon("twin-heavy-flamer", "Спаренный тяжёлый огнемёт", "flame", 30, rof(true, 0, 0), "1d10+5", "energy", 4, 20, "2full", "sponsonLeft", ["front", "left"], qMap(["flame", null], ["spray", null], ["twinLinked", null])),
        npcTrait("walker-vehicle", "Шагоход", null, "", "vehicle"),
        npcTrait("daemonic-possession", "Демоническая одержимость", null, "", "vehicle")
      ],
      notes: "<p>Шестиногий крабоподобный демон-механизм Тёмных Механикус.</p>"
    },
    {
      slug: "dark-eldar-venom",
      name: "Глиссер Тёмных Эльдар «Веном»",
      disposition: -1,
      category: "skimmer",
      locomotion: "skimmer",
      si: 20,
      armour: { front: 20, side: 20, rear: 15 },
      manoeuvrability: 25,
      tactical: 25,
      cruising: 120,
      size: 5,
      passengers: 5,
      capText: "5 воинов Тёмных Эльдар",
      openTopped: true,
      availability: "veryRare",
      page: "374",
      crew: [{ id: "pilot", role: "driver", label: "Рулевой кабала", actorUuid: null, skillKey: "operate", fallbackTarget: 55 }],
      items: [
        vehicleWeapon("splinter-cannon", "Осколочная пушка (x2)", "exotic", 100, rof(false, 3, 6), "1d10+4", "rending", 3, 200, "full", "turret", ["all"], qMap(["toxic", 4])),
        npcTrait("skimmer-vehicle", "Глиссер", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle")
      ],
      notes: "<p>Стремительный лёгкий десантный глиссер Комморры с мерцающим полем.</p>"
    },
    {
      slug: "dark-eldar-raider",
      name: "Десантный глиссер «Рейдер»",
      disposition: -1,
      category: "skimmer",
      locomotion: "skimmer",
      si: 28,
      armour: { front: 22, side: 22, rear: 18 },
      manoeuvrability: 20,
      tactical: 24,
      cruising: 110,
      size: 6,
      passengers: 10,
      capText: "10 налётчиков",
      openTopped: true,
      availability: "veryRare",
      page: "375",
      crew: [
        { id: "pilot", role: "driver", label: "Рулевой", actorUuid: null, skillKey: "operate", fallbackTarget: 55 },
        { id: "gunner", role: "gunner", label: "Стрелок Тёмного копья", actorUuid: null, skillKey: "operate", fallbackTarget: 50 }
      ],
      items: [
        vehicleWeapon("dark-lance", "Тёмное копьё", "exotic", 150, rof(true, 0, 0), "3d10+8", "energy", 8, 30, "full", "nose", ["front"], qMap(["lance", null])),
        npcTrait("skimmer-vehicle", "Глиссер", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle")
      ],
      notes: "<p>Хищная антигравитационная ладья работорговцев Тёмных Эльдар.</p>"
    },
    {
      slug: "dark-eldar-ravager",
      name: "Ударный глиссер «Губитель»",
      disposition: -1,
      category: "skimmer",
      locomotion: "skimmer",
      si: 30,
      armour: { front: 24, side: 24, rear: 18 },
      manoeuvrability: 15,
      tactical: 22,
      cruising: 100,
      size: 6,
      passengers: 0,
      capText: "Экипаж 4 кабалита",
      openTopped: true,
      availability: "extremelyRare",
      page: "376",
      crew: [
        { id: "pilot", role: "driver", label: "Рулевой", actorUuid: null, skillKey: "operate", fallbackTarget: 55 },
        { id: "gunner", role: "gunner", label: "Канонир Тёмных копий", actorUuid: null, skillKey: "operate", fallbackTarget: 50 }
      ],
      items: [
        vehicleWeapon("triple-dark-lances", "Три Тёмных копья", "exotic", 150, rof(true, 3, 0), "3d10+8", "energy", 8, 60, "full", "turret", ["front", "left", "right"], qMap(["lance", null])),
        npcTrait("skimmer-vehicle", "Глиссер", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle")
      ],
      notes: "<p>Охотник на танки Тёмных Эльдар, вооружённый тремя излучателями тёмной материи.</p>"
    },
    {
      slug: "ork-warbuggy",
      name: "Орочий боевой багги",
      disposition: -1,
      category: "ground",
      locomotion: "wheeled",
      si: 20,
      armour: { front: 20, side: 18, rear: 14 },
      manoeuvrability: 10,
      tactical: 20,
      cruising: 95,
      size: 5,
      passengers: 0,
      capText: "Водила и стрелок",
      openTopped: true,
      availability: "average",
      page: "387",
      crew: [
        { id: "driver", role: "driver", label: "Орк-водила", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Орк-стрелок", actorUuid: null, skillKey: "operate", fallbackTarget: 30 }
      ],
      items: [
        vehicleWeapon("twin-big-shoota", "Спаренная большая пуляла", "solidProjectile", 100, rof(false, 3, 10), "1d10+6", "impact", 2, 80, "2full", "turret", ["all"], qMap(["twinLinked", null], ["unreliable", null])),
        npcTrait("wheeled-vehicle", "Колёсная техника", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle"),
        npcTrait("ramshackle", "Развалюха", null, "", "vehicle")
      ],
      notes: "<p>Гремящая багги Культа Скорости, увешанная пулемётами и выхлопными трубами.</p>"
    },
    {
      slug: "ork-trukk",
      name: "Орочий грузовик «Тракк»",
      disposition: -1,
      category: "ground",
      locomotion: "wheeled",
      si: 26,
      armour: { front: 22, side: 18, rear: 15 },
      manoeuvrability: 5,
      tactical: 18,
      cruising: 85,
      size: 6,
      passengers: 12,
      capText: "12 парней (или сколько влезет!)",
      openTopped: true,
      availability: "common",
      page: "388",
      crew: [{ id: "driver", role: "driver", label: "Водила", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }],
      items: [
        vehicleWeapon("big-shoota", "Большая пуляла", "solidProjectile", 100, rof(false, 3, 10), "1d10+6", "impact", 2, 60, "2full", "pintle", ["front", "left", "right"], qMap(["unreliable", null])),
        npcTrait("wheeled-vehicle", "Колёсная техника", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle"),
        npcTrait("ramshackle", "Развалюха", null, "", "vehicle")
      ],
      notes: "<p>Штурмовой грузовик орков с шипованным тараном спереди.</p>"
    },
    {
      slug: "ork-killa-kan",
      name: "Орочий шагоход «Убийственная банка»",
      disposition: -1,
      category: "walker",
      locomotion: "walker",
      si: 24,
      armour: { front: 28, side: 24, rear: 18 },
      manoeuvrability: -5,
      tactical: 9,
      cruising: 25,
      size: 5,
      passengers: 0,
      capText: "Вживлённый гретчин",
      openTopped: false,
      availability: "rare",
      page: "389",
      crew: [{ id: "grot", role: "driver", label: "Гретчин-пилот", actorUuid: null, skillKey: "operate", fallbackTarget: 40 }],
      items: [
        vehicleWeapon("rokkit-launcha", "Ракетница", "launcher", 120, rof(true, 0, 0), "3d10+6", "explosive", 6, 10, "full", "sponsonRight", ["front"], qMap(["unreliable", null])),
        vehicleWeapon("kan-klaw", "Клешня «Банки»", "power", 0, rof(false, 0, 0), "2d10+10", "rending", 8, 0, "-", "sponsonLeft", ["front"], qMap(["tearing", null])),
        npcTrait("walker-vehicle", "Шагоход", null, "", "vehicle"),
        npcTrait("enclosed", "Закрытый", null, "", "vehicle"),
        npcTrait("ramshackle", "Развалюха", null, "", "vehicle")
      ],
      notes: "<p>Коренастый шагоход с циркулярной клешнёй и злопамятным гретчином внутри.</p>"
    },
    {
      slug: "ork-battlewagon",
      name: "Орочий «Боевой фургон»",
      disposition: -1,
      category: "ground",
      locomotion: "tracked",
      si: 55,
      armour: { front: 38, side: 30, rear: 20 },
      manoeuvrability: -10,
      tactical: 12,
      cruising: 45,
      size: 7,
      passengers: 20,
      capText: "20 парней или 10 нобов",
      openTopped: true,
      availability: "veryRare",
      page: "390",
      crew: [
        { id: "driver", role: "driver", label: "Мех-водила", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
        { id: "gunner", role: "gunner", label: "Канонир «Бабахалы»", actorUuid: null, skillKey: "operate", fallbackTarget: 35 }
      ],
      items: [
        vehicleWeapon("killkannon", "Пушка «Убивала»", "artillery", 250, rof(true, 0, 0), "3d10+10", "explosive", 8, 12, "full", "turret", ["all"], qMap(["blast", 8], ["concussive", 3])),
        vehicleWeapon("big-shootas", "Большие пулялы (x3)", "solidProjectile", 100, rof(false, 3, 10), "1d10+6", "impact", 2, 120, "2full", "sponsonLeft", ["all"], qMap(["unreliable", null])),
        npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle"),
        npcTrait("open-topped", "Открытый", null, "", "vehicle"),
        npcTrait("ramshackle", "Развалюха", null, "", "vehicle")
      ],
      notes: "<p>Передвижная крепость Варбосса с бульдозерным катком и батареей пушек.</p>"
    }
  ];

  for (const v of vehicles) {
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug: v.slug,
        name: v.name,
        type: "vehicle",
        img: "icons/svg/tank.svg",
        disposition: v.disposition,
        sort,
        items: v.items,
        system: {
          category: v.category,
          locomotion: v.locomotion,
          structuralIntegrity: { value: v.si, max: v.si, critical: 0 },
          armour: v.armour,
          manoeuvrability: v.manoeuvrability,
          speed: { tactical: v.tactical, cruising: v.cruising, currentState: "stationary" },
          size: v.size,
          carryingCapacity: { passengers: v.passengers, text: v.capText },
          crew: v.crew,
          initiative: { bonus: 3 },
          status: {
            onFire: false,
            outOfControl: false,
            immobilised: false,
            hullDown: false,
            openTopped: v.openTopped,
            enclosed: !v.openTopped
          },
          flight: {
            altitude: "grounded",
            skimmerCapable: v.locomotion === "skimmer",
            skimmerActive: v.locomotion === "skimmer",
            orbitalCapable: false,
            turnStepMeters: 400,
            angleBonus: 0,
            gForcePenalty: 0,
            countermeasures: 0
          },
          fortification: {
            criticalLimit: 5,
            buildSuccesses: { value: 0, max: 10 },
            buildDifficulty: "challenging",
            undergroundLevels: 0,
            reinforced: false
          },
          availability: v.availability,
          source: { book: "core", page: v.page },
          specialRules: "",
          notes: v.notes,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  2. Adversary & Allied NPCs (Chapter XI — 29 Profiles)                   */
  /* ------------------------------------------------------------------------ */

  const npcs = [
    // --- Severan Dominate & Chaos Forces ---
    {
      slug: "severan-legionnaire",
      name: "Легионер Северова Домината",
      classification: "troop",
      faction: "severanDominate",
      disposition: -1,
      wounds: 11,
      chars: [32, 35, 32, 33, 32, 28, 32, 30, 28],
      items: [
        npcWeapon("lasgun", "Лазган М36", "basic", "las", 100, rof(true, 3, 0), "1d10+3", "energy", 0, 60, "full", qMap(["reliable", null])),
        npcWeapon("knife", "Боевой нож", "melee", "lowTech", 0, null, "1d10", "rending", 0, 0, "-"),
        npcArmour("Багровый флак-доспех Домината", 4, "flak"),
        npcSkill("awareness", "Бдительность", "per", 1),
        npcSkill("dodge", "Уклонение", "ag", 1)
      ],
      notes: "<p>Дисциплинированный солдат сепаратистской армии герцога Севера XIII на Периферии.</p>"
    },
    {
      slug: "traitor-militiaman",
      name: "Ополченец-предатель",
      classification: "troop",
      faction: "chaos",
      disposition: -1,
      wounds: 9,
      chars: [30, 30, 30, 30, 30, 25, 28, 26, 25],
      items: [
        npcWeapon("autogun", "Автоган", "basic", "solidProjectile", 100, rof(true, 3, 10), "1d10+3", "impact", 0, 30, "full"),
        npcWeapon("club", "Шипованная дубинка", "melee", "lowTech", 0, null, "1d10", "impact", 0, 0, "-", qMap(["primitive", 7])),
        npcArmour("Флак-жилет ополченца", 3, "flak", { head: 2, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 }),
        npcSkill("awareness", "Бдительность", "per", 1)
      ],
      notes: "<p>Совращённый ересью солдат СПО или фанатик культа Хаоса.</p>"
    },
    {
      slug: "renegade-psyker",
      name: "Псайкер-отступник",
      classification: "elite",
      faction: "chaos",
      disposition: -1,
      wounds: 13,
      psyRating: 4,
      psyClass: "unbound",
      chars: [25, 28, 26, 30, 32, 36, 38, 48, 25],
      items: [
        npcWeapon("laspistol", "Лазпистолет", "pistol", "las", 30, rof(true, 2, 0), "1d10+2", "energy", 0, 30, "half", qMap(["reliable", null])),
        npcWeapon("staff", "Осквернённый посох", "melee", "lowTech", 0, null, "1d10", "impact", 0, 0, "-", qMap(["balanced", null], ["primitive", 7])),
        npcArmour("Флак-мантия", 2, "flak"),
        npcSkill("psyniscience", "Психическое чутьё", "per", 2),
        npcSkill("dodge", "Уклонение", "ag", 1),
        npcTrait("psyker", "Псайкер")
      ],
      notes: "<p>Безумный еретический колдун (Пси-рейтинг 4, Необузданный): владеет «Карой», «Самовозгоранием» и «Психическим воплем».</p>"
    },
    {
      slug: "sorcerers-thrall",
      name: "Марионетка колдуна",
      classification: "minion",
      faction: "chaos",
      disposition: -1,
      wounds: 8,
      chars: [28, 25, 30, 32, 25, 15, 25, 40, 10],
      items: [
        npcWeapon("shotgun", "Дробовик", "basic", "solidProjectile", 30, rof(true, 0, 0), "1d10+4", "impact", 0, 8, "2full", qMap(["scatter", null])),
        npcTrait("from-beyond", "Потустороннее")
      ],
      notes: "<p>Сломленный слуга чернокнижника, готовый принять на себя смертельный удар или откат Варпа хозяина.</p>"
    },
    {
      slug: "mutant-rabble",
      name: "Мутант-отщепенец",
      classification: "troop",
      faction: "chaos",
      disposition: -1,
      wounds: 10,
      chars: [33, 25, 35, 35, 30, 22, 28, 25, 15],
      items: [
        npcWeapon("stub-revolver", "Стаб-револьвер", "pistol", "solidProjectile", 30, rof(true, 0, 0), "1d10+3", "impact", 0, 6, "2full", qMap(["reliable", null])),
        npcWeapon("claws", "Мутировавшие когти и тесак", "melee", "lowTech", 0, null, "1d10+1", "rending", 0, 0, "-"),
        npcArmour("Рваные лохмотья и шкуры", 1, "mundane"),
        npcTrait("natural-armour", "Природная броня", 1)
      ],
      notes: "<p>Изуродованный порчей Варпа обитатель подулья или заражённых миров.</p>"
    },
    {
      slug: "mutant-brute",
      name: "Мутант-здоровяк",
      classification: "elite",
      faction: "chaos",
      disposition: -1,
      wounds: 22,
      size: 5,
      fearRating: 1,
      chars: [38, 20, 48, 48, 25, 18, 25, 30, 12],
      items: [
        npcWeapon("great-club", "Двуручная балка / секира", "melee", "lowTech", 0, null, "2d10", "impact", 2, 0, "-", qMap(["unbalanced", null])),
        npcTrait("size", "Размер (5)", 5),
        npcTrait("unnatural-s", "Сверхъестественная Сила (+2)", 2, "s"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t"),
        npcTrait("natural-armour", "Природная броня (2)", 2),
        npcTrait("brutal-charge", "Жестокий натиск (3)", 3)
      ],
      notes: "<p>Гора перекрученных мышц и костяных наростов, проламывающая баррикады.</p>"
    },
    {
      slug: "bloodletter",
      name: "Кровопускатель Кхорна",
      classification: "elite",
      faction: "chaos",
      disposition: -1,
      wounds: 18,
      fearRating: 2,
      chars: [50, 20, 45, 42, 42, 30, 35, 45, 15],
      items: [
        npcWeapon("hellblade", "Адский клинок", "melee", "power", 0, null, "1d10+5", "energy", 8, 0, "-", qMap(["balanced", null], ["razorSharp", null], ["tainted", null])),
        npcSkill("dodge", "Уклонение", "ag", 2),
        npcSkill("parry", "Парирование", "ws", 2),
        npcTrait("daemonic", "Демоническое (3)", 3),
        npcTrait("unnatural-s", "Сверхъестественная Сила (+3)", 3, "s"),
        npcTrait("fear", "Страх (2)", 2),
        npcTrait("from-beyond", "Потустороннее"),
        npcTrait("warp-instability", "Варп-нестабильность")
      ],
      notes: "<p>Младший демон Бога Крови с зазубренным Адским клинком, разрубающим керамит.</p>"
    },
    {
      slug: "cyskh-hound",
      name: "Цискский боевой пёс",
      classification: "troop",
      faction: "fauna",
      disposition: -1,
      wounds: 12,
      chars: [40, 0, 38, 36, 42, 12, 42, 30, 10],
      items: [
        npcWeapon("jaws", "Разрывающие челюсти", "melee", "lowTech", 0, null, "1d10+2", "rending", 2, 0, "-", qMap(["tearing", null])),
        npcSkill("awareness", "Бдительность", "per", 2),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("bestial", "Зверь"),
        npcTrait("natural-armour", "Природная броня (2)", 2)
      ],
      notes: "<p>Свирепая четвероногая гончая, натасканная загонять беглецов на полях боя.</p>"
    },

    // --- Dark Eldar ---
    {
      slug: "kabalite-warrior",
      name: "Воин кабала Тёмных Эльдар",
      classification: "troop",
      faction: "darkEldar",
      disposition: -1,
      wounds: 11,
      chars: [40, 42, 32, 30, 48, 35, 42, 35, 28],
      items: [
        npcWeapon("splinter-rifle", "Осколочная винтовка", "basic", "exotic", 100, rof(true, 3, 5), "1d10+2", "rending", 2, 100, "full", qMap(["toxic", 2])),
        npcWeapon("agoniser-knife", "Зазубренный клинок", "melee", "lowTech", 0, null, "1d10+1", "rending", 2, 0, "-"),
        npcArmour("Броня кабала", 4, "carapace"),
        npcSkill("dodge", "Уклонение", "ag", 2),
        npcSkill("awareness", "Бдительность", "per", 2),
        npcTrait("unnatural-ag", "Сверхъестественная Ловкость (+2)", 2, "ag"),
        npcTrait("dark-sight", "Ночное зрение")
      ],
      notes: "<p>Жестокий налётчик Комморры, вооружённый отравленным осколочным оружием.</p>"
    },
    {
      slug: "wych",
      name: "Ведьма культов арены",
      classification: "troop",
      faction: "darkEldar",
      disposition: -1,
      wounds: 12,
      chars: [48, 38, 34, 30, 54, 32, 42, 36, 30],
      items: [
        npcWeapon("splinter-pistol", "Осколочный пистолет", "pistol", "exotic", 30, rof(true, 3, 0), "1d10+2", "rending", 2, 50, "full", qMap(["toxic", 2])),
        npcWeapon("hydra-gauntlets", "Клинки арены", "melee", "exotic", 0, null, "1d10+2", "rending", 3, 0, "-", qMap(["razorSharp", null], ["tearing", null])),
        npcArmour("Боевой костюм ведьмы", 2, "mesh"),
        npcSkill("acrobatics", "Акробатика", "ag", 3),
        npcSkill("dodge", "Уклонение", "ag", 3),
        npcSkill("parry", "Парирование", "ws", 2),
        npcTrait("unnatural-ag", "Сверхъестественная Ловкость (+2)", 2, "ag"),
        npcTrait("dark-sight", "Ночное зрение")
      ],
      notes: "<p>Смертоносная гладиаторша Тёмного Города, упивающаяся болью жертв в рукопашной.</p>"
    },
    {
      slug: "incubus",
      name: "Инкуб",
      classification: "elite",
      faction: "darkEldar",
      disposition: -1,
      wounds: 17,
      chars: [56, 45, 40, 38, 52, 38, 45, 45, 25],
      items: [
        npcWeapon("klaive", "Клейв Инкуба", "melee", "power", 0, null, "2d10+3", "energy", 8, 0, "-", qMap(["powerField", null], ["proven", 3], ["razorSharp", null])),
        npcArmour("Воинский доспех Инкуба", 7, "power"),
        npcSkill("parry", "Парирование", "ws", 3),
        npcSkill("dodge", "Уклонение", "ag", 2),
        npcTrait("unnatural-ag", "Сверхъестественная Ловкость (+2)", 2, "ag"),
        npcTrait("dark-sight", "Ночное зрение")
      ],
      notes: "<p>Безмолвный мастер-мечник и телохранитель Архонтов в тяжёлых сегментированных латах.</p>"
    },
    {
      slug: "mandrake",
      name: "Мандрагора",
      classification: "elite",
      faction: "darkEldar",
      disposition: -1,
      wounds: 15,
      fearRating: 2,
      chars: [48, 42, 40, 38, 52, 32, 48, 42, 15],
      items: [
        npcWeapon("baleblast", "Гибельный всполох", "pistol", "exotic", 25, rof(true, 2, 0), "1d10+5", "energy", 5, 99, "-", qMap(["flame", null])),
        npcWeapon("glimmersteel-blade", "Клинок мерцающей стали", "melee", "exotic", 0, null, "1d10+3", "rending", 4, 0, "-", qMap(["razorSharp", null])),
        npcSkill("stealth", "Скрытность", "ag", 4),
        npcSkill("dodge", "Уклонение", "ag", 2),
        npcTrait("fear", "Страх (2)", 2),
        npcTrait("unnatural-ag", "Сверхъестественная Ловкость (+2)", 2, "ag"),
        npcTrait("dark-sight", "Ночное зрение")
      ],
      notes: "<p>Потусторонний убийца из Элиндраха, выходящий прямо из живых теней.</p>"
    },
    {
      slug: "wrack",
      name: "Истязатель ковена гомункулов",
      classification: "troop",
      faction: "darkEldar",
      disposition: -1,
      wounds: 15,
      fearRating: 1,
      chars: [44, 35, 42, 45, 42, 30, 35, 40, 15],
      items: [
        npcWeapon("poisoned-blades", "Отравленные хирургические клинки", "melee", "exotic", 0, null, "1d10+2", "rending", 3, 0, "-", qMap(["toxic", 3])),
        npcArmour("Искорёженная плоть и костяные пластины", 3, "mundane"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t"),
        npcTrait("fear", "Страх (1)", 1)
      ],
      notes: "<p>Чудовищный слуга Гомункулов, не чувствующий боли и вооружённый скальпелями с ядом.</p>"
    },
    {
      slug: "archon",
      name: "Архонт Тёмных Эльдар",
      classification: "master",
      faction: "darkEldar",
      disposition: -1,
      wounds: 24,
      chars: [62, 58, 42, 40, 60, 48, 50, 50, 45],
      items: [
        npcWeapon("blast-pistol", "Бласт-пистолет", "pistol", "exotic", 15, rof(true, 0, 0), "3d10+6", "energy", 8, 12, "full", qMap(["lance", null])),
        npcWeapon("huskblade", "Пылевой клинок / Агонизатор", "melee", "power", 0, null, "1d10+6", "energy", 7, 0, "-", qMap(["balanced", null], ["powerField", null], ["tearing", null])),
        npcArmour("Кабалитские доспехи и Поле теней", 6, "carapace"),
        npcSkill("dodge", "Уклонение", "ag", 4),
        npcSkill("parry", "Парирование", "ws", 4),
        npcSkill("command", "Командование", "fel", 3),
        npcTrait("unnatural-ag", "Сверхъестественная Ловкость (+3)", 3, "ag"),
        npcTrait("touched-by-fates", "Печать Судьбы (3)", 3),
        npcTrait("dark-sight", "Ночное зрение")
      ],
      notes: "<p>Древний и коварный владыка кабала Комморры, защищённый Полем теней (Защитный рейтинг 55).</p>"
    },

    // --- Orks ---
    {
      slug: "gretchin",
      name: "Гретчин (Грот)",
      classification: "troop",
      faction: "orks",
      disposition: -1,
      wounds: 6,
      size: 3,
      chars: [22, 32, 20, 25, 35, 25, 32, 20, 18],
      items: [
        npcWeapon("grot-blasta", "Самопал грота", "pistol", "solidProjectile", 25, rof(true, 0, 0), "1d10+2", "impact", 0, 6, "full", qMap(["unreliable", null])),
        npcWeapon("shiv", "Заточка", "melee", "lowTech", 0, null, "1d10-1", "rending", 0, 0, "-", qMap(["primitive", 6])),
        npcSkill("stealth", "Скрытность", "ag", 2),
        npcSkill("dodge", "Уклонение", "ag", 1),
        npcTrait("size", "Размер (3)", 3)
      ],
      notes: "<p>Трусливый и мелкий зеленокожий подручный орков, опасный только в огромной толпе.</p>"
    },
    {
      slug: "ork-boy",
      name: "Орк-парниша (Бойз)",
      classification: "troop",
      faction: "orks",
      disposition: -1,
      wounds: 13,
      chars: [42, 26, 42, 44, 30, 22, 30, 30, 22],
      items: [
        npcWeapon("slugga", "Пуляла (Слагга)", "pistol", "solidProjectile", 20, rof(true, 3, 0), "1d10+4", "impact", 0, 18, "full", qMap(["unreliable", null])),
        npcWeapon("choppa", "Рубило (Чоппа)", "melee", "lowTech", 0, null, "1d10+2", "rending", 2, 0, "-", qMap(["unbalanced", null])),
        npcArmour("Железные пластины и шкуры", 2, "primitive"),
        npcSkill("intimidate", "Запугивание", "s", 1),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t"),
        npcTrait("brutal-charge", "Жестокий натиск (2)", 2)
      ],
      notes: "<p>Рядовой зеленокожий головорез Waaagh!: становится сильнее в толпе соплеменников.</p>"
    },
    {
      slug: "kommando",
      name: "Орк-коммандо",
      classification: "elite",
      faction: "orks",
      disposition: -1,
      wounds: 16,
      chars: [46, 32, 44, 45, 38, 28, 38, 35, 25],
      items: [
        npcWeapon("shoota", "Шута с глушителем", "basic", "solidProjectile", 60, rof(true, 3, 6), "1d10+4", "impact", 0, 30, "full", qMap(["unreliable", null])),
        npcWeapon("throat-slitta", "Большой тесак коммандо", "melee", "lowTech", 0, null, "1d10+3", "rending", 2, 0, "-"),
        npcArmour("Маскировочная броня", 3, "primitive"),
        npcSkill("stealth", "Скрытность", "ag", 3),
        npcSkill("awareness", "Бдительность", "per", 2),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t")
      ],
      notes: "<p>Хитрый орочий диверсант, обожающий подкрадываться к часовым сзади с ножом и связкой гранат.</p>"
    },
    {
      slug: "stormboy",
      name: "Орк-штурмовик (Стормбой)",
      classification: "troop",
      faction: "orks",
      disposition: -1,
      wounds: 14,
      chars: [44, 26, 42, 44, 34, 24, 30, 32, 22],
      items: [
        npcWeapon("slugga", "Пуляла", "pistol", "solidProjectile", 20, rof(true, 3, 0), "1d10+4", "impact", 0, 18, "full", qMap(["unreliable", null])),
        npcWeapon("choppa", "Рубило", "melee", "lowTech", 0, null, "1d10+2", "rending", 2, 0, "-"),
        npcArmour("Бронежилет и ракетный ранец", 3, "primitive"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t"),
        npcTrait("flyer", "Летун (12 — ракетный ранец)", 12)
      ],
      notes: "<p>Молодой орк с прикрученным к спине ревущим ракетным ранцем.</p>"
    },
    {
      slug: "nob",
      name: "Орк-ноб",
      classification: "elite",
      faction: "orks",
      disposition: -1,
      wounds: 24,
      size: 5,
      chars: [50, 30, 52, 50, 32, 28, 32, 38, 30],
      items: [
        npcWeapon("big-shoota", "Большая пуляла", "heavy", "solidProjectile", 100, rof(false, 3, 10), "1d10+6", "impact", 2, 40, "2full", qMap(["unreliable", null])),
        npcWeapon("big-choppa", "Большое рубило / Силовая клешня", "melee", "chain", 0, null, "2d10+2", "rending", 4, 0, "-", qMap(["tearing", null])),
        npcArmour("Тяжёлая броня ноба («Иви армор»)", 6, "carapace"),
        npcSkill("intimidate", "Запугивание", "s", 2),
        npcSkill("command", "Командование", "fel", 1),
        npcTrait("size", "Размер (5)", 5),
        npcTrait("unnatural-s", "Сверхъестественная Сила (+2)", 2, "s"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t"),
        npcTrait("brutal-charge", "Жестокий натиск (3)", 3)
      ],
      notes: "<p>Огромный вожак орочьей ватаги, держащий парней в кулаке зуботычинами и рёвом.</p>"
    },
    {
      slug: "mekboy",
      name: "Орк-мек (Мекбой)",
      classification: "elite",
      faction: "orks",
      disposition: -1,
      wounds: 20,
      chars: [42, 35, 45, 46, 32, 38, 35, 35, 28],
      items: [
        npcWeapon("kustom-mega-blasta", "Кастомная мега-бласта", "basic", "plasma", 60, rof(true, 0, 0), "2d10+8", "energy", 8, 12, "2full", qMap(["overheats", null], ["unreliable", null])),
        npcWeapon("mek-wrench", "Гигантский гаечный ключ", "melee", "lowTech", 0, null, "1d10+4", "impact", 2, 0, "-"),
        npcArmour("Сварочная броня и защитное поле", 4, "flak"),
        npcSkill("techUse", "Технология", "int", 3),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t")
      ],
      notes: "<p>Безумный орочий инженер, собирающий смертоносные пушки и громыхающие машины из металлолома.</p>"
    },
    {
      slug: "weirdboy",
      name: "Орк-чудила (Вирдбой)",
      classification: "elite",
      faction: "orks",
      disposition: -1,
      wounds: 18,
      psyRating: 4,
      psyClass: "unbound",
      chars: [38, 25, 42, 45, 30, 25, 35, 46, 20],
      items: [
        npcWeapon("copper-staff", "Медный посох заземления", "melee", "force", 0, null, "1d10+2", "impact", 2, 0, "-", qMap(["force", null])),
        npcTrait("psyker", "Псайкер"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+2)", 2, "t")
      ],
      notes: "<p>Живой громоотвод психической энергии Waaagh!, извергающий зелёные молнии и пламя.</p>"
    },
    {
      slug: "warboss",
      name: "Орочий Варбосс",
      classification: "master",
      faction: "orks",
      disposition: -1,
      wounds: 42,
      size: 6,
      fearRating: 2,
      chars: [60, 35, 60, 58, 35, 30, 38, 48, 38],
      items: [
        npcWeapon("twin-dakka-gun", "Спаренная дакка-пушка", "heavy", "solidProjectile", 80, rof(false, 4, 10), "2d10+6", "impact", 4, 100, "2full", qMap(["twinLinked", null])),
        npcWeapon("power-klaw", "Силовая клешня Варбосса", "melee", "power", 0, null, "2d10+8", "energy", 10, 0, "-", qMap(["powerField", null], ["tearing", null], ["unwieldy", null])),
        npcArmour("Мегаброня Варбосса", 8, "power"),
        npcSkill("intimidate", "Запугивание", "s", 4),
        npcSkill("command", "Командование", "fel", 3),
        npcTrait("size", "Размер (6)", 6),
        npcTrait("unnatural-s", "Сверхъестественная Сила (+3)", 3, "s"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+3)", 3, "t"),
        npcTrait("auto-stabilized", "Автостабилизация"),
        npcTrait("fear", "Страх (2)", 2),
        npcTrait("touched-by-fates", "Печать Судьбы (3)", 3)
      ],
      notes: "<p>Исполинский вождь зеленокожего вторжения, способный разорвать танк «Химера» голой клешнёй.</p>"
    },
    {
      slug: "squiggoth",
      name: "Боевой зверь Сквиггот",
      classification: "master",
      faction: "orks",
      disposition: -1,
      wounds: 75,
      size: 8,
      fearRating: 2,
      chars: [45, 0, 65, 65, 22, 12, 30, 35, 10],
      items: [
        npcWeapon("tusks-and-trample", "Исполинские бивни и затаптывание", "melee", "lowTech", 0, null, "3d10+6", "impact", 8, 0, "-", qMap(["concussive", 4], ["tearing", null])),
        npcTrait("size", "Размер (8)", 8),
        npcTrait("unnatural-s", "Сверхъестественная Сила (+4)", 4, "s"),
        npcTrait("unnatural-t", "Сверхъестественная Выносливость (+4)", 4, "t"),
        npcTrait("natural-armour", "Природная броня (6)", 6),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("stampede", "Паникёр"),
        npcTrait("fear", "Страх (2)", 2)
      ],
      notes: "<p>Живой осадный зверь орков с боевой башней на бронированной спине.</p>"
    },

    // --- Imperial Allies, Comrades & Servitors ---
    {
      slug: "imperial-guardsman",
      name: "Рядовой Имперской Гвардии (Товарищ)",
      classification: "troop",
      faction: "imperium",
      disposition: 1,
      wounds: 10,
      chars: [32, 35, 32, 32, 32, 28, 32, 30, 30],
      items: [
        npcWeapon("lasgun", "Лазган М36", "basic", "las", 100, rof(true, 3, 0), "1d10+3", "energy", 0, 60, "full", qMap(["reliable", null])),
        npcWeapon("knife", "Штык-нож", "melee", "lowTech", 0, null, "1d10", "rending", 0, 0, "-"),
        npcArmour("Гвардейский флак-доспех", 4, "flak"),
        npcSkill("athletics", "Атлетика", "s", 1),
        npcSkill("awareness", "Бдительность", "per", 1),
        npcSkill("dodge", "Уклонение", "ag", 1)
      ],
      notes: "<p>Типичный боец или товарищ линейного полка Астра Милитарум.</p>"
    },
    {
      slug: "gun-servitor",
      name: "Боевой сервитор",
      classification: "troop",
      faction: "imperium",
      disposition: 1,
      wounds: 14,
      chars: [30, 40, 40, 40, 20, 15, 30, 30, 5],
      items: [
        npcWeapon("heavy-bolter", "Встроенный тяжёлый болтер", "heavy", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", qMap(["tearing", null])),
        npcWeapon("servo-fist", "Сервокулак", "melee", "lowTech", 0, null, "1d10+4", "impact", 2, 0, "-"),
        npcTrait("machine", "Машина (4)", 4),
        npcTrait("auto-stabilized", "Автостабилизация"),
        npcTrait("from-beyond", "Потустороннее (Лоботомия)")
      ],
      notes: "<p>Кибернетический сервитор огневой поддержки, повинующийся директивам Техножреца.</p>"
    },
    {
      slug: "monotask-servitor",
      name: "Монозадачный сервитор (Товарищ Техножреца)",
      classification: "minion",
      faction: "imperium",
      disposition: 1,
      wounds: 12,
      chars: [30, 25, 42, 40, 20, 15, 25, 30, 5],
      items: [
        npcWeapon("servo-claw", "Промышленный манипулятор", "melee", "lowTech", 0, null, "2d10", "impact", 4, 0, "-", qMap(["unwieldy", null])),
        npcSkill("techUse", "Технология", "int", 1),
        npcTrait("machine", "Машина (4)", 4),
        npcTrait("sturdy", "Коренастое")
      ],
      notes: "<p>Ремонтно-технический сервитор сопровождения Машиноведа.</p>"
    },
    {
      slug: "battlefield-commissar",
      name: "Старший полковой комиссар",
      classification: "elite",
      faction: "imperium",
      disposition: 1,
      wounds: 18,
      chars: [48, 45, 38, 40, 40, 38, 40, 50, 48],
      items: [
        npcWeapon("bolt-pistol", "Болт-пистолет", "pistol", "bolt", 30, rof(true, 2, 0), "1d10+5", "explosive", 4, 8, "full", qMap(["tearing", null])),
        npcWeapon("power-sword", "Силовой меч", "melee", "power", 0, null, "1d10+5", "energy", 5, 0, "-", qMap(["balanced", null], ["powerField", null])),
        npcArmour("Панцирный нагрудник и флак-шинель", 5, "carapace"),
        npcSkill("command", "Командование", "fel", 3),
        npcSkill("intimidate", "Запугивание", "s", 3),
        npcSkill("parry", "Парирование", "ws", 2),
        npcTrait("touched-by-fates", "Печать Судьбы (2)", 2)
      ],
      notes: "<p>Непреклонный ветеран Оффицио Префектус, карающий трусость и ведущий полк в атаку.</p>"
    },
    {
      slug: "astropath",
      name: "Полковой астропат",
      classification: "elite",
      faction: "imperium",
      disposition: 1,
      wounds: 12,
      psyRating: 4,
      psyClass: "bound",
      chars: [25, 20, 25, 30, 30, 40, 45, 50, 32],
      items: [
        npcWeapon("laspistol", "Лазпистолет", "pistol", "las", 30, rof(true, 2, 0), "1d10+2", "energy", 0, 30, "half", qMap(["reliable", null])),
        npcWeapon("force-staff", "Психосиловой посох", "melee", "force", 0, null, "1d10+1", "impact", 2, 0, "-", qMap(["balanced", null], ["force", null])),
        npcArmour("Бронированная мантия Астра Телепатика", 3, "flak"),
        npcSkill("psyniscience", "Психическое чутьё", "per", 3),
        npcTrait("psyker", "Псайкер"),
        npcTrait("soul-bonded", "Духовные путы"),
        npcTrait("unnatural-senses", "Сверхъестественные чувства (45)", 45)
      ],
      notes: "<p>Незрячий телепат, связанный Духовными путами с Императором и осуществляющий межзвёздную связь штаба.</p>"
    },
    {
      slug: "cyber-mastiff",
      name: "Кибермастиф",
      classification: "troop",
      faction: "imperium",
      disposition: 1,
      wounds: 14,
      chars: [45, 0, 44, 44, 40, 15, 45, 35, 10],
      items: [
        npcWeapon("steel-jaws", "Пласталевые челюсти", "melee", "chain", 0, null, "1d10+3", "rending", 3, 0, "-", qMap(["tearing", null])),
        npcSkill("awareness", "Бдительность", "per", 3),
        npcTrait("machine", "Машина (4)", 4),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("dark-sight", "Ночное зрение")
      ],
      notes: "<p>Бронированный сторожевой киберпёс военной полиции и Адептус Арбитес.</p>"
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
        disposition: n.disposition,
        sort,
        items: n.items,
        system: {
          characteristics: charBlock(n.chars),
          wounds: { value: n.wounds, max: n.wounds, critical: 0 },
          fatigue: { value: 0, bonus: 0 },
          size: n.size ?? 4,
          movement: { bonus: 0 },
          psy: {
            rating: n.psyRating ?? 0,
            class: n.psyClass ?? "bound",
            sustained: []
          },
          initiative: { characteristic: "ag", bonus: 0 },
          classification: n.classification,
          faction: n.faction,
          threatRating: n.classification === "master" ? 25 : n.classification === "elite" ? 15 : 5,
          fearRating: n.fearRating ?? 0,
          autoKillOnRighteousFury: n.classification === "troop" || n.classification === "minion",
          leaderUuid: null,
          horde: {
            enabled: false,
            magnitude: { value: 30, max: 30 }
          },
          mountRules: {
            riderUuid: null,
            saddleBonus: 0
          },
          specialRules: "",
          notes: n.notes,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  return docs;
}
