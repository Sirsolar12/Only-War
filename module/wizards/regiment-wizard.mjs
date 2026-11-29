import CreationWizard from "./wizard-base.mjs";
import {
  HOMEWORLDS, COMMANDERS, REGIMENT_TYPES, TRAINING_DOCTRINES, GEAR_DOCTRINES,
  STANDARD_KIT, REGIMENT_POINTS, MAX_DOCTRINES, regimentSpent
} from "../content/regiment.mjs";
import { CHARACTERISTICS, SKILLS } from "../config.mjs";

const MODULE_ID = "only-war";

/**
 * Пошаговый мастер создания полка (Only War, гл. II «Создание полка»):
 * родной мир → командир → тип полка → доктрины → итог (12 очков, не более 3 доктрин).
 * The result is persisted in the world setting `only-war.regiment` and read by
 * the character creation wizard.
 */
export default class RegimentWizard extends CreationWizard {

  static DEFAULT_OPTIONS = {
    ...CreationWizard.DEFAULT_OPTIONS,
    window: {
      ...CreationWizard.DEFAULT_OPTIONS.window,
      title: "ONLY_WAR.Wizard.regimentTitle"
    },
    actions: {
      ...CreationWizard.DEFAULT_OPTIONS.actions,
      selectHomeworld: RegimentWizard.#onSelectHomeworld,
      selectCommander: RegimentWizard.#onSelectCommander,
      selectType: RegimentWizard.#onSelectType,
      toggleTraining: RegimentWizard.#onToggleTraining,
      toggleGear: RegimentWizard.#onToggleGear
    }
  };

  static PARTS = {
    ...CreationWizard.PARTS,
    body: { template: "systems/only-war/templates/wizard/regiment-body.hbs" }
  };

  steps = [
    { id: "homeworld", label: "ONLY_WAR.Wizard.Step.homeworld" },
    { id: "commander", label: "ONLY_WAR.Wizard.Step.commander" },
    { id: "type", label: "ONLY_WAR.Wizard.Step.type" },
    { id: "doctrines", label: "ONLY_WAR.Wizard.Step.doctrines" },
    { id: "review", label: "ONLY_WAR.Wizard.Step.review" }
  ];

  state = {
    name: "",
    homeworld: null,
    homeworldChoices: [],
    commander: null,
    regimentType: null,
    trainingDoctrines: [],
    gearDoctrines: [],
    notes: ""
  };

  /* -------------------------------------------- */
  /*  Context                                     */
  /* -------------------------------------------- */

