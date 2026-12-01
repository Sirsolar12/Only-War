/**
 * Mechanical annotations for the creature Critical Effects tables (Core Rulebook, Tables 8-7 … 8-22)
 * and the mount Critical Effects table («Молот Императора», Table 3-23).
 *
 * The verbatim book text lives in `rulebook-tables.mjs` (generated from the PDFs). This file encodes,
 * row by row, ONLY what the text states mechanically so `resolveCriticalEffects()` can apply it:
 *
 *   fatigue(n|"XdY")             — levels of Fatigue
 *   stun(n|"XdY")                — Stunned for N rounds
 *   prone()                      — knocked Prone
 *   bleeding()                   — Blood Loss («кровотечение»)
 *   onFire()                     — catches fire («загорается»)
 *   unconscious(dur?)            — falls unconscious
 *   blinded(dur) / deafened(dur) — dur: { amount, unit: "rounds"|"hours"|"days"|"permanent"|"medicae" }
 *   halfAction()                 — may take only a single Half Action on the next turn
 *   drop()                       — drops whatever is held in that hand
 *   charDamage(keys, amount)     — temporary Characteristic Damage (recovers 1/hour, Core p. 254)
 *   charLoss(keys, amount)       — permanent Characteristic loss
 *   charSet(key, amount, above)  — characteristic becomes the rolled value (only if currently above `above`)
 *   charHalved(keys, until)      — characteristics halved until Medicae
 *   limb(state, part, dur?)      — state: "useless" | "broken" | "lost"; part: hand|arm|foot|leg|eye
 *   movement(mode, dur)          — mode: "half" | "noRunCharge" | "oneMetre"
 *   penalty(value, scope, dur)   — situational test penalty (scope: arm | allButT | wsBs | perInt)
 *   knockback(metres, fatiguePerMetre?)
 *   death()                      — the character dies (Fate may be burned to survive, Core p. 32)
 *   test(char, mod, { fail, success }) — the character must pass a test; branches applied accordingly
 *   ifUnarmoured(location, ops)  — ops apply only if the location has no armour (AP 0)
 *   roll(die, [{ min, max, ops }]) — sub-roll with branches (e.g. rending head 6)
 *   byDamageType({ impact, rending, energy, explosive }) — branch on the damage type of the attack
 *   extra()                      — the row also has narrative/area effects for the GM (see book text)
 */

const d = (amount, unit = "rounds") => ({ amount, unit });
export const PERMANENT = { amount: 0, unit: "permanent" };
export const MEDICAE = { amount: 0, unit: "medicae" };

const fatigue = (amount) => ({ type: "fatigue", amount });
const stun = (amount) => ({ type: "stun", amount });
const prone = () => ({ type: "prone" });
const bleeding = () => ({ type: "bleeding" });
const onFire = () => ({ type: "onFire" });
const unconscious = (duration = null) => ({ type: "unconscious", duration });
const blinded = (duration) => ({ type: "blinded", duration });
const deafened = (duration) => ({ type: "deafened", duration });
const halfAction = () => ({ type: "halfAction" });
const drop = () => ({ type: "drop" });
const charDamage = (keys, amount) => ({ type: "charDamage", keys, amount });
const charLoss = (keys, amount) => ({ type: "charLoss", keys, amount });
const charSet = (key, amount, onlyIfAbove) => ({ type: "charSet", key, amount, onlyIfAbove });
const charHalved = (keys, until = MEDICAE) => ({ type: "charHalved", keys, until });
const limb = (state, part, duration = null) => ({ type: "limb", state, part, duration });
const movement = (mode, duration) => ({ type: "movement", mode, duration });
const penalty = (value, scope, duration) => ({ type: "penalty", value, scope, duration });
const knockback = (metres, fatiguePerMetre = 0) => ({ type: "knockback", metres, fatiguePerMetre });
const death = () => ({ type: "death" });
const extra = () => ({ type: "extra" });
const test = (characteristic, modifier, { fail = [], success = [] } = {}) =>
  ({ type: "test", characteristic, modifier, fail, success });
const ifUnarmoured = (location, ops) => ({ type: "ifUnarmoured", location, ops });
const roll = (die, branches) => ({ type: "roll", die, branches });
const byDamageType = (map) => ({ type: "byDamageType", map });

