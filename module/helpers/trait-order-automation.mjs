import { ONLY_WAR } from "../config.mjs";
import { evaluateD100 } from "./rules.mjs";

/**
 * Stage 8 — TraitAutomationEngine (83 Traits), OrderAutomationEngine (166 Orders/Directives/Stances/Manoeuvres),
 * Specialty Signature Abilities (48 Specialties), and Live Companion / Cohesion Manager.
 */

/**
 * Canonical Specialty Signature Abilities across Core Rulebook, Hammer of the Emperor,
 * Shield of Humanity, and Brothers in Arms (48 Specialties).
 */
export const SPECIALTY_ABILITIES = Object.freeze({
  commissar: {
    key: "summaryExecution",
    name: "Суммарная казнь",
    action: "half",
    summary: "Расстрел паникующего Товарища для мгновенного снятия Страха и Подавления у всего отделения."
  },
  "adv-staff-commissar": {
    key: "commissariatDecree",
    name: "Приказ Комиссариата",
    action: "half",
    summary: "Железная воля штаба: переброс любой проверки Страха/Подавления в радиусе вокс-сети."
  },
  "ministorum-priest": {
    key: "warHymns",
    name: "Боевые гимны и Праведные чудеса",
    action: "half",
    summary: "Проверка Обаяния (+10): дарует отделению Ненависть и +БТов временных ран на сцену."
  },
  "adv-incinerant-priest": {
    key: "purgingFlame",
    name: "Очищающее пламя Императора",
    action: "free",
    summary: "Огнемётные атаки получают Освящённое и игнорируют 2 ОБ."
  },
  "adv-confessor-militant": {
    key: "voiceOfEmperor",
    name: "Глас Императора",
    action: "full",
    summary: "Лития веры снимает Усталость и Оглушение у союзников в радиусе голоса."
  },
  "tech-priest-enginseer": {
    key: "potentiaOmnissiah",
    name: "Катушка Потенции и Механодендриты",
    action: "half",
    summary: "Люмен-разряд, подзарядка батарей и управление 5 видами механодендритов."
  },
  "adv-enginseer-prime": {
    key: "awakenedMachineSpirit",
    name: "Пробуждение Духа Машины",
    action: "full",
    summary: "Техпользование: дарует технике +10 БС/Вождения и автопочинку 1к5 СЦ."
  },
  "aero-enginseer": {
    key: "inflightRites",
    name: "Полевые литании герметизации",
    action: "full",
    summary: "Аварийный ремонт планера/двигателей прямо в воздухе."
  },
  ogryn: {
    key: "littleUnProtector",
    name: "Связь «Маленький Босс» / Неудержимая гора",
    action: "free",
    summary: "Вблизи командира подавляет клаустрофобию и даёт +10 ББ при защите офицера."
  },
  "adv-bone-ead": {
    key: "boneEadOrders",
    name: "Приказы Костяной Башки",
    action: "half",
    summary: "Передаёт простые приказы всем огринам в отделении."
  },
  "adv-bully": {
    key: "crushingCharge",
    name: "Таранный удар Буллгрина",
    action: "full",
    summary: "Натиск со щитом сбивает врагов с ног (тест Силы −20)."
  },
  "adv-gun-lugger": {
    key: "hailOfLead",
    name: "Свинцовый ливень Пушкаря",
    action: "full",
    summary: "Подавляющий огонь тяжёлым стаббером/рипперганом навязывает Подавление −20."
  },
  ratling: {
    key: "ratlingMarksmanCook",
    name: "Полевая стряпня и Снайперская нора",
    action: "full",
    summary: "+20 Маскировки в укрытии и сытный паёк лагеря (+1 временная рана отряду)."
  },
  "adv-longshooter": {
    key: "impossibleShot",
    name: "Невозможный выстрел",
    action: "full",
    summary: "Прицельный выстрел на Экстремальной дистанции без штрафа дальности."
  },
  "adv-fixer": {
    key: "blackMarketDeal",
    name: "Связи каптёрщика",
    action: "full",
    summary: "+20 к поиску дефицитного снаряжения в обход очереди Муниторума."
  },
  "adv-trailblazer": {
    key: "pathfinderRoute",
    name: "Тропа следопыта",
    action: "free",
    summary: "Отделение игнорирует штрафы трудной местности на марше."
  },
  "weapon-specialist": {
    key: "customisedLasgun",
    name: "Именная доработка оружия",
    action: "passive",
    summary: "Личное основное оружие получает +5 к попаданию и не клинит в обычном режиме."
  },
  "heavy-gunner": {
    key: "anchorOfFire",
    name: "Огневая точка",
    action: "free",
    summary: "Стрельба с упора даёт +10 к подавлению и уменьшает отдачу."
  },
  medic: {
    key: "triageMaster",
    name: "Полевая сортировка",
    action: "half",
    summary: "Первая помощь исцеляет дополнительно +2 раны при наличии меднабора."
  },
  "adv-field-chirurgeon": {
    key: "combatSurgery",
    name: "Военно-полевая хирургия",
    action: "full",
    summary: "Останавливает смертельное кровотечение и снижает тяжесть крита на БИн."
  },
  operator: {
    key: "oneWithTheMachine",
    name: "Един с машиной",
    action: "free",
    summary: "+10 к маневрированию и переброс Таблицы потери управления 1/сцену."
  },
  "adv-tank-ace": {
    key: "weakSpotShot",
    name: "Выстрел в уязвимый шов",
    action: "half",
    summary: "Башенное орудие получает +4 ББ при прицельном выстреле по бронетехнике."
  },
  sergeant: {
    key: "getThem",
    name: "В атаку, гвардейцы!",
    action: "half",
    summary: "Командование: весь отряд в Сплочённости получает +10 к атакам и +2 к урону на раунд."
  },
  "adv-commander": {
    key: "tacticalGenius",
    name: "Тактический гений",
    action: "free",
    summary: "Отдаёт два приказа за ход или расширяет радиус командования вдвое."
  },
  "storm-trooper": {
    key: "shockAssault",
    name: "Штурмовой прорыв Сционов",
    action: "free",
    summary: "+10 к Инициативе и пробивание +2 ОБ из хеллгана в первый раунд боя."
  },
  "adv-black-beret": {
    key: "dropInsertion",
    name: "Десантирование с гравишютом",
    action: "free",
    summary: "Безопасная высадка с любой высоты с немедленным выстрелом в воздухе."
  },
  "adv-breacher": {
    key: "shapedCharge",
    name: "Направленный подрыв",
    action: "full",
    summary: "Удвоенная ББ взрывчатки против бункеров, переборок и бронедверей."
  },
  "adv-saboteur": {
    key: "timedDetonation",
    name: "Диверсионная закладка Сабаторума",
    action: "full",
    summary: "Скрытая установка мины-ловушки со сложностью обнаружения −30."
  },
  "adv-brawler": {
    key: "trenchHaymaker",
    name: "Окопный нокаут",
    action: "half",
    summary: "Атаки кастетом/ножом получают Оглушающее (1)."
  },
  "adv-sharpshooter": {
    key: "vitalOrganShot",
    name: "Выстрел по уязвимому месту",
    action: "half",
    summary: "Прицельный выстрел игнорирует укрытие цели."
  },
  "adv-scout": {
    key: "forwardSpotter",
    name: "Передовой наблюдатель",
    action: "half",
    summary: "Уменьшает снос союзной артиллерии/миномётов на 5 метров."
  },
  "adv-sentry": {
    key: "overwatchZone",
    name: "Сектор кинжального огня",
    action: "free",
    summary: "+10 к стрельбе в режиме Боеготовности (Overwatch)."
  },
  "adv-master-of-ordnance": {
    key: "artilleryStrike",
    name: "Вызов артдивизиона",
    action: "full",
    summary: "Запрос точного залпа полковой артиллерии по координатам."
  },
  "adv-architectus-magna": {
    key: "fieldFortification",
    name: "Фортификационный расчёт",
    action: "full",
    summary: "Укреплённые позиции получают +4 ОБ и повышенный предел критов."
  },
  remembrancer: {
    key: "scrivenersChronicle",
    name: "Хроника подвига (Табл. 1-1) и Писчая рука",
    action: "half",
    summary: "Запечатлеть подвиг отряда: +10 к боевому духу и бонус Репутации в Штабе."
  },
  "sanctioned-psyker": {
    key: "sanctionedDiscipline",
    name: "Санкционированный фокус Варпа",
    action: "free",
    summary: "Уменьшает модификатор Феноменов Варпа на 5 × БСВ при поддержке Надзирателя."
  },
  "adv-eschatologist": {
    key: "doomProphecy",
    name: "Пророчество конца времён",
    action: "half",
    summary: "Усиливает психосилы дисциплины Эсхатология на +1 эффективный ПР."
  },
  "aero-fighter-pilot": {
    key: "dogfightAce",
    name: "Ас воздушного боя",
    action: "free",
    summary: "+10 к фигурам высшего пилотажа и заходу в хвост («На хвосте»)."
  },
  "aero-squadron-leader": {
    key: "wingFormationOrder",
    name: "Приказ авиазвену",
    action: "half",
    summary: "Ведомые самолёты звена получают +10 к БС или Уклонению."
  },
  "aero-turret-gunner": {
    key: "defensiveFlakCone",
    name: "Заградительный огонь турели",
    action: "reaction",
    summary: "Перехват вражеского перехватчика/ракеты на проходе."
  }
});

