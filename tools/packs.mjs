#!/usr/bin/env node
/**
 * Сборка и разборка компендиумов (AGENTS.md §0 п. 6, CONTENT_IMPORT.md).
 *
 *   node tools/packs.mjs pack   [имя]   — system/packs/_source/<имя>/**.yml → system/packs/<имя> (LevelDB)
 *   node tools/packs.mjs unpack [имя]   — system/packs/<имя> → system/packs/_source/<имя> (YAML)
 *
 * Список паков берётся из system.json → packs. LevelDB-паки в git не коммитятся (.gitignore).
 * Unpack выполняется при закрытом Foundry (LevelDB блокируется сервером).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compilePack, extractPack } from "@foundryvtt/foundryvtt-cli";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SYS = path.join(ROOT, "system");
const [mode, only] = process.argv.slice(2);
if (!["pack", "unpack"].includes(mode)) {
  console.error("Использование: node tools/packs.mjs pack|unpack [имя]");
  process.exit(2);
}

const manifest = JSON.parse(fs.readFileSync(path.join(SYS, "system.json"), "utf8"));
const packs = (manifest.packs ?? []).filter(p => !only || p.name === only);
if (!packs.length) {
  console.error(only ? `Пак «${only}» не найден в system.json` : "В system.json пока нет компендиумов — нечего делать.");
  process.exit(only ? 1 : 0);
}

for (const p of packs) {
  const src = path.join(SYS, "packs", "_source", p.name);
  const dest = path.join(SYS, p.path);
  if (mode === "pack") {
    if (!fs.existsSync(src)) { console.error(`✗ нет исходников: ${path.relative(ROOT, src)}`); process.exitCode = 1; continue; }
    await compilePack(src, dest, { yaml: true, recursive: true, log: true });
  } else {
    await extractPack(dest, src, { yaml: true, folders: true, omitVolatile: true, clean: true, log: true });
  }
  console.error(`${mode}: ${p.name} ✓`);
}
