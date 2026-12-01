import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { installFoundryMock } from "./foundry-mock.mjs";

installFoundryMock();

const ROOT = path.resolve(import.meta.dirname, "..");

function flattenKeys(obj, prefix = "", out = []) {
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      flattenKeys(v, next, out);
    } else {
      out.push(next);
    }
  }
  return out;
}

function collectI18nRefs(value, out = new Set()) {
  if (typeof value === "string" && value.startsWith("ONLY_WAR.")) {
    out.add(value);
  } else if (value && typeof value === "object") {
    for (const child of Object.values(value)) {
      collectI18nRefs(child, out);
    }
  }
  return out;
}

function collectSchemaPaths(schemaFields, predicate, prefix = "", out = []) {
  const { SchemaField } = foundry.data.fields;
  for (const [key, field] of Object.entries(schemaFields)) {
    const full = prefix ? `${prefix}.${key}` : key;
    if (field instanceof SchemaField) {
      collectSchemaPaths(field.fields, predicate, full, out);
    } else if (predicate(field)) {
      out.push(full);
    }
  }
  return out;
}

describe("Manifest (system.json) & Localization Parity (ru.json <-> en.json)", () => {
  it("keeps 100% key parity between lang/ru.json and lang/en.json and resolves all ONLY_WAR keys", async () => {
    const ru = JSON.parse(fs.readFileSync(path.join(ROOT, "lang/ru.json"), "utf8"));
    const en = JSON.parse(fs.readFileSync(path.join(ROOT, "lang/en.json"), "utf8"));

    const ruKeys = new Set(flattenKeys(ru));
    const enKeys = new Set(flattenKeys(en));

    const missingInEn = [...ruKeys].filter(k => !enKeys.has(k));
    const missingInRu = [...enKeys].filter(k => !ruKeys.has(k));
    assert.deepEqual(missingInEn, [], `Keys in ru.json missing in en.json: ${missingInEn.join(", ")}`);
    assert.deepEqual(missingInRu, [], `Keys in en.json missing in ru.json: ${missingInRu.join(", ")}`);

    const { ONLY_WAR } = await import("../module/config.mjs");
    const refs = collectI18nRefs(ONLY_WAR);
    for (const key of refs) {
      assert.equal(ruKeys.has(key), true, `Missing config localization key in ru.json: ${key}`);
      assert.equal(enKeys.has(key), true, `Missing config localization key in en.json: ${key}`);
    }
  });

  it("matches system.json documentTypes, htmlFields, and gmOnlyFields against TypeDataModel schemas", async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, "system.json"), "utf8"));
    const { ACTOR_DATA_MODELS, ITEM_DATA_MODELS } = await import("../module/data/_module.mjs");
    const { HTMLField } = foundry.data.fields;

    assert.deepEqual(
      Object.keys(manifest.documentTypes.Actor).sort(),
      Object.keys(ACTOR_DATA_MODELS).sort()
    );
    assert.deepEqual(
      Object.keys(manifest.documentTypes.Item).sort(),
      Object.keys(ITEM_DATA_MODELS).sort()
    );

    for (const [docName, models] of [
      ["Actor", ACTOR_DATA_MODELS],
      ["Item", ITEM_DATA_MODELS]
    ]) {
      for (const [subtype, ModelCls] of Object.entries(models)) {
        const schema = ModelCls.defineSchema();
        const expectedHtml = collectSchemaPaths(schema, f => f instanceof HTMLField).sort();
        const expectedGm = collectSchemaPaths(schema, f => f.gmOnly === true).sort();
        const declared = manifest.documentTypes[docName][subtype];

        assert.deepEqual(
          [...(declared.htmlFields ?? [])].sort(),
          expectedHtml,
          `htmlFields mismatch on ${docName}.${subtype}`
        );
        assert.deepEqual(
          [...(declared.gmOnlyFields ?? [])].sort(),
          expectedGm,
          `gmOnlyFields mismatch on ${docName}.${subtype}`
        );
      }
    }
  });
});
