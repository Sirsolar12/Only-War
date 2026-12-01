/**
 * Foundry VTT v14 Scene Regions integration for Only War area-of-effect weapons & powers.
 * Replaces removed MeasuredTemplate with interactive `canvas.regions.placeRegion(...)`.
 */

/**
 * Place an interactive Blast / Smoke circle or Spray 30° cone Region on the active Scene,
 * then automatically target all Tokens inside the placed Region.
 *
 * @param {object} options
 * @param {"circle"|"cone"} [options.shapeType="circle"]
 * @param {number} [options.radiusMeters=3]
 * @param {number} [options.angle=30]
 * @param {string} [options.label="Only War AoE"]
 * @param {string} [options.color]
 * @param {boolean} [options.autoTarget=true]
 * @returns {Promise<RegionDocument|null>}
 */
export async function placeAreaRegion({
  shapeType = "circle",
  radiusMeters = 3,
  angle = 30,
  label = "Only War AoE",
  color = null,
  autoTarget = true
} = {}) {
  if (!globalThis.canvas?.ready || !canvas.regions) {
    ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.noActiveScene"));
    return null;
  }

  const pxPerMeter = canvas.dimensions.distancePixels || (canvas.dimensions.size / (canvas.dimensions.distance || 1));
  const pixelRadius = Math.max(1, Number(radiusMeters || 1)) * pxPerMeter;

  const shape = shapeType === "cone"
    ? {
        type: "cone",
        x: 0,
        y: 0,
        radius: pixelRadius,
        angle: Number(angle || 30),
        rotation: 0,
        curvature: "round",
        gridBased: true
      }
    : {
        type: "circle",
        x: 0,
        y: 0,
        radius: pixelRadius,
        gridBased: true
      };

  const regionData = {
    name: label,
    shapes: [shape],
    color: color || game.user?.color || "#c59b38",
    restriction: { enabled: false },
    levels: canvas.level ? [canvas.level.id] : [],
    highlightMode: "coverage",
    displayMeasurements: true,
    visibility: CONST.REGION_VISIBILITY.ALWAYS,
    ownership: {
      [game.user.id]: CONST.DOCUMENT_OWNERSHIP_LEVELS.OWNER
    },
    flags: {
      "only-war": {
        temporaryTemplate: true,
        shapeType,
        radiusMeters
      }
    }
  };

  const regionDoc = await canvas.regions.placeRegion(regionData, {
    create: true,
    attachToToken: false
  });

  if (regionDoc && autoTarget && canvas.tokens) {
    const insideTokenIds = [...(regionDoc.tokens ?? [])].map(tDoc => tDoc.id);
    if (insideTokenIds.length > 0) {
      canvas.tokens.setTargets(insideTokenIds, { mode: "replace" });
    }
  }

  return regionDoc;
}