  /** @override */
  async _prepareStepContext(stepId, context) {
    const s = this.state;
    const spent = regimentSpent(s);
    const shared = {
      spent,
      remaining: REGIMENT_POINTS - spent,
      homeworld: this.#homeworldView(),
      commander: this.#commanderView(),
      regimentType: this.#typeView(),
      standardKit: STANDARD_KIT
    };
    switch ( stepId ) {
      case "homeworld":
        return Object.assign(shared, {
          homeworlds: Object.entries(HOMEWORLDS).map(([key, hw]) => ({
            key,
            label: game.i18n.localize(hw.label),
            cost: hw.cost,
            selected: s.homeworld === key,
            notes: hw.notes,
            woundsMod: hw.woundsMod
          })),
          choice: this.#homeworldChoiceView()
        });
      case "commander":
        return Object.assign(shared, {
          commanders: Object.entries(COMMANDERS).map(([key, cmd]) => ({
            key,
            label: game.i18n.localize(cmd.label),
            cost: cmd.cost,
            selected: s.commander === key,
            details: this.#grantDetails(cmd)
          }))
        });
      case "type":
        return Object.assign(shared, {
          types: Object.entries(REGIMENT_TYPES).map(([key, type]) => ({
            key,
            label: game.i18n.localize(type.label),
            cost: type.cost,
            selected: s.regimentType === key,
            mods: this.#modsLabel(type.characteristicMods),
            details: this.#grantDetails(type),
            kit: type.kit
          }))
        });
      case "doctrines": {
        const doctrineCount = (s.regimentType ? 1 : 0) + s.trainingDoctrines.length + s.gearDoctrines.length;
        return Object.assign(shared, {
          doctrineCount,
          maxDoctrines: MAX_DOCTRINES,
          training: Object.entries(TRAINING_DOCTRINES).map(([key, d]) => ({
            key,
            label: game.i18n.localize(d.label),
            cost: d.cost,
            selected: s.trainingDoctrines.includes(key),
            details: this.#grantDetails(d),
            aptitude: d.aptitude ? game.i18n.localize(`ONLY_WAR.Aptitude.${d.aptitude}.label`) : null
          })),
          gear: Object.entries(GEAR_DOCTRINES).map(([key, d]) => ({
            key,
            label: game.i18n.localize(d.label),
            cost: d.cost,
            selected: s.gearDoctrines.includes(key),
            details: this.#grantDetails(d)
          }))
        });
      }
      case "review":
      default:
        return Object.assign(shared, {
          doctrineSummary: this.#doctrineSummary(),
          extraKitBudget: 30 + 2 * Math.max(0, REGIMENT_POINTS - spent),
          extraKitBudgetText: game.i18n.localize("ONLY_WAR.Wizard.Label.extraKitBudget", {
            n: 30 + 2 * Math.max(0, REGIMENT_POINTS - spent)
          }),
          nextLabel: game.i18n.localize("ONLY_WAR.Wizard.saveRegiment")
        });
    }
  }

