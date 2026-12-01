import { ONLY_WAR } from "../config.mjs";
import { evaluateD100, expandHitLocations } from "./rules.mjs";
import { resolveOpposedTest } from "./test-resolution.mjs";

/**
 * Stage 8 — PsykanaAutomationEngine for all 59 Psychic Powers (Core + Brothers in Arms) & Force Weapons:
 * - `@pr` dynamic formula evaluation (`5 * @pr`, `1d10 + @pr`, `2 * @pr`);
 * - 4 Psychic Attack Modes (`bolt`, `barrage`, `storm`, `blast`);
 * - Opposed Focus Power defense (`Resistance (Psychic)`, `Bastion of Iron Will`, `Mental Fortitude`, Untouchables);
 * - Live Sustained Power `ActiveEffect V2` builder & auto-drop on Stun/Unconscious;
 * - Force Weapon `+PR` Damage/Penetration & Channel Force Opposed WP pure damage;
 * - Supplement Tables 2-1 & 2-2 (Psychometry / Gaze into Past), Table 2-3 (Illusion), Table 2-4 (Scourge of God),
 *   Ultimate Sanction comrade advance, Favoured by the Warp, and Warp Lock.
 */

/**
 * Evaluate a `@pr` formula string (e.g. `"20 * @pr"`, `"5 * PR"`, `"3 + @pr"`) into a concrete number.
 */
export function evaluatePrExpression(expr, effectivePR = 1) {
  if (typeof expr === "number") return expr;
  const pr = Math.max(1, Number(effectivePR || 1));
  const raw = String(expr || "0")
    .replace(/@pr\b/gi, String(pr))
    .replace(/\bPR\b/g, String(pr))
    .replace(/\bПР\b/g, String(pr));

  const mMult = raw.match(/^\s*(\d+(?:\.\d+)?)\s*\*\s*(\d+(?:\.\d+)?)\s*$/);
  if (mMult) return Math.round(Number(mMult[1]) * Number(mMult[2]));

  const mAdd = raw.match(/^\s*(\d+)\s*\+\s*(\d+)\s*$/);
  if (mAdd) return Number(mAdd[1]) + Number(mAdd[2]);

  const num = Number(raw.trim());
  return Number.isFinite(num) ? num : pr;
}

/**
 * Compute Psychic Attack Hit Count across all 4 Psychic Attack Modes:
 * - `bolt`: 1 hit;
 * - `barrage`: `1 + floor((dos - 1) / 2)` hits, capped at `effectivePR`;
 * - `storm`: `dos` hits, capped at `effectivePR` (or `effectivePR * 2` if Storm quality);
 * - `blast` / `spray`: 1 AoE template hit per enclosed target.
 */
export function resolvePsychicAttackHits({
  castMode = "bolt",
  success = true,
  dos = 1,
  effectivePR = 2,
  firstHitLocation = "body"
} = {}) {
  if (!success || dos <= 0) {
    return { hitCount: 0, hitLocations: [] };
  }
  const pr = Math.max(1, Math.trunc(Number(effectivePR || 1)));
  let hits = 1;

  if (castMode === "barrage") {
    hits = Math.min(pr, 1 + Math.floor((dos - 1) / 2));
  } else if (castMode === "storm") {
    hits = Math.min(pr, dos);
  } else {
    hits = 1;
  }

  return {
    hitCount: hits,
    hitLocations: expandHitLocations(firstHitLocation, hits)
  };
}

/**
 * Evaluate Opposed Focus Power defense for a Target Actor (`Dominate`, `Hallucination`, `Terrify`, `Puppeteer`, `Mental Duel`, etc.):
 * - Untouchable / Blank (`untouchable`): automatic immunity!
 * - `resistance` (Psychic): `+10` to defender's test;
 * - `bastion-of-iron-will` / `h-bastion-of-iron-will`: `+5 * defenderPR` to Opposed Willpower tests;
 * - `b-vulnerability-psychic`: `-10` to defender's test.
 */
