import { ONLY_WAR } from "../config.mjs";

/**
 * Stage 8 — TalentAutomationEngine for all 225 Only War Talents (Core + Hammer + Shield + Brothers).
 * Classifies every canonical Talent slug into Tier A (passive 0-click), Tier B (triggered 1-click / toggle),
 * or Tier C (smart contextual specialization chip), and computes deterministic roll/damage/soak modifiers.
 */

export const TALENT_TRIGGERS = Object.freeze({
  blademaster: { label: "Мастер клинков (переброс промаха ББ 1/раунд)", action: "reaction", kind: "rerollMelee" },
  "counter-attack": { label: "Контратака (ответный удар −20 после парирования)", action: "free", kind: "counterAttack" },
  "iron-jaw": { label: "Железная челюсть (тест Выносливости против Оглушения)", action: "free", kind: "resistStun" },
  "deflect-shot": { label: "Отразить стрелу (парирование примитивных/лаз-выстрелов)", action: "reaction", kind: "parryShot" },
  "warp-lock": { label: "Варп-блок (игнорировать Феномен Варпа ценой 1к5 урона)", action: "free", kind: "ignorePhenomena" },
  "h-saviour": { label: "Спаситель (принять удар за союзника в 2 м)", action: "reaction", kind: "interceptHit" },
  "h-dont-you-die-on-me": { label: "Только попробуй сдохнуть! (стабилизация умирающего)", action: "half", kind: "stabilizeAlly" },
  frenzy: { label: "Неистовство (+10 ББ/Сил/Вын/СВ, −20 ДБ/Инт)", action: "full", kind: "toggleFrenzy" },
  "battle-rage": { label: "Боевая ярость (Парирование в Неистовстве)", action: "passive", kind: "frenzyParry" },
  "luminen-shock": { label: "Светоносный удар (1к10+БВын Энерг. ББ, +1 Усталость)", action: "half", kind: "luminenShock" },
  "luminen-blast": { label: "Светоносный разряд (1к10+2×БВын Энерг. 10м, +1 Усталость)", action: "half", kind: "luminenBlast" },
  prosanguine: { label: "Просангвинация (Техпользование: исцелить 1к5 ран)", action: "full", kind: "prosanguine" },
  "sh-restorative-coil": { label: "Целебная катушка (снять Усталость за заряд)", action: "half", kind: "restorativeCoil" },
  "h-overcharge-bionics": { label: "Разгон аугментики (+10 к проверкам бионики на сцену)", action: "half", kind: "overchargeBionics" },
  "h-rousing-oration": { label: "Зажигательная речь (снять Подавление/Страх отделению)", action: "full", kind: "rousingOration" },
  "h-inspiring-words": { label: "Вдохновляющие слова (+10 к следующей проверке отряда)", action: "half", kind: "inspiringWords" },
  "sh-denunciatory-litany": { label: "Осуждающая литания (деморализовать врагов)", action: "half", kind: "denunciatoryLitany" },
  "whirlwind-of-death": { label: "Вихрь смерти (удар по каждому врагу в ББ)", action: "half", kind: "whirlwind" },
  "lasgun-barrage": { label: "Шквал лазогня (+1 доп. попадание из лазгана на месте)", action: "passive", kind: "lasgunBarrage" },
  "h-lasgun-barrage": { label: "Залп лазганов (совместный залп с Товарищем)", action: "full", kind: "lasgunVolley" },
  "weapon-tech": { label: "Оружейник (+БИн к урону и ББ Мельта/Плазма/Силового 1/бой)", action: "free", kind: "weaponTech" },
  "technical-knock": { label: "Ритуал освобождения (устранить клин ЧД)", action: "half", kind: "unjamFast" },
  "ferric-summons": { label: "Зов железа (притянуть металлический предмет)", action: "half", kind: "ferricSummons" },
  "maglev-transcendence": { label: "Левитационная трансценденция (парение над землёй)", action: "half", kind: "maglevHover" },
  "assassin-strike": { label: "Удар и отскок (Акробатика для выхода из ББ после удара)", action: "free", kind: "hitAndRun" },
  disarm: { label: "Разоружение (выбить оружие в ББ)", action: "full", kind: "disarmOpponent" },
  takedown: { label: "Нокдаун (оглушающий удар в ББ)", action: "half", kind: "takedown" },
  "eye-of-vengeance": { label: "Глаз мстителя (1 ОС → +СУ к урону и ББ выстрела)", action: "free", kind: "eyeOfVengeance" },
  "h-field-dressing": { label: "Мгновенная перевязка (Первая помощь за ЧД)", action: "half", kind: "fastFirstAid" },
  "h-ambush": { label: "Засада (+1к5 урона по застигнутой врасплох цели)", action: "free", kind: "ambushBonus" }
});

