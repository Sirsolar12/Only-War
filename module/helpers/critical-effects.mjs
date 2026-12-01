import { ONLY_WAR } from "../config.mjs";
import { RULEBOOK_TABLES } from "../data/tables/rulebook-tables.mjs";
import { CRITICAL_EFFECTS, VEHICLE_CRITICAL_EFFECTS } from "../data/tables/critical-effects-data.mjs";

/**
 * Critical Effects engine (Core Rulebook Chapter VIII, Tables 8-7 … 8-28; «Молот Императора» Table 3-23;
 * «Дополнения» Table 3-3).
 *
 * Pure functions: dice and tests are injected so the whole pipeline is deterministic in Node tests and
 * uses real `Roll`s inside Foundry.
 */

const DAMAGE_TYPE_TABLE_KEY = {
  energy: "energy",
  explosive: "explosive",
  impact: "impact",
  rending: "rending",
  // The core book has only four damage types; Warp-sourced damage (psychic powers, daemons) is energy damage.
  warp: "energy"
};

const LOCATION_GROUP_TABLE_KEY = { head: "head", arm: "arm", body: "body", leg: "leg" };

/**
 * Which Critical Effects table applies and which row is selected.
 *
 * @param {object} options
 * @param {"character"|"npc"|"vehicle"} [options.targetType]
 * @param {boolean} [options.isMount]           Mounts use «Молот Императора» Table 3-23.
 * @param {string}  [options.vehicleCategory]   `fortification` uses Table 3-3; `aircraft` uses vehicle tables (turret → hull).
 * @param {string}  [options.damageType]
 * @param {string}  [options.hitLocation]       Creature hit location key (`head`, `rightArm`, …).
 * @param {string}  [options.vehicleLocation]   `motiveSystems` | `hull` | `weapon` | `turret`.
 * @param {number}  [options.criticalTotal]     Accumulated Critical Damage (КУ).
 */
export function lookupCriticalTable({
  targetType = "character",
  isMount = false,
  vehicleCategory = "ground",
  damageType = "impact",
  hitLocation = "body",
  vehicleLocation = "hull",
  criticalTotal = 1
} = {}) {
  const crit = Math.max(1, Math.trunc(Number(criticalTotal) || 1));
  let tableId;
  let location = hitLocation;

  if (targetType === "vehicle") {
    if (vehicleCategory === "fortification") {
      tableId = "crit-fortification";
    } else {
      let loc = ONLY_WAR.VEHICLE_HIT_LOCATIONS?.[vehicleLocation] ? vehicleLocation : "hull";
      // «Дополнения», Аэронавтика: critical damage to an aircraft turret counts as hull damage.
      if (vehicleCategory === "aircraft" && loc === "turret") loc = "hull";
      tableId = `vehicle-crit-${loc}`;
      location = loc;
    }
  } else if (isMount) {
    tableId = "crit-mount";
  } else {
    const dmg = DAMAGE_TYPE_TABLE_KEY[damageType] ?? "impact";
    const group = LOCATION_GROUP_TABLE_KEY[ONLY_WAR.HIT_LOCATIONS?.[hitLocation]?.group] ?? "body";
    tableId = `crit-${dmg}-${group}`;
  }

  const table = RULEBOOK_TABLES[tableId];
  const row = table.rows.find(r => crit >= r.min && crit <= r.max) ?? table.rows.at(-1);
  const rowIndex = table.rows.indexOf(row);
  const effects = (CRITICAL_EFFECTS[tableId] ?? VEHICLE_CRITICAL_EFFECTS[tableId])?.[rowIndex] ?? [];
  return {
    tableId,
    tableNumber: table.number,
    tableTitle: table.title,
    level: crit,
    rowKey: row.key,
    label: row.label ?? "",
    text: row.text,
    notes: table.notes ?? [],
    effects,
    location,
    damageType,
    source: table.source
  };
}

