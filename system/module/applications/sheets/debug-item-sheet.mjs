/**
 * Отладочный лист предмета (OW-UI-ATTACK-SLICE п. 4, D-144; OW-DATA-ITEM п. 8 — все шесть типов
 * фазы 1, поля нового типа минимальные). Форма отправляется целиком (`submitOnChange`).
 * Правила `system.rules` в фазе 1 только хранятся и проверяются — на листе не редактируются
 * (применение — фаза 2). Секция weapon/armour — срез (`OW-UI-ATTACK-SLICE` п. 4).
 * @rule OW-DATA-ITEM
 * @rule OW-UI-ATTACK-SLICE
 */
import { AMMO_CATALOG } from "../../data/ammo-special.mjs";

const { HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Подготовка пары склонностей таланта из двух `<select>` листа (D-155, OW-DATA-ITEM кейс 40):
 * пустой вариант = «склонности не заданы». Ровно одна выбранная склонность — `undefined`
 * (ключ не уходит в submit data, на документе остаётся `[]`); ни одной — `[]` (та же
 * невалидация, что и раньше, инвариант п. 8); две — массив из двух.
 * @rule OW-DATA-ITEM
 * @param {*} v0 значение `system.aptitudes.0` из формы
 * @param {*} v1 значение `system.aptitudes.1` из формы
 * @returns {string[]|undefined} нормализованный массив или `undefined` — «не отправлять»
 */
export function prepareAptitudes(v0, v1) {
  const clean = [v0, v1]
    .map((v) => (typeof v === "string" ? v.trim() : ""))
    .filter((v) => v !== "");
  return clean.length === 1 ? undefined : clean;
}

export class DebugItemSheet extends HandlebarsApplicationMixin(foundry.applications.sheets.ItemSheetV2) {
  /** @internal */
  static DEFAULT_OPTIONS = {
    classes: ["only-war", "sheet", "item", "debug-item"],
    position: { width: 480, height: 560 }, // прокрутка (PITFALLS §5, прогон 1 п. 2)
    window: { resizable: true, contentClasses: ["standard-form"] },
    form: { submitOnChange: true },
  };

  /** @internal */
  static PARTS = {
    root: { template: "systems/only-war/templates/item/debug-sheet.hbs" },
  };

  /**
   * Контекст шаблона: флаги типов (`isWeapon`…`isTrait`), снимок `system` предмета, варианты
   * `<select>` и признаки зон брони. Помощников `selected`/`contains` в v14 нет (PITFALLS §5,
   * прогон 1 п. 1) — варианты для `selectOptions` и `locationChoices` собирает контекст.
   * @rule OW-DATA-ITEM
   */
  async _prepareContext(options) {
    const context = await super._prepareContext(options);
    const sys = this.item.system;
    const type = this.item.type;
    const choiceList = (name) => Object.entries(CONFIG.OW[name] ?? {}).map(([value, v]) => ({ value, label: v.label }));
    return {
      ...context,
      docName: this.item.name, // поле имени (п. 4, прогон 2)
      // Заряды в обойме и осечка — ручные операции Мастера (⚙️ A7, A8): у остальных поля отключены
      // (отключённые поля форма не отправляет) — прогон 3
      isGM: game.user.isGM === true,
      isWeapon: type === "weapon",
      isArmour: type === "armour",
      isGear: type === "gear",
      isAmmo: type === "ammo",
      isTalent: type === "talent",
      isTrait: type === "trait",
      system: sys,
      classChoices: choiceList("weaponClasses"),
      damageTypeChoices: choiceList("damageTypes"),
      // Q-257-2: контракт selectOptions v14 — строки и в value, и в selected (NumberField модели
      // приводит строку из формы обратно в число)
      damageSizeChoices: [{ value: "5", label: "к5" }, { value: "10", label: "к10" }],
      damageSizeSelected: sys.damage?.s === undefined ? undefined : String(sys.damage.s),
      armourTypeChoices: choiceList("armourTypes"),
      locationChoices: Object.entries(CONFIG.OW.hitLocations ?? {}).map(([id, v]) => ({
        id,
        label: game.i18n.localize(v.label),
        checked: (sys.locations ?? []).includes(id), // входит ли зона в брони
      })),
      // OW-DATA-ITEM пп. 2–6: перезарядка, доступность/качество (`physical`), каталог боеприпасов,
      // категория особенности
      reloadChoices: [{ value: "none", label: "OW.Item.Weapon.FIELDS.reload.none.label" },
        { value: "half", label: "OW.Item.Weapon.FIELDS.reload.half.label" },
        { value: "full", label: "OW.Item.Weapon.FIELDS.reload.full.label" },
        { value: "multiFull", label: "OW.Item.Weapon.FIELDS.reload.multiFull.label" }],
      availabilityChoices: choiceList("availability"),
      craftsmanshipChoices: choiceList("craftsmanship"),
      ammoCatalogChoices: [{ value: "", label: "OW.Item.Ammo.FIELDS.catalogIdNone.label" },
        ...Object.keys(AMMO_CATALOG)],
      traitCategoryChoices: [{ value: "creature", label: "OW.Item.Trait.CATEGORY.creature.label" },
        { value: "regiment", label: "OW.Item.Trait.CATEGORY.regiment.label" },
        { value: "vehicle", label: "OW.Item.Trait.CATEGORY.vehicle.label" }],
      aptitude0: sys.aptitudes?.[0] ?? "",
      aptitude1: sys.aptitudes?.[1] ?? "",
      // D-155: два select с пустым вариантом «—»; подписи локализованы здесь — пустой вариант
      // без ключа локализации не проходит через localize (контракт selectOptions)
      aptitudeChoices: [
        { value: "", label: "—" },
        ...Object.entries(CONFIG.OW.aptitudes ?? {}).map(([value, v]) => ({ value, label: game.i18n.localize(v.label) })),
      ],
    };
  }

  /**
   * Обработка данных формы (D-155, OW-DATA-ITEM кейс 40, Q-282 1.1): две склонности таланта
   * нормализуются здесь — одна выбранная не сохраняется (пустой вариант), `[]` уходит как
   * «не заданы». Точка выбрана потому, что базовый `_prepareSubmitData` вызывает этот хук и
   * затем валидирует результат (`document.validate`) до возврата — правка после
   * `super._prepareSubmitData` опоздала бы к валидации v14 (порядок «`_processFormData` →
   * `validate` → возврат» моделирует мок `DocumentSheetV2` в tests/foundry/slice-templates.test.mjs).
   * Кидать исключение здесь нельзя — хук синхронный (тип ApplicationV2).
   * @rule OW-DATA-ITEM
   * @param {Event|null} event событие отправки
   * @param {HTMLFormElement} form форма
   * @param {FormDataExtended} formData данные формы
   * @returns {object} развёрнутые данные формы после нормализации
   */
  _processFormData(event, form, formData) {
    const data = super._processFormData(event, form, formData) ?? {};
    const fo = formData?.object ?? {};
    const k0 = "system.aptitudes.0";
    const k1 = "system.aptitudes.1";
    if (!(k0 in fo) && !(k1 in fo)) return data; // не лист таланта или поля не отправлены
    const apt = prepareAptitudes(fo[k0], fo[k1]);
    // убрать любую форму представления склонностей, собранную суперклассом
    delete data[k0];
    delete data[k1];
    if (data.system && typeof data.system === "object") delete data.system.aptitudes;
    if (apt !== undefined) {
      if (data.system && typeof data.system === "object") data.system.aptitudes = apt;
      else data.system = { aptitudes: apt };
    }
    return data;
  }
}
