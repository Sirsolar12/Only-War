/**
 * Compile `packs/_source/<name>/*.json` into LevelDB pack folders `packs/<name>/`.
 *
 * Run: `npm run packs:build` (Foundry must NOT have the packs open — return to Setup).
 * Reverse flow (edit in-game -> source): `extractPack` — see manifest-and-packaging.md §9.
 *
 * Note: `packs/<name>/*.ldb` etc. are committed so a fresh install works without a build
 * step; `_source` remains the source of truth — always rebuild after editing it.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack } from "@foundryvtt/foundryvtt-cli";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PACKS = ["skills", "talents", "traits", "reference"];

for ( const name of PACKS ) {
  const sourceDir = path.join(ROOT, "packs", "_source", name);
  const packDir = path.join(ROOT, "packs", name);
  await compilePack(sourceDir, packDir, { yaml: false, log: true });
}
console.log(`Compiled ${PACKS.length} packs: ${PACKS.join(", ")}`);