/** Flatten every operation of a row, including test/sub-roll branches. */
export function flattenCriticalOps(ops, out = []) {
  for (const op of ops ?? []) {
    out.push(op);
    if (op.type === "test") { flattenCriticalOps(op.fail, out); flattenCriticalOps(op.success, out); }
    if (op.type === "ifUnarmoured") flattenCriticalOps(op.ops, out);
    if (op.type === "roll") for (const b of op.branches) flattenCriticalOps(b.ops, out);
    if (op.type === "byDamageType") for (const v of Object.values(op.map ?? {})) flattenCriticalOps(v, out);
    if (op.type === "ifCriticalLimit") { flattenCriticalOps(op.then, out); flattenCriticalOps(op.otherwise, out); }
  }
  return out;
}

/**
 * Static (dice-free) summary of what a row CAN do — used for chat badges and quick checks.
 * `certain*` flags are only true when the effect is unconditional (not behind a test/branch).
 */
export function summarizeCriticalEffects(ops) {
  const all = flattenCriticalOps(ops);
  const top = ops ?? [];
  const has = (list, pred) => list.some(pred);
  return {
    mayKill: has(all, o => o.type === "death"),
    certainDeath: has(top, o => o.type === "death"),
    maySeverLimb: has(all, o => o.type === "limb" && o.state === "lost"),
    mayDisableLimb: has(all, o => o.type === "limb" && (o.state === "useless" || o.state === "broken")),
    mayBleed: has(all, o => o.type === "bleeding"),
    mayStun: has(all, o => o.type === "stun"),
    certainStun: has(top, o => o.type === "stun"),
    mayCatchFire: has(all, o => o.type === "onFire" || (o.type === "vStatus" && o.key === "onFire")),
    faults: [...new Set(all.filter(o => o.type === "fault").map(o => o.key))],
    vehicleStatuses: [...new Set(all.filter(o => o.type === "vStatus").map(o => o.key))],
    explodes: has(all, o => o.type === "explode"),
    requiresTest: has(all, o => o.type === "test"),
    gmAdjudication: has(all, o => o.type === "extra")
  };
}

/** Parse "XdY+Z" / number and roll it with the injected roller. */
async function rollAmount(amount, rollFn) {
  if (amount === null || amount === undefined || amount === "") return 0;
  if (typeof amount === "number") return amount;
  if (/^-?\d+$/.test(String(amount))) return Number(amount);
  return Number(await rollFn(String(amount).replace(/к/g, "d"))) || 0;
}

async function rollDuration(duration, rollFn) {
  if (!duration) return null;
  if (duration.unit === "permanent" || duration.unit === "medicae" || duration.unit === "scene") {
    return { amount: 0, unit: duration.unit };
  }
  return { amount: await rollAmount(duration.amount, rollFn), unit: duration.unit };
}

/** Empty resolution accumulator. */
export function emptyCriticalResolution() {
  return {
    fatigue: 0,
    stunRounds: 0,
    statuses: [],
    charDamage: {},
    charLoss: {},
    charSet: {},
    charHalved: [],
    limbs: [],
    movement: [],
    penalties: [],
    blinded: null,
    deafened: null,
    unconscious: null,
    knockbackMetres: 0,
    halfAction: false,
    dropsItem: false,
    death: false,
    gmAdjudication: false,
    tests: [],
    log: []
  };
}

const LIMB_PART_LOCATION = { hand: "arm", arm: "arm", foot: "leg", leg: "leg", eye: "head" };

/**
 * Resolve a list of critical effect operations into a concrete, fully rolled result.
 *
 * @param {Array<object>} ops                        From `CRITICAL_EFFECTS`.
 * @param {object} context
 * @param {(formula:string)=>Promise<number>|number} context.roll   Dice roller.
 * @param {(characteristic:string, modifier:number)=>Promise<{success:boolean,roll?:number,target?:number,dos?:number,dof?:number}>|object} context.test
 * @param {object} [context.armour]                  AP per creature location group/key (for `ifUnarmoured`).
 * @param {string} [context.damageType]
 * @param {string} [context.location]                Hit location key (side for limbs).
 * @param {object} [into]                            Accumulator (internal recursion).
 */
