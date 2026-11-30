const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Friendly Russian Parameter Catalog for Visual `ActiveEffect V2` Builder (no raw `system.*` paths needed!).
 */
export const EFFECT_TARGET_CATALOG = Object.freeze({
  "system.characteristics.ws.modifier": "Ближний Бой (ББ)",
  "system.characteristics.bs.modifier": "Дальний Бой (ДБ)",
  "system.characteristics.s.modifier": "Сила (Сил)",
  "system.characteristics.t.modifier": "Выносливость (Вын)",
  "system.characteristics.ag.modifier": "Ловкость (Лов)",
  "system.characteristics.int.modifier": "Интеллект (Инт)",
  "system.characteristics.per.modifier": "Восприятие (Вос)",
  "system.characteristics.wp.modifier": "Сила Воли (СВ)",
  "system.characteristics.fel.modifier": "Товарищество (Тов)",
  "system.characteristics.s.unnatural": "Сверхъестественная Сила (+X)",
  "system.characteristics.t.unnatural": "Сверхъестественная Выносливость (+X)",
  "system.characteristics.ag.unnatural": "Сверхъестественная Ловкость (+X)",
  "system.wounds.max": "Максимум Ран (ОЗ)",
  "system.fatigue.bonus": "Порог Усталости (+X)",
  "system.movement.bonus": "Бонус Скорости движения (м)",
  "system.initiative.bonus": "Бонус Инициативы",
  "system.psy.bonus": "Бонус Пси-рейтинга",
  "system.combatState.coverAp": "Бонус Укрытия / Защиты (ОБ)",
  "system.combatState.bonusReactions": "Дополнительные Реакции в раунде"
});

export function buildVisualEffectPayload({
  effectName = "Благословение Императора",
  targetKey = "system.characteristics.wp.modifier",
  mode = "add",
  value = 10,
  disabled = false
} = {}) {
  return {
    name: effectName,
    img: "icons/svg/aura.svg",
    disabled: Boolean(disabled),
    system: {
      changes: [
        {
          key: targetKey,
          type: mode,
          value: Number(value)
        }
      ]
    }
  };
}

export default class EffectBuilderApp extends HandlebarsApplicationMixin(ApplicationV2) {
  constructor(options = {}) {
    super(options);
    this.parentDoc = options.parentDoc ?? globalThis.game?.user?.character ?? null;
  }

  static DEFAULT_OPTIONS = {
    id: "ow-effect-builder",
    classes: ["only-war", "ow-sheet", "ow-studio-app"],
    tag: "div",
    position: { width: 620, height: 420 },
    window: {
      icon: "fa-solid fa-sparkles",
      title: "ONLY_WAR.Studio.effectBuilderTitle",
      resizable: true
    },
    actions: {
      createVisualEffect: EffectBuilderApp.#onCreateVisualEffect
    }
  };

  static PARTS = {
    main: { template: "systems/only-war/templates/studio/effect-builder.hbs" }
  };

  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    context.targets = Object.entries(EFFECT_TARGET_CATALOG).map(([key, label]) => ({ key, label }));
    return context;
  }

  static async #onCreateVisualEffect() {
    if (!this.parentDoc) return;
    const root = this.element;
    const payload = buildVisualEffectPayload({
      effectName: root?.querySelector("[name='efName']")?.value || "Боевой эффект",
      targetKey: root?.querySelector("[name='efKey']")?.value || "system.characteristics.wp.modifier",
      mode: root?.querySelector("[name='efMode']")?.value || "add",
      value: Number(root?.querySelector("[name='efVal']")?.value || 10)
    });
    await ActiveEffect.implementation.create(payload, { parent: this.parentDoc });
    this.close();
  }
}
