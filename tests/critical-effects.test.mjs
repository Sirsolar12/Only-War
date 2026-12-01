import assert from "node:assert/strict";
import test from "node:test";

import { RULEBOOK_TABLES } from "../module/data/tables/rulebook-tables.mjs";
import { CRITICAL_EFFECTS, VEHICLE_CRITICAL_EFFECTS } from "../module/data/tables/critical-effects-data.mjs";
import {
  buildCriticalActorUpdate,
  buildVehicleCriticalUpdate,
  lookupCriticalTable,
  lookupLossOfControl,
  resolveCriticalEffects,
  resolveVehicleCriticalEffects,
  resolveVehicleFireTick,
  summarizeCriticalEffects
} from "../module/helpers/critical-effects.mjs";
import { computeCreatureDamageApplication, computeVehicleDamageApplication } from "../module/helpers/combat-rules.mjs";

/** Deterministic dice: every formula resolves to the queued value (or `fallback`). */
function dice(map = {}, fallback = 1) {
  return (formula) => (formula in map ? (Array.isArray(map[formula]) ? map[formula].shift() : map[formula]) : fallback);
}
const pass = () => ({ success: true });
const fail = () => ({ success: false });

test("Critical tables: every rulebook row has a mechanical annotation", () => {
  for (const [id, rows] of Object.entries({ ...CRITICAL_EFFECTS, ...VEHICLE_CRITICAL_EFFECTS })) {
    const table = RULEBOOK_TABLES[id];
    assert.ok(table, `missing rulebook table ${id}`);
    assert.equal(rows.length, table.rows.length, `${id}: ${rows.length} annotations vs ${table.rows.length} rows`);
  }
  // 16 creature tables (8-7 … 8-22) + mount (3-23)
  assert.equal(Object.keys(CRITICAL_EFFECTS).length, 17);
  // 4 vehicle tables (8-25 … 8-28) + fortification (3-3, 15 rows)
  assert.equal(Object.keys(VEHICLE_CRITICAL_EFFECTS).length, 5);
  assert.equal(RULEBOOK_TABLES["crit-fortification"].rows.length, 15);
});

test("Critical lookup: damage type × location group → Core Tables 8-7 … 8-22", () => {
  const a = lookupCriticalTable({ damageType: "rending", hitLocation: "leftArm", criticalTotal: 8 });
  assert.equal(a.tableNumber, "8-19");
  assert.equal(a.rowKey, "8");
  assert.match(a.text, /Выносливости/);

  const b = lookupCriticalTable({ damageType: "explosive", hitLocation: "body", criticalTotal: 14 });
  assert.equal(b.tableNumber, "8-12");
  assert.equal(b.rowKey, "10+");

  // Warp damage is resolved on the Energy tables; head = 8-9
  assert.equal(lookupCriticalTable({ damageType: "warp", hitLocation: "head", criticalTotal: 1 }).tableNumber, "8-9");
  assert.equal(lookupCriticalTable({ damageType: "impact", hitLocation: "rightLeg", criticalTotal: 3 }).tableNumber, "8-18");
  // Mounts («Молот Императора» 3-23)
  assert.equal(lookupCriticalTable({ isMount: true, criticalTotal: 9 }).tableId, "crit-mount");
  // Vehicles & fortifications
  assert.equal(lookupCriticalTable({ targetType: "vehicle", vehicleLocation: "motiveSystems", criticalTotal: 3 }).tableNumber, "8-26");
  assert.equal(lookupCriticalTable({ targetType: "vehicle", vehicleCategory: "fortification", criticalTotal: 20 }).rowKey, "15");
});

test("Critical resolution: Energy body 8 halves S/T/Ag and permanently lowers Fellowship", async () => {
  const { effects } = lookupCriticalTable({ damageType: "energy", hitLocation: "body", criticalTotal: 8 });
  const res = await resolveCriticalEffects(effects, { roll: dice({ "2d10": 11, "2d5": 6 }), test: pass });
  assert.equal(res.stunRounds, 11);
  assert.deepEqual(res.charHalved.sort(), ["ag", "s", "t"]);
  assert.equal(res.charLoss.fel, 6);
  assert.ok(res.statuses.includes("stunned"));
  assert.equal(res.death, false);
});

