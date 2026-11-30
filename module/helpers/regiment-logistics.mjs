import { computeLogisticsTarget } from "./combat-rules.mjs";
import { evaluateD100 } from "./rules.mjs";

/**
 * Stage 10 — Regiment, Munitorum, Frontline Economy, Field Camp, Infirmary, Social &
 * Operation Architect / High Command / Vox-Net Engine (`regiment-logistics.mjs`).
 */

export const FRONT_CONDITIONS_TABLE_6_4 = Object.freeze({
  encircled: -30,
  losingHeavily: -20,
  losing: -10,
  contested: 0,
  winning: 10,
  securedSupply: 20,
  RearDepot: 30
});

export const TIME_AT_FRONT_TABLE_6_5 = Object.freeze({
  justDeployed: -10,
  weeksToMonths: 0,
  monthsToYear: 10,
  overYearVeteran: 20,
  forgottenGarrison: 30
});

export const MUNITORUM_MISHAPS = Object.freeze([
  { key: "wrongCaliber", summary: "Присланы ящики батарей и лент не того калибра (требуется обмен у маркитанта)." },
  { key: "dressBoots", summary: "Вместо боевого снаряжения доставлены 200 пар левых парадных сапог и гуталин." },
  { key: "corpseStarch", summary: "Контейнер просроченного трупного крахмала 80-летней выдержки." },
  { key: "unprimedOrdnance", summary: "Боеприпасы без взрывателей — требуется проверка Техпользования перед боем." },
  { key: "auditorInspection", summary: "Запрос привлёк внимание ревизора Департаменто Муниторум (−5 к Доверию Интенданта)." }
]);

/**
 * Evaluate a 1-Click Munitorum Requisition roll with Front Conditions, Time at Front,
 * Quartermaster Standing, Barter bonus, Favoured Weapon bonus, and Bureaucratic Mishaps on failed doubles!
 */
export function evaluateMunitorumRequisition({
  baseLogistics = 20,
  frontConditionKey = "contested",
  timeAtFrontKey = "weeksToMonths",
  quartermasterStanding = 0,
  availability = "scarce",
  craftsmanship = "common",
  isFavouredWeapon = false,
  barterCount = 0,
  d100Roll = 35
} = {}) {
  const frontMod = FRONT_CONDITIONS_TABLE_6_4[frontConditionKey] ?? 0;
  const timeMod = TIME_AT_FRONT_TABLE_6_5[timeAtFrontKey] ?? 0;
  const standingMod = Math.trunc(quartermasterStanding / 2);
  const barterMod = Math.min(30, Math.max(0, barterCount) * 5);

  const calc = computeLogisticsTarget({
    effectiveLogisticsRating: baseLogistics,
    availability,
    craftsmanship,
    isFavoured: isFavouredWeapon,
    situationalMod: frontMod + timeMod + standingMod + barterMod
  });

  const outcome = evaluateD100(d100Roll, calc.effectiveTarget);
  const isDoubles = d100Roll < 100 && d100Roll >= 11 && (d100Roll % 11 === 0);
  const mishap = (!outcome.success && isDoubles)
    ? MUNITORUM_MISHAPS[Math.floor((d100Roll / 11 - 1) % MUNITORUM_MISHAPS.length)]
    : null;

  const quantityIssued = outcome.success ? Math.max(1, 1 + Math.floor((outcome.dos - 1) / 2)) : 0;

  return {
    effectiveTarget: calc.effectiveTarget,
    success: outcome.success,
    dos: outcome.dos,
    dof: outcome.dof,
    quantityIssued,
    mishap
  };
}

/**
 * Canonical Imperial Guard Medals & Ribbons (Core p. 152 & *Shield of Humanity*).
 */
