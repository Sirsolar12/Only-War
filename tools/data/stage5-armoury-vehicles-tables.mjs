import { makeActorDoc, makeItemDoc, makeJournalDoc, makeRollTableDoc } from "../pack-helpers.mjs";

const qMap = (...pairs) => {
  const out = {};
  for (const [k, v = null] of pairs) out[k] = { value: v === null ? null : Number(v) };
  return out;
};
const rof = (single = true, semi = 0, full = 0) => ({ single, semi, full });
const row = (min, max, name, description) => ({ range: [min, max], name, description: `<p>${description}</p>` });

function charBlock(vals) {
  const keys = ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"];
  const out = {};
  for (let i = 0; i < keys.length; i += 1) {
    out[keys[i]] = { base: vals[i] ?? 30, advance: 0, modifier: 0, damage: 0, unnatural: 0 };
  }
  return out;
}

function npcWeapon(slug, name, weaponClass, weaponGroup, range, rofObj, formula, type, pen, clip, reload, qualities = {}, book = "hammer", page = "130") {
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
      source: { book, page },
      description: `<p>${name}</p>`
    }
  };
}

function vehicleWeapon(slug, name, weaponGroup, range, rofObj, formula, type, pen, clip, reload, slot, arcs, qualities = {}, page = "124") {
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
      source: { book: "shield", page },
      description: `<p>Бортовое орудие «${name}».</p>`
    }
  };
}

function npcArmour(name, apAll, armourType = "flak", book = "shield", page = "116") {
  return {
    slug: "armour",
    name,
    type: "armour",
    img: "icons/svg/shield.svg",
    system: {
      armourType,
      locations: { head: apAll, rightArm: apAll, leftArm: apAll, body: apAll, rightLeg: apAll, leftLeg: apAll },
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
      source: { book, page },
      description: `<p>${name}</p>`
    }
  };
}

function npcSkill(key, name, characteristic, rank = 1, specialization = "", book = "hammer", page = "130") {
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
      source: { book, page },
      description: `<p>${name}</p>`
    }
  };
}

function npcTrait(slug, name, rating = null, targetCharacteristic = "", category = "creature", book = "hammer", page = "134") {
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
      source: { book, page },
      description: `<p>${name}</p>`
    }
  };
}

/* ========================================================================== */
/*  1. STAGE 5 ARMOURY (`armoury` pack)                                       */
/* ========================================================================== */

