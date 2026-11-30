import { computeCohesionAndCommandRadii } from "../helpers/trait-order-automation.mjs";

/**
 * Stage 11 — Tactical Cohesion (`10m`) & Command/Vox (`10 * FelB m`) Aura Rings on Foundry Canvas.
 */
export function computeAuraPixelRadii(actor, { gridSize = 100, gridDistance = 2 } = {}) {
  const radii = computeCohesionAndCommandRadii(actor);
  const pxPerMeter = gridSize / Math.max(0.1, gridDistance);
  return {
    cohesionMeters: radii.cohesionMeters,
    commandMeters: radii.commandMeters,
    cohesionPx: Math.round(radii.cohesionMeters * pxPerMeter),
    commandPx: Math.round(radii.commandMeters * pxPerMeter)
  };
}

export function toggleTokenTacticalAuras(token) {
  if (!token || !globalThis.PIXI) return false;
  if (token._owAuraGraphic) {
    token._owAuraGraphic.destroy();
    token._owAuraGraphic = null;
    return false;
  }

  const g = new PIXI.Graphics();
  const px = computeAuraPixelRadii(token.actor, {
    gridSize: globalThis.canvas?.grid?.size || 100,
    gridDistance: globalThis.canvas?.scene?.grid?.distance || 2
  });

  const cx = (token.w ?? 100) / 2;
  const cy = (token.h ?? 100) / 2;

  // 10m Cohesion Ring (Imperial Gold)
  g.lineStyle(2, 0xd4af37, 0.75);
  g.drawCircle(cx, cy, px.cohesionPx);

  // Command / Vox Ring (Tactical Cyan)
  if (px.commandPx > px.cohesionPx) {
    g.lineStyle(2, 0x38bdf8, 0.55);
    g.drawCircle(cx, cy, px.commandPx);
  }

  token.addChild(g);
  token._owAuraGraphic = g;
  return true;
}
