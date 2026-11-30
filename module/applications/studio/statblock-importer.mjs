const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

const CHAR_ORDER = ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"];

/**
 * Pure d100 Statblock Text Parser (`Only War`, `Dark Heresy 2e`, `Enemies of the Imperium`, `Black Crusade`, `Deathwatch`, `Rogue Trader`).
 * Parses Russian or English statblocks into ready-to-create Actor (`npc` or `vehicle`) + embedded Weapon data!
 */
export function parseD100Statblock(rawText = "") {
  const text = String(rawText || "").trim();
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const name = lines[0] || "Неизвестный противник";

  // Detect Vehicle if Structural Integrity / Корпус / Броня Лоб/Борт/Корма present
  const isVehicle = /структурн.*прочност|structural integrity|лоб\s*\/\s*борт|front\s*\/\s*side/i.test(text);
  if (isVehicle) {
    const siMatch = text.match(/(?:структурн.*прочност|structural integrity|сп|si)\s*[:—]?\s*(\d+)/i);
    const armMatch = text.match(/(?:броня|armou?r).*?(\d+)\s*\/\s*(\d+)\s*\/\s*(\d+)/i);
    const si = siMatch ? Number(siMatch[1]) : 30;
    return {
      documentType: "Actor",
      actorType: "vehicle",
      data: {
        name,
        type: "vehicle",
        system: {
          structuralIntegrity: { value: si, max: si, critical: 0 },
          armour: {
            front: armMatch ? Number(armMatch[1]) : 25,
            side: armMatch ? Number(armMatch[2]) : 18,
            rear: armMatch ? Number(armMatch[3]) : 12
          }
        }
      }
    };
  }

  // Extract 9 Characteristics row (9 two-digit numbers in sequence or labeled)
  const characteristics = {};
  const nineNums = text.match(/\b(\d{2})\s+(\d{2})\s+(\d{2})\s+(\d{2})\s+(\d{2})\s+(\d{2})\s+(\d{2})\s+(\d{2})\s+(\d{2})\b/);
  for (let i = 0; i < CHAR_ORDER.length; i += 1) {
    const key = CHAR_ORDER[i];
    characteristics[key] = { base: nineNums ? Number(nineNums[i + 1]) : 35, advance: 0, modifier: 0, unnatural: 0 };
  }

  const woundsMatch = text.match(/(?:раны|оз|wounds)\s*[:—]?\s*(\d+)/i);
  const wounds = woundsMatch ? Number(woundsMatch[1]) : 14;
  const apMatch = text.match(/(?:броня|armou?r)\s*[:—]?\s*[^\n]*?(\d+)/i);
  const simpleAp = apMatch ? Number(apMatch[1]) : 4;

  // Parse Weapon lines matching `1d10+X` / `1к10+X`
  const items = [];
  const wpnRegex = /([^\n:;]+?)\s*\(([^)]*?\d+[dк]10[^)]*)\)/gi;
  let m;
  while ((m = wpnRegex.exec(text)) !== null) {
    const wName = m[1].replace(/^оружие\s*[:—]?\s*/i, "").trim();
    const spec = m[2];
    const dmgM = spec.match(/(\d+[dк]10(?:\s*[+-]\s*\d+)?)/i);
    const penM = spec.match(/(?:бб|pen)\s*(\d+)/i);
    const rngM = spec.match(/(\d+)\s*(?:м|m)\b/i);
    const formula = dmgM ? dmgM[1].replace(/к/gi, "d").replace(/\s+/g, "") : "1d10+3";
    const isMelee = !rngM || /рукопаш|melee/i.test(spec);
    items.push({
      name: wName || "Трофейное оружие",
      type: "weapon",
      system: {
        weaponClass: isMelee ? "melee" : "basic",
        range: rngM ? Number(rngM[1]) : 0,
        damage: { formula, type: /э\b|e\b|энерг/i.test(spec) ? "energy" : "impact" },
        penetration: penM ? Number(penM[1]) : 0,
        equipped: true
      }
    });
  }

  return {
    documentType: "Actor",
    actorType: "npc",
    data: {
      name,
      type: "npc",
      system: {
        classification: "troop",
        characteristics,
        wounds: { value: wounds, max: wounds, critical: 0 },
        customArmour: { mode: "simple", simple: simpleAp },
        notes: `<p>${lines.slice(1).join("<br>")}</p>`
      },
      items
    }
  };
}

export default class StatblockImporterApp extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "ow-statblock-importer",
    classes: ["only-war", "ow-sheet", "ow-studio-app"],
    tag: "div",
    position: { width: 680, height: 540 },
    window: {
      icon: "fa-solid fa-file-import",
      title: "ONLY_WAR.Studio.importerTitle",
      resizable: true
    },
    actions: {
      importStatblock: StatblockImporterApp.#onImportStatblock
    }
  };

  static PARTS = {
    main: { template: "systems/only-war/templates/studio/statblock-importer.hbs" }
  };

  static async #onImportStatblock() {
    const raw = this.element?.querySelector("[name='statblockText']")?.value || "";
    if (!raw.trim()) return;
    const parsed = parseD100Statblock(raw);
    const created = await Actor.implementation.create(parsed.data);
    created?.sheet?.render({ force: true });
    this.close();
  }
}
