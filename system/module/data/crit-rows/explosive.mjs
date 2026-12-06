/**
 * Взрывной критический урон — Таблицы 8-11…8-14 (построчная запись по словарю OW-COMBAT-CRITICAL п. 5).
 */
import {
  r, T, AG, WP, fatigue, stun, prone, bleeding, blind, deaf, death, unconscious, limbUseless, limbBroken, amputation,
  limbLossTest, charDamage, charLoss, testPenalty, singleHalf, move, knockback, dropItem, narrative, area, hazard,
  test, when, ammoBlast, grenadesBlast, PREV
} from "./_dsl.mjs";

/**
 * Строки Таблиц 8-11…8-14. Усталость 8-12/2 — `amount: 'knockbackCeil'`: `ceil` фактически пролетенных метров
 * (D-123 «в», `knockbackFatigue` в crit-rows.mjs).
 * @rule OW-COMBAT-CRIT-EXPLOSIVE
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — Таблицы 8-11…8-14, взрывной крит. урон
 */
export const EXPLOSIVE_ROWS = Object.freeze({
  "table-8-11": {
    1: [fatigue(1)],
    2: [dropItem(), test(T(), [stun(r(1))])],
    3: [charDamage("ws", "1к10"), charDamage("bs", "1к10"), { kind: "itemDestroyed", hand: "hit" },
      when("heldItemIsGrenade", [area({ what: "grenadesBlast", profile: "own", centre: "body", delay: "immediate" })])],
    4: [stun(r(1)), limbUseless("untilMedical"), test(T(), [bleeding()])],
    5: [limbLossTest("hand", 10, [charLoss("ws", 1), charLoss("bs", 1)])],
    6: [fatigue("1к5"), limbBroken("untilHealed"), bleeding()],
    7: [amputation("arm"), test(T(), [death()], [stun(r("1к10")), fatigue("1к10"), bleeding()])],
    8: [amputation("arm"), death()],
    9: [amputation("arm"), death(),
      when("poweredWeaponInHitHand", [area({ what: "weaponBlast", damage: "1к10+5", damageType: "impact", radius: 2, who: "everyoneInRadius" })])],
    10: [PREV, ammoBlast("1к10+5", "1к10"), grenadesBlast()],
  },
  "table-8-12": {
    1: [knockback("1к5", "random"), prone()],
    2: [knockback("1к5", "random"), fatigue("knockbackCeil"), prone()],
    3: [knockback("1к5", "random"), stun(r(1)), prone()],
    4: [test(T(), [stun(r(1)), bleeding()])],
    5: [test(T(), [bleeding(), charLoss("t", 1)]), prone(), fatigue("1к5")],
    6: [stun(r(1)), bleeding(), singleHalf()],
    7: [prone(), bleeding(), stun(r("1к10")), test(T(), [unconscious()])],
    8: [death()],
    9: [death(), ammoBlast("1к10+5", "1к10"), grenadesBlast()],
    // D-127 «в»: радиус волны = радиус детонации боеприпасов строки 9 (`ammoBlast` — тот же бросок радиуса,
    // если детонация была); иначе — собственный 1к10 м. Выбирает вызывающая сторона по факту детонации.
    10: [PREV, area({ what: "shockwave", radius: { detonation: "ammoBlast", else: "1к10" }, who: "everyoneInRadius",
      effects: [test(AG(), [testPenalty("ws+bs", -10, r(1))])] })],
  },
  "table-8-13": {
    1: [singleHalf()],
    2: [blind(r(1)), deaf(r(1))],
    3: [fatigue(2), test(T(), [charDamage("per", "1к10"), charDamage("fel", "1к10")])],
    4: [prone(), charDamage("int", "1к10"), test(T(), [charLoss("int", 1), stun(r(2))])],
    5: [stun(r("1к10")), deaf("permanent"), charLoss("fel", "1к5")],
    6: [death()],
    7: [death(), ammoBlast("1к10+5", "1к5"), grenadesBlast()],
    8: [death(), hazard({ what: "remains", place: "deathSpot", duration: "endOfCombat", who: "steppingIn",
      effects: [test(AG(), [prone()])] })],
    9: [death()],
    10: [PREV, area({ what: "panic", radius: 2, who: "alliesOfVictim",
      effects: [test(WP(), [{ kind: "forcedAction", action: "flee", from: "attacker", duration: "nextTurn" }])] })],
  },
  "table-8-14": {
    1: [knockback(1, "random"), test(T(), [prone()])],
    2: [prone(), move("half", r("1к5"))],
    3: [charDamage("ag", "2к10"), narrative("ломает ногу (без состояния)")],
    4: [knockback("1к5", "random"), prone(), move("standUpFull"), move("half", r("1к10"))],
    5: [amputation("foot"), charLoss("ag", "1к5"), test(T(), [fatigue("1к5")])],
    6: [fatigue("1к10"), limbBroken("untilHealed"), limbLossTest("foot", 0)],
    7: [test(T(), [death()], [stun(r("1к10")), fatigue("1к10"), bleeding(), amputation("leg")])],
    8: [amputation("leg"), death()],
    9: [amputation("leg"), death(),
      area({ what: "legBlast", damage: "1к10+2", damageType: "impact", radius: 2, who: "everyoneInRadius" })],
    10: [PREV, ammoBlast("1к10+5", "1к10"), grenadesBlast()],
  },
});