export async function resolveCriticalEffects(ops, context, into = emptyCriticalResolution()) {
  const rollFn = async (f) => context.roll(f);
  const res = into;
  for (const op of ops ?? []) {
    switch (op.type) {
      case "fatigue": {
        const n = await rollAmount(op.amount, rollFn);
        res.fatigue += n;
        res.log.push({ type: "fatigue", value: n });
        break;
      }
      case "stun": {
        const n = await rollAmount(op.amount, rollFn);
        res.stunRounds = Math.max(res.stunRounds, n);
        if (!res.statuses.includes("stunned")) res.statuses.push("stunned");
        res.log.push({ type: "stun", value: n });
        break;
      }
      case "prone":
      case "bleeding":
      case "onFire": {
        if (!res.statuses.includes(op.type)) res.statuses.push(op.type);
        res.log.push({ type: op.type });
        break;
      }
      case "unconscious": {
        res.unconscious = (await rollDuration(op.duration, rollFn)) ?? { amount: 0, unit: "untilRecovered" };
        if (!res.statuses.includes("unconscious")) res.statuses.push("unconscious");
        res.log.push({ type: "unconscious", duration: res.unconscious });
        break;
      }
      case "blinded":
      case "deafened": {
        const dur = await rollDuration(op.duration, rollFn);
        res[op.type] = dur;
        if (!res.statuses.includes(op.type)) res.statuses.push(op.type);
        res.log.push({ type: op.type, duration: dur });
        break;
      }
      case "halfAction":
        res.halfAction = true;
        res.log.push({ type: "halfAction" });
        break;
      case "drop":
        res.dropsItem = true;
        res.log.push({ type: "drop" });
        break;
      case "charDamage":
      case "charLoss": {
        const n = await rollAmount(op.amount, rollFn);
        const bucket = op.type === "charDamage" ? res.charDamage : res.charLoss;
        for (const key of op.keys) bucket[key] = (bucket[key] ?? 0) + n;
        res.log.push({ type: op.type, keys: op.keys, value: n });
        break;
      }
      case "charSet": {
        const n = await rollAmount(op.amount, rollFn);
        res.charSet[op.key] = { value: n, onlyIfAbove: op.onlyIfAbove ?? null };
        res.log.push({ type: "charSet", key: op.key, value: n });
        break;
      }
      case "charHalved":
        for (const key of op.keys) if (!res.charHalved.includes(key)) res.charHalved.push(key);
        res.log.push({ type: "charHalved", keys: op.keys });
        break;
      case "limb": {
        const duration = await rollDuration(op.duration, rollFn);
        const group = LIMB_PART_LOCATION[op.part] ?? "body";
        const hit = context.location ?? "body";
        const sameGroup = ONLY_WAR.HIT_LOCATIONS?.[hit]?.group === group;
        const location = sameGroup ? hit : (group === "head" ? "head" : `right${group === "arm" ? "Arm" : "Leg"}`);
        res.limbs.push({ state: op.state, part: op.part, location, duration });
        if (op.state !== "useless" && !res.statuses.includes("crippled")) res.statuses.push("crippled");
        res.log.push({ type: "limb", state: op.state, part: op.part, duration });
        break;
      }
      case "movement": {
        const duration = await rollDuration(op.duration, rollFn);
        res.movement.push({ mode: op.mode, duration });
        res.log.push({ type: "movement", mode: op.mode, duration });
        break;
      }
      case "penalty": {
        const duration = await rollDuration(op.duration, rollFn);
        res.penalties.push({ value: op.value, scope: op.scope, duration });
        res.log.push({ type: "penalty", value: op.value, scope: op.scope, duration });
        break;
      }
      case "knockback": {
        const metres = await rollAmount(op.metres, rollFn);
        res.knockbackMetres += metres;
        res.log.push({ type: "knockback", value: metres });
        if (op.fatiguePerMetre) {
          res.fatigue += metres * op.fatiguePerMetre;
          res.log.push({ type: "fatigue", value: metres * op.fatiguePerMetre });
        }
        break;
      }
      case "death":
        res.death = true;
        if (!res.statuses.includes("dead")) res.statuses.push("dead");
        res.log.push({ type: "death" });
        break;
      case "extra":
        res.gmAdjudication = true;
        break;
      case "test": {
        const outcome = await context.test(op.characteristic, op.modifier ?? 0);
        const success = Boolean(outcome?.success);
        res.tests.push({ characteristic: op.characteristic, modifier: op.modifier ?? 0, ...outcome, success });
        res.log.push({ type: "test", characteristic: op.characteristic, modifier: op.modifier ?? 0, success });
        await resolveCriticalEffects(success ? op.success : op.fail, context, res);
        break;
      }
      case "ifUnarmoured": {
        const armour = context.armour ?? {};
        const ap = Number(armour[op.location] ?? 0);
        res.log.push({ type: "ifUnarmoured", location: op.location, armoured: ap > 0 });
        if (ap <= 0) await resolveCriticalEffects(op.ops, context, res);
        break;
      }
      case "roll": {
        const value = await rollAmount(op.die, rollFn);
        const branch = op.branches.find(b => value >= b.min && value <= b.max);
        res.log.push({ type: "roll", die: op.die, value });
        if (branch) await resolveCriticalEffects(branch.ops, context, res);
        break;
      }
      case "byDamageType": {
        const key = DAMAGE_TYPE_TABLE_KEY[context.damageType] ?? context.damageType;
        await resolveCriticalEffects(op.map?.[key] ?? [], context, res);
        break;
      }
      default:
        break;
    }
  }
  return res;
}

