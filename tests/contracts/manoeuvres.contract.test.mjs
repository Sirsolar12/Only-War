/**
 * Контракты экспортов manoeuvres.mjs (B-064, D-148, C-076): финт, манёвр, сбивание, оглушение,
 * «Нокдаун» (OW-COMBAT-MANOEUVRES). Списки optional/nullable/union — по JSDoc и карточке (D-149:
 * «не читается в ветке» — не основание; явный null ≠ отсутствие — D-146; Q-266 R5, C-076).
 */
import { test } from "node:test";
import { fuzzContract } from "../helpers/contract-fuzz.mjs";
import {
  opposedResult, feint, consumeFeintMark, manoeuvre, knockDownTargets, knockDown, knockDownDamage,
  knockDownVia, stunAttack, takedown,
} from "../../system/module/data/manoeuvres.mjs";
import { resolveOpposed } from "../../system/module/dice/opposed.mjs";

const side = (target, roll, bonus) => {
  const success = roll !== 100 && roll <= target;
  const deg = 1 + Math.floor(Math.abs(target - roll) / 10);
  return { success, dos: success ? deg : 0, bonus, roll };
};
const seq = (...values) => {
  const a = [...values];
  return () => {
    if (a.length === 0) throw new Error("rng: последовательность исчерпана");
    return a.shift();
  };
};
const UNARMED = { sides: 5, flat: -3, type: "impact", unarmedRules: true }; // 1к5−3+БС (п. 5)
const NATURAL = { sides: 10, flat: 0, type: "impact", unarmedRules: false }; // природное 1к10+БС
const KNIFE = { sides: 5, flat: 3, type: "rending" }; // нож 1к5+3
const winA = resolveOpposed(side(42, 21, 4), side(35, 48, 3)); // победа атакующего
const winB = resolveOpposed(side(40, 15, 4), side(35, 50, 3)); // победа защитника
const reroll = resolveOpposed(side(40, 20, 4), side(40, 20, 4));

