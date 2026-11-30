/**
 * Stage 12 — Interactive Spinward Front Campaign Atlas (`Chapters XI–XII`).
 * Ready-to-apply planetary, environmental, and front-line Logistics presets for all canonical Spinward warzones!
 */

export const SPINWARD_WORLDS = Object.freeze({
  kulth: {
    name: "Культ (Kulth)",
    subtitle: "Вечная позиционная война в руинах и траншеях",
    enemyFaction: "secessionist",
    biomeKey: "noMansLand",
    gravity: "normal",
    hazard: "none",
    frontLogisticsMod: 0,
    operationType: "defense",
    briefing: "Десятилетия окопной мясорубки между Астра Милитарум, Северовым Доминатом и дикими племенами орков."
  },
  avitohol: {
    name: "Авитохол (Avitohol)",
    subtitle: "Выжженные степи Вааагх! Гримтуфа",
    enemyFaction: "ork",
    biomeKey: "forestRoad",
    gravity: "normal",
    hazard: "extremeHeat",
    frontLogisticsMod: -10,
    operationType: "assault",
    briefing: "Мобильные танковые и кавалерийские сражения против неисчислимых орочьих полчищ Гримтуфа."
  },
  enkidu: {
    name: "Энкиду (Enkidu)",
    subtitle: "Вулканический пепельный мир смерти",
    enemyFaction: "chaos",
    biomeKey: "manufactorum",
    gravity: "high",
    hazard: "toxic",
    frontLogisticsMod: -20,
    operationType: "sabotage",
    briefing: "Высокая гравитация, ядовитый серный пепел и еретические ячейки в недрах геотермальных кузниц."
  },
  kalf: {
    name: "Кальф (Kalf)",
    subtitle: "Пустынный фронт и налёты «Детей Шипов»",
    enemyFaction: "eldar",
    biomeKey: "landingPad",
    gravity: "normal",
    hazard: "extremeHeat",
    frontLogisticsMod: 0,
    operationType: "recon",
    briefing: "Молниеносные рейды кабалов Друкари из Паутины по линиям снабжения Имперской Гвардии."
  },
  severanHeartland: {
    name: "Северов Доминат (Severan Dominate)",
    subtitle: "Укреплённые миры герцога Севера XIII",
    enemyFaction: "secessionist",
    biomeKey: "hiveRuins",
    gravity: "normal",
    hazard: "none",
    frontLogisticsMod: -10,
    operationType: "assault",
    briefing: "Городские бои против регулярных легионов Домината, вооружённых по стандартам Муниторума."
  },
  grimtoofCrusade: {
    name: "Орбитальный рубеж Гримтуфа",
    subtitle: "Абордаж орочьих скитальцев и пустотных станций",
    enemyFaction: "ork",
    biomeKey: "zoneMortalis",
    gravity: "low",
    hazard: "vacuum",
    frontLogisticsMod: -20,
    operationType: "assault",
    briefing: "Штурм тесных коридоров Зоны Морталис в условиях низкой гравитации и разгерметизации."
  },
  thornsShadow: {
    name: "Сумеречные джунгли Шипов",
    subtitle: "Охотничьи угодья кабала Детей Шипов",
    enemyFaction: "eldar",
    biomeKey: "jungleDeathworld",
    gravity: "normal",
    hazard: "toxic",
    frontLogisticsMod: -15,
    operationType: "recon",
    briefing: "Смертоносные засады ксеносов под пологом биолюминесцентных хищных джунглей."
  }
});

/**
 * Apply a Spinward Front world preset to an active Scene & Regiment Actor!
 */
export async function applySpinwardWorldPreset(worldKey = "kulth", { scene = null, regiment = null } = {}) {
  const preset = SPINWARD_WORLDS[worldKey] ?? SPINWARD_WORLDS.kulth;

  if (scene?.setFlag) {
    await scene.setFlag("only-war", "gravity", preset.gravity);
    await scene.setFlag("only-war", "hazard", preset.hazard);
    await scene.setFlag("only-war", "spinwardWorld", worldKey);
  }

  if (regiment?.update) {
    await regiment.update({
      "system.logistics.frontConditionMod": preset.frontLogisticsMod,
      "system.activeOperation.codeName": preset.name.toUpperCase(),
      "system.activeOperation.operationType": preset.operationType,
      "system.activeOperation.primaryObjective": preset.briefing
    });
  }

  return preset;
}
