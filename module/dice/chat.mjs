import { ONLY_WAR, SYSTEM_ID } from "../config.mjs";
import { placeAreaRegion, shiftRegionByMeters } from "../canvas/regions.mjs";
import {
  computeCreatureDamageApplication,
  computeVehicleDamageApplication,
  evaluateForceFieldRoll
} from "../helpers/combat-rules.mjs";
import { evaluateD100 } from "../helpers/rules.mjs";
import { resolveOpposedTest } from "../helpers/test-resolution.mjs";
import {
  computeGraviticBonus,
  computeSanctifiedTaintedModifiers,
  computeScatterOffset,
  resolveConcussiveHit,
  resolveCorrosiveShred,
  resolveCripplingEffect,
  resolveFlameHit,
  resolveHallucinogenicHit,
  resolveHaywireField,
  resolveShockingHit,
  resolveSnareHit,
  resolveToxicHit
} from "../helpers/weapon-qualities.mjs";
import {
  rollCriticalInjury,
  rollDamageFromState,
  rollExtendedTest,
  rollReactionTest,
  rollWarpTable,
  rerollFearConsequences
} from "./rolls.mjs";
import {
  computeOpposedPsychicDefense,
  resolveForceWeaponChannel
} from "../helpers/psykana-automation.mjs";
import {
  computePassiveSurvivabilityModifiers,
  getActorCombatTalentCapabilities
} from "../helpers/talent-automation.mjs";
import {
  evaluateCreatureTraitProfile,
  evaluateWarpInstabilityCheck
} from "../helpers/trait-order-automation.mjs";
import {
  degradeCoverAp,
  evaluateCoverProtection
} from "../helpers/cover-environment.mjs";
import {
  computeAttackFacing,
  computeHordeMagnitudeLoss,
  resolveWatercraftHullBreach
} from "../helpers/vehicle-combat.mjs";

const SOCKET_CHANNEL = `system.${SYSTEM_ID}`;

const TPL = {
  test: "systems/only-war/templates/chat/test-card.hbs",
  attack: "systems/only-war/templates/chat/attack-card.hbs",
  psychic: "systems/only-war/templates/chat/psychic-card.hbs"
};

/**
 * Resolve target Actors for damage application:
 * prefers currently targeted tokens, falling back to controlled tokens.
 */
function resolveTargetActors(filterFn) {
  const targeted = [...(game.user?.targets ?? [])].map(t => t.actor).filter(Boolean);
  if (targeted.length > 0) return targeted.filter(filterFn);
  const controlled = (globalThis.canvas?.tokens?.controlled ?? []).map(t => t.actor).filter(Boolean);
  return controlled.filter(filterFn);
}

/**
 * Resolve Defender Actor for Dodge / Parry / Opposed reactions:
 * prefers controlled tokens, falling back to `game.user.character`.
 */
function resolveDefenderActor() {
  const controlled = (globalThis.canvas?.tokens?.controlled ?? [])
    .map(t => t.actor)
    .filter(a => a && (a.type === "character" || a.type === "npc"));
  if (controlled.length > 0) return controlled[0];
  if (game.user?.character) return game.user.character;
  ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.selectOrTargetCreature"));
  return null;
}

/**
 * Apply a single Creature hit (checking Force Field, Cover AP, Armour, Corrosive, Gravitic,
 * Sanctified/Tainted, Pen, TB, Wounds, First Aid reset, and Critical overflow auto-lookup).
 */
