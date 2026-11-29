import CreationWizard from "./wizard-base.mjs";
import { SPECIALTIES, startingXP } from "../content/specialties.mjs";
import { talentRulesFor, traitRulesFor, rulesHTML } from "../content/rules-text.mjs";
import {
  HOMEWORLDS, COMMANDERS, REGIMENT_TYPES, TRAINING_DOCTRINES, GEAR_DOCTRINES
} from "../content/regiment.mjs";
import {
  NAME_TYPES, PERSONALITIES, rollCharacteristic, rollWounds, rollFate, rollName, rollPersonality
} from "../content/names.mjs";
import { CHARACTERISTICS, SKILLS, APTITUDES } from "../config.mjs";

const MODULE_ID = "only-war";
const CHARACTERISTIC_KEYS = Object.keys(CHARACTERISTICS);
const POINT_POOL = 100;
const MAX_ALLOCATION = 20;

/**
 * Пошаговый мастер создания персонажа (Only War, гл. III «Создание персонажа»):
 * метод и характеристики → специальность → раны/судьба/опыт → имя и личность (с товарищем) → итог.
 *
 * Regiment bonuses (родной мир, командир, тип, доктрины) are read from the world setting
 * `only-war.regiment` written by RegimentWizard and applied to the new Actor together with
 * the specialty. Skills/talents/traits are embedded as Items on creation.
 */
export default class CharacterWizard extends CreationWizard {

  static DEFAULT_OPTIONS = {
    ...CreationWizard.DEFAULT_OPTIONS,
    window: {
      ...CreationWizard.DEFAULT_OPTIONS.window,
      title: "ONLY_WAR.Wizard.characterTitle"
    },
    actions: {
      ...CreationWizard.DEFAULT_OPTIONS.actions,
      selectSpecialty: CharacterWizard.#onSelectSpecialty,
      rollAll: CharacterWizard.#onRollAll,
      rollOne: CharacterWizard.#onRollOne,
      rollWounds: CharacterWizard.#onRollWounds,
      rollFate: CharacterWizard.#onRollFate,
      rollName: CharacterWizard.#onRollName,
      rollPersonality: CharacterWizard.#onRollPersonality,
      rollCompanionName: CharacterWizard.#onRollCompanionName,
      rollCompanionPersonality: CharacterWizard.#onRollCompanionPersonality
    }
  };

  static PARTS = {
    ...CreationWizard.PARTS,
    body: { template: "systems/only-war/templates/wizard/character-body.hbs" }
  };

  steps = [
    { id: "characteristics", label: "ONLY_WAR.Wizard.Step.characteristics" },
    { id: "specialty", label: "ONLY_WAR.Wizard.Step.specialty" },
    { id: "vitals", label: "ONLY_WAR.Wizard.Step.vitals" },
    { id: "identity", label: "ONLY_WAR.Wizard.Step.identity" },
    { id: "review", label: "ONLY_WAR.Wizard.Step.review" }
  ];

  state = {
    method: "random",
    values: Object.fromEntries(CHARACTERISTIC_KEYS.map(k => [k, null])),
    allocations: Object.fromEntries(CHARACTERISTIC_KEYS.map(k => [k, 0])),
    homeworldChoices: [],
    specialty: null,
    characteristicChoice: null,
    skillChoices: [],
    talentPicks: {},
    aptitudeReplacements: {},
    woundsTotal: null,
    fate: null,
    gender: "male",
    nameType: "low",
    name: "",
    personalityIndex: null,
    origin: "",
    regiment: "",
    rank: "",
    companionName: "",
    companionPersonalityIndex: null
  };

  /** @returns {object|null} The saved regiment, or null when none exists yet. */
  get regiment() {
    const data = game.settings.get(MODULE_ID, "regiment");
    return data && data.homeworld ? data : null;
  }

  /* -------------------------------------------- */
  /*  Context                                     */
  /* -------------------------------------------- */

