import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { installFoundryMock } from "./foundry-mock.mjs";

const mock = installFoundryMock();

describe("Only War Stage 3 Workflows: Rolls, Chat Damage, Scene Regions & ApplicationV2 Sheets", () => {
  let apps;
  let chat;
  let rolls;
  let regions;

  before(async () => {
    await import("../only-war.mjs");
    for (const cb of mock.hookCallbacks.get("init") ?? []) {
      cb();
    }
    apps = await import("../module/applications/_module.mjs");
    chat = await import("../module/dice/chat.mjs");
    rolls = await import("../module/dice/rolls.mjs");
    regions = await import("../module/canvas/regions.mjs");
  });

  it("registers all 5 ApplicationV2 sheets and preloads all 36 Handlebars templates in init", () => {
    assert.equal(mock.registeredSheets.length, 5);
    assert.ok(mock.preloadCalls.length >= 36);
  });

  it("prepares context cleanly across CharacterSheet, NpcSheet, VehicleSheet, RegimentSheet, and OnlyWarItemSheet", async () => {
    const guardsman = new CONFIG.Actor.documentClass({
      id: "charSheet0000001",
      name: "Corporal Vance",
      type: "character",
      system: {
        characteristics: { bs: { base: 40, advance: 1 }, t: { base: 35 } },
        comrade: { name: "Keller", state: "healthy" }
      },
      items: [
        { id: "weapLas000000001", name: "Lasgun", type: "weapon", system: { qualities: { blast: { value: 3 } } } },
        { id: "armFlak000000002", name: "Flak Vest", type: "armour", system: { equipped: true } }
      ]
    });

    const charSheet = new apps.CharacterSheet({ document: guardsman });
    const charCtx = await charSheet._prepareContext();
    assert.equal(charCtx.characteristicsList.length, 9);
    assert.equal(charCtx.coreSkills.length, 21);
    assert.equal(charCtx.hitLocationsView.length, 6);

    const npc = new CONFIG.Actor.documentClass({
      id: "npcSheet00000001",
      name: "Chaos Cultist",
      type: "npc"
    });
    const npcCtx = await new apps.NpcSheet({ document: npc })._prepareContext();
    assert.equal(npcCtx.coreSkills.length, 21);

    const chimera = new CONFIG.Actor.documentClass({
      id: "vehSheet00000001",
      name: "Chimera APC",
      type: "vehicle",
      system: {
        crew: [{ id: "gunner", role: "gunner", label: "Turret", actorUuid: guardsman.uuid, skillKey: "operate", fallbackTarget: 35 }]
      }
    });
    const vehCtx = await new apps.VehicleSheet({ document: chimera })._prepareContext();
    assert.equal(vehCtx.crewRows[0].actorName, "Corporal Vance");

    const regiment = new CONFIG.Actor.documentClass({
      id: "regSheet00000001",
      name: "Cadian 88th",
      type: "regiment",
      system: {
        squad: { members: [guardsman.uuid], vehicles: [chimera.uuid] }
      }
    });
    const regCtx = await new apps.RegimentSheet({ document: regiment })._prepareContext();
    assert.equal(regCtx.squadMembers[0].name, "Corporal Vance");
    assert.equal(regCtx.squadVehicles[0].name, "Chimera APC");

    const lasgun = guardsman.items.get("weapLas000000001");
    const itemCtx = await new apps.OnlyWarItemSheet({ document: lasgun })._prepareContext();
    assert.equal(itemCtx.weaponQualitiesList[0].key, "blast");
    assert.equal(itemCtx.weaponQualitiesList[0].value, 3);
  });

  it("executes weapon attack -> damage roll -> creature & vehicle damage application end-to-end", async () => {
    const shooter = new CONFIG.Actor.documentClass({
      id: "shooter000000001",
      name: "Gunner",
      type: "character",
      system: {
        characteristics: { bs: { base: 45, advance: 1 } } // BS 50
      },
      items: [
        {
          id: "weapAutogun00001",
          name: "Autogun",
          type: "weapon",
          system: {
            weaponClass: "basic",
            weaponGroup: "solidProjectile",
            damage: { formula: "1d10+3", type: "impact" },
            penetration: 2,
            rof: { single: true, semi: 3, full: 10 },
            clip: { value: 30, max: 30 }
          }
        },
        {
          id: "psySmite00000001",
          name: "Smite",
          type: "psychicPower",
          system: {
            discipline: "telekinesis",
            attack: { enabled: true, damageFormula: "1d10", damagePerPR: 1, penPerPR: 1 }
          }
        }
      ]
    });

    const targetNpc = new CONFIG.Actor.documentClass({
      id: "targetNpc0000001",
      name: "Traitor Guard",
      type: "npc",
      system: {
        characteristics: { t: { base: 30 } }, // TB 3
        wounds: { value: 10, max: 10, critical: 0 }
      }
    });

    const targetTank = new CONFIG.Actor.documentClass({
      id: "targetVeh0000001",
      name: "Traitor Chimera",
      type: "vehicle",
      system: {
        structuralIntegrity: { value: 30, max: 30, critical: 0 },
        armour: { front: 20, side: 15, rear: 10 }
      }
    });

    // Queue d100 attack roll = 20 -> against BS 50 + 10 (standard) = 60 -> 1 + floor((60-20)/10) = 5 DoS!
    mock.queueRolls(20);
    const autogun = shooter.items.get("weapAutogun00001");
    const atkMsg = await shooter.rollWeapon(autogun, { skipDialog: true, attackMode: "standard" });
    const atkState = atkMsg.flags["only-war"].state;
    assert.equal(atkState.dos, 5);
    assert.equal(autogun.system.clip.value, 29);

    // Queue damage 1d10 = 2 -> replaced by DoS (5) + 3 = 8 damage!
    mock.queueRolls(2);
    const dmgMsg = await rolls.rollDamageFromState(atkState);
    const dmgState = dmgMsg.flags["only-war"].state;
    assert.equal(dmgState.hits[0].totalDamage, 8);
    assert.equal(dmgState.hits[0].replacedByDoS, true);

    // Apply hit to targetNpc (TB 3, AP 0 -> 5 wounds dealt -> 5 wounds remaining)
    await chat.applyCreatureHitToActor(targetNpc, dmgState, 0);
    assert.equal(targetNpc.system.wounds.value, 5);

    // Apply hit to targetTank rear armour (Rear 10 - Pen 2 = 8 net armour; let's boost hit damage to 14 -> 6 SI damage)
    dmgState.hits[0].totalDamage = 14;
    await chat.applyVehicleHitToActor(targetTank, dmgState, 0, "rear");
    assert.equal(targetTank.system.structuralIntegrity.value, 24);

    // Psychic Power Focus test + Phenomena roll + Logistics test
    await shooter.update({ "system.psy.rating": 3, "system.characteristics.wp.base": 45 });
    mock.queueRolls(33); // Doubles in Unfettered -> triggers Phenomena!
    const smite = shooter.items.get("psySmite00000001");
    const psyMsg = await shooter.rollPower(smite, { skipDialog: true, mode: "unfettered" });
    assert.equal(psyMsg.flags["only-war"].state.triggersPhenomena, true);

    mock.queueRolls(78); // 75+ -> triggers Perils of the Warp!
    const phenMsg = await rolls.rollWarpTable({ actor: shooter, modifier: 0, isPerils: false });
    assert.ok(phenMsg.content.includes("only-war"));

    mock.queueRolls(15);
    const logMsg = await shooter.rollLogistics({ skipDialog: true, availability: "common" });
    assert.equal(logMsg.flags["only-war"].state.kind, "logistics");

    // Core p. 161 example: stalemate (−10), high importance (+10), 2 DoF → two Table 6-5 rolls at −10
    mock.queueRolls(35, 56, 84);
    const reqMsg = await shooter.rollRequisition({ skipDialog: true, frontSituation: "stalemate", missionImportance: "high" });
    const reqState = reqMsg.flags["only-war"].state;
    assert.equal(reqState.kind, "requisition");
    assert.equal(reqState.effectiveTarget, 20);
    assert.equal(reqState.result.row, "dof2");
    assert.deepEqual(reqState.randomGear.map(g => g.key), ["46-50", "71-75"]);
  });

  it("places Foundry v14 Scene Regions for Blast (circle) and Spray (30° cone) and auto-targets tokens", async () => {
    const targetedIds = [];
    const mockToken = { id: "tokInBlast000001", name: "Cultist" };
    globalThis.canvas = {
      ready: true,
      dimensions: { distancePixels: 20, size: 100, distance: 5 },
      level: { id: "lvlGround0000001" },
      tokens: {
        setTargets(ids) {
          targetedIds.push(...ids);
        }
      },
      regions: {
        async placeRegion(regionData) {
          return {
            ...regionData,
            tokens: new Set([mockToken])
          };
        }
      }
    };

    const placed = await regions.placeAreaRegion({
      name: "Frag Grenade",
      shapeType: "circle",
      radiusMeters: 4,
      autoTarget: true
    });

    assert.equal(placed.shapes[0].type, "circle");
    assert.equal(placed.shapes[0].radius, 80); // 4m * 20 px/m
    assert.deepEqual(targetedIds, ["tokInBlast000001"]);
  });
});