/**
 * Translate a resolution into a concrete Actor update plan (pure — no Foundry calls).
 *
 * @param {object} resolution  From `resolveCriticalEffects`.
 * @param {object} system      Actor `system` data (characteristics, fatigue, combatState).
 */
export function buildCriticalActorUpdate(resolution, system) {
  const update = {};
  if (resolution.fatigue > 0 && system.fatigue) {
    update["system.fatigue.value"] = (system.fatigue.value ?? 0) + resolution.fatigue;
  }
  if (resolution.stunRounds > 0 && system.combatState) {
    update["system.combatState.stunRounds"] = Math.max(system.combatState.stunRounds ?? 0, resolution.stunRounds);
  }
  for (const [key, value] of Object.entries(resolution.charDamage)) {
    const ch = system.characteristics?.[key];
    if (!ch) continue;
    update[`system.characteristics.${key}.damage`] = (ch.damage ?? 0) + value;
  }
  for (const [key, value] of Object.entries(resolution.charLoss)) {
    const ch = system.characteristics?.[key];
    if (!ch) continue;
    update[`system.characteristics.${key}.base`] = Math.max(0, (ch.base ?? 0) - value);
  }
  for (const [key, { value, onlyIfAbove }] of Object.entries(resolution.charSet)) {
    const ch = system.characteristics?.[key];
    if (!ch) continue;
    const total = ch.total ?? ch.base ?? 0;
    if (onlyIfAbove !== null && total <= onlyIfAbove) continue;
    // New total = rolled value: total = base + advance×5 + modifier − damage, so solve for base.
    const advances = (ch.advance ?? 0) * 5;
    const modifier = ch.modifier ?? 0;
    const damage = update[`system.characteristics.${key}.damage`] ?? ch.damage ?? 0;
    update[`system.characteristics.${key}.base`] = Math.max(0, value - advances - modifier + damage);
  }
  return update;
}