/** Keyed by table id (`rulebook-tables.mjs`) → one entry per table row (index 0 = КУ 1 … index 9 = КУ 10+). */
export const CRITICAL_EFFECTS = Object.freeze({
  /* Table 8-7 — Energy, Arm */
  "crit-energy-arm": [
    [penalty(-30, "arm", d("1d5"))],
    [limb("useless", "arm", d("1d5")), fatigue(1)],
    [halfAction(), fatigue("1d5")],
    [stun(1), prone(), limb("useless", "arm", d("1d10"))],
    [stun(1), limb("useless", "arm", MEDICAE)],
    [charDamage(["ws", "bs"], "1d5"), fatigue("1d5"), test("t", 0, { fail: [limb("lost", "hand")] })],
    [limb("broken", "arm", MEDICAE), stun(1), fatigue("1d5")],
    [test("t", 0, { fail: [stun("1d5")] }), fatigue("1d10"), limb("lost", "arm")],
    [test("t", 0, { fail: [death()], success: [fatigue("1d10"), stun(1), limb("lost", "arm")] })],
    [death()]
  ],
  /* Table 8-8 — Energy, Body */
  "crit-energy-body": [
    [halfAction()],
    [test("t", 0, { fail: [prone()] })],
    [fatigue(2), charDamage(["t"], "1d5")],
    [fatigue("1d10"), halfAction()],
    [prone(), test("ag", 0, { fail: [onFire()] }), test("t", 0, { fail: [stun(1)] })],
    [prone(), stun("1d10"), fatigue("1d5"), test("ag", 0, { fail: [onFire()] })],
    [stun("2d10"), charLoss(["t"], "1d10")],
    [stun("2d10"), charHalved(["s", "t", "ag"]), charLoss(["fel"], "2d5")],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-9 — Energy, Head */
  "crit-energy-head": [
    [penalty(-10, "allButT", d(1))],
    [blinded(d(1))],
    [deafened(d("1d5", "hours"))],
    [blinded(d("1d5")), fatigue(2)],
    [blinded(d("1d10")), stun(1), charLoss(["fel"], 1)],
    [blinded(d("1d10", "hours")), charLoss(["fel", "per"], "1d5"), fatigue("1d5")],
    [blinded(PERMANENT), fatigue("1d10"), charSet("fel", "1d10", 10)],
    [death()],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-10 — Energy, Leg (translator notes rows 4 and 5 effects may be swapped) */
  "crit-energy-leg": [
    [movement("noRunCharge", d(2))],
    [test("t", 0, { fail: [fatigue(1)] })],
    [prone(), fatigue(1), movement("half", d("1d10"))],
    [movement("noRunCharge", MEDICAE), movement("half", MEDICAE)],
    [prone(), fatigue(1), movement("half", d("2d10"))],
    [test("t", 0, { fail: [limb("lost", "foot")], success: [movement("half", d("2d10"))] }), fatigue(2)],
    [limb("broken", "leg", MEDICAE), test("t", 0, { fail: [stun(1)] }), fatigue("1d5")],
    [test("t", 0, { fail: [stun(1)] }), bleeding(), fatigue("1d10"), limb("lost", "leg")],
    [test("t", 0, { fail: [death()], success: [limb("lost", "leg")] })],
    [death()]
  ],
  /* Table 8-11 — Explosive, Arm */
  "crit-explosive-arm": [
    [fatigue(1)],
    [drop(), test("t", 0, { fail: [stun(1)] })],
    [charDamage(["ws", "bs"], "1d10"), drop(), extra()],
    [stun(1), limb("useless", "arm", MEDICAE), test("t", 0, { fail: [bleeding()] })],
    [test("t", 10, { fail: [limb("lost", "hand")], success: [charLoss(["ws", "bs"], 1)] })],
    [fatigue("1d5"), limb("broken", "arm", MEDICAE), bleeding()],
    [test("t", 0, { fail: [death()], success: [stun("1d10"), fatigue("1d10"), bleeding(), limb("lost", "arm")] })],
    [death()],
    [death(), extra()],
    [death(), extra()]
  ],
  /* Table 8-12 — Explosive, Body */
  "crit-explosive-body": [
    [knockback("1d5"), prone()],
    [knockback("1d5", 1), prone()],
    [knockback("1d5"), stun(1), prone()],
    [test("t", 0, { fail: [stun(1), bleeding()] })],
    [test("t", 0, { fail: [bleeding(), charLoss(["t"], 1)] }), prone(), fatigue("1d5")],
    [stun(1), bleeding(), halfAction()],
    [prone(), bleeding(), stun("1d10"), test("t", 0, { fail: [unconscious()] })],
    [death()],
    [death(), extra()],
    [death(), extra()]
  ],
  /* Table 8-13 — Explosive, Head */
  "crit-explosive-head": [
    [halfAction()],
    [blinded(d(1)), deafened(d(1))],
    [fatigue(2), test("t", 0, { fail: [charDamage(["per", "fel"], "1d10")] })],
    [prone(), charDamage(["int"], "1d10"), test("t", 0, { fail: [charLoss(["int"], 1), stun(2)] })],
    [stun("1d10"), deafened(PERMANENT), charLoss(["fel"], "1d5")],
    [death()],
    [death(), extra()],
    [death(), extra()],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-14 — Explosive, Leg */
  "crit-explosive-leg": [
    [knockback(1), test("t", 0, { fail: [prone()] })],
    [prone(), movement("half", d("1d5"))],
    [charDamage(["ag"], "2d10")],
    [knockback("1d5"), prone(), movement("half", d("1d10"))],
    [limb("lost", "foot"), charLoss(["ag"], "1d5"), test("t", 0, { fail: [fatigue("1d5")] })],
    [fatigue("1d10"), limb("broken", "leg", MEDICAE), test("t", 0, { fail: [limb("lost", "foot")] })],
    [test("t", 0, { fail: [death()], success: [stun("1d10"), fatigue("1d10"), bleeding(), limb("lost", "leg")] })],
    [death()],
    [death(), extra()],
    [death(), extra()]
  ],
  /* Table 8-15 — Impact, Arm */
  "crit-impact-arm": [
    [drop()],
    [fatigue(1)],
    [drop(), stun(1), extra()],
    [drop(), test("t", 0, { fail: [charDamage(["ws", "bs"], "1d10")] })],
    [limb("useless", "arm", MEDICAE)],
    [fatigue(1), test("t", 0, { fail: [charLoss(["ws", "bs"], 2)] }), extra()],
    [limb("broken", "arm", MEDICAE), bleeding()],
    [test("t", 0, { fail: [death()], success: [stun("1d10"), fatigue("1d10"), bleeding(), limb("lost", "arm")] })],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-16 — Impact, Body */
  "crit-impact-body": [
    [halfAction()],
    [prone(), fatigue(1)],
    [prone(), stun(1)],
    [charDamage(["t"], "1d10"), test("ag", 0, { fail: [prone()] })],
    [stun(2), test("t", 0, { fail: [fatigue("1d5")] })],
    [knockback("1d5"), prone(), stun(2), fatigue("1d5")],
    [charLoss(["t"], "1d5"), extra()],
    [prone(), charLoss(["t"], "1d10"), bleeding()],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-17 — Impact, Head */
  "crit-impact-head": [
    [test("t", 0, { fail: [fatigue(1)] })],
    [penalty(-10, "perInt", d("1d5"))],
    [blinded(d(1)), test("t", 0, { fail: [stun(1)] })],
    [test("t", 0, { fail: [stun(1), prone()] })],
    [fatigue(1), stun(1), knockback("1d5"), charLoss(["int"], 1)],
    [stun("1d5"), knockback("1d5"), test("ag", 0, { fail: [prone()] })],
    [stun("1d10"), movement("half", d("1d10", "hours"))],
    [death()],
    [death(), extra()],
    [death(), extra()]
  ],
  /* Table 8-18 — Impact, Leg */
  "crit-impact-leg": [
    [fatigue(1)],
    [movement("half", d(1)), test("t", 0, { fail: [stun(1), prone()] })],
    [prone(), charDamage(["ag"], "1d10")],
    [prone(), charDamage(["ag"], "2d10")],
    [stun(1), movement("oneMetre", MEDICAE), prone()],
    [test("t", 0, { fail: [limb("lost", "foot")] }), movement("half", MEDICAE)],
    [prone(), stun(2), limb("broken", "leg", MEDICAE)],
    [test("t", 0, { fail: [death()], success: [charLoss(["ag"], "1d5"), limb("lost", "leg"), bleeding()] })],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-19 — Rending, Arm */
  "crit-rending-arm": [
    [drop()],
    [drop(), fatigue(1)],
    [drop(), test("t", 0, { fail: [bleeding()] })],
    [prone(), fatigue(2), limb("useless", "arm", d("1d10"))],
    [bleeding(), limb("useless", "arm", MEDICAE)],
    [stun(1), test("t", 0, { fail: [limb("lost", "hand")] }), extra()],
    [charDamage(["s"], "1d10"), limb("broken", "arm", MEDICAE), bleeding()],
    [test("t", 0, { fail: [death()], success: [stun("1d10"), bleeding(), limb("lost", "arm")] })],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-20 — Rending, Body */
  "crit-rending-body": [
    [ifUnarmoured("body", [fatigue(1)])],
    [fatigue(1), test("t", 0, { fail: [stun(1)] })],
    [stun(1), test("t", 0, { fail: [bleeding()] })],
    [bleeding(), stun(1)],
    [charDamage(["t"], "1d10"), bleeding(), extra()],
    [prone(), bleeding(), charDamage(["t"], "1d10")],
    [charLoss(["t"], "1d5"), bleeding(), extra()],
    [test("t", 0, { fail: [death()], success: [charLoss(["t"], "1d10"), stun(1), bleeding()] })],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-21 — Rending, Head */
  "crit-rending-head": [
    [ifUnarmoured("head", [fatigue(1)])],
    [penalty(-10, "wsBs", d("1d10")), test("t", 0, { fail: [bleeding()] })],
    [stun("1d5"), bleeding(), extra()],
    [charDamage(["per"], "1d10"), test("t", 20, { fail: [limb("lost", "eye")] })],
    [stun("1d5"), ifUnarmoured("head", [deafened(MEDICAE), test("t", 0, { fail: [charLoss(["fel"], 1)] })]), extra()],
    [
      roll("1d10", [
        { min: 1, max: 3, ops: [limb("lost", "eye")] },
        { min: 4, max: 7, ops: [charLoss(["fel"], "1d10")] },
        { min: 8, max: 10, ops: [deafened(MEDICAE)] }
      ]),
      fatigue("1d5"),
      bleeding()
    ],
    [blinded(PERMANENT), charLoss(["fel"], "1d10"), bleeding(), stun(1)],
    [death()],
    [death()],
    [death(), extra()]
  ],
  /* Table 8-22 — Rending, Leg */
  "crit-rending-leg": [
    [fatigue(1)],
    [test("ag", 0, { fail: [prone(), bleeding()] })],
    [charDamage(["ag"], "1d5"), bleeding()],
    [movement("half", MEDICAE), prone(), charDamage(["ag"], "1d10")],
    [bleeding(), test("t", 0, { fail: [charLoss(["ag"], 1)] })],
    [test("t", 0, { fail: [limb("lost", "foot")], success: [movement("half", null)] }), bleeding()],
    [limb("broken", "leg", MEDICAE), bleeding(), stun(1), prone()],
    [test("t", 0, { fail: [death()], success: [limb("lost", "leg"), stun("1d10"), bleeding()] })],
    [death()],
    [death(), extra()]
  ],
  /* «Молот Императора» Table 3-23 — Mount critical effects (rider tests are Survival) */
  "crit-mount": [
    // Rows 1-2 call for the RIDER's Survival test (a different actor) — adjudicated from the card text.
    [extra()],
    [extra()],
    [prone(), fatigue(1), extra()],
    [test("t", 0, { fail: [fatigue("1d5")] }), stun(1)],
    [test("t", -10, { fail: [charLoss(["t"], "1d10")] }), fatigue("1d5")],
    [test("t", -10, { fail: [blinded(d(0, "scene"))] }), extra()],
    [prone(), test("t", -10, { fail: [extra()] }), extra()],
    [
      test("t", -20, { fail: [extra()] }),
      byDamageType({ impact: [stun(1)], rending: [bleeding()], energy: [onFire()], explosive: [onFire()] }),
      extra()
    ],
    [death(), extra()],
    [death(), extra()]
  ]
});

export default CRITICAL_EFFECTS;

/* ------------------------------------------------------------------------------------------------ */
/*  Vehicle & Fortification Critical Hits (Core Tables 8-25 … 8-28, «Дополнения» Table 3-3)          */
/* ------------------------------------------------------------------------------------------------ */

/**
 * Vehicle operations:
 *   fault(key)                       — a «поломка» (Core p. 274-276): motiveImpaired | motiveCrippled | motiveDestroyed |
 *                                      weaponLocked | turretLocked | weaponDisabled | weaponDestroyed |
 *                                      targetingDestroyed | vehicleDestroyed
 *   vStatus(key)                     — onFire | outOfControl | immobilised
 *   armour(mode, amount, facing)     — mode "reduce" (by amount) | "halve"; facing "hit" (struck facing) | "all"
 *   weaponPenalty(value, duration)   — penalty to the struck weapon's attacks
 *   jam()                            — the struck weapon jams (cleared by the normal jam rules)
 *   openTopped()                     — the vehicle gains the Open-Topped trait
 *   turretBreach()                   — every later turret hit counts as a rear hit
 *   explode()                        — the vehicle explodes (destroyed; crew 2d10+18 X, 2d10 m radius 1d10+6 X)
 *   ifCriticalLimit(n, then, else)   — fortification destroyed at `n` Critical Damage per its profile
 */
const fault = (key) => ({ type: "fault", key });
const vStatus = (key) => ({ type: "vStatus", key });
const armour = (mode, amount, facing = "hit") => ({ type: "armour", mode, amount, facing });
const weaponPenalty = (value, duration) => ({ type: "weaponPenalty", value, duration });
const jam = () => ({ type: "jam" });
const openTopped = () => ({ type: "openTopped" });
const turretBreach = () => ({ type: "turretBreach" });
const explode = () => ({ type: "explode" });
const ifCriticalLimit = (limit, then, otherwise) => ({ type: "ifCriticalLimit", limit, then, otherwise });

export const VEHICLE_CRITICAL_EFFECTS = Object.freeze({
  /* Table 8-25 — Weapon */
  "vehicle-crit-weapon": [
    [extra()],
    [jam()],
    [weaponPenalty(-10, d("1d5"))],
    [fault("weaponLocked"), extra()],
    [fault("weaponDisabled")],
    [fault("targetingDestroyed")],
    [extra()],
    [fault("weaponDestroyed"), extra()],
    [fault("weaponDestroyed"), extra()],
    [explode()]
  ],
  /* Table 8-26 — Motive Systems */
  "vehicle-crit-motiveSystems": [
    [extra()],
    [extra()],
    [fault("motiveImpaired")],
    [extra()],
    [vStatus("outOfControl"), extra()],
    [fault("motiveCrippled"), extra()],
    [extra()],
    [fault("motiveDestroyed"), extra()],
    [fault("motiveDestroyed"), vStatus("onFire"), extra()],
    [fault("motiveDestroyed"), extra()]
  ],
  /* Table 8-27 — Turret */
  "vehicle-crit-turret": [
    [extra()],
    [jam()],
    [weaponPenalty(-10, d("1d5"))],
    [fault("turretLocked")],
    [fault("weaponDisabled"), extra()],
    [fault("targetingDestroyed")],
    [turretBreach(), openTopped(), extra()],
    [fault("weaponDestroyed"), fault("turretLocked"), vStatus("onFire")],
    [fault("weaponDestroyed"), fault("turretLocked"), vStatus("onFire"), extra()],
    [explode(), extra()]
  ],
  /* Table 8-28 — Hull */
  "vehicle-crit-hull": [
    [extra()],
    [extra()],
    [weaponPenalty(-10, d(1)), extra()],
    [extra()],
    [armour("reduce", "1d10", "hit")],
    [extra()],
    [armour("halve", 0, "hit"), openTopped(), extra()],
    [armour("halve", 0, "hit"), openTopped(), vStatus("onFire"), extra()],
    [fault("vehicleDestroyed"), extra()],
    [explode()]
  ],
  /* «Дополнения» Table 3-3 — Critical hits against fortifications (15 rows) */
  "crit-fortification": [
    [],
    [extra()],
    [extra()],
    [extra()],
    [ifCriticalLimit(5, [fault("vehicleDestroyed")], [armour("reduce", "1d5", "all")])],
    [extra()],
    [vStatus("onFire"), extra()],
    [extra()],
    [armour("reduce", "1d5", "all"), extra()],
    [ifCriticalLimit(10, [fault("vehicleDestroyed"), extra()], [vStatus("onFire"), extra()]), armour("reduce", "1d10", "all")],
    [armour("reduce", "1d10", "all"), extra()],
    [extra()],
    [armour("reduce", "2d10", "all"), extra()],
    [fault("vehicleDestroyed"), fault("weaponDestroyed"), extra()],
    [fault("vehicleDestroyed"), extra()]
  ]
});
