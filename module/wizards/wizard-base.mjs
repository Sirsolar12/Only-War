const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Shared machinery for the step-by-step creation wizards («Создание полка» / «Создание персонажа»).
 *
 * A wizard is a multi-step ApplicationV2: PARTS `header` (progress), `body` (current step),
 * `footer` (Back/Next). The root is a plain <div> — navigation is handled by `data-action`
 * buttons (`type="button"`), so no form submission is involved. Every input that belongs to the
 * wizard state carries `data-field="<stateKey>"`; values are captured into `this.state` right
 * before a step transition.
 */
export default class CreationWizard extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    classes: ["only-war", "creation-wizard"],
    tag: "div",
    window: {
      icon: "fa-solid fa-hat-wizard",
      resizable: true,
      contentClasses: ["standard-form"]
    },
    position: { width: 640, height: "auto" },
    actions: {
      back: CreationWizard.#onBack,
      next: CreationWizard.#onNext
    }
  };

  /** @type {object} Mutable per-wizard state, keyed by `data-field` names. */
  state = {};

  /** Current step index. @type {number} */
  stepIndex = 0;

  /** @type {{id: string, label: string}[]} */
  steps = [];

  /** @type {string|null} Message of a failed step validation, shown in the footer. */
  error = null;

  /**
   * @override
   * Subclasses add their own `body` part (step content); header and footer are shared.
   */
  static PARTS = {
    header: { template: "systems/only-war/templates/wizard/wizard-header.hbs" },
    footer: { template: "systems/only-war/templates/wizard/wizard-footer.hbs" }
  };

  /* -------------------------------------------- */
  /*  Rendering                                   */
  /* -------------------------------------------- */

  /** @override */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    Object.assign(context, {
      appId: this.id,
      state: this.state,
      steps: this.steps.map((s, i) => ({
        ...s,
        label: game.i18n.localize(s.label),
        index: i,
        number: i + 1,
        current: i === this.stepIndex,
        done: i < this.stepIndex
      })),
      stepIndex: this.stepIndex,
      currentStep: this.steps[this.stepIndex]?.id,
      isFirst: this.stepIndex === 0,
      isLast: this.stepIndex === this.steps.length - 1,
      error: this.error,
      title: this.constructor.DEFAULT_OPTIONS.window.title
    });
    return Object.assign(context, await this._prepareStepContext(this.steps[this.stepIndex]?.id, context));
  }

  /**
   * Extra context for the current step. Implemented by subclasses.
   * @param {string} stepId
   * @param {object} context
   * @returns {Promise<object>}
   * @protected
   */
  async _prepareStepContext(stepId, context) { // eslint-disable-line no-unused-vars
    return {};
  }

  /* -------------------------------------------- */
  /*  Step navigation                             */
  /* -------------------------------------------- */

  /**
   * Copy every `[data-field]` input of the body part into `this.state`.
   * Checkboxes sharing a `data-field` (with `data-multiple`) become an array of checked values.
   * @protected
   */
  _captureStepInputs() {
    const grouped = new Map();
    for ( const input of this.element.querySelectorAll("[data-field]") ) {
      const key = input.dataset.field;
      let value;
      if ( input.type === "radio" ) {
        if ( input.checked ) grouped.set(key, input.value);
        continue;
      }
      if ( input.type === "checkbox" ) {
        if ( input.hasAttribute("data-multiple") ) {
          if ( !grouped.has(key) ) grouped.set(key, []);
          if ( input.checked ) grouped.get(key).push(input.value);
          continue;
        }
        value = input.checked;
      } else if ( input.type === "number" || input.dataset.type === "number" ) {
        value = input.value === "" ? null : Number(input.value);
      } else {
        value = input.value;
      }
      grouped.set(key, value);
    }
    for ( const [key, value] of grouped ) foundry.utils.setProperty(this.state, key, value);
  }

  /**
   * Validate the step being left. Return an error string to block navigation, or null/undefined.
   * @param {string} stepId
   * @returns {string|null}
   * @protected
   */
  _validateStep(stepId) { // eslint-disable-line no-unused-vars
    return null;
  }

  /** Advance to the next step (or finish on the last one). `this` is bound to the app by AppV2 actions. */
  static async #onNext() {
    this._captureStepInputs();
    const stepId = this.steps[this.stepIndex].id;
    const error = this._validateStep(stepId);
    if ( error ) {
      this.error = error;
      return this.render();
    }
    this.error = null;
    if ( this.stepIndex < this.steps.length - 1 ) {
      this.stepIndex++;
      return this.render();
    }
    await this._finish();
  }

  /** Return to the previous step. */
  static async #onBack() {
    this._captureStepInputs();
    this.error = null;
    if ( this.stepIndex > 0 ) this.stepIndex--;
    return this.render();
  }

  /**
   * Called on the last step's Next. Implemented by subclasses: persist and close.
   * @returns {Promise<void>}
   * @protected
   */
  async _finish() {}

  /* -------------------------------------------- */
  /*  Helpers                                     */
  /* -------------------------------------------- */

  /**
   * Roll a formula synchronously and store the result (dice helpers in content are sync by design:
   * the wizard is the only caller and Foundry's Roll.evaluateSync is available in v14).
   * @param {string} formula
   * @returns {number}
   * @protected
   */
  _roll(formula) {
    return Roll.create(formula).evaluateSync().total;
  }
}
