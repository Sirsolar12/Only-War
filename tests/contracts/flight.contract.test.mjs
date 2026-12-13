/**
 * Контракты экспортов flight.mjs (B-064, D-148/D-150, C-075/C-082): высоты и смена
 * (OW-COMBAT-FLIGHT, D-137). Исключения — раздельно по виду мутации, каждое с основанием (D-150).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  flightRules, altitudeChange, flightLost, flightUpkeep, altitudeAttack, fallDamage,
} from "../../system/module/data/flight.mjs";

test("контракт: flightRules", () => {
  // форма выхода фиксируется обычным тестом карточки; фаззеру нечего мутировать (аргументов нет)
  fuzzContract(flightRules, { name: "flightRules", calls: [[]] });
});

test("контракт: altitudeChange", () => {
  fuzzContract(altitudeChange, {
    name: "altitudeChange",
    calls: [
      [{ from: "ground", to: "nap", actionId: "move", actionType: "half", flight: "flyer" }],
      [{ from: "ground", to: "low", actionId: "move", actionType: "full", flight: "flyer" }], // ALTITUDE_STEP
      [{ from: "ground", to: "low", actionId: "run", flight: "flyer" }],
      [{ from: "nap", to: "ground", actionId: "charge", flight: "hoverer" }],
      [{ from: "high", to: "ground", actionId: "move", actionType: "half", flight: "flyer" }], // ALTITUDE_STEP
      [{ from: "ground", to: "high", actionId: "run", flight: "hoverer" }], // ALTITUDE_LIMIT
      [{ from: "ground", to: "high", actionId: "run" }], // без полёта — только земля: ALTITUDE_LIMIT
      [{ from: "ground", to: "ground", actionId: "run", flight: "flyer" }], // levels 0 — до проверки действия
      [{ from: "ground", to: "nap", actionId: "run", flight: null }], // ALTITUDE_LIMIT
      [{ from: "nap", to: "ground", actionId: "move", actionType: "half", flight: "hoverer" }],
    ],
    optional: {
      "0.actionType": "JSDoc: actionType?: string ('half'|'full') — тип действия (для move)",
      "0.flight": "JSDoc: flight?: 'flyer'|'hoverer'|null — способность к полёту (отсутствие = нет полёта)",
    },
    nullable: {
      "0.flight": "JSDoc: flight — { null, hoverer, flyer } (null объявлен: нет полёта)",
    },
  });
});

test("контракт: flightLost / flightUpkeep", () => {
  fuzzContract(flightLost, {
    name: "flightLost",
    calls: [
      [{ altitude: "ground" }],
      [{ altitude: "nap" }],
      [{ altitude: "low" }],
      [{ altitude: "high" }],
      [{ altitude: "high", highFallMeters: 40 }],
    ],
    optional: {
      "0.highFallMeters": "JSDoc: highFallMeters?: number — высота падения с high (необязательное)",
    },
  });
  fuzzContract(flightUpkeep, {
    name: "flightUpkeep",
    calls: [
      [{ altitude: "ground", turnActions: [] }],
      [{ altitude: "low", turnActions: ["move"] }],
      [{ altitude: "nap", turnActions: ["aim"] }], // нет передвижения → падение
      [{ altitude: "high", turnActions: [], highFallMeters: 30 }],
    ],
    optional: {
      "0.highFallMeters": "JSDoc: highFallMeters?: number — высота падения с high (необязательное)",
    },
  });
});

test("контракт: altitudeAttack", () => {
  fuzzContract(altitudeAttack, {
    name: "altitudeAttack",
    calls: [
      [{ attackerAltitude: "ground", targetAltitude: "ground", kind: "melee" }],
      [{ attackerAltitude: "ground", targetAltitude: "nap", kind: "melee" }], // поверхность — одна группа
      [{ attackerAltitude: "ground", targetAltitude: "low", kind: "melee" }], // OUT_OF_REACH
      [{ attackerAltitude: "high", targetAltitude: "high", kind: "ranged" }],
      [{ attackerAltitude: "ground", targetAltitude: "low", kind: "ranged" }], // −10
      [{ attackerAltitude: "low", targetAltitude: "ground", kind: "ranged" }],
      [{ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged" }], // OUT_OF_REACH
      [{ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: true }],
      [{ attackerAltitude: "ground", targetAltitude: "high", kind: "ranged", antiAir: true, gmAllowsHigh: false }], // OUT_OF_REACH
    ],
    optional: {
      "0.antiAir": "JSDoc: antiAir?: boolean (признак зенитного оружия)",
      "0.gmAllowsHigh": "JSDoc: gmAllowsHigh?: boolean (разрешение Мастера стрелять по high)",
    },
  });
});

test("контракт: fallDamage", () => {
  fuzzContract(fallDamage, {
    name: "fallDamage",
    calls: [
      [{ meters: 10, roll: 5 }],
      [{ meters: 10, roll: 5, gmModifier: -5 }],
      [{ meters: 30, roll: 3, meterReductions: [{ source: "catfall", value: 5 }] }],
    ],
    optional: {
      "0.gmModifier": "JSDoc: gmModifier?: number (модификатор Мастера к урону)",
      "0.meterReductions": "JSDoc: meterReductions?: Array<{source,value}> (уменьшение метров падения)",
    },
  });
});