export async function applyCreatureHitToActor(targetActor, damageState, hitIndex = 0) {
  const hit = damageState.hits?.[hitIndex];
  if (!targetActor || !hit) return;

  // Delegate via system socket if not owner
  if (!targetActor.isOwner) {
    game.socket?.emit(SOCKET_CHANNEL, {
      action: "applyCreatureDamage",
      targetUuid: targetActor.uuid,
      damageState,
      hitIndex
    });
    return;
  }

  // 1. Check active Force Field if not overloaded
  const field = targetActor.system.forceField;
  if (field && !field.overloaded && field.rating > 0) {
    const ffRoll = await new Roll("1d100").evaluate();
    const fieldItem = targetActor.items.get(field.itemId);
    const ffEval = evaluateForceFieldRoll(ffRoll.total, {
      rating: field.rating,
      craftsmanship: fieldItem?.system?.craftsmanship ?? "common",
      overloadOverride: fieldItem?.system?.forceField?.overloadOverride ?? null
    });

    if (ffEval.overloaded && fieldItem) {
      await fieldItem.update({ "system.forceField.overloaded": true });
    }

    if (ffEval.blocked) {
      await ffRoll.toMessage({
        speaker: ChatMessage.implementation.getSpeaker({ actor: targetActor }),
        flavor: `${field.name}: ${game.i18n.localize("ONLY_WAR.Roll.forceFieldBlocked")} (${ffRoll.total} ≤ ${field.rating})`
      });
      return;
    }
  }

  // 2. Compute Armour, Dual-Mode Cover + Degradation, Weapon Quality modifiers, Penetration, Toughness Bonus, and Net Damage
  const loc = hit.location || "body";
  const locArmour = targetActor.system.armour?.[loc];
  const qualities = damageState.qualities ?? {};
  const rawCoverAp = Number(targetActor.system.combatState?.coverAp ?? 0);
  const coverEval = evaluateCoverProtection({
    coverAp: rawCoverAp,
    coverage: rawCoverAp >= 32 ? "enclosed" : (rawCoverAp >= 12 ? "high" : "partial"),
    hitLocation: loc,
    isProne: Boolean(targetActor.statuses?.has?.("prone")),
    ignoresCover: Boolean(qualities.spray || qualities.warpWeapon)
  });
  const coverAp = coverEval.effectiveCoverAp;
  const effectiveAp = (locArmour?.armorPoints ?? 0) + coverAp;
  const charT = targetActor.system.characteristics?.t;

  if (coverAp > 0 && targetActor.system.combatState) {
    const deg = degradeCoverAp({
      currentCoverAp: rawCoverAp,
      rawDamage: hit.totalDamage,
      penetration: damageState.penetration ?? 0,
      isExplosive: damageState.damageType === "explosive",
      isWreckerOrMelta: Boolean(qualities.melta || qualities.wrecker)
    });
    if (deg.degradedBy > 0) {
      await targetActor.update({ "system.combatState.coverAp": deg.nextCoverAp });
    }
  }

  // Sanctified / Tainted / Warp Weapon / Gravitic
  const daemonicBonus = targetActor.system.traitsSummary?.daemonicBonus ?? 0;
  const attackerActor = damageState.actorUuid ? await fromUuid(damageState.actorUuid) : null;
  const stMod = computeSanctifiedTaintedModifiers({
    qualities,
    isWarpDamage: damageState.damageType === "warp",
    targetDaemonicBonus: daemonicBonus,
    attackerCorruptionBonus: Math.floor((attackerActor?.system?.corruption?.points ?? 0) / 10),
    attackerDaemonicBonus: attackerActor?.system?.traitsSummary?.daemonicBonus ?? 0
  });
  const gravMod = computeGraviticBonus({
    hasGravitic: Boolean(qualities.gravitic),
    targetLocationAp: effectiveAp
  });

  // Corrosive AP shred
  let corrosiveOverflow = 0;
  if (qualities.corrosive) {
    const shredRoll = await new Roll("1d10").evaluate();
    const wornItem = targetActor.items.find(
      i => i.type === "armour" && i.system.equipped && !i.system.forceField?.enabled && (i.system.locations?.[loc] ?? 0) > 0
    );
    const currentWornAp = locArmour?.worn ?? 0;
    const prevDmg = Number(wornItem?.system?.locationDamage?.[loc] ?? 0);
    const shred = resolveCorrosiveShred({
      shredRoll: shredRoll.total,
      currentLocationAp: currentWornAp,
      currentLocationDamage: prevDmg
    });
    if (wornItem && shred.shreddedAp > 0) {
      await wornItem.update({ [`system.locationDamage.${loc}`]: shred.nextLocationDamage });
      await targetActor.toggleStatusEffect?.("corroded", { active: true });
    }
    corrosiveOverflow = shred.overflowAcidWounds;
  }

  const baseRawDamage = Number(hit.totalDamage || 0) + stMod.extraDamage + gravMod.bonusDamage;
  const effectiveDaemonicTB = stMod.ignoreDaemonicTB ? 0 : daemonicBonus;
  const baseTBWithoutDaemonic = Math.max(
    0,
    (locArmour?.toughnessBonus ?? charT?.bonus ?? 0) - (charT?.unnatural ?? 0) - daemonicBonus
  );

  const survPre = computePassiveSurvivabilityModifiers(targetActor, {
    incomingCritical: 0,
    damageType: Boolean(qualities.flame) ? "flame" : damageState.damageType,
    isPrimitiveOrThrownRanged: Boolean(qualities.primitive)
  });
  if (survPre.immuneToFire) {
    ui?.notifications?.info(`${targetActor.name}: Несгораемый (Fire-Proof) — 0 урона!`);
    return;
  }
  const effectiveApWithDeflect = effectiveAp + survPre.deflectShotApBonus;

  const applied = computeCreatureDamageApplication({
    rawDamage: baseRawDamage,
    penetration: damageState.penetration ?? 0,
    locationArmour: effectiveApWithDeflect,
    baseTB: baseTBWithoutDaemonic,
    unnaturalTB: charT?.unnatural ?? 0,
    daemonicTB: effectiveDaemonicTB,
    fellingRating: damageState.fellingRating ?? 0,
    hasRazorSharp: Boolean(damageState.hasRazorSharp),
    hitDoS: damageState.hitDoS ?? 1,
    isMeltaShortRange: Boolean(damageState.isMeltaShortRange),
    isIgnoreArmour: stMod.ignoreMundaneArmour,
    currentWounds: targetActor.system.wounds.value,
    currentCritical: targetActor.system.wounds.critical,
    righteousFury: hit.righteousFury
  });

  const totalNetWounds = applied.netDamage + corrosiveOverflow;
  const finalWounds = Math.max(0, targetActor.system.wounds.value - totalNetWounds);

  // True Grit reduces incoming Critical Damage increase by TB (min 1)
  const prevCrit = targetActor.system.wounds.critical ?? 0;
  const critIncrease = Math.max(0, applied.newCritical - prevCrit);
  const surv = computePassiveSurvivabilityModifiers(targetActor, { incomingCritical: critIncrease });
  const adjustedNewCritical = critIncrease > 0 ? prevCrit + surv.reducedCritical : applied.newCritical;

  // Optional Troop instant kill on Righteous Fury (Core p. 16)
  const instantKillTroop = Boolean(
    applied.triggersRighteousFuryCrit
      && targetActor.type === "npc"
      && targetActor.system.classification === "troop"
      && targetActor.system.autoKillOnRighteousFury
  );

  // Warp Instability check for Daemons suffering >= 1 net wound
  let warpBanished = false;
  let postInstabilityWounds = instantKillTroop ? 0 : finalWounds;
  const traitProf = evaluateCreatureTraitProfile(targetActor);
  if (totalNetWounds > 0 && traitProf.hasWarpInstability && postInstabilityWounds > 0) {
    const wpRoll = await new Roll("1d100").evaluate();
    const instab = evaluateWarpInstabilityCheck({
      wpRoll: wpRoll.total,
      wpTotal: targetActor.system.characteristics?.wp?.total ?? 30,
      currentWounds: postInstabilityWounds
    });
    if (!instab.passed) {
      postInstabilityWounds = instab.remainingWounds;
      warpBanished = instab.banished;
    }
  }

  const updates = {
    "system.wounds.value": postInstabilityWounds,
    "system.wounds.critical": adjustedNewCritical
  };

  // Horde Magnitude Loss & Rout Test check
  if (targetActor.type === "npc" && targetActor.system.horde?.isHorde && totalNetWounds > 0) {
    const hordeRes = computeHordeMagnitudeLoss({
      baseHitsDealingDamage: 1,
      blastRating: qualities.blast?.value ?? 0,
      isFlameOrSpray: Boolean(qualities.flame || qualities.spray),
      isExplosive: damageState.damageType === "explosive",
      hasPowerField: Boolean(qualities.powerField),
      righteousFuryTriggers: hit.righteousFury ? 1 : 0,
      currentMagnitude: targetActor.system.horde.magnitude.value,
      maxMagnitude: targetActor.system.horde.magnitude.max
    });
    updates["system.horde.magnitude.value"] = hordeRes.nextMagnitude;
    if (hordeRes.triggersRoutTest) {
      await targetActor.rollCharacteristic?.("wp", {
        situationalMod: hordeRes.majorRoutPenalty,
        skipDialog: true,
        title: `${targetActor.name} — Rout Test`
      });
    }
  }
  if (totalNetWounds > 0 && targetActor.system.combatState) {
    updates["system.combatState.firstAidReceived"] = false;
  }

  // Crippling (X)
  if (qualities.crippling?.value > 0 && totalNetWounds > 0 && targetActor.system.combatState) {
    const crip = resolveCripplingEffect({ netWounds: totalNetWounds, cripplingRating: qualities.crippling.value });
    updates["system.combatState.crippledRating"] = Math.max(
      targetActor.system.combatState.crippledRating ?? 0,
      crip.crippledRating
    );
    await targetActor.toggleStatusEffect?.("crippled", { active: true });
  }

  await targetActor.update(updates);

  // Concussive auto-Prone when raw damage > Target SB
  if (qualities.concussive && baseRawDamage > (targetActor.system.characteristics?.s?.bonus ?? 3)) {
    await targetActor.toggleStatusEffect?.("prone", { active: true });
  }

  if (instantKillTroop || warpBanished || (postInstabilityWounds <= 0 && adjustedNewCritical >= 10)) {
    await targetActor.toggleStatusEffect?.("dead", { active: true });
  }

  // Critical Effects (Core pp. 247, 254): every increase of Critical Damage → roll on the table for the
  // accumulated total. A Righteous Fury that penetrated AP + TB additionally applies a 1d5 result that does
  // NOT count as Critical Damage.
  if (!instantKillTroop && !warpBanished) {
    if (adjustedNewCritical > prevCrit) {
      await rollCriticalInjury(targetActor, {
        damageType: damageState.damageType || "impact",
        hitLocation: loc,
        criticalTotal: stMod.doubleDaemonCrit ? adjustedNewCritical * 2 : adjustedNewCritical
      });
    }
    if (applied.triggersRighteousFuryCrit && hit.critRoll) {
      await rollCriticalInjury(targetActor, {
        damageType: damageState.damageType || "impact",
        hitLocation: loc,
        criticalTotal: hit.critRoll,
        righteousFury: true
      });
    }
  }

  ui?.notifications?.info(
    `${targetActor.name}: −${totalNetWounds} ${game.i18n.localize("ONLY_WAR.Actor.base.FIELDS.wounds.label")} (${updates["system.wounds.value"]}/${targetActor.system.wounds.max})`
  );
}

