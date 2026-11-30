/**
 * Built-in Table 7-2 (Psychic Phenomena) and Table 7-3 (Perils of the Warp) lookup.
 * When Stage 4 Compendium RollTables exist, `rolls.mjs` can draw from them directly;
 * these built-in bands guarantee immediate out-of-the-box functionality in any world.
 */

export const WARP_PHENOMENA_BANDS = [
  { min: -999, max: 3,  key: "darkForeboding", triggersPerils: false },
  { min: 4,    max: 5,  key: "warpEcho",       triggersPerils: false },
  { min: 6,    max: 8,  key: "unholyStench",   triggersPerils: false },
  { min: 9,    max: 11, key: "mindWarp",       triggersPerils: false },
  { min: 12,   max: 14, key: "hoarfrost",      triggersPerils: false },
  { min: 15,   max: 17, key: "auraOfTaint",    triggersPerils: false },
  { min: 18,   max: 20, key: "memoryWorm",     triggersPerils: false },
  { min: 21,   max: 23, key: "spoiledFood",    triggersPerils: false },
  { min: 24,   max: 26, key: "hauntingBreeze", triggersPerils: false },
  { min: 27,   max: 29, key: "veilOfDarkness", triggersPerils: false },
  { min: 30,   max: 32, key: "distortedRefl",  triggersPerils: false },
  { min: 33,   max: 35, key: "bleedingWalls",  triggersPerils: false },
  { min: 36,   max: 38, key: "breathLeech",    triggersPerils: false },
  { min: 39,   max: 41, key: "daemonicMask",   triggersPerils: false },
  { min: 42,   max: 45, key: "unearthlyCry",   triggersPerils: false },
  { min: 46,   max: 49, key: "spectralGale",   triggersPerils: false },
  { min: 50,   max: 53, key: "bloodTears",     triggersPerils: false },
  { min: 54,   max: 57, key: "earthTremor",    triggersPerils: false },
  { min: 58,   max: 61, key: "techScorn",      triggersPerils: false },
  { min: 62,   max: 65, key: "warpMadness",    triggersPerils: false },
  { min: 66,   max: 69, key: "graveChill",     triggersPerils: false },
  { min: 70,   max: 74, key: "gravityFlip",    triggersPerils: false },
  { min: 75,   max: 9999, key: "perilsOfTheWarp", triggersPerils: true }
];

export const PERILS_OF_THE_WARP_BANDS = [
  { min: -999, max: 5,  key: "gibbering" },
  { min: 6,    max: 9,  key: "warpBurn" },
  { min: 10,   max: 13, key: "psychicConcussion" },
  { min: 14,   max: 18, key: "psyBlast" },
  { min: 19,   max: 24, key: "soulSear" },
  { min: 25,   max: 30, key: "lockedIn" },
  { min: 31,   max: 38, key: "chronologicalIncontinence" },
  { min: 39,   max: 46, key: "psychicMirror" },
  { min: 47,   max: 55, key: "warpWhispers" },
  { min: 56,   max: 58, key: "viceVersa" },
  { min: 59,   max: 67, key: "darkSummoning" },
  { min: 68,   max: 72, key: "rendingTheVeil" },
  { min: 73,   max: 78, key: "bloodRain" },
  { min: 79,   max: 82, key: "cataclysmicBlast" },
  { min: 83,   max: 86, key: "massPossession" },
  { min: 87,   max: 90, key: "realityQuake" },
  { min: 91,   max: 99, key: "grandPossession" },
  { min: 100,  max: 9999, key: "annihilation" }
];

export function lookupWarpPhenomena(total) {
  const n = Math.trunc(Number(total ?? 1));
  return WARP_PHENOMENA_BANDS.find(b => n >= b.min && n <= b.max) ?? WARP_PHENOMENA_BANDS.at(-1);
}

export function lookupPerilsOfTheWarp(total) {
  const n = Math.trunc(Number(total ?? 1));
  return PERILS_OF_THE_WARP_BANDS.find(b => n >= b.min && n <= b.max) ?? PERILS_OF_THE_WARP_BANDS.at(-1);
}