export const CONTEXTUAL_TALENT_SLUGS = new Set([
  "hatred",
  "enemy",
  "peer",
  "heightened-senses",
  "resistance",
  "light-sleeper",
  "polyglot",
  "b-vulnerability-psychic",
  "talented",
  "infused-knowledge",
  "total-recall",
  "foresight",
  "mimic",
  "sh-seasoned-traveller",
  "sh-ear-to-the-ground"
]);

/**
 * Classify any of the 225 canonical Talent slugs into `{ ruleKey, mode, category }`.
 */
export function classifyTalentSlug(slug = "") {
  const norm = String(slug || "").trim().toLowerCase();
  if (!norm) return { ruleKey: "generic", mode: "passive", category: "general" };

  if (norm in TALENT_TRIGGERS) {
    return { ruleKey: norm, mode: "triggered", category: "combatAction", trigger: TALENT_TRIGGERS[norm] };
  }
  if (CONTEXTUAL_TALENT_SLUGS.has(norm)) {
    return { ruleKey: norm, mode: "contextual", category: "situational" };
  }
  if (norm.includes("weapon-training") || norm.includes("expertise") || norm.includes("mastery") || norm === "weapons-master") {
    return { ruleKey: norm, mode: "passive", category: "weaponProficiency" };
  }
  return { ruleKey: norm, mode: "passive", category: "passiveModifier" };
}

/**
 * Map a Weapon's `weaponGroup` / `weaponClass` to the corresponding `weapon-training-*` Talent slug.
 */
export function isActorTrainedWithWeapon(actor, weapon) {
  if (!actor || !weapon) return true;
  if (actor.type === "npc") return true; // NPCs are assumed proficient with their statblock weapons unless specified

  const sys = weapon.system ?? {};
  if (sys.requiredTalent) {
    const req = sys.requiredTalent.toLowerCase();
    if (actor.hasTalent?.(req)) return true;
  }

  const grp = sys.weaponGroup ?? "lowTech";
  const cls = sys.weaponClass ?? "basic";
  if (grp === "thrown" || cls === "grenade") return true;

  if (cls === "heavy" && !actor.hasTalent?.("weapon-training-heavy") && !actor.hasTalent?.("weapon-training", "heavy")) {
    // Check Russian specialization fallback
    const hasHeavy = [...(actor.items ?? [])].some(
      i => i.type === "talent" && (i.system.slug === "weapon-training-heavy" || /тяж[её]л/i.test(i.system.specialization || i.name || ""))
    );
    if (!hasHeavy) return false;
  }

  const groupSlugMap = {
    las: "weapon-training-las",
    sp: "weapon-training-sp",
    bolt: "weapon-training-bolt",
    melta: "weapon-training-melta",
    plasma: "weapon-training-plasma",
    flame: "weapon-training-flame",
    lowTech: "weapon-training-low-tech",
    launcher: "weapon-training-launcher",
    chain: "weapon-training-chain",
    power: "weapon-training-power",
    shock: "weapon-training-shock",
    force: "b-weapon-training-force",
    exotic: "exotic-weapon-training"
  };

  const expectedSlug = groupSlugMap[grp];
  if (!expectedSlug) return true;
  if (actor.hasTalent?.(expectedSlug) || actor.hasTalent?.("weapons-master")) return true;

  // Check generic `weapon-training` with specialization text
  const grpRuHint = {
    las: /лаз|las/i,
    sp: /стаб|пулев|sp|solid/i,
    bolt: /болт|bolt/i,
    melta: /мельт|melta/i,
    plasma: /плазм|plasma/i,
    flame: /огнем|зажиг|flame/i,
    lowTech: /низкотех|примитив|low/i,
    launcher: /пуск|гранатом|launch/i,
    chain: /цепн|chain/i,
    power: /силов|power/i,
    shock: /шок|shock/i,
    force: /психосил|force/i,
    exotic: /экзот|exotic/i
  }[grp];

  for (const item of actor.items ?? []) {
    if (item.type !== "talent") continue;
    const s = item.system.slug || "";
    const txt = `${item.name} ${item.system.specialization || ""}`;
    if ((s === "weapon-training" || s === "exotic-weapon-training") && grpRuHint?.test(txt)) {
      return true;
    }
  }
  return false;
}

