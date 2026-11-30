import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { buildOrderEffectChanges } from "../module/helpers/trait-order-automation.mjs";

const ROOT = process.cwd();
const ICONS_DIR = path.join(ROOT, "assets", "icons");
fs.mkdirSync(ICONS_DIR, { recursive: true });

function makeId16(seed) {
  const hex = crypto.createHash("sha256").update(seed).digest("hex");
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let i = 0; i < 16; i += 1) {
    const byte = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    out += chars[byte % chars.length];
  }
  return out;
}

/**
 * 24 Bespoke Grimdark Imperial Guard / Cogitator Vector SVG Icons (`#0f1412` obsidian bg, `#d4af37` Imperial gold / brass & crimson accents).
 */
const SVG_SPECS = {
  "lasgun.svg": `<path d="M8 34h32l8-6h8v6h-6l-4 6H28l-4 8h-6l2-8H8z" fill="#d4af37"/><rect x="14" y="28" width="18" height="4" fill="#ef4444"/>`,
  "bolter.svg": `<rect x="10" y="24" width="38" height="14" rx="2" fill="#d4af37"/><path d="M24 38l-3 14h9l2-14zm24-11h8v7h-8z" fill="#b91c1c"/>`,
  "plasma.svg": `<rect x="8" y="25" width="42" height="12" rx="3" fill="#94a3b8"/><path d="M18 23h20v16H18z" fill="#38bdf8"/><circle cx="52" cy="31" r="5" fill="#38bdf8"/>`,
  "chainsword.svg": `<path d="M12 52L46 18l6-2-2 6-34 34z" fill="#d4af37"/><path d="M10 48l6 6-6 4z" fill="#b91c1c"/><path d="M20 40l24-24" stroke="#ef4444" stroke-width="3" stroke-dasharray="3 2"/>`,
  "flak-armour.svg": `<path d="M20 10h24l8 10-6 10v22H18V30l-6-10z" fill="#4d5d53" stroke="#d4af37" stroke-width="2.5"/><path d="M26 24h12l-6 8z" fill="#d4af37"/>`,
  "ammunition.svg": `<rect x="14" y="22" width="8" height="28" rx="2" fill="#d4af37"/><path d="M14 22l4-10 4 10z" fill="#b91c1c"/><rect x="28" y="22" width="8" height="28" rx="2" fill="#d4af37"/><path d="M28 22l4-10 4 10z" fill="#b91c1c"/><rect x="42" y="22" width="8" height="28" rx="2" fill="#d4af37"/><path d="M42 22l4-10 4 10z" fill="#b91c1c"/>`,
  "medikit-chem.svg": `<rect x="12" y="16" width="40" height="32" rx="4" fill="#1e293b" stroke="#d4af37" stroke-width="2.5"/><path d="M29 22h6v7h7v6h-7v7h-6v-7h-7v-6h7z" fill="#ef4444"/>`,
  "bionics.svg": `<circle cx="32" cy="32" r="14" fill="none" stroke="#d4af37" stroke-width="4" stroke-dasharray="6 3"/><circle cx="32" cy="32" r="6" fill="#ef4444"/>`,
  "weapon-mod.svg": `<circle cx="32" cy="32" r="18" fill="none" stroke="#38bdf8" stroke-width="2.5"/><path d="M32 8v48M8 32h48" stroke="#d4af37" stroke-width="2"/>`,
  "skill-cog.svg": `<circle cx="32" cy="32" r="16" fill="none" stroke="#d4af37" stroke-width="5" stroke-dasharray="7 4"/><circle cx="32" cy="32" r="7" fill="#d4af37"/>`,
  "talent-aquila.svg": `<path d="M6 22h22l4-8 4 8h22l-10 10h10l-14 10 6 10-18-8-18 8 6-10-14-10h10z" fill="#d4af37"/>`,
  "trait-skull.svg": `<path d="M20 26a12 12 0 1124 0c0 6-3 10-5 13v7H25v-7c-2-3-5-7-5-13z" fill="#cbd5e1"/><circle cx="27" cy="27" r="3" fill="#0f172a"/><circle cx="37" cy="27" r="3" fill="#0f172a"/>`,
  "order-vox.svg": `<path d="M22 48h20l-4-24H26z" fill="#d4af37"/><circle cx="32" cy="18" r="5" fill="#ef4444"/><path d="M16 14a20 20 0 000 16M48 14a20 20 0 010 16" fill="none" stroke="#38bdf8" stroke-width="2.5"/>`,
  "psykana-eye.svg": `<path d="M8 32c7-12 16-16 24-16s17 4 24 16c-7 12-16 16-24 16S15 44 8 32z" fill="none" stroke="#a855f7" stroke-width="3"/><circle cx="32" cy="32" r="7" fill="#d4af37"/>`,
  "specialty-star.svg": `<polygon points="32,8 38,24 56,24 41,35 46,52 32,42 18,52 23,35 8,24 26,24" fill="#d4af37" stroke="#b91c1c" stroke-width="2"/>`,
  "regiment-banner.svg": `<path d="M16 10h32v38l-16-10-16 10z" fill="#991b1b" stroke="#d4af37" stroke-width="2.5"/><circle cx="32" cy="25" r="6" fill="#d4af37"/>`,
  "injury-blood.svg": `<path d="M32 10c8 12 14 20 14 28a14 14 0 11-28 0c0-8 6-16 14-28z" fill="#dc2626" stroke="#d4af37" stroke-width="2"/>`,
  "guardsman.svg": `<path d="M18 26c0-9 6-14 14-14s14 5 14 14l4 6H14z" fill="#4d5d53" stroke="#d4af37" stroke-width="2"/><rect x="22" y="34" width="20" height="16" rx="4" fill="#cbd5e1"/>`,
  "adversary.svg": `<polygon points="32,8 54,32 32,56 10,32" fill="#7f1d1d" stroke="#d4af37" stroke-width="2.5"/><circle cx="32" cy="32" r="7" fill="#ef4444"/>`,
  "tank-chimera.svg": `<rect x="10" y="32" width="44" height="16" rx="4" fill="#4d5d53" stroke="#d4af37" stroke-width="2"/><rect x="20" y="22" width="18" height="10" fill="#64748b"/><rect x="38" y="25" width="18" height="4" fill="#d4af37"/>`,
  "aircraft-valkyrie.svg": `<path d="M32 8l6 18 20 8-20 4-4 16h-4l-4-16-20-4 20-8z" fill="#94a3b8" stroke="#d4af37" stroke-width="2"/>`,
  "fortification-bunker.svg": `<path d="M8 48l6-24h36l6 24z" fill="#475569" stroke="#d4af37" stroke-width="2.5"/><rect x="22" y="32" width="20" height="6" fill="#0f172a"/>`,
  "rolltable-tarot.svg": `<rect x="16" y="8" width="32" height="48" rx="4" fill="#1e1b4b" stroke="#d4af37" stroke-width="2.5"/><polygon points="32,18 40,32 32,46 24,32" fill="#d4af37"/>`,
  "journal-tactica.svg": `<rect x="14" y="10" width="36" height="44" rx="3" fill="#3f2e21" stroke="#d4af37" stroke-width="2.5"/><path d="M22 22h20M22 30h20M22 38h14" stroke="#d4af37" stroke-width="2.5"/>`
};

