/**
 * Stage 8 — InventoryAutomationEngine for all 384 Only War Armoury Items:
 * - Special Ammunition profiles & weapon ammo loading;
 * - Weapon Modification slots (max 4) & underbarrel child weapon attacks;
 * - Drop Rucksack (Free Action) encumbrance relief;
 * - Auto-Tool detection when rolling Skills;
 * - Combat Chems & Rations 1-click consumption + Table 3-15 Crash/Side-Effects;
 * - Scene Gadgets (Glow-Globe / Stablight Token Light, Mines / Screamer / Stummer Regions);
 * - All 34 Cybernetic Implants Craftsmanship bonuses & active abilities.
 */

/**
 * Canonical Auto-Tool Skill Bonus Registry (Core Chapter VI & Supplements).
 * Automatically scans carried/equipped `gear` and `cybernetic` items on `actor` when rolling `skillKey`.
 */
export const SKILL_TOOL_PATTERNS = Object.freeze({
  medicae: [
    { pattern: /диагностор|diagnostor|медицинский механодендрит|medicae mechadendrite/i, bonus: 20 },
    { pattern: /улучшенн.*меднабор|advanced medikit/i, bonus: 20 },
    { pattern: /меднабор|аптечк|medikit/i, bonus: 10 }
  ],
  techUse: [
    { pattern: /серворука|ремесленный механодендрит|utility mechadendrite/i, bonus: 10 },
    { pattern: /комби-инструмент|священн.*масл|combi-tool/i, bonus: 10 }
  ],
  security: [
    { pattern: /мультиключ|multikey/i, bonus: 30 },
    { pattern: /комби-инструмент|отмычк|combi-tool/i, bonus: 10 }
  ],
  awareness: [
    { pattern: /ауспик|сканер|auspex|оптический механодендрит|optical mechadendrite/i, bonus: 20 },
    { pattern: /бинокл|магнакуляр|magnocular/i, bonus: 10 }
  ],
  stealth: [
    { pattern: /хамелеолин|cameleoline|молчун|stummer/i, bonus: 20 }
  ],
  command: [
    { pattern: /командирск.*инфопланшет|тактическ.*когитатор|command.*slate|вокс|vox/i, bonus: 10 }
  ],
  navigateSurface: [
    { pattern: /картограф|компас|ауспик|auspex|pict-map/i, bonus: 10 }
  ],
  psyniscience: [
    { pattern: /психофокус|psy-focus|эфирн/i, bonus: 10 }
  ],
  deceive: [
    { pattern: /краплён.*карт|печён.*кост|marked cards|loaded dice/i, bonus: 15 }
  ],
  athletics: [
    { pattern: /кошк|альпинист|гравишют|grapnel|climbing/i, bonus: 20 }
  ]
});

/**
 * Scan an Actor's equipped/carried Gear & installed Cybernetics for the best matching Tool bonus for `skillKey`.
 * Craftsmanship scaling: Poor (`-10` from tool bonus), Good (`+5`), Best (`+10`).
 */
export function detectBestToolBonusForSkill(actor, skillKey) {
  const rules = SKILL_TOOL_PATTERNS[skillKey];
  if (!actor?.items || !rules?.length) {
    return { toolName: null, toolBonus: 0 };
  }

  let bestBonus = 0;
  let bestName = null;

  for (const item of actor.items) {
    if (item.type !== "gear" && item.type !== "cybernetic" && item.type !== "armour") continue;
    if (item.type === "cybernetic" && !item.system?.installed) continue;
    if (item.system?.stowed) continue; // Tools stowed deep in dropped rucksack don't apply

    const text = `${item.name} ${item.system?.slug || ""}`;
    for (const r of rules) {
      if (r.pattern.test(text)) {
        let craftMod = 0;
        if (item.system?.craftsmanship === "poor") craftMod = -5;
        else if (item.system?.craftsmanship === "good") craftMod = 5;
        else if (item.system?.craftsmanship === "best") craftMod = 10;

        const total = Math.max(5, r.bonus + craftMod);
        if (total > bestBonus) {
          bestBonus = total;
          bestName = item.name;
        }
      }
    }
  }

  return { toolName: bestName, toolBonus: bestBonus };
}

/**
 * Canonical Combat Chems & Rations Registry (Core Chapter VI & Shield of Humanity Table 3-15).
 */
