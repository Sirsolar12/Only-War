import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { installFoundryMock } from "./foundry-mock.mjs";

installFoundryMock();

const { buildHotbarMacroScript } = await import("../module/helpers/hotbar-macros.mjs");
const { SPINWARD_WORLDS, applySpinwardWorldPreset } = await import("../module/helpers/spinward-atlas.mjs");

test("Stage 12 (v1.0.0): Bespoke Grimdark SVG Icons across all 1,441 compendium docs & ActiveEffect V2 presets", () => {
  const sys = JSON.parse(fs.readFileSync("system.json", "utf8"));
  const pkg = JSON.parse(fs.readFileSync("package.json", "utf8"));
  assert.match(sys.version, /^1\.0\.\d+$/);
  assert.equal(sys.version, pkg.version);

  // All 24 bespoke SVG files exist on disk
  const svgFiles = fs.readdirSync("assets/icons").filter(f => f.endsWith(".svg"));
  assert.equal(svgFiles.length, 24);

  // Every single one of the 1,441 compendium documents points to an existing bespoke SVG icon, and Orders carry ActiveEffect V2 presets!
  let docCount = 0;
  let orderEffectsCount = 0;
  for (const pack of sys.packs) {
    const dir = path.join("packs", "_source", pack.name);
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith(".json"))) {
      const doc = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));
      docCount += 1;
      assert.ok(
        doc.img.startsWith("systems/only-war/assets/icons/"),
        `Unexpected non-bespoke icon ${doc.img} in ${pack.name}/${file}`
      );
      const relSvg = doc.img.replace("systems/only-war/", "");
      assert.ok(fs.existsSync(relSvg), `Missing SVG file on disk: ${relSvg}`);

      if (doc.type === "order") {
        assert.ok(Array.isArray(doc.effects) && doc.effects.length > 0, `Order ${doc.name} missing preset ActiveEffect V2`);
        assert.ok(Array.isArray(doc.effects[0].system?.changes), `Order ${doc.name} effect missing system.changes`);
        orderEffectsCount += 1;
      }
    }
  }
  assert.equal(docCount, 1441);
  assert.equal(orderEffectsCount, 166);
});

test("Stage 12 (v1.0.0): Hotbar Macro generator, Spinward Front Campaign Atlas & Release Artifacts", async () => {
  const macroCmd = buildHotbarMacroScript({ itemName: "М36 Лазган", itemType: "weapon" });
  assert.equal(macroCmd, 'game.onlyWar.executeHotbarMacro({ itemName: "М36 Лазган", itemType: "weapon" });');

  assert.equal(Object.keys(SPINWARD_WORLDS).length, 7);
  const flags = {};
  let regPatch = null;
  const enkidu = await applySpinwardWorldPreset("enkidu", {
    scene: { setFlag: async (_s, k, v) => { flags[k] = v; } },
    regiment: { update: async u => { regPatch = u; } }
  });
  assert.equal(enkidu.gravity, "high");
  assert.equal(flags.gravity, "high");
  assert.equal(flags.hazard, "toxic");
  assert.equal(regPatch["system.logistics.frontConditionMod"], -20);

  assert.ok(fs.existsSync("CHANGELOG.md"));
  assert.ok(fs.existsSync("LICENSE.txt"));
});