/**
 * Apply a single Vehicle hit (prompting Facing `front` / `side` / `rear`).
 */
export async function applyVehicleHitToActor(targetVehicle, damageState, hitIndex = 0, explicitFacing = null) {
  const hit = damageState.hits?.[hitIndex];
  if (!targetVehicle || !hit) return;

  let facing = explicitFacing;
  if (!facing) {
    // Auto-calculate Facing from Attacker Token -> Vehicle Token geometry if both tokens are on canvas!
    const atkActor = damageState.actorUuid ? await fromUuid(damageState.actorUuid) : null;
    const atkTok = atkActor?.getActiveTokens?.()?.[0];
    const vehTok = targetVehicle.getActiveTokens?.()?.[0];
    if (atkTok?.center && vehTok?.center) {
      facing = computeAttackFacing(atkTok.center, vehTok.center, vehTok.document?.rotation ?? 0);
    }
  }
  if (!facing) {
    const { DialogV2 } = foundry.applications.api;
    const content = `
      <div class="only-war ow-dialog-fields">
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.vehicleFacing")}</label>
          <div class="form-fields">
            <select name="facing">
              <option value="front">${game.i18n.localize("ONLY_WAR.FacingArc.front")} (${targetVehicle.system.effectiveArmour.front})</option>
              <option value="side">${game.i18n.localize("ONLY_WAR.Vehicle.side")} (${targetVehicle.system.effectiveArmour.side})</option>
              <option value="rear">${game.i18n.localize("ONLY_WAR.FacingArc.rear")} (${targetVehicle.system.effectiveArmour.rear})</option>
            </select>
          </div>
        </div>
      </div>
    `;
    facing = await DialogV2.prompt({
      window: { title: `${targetVehicle.name} — ${game.i18n.localize("ONLY_WAR.Dialog.vehicleFacing")}` },
      content,
      ok: {
        label: game.i18n.localize("ONLY_WAR.Roll.applyVehicle"),
        callback: (_ev, btn) => btn.form.elements.facing.value
      },
      rejectClose: false
    });
    if (!facing) return;
  }

  if (!targetVehicle.isOwner) {
    game.socket?.emit(SOCKET_CHANNEL, {
      action: "applyVehicleDamage",
      targetUuid: targetVehicle.uuid,
      damageState,
      hitIndex,
      facing
    });
    return;
  }

  // Hit location (Table 8-24, reversed attack roll). No weapon / no turret → Hull (Core p. 272).
  let vehicleLocation = hit.vehicleLocation || damageState.vehicleLocation || "hull";
  const vWeapons = targetVehicle.items?.filter?.(i => i.type === "weapon") ?? [];
  if (vehicleLocation === "weapon" && vWeapons.length === 0) vehicleLocation = "hull";
  if (vehicleLocation === "turret" && !vWeapons.some(w => w.system?.mount?.slot === "turret")) vehicleLocation = "hull";
  // A turret hit always strikes the turret's front armour (or rear once breached by Table 8-27 row 7).
  const armourFacing = vehicleLocation === "turret"
    ? (targetVehicle.system.damage?.turretBreached ? "rear" : "front")
    : facing;

  const facingArmour = targetVehicle.system.effectiveArmour?.[armourFacing] ?? 20;
  const prevCrit = targetVehicle.system.structuralIntegrity.critical ?? 0;
  const applied = computeVehicleDamageApplication({
    rawDamage: hit.totalDamage,
    penetration: damageState.penetration ?? 0,
    facingArmour,
    isMeltaShortRange: Boolean(damageState.isMeltaShortRange),
    isLance: Boolean(damageState.isLance),
    currentSI: targetVehicle.system.structuralIntegrity.value,
    currentCritical: prevCrit,
    righteousFury: hit.righteousFury
  });

  await targetVehicle.update({
    "system.structuralIntegrity.value": applied.newSI,
    "system.structuralIntegrity.critical": applied.newCritical
  });

  if (targetVehicle.system.locomotion === "watercraft" && applied.netDamage > 0) {
    const sink = resolveWatercraftHullBreach({
      currentSinkingProgress: targetVehicle.system.sinkingProgress ?? 0,
      hullBreached: true
    });
    await targetVehicle.update({ "system.sinkingProgress": sink.sinkingProgress });
  }

  if (applied.newCritical > prevCrit) {
    await rollCriticalInjury(targetVehicle, {
      vehicleLocation,
      facing: armourFacing,
      criticalTotal: applied.newCritical
    });
  }
  // Righteous Fury vs vehicles: 1d5 on the location's table, only if the hit already damaged it; not Critical Damage.
  if (applied.triggersRighteousFuryCrit && hit.critRoll) {
    await rollCriticalInjury(targetVehicle, {
      vehicleLocation,
      facing: armourFacing,
      criticalTotal: hit.critRoll,
      righteousFury: true
    });
  }

  ui?.notifications?.info(
    `${targetVehicle.name}: −${applied.netDamage} ${game.i18n.localize("ONLY_WAR.Actor.Vehicle.FIELDS.structuralIntegrity.label")} (${applied.newSI}/${targetVehicle.system.structuralIntegrity.max})`
  );
}

