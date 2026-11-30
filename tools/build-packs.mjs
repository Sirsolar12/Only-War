#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack, extractPack } from "@foundryvtt/foundryvtt-cli";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "system.json"), "utf8"));
const isExtract = process.argv.includes("--extract");

async function main() {
  const packs = manifest.packs ?? [];
  if (!packs.length) {
    console.log("No packs declared in system.json.");
    return;
  }

  for (const pack of packs) {
    const srcDir = path.join(ROOT_DIR, "packs", "_source", pack.name);
    const destDir = path.join(ROOT_DIR, pack.path);

    if (isExtract) {
      if (!fs.existsSync(destDir)) continue;
      fs.mkdirSync(srcDir, { recursive: true });
      await extractPack(destDir, srcDir, { clean: true, log: false });
      console.log(`Extracted ${pack.name} -> packs/_source/${pack.name}`);
      continue;
    }

    fs.mkdirSync(srcDir, { recursive: true });
    fs.rmSync(destDir, { recursive: true, force: true });
    fs.mkdirSync(destDir, { recursive: true });

    const jsonFiles = fs.readdirSync(srcDir).filter(f => f.endsWith(".json"));
    if (jsonFiles.length > 0) {
      await compilePack(srcDir, destDir, { yaml: false, recursive: true, log: false });
    }
    fs.writeFileSync(path.join(destDir, ".gitkeep"), "", "utf8");
    console.log(`Compiled pack "${pack.name}" (${jsonFiles.length} documents) -> ${pack.path}`);
  }
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