export const IMPERIAL_MEDALS = Object.freeze({
  crimsonSkull: {
    name: "Багровый Череп",
    summary: "За выживание после тяжелейшего ранения (+5 к Выносливости против смерти и кровотечения).",
    changes: [{ key: "system.characteristics.t.modifier", type: "add", value: 5 }]
  },
  eagleOrdinary: {
    name: "Знак Орла",
    summary: "За безупречное исполнение приказа под огнём (+5 к Командованию и Обаянию среди гвардейцев).",
    changes: [{ key: "system.characteristics.fel.modifier", type: "add", value: 5 }]
  },
  macharianCross: {
    name: "Крест Махария",
    summary: "За блестящую тактическую инициативу (+10 к Логистике и Командованию).",
    changes: [{ key: "system.characteristics.int.modifier", type: "add", value: 5 }]
  },
  medallionCrimson: {
    name: "Алый Медальон",
    summary: "За несгибаемую стойкость (+10 против Страха и Подавления).",
    changes: [{ key: "system.characteristics.wp.modifier", type: "add", value: 5 }]
  },
  tripleSkull: {
    name: "Тройной Череп",
    summary: "Единственному уцелевшему из отделения (+10 к Запугиванию и Силе Воли).",
    changes: [{ key: "system.characteristics.wp.modifier", type: "add", value: 10 }]
  }
});

const COMRADE_NAMES = [
  "Рядовой Корвус Вейн",
  "Рядовой Маркус Дрейк",
  "Рядовая Елена Каск",
  "Рядовой Титус Грей",
  "Рядовой Гектор Восс",
  "Рядовая Мира Стерн",
  "Рядовой Луций Краун",
  "Рядовой Варн Хеллер",
  "Рядовая Клара Холт",
  "Рядовой Себастьян Рорк"
];

const COMRADE_DEMEANOURS = [
  "Суеверный фаталист",
  "Окопный шутник",
  "Набожный ревнитель",
  "Мрачный ветеран",
  "Жадный барахольщик",
  "Бесстрашный новобранец",
  "Вечно жующий паёк",
  "Холодный расчётливый стрелок",
  "Паникёр с золотыми руками",
  "Верный телохранитель"
];

/**
 * Generate a fresh named Imperial Guard Replacement Comrade and memorialize the fallen Comrade!
 */
export function generateReplacementComrade({
  fallenName = "Неизвестный гвардеец",
  causeOfDeath = "Пал за Императора",
  missionName = "Текущая операция",
  indexSeed = 0
} = {}) {
  const idx = Math.abs(Math.trunc(Number(indexSeed))) % COMRADE_NAMES.length;
  return {
    casualtyEntry: {
      name: fallenName,
      role: "Товарищ",
      causeOfDeath,
      mission: missionName
    },
    replacement: {
      hasComrade: true,
      name: COMRADE_NAMES[idx],
      demeanour: COMRADE_DEMEANOURS[idx],
      state: "healthy",
      cohesion: true
    }
  };
}

/**
 * Resolve a round of Trench Gambling (Tarot / Dice / Regicide) with Stakes & Cheating Gear!
 */
export function resolveTrenchGamblingRound({
  playerTarget = 45,
  playerRoll = 28,
  houseTarget = 40,
  houseRoll = 52,
  stakeScrip = 10,
  usingCheatingGear = false,
  sentryAwarenessRoll = 65,
  sentryAwarenessTarget = 35
} = {}) {
  const cheatBonus = usingCheatingGear ? 15 : 0;
  const caughtCheating = usingCheatingGear && sentryAwarenessRoll <= sentryAwarenessTarget;
  if (caughtCheating) {
    return {
      won: false,
      caughtCheating: true,
      scripDelta: -stakeScrip * 2
    };
  }

  const pEval = evaluateD100(playerRoll, Math.min(100, playerTarget + cheatBonus));
  const hEval = evaluateD100(houseRoll, houseTarget);
  const pScore = (pEval.success ? 10 : 0) + pEval.dos - pEval.dof;
  const hScore = (hEval.success ? 10 : 0) + hEval.dos - hEval.dof;
  const won = pScore > hScore;

  return {
    won,
    caughtCheating: false,
    scripDelta: won ? stakeScrip : -stakeScrip
  };
}

