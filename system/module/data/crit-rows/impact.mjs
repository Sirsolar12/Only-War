/**
 * Ударный критический урон — Таблицы 8-15…8-18 (построчная запись по словарю OW-COMBAT-CRITICAL п. 5).
 */
import {
  r, h, T, AG, fatigue, stun, prone, bleeding, blind, death, limbUseless, limbBroken, amputation, limbLossTest,
  charDamage, charLoss, testPenalty, singleHalf, move, knockback, dropItem, narrative, area, test, chance, PREV
} from "./_dsl.mjs";

/**
 * Строки Таблиц 8-15…8-18.
 * @rule OW-COMBAT-CRIT-IMPACT
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — Таблицы 8-15…8-18, ударный крит. урон
 */
export const IMPACT_ROWS = Object.freeze({
  "table-8-15": {
    1: [dropItem()],
    2: [fatigue(1)],
    3: [dropItem(), stun(r(1)), { kind: "itemBreakChance", item: "droppedFromHit", pct: 10 }],
    4: [dropItem(), test(T(), [charDamage("ws", "1к10"), charDamage("bs", "1к10")])],
    5: [limbUseless("untilMedical")],
    6: [fatigue(1), test(T(), [charLoss("ws", 2), charLoss("bs", 2)]), narrative("1к5 пальцев")],
    7: [limbBroken("untilHealed"), bleeding()],
    8: [amputation("arm"), test(T(), [death()], [stun(r("1к10")), fatigue("1к10"), bleeding()])],
    9: [amputation("arm"), death()],
    10: [PREV, area({ what: "boneShrapnel", damage: "1к5-3", damageType: "impact", radius: 2, who: "everyoneInRadius", zone: "random" })],
  },
  "table-8-16": {
    1: [singleHalf()],
    2: [prone(), fatigue(1)],
    3: [prone(), stun(r(1))],
    4: [charDamage("t", "1к10"), test(AG(), [prone()])],
    5: [stun(r(2)), test(T(), [fatigue("1к5")])],
    6: [knockback("1к5", "awayFromAttacker"), prone(), stun(r(2)), fatigue("1к5")],
    7: [chance(20, [death()], { per: "round", condition: "actedThisRound", duration: "untilMedical" }), charLoss("t", "1к5")],
    8: [prone(), charLoss("t", "1к10"), bleeding()],
    9: [death()],
    10: [PREV, area({ what: "flyingBody", metres: "1к10", who: "onPath", effects: [test(AG(), [prone()])] })],
  },
  "table-8-17": {
    1: [test(T(), [fatigue(1)])],
    2: [testPenalty("per+int", -10, r("1к5"))],
    3: [blind(r(1)), test(T(), [stun(r(1))])],
    4: [test(T(), [stun(r(1)), prone()])],
    5: [fatigue(1), stun(r(1)), knockback("1к5", "awayFromAttacker"), charLoss("int", 1)],
    6: [stun(r("1к5")), knockback("1к5", "awayFromAttacker"), test(AG(), [prone()])],
    7: [stun(r("1к10")), move("half", h("1к10"))],
    8: [death()],
    9: [death(), area({ what: "gore", radius: 4, who: "everyoneInRadius", effects: [test(AG(), [testPenalty("ws+bs", -10, r(1))])] })],
    10: [PREV, { kind: "extraAttack", id: "standardAttack", type: "half", sameWeapon: true, rangedMode: "single",
      noMove: true, outsideBudget: true, outsideLimit: true, grantSource: "crit-8-17" }],
  },
  "table-8-18": {
    1: [fatigue(1)],
    2: [move("half", r(1)), test(T(), [stun(r(1)), prone()])],
    3: [prone(), charDamage("ag", "1к10")],
    4: [prone(), charDamage("ag", "2к10")],
    5: [stun(r(1)), move("fixed1m", "untilMedical"), prone(), narrative("ломает ногу")],
    6: [limbLossTest("foot", 0), move("half", "untilMedical")],
    7: [prone(), stun(r(2)), limbBroken("untilHealed")],
    8: [test(T(), [death()]), charLoss("ag", "1к5"), amputation("leg"), bleeding()],
    9: [death()],
    10: [PREV, area({ what: "silence", radius: "2к10", duration: "endOfRound", effects: [narrative("голос не слышен")] })],
  },
});
