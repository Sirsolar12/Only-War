import assert from "node:assert/strict";
import { before, describe, it } from "node:test";
import { installFoundryMock } from "./foundry-mock.mjs";

const { hookCallbacks } = installFoundryMock();

describe("Foundry VTT v14 TypeDataModels & Documents (Stage 2)", () => {
  before(async () => {
    await import("../only-war.mjs");
    for (const cb of hookCallbacks.get("init") ?? []) {
      cb();
    }
  });

  it("registers all 4 Actor subtypes, all 14 Item subtypes, and v14 statusEffects in Hooks.once('init')", () => {
    assert.deepEqual(
      Object.keys(CONFIG.Actor.dataModels).sort(),
      ["character", "npc", "regiment", "vehicle"]
    );
    assert.deepEqual(
      Object.keys(CONFIG.Item.dataModels).sort(),
      [
        "ammunition",
        "armour",
        "cybernetic",
        "gear",
        "injury",
        "modification",
        "order",
        "psychicPower",
        "regimentOption",
        "skill",
        "specialty",
        "talent",
        "trait",
        "weapon"
      ]
    );
    assert.equal(CONFIG.specialStatusEffects.DEFEATED, "dead");
    assert.equal(CONFIG.statusEffects.pinned.system.changes[0].type, "add");
  });

  it("computes CharacterData derived stats, armour/cybernetics, lasgun modes, encumbrance, and XP", () => {
    const guardsman = new CONFIG.Actor.documentClass({
      name: "Trooperarius",
      type: "character",
      system: {
        characteristics: {
          ws: { base: 30, advance: 0 },
          bs: { base: 40, advance: 2 },
          s:  { base: 32, advance: 0 },
          t:  { base: 38, advance: 0 },
          ag: { base: 35, advance: 0 },
          int:{ base: 30, advance: 0 },
          per:{ base: 34, advance: 0 },
          wp: { base: 36, advance: 0 },
          fel:{ base: 28, advance: 0 }
        },
        wounds: { value: 4, max: 12, critical: 0 },
        fatigue: { value: 1, bonus: 0 },
        aptitudes: ["general", "bs", "finesse", "fieldcraft", "ag", "defence"],
        experience: { total: 1200 },
        insanity: { points: 23 },
        corruption: { points: 11 },
        comrade: { hasComrade: true, name: "Voss", state: "wounded", cohesion: true }
      },
      items: [
        {
          id: "ammoHotshot00001",
          name: "Hot-Shot Charge Pack",
          type: "ammunition",
          system: {
            weight: 0.5,
            quantity: 2,
            modifiers: {
              damageDelta: 1,
              penDelta: 4,
              addQualities: { tearing: { value: null } }
            }
          }
        },
        {
          id: "weapLasgun000001",
          name: "M36 Kantrael Lasgun",
          type: "weapon",
          system: {
            equipped: true,
            weight: 4,
            weaponClass: "basic",
            weaponGroup: "las",
            range: 100,
            damage: { formula: "1d10+3", type: "energy" },
            penetration: 0,
            lasMode: "overload",
            qualities: { reliable: { value: null } },
            clip: { value: 60, max: 60, loadedAmmoId: "ammoHotshot00001" }
          }
        },
        {
          id: "armFlak000000001",
          name: "Imperial Guard Flak Armour",
          type: "armour",
          system: {
            equipped: true,
            craftsmanship: "best",
            weight: 11,
            armourType: "flak",
            locations: { head: 4, rightArm: 4, leftArm: 4, body: 4, rightLeg: 4, leftLeg: 4 }
          }
        },
        {
          id: "armField00000001",
          name: "Refractor Field",
          type: "armour",
          system: {
            equipped: true,
            craftsmanship: "good",
            weight: 0.5,
            armourType: "forceField",
            forceField: { enabled: true, rating: 30, overloaded: false }
          }
        },
        {
          id: "cybBionicArm0001",
          name: "Good Bionic Right Arm",
          type: "cybernetic",
          system: {
            installed: true,
            location: "rightArm",
            locationToughnessBonus: 2
          }
        },
        {
          id: "skillDodge000001",
          name: "Dodge",
          type: "skill",
          system: {
            key: "dodge",
            characteristic: "ag",
            aptitude1: "ag",
            aptitude2: "defence",
            rank: 2,
            freeRanks: 1
          }
        },
        {
          id: "talLightning0001",
          name: "Lightning Reflexes",
          type: "talent",
          system: {
            slug: "lightning-reflexes",
            tier: 1,
            aptitude1: "ag",
            aptitude2: "fieldcraft",
            xpPaid: 200
          }
        },
        {
          id: "gearRucksack0001",
          name: "Heavy Kitbag",
          type: "gear",
          system: {
            weight: 40,
            stowed: true
          }
        }
      ]
    });

    const sys = guardsman.system;
    assert.equal(sys.characteristics.bs.total, 50);
    assert.equal(sys.characteristics.bs.bonus, 5);
    assert.equal(sys.wounds.taken, 8);
    assert.equal(sys.wounds.heavilyDamaged, true);
    assert.equal(sys.fatigue.max, 3);
    assert.equal(sys.fatigue.testPenalty, -10);
    assert.equal(sys.fatigue.isUnconscious, false);
    assert.equal(sys.insanity.degree, 2);
    assert.equal(sys.corruption.degree, 1);

    assert.equal(sys.armour.body.armorPoints, 5);
    assert.equal(sys.armour.body.totalSoak, 8);
    assert.equal(sys.armour.rightArm.toughnessBonus, 5);
    assert.equal(sys.armour.rightArm.totalSoak, 10);
    assert.equal(sys.forceField.rating, 30);
    assert.equal(sys.forceField.overloadThreshold, 5);

    const lasgun = guardsman.items.get("weapLasgun000001");
    assert.equal(lasgun.system.ammoPerShot, 4);
    assert.equal(lasgun.system.effectiveDamageBonus, 3);
    assert.equal(lasgun.system.effectivePenetration, 6);
    assert.equal("tearing" in lasgun.system.effectiveQualities, true);
    assert.equal(lasgun.system.jamThreshold, 91);

    const dodgeItem = guardsman.items.get("skillDodge000001");
    assert.equal(dodgeItem.effectiveTarget, 35);
    assert.equal(dodgeItem.nextUpgradeXpCost, 300);
    assert.equal(guardsman.getSkillTarget("parry").target, 0);

    assert.equal(sys.experience.spent, 750);
    assert.equal(sys.experience.available, 450);

    assert.equal(sys.encumbrance.combatWeight, 11);
    assert.equal(sys.encumbrance.totalWeight, 51);
    assert.equal(sys.encumbrance.overloaded, false);

    const combatant = new CONFIG.Combatant.documentClass({ actor: guardsman });
    assert.equal(combatant._getInitiativeFormula(), "2d10kh + @initiative.totalBonus");
    assert.equal(guardsman.getRollData().bsb, 5);
  });

  it("instantiates NpcData, VehicleData (Chimera & Valkyrie & Bastion), RegimentData, and remaining Item types", () => {
    const orkNob = new CONFIG.Actor.documentClass({
      name: "Ork Nob Mob",
      type: "npc",
      system: {
        classification: "elite",
        faction: "orks",
        characteristics: { s: { base: 49 }, ag: { base: 39 } },
        horde: { enabled: true, magnitude: { value: 25, max: 30 } }
      },
      items: [
        { name: "Unnatural Strength", type: "trait", system: { slug: "unnatural-characteristic", targetCharacteristic: "s", rating: 4 } },
        { name: "Size (Hulking)", type: "trait", system: { slug: "size", rating: 5 } },
        { name: "Fear (1)", type: "trait", system: { slug: "fear", rating: 1 } }
      ]
    });
    assert.equal(orkNob.system.characteristics.s.bonus, 8);
    assert.equal(orkNob.system.movement.run, 24);
    assert.equal(orkNob.system.effectiveFearRating, 1);
    assert.equal(orkNob.system.horde.damageBonusDice, 2);

    const valkyrie = new CONFIG.Actor.documentClass({
      name: "Valkyrie Assault Carrier",
      type: "vehicle",
      system: {
        category: "aircraft",
        locomotion: "aircraft",
        structuralIntegrity: { value: 40, max: 40 },
        armour: { front: 27, side: 24, rear: 20 },
        flight: { altitude: "low", skimmerCapable: true, skimmerActive: false }
      },
      items: [
        {
          name: "Reinforced Nose Plating",
          type: "modification",
          system: { targetType: "aircraft", equipped: true, modifiers: { armourFront: 3 } }
        }
      ]
    });
    assert.equal(valkyrie.system.isAircraft, true);
    assert.equal(valkyrie.system.effectiveArmour.front, 30);

    const regiment = new CONFIG.Actor.documentClass({
      name: "Cadian 412th",
      type: "regiment",
      system: {
        // Legacy numeric modifiers migrate onto the Table 6-2 / 6-3 rows with the same value.
        logistics: { baseRating: 20, miscMod: 5, frontConditionMod: 10, missionStatusMod: 20, timeAtFrontMod: -10 }
      },
      items: [
        {
          name: "Fortress World",
          type: "regimentOption",
          system: { optionType: "homeWorld", cost: 3, characteristicModifiers: { bs: 3, wp: 3 } }
        },
        {
          name: "Line Infantry",
          type: "regimentOption",
          system: { optionType: "regimentType", cost: 2, characteristicModifiers: { s: 3, t: -3 }, kitPointsBonus: 5 }
        },
        {
          name: "Tainted",
          type: "regimentOption",
          system: { optionType: "drawback", cost: 3 }
        }
      ]
    });
    assert.equal(regiment.system.creation.totalBudget, 15);
    assert.equal(regiment.system.creation.spent, 5);
    assert.equal(regiment.system.creation.remaining, 10);
    assert.equal(regiment.system.effectiveCharacteristicModifiers.bs, 3);
    assert.equal(regiment.system.kitPoints.totalBudget, 35);
    assert.equal(regiment.system.logistics.effectiveRating, 25);
    assert.equal(regiment.system.logistics.frontSituation, "nearlyWinning");
    assert.equal(regiment.system.logistics.missionImportance, "vital");
    assert.equal(regiment.system.logistics.regimentTime, "under3Months");
    assert.equal(regiment.system.logistics.forceSize, "regiment");

    const orderItem = new CONFIG.Item.documentClass({
      name: "Take Cover!",
      type: "order",
      system: { orderType: "comrade", active: false }
    });
    const psyItem = new CONFIG.Item.documentClass({
      name: "Smite",
      type: "psychicPower",
      system: { discipline: "telekinesis", attack: { enabled: true, damageFormula: "1d10", penPerPR: 1 } }
    });
    const specItem = new CONFIG.Item.documentClass({
      name: "Storm Trooper",
      type: "specialty",
      system: { tier: "support", startingXpBudget: 300, hasComrade: false }
    });
    const injuryItem = new CONFIG.Item.documentClass({
      name: "Shattered Knee",
      type: "injury",
      system: { injuryType: "criticalInjury", location: "rightLeg", healed: false }
    });

    assert.equal(psyItem.system.attack.enabled, true);
    assert.equal(specItem.system.hasComrade, false);

    const orderEffect = new CONFIG.ActiveEffect.documentClass({ parent: orderItem });
    assert.equal(orderEffect.isSuppressed, true);
    orderItem.system.active = true;
    assert.equal(orderEffect.isSuppressed, false);

    const injuryEffect = new CONFIG.ActiveEffect.documentClass({ parent: injuryItem });
    assert.equal(injuryEffect.isSuppressed, false);
    injuryItem.system.healed = true;
    assert.equal(injuryEffect.isSuppressed, true);
  });
});