/**
 * Spend 1 Fate Point to reroll a failed d100 test / attack / psychic focus card.
 */
async function handleFateReroll(message) {
  const state = message.getFlag(SYSTEM_ID, "state");
  if (!state || state.rerolled) return;
  const actor = state.actorUuid ? await fromUuid(state.actorUuid) : null;
  if (!actor?.isOwner) return;

  const currentFate = actor.system.fate?.value ?? 0;
  if (currentFate <= 0) {
    ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.noFatePoints"));
    return;
  }

  await actor.update({ "system.fate.value": currentFate - 1 });

  const caps = getActorCombatTalentCapabilities(actor);
  const rerollTarget = Math.min(100, (state.effectiveTarget ?? 30) + caps.penitentZealRerollBonus);
  const newRoll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(newRoll.total, rerollTarget, {
    unnaturalDoS: (state.unnaturalDoS ?? 0) + (caps.penitentZealRerollBonus > 0 ? 1 : 0),
    autoFailThreshold: state.kind === "psychic" ? 91 : null
  });

  let fearChanges = {};
  const extraRolls = [];
  if (state.kind === "fear") {
    const re = await rerollFearConsequences(actor, state, outcome);
    fearChanges = re.stateChanges;
    extraRolls.push(...re.rolls);
  }

  const content = await foundry.applications.handlebars.renderTemplate(
    TPL.test,
    {
      opposedOutcomeText: fearChanges.opposedOutcomeText,
      title: `${state.title || state.weaponName || state.powerName} (${game.i18n.localize("ONLY_WAR.Roll.fateReroll")})`,
      subtitle: state.subtitle || state.attackModeLabel || state.modeLabel || "",
      rollTotal: newRoll.total,
      effectiveTarget: state.effectiveTarget,
      ...outcome,
      breakdown: state.breakdown ?? [],
      canFateExtraDoS: outcome.success && (actor.system.fate?.value ?? 0) > 0,
      canFateReroll: false
    }
  );

  await ChatMessage.implementation.create({
    author: game.user.id,
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    rolls: [newRoll, ...extraRolls],
    flags: { [SYSTEM_ID]: { state: { ...state, ...outcome, ...fearChanges, rollTotal: newRoll.total, rerolled: true } } }
  });
}