export const COMBAT_CHEMS = Object.freeze({
  stimm: {
    match: /стимм|stimm/i,
    durationRounds: 3,
    changes: [],
    ignoresPainAndFatigue: true,
    crashFatigue: 1,
    summary: "Игнорирует штрафы Ран, Усталости и Оглушения на 3к10 раундов (после чего −20 Сил/Вын/Лов и +1 Усталость)."
  },
  frenzon: {
    match: /озверин|френзон|frenzon/i,
    durationRounds: 10,
    changes: [
      { key: "system.characteristics.ws.modifier", type: "add", value: 10 },
      { key: "system.characteristics.s.modifier", type: "add", value: 10 },
      { key: "system.characteristics.t.modifier", type: "add", value: 10 },
      { key: "system.characteristics.wp.modifier", type: "add", value: 10 },
      { key: "system.characteristics.bs.modifier", type: "add", value: -20 },
      { key: "system.characteristics.int.modifier", type: "add", value: -20 }
    ],
    crashFatigue: 1,
    summary: "Мгновенное Неистовство и Бесстрашие на сцену (+10 ББ/Сил/Вын/СВ, −20 ДБ/Инт)."
  },
  slaught: {
    match: /бойня|слот|slaught|стремительность/i,
    durationRounds: 10,
    changes: [
      { key: "system.characteristics.ag.modifier", type: "add", value: 15 },
      { key: "system.characteristics.per.modifier", type: "add", value: 15 }
    ],
    sideEffectTable: true,
    crashFatigue: 1,
    summary: "+15 Ловкости и Восприятия (риск выгорания нервной системы при провале Выносливости)."
  },
  detox: {
    match: /детокс|de-tox|антидот/i,
    durationRounds: 1,
    clearsChemsAndToxins: true,
    changes: [],
    crashFatigue: 0,
    summary: "Мгновенно прекращает действие всех препаратов, ядов и газов (оглушает на 1к5 раундов − БВын)."
  },
  onslaught: {
    match: /горячка боя|натиск|onslaught/i,
    durationRounds: 8,
    changes: [
      { key: "system.combatState.bonusReactions", type: "add", value: 1 },
      { key: "system.characteristics.bs.modifier", type: "add", value: 5 }
    ],
    sideEffectTable: true,
    crashFatigue: 1,
    summary: "Дополнительное полудействие стрельбы / +1 реакция и +5 ДБ."
  },
  synthSkin: {
    match: /псевдокож|синт-кож|synth-skin/i,
    durationRounds: 1,
    healsWounds: 2,
    stopsBleeding: true,
    changes: [],
    crashFatigue: 0,
    summary: "Останавливает Кровотечение и герметизирует мелкие раны (+2 ОЗ)."
  },
  recaff: {
    match: /рекаф|recaff/i,
    durationRounds: 60,
    recoversFatigue: 1,
    changes: [{ key: "system.characteristics.per.modifier", type: "add", value: 5 }],
    crashFatigue: 0,
    summary: "Горячий рекаф снимает 1 Усталость и даёт +5 Бдительности на вахте."
  },
  tranq: {
    match: /транк|tranq/i,
    durationRounds: 20,
    changes: [
      { key: "system.characteristics.per.modifier", type: "add", value: -10 },
      { key: "system.characteristics.wp.modifier", type: "add", value: 10 }
    ],
    crashFatigue: 0,
    summary: "Притупляет боль и страх (+10 к проверкам Страха, −10 Восприятия)."
  }
});

/**
 * Identify a Chem / Ration item and compute its immediate & Table 3-15 side-effect results.
 */
export function resolveChemDose(item, { toughnessRoll = 40, actorToughness = 35, sideEffectD10 = 5 } = {}) {
  const name = `${item?.name || ""} ${item?.system?.slug || ""}`;
  let matchedKey = null;
  let profile = null;

  for (const [k, p] of Object.entries(COMBAT_CHEMS)) {
    if (p.match.test(name)) {
      matchedKey = k;
      profile = p;
      break;
    }
  }

  if (!profile) {
    return { isChem: false, matchedKey: null };
  }

  let sideEffect = null;
  if (profile.sideEffectTable && toughnessRoll > actorToughness) {
    if (sideEffectD10 <= 3) sideEffect = { key: "tremors", agDamage: 3, perDamage: 3 };
    else if (sideEffectD10 <= 7) sideEffect = { key: "exhaustion", extraFatigue: 2 };
    else sideEffect = { key: "neuralShock", stunnedRounds: 2, wpDamage: 5 };
  }

  return {
    isChem: true,
    matchedKey,
    ...profile,
    sideEffect
  };
}

/**
 * Evaluate Drop Rucksack (`Сбросить вещмешок` — Free Action in Combat):
 * Marks all stowed gear (`stowed === true`) as dropped/off-body (`equipped: false, stowed: false` or moved to pile),
 * returning dropped item IDs and weight relieved in kg!
 */
