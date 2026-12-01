import { ONLY_WAR, SYSTEM_ID } from "../config.mjs";
import {
  buildCriticalActorUpdate,
  buildVehicleCriticalUpdate,
  limbSeverity,
  lookupCriticalTable,
  resolveCriticalEffects,
  resolveVehicleCriticalEffects,
  summarizeCriticalEffects
} from "../helpers/critical-effects.mjs";

/**
 * Foundry-side Critical Effects workflow:
 *  1. `rollCriticalInjury()` — posts a card with the verbatim book row (table, КУ, title, text) and an Apply button.
 *  2. `applyCriticalState()` — rolls every die and test the row calls for, updates the Actor, toggles statuses,
 *     creates an `injury` Item / temporary Active Effects and posts a result card.
 */

function currentMessageMode(explicitMode) {
  return explicitMode || game.settings?.get("core", "messageMode") || "public";
}

const loc = (key, data) => game.i18n.localize(key, data);
const esc = (s) => foundry.utils.escapeHTML?.(String(s ?? "")) ?? String(s ?? "");

function durationLabel(duration) {
  if (!duration) return "";
  if (duration.unit === "permanent") return loc("ONLY_WAR.Critical.Duration.permanent");
  if (duration.unit === "medicae") return loc("ONLY_WAR.Critical.Duration.medicae");
  if (duration.unit === "scene") return loc("ONLY_WAR.Critical.Duration.scene");
  if (duration.unit === "untilRecovered") return loc("ONLY_WAR.Critical.Duration.untilRecovered");
  return loc(`ONLY_WAR.Critical.Duration.${duration.unit}`, { n: duration.amount });
}

function charLabels(keys) {
  return keys.map(k => loc(ONLY_WAR.CHARACTERISTICS[k]?.label ?? k)).join(", ");
}

/** Human-readable lines for a creature resolution. */
export function describeCriticalResolution(res) {
  const lines = [];
  for (const t of res.tests) {
    const name = ONLY_WAR.CHARACTERISTICS[t.characteristic]
      ? loc(ONLY_WAR.CHARACTERISTICS[t.characteristic].label)
      : loc(ONLY_WAR.SKILLS?.[t.characteristic]?.label ?? t.characteristic);
    const mod = t.modifier >= 0 ? `+${t.modifier}` : `${t.modifier}`;
    lines.push(`${loc("ONLY_WAR.Critical.test")}: ${name} (${mod}) — ${loc(t.success ? "ONLY_WAR.Roll.success" : "ONLY_WAR.Roll.failure")}`);
  }
  if (res.death) lines.push(`<strong>${loc("ONLY_WAR.Critical.death")}</strong>`);
  if (res.fatigue) lines.push(loc("ONLY_WAR.Critical.fatigue", { n: res.fatigue }));
  if (res.stunRounds) lines.push(loc("ONLY_WAR.Critical.stun", { n: res.stunRounds }));
  for (const s of ["prone", "bleeding", "onFire"]) if (res.statuses.includes(s)) lines.push(loc(`ONLY_WAR.Critical.${s}`));
  if (res.unconscious) lines.push(`${loc("ONLY_WAR.Critical.unconscious")} ${durationLabel(res.unconscious)}`);
  if (res.blinded) lines.push(`${loc("ONLY_WAR.Critical.blinded")}: ${durationLabel(res.blinded)}`);
  if (res.deafened) lines.push(`${loc("ONLY_WAR.Critical.deafened")}: ${durationLabel(res.deafened)}`);
  if (res.halfAction) lines.push(loc("ONLY_WAR.Critical.halfAction"));
  if (res.dropsItem) lines.push(loc("ONLY_WAR.Critical.drop"));
  for (const [k, v] of Object.entries(res.charDamage)) lines.push(loc("ONLY_WAR.Critical.charDamage", { char: charLabels([k]), n: v }));
  for (const [k, v] of Object.entries(res.charLoss)) lines.push(loc("ONLY_WAR.Critical.charLoss", { char: charLabels([k]), n: v }));
  for (const [k, v] of Object.entries(res.charSet)) lines.push(loc("ONLY_WAR.Critical.charSet", { char: charLabels([k]), n: v.value }));
  if (res.charHalved.length) lines.push(loc("ONLY_WAR.Critical.charHalved", { char: charLabels(res.charHalved) }));
  for (const l of res.limbs) {
    lines.push(`${loc(`ONLY_WAR.Critical.Limb.${l.state}`)}: ${loc(`ONLY_WAR.Critical.Part.${l.part}`)}`
      + (l.duration ? ` (${durationLabel(l.duration)})` : ""));
  }
  for (const m of res.movement) {
    lines.push(`${loc(`ONLY_WAR.Critical.Movement.${m.mode}`)}${m.duration ? ` (${durationLabel(m.duration)})` : ""}`);
  }
  for (const p of res.penalties) {
    lines.push(`${loc("ONLY_WAR.Critical.penalty")}: ${p.value} — ${loc(`ONLY_WAR.Critical.Scope.${p.scope}`)} (${durationLabel(p.duration)})`);
  }
  if (res.knockbackMetres) lines.push(loc("ONLY_WAR.Critical.knockback", { n: res.knockbackMetres }));
  if (res.gmAdjudication) lines.push(`<em>${loc("ONLY_WAR.Critical.gmAdjudication")}</em>`);
  return lines;
}