/**
 * Spend 1 Fate Point after a successful roll to gain +1 Degree of Success (`+1 СУ`).
 */
async function handleFateExtraDoS(message) {
  const rawState = message.getFlag(SYSTEM_ID, "state");
  if (!rawState || !rawState.success || rawState.fateExtraUsed) return;
  const state = foundry.utils.deepClone(rawState);
  const actor = state.actorUuid ? await fromUuid(state.actorUuid) : null;
  if (!actor?.isOwner) return;

  const ok = await actor.spendFate?.("extraDoS");
  if (!ok) return;

  state.fateExtraUsed = true;
  state.dos = Number(state.dos || 1) + 1;

  const tpl = state.kind === "attack" ? TPL.attack : (state.kind === "psychic" ? TPL.psychic : TPL.test);
  const content = await foundry.applications.handlebars.renderTemplate(tpl, {
    ...state,
    canFateExtraDoS: false,
    canFateReroll: false
  });
  await message.update({ content, flags: { [SYSTEM_ID]: { state } } });
}

/**
 * Handle Defender Dodge / Parry reaction on an Attack Card, reducing `hitCount` & `hitLocations` before soak!
 */
async function handleReaction(message, reactionKind) {
  const rawState = message.getFlag(SYSTEM_ID, "state");
  if (!rawState) return;
  const defender = resolveDefenderActor();
  if (!defender) return;

  const res = await rollReactionTest(defender, reactionKind, rawState);
  if (!res) return;

  const state = foundry.utils.deepClone(rawState);
  state.hitCount = res.remainingHits;
  state.hitLocations = res.remainingLocations;
  state.hitLocationLabels = state.hitLocations.map(k => game.i18n.localize(ONLY_WAR.HIT_LOCATIONS[k]?.label ?? "ONLY_WAR.HitLocation.body"));
  state.hitLocationsJoined = state.hitLocationLabels.join(", ");
  state.canRollDamage = res.remainingHits > 0;

  const skillLabel = game.i18n.localize(reactionKind === "parry" ? "ONLY_WAR.Skill.parry" : "ONLY_WAR.Skill.dodge");
  state.reactionSummary = `${res.defenderName} (${skillLabel} ${res.rollTotal}/${res.effectiveTarget}) — ${
    res.fullyEvaded
      ? game.i18n.localize("ONLY_WAR.Roll.reactionEvadedAll")
      : `${game.i18n.localize("ONLY_WAR.Roll.hits")}: ${res.remainingHits}`
  }${res.powerFieldNote ?? ""}`;

  const content = await foundry.applications.handlebars.renderTemplate(TPL.attack, state);
  await message.update({ content, flags: { [SYSTEM_ID]: { state } } });
}

/**
 * Roll Scatter Diagram 8-1 on a missed Thrown / Blast / Indirect attack and shift any placed Region!
 */
