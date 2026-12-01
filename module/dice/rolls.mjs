import { ONLY_WAR, SYSTEM_ID } from "../config.mjs";
import {
  computeAmmoSpent,
  computeAttackTarget,
  evaluateDamageRollFaces,
  parseDamageFormula,
  resolveAttackRoll,
  resolveSuppressBurst,
  resolvePsychicFocus
} from "../helpers/combat-rules.mjs";
import { evaluateD100 } from "../helpers/rules.mjs";
import {
  acquiredMagazines,
  computeAcquisitionTest,
  REQUISITION_RESULT_TEXT,
  requisitionResult,
  resolveRequisition
} from "../helpers/logistics.mjs";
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
  computeScatterOffset,
  computeTwoWeaponPenalties,
  evaluateReactionDefense,
  resolvePlasmaOverheat,
  resolvePowerFieldWeaponBreak
} from "../helpers/weapon-qualities.mjs";
import { detectBestToolBonusForSkill } from "../helpers/inventory-automation.mjs";
import {
  CORRUPTION_DEGREES,
  evaluateFearTest,
  INSANITY_DEGREES,
  lookupRow,
  resolveMalignancyTest,
  resolveMutationTest,
  resolveTraumaTest
} from "../helpers/psychology.mjs";
import {
  canUseUltimateSanction,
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
import { rollCriticalInjury } from "./critical-application.mjs";

export { rollCriticalInjury };

const TPL = {
  test: "systems/only-war/templates/chat/test-card.hbs",
  attack: "systems/only-war/templates/chat/attack-card.hbs",
  damage: "systems/only-war/templates/chat/damage-card.hbs",
  psychic: "systems/only-war/templates/chat/psychic-card.hbs",
  phenomena: "systems/only-war/templates/chat/phenomena-card.hbs",
  logistics: "systems/only-war/templates/chat/logistics-card.hbs",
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
  const armourMod = charKey === "ag" ? Number(actor.system.armourAgilityPenalty ?? 0) : 0;
  const rawTarget = charData.total + diffMod + fatigueMod + armourMod + situationalMod + assist.targetBonus + fateBonus;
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
  if (armourMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Roll.armourAgilityPenalty"), value: armourMod });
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
  const armourMod = skillInfo.characteristic === "ag" ? Number(actor.system.armourAgilityPenalty ?? 0) : 0;
  const rawTarget = skillInfo.target + diffMod + armourMod + situationalMod + assist.targetBonus + fateBonus + toolInfo.toolBonus;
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
  if (armourMod !== 0) breakdown.push({ label: game.i18n.localize("ONLY_WAR.Roll.armourAgilityPenalty"), value: armourMod });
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
 * Whether another friendly character with the given talent stands within `meters` of the actor's
 * token on the current scene (aura talents such as «К демону в пасть»).
 */
function nearbyAllyHasTalent(actor, slug, meters) {
  const own = actor.getActiveTokens?.()?.[0];
  if (!own || !globalThis.canvas?.tokens?.placeables) return false;
  return canvas.tokens.placeables.some(t =>
    t !== own
    && t.actor
    && t.actor.id !== actor.id
    && t.document?.disposition === own.document?.disposition
    && t.actor.hasTalent?.(slug)
    && (measureTokenDistanceMeters(own, t) ?? Infinity) <= meters);
}

/**
 * Fear test (Core ch. IX, Table 9-6). In combat a failure rolls Table 9-5 «Шок» (+10 per DoF);
 * outside combat the character is shaken (−10) and gains 1d5 Insanity Points on 3+ DoF — plus
 * Corruption Points equal to the Fear rating when the source is a warp entity («Варп-шок»).
 * @param {Actor} actor
 * @param {number} fearRating  1-4
 * @param {object} [options]   `inCombat`, `isMundaneHorror`, `isWarpEntity`, `skipDialog`, `messageMode`.
 */
export async function rollFearTest(actor, fearRating = 1, options = {}) {
  if (!actor) return null;
  const L = key => game.i18n.localize(key);
  let rating = Number(fearRating || 1);
  const combatant = game.combat?.started && game.combat.combatants?.some?.(c => c.actor?.id === actor.id);
  let inCombat = options.inCombat ?? Boolean(combatant);
  let isMundaneHorror = Boolean(options.isMundaneHorror);
  let isWarpEntity = Boolean(options.isWarpEntity);
  if (!options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const check = (name, label, on) =>
      `<div class="form-group"><label>${label}</label><div class="form-fields"><input type="checkbox" name="${name}"${on ? " checked" : ""}></div></div>`;
    const content = `
      <div class="only-war ow-dialog-fields">
        <div class="form-group">
          <label>${L("ONLY_WAR.Dialog.fearRating")} (1–4)</label>
          <div class="form-fields"><input type="number" name="rating" value="${rating}" min="1" max="4" step="1"></div>
        </div>
        ${check("inCombat", L("ONLY_WAR.Psychology.inCombat"), inCombat)}
        ${check("isMundaneHorror", L("ONLY_WAR.Psychology.mundaneHorror"), isMundaneHorror)}
        ${check("isWarpEntity", L("ONLY_WAR.Psychology.warpEntity"), isWarpEntity)}
      </div>
    `;
    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${L("ONLY_WAR.Roll.fearTest")}` },
      content,
      ok: {
        label: L("ONLY_WAR.Dialog.roll"),
        icon: "fa-solid fa-ghost",
        callback: (_ev, btn) => ({
          rating: Number(btn.form.elements.rating.value || 1),
          inCombat: btn.form.elements.inCombat.checked,
          isMundaneHorror: btn.form.elements.isMundaneHorror.checked,
          isWarpEntity: btn.form.elements.isWarpEntity.checked
        })
      },
      rejectClose: false
    });
    if (!chosen) return null;
    ({ rating, inCombat, isMundaneHorror, isWarpEntity } = chosen);
  }

  const psychTalents = evaluatePsychologyAndDowntimeTalents(actor);
  const wpTotal = (actor.system.characteristics?.wp?.total ?? 30) + psychTalents.fearWpBonus;
  const hasResistanceFear = Boolean(actor.hasTalent?.("resistance", "страх") || actor.hasTalent?.("resistance", "fear"));
  const target = Math.max(1, Math.min(100, wpTotal + (hasResistanceFear ? 10 : 0) - (Math.max(1, rating) - 1) * 10));
  let wpRoll = await new Roll("1d100").evaluate();
  if (psychTalents.rerollFear && wpRoll.total > target) {
    wpRoll = await new Roll("1d100").evaluate();
  }

  const insanityPoints = actor.system.insanity?.points ?? 0;
  const baseArgs = {
    wpRoll: wpRoll.total,
    targetWP: wpTotal,
    fearRating: rating,
    inCombat,
    isMundaneHorror,
    insanityPoints,
    hasJaded: actor.hasTalent?.("jaded") ?? false,
    hasFearless: actor.hasTalent?.("fearless") ?? false,
    hasIntoTheJawsOfHell: nearbyAllyHasTalent(actor, "into-the-jaws-of-hell", 10),
    hasResistanceFear
  };
  let fearEval = evaluateFearTest({ ...baseArgs, shockRoll: 0 });
  if (fearEval.immune) {
    ui?.notifications?.info(`${actor.name}: ${L("ONLY_WAR.Roll.fearImmune")} (${L(`ONLY_WAR.Psychology.immune.${fearEval.immuneReason}`)})`);
    return null;
  }

  const rolls = [wpRoll];
  if (!fearEval.success && inCombat) {
    const shockRoll = await new Roll("1d100").evaluate();
    rolls.push(shockRoll);
    fearEval = evaluateFearTest({ ...baseArgs, shockRoll: shockRoll.total });
  }

  const consequence = await applyFearConsequences(actor, fearEval, { inCombat, isWarpEntity, fearRating: rating });
  rolls.push(...consequence.rolls);
  const opposedOutcomeText = consequence.text;

  const breakdown = [{ label: L("ONLY_WAR.Characteristic.wp.abbr"), value: wpTotal }];
  if (fearEval.modifier) breakdown.push({ label: L("ONLY_WAR.Dialog.fearRating"), value: fearEval.modifier });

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
    inCombat,
    shockTotal: fearEval.shockTotal ?? null,
    shockKey: fearEval.shock?.key ?? null,
    isWarpEntity,
    fearRating: rating,
    insanityGained: consequence.insanityGained,
    corruptionGained: consequence.corruptionGained,
    opposedOutcomeText,
    title: `${actor.name} — ${L("ONLY_WAR.Roll.fearTest")} (${rating})`,
    subtitle: L(inCombat ? "ONLY_WAR.Psychology.inCombat" : "ONLY_WAR.Psychology.outOfCombat"),
    breakdown,
    rerolled: false,
    fateExtraUsed: false
  };

  const hasFateLeft = (actor.system.fate?.value ?? 0) > 0;
  const content = await foundry.applications.handlebars.renderTemplate(TPL.test, {
    ...state,
    canFateExtraDoS: false,
    canFateReroll: !fearEval.success && hasFateLeft
  });

  return ChatMessage.implementation.create(ChatMessage.applyMode({
    author: game.user.id,
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    rolls,
    flags: { [SYSTEM_ID]: { state } }
  }, currentMessageMode(options.messageMode)));
}

/**
 * Apply what a failed Fear test costs: the Table 9-5 result in combat (shown, with the recovery
 * reminder), or — outside combat — the shaken penalty and 1d5 Insanity Points on 3+ DoF
 * (with «Варп-шок» Corruption Points for warp entities).
 * @returns {Promise<{text:string, rolls:Roll[], insanityGained:number, corruptionGained:number}>}
 */
export async function applyFearConsequences(actor, fearEval, { inCombat, isWarpEntity, fearRating }) {
  const L = key => game.i18n.localize(key);
  const out = { text: "", rolls: [], insanityGained: 0, corruptionGained: 0 };
  if (fearEval.success) return out;
  if (inCombat) {
    out.text = `${L("ONLY_WAR.Roll.shockTable")}: ${fearEval.shockTotal - fearEval.shockModifier} + ${fearEval.shockModifier} = ${fearEval.shockTotal} (${fearEval.shock.key}). ${fearEval.shock.text} ${L("ONLY_WAR.Psychology.shockRecovery")}`;
    return out;
  }
  const notes = [L("ONLY_WAR.Psychology.shaken")];
  if (fearEval.gainsInsanityDie && actor.system.insanity) {
    const insRoll = await new Roll(fearEval.gainsInsanityDie).evaluate();
    out.rolls.push(insRoll);
    out.insanityGained = insRoll.total;
    const update = { "system.insanity.points": (actor.system.insanity.points ?? 0) + insRoll.total };
    notes.push(game.i18n.localize("ONLY_WAR.Psychology.gainedInsanity", { amount: insRoll.total }));
    if (isWarpEntity && actor.system.corruption) {
      out.corruptionGained = fearRating;
      update["system.corruption.points"] = (actor.system.corruption.points ?? 0) + fearRating;
      notes.push(game.i18n.localize("ONLY_WAR.Psychology.warpShock", { amount: fearRating }));
    }
    await actor.update(update);
  }
  out.text = notes.join(" ");
  return out;
}

/**
 * Re-resolve a Fear card after a Fate reroll: refund points the first failure cost, then apply
 * the new result.
 */
export async function rerollFearConsequences(actor, state, outcome) {
  const refund = {};
  if (state.insanityGained) refund["system.insanity.points"] = Math.max(0, (actor.system.insanity?.points ?? 0) - state.insanityGained);
  if (state.corruptionGained) refund["system.corruption.points"] = Math.max(0, (actor.system.corruption?.points ?? 0) - state.corruptionGained);
  if (Object.keys(refund).length) await actor.update(refund);
  let fearEval = { ...outcome };
  const rolls = [];
  if (!outcome.success && state.inCombat) {
    const shockRoll = await new Roll("1d100").evaluate();
    rolls.push(shockRoll);
    const shockModifier = outcome.dof * 10;
    const shockTotal = shockRoll.total + shockModifier;
    fearEval = { ...outcome, shockModifier, shockTotal, shock: lookupRow("shock", shockTotal) };
  } else if (!outcome.success) {
    fearEval = { ...outcome, gainsInsanityDie: outcome.dof >= 3 ? "1d5" : null };
  }
  const consequence = await applyFearConsequences(actor, fearEval, {
    inCombat: state.inCombat,
    isWarpEntity: state.isWarpEntity,
    fearRating: state.fearRating
  });
  return {
    rolls: [...rolls, ...consequence.rolls],
    stateChanges: {
      opposedOutcomeText: consequence.text,
      insanityGained: consequence.insanityGained,
      corruptionGained: consequence.corruptionGained,
      shockTotal: fearEval.shockTotal ?? null,
      shockKey: fearEval.shock?.key ?? null
    }
  };
}

/**
 * Chat prompt after Insanity / Corruption Points change: which Chapter IX tests are now due, which
 * disorders were gained, or that the character is removed from play. Buttons roll the tests.
 */
export async function postPsychologyPrompt(actor, consequences) {
  const c = consequences;
  const L = key => game.i18n.localize(key);
  const lines = [];
  const buttons = [];
  if (c.insanityRemoved || c.corruptionRemoved) lines.push(`<strong>${L("ONLY_WAR.Psychology.removedFromPlay")}</strong>`);
  if (c.traumaTests > 0) {
    lines.push(game.i18n.localize("ONLY_WAR.Psychology.traumaDue", { count: c.traumaTests }));
    buttons.push(["rollTrauma", "fa-brain", "ONLY_WAR.Psychology.traumaTest"]);
  }
  for (const severity of c.disordersGained) {
    lines.push(L(`ONLY_WAR.Psychology.disorderGained.${severity}`));
  }
  if (c.malignancyTests > 0) {
    lines.push(game.i18n.localize("ONLY_WAR.Psychology.malignancyDue", { count: c.malignancyTests }));
    buttons.push(["rollMalignancy", "fa-skull", "ONLY_WAR.Psychology.malignancyTest"]);
  }
  if (c.mutationTests > 0) {
    lines.push(game.i18n.localize("ONLY_WAR.Psychology.mutationDue", { count: c.mutationTests }));
    buttons.push(["rollMutation", "fa-dna", "ONLY_WAR.Psychology.mutationTest"]);
  }
  if (!lines.length) return null;
  const content = `
    <div class="only-war ow-chat-card ow-test-card">
      <header class="ow-card-header"><h3>${actor.name} — ${L("ONLY_WAR.Sheet.insanityAndCorruption")}</h3></header>
      <div class="ow-phenomena-body">${lines.map(l => `<p>${l}</p>`).join("")}</div>
      ${buttons.length ? `<footer class="ow-card-actions">${buttons.map(([a, i, k]) =>
        `<button type="button" data-ow-action="${a}"><i class="fa-solid ${i}"></i> ${L(k)}</button>`).join("")}</footer>` : ""}
    </div>`;
  return ChatMessage.implementation.create({
    author: game.user.id,
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    whisper: (game.users?.filter?.(u => u.isGM || actor.testUserPermission?.(u, "OWNER")) ?? []).map(u => u.id),
    flags: { [SYSTEM_ID]: { state: { kind: "psychology", actorUuid: actor.uuid, ...c } } }
  });
}

async function postPsychologyCard(actor, { title, subtitle = "", roll, target, outcome, breakdown = [], resultHtml = "", rolls = [], state = {}, messageMode }) {
  const L = key => game.i18n.localize(key);
  const outcomeHtml = outcome.success
    ? `<strong>${L("ONLY_WAR.Roll.success")}</strong> — ${outcome.dos} ${L("ONLY_WAR.Roll.dosAbbr")}`
    : `<strong>${L("ONLY_WAR.Roll.failure")}</strong> — ${outcome.dof} ${L("ONLY_WAR.Roll.dofAbbr")}`;
  const chips = breakdown.map(b => `<span class="ow-chip">${b.label}: ${b.value}</span>`).join("");
  const content = `
    <div class="only-war ow-chat-card ow-test-card">
      <header class="ow-card-header"><h3>${title}</h3>${subtitle ? `<div class="ow-card-subtitle">${subtitle}</div>` : ""}</header>
      <div class="ow-roll-summary">
        <div class="ow-roll-numbers">
          <span class="ow-roll-value ${outcome.success ? "is-success" : "is-failure"}">${roll}</span>
          <span class="ow-roll-vs">/ ${target}</span>
        </div>
        <div class="ow-roll-outcome ${outcome.success ? "is-success" : "is-failure"}">${outcomeHtml}</div>
      </div>
      ${chips ? `<div class="ow-breakdown">${chips}</div>` : ""}
      ${resultHtml}
    </div>`;
  return ChatMessage.implementation.create(ChatMessage.applyMode({
    author: game.user.id,
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    rolls,
    flags: { [SYSTEM_ID]: { state: { actorUuid: actor.uuid, ...state } } }
  }, currentMessageMode(messageMode)));
}

/**
 * Trauma test (Core ch. IX): Willpower + Table 9-7; failure → Table 9-8 with +10 per DoF.
 */
export async function rollTraumaTest(actor, options = {}) {
  if (!actor?.system?.insanity) return null;
  const L = key => game.i18n.localize(key);
  const wpTotal = actor.system.characteristics?.wp?.total ?? 30;
  const points = actor.system.insanity.points ?? 0;
  const roll = await new Roll("1d100").evaluate();
  const traumaRoll = await new Roll("1d100").evaluate();
  const res = resolveTraumaTest({ roll: roll.total, wpTotal, insanityPoints: points, traumaRoll: traumaRoll.total });
  const degree = INSANITY_DEGREES.find(d => points >= d.min && points <= d.max);
  const resultHtml = res.trauma
    ? `<div class="ow-phenomena-body"><p><strong>${L("ONLY_WAR.Psychology.traumaTable")}: ${traumaRoll.total} + ${res.dof * 10} = ${res.traumaTotal} (${res.trauma.key})</strong></p><p>${res.trauma.text}</p><p><em>${L("ONLY_WAR.Psychology.traumaAfterScene")}</em></p></div>`
    : "";
  return postPsychologyCard(actor, {
    title: `${actor.name} — ${L("ONLY_WAR.Psychology.traumaTest")}`,
    subtitle: L(`ONLY_WAR.Psychology.insanityDegree.${degree?.key ?? "stable"}`),
    roll: roll.total,
    target: res.effectiveTarget,
    outcome: res,
    breakdown: [
      { label: L("ONLY_WAR.Characteristic.wp.abbr"), value: wpTotal },
      { label: L("ONLY_WAR.Psychology.table97"), value: res.modifier }
    ],
    resultHtml,
    rolls: res.trauma ? [roll, traumaRoll] : [roll],
    state: { kind: "trauma", success: res.success, traumaKey: res.trauma?.key ?? null },
    messageMode: options.messageMode
  });
}

/**
 * Malignancy test (Core ch. IX): Willpower + Table 9-10; failure → Table 9-9, rerolling malignancies
 * the character already has (tracked in `flags.only-war.malignancies`).
 */
export async function rollMalignancyTest(actor, options = {}) {
  if (!actor?.system?.corruption) return null;
  const L = key => game.i18n.localize(key);
  const wpTotal = actor.system.characteristics?.wp?.total ?? 30;
  const points = actor.system.corruption.points ?? 0;
  const owned = actor.getFlag?.(SYSTEM_ID, "malignancies") ?? [];
  const roll = await new Roll("1d100").evaluate();
  const rolls = [roll];
  let res = resolveMalignancyTest({ roll: roll.total, wpTotal, corruptionPoints: points });
  if (!res.success) {
    const extra = [];
    for (let i = 0; i < 20; i += 1) {
      const r = await new Roll("1d100").evaluate();
      rolls.push(r);
      extra.push(r.total);
      res = resolveMalignancyTest({ roll: roll.total, wpTotal, corruptionPoints: points, malignancyRolls: extra, ownedKeys: owned });
      if (!res.needsMoreRolls) break;
    }
    if (res.malignancy) await actor.setFlag?.(SYSTEM_ID, "malignancies", [...owned, res.malignancy.key]);
  }
  const degree = CORRUPTION_DEGREES.find(d => points >= d.min && points <= d.max);
  const resultHtml = res.malignancy
    ? `<div class="ow-phenomena-body"><p><strong>${L("ONLY_WAR.Psychology.malignancyTable")}: ${res.malignancyRoll} (${res.malignancy.key})${res.rerolls ? ` — ${game.i18n.localize("ONLY_WAR.Psychology.rerolled", { count: res.rerolls })}` : ""}</strong></p><p>${res.malignancy.text}</p></div>`
    : "";
  return postPsychologyCard(actor, {
    title: `${actor.name} — ${L("ONLY_WAR.Psychology.malignancyTest")}`,
    subtitle: L(`ONLY_WAR.Psychology.corruptionDegree.${degree?.key ?? "tainted"}`),
    roll: roll.total,
    target: res.effectiveTarget,
    outcome: res,
    breakdown: [
      { label: L("ONLY_WAR.Characteristic.wp.abbr"), value: wpTotal },
      { label: L("ONLY_WAR.Psychology.table910"), value: res.modifier }
    ],
    resultHtml,
    rolls,
    state: { kind: "malignancy", success: res.success, malignancyKey: res.malignancy?.key ?? null },
    messageMode: options.messageMode
  });
}

/**
 * Mutation test (Core ch. IX): two characteristics of the player's choice, each usable only once
 * against mutation (tracked in `flags.only-war.mutationCharacteristics`).
 * @param {Actor} actor
 * @param {object} [options]  `characteristics: [key, key]`, `skipDialog`, `messageMode`.
 */
export async function rollMutationTest(actor, options = {}) {
  if (!actor?.system?.characteristics) return null;
  const L = key => game.i18n.localize(key);
  const used = new Set(actor.getFlag?.(SYSTEM_ID, "mutationCharacteristics") ?? []);
  const available = Object.keys(actor.system.characteristics).filter(k => !used.has(k));
  if (available.length < 2) {
    ui?.notifications?.warn(L("ONLY_WAR.Psychology.noCharacteristicsLeft"));
    return null;
  }
  let chosen = (options.characteristics ?? []).filter(k => available.includes(k)).slice(0, 2);
  if (chosen.length < 2 && !options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const opts = available.map(k => `<option value="${k}">${L(`ONLY_WAR.Characteristic.${k}.label`)} (${actor.system.characteristics[k].total})</option>`).join("");
    const picked = await DialogV2.prompt({
      window: { title: `${actor.name} — ${L("ONLY_WAR.Psychology.mutationTest")}` },
      content: `<div class="only-war ow-dialog-fields"><p>${L("ONLY_WAR.Psychology.mutationHint")}</p>
        <div class="form-group"><div class="form-fields"><select name="c1">${opts}</select><select name="c2">${opts}</select></div></div></div>`,
      ok: {
        label: L("ONLY_WAR.Dialog.roll"),
        icon: "fa-solid fa-dna",
        callback: (_ev, btn) => [btn.form.elements.c1.value, btn.form.elements.c2.value]
      },
      rejectClose: false
    });
    if (!picked) return null;
    chosen = [...new Set(picked)];
  }
  if (chosen.length < 2) {
    // Without a choice, test the two highest characteristics still available.
    chosen = [...available].sort((a, b) => actor.system.characteristics[b].total - actor.system.characteristics[a].total).slice(0, 2);
  }
  const rolls = [];
  const tests = [];
  for (const key of chosen) {
    const r = await new Roll("1d100").evaluate();
    rolls.push(r);
    tests.push({ key, target: actor.system.characteristics[key].total, roll: r.total });
  }
  const res = resolveMutationTest(tests);
  await actor.setFlag?.(SYSTEM_ID, "mutationCharacteristics", [...used, ...chosen]);
  const lines = res.results.map(t =>
    `<li>${L(`ONLY_WAR.Characteristic.${t.key}.label`)}: ${t.roll} / ${t.target} — ${t.success ? `${L("ONLY_WAR.Roll.success")} (${t.dos})` : `${L("ONLY_WAR.Roll.failure")} (${t.dof})`}</li>`).join("");
  const resultHtml = `<div class="ow-phenomena-body"><ul>${lines}</ul><p><strong>${L(res.mutation ? "ONLY_WAR.Psychology.mutationGained" : "ONLY_WAR.Psychology.mutationResisted")}</strong></p></div>`;
  return postPsychologyCard(actor, {
    title: `${actor.name} — ${L("ONLY_WAR.Psychology.mutationTest")}`,
    roll: res.results.map(t => t.roll).join(" / "),
    target: res.results.map(t => t.target).join(" / "),
    outcome: { success: !res.mutation, dos: res.results.length - res.failures, dof: res.failures },
    resultHtml,
    rolls,
    state: { kind: "mutation", mutation: res.mutation, characteristics: chosen },
    messageMode: options.messageMode
  });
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

  // Recharge / Overheats: a weapon fired (or overheated) in round R may fire again from round R+2.
  // Outside combat the lock lapses on its own; in combat it is checked against the current round.
  if (sys.recharging && !options.ignoreRecharge) {
    const round = game.combat?.started ? game.combat.round : null;
    const ready = sys.rechargeReadyRound;
    if (round !== null && ready !== null && round < ready) {
      ui?.notifications?.warn(`${weapon.name}: ${game.i18n.localize("ONLY_WAR.Notify.weaponRecharging")}`);
      return null;
    }
    await weapon.update({ "system.recharging": false, "system.rechargeReadyRound": null });
  }
  const rechargeLock = () => ({
    "system.recharging": true,
    "system.rechargeReadyRound": game.combat?.started ? game.combat.round + 2 : null
  });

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
  let suppressBurst = options.suppressBurst ?? "";
  let aim = options.aim ?? (actor.system.combatState?.aim ?? "none");
  let rangeBracket = options.rangeBracket ?? (smartRange?.bracket ?? "normal");
  let calledShotLocation = options.calledShotLocation ?? "body";
  let situationalMod = Number(options.situationalMod ?? 0);
  let isTwoWeapon = Boolean(options.isTwoWeapon);
  const isIndirect = !isMelee && Number(effQualities.indirect?.value ?? 0) > 0;
  let indirectBlind = isIndirect && Boolean(options.indirectBlind);
  // A willing comrade in contact helps aim: no −10 for blind fire, misses scatter Xd5 instead of Xd10.
  let indirectComradeAssist = isIndirect && Boolean(options.indirectComradeAssist ?? actor.system.comrade?.inCohesion);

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
        ${(sys.rof?.semi > 0 || sys.rof?.full > 0) ? `
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.suppressBurst")}</label>
          <div class="form-fields"><select name="suppressBurst">
            ${sys.rof?.full > 0 ? `<option value="full">${game.i18n.localize("ONLY_WAR.AttackMode.full")}</option>` : ""}
            ${sys.rof?.semi > 0 ? `<option value="semi">${game.i18n.localize("ONLY_WAR.AttackMode.semi")}</option>` : ""}
          </select></div>
        </div>` : ""}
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
        ${isIndirect ? `
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.indirectBlind")}</label>
          <div class="form-fields"><input type="checkbox" name="indirectBlind" ${indirectBlind ? "checked" : ""}></div>
        </div>
        <div class="form-group">
          <label>${game.i18n.localize("ONLY_WAR.Dialog.indirectComradeAssist")}</label>
          <div class="form-fields"><input type="checkbox" name="indirectComradeAssist" ${indirectComradeAssist ? "checked" : ""} ${actor.system.comrade?.inCohesion ? "" : "disabled"}></div>
        </div>` : ""}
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
            suppressBurst: els.suppressBurst?.value ?? "",
            aim: els.aim.value,
            rangeBracket: els.rangeBracket?.value ?? "normal",
            calledShotLocation: els.calledShotLocation.value,
            isTwoWeapon: Boolean(els.isTwoWeapon?.checked),
            indirectBlind: Boolean(els.indirectBlind?.checked),
            indirectComradeAssist: Boolean(els.indirectComradeAssist?.checked),
            situationalMod: Number(els.situationalMod.value || 0)
          };
        }
      },
      rejectClose: false
    });
    if (!chosen) return null;
    attackMode = chosen.attackMode;
    suppressBurst = chosen.suppressBurst;
    aim = chosen.aim;
    rangeBracket = chosen.rangeBracket;
    calledShotLocation = chosen.calledShotLocation;
    isTwoWeapon = chosen.isTwoWeapon;
    indirectBlind = isIndirect && chosen.indirectBlind;
    indirectComradeAssist = isIndirect && chosen.indirectComradeAssist && Boolean(actor.system.comrade?.inCohesion);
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
      isTwinLinked: Boolean(effQualities.twinLinked),
      suppressBurst
    });
    const actualSpent = Math.min(sys.clip.value, spent);
    if (sys.clip.value <= 0) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.clipEmpty"));
      return null;
    }
    const remainingClip = Math.max(0, sys.clip.value - actualSpent);
    await weapon.update({
      "system.clip.value": remainingClip,
      ...(effQualities.recharge ? rechargeLock() : { "system.recharging": false, "system.rechargeReadyRound": null })
    });
    ammoNote = `${game.i18n.localize("ONLY_WAR.Roll.ammoRemaining")}: ${remainingClip} / ${clipMax} (−${actualSpent})`;
  } else if (effQualities.recharge) {
    await weapon.update(rechargeLock());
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
    targetIsAircraft: isVehicleTarget && targetActor?.system?.category === "aircraft",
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

  // Indirect (X) at an unseen target: Full Action, −10 unless a comrade in contact helps aim.
  const comradeSteadies = indirectComradeAssist;
  const indirectBlindMod = indirectBlind && !comradeSteadies ? -10 : 0;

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
    situationalMod: situationalMod + indirectBlindMod + condMods.modifier + twoWeaponCalc.mainHandMod + antiAirMod + ogrynCalc.hitPenalty + visMods.totalModifier + vehicleSpeedMod + targetVehicleEvadeMod + formBonus + altMod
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
    isTwinLinked: Boolean(effQualities.twinLinked),
    suppressBurst
  });

  // Overheats (`91+` on d100): weapon damage, Energy, Pen 0, to the arm — or drop the weapon (Free Action).
  let overheatedNote = "";
  if (!isMelee && !isSpray && effQualities.overheats && roll.total >= 91) {
    const dropWeapon = options.skipDialog
      ? Boolean(options.dropOnOverheat)
      : await foundry.applications.api.DialogV2.confirm({
        window: { title: `${weapon.name} — ${game.i18n.localize("ONLY_WAR.Quality.overheats")}` },
        content: `<p>${game.i18n.localize("ONLY_WAR.Roll.overheatDropPrompt")}</p>`,
        rejectClose: false
      });
    const rawRoll = await new Roll(sys.damage.formula || "1d10+6").evaluate();
    const wraps = actor.items?.find?.(i => i.type === "armour" && i.system.equipped && (i.system.slug === "s6-plasma-gunner-wraps" || /обмотки плазм|plasma.*wrap/i.test(i.name)));
    const wrapsRoll = wraps ? await new Roll("1d10").evaluate() : null;
    const armAp = actor.system.armour?.rightArm?.armorPoints ?? 0;
    const tb = actor.system.characteristics?.t?.bonus ?? 3;
    const overheat = resolvePlasmaOverheat({
      attackRoll: roll.total,
      hasOverheats: true,
      rawOverheatDamage: rawRoll.total,
      armArmour: armAp,
      toughnessBonus: tb,
      wrappingsReduction: wrapsRoll?.total ?? 0,
      dropWeapon: Boolean(dropWeapon)
    });
    if (overheat.overheated) {
      attackOutcome.success = false;
      attackOutcome.hitCount = 0;
      attackOutcome.hitLocations = [];
      if (overheat.netWounds > 0 && actor.system.wounds) {
        await actor.update({ "system.wounds.value": Math.max(0, actor.system.wounds.value - overheat.netWounds) });
      }
      // Cannot fire again until the start of the second round after the overheat.
      await weapon.update({ ...rechargeLock(), ...(overheat.droppedWeapon ? { "system.equipped": false } : {}) });
      overheatedNote = game.i18n.localize("ONLY_WAR.Roll.overheatedAlert", {
        dmg: overheat.netWounds,
        dropped: overheat.droppedWeapon ? ` (${game.i18n.localize("ONLY_WAR.Roll.weaponDropped")})` : ""
      });
    }
  } else if (attackOutcome.jammed) {
    await weapon.update({ "system.jammed": true, "system.clip.value": 0 });
  }

  // Indirect hits at an unseen target land off-target: diagram roll, distance = same roll − BS bonus.
  let indirectHitScatter = "";
  if (indirectBlind && attackOutcome.success && attackOutcome.hitCount > 0) {
    const parts = [];
    for (let i = 0; i < attackOutcome.hitCount; i += 1) {
      const d = await new Roll("1d10").evaluate();
      const sc = computeScatterOffset({ directionRoll: d.total, indirectHit: true, ballisticBonus: charData.bonus ?? 3 });
      parts.push(`${game.i18n.localize(sc.directionLabel)} — ${sc.finalDistanceMeters}m`);
    }
    indirectHitScatter = parts.join("; ");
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

  const shotsFired = computeAmmoSpent({
    attackMode,
    rofSemi: sys.rof?.semi ?? 0,
    rofFull: sys.rof?.full ?? 0,
    ammoPerShot: 1,
    isStorm: Boolean(effQualities.storm),
    isTwinLinked: false,
    suppressBurst
  });
  const missedIndirectShots = isIndirect && attackOutcome.success && attackOutcome.hitCount < shotsFired;
  const canScatter = !attackOutcome.jammed && !isSpray
    && ((!attackOutcome.success && (Boolean(effQualities.blast) || isIndirect || isThrownOrGrenade)) || missedIndirectShots);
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
    indirectBlind,
    indirectComradeAssist,
    indirectNote: indirectBlind
      ? game.i18n.localize(comradeSteadies ? "ONLY_WAR.Roll.indirectBlindComrade" : "ONLY_WAR.Roll.indirectBlindPenalty")
      : "",
    indirectHitScatter,
    shotsFired,
    suppressionNote: attackMode === "suppressing" && !attackOutcome.jammed
      ? game.i18n.localize(resolveSuppressBurst({ suppressBurst, rofSemi: sys.rof?.semi ?? 0, rofFull: sys.rof?.full ?? 0 }) === "full"
        ? "ONLY_WAR.Roll.suppressionFull" : "ONLY_WAR.Roll.suppressionSemi")
      : "",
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
    vehicleLocation: state.vehicleLocation ?? null,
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
 * Roll on Table 7-2 «Варп-феномены» or Table 7-3 «Варп-прорывы» (Core Rulebook p. 219-220).
 * Row text is quoted verbatim from the rulebook. «Благосклонность Варпа» rolls Table 7-2 twice
 * and keeps the lower total; «Последняя предосторожность» is offered as a reroll button.
 * @param {object} [options]
 * @param {Actor|null} [options.actor]      The psyker.
 * @param {number} [options.modifier]       Modifier added to the d100 (e.g. from pushing).
 * @param {boolean} [options.isPerils]      Roll Table 7-3 instead of 7-2.
 * @param {boolean} [options.sanctionReroll] This roll is the «Последняя предосторожность» reroll.
 */
export async function rollWarpTable({ actor = null, modifier = 0, isPerils = false, sanctionReroll = false, messageMode } = {}) {
  const mod = Number(modifier ?? 0);
  const roll = await new Roll("1d100").evaluate();
  const hasFavoured = !isPerils && Boolean(actor?.hasTalent?.("favoured-by-the-warp"));
  const roll2 = hasFavoured ? await new Roll("1d100").evaluate() : roll;
  const mitigated = isPerils
    ? { chosenRoll: roll.total, finalTotal: roll.total + mod }
    : resolveWarpPhenomenaMitigation({
        roll1: roll.total,
        roll2: roll2.total,
        baseModifier: mod,
        hasFavouredByTheWarp: hasFavoured
      });

  const total = mitigated.finalTotal;
  const entry = isPerils ? lookupPerilsOfTheWarp(total) : lookupWarpPhenomena(total);
  const comradeReady = Boolean(actor?.system?.comrade?.inCohesion);
  const offerSanction = !isPerils && !sanctionReroll && !entry.triggersPerils && comradeReady && canUseUltimateSanction(actor);
  // Perils can also be avoided by a sanction reroll before it is rolled: offer it on the 75+ card too.
  const offerSanctionOnPerils = !isPerils && !sanctionReroll && entry.triggersPerils && comradeReady && canUseUltimateSanction(actor);

  const content = await foundry.applications.handlebars.renderTemplate(TPL.phenomena, {
    title: game.i18n.localize(isPerils ? "ONLY_WAR.Roll.perilsTitle" : "ONLY_WAR.Roll.phenomenaTitle"),
    rollTotal: total,
    baseRoll: mitigated.chosenRoll,
    otherRoll: hasFavoured ? mitigated.otherRoll : null,
    modifier: mod,
    modifierLabel: mod ? (mod > 0 ? `+${mod}` : `${mod}`) : "",
    showActions: Boolean(offerSanction || offerSanctionOnPerils || (!isPerils && entry.triggersPerils)),
    entryRange: entry.range,
    entryTitle: entry.title,
    entryText: entry.text,
    favoured: hasFavoured,
    sanctionReroll,
    triggersPerils: !isPerils && Boolean(entry.triggersPerils),
    offerSanction: offerSanction || offerSanctionOnPerils,
    actorUuid: actor?.uuid ?? "",
  });

  const rolls = hasFavoured ? [roll, roll2] : [roll];
  return ChatMessage.implementation.create(
    ChatMessage.applyMode(
      {
        author: game.user.id,
        speaker: actor ? ChatMessage.implementation.getSpeaker({ actor }) : undefined,
        content,
        rolls,
        flags: { [SYSTEM_ID]: { state: { actorUuid: actor?.uuid ?? null, warpTable: isPerils ? "7-3" : "7-2", key: entry.key, total } } }
      },
      currentMessageMode(messageMode)
    )
  );
}

/**
 * The regiment Actor whose Logistics Rating and warzone a character uses: the actor itself for a
 * regiment, the character's linked regiment, or a regiment that lists the character in its squad.
 */
export function findLogisticsRegiment(actor) {
  if (!actor) return null;
  if (actor.type === "regiment") return actor;
  const uuid = actor.system?.regiment?.actorUuid;
  const linked = uuid ? globalThis.fromUuidSync?.(uuid) : null;
  if (linked?.type === "regiment") return linked;
  return game.actors?.find?.(a => a.type === "regiment" && a.system?.squad?.members?.includes?.(actor.uuid)) ?? null;
}

function logisticsDefaults(actor) {
  const regiment = findLogisticsRegiment(actor);
  const log = regiment?.system?.logistics ?? {};
  return {
    regiment,
    rating: log.effectiveRating ?? log.baseRating ?? 10,
    forceSize: log.forceSize ?? "regiment",
    regimentTime: log.regimentTime ?? "under3Months",
    warzoneAge: log.warzoneAge ?? "months3to6",
    frontSituation: log.frontSituation ?? "stalemate",
    missionImportance: log.missionImportance ?? "low"
  };
}

function selectHtml(name, table, selected, { labelOf = row => row.label ?? row } = {}) {
  const opts = Object.entries(table)
    .map(([k, row]) => {
      const label = game.i18n.localize(labelOf(row));
      return `<option value="${k}"${k === selected ? " selected" : ""}>${label}</option>`;
    })
    .join("");
  return `<select name="${name}">${opts}</select>`;
}

const signed = n => (n > 0 ? `+${n}` : `${n}`);

/**
 * «Тест снабжения» (Core ch. VI, Table 6-2, 6-6): try to obtain one item outside the standard kit.
 * Weapons come with 1 magazine +1 per DoS after the first, ammunition with 2 +1 per DoS after the first.
 * @param {Actor} actor
 * @param {object} [options]  Any `computeAcquisitionTest` field, plus `itemName`, `isAmmunition`,
 *                            `skipDialog`, `messageMode`.
 */
export async function rollLogisticsTest(actor, options = {}) {
  if (!actor) return null;
  const defaults = logisticsDefaults(actor);
  const params = {
    rating: options.rating ?? defaults.rating,
    availability: options.availability ?? "common",
    craftsmanship: options.craftsmanship ?? "common",
    forceSize: options.forceSize ?? defaults.forceSize,
    regimentTime: options.regimentTime ?? defaults.regimentTime,
    warzoneAge: options.warzoneAge ?? defaults.warzoneAge,
    frontSituation: options.frontSituation ?? defaults.frontSituation,
    inNearbyKit: Boolean(options.inNearbyKit),
    isFavoured: Boolean(options.isFavoured),
    situationalMod: Number(options.situationalMod ?? 0)
  };
  let itemName = options.itemName ?? "";
  let isAmmunition = Boolean(options.isAmmunition);

  if (!options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const L = key => game.i18n.localize(key);
    const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`;
    const content = `
      <div class="only-war ow-dialog-fields">
        ${row(L("ONLY_WAR.Sheet.name"), `<input type="text" name="itemName" value="${foundry.utils.escapeHTML?.(itemName) ?? itemName}">`)}
        ${row(L("ONLY_WAR.Item.Physical.FIELDS.availability.label"), selectHtml("availability", ONLY_WAR.AVAILABILITIES, params.availability))}
        ${row(L("ONLY_WAR.Item.Physical.FIELDS.craftsmanship.label"), selectHtml("craftsmanship", ONLY_WAR.CRAFTSMANSHIP, params.craftsmanship))}
        ${row(L("ONLY_WAR.Logistics.forceSizeLabel"), selectHtml("forceSize", ONLY_WAR.LOGISTICS_FORCE_SIZES, params.forceSize))}
        ${row(L("ONLY_WAR.Logistics.regimentTimeLabel"), selectHtml("regimentTime", ONLY_WAR.FRONT_TIME, params.regimentTime))}
        ${row(L("ONLY_WAR.Logistics.warzoneAgeLabel"), selectHtml("warzoneAge", ONLY_WAR.FRONT_TIME, params.warzoneAge))}
        ${row(L("ONLY_WAR.Logistics.frontSituationLabel"), selectHtml("frontSituation", ONLY_WAR.FRONT_SITUATIONS, params.frontSituation))}
        ${row(L("ONLY_WAR.Logistics.inNearbyKit"), `<input type="checkbox" name="inNearbyKit"${params.inNearbyKit ? " checked" : ""}>`)}
        ${row(L("ONLY_WAR.Dialog.favouredWeapon"), `<input type="checkbox" name="isFavoured"${params.isFavoured ? " checked" : ""}>`)}
        ${row(L("ONLY_WAR.Logistics.isAmmunition"), `<input type="checkbox" name="isAmmunition"${isAmmunition ? " checked" : ""}>`)}
        ${row(L("ONLY_WAR.Dialog.situationalMod"), `<input type="number" name="situationalMod" value="${params.situationalMod}" step="5">`)}
      </div>`;
    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${L("ONLY_WAR.Logistics.acquisitionTitle")}` },
      content,
      ok: {
        label: L("ONLY_WAR.Dialog.roll"),
        icon: "fa-solid fa-boxes-stacked",
        callback: (_ev, btn) => {
          const els = btn.form.elements;
          return {
            itemName: els.itemName.value.trim(),
            availability: els.availability.value,
            craftsmanship: els.craftsmanship.value,
            forceSize: els.forceSize.value,
            regimentTime: els.regimentTime.value,
            warzoneAge: els.warzoneAge.value,
            frontSituation: els.frontSituation.value,
            inNearbyKit: els.inNearbyKit.checked,
            isFavoured: els.isFavoured.checked,
            isAmmunition: els.isAmmunition.checked,
            situationalMod: Number(els.situationalMod.value || 0)
          };
        }
      },
      rejectClose: false
    });
    if (!chosen) return null;
    ({ itemName, isAmmunition } = chosen);
    Object.assign(params, chosen);
    delete params.itemName;
    delete params.isAmmunition;
  }

  const test = computeAcquisitionTest(params);
  const L = key => game.i18n.localize(key);
  const title = `${actor.name} — ${L("ONLY_WAR.Logistics.acquisitionTitle")}`;
  const subtitle = [itemName, L(ONLY_WAR.AVAILABILITIES[params.availability]?.label ?? "")].filter(Boolean).join(" · ");

  if (test.gmDecides) {
    return ChatMessage.implementation.create(ChatMessage.applyMode({
      author: game.user.id,
      speaker: ChatMessage.implementation.getSpeaker({ actor }),
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${title}</h3><div class="ow-card-subtitle">${subtitle}</div></header><p>${L("ONLY_WAR.Logistics.gmDecides")}</p></div>`,
      flags: { [SYSTEM_ID]: { state: { kind: "logistics", actorUuid: actor.uuid, gmDecides: true } } }
    }, currentMessageMode(options.messageMode)));
  }

  const labels = {
    availability: L(ONLY_WAR.AVAILABILITIES[params.availability]?.label ?? ""),
    craftsmanship: L(ONLY_WAR.CRAFTSMANSHIP[params.craftsmanship]?.label ?? ""),
    regimentTime: L("ONLY_WAR.Logistics.regimentTimeLabel"),
    warzoneAge: L("ONLY_WAR.Logistics.warzoneAgeLabel"),
    frontSituation: L("ONLY_WAR.Logistics.frontSituationLabel"),
    inNearbyKit: L("ONLY_WAR.Logistics.inNearbyKit"),
    favoured: L("ONLY_WAR.Dialog.favouredWeapon"),
    situational: L("ONLY_WAR.Dialog.situationalMod")
  };
  const breakdown = [{ label: L("ONLY_WAR.Actor.Regiment.FIELDS.logistics.label"), value: test.rating }]
    .concat(test.parts.filter(p => p.value !== 0).map(p => ({ label: labels[p.key], value: signed(p.value) })));

  let roll = null;
  let outcome = { success: true, dos: 1, dof: 0 };
  if (!test.automatic) {
    roll = await new Roll("1d100").evaluate();
    outcome = evaluateD100(roll.total, test.effectiveTarget);
  }
  const magazines = outcome.success ? acquiredMagazines({ dos: outcome.dos, isAmmunition }) : 0;
  const resultText = outcome.success
    ? game.i18n.localize(isAmmunition ? "ONLY_WAR.Logistics.ammoIssued" : "ONLY_WAR.Logistics.weaponIssued", { count: magazines })
    : L("ONLY_WAR.Logistics.notFound");

  const state = {
    kind: "logistics",
    actorUuid: actor.uuid,
    itemName,
    automatic: test.automatic,
    effectiveTarget: test.effectiveTarget,
    success: outcome.success,
    dos: outcome.dos,
    dof: outcome.dof,
    magazines
  };
  const content = await foundry.applications.handlebars.renderTemplate(TPL.logistics, {
    ...state,
    title,
    subtitle,
    rollTotal: roll?.total ?? "—",
    breakdown,
    resultHeading: "",
    resultText
  });
  return ChatMessage.implementation.create(ChatMessage.applyMode({
    author: game.user.id,
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    rolls: roll ? [roll] : [],
    flags: { [SYSTEM_ID]: { state } }
  }, currentMessageMode(options.messageMode)));
}

