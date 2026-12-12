/**
 * Контракты экспортов fire.mjs (B-064, D-148, C-077): возгорание, урон пребывания, горение,
 * тушение (OW-COMBAT-FIRE). Списки optional/nullable/union — по JSDoc/карточке.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  ignite, exposureCheck, exposureDamage, burningTurn, extinguish, extinguishOther,
} from "../../system/module/data/fire.mjs";

const BURNING = {
  sources: ["fire"], flame: false,
  mods: { extraDamage: [], wpMod: 0, extinguishBase: -20 },
};
const WOUNDS = { max: 10, damage: 0, crit: 0 };

test("контракт: ignite", () => {
  fuzzContract(ignite, {
    name: "ignite",
    calls: [
      [{ source: { kind: "fire" } }], // новое горение
      [{ burning: BURNING, source: { kind: "flamer", flame: true, wpMod: -20 } }], // второй вид — сумма
      [{ burning: BURNING, source: { kind: "fire" } }], // повторный вид — без изменений (D-107 «а»)
      [{ source: { kind: "fire" }, test: { success: true } }], // тест пройден — не загорелся
      [{ source: { kind: "fire" }, test: { success: false } }], // тест провален — горит
      [{ immune: ["fire"] }], // иммунитет (п. 0) — ранний возврат до source
      [{ burning: null, source: { kind: "fire" }, since: 3 }], // since — метка раунда
    ],
    optional: ["0.burning", "0.test", "0.immune", "0.since",
      "0.source.flame", "0.source.wpMod", "0.source.extinguishBase", "0.source.extraDamage"],
    nullable: ["0.burning", "0.source.extraDamage"], // burning: null — не горит; extraDamage? — []
    union: ["0.test", "0.source.flame", "0.burning.flame", "0.burning.sources", "0.burning.sources.0",
      "0.burning.mods.extraDamage.0"], // test/состояние — свободная форма (читается только success и truthy-флаги)
  });
});

test("контракт: exposureCheck", () => {
  fuzzContract(exposureCheck, {
    name: "exposureCheck",
    calls: [
      [{ inFireLastRound: true, inFireThisRound: true, agility: 35, roll: 30 }], // успех — не загорелся
      [{ inFireLastRound: true, inFireThisRound: true, agility: 35, roll: 60, since: 2 }], // провал — загорелся
      [{ inFireLastRound: true, inFireThisRound: false }], // один раунд — проверки нет
      [{ inFireLastRound: true, inFireThisRound: true, agility: 35, roll: 60, burning: BURNING }], // уже горит — состояние не меняется
      [{ immune: ["fire"] }], // иммунитет — ранний возврат до флагов
    ],
    optional: ["0.roll", "0.burning", "0.immune", "0.since", "0.inFireLastRound", "0.inFireThisRound"], // optBool — необязательные (default false)
    nullable: ["0.burning"], // burning?: состояние|null (JSDoc)
  });
});

test("контракт: exposureDamage (урон пребывания)", () => {
  fuzzContract(exposureDamage, {
    name: "exposureDamage",
    calls: [
      [{ d10: 5, wounds: WOUNDS, tb: 2 }], // урон 3
      [{ d10: 1, wounds: WOUNDS, tb: 3 }], // без урона
      [{ d10: 5, wounds: WOUNDS, tb: 2, wearer: { machine: 4 } }], // «Машина» — burnAP
    ],
    optional: ["0.wearer", "0.wearer.machine"],
    union: ["0.wearer.machine"], // wearer — свободная запись (burnAP читает только machine)
  });
});

test("контракт: exposureDamage (горящий в огне / иммунитет — ранние возвраты)", () => {
  fuzzContract(exposureDamage, {
    name: "exposureDamage",
    calls: [
      [{ burning: BURNING }], // горящий в огне — урона нет (D-120 «д», кейс 21g)
      [{ immune: ["fire"] }], // иммунитет (кейс 21e)
    ],
    optional: ["0.burning.mods.extraDamage", "0.burning.sources.0"],
    nullable: ["0.burning.mods.extraDamage.0"],
    union: ["0.burning", "0.burning.flame", "0.burning.sources", "0.burning.sources.0", "0.burning.mods"],
  });
});

test("контракт: burningTurn", () => {
  fuzzContract(burningTurn, {
    name: "burningTurn",
    calls: [
      [{ burning: BURNING, d10: 5, wounds: WOUNDS, tb: 2 }], // только 1к10
      [{ burning: { ...BURNING, mods: { extraDamage: ["1к5"], wpMod: 0, extinguishBase: -20 } },
        d10: 5, wounds: WOUNDS, tb: 2, extraFaces: [7] }], // extraDamage с гранями
      [{ burning: { ...BURNING, flame: true, mods: { extraDamage: [], wpMod: 0, extinguishBase: -20 } },
        d10: 5, wounds: WOUNDS, tb: 2, flameBonusD10: 8 }], // к5 приказа «Огненное» (D-107 «б»)
      [{ burning: BURNING, d10: 5, wounds: WOUNDS, tb: 2, fatigue: 2 }], // +1 усталости
      [{ burning: BURNING, d10: 5, wounds: WOUNDS, tb: 2, canAct: true, wp: 35, wpRoll: 10 }], // тест СВ — успех
      [{ burning: BURNING, d10: 5, wounds: WOUNDS, tb: 2, canAct: true, wp: 35, wpRoll: 10,
        wpMods: [10], tasteOfAsh: true, neverDie: true, tireless: true }], // модификаторы и особенности
    ],
    optional: ["0.extraFaces", "0.flameBonusD10", "0.fatigue", "0.canAct", "0.wp", "0.wpRoll",
      "0.wpMods", "0.wpMods.0", "0.tasteOfAsh", "0.neverDie", "0.tireless", "0.wearer",
      "0.burning.flame", "0.burning.mods.extraDamage", "0.burning.sources.0", "0.burning.mods.extraDamage.0"],
    nullable: ["0.extraFaces", "0.wpMods", "0.burning.mods.extraDamage.0"], // отсутствие — [] (Q-263); extraDamage-кости — строки
    union: ["0.tasteOfAsh", "0.neverDie", "0.tireless", "0.canAct", "0.burning.flame",
      "0.burning.sources.0", "0.burning.mods.extraDamage.0"],
  });
});

test("контракт: extinguish / extinguishOther", () => {
  fuzzContract(extinguish, {
    name: "extinguish",
    calls: [
      [{ burning: BURNING, agility: 35, roll: 30 }], // успех — потушено
      [{ burning: BURNING, agility: 35, roll: 95 }], // провал — горит, сбит с ног
      [{ burning: { ...BURNING, mods: { extraDamage: [], wpMod: 0, extinguishBase: -20 } }, agility: 35, roll: 30, mods: [10] }], // модификаторы
    ],
    optional: ["0.mods", "0.mods.0"],
  });
  fuzzContract(extinguishOther, {
    name: "extinguishOther",
    calls: [
      [{ burning: BURNING, agility: 35, roll: 30 }], // помощник — без сбития с ног
      [{ burning: BURNING, agility: 35, roll: 95 }],
    ],
    optional: ["0.mods", "0.mods.0"],
  });
});