async function handleScatter(message) {
  const rawState = message.getFlag(SYSTEM_ID, "state");
  if (!rawState) return;
  const state = foundry.utils.deepClone(rawState);
  const attacker = state.actorUuid ? await fromUuid(state.actorUuid) : null;

  // Indirect (X): every missed shot scatters Xd10 m (Xd5 with a helping comrade in contact);
  // other thrown / Blast misses scatter 1d5 m.
  const indirectRating = Number(state.indirectRating || 0);
  const comradeHelps = Boolean(attacker?.system?.comrade?.inCohesion);
  const misses = indirectRating > 0
    ? Math.max(1, Number(state.shotsFired || 1) - (state.success ? Number(state.hitCount || 0) : 0))
    : 1;
  const formula = indirectRating > 0 ? `${indirectRating}d${comradeHelps ? 5 : 10}` : "1d5";
  const parts = [];
  let first = null;
  for (let i = 0; i < misses; i += 1) {
    const dirRoll = await new Roll("1d10").evaluate();
    const distRoll = await new Roll(formula).evaluate();
    const scatter = computeScatterOffset({ directionRoll: dirRoll.total, distanceMeters: distRoll.total });
    first ??= scatter;
    parts.push(`${game.i18n.localize(scatter.directionLabel)} — ${scatter.finalDistanceMeters}m`);
  }

  state.scatterSummary = parts.join("; ");
  state.canScatter = false;

  if (state.placedRegionUuid && first) {
    const regionDoc = await fromUuid(state.placedRegionUuid);
    if (regionDoc) await shiftRegionByMeters(regionDoc, first.dxMeters, first.dyMeters, { autoTarget: true });
  }

  const content = await foundry.applications.handlebars.renderTemplate(TPL.attack, state);
  await message.update({ content, flags: { [SYSTEM_ID]: { state } } });
}

/**
 * Handle Opposed Test reply from a selected defender token against a Test/Psychic card!
 */
async function handleReplyOpposed(message) {
  const rawState = message.getFlag(SYSTEM_ID, "state");
  if (!rawState) return;
  const defender = resolveDefenderActor();
  if (!defender) return;

  const state = foundry.utils.deepClone(rawState);
  const attacker = state.actorUuid ? await fromUuid(state.actorUuid) : null;
  const charKey = state.opposedCharKey || "wp";
  const skillKey = state.opposedSkillKey || "";

  let defTarget = defender.system.characteristics?.[charKey]?.total ?? 30;
  let defUnnaturalDoS = defender.system.characteristics?.[charKey]?.unnaturalDoS ?? 0;
  if (skillKey) {
    const skInfo = defender.getSkillTarget(skillKey);
    defTarget = skInfo.target;
    defUnnaturalDoS = skInfo.unnaturalDoS;
  } else if (state.kind === "psychic") {
    const psyDef = computeOpposedPsychicDefense({
      defender,
      baseCharacteristicTotal: defTarget
    });
    defTarget = psyDef.effectiveTarget;
  }

  const roll = await new Roll("1d100").evaluate();
  const defOutcome = evaluateD100(roll.total, Math.max(1, Math.min(100, defTarget)), { unnaturalDoS: defUnnaturalDoS });

  const opposed = resolveOpposedTest(
    { success: state.success, dos: state.dos, dof: state.dof },
    defOutcome,
    {
      attackerCharBonus: attacker?.system?.characteristics?.[state.charKey || "wp"]?.bonus ?? 3,
      defenderCharBonus: defender.system.characteristics?.[charKey]?.bonus ?? 3
    }
  );

  const winnerName = opposed.winner === "attacker"
    ? (attacker?.name ?? "Attacker")
    : (opposed.winner === "defender" ? defender.name : game.i18n.localize("ONLY_WAR.Roll.opposedTie"));

  state.opposedOutcomeText = `${defender.name} (${roll.total}/${defTarget}) → ${winnerName} (${opposed.netDoS} ${game.i18n.localize("ONLY_WAR.Roll.dosAbbr")})`;
  const tpl = state.kind === "psychic" ? TPL.psychic : TPL.test;
  const content = await foundry.applications.handlebars.renderTemplate(tpl, state);
  await message.update({ content, flags: { [SYSTEM_ID]: { state } } });
}

/**
 * Handle 1-click Weapon Quality Save / Effect buttons (`flame`, `shocking`, `concussive`, `toxic`, `snare`, `hallucinogenic`, `haywire`).
 */
