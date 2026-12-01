import { ONLY_WAR, SYSTEM_ID } from "../config.mjs";
import {
  computeAmmoSpent,
  computeAttackTarget,
  computeLogisticsTarget,
  evaluateDamageRollFaces,
  parseDamageFormula,
  resolveAttackRoll,
  resolvePsychicFocus
} from "../helpers/combat-rules.mjs";
import { evaluateD100 } from "../helpers/rules.mjs";
import { lookupPerilsOfTheWarp, lookupWarpPhenomena } from "./warp-tables.mjs";

const TPL = {
  test: "systems/only-war/templates/chat/test-card.hbs",
  attack: "systems/only-war/templates/chat/attack-card.hbs",
  damage: "systems/only-war/templates/chat/damage-card.hbs",
  psychic: "systems/only-war/templates/chat/psychic-card.hbs",
  phenomena: "systems/only-war/templates/chat/phenomena-card.hbs",
  item: "systems/only-war/templates/chat/item-card.hbs"
};

function currentMessageMode(explicitMode) {
  return explicitMode || game.settings?.get("core", "messageMode") || "public";
}

function buildDifficultySelectHtml(defaultKey = "challenging") {
  return Object.entries(ONLY_WAR.DIFFICULTIES)
    .map(([key, meta]) => {
      const sel = key === defaultKey ? " selected" : "";
      const label = game.i18n.localize(meta.label);
      return `<option value="${key}"${sel}>${label}</option>`;
    })
    .join("");
}

/**
 * Prompt a clean Foundry v14 DialogV2 for Characteristic / Skill d100 tests.
 */
async function promptD100Dialog({ title, defaultDifficulty = "challenging", defaultModifier = 0 } = {}) {
  const { DialogV2 } = foundry.applications.api;
  const diffLabel = game.i18n.localize("ONLY_WAR.Dialog.difficulty");
  const modLabel = game.i18n.localize("ONLY_WAR.Dialog.situationalMod");
  const content = `
    <div class="only-war ow-dialog-fields">
      <div class="form-group">
        <label>${diffLabel}</label>
        <div class="form-fields">
          <select name="difficulty">${buildDifficultySelectHtml(defaultDifficulty)}</select>
        </div>
      </div>
      <div class="form-group">
        <label>${modLabel}</label>
        <div class="form-fields">
          <input type="number" name="situationalMod" value="${Number(defaultModifier || 0)}" step="5">
        </div>
      </div>
    </div>
  `;

  return DialogV2.prompt({
    window: { title },
    content,
    ok: {
      label: game.i18n.localize("ONLY_WAR.Dialog.roll"),
      icon: "fa-solid fa-dice-d20",
      callback: (_event, button) => {
        const els = button.form.elements;
        return {
          difficulty: els.difficulty.value,
          situationalMod: Number(els.situationalMod.value || 0)
        };
      }
    },
    rejectClose: false
  });
}

/**
 * Execute and post a Characteristic d100 Test.
 */
export async function rollCharacteristicTest(actor, charKey, options = {}) {
  const charMeta = ONLY_WAR.CHARACTERISTICS[charKey];
  const charData = actor?.system?.characteristics?.[charKey];
  if (!charMeta || !charData) return null;

  const title = `${actor.name} — ${game.i18n.localize(charMeta.label)}`;
  let difficulty = options.difficulty ?? "challenging";
  let situationalMod = Number(options.situationalMod ?? 0);

  if (!options.skipDialog) {
    const dialogResult = await promptD100Dialog({ title, defaultDifficulty: difficulty, defaultModifier: situationalMod });
    if (!dialogResult) return null;
    difficulty = dialogResult.difficulty;
    situationalMod = dialogResult.situationalMod;
  }

  const diffMod = ONLY_WAR.DIFFICULTIES[difficulty]?.modifier ?? 0;
  const fatigueMod = actor.system.fatigue?.testPenalty ?? 0;
  const rawTarget = charData.total + diffMod + fatigueMod + situationalMod;
  const effectiveTarget = Math.max(1, Math.min(100, rawTarget));

  const roll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(roll.total, effectiveTarget, { unnaturalDoS: charData.unnaturalDoS });

  const breakdown = [
    { label: game.i18n.localize(charMeta.abbr), value: charData.total }
  ];
  if (diffMod !== 0) breakdown.push({ label: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty].label), value: diffMod });
  if (fatigueMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Status.fatigued"), value: fatigueMod });
  if (situationalMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.situationalMod"), value: situationalMod });

  const canFateReroll = !outcome.success && (actor.system.fate?.value ?? 0) > 0;
  const state = {
    kind: "characteristic",
    actorUuid: actor.uuid,
    charKey,
    effectiveTarget,
    unnaturalDoS: charData.unnaturalDoS,
    title,
    subtitle: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty]?.label ?? "ONLY_WAR.Difficulty.challenging"),
    breakdown,
    rerolled: Boolean(options.rerolled)
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    rollTotal: roll.total,
    ...outcome,
    canFateReroll: canFateReroll && !state.rerolled
  });

  return roll.toMessage(
    {
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content,
      flags: { [SYSTEM_ID]: { state } }
    },
    { messageMode: currentMessageMode(options.messageMode) }
  );
}

