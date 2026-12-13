/**
 * Отладочный лист актёра среза Foundry (OW-UI-ATTACK-SLICE п. 4, D-144): общий для `character`
 * и `npc`; характеристики (ввод + `total`/`bonus` только чтение), раны, усталость, размер,
 * ранги «Уклонения»/«Парирования», флажок `named` только у `npc`; список оружия с кнопками
 * «Атаковать»/«Перезарядить»/«Открыть»/«Удалить» и брони. Флажок `jammed` и «Перезарядить» —
 * ручные отладочные операции Мастера (⚙️ A7, A8), не действия по правилам.
 * Фаза 1 (`OW-DATA-ACTOR` пп. 3–4): у `character` — опыт, склонности (multi-checkbox), судьба
 * (max/value), безумие, развращённость; у `npc` — ОБ статблока по зонам.
 * @rule OW-UI-ATTACK-SLICE
 * @rule OW-DATA-ACTOR
 */
import { startAttack } from "../../automation/attack-flow.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;

export class DebugActorSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ActorSheetV2) {
  /** @internal */
  static DEFAULT_OPTIONS = {
    classes: ["only-war", "sheet", "actor", "debug-actor"],
    position: { width: 560, height: 700 }, // прокрутка (PITFALLS §5, прогон 1 п. 2)
    window: { resizable: true, contentClasses: ["standard-form"] },
    form: { submitOnChange: true },
    actions: {
      attack: DebugActorSheet.#onAttack,
      reload: DebugActorSheet.#onReload,
      toggleJammed: DebugActorSheet.#onToggleJammed,
      toggleEquipped: DebugActorSheet.#onToggleEquipped,
      openItem: DebugActorSheet.#onOpenItem,
      deleteItem: DebugActorSheet.#onDeleteItem,
      newWeapon: DebugActorSheet.#onNewWeapon,
      newArmour: DebugActorSheet.#onNewArmour,
    },
  };

  /** @internal */
  static PARTS = {
    root: { template: "systems/only-war/templates/actor/debug-sheet.hbs" },
  };

  /**
   * Контекст шаблона: характеристики с производными, раны, ранги умений, списки оружия/брони,
   * `isNpc` — флажок `named` только у NPC.
   * @rule OW-UI-ATTACK-SLICE
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.actor.system;
    const items = Array.from(this.actor.items ?? []);
    // Q-271 R1/C-081: SetField — в рантайме Set (PITFALLS §5); членство — Set.has. Форма
    // <multi-checkbox> при сохранении отдаёт массив значений — нормализуем iterable к Set,
    // допустимость набора проверит _preUpdate (assertActorSystem).
    const aptitudes = sys.aptitudes instanceof Set ? sys.aptitudes : new Set(sys.aptitudes ?? []);
    return {
      ...context,
      docName: this.actor.name, // поле имени (п. 4, прогон 2)
      isGM: game.user.isGM === true, // перезарядка/заклинивание — только Мастер (ревью Q-252 F-11)
      isNpc: this.actor.type === "npc",
      isCharacter: this.actor.type === "character",
      charKeys: ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"],
      characteristics: sys.characteristics,
      wounds: sys.wounds,
      fatigue: sys.fatigue,
      size: sys.size,
      named: sys.named ?? false,
      skills: sys.skills,
      // OW-DATA-ACTOR пп. 3–4: минимальные поля новых полей фазы 1 (судьба — max/value;
      // temporary/insanity/corruption — только хранение, правила в фазах 10–11)
      experience: sys.experience ?? {},
      fate: sys.fate ?? {},
      insanity: sys.insanity ?? 0,
      corruption: sys.corruption ?? 0,
      aptitudeChoices: Object.entries(CONFIG.OW.aptitudes ?? {}).map(([id, v]) => ({
        id,
        label: game.i18n.localize(v.label),
        checked: aptitudes.has(id), // Q-271 R1/C-081: SetField — в рантайме Set, членство через Set.has
      })),
      npcArmour: Object.entries(CONFIG.OW.hitLocations ?? {}).map(([id, v]) => ({
        id,
        label: game.i18n.localize(v.label),
        value: sys.armour?.[id] ?? 0, // ОБ статблока по зонам (D-147)
      })),
      weapons: items.filter((it) => it.type === "weapon").map((it) => ({
        id: it.id, name: it.name, ...it.weaponView(),
      })),
      armour: items.filter((it) => it.type === "armour").map((it) => ({
        id: it.id, name: it.name, ap: it.system.ap, locations: it.system.locations,
        type: it.system.type, layer: it.system.layer, equipped: it.system.equipped,
        // PITFALLS §5 (прогон 1 п. 1): помощника join в v14 нет — готовая строка локализованных зон
        locationsLine: (it.system.locations ?? [])
          .map((id) => game.i18n.localize(CONFIG.OW.hitLocations?.[id]?.label ?? id)).join(", "),
      })),
    };
  }

  /** «Атаковать» (п. 3.1 шаг 1): `data-item-id` оружия → `startAttack`. @internal */
  static #onAttack(event, button) {
    const item = this.actor.items.get(button.dataset.itemId);
    if (item) startAttack(this.actor, item);
  }

  /** «Перезарядить» — ручная отладочная операция Мастера (⚙️ A8, ревью Q-252 F-11): обойма полная, без траты действия. @internal */
  static #onReload(event, button) {
    if (game.user.isGM !== true) return;
    const item = this.actor.items.get(button.dataset.itemId);
    if (item?.system?.clip) item.update({ "system.clip.value": item.system.clip.max });
  }

  /** Флажок «Заклинило» — ручная отладочная операция Мастера (⚙️ A7, ревью Q-252 F-11). @internal */
  static #onToggleJammed(event, button) {
    if (game.user.isGM !== true) return;
    const item = this.actor.items.get(button.dataset.itemId);
    if (item?.type === "weapon") item.update({ "system.jammed": button.checked === true });
  }

  /** Флажок «Надета» брони — прямое изменение предмета. @internal */
  static #onToggleEquipped(event, button) {
    const item = this.actor.items.get(button.dataset.itemId);
    if (item?.type === "armour") item.update({ "system.equipped": button.checked === true });
  }

  /** @internal */
  static #onOpenItem(event, button) {
    const item = this.actor.items.get(button.dataset.itemId);
    if (item?.sheet) item.sheet.render(true);
  }

  /** @internal */
  static #onDeleteItem(event, button) {
    const item = this.actor.items.get(button.dataset.itemId);
    if (item) item.delete();
  }

  /** @internal */
  static #onNewWeapon() {
    this.actor.createEmbeddedDocuments("Item", [{
      type: "weapon", name: game.i18n.localize("OW.Slice.newWeapon"),
      // Прогон 1 п. 4: корректный профиль ближнего оружия (умолчания модели class 'basic' не трогаем — C-055)
      system: { class: "melee", range: 0 },
    }]);
  }

  /** @internal */
  static #onNewArmour() {
    this.actor.createEmbeddedDocuments("Item", [{
      type: "armour", name: game.i18n.localize("OW.Slice.newArmour"),
    }]);
  }
}
