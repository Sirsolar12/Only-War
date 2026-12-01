import { ONLY_WAR, SYSTEM_ID } from "../config.mjs";
import { placeAreaRegion } from "../canvas/regions.mjs";
import {
  computeCreatureDamageApplication,
  computeVehicleDamageApplication,
  evaluateForceFieldRoll
} from "../helpers/combat-rules.mjs";
import { evaluateD100 } from "../helpers/rules.mjs";
import { rollDamageFromState, rollWarpTable } from "./rolls.mjs";

const SOCKET_CHANNEL = `system.${SYSTEM_ID}`;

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
 * Apply a single Creature hit (checking Force Field, AP, Pen, TB, Wounds, and Critical overflow).
 */
export async function applyCreatureHitToActor(targetActor, damageState, hitIndex = 0) {
  const hit = damageState.hits?.[hitIndex];
  if (!targetActor || !hit) return;

  // If the current client does not own the target Actor, delegate via system socket to active GM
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

  // 2. Compute Armour, Penetration, Toughness Bonus, and Net Damage
  const loc = hit.location || "body";
  const locArmour = targetActor.system.armour?.[loc];
  const charT = targetActor.system.characteristics?.t;

  const applied = computeCreatureDamageApplication({
    rawDamage: hit.totalDamage,
    penetration: damageState.penetration ?? 0,
    locationArmour: locArmour?.armorPoints ?? 0,
    baseTB: (locArmour?.toughnessBonus ?? charT?.bonus ?? 0) - (charT?.unnatural ?? 0),
    unnaturalTB: charT?.unnatural ?? 0,
    daemonicTB: 0,
    fellingRating: damageState.fellingRating ?? 0,
    hasRazorSharp: Boolean(damageState.hasRazorSharp),
    hitDoS: damageState.hitDoS ?? 1,
    isMeltaShortRange: Boolean(damageState.isMeltaShortRange),
    isIgnoreArmour: damageState.damageType === "warp",
    currentWounds: targetActor.system.wounds.value,
    currentCritical: targetActor.system.wounds.critical,
    righteousFury: hit.righteousFury
  });

  // Optional Troop instant kill on Righteous Fury (Core p. 16)
  const instantKillTroop = Boolean(
    applied.triggersRighteousFuryCrit
      && targetActor.type === "npc"
      && targetActor.system.classification === "troop"
      && targetActor.system.autoKillOnRighteousFury
  );

  await targetActor.update({
    "system.wounds.value": instantKillTroop ? 0 : applied.newWounds,
    "system.wounds.critical": applied.newCritical
  });

  if (instantKillTroop || (applied.newWounds <= 0 && applied.newCritical >= 10)) {
    await targetActor.toggleStatusEffect?.("dead", { active: true });
  }

  ui?.notifications?.info(
    `${targetActor.name}: −${applied.netDamage} ${game.i18n.localize("ONLY_WAR.Actor.base.FIELDS.wounds.label")} (${applied.newWounds}/${targetActor.system.wounds.max})`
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

  const facingArmour = targetVehicle.system.effectiveArmour?.[facing] ?? 20;
  const applied = computeVehicleDamageApplication({
    rawDamage: hit.totalDamage,
    penetration: damageState.penetration ?? 0,
    facingArmour,
    isMeltaShortRange: Boolean(damageState.isMeltaShortRange),
    isLance: Boolean(damageState.isLance),
    currentSI: targetVehicle.system.structuralIntegrity.value,
    currentCritical: targetVehicle.system.structuralIntegrity.critical,
    righteousFury: hit.righteousFury
  });

  await targetVehicle.update({
    "system.structuralIntegrity.value": applied.newSI,
    "system.structuralIntegrity.critical": applied.newCritical
  });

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

  const newRoll = await new Roll("1d100").evaluate();
  const outcome = evaluateD100(newRoll.total, state.effectiveTarget, {
    unnaturalDoS: state.unnaturalDoS ?? 0,
    autoFailThreshold: state.kind === "psychic" ? 91 : null
  });

  const content = await foundry.applications.handlebars.renderTemplate(
    "systems/only-war/templates/chat/test-card.hbs",
    {
      title: `${state.title || state.weaponName || state.powerName} (${game.i18n.localize("ONLY_WAR.Roll.fateReroll")})`,
      subtitle: state.subtitle || state.attackModeLabel || state.modeLabel || "",
      rollTotal: newRoll.total,
      effectiveTarget: state.effectiveTarget,
      ...outcome,
      breakdown: state.breakdown ?? [],
      canFateReroll: false
    }
  );

  await newRoll.toMessage({
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content,
    flags: { [SYSTEM_ID]: { state: { ...state, rerolled: true } } }
  });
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
        } else if (action === "fateReroll") {
          await handleFateReroll(message);
        } else if (action === "placeRegion") {
          await placeAreaRegion({
            shapeType: btn.dataset.shape || "circle",
            radiusMeters: Number(btn.dataset.radius || 3),
            angle: Number(btn.dataset.angle || 30),
            label: state?.weaponName || "Only War AoE"
          });
        } else if (action === "rollPhenomena") {
          const actor = state?.actorUuid ? await fromUuid(state.actorUuid) : null;
          await rollWarpTable({ actor, modifier: Number(btn.dataset.mod || 0), isPerils: false });
        } else if (action === "rollPerils") {
          await rollWarpTable({ modifier: 0, isPerils: true });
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
