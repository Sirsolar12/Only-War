/**
 * Export creation content into compendium source files (`packs/_source/<pack>/*.json`).
 *
 * Source of truth: `module/content/*` + `module/config.mjs` + `lang/ru.json` (labels are
 * resolved at generation time — journals carry RU text as data, like the rulebook).
 *
 * Run: `npm run packs:export`, then `npm run packs:build` to compile LevelDB packs.
 *
 * Conventions (Foundry v14):
 *   - `_id`: exactly 16 chars [A-Za-z0-9], deterministic (sha256 of namespace:key) — stable
 *     across regenerations; UUID links depend on it. Do not change namespaces casually.
 *   - `_key`: `!<collection>!<id>` — `items` for Item packs, `journal` for JournalEntry.
 *   - A source file without `_key` is silently skipped by compilePack.
 */
import { createHash } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { SKILLS, SKILL_RANKS, CHARACTERISTICS, APTITUDES } from "../module/config.mjs";
import {
  HOMEWORLDS, COMMANDERS, REGIMENT_TYPES, TRAINING_DOCTRINES, GEAR_DOCTRINES, STANDARD_KIT
} from "../module/content/regiment.mjs";
import { SPECIALTIES, startingXP } from "../module/content/specialties.mjs";
import { talentRulesFor, traitRulesFor, rulesHTML } from "../module/content/rules-text.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ROOT = path.join(ROOT, "packs", "_source");
const ITEM_IMG = "icons/svg/item-bag.svg";
const JOURNAL_IMG = "icons/svg/mystery-man.svg";

const ru = JSON.parse(await readFile(path.join(ROOT, "lang", "ru.json"), "utf8"));

/** Resolve a localization key against lang/ru.json (returns the key itself when missing). */
function loc(key) {
  return key.split(".").reduce((node, part) => (node && typeof node === "object" ? node[part] : undefined), ru) ?? key;
}

/** Deterministic 16-char id: sha256 hex, sliced. Hex ⊂ [A-Za-z0-9]. */
function idFor(namespace, key) {
  return createHash("sha256").update(`${namespace}:${key}`).digest("hex").slice(0, 16);
}

const skillLine = sk =>
  `${loc(SKILLS[sk.key].label)}${sk.specialization ? ` (${sk.specialization})` : ""} — ${loc(SKILL_RANKS[sk.rank ?? 1].label)}`;

const talentLine = t => (t.choose ? t.choose.join(" или ") : t.label);

const modsLine = mods => {
  const parts = [];
  for (const [key, mod] of Object.entries(mods?.fixed ?? {})) {
    parts.push(`${mod > 0 ? "+" : ""}${mod} ${loc(CHARACTERISTICS[key].label)}`);
  }
  if (mods?.choice) {
    const names = mods.choice.options.map(key => loc(CHARACTERISTICS[key].label)).join(", ");
    parts.push(`${mods.choice.mod > 0 ? "+" : ""}${mods.choice.mod} к ${mods.choice.count} из: ${names}`);
  }
  return parts.join("; ");
};

const ul = items => (items?.length ? `<ul>${items.map(i => `<li>${i}</li>`).join("")}</ul>` : "");
const section = (title, body) => (body ? `<h3>${title}</h3>${body}` : "");

function talentSplit(label) {
  const paren = label.indexOf(" (");
  if ( paren > 0 && label.endsWith(")") ) {
    return { name: label.slice(0, paren), specialization: label.slice(paren + 2, -1) };
  }
  return { name: label, specialization: "" };
}

/* -------------------------------------------- */
/*  Document builders                           */
/* -------------------------------------------- */

function itemDoc(pack, type, idKey, data) {
  const _id = idFor(pack, idKey);
  return {
    _id,
    _key: `!items!${_id}`,
    name: data.name,
    type,
    img: ITEM_IMG,
    system: data.system,
    effects: [],
    folder: null,
    flags: {}
  };
}

function journalDoc(idKey, name, html) {
  const _id = idFor("reference", idKey);
  const pageId = idFor("reference", `page:${idKey}`);
  return {
    _id,
    _key: `!journal!${_id}`,
    name,
    img: JOURNAL_IMG,
    pages: [{
      _id: pageId,
      // Embedded docs carry their own flattened key: `!<parent collection>.<embedded>!<parentId>.<id>`.
      _key: `!journal.pages!${_id}.${pageId}`,
      type: "text",
      name,
      title: { level: 1, show: true },
      text: { format: 1, content: html },
      flags: {}
    }],
    folder: null,
    flags: {},
    sort: 0
  };
}

function homeworldJournal(key, hw) {
  const file = `homeworld-${key}`;
  const name = loc(hw.label);
  const parts = [`<p><strong>Стоимость:</strong> ${hw.cost} очк.</p>`];
  parts.push(section("Характеристики",
    `<p>${modsLine(hw.characteristicMods)}</p>` + (hw.woundsMod ? `<p>Модификатор ран: ${hw.woundsMod > 0 ? "+" : ""}${hw.woundsMod}.</p>` : "")));
  parts.push(section("Стартовые умения", ul(hw.skills?.map(skillLine))));
  parts.push(section("Стартовые таланты", ul(hw.talents?.map(talentLine))));
  parts.push(section("Особенности", ul(hw.notes)));
  return { file, doc: journalDoc(`homeworld:${key}`, name, parts.join("\n")) };
}