  /** @override */
  async _prepareStepContext(stepId, context) {
    const s = this.state;
    const regiment = this.regiment;
    const shared = { regimentView: this.#regimentView(regiment) };
    switch ( stepId ) {
      case "characteristics":
        return Object.assign(shared, {
          methods: [
            { key: "random", label: game.i18n.localize("ONLY_WAR.Wizard.Method.random") },
            { key: "point", label: game.i18n.localize("ONLY_WAR.Wizard.Method.point") }
          ],
          characteristics: CHARACTERISTIC_KEYS.map(key => {
            const def = CHARACTERISTICS[key];
            const allocation = s.allocations[key] ?? 0;
            return {
              key,
              label: game.i18n.localize(def.label),
              abbr: def.abbr,
              value: s.method === "point" ? 20 + allocation : s.values[key],
              allocation,
              rolled: s.values[key] != null
            };
          }),
          poolSpent: CHARACTERISTIC_KEYS.reduce((sum, k) => sum + (s.allocations[k] ?? 0), 0),
          poolLeft: POINT_POOL - CHARACTERISTIC_KEYS.reduce((sum, k) => sum + (s.allocations[k] ?? 0), 0),
          maxAllocation: MAX_ALLOCATION,
          homeworld: this.#homeworldView(regiment),
          homeworldChoice: this.#homeworldChoiceView(regiment)
        });
      case "specialty":
        return Object.assign(shared, {
          specialties: Object.entries(SPECIALTIES).map(([key, spec]) => ({
            key,
            label: game.i18n.localize(spec.label),
            specialist: spec.specialist,
            xp: startingXP(key),
            wounds: `${spec.woundsBase}+1к5`,
            selected: s.specialty === key
          })),
          detail: this.#specialtyDetailView(regiment),
          aptitudeConflicts: this.#aptitudeConflicts(regiment)
        });
      case "vitals": {
        const spec = SPECIALTIES[s.specialty];
        const hw = HOMEWORLDS[regiment?.homeworld];
        const base = (spec?.woundsBase ?? 0) + (hw?.woundsMod ?? 0);
        const xp = s.specialty ? startingXP(s.specialty) : 0;
        return Object.assign(shared, {
          woundsBase: base,
          woundsRoll: s.woundsRoll ?? null,
          woundsTotal: s.woundsTotal,
          fate: s.fate,
          xp,
          fateTable: [
            { range: "1–3", value: 1 }, { range: "4–5", value: 2 }, { range: "6–7", value: 3 },
            { range: "8–9", value: 4 }, { range: "10", value: 5 }
          ]
        });
      }
      case "identity":
        if ( !s.origin && regiment ) s.origin = game.i18n.localize(HOMEWORLDS[regiment.homeworld].label);
        if ( !s.regiment && regiment ) s.regiment = regiment.name;
        return Object.assign(shared, {
          nameTypes: NAME_TYPES.map(t => ({ key: t.key, label: game.i18n.localize(t.label) })),
          genders: [
            { key: "male", label: game.i18n.localize("ONLY_WAR.Wizard.Gender.male") },
            { key: "female", label: game.i18n.localize("ONLY_WAR.Wizard.Gender.female") }
          ],
          personalities: PERSONALITIES.map((p, i) => ({ index: i, range: `${p.min}–${p.max}`, name: p.name })),
          personality: s.personalityIndex != null ? PERSONALITIES[s.personalityIndex] : null,
          companionPersonality: s.companionPersonalityIndex != null
            ? PERSONALITIES[s.companionPersonalityIndex] : null
        });
      case "review":
      default: {
        const spec = SPECIALTIES[s.specialty];
        return Object.assign(shared, {
          summary: this.#buildSummary(regiment),
          nextLabel: game.i18n.localize("ONLY_WAR.Wizard.createCharacter"),
          specialtyLabel: spec ? game.i18n.localize(spec.label) : null
        });
      }
    }
  }

  #regimentView(regiment) {
    if ( !regiment ) return null;
    const parts = [];
    parts.push(game.i18n.localize(HOMEWORLDS[regiment.homeworld].label));
    if ( regiment.commander ) parts.push(game.i18n.localize(COMMANDERS[regiment.commander].label));
    if ( regiment.regimentType ) parts.push(game.i18n.localize(REGIMENT_TYPES[regiment.regimentType].label));
    return {
      name: regiment.name,
      summary: parts.join(" · "),
      exists: true
    };
  }

