#!/usr/bin/env node
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writePackSource } from "./pack-helpers.mjs";
import { buildOrderDocs, buildRegimentOptionDocs, buildSpecialtyDocs } from "./data/regiment-and-specialties.mjs";
import { buildSkillDocs, buildTalentDocs, buildTraitDocs } from "./data/skills-talents-traits.mjs";
import { buildInjuryMutationDocs, buildPsychicPowerDocs } from "./data/psychic-and-injuries.mjs";
import { buildArmouryDocs } from "./data/armoury.mjs";
import { buildBestiaryAndVehicleDocs } from "./data/bestiary-and-vehicles.mjs";
import { buildJournalDocs, buildRollTableDocs } from "./data/tables-and-journals.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function main() {
  const packs = [
    ["regiment-options", buildRegimentOptionDocs()],
    ["specialties", buildSpecialtyDocs()],
    ["orders", buildOrderDocs()],
    ["skills", buildSkillDocs()],
    ["talents", buildTalentDocs()],
    ["traits", buildTraitDocs()],
    ["psychic-powers", buildPsychicPowerDocs()],
    ["injuries-mutations", buildInjuryMutationDocs()],
    ["armoury", buildArmouryDocs()],
    ["bestiary-vehicles", buildBestiaryAndVehicleDocs()],
    ["tables", buildRollTableDocs()],
    ["rules-reference", buildJournalDocs()]
  ];

  let total = 0;
  for (const [packName, docs] of packs) {
    const count = writePackSource(ROOT_DIR, packName, docs);
    total += count;
    console.log(`Generated ${String(count).padStart(3)} source JSON docs -> packs/_source/${packName}/`);
  }
  console.log(`Done! Total Core Rulebook compendium documents generated: ${total}`);
}

main();
