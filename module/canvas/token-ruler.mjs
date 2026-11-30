/**
 * Stage 11 — Colored Tactical Movement Ruler (`OnlyWarTokenRuler` & pure segment calculator).
 * Colors Foundry VTT v14 Token drag waypoints by Only War Action Economy:
 * - Green (`#22c55e`): <= Half Move
 * - Yellow (`#eab308`): <= Full Move
 * - Orange (`#f97316`): <= Charge
 * - Red (`#ef4444`): <= Run
 * - Grey (`#6b7280`): Exceeded maximum tactical movement!
 */

export const RULER_COLORS = Object.freeze({
  half: 0x22c55e,
  full: 0xeab308,
  charge: 0xf97316,
  run: 0xef4444,
  exceeded: 0x6b7280
});

/**
 * Pure movement bracket & color evaluator (testable in headless Node and used by `OnlyWarTokenRuler`).
 */
export function evaluateTacticalMovementSegment(distanceMeters = 0, actor = null) {
  const d = Math.max(0, Number(distanceMeters || 0));
  if (!actor) {
    return { bracket: "half", color: RULER_COLORS.half };
  }

  // Vehicles & Aircraft use Speed bands (`tactical`, `cruising`, `2 * cruising` Flat-Out)
  if (actor.type === "vehicle") {
    if (actor.system?.status?.immobilised) {
      return { bracket: d === 0 ? "half" : "exceeded", color: d === 0 ? RULER_COLORS.half : RULER_COLORS.exceeded };
    }
    const tac = Math.max(1, Number(actor.system?.speed?.tactical ?? 15));
    const cruise = Math.max(tac, Number(actor.system?.speed?.cruising ?? tac * 2));
    if (d <= tac) return { bracket: "half", color: RULER_COLORS.half };
    if (d <= cruise) return { bracket: "full", color: RULER_COLORS.full };
    if (d <= cruise * 1.5) return { bracket: "charge", color: RULER_COLORS.charge };
    if (d <= cruise * 2) return { bracket: "run", color: RULER_COLORS.run };
    return { bracket: "exceeded", color: RULER_COLORS.exceeded };
  }

  // Creatures (Character & NPC)
  const mov = actor.system?.movement ?? { half: 3, full: 6, charge: 9, run: 18 };
  const isProne = Boolean(actor.statuses?.has?.("prone"));
  const effHalf = isProne ? Math.max(1, Math.floor(mov.half / 2)) : mov.half;
  const effFull = isProne ? Math.max(1, mov.half) : mov.full;
  const effCharge = isProne ? effFull : mov.charge;
  const effRun = isProne ? effFull : mov.run;

  if (d <= effHalf) return { bracket: "half", color: RULER_COLORS.half };
  if (d <= effFull) return { bracket: "full", color: RULER_COLORS.full };
  if (d <= effCharge) return { bracket: "charge", color: RULER_COLORS.charge };
  if (d <= effRun) return { bracket: "run", color: RULER_COLORS.run };
  return { bracket: "exceeded", color: RULER_COLORS.exceeded };
}

/**
 * Register native Foundry VTT v14 `OnlyWarTokenRuler` on `CONFIG.Token.rulerClass` when running in browser canvas.
 */
export function registerOnlyWarTokenRuler() {
  const BaseTokenRuler = globalThis.foundry?.canvas?.placeables?.tokens?.TokenRuler;
  if (!BaseTokenRuler || !globalThis.CONFIG?.Token) return;

  class OnlyWarTokenRuler extends BaseTokenRuler {
    _getSegmentStyle(waypoint) {
      const style = super._getSegmentStyle(waypoint);
      const dist = waypoint?.measurement?.cost ?? waypoint?.measurement?.distance ?? 0;
      const seg = evaluateTacticalMovementSegment(dist, this.token?.actor);
      style.color = seg.color;
      return style;
    }
  }

  CONFIG.Token.rulerClass = OnlyWarTokenRuler;
}