/**
 * Resolve a Daily March / Forced March (*Core Table 1-5* & *Shield of Humanity*):
 * Computes kilometers marched, deducts rations (`1` day), and checks Forced March Fatigue!
 */
export function resolveDailyMarch({
  hoursMarched = 8,
  baseAgBonus = 3,
  terrainMultiplier = 1.0,
  navigationSuccess = true,
  currentRationsDays = 7,
  toughnessRoll = 40,
  toughnessTotal = 35
} = {}) {
  const speedKmPerHour = Math.max(2, (baseAgBonus + 1) * terrainMultiplier * (navigationSuccess ? 1.0 : 0.6));
  const distanceKm = Math.round(hoursMarched * speedKmPerHour * 10) / 10;
  const isForcedMarch = hoursMarched > 8;
  const fatigueInflicted = isForcedMarch && toughnessRoll > toughnessTotal ? Math.max(1, hoursMarched - 8) : 0;
  const nextRationsDays = Math.max(0, currentRationsDays - 1);
  const starvationFatigue = currentRationsDays <= 0 ? 1 : 0;

  return {
    distanceKm,
    isForcedMarch,
    nextRationsDays,
    fatigueInflicted: fatigueInflicted + starvationFatigue
  };
}

/**
 * Resolve Night Watch & Ratling Field Kitchen rest cycle!
 */
export function resolveNightWatchAndRest({
  sentryTarget = 45,
  sentryRoll = 30,
  hasRatlingChef = false,
  chefSuccess = false
} = {}) {
  const ambushSpotted = sentryRoll <= sentryTarget;
  const fatigueRecovered = 1 + (hasRatlingChef && chefSuccess ? 1 : 0);
  const moraleBonus = hasRatlingChef && chefSuccess ? 5 : 0;
  return {
    ambushSpotted,
    fatigueRecovered,
    moraleBonus
  };
}

/**
 * Resolve Field Infirmary Care & Ammo Modification Crafting!
 */
export function resolveInfirmaryCare({
  daysRested = 1,
  medicaeSuccess = true,
  medicaeDoS = 2,
  intBonus = 4,
  isHeavilyDamaged = false
} = {}) {
  const baseHeal = isHeavilyDamaged ? 1 : Math.max(1, daysRested * 2);
  const medicaeHeal = medicaeSuccess ? intBonus + Math.max(0, medicaeDoS - 1) : 0;
  return {
    woundsHealed: baseHeal + medicaeHeal
  };
}

export function resolveAmmoModification({
  armourerSuccess = true,
  dos = 2,
  availableStandardClips = 3,
  targetSpecialType = "manStopper"
} = {}) {
  if (!armourerSuccess || availableStandardClips <= 0) {
    return { convertedClips: 0, specialType: targetSpecialType };
  }
  const converted = Math.min(availableStandardClips, Math.max(1, dos));
  return {
    convertedClips: converted,
    specialType: targetSpecialType
  };
}

/**
 * Interactive Social Disposition & Interrogation 5-Step Tracker.
 */
export const DISPOSITION_STEPS = Object.freeze(["hostile", "unfriendly", "neutral", "friendly", "aligned"]);

export function shiftSocialDisposition(currentStep = "neutral", netDoS = 1) {
  const curIdx = Math.max(0, DISPOSITION_STEPS.indexOf(currentStep));
  const delta = netDoS >= 2 ? 2 : (netDoS >= 1 ? 1 : (netDoS <= -2 ? -2 : (netDoS < 0 ? -1 : 0)));
  const nextIdx = Math.max(0, Math.min(DISPOSITION_STEPS.length - 1, curIdx + delta));
  return {
    previous: DISPOSITION_STEPS[curIdx],
    next: DISPOSITION_STEPS[nextIdx],
    interactionBonus: (nextIdx - 2) * 10
  };
}

/**
 * Operation Architect — Procedural & Custom Imperial Guard Operational Order Generator!
 */
