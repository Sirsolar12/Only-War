/**
 * Контракты экспортов jams.mjs (B-064, D-152, C-086): режим `module` — форма входа и
 * ожидания мутаций строятся по JSDoc экспорта (OW-COMBAT-JAMS), списков исключений нет.
 * Каждое необязательное поле JSDoc встречается хотя бы в одном вызове (D-152): «кухонная
 * мойка» покрывает поля `weapon`, `grants`/`turnState`/`target` — по одному вызову на экспорт.
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  effectiveJamTraits, jamConsequences, resolveJam, detonationRaw, overheatEffect,
  canAttackWith, clearJam, applyJam,
} from "../../system/module/data/jams.mjs";

const MODULE = "system/module/data/jams.mjs";
const FRAG_DAMAGE = { dice: { count: 2, sides: 10 }, flat: 0, type: "explosive" };
const IMPACT_DAMAGE = { dice: { count: 2, sides: 10 }, flat: 0, type: "impact" };
// detonationRaw читает только ammo.damage (полный профиль снаряда проверяет resolveJam)
const SHOT = { damage: FRAG_DAMAGE };

// Кухонная мойка: все необязательные поля Weapon по JSDoc в одном вызове (D-152);
// explosive требует ammoProfile (assertWeapon), acid:false — «Железоточец» только со взрывным
const KITCHEN_WEAPON = {
  id: "кухонная мойка",
  damage: IMPACT_DAMAGE,
  reliable: false, unreliable: false, overheats: true, sensitive: false,
  acid: false, stub: false, plasma: false,
  quality: "common",
  integrated: null, explosive: "grenade", powered: null,
  sprayJamFaces: null,
  ammoProfile: { id: "граната", damage: FRAG_DAMAGE, pen: 0, blast: 2, traits: ["blast"] },
  fallbackProfile: { tag: "spare" },
  jam: { weaponId: "кухонная мойка", source: "attack", ammoLossOnClear: "all" },
};
// Все поля Grants (assertGrants) в одном вызове (D-152)
const FULL_GRANTS = {
  initiatedMaintenance: false, plasmaExpertise: false, stubExpertise: false,
  jamOnMiss: true, technicalKnock: false, symbolOfSanctity: false, makeItWork: false,
  holyOilShotsLeft: 0,
};

test("контракт: effectiveJamTraits (D-152, module)", () => {
  fuzzContract(effectiveJamTraits, {
    name: "effectiveJamTraits",
    module: MODULE,
    calls: [
      [{}, {}, []],
      [{ unreliable: true, quality: "poor" }, {}, []], // шаг 1: jamOnMiss
      [{ unreliable: true }, { jamOnMiss: true }, []], // шаг 5
      [{ quality: "best" }, {}, [{ op: "degrade" }]], // шаг 3 + degrade после качества
      [{ reliable: true }, {}, [{ op: "remove", trait: "reliable" }]],
      // D-152: melee?, все поля Grants, source у traitChanges
      [{ melee: true, quality: "common", reliable: false, unreliable: false }, FULL_GRANTS,
        [{ op: "remove", trait: "reliable", source: "батарея из огня" }]],
    ],
  });
});

test("контракт: jamConsequences (D-152, module)", () => {
  fuzzContract(jamConsequences, {
    name: "jamConsequences",
    module: MODULE,
    calls: [
      [{ id: "лазган" }, "single", () => 0.5],
      [{ id: "фламер" }, "spray", () => 0.5],
      [{ id: "цеп", integrated: null, sensitive: true }, "external", () => 0.05], // seized
      [{ id: "интегрированное", integrated: "connected" }, "external", () => 0.5],
      // D-152: все необязательные поля Weapon (damage, флаги, ammoProfile, jam, fallbackProfile…)
      [KITCHEN_WEAPON, "single", () => 0.5],
    ],
  });
});

test("контракт: resolveJam (D-152, module)", () => {
  fuzzContract(resolveJam, {
    name: "resolveJam",
    module: MODULE,
    calls: [
      [{ roll: 55, testSuccess: true, kind: "single", weapon: { id: "автоган" } }],
      [{ roll: 55, testSuccess: false, kind: "burst", weapon: { id: "лазган", quality: "best" } }],
      [{ kind: "spray", weapon: { id: "фламер" }, sprayDice: [3, 5] }],
      // Q-272 R4: заданный ctx.rng до семантического возврата melee — форма rng предъявляется
      [{ roll: 10, kind: "melee", weapon: { id: "силовой кулак" }, rng: () => 0.5 }],
      [{ roll: 97, testSuccess: true, kind: "single", weapon: { id: "автоган" } }], // осечка 96–00
      // D-152: grants/traitChanges/shooterId/ammoSpent/settings + поля Weapon кухонной мойки
      [{ roll: 55, testSuccess: true, kind: "single", weapon: KITCHEN_WEAPON, grants: FULL_GRANTS,
        traitChanges: [{ op: "remove", trait: "reliable", source: "батарея из огня" }],
        shooterId: "боец", ammoSpent: 1, rng: () => 0.5,
        settings: { poweredMeleeFailure: true } }],
    ],
  });
});

test("контракт: detonationRaw (D-152, module)", () => {
  fuzzContract(detonationRaw, {
    name: "detonationRaw",
    module: MODULE,
    calls: [
      [{ ammo: SHOT, halve: true }, 10],
      [{ ammo: SHOT, halve: false }, 10], // halve обязателен (JSDoc без «?», карточка п. 2.7)
    ],
  });
});

test("контракт: overheatEffect (D-152, module)", () => {
  fuzzContract(overheatEffect, {
    name: "overheatEffect",
    module: MODULE,
    calls: [
      // бросок оружия: rng задан и здесь — форма до раннего возврата (п. 2.6 [Ц9], D-149; Q-272 R4)
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, wraps: false, round: 3, rng: () => 0.5 }],
      [{ weapon: { id: "плазменный пистолет", damage: { dice: { count: 2, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: true, wraps: false, round: 0, rng: () => 0.5 }],
      // Q-272 R6: обычный маршрут (dropWeapon: false) с rng и target — особое попадание, не бросок оружия
      [{ weapon: { id: "плазмаган", damage: { dice: { count: 1, sides: 10 }, flat: 7, type: "energy" }, overheats: true }, hands: "two", dropWeapon: false, wraps: false, round: 1, rng: () => 0.5, target: {} }],
      // D-152: holdingArm (hands: 'one')
      [{ weapon: { id: "пистолет", damage: { dice: { count: 1, sides: 10 }, flat: 0, type: "impact" } }, hands: "one", holdingArm: "leftArm", dropWeapon: false, wraps: false, round: 2, rng: () => 0.5 }],
      // D-152: поля Weapon + target целиком (tb/pieces/wearer/cover: main, gunShield, heroPosition)
      [{ weapon: KITCHEN_WEAPON, hands: "one", holdingArm: "rightArm", dropWeapon: false, wraps: true, round: 5, rng: () => 0.5,
        target: { tb: 5, pieces: [], wearer: {},
          cover: { main: { ap: 3, zones: ["body"], wear: 0, warded: false },
            gunShield: { ap: 4, zones: ["body"], wear: 0, warded: false },
            heroPosition: false } } }],
    ],
  });
});

test("контракт: canAttackWith (D-152, module)", () => {
  fuzzContract(canAttackWith, {
    name: "canAttackWith",
    module: MODULE,
    calls: [
      [{ id: "автоган" }, 3],
      [{ id: "автоган", cannotAttackUntilRound: 2 }, 3], // остывание прошло
    ],
  });
});

test("контракт: clearJam (D-152, module)", () => {
  const jam = { weaponId: "лазган", source: "misfire", ammoLossOnClear: "none" };
  fuzzContract(clearJam, {
    name: "clearJam",
    module: MODULE,
    calls: [
      [{ method: "oil", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: true, sameSquad: false }],
      [{ method: "standard", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, testSuccess: false, sameSquad: false }],
      [{ method: "order", weapon: { id: "лазган", jammed: true, jam, loaded: 10 }, sameSquad: true, comradeDistance: 3, comradeHears: true }],
      [{ method: "oil", weapon: { id: "лазган", jammed: false } }], // NOT_JAMMED
      // D-152: seized/stub, Grants, turnState, canTouch/atJamMoment
      [{ method: "oil", weapon: { id: "лазган", jammed: true, jam, seized: false, loaded: 10, stub: false },
        grants: FULL_GRANTS,
        turnState: { standardTriedThisTurn: false, ritualUsedThisRound: false, symbolUsedThisSession: false },
        testSuccess: true, canTouch: true, atJamMoment: true, comradeDistance: 3, comradeHears: true, sameSquad: true }],
    ],
  });
});

test("контракт: applyJam (D-152, module)", () => {
  fuzzContract(applyJam, {
    name: "applyJam",
    module: MODULE,
    calls: [
      // Q-272 R4: rng задан и на ветвях защиты (neverJam/масло) — форма до раннего возврата (D-149)
      [{ id: "автоган" }, { source: "попадание гранаты", protection: { neverJam: true, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      [{ id: "автоган" }, { source: "попадание гранаты", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 2 }, rng: () => 0.5 }],
      [{ id: "цеп" }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
      [{ id: "цеп", sensitive: true }, { source: "внешняя осечка", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.05 }],
      // D-152: все поля Weapon (ammoProfile требует explosive — «кухонная мойка»)
      [KITCHEN_WEAPON, { source: "внешняя осечка", ammoLossOnClear: "none", protection: { neverJam: false, holyOilShotsLeft: 0 }, rng: () => 0.5 }],
    ],
  });
});