test("контракт: opposedResult / feint / consumeFeintMark / manoeuvre", () => {
  fuzzContract(opposedResult, {
    name: "opposedResult",
    calls: [
      [winA], // attackerWon, dos 3
      [{ winner: "b", outcome: "win", dos: 2 }], // defenderWon
      [{ winner: null, outcome: "bothFailed" }],
      [reroll], // reroll
    ],
    nullable: {
      "0.winner": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): null \u043e\u0431\u044a\u044f\u0432\u043b\u0435\u043d \u043a\u043e\u043d\u0442\u0440\u0430\u043a\u0442\u043e\u043c",
    }, // winner a|b|null (JSDoc п. 0)
  });
  fuzzContract(feint, {
    name: "feint",
    calls: [
      [{ opposed: winA, attackerId: "V", targetId: "G", turnId: "t1" }], // метка nextStandard
      [{ opposed: winB, attackerId: "V", targetId: "G", turnId: "t1" }], // метки нет — форма проверена (D-149)
      [{ opposed: { winner: null, outcome: "bothFailed" }, attackerId: "V", targetId: "G", turnId: "t1" }],
      [{ opposed: winA, attackerId: "V", targetId: "G", turnId: "t1", scope: "combined", attackId: "std1" }], // «Боксёр»
      [{ opposed: winA, attackerId: "V", targetId: "G", turnId: "t1", via: "distractingStrike" }], // «Отвлекающий удар»
    ],
    optional: {
      "0.scope": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attackId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.via": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(consumeFeintMark, {
    name: "consumeFeintMark",
    calls: [
      [{ scope: "nextStandard", attackerId: "V", targetId: "G", turnId: "t1", used: false },
        { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" }], // защищена
      [{ scope: "nextStandard", attackerId: "V", targetId: "G", turnId: "t1" },
        { id: "charge", attackerId: "V", targetId: "G", turnId: "t1" }], // не standardAttack — idle
      [{ scope: "combined", attackerId: "V", targetId: "G", turnId: "t1", attackId: "std1" },
        { id: "standardAttack", attackId: "std1", attackerId: "V", turnId: "t1" }], // combined по attackId
      [{ scope: "nextStandard", attackerId: "V", targetId: "G", turnId: "t1", used: true },
        { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1" }], // метка израсходована
      [{ scope: "nextStandard", attackerId: "V", targetId: "G", turnId: "t1" },
        { id: "standardAttack", attackerId: "W", targetId: "G", turnId: "t1" }], // другой атакующий — idle
      [{ scope: "nextStandard", attackerId: "V", targetId: "G", turnId: "t1" },
        { id: "standardAttack", attackerId: "V", targetId: "G", turnId: "t1", attackIndex: 1 }], // вторая атака пары — idle
    ],
    optional: {
      "0.used": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.targetId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attackId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attackerId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.turnId": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "1.attackIndex": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(manoeuvre, {
    name: "manoeuvre",
    calls: [[{ opposed: winA }], [{ opposed: { winner: null, outcome: "bothFailed" } }]],
  });
});

test("контракт: knockDownTargets / knockDown / knockDownDamage", () => {
  fuzzContract(knockDownTargets, {
    name: "knockDownTargets",
    calls: [
      [{ attackerStrength: 44, defenderStrength: 35, via: "half", aimBonus: 10, external: { attacker: -10, defender: 0 } }],
      [{ attackerStrength: 40 }], // без защитника — defenderTarget undefined
      [{ attackerStrength: 44, defenderStrength: 35, defenderSturdy: true }], // «Коренастый» +20
      [{ attackerStrength: 40, via: "charge" }],
    ],
    optional: {
      "0.defenderStrength": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.via": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.aimBonus": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defenderSturdy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external.attacker": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external.defender": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(knockDown, {
    name: "knockDown",
    calls: [
      [{ opposed: winA, via: "half" }], // targetProne, без урона
      [{ opposed: winA, via: "half", damageChosen: true, profile: UNARMED, sb: 4, tb: 3, faces: [5] }], // с уроном
      [{ opposed: winB, via: "afterMove" }], // защитник сбил атакующего
      [{ opposed: reroll, via: "half" }], // reroll — ничего не меняется
    ],
    optional: {
      "0.via": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.aimBonus": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.damageChosen": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.sides": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.flat": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.primitive": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.unarmedRules": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.sb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.tb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.unarmedFatigue": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.threshold": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.extraDamage": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rng": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.faces": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.dice": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(knockDownDamage, {
    name: "knockDownDamage",
    calls: [
      [{ profile: UNARMED, sb: 4, tb: 3, faces: [5] }], // 1к5−3+БС
      [{ profile: UNARMED, sb: 4, tb: 3, faces: [7], rng: seq() }], // грань задана; rng — форма при заданном
      [{ profile: UNARMED, sb: 4, tb: 3, faces: [10], unarmedFatigue: true, threshold: 8, extraDamage: 2 }], // «десятки = пятёрки», гнев
      [{ profile: NATURAL, sb: 4, tb: 3, faces: [3], pieces: [{ ap: 4, zones: ["body"], type: "flak", quality: "common", layer: 0 }] }],
    ],
    optional: {
      "0.pieces": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces.0.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces.0.quality": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces.0.layer": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.unarmedFatigue": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.threshold": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.extraDamage": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rng": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.sides": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.flat": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.unarmedRules": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.profile.dice": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // sides: нет → к10 (природное/без оружия); flat — часть суммы
  });
});

test("контракт: knockDownVia / stunAttack / takedown", () => {
  fuzzContract(knockDownVia, {
    name: "knockDownVia",
    calls: [
      [[{ id: "charge", replaceAttack: "knockDown" }], 0], // «charge» (D-066)
      [[{ id: "move", type: "half" }, { id: "knockDown" }], 1], // «afterMove» (D-069)
      [[{ id: "knockDown" }], 0], // «half»
    ],
    optional: {
      "0.0.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.0.replaceAttack": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(stunAttack, {
    name: "stunAttack",
    calls: [
      [{ weapon: "melee", ws: 42, roll: 15, sb: 4, tb: 3, penA: 0 }], // успех, бросок оглушения
      [{ weapon: "unarmed", ws: 40, roll: 90, sb: 4, tb: 3 }], // промах
      [{ weapon: "ranged", ws: 40, roll: 15, sb: 4, tb: 3 }], // REQUIREMENT — форма проверена до ветки (D-149)
      [{ weapon: "melee", ws: 42, roll: 15, sb: 4, tb: 3, attackMods: [{ source: "action", value: -20 }], external: -10, takedownTalent: true }],
      [{ weapon: "melee", ws: 42, roll: 15, sb: 4, tb: 3, evaded: true }], // снятое попадание
    ],
    optional: {
      "0.penA": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.takedownTalent": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.evaded": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rng": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.attackMods": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.comrades": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.hit": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    },
  });
  fuzzContract(takedown, {
    name: "takedown",
    calls: [
      [{ action: "standardAttack", ws: 42, attackMods: 0, roll: 20, weapon: KNIFE, sb: 4, tb: 3, zones: ["head"], faces: [5],
        defender: { t: 10, sturdy: false }, toughRoll: 5 }], // попадание в голову, тест Выносливости
      [{ action: "charge", ws: 42, attackMods: 20, roll: 20, weapon: KNIFE, tb: 3, defender: { t: 10, sturdy: false }, toughRoll: 5 }], // зона по перевёрнутому броску (D-033)
      [{ action: "standardAttack", ws: 42, attackMods: 0, roll: 90, weapon: KNIFE, tb: 3 }], // промах
      [{ action: "standardAttack", ws: 42, attackMods: 0, roll: 95, weapon: { sides: 5, flat: 3, type: "rending", corrosive: true }, tb: 3 }], // промах коррозийным — форма weapon до веток (D-149)
    ],
    optional: {
      "0.weapon": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.flat": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.sides": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.weapon.corrosive": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.sb": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.external": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.corrosionRoll": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.rng": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.defender.sturdy": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.zones": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.zones.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.faces": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.faces.0": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.pieces.type": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.hit": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.cover": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
      "0.hits": "JSDoc/\u043a\u0430\u0440\u0442\u043e\u0447\u043a\u0430 (D-148/D-150): \u043d\u0435\u043e\u0431\u044f\u0437\u0430\u0442\u0435\u043b\u044c\u043d\u043e\u0435 \u043f\u043e\u043b\u0435 (delete)",
    }, // defender обязателен при пробитии (JSDoc п. 5)
  });
});