/**
 * Execute and post a Skill d100 Test (supports both embedded Skill items and untrained skills).
 */
export async function rollSkillTest(actor, skillKey, options = {}) {
  if (!actor) return null;
  const skillInfo = actor.getSkillTarget(skillKey, {
    specialization: options.specialization ?? "",
    characteristicOverride: options.characteristicOverride ?? ""
  });

  const skillMeta = ONLY_WAR.SKILLS[skillKey];
  const baseLabel = skillInfo.item?.name || (skillMeta ? game.i18n.localize(skillMeta.label) : skillKey);
  const title = `${actor.name} — ${baseLabel}`;

  let difficulty = options.difficulty ?? "challenging";
  let situationalMod = Number(options.situationalMod ?? 0);

  if (!options.skipDialog) {
    const dialogResult = await promptD100Dialog({ title, defaultDifficulty: difficulty, defaultModifier: situationalMod });
    if (!dialogResult) return null;
    difficulty = dialogResult.difficulty;
    situationalMod = dialogResult.situationalMod;
  }

  const diffMod = ONLY_WAR.DIFFICULTIES[difficulty]?.modifier ?? 0;
  const rawTarget = skillInfo.target + diffMod + situationalMod;
  const effectiveTarget = Math.max(1, Math.min(100, rawTarget));

  const roll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(roll.total, effectiveTarget, { unnaturalDoS: skillInfo.unnaturalDoS });

  const charAbbr = game.i18n.localize(ONLY_WAR.CHARACTERISTICS[skillInfo.characteristic]?.abbr ?? "ONLY_WAR.Characteristic.int.abbr");
  const breakdown = [
    { label: charAbbr, value: skillInfo.characteristicTotal },
    { label: game.i18n.localize(ONLY_WAR.SKILL_RANKS[skillInfo.rank]?.label ?? "ONLY_WAR.SkillRank.untrained"), value: skillInfo.rankModifier }
  ];
  if (skillInfo.fatigueModifier !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Status.fatigued"), value: skillInfo.fatigueModifier });
  if (diffMod !== 0) breakdown.push({ label: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty].label), value: diffMod });
  if (situationalMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.situationalMod"), value: situationalMod });

  const canFateReroll = !outcome.success && (actor.system.fate?.value ?? 0) > 0;
  const state = {
    kind: "skill",
    actorUuid: actor.uuid,
    skillKey,
    effectiveTarget,
    unnaturalDoS: skillInfo.unnaturalDoS,
    title,
    subtitle: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty]?.label ?? "ONLY_WAR.Difficulty.challenging"),
    breakdown,
    rerolled: Boolean(options.rerolled)
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    rollTotal: roll.total,
    ...outcome,
    canFateReroll: canFateReroll && !state.rerolled
  });

  return roll.toMessage(
    {
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content,
      flags: { [SYSTEM_ID]: { state } }
    },
    { messageMode: currentMessageMode(options.messageMode) }
  );
}

/**
 * Execute a Weapon Attack (Ranged, Melee, Spray, or Blast) and post an interactive Attack Card.
 */