  #homeworldView() {
    const hw = HOMEWORLDS[this.state.homeworld];
    return hw ? { label: game.i18n.localize(hw.label), cost: hw.cost } : null;
  }

  #commanderView() {
    const cmd = COMMANDERS[this.state.commander];
    return cmd ? { label: game.i18n.localize(cmd.label), cost: cmd.cost } : null;
  }

  #typeView() {
    const type = REGIMENT_TYPES[this.state.regimentType];
    return type ? { label: game.i18n.localize(type.label), cost: type.cost } : null;
  }

  /** Characteristic choice of the selected homeworld («+3 к двум из трёх»). */
  #homeworldChoiceView() {
    const hw = HOMEWORLDS[this.state.homeworld];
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

  /** Localized «+3 ЛС, −3 С» style label for fixed characteristic modifiers. */
  #modsLabel(mods) {
    if ( !mods?.fixed ) return "";
    return Object.entries(mods.fixed)
      .map(([key, mod]) => `${mod > 0 ? "+" : ""}${mod} ${CHARACTERISTICS[key].abbr}`)
      .join(", ");
  }

  /** Localized skill/talent lines granted by a content entry. */
  #grantDetails(entry) {
    const lines = [];
    for ( const skill of entry.skills ?? [] ) {
      lines.push(game.i18n.localize(SKILLS[skill.key].label)
        + (skill.specialization ? ` (${skill.specialization})` : ""));
    }
    for ( const talent of entry.talents ?? [] ) {
      lines.push(talent.choose ? talent.choose.join(" или ") : talent.label);
    }
    for ( const note of entry.notes ?? [] ) lines.push(note);
    return lines;
  }

  #doctrineSummary() {
    const s = this.state;
    const rows = [];
    const hw = HOMEWORLDS[s.homeworld];
    if ( hw ) rows.push({ label: game.i18n.localize(hw.label), cost: hw.cost });
    const cmd = COMMANDERS[s.commander];
    if ( cmd ) rows.push({ label: game.i18n.localize(cmd.label), cost: cmd.cost });
    const type = REGIMENT_TYPES[s.regimentType];
    if ( type ) rows.push({ label: game.i18n.localize(type.label), cost: type.cost });
    for ( const key of s.trainingDoctrines ) {
      rows.push({ label: game.i18n.localize(TRAINING_DOCTRINES[key].label), cost: TRAINING_DOCTRINES[key].cost });
    }
    for ( const key of s.gearDoctrines ) {
      rows.push({ label: game.i18n.localize(GEAR_DOCTRINES[key].label), cost: GEAR_DOCTRINES[key].cost });
    }
    return rows;
  }

  /* -------------------------------------------- */
  /*  Actions                                     */
  /* -------------------------------------------- */

  static #onSelectHomeworld(event, button) {
    const key = button.dataset.key;
    this._captureStepInputs();
    if ( this.state.homeworld !== key ) {
      this.state.homeworld = key;
      this.state.homeworldChoices = [];
      this.render();
    }
  }

  static #onSelectCommander(event, button) {
    this._captureStepInputs();
    this.state.commander = button.dataset.key;
    this.render();
  }

  static #onSelectType(event, button) {
    this._captureStepInputs();
    this.state.regimentType = button.dataset.key;
    this.render();
  }

  static #onToggleTraining(event, button) {
    this._captureStepInputs();
    toggleInArray(this.state.trainingDoctrines, button.dataset.key);
    this.render();
  }

  static #onToggleGear(event, button) {
    this._captureStepInputs();
    toggleInArray(this.state.gearDoctrines, button.dataset.key);
    this.render();
  }

  /* -------------------------------------------- */
  /*  Validation & finish                         */
  /* -------------------------------------------- */

  /** @override */
  _validateStep(stepId) {
    const s = this.state;
    switch ( stepId ) {
      case "homeworld":
        if ( !s.name?.trim() ) return game.i18n.localize("ONLY_WAR.Wizard.Error.regimentName");
        if ( !s.homeworld ) return game.i18n.localize("ONLY_WAR.Wizard.Error.homeworld");
        if ( s.homeworldChoices.length !== HOMEWORLDS[s.homeworld].characteristicMods.choice?.count ) {
          return game.i18n.localize("ONLY_WAR.Wizard.Error.homeworldChoices", {
            n: HOMEWORLDS[s.homeworld].characteristicMods.choice?.count ?? 0
          });
        }
        return null;
      case "commander":
        return s.commander ? null : game.i18n.localize("ONLY_WAR.Wizard.Error.commander");
      case "type":
        return s.regimentType ? null : game.i18n.localize("ONLY_WAR.Wizard.Error.regimentType");
      case "doctrines": {
        const spent = regimentSpent(s);
        if ( spent > REGIMENT_POINTS ) {
          return game.i18n.localize("ONLY_WAR.Wizard.Error.overBudget", { spent, max: REGIMENT_POINTS });
        }
        const count = 1 + s.trainingDoctrines.length + s.gearDoctrines.length;
        if ( count > MAX_DOCTRINES ) {
          return game.i18n.localize("ONLY_WAR.Wizard.Error.tooManyDoctrines", { max: MAX_DOCTRINES });
        }
        return null;
      }
      default:
        return null;
    }
  }

  /** @override */
  async _finish() {
    this._captureStepInputs();
    // Re-run every step's validation so a late edit can't bypass an earlier gate.
    for ( const step of this.steps ) {
      const error = this._validateStep(step.id);
      if ( error ) {
        this.error = error;
        this.stepIndex = this.steps.indexOf(step);
        return this.render();
      }
    }
    const data = foundry.utils.deepClone(this.state);
    data.spent = regimentSpent(data);
    await game.settings.set(MODULE_ID, "regiment", data);
    ui.notifications.info(game.i18n.localize("ONLY_WAR.Wizard.Notice.regimentSaved", { name: data.name }));
    this.close();
  }
}

/** Toggle a key inside an array (in place). */
function toggleInArray(array, key) {
  const i = array.indexOf(key);
  if ( i >= 0 ) array.splice(i, 1);
  else array.push(key);
}