function commanderJournal(key, cmd) {
  const file = `commander-${key}`;
  const name = loc(cmd.label);
  const parts = [
    `<p><strong>Стоимость:</strong> ${cmd.cost} очк. Личность командира отразилась на всём полке: умения и таланты получают все бойцы.</p>`,
    section("Стартовые умения", ul(cmd.skills?.map(skillLine))),
    section("Стартовые таланты", ul(cmd.talents?.map(talentLine)))
  ];
  return { file, doc: journalDoc(`commander:${key}`, name, parts.join("\n")) };
}

function typeJournal(key, type) {
  const file = `type-${key}`;
  const name = loc(type.label);
  const parts = [
    `<p><strong>Стоимость:</strong> ${type.cost} очк. <strong>Характеристики:</strong> ${modsLine(type.characteristicMods)}.</p>`,
    section("Стартовые умения", ul(type.skills?.map(skillLine))),
    section("Стартовые таланты", ul(type.talents?.map(talentLine))),
    section("Снаряжение", type.kit ? `<p>${type.kit}</p>` : "")
  ];
  return { file, doc: journalDoc(`type:${key}`, name, parts.join("\n")) };
}

function doctrineJournal(kind, key, doc) {
  const file = `${kind}-${key}`;
  const name = loc(doc.label);
  const aptitude = doc.aptitude ? `<p><strong>Склонность:</strong> ${loc(APTITUDES[doc.aptitude].label)}.</p>` : "";
  const mods = doc.characteristicMods ? `<p><strong>Характеристики:</strong> ${modsLine(doc.characteristicMods)}.</p>` : "";
  const parts = [
    `<p><strong>Стоимость:</strong> ${doc.cost} очк.</p>${aptitude}${mods}`,
    section("Стартовые умения", ul(doc.skills?.map(skillLine))),
    section("Стартовые таланты", ul(doc.talents?.map(talentLine))),
    section("Особенности", ul(doc.notes))
  ];
  return { file, doc: journalDoc(`${kind}:${key}`, name, parts.join("\n")) };
}

function specialtyJournal(key, spec) {
  const file = `specialty-${key}`;
  const name = loc(spec.label);
  const xp = startingXP(key);
  const parts = [
    `<p><strong>${spec.specialist ? "Приписной специалист" : "Архетип гвардейца"}.</strong> `
    + `Стартовый опыт: ${xp} ОО. Количество ран: ${spec.woundsBase}+1к5.</p>`,
    section("Характеристики", `<p>${modsLine(spec.characteristicMods)}</p>`),
    section("Склонности", `<p>${spec.aptitudes.map(a => loc(APTITUDES[a].label)).join(", ")}</p>`),
    section("Стартовые умения",
      ul(spec.skills?.map(skillLine))
      + (spec.skillChoices?.length
        ? `<p>На выбор:</p>${ul(spec.skillChoices.map(group => group.map(skillLine).join(" или ")))}` : "")),
    section("Стартовые таланты",
      ul(spec.talents?.filter(t => !t.choose || t.choose.length === 1).map(talentLine))
      + (spec.talents?.some(t => t.choose?.length > 1)
        ? `<p>На выбор:</p>${ul(spec.talents.filter(t => t.choose?.length > 1).map(talentLine))}` : "")),
    section("Особенности", ul(spec.traits)),
    section("Снаряжение", ul(spec.gear)),
    section("Правила", ul(spec.notes))
  ];
  return { file, doc: journalDoc(`specialty:${key}`, name, parts.join("\n")) };
}

/* -------------------------------------------- */
/*  Collect and write                           */
/* -------------------------------------------- */

const packs = { skills: [], talents: [], traits: [], reference: [] };

// Skills (табл. 3-17) — drag-to-sheet items; the sheet reads the definition from CONFIG.
for ( const key of Object.keys(SKILLS) ) {
  packs.skills.push({ file: key, doc: itemDoc("skills", "skill", key, {
    name: loc(SKILLS[key].label),
    system: { key, rank: 1, specialization: "" }
  }) });
}