/**
 * Compute all Tier-A Passive Talent Attack Modifiers for an Actor firing/swinging `weapon`.
 */
export function computePassiveTalentAttackModifiers(actor, weapon, {
  attackMode = "standard",
  rangeBracket = "normal",
  isMelee = false,
  targetActor = null,
  shootingIntoMelee = false,
  darknessPenalty = 0
} = {}) {
  if (!actor || !weapon) {
    return {
      hitModifier: 0,
      untrainedPenalty: 0,
      calledShotBonus: 0,
      ignoresLongExtremeRange: false,
      autoBraced: false,
      adjustedDarknessPenalty: darknessPenalty,
      opponentDefensePenaltyPerDoS: 0,
      notes: []
    };
  }

  let hitModifier = 0;
  let calledShotBonus = 0;
  const notes = [];

  const trained = isActorTrainedWithWeapon(actor, weapon);
  const untrainedPenalty = trained ? 0 : -20;
  if (!trained) notes.push({ key: "untrainedWeapon", value: -20 });

  const grp = weapon.system?.weaponGroup ?? "las";
  const expertiseMap = {
    las: ["h-las-weapon-expertise", "h-las-weapon-mastery"],
    sp: ["h-solid-projectile-expertise", "h-solid-projectile-mastery"],
    melta: ["h-melta-weapon-expertise", "h-melta-weapon-mastery"],
    plasma: ["h-plasma-weapon-expertise", "h-plasma-weapon-mastery"],
    chain: ["h-chain-weapon-expertise", null],
    force: ["b-force-weapon-expertise", "b-force-weapon-mastery"]
  };
  const [expSlug, mastSlug] = expertiseMap[grp] ?? [null, null];
  if (expSlug && actor.hasTalent?.(expSlug)) {
    hitModifier += 5;
    notes.push({ key: expSlug, value: 5 });
  }
  if (mastSlug && actor.hasTalent?.(mastSlug)) {
    hitModifier += 5;
    notes.push({ key: mastSlug, value: 5 });
  }
  if (weapon.system?.effectiveQualities?.integrated) {
    if (actor.hasTalent?.("sh-integrated-weapon-expertise")) hitModifier += 5;
    if (actor.hasTalent?.("sh-integrated-weapon-mastery")) hitModifier += 5;
  }

  // Marksman: ignores Long (-10) and Extreme (-30) range penalties
  const ignoresLongExtremeRange = Boolean(
    !isMelee && actor.hasTalent?.("marksman") && (rangeBracket === "long" || rangeBracket === "extreme")
  );

  // Deadeye Shot / Sharpshooter: reduces Called Shot (-20) penalty by +10 each
  if (attackMode === "calledShot") {
    if (!isMelee && actor.hasTalent?.("deadeye-shot")) calledShotBonus += 10;
    if (!isMelee && actor.hasTalent?.("sharpshooter")) calledShotBonus += 10;
    if (isMelee && actor.hasTalent?.("precise-blow")) calledShotBonus += 20;
    hitModifier += Math.min(20, calledShotBonus);
  }

  // Berserk Charge: extra +10 on Charge (for +20 total)
  if (isMelee && attackMode === "charge" && actor.hasTalent?.("berserk-charge")) {
    hitModifier += 10;
    notes.push({ key: "berserk-charge", value: 10 });
  }

  // Bulging Biceps: fire Heavy weapons without bracing (-30 negated)
  const autoBraced = Boolean(actor.hasTalent?.("bulging-biceps"));

  // Blind Fighting / Not So Dark: halve or negate darkness penalties
  let adjustedDarknessPenalty = darknessPenalty;
  if (darknessPenalty < 0) {
    if (actor.hasTalent?.("sh-not-so-dark")) adjustedDarknessPenalty = 0;
    else if (actor.hasTalent?.("blind-fighting") && isMelee) adjustedDarknessPenalty = Math.ceil(darknessPenalty / 2);
  }

  // Hatred (X) contextual auto-match (+10 WS vs hated faction)
  if (isMelee && targetActor && actor.hasTalent?.("hatred")) {
    const tgtFaction = (targetActor.system?.faction || "").toLowerCase();
    for (const item of actor.items ?? []) {
      if (item.type !== "talent" || item.system.slug !== "hatred") continue;
      const spec = (item.system.specialization || "").toLowerCase();
      if (!spec || (tgtFaction && spec.includes(tgtFaction))) {
        hitModifier += 10;
        notes.push({ key: "hatred", value: 10 });
        break;
      }
    }
  }

  // Giant Killer / Bigger They Are (+10 vs Size >= 5)
  const targetSize = targetActor?.system?.size ?? 4;
  if (targetSize >= 5 && actor.hasTalent?.("sh-bigger-they-are")) {
    hitModifier += 10;
    notes.push({ key: "sh-bigger-they-are", value: 10 });
  }

  // Inescapable Attack: imposes -10 * DoS penalty to defender's Dodge/Parry
  const opponentDefensePenaltyPerDoS = actor.hasTalent?.("inescapable-attack") ? -10 : 0;

  return {
    hitModifier,
    untrainedPenalty,
    calledShotBonus,
    ignoresLongExtremeRange,
    autoBraced,
    ignoresShootingIntoMelee: Boolean(shootingIntoMelee && actor.hasTalent?.("target-selection")),
    adjustedDarknessPenalty,
    opponentDefensePenaltyPerDoS,
    notes
  };
}

