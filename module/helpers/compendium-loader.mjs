import { SYSTEM_ID } from "../config.mjs";

/**
 * Load all documents from a system compendium pack (`only-war.<packName>`),
 * plus any matching World items when `includeWorld` is true.
 *
 * @param {string} packName
 * @param {object} [options]
 * @param {string|string[]} [options.types] - Optional document `type` filter
 * @param {boolean} [options.includeWorld=true]
 * @returns {Promise<Document[]>}
 */
export async function loadPackDocuments(packName, { types = null, includeWorld = true } = {}) {
  const typeSet = types
    ? new Set(Array.isArray(types) ? types : [types])
    : null;

  const results = [];
  const seenKeys = new Set();

  const pack = game?.packs?.get(`${SYSTEM_ID}.${packName}`);
  if (pack) {
    const docs = await pack.getDocuments();
    for (const doc of docs) {
      if (typeSet && !typeSet.has(doc.type)) continue;
      const dedupeKey = doc.system?.slug || `${doc.type}:${doc.name}`;
      seenKeys.add(dedupeKey);
      results.push(doc);
    }
  }

  if (includeWorld && game?.items) {
    for (const doc of game.items) {
      if (typeSet && !typeSet.has(doc.type)) continue;
      const dedupeKey = doc.system?.slug || `${doc.type}:${doc.name}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);
      results.push(doc);
    }
  }

  return results;
}

/**
 * Parse a Russian or English skill grant string like:
 * - `"Выживание (+10)"` -> `{ baseName: "Выживание", specialization: "", rankDelta: 2 }`
 * - `"Обыденное знание (Империум)"` -> `{ baseName: "Обыденное знание", specialization: "Империум", rankDelta: 1 }`
 * - `"Язык (Низкий готик) (+10)"` -> `{ baseName: "Язык", specialization: "Низкий готик", rankDelta: 2 }`
 *
 * @param {string} raw
 * @returns {{ fullName: string, baseName: string, specialization: string, rankDelta: number }}
 */
export function parseGrantedSkillString(raw) {
  let text = String(raw ?? "").trim();
  let rankDelta = 1;

  const rankMatch = text.match(/(?:\(\+(\d+)\)|\s+\+(\d+))\s*$/);
  if (rankMatch) {
    const bonus = Number(rankMatch[1] ?? rankMatch[2]);
    rankDelta = bonus >= 20 ? 3 : bonus >= 10 ? 2 : 1;
    text = text.slice(0, rankMatch.index).trim();
  }

  const specMatch = text.match(/^([^(]+)\(([^)]+)\)\s*$/);
  if (specMatch) {
    const baseName = specMatch[1].trim();
    const specialization = specMatch[2].trim();
    const specializations = specialization.split(",").map(s => s.trim()).filter(Boolean);
    return {
      fullName: `${baseName} (${specialization})`,
      baseName,
      specialization,
      specializations,
      rankDelta
    };
  }

  return {
    fullName: text,
    baseName: text,
    specialization: "",
    specializations: [],
    rankDelta
  };
}

/**
 * Parse a gear grant string like `"Фраг-граната x4"`, `"3 осколочные гранаты"`, or `"Лазган М36 (Хорошее качество)"`.
 *
 * @param {string} raw
 * @returns {{ cleanName: string, quantity: number, craftsmanship: string }}
 */
export function parseGrantedGearString(raw) {
  let text = String(raw ?? "").trim();
  let quantity = 1;
  let craftsmanship = "common";

  const leadingQtyMatch = text.match(/^(\d+)\s+(.+)$/);
  const qtyMatch = text.match(/\s+[xх×](\d+)\s*$/i);
  if (qtyMatch) {
    quantity = Math.max(1, Number(qtyMatch[1]));
    text = text.slice(0, qtyMatch.index).trim();
  } else if (leadingQtyMatch) {
    quantity = Math.max(1, Number(leadingQtyMatch[1]));
    text = leadingQtyMatch[2].trim();
  }

  if (/хорошее качество/i.test(text)) {
    craftsmanship = "good";
    text = text.replace(/\s*\(хорошее качество\)\s*/i, "").trim();
  } else if (/высшее качество/i.test(text)) {
    craftsmanship = "best";
    text = text.replace(/\s*\(высшее качество\)\s*/i, "").trim();
  } else if (/плохое качество/i.test(text)) {
    craftsmanship = "poor";
    text = text.replace(/\s*\(плохое качество\)\s*/i, "").trim();
  }

  return { cleanName: text, quantity, craftsmanship };
}
