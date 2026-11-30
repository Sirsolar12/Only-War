/**
 * Stage 9 — Cover, Lighting, Weather, Planetary Physics & Zone Mortalis Engine (`cover-environment.mjs`).
 * Implements Table 8-14 Destructible Cover (Ray-Cast Geometry + Token Quick Preset),
 * Darkness/Smoke/Weather modifiers, Low/Zero/High Gravity, Toxic/Vacuum/Radiation/Underwater hazards,
 * and Zone Mortalis confined space blasts & bulkhead breaches.
 */

export const COVER_PRESETS = Object.freeze({
  none: { ap: 0, label: "ONLY_WAR.Cover.none" },
  light: { ap: 4, label: "ONLY_WAR.Cover.light" }, // Wood, furniture, thin metal, bush
  sandbags: { ap: 8, label: "ONLY_WAR.Cover.sandbags" }, // Sandbag parapet, trench lip, ice
  masonry: { ap: 12, label: "ONLY_WAR.Cover.masonry" }, // Brick wall, ruined building
  rockrete: { ap: 16, label: "ONLY_WAR.Cover.rockrete" }, // Plasteel / Rockrete barricade, tank hull
  bunker: { ap: 32, label: "ONLY_WAR.Cover.bunker" } // Bunker / Pillbox / Aegis bastion
});

/**
 * Line-segment vs Axis-Aligned Bounding Box / Circle intersection helper for Mode A Ray-Cast Cover!
 * Checks if the ray from `attackerPos` to `targetPos` intersects a cover polygon/bounds, while `targetPos` is within cover proximity.
 */