async function handleQualitySave(qualityKey, rating = 0) {
  if (qualityKey === "haywire") {
    const roll = await new Roll("1d10").evaluate();
    const hw = resolveHaywireField({ roll: roll.total, haywireRating: rating });
    for (const v of resolveTargetActors(a => a.type === "vehicle")) {
      await v.toggleStatusEffect?.("haywire", { active: true });
    }
    ui?.notifications?.info(`${game.i18n.localize("ONLY_WAR.Quality.haywire")} (${hw.total}): ${game.i18n.localize(`ONLY_WAR.Haywire.${hw.intensityKey}`)}`);
    return;
  }

  const targets = resolveTargetActors(a => a.type === "character" || a.type === "npc");
  if (!targets.length) {
    ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.selectOrTargetCreature"));
    return;
  }

  for (const actor of targets) {
    const r = await new Roll("1d100").evaluate();
    if (qualityKey === "flame") {
      const res = resolveFlameHit({ agRoll: r.total, targetAg: actor.system.characteristics?.ag?.total ?? 30 });
      if (res.catchesFire) await actor.toggleStatusEffect?.("onFire", { active: true });
      ui?.notifications?.info(`${actor.name} (${r.total}): ${res.catchesFire ? game.i18n.localize("ONLY_WAR.Status.onFire") : game.i18n.localize("ONLY_WAR.Roll.success")}`);
    } else if (qualityKey === "shocking") {
      const res = resolveShockingHit({
        netWounds: 1,
        tRoll: r.total,
        targetT: actor.system.characteristics?.t?.total ?? 30
      });
      if (res.stunned) {
        await actor.toggleStatusEffect?.("stunned", { active: true });
        await actor.update({ "system.combatState.stunRounds": res.stunRounds });
      }
    } else if (qualityKey === "concussive") {
      const res = resolveConcussiveHit({
        tRoll: r.total,
        targetT: actor.system.characteristics?.t?.total ?? 30,
        concussiveRating: rating,
        rawDamage: 0,
        targetSB: actor.system.characteristics?.s?.bonus ?? 3
      });
      if (res.stunned) {
        await actor.toggleStatusEffect?.("stunned", { active: true });
        await actor.update({ "system.combatState.stunRounds": res.stunRounds });
      }
    } else if (qualityKey === "toxic") {
      const toxDmg = await new Roll("1d10").evaluate();
      const res = resolveToxicHit({
        netWounds: 1,
        tRoll: r.total,
        targetT: actor.system.characteristics?.t?.total ?? 30,
        toxicRating: rating,
        bonusDamageRoll: toxDmg.total
      });
      if (res.poisoned) {
        await actor.update({ "system.wounds.value": Math.max(0, actor.system.wounds.value - res.extraUnsoakedWounds) });
        ui?.notifications?.warn(`${actor.name}: −${res.extraUnsoakedWounds} (${game.i18n.localize("ONLY_WAR.Quality.toxic")})`);
      }
    } else if (qualityKey === "snare") {
      const res = resolveSnareHit({
        agRoll: r.total,
        targetAg: actor.system.characteristics?.ag?.total ?? 30,
        snareRating: rating
      });
      if (res.snared) await actor.toggleStatusEffect?.("snared", { active: true });
    } else if (qualityKey === "hallucinogenic") {
      const delRoll = await new Roll("1d10").evaluate();
      const res = resolveHallucinogenicHit({
        tRoll: r.total,
        targetT: actor.system.characteristics?.t?.total ?? 30,
        rating,
        delusionRoll: delRoll.total
      });
      if (res.hallucinating) await actor.toggleStatusEffect?.("hallucinating", { active: true });
    }
  }
}

/**
 * Register Foundry VTT v14 `renderChatMessageHTML` listener (native HTMLElement) and socket bridge.
 */