export async function rollWeaponAttack(actor, weapon, options = {}) {
  if (!actor || !weapon) return null;
  const sys = weapon.system;

  if (sys.jammed) {
    ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.weaponJammed"));
    return null;
  }

  const isMelee = sys.weaponClass === "melee";
  const isThrownOrGrenade = sys.weaponClass === "thrown" || sys.weaponClass === "grenade";
  const effQualities = sys.effectiveQualities ?? sys.qualities ?? {};
  const isSpray = Boolean(effQualities.spray) && !isMelee;

  let attackMode = options.attackMode ?? "standard";
  let aim = options.aim ?? "none";
  let rangeBracket = options.rangeBracket ?? "normal";
  let calledShotLocation = options.calledShotLocation ?? "body";
  let situationalMod = Number(options.situationalMod ?? 0);

  if (!options.skipDialog && !isSpray) {
    const { DialogV2 } = foundry.applications.api;
    const modeOptions = Object.entries(ONLY_WAR.ATTACK_MODES)
      .filter(([key, meta]) => {
        if (isMelee && !meta.melee) return false;
        if (!isMelee && !meta.ranged) return false;
        if (key === "semi" && !(sys.rof?.semi > 0)) return false;
        if (key === "full" && !(sys.rof?.full > 0)) return false;
        if (key === "suppressing" && !(sys.rof?.semi > 0 || sys.rof?.full > 0)) return false;
        return true;
      })
      .map(([k, m]) => `<option value="${k}">${game.i18n.localize(m.label)}</option>`)
      .join("");

    const aimOptions = Object.entries(ONLY_WAR.AIM_MODES)
      .map(([k, m]) => `<option value="${k}">${game.i18n.localize(m.label)}</option>`)
      .join("");

    const rangeOptions = Object.entries(ONLY_WAR.RANGE_BRACKETS)
      .map(([k, m]) => `<option value="${k}"${k === "normal" ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const locOptions = Object.entries(ONLY_WAR.HIT_LOCATIONS)
      .map(([k, m]) => `<option value="${k}"${k === "body" ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const content = `
      <div class="only-war ow-dialog-fields">
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.attackMode")}</label>
          <div class="form-fields"><select name="attackMode">${modeOptions}</select></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.aim")}</label>
          <div class="form-fields"><select name="aim">${aimOptions}</select></div>
        </div>
        ${!isMelee ? `
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.range")}</label>
          <div class="form-fields"><select name="rangeBracket">${rangeOptions}</select></div>
        </div>` : ""}
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.calledLocation")}</label>
          <div class="form-fields"><select name="calledShotLocation">${locOptions}</select></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.situationalMod")}</label>
          <div class="form-fields"><input type="number" name="situationalMod" value="${situationalMod}" step="5"></div>
        </div>
      </div>
    `;

    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${weapon.name}` },
      content,
      ok: {
        label: game.i18n.localize("ONLY_WAR.Dialog.attack"),
        icon: "fa-solid fa-crosshairs",
        callback: (_ev, btn) => {
          const els = btn.form.elements;
          return {
            attackMode: els.attackMode.value,
            aim: els.aim.value,
            rangeBracket: els.rangeBracket?.value ?? "normal",
            calledShotLocation: els.calledShotLocation.value,
            situationalMod: Number(els.situationalMod.value || 0)
          };
        }
      },
      rejectClose: false
    });
    if (!chosen) return null;
    attackMode = chosen.attackMode;
    aim = chosen.aim;
    rangeBracket = chosen.rangeBracket;
    calledShotLocation = chosen.calledShotLocation;
    situationalMod = chosen.situationalMod;
  }

  // Deduct ammunition for ranged weapons with clips
  let ammoNote = "";
  if (!isMelee && !isThrownOrGrenade && sys.clip.max > 0) {
    const spent = computeAmmoSpent({
      attackMode,
      rofSemi: sys.rof.semi,
      rofFull: sys.rof.full,
      ammoPerShot: sys.ammoPerShot ?? 1,
      isStorm: Boolean(effQualities.storm),
      isTwinLinked: Boolean(effQualities.twinLinked)
    });
    const actualSpent = Math.min(sys.clip.value, spent);
    if (sys.clip.value <= 0) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.clipEmpty"));
      return null;
    }
    const remainingClip = Math.max(0, sys.clip.value - actualSpent);
    await weapon.update({ "system.clip.value": remainingClip });
    ammoNote = `${game.i18n.localize("ONLY_WAR.Roll.ammoRemaining")}: ${remainingClip} / ${sys.clip.max} (−${actualSpent})`;
  }

  // Target size modifier from first targeted Token if any
  const firstTargetToken = [...(game.user?.targets ?? [])][0];
  const targetActor = firstTargetToken?.actor ?? null;
  const targetSize = targetActor?.system?.size ?? 4;
  const targetSizeMod = targetActor ? (ONLY_WAR.SIZES[targetSize]?.hitModifier ?? 0) : 0;
  const isVehicleTarget = targetActor?.type === "vehicle";

  const charKey = isMelee ? "ws" : "bs";
  const charData = actor.system.characteristics?.[charKey] ?? { total: 35, bonus: 3, unnaturalDoS: 0 };

  const targetCalc = computeAttackTarget({
    characteristicTotal: charData.total,
    attackMode,
    aim,
    rangeBracket,
    isMelee,
    craftsmanshipHitBonus: sys.craftsmanshipHitBonus ?? 0,
    isTwinLinked: Boolean(effQualities.twinLinked),
    isAccurate: Boolean(effQualities.accurate),
    isInaccurate: Boolean(effQualities.inaccurate),
    isScatter: Boolean(effQualities.scatter),
    fatiguePenalty: actor.system.fatigue?.testPenalty ?? 0,
    targetSizeMod,
    situationalMod
  });

  const roll = isSpray ? await new Roll("0").evaluate() : await new Roll("1d100").evaluate();
  const attackOutcome = resolveAttackRoll({
    roll: roll.total,
    effectiveTarget: targetCalc.effectiveTarget,
    unnaturalDoS: charData.unnaturalDoS ?? 0,
    attackMode,
    calledShotLocation,
    isVehicleTarget,
    rofSemi: sys.rof.semi,
    rofFull: sys.rof.full,
    wsBonus: actor.system.characteristics?.ws?.bonus ?? 3,
    isMelee,
    isThrownOrGrenade,
    isSpray,
    bestCraftsmanship: sys.craftsmanship === "best",
    reliable: Boolean(effQualities.reliable),
    unreliable: Boolean(effQualities.unreliable),
    lasMode: sys.weaponGroup === "las" ? sys.lasMode : "standard",
    isStorm: Boolean(effQualities.storm),
    isTwinLinked: Boolean(effQualities.twinLinked)
  });

  if (attackOutcome.jammed) {
    await weapon.update({ "system.jammed": true, "system.clip.value": 0 });
  }

  // Determine AoE Scene Region preset if weapon has Blast (X), Smoke (X), or Spray
  let areaTemplate = null;
  if (isSpray) {
    areaTemplate = { shapeType: "cone", radiusMeters: sys.effectiveRange || 30, angle: 30 };
  } else if (effQualities.blast?.value > 0) {
    areaTemplate = { shapeType: "circle", radiusMeters: effQualities.blast.value, angle: 0 };
  } else if (effQualities.smoke?.value > 0) {
    areaTemplate = { shapeType: "circle", radiusMeters: effQualities.smoke.value, angle: 0 };
  }

  const hitLocationLabels = attackOutcome.hitLocations.map(loc =>
    game.i18n.localize(ONLY_WAR.HIT_LOCATIONS[loc]?.label ?? "ONLY_WAR.HitLocation.body")
  );

  const comradeWarning = Boolean(
    attackOutcome.success
      && attackOutcome.isDouble
      && targetActor?.type === "character"
      && targetActor.system.comrade?.inCohesion
  );

  const state = {
    kind: "attack",
    actorUuid: actor.uuid,
    weaponId: weapon.id,
    weaponName: weapon.name,
    attackMode,
    attackModeLabel: game.i18n.localize(ONLY_WAR.ATTACK_MODES[attackMode]?.label ?? "ONLY_WAR.AttackMode.standard"),
    aim,
    rangeBracket,
    effectiveTarget: targetCalc.effectiveTarget,
    unnaturalDoS: charData.unnaturalDoS ?? 0,
    dos: attackOutcome.dos,
    hitCount: attackOutcome.hitCount,
    hitLocations: attackOutcome.hitLocations,
    vehicleLocation: attackOutcome.vehicleLocation,
    isMelee,
    isSpray,
    areaTemplate,
    ammoNote,
    rerolled: Boolean(options.rerolled)
  };

  const canFateReroll = !isSpray && !attackOutcome.success && (actor.system.fate?.value ?? 0) > 0 && !state.rerolled;

  const content = await foundry.applications.handlebars.renderTemplate(TPL.attack, {
    ...state,
    rollTotal: roll.total,
    ...attackOutcome,
    hitLocationLabels,
    hitLocationsJoined: hitLocationLabels.join(", "),
    comradeWarning,
    canRollDamage: attackOutcome.success || isSpray,
    canFateReroll
  });

  if (isSpray) {
    return ChatMessage.implementation.create(
      ChatMessage.applyMode(
        {
          author: game.user.id,
          speaker: ChatMessage.implementation.getSpeaker({ actor }),
          content,
          flags: { [SYSTEM_ID]: { state } }
        },
        currentMessageMode(options.messageMode)
      )
    );
  }

  return roll.toMessage(
    {
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content,
      flags: { [SYSTEM_ID]: { state } }
    },
    { messageMode: currentMessageMode(options.messageMode) }
  );
}

/**
 * Roll Weapon or Psychic Power Damage from an Attack/Psychic ChatMessage state.
 */
export async function rollDamageFromState(state, options = {}) {
  const actor = state.actorUuid ? await fromUuid(state.actorUuid) : null;
  if (!actor) return null;

  let title = state.weaponName || state.powerName || actor.name;
  let formula = "1d10";
  let extraBonus = 0;
  let damageType = "impact";
  let penetration = 0;
  let effQualities = {};
  let hitLocations = state.hitLocations?.length ? state.hitLocations : ["body"];
  const hitDoS = Number(state.dos ?? 1);

  if (state.kind === "attack") {
    const weapon = actor.items.get(state.weaponId);
    if (!weapon) return null;
    const sys = weapon.system;
    formula = sys.damage.formula;
    extraBonus = Number(sys.effectiveDamageBonus ?? 0);
    if (sys.damage.addSB) {
      const rawSb = actor.system.characteristics?.s?.bonus ?? 0;
      extraBonus += sys.damage.maxSB !== null && sys.damage.maxSB !== undefined
        ? Math.min(rawSb, sys.damage.maxSB)
        : rawSb;
    }
    // Horde bonus dice (+1d10 per 10 Magnitude, max +2d10)
    const hordeDice = actor.system.horde?.damageBonusDice ?? 0;
    // Accurate aimed single-shot bonus dice (+1d10 per 2 extra DoS, max +2d10)
    effQualities = sys.effectiveQualities ?? sys.qualities ?? {};
    let accurateBonusDice = 0;
    if (effQualities.accurate && state.aim !== "none" && state.attackMode === "standard" && hitDoS >= 3) {
      accurateBonusDice = Math.min(2, Math.floor((hitDoS - 1) / 2));
    }
    const extraDice = hordeDice + accurateBonusDice + (effQualities.maximal && sys.maximalActive ? 1 : 0);
    if (extraDice > 0) {
      const parsed = parseDamageFormula(formula, 0);
      formula = `${parsed.diceCount + extraDice}d${parsed.dieFaces}${parsed.flatBonus >= 0 ? `+${parsed.flatBonus}` : parsed.flatBonus}`;
    }
    damageType = sys.effectiveDamageType ?? sys.damage.type;
    penetration = sys.effectivePenetration ?? sys.penetration;
  } else if (state.kind === "psychic") {
    const power = actor.items.get(state.powerId);
    if (!power) return null;
    const atk = power.system.attack;
    const pr = Number(state.effectivePR ?? 1);
    formula = atk.damageFormula || "1d10";
    extraBonus = pr * Number(atk.damagePerPR ?? 0);
    damageType = atk.damageType || "energy";
    penetration = Number(atk.penetration ?? 0) + pr * Number(atk.penPerPR ?? 0);
    effQualities = atk.qualities ?? {};
    title = power.name;
  }

  const parsed = parseDamageFormula(formula, extraBonus);
  const tearing = Boolean(effQualities.tearing);
  const primitiveRating = effQualities.primitive?.value ?? null;
  const provenRating = effQualities.proven?.value ?? null;
  const vengefulThreshold = effQualities.vengeful?.value ?? 10;
  const replaceWithDoS = Boolean(
    !state.isSpray
      && (game.settings?.get(SYSTEM_ID, "autoReplaceDamageWithDoS") ?? true)
  );

  const hits = [];
  const rolls = [];

  for (const loc of hitLocations) {
    const diceToRoll = parsed.diceCount + (tearing ? 1 : 0);
    const dmgRoll = await new Roll(`${diceToRoll}d${parsed.dieFaces}`).evaluate();
    rolls.push(dmgRoll);
    const faces = dmgRoll.dice[0]?.results?.map(r => r.result) ?? [dmgRoll.total];

    const evalRes = evaluateDamageRollFaces(faces, {
      keepCount: parsed.diceCount,
      dieFaces: parsed.dieFaces,
      flatBonus: parsed.flatBonus,
      tearing,
      primitiveRating,
      provenRating,
      vengefulThreshold,
      hitDoS,
      replaceLowestWithDoS: replaceWithDoS
    });

    let critRoll = null;
    if (evalRes.righteousFury) {
      const rfRoll = await new Roll("1d5").evaluate();
      rolls.push(rfRoll);
      critRoll = rfRoll.total;
    }

    hits.push({
      location: loc,
      locationLabel: game.i18n.localize(ONLY_WAR.HIT_LOCATIONS[loc]?.label ?? "ONLY_WAR.HitLocation.body"),
      totalDamage: evalRes.totalDamage,
      replacedByDoS: evalRes.keptDice.some(d => d.replacedByDoS),
      righteousFury: evalRes.righteousFury,
      critRoll
    });
  }

  const damageState = {
    kind: "damage",
    actorUuid: actor.uuid,
    title,
    damageType,
    damageTypeLabel: game.i18n.localize(ONLY_WAR.DAMAGE_TYPES[damageType]?.label ?? "ONLY_WAR.DamageType.impact"),
    penetration,
    hitDoS,
    fellingRating: effQualities.felling?.value ?? 0,
    hasRazorSharp: Boolean(effQualities.razorSharp),
    isMeltaShortRange: Boolean(effQualities.melta) && (state.rangeBracket === "pointBlank" || state.rangeBracket === "short"),
    isLance: Boolean(effQualities.lance),
    hits
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.damage, damageState);

  return ChatMessage.implementation.create(
    ChatMessage.applyMode(
      {
        author: game.user.id,
        speaker: ChatMessage.implementation.getSpeaker({ actor }),
        content,
        rolls,
        flags: { [SYSTEM_ID]: { state: damageState } }
      },
      currentMessageMode(options.messageMode)
    )
  );
}

/**
 * Execute a Focus Power test (Chapter VII, Table 7-1).
 */
export async function rollPsychicPower(actor, power, options = {}) {
  if (!actor || !power) return null;
  const sys = power.system;
  const basePR = Math.max(1, actor.system.psy?.rating ?? 1);
  const psyClass = actor.system.psy?.class ?? "bound";
  const maxPush = actor.system.psy?.maxPushBonus ?? 3;

  let mode = options.mode ?? "unfettered";
  let pushBonus = Number(options.pushBonus ?? 1);
  let situationalMod = Number(options.situationalMod ?? 0);

  if (!options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const modeChoices = Object.entries(ONLY_WAR.PSY_MODES)
      .filter(([k]) => !(psyClass === "daemonic" && k === "fettered"))
      .map(([k, label]) => `<option value="${k}"${k === mode ? " selected" : ""}>${game.i18n.localize(label)}</option>`)
      .join("");

    const content = `
      <div class="only-war ow-dialog-fields">
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.psyMode")}</label>
          <div class="form-fields"><select name="mode">${modeChoices}</select></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.pushBonus")} (1–${maxPush})</label>
          <div class="form-fields"><input type="number" name="pushBonus" value="1" min="1" max="${maxPush}"></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.situationalMod")}</label>
          <div class="form-fields"><input type="number" name="situationalMod" value="0" step="5"></div>
        </div>
      </div>
    `;

    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${power.name}` },
      content,
      ok: {
        label: game.i18n.localize("ONLY_WAR.Dialog.focusPower"),
        icon: "fa-solid fa-bolt",
        callback: (_ev, btn) => {
          const els = btn.form.elements;
          return {
            mode: els.mode.value,
            pushBonus: Number(els.pushBonus.value || 1),
            situationalMod: Number(els.situationalMod.value || 0)
          };
        }
      },
      rejectClose: false
    });
    if (!chosen) return null;
    mode = chosen.mode;
    pushBonus = chosen.pushBonus;
    situationalMod = chosen.situationalMod;
  }

  const charKey = sys.focusPower.characteristic || "wp";
  const charData = actor.system.characteristics?.[charKey] ?? { total: 35, unnaturalDoS: 0 };
  const diffMod = ONLY_WAR.DIFFICULTIES[sys.focusPower.difficulty]?.modifier ?? 0;
  const sustainedCount = actor.system.psy?.sustained?.length ?? 0;

  const roll = await new Roll("1d100").evaluate();
  const focusOutcome = resolvePsychicFocus({
    roll: roll.total,
    characteristicTotal: charData.total,
    difficultyMod: diffMod,
    situationalMod,
    fatiguePenalty: actor.system.fatigue?.testPenalty ?? 0,
    unnaturalDoS: charData.unnaturalDoS ?? 0,
    basePsyRating: basePR,
    sustainedCount,
    psykerClass: psyClass,
    mode,
    pushBonus
  });

  if (focusOutcome.gainsFatigue > 0 && actor.system.fatigue) {
    await actor.update({ "system.fatigue.value": actor.system.fatigue.value + focusOutcome.gainsFatigue });
  }

  const rev = roll.total > 0 ? (roll.total % 10) * 10 + Math.floor(roll.total / 10) : 50;
  let hitLoc = "body";
  for (const [k, meta] of Object.entries(ONLY_WAR.HIT_LOCATIONS)) {
    if (rev >= meta.min && rev <= meta.max) {
      hitLoc = k;
      break;
    }
  }

  const state = {
    kind: "psychic",
    actorUuid: actor.uuid,
    powerId: power.id,
    powerName: power.name,
    mode: focusOutcome.mode,
    modeLabel: game.i18n.localize(ONLY_WAR.PSY_MODES[focusOutcome.mode]),
    effectivePR: focusOutcome.effectivePR,
    effectiveTarget: focusOutcome.effectiveTarget,
    unnaturalDoS: charData.unnaturalDoS ?? 0,
    dos: focusOutcome.dos,
    hitLocations: [hitLoc],
    triggersPhenomena: focusOutcome.triggersPhenomena,
    phenomenaModifier: focusOutcome.phenomenaModifier,
    gainsFatigue: focusOutcome.gainsFatigue,
    rerolled: Boolean(options.rerolled)
  };

  const canFateReroll = !focusOutcome.success && (actor.system.fate?.value ?? 0) > 0 && !state.rerolled;

  const content = await foundry.applications.handlebars.renderTemplate(TPL.psychic, {
    ...state,
    rollTotal: roll.total,
    ...focusOutcome,
    canRollDamage: focusOutcome.success && Boolean(sys.attack?.enabled),
    canFateReroll
  });

  return roll.toMessage(
    {
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content,
      flags: { [SYSTEM_ID]: { state } }
    },
    { messageMode: currentMessageMode(options.messageMode) }
  );
}

