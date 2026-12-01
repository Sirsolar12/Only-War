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
import {
  computeAssistanceModifiers,
  computeSmartRangeBracket,
  computeTargetConditionModifiers,
  createExtendedTestState,
  evaluateExtendedTestStep,
  measureTokenDistanceMeters
} from "../helpers/test-resolution.mjs";
import {
  computeAntiAirModifier,
  computeOgrynWeaponPenalty,
  computeParryModifier,
  computeTwoWeaponPenalties,
  evaluateFearTest,
  evaluateReactionDefense,
  resolveCriticalTableLookup,
  resolvePlasmaOverheat,
  resolvePowerFieldWeaponBreak
} from "../helpers/weapon-qualities.mjs";
import { detectBestToolBonusForSkill } from "../helpers/inventory-automation.mjs";
import {
  computeForceWeaponBonuses,
  resolvePsychicAttackHits,
  resolveWarpPhenomenaMitigation
} from "../helpers/psykana-automation.mjs";
import {
  computePassiveTalentAttackModifiers,
  computePassiveTalentDamageModifiers,
  computeTalentPsychicModifiers,
  evaluatePsychologyAndDowntimeTalents,
  getActorCombatTalentCapabilities
} from "../helpers/talent-automation.mjs";
import { evaluateCreatureTraitProfile } from "../helpers/trait-order-automation.mjs";
import {
  computeGravityEffects,
  computeVisibilityModifiers
} from "../helpers/cover-environment.mjs";
import {
  computeAltitudeBandMatrix,
  computeFormationBonus,
  computeVehicleSpeedModifiers
} from "../helpers/vehicle-combat.mjs";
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
 * Prompt a clean Foundry v14 DialogV2 for Characteristic / Skill d100 tests,
 * supporting Difficulty, Situational Modifier, Assistance, Opposed Test, and Pre-roll Fate `+10`.
 */
