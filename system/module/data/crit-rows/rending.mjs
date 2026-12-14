/**
 * Режущий критический урон — Таблицы 8-19…8-22 (построчная запись по словарю OW-COMBAT-CRITICAL п. 5).
 */
import {
  r, T, AG, fatigue, stun, prone, bleeding, blind, deaf, death, limbUseless, limbBroken, amputation, limbLossTest,
  charDamage, charLoss, testPenalty, move, dropItem, narrative, area, hazard, test, when, chance, PREV
} from "./_dsl.mjs";

const helmetOff = () => dropItem({ item: "helmet" });

/**
 * Строки Таблиц 8-19…8-22. `when('wornArmour')` — на зоне надет доспех с ОБ > 0 (D-091 «а»);
 * `when('holdsGuts')` — выбор пострадавшего 8-20/7 (D-091 «б»).
 * @rule OW-COMBAT-CRIT-RENDING
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — Таблицы 8-19…8-22, режущий крит. урон
 */
export const RENDING_ROWS = Object.freeze({
  "table-8-19": {
    1: [dropItem()],
    2: [dropItem(), fatigue(1)],
    3: [dropItem(), test(T(), [bleeding()])],
    4: [prone(), fatigue(2), limbUseless(r("1к10"))],
    5: [bleeding(), limbUseless("untilMedical")],
    6: [stun(r(1)), limbLossTest("hand", 0), narrative("1к5 пальцев")],
    7: [charDamage("s", "1к10"), limbBroken("untilHealed"), bleeding()],
    8: [amputation("arm"), test(T(), [death()], [stun(r("1к10")), bleeding()])],
    9: [amputation("arm"), death()],
    10: [PREV, when("rangedWeaponInSeveredHand", [chance(5, [area({ what: "strayShot", radius: "2к10", who: "randomInRadius", hits: 1 })])])],
  },
  "table-8-20": {
    1: [when("wornArmour", [], [fatigue(1)])],
    2: [fatigue(1), test(T(), [stun(r(1))])],
    3: [stun(r(1)), test(T(), [bleeding()])],
    4: [bleeding(), stun(r(1))],
    5: [hazard({ what: "bloodPools", duration: "endOfCombat", who: "passingThrough", effects: [test(AG(), [prone()])] }),
      charDamage("t", "1к10"), bleeding()],
    6: [prone(), bleeding(), charDamage("t", "1к10")],
    7: [when("holdsGuts",
      [{ kind: "handOccupied", limb: "choice", duration: "untilMedical" }],
      [chance(20, [{ kind: "woundsDamage", amount: "2к10", ignoreArmour: true, ignoreTB: true, damageType: "rending", zone: "body" }],
        { per: "turnEnd", duration: "untilMedical", endsOnHit: true })]),
    charLoss("t", "1к5"), bleeding()],
    8: [test(T(), [death()], [charLoss("t", "1к10"), stun(r(1)), bleeding()])],
    9: [death()],
    10: [PREV, hazard({ what: "gore", radius: 4, duration: "endOfCombat", who: "moving", effects: [test(AG(), [prone()])] })],
  },
  "table-8-21": {
    1: [when("wornArmour", [], [fatigue(1)])],
    2: [testPenalty("ws+bs", -10, r("1к10")), test(T(), [bleeding()])],
    3: [stun(r("1к5")), when("wornArmour", [helmetOff()]), bleeding()],
    4: [charDamage("per", "1к10"), test(T(20), [amputation("eye", null)])],
    5: [when("wornArmour", [helmetOff()],
      [amputation("ear", null), deaf("untilMedical"), test(T(), [charLoss("fel", 1)])]), stun(r("1к5"))],
    6: [{ kind: "roll", die: "к10", bands: [
      { range: [1, 3], effects: [amputation("eye", null)] },
      { range: [4, 7], effects: [charLoss("fel", "1к10")] },
      { range: [8, 10], effects: [amputation("ear", null), deaf("untilMedical")] },
    ] }, fatigue("1к5"), bleeding()],
    7: [blind("permanent"), charLoss("fel", "1к10"), narrative("речь невнятна"), bleeding(), stun(r(1))],
    8: [death()],
    9: [death(), narrative("голова отлетает на 2к10 м")],
    10: [PREV, area({ what: "gore", radius: 2, who: "everyoneInRadius", effects: [test(AG(), [testPenalty("ws+bs", -10, r(1))])] })],
  },
  "table-8-22": {
    1: [fatigue(1)],
    2: [test(AG(), [prone(), bleeding()]), narrative("ломает колено")],
    3: [charDamage("ag", "1к5"), bleeding()],
    4: [move("half", "untilMedical"), prone(), charDamage("ag", "1к10")],
    5: [bleeding(), test(T(), [charLoss("ag", 1)])],
    6: [limbLossTest("foot", 0, [move("half", "untilMedical")]), bleeding()],
    7: [limbBroken("untilHealed"), bleeding(), stun(r(1)), prone()],
    8: [amputation("leg"), test(T(), [death()], [stun(r("1к10")), bleeding()])],
    9: [amputation("leg"), death(), narrative("падает наземь")],
    10: [PREV, hazard({ what: "gore", radius: 6, duration: "endOfCombat", who: "runningOrCharging", effects: [test(AG(), [prone()])] })],
  },
});
