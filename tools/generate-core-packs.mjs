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
import { buildStage5RegimentOptionDocs } from "./data/stage5-regiment-options.mjs";
import { buildStage5OrderDocs, buildStage5SpecialtyDocs } from "./data/stage5-specialties-orders.mjs";
import { buildStage5SkillDocs, buildStage5TalentDocs, buildStage5TraitDocs } from "./data/stage5-talents-traits.mjs";
import {
  buildStage5ArmouryDocs,
  buildStage5BestiaryAndVehicleDocs,
  buildStage5JournalDocs,
  buildStage5TableDocs
} from "./data/stage5-armoury-vehicles-tables.mjs";
import {
  buildStage6OrderDocs,
  buildStage6RegimentOptionDocs,
  buildStage6SpecialtyDocs
} from "./data/stage6-regiment-specialties-orders.mjs";
import {
  buildStage6InjuryMutationDocs,
  buildStage6PsychicPowerDocs,
  buildStage6SkillDocs,
  buildStage6TalentDocs,
  buildStage6TraitDocs
} from "./data/stage6-skills-talents-psykana.mjs";
import { buildStage6ArmouryDocs } from "./data/stage6-armoury.mjs";
import {
  buildStage6BestiaryAndVehicleDocs,
  buildStage6JournalDocs,
  buildStage6TableDocs
} from "./data/stage6-vehicles-npcs-tables.mjs";

const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function main() {
  const packs = [
    ["regiment-options", [...buildRegimentOptionDocs(), ...buildStage5RegimentOptionDocs(), ...buildStage6RegimentOptionDocs()]],
    ["specialties", [...buildSpecialtyDocs(), ...buildStage5SpecialtyDocs(), ...buildStage6SpecialtyDocs()]],
    ["orders", [...buildOrderDocs(), ...buildStage5OrderDocs(), ...buildStage6OrderDocs()]],
    ["skills", [...buildSkillDocs(), ...buildStage5SkillDocs(), ...buildStage6SkillDocs()]],
    ["talents", [...buildTalentDocs(), ...buildStage5TalentDocs(), ...buildStage6TalentDocs()]],
    ["traits", [...buildTraitDocs(), ...buildStage5TraitDocs(), ...buildStage6TraitDocs()]],
    ["psychic-powers", [...buildPsychicPowerDocs(), ...buildStage6PsychicPowerDocs()]],
    ["injuries-mutations", [...buildInjuryMutationDocs(), ...buildStage6InjuryMutationDocs()]],
    ["armoury", [...buildArmouryDocs(), ...buildStage5ArmouryDocs(), ...buildStage6ArmouryDocs()]],
    ["bestiary-vehicles", [...buildBestiaryAndVehicleDocs(), ...buildStage5BestiaryAndVehicleDocs(), ...buildStage6BestiaryAndVehicleDocs()]],
    ["tables", [...buildRollTableDocs(), ...buildStage5TableDocs(), ...buildStage6TableDocs()]],
    ["rules-reference", [...buildJournalDocs(), ...buildStage5JournalDocs(), ...buildStage6JournalDocs()]]
  ];

  let total = 0;
  for (const [packName, docs] of packs) {
    const seenIds = new Set();
    const seenNames = new Set();
    for (const d of docs) {
      if (seenIds.has(d._id)) {
        throw new Error(`Duplicate _id '${d._id}' (${d.name}) in pack '${packName}'`);
      }
      seenIds.add(d._id);
      if (seenNames.has(d.name)) {
        throw new Error(`Duplicate name '${d.name}' in pack '${packName}'`);
      }
      seenNames.add(d.name);
    }
    const count = writePackSource(ROOT_DIR, packName, docs);
    total += count;
    console.log(`Generated ${String(count).padStart(3)} source JSON docs -> packs/_source/${packName}/`);
  }
  console.log(`Done! Total compendium documents generated (Core + Stage 5 + Stage 6): ${total}`);
}

main();
