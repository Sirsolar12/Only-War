import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
const FIXED_TIMESTAMP = 1732924800000;
const SYSTEM_VERSION = "0.6.0";
const CORE_VERSION = "14.369";
const BUILDER_USER_ID = "onlywarbuilder00";

/**
 * Deterministically generate a 16-character alphanumeric Foundry Document `_id`
 * from an arbitrary namespace seed (`"skills:acrobatics"`, `"armoury:lasgun-m36"`, etc.).
 *
 * @param {string} seed
 * @returns {string}
 */
export function deterministicId(seed) {
  const digest = crypto.createHash("sha256").update(`only-war:${seed}`).digest();
  let out = "";
  for (let i = 0; i < 16; i += 1) {
    const byte = (digest[i] ^ digest[i + 16]) & 0xff;
    out += BASE62[byte % BASE62.length];
  }
  return out;
}

/**
 * Create a clean URL/filename-safe ASCII slug while keeping Cyrillic transliteration deterministic.
 *
 * @param {string} text
 * @returns {string}
 */
const CYRILLIC_MAP = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ё: "yo", ж: "zh", з: "z", и: "i", й: "y",
  к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f",
  х: "kh", ц: "ts", ч: "ch", ш: "sh", щ: "shch", ъ: "", ы: "y", ь: "", э: "e", ю: "yu", я: "ya"
};

export function slugify(text) {
  const lower = String(text ?? "").toLowerCase();
  let buf = "";
  for (const ch of lower) {
    if (ch in CYRILLIC_MAP) buf += CYRILLIC_MAP[ch];
    else buf += ch;
  }
  return buf
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64) || "entry";
}

/**
 * Standard Foundry VTT v14 `_stats` metadata object (non-null numeric timestamps required in 14.369).
 *
 * @returns {object}
 */
export function defaultStats() {
  return {
    compendiumSource: null,
    duplicateSource: null,
    exportSource: null,
    coreVersion: CORE_VERSION,
    systemId: "only-war",
    systemVersion: SYSTEM_VERSION,
    createdTime: FIXED_TIMESTAMP,
    modifiedTime: FIXED_TIMESTAMP,
    lastModifiedBy: BUILDER_USER_ID
  };
}

/**
 * Construct a valid Foundry v14 `Item` source JSON document.
 */
export function makeItemDoc({
  pack,
  slug,
  name,
  type,
  img = "icons/svg/item-bag.svg",
  system = {},
  effects = [],
  sort = 0,
  parentActorId = null
}) {
  const idSeed = parentActorId ? `${pack}:${parentActorId}:item:${slug}` : `${pack}:${slug}`;
  const _id = deterministicId(idSeed);
  const _key = parentActorId ? `!actors.items!${parentActorId}.${_id}` : `!items!${_id}`;

  const cleanEffects = effects.map((eff, idx) => {
    const effId = deterministicId(`${idSeed}:effect:${eff.slug ?? idx}`);
    const effKey = parentActorId
      ? `!actors.items.effects!${parentActorId}.${_id}.${effId}`
      : `!items.effects!${_id}.${effId}`;
    return {
      _id: effId,
      _key: effKey,
      name: eff.name ?? name,
      type: "base",
      img: eff.img ?? img,
      disabled: Boolean(eff.disabled),
      transfer: eff.transfer ?? true,
      origin: null,
      tint: "#ffffff",
      statuses: eff.statuses ?? [],
      sort: idx * 100,
      flags: {},
      system: {
        changes: eff.effectChanges ?? []
      },
      duration: {
        startTime: null,
        combat: null,
        seconds: null,
        rounds: null,
        turns: null,
        startRound: null,
        startTurn: null
      },
      description: eff.description ?? "",
      _stats: defaultStats()
    };
  });

  const { source: sysSource, ...restSystem } = system;

  return {
    _id,
    _key,
    name,
    type,
    img,
    system: {
      slug,
      description: "",
      gmNotes: "",
      ...restSystem,
      source: {
        book: "core",
        page: "",
        ...(sysSource ?? {})
      }
    },
    effects: cleanEffects,
    folder: null,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: defaultStats()
  };
}

/**
 * Construct a valid Foundry v14 `Actor` (`npc` or `vehicle`) source JSON document with embedded items.
 */