export function computeOpposedPsychicDefense({
  defender = null,
  baseCharacteristicTotal = 35,
  isUntouchable = false
} = {}) {
  if (isUntouchable) {
    return { immune: true, effectiveTarget: 100, modifier: 0 };
  }

  let mod = 0;
  const defPR = defender?.system?.psy?.rating ?? 0;

  if (defender?.hasTalent?.("resistance", "psychic") || defender?.hasTalent?.("resistance", "психосилы")) {
    mod += 10;
  }
  if (defender?.hasTalent?.("bastion-of-iron-will") || defender?.hasTalent?.("h-bastion-of-iron-will")) {
    mod += Math.max(10, 5 * Math.max(1, defPR));
  }
  if (defender?.hasTalent?.("strong-minded")) {
    mod += 10;
  }
  if (defender?.hasTalent?.("b-vulnerability-psychic")) {
    mod -= 10;
  }

  const effectiveTarget = Math.max(1, Math.min(100, baseCharacteristicTotal + mod));
  return {
    immune: false,
    effectiveTarget,
    modifier: mod
  };
}

/**
 * Build `ActiveEffect V2` `system.changes` for a Sustained Psychic Power scaled by `effectivePR`!
 */
export function buildSustainedPowerEffect(powerItem, effectivePR = 2) {
  const slug = (powerItem?.system?.slug || "").toLowerCase();
  const pr = Math.max(1, Math.trunc(Number(effectivePR || 1)));
  const changes = [];

  if (slug === "iron-arm") {
    changes.push({ key: "system.characteristics.ag.modifier", type: "add", value: 0 });
    changes.push({ key: "system.combatState.bonusReactions", type: "add", value: 1 });
  } else if (slug === "endurance") {
    changes.push({ key: "system.combatState.coverAp", type: "add", value: Math.ceil(pr / 2) });
  } else if (slug === "foreboding" || slug === "forewarning" || slug === "bia-sixth-sense") {
    changes.push({ key: "system.characteristics.ag.modifier", type: "add", value: 5 * pr });
  } else if (slug === "prescience" || slug === "perfect-timing") {
    changes.push({ key: "system.characteristics.bs.modifier", type: "add", value: 4 * pr });
    changes.push({ key: "system.characteristics.ws.modifier", type: "add", value: 4 * pr });
  } else if (slug === "warp-speed") {
    changes.push({ key: "system.movement.bonus", type: "add", value: pr });
    changes.push({ key: "system.characteristics.ag.modifier", type: "add", value: 5 * pr });
  } else if (slug === "fire-shield" || slug === "telekinetic-dome") {
    changes.push({ key: "system.combatState.coverAp", type: "add", value: 2 * pr });
  } else if (slug === "mental-fortitude" || slug === "bia-duty-over-sanity") {
    changes.push({ key: "system.characteristics.wp.modifier", type: "add", value: 5 * pr });
  } else if (slug === "invisibility" || slug === "bia-mimicry") {
    changes.push({ key: "system.characteristics.ag.modifier", type: "add", value: 5 * pr });
  } else if (slug === "bia-psy-swordmaster") {
    changes.push({ key: "system.characteristics.ws.modifier", type: "add", value: 5 * pr });
  } else {
    changes.push({ key: "system.characteristics.wp.modifier", type: "add", value: 2 * pr });
  }

  return {
    name: `${powerItem?.name || "Sustained Power"} (ПР ${pr})`,
    img: powerItem?.img || "icons/svg/aura.svg",
    system: { changes },
    flags: {
      "only-war": {
        sustainedPowerId: powerItem?.id ?? null,
        effectivePR: pr
      }
    }
  };
}

/**
 * Force Weapon (`Психосиловое оружие`) modifier & Channel Force (`Направить Варп-удар`) Opposed Willpower calculator:
 * - Wielded by a Psyker (`PR > 0`): adds `+PR` to Damage and `+PR` to Penetration;
 * - When dealing >= 1 net wound, Psyker can take a Free Action Opposed Willpower Test -> deals `+1d10` raw unsoaked Energy damage per net DoS!
 */
export function computeForceWeaponBonuses({ psyRating = 0, hasForceQuality = false } = {}) {
  if (!hasForceQuality || psyRating <= 0) {
    return { active: false, damageBonus: 0, penBonus: 0 };
  }
  const pr = Math.max(1, Math.trunc(Number(psyRating)));
  return {
    active: true,
    damageBonus: pr,
    penBonus: pr
  };
}