async function promptD100Dialog({
  title,
  defaultDifficulty = "challenging",
  defaultModifier = 0,
  canSpendFate = false
} = {}) {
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
      <div class="form-group">
        <label>${game.i18n.localize("ONLY_WAR.Dialog.assistCount")}</label>
        <div class="form-fields">
          <input type="number" name="alliedAssistants" value="0" min="0" max="2" step="1">
        </div>
      </div>
      <div class="form-group">
        <label>${game.i18n.localize("ONLY_WAR.Dialog.isOpposed")}</label>
        <div class="form-fields">
          <input type="checkbox" name="isOpposed">
        </div>
      </div>
      ${canSpendFate ? `
      <div class="form-group">
        <label>${game.i18n.localize("ONLY_WAR.FateUse.bonus10")}</label>
        <div class="form-fields">
          <input type="checkbox" name="fatePreBonus">
        </div>
      </div>` : ""}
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
          situationalMod: Number(els.situationalMod.value || 0),
          alliedAssistants: Math.max(0, Number(els.alliedAssistants?.value || 0)),
          isOpposed: Boolean(els.isOpposed?.checked),
          fatePreBonus: Boolean(els.fatePreBonus?.checked)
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

  const title = options.title ?? `${actor.name} — ${game.i18n.localize(charMeta.label)}`;
  let difficulty = options.difficulty ?? "challenging";
  let situationalMod = Number(options.situationalMod ?? 0);
  let alliedAssistants = Number(options.alliedAssistants ?? 0);
  let hasComradeAssist = Boolean(options.hasComradeAssist);
  let isOpposed = Boolean(options.isOpposed);
  let fatePreBonus = Boolean(options.fatePreBonus);

  if (!options.skipDialog) {
    const dialogResult = await promptD100Dialog({
      title,
      defaultDifficulty: difficulty,
      defaultModifier: situationalMod,
      canSpendFate: (actor.system.fate?.value ?? 0) > 0
    });
    if (!dialogResult) return null;
    difficulty = dialogResult.difficulty;
    situationalMod = dialogResult.situationalMod;
    alliedAssistants = dialogResult.alliedAssistants;
    isOpposed = dialogResult.isOpposed;
    fatePreBonus = dialogResult.fatePreBonus;
  }

  let fateBonus = 0;
  if (fatePreBonus && (actor.system.fate?.value ?? 0) > 0) {
    const ok = await actor.spendFate?.("bonus10");
    if (ok) fateBonus = 10;
  }

  const assist = computeAssistanceModifiers({ hasComradeAssist, alliedAssistants });
  const diffMod = ONLY_WAR.DIFFICULTIES[difficulty]?.modifier ?? 0;
  const fatigueMod = actor.system.fatigue?.testPenalty ?? 0;
  const rawTarget = charData.total + diffMod + fatigueMod + situationalMod + assist.targetBonus + fateBonus;
  const effectiveTarget = Math.max(1, Math.min(100, rawTarget));

  const roll = await new Roll("1d100").evaluate();
  const baseOutcome = evaluateD100(roll.total, effectiveTarget, { unnaturalDoS: charData.unnaturalDoS });
  const outcome = {
    ...baseOutcome,
    dos: baseOutcome.success ? baseOutcome.dos + assist.extraDoS : 0
  };

  const breakdown = [
    { label: game.i18n.localize(charMeta.abbr), value: charData.total }
  ];
  if (diffMod !== 0) breakdown.push({ label: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty].label), value: diffMod });
  if (fatigueMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Status.fatigued"), value: fatigueMod });
  if (assist.targetBonus !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.assistCount"), value: assist.targetBonus });
  if (fateBonus !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.FateUse.bonus10"), value: fateBonus });
  if (situationalMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.situationalMod"), value: situationalMod });

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
  const state = {
    kind: "characteristic",
    actorUuid: actor.uuid,
    charKey,
    effectiveTarget,
    unnaturalDoS: charData.unnaturalDoS,
    extraDoS: assist.extraDoS,
    rollTotal: roll.total,
    success: outcome.success,
    dos: outcome.dos,
    dof: outcome.dof,
    isOpposed,
    opposedCharKey: options.opposedCharKey ?? charKey,
    opposedSkillKey: options.opposedSkillKey ?? "",
    title,
    subtitle: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty]?.label ?? "ONLY_WAR.Difficulty.challenging"),
    breakdown,
    rerolled: Boolean(options.rerolled),
    fateExtraUsed: false
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    ...outcome,
    canFateExtraDoS: outcome.success && hasFateLeft,
    canFateReroll: !outcome.success && hasFateLeft && !state.rerolled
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
    characteristicOverride: options.characteristicOverride ?? "",
    situationalMod: Number(options.situationalMod ?? 0)
  });

  const skillMeta = ONLY_WAR.SKILLS[skillKey];
  const baseLabel = skillInfo.item?.name || (skillMeta ? game.i18n.localize(skillMeta.label) : skillKey);
  const title = options.title ?? `${actor.name} — ${baseLabel}`;

  let difficulty = options.difficulty ?? "challenging";
  let situationalMod = Number(options.situationalMod ?? 0);
  let alliedAssistants = Number(options.alliedAssistants ?? 0);
  let hasComradeAssist = Boolean(options.hasComradeAssist);
  let isOpposed = Boolean(options.isOpposed);
  let fatePreBonus = Boolean(options.fatePreBonus);

  if (!options.skipDialog) {
    const dialogResult = await promptD100Dialog({
      title,
      defaultDifficulty: difficulty,
      defaultModifier: situationalMod,
      canSpendFate: (actor.system.fate?.value ?? 0) > 0
    });
    if (!dialogResult) return null;
    difficulty = dialogResult.difficulty;
    situationalMod = dialogResult.situationalMod;
    alliedAssistants = dialogResult.alliedAssistants;
    isOpposed = dialogResult.isOpposed;
    fatePreBonus = dialogResult.fatePreBonus;
  }

  let fateBonus = 0;
  if (fatePreBonus && (actor.system.fate?.value ?? 0) > 0) {
    const ok = await actor.spendFate?.("bonus10");
    if (ok) fateBonus = 10;
  }

  const assist = computeAssistanceModifiers({ hasComradeAssist, alliedAssistants });
  const toolInfo = detectBestToolBonusForSkill(actor, skillKey);
  const diffMod = ONLY_WAR.DIFFICULTIES[difficulty]?.modifier ?? 0;
  const rawTarget = skillInfo.target + diffMod + situationalMod + assist.targetBonus + fateBonus + toolInfo.toolBonus;
  const effectiveTarget = Math.max(1, Math.min(100, rawTarget));

  const roll = await new Roll("1d100").evaluate();
  const baseOutcome = evaluateD100(roll.total, effectiveTarget, { unnaturalDoS: skillInfo.unnaturalDoS });
  const outcome = {
    ...baseOutcome,
    dos: baseOutcome.success ? baseOutcome.dos + assist.extraDoS + (skillInfo.talentExtraDoS ?? 0) : 0,
    dof: !baseOutcome.success ? Math.max(1, baseOutcome.dof - (skillInfo.maxDofReduction ?? 0)) : 0
  };

  const charAbbr = game.i18n.localize(ONLY_WAR.CHARACTERISTICS[skillInfo.characteristic]?.abbr ?? "ONLY_WAR.Characteristic.int.abbr");
  const breakdown = [
    { label: charAbbr, value: skillInfo.characteristicTotal },
    { label: game.i18n.localize(ONLY_WAR.SKILL_RANKS[skillInfo.rank]?.label ?? "ONLY_WAR.SkillRank.untrained"), value: skillInfo.rankModifier }
  ];
  if (skillInfo.fatigueModifier !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Status.fatigued"), value: skillInfo.fatigueModifier });
  if (diffMod !== 0) breakdown.push({ label: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty].label), value: diffMod });
  if (toolInfo.toolBonus !== 0 && toolInfo.toolName) breakdown.push({ label: toolInfo.toolName, value: toolInfo.toolBonus });
  if (assist.targetBonus !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.assistCount"), value: assist.targetBonus });
  if (fateBonus !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.FateUse.bonus10"), value: fateBonus });
  if (situationalMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Dialog.situationalMod"), value: situationalMod });

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
  const state = {
    kind: "skill",
    actorUuid: actor.uuid,
    skillKey,
    charKey: skillInfo.characteristic,
    effectiveTarget,
    unnaturalDoS: skillInfo.unnaturalDoS,
    extraDoS: assist.extraDoS,
    rollTotal: roll.total,
    success: outcome.success,
    dos: outcome.dos,
    dof: outcome.dof,
    isOpposed,
    opposedSkillKey: options.opposedSkillKey ?? skillKey,
    opposedCharKey: options.opposedCharKey ?? skillInfo.characteristic,
    title,
    subtitle: game.i18n.localize(ONLY_WAR.DIFFICULTIES[difficulty]?.label ?? "ONLY_WAR.Difficulty.challenging"),
    breakdown,
    rerolled: Boolean(options.rerolled),
    fateExtraUsed: false
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    ...outcome,
    canFateExtraDoS: outcome.success && hasFateLeft,
    canFateReroll: !outcome.success && hasFateLeft && !state.rerolled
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
 * Start or step an Extended Skill Test (Chapter I), tracking cumulative DoS and mishaps right on the Chat Card.
 */
export async function rollExtendedTest(actor, options = {}) {
  if (!actor) return null;
  const skillKey = options.skillKey || "techUse";
  const difficulty = options.difficulty || "challenging";
  const baseExtended = options.extendedState || createExtendedTestState({
    title: options.title || "",
    skillKey,
    difficulty,
    requiredDoS: options.requiredDoS ?? 10,
    maxAttempts: options.maxAttempts ?? 5
  });

  const skillInfo = actor.getSkillTarget(skillKey);
  const diffMod = ONLY_WAR.DIFFICULTIES[difficulty]?.modifier ?? 0;
  const effectiveTarget = Math.max(1, Math.min(100, skillInfo.target + diffMod + Number(options.situationalMod ?? 0)));

  const roll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(roll.total, effectiveTarget, { unnaturalDoS: skillInfo.unnaturalDoS });
  const nextExtended = evaluateExtendedTestStep(baseExtended, outcome);

  const skillMeta = ONLY_WAR.SKILLS[skillKey];
  const label = skillInfo.item?.name || (skillMeta ? game.i18n.localize(skillMeta.label) : skillKey);
  const state = {
    kind: "extended",
    actorUuid: actor.uuid,
    skillKey,
    difficulty,
    situationalMod: Number(options.situationalMod ?? 0),
    effectiveTarget,
    unnaturalDoS: skillInfo.unnaturalDoS,
    rollTotal: roll.total,
    ...outcome,
    extendedState: nextExtended,
    title: `${actor.name} — ${label}`,
    subtitle: game.i18n.localize("ONLY_WAR.Roll.extendedTest"),
    breakdown: [{ label, value: effectiveTarget }],
    rerolled: false,
    fateExtraUsed: false
  };

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    canStepExtended: !nextExtended.completed && !nextExtended.failed,
    canFateExtraDoS: outcome.success && hasFateLeft,
    canFateReroll: !outcome.success && hasFateLeft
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
 * Roll a Fear (`1–4`) Willpower Test and evaluate Table 9-5 Shock on failure.
 */
export async function rollFearTest(actor, fearRating = 1, options = {}) {
  if (!actor) return null;
  let rating = Number(fearRating || 1);
  if (!options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const content = `
      <div class="only-war ow-dialog-fields">
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.fearRating")} (1–4)</label>
          <div class="form-fields"><input type="number" name="rating" value="${rating}" min="1" max="4" step="1"></div>
        </div>
      </div>
    `;
    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${game.i18n.localize("ONLY_WAR.Roll.fearTest")}` },
      content,
      ok: {
        label: game.i18n.localize("ONLY_WAR.Dialog.roll"),
        icon: "fa-solid fa-ghost",
        callback: (_ev, btn) => Number(btn.form.elements.rating.value || 1)
      },
      rejectClose: false
    });
    if (!chosen) return null;
    rating = chosen;
  }

  const psychTalents = evaluatePsychologyAndDowntimeTalents(actor);
  const wpTotal = (actor.system.characteristics?.wp?.total ?? 30) + psychTalents.fearWpBonus;
  let wpRoll = await new Roll("1d100").evaluate();
  if (psychTalents.rerollFear && wpRoll.total > wpTotal) {
    wpRoll = await new Roll("1d100").evaluate();
  }
  const shockRoll = await new Roll("1d100").evaluate();

  const fearEval = evaluateFearTest({
    wpRoll: wpRoll.total,
    targetWP: wpTotal,
    fearRating: rating,
    isMundaneHorror: Boolean(options.isMundaneHorror),
    hasJaded: actor.hasTalent?.("jaded") ?? false,
    hasFearless: actor.hasTalent?.("fearless") ?? false,
    hasIntoTheJawsOfHell: actor.hasTalent?.("into-the-jaws-of-hell") ?? false,
    shockRoll: shockRoll.total
  });

  if (fearEval.immune) {
    ui?.notifications?.info(`${actor.name}: ${game.i18n.localize("ONLY_WAR.Roll.fearImmune")}`);
    return null;
  }

  let opposedOutcomeText = "";
  if (!fearEval.success && fearEval.shockTotal !== null) {
    opposedOutcomeText = `${game.i18n.localize("ONLY_WAR.Roll.shockTable")}: ${fearEval.shockTotal} (+${fearEval.shockModifier})`;
    if (fearEval.shockTotal >= 100 && actor.system.insanity) {
      const insRoll = await new Roll("1d5").evaluate();
      await actor.update({ "system.insanity.points": (actor.system.insanity.points ?? 0) + insRoll.total });
    }
    if (fearEval.shockTotal >= 80 && actor.system.fatigue) {
      await actor.update({ "system.fatigue.value": (actor.system.fatigue.value ?? 0) + 1 });
    }
  }

  const state = {
    kind: "fear",
    actorUuid: actor.uuid,
    charKey: "wp",
    effectiveTarget: fearEval.effectiveTarget,
    unnaturalDoS: actor.system.characteristics?.wp?.unnaturalDoS ?? 0,
    rollTotal: wpRoll.total,
    success: fearEval.success,
    dos: fearEval.dos ?? 0,
    dof: fearEval.dof ?? 0,
    opposedOutcomeText,
    title: `${actor.name} — ${game.i18n.localize("ONLY_WAR.Roll.fearTest")} (${rating})`,
    subtitle: game.i18n.localize("ONLY_WAR.Characteristic.wp.label"),
    breakdown: [{ label: game.i18n.localize("ONLY_WAR.Characteristic.wp.abbr"), value: wpTotal }],
    rerolled: false,
    fateExtraUsed: false
  };

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    canFateExtraDoS: false,
    canFateReroll: !fearEval.success && hasFateLeft
  });

  return wpRoll.toMessage(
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

  if (sys.recharging && !options.ignoreRecharge) {
    ui?.notifications?.warn(`${weapon.name}: ${game.i18n.localize("ONLY_WAR.Notify.weaponRecharging")}`);
    await weapon.update({ "system.recharging": false });
    return null;
  }

  const isMelee = sys.weaponClass === "melee";
  const isThrownOrGrenade = sys.weaponClass === "thrown" || sys.weaponClass === "grenade";
  const effQualities = sys.effectiveQualities ?? sys.qualities ?? {};
  const isSpray = Boolean(effQualities.spray) && !isMelee;

  // Smart token distance & range bracket pre-selection
  const attackerToken = actor.getActiveTokens?.()?.[0] ?? null;
  const firstTargetToken = [...(game.user?.targets ?? [])][0] ?? null;
  const targetActor = firstTargetToken?.actor ?? null;
  const measuredDistance = !isMelee && attackerToken && firstTargetToken
    ? measureTokenDistanceMeters(attackerToken, firstTargetToken)
    : null;
  const gravity = computeGravityEffects(globalThis.canvas?.scene?.getFlag?.("only-war", "gravity") || "normal");
  const scaledWeaponRange = Math.round((sys.effectiveRange ?? 0) * gravity.rangeMultiplier);
  const smartRange = !isMelee && measuredDistance !== null && scaledWeaponRange > 0
    ? computeSmartRangeBracket(measuredDistance, scaledWeaponRange)
    : null;

  let attackMode = options.attackMode ?? "standard";
  let aim = options.aim ?? (actor.system.combatState?.aim ?? "none");
  let rangeBracket = options.rangeBracket ?? (smartRange?.bracket ?? "normal");
  let calledShotLocation = options.calledShotLocation ?? "body";
  let situationalMod = Number(options.situationalMod ?? 0);
  let isTwoWeapon = Boolean(options.isTwoWeapon);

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
      .map(([k, m]) => `<option value="${k}"${k === attackMode ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const aimOptions = Object.entries(ONLY_WAR.AIM_MODES)
      .map(([k, m]) => `<option value="${k}"${k === aim ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const rangeOptions = Object.entries(ONLY_WAR.RANGE_BRACKETS)
      .map(([k, m]) => `<option value="${k}"${k === rangeBracket ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const locOptions = Object.entries(ONLY_WAR.HIT_LOCATIONS)
      .map(([k, m]) => `<option value="${k}"${k === calledShotLocation ? " selected" : ""}>${game.i18n.localize(m.label)}</option>`)
      .join("");

    const distBanner = measuredDistance !== null
      ? `<p class="ow-muted">${game.i18n.localize("ONLY_WAR.Dialog.measuredDistance")}: <strong>${measuredDistance}m</strong>${smartRange?.outOfRange ? ` (${game.i18n.localize("ONLY_WAR.Roll.outOfRange")}!)` : ""}</p>`
      : "";

    const content = `
      <div class="only-war ow-dialog-fields">
        ${distBanner}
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
          <label>${game.i18n.localize("ONLY_WAR.Dialog.twoWeapon")}</label>
          <div class="form-fields"><input type="checkbox" name="isTwoWeapon" ${isTwoWeapon ? "checked" : ""}></div>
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
            isTwoWeapon: Boolean(els.isTwoWeapon?.checked),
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
    isTwoWeapon = chosen.isTwoWeapon;
    situationalMod = chosen.situationalMod;
  }

  // Consume stored aim if used
  if (actor.system.combatState?.aim && actor.system.combatState.aim !== "none") {
    await actor.update({ "system.combatState.aim": "none" });
  }

  // Deduct ammunition for ranged weapons with clips
  let ammoNote = "";
  const clipMax = sys.effectiveClipMax ?? sys.clip.max;
  if (!isMelee && !isThrownOrGrenade && clipMax > 0) {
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
    await weapon.update({
      "system.clip.value": remainingClip,
      "system.recharging": Boolean(effQualities.recharge)
    });
    ammoNote = `${game.i18n.localize("ONLY_WAR.Roll.ammoRemaining")}: ${remainingClip} / ${clipMax} (−${actualSpent})`;
  } else if (effQualities.recharge) {
    await weapon.update({ "system.recharging": true });
  }

  // Target size & condition modifiers
  const targetSize = targetActor?.system?.size ?? 4;
  const targetSizeMod = targetActor ? (ONLY_WAR.SIZES[targetSize]?.hitModifier ?? 0) : 0;
  const isVehicleTarget = targetActor?.type === "vehicle";

  const condMods = computeTargetConditionModifiers({
    attacker: actor,
    target: targetActor,
    isMelee,
    attackerElevation: attackerToken?.document?.elevation ?? 0,
    targetElevation: firstTargetToken?.document?.elevation ?? 0,
    hasTargetSelection: actor.hasTalent?.("target-selection") ?? false
  });

  // Passive Talent Attack Modifiers (Weapon Training, Expertise/Mastery, Marksman, Bulging Biceps, Deadeye/Sharpshooter, Hatred)
  const talentAtk = computePassiveTalentAttackModifiers(actor, weapon, {
    attackMode,
    rangeBracket,
    isMelee,
    targetActor
  });

  // Heavy unbraced penalty (-30 unless braced or Bulging Biceps), sight/predictor mod bonuses, Two-Weapon, Anti-Air, Ogryn-Proof
  const sceneDarkness = Number(globalThis.canvas?.scene?.environment?.darknessLevel ?? 0);
  const visMods = !isMelee
    ? computeVisibilityModifiers({ darknessLevel: sceneDarkness, ignoresDarkness: Boolean(sys.ignoresDarkness) })
    : { totalModifier: 0 };
  const vehicleSpeedMod = actor.type === "vehicle"
    ? computeVehicleSpeedModifiers(actor.system.speed?.currentState).crewBsMod
    : 0;
  const targetVehicleEvadeMod = targetActor?.type === "vehicle"
    ? computeVehicleSpeedModifiers(targetActor.system.speed?.currentState).enemyHitMod
    : 0;
  const formBonus = actor.type === "vehicle"
    ? computeFormationBonus(actor.system.formation?.type, 2).bsBonus
    : 0;
  const altMod = (actor.system?.isAircraft || targetActor?.system?.isAircraft)
    ? computeAltitudeBandMatrix(
        actor.system?.flight?.altitude ?? "grounded",
        targetActor?.system?.flight?.altitude ?? "grounded",
        { isSkyfireWeapon: Boolean(effQualities.skyfire) }
      ).hitModifier
    : 0;
  const heavyUnbracedPenalty = (!isMelee && sys.weaponClass === "heavy" && !sys.isEffectivelyBraced && !talentAtk.autoBraced) ? -30 : 0;
  const modBonus = !isMelee
    ? ((attackMode === "standard" ? (sys.modSingleShotBonus ?? 0) : 0)
      + ((attackMode === "semi" || attackMode === "full") ? (sys.modBurstBonus ?? 0) : 0))
    : 0;
  const effectiveRangeBracket = (
    !isMelee
      && (talentAtk.ignoresLongExtremeRange || (sys.ignoresLongRangeOnFullAim && aim === "full"))
      && (rangeBracket === "long" || rangeBracket === "extreme")
  )
    ? "normal"
    : rangeBracket;

  const twoWeaponCalc = isTwoWeapon
    ? computeTwoWeaponPenalties({
        isMelee,
        hasTwoWeaponMelee: actor.hasTalent?.("two-weapon-wielder", "melee") || actor.hasTalent?.("two-weapon-wielder"),
        hasTwoWeaponBallistic: actor.hasTalent?.("two-weapon-wielder", "ballistic") || actor.hasTalent?.("two-weapon-wielder"),
        hasAmbidextrous: actor.hasTalent?.("ambidextrous") ?? false,
        hasSidearmMastery: actor.hasTalent?.("gunslinger") || actor.hasTalent?.("blade-dancer") || actor.hasTalent?.("sidearm") || actor.hasTalent?.("blademaster")
      })
    : { mainHandMod: 0 };

  const antiAirMod = computeAntiAirModifier({
    attackerIsAircraft: false,
    targetIsAircraft: isVehicleTarget && targetActor?.system?.vehicleCategory === "aircraft",
    hasAntiAirQuality: Boolean(effQualities.antiAir || effQualities.skyfire)
  });

  const isOgryn = Boolean(actor.hasTrait?.("auto-stabilized") && (actor.system.size ?? 4) >= 5 && /огрин|ogryn/i.test(actor.system.specialty?.current ?? ""));
  const ogrynCalc = computeOgrynWeaponPenalty({
    isOgryn,
    hasOgrynProof: Boolean(effQualities.ogrynProof),
    isMelee
  });

  const charKey = isMelee ? "ws" : "bs";
  const charData = actor.system.characteristics?.[charKey] ?? { total: 35, bonus: 3, unnaturalDoS: 0 };

  const targetCalc = computeAttackTarget({
    characteristicTotal: charData.total,
    attackMode,
    aim,
    rangeBracket: effectiveRangeBracket,
    isMelee,
    craftsmanshipHitBonus: (sys.craftsmanshipHitBonus ?? 0) + modBonus + talentAtk.hitModifier,
    isTwinLinked: Boolean(effQualities.twinLinked),
    isAccurate: Boolean(effQualities.accurate),
    isInaccurate: Boolean(effQualities.inaccurate),
    isScatter: Boolean(effQualities.scatter),
    untrainedPenalty: talentAtk.untrainedPenalty,
    heavyUnbracedPenalty,
    fatiguePenalty: actor.system.fatigue?.testPenalty ?? 0,
    targetSizeMod,
    situationalMod: situationalMod + condMods.modifier + twoWeaponCalc.mainHandMod + antiAirMod + ogrynCalc.hitPenalty + visMods.totalModifier + vehicleSpeedMod + targetVehicleEvadeMod + formBonus + altMod
  });

  const roll = isSpray ? await new Roll("0").evaluate() : await new Roll("1d100").evaluate();
  const attackOutcome = resolveAttackRoll({
    roll: roll.total,
    effectiveTarget: targetCalc.effectiveTarget,
    unnaturalDoS: (charData.unnaturalDoS ?? 0) + (talentAtk.bonusDoS ?? 0),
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
    isStorm: Boolean(effQualities.storm)
      || Boolean((isVehicleTarget || targetActor?.system?.horde?.isHorde) && (attackMode === "semi" || attackMode === "full") && actor.hasTalent?.("storm-of-iron")),
    isTwinLinked: Boolean(effQualities.twinLinked)
  });

  // Check Plasma Overheats (`91+` on d100)
  let overheatedNote = "";
  if (!isMelee && !isSpray && effQualities.overheats && roll.total >= 91) {
    const rawRoll = await new Roll(sys.damage.formula || "1d10+6").evaluate();
    const wpRoll = await new Roll("1d100").evaluate();
    const armAp = actor.system.armour?.rightArm?.armorPoints ?? 0;
    const tb = actor.system.characteristics?.t?.bonus ?? 3;
    const hasWrappings = actor.items?.some?.(i => i.type === "gear" && i.system.equipped && /обмотк|wrapping/i.test(i.name)) ?? false;
    const overheat = resolvePlasmaOverheat({
      attackRoll: roll.total,
      hasOverheats: true,
      rawOverheatDamage: rawRoll.total,
      armArmour: armAp,
      toughnessBonus: tb,
      hasWrappings,
      hasBlessedFlame: false,
      wpRoll: wpRoll.total,
      shooterWP: actor.system.characteristics?.wp?.total ?? 30
    });
    if (overheat.overheated) {
      attackOutcome.success = false;
      attackOutcome.hitCount = 0;
      attackOutcome.hitLocations = [];
      if (overheat.netWounds > 0 && actor.system.wounds) {
        await actor.update({ "system.wounds.value": Math.max(0, actor.system.wounds.value - overheat.netWounds) });
      }
      await weapon.update({ "system.clip.value": 0 });
      overheatedNote = game.i18n.localize("ONLY_WAR.Roll.overheatedAlert", {
        dmg: overheat.netWounds,
        dropped: overheat.droppedWeapon ? ` (${game.i18n.localize("ONLY_WAR.Roll.weaponDropped")})` : ""
      });
    }
  } else if (attackOutcome.jammed) {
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
      && targetActor.system.comrade?.cohesion
  );

  const canScatter = !attackOutcome.success && !attackOutcome.jammed && !isSpray
    && (Boolean(effQualities.blast) || Boolean(effQualities.indirect) || isThrownOrGrenade);
  const measuredRangeText = measuredDistance !== null
    ? `${measuredDistance}m (${game.i18n.localize(ONLY_WAR.RANGE_BRACKETS[effectiveRangeBracket]?.label ?? effectiveRangeBracket)})`
    : "";

  const state = {
    kind: "attack",
    actorUuid: actor.uuid,
    weaponId: weapon.id,
    weaponName: weapon.name,
    attackMode,
    attackModeLabel: game.i18n.localize(ONLY_WAR.ATTACK_MODES[attackMode]?.label ?? "ONLY_WAR.AttackMode.standard"),
    measuredRangeText,
    aim,
    rangeBracket: effectiveRangeBracket,
    effectiveTarget: targetCalc.effectiveTarget,
    unnaturalDoS: charData.unnaturalDoS ?? 0,
    rollTotal: roll.total,
    success: attackOutcome.success,
    dos: attackOutcome.dos,
    dof: attackOutcome.dof,
    jammed: attackOutcome.jammed,
    overheatedNote,
    hitCount: attackOutcome.hitCount,
    firstLocation: attackOutcome.hitLocations[0] || "body",
    hitLocations: attackOutcome.hitLocations,
    hitLocationLabels,
    hitLocationsJoined: hitLocationLabels.join(", "),
    vehicleLocation: attackOutcome.vehicleLocation,
    isMelee,
    isSpray,
    attackerQualities: effQualities,
    indirectRating: Number(effQualities.indirect?.value ?? 0),
    canRollDamage: attackOutcome.success || isSpray,
    canDodge: attackOutcome.success || isSpray,
    canParry: attackOutcome.success && isMelee && !effQualities.flexible,
    canScatter,
    comradeWarning,
    areaTemplate,
    ammoNote,
    rerolled: Boolean(options.rerolled),
    fateExtraUsed: false
  };

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
  const canFateReroll = !isSpray && !attackOutcome.success && !overheatedNote && hasFateLeft && !state.rerolled;

  const content = await foundry.applications.handlebars.renderTemplate(TPL.attack, {
    ...state,
    ...attackOutcome,
    canFateExtraDoS: !isSpray && attackOutcome.success && hasFateLeft,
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
 * Roll a Defender's Dodge or Parry reaction against an Attack Card, returning hit reduction & Power Field weapon break checks.
 */
export async function rollReactionTest(defender, reactionKind, attackState) {
  if (!defender || !attackState) return null;
  if (defender.consumeReaction) {
    const ok = await defender.consumeReaction();
    if (!ok) return null;
  }

  const skillKey = reactionKind === "parry" ? "parry" : "dodge";
  const skillInfo = defender.getSkillTarget(skillKey);

  // Locate defender's equipped melee weapon for Parry modifier & Power Field check
  const defenderWeapon = reactionKind === "parry"
    ? defender.items?.find?.(i => i.type === "weapon" && i.system.equipped && i.system.weaponClass === "melee") ?? null
    : null;
  const defQualities = defenderWeapon?.system?.effectiveQualities ?? {};
  const atkQualities = attackState.attackerQualities ?? {};

  let parryMod = 0;
  if (reactionKind === "parry") {
    const pCalc = computeParryModifier({
      weaponQualities: defQualities,
      stance: defender.system.combatState?.stance ?? "none",
      duelStance: defender.system.combatState?.duelStance ?? "none",
      attackerWeaponUnwieldy: Boolean(atkQualities.unwieldy),
      attackerWeaponFlexible: Boolean(atkQualities.flexible)
    });
    if (!pCalc.canParry) {
      ui?.notifications?.warn(`${defender.name}: ${game.i18n.localize("ONLY_WAR.Notify.cannotParry")}`);
      return null;
    }
    parryMod = pCalc.modifier;
  }

  const effectiveTarget = Math.max(1, Math.min(100, skillInfo.target + parryMod));
  const roll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(roll.total, effectiveTarget, { unnaturalDoS: skillInfo.unnaturalDoS });

  const defEval = evaluateReactionDefense({
    incomingHits: attackState.hitCount ?? 1,
    firstHitLocation: attackState.firstLocation || attackState.hitLocations?.[0] || "body",
    defenderSuccess: outcome.success,
    defenderDoS: outcome.dos
  });

  // Power Field 75% weapon destruction check on Parry
  let powerFieldNote = "";
  if (reactionKind === "parry" && outcome.success) {
    const breakRoll = await new Roll("1d100").evaluate();
    const otherProtected = Boolean(defQualities.force || defQualities.warpWeapon || atkQualities.force || atkQualities.warpWeapon);
    const pfBreak = resolvePowerFieldWeaponBreak({
      attackerHasPowerField: Boolean(atkQualities.powerField),
      defenderHasPowerField: Boolean(defQualities.powerField),
      otherWeaponProtected: otherProtected,
      breakRoll: breakRoll.total
    });
    if (pfBreak.destroyed) {
      if (atkQualities.powerField && defenderWeapon && !defenderWeapon.system.isRelic) {
        await defenderWeapon.update({ "system.jammed": true });
        powerFieldNote = ` • ${defenderWeapon.name}: ${game.i18n.localize("ONLY_WAR.Roll.destroyedByPowerField")} (${breakRoll.total}≤75)!`;
      } else if (defQualities.powerField) {
        powerFieldNote = ` • ${game.i18n.localize("ONLY_WAR.Roll.attackerDestroyedByPowerField")} (${breakRoll.total}≤75)!`;
      }
    }
  }

  return {
    defenderName: defender.name,
    rollTotal: roll.total,
    effectiveTarget,
    ...outcome,
    ...defEval,
    powerFieldNote
  };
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

  let extraTearingDice = 0;
  let talentProvenBonus = 0;
  let talentVengefulOverride = null;
  let rollRfTwice = false;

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
    const hordeDice = actor.system.horde?.damageBonusDice ?? 0;
    effQualities = sys.effectiveQualities ?? sys.qualities ?? {};
    const isMelee = sys.weaponClass === "melee";

    // Passive Talent Damage & Penetration bonuses (Crushing Blow, Mighty Shot, Hammer Blow, Tank Hunter, Giant Killer)
    const firstTargetActor = [...(game.user?.targets ?? [])][0]?.actor ?? null;
    const talentDmg = computePassiveTalentDamageModifiers(actor, weapon, {
      isMelee,
      aim: state.aim ?? "none",
      attackMode: state.attackMode ?? "standard",
      targetActor: firstTargetActor,
      hitDoS
    });
    // Force Weapon (+PR Damage & +PR Penetration when wielded by a Psyker)
    const forceBonus = computeForceWeaponBonuses({
      psyRating: actor.system.psy?.effectiveRating ?? actor.system.psy?.rating ?? 0,
      hasForceQuality: Boolean(effQualities.force || sys.weaponGroup === "force")
    });
    // Brutal Charge (+X damage on Charge)
    const traitProf = evaluateCreatureTraitProfile(actor);
    const brutalBonus = (isMelee && state.attackMode === "charge") ? traitProf.brutalChargeBonus : 0;

    extraBonus += talentDmg.flatDamageBonus + forceBonus.damageBonus + brutalBonus;
    extraTearingDice = talentDmg.extraTearingDice ?? 0;
    talentProvenBonus = talentDmg.provenBonus ?? 0;
    talentVengefulOverride = talentDmg.vengefulOverride;
    rollRfTwice = Boolean(talentDmg.rollRighteousFuryTwice);

    let accurateBonusDice = 0;
    if ((effQualities.accurate || talentDmg.accurateAppliesToAllRanged) && state.aim !== "none" && state.attackMode === "standard" && hitDoS >= 3) {
      accurateBonusDice = Math.min(2, Math.floor((hitDoS - 1) / 2));
    }
    const extraDice = hordeDice + accurateBonusDice + (effQualities.maximal && sys.maximalActive ? 1 : 0);
    if (extraDice > 0) {
      const parsed = parseDamageFormula(formula, 0);
      formula = `${parsed.diceCount + extraDice}d${parsed.dieFaces}${parsed.flatBonus >= 0 ? `+${parsed.flatBonus}` : parsed.flatBonus}`;
    }
    damageType = sys.effectiveDamageType ?? sys.damage.type;
    penetration = (sys.effectivePenetration ?? sys.penetration) + talentDmg.penBonus + forceBonus.penBonus;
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
  const provenRating = Math.max(effQualities.proven?.value ?? 0, talentProvenBonus) || null;
  const vengefulThreshold = talentVengefulOverride !== null
    ? Math.min(effQualities.vengeful?.value ?? 10, talentVengefulOverride)
    : (effQualities.vengeful?.value ?? 10);
  const replaceWithDoS = Boolean(
    !state.isSpray
      && (game.settings?.get(SYSTEM_ID, "autoReplaceDamageWithDoS") ?? true)
  );

  const hits = [];
  const rolls = [];

  for (const loc of hitLocations) {
    const diceToRoll = parsed.diceCount + (tearing ? 1 + extraTearingDice : 0);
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
      const rfRoll = await new Roll(rollRfTwice ? "2d5kh1" : "1d5").evaluate();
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

  // Active Weapon Quality badges & 1-click quality save buttons
  const activeQualityBadges = [];
  const qualitySaveButtons = [];
  for (const [qKey, qObj] of Object.entries(effQualities)) {
    if (!qObj) continue;
    const qMeta = ONLY_WAR.WEAPON_QUALITIES[qKey];
    if (!qMeta) continue;
    const qLabel = game.i18n.localize(qMeta.label);
    const val = qObj.value ?? (typeof qObj === "number" ? qObj : null);
    activeQualityBadges.push(qMeta.hasValue && val !== null ? `${qLabel} (${val})` : qLabel);
  }
  if (effQualities.flame) {
    qualitySaveButtons.push({ key: "flame", rating: 0, label: game.i18n.localize("ONLY_WAR.Roll.saveFlame") });
  }
  if (effQualities.shocking) {
    qualitySaveButtons.push({ key: "shocking", rating: 0, label: game.i18n.localize("ONLY_WAR.Roll.saveShocking") });
  }
  if (effQualities.concussive) {
    const r = effQualities.concussive?.value ?? 0;
    qualitySaveButtons.push({ key: "concussive", rating: r, label: `${game.i18n.localize("ONLY_WAR.Roll.saveConcussive")} (${r})` });
  }
  if (effQualities.toxic) {
    const r = effQualities.toxic?.value ?? 0;
    qualitySaveButtons.push({ key: "toxic", rating: r, label: `${game.i18n.localize("ONLY_WAR.Roll.saveToxic")} (${r})` });
  }
  if (effQualities.snare) {
    const r = effQualities.snare?.value ?? 0;
    qualitySaveButtons.push({ key: "snare", rating: r, label: `${game.i18n.localize("ONLY_WAR.Roll.saveSnare")} (${r})` });
  }
  if (effQualities.hallucinogenic) {
    const r = effQualities.hallucinogenic?.value ?? 0;
    qualitySaveButtons.push({ key: "hallucinogenic", rating: r, label: `${game.i18n.localize("ONLY_WAR.Roll.saveHallucinogenic")} (${r})` });
  }
  if (effQualities.haywire) {
    const r = effQualities.haywire?.value ?? 0;
    qualitySaveButtons.push({ key: "haywire", rating: r, label: `${game.i18n.localize("ONLY_WAR.Roll.rollHaywire")} (${r})` });
  }

  const canChannelForce = Boolean(
    (effQualities.force || (state.kind === "attack" && actor.items.get(state.weaponId)?.system?.weaponGroup === "force"))
      && (actor.system.psy?.rating ?? 0) > 0
  );

  const damageState = {
    kind: "damage",
    actorUuid: actor.uuid,
    title,
    damageType,
    damageTypeLabel: game.i18n.localize(ONLY_WAR.DAMAGE_TYPES[damageType]?.label ?? "ONLY_WAR.DamageType.impact"),
    penetration,
    hitDoS,
    qualities: effQualities,
    activeQualityBadges,
    qualitySaveButtons,
    canChannelForce,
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
 * Look up Critical Damage in `only-war.tables` (or deterministic fallback) and post a Critical Injury Card!
 */
export async function rollCriticalInjury(targetActor, {
  damageType = "impact",
  hitLocation = "body",
  vehicleLocation = "hull",
  criticalTotal = 1,
  messageMode
} = {}) {
  const lookup = resolveCriticalTableLookup({
    targetType: targetActor?.type || "character",
    vehicleCategory: targetActor?.system?.vehicleCategory || "ground",
    damageType,
    hitLocation,
    vehicleLocation,
    criticalTotal
  });

  let tableDescription = "";
  const pack = game.packs?.get?.("only-war.tables");
  if (pack) {
    const index = await pack.getIndex();
    const match = index.find(e => e.name?.includes(lookup.tableNameMatch));
    if (match) {
      const tableDoc = await pack.getDocument(match._id);
      const res = tableDoc?.results?.find(r => lookup.clampedCrit >= (r.range?.[0] ?? 1) && lookup.clampedCrit <= (r.range?.[1] ?? 10));
      if (res?.description) tableDescription = res.description;
    }
  }

  const summaryText = tableDescription || `${lookup.tableNameMatch} — ${lookup.clampedCrit}`;
  const critState = {
    kind: "critical",
    targetUuid: targetActor?.uuid ?? "",
    lookup,
    summaryText,
    applied: false
  };

  const applyBtnHtml = targetActor && targetActor.type !== "vehicle"
    ? `<footer class="ow-card-actions">
        <button type="button" data-ow-action="applyCriticalInjury">
          <i class="fa-solid fa-crutch"></i> ${game.i18n.localize("ONLY_WAR.Roll.applyCriticalInjury")}
        </button>
      </footer>`
    : "";

  const content = `
    <div class="only-war ow-chat-card ow-damage-card">
      <header class="ow-card-header">
        <h3>${targetActor?.name ?? ""} — ${lookup.tableNameMatch} (${lookup.clampedCrit})</h3>
      </header>
      <div class="ow-alert ow-alert--danger">${summaryText}</div>
      ${applyBtnHtml}
    </div>
  `;

  return ChatMessage.implementation.create(
    ChatMessage.applyMode(
      {
        author: game.user.id,
        speaker: targetActor ? ChatMessage.implementation.getSpeaker({ actor: targetActor }) : undefined,
        content,
        flags: { [SYSTEM_ID]: { state: critState } }
      },
      currentMessageMode(messageMode)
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

  const psyTalents = computeTalentPsychicModifiers(actor, power, { isPushed: mode === "push" });
  const roll = await new Roll("1d100").evaluate();
  const focusOutcome = resolvePsychicFocus({
    roll: roll.total,
    characteristicTotal: charData.total,
    difficultyMod: diffMod,
    situationalMod: situationalMod + psyTalents.focusBonus,
    fatiguePenalty: actor.system.fatigue?.testPenalty ?? 0,
    unnaturalDoS: charData.unnaturalDoS ?? 0,
    basePsyRating: basePR + psyTalents.prBonus,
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

  const castAttackMode = sys.attack?.mode || options.castMode || "bolt";
  const psyHits = resolvePsychicAttackHits({
    castMode: castAttackMode,
    success: focusOutcome.success,
    dos: focusOutcome.dos,
    effectivePR: focusOutcome.effectivePR,
    firstHitLocation: hitLoc
  });

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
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
    rollTotal: roll.total,
    success: focusOutcome.success,
    autoFailed: focusOutcome.autoFailed,
    dos: focusOutcome.dos,
    dof: focusOutcome.dof,
    isOpposed: Boolean(sys.focusPower?.opposed),
    opposedCharKey: sys.focusPower?.opposedCharacteristic || "wp",
    opposedSkillKey: sys.focusPower?.opposedSkill || "",
    hitLocations: psyHits.hitLocations.length ? psyHits.hitLocations : [hitLoc],
    triggersPhenomena: focusOutcome.triggersPhenomena,
    phenomenaModifier: focusOutcome.phenomenaModifier,
    gainsFatigue: focusOutcome.gainsFatigue,
    canRollDamage: focusOutcome.success && Boolean(sys.attack?.enabled),
    rerolled: Boolean(options.rerolled),
    fateExtraUsed: false
  };

  const canFateReroll = !focusOutcome.success && hasFateLeft && !state.rerolled;

  const content = await foundry.applications.handlebars.renderTemplate(TPL.psychic, {
    ...state,
    ...focusOutcome,
    canFateExtraDoS: focusOutcome.success && hasFateLeft,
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
  const hasFavoured = !isPerils && Boolean(actor?.hasTalent?.("favoured-by-the-warp"));
  const roll2 = hasFavoured ? await new Roll("1d100").evaluate() : roll;
  const hasOverseerOrder = !isPerils && Boolean(
    actor?.items?.some?.(i => i.type === "order" && i.system.active && /надзирател|overseer/i.test(i.name))
  );
  const mitigated = !isPerils
    ? resolveWarpPhenomenaMitigation({
        roll1: roll.total,
        roll2: roll2.total,
        baseModifier: Number(modifier ?? 0),
        hasFavouredByTheWarp: hasFavoured,
        hasSanctioningOverseerOrder: hasOverseerOrder
      })
    : { chosenRoll: roll.total, finalTotal: roll.total + Number(modifier ?? 0) };

  const total = mitigated.finalTotal;
  const entry = isPerils ? lookupPerilsOfTheWarp(total) : lookupWarpPhenomena(total);
  const ns = isPerils ? "Perils" : "Phenomena";

  const content = await foundry.applications.handlebars.renderTemplate(TPL.phenomena, {
    title: game.i18n.localize(isPerils ? "ONLY_WAR.Roll.perilsTitle" : "ONLY_WAR.Roll.phenomenaTitle"),
    rollTotal: total,
    baseRoll: mitigated.chosenRoll,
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
    rerolled: false,
    fateExtraUsed: false
  };

  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    rollTotal: roll.total,
    ...outcome,
    canFateExtraDoS: false,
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