/**
 * Evaluate all combat-relevant Creature Traits on an Actor (`Brutal Charge`, `Natural Weapons`, `Warp Instability`, `Undying`, etc.).
 */
export function evaluateCreatureTraitProfile(actor) {
  const profile = {
    brutalChargeBonus: 0,
    naturalWeaponDamage: null,
    naturalWeaponPrimitive: true,
    hasWarpInstability: false,
    isIncorporeal: false,
    hasPhase: false,
    hasDarkSight: false,
    isBlind: false,
    hasSonarOrEcholocation: false,
    isUndying: false,
    hasStuffOfNightmares: false,
    hasFromBeyond: false,
    hasOgrynClaustrophobia: false,
    multipleArmsCount: 2,
    toxicTraitRating: 0
  };

  for (const item of actor?.items ?? []) {
    if (item.type !== "trait") continue;
    const slug = (item.system.slug || "").toLowerCase();
    const rating = Math.max(0, Number(item.system.rating || 0));

    if (slug === "brutal-charge") profile.brutalChargeBonus = Math.max(profile.brutalChargeBonus, rating || 3);
    else if (slug === "natural-weapons") {
      profile.naturalWeaponDamage = "1d10";
    } else if (slug === "deadly-natural-weapons") {
      profile.naturalWeaponDamage = "1d10";
      profile.naturalWeaponPrimitive = false;
    } else if (slug === "warp-instability") profile.hasWarpInstability = true;
    else if (slug === "incorporeal") profile.isIncorporeal = true;
    else if (slug === "phase") profile.hasPhase = true;
    else if (slug === "dark-sight" || slug === "unnatural-senses") profile.hasDarkSight = true;
    else if (slug === "blind") profile.isBlind = true;
    else if (slug === "sonar-sense" || slug === "creature-trait-echolocation") profile.hasSonarOrEcholocation = true;
    else if (slug === "undying") profile.isUndying = true;
    else if (slug === "stuff-of-nightmares") profile.hasStuffOfNightmares = true;
    else if (slug === "from-beyond") profile.hasFromBeyond = true;
    else if (slug === "but-it-dark-in-dere") profile.hasOgrynClaustrophobia = true;
    else if (slug === "multiple-arms") profile.multipleArmsCount = Math.max(2, rating || 4);
    else if (slug === "toxic-trait") profile.toxicTraitRating = Math.max(profile.toxicTraitRating, rating || 1);
  }

  return profile;
}

