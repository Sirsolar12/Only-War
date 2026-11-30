import { placeAreaRegion } from "./regions.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Stage 11 — 3-Scale `Tactica Imperialis` Cartography Suite (`tactica-cartography.mjs`):
 * - Scale 1: Sector/Planet Theatre Control % & Supply Line Logistics modifiers;
 * - Scale 2: Operational Staff Map Markers, Frontline/Attack Vector March & Flight Time Calculator, Hololith Mode;
 * - Scale 3: Engineer Destructible Cover/Hazard Brush & 1-Click Procedural `Quick Skirmish Generator` (7 Biomes)!
 */

export const SKIRMISH_BIOMES = Object.freeze({
  noMansLand: {
    label: "Окопы ничейной земли",
    coverCount: 5,
    coverAp: 8,
    coverLabel: "Бруствер из мешков с песком (8 ОБ)",
    hazardCount: 3,
    hazardLabel: "Воронка / Минное поле",
    color: "#ca8a04"
  },
  hiveRuins: {
    label: "Руины города-улья",
    coverCount: 6,
    coverAp: 16,
    coverLabel: "Обломки рокрита (16 ОБ)",
    hazardCount: 2,
    hazardLabel: "Завал арматуры",
    color: "#64748b"
  },
  manufactorum: {
    label: "Цех Мануфакторума",
    coverCount: 5,
    coverAp: 16,
    coverLabel: "Станина пресса (16 ОБ)",
    hazardCount: 3,
    hazardLabel: "Пожар прометия",
    color: "#ea580c"
  },
  forestRoad: {
    label: "Лесная дорога",
    coverCount: 5,
    coverAp: 4,
    coverLabel: "Поваленные стволы (4 ОБ)",
    hazardCount: 2,
    hazardLabel: "Бурелом",
    color: "#16a34a"
  },
  jungleDeathworld: {
    label: "Джунгли мира смерти",
    coverCount: 6,
    coverAp: 4,
    coverLabel: "Хищные заросли (4 ОБ)",
    hazardCount: 4,
    hazardLabel: "Ядовитые споры",
    color: "#15803d"
  },
  landingPad: {
    label: "Посадочная площадка «Валькирии»",
    coverCount: 4,
    coverAp: 16,
    coverLabel: "Топливный контейнер (16 ОБ)",
    hazardCount: 2,
    hazardLabel: "Бочки прометия",
    color: "#0284c7"
  },
  zoneMortalis: {
    label: "Коридоры Зоны Морталис",
    coverCount: 6,
    coverAp: 32,
    coverLabel: "Бронепереборка (32 ОБ)",
    hazardCount: 2,
    hazardLabel: "Прорыв паропровода",
    color: "#475569"
  }
});

/**
 * Scale 1: Compute Theatre Control % & Regimental Logistics Modifier from Sector/Front Control Zones!
 */
export function computeTheatreControlSummary(zones = []) {
  if (!zones.length) {
    return { imperialControlPct: 50, logisticsModifier: 0 };
  }
  let impWeight = 0;
  let totalWeight = 0;
  for (const z of zones) {
    const w = Math.max(1, Number(z.strategicValue ?? 1));
    totalWeight += w;
    if (z.controller === "imperium") impWeight += w;
  }
  const pct = Math.round((impWeight / totalWeight) * 100);
  const logisticsModifier = pct >= 70 ? 15 : (pct >= 50 ? 5 : (pct >= 30 ? -10 : -20));
  return { imperialControlPct: pct, logisticsModifier };
}

/**
 * Scale 2: Compute Operational Vector Distance (km) & Infantry / Armour / Aircraft Transit Hours!
 */
export function computeOperationalTransit({ distanceKm = 24, mode = "infantry", terrainFactor = 1.0 } = {}) {
  const speedsKmH = {
    infantry: 4,
    chimeraColumn: 35,
    valkyrieSortie: 280
  };
  const baseSpeed = (speedsKmH[mode] ?? 4) * Math.max(0.25, terrainFactor);
  const hours = Math.round((distanceKm / baseSpeed) * 10) / 10;
  return { distanceKm, speedKmH: baseSpeed, hours };
}

/**
 * Scale 3: Generate deterministic/seeded Skirmish Map Region descriptors for any of the 7 Biomes!
 */