/**
 * Compute all Tier-A Passive Talent Damage & Penetration Bonuses (`Crushing Blow`, `Mighty Shot`, `Tank Hunter`, etc.).
 */
export function computePassiveTalentDamageModifiers(actor, weapon, {
  isMelee = false,
  aim = "none",
  attackMode = "standard",
  targetActor = null,
  eyeOfVengeanceActive = false,
  hitDoS = 1
} = {}) {
  if (!actor) return { flatDamageBonus: 0, penBonus: 0, critBonus: 0 };

  let flatDamageBonus = 0;
  let penBonus = 0;
  let critBonus = 0;

  const wsb = actor.system.characteristics?.ws?.bonus ?? 0;
  const bsb = actor.system.characteristics?.bs?.bonus ?? 0;
  const sb = actor.system.characteristics?.s?.bonus ?? 0;

  // Crushing Blow (+ceil(WSB / 2) melee damage)
  if (isMelee && actor.hasTalent?.("crushing-blow")) {
    flatDamageBonus += Math.ceil(wsb / 2);
  }

  // Mighty Shot (+ceil(BSB / 2) ranged damage)
  if (!isMelee && actor.hasTalent?.("mighty-shot")) {
    flatDamageBonus += Math.ceil(bsb / 2);
  }

  // Hammer Blow (+ceil(SB / 2) Pen on All-Out Attack)
  if (isMelee && attackMode === "allOut" && actor.hasTalent?.("hammer-blow")) {
    penBonus += Math.ceil(sb / 2);
  }

  // Weapon Mastery (+2 Damage on mastered weapon group)
  const grp = weapon?.system?.weaponGroup ?? "";
  const masteryMap = {
    las: "h-las-weapon-mastery",
    sp: "h-solid-projectile-mastery",
    melta: "h-melta-weapon-mastery",
    plasma: "h-plasma-weapon-mastery",
    force: "b-force-weapon-mastery"
  };
  if (masteryMap[grp] && actor.hasTalent?.(masteryMap[grp])) {
    flatDamageBonus += 2;
  }

  // Tank Hunter (+BSB Penetration against Vehicles)
  if (targetActor?.type === "vehicle" && actor.hasTalent?.("h-tank-hunter")) {
    penBonus += bsb;
  }

  // Giant Killer (+2 Damage vs Hulking+ creatures)
  if ((targetActor?.system?.size ?? 4) >= 5 && actor.hasTalent?.("sh-giant-killer")) {
    flatDamageBonus += 2;
  }

  // Eye of Vengeance (+hitDoS to both Damage and Penetration!)
  if (eyeOfVengeanceActive) {
    flatDamageBonus += Math.max(1, hitDoS);
    penBonus += Math.max(1, hitDoS);
  }

  // Street Fighting / Crippling Strike / Deadeye Sniper critical damage bonuses
  if (isMelee && actor.hasTalent?.("crippling-strike")) critBonus += 2;
  if (isMelee && actor.hasTalent?.("street-fighting")) critBonus += 2;
  if (!isMelee && aim !== "none" && attackMode === "standard" && actor.hasTalent?.("deadeye-sniper")) critBonus += 2;

  return { flatDamageBonus, penBonus, critBonus };
}