test("Critical resolution: test branches (Rending arm 8 — death on a failed Toughness test)", async () => {
  const { effects } = lookupCriticalTable({ damageType: "rending", hitLocation: "rightArm", criticalTotal: 8 });
  const dead = await resolveCriticalEffects(effects, { roll: dice(), test: fail, location: "rightArm" });
  assert.equal(dead.death, true);
  assert.ok(dead.statuses.includes("dead"));

  const alive = await resolveCriticalEffects(effects, { roll: dice({ "1d10": 4 }), test: pass, location: "rightArm" });
  assert.equal(alive.death, false);
  assert.equal(alive.stunRounds, 4);
  assert.ok(alive.statuses.includes("bleeding"));
  assert.deepEqual(alive.limbs.map(l => [l.state, l.part, l.location]), [["lost", "arm", "rightArm"]]);

  const s = summarizeCriticalEffects(effects);
  assert.equal(s.mayKill, true);
  assert.equal(s.certainDeath, false);
  assert.equal(s.maySeverLimb, true);
});

test("Critical resolution: armour-conditional rows and sub-rolls", async () => {
  const head1 = lookupCriticalTable({ damageType: "rending", hitLocation: "head", criticalTotal: 1 }).effects;
  const helmeted = await resolveCriticalEffects(head1, { roll: dice(), test: pass, armour: { head: 2 } });
  assert.equal(helmeted.fatigue, 0);
  const bare = await resolveCriticalEffects(head1, { roll: dice(), test: pass, armour: { head: 0 } });
  assert.equal(bare.fatigue, 1);

  // Rending head 6: d10 1-3 eye, 4-7 nose (−1d10 Fel), 8-10 ear (deafened)
  const head6 = lookupCriticalTable({ damageType: "rending", hitLocation: "head", criticalTotal: 6 }).effects;
  const nose = await resolveCriticalEffects(head6, { roll: dice({ "1d10": [5, 7], "1d5": 2 }), test: pass });
  assert.equal(nose.charLoss.fel, 7);
  assert.equal(nose.fatigue, 2);
  assert.ok(nose.statuses.includes("bleeding"));
});

test("Mount critical 8 branches on the damage type of the attack", async () => {
  const { effects } = lookupCriticalTable({ isMount: true, criticalTotal: 8 });
  const impact = await resolveCriticalEffects(effects, { roll: dice(), test: pass, damageType: "impact" });
  assert.equal(impact.stunRounds, 1);
  const energy = await resolveCriticalEffects(effects, { roll: dice(), test: pass, damageType: "energy" });
  assert.ok(energy.statuses.includes("onFire"));
});

test("Critical actor update: damage, permanent loss and 'new value' rows", async () => {
  const system = {
    fatigue: { value: 1 },
    combatState: { stunRounds: 0 },
    characteristics: {
      fel: { base: 30, advance: 1, modifier: 0, damage: 0, total: 35 },
      per: { base: 30, advance: 0, modifier: 0, damage: 2, total: 28 },
      ws: { base: 40, advance: 0, modifier: 0, damage: 0, total: 40 }
    }
  };
  // Energy head 7: blind forever, 1d10 fatigue, Fellowship becomes 1d10 (only if above 10)
  const { effects } = lookupCriticalTable({ damageType: "energy", hitLocation: "head", criticalTotal: 7 });
  const res = await resolveCriticalEffects(effects, { roll: dice({ "1d10": [3, 7] }), test: pass });
  assert.equal(res.blinded.unit, "permanent");
  const update = buildCriticalActorUpdate(res, system);
  assert.equal(update["system.fatigue.value"], 4);
  // base + 1×5 = 7 → base 2
  assert.equal(update["system.characteristics.fel.base"], 2);
});