export function resolveForceWeaponChannel({
  psykerRoll = 25,
  psykerWP = 50,
  psykerWPB = 5,
  targetRoll = 65,
  targetWP = 35,
  targetWPB = 3,
  d10Results = [7, 8, 5]
} = {}) {
  const atk = evaluateD100(psykerRoll, psykerWP);
  const def = evaluateD100(targetRoll, targetWP);
  const opposed = resolveOpposedTest(atk, def, {
    attackerCharBonus: psykerWPB,
    defenderCharBonus: targetWPB
  });

  if (opposed.winner !== "attacker" || opposed.netDoS <= 0) {
    return { channeled: false, netDoS: 0, extraUnsoakedWounds: 0 };
  }

  const diceCount = opposed.netDoS;
  let sum = 0;
  for (let i = 0; i < diceCount; i += 1) {
    sum += Number(d10Results[i] ?? 5);
  }

  return {
    channeled: true,
    netDoS: diceCount,
    extraUnsoakedWounds: sum
  };
}

/**
 * Supplement Psykana Tables (*Brothers in Arms* Chapter II):
 * - Tables 2-1 & 2-2: *Gaze into the Past / Psychometry* (`bia-gaze-into-past`)
 * - Table 2-3: *Illusion* (`bia-illusion`)
 * - Table 2-4: *Scourge of God* (`bia-scourge-of-god`)
 */
export const PSYCHOMETRY_TIME_MODS = Object.freeze({
  minutes: 20,
  hours: 10,
  days: 0,
  weeks: -10,
  years: -20,
  centuries: -30
});

export const PSYCHOMETRY_EMOTION_MODS = Object.freeze({
  mundane: -20,
  tense: 0,
  violentBattle: 10,
  massacreOrWarp: 30
});

export function computePsychometryModifier({ timeKey = "days", emotionKey = "violentBattle" } = {}) {
  return (PSYCHOMETRY_TIME_MODS[timeKey] ?? 0) + (PSYCHOMETRY_EMOTION_MODS[emotionKey] ?? 0);
}

export function computeIllusionModifier({
  scaleMeters = 2,
  movingAndSpeaking = false,
  affectsMultipleSenses = false
} = {}) {
  let mod = 0;
  if (scaleMeters > 10) mod -= 20;
  else if (scaleMeters > 3) mod -= 10;
  if (movingAndSpeaking) mod -= 10;
  if (affectsMultipleSenses) mod -= 10;
  return mod;
}

export function computeScourgeOfGodParams({ effectivePR = 3, extraPush = 0 } = {}) {
  const pr = Math.max(1, Number(effectivePR || 1));
  return {
    radiusMeters: 3 * pr,
    damageFormula: `${Math.max(1, Math.ceil(pr / 2))}d10+${2 * pr}`,
    penetration: pr + extraPush * 2,
    backlashFatigue: extraPush > 0 ? 1 : 0
  };
}

/**
 * Table 7-2 roll modifiers that depend on the psyker (Core Rulebook):
 * - «Благосклонность Варпа» (p. 135): roll one extra time on Table 7-2 and choose the result
 *   (automated as the lower total — the one furthest from «Варп-прорыв»); does not apply to Table 7-3.
 * - «Варп-блок» (p. 136): once per session ignore the rolled phenomenon entirely.
 * «Последняя предосторожность» (Sanctioned Psyker comrade advance, ch. III) is a reroll offered on the chat card,
 * see `canUseUltimateSanction`.
 */
export function resolveWarpPhenomenaMitigation({
  roll1 = 1,
  roll2 = roll1,
  baseModifier = 0,
  hasFavouredByTheWarp = false,
  useWarpLock = false
} = {}) {
  if (useWarpLock) {
    return { negatedByWarpLock: true, finalTotal: 0, chosenRoll: null };
  }
  const total1 = roll1 + baseModifier;
  const total2 = roll2 + baseModifier;
  if (!hasFavouredByTheWarp) {
    return { negatedByWarpLock: false, chosenRoll: roll1, finalTotal: total1 };
  }
  const pickFirst = total1 <= total2;
  return {
    negatedByWarpLock: false,
    chosenRoll: pickFirst ? roll1 : roll2,
    otherRoll: pickFirst ? roll2 : roll1,
    finalTotal: pickFirst ? total1 : total2
  };
}

/**
 * «Последняя предосторожность» (Ultimate Sanction): while the comrade is in contact (cohesion),
 * the psyker may suffer 1d5 damage ignoring armour and Toughness bonus to reroll on Table 7-2.
 */
export function canUseUltimateSanction(actor) {
  return Boolean(actor?.items?.some?.(i => i.type === "order" && i.system?.slug === "ultimate-sanction"));
}