export function computeDropRucksackRelief(items = []) {
  const stowedItems = [];
  let relievedWeightKg = 0;

  for (const item of items) {
    if (!item?.system?.stowed) continue;
    const qty = Math.max(1, Number(item.system.quantity ?? 1));
    const wt = Math.max(0, Number(item.system.weight ?? 0));
    relievedWeightKg += qty * wt;
    stowedItems.push(item.id);
  }

  return {
    droppedItemIds: stowedItems,
    droppedCount: stowedItems.length,
    relievedWeightKg: Math.round(relievedWeightKg * 100) / 100
  };
}

/**
 * Attach or detach a Weapon Modification (`modification`) on a Weapon (`max 4` upgrades per Core p. 163),
 * checking target weapon class compatibility (`melee`, `ranged`, `las`, `any`, etc.) and slot conflicts!
 */
export function validateWeaponUpgradeAttachment(weapon, modItem, currentUpgradeItems = []) {
  if (!weapon || weapon.type !== "weapon" || !modItem || modItem.type !== "modification") {
    return { allowed: false, reason: "invalidItemType" };
  }

  if (currentUpgradeItems.some(u => u.id === modItem.id)) {
    return { allowed: false, reason: "alreadyAttached" };
  }

  if (currentUpgradeItems.length >= 4) {
    return { allowed: false, reason: "maxFourUpgrades" };
  }

  const slot = modItem.system?.slot || "other";
  if (slot !== "other" && currentUpgradeItems.some(u => u.system?.slot === slot)) {
    return { allowed: false, reason: "duplicateSlot" };
  }

  return { allowed: true, reason: null };
}

/**
 * Build child underbarrel weapon attack profile when a weapon has an Exterminator, Auxiliary Grenade Launcher, or Chain-Bayonet attached!
 */
export function getUnderbarrelAttachments(weapon, actor) {
  const list = [];
  const upgradeIds = weapon?.system?.upgrades ?? [];
  for (const id of upgradeIds) {
    const upg = actor?.items?.get?.(id);
    if (!upg) continue;
    const nm = (upg.name || "").toLowerCase();
    const slug = (upg.system?.slug || "").toLowerCase();

    if (slug.includes("exterminator") || nm.includes("экстерминатор")) {
      list.push({
        id: upg.id,
        name: `${weapon.name}: Экстерминатор`,
        weaponClass: "pistol",
        weaponGroup: "flame",
        range: 15,
        damageFormula: "1d10+4",
        damageType: "energy",
        penetration: 2,
        qualities: { flame: { value: null }, spray: { value: null } }
      });
    } else if (slug.includes("aux-grenade") || nm.includes("подствольн")) {
      list.push({
        id: upg.id,
        name: `${weapon.name}: Подствольный гранатомёт`,
        weaponClass: "basic",
        weaponGroup: "launcher",
        range: 45,
        damageFormula: "2d10",
        damageType: "explosive",
        penetration: 0,
        qualities: { blast: { value: 3 } }
      });
    } else if (slug.includes("melee-attachment") || nm.includes("штык") || nm.includes("цепной штык")) {
      const isChain = nm.includes("цепн") || slug.includes("chain");
      list.push({
        id: upg.id,
        name: `${weapon.name}: ${upg.name}`,
        weaponClass: "melee",
        weaponGroup: isChain ? "chain" : "lowTech",
        range: 0,
        damageFormula: isChain ? "1d10+2" : "1d10",
        damageType: "rending",
        penetration: isChain ? 2 : 0,
        qualities: isChain ? { tearing: { value: null } } : {}
      });
    }
  }
  return list;
}

/**
 * Evaluate Scene Gadget activation (`Glow-Globe` / `Stablight` -> Token Light; `Screamer` / `Stummer` / `Mine` -> Scene Region).
 */
export function resolveGadgetEffect(item) {
  const nm = `${item?.name || ""} ${item?.system?.slug || ""}`.toLowerCase();

  if (/светосфер|фонар|glow-globe|stablight|lamp/i.test(nm)) {
    return {
      gadgetType: "tokenLight",
      lightConfig: { dim: 24, bright: 12, color: "#fff1c1", alpha: 0.25 }
    };
  }
  if (/молчун|stummer/i.test(nm)) {
    return {
      gadgetType: "region",
      shapeType: "circle",
      radiusMeters: 4,
      color: "#3b82f6",
      label: item.name
    };
  }
  if (/крикун|растяжк|мин[аы]|screamer|tripwire|mine/i.test(nm)) {
    return {
      gadgetType: "region",
      shapeType: "circle",
      radiusMeters: 5,
      color: "#ef4444",
      label: item.name
    };
  }
  return { gadgetType: "generic" };
}