/** Human-readable lines for a vehicle resolution. */
export function describeVehicleCriticalResolution(res) {
  const lines = [];
  if (res.exploded) lines.push(`<strong>${loc("ONLY_WAR.Critical.Vehicle.exploded")}</strong>`);
  for (const f of res.faults) lines.push(`${loc("ONLY_WAR.Critical.Vehicle.fault")}: ${loc(ONLY_WAR.VEHICLE_FAULTS[f] ?? f)}`);
  for (const s of res.statuses) lines.push(loc(`ONLY_WAR.Critical.Vehicle.${s}`));
  for (const [f, n] of Object.entries(res.armourLoss)) {
    if (n > 0) lines.push(loc("ONLY_WAR.Critical.Vehicle.armourLoss", { facing: loc(`ONLY_WAR.Vehicle.${f}`), n }));
  }
  if (res.tacticalSpeedLoss) lines.push(loc("ONLY_WAR.Critical.Vehicle.speedLoss", { n: res.tacticalSpeedLoss }));
  if (res.weaponPenalty) {
    lines.push(`${loc("ONLY_WAR.Critical.Vehicle.weaponPenalty")}: ${res.weaponPenalty.value} (${durationLabel(res.weaponPenalty.duration)})`);
  }
  if (res.jam) lines.push(loc("ONLY_WAR.Critical.Vehicle.jam"));
  if (res.turretBreached) lines.push(loc("ONLY_WAR.Critical.Vehicle.turretBreached"));
  if (res.openTopped) lines.push(loc("ONLY_WAR.Critical.Vehicle.openTopped"));
  if (res.gmAdjudication) lines.push(`<em>${loc("ONLY_WAR.Critical.gmAdjudication")}</em>`);
  return lines;
}

/**
 * Build the lookup options for an actor.
 */
function lookupOptionsFor(targetActor, { damageType, hitLocation, vehicleLocation, criticalTotal }) {
  return {
    targetType: targetActor?.type === "vehicle" ? "vehicle" : (targetActor?.type || "character"),
    isMount: Boolean(targetActor?.system?.isMount),
    vehicleCategory: targetActor?.system?.category || "ground",
    damageType,
    hitLocation,
    vehicleLocation,
    criticalTotal
  };
}

/**
 * Post a Critical Effect card (verbatim rulebook row) with an Apply button.
 *
 * @param {Actor} targetActor
 * @param {object} options
 * @param {string}  [options.damageType]
 * @param {string}  [options.hitLocation]
 * @param {string}  [options.vehicleLocation]
 * @param {string}  [options.facing]          Vehicle facing struck (armour reductions).
 * @param {number}  [options.criticalTotal]   Accumulated Critical Damage, or the 1d5 of a Righteous Fury.
 * @param {boolean} [options.righteousFury]   Righteous Fury result: effects apply but it is NOT Critical Damage (Core p. 247).
 */