/**
 * Roll on Table 7-2 (Psychic Phenomena) or Table 7-3 (Perils of the Warp).
 */
export async function rollWarpTable({ actor = null, modifier = 0, isPerils = false, messageMode } = {}) {
  const roll = await new Roll("1d100").evaluate();
  const total = roll.total + Number(modifier ?? 0);
  const entry = isPerils ? lookupPerilsOfTheWarp(total) : lookupWarpPhenomena(total);
  const ns = isPerils ? "Perils" : "Phenomena";

  const content = await foundry.applications.handlebars.renderTemplate(TPL.phenomena, {
    title: game.i18n.localize(isPerils ? "ONLY_WAR.Roll.perilsTitle" : "ONLY_WAR.Roll.phenomenaTitle"),
    rollTotal: total,
    baseRoll: roll.total,
    modifier: Number(modifier ?? 0),
    entryTitle: game.i18n.localize(`ONLY_WAR.${ns}.${entry.key}.title`),
    entryText: game.i18n.localize(`ONLY_WAR.${ns}.${entry.key}.text`),
    triggersPerils: !isPerils && Boolean(entry.triggersPerils)
  });

  return roll.toMessage(
    {
      speaker: actor ? ChatMessage.implementation.getSpeaker({ actor }) : undefined,
      content
    },
    { messageMode: currentMessageMode(messageMode) }
  );
}