/**
 * Compute Tier-A Survivability & Utility Talent modifiers (`True Grit`, `Sound Constitution`, `Rapid Reload`, `Pack Mule`).
 */
export function computePassiveSurvivabilityModifiers(actor, { incomingCritical = 0 } = {}) {
  if (!actor) {
    return {
      soundConstitutionWounds: 0,
      reducedCritical: incomingCritical,
      treatsAllHealingAsLight: false,
      packMuleBonus: 0,
      reloadHalved: false
    };
  }

  let soundConstitutionWounds = 0;
  for (const item of actor.items ?? []) {
    if (item.type === "talent" && item.system.slug === "sound-constitution") {
      soundConstitutionWounds += Math.max(1, Number(item.system.rank || 1));
    }
  }

  const tb = actor.system.characteristics?.t?.bonus ?? 0;
  const hasTrueGrit = actor.hasTalent?.("true-grit") ?? false;
  const reducedCritical = incomingCritical > 0 && hasTrueGrit
    ? Math.max(1, incomingCritical - tb)
    : incomingCritical;

  return {
    soundConstitutionWounds,
    reducedCritical,
    treatsAllHealingAsLight: Boolean(actor.hasTalent?.("hardy")),
    packMuleBonus: actor.hasTalent?.("sh-pack-mule") ? tb : 0,
    reloadHalved: Boolean(actor.hasTalent?.("rapid-reload"))
  };
}

/**
 * Return all Tier-B Triggered Talent actions owned by `actor` for rendering on the Combat Tab & HUD.
 */
export function getActorTriggeredTalents(actor) {
  if (!actor?.items) return [];
  const list = [];
  for (const item of actor.items) {
    if (item.type !== "talent") continue;
    const slug = (item.system.slug || "").toLowerCase();
    if (slug in TALENT_TRIGGERS && TALENT_TRIGGERS[slug].action !== "passive") {
      list.push({
        itemId: item.id,
        slug,
        name: item.name,
        ...TALENT_TRIGGERS[slug]
      });
    }
  }
  return list;
}

/**
 * Return all Tier-C Contextual Specialization Talent chips owned by `actor`.
 */
export function getActorContextualTalents(actor) {
  if (!actor?.items) return [];
  const chips = [];
  for (const item of actor.items) {
    if (item.type !== "talent") continue;
    const slug = (item.system.slug || "").toLowerCase();
    if (CONTEXTUAL_TALENT_SLUGS.has(slug)) {
      const bonus = slug === "enemy" || slug === "b-vulnerability-psychic" ? -10 : 10;
      chips.push({
        itemId: item.id,
        slug,
        name: item.name,
        specialization: item.system.specialization || "",
        modifier: bonus
      });
    }
  }
  return chips;
}