export async function rollCriticalInjury(targetActor, {
  damageType = "impact",
  hitLocation = "body",
  vehicleLocation = "hull",
  facing = "front",
  criticalTotal = 1,
  righteousFury = false,
  messageMode
} = {}) {
  const options = lookupOptionsFor(targetActor, { damageType, hitLocation, vehicleLocation, criticalTotal });
  const lookup = lookupCriticalTable(options);
  const summary = summarizeCriticalEffects(lookup.effects);
  const critState = {
    kind: "critical",
    targetUuid: targetActor?.uuid ?? "",
    options,
    facing,
    righteousFury: Boolean(righteousFury),
    tableId: lookup.tableId,
    rowKey: lookup.rowKey,
    applied: false
  };

  const badges = [];
  if (righteousFury) badges.push(loc("ONLY_WAR.Critical.righteousFuryNote"));
  if (summary.certainDeath) badges.push(loc("ONLY_WAR.Critical.death"));
  else if (summary.mayKill) badges.push(loc("ONLY_WAR.Critical.mayKill"));
  if (summary.requiresTest) badges.push(loc("ONLY_WAR.Critical.requiresTest"));

  const locationLabel = targetActor?.type === "vehicle"
    ? loc(ONLY_WAR.VEHICLE_HIT_LOCATIONS[lookup.location]?.label ?? "ONLY_WAR.VehicleLocation.hull")
    : loc(ONLY_WAR.HIT_LOCATIONS[hitLocation]?.label ?? "ONLY_WAR.HitLocation.body");
  const notes = (lookup.notes ?? []).map(n => `<p class="ow-hint"><em>${esc(n)}</em></p>`).join("");
  const content = `
    <div class="only-war ow-chat-card ow-damage-card ow-critical-card">
      <header class="ow-card-header">
        <h3>${esc(targetActor?.name ?? "")} — ${loc("ONLY_WAR.Critical.table")} ${esc(lookup.tableNumber)} «${esc(lookup.tableTitle)}»</h3>
        <div class="ow-card-subtitle">${esc(locationLabel)} · ${loc("ONLY_WAR.Critical.level")} ${esc(lookup.rowKey)}${righteousFury ? "" : ` (${lookup.level})`}</div>
      </header>
      <div class="ow-alert ow-alert--danger">${lookup.label ? `<strong>${esc(lookup.label)}:</strong> ` : ""}${esc(lookup.text)}</div>
      ${notes}
      ${badges.length ? `<p class="ow-hint">${badges.map(esc).join(" · ")}</p>` : ""}
      ${targetActor ? `<footer class="ow-card-actions">
        <button type="button" data-ow-action="applyCriticalInjury">
          <i class="fa-solid fa-crutch"></i> ${loc("ONLY_WAR.Roll.applyCriticalInjury")}
        </button>
      </footer>` : ""}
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

const rollFormula = async (formula) => (await new Roll(String(formula)).evaluate()).total;

/** Characteristic / skill test used by critical rows (always Ordinary base + the row's modifier). */
async function critTest(actor, key, modifier) {
  const isChar = Boolean(ONLY_WAR.CHARACTERISTICS[key]);
  const msg = isChar
    ? await actor.rollCharacteristic?.(key, { situationalMod: modifier, skipDialog: true, difficulty: "challenging" })
    : await actor.rollSkill?.(key, { situationalMod: modifier, skipDialog: true });
  const state = msg?.getFlag?.(SYSTEM_ID, "state");
  if (state) return { success: Boolean(state.success), dos: state.dos ?? 0, dof: state.dof ?? 0, roll: state.rollTotal };
  // No sheet roll available (e.g. unlinked synthetic data) — roll directly against the characteristic.
  const target = Number(actor.system?.characteristics?.[key]?.total ?? 30) + Number(modifier || 0);
  const r = await rollFormula("1d100");
  return { success: r <= target, roll: r, target };
}

/** Scopes that map onto characteristic modifiers for temporary Active Effects. */
const PENALTY_SCOPE_CHARS = {
  wsBs: ["ws", "bs"],
  perInt: ["per", "int"],
  allButT: ["ws", "bs", "s", "ag", "int", "per", "wp", "fel"]
};

function roundsFrom(duration) {
  return duration?.unit === "rounds" ? Math.max(1, Number(duration.amount) || 1) : null;
}

/**
 * Apply a Critical card state to its target (creature or vehicle).
 * @param {Actor} actor
 * @param {object} state  `flags.only-war.state` of a critical card.
 */
export async function applyCriticalState(actor, state) {
  if (!actor || !state?.options) return null;
  const lookup = lookupCriticalTable(state.options);

  if (actor.type === "vehicle") {
    const res = await resolveVehicleCriticalEffects(lookup.effects, {
      roll: rollFormula,
      facing: lookup.location === "turret"
        ? (actor.system.damage?.turretBreached ? "rear" : "front")
        : (state.facing || "front"),
      effectiveArmour: actor.system.effectiveArmour,
      criticalTotal: lookup.level,
      criticalLimit: actor.system.fortification?.criticalLimit,
      tacticalSpeed: actor.system.speed?.effectiveTactical
    });
    const update = buildVehicleCriticalUpdate(res, actor.system);
    if (Object.keys(update).length) await actor.update(update);
    await postResultCard(actor, lookup, describeVehicleCriticalResolution(res));
    return res;
  }

  const armour = {};
  for (const [key, data] of Object.entries(actor.system.armour ?? {})) {
    armour[key] = data?.armorPoints ?? 0;
    const group = ONLY_WAR.HIT_LOCATIONS[key]?.group;
    if (group) armour[group] = Math.max(armour[group] ?? 0, data?.armorPoints ?? 0);
  }
  // `ifUnarmoured` checks the struck location itself
  const struck = state.options.hitLocation;
  if (struck && armour[struck] !== undefined) armour[ONLY_WAR.HIT_LOCATIONS[struck]?.group ?? struck] = armour[struck];

  const res = await resolveCriticalEffects(lookup.effects, {
    roll: rollFormula,
    test: (key, mod) => critTest(actor, key, mod),
    armour,
    damageType: state.options.damageType,
    location: struck
  });

  // Righteous Fury effects apply in full, but do not add Critical Damage — nothing else to change here.
  const update = buildCriticalActorUpdate(res, actor.system);
  if (Object.keys(update).length) await actor.update(update);

  for (const status of res.statuses) {
    if (CONFIG.statusEffects?.some?.(s => s.id === status)) await actor.toggleStatusEffect?.(status, { active: true });
  }

  // Temporary characteristic effects (halved characteristics, scoped test penalties)
  const effects = [];
  if (res.charHalved.length) {
    effects.push({
      name: `${lookup.tableNumber} (${lookup.rowKey}) — ${loc("ONLY_WAR.Critical.charHalved", { char: charLabels(res.charHalved) })}`,
      img: "icons/svg/downgrade.svg",
      system: {
        changes: res.charHalved.map(k => {
          const total = Number(actor.system.characteristics?.[k]?.total ?? 0);
          return { key: `system.characteristics.${k}.modifier`, type: "add", value: String(-(total - Math.floor(total / 2))), phase: "initial" };
        })
      },
      flags: { [SYSTEM_ID]: { criticalEffect: true, untilMedicae: true } }
    });
  }
  for (const p of res.penalties) {
    const chars = PENALTY_SCOPE_CHARS[p.scope];
    if (!chars || !p.value) continue;
    effects.push({
      name: `${lookup.tableNumber} (${lookup.rowKey}) — ${loc(`ONLY_WAR.Critical.Scope.${p.scope}`)} ${p.value}`,
      img: "icons/svg/downgrade.svg",
      system: { changes: chars.map(k => ({ key: `system.characteristics.${k}.modifier`, type: "add", value: String(p.value), phase: "initial" })) },
      flags: { [SYSTEM_ID]: { criticalEffect: true, roundsRemaining: roundsFrom(p.duration) } }
    });
  }
  if (effects.length) await ActiveEffect.implementation.create(effects, { parent: actor });

  // Persistent record of the injury
  const lines = describeCriticalResolution(res);
  const isPermanent = Object.keys(res.charLoss).length > 0
    || res.limbs.some(l => l.state === "lost")
    || res.blinded?.unit === "permanent" || res.deafened?.unit === "permanent";
  let severity = "minor";
  for (const l of res.limbs) {
    const s = limbSeverity(l);
    if (s === "permanent" || (s === "severe" && severity === "minor")) severity = s;
  }
  if (isPermanent || res.death) severity = "permanent";
  else if (severity === "minor" && (res.unconscious || res.charHalved.length)) severity = "acute";

  const locationKey = ONLY_WAR.HIT_LOCATIONS[struck] ? struck : "general";
  const locLabel = loc(ONLY_WAR.HIT_LOCATIONS[locationKey]?.label ?? "ONLY_WAR.HitLocation.general");
  await Item.implementation.create(
    {
      name: `${lookup.tableNumber} «${lookup.tableTitle}» (${lookup.rowKey}) — ${locLabel}`,
      type: "injury",
      system: {
        injuryType: "criticalInjury",
        severity,
        location: locationKey,
        damageType: state.options.damageType ?? "",
        durationText: lines.filter(l => !l.startsWith("<")).join("; ").slice(0, 500),
        disablesLimb: res.limbs.some(l => l.state === "useless" || l.state === "broken"),
        seversLimb: res.limbs.some(l => l.state === "lost"),
        permanent: isPermanent,
        description: `<p>${esc(lookup.text)}</p><ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul>`
      }
    },
    { parent: actor }
  );

  await postResultCard(actor, lookup, lines);
  return res;
}

async function postResultCard(actor, lookup, lines) {
  const content = `
    <div class="only-war ow-chat-card ow-critical-card">
      <header class="ow-card-header">
        <h3>${esc(actor.name)} — ${loc("ONLY_WAR.Critical.applied")} (${esc(lookup.tableNumber)}, ${esc(lookup.rowKey)})</h3>
      </header>
      ${lines.length ? `<ul>${lines.map(l => `<li>${l}</li>`).join("")}</ul>` : `<p>${loc("ONLY_WAR.Critical.noMechanicalEffect")}</p>`}
    </div>`;
  return ChatMessage.implementation.create({
    speaker: ChatMessage.implementation.getSpeaker({ actor }),
    content
  });
}