/**
 * «Запрашиваемое снаряжение» (Core ch. VI, Tables 6-3, 6-4, 6-5): the squad collects the gear its
 * commander assigned for the mission. Rolls every Table 6-5 result the outcome calls for.
 * @param {Actor} actor  A regiment, or a character (uses its regiment).
 * @param {object} [options]  `frontSituation`, `missionImportance`, `situationalMod`, `rating`,
 *                            `skipDialog`, `messageMode`.
 */
export async function rollRequisitionTest(actor, options = {}) {
  if (!actor) return null;
  const defaults = logisticsDefaults(actor);
  const params = {
    rating: options.rating ?? defaults.rating,
    frontSituation: options.frontSituation ?? defaults.frontSituation,
    missionImportance: options.missionImportance ?? defaults.missionImportance,
    situationalMod: Number(options.situationalMod ?? 0)
  };
  const L = key => game.i18n.localize(key);

  if (!options.skipDialog) {
    const { DialogV2 } = foundry.applications.api;
    const row = (label, field) => `<div class="form-group"><label>${label}</label><div class="form-fields">${field}</div></div>`;
    const content = `
      <div class="only-war ow-dialog-fields">
        ${row(L("ONLY_WAR.Logistics.frontSituationLabel"), selectHtml("frontSituation", ONLY_WAR.FRONT_SITUATIONS, params.frontSituation))}
        ${row(L("ONLY_WAR.Logistics.missionImportanceLabel"), selectHtml("missionImportance", ONLY_WAR.MISSION_IMPORTANCE, params.missionImportance))}
        ${row(L("ONLY_WAR.Dialog.situationalMod"), `<input type="number" name="situationalMod" value="${params.situationalMod}" step="5">`)}
      </div>`;
    const chosen = await DialogV2.prompt({
      window: { title: `${actor.name} — ${L("ONLY_WAR.Logistics.requisitionTitle")}` },
      content,
      ok: {
        label: L("ONLY_WAR.Dialog.roll"),
        icon: "fa-solid fa-truck-ramp-box",
        callback: (_ev, btn) => {
          const els = btn.form.elements;
          return {
            frontSituation: els.frontSituation.value,
            missionImportance: els.missionImportance.value,
            situationalMod: Number(els.situationalMod.value || 0)
          };
        }
      },
      rejectClose: false
    });
    if (!chosen) return null;
    Object.assign(params, chosen);
  }

  const roll = await new Roll("1d100").evaluate();
  // Peek at the outcome to know how many Table 6-5 rolls are needed.
  const preview = resolveRequisition(params, roll.total, []);
  const randomDice = [];
  for (let i = 0; i < preview.result.randomRolls; i += 1) {
    randomDice.push(await new Roll("1d100").evaluate());
  }
  const res = resolveRequisition(params, roll.total, randomDice.map(r => r.total));
  const result = requisitionResult(res);

  const labels = {
    base: L("ONLY_WAR.Logistics.requisitionBase"),
    frontSituation: L(ONLY_WAR.FRONT_SITUATIONS[params.frontSituation]?.label ?? ""),
    missionImportance: L(ONLY_WAR.MISSION_IMPORTANCE[params.missionImportance]?.label ?? ""),
    situational: L("ONLY_WAR.Dialog.situationalMod")
  };
  const breakdown = [{ label: L("ONLY_WAR.Actor.Regiment.FIELDS.logistics.label"), value: res.rating }]
    .concat(res.parts.filter(p => p.value !== 0).map(p => ({ label: labels[p.key], value: signed(p.value) })));
  const resultRow = REQUISITION_RESULT_TEXT[result.row];

  const state = {
    kind: "requisition",
    actorUuid: actor.uuid,
    effectiveTarget: res.effectiveTarget,
    success: res.success,
    dos: res.dos,
    dof: res.dof,
    result,
    randomGear: res.randomGear.map(g => ({ raw: g.raw, total: g.total, key: g.row.key, text: g.row.text }))
  };
  const content = await foundry.applications.handlebars.renderTemplate(TPL.logistics, {
    ...state,
    title: `${actor.name} — ${L("ONLY_WAR.Logistics.requisitionTitle")}`,
    subtitle: labels.missionImportance,
    rollTotal: roll.total,
    breakdown,
    resultHeading: L("ONLY_WAR.Logistics.table64"),
    resultText: resultRow,
    randomGear: res.randomGear.map(g => ({
      ...g,
      modifierLabel: result.randomModifier ? signed(result.randomModifier) : ""
    }))
  });
  return ChatMessage.implementation.create(ChatMessage.applyMode({
    author: game.user.id,
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    rolls: [roll, ...randomDice],
    flags: { [SYSTEM_ID]: { state } }
  }, currentMessageMode(options.messageMode)));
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