export function generateSkirmishLayout({
  biomeKey = "noMansLand",
  sceneWidth = 2400,
  sceneHeight = 1600,
  density = 1.0
} = {}) {
  const biome = SKIRMISH_BIOMES[biomeKey] ?? SKIRMISH_BIOMES.noMansLand;
  const coverTotal = Math.max(2, Math.round(biome.coverCount * density));
  const hazardTotal = Math.max(1, Math.round(biome.hazardCount * density));

  const regions = [];
  // Deployment zones (West: Astra Militarum LZ, East: Enemy Front)
  regions.push({
    kind: "deployment",
    label: "LZ: Рубеж развёртывания Гвардии",
    x: Math.round(sceneWidth * 0.15),
    y: Math.round(sceneHeight * 0.5),
    radiusMeters: 8,
    color: "#2563eb"
  });
  regions.push({
    kind: "objective",
    label: "OBJ: Ключевая высота Аквила",
    x: Math.round(sceneWidth * 0.5),
    y: Math.round(sceneHeight * 0.5),
    radiusMeters: 6,
    color: "#eab308"
  });

  for (let i = 0; i < coverTotal; i += 1) {
    regions.push({
      kind: "cover",
      label: biome.coverLabel,
      coverAp: biome.coverAp,
      x: Math.round(sceneWidth * (0.28 + ((i * 17) % 45) / 100)),
      y: Math.round(sceneHeight * (0.2 + ((i * 29) % 60) / 100)),
      radiusMeters: 4,
      color: biome.color
    });
  }

  for (let j = 0; j < hazardTotal; j += 1) {
    regions.push({
      kind: "hazard",
      label: biome.hazardLabel,
      x: Math.round(sceneWidth * (0.4 + ((j * 23) % 35) / 100)),
      y: Math.round(sceneHeight * (0.25 + ((j * 31) % 50) / 100)),
      radiusMeters: 5,
      color: "#dc2626"
    });
  }

  return { biomeKey, biomeLabel: biome.label, regions };
}

export default class TacticaCartographyApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.hololithActive = false;
  }

  static DEFAULT_OPTIONS = {
    id: "ow-tactica-cartography",
    classes: ["only-war", "ow-sheet", "ow-cartography-app"],
    tag: "div",
    position: { width: 780, height: 660 },
    window: {
      icon: "fa-solid fa-compass-drafting",
      title: "ONLY_WAR.Cartography.title",
      resizable: true
    },
    actions: {
      toggleHololith: TacticaCartographyApp.#onToggleHololith,
      stampEngineerBrush: TacticaCartographyApp.#onStampEngineerBrush,
      runSkirmishGenerator: TacticaCartographyApp.#onRunSkirmishGenerator
    }
  };

  static PARTS = {
    main: {
      template: "systems/only-war/templates/gm/tactica-cartography.hbs",
      scrollable: [""]
    }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.biomes = Object.entries(SKIRMISH_BIOMES).map(([key, b]) => ({ key, ...b }));
    context.hololithActive = this.hololithActive;
    return context;
  }

  static #onToggleHololith() {
    this.hololithActive = !this.hololithActive;
    document?.body?.classList?.toggle("ow-hololith-mode", this.hololithActive);
    this.render();
  }

  static async #onStampEngineerBrush(_event, target) {
    const preset = target.dataset.preset || "sandbags";
    const map = {
      sandbags: { label: "Мешки с песком (8 ОБ)", radiusMeters: 4, color: "#ca8a04" },
      rockrete: { label: "Стена рокрита (16 ОБ)", radiusMeters: 4, color: "#64748b" },
      bunker: { label: "ДОТ (32 ОБ)", radiusMeters: 6, color: "#334155" },
      wire: { label: "Колючая проволока (Трудная местность)", radiusMeters: 5, color: "#78716c" },
      promethiumBarrel: { label: "Бочки с прометием (Взрывоопасно!)", radiusMeters: 3, color: "#ea580c" }
    };
    const p = map[preset] ?? map.sandbags;
    await placeAreaRegion({
      shapeType: "circle",
      radiusMeters: p.radiusMeters,
      color: p.color,
      label: p.label
    });
  }

  static async #onRunSkirmishGenerator() {
    const biomeKey = this.element?.querySelector("[name='biomeKey']")?.value || "noMansLand";
    const w = globalThis.canvas?.dimensions?.width || 2400;
    const h = globalThis.canvas?.dimensions?.height || 1600;
    const layout = generateSkirmishLayout({ biomeKey, sceneWidth: w, sceneHeight: h });

    for (const r of layout.regions) {
      await placeAreaRegion({
        shapeType: "circle",
        radiusMeters: r.radiusMeters,
        origin: { x: r.x, y: r.y },
        color: r.color,
        label: r.label
      });
    }
    ui?.notifications?.info(`${layout.biomeLabel}: +${layout.regions.length} Scene Regions!`);
  }
}