/** Map a resolved limb entry to the `injury` Item severity scale. */
export function limbSeverity(limb) {
  if (limb.state === "lost") return "permanent";
  if (limb.state === "broken") return "severe";
  return "minor";
}

/* ------------------------------------------------------------------------------------------------ */
/*  Vehicles & Fortifications                                                                         */
/* ------------------------------------------------------------------------------------------------ */

/** Empty vehicle resolution accumulator. */
export function emptyVehicleCriticalResolution() {
  return {
    faults: [],
    statuses: [],
    armourLoss: { front: 0, side: 0, rear: 0 },
    tacticalSpeedLoss: 0,
    weaponPenalty: null,
    jam: false,
    openTopped: false,
    turretBreached: false,
    exploded: false,
    destroyed: false,
    gmAdjudication: false,
    log: []
  };
}

const FACINGS = ["front", "side", "rear"];

/**
 * Resolve vehicle Critical Hit operations (Tables 8-25 … 8-28, «Дополнения» 3-3).
 *
 * @param {Array<object>} ops
 * @param {object} context
 * @param {(formula:string)=>Promise<number>|number} context.roll
 * @param {"front"|"side"|"rear"} [context.facing]  Struck facing (turret hits use front armour, Core p. 272).
 * @param {object} [context.effectiveArmour]        Current effective armour per facing (for halving).
 * @param {number} [context.criticalTotal]          Accumulated Critical Damage (for fortification limits).
 * @param {number} [context.criticalLimit]          Fortification destruction threshold (its profile).
 * @param {object} [context.existingFaults]         Faults already on the vehicle (motive escalation).
 * @param {number} [context.tacticalSpeed]          Current effective tactical speed (motive → destroyed at 0).
 */
export async function resolveVehicleCriticalEffects(ops, context, into = emptyVehicleCriticalResolution()) {
  const rollFn = async (f) => context.roll(f);
  const res = into;
  const addFault = (key) => { if (!res.faults.includes(key)) res.faults.push(key); };
  for (const op of ops ?? []) {
    switch (op.type) {
      case "fault": {
        addFault(op.key);
        if (op.key === "motiveImpaired") {
          const n = await rollAmount("1d10", rollFn);
          res.tacticalSpeedLoss += n;
          res.log.push({ type: "fault", key: op.key, speedLoss: n });
        } else if (op.key === "motiveCrippled") {
          const n = await rollAmount("2d10", rollFn);
          res.tacticalSpeedLoss += n;
          res.log.push({ type: "fault", key: op.key, speedLoss: n });
          // Table 8-26 row 6: if tactical speed drops to zero, the vehicle immediately gets «Ходовая часть уничтожена».
          if (context.tacticalSpeed !== undefined && context.tacticalSpeed - res.tacticalSpeedLoss <= 0) {
            addFault("motiveDestroyed");
            res.log.push({ type: "fault", key: "motiveDestroyed" });
          }
        } else {
          res.log.push({ type: "fault", key: op.key });
        }
        if (op.key === "vehicleDestroyed") res.destroyed = true;
        break;
      }
      case "vStatus":
        if (!res.statuses.includes(op.key)) res.statuses.push(op.key);
        res.log.push({ type: "vStatus", key: op.key });
        break;
      case "armour": {
        const facings = op.facing === "all" ? FACINGS : [context.facing && FACINGS.includes(context.facing) ? context.facing : "front"];
        for (const f of facings) {
          let n;
          if (op.mode === "halve") {
            const current = Math.max(0, Number(context.effectiveArmour?.[f] ?? 0) - res.armourLoss[f]);
            n = Math.floor(current / 2);
          } else {
            n = await rollAmount(op.amount, rollFn);
          }
          res.armourLoss[f] += n;
          res.log.push({ type: "armour", facing: f, value: n });
        }
        break;
      }
      case "weaponPenalty": {
        const duration = await rollDuration(op.duration, rollFn);
        res.weaponPenalty = { value: op.value, duration };
        res.log.push({ type: "weaponPenalty", value: op.value, duration });
        break;
      }
      case "jam":
        res.jam = true;
        res.log.push({ type: "jam" });
        break;
      case "openTopped":
        res.openTopped = true;
        res.log.push({ type: "openTopped" });
        break;
      case "turretBreach":
        res.turretBreached = true;
        res.log.push({ type: "turretBreach" });
        break;
      case "explode":
        res.exploded = true;
        res.destroyed = true;
        addFault("vehicleDestroyed");
        res.log.push({ type: "explode" });
        break;
      case "ifCriticalLimit": {
        const limit = Number(context.criticalLimit ?? 0);
        const reached = limit > 0 && limit <= op.limit;
        res.log.push({ type: "ifCriticalLimit", limit: op.limit, reached });
        await resolveVehicleCriticalEffects(reached ? op.then : op.otherwise, context, res);
        break;
      }
      case "extra":
        res.gmAdjudication = true;
        break;
      default:
        break;
    }
  }
  return res;
}