const OP_TEMPLATES = Object.freeze({
  assault: {
    codeNames: ["ЖЕЛЕЗНЫЙ МОЛОТ", "БАГРОВЫЙ РАССВЕТ", "ГНЕВ МАХАРИЯ"],
    primary: "Штурмовать и зачистить укреплённый узел обороны противника в секторе Прорыв-4.",
    secondary: "Захватить вражеский вокс-шифратор и удержать высоту до подхода основных сил роты.",
    complication: "Внезапный контрудар бронегруппы врага с правого фланга."
  },
  recon: {
    codeNames: ["ТИХИЙ АВГУР", "СЕРАЯ ТЕНЬ", "ОКО ЯСТРЕБА"],
    primary: "Провести скрытую разведку квадрата 17-Бета и вскрыть позиции вражеской артиллерии.",
    secondary: "Взять живым офицера связи противника без подъёма общей тревоги.",
    complication: "Плотный прометиевый смог и блуждающие дозоры гончих."
  },
  defense: {
    codeNames: ["НЕСОКРУШИМЫЙ БАСТИОН", "СТЕНА ВЕРЫ", "ПОСЛЕДНИЙ РУБЕЖ"],
    primary: "Удержать переправу и ДОТ №9 в течение 12 часов против превосходящих сил врага.",
    secondary: "Обеспечить эвакуацию раненых и сохранить минимум 50% боезапаса тяжёлых орудий.",
    complication: "Подрыв линии связи саботажниками противника."
  },
  sabotage: {
    codeNames: ["ПЕПЕЛЬНЫЙ КЛИНОК", "ГРОМ В ТЫЛУ", "ЧЁРНЫЙ ЗАРЯД"],
    primary: "Проникнуть в тыл противника и подорвать топливные хранилища прометия.",
    secondary: "Отключить генератор пустотного щита перед началом артподготовки полка.",
    complication: "Смена караулов усилена боевыми сервиторами."
  }
});

const SECRET_DIRECTIVES = Object.freeze({
  commissar: "ДИРЕКТИВА КОМИССАРИАТА: При первых признаках паники или отступления соседнего взвода — принять командование на себя любой ценой.",
  psyker: "ДИРЕКТИВА СХОЛАСТИКА ПСАЙКАНА: Зафиксировать источник аномального эха Варпа в районе цели и не допустить контакта рядовых с артефактом.",
  techPriest: "ДИРЕКТИВА ОМНИССИИ: Изъять неповреждённое ядро данных древнего когитатора прежде, чем сапёры подорвут объект.",
  sergeant: "ПРИКАЗ ШТАБА РОТЫ: Сохранить жизнь приданного специалиста даже ценой потери трофейной техники."
});

export function generateOperationalOrder({
  operationType = "assault",
  recipientRole = "commissar",
  intelAccuracy = 75,
  hoursRemaining = 24,
  seed = 0
} = {}) {
  const tpl = OP_TEMPLATES[operationType] ?? OP_TEMPLATES.assault;
  const codeName = tpl.codeNames[Math.abs(seed) % tpl.codeNames.length];
  return {
    codeName,
    operationType,
    primaryObjective: tpl.primary,
    secondaryObjective: tpl.secondary,
    secretDirective: SECRET_DIRECTIVES[recipientRole] ?? SECRET_DIRECTIVES.sergeant,
    secretRecipientRole: recipientRole,
    intelAccuracy,
    hoursRemaining,
    complication: tpl.complication
  };
}

/**
 * Vox-Dispatch Static Interference Garbler & Tech-Use Decryption!
 */
export function garbleVoxTransmission(plainText = "", interferencePercent = 35) {
  if (!plainText || interferencePercent <= 0) return plainText;
  const words = plainText.split(/\s+/);
  const ratio = Math.max(0, Math.min(90, interferencePercent)) / 100;
  return words
    .map((w, idx) => {
      const hash = ((idx + 1) * 37 + w.length * 13) % 100;
      return (hash / 100) < ratio ? "…[ПОМЕХИ ВОКС-КАНАЛА]…" : w;
    })
    .join(" ");
}

