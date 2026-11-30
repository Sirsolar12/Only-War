import assert from "node:assert/strict";
import test from "node:test";
import { installFoundryMock } from "./foundry-mock.mjs";

installFoundryMock();

const { BARRAGE_PRESETS } = await import("../module/applications/gm/gm-command-console.mjs");
const { buildCustomAdversaryData } = await import("../module/applications/studio/adversary-workshop.mjs");
const { forgeCustomWeaponData } = await import("../module/applications/studio/armoury-relic-forge.mjs");
const { buildRollTableFromLines } = await import("../module/applications/studio/compendium-browser.mjs");
const { EFFECT_TARGET_CATALOG, buildVisualEffectPayload } = await import("../module/applications/studio/effect-builder.mjs");
const { parseD100Statblock } = await import("../module/applications/studio/statblock-importer.mjs");
const {
  SKIRMISH_BIOMES,
  computeOperationalTransit,
  computeTheatreControlSummary,
  generateSkirmishLayout
} = await import("../module/canvas/tactica-cartography.mjs");
const { computeAuraPixelRadii } = await import("../module/canvas/tactical-auras.mjs");
const { RULER_COLORS, evaluateTacticalMovementSegment } = await import("../module/canvas/token-ruler.mjs");

test("Stage 11: Colored TokenRuler Segments (Infantry, Prone, Vehicles) & Tactical Cohesion/Command Aura Radii", () => {
  const guardsman = {
    type: "character",
    system: {
      movement: { half: 4, full: 8, charge: 12, run: 24 },
      characteristics: { fel: { bonus: 4 } }
    },
    items: [{ name: "Вокс-передатчик", type: "gear", system: { equipped: true } }]
  };

  assert.equal(evaluateTacticalMovementSegment(3, guardsman).color, RULER_COLORS.half);
  assert.equal(evaluateTacticalMovementSegment(7, guardsman).color, RULER_COLORS.full);
  assert.equal(evaluateTacticalMovementSegment(11, guardsman).color, RULER_COLORS.charge);
  assert.equal(evaluateTacticalMovementSegment(20, guardsman).color, RULER_COLORS.run);
  assert.equal(evaluateTacticalMovementSegment(30, guardsman).color, RULER_COLORS.exceeded);

  const chimera = {
    type: "vehicle",
    system: { speed: { tactical: 15, cruising: 35 }, status: { immobilised: false } }
  };
  assert.equal(evaluateTacticalMovementSegment(12, chimera).bracket, "half");
  assert.equal(evaluateTacticalMovementSegment(30, chimera).bracket, "full");

  const aura = computeAuraPixelRadii(guardsman, { gridSize: 100, gridDistance: 2 });
  assert.equal(aura.cohesionPx, 500); // 10m * 50px/m
  assert.equal(aura.commandPx, 4000); // 80m * 50px/m
});

test("Stage 11: GM Studio — d100 Statblock Importer, Adversary/Horde/Nemesis Builder, Relic Forge, Visual Effects & RollTable Gen", () => {
  const rawNpc = `Штурмовик Кровавого Договора
38 42 35 38 35 30 35 35 28
Раны: 14
Броня: 6
Оружие: Лазкарбин Лок (75 м; 1к10+3 Э; ББ 2)`;

  const parsed = parseD100Statblock(rawNpc);
  assert.equal(parsed.actorType, "npc");
  assert.equal(parsed.data.system.characteristics.bs.base, 42);
  assert.equal(parsed.data.system.wounds.max, 14);
  assert.equal(parsed.data.items.length, 1);
  assert.equal(parsed.data.items[0].system.penetration, 2);

  const rawVeh = `Танк «Леман Русс» Отступников
Структурная прочность: 55
Броня Лоб/Борт/Gm: 40 / 32 / 20`;
  const parsedVeh = parseD100Statblock(rawVeh);
  assert.equal(parsedVeh.actorType, "vehicle");
  assert.equal(parsedVeh.data.system.armour.front, 40);

  const hordeAdv = buildCustomAdversaryData({
    name: "Орда культистов",
    templateKey: "daemonic",
    threatLevel: 4,
    asHorde: true,
    hordeMagnitude: 40
  });
  assert.equal(hordeAdv.system.horde.enabled, true);
  assert.equal(hordeAdv.system.horde.magnitude.max, 40);
  assert.equal(hordeAdv.system.fearRating, 2);

  const relic = forgeCustomWeaponData({
    baseName: "Цепной меч Комиссара",
    traditionKey: "regimentalRelic",
    weaponClass: "melee",
    damageFormula: "1d10+3",
    penetration: 2
  });
  assert.equal(relic.system.penetration, 4);
  assert.ok(relic.system.qualities.sanctified);

  assert.ok(Object.keys(EFFECT_TARGET_CATALOG).length >= 18);
  const ef = buildVisualEffectPayload({ effectName: "Боевой пыл", targetKey: "system.characteristics.ws.modifier", value: 10 });
  assert.equal(ef.system.changes[0].value, 10);

  const rt = buildRollTableFromLines("Трофеи", "Батарея лазгана\nФляга амасека\nЖетон павшего");
  assert.equal(rt.formula, "1d3");
  assert.equal(rt.results.length, 3);
  assert.equal(Object.keys(BARRAGE_PRESETS).length, 4);
});

test("Stage 11: 3-Scale Tactica Imperialis Cartography — Theatre Control, Operational Transit & 7-Biome Skirmish Generator", () => {
  const theatre = computeTheatreControlSummary([
    { controller: "imperium", strategicValue: 3 },
    { controller: "imperium", strategicValue: 2 },
    { controller: "chaos", strategicValue: 1 }
  ]);
  assert.equal(theatre.imperialControlPct, 83);
  assert.equal(theatre.logisticsModifier, 15);

  const transit = computeOperationalTransit({ distanceKm: 28, mode: "chimeraColumn", terrainFactor: 1.0 });
  assert.equal(transit.hours, 0.8);

  assert.equal(Object.keys(SKIRMISH_BIOMES).length, 7);
  for (const key of Object.keys(SKIRMISH_BIOMES)) {
    const layout = generateSkirmishLayout({ biomeKey: key, sceneWidth: 2400, sceneHeight: 1600 });
    assert.ok(layout.regions.length >= 6);
  }
});
