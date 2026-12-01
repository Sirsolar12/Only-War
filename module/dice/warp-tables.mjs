/**
 * Table 7-2 «Варп-феномены» and Table 7-3 «Варп-прорывы» (Core Rulebook p. 219-220).
 *
 * Bands and text come from the verbatim extraction in `module/data/tables/rulebook-tables.mjs`;
 * the stable English `key` of each row exists only so code and tests can refer to a result.
 */
import { RULEBOOK_TABLES } from "../data/tables/rulebook-tables.mjs";

const PHENOMENA_KEYS = [
  "darkForeboding", "warpEcho", "unholyStench", "mindWarp", "hoarfrost", "auraOfTaint",
  "memoryWorm", "spoilage", "hauntingBreeze", "veilOfDarkness", "distortedReflections", "breathLeech",
  "daemonicMask", "unnaturalDecay", "spectralGale", "bloodTears", "earthTremor", "psyDischarge",
  "warpGhosts", "fallingUpwards", "banshee", "theFuries", "shadowOfTheWarp", "techScorn",
  "warpMadness", "perilsOfTheWarp"
];

const PERILS_KEYS = [
  "gibbering", "warpBurn", "psychicConcussion", "psyBlast", "soulSear", "lockedIn",
  "chronologicalIncontinence", "psychicMirror", "warpWhispers", "viceVersa", "darkSummoning", "rendingTheVeil",
  "bloodRain", "cataclysmicBlast", "massPossession", "realityQuake", "grandPossession", "annihilation"
];

function buildBands(tableId, keys) {
  const table = RULEBOOK_TABLES[tableId];
  if (!table || table.rows.length !== keys.length) {
    throw new Error(`warp-tables: ${tableId} has ${table?.rows.length} rows, expected ${keys.length}`);
  }
  return Object.freeze(table.rows.map((row, idx) => Object.freeze({
    key: keys[idx],
    min: idx === 0 ? -Infinity : row.min,
    max: idx === table.rows.length - 1 ? Infinity : row.max,
    range: row.key,
    title: row.label ?? "",
    text: row.text,
    tableNumber: table.number,
    triggersPerils: tableId === "warp-phenomena" && idx === table.rows.length - 1
  })));
}

/** Table 7-2: 26 results; 75+ sends the psyker to Table 7-3. */
export const WARP_PHENOMENA_BANDS = buildBands("warp-phenomena", PHENOMENA_KEYS);

/** Table 7-3: 18 results; 00 (100) is «Уничтожение». */
export const PERILS_OF_THE_WARP_BANDS = buildBands("perils-of-the-warp", PERILS_KEYS);

function lookup(bands, total) {
  const n = Math.trunc(Number(total ?? 1));
  if (!Number.isFinite(n)) return bands[0];
  return bands.find(b => n >= b.min && n <= b.max) ?? bands.at(-1);
}

/** Results below 1 read as the first row, results above the table as the last row. */
export function lookupWarpPhenomena(total) {
  return lookup(WARP_PHENOMENA_BANDS, total);
}

export function lookupPerilsOfTheWarp(total) {
  return lookup(PERILS_OF_THE_WARP_BANDS, total);
}