export function buildStage5ArmouryDocs(startSort = 30000) {
  const docs = [];
  let sort = startSort;

  // Ranged, Heavy & Ordnance Weapons (Hammer Tables 3-6..3-9, Shield Table 3-13)
  const rangedWeapons = [
    ["s5-jove-laspistol", "Лазерный пистолет «Джове»", "las", "pistol", 25, rof(true, 3, 0), "1d10+2", "energy", 0, 25, "half", qMap(["accurate", null], ["reliable", null]), false, 1.2, "scarce", 8, "hammer", "108", "Высокоточный офицерский и разведывательный лазпистолет мира-кузницы."],
    ["s5-locke-lascarbine", "Лазкарабин модели «Локка»", "las", "basic", 60, rof(true, 2, 4), "1d10+3", "energy", 0, 40, "half", qMap(["reliable", null]), true, 3, "scarce", 10, "hammer", "108", "Штурмовой лазкарабин с режимом автоматического огня для боя в траншеях и бункерах."],
    ["s5-bolt-action-rifle", "Винтовка с продольно-скользящим затвором", "solidProjectile", "basic", 120, rof(true, 0, 0), "1d10+4", "impact", 1, 5, "full", qMap(["accurate", null], ["reliable", null]), true, 4, "plentiful", 4, "hammer", "108", "Простая и безотказная магазинная винтовка фронтирных и аграрных миров."],
    ["s5-double-barrel-shotgun", "Двуствольный охотничий дробовик", "solidProjectile", "basic", 25, rof(true, 2, 0), "1d10+4", "impact", 0, 2, "2full", qMap(["scatter", null], ["twinLinked", null]), true, 4.5, "plentiful", 5, "hammer", "108", "Классическая двустволка: дуплет обоими стволами даёт «Спаренное»."],
    ["s5-suppression-shield-shotgun", "Подавляющий щит со встроенным дробовиком", "solidProjectile", "basic", 15, rof(true, 0, 0), "1d10+4", "impact", 0, 4, "2full", qMap(["defensive", null], ["scatter", null]), false, 9, "rare", 14, "hammer", "109", "Штурмовой щит (+2 ОБ руке и корпусу) с интегрированным короткоствольным дробовиком."],
    ["s5-revolving-grenade-launcher", "Барабанный ручной гранатомёт «Восс»", "launcher", "basic", 60, rof(true, 2, 0), "2d10", "explosive", 0, 6, "2full", qMap(["blast", 3]), true, 13, "rare", 14, "hammer", "109", "Шестизарядный револьверный гранатомёт, позволяющий класть гранаты серией."],
    ["s5-portable-mortar", "Миномёт (переносной пехотный)", "launcher", "heavy", 200, rof(true, 0, 0), "2d10+2", "explosive", 3, 1, "full", qMap(["blast", 4], ["indirect", 3], ["inaccurate", null]), true, 18, "scarce", 12, "hammer", "109", "Лёгкий ротный миномёт для навесного поражения целей за укрытиями и в окопах."],
    ["s5-quad-launcher-thudd-gun", "Счетверённый миномёт («Тадд-ган»)", "artillery", "ordnance", 300, rof(false, 4, 0), "2d10+4", "explosive", 3, 4, "2full", qMap(["blast", 4], ["indirect", 4], ["concussive", 2]), true, 450, "veryRare", 28, "hammer", "110", "Полевое артиллерийское орудие Крига, накрывающее позиции серией из четырёх мин подряд."],
    ["s5-heavy-mortar", "Тяжёлый осадный миномёт", "artillery", "ordnance", 350, rof(true, 0, 0), "3d10+6", "explosive", 5, 1, "2full", qMap(["blast", 6], ["indirect", 4]), true, 380, "rare", 22, "hammer", "110", "Стационарная мортира осадных полков для разрушения блиндажей."],
    ["s5-earthshaker-carriage", "Осадное орудие «Сотрясатель» (лафетное)", "artillery", "ordnance", 3500, rof(true, 0, 0), "4d10+10", "explosive", 8, 1, "3full", qMap(["blast", 10], ["concussive", 5], ["indirect", 5], ["proven", 3]), true, 2500, "veryRare", 35, "hammer", "110", "Легендарная 132-мм гаубица Имперской Гвардии, чей рёв сотрясает саму твердь."],
    ["s5-lathe-lasrifle", "Лазерная винтовка Станков", "las", "basic", 110, rof(true, 2, 0), "1d10+5", "energy", 2, 30, "full", qMap(["integrated", null], ["reliable", null]), true, 6, "veryRare", 22, "shield", "108", "Тяжёлая интегрированная лазерная винтовка венаториев Миров-Станков, питаемая от конденсаторной катушки."],
    ["s5-lathe-lascarbine", "Лазерный карабин Станков", "las", "basic", 65, rof(true, 3, 0), "1d10+4", "energy", 2, 30, "half", qMap(["integrated", null], ["reliable", null]), false, 4, "veryRare", 20, "shield", "108", "Укороченная интегрированная модель Станков для штурмовых когорт Багряной гвардии."],
    ["s5-lathe-laspistol", "Лазпистолет Станков", "las", "pistol", 30, rof(true, 2, 0), "1d10+4", "energy", 2, 20, "half", qMap(["integrated", null], ["reliable", null]), false, 2.5, "rare", 16, "shield", "108", "Табельный интегрированный лазпистолет техножрецов и скитариев."],
    ["s5-exterminator-cartridge", "Экстерминатор (Наствольный одноразовый огнемёт)", "flame", "pistol", 15, rof(true, 0, 0), "1d10+4", "energy", 2, 1, "-", qMap(["flame", null], ["spray", null]), false, 1, "common", 4, "shield", "108", "Одноразовый освящённый патрон-огнемёт Министорума, крепящийся под ствол любого основного или цепного оружия."],
    ["s5-pyrophoric-vambrace", "Пирофорный наруч", "flame", "pistol", 15, rof(true, 0, 0), "1d10+5", "energy", 3, 4, "2full", qMap(["flame", null], ["spray", null]), false, 4, "veryRare", 20, "shield", "109", "Наручный огнемёт Пламенных проповедников Министорума, оставляющий ладонь свободной для цепного меча."],
    ["s5-mars-plasma-gun", "Интегрированный плазмаган Марса", "plasma", "basic", 90, rof(true, 2, 0), "1d10+8", "energy", 8, 20, "3full", qMap(["integrated", null], ["maximal", null]), true, 10, "extremelyRare", 30, "shield", "109", "Благословенное плазменное ружьё Механикус, защищённое от перегрева контурами катушки."],
    ["s5-ratling-sawoff", "Двуствольный обрез ратлингов", "solidProjectile", "pistol", 15, rof(true, 2, 0), "1d10+4", "impact", 0, 2, "2full", qMap(["scatter", null], ["inaccurate", null]), false, 2, "common", 5, "shield", "109", "Спрятанный под плащом карманный аргумент ратлинга-следопыта для ближних разборок."]
  ];

  for (const [slug, name, weaponGroup, weaponClass, range, rofObj, formula, dmgType, pen, clip, reload, qualities, twoHanded, weight, availability, kitPointCost, book, page, desc] of rangedWeapons) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: "icons/svg/gun.svg",
        sort,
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
          lasMode: "standard",
          maximalActive: false,
          jammed: false,
          twoHanded,
          requiredTalent: "",
          upgrades: [],
          mount: { slot: "none", facingArcs: [], crewIndex: null },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // Grenades & Melee Weapons (Hammer Tables 3-9..3-10, Shield Table 3-14)
  const meleeAndGrenades = [
    ["s5-fire-bomb", "Зажигательная бомба (Коктейль прометия)", "explosive", "grenade", 0, "SB*3", "1d10+3", "energy", false, 0, qMap(["blast", 3], ["flame", null]), false, 0.5, "plentiful", 2, "hammer", "110", "Бутылка со вязким прометием, заливающая окоп бушующим пламенем."],
    ["s5-choke-grenade", "Удушающая газовая граната", "explosive", "grenade", 0, "SB*3", "1d10", "impact", false, 0, qMap(["blast", 5], ["toxic", 1]), false, 0.5, "scarce", 6, "hammer", "110", "Облако слезоточивого и удушающего газа выкуривает гарнизон из дотов (1к5 уровней усталости при провале Выносливости)."],
    ["s5-flare-grenade", "Осветительная / Сигнальная граната", "explosive", "grenade", 0, "SB*3", "1d5", "energy", false, 0, qMap(["blast", 2]), false, 0.4, "common", 2, "hammer", "110", "Окрашенный магниевый факел для подачи сигналов артиллерии и освещения поля боя в радиусе 50 м."],
    ["s5-acid-grenade", "Кислотная граната", "explosive", "grenade", 0, "SB*3", "1d10+2", "energy", false, 2, qMap(["blast", 3], ["corrosive", null]), false, 0.5, "rare", 12, "hammer", "110", "Разъедает броню укрытий, доспехи и панцири тиранидов."],
    ["s5-hunting-lance", "Охотничье копьё (Кавалерийская пика)", "lowTech", "melee", 0, "", "2d10+3", "explosive", true, 7, qMap(["concussive", 3], ["lance", null]), false, 4, "scarce", 8, "hammer", "111", "Одноразовая взрывная кавалерийская пика Всадников Аттилы и Крига (может оснащаться сменными боеголовками)."],
    ["s5-cavalry-spear", "Кавалерийское копьё", "lowTech", "melee", 0, "", "1d10+2", "rending", true, 1, qMap(["lance", null], ["primitive", 8]), false, 3, "common", 3, "hammer", "111", "Длинное стальное копьё для конного натиска (получает бонус ББ при атаке с разбегу)."],
    ["s5-halberd", "Алебарда", "lowTech", "melee", 0, "", "1d10+3", "rending", true, 2, qMap(["unbalanced", null]), true, 5, "common", 4, "hammer", "111", "Тяжёлое древковое оружие феодальных полков для срывания всадников из седла."],
    ["s5-great-weapon", "Двуручное оружие", "lowTech", "melee", 0, "", "2d10", "rending", true, 2, qMap(["unbalanced", null]), true, 7, "scarce", 7, "hammer", "111", "Огромный двуручный клеймор или секира штурмовых Бойцов."],
    ["s5-power-maul", "Силовая булава", "power", "melee", 0, "", "1d10+5", "energy", true, 4, qMap(["powerField", null], ["shocking", null]), false, 3.5, "veryRare", 20, "hammer", "111", "Булава с регулируемым силовым полем (от несмертельного оглушения до дробления керамита)."],
    ["s5-knuckle-dusters", "Кастет / Боевые перчатки", "lowTech", "melee", 0, "", "1d5+1", "impact", true, 0, qMap(["primitive", 7]), false, 0.5, "plentiful", 1, "hammer", "111", "Стальные накладки на костяшки кулаков для окопных потасовок."],
    ["s5-omnissian-axe", "Силовой топор Омниссии", "power", "melee", 0, "", "2d10+6", "energy", true, 6, qMap(["powerField", null], ["unbalanced", null]), true, 8, "extremelyRare", 28, "shield", "109", "Священный двуручный силовой топор-жезл техножрецов Адептус Механикус (служит также комби-инструментом +10)."],
    ["s5-puritans-wrath-chainaxe", "Цепной топор «Гнев пуританина»", "chain", "melee", 0, "", "1d10+5", "rending", true, 3, qMap(["tearing", null], ["sanctified", null]), true, 9, "veryRare", 22, "shield", "110", "Ревущий двуручный цепной топор прелатов Министорума, исписанный молитвами ненависти."],
    ["s5-neural-whip-penitent", "Бич покаяния (Шоковый кнут Министорума)", "shock", "melee", 3, "", "1d10+3", "rending", true, 2, qMap(["flexible", null], ["shocking", null], ["sanctified", null]), false, 2.5, "veryRare", 20, "shield", "110", "Освящённый трёхметровый электробич проповедников и надзирателей кающихся грешников."],
    ["s5-crusher-fist", "Кулак-крушитель (Огринский кастет)", "power", "melee", 0, "", "1d10+6", "impact", true, 5, qMap(["concussive", 2], ["ogrynProof", null], ["powerField", null]), false, 14, "veryRare", 22, "shield", "110", "Массивная гидравлическая силовая перчатка Вышибал-огринов, превращающая удар кулака в танковый таран."]
  ];

  for (const [slug, name, weaponGroup, weaponClass, range, rangeFormula, formula, dmgType, addSB, pen, qualities, twoHanded, weight, availability, kitPointCost, book, page, desc] of meleeAndGrenades) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: weaponClass === "grenade" ? "icons/svg/explosion.svg" : "icons/svg/sword.svg",
        sort,
        system: {
          weaponClass,
          weaponGroup,
          range,
          rangeFormula,
          rof: rof(weaponClass === "grenade", 0, 0),
          damage: { formula, type: dmgType, addSB, maxSB: null },
          penetration: pen,
          clip: { value: 0, max: 0, loadedAmmoId: null },
          reload: "-",
          qualities,
          lasMode: "standard",
          maximalActive: false,
          jammed: false,
          twoHanded,
          requiredTalent: "",
          upgrades: [],
          mount: { slot: "none", facingArcs: [], crewIndex: null },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // Hunting Lance Tips, Ordnance Shells & Exotic Ammo (Hammer Tables 3-7, 3-12, 3-13; Shield Table 3-15)
  const stage5Ammo = [
    ["s5-lance-tip-frag", "Наконечник охотничьего копья: Фраг", "lanceTip", ["lowTech"], ["melee"], 0, "explosive", -4, 1, qMap(["blast", 3]), 0.5, "common", 3, "hammer", "112", "Противопехотный осколочный заряд для охотничьего копья (накрывает строй пехоты Взрывом 3)."],
    ["s5-lance-tip-krak", "Наконечник охотничьего копья: Крак", "lanceTip", ["lowTech"], ["melee"], 4, "explosive", 3, 1, qMap(["proven", 3]), 0.5, "scarce", 6, "hammer", "112", "Кумулятивная противотанковая боеголовка для охотничьего копья (+4 урона, +3 ББ)."],
    ["s5-lance-tip-melta", "Наконечник охотничьего копья: Мельта", "lanceTip", ["lowTech"], ["melee"], 6, "energy", 5, 1, qMap(["melta", null]), 0.6, "veryRare", 18, "hammer", "112", "Термический мельта-заряд на острие пики для прожигания бортов «Леман Руссов» и шагоходов."],
    ["s5-lance-tip-shock", "Наконечник охотничьего копья: Шоковый", "lanceTip", ["lowTech"], ["melee"], -2, "energy", 0, 1, qMap(["shocking", null], ["snare", 1]), 0.5, "rare", 10, "hammer", "112", "Электрошоковый наконечник для захвата офицеров врага живьём."],
    ["s5-mortar-shell-frag", "Миномётная мина: Фугасно-осколочная (Фраг)", "ordnanceShell", ["launcher", "artillery"], ["heavy", "ordnance"], 0, "explosive", 0, 1, qMap(["blast", 5]), 1.5, "common", 3, "hammer", "113", "Стандартная осколочно-фугасная мина для пехотных миномётов и «Тадд-ганов»."],
    ["s5-mortar-shell-krak", "Миномётная мина: Бронебойная (Крак)", "ordnanceShell", ["launcher", "artillery"], ["heavy", "ordnance"], 6, "explosive", 5, 1, {}, 1.5, "scarce", 6, "hammer", "113", "Кумулятивная мина для поражения крыши БМП и ДОТов сверху (без Взрыва, повышенный пробой)."],
    ["s5-mortar-shell-smoke", "Миномётная мина: Дымовая", "ordnanceShell", ["launcher", "artillery"], ["heavy", "ordnance"], -10, "impact", 0, 1, qMap(["smoke", 6]), 1.5, "common", 3, "hammer", "113", "Ставит плотную дымовую завесу радиусом 6 метров на 2к10 раундов."],
    ["s5-mortar-shell-illum", "Миномётная мина: Осветительная («Люстра»)", "ordnanceShell", ["launcher", "artillery"], ["heavy", "ordnance"], -10, "energy", 0, 1, {}, 1.5, "common", 3, "hammer", "113", "Парашютная осветительная ракета заливает светом квадрат 100×100 м, отменяя темноту и давая +10 по целям."],
    ["s5-mortar-shell-incendiary", "Миномётная мина: Зажигательная", "ordnanceShell", ["launcher", "artillery"], ["heavy", "ordnance"], 0, "energy", 1, 1, qMap(["blast", 4], ["flame", null]), 1.5, "rare", 10, "hammer", "113", "Термитно-прометиевая мина для выжигания траншей и растительности."],
    ["s5-earthshaker-shell-ap", "Снаряд «Сотрясателя»: Бетонобойный", "ordnanceShell", ["artillery"], ["ordnance", "mounted"], 6, "explosive", 6, 1, qMap(["blast", 4], ["felling", 4]), 18, "rare", 15, "hammer", "113", "Бронебойно-бетонобойный снаряд калибра 132 мм для вскрытия бункеров и сверхтяжёлых танков."],
    ["s5-hellfire-bolts", "Болты «Адское пламя»", "special", ["bolt"], ["pistol", "basic", "heavy"], 0, "explosive", 0, 1, qMap(["toxic", 3], ["vengeful", 9]), 0.7, "extremelyRare", 28, "shield", "111", "Мутагенная кислота вместо сердечника: Праведный гнев на 9–10 и «Токсичное (3)» против живых существ и тиранидов."],
    ["s5-sanctified-ammo", "Освящённые боеприпасы", "special", ["solidProjectile", "bolt", "flame"], ["pistol", "basic", "heavy"], 0, "", 0, 1, qMap(["sanctified", null]), 0.5, "rare", 14, "shield", "111", "Благословенные Министорумом пули, болты или прометий со святым серебром против демонов и нечисти."]
  ];

  for (const [slug, name, ammoType, weaponGroups, weaponClasses, damageDelta, damageType, penDelta, rangeMultiplier, addQualities, weight, availability, kitPointCost, book, page, desc] of stage5Ammo) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "ammunition",
        img: "icons/svg/chest.svg",
        sort,
        system: {
          ammoType,
          weaponGroups,
          weaponClasses,
          modifiers: { damageDelta, damageType, penDelta, rangeMultiplier, addQualities, removeQualities: [] },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // Weapon, Integrated Weapon & 14 Vehicle Modifications (Hammer Table 3-11; Shield Table 3-15 & pp. 138-140)
  const stage5Mods = [
    // Weapon & Integrated Weapon Upgrades
    ["s5-cleaver-bayonet", "Тяжёлый штык-тесак", "weapon", "barrel", ["basic"], { damageDelta: 1 }, 1, "common", 3, "hammer", "112", "Широкий пилообразный тесак под стволом (1к10+1 Р, ББ 1 в рукопашной и для рубки колючей проволоки)."],
    ["s5-gun-shield", "Оружейный бронещиток", "weapon", "other", ["basic", "heavy"], {}, 3, "scarce", 7, "hammer", "112", "Наствольный стальной щиток даёт стрелку +2 Очка Брони на руки и голову/корпус при стрельбе с упора."],
    ["s5-periscope-sight", "Окопный перископический прицел", "weapon", "sight", ["basic"], {}, 1, "scarce", 8, "hammer", "112", "Позволяет вести прицельный огонь из окопа или из-за угла (-10 к ДБ), оставаясь в полном укрытии."],
    ["s5-potentia-coil-link", "Шина конденсаторной катушки (Интеграция)", "weapon", "ammoFeed", ["pistol", "basic", "heavy"], { damageDelta: 1, penDelta: 1 }, 1.5, "veryRare", 18, "shield", "111", "Переводит энергетическое оружие на прямое питание от конденсаторной катушки Механикус (+1 урон, +1 ББ, не требует батарей)."],
    ["s5-blessed-censer-attachment", "Наствольная кадильница", "weapon", "underbarrel", ["basic", "heavy", "melee"], {}, 1, "rare", 10, "shield", "111", "Благовонный дым освящает удары и даёт союзникам в 3 м +5 против Страха."],

    // 14 Vehicle Upgrades (Shield Ch. III, pp. 138-140)
    ["s5-veh-dozer-blade", "Модификация машины: Бульдозерный отвал", "vehicle", "hull", [], { armourFront: 2 }, 250, "scarce", 8, "shield", "138", "Позволяет танку без снижения скорости проходить завалы и баррикады и даёт +2 к лобовой броне от наземных мин и тарана."],
    ["s5-veh-extra-armour", "Модификация машины: Дополнительная накладная броня", "vehicle", "hull", [], { armourFront: 2, armourSide: 2, armourRear: 1, manoeuvrability: -5 }, 400, "rare", 14, "shield", "138", "Керамитовые экраны увеличивают броню (Лоб +2, Борт +2, Корма +1) ценой -5 к Маневренности."],
    ["s5-veh-camo-netting", "Модификация машины: Камуфляжная сеть", "vehicle", "other", [], {}, 30, "common", 4, "shield", "138", "Неподвижная замаскированная машина накладывает на врагов штраф -30 к Бдительности и -20 к стрельбе с дальней дистанции."],
    ["s5-veh-searchlight", "Модификация машины: Поисковый прожектор", "vehicle", "other", [], {}, 15, "abundant", 2, "shield", "138", "Мощный дуговой прожектор высвечивает цели на дистанции до 150 метров в ночном бою."],
    ["s5-veh-smoke-launchers", "Модификация машины: Дымовые гранатомёты", "vehicle", "hull", [], {}, 20, "common", 5, "shield", "139", "Однократный залп окутывает машину плотным дымом (Дым 6), давая укрытие и -20 к попаданиям врага."],
    ["s5-veh-hunter-killer", "Модификация машины: Ракета «Охотник-убийца»", "vehicle", "other", [], {}, 45, "rare", 12, "shield", "139", "Одноразовая управляемая противотанковая ракета на башне (350 м, 3к10+10 В, ББ 8, Точное)."],
    ["s5-veh-pintle-weapon", "Модификация машины: Турельный стаббер / штурмовой болтер", "vehicle", "other", [], {}, 35, "scarce", 10, "shield", "139", "Зенитно-пехотная турель на люке командира с круговым сектором обстрела 360°."],
    ["s5-veh-track-guards", "Модификация машины: Бронещитки гусениц", "vehicle", "engine", [], {}, 120, "scarce", 8, "shield", "139", "Снижают на 3 результаты критического урона по Ходовой части и защищают траки от разрыва."],
    ["s5-veh-mine-plough", "Модификация машины: Минный трал", "vehicle", "hull", [], { tacticalSpeed: -3 }, 350, "rare", 12, "shield", "139", "Автоматически подрывает противотанковые и противопехотные мины перед машиной на половинной скорости без вреда для корпуса."],
    ["s5-veh-rough-terrain-mod", "Модификация машины: Вездеходная подвеска", "vehicle", "engine", [], { manoeuvrability: 10 }, 150, "scarce", 9, "shield", "139", "Усиленные торсионы и широкие траки дают +10 к Управлению на пересечённой местности и в грязи."],
    ["s5-veh-anti-grenade-mesh", "Модификация машины: Противогранатная сетка", "vehicle", "hull", [], {}, 25, "common", 5, "shield", "140", "Металлическая сетка над открытым боевым отделением не даёт забрасывать ручные гранаты внутрь рубки."],
    ["s5-veh-augur-array", "Модификация машины: Танковый авгур-сканер", "vehicle", "avionics", [], { hitBonus: 5 }, 40, "veryRare", 18, "shield", "140", "Бортовой радар засекает засады в 100 м и даёт +5 к стрельбе сквозь дым и туман."],
    ["s5-veh-blessed-hull", "Модификация машины: Освящённый корпус", "vehicle", "hull", [], {}, 50, "veryRare", 20, "shield", "140", "Печати чистоты и молитвы Экклезиархии защищают экипаж (+10 против Страха) и дают броню против варп-атак."],
    ["s5-veh-recovery-rig", "Модификация машины: Эвакуационная лебёдка и кран", "vehicle", "other", [], {}, 300, "scarce", 10, "shield", "140", "Мощная гидравлическая лебёдка для вытаскивания застрявших танков и замены башен/двигателей в поле."]
  ];

  for (const [slug, name, targetType, slot, allowedWeaponClasses, modPatch, weight, availability, kitPointCost, book, page, desc] of stage5Mods) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "modification",
        img: "icons/svg/wrench.svg",
        sort,
        system: {
          targetType,
          slot,
          allowedWeaponClasses,
          modifiers: {
            hitBonus: 0,
            singleShotBonus: 0,
            damageDelta: 0,
            penDelta: 0,
            rangeDelta: 0,
            clipMultiplier: 1,
            armourFront: 0,
            armourSide: 0,
            armourRear: 0,
            manoeuvrability: 0,
            tacticalSpeed: 0,
            ...modPatch
          },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // Armour & Force Fields (Hammer Table 3-14, Shield Table 3-16)
  const stage5Armours = [
    ["s5-ballistic-cloak", "Баллистический плащ-накидка", "flak", { head: 0, rightArm: 3, leftArm: 3, body: 3, rightLeg: 3, leftLeg: 3 }, true, 55, 5, "scarce", 8, "hammer", "114", "Тяжёлый баллистический плащ полков Вальгаллы и Востроянских Первенцев."],
    ["s5-cavalry-cuirass", "Кавалерийская кираса", "carapace", { head: 0, rightArm: 0, leftArm: 0, body: 5, rightLeg: 0, leftLeg: 0 }, false, 55, 6, "scarce", 10, "hammer", "114", "Стальная кираса поверх флак-шинели для всадников смерти и улан."],
    ["s5-mount-barding-flak", "Флак-попона для боевого скакуна", "flak", { head: 4, rightArm: 4, leftArm: 4, body: 4, rightLeg: 0, leftLeg: 0 }, true, null, 25, "scarce", 10, "hammer", "114", "Противоосколочная бронепопона для защиты боевого коня или зверя."],
    ["s5-mount-barding-carapace", "Панцирный доспех скакуна", "carapace", { head: 6, rightArm: 6, leftArm: 6, body: 6, rightLeg: 0, leftLeg: 0 }, false, 40, 45, "veryRare", 20, "hammer", "114", "Керамитовые латы для тяжёлых кавалерийских скакунов и киберзверей."],
    ["s5-crimson-guard-armour", "Багряный доспех", "carapace", { head: 6, rightArm: 6, leftArm: 6, body: 7, rightLeg: 6, leftLeg: 6 }, false, 45, 18, "extremelyRare", 28, "shield", "112", "Герметичный алый панцирь венаториев Станков с респиратором, воксом и разъёмами конденсаторной катушки."],
    ["s5-dragon-scale-power-armour", "Силовой доспех «Драконья чешуя»", "power", { head: 8, rightArm: 8, leftArm: 8, body: 8, rightLeg: 8, leftLeg: 8 }, false, 40, 50, "nearUnique", 38, "shield", "112", "Древний силовой доспех магосов-военачальников Механикус (+2 к Бонусу Силы, БМУ-синхронизация)."],
    ["s5-ministorum-robes", "Ряса Министорума", "mundane", { head: 0, rightArm: 2, leftArm: 2, body: 2, rightLeg: 2, leftLeg: 2 }, false, null, 3, "scarce", 6, "shield", "112", "Шитая броненитью ряса полкового проповедника (+5 к Обаянию и Командованию среди верующих)."],
    ["s5-sacred-vestments", "Священные одеяния Экклезиархии", "flak", { head: 0, rightArm: 3, leftArm: 3, body: 4, rightLeg: 3, leftLeg: 3 }, true, 55, 6, "rare", 12, "shield", "112", "Золототканые облачения Песнопевцев покаяний (+10 к Вдохновению и проверкам против Страха)."],
    ["s5-ogryn-flak-plate", "Навесная флак-броня огрина", "flak", { head: 3, rightArm: 4, leftArm: 4, body: 5, rightLeg: 4, leftLeg: 4 }, true, 45, 28, "scarce", 10, "shield", "112", "Склёпанные из траков «Химеры» и бронеплит латы для гигантов-огринов."]
  ];

  for (const [slug, name, armourType, locations, flakBlastBonus, maxAgility, weight, availability, kitPointCost, book, page, desc] of stage5Armours) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "armour",
        img: "icons/svg/shield.svg",
        sort,
        system: {
          armourType,
          locations,
          flakBlastBonus,
          maxAgility,
          powerArmour: { sbBonus: armourType === "power" ? 2 : 0, sizeBonus: armourType === "power" ? 1 : 0, powered: true, battery: { value: 24, max: 24 } },
          forceField: { enabled: false, rating: 0, overloadOverride: null, overloaded: false },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // Gear, Saddles, Tools & Relics (Hammer Tables 3-15..3-18, Shield Table 3-17)
  const stage5Gear = [
    ["s5-laud-hailer", "Громкоговоритель", "comms", 2, "scarce", 6, "hammer", "115", "Рупорный вокс-усилитель удваивает радиус слышимости голосовых приказов, проповедей и «Запугивания»."],
    ["s5-deadening-earmuffs", "Глушащие наушники артиллериста", "clothing", 0.5, "common", 3, "hammer", "115", "Защищают слух расчёта от контузии орудийных залпов (+30 против оглушения звуком, -10 к слуховой Бдительности)."],
    ["s5-hand-held-targeter", "Ручной целеуказатель", "tool", 1.5, "rare", 12, "hammer", "115", "Лазерный дальномер-целеуказатель уменьшает снос артиллерийских и миномётных залпов на 1к5 метров и даёт +10 наводчику."],
    ["s5-trip-wire", "Растяжка (комплект сапёра)", "tool", 0.5, "common", 2, "hammer", "115", "Тонкая проволока и чека для превращения любой ручной гранаты в противопехотную мину-ловушку."],
    ["s5-riding-saddle", "Кавалерийское седло и сбруя", "kit", 8, "common", 3, "hammer", "116", "Стандартное строевое седло с высокими луками (без седла верховая езда несёт штраф -20)."],
    ["s5-gunnery-saddle", "Стрелковое седло с турельным упором", "kit", 14, "scarce", 8, "hammer", "116", "Усиленное седло с вертлюгом, снижающее на 10 штраф стрельбы на скаку."],
    ["s5-mount-blinders", "Кавалерийские шоры", "kit", 1, "plentiful", 2, "hammer", "116", "Дают скакуну +10 к Силе Воли против Страха и вспышек выстрелов ценой -10 к боковой Бдительности зверя."],
    ["s5-ratling-cookware", "Кухонные принадлежности ратлинга", "kit", 4, "common", 4, "shield", "113", "Набор сковородок, специй и котелков (+10 к «Ремеслу (Повар)»; горячий обед поднимает дух отделения, давая +5 к СВ на день)."],
    ["s5-holy-scriptures", "Священные писания Министорума", "relic", 1, "common", 4, "shield", "113", "Молитвослов и жития Имперских Святых (+10 к «Обаянию», «Вдохновению» и знаниям Имперской веры)."],
    ["s5-scholarly-tomes", "Учёные труды и трактаты", "tool", 3, "scarce", 8, "shield", "113", "Собрание свитков и инфопластин (+10 к проверкам выбранного Учёного знания при сверке)."],
    ["s5-censer-thurible", "Священное кадило с фимиамом", "relic", 2, "scarce", 7, "shield", "113", "Аромат освящённого ладана даёт +10 к проповедям (в ближнем бою может использоваться как кистень с «Гибким»)."]
  ];

  for (const [slug, name, gearCategory, weight, availability, kitPointCost, book, page, desc] of stage5Gear) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "gear",
        img: "icons/svg/item-bag.svg",
        sort,
        system: {
          gearCategory,
          consumable: { enabled: false, uses: { value: 1, max: 1 }, autoDestroy: false },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // Cybernetics & Bionics (Hammer Table 3-19, Shield Table 6-24)
  const stage5Cybernetics = [
    ["s5-weapon-miu", "Оружейный БМУ (Блок мыслеуправления)", "implant", 1, "rare", 15, "shield", "114", "Нейроинтерфейс связывает плечевое/механодендритное оружие с разумом, позволяя стрелять из него Свободным действием раз в раунд."],
    ["s5-calculus-logi-upgrade", "Улучшение калькулуса логи", "head", 0.5, "veryRare", 22, "shield", "114", "Встроенный аналитический субкогитатор даёт +10 к «Логике», «Учёному знанию» и «Торговле»."],
    ["s5-bone-ead-implant", "Кортикальный имплантат «Башковитого»", "head", 0.5, "veryRare", 25, "shield", "114", "Биохимический стимулятор коры мозга огринов: увеличивает Интеллект на +10 и позволяет отдавать тактические приказы."],
    ["s5-potentia-coil", "Усиленная конденсаторная катушка", "internal", 6, "veryRare", 24, "shield", "114", "Мощный электромагнитный реактор Механикус для питания интегрированного оружия Станков и левитационных систем."],
    ["s5-data-spike", "Инфошип Механикус", "rightArm", 0.5, "rare", 14, "shield", "114", "Выдвижной когитаторный штырь (+10 к взлому систем и передаче бинарных команд технодухам; 1к5 Р в бою)."],
    ["s5-servo-skull-monotask", "Сервочереп-фамильяр (Разведывательный / Медицинский)", "implant", 2, "rare", 16, "hammer", "117", "Парящий череп ветерана с антигравом, ауспиком (+10 к Бдительности) или хирургическими пилами (+10 к Медике)."]
  ];

  for (const [slug, name, location, weight, availability, kitPointCost, book, page, desc] of stage5Cybernetics) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "cybernetic",
        img: "icons/svg/eye.svg",
        sort,
        system: {
          location,
          installed: true,
          locationToughnessBonus: 0,
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: false,
          isTrophy: false,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book, page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  return docs;
}

/* ========================================================================== */
/*  2. STAGE 5 MOUNTS, COMRADE SERVITORS & 23 SHIELD VEHICLES                 */
/* ========================================================================== */

export function buildStage5BestiaryAndVehicleDocs(startSort = 20000) {
  const docs = [];
  let sort = startSort;

  /* ------------------------------------------------------------------------ */
  /*  A. 10 Combat Mounts (`hammer` Ch. III, pp. 128–133)                     */
  /* ------------------------------------------------------------------------ */
  const mounts = [
    {
      slug: "mount-krieg-death-rider-steed",
      name: "Боевой скакун Всадников Смерти Крига",
      size: 5,
      wounds: 22,
      chars: [38, 0, 48, 48, 38, 15, 32, 42, 10],
      saddleBonus: 10,
      items: [
        npcWeapon("krieg-claws", "Окованные копыта-когти", "melee", "lowTech", 0, null, "1d10+4", "rending", 2, 0, "-", qMap(["tearing", null])),
        npcArmour("Подкожный панцирь и противогаз Крига", 4, "carapace", "hammer", "129"),
        npcSkill("athletics", "Атлетика", "s", 2),
        npcSkill("awareness", "Бдительность", "per", 1),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-unshakable", "Хладнокровный"),
        npcTrait("mount-trait-born-mount", "Рождённый под седлом")
      ],
      notes: "<p>Генетически модифицированный безволосый боевой конь Крига с системой впрыска стиммов, когтистыми лапами и полным иммунитетом к токсинам и страху.</p>"
    },
    {
      slug: "mount-attilan-warhorse",
      name: "Аттиланский степной боевой конь",
      size: 5,
      wounds: 18,
      chars: [35, 0, 45, 42, 42, 14, 35, 35, 12],
      saddleBonus: 10,
      items: [
        npcWeapon("hooves", "Стальные подковы", "melee", "lowTech", 0, null, "1d10+3", "impact", 0, 0, "-", qMap(["primitive", 7])),
        npcSkill("athletics", "Атлетика", "s", 2),
        npcSkill("survival", "Выживание", "per", 2),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-loyal", "Верный (Скакун)"),
        npcTrait("mount-trait-born-mount", "Рождённый под седлом")
      ],
      notes: "<p>Выносливый и стремительный конь всадников Аттилы, способный неделями нестись галопом по выжженной степи.</p>"
    },
    {
      slug: "mount-riding-grox",
      name: "Верховой боевой грокс",
      size: 6,
      wounds: 28,
      chars: [42, 0, 55, 52, 28, 10, 28, 30, 5],
      saddleBonus: 0,
      items: [
        npcWeapon("grox-jaws", "Челюсти и рога грокса", "melee", "lowTech", 0, null, "1d10+5", "rending", 2, 0, "-", qMap(["tearing", null])),
        npcArmour("Толстая чешуйчатая шкура", 4, "primitive", "hammer", "130"),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-berserk", "Берсерк (Скакун)"),
        npcTrait("mount-trait-ill-tempered", "Дурной нрав")
      ],
      notes: "<p>Свирепая лоботомированная рептилия аграрных и диких миров, сокрушающая пехоту чудовищной массой.</p>"
    },
    {
      slug: "mount-mukaali",
      name: "Пустынный скакун мукаали (Талларн)",
      size: 6,
      wounds: 24,
      chars: [32, 0, 48, 46, 36, 12, 35, 34, 10],
      saddleBonus: 10,
      items: [
        npcWeapon("stomp", "Тяжёлая поступь", "melee", "lowTech", 0, null, "1d10+3", "impact", 0, 0, "-"),
        npcArmour("Песчаная шкура", 2, "primitive", "hammer", "130"),
        npcSkill("survival", "Выживание", "per", 2),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-sure-footed", "Приспособленный (Пустыни)"),
        npcTrait("mount-trait-pack-beast", "Тягловый")
      ],
      notes: "<p>Длинношеий двупалый скакун Пустынных рейдеров Талларна, способный обходиться без воды неделями.</p>"
    },
    {
      slug: "mount-feral-razorback",
      name: "Гигантский секач дикого мира",
      size: 5,
      wounds: 22,
      chars: [44, 0, 50, 48, 32, 12, 34, 38, 6],
      saddleBonus: 0,
      items: [
        npcWeapon("tusks", "Бритвенные клыки", "melee", "lowTech", 0, null, "1d10+4", "rending", 3, 0, "-", qMap(["razorSharp", null])),
        npcArmour("Костяной гребень и щетина", 3, "primitive", "hammer", "131"),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-headstrong", "Своевольный"),
        npcTrait("mount-trait-irascible", "Злобный")
      ],
      notes: "<p>Неукротимый клыкастый зверь варварских кавалерийских полков, вспарывающий брюхо врагам на полном скаку.</p>"
    },
    {
      slug: "mount-saurian-raptor",
      name: "Ездовой хищный ящер («Холоднокровный»)",
      size: 5,
      wounds: 20,
      chars: [45, 0, 44, 40, 45, 14, 38, 32, 8],
      saddleBonus: 5,
      items: [
        npcWeapon("talons", "Серповидные когти и пасть", "melee", "lowTech", 0, null, "1d10+4", "rending", 3, 0, "-", qMap(["tearing", null])),
        npcArmour("Чешуя хищника", 3, "primitive", "hammer", "131"),
        npcSkill("stealth", "Скрытность", "ag", 1),
        npcSkill("athletics", "Атлетика", "s", 2),
        npcTrait("mount-trait-irascible", "Злобный"),
        npcTrait("mount-trait-sure-footed", "Приспособленный (Джунгли)")
      ],
      notes: "<p>Двуногий прыгучий динозавр миров смерти, бесшумно преследующий добычу в густых зарослях.</p>"
    },
    {
      slug: "mount-ice-wolf",
      name: "Гигантский полярный волк",
      size: 5,
      wounds: 19,
      chars: [44, 0, 44, 42, 44, 16, 42, 36, 12],
      saddleBonus: 5,
      items: [
        npcWeapon("fangs", "Волчьи челюсти", "melee", "lowTech", 0, null, "1d10+3", "rending", 2, 0, "-", qMap(["snare", 1], ["tearing", null])),
        npcArmour("Густой ледяной мех", 2, "primitive", "hammer", "132"),
        npcSkill("awareness", "Бдительность", "per", 2),
        npcSkill("survival", "Выживание", "per", 2),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-loyal", "Верный (Скакун)"),
        npcTrait("mount-trait-sure-footed", "Приспособленный (Льды и снега)")
      ],
      notes: "<p>Верный снежный хищник северных разведчиков, чующий засаду за версту во время бурана.</p>"
    },
    {
      slug: "mount-swamp-strider",
      name: "Болотный водомер-амфибия",
      size: 5,
      wounds: 17,
      chars: [30, 0, 40, 40, 42, 10, 35, 28, 8],
      saddleBonus: 5,
      items: [
        npcWeapon("tongue-lash", "Хлесткий удар лап", "melee", "lowTech", 0, null, "1d10+2", "impact", 0, 0, "-"),
        npcSkill("athletics", "Атлетика", "s", 2),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-amphibious", "Плавающий (Скакун)"),
        npcTrait("mount-trait-skittish", "Нервный")
      ],
      notes: "<p>Перепончатоногий зверь трясинных миров, переплывающий глубокие реки с полным вьюком.</p>"
    },
    {
      slug: "mount-cyber-steed",
      name: "Кибернетический скакун Механикус",
      size: 5,
      wounds: 25,
      chars: [38, 0, 50, 50, 40, 20, 38, 45, 5],
      saddleBonus: 15,
      items: [
        npcWeapon("piston-hooves", "Пневматические копыта", "melee", "power", 0, null, "1d10+5", "impact", 3, 0, "-", qMap(["concussive", 1])),
        npcArmour("Пласталевое шасси (Машина 4)", 5, "carapace", "hammer", "133"),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("machine", "Машина", 4),
        npcTrait("mount-trait-unshakable", "Хладнокровный"),
        npcTrait("mount-trait-born-mount", "Рождённый под седлом")
      ],
      notes: "<p>Неутомимый полумеханический скакун культа Машины, способный скакать без сна и пищи сутками напролёт.</p>"
    },
    {
      slug: "mount-custom-warbeast",
      name: "Полковой ездовой зверь (Настраиваемый профиль)",
      size: 5,
      wounds: 20,
      chars: [35, 0, 44, 44, 38, 12, 34, 34, 10],
      saddleBonus: 5,
      items: [
        npcWeapon("natural-attack", "Копыта / Рога / Челюсти", "melee", "lowTech", 0, null, "1d10+3", "impact", 1, 0, "-"),
        npcArmour("Естественная шкура", 2, "primitive", "hammer", "133"),
        npcSkill("athletics", "Атлетика", "s", 1),
        npcSkill("awareness", "Бдительность", "per", 1),
        npcTrait("quadruped", "Четвероногое"),
        npcTrait("mount-trait-born-mount", "Рождённый под седлом")
      ],
      notes: "<p>Базовый шаблон полкового скакуна из «Молота Императора» — добавьте 2 черты скакуна под родной мир вашего полка.</p>"
    }
  ];

  for (const m of mounts) {
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug: m.slug,
        name: m.name,
        type: "npc",
        img: "icons/svg/pawprint.svg",
        disposition: 1,
        sort,
        items: m.items,
        system: {
          characteristics: charBlock(m.chars),
          wounds: { value: m.wounds, max: m.wounds, critical: 0 },
          fatigue: { value: 0, bonus: 0 },
          size: m.size,
          movement: { bonus: 0 },
          psy: { rating: 0, class: "bound", sustained: [] },
          initiative: { characteristic: "ag", bonus: 0 },
          classification: "mount",
          faction: "imperium",
          threatRating: 8,
          fearRating: 0,
          autoKillOnRighteousFury: false,
          leaderUuid: null,
          horde: { enabled: false, magnitude: { value: 30, max: 30 } },
          mountRules: { riderUuid: null, saddleBonus: m.saddleBonus },
          specialRules: "Боевой скакун («Молот Императора», Глава III).",
          notes: m.notes,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  B. 8 Comrade Servitor Profiles (`shield` Ch. III, pp. 115–121)          */
  /* ------------------------------------------------------------------------ */
  const servitors = [
    {
      slug: "servitor-clipeus",
      name: "Боевой сервитор модели «Клипей»",
      classification: "troop",
      wounds: 16,
      chars: [45, 20, 42, 44, 30, 15, 30, 40, 5],
      items: [
        npcWeapon("electro-gladius", "Силовой электрогладий", "melee", "power", 0, null, "1d10+5", "energy", 5, 0, "-", qMap(["powerField", null], ["shocking", null]), "shield", "116"),
        npcArmour("Тяжёлый панцирь и щит «Клипей» (Машина 4)", 7, "carapace", "shield", "116"),
        npcTrait("machine", "Машина", 4, "", "creature", "shield", "116")
      ],
      notes: "<p>Сервитор-телохранитель Адептус Механикус с башенным щитом и силовым клинком (базовая директива «Схема атаки Гладиус Ультра»).</p>"
    },
    {
      slug: "servitor-pugnis",
      name: "Боевой сервитор модели «Пугнис»",
      classification: "troop",
      wounds: 18,
      chars: [42, 15, 50, 46, 28, 12, 28, 40, 5],
      items: [
        npcWeapon("twin-servo-fists", "Парные пневматические сервокулаки", "melee", "power", 0, null, "2d10+2", "impact", 6, 0, "-", qMap(["concussive", 2]), "shield", "117"),
        npcArmour("Бронекорпус «Пугнис» (Машина 4)", 6, "carapace", "shield", "117"),
        npcTrait("machine", "Машина", 4, "", "creature", "shield", "117")
      ],
      notes: "<p>Штурмовой сервитор рукопашного сокрушения (базовая директива «Схема атаки Пугнис Фуриозо»).</p>"
    },
    {
      slug: "servitor-lathe-multitask",
      name: "Многозадачный сервитор модели Станков",
      classification: "troop",
      wounds: 14,
      chars: [30, 30, 40, 40, 30, 22, 35, 40, 5],
      items: [
        npcWeapon("servo-claw", "Инженерная клешня и резак", "melee", "power", 0, null, "1d10+4", "energy", 4, 0, "-", {}, "shield", "117"),
        npcArmour("Шасси Станков (Машина 3)", 5, "carapace", "shield", "117"),
        npcSkill("techUse", "Технология", "int", 2, "", "shield", "117"),
        npcTrait("machine", "Машина", 3, "", "creature", "shield", "117")
      ],
      notes: "<p>Универсальный техносервитор Миров-Станков с набором диагностических щупов и полевых резаков (+10 к ремонту).</p>"
    },
    {
      slug: "servitor-calixian-labour",
      name: "Рабочий сервитор каликсидской модели",
      classification: "troop",
      wounds: 16,
      chars: [32, 15, 52, 45, 22, 10, 25, 40, 5],
      items: [
        npcWeapon("industrial-clamp", "Грузовой сервозахват", "melee", "lowTech", 0, null, "2d10", "impact", 4, 0, "-", qMap(["unwieldy", null]), "shield", "118"),
        npcArmour("Промышленная обшивка (Машина 3)", 4, "flak", "shield", "118"),
        npcTrait("machine", "Машина", 3, "", "creature", "shield", "118")
      ],
      notes: "<p>Могучий погрузочно-инженерный монозадачный сервитор для подноса боеприпасов и расчистки завалов.</p>"
    },
    {
      slug: "servitor-incendio",
      name: "Стрелковый сервитор «Инсендио»",
      classification: "troop",
      wounds: 15,
      chars: [25, 38, 40, 44, 26, 14, 32, 40, 5],
      items: [
        npcWeapon("integrated-flamer", "Встроенный тяжёлый огнемёт", "heavy", "flame", 25, rof(true, 0, 0), "1d10+5", "energy", 4, 12, "2full", qMap(["flame", null], ["spray", null]), "shield", "118"),
        npcArmour("Термостойкий панцирь (Машина 4)", 6, "carapace", "shield", "118"),
        npcTrait("machine", "Машина", 4, "", "creature", "shield", "118")
      ],
      notes: "<p>Огнемётный сервитор зачистки траншей (базовая директива «Инициация огненной зачистки»).</p>"
    },
    {
      slug: "servitor-jovian-gun",
      name: "Стрелковый сервитор юпитерской модели",
      classification: "troop",
      wounds: 15,
      chars: [20, 40, 44, 42, 25, 15, 35, 40, 5],
      items: [
        npcWeapon("integrated-heavy-bolter", "Встроенный тяжёлый болтер", "heavy", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", qMap(["tearing", null]), "shield", "119"),
        npcArmour("Бронепластины Юпитера (Машина 4)", 5, "carapace", "shield", "119"),
        npcTrait("machine", "Машина", 4, "", "creature", "shield", "119"),
        npcTrait("auto-stabilised", "Автостабилизация", null, "", "creature", "shield", "119")
      ],
      notes: "<p>Классический артиллерийский сервитор с интегрированным тяжёлым болтером, мультимельтой или плазменной пушкой (директива «Плотный наступательный огонь»).</p>"
    },
    {
      slug: "servitor-lathe-mining",
      name: "Шахтёрский сервитор модели Станков",
      classification: "troop",
      wounds: 18,
      chars: [40, 15, 50, 48, 22, 12, 28, 40, 5],
      items: [
        npcWeapon("rock-drill", "Адамантиевый скальный бур", "melee", "chain", 0, null, "2d10+4", "rending", 8, 0, "-", qMap(["tearing", null], ["unwieldy", null]), "shield", "119"),
        npcArmour("Противообвальный корпус (Машина 5)", 6, "carapace", "shield", "119"),
        npcTrait("machine", "Машина", 5, "", "creature", "shield", "119")
      ],
      notes: "<p>Осадно-проходческий сервитор для вскрытия бункеров и танковой брони (базовая директива «Процедура устранения преград»).</p>"
    },
    {
      slug: "servitor-praetorian-chassis",
      name: "Тяжёлый боевой сервитор корпуса «Преторианец»",
      classification: "elite",
      size: 5,
      wounds: 26,
      chars: [48, 50, 56, 55, 28, 18, 38, 45, 5],
      items: [
        npcWeapon("praetorian-plasma", "Тяжёлая плазменная пушка / Мультимельта", "heavy", "plasma", 120, rof(true, 0, 0), "2d10+10", "energy", 8, 16, "3full", qMap(["blast", 1], ["maximal", null]), "shield", "120"),
        npcWeapon("praetorian-claw", "Силовая клешня «Преторианца»", "melee", "power", 0, null, "2d10+6", "energy", 7, 0, "-", qMap(["powerField", null]), "shield", "120"),
        npcArmour("Гусеничное бронешасси «Преторианец» (Машина 6)", 8, "carapace", "shield", "120"),
        npcTrait("machine", "Машина", 6, "", "creature", "shield", "120"),
        npcTrait("auto-stabilised", "Автостабилизация", null, "", "creature", "shield", "120")
      ],
      notes: "<p>Элитный полугусеничный катафракт-сервитор охраны архимагосов (доктрина «Сервиторы сопровождения» за 4 очка + продвижение «Улучшенные сервиторы»).</p>"
    }
  ];

  for (const sv of servitors) {
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug: sv.slug,
        name: sv.name,
        type: "npc",
        img: "icons/svg/gears.svg",
        disposition: 1,
        sort,
        items: sv.items,
        system: {
          characteristics: charBlock(sv.chars),
          wounds: { value: sv.wounds, max: sv.wounds, critical: 0 },
          fatigue: { value: 0, bonus: 0 },
          size: sv.size ?? 4,
          movement: { bonus: 0 },
          psy: { rating: 0, class: "bound", sustained: [] },
          initiative: { characteristic: "ag", bonus: 0 },
          classification: sv.classification,
          faction: "imperium",
          threatRating: sv.classification === "elite" ? 16 : 8,
          fearRating: 0,
          autoKillOnRighteousFury: false,
          leaderUuid: null,
          horde: { enabled: false, magnitude: { value: 30, max: 30 } },
          mountRules: { riderUuid: null, saddleBonus: 0 },
          specialRules: "Товарищ-сервитор Адептус Механикус («Щит Человечества», Глава III).",
          notes: sv.notes,
          gmNotes: ""
        }
      })
    );
    sort += 100;
  }

  /* ------------------------------------------------------------------------ */
  /*  C. 23 Imperial Guard Vehicles (`shield` Ch. III, pp. 122–137)           */
  /* ------------------------------------------------------------------------ */
  const stdCrew = [
    { id: "driver", role: "driver", label: "Механик-водитель", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
    { id: "gunner", role: "gunner", label: "Наводчик", actorUuid: null, skillKey: "operate", fallbackTarget: 40 },
    { id: "commander", role: "commander", label: "Командир машины", actorUuid: null, skillKey: "command", fallbackTarget: 40 }
  ];

  const shieldVehicles = [
    // Support & Recovery Vehicles (5)
    ["atlas-recovery-tank", "БРЭМ «Атлас»", "ground", "tracked", 45, { front: 36, side: 28, rear: 20 }, -5, 12, 45, 6, 4, "4 ремонтника + буксир", false, "rare", "123",
      [vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "123"), npcTrait("vehicle-trait-support-vehicle", "Машина поддержки", null, "", "vehicle", "shield", "123")],
      "Тяжёлый бронированный ремонтно-эвакуационный тягач на шасси «Леман Русса», способный буксировать подбитые танки с поля боя."],
    ["trojan-support-vehicle", "Машина снабжения «Троянец»", "ground", "tracked", 35, { front: 30, side: 22, rear: 16 }, 0, 15, 70, 6, 6, "Кран + тонны боекомплекта", false, "scarce", "123",
      [vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "123"), npcTrait("vehicle-trait-support-vehicle", "Машина поддержки", null, "", "vehicle", "shield", "123")],
      "Инженерно-транспортный тягач снабжения артиллерийских батарей и танковых рот на базе «Химеры»."],
    ["salamander-command", "Командно-штабная машина «Саламандра»", "ground", "tracked", 35, { front: 30, side: 20, rear: 16 }, 5, 18, 75, 6, 4, "Офицер и штабные связисты", true, "rare", "124",
      [vehicleWeapon("heavy-flamer", "Тяжёлый огнемёт", "flame", 30, rof(true, 0, 0), "1d10+5", "energy", 4, 20, "2full", "turret", ["all"], qMap(["flame", null], ["spray", null])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("open-topped", "Открытый", null, "", "vehicle", "shield", "124"), npcTrait("vehicle-trait-vox-relay", "Развёрнутая система вокс-связи", null, "", "vehicle", "shield", "124")],
      "Быстроходная КШМ передовой разведки и управления полковым огнём с мощным авгуром и дальней вокс-станцией."],
    ["salamander-scout", "Разведывательная машина «Саламандра»", "ground", "tracked", 35, { front: 30, side: 20, rear: 16 }, 10, 20, 80, 6, 2, "Экипаж 4 разведчика", true, "scarce", "124",
      [vehicleWeapon("autocannon", "Автопушка", "solidProjectile", 300, rof(true, 3, 0), "3d10+8", "impact", 6, 40, "2full", "turret", ["all"], qMap(["reliable", null])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("open-topped", "Открытый", null, "", "vehicle", "shield", "124")],
      "Стремительная гусеничная машина дозора танковых клиньев с автопушкой в открытой рубке."],
    ["sentinel-powerlifter", "Грузовой шагоход «Страж-погрузчик»", "walker", "walker", 22, { front: 25, side: 25, rear: 15 }, 10, 10, 40, 6, 0, "Гидравлические клешни (до 2 тонн)", true, "common", "125",
      [npcWeapon("powerlifter-claws", "Гидравлические погрузочные клешни", "melee", "power", 0, null, "2d10+8", "impact", 6, 0, "-", qMap(["concussive", 2], ["unwieldy", null]), "shield", "125"), npcTrait("walker-vehicle", "Шагоход", null, "", "vehicle", "shield", "125"), npcTrait("open-topped", "Открытый", null, "", "vehicle", "shield", "125")],
      "Тыловой шагоход для погрузки снарядов и бомб, чьи промышленные клешни в бою сминают броню орков не хуже дредноута."],

    // Hellhound Variants (2)
    ["devil-dog", "Мельта-танк «Дьявольский пёс»", "ground", "tracked", 35, { front: 30, side: 22, rear: 16 }, 0, 18, 70, 6, 0, "Цистерны пирум-петрола", false, "veryRare", "126",
      [vehicleWeapon("melta-cannon", "Мельта-пушка", "melta", 70, rof(true, 0, 0), "2d10+16", "energy", 12, 20, "full", "turret", ["all"], qMap(["blast", 2], ["melta", null])), vehicleWeapon("hull-multi-melta", "Курсовая мультимельта", "melta", 60, rof(true, 0, 0), "2d10+16", "energy", 12, 10, "2full", "hull", ["front"], qMap(["blast", 1], ["melta", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "126")],
      "Противотанковая модификация «Цербера» с воющей мельта-пушкой, испаряющей тяжёлую технику и ДОТы."],
    ["banewolf", "Химический танк «Гибельный волк»", "ground", "tracked", 35, { front: 30, side: 22, rear: 16 }, 0, 18, 70, 6, 0, "Баки с едким токсином", false, "veryRare", "126",
      [vehicleWeapon("chem-cannon", "Хим-пушка", "exotic", 30, rof(true, 0, 0), "1d10+5", "energy", 6, 20, "full", "turret", ["all"], qMap(["spray", null], ["toxic", 5], ["corrosive", null])), vehicleWeapon("hull-heavy-flamer", "Курсовой тяжёлый огнемёт", "flame", 30, rof(true, 0, 0), "1d10+5", "energy", 4, 20, "2full", "hull", ["front"], qMap(["flame", null], ["spray", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "126")],
      "Внушающий ужас химический танк, растворяющий пехоту в самых тяжёлых панцирях облаком кислоты."],

    // Leman Russ Variants (5)
    ["leman-russ-punisher", "Танк «Леман Русс Каратель»", "ground", "tracked", 50, { front: 40, side: 32, rear: 20 }, -10, 12, 35, 6, 0, "Экипаж 4–6 танкистов", false, "veryRare", "127",
      [vehicleWeapon("punisher-gatling", "Роторная пушка «Каратель»", "solidProjectile", 120, rof(false, 0, 20), "1d10+8", "impact", 4, 200, "2full", "turret", ["all"], qMap(["tearing", null])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "127"), npcTrait("reinforced-armour", "Усиленная броня", null, "", "vehicle", "shield", "127")],
      "Противопехотный вариант «Леман Русса» с двадцатиствольной пушкой Гатлинга, выкашивающей целые орды ксеносов."],
    ["leman-russ-executioner", "Танк «Леман Русс Палач»", "ground", "tracked", 50, { front: 40, side: 32, rear: 20 }, -10, 12, 35, 6, 0, "Экипаж 4–6 танкистов", false, "extremelyRare", "128",
      [vehicleWeapon("plasma-destroyer", "Плазменный разрушитель", "plasma", 180, rof(true, 3, 0), "2d10+12", "energy", 10, 40, "3full", qMap(["blast", 3], ["maximal", null]), "128"), vehicleWeapon("hull-lascannon", "Курсовая лазпушка", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 20, "2full", "hull", ["front"], qMap(["proven", 3])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "128"), npcTrait("reinforced-armour", "Усиленная броня", null, "", "vehicle", "shield", "128")],
      "Древний и редчайший вариант «Леман Русса» с тяжёлым плазменным орудием времён Великого Крестового похода."],
    ["leman-russ-exterminator", "Танк «Леман Русс Истребитель»", "ground", "tracked", 50, { front: 40, side: 32, rear: 20 }, -10, 12, 35, 6, 0, "Экипаж 4–6 танкистов", false, "veryRare", "128",
      [vehicleWeapon("twin-autocannon", "Спаренная автопушка «Истребитель»", "solidProjectile", 300, rof(true, 3, 0), "3d10+8", "impact", 6, 80, "2full", "turret", ["all"], qMap(["reliable", null], ["twinLinked", null])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "128"), npcTrait("reinforced-armour", "Усиленная броня", null, "", "vehicle", "shield", "128")],
      "Универсальный скорострельный танк поддержки пехоты и борьбы с лёгкой бронетехникой."],
    ["leman-russ-eradicator", "Танк «Леман Русс Уничтожитель»", "ground", "tracked", 50, { front: 40, side: 32, rear: 20 }, -10, 12, 35, 6, 0, "Экипаж 4–6 танкистов", false, "rare", "129",
      [vehicleWeapon("eradicator-nova", "Нова-пушка «Уничтожитель»", "launcher", 180, rof(true, 0, 0), "3d10+8", "explosive", 6, 30, "full", "turret", ["all"], qMap(["blast", 5])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "129"), npcTrait("reinforced-armour", "Усиленная броня", null, "", "vehicle", "shield", "129")],
      "Танк городских боёв, чьи нестабильные субъядерные снаряды полностью игнорируют защиту любых укрытий и баррикад."],
    ["leman-russ-demolisher", "Осадный танк «Леман Русс Разрушитель»", "ground", "tracked", 55, { front: 42, side: 35, rear: 24 }, -10, 10, 30, 6, 0, "Экипаж 4–6 танкистов", false, "veryRare", "129",
      [vehicleWeapon("demolisher-cannon", "Осадное орудие «Разрушитель»", "launcher", 100, rof(true, 0, 0), "4d10+12", "explosive", 10, 20, "2full", "turret", ["all"], qMap(["blast", 6], ["concussive", 4])), vehicleWeapon("sponson-multi-meltas", "Бортовые спонсонные мультимельты", "melta", 60, rof(true, 0, 0), "2d10+16", "energy", 12, 10, "2full", "sponsonLeft", ["left", "right"], qMap(["blast", 1], ["melta", null])), npcTrait("tracked-vehicle", "Гусеничная техника", null, "", "vehicle", "shield", "129"), npcTrait("reinforced-armour", "Усиленная броня", null, "", "vehicle", "shield", "129")],
      "Тяжелобронированный штурмовой танк прорыва укрепрайонов с сокрушительной мортирой ближнего боя."],

    // Self-Propelled Artillery (4)
    ["griffon-heavy-mortar", "Самоходный миномёт «Грифон»", "artillery", "tracked", 35, { front: 30, side: 20, rear: 16 }, 0, 15, 65, 6, 0, "Расчёт 4 артиллериста", true, "rare", "130",
      [vehicleWeapon("griffon-mortar", "Тяжёлый миномёт «Грифон»", "artillery", 350, rof(true, 0, 0), "3d10+6", "explosive", 5, 30, "full", "hull", ["all"], qMap(["accurate", null], ["blast", 6], ["indirect", 4])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("open-topped", "Открытый", null, "", "vehicle", "shield", "130")],
      "Мобильная самоходная мортира непосредственной огневой поддержки пехотных рот."],
    ["medusa-siege-gun", "Осадная САУ «Медуза»", "artillery", "tracked", 35, { front: 30, side: 20, rear: 16 }, -5, 12, 55, 6, 0, "Расчёт 4–5 артиллеристов", true, "veryRare", "130",
      [vehicleWeapon("medusa-mortar", "Осадная мортира «Медуза»", "artillery", 750, rof(true, 0, 0), "4d10+14", "explosive", 10, 16, "2full", "hull", ["front"], qMap(["blast", 6], ["concussive", 4])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null])), npcTrait("open-topped", "Открытый", null, "", "vehicle", "shield", "130")],
      "Тяжёлая осадная САУ прямой и полупрямой наводки для пробивания крепостных стен."],
    ["colossus-bombard", "Осадная бомбарда «Колосс»", "artillery", "tracked", 35, { front: 30, side: 20, rear: 16 }, -10, 10, 45, 6, 0, "Расчёт 4 артиллериста", true, "extremelyRare", "131",
      [vehicleWeapon("colossus-siege-mortar", "Осадная бомбарда «Колосс»", "artillery", 2500, rof(true, 0, 0), "4d10+12", "explosive", 8, 12, "3full", "hull", ["front"], qMap(["blast", 10], ["concussive", 5], ["indirect", 5])), npcTrait("open-topped", "Открытый", null, "", "vehicle", "shield", "131")],
      "Сверхтяжёлая навесная бомбарда, чьи многотонные снаряды игнорируют любые укрепления и выжигают окопы."],
    ["deathstrike-missile-launcher", "Стратегический ракетный комплекс «Смертельный удар»", "artillery", "tracked", 35, { front: 30, side: 22, rear: 16 }, -10, 12, 50, 6, 0, "1 межконтинентальная ракета", false, "nearUnique", "131",
      [vehicleWeapon("deathstrike-missile", "Стратегическая ракета «Смертельный удар» (Плазменная / Вихревая)", "artillery", 25000, rof(true, 0, 0), "6d10+20", "explosive", 15, 1, "extended", "hull", ["all"], qMap(["blast", 30], ["concussive", 10], ["felling", 8])), vehicleWeapon("hull-heavy-bolter", "Курсовой тяжёлый болтер", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 60, "full", "hull", ["front"], qMap(["tearing", null]))],
      "Пусковая установка апокалиптической мощи, стирающая с лица планеты целые крепости и армии одним пуском."],

    // Super-Heavy Tanks (7 Baneblade Chassis Variants)
    ["banehammer", "Сверхтяжёлый танк «Гибельный молот»", "ground", "tracked", 95, { front: 44, side: 38, rear: 30 }, -20, 8, 25, 8, 25, "Десант до 25 гвардейцев", false, "nearUnique", "133",
      [vehicleWeapon("tremor-cannon", "Орудие «Сотрясение» (Тремор-пушка)", "artillery", 750, rof(true, 0, 0), "4d10+12", "explosive", 8, 20, "2full", "hull", ["front"], qMap(["blast", 10], ["concussive", 6])), vehicleWeapon("sponson-lascannons", "Спонсонные лазпушки и тяж. болтеры", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 20, "2full", "sponsonLeft", ["left", "right"], qMap(["proven", 3])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "133"), npcTrait("vehicle-trait-amphibious-assault", "Десантная", 10, "", "vehicle", "shield", "133")],
      "Сверхтяжёлый штурмовой транспорт с пушкой «Сотрясение», создающей сейсмические волны для замедления армий врага."],
    ["banesword", "Сверхтяжёлый истребитель «Гибельный меч»", "ground", "tracked", 100, { front: 45, side: 38, rear: 30 }, -20, 8, 25, 8, 0, "Экипаж 8–10 танкистов", false, "nearUnique", "134",
      [vehicleWeapon("quake-cannon", "Сейсмическое орудие «Землетрясение»", "artillery", 3500, rof(true, 0, 0), "5d10+16", "explosive", 12, 18, "2full", "hull", ["front"], qMap(["blast", 12], ["concussive", 6], ["felling", 4])), vehicleWeapon("sponson-lascannons", "Спонсонные лазпушки и тяж. болтеры", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 20, "2full", "sponsonLeft", ["left", "right"], qMap(["proven", 3])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "134")],
      "Дальнобойный сверхтяжёлый истребитель укреплений со снарядами из осколков погибших при Экстерминатусе планет."],
    ["doomhammer", "Сверхтяжёлый танк «Роковой молот»", "ground", "tracked", 95, { front: 44, side: 38, rear: 30 }, -20, 8, 25, 8, 25, "Десант до 25 пехотинцев", false, "nearUnique", "134",
      [vehicleWeapon("magma-cannon", "Магма-пушка", "melta", 180, rof(true, 0, 0), "4d10+20", "energy", 16, 20, "full", "hull", ["front"], qMap(["blast", 6], ["melta", null])), vehicleWeapon("sponson-heavy-flamers", "Спонсонные лазпушки и тяж. огнемёты", "flame", 30, rof(true, 0, 0), "1d10+5", "energy", 4, 20, "2full", "sponsonLeft", ["left", "right"], qMap(["flame", null], ["spray", null])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "134")],
      "Охотник на титанов с гигантской магма-пушкой и десантным отсеком для штурмовой роты."],
    ["hellhammer", "Сверхтяжёлый осадный танк «Карающий клинок» («Хеллхаммер»)", "ground", "tracked", 100, { front: 46, side: 40, rear: 32 }, -20, 8, 25, 8, 0, "Экипаж 10 танкистов", false, "nearUnique", "135",
      [vehicleWeapon("hellhammer-cannon", "Пушка «Адский молот»", "launcher", 250, rof(true, 0, 0), "5d10+18", "explosive", 12, 20, "2full", "turret", ["all"], qMap(["blast", 10], ["concussive", 6])), vehicleWeapon("demolisher-hull", "Курсовое орудие «Разрушитель»", "launcher", 100, rof(true, 0, 0), "4d10+12", "explosive", 10, 20, "2full", "hull", ["front"], qMap(["blast", 6])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "135"), npcTrait("reinforced-armour", "Усиленная броня", null, "", "vehicle", "shield", "135")],
      "Модификация «Гибельного клинка» для ближнего городского штурма, сносящая многоэтажные бастионы одним выстрелом."],
    ["shadowsword", "Истребитель титанов «Теневой меч»", "ground", "tracked", 100, { front: 45, side: 38, rear: 30 }, -20, 8, 25, 8, 0, "Конденсаторы Вулкан-мегалазера", false, "unique", "136",
      [vehicleWeapon("volcano-cannon", "Вулканическая пушка", "las", 1500, rof(true, 0, 0), "6d10+25", "energy", 20, 10, "2full", "hull", ["front"], qMap(["blast", 5], ["felling", 6], ["proven", 4])), vehicleWeapon("sponson-lascannons", "Спонсонные лазпушки и тяж. болтеры", "las", 300, rof(true, 0, 0), "5d10+10", "energy", 10, 20, "2full", "sponsonLeft", ["left", "right"], qMap(["proven", 3])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "136")],
      "Священный охотник на вражеские Титаны и Гаргантов, чей ослепительный лазерный луч прожигает пустотные щиты и реакторы."],
    ["stormlord", "Сверхтяжёлый штурмовой БТР «Грозовой владыка»", "ground", "tracked", 95, { front: 44, side: 38, rear: 30 }, -20, 8, 25, 8, 40, "Десант до 40 гвардейцев (20 стреляют с палубы)", true, "nearUnique", "136",
      [vehicleWeapon("vulcan-mega-bolter", "Мегаболтер «Вулкан»", "bolt", 250, rof(false, 0, 20), "2d10+10", "explosive", 6, 300, "2full", "hull", ["front"], qMap(["storm", null], ["tearing", null])), vehicleWeapon("heavy-stubbers", "Спаренные тяжёлые болтеры и стабберы", "bolt", 150, rof(false, 0, 6), "1d10+8", "explosive", 5, 120, "full", "sponsonLeft", ["left", "right"], qMap(["tearing", null], ["twinLinked", null])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "136"), npcTrait("open-topped", "Открытый (Боевая палуба)", null, "", "vehicle", "shield", "136")],
      "Передвижная крепость на 40 десантников со спаренным роторным мегаболтером «Вулкан», превращающим волны пехоты в кровавый туман."],
    ["stormsword", "Сверхтяжёлый осадный танк «Меч бури»", "ground", "tracked", 100, { front: 46, side: 40, rear: 32 }, -20, 8, 25, 8, 0, "Осадный боезапас", false, "nearUnique", "137",
      [vehicleWeapon("stormsword-siege-cannon", "Осадная пушка «Меч бури»", "artillery", 300, rof(true, 0, 0), "5d10+20", "explosive", 14, 15, "2full", "hull", ["front"], qMap(["blast", 12], ["concussive", 8], ["felling", 4])), vehicleWeapon("sponson-heavy-flamers", "Спонсонные тяжёлые огнемёты и болтеры", "flame", 30, rof(true, 0, 0), "1d10+5", "energy", 4, 20, "2full", "sponsonLeft", ["left", "right"], qMap(["flame", null], ["spray", null])), npcTrait("super-heavy", "Сверхтяжёлая техника", null, "", "vehicle", "shield", "137")],
      "Несокрушимый разрушитель городов-ульев, превращающий целые кварталы в дымящиеся руины одним ракетно-фугасным снарядом."]
  ];

  for (const [slug, name, category, locomotion, si, armour, manoeuvrability, tactical, cruising, size, passengers, capText, openTopped, availability, page, items, desc] of shieldVehicles) {
    docs.push(
      makeActorDoc({
        pack: "bestiary-vehicles",
        slug,
        name,
        type: "vehicle",
        img: "icons/svg/tank.svg",
        disposition: 1,
        sort,
        items,
        system: {
          category,
          locomotion,
          structuralIntegrity: { value: si, max: si, critical: 0 },
          armour,
          manoeuvrability,
          speed: { tactical, cruising, currentState: "stationary" },
          size,
          carryingCapacity: { passengers, text: capText },
          crew: stdCrew,
          initiative: { bonus: 3 },
          status: {
            onFire: false,
            outOfControl: false,
            immobilised: false,
            hullDown: false,
            openTopped,
            enclosed: !openTopped
          },
          flight: {
            altitude: "grounded",
            skimmerCapable: false,
            skimmerActive: false,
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
          availability,
          source: { book: "shield", page },
          specialRules: "Имперская бронетехника («Щит Человечества», Глава III).",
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
/*  3. STAGE 5 ROLLTABLES & RULES REFERENCE JOURNALS                          */
/* ========================================================================== */

export function buildStage5TableDocs(startSort = 6000) {
  const tables = [
    ["fw-weapon-merits", "Модели миров-кузниц: Достоинства оружия (Табл. 3-21)", "1d10",
      "Генератор особенностей оружия местных миров-кузниц («Молот Императора», Табл. 3-21).",
      [
        row(1, 1, "1: Выверенная балансировка", "Оружие ближнего боя получает «Сбалансированное» (или +5 к Парированию); стрелковое уменьшает штраф стрельбы одной рукой на 10."),
        row(2, 2, "2: Повышенная дальность", "Базовая дальность стрелкового оружия увеличивается на +10% (минимум +5 м)."),
        row(3, 3, "3: Усиленный ствол / клинок", "Оружие добавляет +1 к Бронебойности."),
        row(4, 4, "4: Увеличенный боезапас", "Ёмкость магазина или батареи увеличена на +20% (минимум +2 выстрела)."),
        row(5, 5, "5: Безотказная автоматика", "Оружие получает особенность «Надёжное» (или игнорирует первую Осечку за бой)."),
        row(6, 6, "6: Стремительная перезарядка", "Время перезарядки уменьшено на Частичное действие (минимум Свободное)."),
        row(7, 7, "7: Облегчённые сплавы", "Масса оружия снижена на 25%, а выхватывание даёт +5 к Инициативе."),
        row(8, 8, "8: Хищная убойность", "Оружие получает качество «Проверенное (2)» при подсчёте урона."),
        row(9, 9, "9: Эргономичная ложа", "Действие «Прицеливание» с этим оружием даёт дополнительно +5 к Дальнему или Ближнему бою."),
        row(10, 10, "10: Благословение Омниссии", "Бросьте дважды по этой таблице, объединяя оба достоинства модели мира-кузницы!")
      ]],
    ["fw-armour-merits", "Модели миров-кузниц: Достоинства брони (Табл. 3-22)", "1d10",
      "Генератор достоинств доспехов миров-кузниц («Молот Императора», Табл. 3-22).",
      [
        row(1, 2, "1–2: Подогнанные сочленения", "Максимальная Ловкость доспеха увеличена на +5."),
        row(3, 4, "3–4: Усиленный нагрудник", "Зона попадания «Корпус» получает +1 дополнительное Очко Брони."),
        row(5, 6, "5–6: Облегчённый композит", "Вес доспеха снижен на 30% (минимум на 1 кг)."),
        row(7, 8, "7–8: Гаситель ударной волны", "Уменьшает входящий урон от Взрывного и Огненного оружия на 1."),
        row(9, 9, "9: Внушительный силуэт", "Даёт владельцу +5 к проверкам «Командования» и «Запугивания»."),
        row(10, 10, "10: Образцовая ковка", "Все покрываемые зоны получают +1 ОБ против первого пробивающего попадания за сцену.")
      ]],
    ["fw-gear-flaws", "Модели миров-кузниц: Изъяны снаряжения (Табл. 3-23, 1к5)", "1d5",
      "Каноническая таблица 3-23 («Молот Императора», 1к5 строк 1–5): особенности и изъяны массового производства.",
      [
        row(1, 1, "1: Громоздкая конструкция", "Вес предмета увеличен на 50%; его труднее спрятать (-10 к Скрытности / Ловкости рук)."),
        row(2, 2, "2: Капризный дух машины", "Оружие теряет «Надёжное» (или клинит на 94–100); снаряжение требует на 1 ЧД дольше на настройку."),
        row(3, 3, "3: Нестандартный калибр / питание", "Требует особых запчастей и боеприпасов конкретной кузницы (-10 к Логистике пополнения)."),
        row(4, 4, "4: Шумная работа", "Громкий лязг, гул или выхлоп накладывают штраф -10 на тесты «Скрытности»."),
        row(5, 5, "5: Грубая отделка", "Неудобные грани: при длительном ношении или провале на 3+ ступени вызывает -5 к следующей проверке.")
      ]],
    ["fw-weapon-traditions", "Модели миров-кузниц: Оружейные традиции (Табл. 3-24)", "1d10",
      "Характерный почерк кузницы-производителя оружия («Молот Императора», Табл. 3-24).",
      [
        row(1, 2, "1–2: Дуэльная школа", "Даёт +5 к тестам на дистанции в упор и в поединке один на один."),
        row(3, 4, "3–4: Осадный стандарт", "Добавляет +2 к урону по укрытиям, баррикадам и постройкам."),
        row(5, 6, "5–6: Штурмовой нрав", "Даёт +5 к проверкам Подавления огнём или при атаке с Натиска."),
        row(7, 8, "7–8: Экспедиционный ресурс", "Игнорирует штрафы от грязи, песка, влаги и экстремального холода."),
        row(9, 10, "9–10: Реликварный орнамент", "Аквилы и литании дают владельцу +5 против Страха.")
      ]],
    ["fw-armour-traditions", "Модели миров-кузниц: Броневые традиции (Табл. 3-25)", "1d10",
      "Традиции изготовления доспехов («Молот Императора», Табл. 3-25).",
      [
        row(1, 2, "1–2: Парадный чекан", "+5 к Обаянию и Командованию среди имперских подданных."),
        row(3, 4, "3–4: Герметичные швы", "+10 к Выносливости против газов, пыли и радиации."),
        row(5, 6, "5–6: Камуфлированное покрытие", "+5 к «Скрытности» в родном типе местности."),
        row(7, 8, "7–8: Разгрузочные крепления", "Позволяет нести на 5 кг больше боекомплекта без учёта в нагрузке."),
        row(9, 10, "9–10: Амортизирующая подстёжка", "Снижает урон от падения и сбивания с ног на 2.")
      ]],
    ["fw-cybernetic-merits", "Модели миров-кузниц: Достоинства бионики (Табл. 3-26)", "1d10",
      "Достоинства кибернетики разных миров-кузниц («Молот Императора», Табл. 3-26).",
      [
        row(1, 2, "1–2: Изящная нейроинтеграция", "Не накладывает штрафов к Товариществу даже при массивной аугментике."),
        row(3, 4, "3–4: Усиленные сервоприводы", "+5 к силовым проверкам или +1 к урону бионической конечностью."),
        row(5, 6, "5–6: Экранированные контуры", "Сопротивление «Электромагнитному (Haywire)» и «Шоковому» эффектам (+10 к Выносливости)."),
        row(7, 8, "7–8: Скрытый тайник", "Внутри протеза оборудована экранированная полость для пистолета, стимма или отмычек."),
        row(9, 10, "9–10: Самодиагностика", "+10 к тестам «Технологии» и «Медики» при починке имплантата.")
      ]],
    ["fw-cybernetic-flaws", "Модели миров-кузниц: Изъяны бионики (Табл. 3-27)", "1d10",
      "Побочные эффекты и капризы бионики («Молот Императора», Табл. 3-27).",
      [
        row(1, 2, "1–2: Грубая хромированная сталь", "Устрашающий вид: -5 к Обаянию, но +5 к Запугиванию гражданских."),
        row(3, 4, "3–4: Фантомное гудение", "Тихий гул сервомоторов накладывает -5 на Скрытность в полной тишине."),
        row(5, 6, "5–6: Зависимость от священных масел", "Требует регулярного умащения раз в неделю, иначе даёт -5 к проверкам."),
        row(7, 8, "7–8: Холодный металл", "При экстремальном морозе требует обогрева (-5 к Ловкости на холоде)."),
        row(9, 10, "9–10: Нервный тик", "При получении Шока или Страха конечность непроизвольно вздрагивает.")
      ]],
    ["mount-critical-effects", "Критические повреждения боевого скакуна (Табл. 3-28)", "1d10",
      "Таблица критических ранений верховых животных и скакунов («Молот Императора», Глава III).",
      [
        row(1, 1, "1: Испуганный храп", "Скакун вздрагивает: всадник проходит обычный (+10) тест Выживания или теряет Частичное действие."),
        row(2, 2, "2: Поверхностная рана", "Зверь получает 1 уровень Усталости и встаёт на дыбы (тест Выживания +0, чтобы удержаться в седле)."),
        row(3, 3, "3: Подбитая бабка / лапа", "Скорость скакуна снижена на четверть до конца боя; 1 уровень Усталости."),
        row(4, 4, "4: Кровавая пена", "Зверь впадает в ярость или панику: трудный (-10) тест Выживания каждый ход для контроля направления."),
        row(5, 5, "5: Разрубленная подпруга", "Седло съезжает набок! Всадник проходит сложный (-20) тест Акробатики/Выживания или вылетает из седла."),
        row(6, 6, "6: Перебитое сухожилие", "Скорость скакуна ополовинена, Кровопотеря, невозможны Галоп и Прыжки."),
        row(7, 7, "7: Оглушающий удар", "Скакун рушится на землю оглушённым на 1к5 раундов, придавливая ногу всадника (тест Ловкости +0 или 1к5 У урона)."),
        row(8, 8, "8: Смертельная агония", "Скакун бьётся в конвульсиях и умирает через 1к5 раундов без немедленной «Медики»; всадник сброшен."),
        row(9, 9, "9: Рухнувшая туша", "Скакун мгновенно падает замертво на полном скаку; всадник летит кубарем на 1к5 м (1к10 У урона)."),
        row(10, 99, "10+: Кровавые ошмётки", "Зверь разорван на куски взрывом или залпом; всадника окатывает кровью (тест СВ +0 против Подавления и падение ничком).")
      ]],
    ["ogryn-comrade-quirks", "Причуды товарища-огрина (Табл. 3-10)", "1d100",
      "Характер и привычки товарища-огрина («Щит Человечества», Табл. 3-10).",
      [
        row(1, 12, "01–12: Коллекционер блестяшек", "Собирает гильзы, пуговицы и значки в жестянку из-под пайка и страшно гордится ими."),
        row(13, 25, "13–25: Бездонный желудок", "Постоянно жуёт грибные брикеты, ремешки или трофейные сапоги."),
        row(26, 38, "26–38: Набожный верзила", "Носит на шее покорёженную крышку люка с намалёванной Аквилой и целует её перед боем."),
        row(39, 50, "39–50: Боится темноты", "Жмётся плечом к «Боссу» в тёмных бункерах, тихо поскуливая, пока не включат фонарь."),
        row(51, 63, "51–63: Любитель обнимашек", "Победно стискивает выживших сослуживцев в медвежьих объятиях после каждого боя."),
        row(64, 75, "64–75: Считает на пальцах", "Старательно загибает огромные пальцы после каждого убитого врага (но сбивается после четырёх)."),
        row(76, 88, "76–88: Громовой хохот", "Заливисто гогочет при каждом взрыве и очереди тяжёлого стаббера."),
        row(89, 100, "89–100: Верный пёс", "Спит поперёк входа в палатку своего персонажа, никого не подпуская без пароля.")
      ]],
    ["ratling-comrade-quirks", "Причуды товарища-ратлинга (Табл. 3-11)", "1d100",
      "Характер и проделки товарища-ратлинга («Щит Человечества», Табл. 3-11).",
      [
        row(1, 12, "01–12: Неутомимый шулер", "Тасует краплёную колоду Таро даже на снайперской лёжке."),
        row(13, 25, "13–25: Фронтовой гурман", "Умудряется сварить ароматное рагу даже из трупного крахмала и диких кореньев."),
        row(26, 38, "26–38: Липкие пальцы", "«Случайно» находит потерянные зажигалки и фляжки сержантов соседних взводов."),
        row(39, 50, "39–50: Записной щёголь", "Носит трофейный шёлковый шарф и начищает пуговицы даже в болотной жиже."),
        row(51, 63, "51–63: Любитель поспать", "Мгновенно засыпает в любом ящике из-под снарядов в перерывах между перестрелками."),
        row(64, 75, "64–75: Сплетник штаба", "Знает все слухи о романах, растратах и провалах офицеров на три полка вокруг."),
        row(76, 88, "76–88: Самогонщик", "Носит за спиной миниатюрный медный змеевик, выдающий жгучий амасек."),
        row(89, 100, "89–100: Задиристый коротышка", "Отпускает едкие шуточки в адрес самых огромных огринов и штурмовиков.")
      ]],
    ["servitor-quirks-malfunctions", "Сбои и особенности товарища-сервитора (Табл. 3-12)", "1d100",
      "Остаточные рефлексы и сбои когитатора сервитора («Щит Человечества», Табл. 3-12).",
      [
        row(1, 15, "01–15: Бесконечный псалом", "Вокс-решётка тихо транслирует зацикленные бинарные литании Омниссии."),
        row(16, 30, "16–30: Эхо прошлой жизни", "Иногда замирает на секунду, глядя в небо или на пламя костра живым человеческим взглядом."),
        row(31, 45, "31–45: Подтекание священного масла", "Оставляет за собой маслянистые капли с запахом озона и ладана."),
        row(46, 60, "46–60: Дёрганый сервопривод", "Левое плечо ритмично щёлкает каждые шесть секунд, как метроном."),
        row(61, 75, "61–75: Буквальное исполнение", "Не останавливается перед закрытой дверью, если не приказали открыть — пытается пройти сквозь неё."),
        row(76, 90, "76–90: Запах формалина и стали", "Животные и обычные гвардейцы нервно сторонятся безмолвного киборга."),
        row(91, 100, "91–100: Преданный машинный дух", "Автоматически поворачивает бронещит в сторону любой угрозы своему техножрецу.")
      ]]
  ];

  return tables.map(([slug, name, formula, description, results], idx) =>
    makeRollTableDoc({
      pack: "tables",
      slug,
      name,
      formula,
      description: `<p>${description}</p>`,
      results,
      sort: startSort + idx * 100
    })
  );
}

export function buildStage5JournalDocs(startSort = 2000) {
  const entries = [
    {
      slug: "hammer-of-the-emperor-reference",
      name: "Дополнение I: «Молот Императора» — Вехи 2500 ОО и Продвинутые специальности",
      pages: [
        {
          name: "Вехи 2500 ОО и смена специальности",
          content: `
            <h2>Вехи опыта 2500 ОО («Молот Императора», Глава II)</h2>
            <p>Каждый раз, когда суммарный заработанный опыт персонажа достигает кратного <strong>2500 ОО</strong> (2500, 5000, 7500, 10000 ОО...), персонаж открывает <strong>Веху специальности</strong> (переход стоит <strong>0 ОО</strong>!):</p>
            <ul>
              <li><strong>Переход в Продвинутую специальность:</strong> Гвардейские специальности выбирают любую из 9 продвинутых специальностей «Молота Императора»; специалисты поддержки — продвинутую специальность своей ветви из «Щита Человечества». Склонности старой специальности заменяются склонностями новой (полковые склонности и «Общая» сохраняются), выдаются специальное снаряжение и выбор новых талантов, а все прежние улучшения, приказы и характеристики полностью сохраняются!</li>
              <li><strong>Горизонтальный переход в другую Базовую специальность:</strong> Доступен гвардейцам с одобрения Мастера (замена склонностей специальности и получение табельного комплекта новой роли).</li>
              <li><strong>Остаться в текущей специальности:</strong> Преданность своему призванию вознаграждается постоянным бонусом <strong>+5 к одной Характеристике</strong>, соответствующей одной из текущих склонностей персонажа!</li>
            </ul>
            <h3>Стоимость приказов и директив по Склонностям (Табл. 3-4)</h3>
            <p>Простые и специальные приказы / директивы (Ранг 1): <strong>300 / 450 / 900 ОО</strong> (при 2 / 1 / 0 совпадениях склонностей). Ветеранские приказы (Ранг 2): <strong>400 / 600 / 1200 ОО</strong>. Высшие приказы (Ранг 3): <strong>600 / 900 / 1800 ОО</strong>.</p>
          `
        },
        {
          name: "Модели миров-кузниц и Верховой бой",
          content: `
            <h2>Модели миров-кузниц и Кавалерия («Молот Императора», Глава III)</h2>
            <p>Таблицы 3-21..3-27 позволяют генерировать уникальные модели оружия, доспехов и бионики различных миров-кузниц (включая каноническую Таблицу 3-23 на <strong>1к5</strong> для изъянов массового снаряжения).</p>
            <p>В верховом бою всадник использует навык <strong>«Выживание»</strong> для выполнения кавалерийских манёвров («Сокрушительный натиск» подставляет Бонус Силы скакуна к урону копья всадника, «Отскок» уводит из-под огня и коня, и седока, а «Вольтижировка» затрудняет прицеливание вражеским стрелкам).</p>
          `
        }
      ]
    },
    {
      slug: "shield-of-humanity-reference",
      name: "Дополнение II: «Щит Человечества» — Вспомогательные войска, Сервиторы и Танки",
      pages: [
        {
          name: "Техножрецы, Министорум и Нелюди",
          content: `
            <h2>Специалисты поддержки («Щит Человечества», Главы I–III)</h2>
            <ul>
              <li><strong>Адептус Механикус:</strong> Продвинутые пути <em>Багряный идеал</em>, <em>Великий зодчий</em> и <em>Машиновед-примас</em>. Используют <strong>Интегрированное оружие</strong> (питающееся от конденсаторной катушки с бонусом к урону и пробиванию) и управляют <strong>Товарищами-сервиторами</strong> с помощью боевых и инженерных <strong>Директив сервиторов</strong>.</li>
              <li><strong>Огрины:</strong> <em>Башковитый</em> (с кортикальным имплантатом), <em>Вышибала</em> и <em>Пушкарь</em>.</li>
              <li><strong>Ратлинги:</strong> <em>Парень не промах</em>, <em>Следопыт</em> и <em>Шеф</em>.</li>
              <li><strong>Адептус Министорум:</strong> <em>Пастырь-эрудит</em>, <em>Песнопевец покаяний</em>, <em>Пламенный проповедник</em> и <em>Прелат-воин</em>.</li>
            </ul>
          `
        },
        {
          name: "Бронетанковый парк Имперской Гвардии",
          content: `
            <h2>Расширенный парк бронетехники («Щит Человечества», Глава III)</h2>
            <p>В компендиуме «Бестиарий и техника» доступны все 23 новые машины Имперской Гвардии: БРЭМ «Атлас», «Троянец», «Саламандра» (командная и разведывательная), «Страж-погрузчик», «Дьявольский пёс», «Гибельный волк», пять модификаций «Леман Русса» («Каратель», «Палач», «Истребитель», «Уничтожитель», «Разрушитель»), четыре артсистемы («Грифон», «Медуза», «Колосс», «Смертельный удар») и семь сверхтяжёлых машин на шасси «Гибельного клинка» («Гибельный молот», «Гибельный меч», «Роковой молот», «Карающий клинок», «Теневой меч», «Грозовой владыка», «Меч бури»), а также 14 штатных модификаций бронетехники!</p>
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