  #homeworldView(regiment) {
    const hw = HOMEWORLDS[regiment?.homeworld];
    return hw ? { label: game.i18n.localize(hw.label), woundsMod: hw.woundsMod } : null;
  }

  #homeworldChoiceView(regiment) {
    const hw = HOMEWORLDS[regiment?.homeworld];
    if ( !hw?.characteristicMods?.choice ) return null;
    const { count, options, mod } = hw.characteristicMods.choice;
    return {
      count,
      mod,
      pickHint: game.i18n.localize("ONLY_WAR.Wizard.Label.pickN", { n: count }),
      options: options.map(key => ({
        key,
        abbr: CHARACTERISTICS[key].abbr,
        label: game.i18n.localize(CHARACTERISTICS[key].label),
        checked: this.state.homeworldChoices.includes(key)
      })),
      picked: this.state.homeworldChoices.length
    };
  }

  /** Full detail block of the selected specialty plus its pending choice controls. */
  #specialtyDetailView(regiment) {
    const s = this.state;
    const spec = SPECIALTIES[s.specialty];
    if ( !spec ) return null;

    const skillLabel = sk => game.i18n.localize(SKILLS[sk.key].label)
      + (sk.specialization ? ` (${sk.specialization})` : "");

    // Characteristic choice of the specialty itself («+5 к Ближнему ИЛИ Дальнему бою»).
    const charChoice = spec.characteristicMods?.choice
      ? {
          options: spec.characteristicMods.choice.options.map(key => ({
            key, abbr: CHARACTERISTICS[key].abbr, label: game.i18n.localize(CHARACTERISTICS[key].label),
            selected: s.characteristicChoice === key
          })),
          picked: s.characteristicChoice
        }
      : null;

    // One select per multi-option skill group.
    const skillChoices = (spec.skillChoices ?? []).map((group, i) => ({
      index: i,
      picked: s.skillChoices[i] ?? null,
      options: group.map(sk => ({ value: sk.key + (sk.specialization ? `|${sk.specialization}` : ""), label: skillLabel(sk) }))
    }));

    // Talent picks: specialty groups + multi-option grants from homeworld/doctrines.
    const talentPicks = this.#talentPicks(regiment, spec);

    const autoSkills = (spec.skills ?? []).map(skillLabel);
    const autoTalents = (spec.talents ?? [])
      .filter(t => !t.choose || t.choose.length === 1)
      .map(t => t.choose ? t.choose[0] : t.label);

    return {
      label: game.i18n.localize(spec.label),
      specialist: spec.specialist,
      xp: startingXP(s.specialty),
      mods: this.#modsLabel(spec.characteristicMods),
      aptitudes: spec.aptitudes.map(k => game.i18n.localize(APTITUDES[k].label)),
      autoSkills,
      skillChoices,
      autoTalents,
      talentPicks,
      charChoice,
      traits: spec.traits,
      gear: spec.gear,
      notes: spec.notes ?? [],
      wounds: `${spec.woundsBase}+1к5`
    };
  }

  /** Selects for every multi-option talent grant the character must resolve. */
  #talentPicks(regiment, spec) {
    const s = this.state;
    const picks = [];
    const push = (id, label, options) => {
      if ( options.length > 1 ) picks.push({
        id, label, options: options.map(o => ({ value: o, label: o })), picked: s.talentPicks[id] ?? null
      });
    };
    const hw = HOMEWORLDS[regiment?.homeworld];
    if ( hw ) for ( const [i, t] of (hw.talents ?? []).entries() ) push(`hw-${i}`, game.i18n.localize(hw.label), t.choose ?? [t.label]);
    if ( regiment?.trainingDoctrines ) {
      for ( const key of regiment.trainingDoctrines ) {
        const d = TRAINING_DOCTRINES[key];
        for ( const [i, t] of (d.talents ?? []).entries() ) {
          push(`training-${key}-${i}`, game.i18n.localize(d.label), t.choose ?? [t.label]);
        }
      }
    }
    for ( const [i, t] of (spec.talents ?? []).entries() ) {
      push(`specialty-${i}`, game.i18n.localize(spec.label), t.choose ?? [t.label]);
    }
    return picks;
  }

  /** Doctrine aptitudes already granted by the specialty — each may be replaced («Склонности»). */
  #aptitudeConflicts(regiment) {
    const spec = SPECIALTIES[this.state.specialty];
    if ( !spec || !regiment ) return [];
    const conflicts = [];
    for ( const key of regiment.trainingDoctrines ?? [] ) {
      const apt = TRAINING_DOCTRINES[key]?.aptitude;
      if ( apt && spec.aptitudes.includes(apt) ) conflicts.push({
        aptitude: apt,
        label: game.i18n.localize(APTITUDES[apt].label),
        doctrine: game.i18n.localize(TRAINING_DOCTRINES[key].label)
      });
    }
    return conflicts;
  }

  #modsLabel(mods) {
    const parts = [];
    for ( const [key, mod] of Object.entries(mods?.fixed ?? {})) {
      parts.push(`${mod > 0 ? "+" : ""}${mod} ${CHARACTERISTICS[key].abbr}`);
    }
    if ( mods?.choice ) {
      parts.push(`${mods.choice.mod > 0 ? "+" : ""}${mods.choice.mod} к ${mods.choice.count} из [${mods.choice.options.map(k => CHARACTERISTICS[k].abbr).join(", ")}]`);
    }
    return parts.join(", ");
  }

  /** Human-readable lines for the review step. */
  #buildSummary(regiment) {
    const s = this.state;
    const lines = [];
    const spec = SPECIALTIES[s.specialty];
    if ( spec ) {
      lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.specialty"), value: game.i18n.localize(spec.label) });
      lines.push({
        label: game.i18n.localize("ONLY_WAR.Wizard.Label.aptitudes"),
        value: spec.aptitudes.map(k => game.i18n.localize(APTITUDES[k].label)).join(", ")
      });
    }
    lines.push({
      label: game.i18n.localize("ONLY_WAR.Wizard.Label.characteristics"),
      value: CHARACTERISTIC_KEYS.map(k => {
        const value = s.method === "point" ? 20 + (s.allocations[k] ?? 0) : s.values[k];
        return `${CHARACTERISTICS[k].abbr} ${value ?? "—"}`;
      }).join(", ")
    });
    lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.wounds"), value: String(s.woundsTotal ?? "—") });
    lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.fate"), value: String(s.fate ?? "—") });
    lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.xp"), value: String(s.specialty ? startingXP(s.specialty) : "—") });
    lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.name"), value: s.name || "—" });
    const personality = s.personalityIndex != null ? PERSONALITIES[s.personalityIndex] : null;
    lines.push({
      label: game.i18n.localize("ONLY_WAR.Wizard.Label.personality"),
      value: personality ? personality.name : "—"
    });
    lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.origin"), value: s.origin || "—" });
    lines.push({ label: game.i18n.localize("ONLY_WAR.Wizard.Label.rank"), value: s.rank || "—" });
    if ( s.companionName ) {
      const cp = s.companionPersonalityIndex != null ? PERSONALITIES[s.companionPersonalityIndex] : null;
      lines.push({
        label: game.i18n.localize("ONLY_WAR.Wizard.Label.companion"),
        value: cp ? `${s.companionName} (${cp.name})` : s.companionName
      });
    }
    return lines;
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  static #onSelectSpecialty(event, button) {
    this._captureStepInputs();
    const key = button.dataset.key;
    if ( this.state.specialty !== key ) {
      this.state.specialty = key;
      this.state.characteristicChoice = null;
      this.state.skillChoices = [];
      this.state.talentPicks = {};
      this.state.aptitudeReplacements = {};
    }
    this.render();
  }

  static #onRollAll() {
    this._captureStepInputs();
    for ( const key of CHARACTERISTIC_KEYS ) this.state.values[key] = rollCharacteristic();
    this.render();
  }

  static #onRollOne(event, button) {
    this._captureStepInputs();
    this.state.values[button.dataset.key] = rollCharacteristic();
    this.render();
  }

  static #onRollWounds() {
    this._captureStepInputs();
    const s = this.state;
    const spec = SPECIALTIES[s.specialty];
    const hw = HOMEWORLDS[this.regiment?.homeworld];
    const base = (spec?.woundsBase ?? 0) + (hw?.woundsMod ?? 0);
    s.woundsRoll = rollWounds();
    s.woundsTotal = base + s.woundsRoll;
    this.render();
  }

  static #onRollFate() {
    this._captureStepInputs();
    this.state.fate = rollFate();
    this.render();
  }

  static #onRollName() {
    this._captureStepInputs();
    const s = this.state;
    s.name = rollName(s.gender, s.nameType);
    this.render();
  }

  static #onRollPersonality() {
    this._captureStepInputs();
    this.state.personalityIndex = PERSONALITIES.indexOf(rollPersonality());
    this.render();
  }

  static #onRollCompanionName() {
    this._captureStepInputs();
    const s = this.state;
    s.companionName = rollName(s.gender, s.nameType);
    this.render();
  }

  static #onRollCompanionPersonality() {
    this._captureStepInputs();
    this.state.companionPersonalityIndex = PERSONALITIES.indexOf(rollPersonality());
    this.render();
  }

  /* -------------------------------------------- */
  /*  Validation                                  */
  /* -------------------------------------------- */

  /** @override */
  _validateStep(stepId) {
    const s = this.state;
    switch ( stepId ) {
      case "characteristics": {
        const hw = HOMEWORLDS[this.regiment?.homeworld];
        if ( hw?.characteristicMods?.choice && s.homeworldChoices.length !== hw.characteristicMods.choice.count ) {
          return game.i18n.localize("ONLY_WAR.Wizard.Error.homeworldChoices", { n: hw.characteristicMods.choice.count });
        }
        if ( s.method === "random" ) {
          if ( CHARACTERISTIC_KEYS.some(k => s.values[k] == null) ) {
            return game.i18n.localize("ONLY_WAR.Wizard.Error.rollAll");
          }
        } else if ( s.method === "point" ) {
          const spent = CHARACTERISTIC_KEYS.reduce((sum, k) => sum + (s.allocations[k] ?? 0), 0);
          if ( spent !== POINT_POOL ) {
            return game.i18n.localize("ONLY_WAR.Wizard.Error.pointPool", { spent, pool: POINT_POOL });
          }
        } else return game.i18n.localize("ONLY_WAR.Wizard.Error.method");
        return null;
      }
      case "specialty": {
        if ( !s.specialty ) return game.i18n.localize("ONLY_WAR.Wizard.Error.specialty");
        const detail = this.#specialtyDetailView(this.regiment);
        if ( detail.charChoice && !s.characteristicChoice ) {
          return game.i18n.localize("ONLY_WAR.Wizard.Error.characteristicChoice");
        }
        for ( const group of detail.skillChoices ) {
          if ( !s.skillChoices[group.index] ) return game.i18n.localize("ONLY_WAR.Wizard.Error.skillChoice");
        }
        for ( const pick of detail.talentPicks ) {
          if ( !s.talentPicks[pick.id] ) {
            return game.i18n.localize("ONLY_WAR.Wizard.Error.talentChoice", { source: pick.label });
          }
        }
        return null;
      }
      case "vitals":
        if ( !s.woundsTotal || s.woundsTotal < 1 ) return game.i18n.localize("ONLY_WAR.Wizard.Error.wounds");
        if ( !s.fate || s.fate < 1 ) return game.i18n.localize("ONLY_WAR.Wizard.Error.fate");
        return null;
      case "identity":
        if ( !s.name?.trim() ) return game.i18n.localize("ONLY_WAR.Wizard.Error.characterName");
        return null;
      default:
        return null;
    }
  }

  /* -------------------------------------------- */
  /*  Creation                                    */
  /* -------------------------------------------- */

  /** @override */
  async _finish() {
    this._captureStepInputs();
    // Re-run every step's validation so a manual edit can't slip past an earlier gate.
    for ( const step of this.steps ) {
      const error = this._validateStep(step.id);
      if ( error ) {
        this.error = error;
        this.stepIndex = this.steps.indexOf(step);
        return this.render();
      }
    }
    const regiment = this.regiment;
    if ( !regiment ) {
      this.error = game.i18n.localize("ONLY_WAR.Wizard.Error.noRegiment");
      this.stepIndex = this.steps.length - 1;
      return this.render();
    }

    const s = this.state;
    const spec = SPECIALTIES[s.specialty];

    // --- Characteristics -------------------------------------------------
    const values = {};
    for ( const key of CHARACTERISTIC_KEYS ) {
      values[key] = s.method === "point" ? 20 + (s.allocations[key] ?? 0) : s.values[key];
    }
    const applyMods = mods => {
      for ( const [key, mod] of Object.entries(mods?.fixed ?? {})) values[key] += mod;
    };
    // Specialty characteristic mods (fixed + the wizard's chosen option).
    applyMods(spec.characteristicMods);
    if ( spec.characteristicMods?.choice ) values[s.characteristicChoice] += spec.characteristicMods.choice.mod;
    // Homeworld: fixed + the player's picked characteristics.
    const hw = HOMEWORLDS[regiment.homeworld];
    applyMods(hw.characteristicMods);
    for ( const key of s.homeworldChoices ) values[key] += hw.characteristicMods.choice.mod;
    // Regiment type and doctrines.
    applyMods(REGIMENT_TYPES[regiment.regimentType]?.characteristicMods);
    for ( const key of regiment.trainingDoctrines ?? [] ) applyMods(TRAINING_DOCTRINES[key]?.characteristicMods);

    // --- Aptitudes (booleans; duplicate doctrine aptitudes may be replaced) ---
    const aptitudes = {};
    for ( const key of spec.aptitudes ) aptitudes[key] = true;
    const conflicts = this.#aptitudeConflicts(regiment);
    let conflictIndex = 0;
    for ( const key of regiment.trainingDoctrines ?? [] ) {
      const apt = TRAINING_DOCTRINES[key]?.aptitude;
      if ( !apt ) continue;
      if ( aptitudes[apt] ) {
        const replacement = s.aptitudeReplacements[String(conflictIndex)];
        if ( replacement ) aptitudes[replacement] = true;
        conflictIndex++;
      } else aptitudes[apt] = true;
    }

    // --- Skills: merge same key+specialization, duplicate grants +1 rank («+10», cap Expert) ---
    const skillMap = new Map();
    const addSkills = list => {
      for ( const sk of list ?? [] ) {
        const id = `${sk.key}|${sk.specialization ?? ""}`;
        const rank = sk.rank ?? 1;
        if ( skillMap.has(id) ) skillMap.get(id).rank = Math.min(3, skillMap.get(id).rank + 1);
        else skillMap.set(id, { key: sk.key, specialization: sk.specialization ?? "", rank });
      }
    };
    addSkills(hw.skills);
    addSkills(COMMANDERS[regiment.commander]?.skills);
    addSkills(REGIMENT_TYPES[regiment.regimentType]?.skills);
    for ( const key of regiment.trainingDoctrines ?? [] ) addSkills(TRAINING_DOCTRINES[key]?.skills);
    for ( const key of regiment.gearDoctrines ?? [] ) addSkills(GEAR_DOCTRINES[key]?.skills);
    addSkills(spec.skills);
    // Chosen skill groups of the specialty.
    for ( const groupIndex of (spec.skillChoices ?? []).keys()) {
      const picked = s.skillChoices[groupIndex];
      if ( !picked ) continue;
      const [skillKey, specialization = ""] = picked.split("|");
      addSkills([{ key: skillKey, specialization, rank: 1 }]);
    }

    // --- Talents ----------------------------------------------------------
    const talentLabels = [];
    const addTalents = (list, idPrefix) => {
      for ( const [i, t] of (list ?? []).entries()) {
        if ( t.choose?.length ) {
          const pick = t.choose.length === 1 ? t.choose[0] : s.talentPicks[`${idPrefix}-${i}`];
          if ( pick && !talentLabels.includes(pick) ) talentLabels.push(pick);
        } else if ( t.label && !talentLabels.includes(t.label) ) talentLabels.push(t.label);
      }
    };
    addTalents(hw.talents, "hw");
    for ( const key of regiment.trainingDoctrines ?? [] ) addTalents(TRAINING_DOCTRINES[key].talents, `training-${key}`);
    for ( const key of regiment.gearDoctrines ?? [] ) addTalents(GEAR_DOCTRINES[key].talents, `gear-${key}`);
    addTalents(REGIMENT_TYPES[regiment.regimentType]?.talents, "type");
    addTalents(COMMANDERS[regiment.commander]?.talents, "commander");
    addTalents(spec.talents, "specialty");

    // --- Traits -----------------------------------------------------------
    const traitNames = [...new Set(spec.traits ?? [])];

    // --- Identity ---------------------------------------------------------
    const personality = s.personalityIndex != null ? PERSONALITIES[s.personalityIndex] : null;
    const companionPersonality = s.companionPersonalityIndex != null
      ? PERSONALITIES[s.companionPersonalityIndex] : null;

    // --- Actor ------------------------------------------------------------
    const actorData = {
      name: s.name.trim(),
      type: "character",
      system: {
        characteristics: Object.fromEntries(CHARACTERISTIC_KEYS.map(key => [key, { value: values[key] }])),
        wounds: { value: s.woundsTotal, max: s.woundsTotal },
        fate: { value: s.fate, max: s.fate },
        xp: { unspent: startingXP(s.specialty), spent: 0 },
        aptitudes,
        origin: s.origin ?? "",
        regiment: s.regiment ?? "",
        specialty: game.i18n.localize(spec.label),
        rank: s.rank ?? "",
        companion: { name: s.companionName ?? "", personality: companionPersonality?.name ?? "" },
        biography: personality
          ? `<p><strong>${game.i18n.localize("ONLY_WAR.Wizard.Label.personality")}:</strong> ${personality.name} — ${personality.desc}</p>`
          : ""
      }
    };
    const actor = await Actor.create(actorData);
    if ( !actor ) return;

    // --- Embedded items ---------------------------------------------------
    const items = [];
    for ( const sk of skillMap.values() ) {
      const label = game.i18n.localize(SKILLS[sk.key].label);
      items.push({
        name: sk.specialization ? `${label} (${sk.specialization})` : label,
        type: "skill",
        system: { key: sk.key, rank: sk.rank, specialization: sk.specialization }
      });
    }
    for ( const label of talentLabels ) {
      const paren = label.indexOf(" (");
      const name = paren > 0 ? label.slice(0, paren) : label;
      const rules = talentRulesFor(label);
      items.push({
        name,
        type: "talent",
        system: {
          level: rules?.level ?? 1,
          aptitude1: rules?.aptitudes?.[0] ?? "universal",
          aptitude2: rules?.aptitudes?.[1] ?? "universal",
          requirements: rules?.requirements ?? "",
          description: rules ? rulesHTML(rules.description) : "",
          specialization: paren > 0 ? label.slice(paren + 2, -1) : ""
        }
      });
    }
    for ( const name of traitNames ) {
      const rules = traitRulesFor(name);
      items.push({
        name,
        type: "trait",
        system: { description: rules ? rulesHTML(rules.description) : "" }
      });
    }
    if ( items.length ) await actor.createEmbeddedDocuments("Item", items);

    ui.notifications.info(game.i18n.localize("ONLY_WAR.Wizard.Notice.characterCreated", { name: actor.name }));
    actor.sheet.render(true);
    this.close();
  }
}
