import { makeItemDoc } from "../pack-helpers.mjs";

const qMap = (...pairs) => {
  const out = {};
  for (const [k, v = null] of pairs) out[k] = { value: v === null ? null : Number(v) };
  return out;
};
const rof = (single = true, semi = 0, full = 0) => ({ single, semi, full });

/* ========================================================================== */
/*  STAGE 6 ARMOURY (`armoury` pack — 71 entries, `source.book: "brothers"`)  */
/* ========================================================================== */

export function buildStage6ArmouryDocs(startSort = 50000) {
  const docs = [];
  let sort = startSort;

  // 1. Ranged, Bombs & Ordnance Weapons (Ch. III Table 3-9 & Ch. IV Table 4-4)
  const rangedAndBombs = [
    // «Дополнения», Table 3-9 «Стрелковое оружие» («Лёгкое» = basic) and the weapon texts.
    ["s6-sollex-alpha-hellgun", "Пробивной лазган «Соллекс-Альфа»", "las", "basic", 75, rof(true, 0, 0), "1d10+5", "energy", 2, 15, "2full", qMap(["proven", 3]), true, 8, "extremelyRare", 22, "85", "Хеллган технокульта Соллекс. Кроме режима 1/–/– может вести огонь в режиме 1/3/–, но тогда получает свойство «Перегревающееся». Складной приклад; голографический прицел даёт +10 к Дальнему бою при стрельбе одиночными и не выдаёт стрелка лучом (считается прицелом; у оружия может быть только один прицел)."],
    ["s6-sollex-gast-hellpistol", "Ручной мультилазер «Соллекс-Гаст»", "las", "heavy", 50, rof(false, 0, 5), "1d10+3", "energy", 1, 60, "2full", {}, true, 17, "veryRare", 20, "85", "Тяжёлое оружие, но при бонусе Силы 4+ используется как лёгкое (в т. ч. по талантам «Владения оружием» и без установки на опору). Заплечный блок питания. Переключение в режим стрельбы из обоих стволов — частичное действие и трудный (−10) тест «Пользования техники» или простой (+10) «Ремесла (Оружейник)» (автоматически с талантом «Оружейник» или «Знаток лазерного оружия»); в этом режиме оружие получает «Спаренное» и «Перегревающееся»."],
    ["s6-grox-gun", "Гроксово ружьё", "solidProjectile", "heavy", 170, rof(true, 0, 0), "1d10+5", "impact", 3, 5, "2full", qMap(["accurate", null], ["felling", 2]), true, 6, "veryRare", 9, "85", "Крупнокалиберный охотничий стаббер с сильной отдачей. Тяжёлое оружие, но при бонусе Силы 4+ из него можно стрелять без установки на опору."],
    ["s6-assault-stubber", "Штурмовой стаббер", "solidProjectile", "basic", 100, rof(true, 2, 8), "1d10+4", "impact", 1, 35, "full", qMap(["reliable", null]), true, 4, "scarce", 15, "86", "Крупнокалиберный подвид автогана, популярный у ветеранов и агентов Оффицио Сабаторум. Стабберы Сабаторума оснащены переключателем вида боеприпасов и отъёмным глушителем: при стрельбе длинной очередью с глушителем бросьте к10 — на 5+ глушитель выходит из строя."],

    // «Дополнения», ch. IV «Специализированные бомбы» (replace tactical bombs one-for-one).
    // Range is unlimited downwards (НД); weights and availability are not given in the book.
    ["s6-prayer-bombs", "Бомбы-молитвы", "explosive", "bomb", 0, rof(true, 2, 0), "0", "explosive", 0, 1, "-", qMap(["blast", 20], ["bomb", null], ["indirect", 2]), false, 0, "rare", 14, "132", "Начинены листами с молитвами, пропитанными питательными веществами для голодающих гражданских. Урона и бронебойности нет."],
    ["s6-sermon-bombs", "Бомбы-проповеди", "explosive", "bomb", 0, rof(true, 2, 0), "0", "explosive", 0, 1, "-", qMap(["blast", 20], ["bomb", null], ["indirect", 2]), false, 0, "scarce", 8, "132", "Листовки, призывающие солдат Северова домината сдаваться, и обращения кардинала Кэла. Урона и бронебойности нет."],
    ["s6-herbicide-bombs", "Гербицидные бомбы", "explosive", "bomb", 0, rof(true, 2, 0), "3d10", "energy", 0, 1, "-", qMap(["blast", 10], ["bomb", null], ["indirect", 2], ["concussive", 0]), false, 0, "scarce", 10, "132", "Наносят урон только растениям."],
    ["s6-inferno-bombs", "Инфернобомбы", "flame", "bomb", 0, rof(true, 2, 0), "2d10+10", "energy", 2, 1, "-", qMap(["blast", 8], ["bomb", null], ["flame", null], ["indirect", 2], ["concussive", 0]), false, 0, "rare", 16, "132", "Начинены прометием или иными зажигательными смесями."],
    ["s6-cluster-bombs", "Кассетные бомбы", "explosive", "bomb", 0, rof(true, 2, 4), "2d10", "explosive", 0, 1, "-", qMap(["blast", 15], ["bomb", null], ["indirect", 2]), false, 0, "rare", 15, "133", "Множество малых бомб, поражающих пехоту градом осколков; против танков почти бесполезны."],
    ["s6-salt-bombs", "Соляные бомбы", "explosive", "bomb", 0, rof(true, 2, 0), "0", "explosive", 0, 1, "-", qMap(["blast", 10], ["bomb", null], ["smoke", 15], ["indirect", 2], ["toxic", 1]), false, 0, "rare", 14, "133", "Химические боеприпасы, убивающие плодородие почвы; облако едких испарений. Урона и бронебойности нет."],
    ["s6-colossus-bomb", "Бомба «Колосс»", "explosive", "bomb", 0, rof(true, 0, 0), "0", "explosive", 0, 1, "-", qMap(["bomb", null]), false, 10000, "extremelyRare", 35, "139", "Управляемая бомба с мельта-боеголовкой и десятью тоннами взрывчатки; точных урона и бронебойности нет. Сброс — тест Дальнего боя; бомба летит три раунда, и каждый раунд бомбардир может корректировать её средним (+0) тестом «Пользования техники» (самолёт не должен удаляться). Сумма СУ минус СП (талант «Бомбардир» даёт +1 СУ) по таблице 4-4: 1 — колонна средних танков или шагоходов, батарея, скопление пехоты; 3 — сверхтяжёлый танк, сквиггот, демоническая машина; 5 — камнебетонный форт, укрепрайон, ординатус, князь демонов, топтала; 7 — ферробетонный бункер с ходами, форт под силовыми полями; 9 — линейный титан, мегаверзила, крепость под пустотными щитами. Недобор СУ означает, что задача не выполнена, но разрушения всё равно огромны."],
    ["s6-ork-traktor-kannon", "Тянучая пушка орков", "exotic", "mounted", 500, rof(true, 0, 0), "0", "impact", 0, 10, "2full", qMap(["unreliable", null], ["inaccurate", null], ["recharge", null]), true, 0, "veryRare", 0, "152", "Турельное орудие неподвижной зенитки орков (экипаж — два гретчина). Попадание не наносит урона: самолёт захвачен лучом, не может передвигаться (в т. ч. виражи), но и не падает. Каждый ход пилот и стрелок тратят частичное действие или манёвр на состязательный тест «Управления (Воздушная техника)» против Дальнего боя; пилот получает −5 за каждую СУ стрелка при попадании. Победа пилота освобождает самолёт; победа стрелка — самолёт опускается на одну высоту (нередко это крушение). Если стрелок прекращает луч, самолёт свободен; если пилот прекращает сопротивляться — опускается на одну высоту."]
  ];


  for (const [slug, name, weaponGroup, weaponClass, range, rofObj, formula, dmgType, pen, clip, reload, qualities, twoHanded, weight, availability, kitPointCost, page, desc] of rangedAndBombs) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: weaponClass === "bomb" ? "icons/svg/explosion.svg" : "icons/svg/gun.svg",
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
          mount: { slot: weaponClass === "bomb" ? "bombBay" : "none", facingArcs: [], crewIndex: null },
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
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // 2. Melee Weapons (Ch. III Table 3-10)
  const meleeWeapons = [
    ["s6-shock-mace", "Шоковая булава", "shock", 0, "1d10+3", "impact", 2, qMap(["concussive", 1], ["shocking", null]), false, 3, "scarce", 8, "87", "Утяжелённый жезл провостов и экзекуторов с высоковольтным разрядником в навершии."],
    ["s6-shock-cleaver", "Шоковый тесак", "shock", 0, "1d10+2", "rending", 2, qMap(["shocking", null]), false, 2.5, "rare", 11, "87", "Тяжёлый абордажный и контрразведывательный клинок Вигилантума с электрошоковой кромкой."],
    ["s6-torch", "Факел", "lowTech", 0, "1d5+1", "impact", 0, qMap(["flame", null], ["primitive", 6]), false, 1, "ubiquitous", 1, "87", "Пропитанный смолой или прометием факел: освещает 10 м и поджигает цели в рукопашной."]
  ];

  for (const [slug, name, weaponGroup, range, formula, dmgType, pen, qualities, twoHanded, weight, availability, kitPointCost, page, desc] of meleeWeapons) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "weapon",
        img: "icons/svg/sword.svg",
        sort,
        system: {
          weaponClass: "melee",
          weaponGroup,
          range,
          rangeFormula: "",
          rof: rof(false, 0, 0),
          damage: { formula, type: dmgType, addSB: true, maxSB: null },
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
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // 3. Ammunition, Promethium Fuels, Flakk Missiles & Ordnance Warheads (Ch. III & IV)
  const stage6Ammo = [
    ["s6-alchemical-promethium", "Алхимический прометий", "special", ["flame"], ["pistol", "basic", "heavy"], 2, "energy", 2, 1, qMap(["corrosive", null], ["flame", null]), 3, "veryRare", 18, "86", "Зеленоватая алхимическая огнесмесь полков химзащиты: горит даже под водой и разъедает керамитовую броню (+2 урона, +2 ББ, Едкое)."],
    ["s6-black-promethium", "Чёрный прометий", "special", ["flame"], ["pistol", "basic", "heavy"], 1, "energy", 0, 1, qMap(["flame", null], ["smoke", 4]), 3, "rare", 12, "86", "Густая неочищенная смесь, окутывающая поражённый сектор плотным чёрным дымом («Дымовое (4)») и трудносбиваемым пламенем (−20 к тушению)."],
    ["s6-flakk-missile", "Флакк-ракета", "special", ["launcher"], ["heavy", "mounted"], 2, "explosive", 4, 1.5, qMap(["antiAir", null], ["blast", 6]), 2, "rare", 12, "86", "Зенитная ракета с дистанционным радиовзрывателем для пехотных ракетных установок (табл. 3-Ф-1): получает свойство «Зенитное» против авиации и летунов."],
    ["s6-hunter-seeker-flakk-missile", "Поисково-ударная флакк-ракета", "special", ["launcher"], ["heavy", "mounted"], 4, "explosive", 6, 2, qMap(["antiAir", null], ["accurate", null], ["blast", 4]), 2.5, "veryRare", 20, "86", "Самонаводящаяся зенитная ракета с тепловым авгуром (+20 к попаданию по самолётам, «Зенитное», «Точное»)."],
    ["s6-deathstrike-warhead-plasma", "Боеголовка «Смертельного удара»: Плазменная", "ordnanceShell", ["artillery", "launcher"], ["ordnance", "mounted"], 15, "energy", 12, 1, qMap(["blast", 30], ["maximal", null]), 1000, "nearUnique", 0, "118", "Штатная термоплазменная межконтинентальная боеголовка ракеты «Смертельный удар», испаряющая целые укрепрайоны."],
    ["s6-deathstrike-warhead-vortex", "Боеголовка «Смертельного удара»: Вихревая", "ordnanceShell", ["artillery", "launcher"], ["ordnance", "mounted"], 30, "warp", 99, 1, qMap(["blast", 20]), 1000, "unique", 0, "118", "Реликтовая вихревая боеголовка, разрывающая ткань реальности и затягивающая всё в радиусе воронки прямо в Имматериум!"],
    ["s6-deathstrike-warhead-godspear", "Боеголовка «Смертельного удара»: Осколочно-фугасная («Годспир»)", "ordnanceShell", ["artillery", "launcher"], ["ordnance", "mounted"], 10, "explosive", 8, 1, qMap(["blast", 40], ["concussive", 10]), 1000, "extremelyRare", 0, "118", "Конвенциональная сверхмощная фугасная боеголовка Северова домината для площадного уничтожения колонн."],
    ["s6-deathstrike-warhead-bio", "Боеголовка «Смертельного удара»: Бактериологическая", "ordnanceShell", ["artillery", "launcher"], ["ordnance", "mounted"], 5, "impact", 0, 1, qMap(["blast", 50], ["toxic", 6]), 1000, "extremelyRare", 0, "118", "Запрещённая вирусная боеголовка, накрывающая целый квадрат смертоносным штаммом («Токсичное (6)»)."],
    ["s6-manticore-sky-eagle-missile", "Ракета «Мантикоры»: Зенитная грозовая («Небесный орёл»)", "aircraftOrdnance", ["artillery", "launcher"], ["ordnance", "mounted"], 6, "explosive", 8, 1.5, qMap(["antiAir", null], ["accurate", null], ["proven", 3]), 400, "veryRare", 0, "150", "Дальнобойная зенитная ракета платформы «Мантикора» для перехвата тяжёлых бомбардировщиков и десантных челноков на больших высотах."]
  ];

  for (const [slug, name, ammoType, weaponGroups, weaponClasses, damageDelta, damageType, penDelta, rangeMultiplier, addQualities, weight, availability, kitPointCost, page, desc] of stage6Ammo) {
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
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // 4. Armour (Ch. III Table 3-11)
  const stage6Armours = [
    // «Дополнения», Table 3-11 «Доспехи» (zones, AP, weight, availability) and the item texts.
    ["s6-enclosed-flak-helmet", "Закрытый флак-шлем", "flak", { head: 4, rightArm: 0, leftArm: 0, body: 0, rightLeg: 0, leftLeg: 0 }, true, null, 2.5, "scarce", 5, "88", "Шлем с забралом и очками, защищающими лицо от осколков, непогоды и побочных эффектов собственного оружия; популярен у расчётов тяжёлых огнемётов, мельтаганщиков и плазмомётчиков. Шлем хорошего качества снабжён одним устройством, высшего — двумя (на выбор: респиратор, фотовизор, авгур-спаситель, вокс-бусина)."],
    ["s6-flight-armour-suit", "Лётный бронекомбинезон", "flak", { head: 2, rightArm: 2, leftArm: 2, body: 2, rightLeg: 2, leftLeg: 2 }, true, null, 3, "veryRare", 8, "88", "Плотно прилегающий комбинезон имперских лётчиков, ни за что не цепляющийся и дающий защиту, достаточную для бойца, которого прежде всего прикрывает броня самолёта. Комбинезон хорошего качества имеет все свойства костюма для выживания; высшего — также встроенный флак-жилет."],
    ["s6-plasma-gunner-wraps", "Обмотки плазмомётчика", "flak", { head: 0, rightArm: 1, leftArm: 1, body: 0, rightLeg: 0, leftLeg: 0 }, true, null, 0.5, "common", 2, "88", "Намотанные на предплечья полосы лёгкой флак-ткани. Дают 1 очко брони на руки (как обычно, при другой броне на руках используется только наивысший показатель). Урон от перегрева оружия со свойством «Перегревающееся» уменьшается на 1к10. Обмотки можно сделать из любой флак-брони рутинным (+20) тестом «Ремесла (Оружейник)»; из гвардейского флак-доспеха или шинели выйдут обмотки на двух плазмомётчиков."],
    ["s6-human-bomb-harness", "Перевязь человекобомбы", "flak", { head: 0, rightArm: 0, leftArm: 0, body: 3, rightLeg: 0, leftLeg: 0 }, true, null, 5, "scarce", 10, "88", "Лёгкий флак-жилет со специальными креплениями: на нём можно разместить до пятнадцати заранее подготовленных гранат любого типа, которые носитель может взорвать одновременно свободным действием. Кустарный аналог можно смастерить из разгрузочной системы и флак-жилета тестом «Ремесла (Оружейник)» или «Подрывного дела»."],
    ["s6-flak-brigandine", "Флак-бригантина", "flak", { head: 0, rightArm: 0, leftArm: 0, body: 5, rightLeg: 0, leftLeg: 0 }, true, null, 6.5, "rare", 9, "89", "Флак-жилет с нашитыми обломками панцирной брони. Сделать её из обычного флак-жилета можно средним (+0) тестом «Ремесла (Оружейник)», если удалось раздобыть обломки панциря. Так же можно «усовершенствовать» полный гвардейский флак-доспех: его очки брони на торс увеличиваются на +1, а вес — на 1,5 кг."],
    ["s6-sabatorum-light-carapace", "Лёгкий панцирь Сабаторума", "carapace", { head: 4, rightArm: 4, leftArm: 4, body: 5, rightLeg: 4, leftLeg: 4 }, false, null, 13, "veryRare", 22, "89", "Облегчённый костюм из флак-ткани и военного армапласса, внешне почти неотличимый от флак-доспеха с лёгким нагрудником. Изменяет зоны попадания носителя (таблица 3-12): 01-05 голова, 06-10 правая рука, 11-15 левая рука, 15-70 торс, 71-85 правая нога, 86-00 левая нога. Среднего качества — с разгрузочной системой и вокс-бусиной; хорошего — также со встроенным фотовизором."],
    ["s6-void-saboteur-armour", "Доспех пустотного диверсанта", "carapace", { head: 6, rightArm: 6, leftArm: 6, body: 6, rightLeg: 6, leftLeg: 6 }, false, null, 20, "extremelyRare", 28, "89", "Сочетает свойства панцирного доспеха штурмовика и пустотного костюма. Из-за громоздкости накладывает штраф −10 на все тесты Ловкости. Среднего качества — с вокс-бусиной, магнитными ботинками и разгрузочной системой; хорошего — также со встроенным фотовизором и автодиагностором (оценивает только носителя); высшего качества — снижает бронебойность любой входящей атаки вдвое."]
  ];


  for (const [slug, name, armourType, locations, flakBlastBonus, maxAgility, weight, availability, kitPointCost, page, desc] of stage6Armours) {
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
          agilityTestPenalty: slug === "s6-void-saboteur-armour" ? -10 : 0,
          powerArmour: { sbBonus: 0, sizeBonus: 0, powered: false, battery: { value: 0, max: 0 } },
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
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // 5. Gear, Combat Drugs & Trophies (Ch. III Tables 3-13, 3-14, 3-19..3-23)
  const stage6Gear = [
    // «Дополнения», Table 3-13 «Снаряжение» (weight, availability) and the item texts.
    ["s6-force-field-recharger", "Механизм перезарядки защитных полей", "tool", false, 1, 0.5, "extremelyRare", 20, false, "90", "Носится вместе с защитным полем. Если поле выключается от перегрузки, механизм напитывает генератор энергией из своих конденсаторов, и поле заработает вновь через 1к5 раундов. Запас при этом истощается полностью: перезарядить механизм можно талантом «Светоносный заряд» или от любого подходящего источника энергии. Для более мощных полей ведущий может потребовать более редкий и тяжёлый механизм (или несколько)."],
    ["s6-saviour-augur", "Авгур-спаситель", "tool", false, 1, 0, "common", 7, false, "91", "Носимый датчик размером с карманную икону. Среднего качества засекает опасные для жизни газы, химикаты и радиацию и предупреждает носителя сигналом (можно подключить к вокс-бусине). Хорошего качества также анализирует источники опасности и записывает данные, которые можно считать простым (+10) тестом «Пользования техники». Несколько авгуров и ауспик можно связать в единую сеть: оператор ауспика мгновенно получает их данные."],
    ["s6-command-dataslate", "Командирский инфопланшет", "comms", false, 1, 0.5, "scarce", 12, false, "91", "Планшет с картами местности, тактическими схемами и разведданными. Пользователь получает одну дополнительную ступень успеха во всех успешных тестах тактической грамотности и боевого маневрирования. Если персонаж отдаёт товарищу приказ, требующий теста умения или характеристики, этот тест облегчается на одну ступень (например, трудный (−10) станет средним (+0)). Планшет хорошего качества также работает как приёмник вид-передатчиков."],
    ["s6-marked-cards", "Краплёные карты", "misc", false, 1, 0, "common", 3, false, "91", "Шулерская колода: +20 к «Азартным играм» (особое применение «Логики») и «Ловкости рук». Изготавливается из обычной колоды простым (+10) тестом «Ремесла (Резчик или Писец)»."],
    ["s6-loaded-dice", "Печёные кости", "misc", false, 1, 0, "common", 3, false, "91", "Подпиленные или пропечённые кости: +20 к «Азартным играм» (особое применение «Логики») и «Ловкости рук». Изготавливаются из обычного набора костей простым (+10) тестом «Ремесла (Резчик или Писец)»."],
    ["s6-purity-seals", "Печати чистоты", "relic", false, 1, 0, "scarce", 12, false, "91", "Печати на оружии, доспехе или боевой машине: владелец получает +10 к тестам подавления огнём и дополнительную ступень успеха во всех успешных социальных тестах по отношению к священникам, сёстрам битвы, фанатичным последователям Имперской веры и т. п."],
    ["s6-load-bearing-webbing", "Разгрузочная система", "kit", false, 1, 1, "common", 3, false, "92", "Жилет с карманами и креплениями, позволяющий удобно носить до полутора десятков килограммов небольших предметов, которые должны быть под рукой: батареи, гранаты, фляги, иконы, перевязочные пакеты."],
    ["s6-sabatorum-servo-skull", "Сервочереп Сабаторума", "tool", false, 1, 2, "veryRare", 20, false, "92", "Приспешник: ББ 15, ДБ 30, Сил 10, Вын 20, Лов 30, Инт 15, Вос 35, СВ 20; 5 ран; скорость 6/12/18/36; общий БВ 2; броня машина (всё по 1). Умения: «Скрытность», «Уклонение». Таланты: «Бесстрашие». Особенности: «Летун (6)», «Размер (Маленький) (2)». Оружие: компактный лазпистолет (15 м, 1/–/–, 1к10+1 Э, ББ 0, Надёжное). Снаряжение: вид-передатчик с визором хищника, вокс-бусина, пикт-писец, канал данных; хорошего качества — авгур-спаситель. Может действовать как товарищ и подчиняется только своему диверсанту (лично или по воксу). Вместе с черепом выдаётся планшет для наруча, показывающий изображение «из глаз» черепа."],
    ["s6-tank-tarpaulin", "Танковый полог", "survival", false, 1, 20, "average", 4, false, "92", "Большое полотно прочной ткани: укрыть танк, выспаться, сделать навес или выстлать траншею. Хорошего качества может (при толковом применении) давать +10 к тестам Выносливости в зонах морталис (по решению ведущего); высшего — работать как маскировочная сеть. Считается стандартным улучшением техники со сложностью установки +20 («Щит человечества», стр. 111–112)."],
    ["s6-caltrops-bag", "Мешок «чеснока»", "tool", true, 1, 3, "average", 3, false, "92", "Железные четырёхлистники, всегда ложащиеся остриём вверх. Персонаж, идущий по усыпанному ими месту, проходит тест Ловкости; при провале получает число попаданий, равное ступеням провала. Профиль попадания: 1к10 Р, ББ 1, Бритвенной остроты."],
    ["s6-black-beret-hat", "Чёрный берет", "clothing", false, 1, 0, "nearUnique", 8, false, "93", "Не является бронёй. Носимый на виду законным владельцем-штурмовиком, даёт преимущества таланта «Любимая безделушка» («Молот Императора», стр. 93), даже если у персонажа нет этого таланта. Носить его, не будучи чёрным беретом, — значит нарываться на очень большие неприятности."],
    ["s6-dress-uniform", "Парадная форма", "clothing", false, 1, 0, "average", 0, false, "89", "Мундир для парадов, смотров и торжеств (в некоторых диких полках и у огринов — боевая раскраска). Не является бронёй. Всегда считается одеждой хорошего (или высшего — по решению ведущего) качества и обладает одним случайным достоинством (таблица 3-22 «Достоинства разных моделей снаряжения», «Молот Императора», стр. 119). Вес и доступность в таблицах не указаны — на усмотрение ведущего."],
    ["s6-exequatur", "Экзекватура", "relic", false, 1, 0, "unique", 25, false, "93", "Жетон с кодами доступа Оффицио Сабаторум. Как верительная грамота даёт +20 к тестам снабжения для получения информации по текущему заданию; при взломе имперских электронных замков и когитаторов даёт +20 к тестам «Безопасности» и «Пользования техники». Не может быть получена тестами снабжения — это именной предмет диверсанта-исполнителя задания."],

    // «Дополнения», Table 3-14 «Медикаменты и препараты»
    ["s6-drug-battle-fever", "Горячка боя", "drug", true, 1, 0, "scarce", 12, false, "98", "Доза (инъекция) действует сутки; в таблетках — вдвое меньше. Под действием: сложность тестов Страха снижается на одну ступень, получаемые очки безумия уменьшаются на 2 (минимум 1), −10 ко всем тестам Восприятия; человек почти утрачивает инстинкт самосохранения. Потом воспоминания тускнеют: чтобы вспомнить хоть что-то, нужен сложный (−20) тест Интеллекта, через месяц — очень сложный (−30)."],
    ["s6-drug-synth-skin", "Псевдокожа", "drug", true, 1, 0.5, "rare", 5, false, "98", "Может применяться как перевязочный пакет. Даёт +10 к тестам «Маскировки» (особое применение «Обмана») и дополнительный +10 против инфекции и гангрены при ампутации (базовая книга, стр. 258). Если персонаж понёс постоянный урон Товариществу от критического урона или мутации, успешный тест «Медики» с псевдокожей восстанавливает 1 очко Товарищества и ещё 1 за каждые две ступени успеха. Пять мотков входят в медицинские сумки хорошего и высшего качества."],
    ["s6-drug-solar", "Солар", "drug", true, 1, 0, "average", 8, false, "98", "Таблетка против сна: действует 2к5 часов, в течение которых принявший не может уснуть; по окончании — 1 уровень усталости. Зависимый от солара без таблеток получает вдвое больше усталости."],
    ["s6-drug-spleen", "Хандра", "drug", true, 1, 0, "scarce", 6, false, "98", "Всезащитный препарат RC-14. После не менее двух недель регулярного приёма: +20 к тестам Выносливости против радиации и химического заражения; чтобы вызвать у гвардейца эмоции, нужен успешный тест соответствующего социального умения; нельзя пользоваться талантами «Неистовство» и «Ненависть»; персонаж получает талант «Ледяное сердце». Эффект выветривается через две недели после последнего приёма. Физического привыкания не вызывает."],
    ["s6-drug-escapia", "Эскапия", "drug", true, 1, 0, "veryRare", 10, false, "98", "Доза действует 1к5 дней: +20 к тестам Силы Воли для сопротивления эффектам психических расстройств (базовая книга, стр. 299). Вызывает зависимость; поборовший её персонаж получает 1к5 очков безумия."],

    // Representative Trophies (`isTrophy: true`, Tables 3-19..3-23)
    // Trophies are entries of the d100 trophy tables 3-19..3-23 (full tables ship as RollTables); these five
    // are sample finds with the book's wording. The tables give no weight, availability or rules for them.
    ["s6-trophy-severan-medallion", "Трофей: трофейные жетоны имперского гвардейца", "trophy", false, 1, 0, "average", 0, true, "103", "Таблица 3-19 «Трофеи: солдаты Северова домината», результат 89. Находка без игровых характеристик; ведущий решает, что она значит (например, чья это судьба и как жетоны попали к врагу)."],
    ["s6-trophy-heretic-grimoire", "Трофей: осквернённая нашейная аквила", "trophy", false, 1, 0, "average", 0, true, "104", "Таблица 3-20 «Трофеи: Пропащие и проклятые», результат 49. Находка без игровых характеристик. Помните: сбор трофеев с убитых врагов запрещён уставом Имперской Гвардии для всех, кроме трофейных команд."],
    ["s6-trophy-ork-teef-pouch", "Трофей: мешочек с 1к100 зубов", "trophy", false, 1, 0, "average", 0, true, "105", "Таблица 3-21 «Трофеи: орки Мракозуба», результат 44. Находка без игровых характеристик."],
    ["s6-trophy-kroot-fetish", "Трофей: амулет из костей, связанных полосками кожи", "trophy", false, 1, 0, "average", 0, true, "106", "Таблица 3-22 «Трофеи: крууты-наёмники», результат 1. Находка без игровых характеристик."],
    ["s6-trophy-eldar-waystone", "Трофей: осквернённый камень души эльдара с рукотворного мира", "trophy", false, 1, 0, "average", 0, true, "107", "Таблица 3-23 «Трофеи: Дети Шипов», результат 52. Находка без игровых характеристик; ведущий решает, какие последствия влечёт обладание ею."]
  ];

  for (const [slug, name, gearCategory, consumableEnabled, maxUses, weight, availability, kitPointCost, isTrophy, page, desc] of stage6Gear) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "gear",
        img: isTrophy ? "icons/svg/bones.svg" : "icons/svg/item-bag.svg",
        sort,
        system: {
          gearCategory,
          consumable: { enabled: consumableEnabled, uses: { value: maxUses, max: maxUses }, autoDestroy: false },
          quantity: 1,
          weight,
          availability,
          craftsmanship: "common",
          equipped: false,
          stowed: false,
          standardKit: false,
          kitPointCost,
          isRelic: gearCategory === "relic",
          isTrophy,
          pattern: { worldName: "", merits: [], flaws: [] },
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // 6. Cybernetics (Ch. I Remembrancer & Saboteur)
  const stage6Cybernetics = [
    ["s6-scribe-tine-arm", "Писчая рука летописца", "rightArm", 2, "rare", 12, "48", "Изящная бионическая кисть предыстории «Эрудит» со встроенными перьями, вокс-диктофоном и автокаллиграфом (+10 к «Ремеслу (Летописец)» и «Логике»)."],
    ["s6-sabatorum-cortical-failsafe", "Ментальный предохранитель Сабаторума", "head", 0.2, "veryRare", 0, "34", "Неизвлекаемый церебральный имплантат Оффицио Сабаторум, блокирующий выдачу секретов организации даже под пытками или телепатией."]
  ];

  for (const [slug, name, location, weight, availability, kitPointCost, page, desc] of stage6Cybernetics) {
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
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  // 7. 19 Aircraft Upgrades (`targetType: "aircraft"`, Ch. IV pp. 146-149)
  const aircraftUpgrades = [
    // 10 Imperial Aircraft Upgrades
    ["s6-air-searchlight", "Модификация самолёта: Прожектор", "avionics", {}, 20, "abundant", 3, "146", "Мощный посадочно-поисковый прожектор (+30 к установке): освещает наземные цели с малой высоты в ночных вылетах."],
    ["s6-air-extra-armour", "Модификация самолёта: Дополнительное бронирование", "hull", { armourFront: 2, armourSide: 2, armourRear: 2, tacticalSpeed: -2, manoeuvrability: -5 }, 350, "rare", 14, "146", "Накладные бронеплиты (+2 ОБ на все проекции ценой −2 к тактической скорости и −5 к Маневренности; сбивается при Праведном гневе)."],
    ["s6-air-master-crafted-airframe", "Модификация самолёта: Искусно сконструированный корпус", "hull", { manoeuvrability: 10 }, 0, "extremelyRare", 25, "147", "Изначально встроенный шедевр авиастроения Механикус: +10 к Маневренности и +5 к Прочности корпуса."],
    ["s6-air-ejection-seat", "Модификация самолёта: Катапультируемое кресло", "other", {}, 40, "scarce", 6, "147", "Пиропатронное кресло с гравишютом и авгуром-спасителем, выбрасывающее пилота из гибнущего в воздухе самолёта."],
    ["s6-air-flare-dispensers", "Модификация самолёта: Ложные цели", "other", {}, 30, "common", 6, "147", "Кассеты тепловых ловушек и дипольных отражателей (3 залпа): Реакцией навязывают врагу переброс успешного зенитного или ракетного попадания."],
    ["s6-air-melta-cutter", "Модификация самолёта: Мельта-заряд", "other", {}, 25, "rare", 10, "147", "Аварийный пиро-мельта-заряд для мгновенного уничтожения секретных когитаторов сбитой машины или прожигания фонаря кабины."],
    ["s6-air-multicompass", "Модификация самолёта: Мультикомпас", "avionics", {}, 10, "rare", 12, "147", "Изначально встроенный гирокомпас Аэронавтики: даёт +15 ко всем проверкам «Навигации (Воздушная)» в бурю, облачность и ночью."],
    ["s6-air-pict-recorder", "Модификация самолёта: Пикт-писец", "avionics", {}, 15, "common", 5, "147", "Фотокинопулемёт и разведывательный регистратор для подтверждения воздушных побед и аэрофотосъёмки позиций врага (+10 к разведке)."],
    ["s6-air-distinctive-livery", "Модификация самолёта: Приметная раскраска", "hull", {}, 5, "ubiquitous", 2, "148", "Яркая эмблема эскадрильи («Акулий оскал», «Охотники» и др.): повышает боевой дух союзной пехоты внизу (+10 против Страха)."],
    ["s6-air-predator-targeting", "Модификация самолёта: Прицельная система хищника", "avionics", { hitBonus: 10 }, 35, "veryRare", 20, "148", "Изначально встроенный баллистический когитатор перехватчика: даёт +10 к тестам Дальнего боя курсовым вооружением по воздушным целям."],

    // 5 Chaos Aircraft Upgrades
    ["s6-air-chaos-warp-vox", "Модификация самолёта Хаоса: Вещатель Варпа", "avionics", {}, 40, "veryRare", 0, "148", "Вокс-рупоры исторгают с небес нечеловеческий вой демонов, накладывая штраф −10 на тесты Страха и Подавления у наземных войск под самолётом."],
    ["s6-air-chaos-hungry-engine", "Модификация самолёта Хаоса: Голодный двигатель", "engine", { tacticalSpeed: 4 }, 100, "veryRare", 0, "148", "Одержимая турбина пожирает души и кровь, увеличивая Тактическую скорость на +4 и давая бесплатный «Форсаж»."],
    ["s6-air-chaos-daemonic-possession", "Модификация самолёта Хаоса: Демоническая одержимость", "avionics", { manoeuvrability: 10, hitBonus: 10 }, 0, "extremelyRare", 0, "149", "В корпусе машины заточён хищный демон Стигийских бездн: самолёт сражается и летает сам (ДБ 40, Управление +10) даже после гибели пилота."],
    ["s6-air-chaos-sacrifices", "Модификация самолёта Хаоса: Жертвы", "hull", {}, 80, "rare", 0, "149", "Прикованные к фюзеляжу пленники умиротворяют губительные силы, позволяя перебрасывать критические повреждения машины."],
    ["s6-air-chaos-tainted-seals", "Модификация самолёта Хаоса: Печати порчи", "hull", { armourFront: 2, armourSide: 2, armourRear: 2 }, 15, "veryRare", 0, "149", "Богохульные руны и нечестивые свитки отводят выстрелы праведников (+2 к Броне от обычного оружия, уязвимость к «Освящённому»)."],

    // 4 Ork Aircraft Upgrades
    ["s6-air-ork-iron-gob", "Модификация самолёта орков: Железный нос", "hull", { armourFront: 4 }, 250, "rare", 0, "149", "Зубастый стальной таран на носу истребилы (+4 к Лобовой броне и +2к10 урона при воздушном таране!)."],
    ["s6-air-ork-red-paint", "Модификация самолёта орков: Красная краска", "hull", { tacticalSpeed: 3 }, 10, "common", 0, "149", "«Красный летаит быстрей!» — увеличивает Тактическую скорость орочьего самолёта на +3 м и Крейсерскую на +20 км/ч."],
    ["s6-air-ork-grot-riggers", "Модификация самолёта орков: Отборные гроты-механики", "other", {}, 60, "scarce", 0, "149", "Шайка цепких гротов с молотками ползает прямо по крыльям в полёте, давая +5 к ремонту и тушению пожаров («Саморемонт»)."],
    ["s6-air-ork-belcha-jets", "Модификация самолёта орков: Оборонительные огнемёты", "other", {}, 90, "rare", 0, "149", "Кормовые сопла выбрасывают сноп пламени в любого перехватчика, осмелившегося «Сесть на хвост» орочьей машине!"]
  ];

  for (const [slug, name, slot, modPatch, weight, availability, kitPointCost, page, desc] of aircraftUpgrades) {
    docs.push(
      makeItemDoc({
        pack: "armoury",
        slug,
        name,
        type: "modification",
        img: "icons/svg/wing.svg",
        sort,
        system: {
          targetType: "aircraft",
          slot,
          allowedWeaponClasses: [],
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
          source: { book: "brothers", page },
          description: `<p>${desc}</p>`
        }
      })
    );
    sort += 100;
  }

  return docs;
}