export function doesRayIntersectCircle(p1, p2, center, radius) {
  if (!p1 || !p2 || !center || radius <= 0) return false;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return false;

  let t = ((center.x - p1.x) * dx + (center.y - p1.y) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const closestX = p1.x + t * dx;
  const closestY = p1.y + t * dy;
  const distSq = (center.x - closestX) ** 2 + (center.y - closestY) ** 2;
  return distSq <= radius * radius;
}

/**
 * Evaluate effective Cover AP protecting a specific `hitLocation` (Core Table 8-14 & p. 246):
 * - `coverage`: `"partial"` (waist-high: protects `body`, `leftLeg`, `rightLeg`), `"high"` (protects all except `head`), `"enclosed"` (protects all 6 locations!).
 * - Zeroed if `isFlanked`, `isSpray`, or `ignoresCover`!
 */
export function evaluateCoverProtection({
  coverAp = 0,
  coverage = "partial",
  hitLocation = "body",
  isProne = false,
  isFlanked = false,
  ignoresCover = false
} = {}) {
  if (coverAp <= 0 || isFlanked || ignoresCover) {
    return { protected: false, effectiveCoverAp: 0 };
  }

  if (coverage === "enclosed") {
    return { protected: true, effectiveCoverAp: coverAp };
  }

  if (coverage === "high" || isProne) {
    const prot = hitLocation !== "head" || isProne;
    return { protected: prot, effectiveCoverAp: prot ? coverAp : 0 };
  }

  // Default "partial" (waist-high parapet / sandbags): protects Body and Legs
  const partialProtected = hitLocation === "body" || hitLocation === "leftLeg" || hitLocation === "rightLeg";
  return {
    protected: partialProtected,
    effectiveCoverAp: partialProtected ? coverAp : 0
  };
}

/**
 * Degrade Cover AP when an attack penetrates or blasts the cover (Core p. 247 "Damaging Cover"):
 * - Penetrating hit (`rawDamage + penetration > coverAp`): degrades cover by `1 AP`;
 * - Explosive damage: degrades by `+1 AP` (`2 AP` total);
 * - Siege / Wrecker / Melta / Demolitions: degrades by `4 AP`!
 */
export function degradeCoverAp({
  currentCoverAp = 8,
  rawDamage = 10,
  penetration = 2,
  isExplosive = false,
  isWreckerOrMelta = false
} = {}) {
  if (currentCoverAp <= 0) {
    return { nextCoverAp: 0, degradedBy: 0, destroyed: true };
  }
  if (rawDamage + penetration <= currentCoverAp && !isExplosive && !isWreckerOrMelta) {
    return { nextCoverAp: currentCoverAp, degradedBy: 0, destroyed: false };
  }

  let loss = 1;
  if (isWreckerOrMelta) loss = 4;
  else if (isExplosive) loss = 2;

  const nextCoverAp = Math.max(0, currentCoverAp - loss);
  return {
    nextCoverAp,
    degradedBy: currentCoverAp - nextCoverAp,
    destroyed: nextCoverAp === 0
  };
}

/**
 * Compute Scene Lighting / Darkness & Smoke/Fog Ranged Penalties:
 * - `darknessLevel` (`0.0` daylight .. `1.0` pitch black), overridden if target is illuminated by Bright/Dim light or attacker has Photo-Visor / Preysense / Dark Sight!
 */
export function computeVisibilityModifiers({
  darknessLevel = 0,
  targetInBrightLight = false,
  targetInDimLight = false,
  ignoresDarkness = false,
  intersectsSmoke = false,
  hasPreysense = false,
  heavyRainOrBlizzard = false
} = {}) {
  let lightMod = 0;
  if (!ignoresDarkness && !targetInBrightLight) {
    if (targetInDimLight || (darknessLevel >= 0.3 && darknessLevel < 0.6)) lightMod = -10;
    else if (darknessLevel >= 0.6 && darknessLevel < 0.85) lightMod = -20;
    else if (darknessLevel >= 0.85) lightMod = -30;
  }

  const smokeMod = intersectsSmoke && !hasPreysense ? -20 : 0;
  const weatherMod = heavyRainOrBlizzard ? -10 : 0;

  return {
    lightMod,
    smokeMod,
    weatherMod,
    totalModifier: lightMod + smokeMod + weatherMod
  };
}

/**
 * Compute Falling Damage & High Ground Bonus (Core p. 248):
 * `1d10 + metersFallen` Impact Damage (`Pen 0`) to a random location, scaled by Gravity!
 */
export function computeFallDamage({ metersFallen = 6, gravityMultiplier = 1.0 } = {}) {
  if (metersFallen < 2 || gravityMultiplier <= 0) {
    return { dealsDamage: false, formula: "0", flatBonus: 0 };
  }
  const bonus = Math.max(1, Math.round(metersFallen * gravityMultiplier));
  return {
    dealsDamage: true,
    formula: `1d10+${bonus}`,
    flatBonus: bonus
  };
}

/**
 * Compute Planetary Gravity Effects (`normal`, `low`, `zero`, `high`).
 */
export function computeGravityEffects(gravityMode = "normal", { hasMagBoots = false } = {}) {
  switch (gravityMode) {
    case "low":
      return {
        rangeMultiplier: 1.5,
        carryMultiplier: 2.0,
        fallMultiplier: 0.5,
        agilityModifier: -10
      };
    case "zero":
      return {
        rangeMultiplier: 2.0,
        carryMultiplier: 4.0,
        fallMultiplier: 0,
        agilityModifier: hasMagBoots ? -10 : -20
      };
    case "high":
      return {
        rangeMultiplier: 0.5,
        carryMultiplier: 0.5,
        fallMultiplier: 2.0,
        agilityModifier: -10
      };
    default:
      return {
        rangeMultiplier: 1.0,
        carryMultiplier: 1.0,
        fallMultiplier: 1.0,
        agilityModifier: 0
      };
  }
}

/**
 * Evaluate Atmospheric & Environmental Hazard Protection (`toxic`, `vacuum`, `extremeCold`, `extremeHeat`, `radiation`, `underwater`).
 * Automatically detects Respirators, Sealed Carapace/Power Armour, Void Suits, Survival Suits, and Bionic Respiratory Systems!
 */
export function evaluateAtmosphericHazard(actor, hazardType = "toxic") {
  const items = [...(actor?.items ?? [])];
  const equippedText = items
    .filter(i => i.system?.equipped || i.system?.installed)
    .map(i => `${i.name} ${i.system?.slug || ""}`)
    .join(" ")
    .toLowerCase();

  const hasRespirator = /респиратор|противогаз|фильтр|respirator|rebreather/i.test(equippedText);
  const hasBionicLungs = /бионическ.*дыхат|бионическ.*лёгк|bionic.*respirat/i.test(equippedText);
  const hasSealedOrVoid = /скафандр|пустотн|силов.*доспех|гермо|void.*suit|power.*armour|sealed/i.test(equippedText);
  const hasSurvivalSuit = /костюм.*выживан|термо|тулуп|survival.*suit/i.test(equippedText);

  if (hazardType === "vacuum" || hazardType === "underwater") {
    return {
      protected: hasSealedOrVoid,
      toughnessBonus: 0,
      suffocationRisk: !hasSealedOrVoid
    };
  }
  if (hazardType === "toxic") {
    const full = hasSealedOrVoid || hasBionicLungs;
    return {
      protected: full,
      toughnessBonus: hasRespirator ? 20 : 0,
      suffocationRisk: false
    };
  }
  if (hazardType === "extremeCold" || hazardType === "extremeHeat") {
    return {
      protected: hasSealedOrVoid || hasSurvivalSuit,
      toughnessBonus: hasSurvivalSuit ? 20 : 0,
      suffocationRisk: false
    };
  }
  if (hazardType === "radiation") {
    return {
      protected: hasSealedOrVoid,
      toughnessBonus: hasRespirator ? 10 : 0,
      suffocationRisk: false
    };
  }
  return { protected: true, toughnessBonus: 0, suffocationRisk: false };
}

/**
 * Zone Mortalis Confined Boarding / Bunker Rules (*Brothers in Arms* Table 3-7):
 * - Blast weapons in narrow corridors gain `+2` Penetration and `+1m` effective confined pressure;
 * - Heavy/Explosive hits exceeding `bulkheadArmour` risk breaching bulkheads & triggering Table 3-7 Complication!
 */
export function resolveZoneMortalisBlast({
  basePenetration = 2,
  baseBlastRadius = 3,
  rawDamage = 14,
  bulkheadArmour = 18,
  complicationD10 = 5
} = {}) {
  const effectivePenetration = basePenetration + 2;
  const effectiveBlastRadius = baseBlastRadius + 1;
  const breachedBulkhead = rawDamage + effectivePenetration > bulkheadArmour;

  let complicationKey = null;
  if (breachedBulkhead) {
    if (complicationD10 <= 3) complicationKey = "steamPipeRupture"; // obscures vision (-20) + 1d5 E
    else if (complicationD10 <= 6) complicationKey = "lightingFailure"; // darkness 0.9
    else if (complicationD10 <= 8) complicationKey = "plasmaConduitSpark"; // 1d10+4 E
    else complicationKey = "hullDecompression"; // Vacuum hazard!
  }

  return {
    effectivePenetration,
    effectiveBlastRadius,
    breachedBulkhead,
    complicationKey
  };
}
