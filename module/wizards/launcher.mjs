import RegimentWizard from "./regiment-wizard.mjs";
import CharacterWizard from "./character-wizard.mjs";

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Entry point registered as a `game.settings` menu (Настройки игры → Мир → Система Only War).
 * Two buttons open the creation wizards; each wizard is an independent ApplicationV2 instance.
 */
export default class WizardLauncher extends HandlebarsApplicationMixin(ApplicationV2) {

  static DEFAULT_OPTIONS = {
    id: "only-war-wizard-launcher",
    classes: ["only-war", "wizard-launcher-window"],
    tag: "div",
    window: {
      title: "ONLY_WAR.Wizard.launcherTitle",
      icon: "fa-solid fa-hat-wizard",
      contentClasses: ["standard-form"]
    },
    position: { width: 440 },
    actions: {
      openRegiment: WizardLauncher.#openRegiment,
      openCharacter: WizardLauncher.#openCharacter
    }
  };

  static PARTS = {
    body: { template: "systems/only-war/templates/wizard/launcher.hbs" }
  };

  static #openRegiment() {
    new RegimentWizard().render(true);
  }

  static #openCharacter() {
    new CharacterWizard().render(true);
  }
}
