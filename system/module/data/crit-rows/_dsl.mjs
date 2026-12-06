/**
 * Краткая запись эффектов построчных карточек CRIT-* (словарь OW-COMBAT-CRITICAL п. 5).
 * `limb: 'hit'` — конечность попадания, подставляется по зоне (`bindLimb` в crit-rows.mjs).
 * Кости — строки вида «1к10», «2к5+1» (бросаются при наложении, `rollEffectDice`).
 */

/** @internal */ export const r = (n) => ({ rounds: n });
/** @internal */ export const h = (n) => ({ hours: n });
/** @internal */ export const T = (mod = 0) => ({ char: "t", mod });
/** @internal */ export const AG = (mod = 0) => ({ char: "ag", mod });
/** @internal */ export const WP = (mod = 0) => ({ char: "wp", mod });

/** @internal */ export const fatigue = (amount) => ({ kind: "fatigue", amount });
/** @internal */ export const stun = (duration) => ({ kind: "stun", duration });
/** @internal */ export const prone = () => ({ kind: "prone" });
/** @internal */ export const bleeding = () => ({ kind: "bleeding" });
/** @internal */ export const blind = (duration) => ({ kind: "blind", duration });
/** @internal */ export const deaf = (duration) => ({ kind: "deaf", duration });
/** @internal */ export const death = () => ({ kind: "death" });
/** @internal */ export const ignite = (test = AG()) => ({ kind: "ignite", test });
/** @internal */ export const unconscious = (duration = { minutes: 10 }) => ({ kind: "unconscious", duration });
/** @internal */ export const limbUseless = (duration) => ({ kind: "limbUseless", limb: "hit", duration });
/** @internal */ export const limbBroken = (duration = "untilHealed") => ({ kind: "limbBroken", limb: "hit", duration });
/** @internal */ export const amputation = (part, limb = "hit") => ({ kind: "amputation", part, limb });
/** @internal */ export const limbLossTest = (part, mod = 0, onSuccess = []) => ({ kind: "limbLossTest", part, limb: "hit", mod, onSuccess });
/** @internal */ export const charDamage = (char, amount) => ({ kind: "charDamage", char, amount });
/** @internal */ export const charLoss = (char, amount) => ({ kind: "charLoss", char, amount });
/** @internal */ export const charHalve = (chars, duration) => ({ kind: "charHalve", chars, duration });
/** @internal */ export const testPenalty = (scope, value, duration, extra = {}) => ({ kind: "testPenalty", scope, value, duration, ...extra });
/** @internal */ export const singleHalf = () => ({ kind: "actionLimit", limit: "singleHalf", duration: "nextTurn" });
/** @internal */ export const move = (mode, duration) => ({ kind: "move", mode, duration });
/** @internal */ export const knockback = (metres, direction) => ({ kind: "knockback", metres, direction });
/** @internal */ export const dropItem = (what = { hand: "hit" }) => ({ kind: "dropItem", ...what });
/** @internal */ export const narrative = (text) => ({ kind: "narrative", text });
/** @internal */ export const area = (params) => ({ kind: "area", ...params });
/** @internal */ export const hazard = (params) => ({ kind: "hazard", ...params });

/** «Тест или …»: провал — `onFail`, успех — `onSuccess`. @internal */
export const test = (t, onFail, onSuccess = []) => ({ kind: "testOrElse", test: t, onFail, onSuccess });
/** Условие состояния мира / выбора (`when`, словарь CRITICAL п. 5): `cond` — id условия. @internal */
export const when = (cond, onTrue, onFalse = []) => ({ kind: "when", cond, onTrue, onFalse });
/** @internal */
export const chance = (pct, effects, extra = {}) => ({ kind: "chance", pct, per: "once", effects, ...extra });

/** Детонация боеприпасов (CRIT-EXPLOSIVE п. 0): только если нёс боеприпасы; обычные попадания по каждому в радиусе. @internal */
export const ammoBlast = (damage, radius) =>
  when("carriesAmmo", [area({ what: "ammoBlast", damage, damageType: "impact", radius, who: "everyoneInRadius" })]);
/** «Гранаты или ракеты взрываются» — по своему профилю, центр — тело. @internal */
export const grenadesBlast = (delay = "immediate") =>
  when("carriesGrenades", [area({ what: "grenadesBlast", profile: "own", centre: "body", delay })]);

/** Маркер «происходит описанное выше». @internal */
export const PREV = Object.freeze({ kind: "includesPrevious" });