/**
 * Execute a Regiment / Character Logistics Test (Chapter VI).
 */
export async function rollLogisticsTest(actor, options = {}) {
  if (!actor) return null;
  const baseRating = actor.system.logistics?.effectiveRating ?? 10;

  let availability = options.availability ?? "common";
  let craftsmanship = options.craftsmanship ?? "common";
  let isFavoured = Boolean(options.isFavoured);
  let situationalMod = Number(options.situationalMod ?? 0);

  if (!options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const availHtml = Object.entries(ONLY_WAR.AVAILABILITIES)
      .map(([k, m]) => `<option value="${k}"${k === availability ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");
    const craftHtml = Object.entries(ONLY_WAR.CRAFTSMANSHIP)
      .map(([k, m]) => `<option value="${k}"${k === craftsmanship ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const content = `
      <div class="only-war ow-dialog-fields">
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Item.Physical.FIELDS.availability.label")}</label>
          <div class="form-fields"><select name="availability">${availHtml}</select></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Item.Physical.FIELDS.craftsmanship.label")}</label>
          <div class="form-fields"><select name="craftsmanship">${craftHtml}</select></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.favouredWeapon")}</label>
          <div class="form-fields"><input type="checkbox" name="isFavoured" ${isFavoured ? "checked" : ""}></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.situationalMod")}</label>
          <div class="form-fields"><input type="number" name="situationalMod" value="${situationalMod}" step="5"></div>
        </div>
      </div>
    `;

    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${game.i18n.localize("ONLY_WAR.Actor.Regiment.FIELDS.logistics.label")}` },
      content,
      ok: {
        label: game.i18n.localize("ONLY_WAR.Dialog.roll"),
        icon: "fa-solid fa-boxes-stacked",
        callback: (_ev, btn) => {
          const els = btn.form.elements;
          return {
            availability: els.availability.value,
            craftsmanship: els.craftsmanship.value,
            isFavoured: els.isFavoured.checked,
            situationalMod: Number(els.situationalMod.value || 0)
          };
        }
      },
      rejectClose: false
    });
    if (!chosen) return null;
    availability = chosen.availability;
    craftsmanship = chosen.craftsmanship;
    isFavoured = chosen.isFavoured;
    situationalMod = chosen.situationalMod;
  }

  const calc = computeLogisticsTarget({
    effectiveLogisticsRating: baseRating,
    availability,
    craftsmanship,
    isFavoured,
    situationalMod
  });

  const roll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(roll.total, calc.effectiveTarget);

  const breakdown = [
    { label: game.i18n.localize("ONLY_WAR.Actor.Regiment.FIELDS.logistics.label"), value: baseRating },
    { label: game.i18n.localize(ONLY_WAR.AVAILABILITIES[availability].label), value: calc.availabilityMod }
  ];
  if (calc.craftsmanshipMod !== 0) {
    breakdown.push({ label: game.i18n.localize(ONLY_WAR.CRAFTSMANSHIP[craftsmanship].label), value: calc.craftsmanshipMod });
  }
  if (calc.favouredMod !== 0) {
    breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.favouredWeapon"), value: calc.favouredMod });
  }
  if (calc.situationalMod !== 0) {
    breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.situationalMod"), value: calc.situationalMod });
  }

  const state = {
    kind: "logistics",
    actorUuid: actor.uuid,
    effectiveTarget: calc.effectiveTarget,
    unnaturalDoS: 0,
    title: `${actor.name} — ${game.i18n.localize("ONLY_WAR.Actor.Regiment.FIELDS.logistics.label")}`,
    subtitle: game.i18n.localize(ONLY_WAR.AVAILABILITIES[availability].label),
    breakdown,
    rerolled: false
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    rollTotal: roll.total,
    ...outcome,
    canFateReroll: false
  });

  return roll.toMessage(
    {
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content,
      flags: { [SYSTEM_ID]: { state } }
    },
    { messageMode: currentMessageMode(options.messageMode) }
  );
}

/**
 * Post any Item (Talent, Trait, Order, Gear, Injury, etc.) cleanly to Chat.
 */
export async function postItemToChat(item, { messageMode } = {}) {
  if (!item) return null;
  const actor = item.actor;
  const enrichedDescription = await foundry.applications.ux.TextEditor.implementation.enrichHTML(
    item.system?.description ?? "",
    {
      secrets: item.isOwner,
      rollData: item.getRollData(),
      relativeTo: item
    }
  );

  const content = await foundry.applications.handlebars.renderTemplate(TPL.item, {
    itemName: item.name,
    itemTypeLabel: game.i18n.localize(`TYPES.Item.${item.type}`),
    enrichedDescription
  });

  return ChatMessage.implementation.create(
    ChatMessage.applyMode(
      {
        author: game.user.id,
        speaker: actor ? ChatMessage.implementation.getSpeaker({ actor }) : undefined,
        content,
        flags: { [SYSTEM_ID]: { itemUuid: item.uuid } }
      },
      currentMessageMode(messageMode)
    )
  );
}