/**
 * Translate a vehicle resolution into an Actor update (pure).
 * @param {object} resolution
 * @param {object} system  Vehicle `system` data.
 */
export function buildVehicleCriticalUpdate(resolution, system) {
  const update = {};
  const damage = system.damage ?? {};
  for (const f of FACINGS) {
    const n = resolution.armourLoss[f] ?? 0;
    if (n > 0) update[`system.damage.armourLoss.${f}`] = (damage.armourLoss?.[f] ?? 0) + n;
  }
  if (resolution.tacticalSpeedLoss > 0) {
    update["system.damage.tacticalSpeedLoss"] = (damage.tacticalSpeedLoss ?? 0) + resolution.tacticalSpeedLoss;
  }
  for (const key of resolution.faults) update[`system.damage.faults.${key}`] = true;
  if (resolution.turretBreached) update["system.damage.turretBreached"] = true;
  if (resolution.openTopped) {
    update["system.status.openTopped"] = true;
    update["system.status.enclosed"] = false;
  }
  for (const key of resolution.statuses) {
    update[`system.status.${key}`] = true;
    if (key === "onFire" && !system.status?.onFire) update["system.status.fireRounds"] = 0;
  }
  if (resolution.faults.includes("motiveDestroyed") || resolution.destroyed) {
    update["system.status.immobilised"] = true;
  }
  return update;
}

/**
 * Table 8-29 «Потеря управления» (d5): 1-2 veer 45° left, 3 straight ahead, 4-5 veer 45° right.
 * The vehicle must move tactical speed + 1d10 metres on its next turn (Core p. 273).
 */
export function lookupLossOfControl(d5) {
  const table = RULEBOOK_TABLES["vehicle-loss-of-control"];
  const r = Math.max(1, Math.min(5, Math.trunc(Number(d5) || 1)));
  const row = table.rows.find(x => r >= x.min && r <= x.max);
  const rotationDelta = r <= 2 ? -45 : (r === 3 ? 0 : 45);
  return { roll: r, rotationDelta, text: row.text, tableNumber: table.number };
}

/**
 * Table 8-32 «Пожар»: at the end of each round a burning vehicle rolls 1d10, +1 per round after the first.
 * A 10+ detonates something explosive: 8 Critical Damage (armour does not apply).
 *
 * @param {number} d10        Raw die.
 * @param {number} fireRounds Rounds already burned before this check (0 on the first check).
 */
export function resolveVehicleFireTick(d10, fireRounds = 0) {
  const bonus = Math.max(0, Math.trunc(Number(fireRounds) || 0));
  const total = Math.trunc(Number(d10) || 1) + bonus;
  const detonates = total >= 10;
  return { roll: Number(d10), bonus, total, detonates, criticalDamage: detonates ? 8 : 0 };
}