/**
 * High Command Radio Support Requests (*Artillery, CAS, Supply Drop, Medevac, Armour*).
 */
export const HIGH_COMMAND_SUPPORTS = Object.freeze({
  earthshakerBarrage: {
    label: "Артналёт батареи «Сотрясатель»",
    difficultyMod: -10,
    blastRadius: 10,
    shells: 3,
    damageFormula: "4d10+10",
    penetration: 8
  },
  mortarSmoke: {
    label: "Дымовая завеса ротных миномётов",
    difficultyMod: 10,
    blastRadius: 8,
    shells: 3,
    damageFormula: "0",
    penetration: 0
  },
  valkyrieStrike: {
    label: "Штурмовка «Валькирии» (НУРС)",
    difficultyMod: 0,
    blastRadius: 6,
    shells: 2,
    damageFormula: "3d10+6",
    penetration: 4
  },
  supplyDrop: {
    label: "Парашютный сброс контейнера БК и медикаментов",
    difficultyMod: 0,
    blastRadius: 0,
    shells: 0,
    grantsAmmoAndMedicae: true
  },
  medevac: {
    label: "Экстренная медэвакуация «Валькирией»",
    difficultyMod: -10,
    blastRadius: 0,
    shells: 0,
    evacuatesCriticals: true
  }
});

export function evaluateSupportRequest({
  supportKey = "earthshakerBarrage",
  commanderStanding = 0,
  commandTarget = 45,
  hasVoxCaster = true,
  d100Roll = 32
} = {}) {
  const sup = HIGH_COMMAND_SUPPORTS[supportKey] ?? HIGH_COMMAND_SUPPORTS.earthshakerBarrage;
  const voxMod = hasVoxCaster ? 20 : -20;
  const standingMod = Math.trunc(commanderStanding / 2);
  const effectiveTarget = Math.max(1, Math.min(100, commandTarget + sup.difficultyMod + voxMod + standingMod));
  const outcome = evaluateD100(d100Roll, effectiveTarget);

  return {
    approved: outcome.success,
    effectiveTarget,
    dos: outcome.dos,
    arrivalRounds: outcome.success ? Math.max(1, 3 - Math.floor(outcome.dos / 2)) : null,
    supportProfile: sup
  };
}

/**
 * After-Action Debrief (`Послебоевой Рапорт Полковнику`):
 * Batch computes XP, Pay (Thrones/Scrip), Command Standing deltas, and Logistics adjustments!
 */
export function computeAfterActionDebrief({
  primaryCompleted = true,
  secondaryCompleted = false,
  secretCompleted = false,
  casualtiesCount = 0,
  vehiclesLost = 0,
  reportTone = "honest", // "honest" | "embellished" | "excuses"
  socialNetDoS = 1
} = {}) {
  let xpAward = (primaryCompleted ? 300 : 100) + (secondaryCompleted ? 100 : 0) + (secretCompleted ? 100 : 0);
  let scripAward = (primaryCompleted ? 25 : 5) + (secondaryCompleted ? 15 : 0);
  let commanderDelta = (primaryCompleted ? 10 : -15) + (secondaryCompleted ? 5 : 0) - casualtiesCount * 2;
  let quartermasterDelta = -vehiclesLost * 15 + (vehiclesLost === 0 ? 5 : 0);
  let commissarDelta = reportTone === "honest" ? 5 : (socialNetDoS >= 1 ? 0 : -15);

  if (reportTone === "embellished") {
    if (socialNetDoS >= 1) {
      commanderDelta += 5;
      scripAward += 10;
    } else {
      commanderDelta -= 10;
    }
  }

  const logisticsModDelta = primaryCompleted ? 5 : -10;

  return {
    xpAward,
    scripAward,
    commanderDelta,
    quartermasterDelta,
    commissarDelta,
    logisticsModDelta
  };
}
