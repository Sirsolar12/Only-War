import { test } from "node:test";
import assert from "node:assert/strict";
import { WARP_PHENOMENA_BANDS, PERILS_OF_THE_WARP_BANDS, lookupWarpPhenomena, lookupPerilsOfTheWarp } from "../module/dice/warp-tables.mjs";
import { RULEBOOK_TABLES } from "../module/data/tables/rulebook-tables.mjs";

test("Table 7-2 «Варп-феномены» bands and text come from the rulebook", () => {
  assert.equal(WARP_PHENOMENA_BANDS.length, 26);
  assert.equal(lookupWarpPhenomena(1).title, "Тёмное предвестие");
  assert.equal(lookupWarpPhenomena(-20).key, "darkForeboding");
  assert.equal(lookupWarpPhenomena(42).title, "Незримая буря");
  assert.equal(lookupWarpPhenomena(44).key, "spectralGale");
  assert.equal(lookupWarpPhenomena(45).title, "Кровавые слезы");
  assert.equal(lookupWarpPhenomena(74).title, "Безумие Варпа");
  assert.equal(lookupWarpPhenomena(74).triggersPerils, false);
  assert.equal(lookupWarpPhenomena(75).triggersPerils, true);
  assert.equal(lookupWarpPhenomena(140).key, "perilsOfTheWarp");
  for (const [i, row] of RULEBOOK_TABLES["warp-phenomena"].rows.entries()) {
    assert.equal(WARP_PHENOMENA_BANDS[i].text, row.text);
  }
});

test("Table 7-3 «Варп-прорывы» bands", () => {
  assert.equal(PERILS_OF_THE_WARP_BANDS.length, 18);
  assert.equal(lookupPerilsOfTheWarp(5).title, "Бормотание");
  assert.equal(lookupPerilsOfTheWarp(6).key, "warpBurn");
  assert.equal(lookupPerilsOfTheWarp(99).key, "grandPossession");
  assert.equal(lookupPerilsOfTheWarp(100).title, "Уничтожение");
  assert.equal(lookupPerilsOfTheWarp(130).key, "annihilation");
});