export function registerChatHooks() {
  Hooks.on("renderChatMessageHTML", (message, html) => {
    const buttons = html.querySelectorAll?.("[data-ow-action]");
    if (!buttons?.length) return;

    buttons.forEach(btn => {
      btn.addEventListener("click", async event => {
        event.preventDefault();
        const action = btn.dataset.owAction;
        const state = message.getFlag(SYSTEM_ID, "state");

        if (action === "rollDamage" && state) {
          await rollDamageFromState(state);
        } else if (action === "applyDamage" && state) {
          const hitIndex = Number(btn.dataset.hitIndex || 0);
          const targets = resolveTargetActors(a => a.type === "character" || a.type === "npc");
          if (targets.length === 0) {
            ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.selectOrTargetCreature"));
            return;
          }
          for (const t of targets) {
            await applyCreatureHitToActor(t, state, hitIndex);
          }
        } else if (action === "applyVehicleDamage" && state) {
          const hitIndex = Number(btn.dataset.hitIndex || 0);
          const targets = resolveTargetActors(a => a.type === "vehicle");
          if (targets.length === 0) {
            ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.selectOrTargetVehicle"));
            return;
          }
          for (const t of targets) {
            await applyVehicleHitToActor(t, state, hitIndex);
          }
        } else if (action === "applyCriticalInjury" && state?.kind === "critical" && !state.applied) {
          const target = state.targetUuid ? await fromUuid(state.targetUuid) : resolveDefenderActor();
          if (target?.applyCriticalInjury) {
            await target.applyCriticalInjury(state);
            const nextState = foundry.utils.deepClone(state);
            nextState.applied = true;
            await message.update({ flags: { [SYSTEM_ID]: { state: nextState } } });
          }
        } else if (["rollTrauma", "rollMalignancy", "rollMutation"].includes(action) && state?.kind === "psychology") {
          const actor = state.actorUuid ? await fromUuid(state.actorUuid) : null;
          if (!actor?.isOwner) return;
          const method = { rollTrauma: "rollTrauma", rollMalignancy: "rollMalignancy", rollMutation: "rollMutation" }[action];
          await actor[method]?.();
        } else if (action === "reactDodge") {
          await handleReaction(message, "dodge");
        } else if (action === "reactParry") {
          await handleReaction(message, "parry");
        } else if (action === "rollScatter") {
          await handleScatter(message);
        } else if (action === "fateExtraDoS") {
          await handleFateExtraDoS(message);
        } else if (action === "fateReroll") {
          await handleFateReroll(message);
        } else if (action === "replyOpposed") {
          await handleReplyOpposed(message);
        } else if (action === "stepExtended" && state?.extendedState) {
          const actor = state.actorUuid ? await fromUuid(state.actorUuid) : null;
          if (actor) {
            await rollExtendedTest(actor, {
              skillKey: state.skillKey,
              difficulty: state.difficulty,
              situationalMod: state.situationalMod,
              extendedState: state.extendedState
            });
          }
        } else if (action === "qualitySave") {
          await handleQualitySave(btn.dataset.quality, Number(btn.dataset.rating || 0));
        } else if (action === "channelForce" && state) {
          const attacker = state.actorUuid ? await fromUuid(state.actorUuid) : null;
          const targets = resolveTargetActors(a => a.type === "character" || a.type === "npc");
          if (attacker && targets.length > 0) {
            const target = targets[0];
            const pRoll = await new Roll("1d100").evaluate();
            const tRoll = await new Roll("1d100").evaluate();
            const d10Roll = await new Roll("5d10").evaluate();
            const d10Faces = d10Roll.dice[0]?.results?.map(r => r.result) ?? [5, 5, 5, 5, 5];
            const ch = resolveForceWeaponChannel({
              psykerRoll: pRoll.total,
              psykerWP: attacker.system.characteristics?.wp?.total ?? 40,
              psykerWPB: attacker.system.characteristics?.wp?.bonus ?? 4,
              targetRoll: tRoll.total,
              targetWP: target.system.characteristics?.wp?.total ?? 30,
              targetWPB: target.system.characteristics?.wp?.bonus ?? 3,
              d10Results: d10Faces
            });
            if (ch.channeled) {
              await target.update({ "system.wounds.value": Math.max(0, target.system.wounds.value - ch.extraUnsoakedWounds) });
              ui?.notifications?.info(`${attacker.name} → ${target.name}: −${ch.extraUnsoakedWounds} (${game.i18n.localize("ONLY_WAR.Roll.channelForce")})`);
            }
          }
        } else if (action === "placeRegion") {
          const regionDoc = await placeAreaRegion({
            shapeType: btn.dataset.shape || "circle",
            radiusMeters: Number(btn.dataset.radius || 3),
            angle: Number(btn.dataset.angle || 30),
            label: state?.weaponName || "Only War AoE"
          });
          if (regionDoc && state) {
            const nextState = foundry.utils.deepClone(state);
            nextState.placedRegionUuid = regionDoc.uuid;
            await message.update({ flags: { [SYSTEM_ID]: { state: nextState } } });
          }
        } else if (action === "rollPhenomena") {
          const actor = state?.actorUuid ? await fromUuid(state.actorUuid) : null;
          await rollWarpTable({ actor, modifier: Number(btn.dataset.mod || 0), isPerils: false });
        } else if (action === "rollPerils") {
          const uuid = btn.dataset.actorUuid || state?.actorUuid;
          const actor = uuid ? await fromUuid(uuid) : null;
          await rollWarpTable({ actor, modifier: 0, isPerils: true });
        } else if (action === "ultimateSanction") {
          // «Последняя предосторожность» (Core ch. III): 1d5 damage ignoring armour and TB, then reroll Table 7-2.
          const uuid = btn.dataset.actorUuid || state?.actorUuid;
          const actor = uuid ? await fromUuid(uuid) : null;
          if (!actor?.isOwner) return;
          const dmgRoll = await new Roll("1d5").evaluate();
          await actor.sufferDirectDamage(dmgRoll.total, { label: game.i18n.localize("ONLY_WAR.Roll.ultimateSanction"), roll: dmgRoll });
          btn.disabled = true;
          await rollWarpTable({ actor, modifier: Number(btn.dataset.mod || 0), isPerils: false, sanctionReroll: true });
        } else if (action === "clearJam" && state) {
          const actor = state.actorUuid ? await fromUuid(state.actorUuid) : null;
          const weapon = actor?.items?.get(state.weaponId);
          if (weapon?.isOwner) {
            await weapon.update({ "system.jammed": false });
            ui?.notifications?.info(`${weapon.name}: ${game.i18n.localize("ONLY_WAR.Notify.jamCleared")}`);
          }
        }
      });
    });
  });

  Hooks.once("ready", () => {
    game.socket?.on(SOCKET_CHANNEL, async payload => {
      if (!game.user?.isActiveGM || !payload) return;
      if (payload.action === "applyCreatureDamage") {
        const target = await fromUuid(payload.targetUuid);
        if (target) await applyCreatureHitToActor(target, payload.damageState, payload.hitIndex);
      } else if (payload.action === "applyVehicleDamage") {
        const target = await fromUuid(payload.targetUuid);
        if (target) await applyVehicleHitToActor(target, payload.damageState, payload.hitIndex, payload.facing);
      }
    });
  });
}