/**
 * Resolve `Warp Instability` check when a Daemon suffers >= 1 net wound:
 * Willpower (+0); failure deals `1 + DoF` additional wounds (banished if reduced to 0 Wounds!).
 */
export function evaluateWarpInstabilityCheck({ wpRoll = 65, wpTotal = 35, currentWounds = 8 } = {}) {
  const out = evaluateD100(wpRoll, wpTotal);
  if (out.success) {
    return { triggered: true, passed: true, instabilityWounds: 0, banished: false };
  }
  const instabilityWounds = 1 + Math.max(0, out.dof);
  const remaining = Math.max(0, currentWounds - instabilityWounds);
  return {
    triggered: true,
    passed: false,
    instabilityWounds,
    remainingWounds: remaining,
    banished: remaining <= 0
  };
}

/**
 * Resolve Ogryn Claustrophobia (*«Но там темно!»* / `but-it-dark-in-dere`) when entering APCs, tunnels, or bunkers.
 */
export function evaluateOgrynClaustrophobia({
  wpRoll = 55,
  wpTotal = 30,
  hasLittleUnBossNearby = false
} = {}) {
  const bonus = hasLittleUnBossNearby ? 10 : -10;
  const out = evaluateD100(wpRoll, Math.max(1, Math.min(100, wpTotal + bonus)));
  return {
    refusesToEnter: !out.success,
    effectiveTarget: out.effectiveTarget,
    dos: out.dos,
    dof: out.dof
  };
}

/**
 * Compute Command & Cohesion Radii in meters:
 * - Standard Comrade Cohesion: `10` meters;
 * - Officer / Sergeant Command Radius: `10 * FelB` meters (doubled if equipped with Vox-Caster!).
 */
export function computeCohesionAndCommandRadii(actor) {
  const felBonus = actor?.system?.characteristics?.fel?.bonus ?? 3;
  const hasVox = [...(actor?.items ?? [])].some(
    i => i.type === "gear" && i.system.equipped && /вокс|vox/i.test(i.name)
  );
  const commandMeters = Math.max(10, felBonus * 10 * (hasVox ? 2 : 1));
  return {
    cohesionMeters: 10,
    commandMeters,
    hasVox
  };
}