// Talents referenced by creation content (гл. II–III grants), enriched from гл. V rules text.
const talentLabels = new Set();
const addTalents = list => {
  for ( const t of list ?? [] ) {
    if ( t.choose ) t.choose.forEach(label => talentLabels.add(label));
    else if ( t.label ) talentLabels.add(t.label);
  }
};
for ( const group of [HOMEWORLDS, COMMANDERS, REGIMENT_TYPES, TRAINING_DOCTRINES, GEAR_DOCTRINES] ) {
  for ( const entry of Object.values(group) ) addTalents(entry.talents);
}
for ( const spec of Object.values(SPECIALTIES) ) addTalents(spec.talents);
let talentIndex = 0;
for ( const label of [...talentLabels].sort((a, b) => a.localeCompare(b, "ru")) ) {
  const { name, specialization } = talentSplit(label);
  // Filename: stable ordinal keeps Cyrillic labels out of the filesystem.
  const file = `talent-${String(++talentIndex).padStart(2, "0")}`;
  const rules = talentRulesFor(label);
  packs.talents.push({ file, doc: itemDoc("talents", "talent", label, {
    name,
    system: {
      level: rules?.level ?? 1,
      aptitude1: rules?.aptitudes?.[0] ?? "universal",
      aptitude2: rules?.aptitudes?.[1] ?? "universal",
      requirements: rules?.requirements ?? "",
      description: rules ? rulesHTML(rules.description) : "",
      specialization, maxTaken: 1
    }
  }) });
}

// Traits / особенности from specialty blocks.
const traitSource = new Map(); // name -> Set of granting specialties
for ( const spec of Object.values(SPECIALTIES) ) {
  for ( const trait of spec.traits ?? [] ) {
    if ( !traitSource.has(trait) ) traitSource.set(trait, new Set());
    traitSource.get(trait).add(loc(spec.label));
  }
}
let traitIndex = 0;
for ( const [trait, sources] of [...traitSource].sort(([a], [b]) => a.localeCompare(b, "ru")) ) {
  const file = `trait-${String(++traitIndex).padStart(2, "0")}`;
  const rules = traitRulesFor(trait);
  packs.traits.push({ file, doc: itemDoc("traits", "trait", trait, {
    name: trait,
    system: {
      source: `Only War, гл. III — ${[...sources].join(", ")}`,
      description: rules ? rulesHTML(rules.description) : ""
    }
  }) });
}

// Reference journals: homeworlds, commanders, types, doctrines, specialties.
for ( const [key, hw] of Object.entries(HOMEWORLDS) ) packs.reference.push(homeworldJournal(key, hw));
for ( const [key, cmd] of Object.entries(COMMANDERS) ) packs.reference.push(commanderJournal(key, cmd));
for ( const [key, type] of Object.entries(REGIMENT_TYPES) ) packs.reference.push(typeJournal(key, type));
for ( const [key, doc] of Object.entries(TRAINING_DOCTRINES) ) packs.reference.push(doctrineJournal("training", key, doc));
for ( const [key, doc] of Object.entries(GEAR_DOCTRINES) ) packs.reference.push(doctrineJournal("gear", key, doc));
for ( const [key, spec] of Object.entries(SPECIALTIES) ) packs.reference.push(specialtyJournal(key, spec));

// A bonus page: the universal standard kit lives with the reference content.
{
  const _id = idFor("reference", "standardKit");
  packs.reference.push({ file: "standard-kit", doc: {
    _id,
    _key: `!journal!${_id}`,
    name: "Стандартный полковой набор",
    img: JOURNAL_IMG,
    pages: [{
      _id: idFor("reference", "page:standardKit"),
      _key: `!journal.pages!${_id}.${idFor("reference", "page:standardKit")}`,
      type: "text",
      name: "Стандартный полковой набор",
      title: { level: 1, show: true },
      text: {
        format: 1,
        content: `<p>Универсальный набор каждого гвардейца (гл. II, «Стандартный полковой набор»):</p>${ul(STANDARD_KIT)}`
      },
      flags: {}
    }],
    folder: null,
    flags: {},
    sort: 0
  } });
}

/* -------------------------------------------- */
/*  Write _source files (wipe first)            */
/* -------------------------------------------- */

const ID_RE = /^[A-Za-z0-9]{16}$/;
for ( const [pack, docs] of Object.entries(packs) ) {
  const dir = path.join(SOURCE_ROOT, pack);
  await rm(dir, { recursive: true, force: true });
  await mkdir(dir, { recursive: true });
  const ids = new Set();
  const keys = new Set();
  const files = new Set();
  for ( const { file, doc } of docs ) {
    if ( !ID_RE.test(doc._id) ) throw new Error(`${pack}: bad _id "${doc._id}"`);
    if ( doc._key !== `!${doc._key.split("!")[1]}!${doc._id}` ) throw new Error(`${pack}: bad _key "${doc._key}"`);
    if ( ids.has(doc._id) ) throw new Error(`${pack}: duplicate _id ${doc._id}`);
    if ( keys.has(doc._key) ) throw new Error(`${pack}: duplicate _key ${doc._key}`);
    if ( files.has(file) ) throw new Error(`${pack}: duplicate file ${file}`);
    ids.add(doc._id);
    keys.add(doc._key);
    files.add(file);
    await writeFile(path.join(dir, `${file}.json`), `${JSON.stringify(doc, null, 2)}\n`, "utf8");
  }
  console.log(`${pack}: ${docs.length} documents -> packs/_source/${pack}/`);
}
console.log("Done. Now: npm run packs:build");