test("Vehicle criticals: armour, faults, motive escalation and fortification limits", async () => {
  const hull5 = lookupCriticalTable({ targetType: "vehicle", vehicleLocation: "hull", criticalTotal: 5 }).effects;
  const r5 = await resolveVehicleCriticalEffects(hull5, { roll: dice({ "1d10": 6 }), facing: "rear" });
  assert.deepEqual(r5.armourLoss, { front: 0, side: 0, rear: 6 });

  const hull7 = lookupCriticalTable({ targetType: "vehicle", vehicleLocation: "hull", criticalTotal: 7 }).effects;
  const r7 = await resolveVehicleCriticalEffects(hull7, { roll: dice(), facing: "side", effectiveArmour: { front: 30, side: 21, rear: 12 } });
  assert.equal(r7.armourLoss.side, 10);
  assert.equal(r7.openTopped, true);
  const u7 = buildVehicleCriticalUpdate(r7, { damage: { armourLoss: { front: 0, side: 2, rear: 0 } }, status: {} });
  assert.equal(u7["system.damage.armourLoss.side"], 12);
  assert.equal(u7["system.status.openTopped"], true);

  // Motive 6: «сломана» (−2d10 tactical); if speed reaches 0 → «уничтожена»
  const motive6 = lookupCriticalTable({ targetType: "vehicle", vehicleLocation: "motiveSystems", criticalTotal: 6 }).effects;
  const m6 = await resolveVehicleCriticalEffects(motive6, { roll: dice({ "2d10": 12 }), tacticalSpeed: 10 });
  assert.deepEqual(m6.faults.sort(), ["motiveCrippled", "motiveDestroyed"]);
  const mu = buildVehicleCriticalUpdate(m6, { damage: {}, status: {} });
  assert.equal(mu["system.status.immobilised"], true);
  assert.equal(mu["system.damage.tacticalSpeedLoss"], 12);

  // Fortification 3-3 row 5: destroyed if its profile dies at 5 Critical Damage, else −1d5 armour everywhere
  const fort5 = lookupCriticalTable({ targetType: "vehicle", vehicleCategory: "fortification", criticalTotal: 5 }).effects;
  const f5a = await resolveVehicleCriticalEffects(fort5, { roll: dice(), criticalLimit: 5 });
  assert.equal(f5a.destroyed, true);
  const f5b = await resolveVehicleCriticalEffects(fort5, { roll: dice({ "1d5": 3 }), criticalLimit: 10 });
  assert.deepEqual(f5b.armourLoss, { front: 3, side: 3, rear: 3 });

  const boom = lookupCriticalTable({ targetType: "vehicle", vehicleLocation: "weapon", criticalTotal: 11 }).effects;
  assert.equal((await resolveVehicleCriticalEffects(boom, { roll: dice() })).exploded, true);
});

test("Tables 8-29 (loss of control) and 8-32 (fire)", () => {
  assert.equal(lookupLossOfControl(2).rotationDelta, -45);
  assert.equal(lookupLossOfControl(3).rotationDelta, 0);
  assert.equal(lookupLossOfControl(4).rotationDelta, 45);
  assert.equal(resolveVehicleFireTick(9, 0).detonates, false);
  assert.equal(resolveVehicleFireTick(10, 0).criticalDamage, 8);
  // fourth round of fire: +3
  assert.equal(resolveVehicleFireTick(7, 3).detonates, true);
});

test("Righteous Fury: 1d5 crit only through AP+TB; otherwise 1 unsoakable damage (creatures)", () => {
  const through = computeCreatureDamageApplication({ rawDamage: 12, locationArmour: 4, baseTB: 3, currentWounds: 10, righteousFury: true });
  assert.equal(through.triggersRighteousFuryCrit, true);
  assert.equal(through.netDamage, 5);

  const blocked = computeCreatureDamageApplication({ rawDamage: 5, locationArmour: 4, baseTB: 3, currentWounds: 10, righteousFury: true });
  assert.equal(blocked.triggersRighteousFuryCrit, false);
  assert.equal(blocked.righteousFuryChip, true);
  assert.equal(blocked.netDamage, 1);

  // Vehicles: Righteous Fury is cancelled if the hit did no damage
  const veh = computeVehicleDamageApplication({ rawDamage: 10, facingArmour: 20, currentSI: 20, righteousFury: true });
  assert.equal(veh.triggersRighteousFuryCrit, false);
  assert.equal(veh.netDamage, 0);
});