export function makeActorDoc({
  pack,
  slug,
  name,
  type,
  img = "icons/svg/mystery-man.svg",
  disposition = -1,
  system = {},
  items = [],
  sort = 0
}) {
  const _id = deterministicId(`${pack}:${slug}`);
  const _key = `!actors!${_id}`;

  const embeddedItems = items.map((it, idx) =>
    makeItemDoc({
      pack,
      slug: it.slug ?? `${slugify(it.name)}-${idx}`,
      name: it.name,
      type: it.type,
      img: it.img,
      system: it.system,
      effects: it.effects ?? [],
      sort: (idx + 1) * 100,
      parentActorId: _id
    })
  );

  return {
    _id,
    _key,
    name,
    type,
    img,
    system,
    prototypeToken: {
      name,
      displayName: 20,
      actorLink: false,
      width: type === "vehicle" ? 2 : 1,
      height: type === "vehicle" ? 2 : 1,
      texture: {
        src: img,
        scaleX: 1,
        scaleY: 1
      },
      disposition,
      bar1: { attribute: type === "vehicle" ? "structuralIntegrity" : "wounds" },
      bar2: { attribute: type === "vehicle" ? null : "fatigue" }
    },
    items: embeddedItems,
    effects: [],
    folder: null,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: defaultStats()
  };
}

/**
 * Construct a valid Foundry v14 `RollTable` source JSON document (`TableResult` uses `name` & `description`).
 */
export function makeRollTableDoc({
  pack,
  slug,
  name,
  img = "icons/svg/d20-grey.svg",
  description = "",
  formula = "1d100",
  results = [],
  sort = 0,
  flags = {}
}) {
  const _id = deterministicId(`${pack}:${slug}`);
  const _key = `!tables!${_id}`;

  const tableResults = results.map((r, idx) => {
    const resId = deterministicId(`${pack}:${slug}:res:${idx}:${r.range[0]}-${r.range[1]}`);
    return {
      _id: resId,
      _key: `!tables.results!${_id}.${resId}`,
      type: "text",
      name: r.name,
      description: r.description ?? "",
      documentUuid: null,
      img: r.img ?? "icons/svg/d20-black.svg",
      weight: 1,
      range: r.range,
      drawn: false,
      flags: {},
      _stats: defaultStats()
    };
  });

  return {
    _id,
    _key,
    name,
    img,
    description,
    results: tableResults,
    replacement: true,
    displayRoll: true,
    formula,
    folder: null,
    sort,
    ownership: { default: 0 },
    flags,
    _stats: defaultStats()
  };
}

/**
 * Construct a valid Foundry v14 `JournalEntry` source JSON document with HTML `text` pages.
 */
export function makeJournalDoc({
  pack,
  slug,
  name,
  pages = [],
  sort = 0
}) {
  const _id = deterministicId(`${pack}:${slug}`);
  const _key = `!journal!${_id}`;

  const journalPages = pages.map((pg, idx) => {
    const pageId = deterministicId(`${pack}:${slug}:page:${pg.slug ?? idx}`);
    return {
      _id: pageId,
      _key: `!journal.pages!${_id}.${pageId}`,
      name: pg.name,
      type: "text",
      title: {
        show: true,
        level: pg.level ?? 1
      },
      text: {
        format: 1,
        content: pg.content
      },
      image: {},
      video: { controls: true, volume: 0.5 },
      src: null,
      system: {},
      sort: (idx + 1) * 1000,
      ownership: { default: -1 },
      flags: {},
      _stats: defaultStats()
    };
  });

  return {
    _id,
    _key,
    name,
    pages: journalPages,
    categories: [],
    folder: null,
    sort,
    ownership: { default: 0 },
    flags: {},
    _stats: defaultStats()
  };
}

/**
 * Write an array of generated source documents cleanly into `packs/_source/<packName>/`.
 */
export function writePackSource(rootDir, packName, docs) {
  const dir = path.join(rootDir, "packs", "_source", packName);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });

  const seenIds = new Set();
  for (const doc of docs) {
    if (seenIds.has(doc._id)) {
      throw new Error(`Duplicate _id "${doc._id}" in pack "${packName}" (${doc.name})`);
    }
    seenIds.add(doc._id);
    const baseSlug = slugify(doc.system?.slug || doc.name);
    const filename = `${baseSlug}_${doc._id}.json`;
    fs.writeFileSync(path.join(dir, filename), `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  }
  return docs.length;
}
