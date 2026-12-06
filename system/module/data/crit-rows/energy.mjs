/**
 * Энергетический критический урон — Таблицы 8-7…8-10 (построчная запись по словарю OW-COMBAT-CRITICAL п. 5).
 * Строки 8-10/4 и 8-10/5 — по override (D-083 «г»).
 */
import {
  r, h, T, fatigue, stun, prone, bleeding, blind, deaf, death, ignite, limbUseless, limbBroken, amputation,
  limbLossTest, charDamage, charLoss, charHalve, testPenalty, singleHalf, move, narrative, area, test, when, chance,
  grenadesBlast, PREV
} from "./_dsl.mjs";

/**
 * Строки Таблиц 8-7…8-10: `{ 'table-8-N': { 1: [...], …, 10: [...] } }`.
 * @rule OW-COMBAT-CRIT-ENERGY
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — Таблицы 8-7…8-10, энергетический крит. урон
 */
export const ENERGY_ROWS = Object.freeze({
  "table-8-7": {
    1: [testPenalty("limbTests", -30, r("1к5"), { limb: "hit" })],
    2: [limbUseless(r("1к5")), fatigue(1)],
    3: [singleHalf(), fatigue("1к5")],
    4: [stun(r(1)), prone(), limbUseless(r("1к10"))],
    5: [stun(r(1)), limbUseless("untilMedical")],
    6: [charDamage("ws", "1к5"), charDamage("bs", "1к5"), fatigue("1к5"), limbLossTest("hand", 0)],
    7: [limbBroken("untilMedical"), stun(r(1)), fatigue("1к5")],
    8: [test(T(), [stun(r("1к5"))]), fatigue("1к10"), amputation("arm")],
    9: [test(T(), [death()], [fatigue("1к10"), stun(r(1)), amputation("arm")])],
    10: [amputation("arm"), death()],
  },
  "table-8-8": {
    1: [singleHalf()],
    2: [test(T(), [prone()])],
    3: [fatigue(2), charDamage("t", "1к5")],
    4: [fatigue("1к10"), singleHalf()],
    5: [prone(), ignite(), test(T(), [stun(r(1))])],
    6: [prone(), stun(r("1к10")), fatigue("1к5"), ignite()],
    7: [stun(r("2к10")), charLoss("t", "1к10")],
    8: [stun(r("2к10")), charHalve(["s", "t", "ag"], "untilMedical"), charLoss("fel", "2к5")],
    9: [death()],
    10: [PREV,
      when("carriesAmmo", [chance(50, [area({ what: "ammoBlast", damage: "1к10+5", damageType: "explosive", radius: "1к5", who: "notEvaded" })])]),
      grenadesBlast(r(1))],
  },
  "table-8-9": {
    1: [testPenalty("allExceptT", -10, r(1))],
    2: [blind(r(1))],
    3: [deaf({ firstOf: ["untilMedical", h("1к5")] })],
    4: [blind(r("1к5")), fatigue(2), narrative("волосы")],
    5: [blind(r("1к10")), stun(r(1)), charLoss("fel", 1), narrative("лицо")],
    6: [blind(h("1к10")), charLoss("fel", "1к5"), charLoss("per", "1к5"), fatigue("1к5")],
    7: [blind("permanent"), fatigue("1к10"),
      { kind: "charSet", char: "fel", value: "1к10", permanent: true, condition: { op: ">", value: 10 } }],
    8: [death()],
    9: [death()],
    10: [death(), area({ what: "burningBody", metres: "2к10", direction: "random", effects: [ignite()] })],
  },
  "table-8-10": {
    1: [move("noRunCharge", r(2))],
    2: [test(T(), [fatigue(1)])],
    3: [prone(), fatigue(1), move("half", r("1к10"))],
    4: [prone(), fatigue(1), move("half", r("2к10"))],
    5: [move("noRunCharge", "untilMedical"), move("half", "untilMedical")],
    6: [limbLossTest("foot", 0, [move("half", { firstOf: [r("2к10"), "untilMedical"] })]), fatigue(2)],
    7: [limbBroken("untilHealed"), test(T(), [stun(r(1))]), fatigue("1к5")],
    8: [test(T(), [stun(r(1))]), bleeding(), fatigue("1к10"), amputation("leg")],
    9: [amputation("leg"), test(T(), [death()])],
    10: [amputation("leg"), death()],
  },
});