for (const [filename, inner] of Object.entries(SVG_SPECS)) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><rect x="2" y="2" width="60" height="60" rx="8" fill="#0f1412" stroke="#5c4d26" stroke-width="2"/>${inner}</svg>\n`;
  fs.writeFileSync(path.join(ICONS_DIR, filename), svg, "utf8");
}

function resolveDocIcon(doc, packType) {
  const base = "systems/only-war/assets/icons";
  if (packType === "RollTable") return `${base}/rolltable-tarot.svg`;
  if (packType === "JournalEntry") return `${base}/journal-tactica.svg`;
  if (packType === "Actor") {
    if (doc.type === "vehicle") {
      if (doc.system?.category === "aircraft") return `${base}/aircraft-valkyrie.svg`;
      if (doc.system?.category === "fortification") return `${base}/fortification-bunker.svg`;
      return `${base}/tank-chimera.svg`;
    }
    if (doc.type === "character") return `${base}/guardsman.svg`;
    return `${base}/adversary.svg`;
  }
  switch (doc.type) {
    case "weapon": {
      if (doc.system?.weaponClass === "melee") return `${base}/chainsword.svg`;
      const grp = doc.system?.weaponGroup || "";
      if (grp === "plasma" || grp === "melta") return `${base}/plasma.svg`;
      if (grp === "bolt" || grp === "sp" || grp === "launcher") return `${base}/bolter.svg`;
      return `${base}/lasgun.svg`;
    }
    case "armour": return `${base}/flak-armour.svg`;
    case "ammunition": return `${base}/ammunition.svg`;
    case "gear": return `${base}/medikit-chem.svg`;
    case "cybernetic": return `${base}/bionics.svg`;
    case "modification": return `${base}/weapon-mod.svg`;
    case "skill": return `${base}/skill-cog.svg`;
    case "talent": return `${base}/talent-aquila.svg`;
    case "trait": return `${base}/trait-skull.svg`;
    case "order": return `${base}/order-vox.svg`;
    case "psychicPower": return `${base}/psykana-eye.svg`;
    case "specialty": return `${base}/specialty-star.svg`;
    case "regimentOption": return `${base}/regiment-banner.svg`;
    case "injury": return `${base}/injury-blood.svg`;
    default: return `${base}/talent-aquila.svg`;
  }
}

function buildPresetEffectsForItem(doc) {
  const now = 1764500000000;
  const makeEf = (name, changes, disabled = false) => {
    const efId = makeId16(`ef:${doc._id}:${name}`);
    return {
      _id: efId,
      _key: `!items.effects!${doc._id}.${efId}`,
      name,
      img: doc.img,
      disabled,
      transfer: true,
      system: { changes },
      flags: {},
      _stats: {
        coreVersion: "14.369",
        systemId: "only-war",
        systemVersion: "1.0.0",
        createdTime: now,
        modifiedTime: now
      }
    };
  };

  if (doc.type === "order") {
    const changes = buildOrderEffectChanges(doc);
    return [makeEf(doc.name, changes, true)];
  }

  const slug = (doc.system?.slug || "").toLowerCase();
  if (doc.type === "talent") {
    if (slug === "lightning-reflexes") return [makeEf(doc.name, [{ key: "system.initiative.bonus", type: "add", value: 2 }], false)];
    if (slug === "paranoia") return [makeEf(doc.name, [{ key: "system.initiative.bonus", type: "add", value: 2 }], false)];
    if (slug === "sprint") return [makeEf(doc.name, [{ key: "system.movement.bonus", type: "add", value: 2 }], false)];
    if (slug === "hardy") return [makeEf(doc.name, [{ key: "system.fatigue.bonus", type: "add", value: 1 }], false)];
  }
  if (doc.type === "cybernetic" && /сердц|heart/i.test(doc.name)) {
    return [makeEf(doc.name, [{ key: "system.movement.bonus", type: "add", value: 1 }], false)];
  }
  return doc.effects ?? [];
}

const systemJson = JSON.parse(fs.readFileSync(path.join(ROOT, "system.json"), "utf8"));
let updatedCount = 0;

for (const pack of systemJson.packs) {
  const srcDir = path.join(ROOT, "packs", "_source", pack.name);
  for (const file of fs.readdirSync(srcDir).filter(f => f.endsWith(".json"))) {
    const full = path.join(srcDir, file);
    const doc = JSON.parse(fs.readFileSync(full, "utf8"));
    doc.img = resolveDocIcon(doc, pack.type);

    if (pack.type === "Item") {
      doc.effects = buildPresetEffectsForItem(doc);
    } else if (pack.type === "Actor" && Array.isArray(doc.items)) {
      for (const emb of doc.items) {
        emb.img = resolveDocIcon(emb, "Item");
      }
    } else if (pack.type === "RollTable" && Array.isArray(doc.results)) {
      for (const res of doc.results) {
        res.img = `${"systems/only-war/assets/icons"}/rolltable-tarot.svg`;
      }
    }

    // Add Spinward Front Atlas & v1.0.0 User/GM Guide pages to Journal #08 in rules-reference
    if (pack.name === "rules-reference" && file.startsWith("08-")) {
      const spinId = makeId16(`page:${doc._id}:spinward`);
      const guideId = makeId16(`page:${doc._id}:v1guide`);
      doc.pages = doc.pages.filter(p => p._id !== spinId && p._id !== guideId);
      doc.pages.push(
        {
          _id: spinId,
          _key: `!journal.pages!${doc._id}.${spinId}`,
          name: "Атлас Фронта Спинвард (Главы XI–XII)",
          type: "text",
          title: { show: true, level: 1 },
          text: {
            format: 1,
            content: "<h2>Миры и Театры Военных Действий Фронта Спинвард</h2><ul><li><strong>Культ (Kulth):</strong> вечная позиционная мясорубка и руины ульев против Северова Домината и орков.</li><li><strong>Авитохол (Avitohol):</strong> выжженные степи и мобильная война Вааагх! Гримтуфа.</li><li><strong>Энкиду (Enkidu):</strong> вулканический мир смерти с высокой температурой и пеплом.</li><li><strong>Кальф (Kalf):</strong> пустынные каньоны и рейды кабалов Друкари «Детей Шипов».</li></ul><p>Используйте <code>game.onlyWar.spinwardAtlas</code> для мгновенного применения планетарных условий любого мира Спинварда к активной сцене и листу Полка!</p>"
          }
        },
        {
          _id: guideId,
          _key: `!journal.pages!${doc._id}.${guideId}`,
          name: "Руководство Игрока и Мастера (Only War v1.0.0)",
          type: "text",
          title: { show: true, level: 1 },
          text: {
            format: 1,
            content: "<h2>Быстрый старт Only War v1.0.0 (Foundry VTT v14)</h2><p>Система включает полную автоматизацию d100-боя, Псайканы, Бронетехники, Авиации, Орд, Укрытий, Муниторума, Штаба Операций (<code>game.onlyWar.openOperationArchitect()</code>), Вокс-терминала (<code>game.onlyWar.openHighCommandVox()</code>), Пульта Мастера (<code>game.onlyWar.openGmConsole()</code>), Ширмы <code>F10</code>, Авторской Мастерской ГМа и Картографического Штаба «Tactica Imperialis» (<code>game.onlyWar.openCartography()</code>).</p>"
          }
        }
      );
    }

    fs.writeFileSync(full, `${JSON.stringify(doc, null, 2)}\n`, "utf8");
    updatedCount += 1;
  }
}

console.log(`Enriched ${updatedCount} compendium source documents with Grimdark SVG icons & ActiveEffect V2 presets.`);
