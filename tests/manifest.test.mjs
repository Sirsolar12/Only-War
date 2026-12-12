import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SYS = path.join(ROOT, "system");
const manifest = JSON.parse(fs.readFileSync(path.join(SYS, "system.json"), "utf8"));

test("system.json: id, версия, совместимость v14", () => {
  assert.equal(manifest.id, "only-war");
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/);
  assert.equal(manifest.compatibility.minimum, "14");
  assert.equal(manifest.compatibility.maximum, undefined, "maximum не ставим");
  assert.equal(manifest.socket, true);
});

test("system.json: все пути существуют и без ведущего /", () => {
  const paths = [...manifest.esmodules, ...manifest.styles.map(s => s.src), ...manifest.languages.map(l => l.path)];
  for (const p of paths) {
    assert.ok(!p.startsWith("/"), `путь без ведущего /: ${p}`);
    assert.ok(fs.existsSync(path.join(SYS, p)), `файл существует: ${p}`);
  }
  for (const s of manifest.styles) assert.equal(s.layer, "system");
});

test("template.json отсутствует (v14)", () => {
  assert.ok(!fs.existsSync(path.join(SYS, "template.json")));
});

test("documentTypes совпадают с ACTOR_MODELS / ITEM_MODELS", () => {
  const src = fs.readFileSync(path.join(SYS, "module/data/_module.mjs"), "utf8");
  const keysOf = name => {
    const block = src.match(new RegExp(`export const ${name} = \\{([\\s\\S]*?)\\};`))[1];
    return [...block.matchAll(/^\s*(\w+)\s*:/gm)].map(m => m[1]).sort();
  };
  assert.deepEqual(keysOf("ACTOR_MODELS"), Object.keys(manifest.documentTypes.Actor).sort());
  assert.deepEqual(keysOf("ITEM_MODELS"), Object.keys(manifest.documentTypes.Item).sort());
});

test("documentTypes.Item — шесть типов фазы 1 с htmlFields description (OW-DATA-ITEM п. 8, D-147)", () => {
  assert.deepEqual(Object.keys(manifest.documentTypes.Item).sort(),
    ["ammo", "armour", "gear", "talent", "trait", "weapon"]);
  for (const [type, cfg] of Object.entries(manifest.documentTypes.Item)) {
    assert.deepEqual(cfg.htmlFields, ["description"], `${type}.htmlFields`);
  }
});

test("htmlFields объявлены как HTMLField в моделях", () => {
  const dataSrc = fs.readdirSync(path.join(SYS, "module/data"), { recursive: true })
    .filter(f => f.endsWith(".mjs"))
    .map(f => fs.readFileSync(path.join(SYS, "module/data", f), "utf8")).join("\n");
  for (const types of Object.values(manifest.documentTypes)) for (const [type, cfg] of Object.entries(types)) {
    for (const field of cfg.htmlFields ?? []) {
      assert.match(dataSrc, new RegExp(`\\b${field}:\\s*new HTMLField`), `${type}.${field} — HTMLField`);
    }
  }
});