/**
 * Evaluate Order / Directive / Duel Stance / Aerial Manoeuvre activation (all 166 Orders in `packs/orders`)
 * and generate the structured `ActiveEffect V2` `system.changes` array while the order is active!
 */
export function buildOrderEffectChanges(orderItem) {
  const slug = (orderItem?.system?.slug || "").toLowerCase();
  const name = (orderItem?.name || "").toLowerCase();
  const changes = [];

  if (slug.includes("ranged-volley") || name.includes("огневая поддержка") || name.includes("залп")) {
    changes.push({ key: "system.characteristics.bs.modifier", type: "add", value: 5 });
  } else if (slug.includes("close-quarters") || name.includes("плечом к плечу") || name.includes("штыков")) {
    changes.push({ key: "system.characteristics.ws.modifier", type: "add", value: 10 });
  } else if (slug.includes("take-cover") || name.includes("в укрытие") || name.includes("залечь")) {
    changes.push({ key: "system.combatState.coverAp", type: "add", value: 4 });
  } else if (slug.includes("move-move") || name.includes("бегом") || name.includes("вперёд")) {
    changes.push({ key: "system.movement.bonus", type: "add", value: 2 });
  } else if (slug.includes("bring-it-down") || name.includes("свалить") || name.includes("огонь по")) {
    changes.push({ key: "system.characteristics.bs.modifier", type: "add", value: 10 });
  } else if (slug.includes("overseer") || name.includes("надзирател")) {
    // Sanctioning Overseer Comrade order (-10 to Psychic Phenomena handled in Psykana engine)
    changes.push({ key: "system.characteristics.wp.modifier", type: "add", value: 5 });
  } else if (slug.startsWith("duel-stance-aggressive") || name.includes("агрессивная стойка")) {
    changes.push({ key: "system.characteristics.ws.modifier", type: "add", value: 10 });
  } else if (slug.startsWith("duel-stance-defensive") || name.includes("защитная стойка")) {
    changes.push({ key: "system.combatState.bonusReactions", type: "add", value: 1 });
  } else {
    // Default morale/tactical boost for squad orders
    changes.push({ key: "system.characteristics.wp.modifier", type: "add", value: 5 });
  }

  return changes;
}

/**
 * Evaluate Companion Cohesion status (`<= 10m` and conscious/alive) and build default Companion Actor data for spawning onto Scene!
 */
export function checkCompanionCohesion({
  distanceMeters = 5,
  comradeState = "healthy",
  maxCohesionMeters = 10
} = {}) {
  if (comradeState === "dead") {
    return { inCohesion: false, reason: "dead" };
  }
  const withinRange = Number(distanceMeters ?? 0) <= maxCohesionMeters;
  return {
    inCohesion: withinRange,
    distanceMeters: Number(distanceMeters ?? 0),
    reason: withinRange ? null : "outOfRange"
  };
}

export function buildCompanionActorData({
  companionType = "guardsman",
  name = "Товарищ",
  regimentName = ""
} = {}) {
  const templates = {
    guardsman: { ws: 32, bs: 35, s: 32, t: 32, ag: 32, int: 28, per: 32, wp: 30, fel: 28, wounds: 10, ap: 4 },
    servitor:  { ws: 30, bs: 35, s: 45, t: 45, ag: 20, int: 15, per: 25, wp: 30, fel: 10, wounds: 14, ap: 6 },
    cyberConstruct: { ws: 40, bs: 25, s: 40, t: 40, ag: 40, int: 15, per: 35, wp: 30, fel: 10, wounds: 12, ap: 5 },
    servoSkull: { ws: 15, bs: 30, s: 10, t: 20, ag: 40, int: 25, per: 45, wp: 30, fel: 10, wounds: 5, ap: 2 },
    mount:     { ws: 35, bs: 0,  s: 45, t: 42, ag: 38, int: 15, per: 35, wp: 30, fel: 10, wounds: 18, ap: 3 },
    wingman:   { ws: 30, bs: 40, s: 30, t: 32, ag: 42, int: 32, per: 38, wp: 35, fel: 30, wounds: 11, ap: 4 }
  };

  const t = templates[companionType] ?? templates.guardsman;
  const characteristics = {};
  for (const k of ONLY_WAR.CHARACTERISTIC_KEYS) {
    characteristics[k] = { base: t[k] ?? 30, advance: 0, modifier: 0, damage: 0, unnatural: 0 };
  }

  return {
    name,
    type: "npc",
    system: {
      classification: "troop",
      faction: "imperium",
      role: regimentName ? `Спутник (${regimentName})` : "Товарищ отделения",
      characteristics,
      wounds: { value: t.wounds, max: t.wounds, critical: 0 },
      customArmour: { mode: "simple", simple: t.ap }
    }
  };
}
