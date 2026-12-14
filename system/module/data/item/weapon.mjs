/**
 * Оружие Foundry (`OW-DATA-ITEM` п. 2; поля среза `OW-UI-ATTACK-SLICE` п. 1.2, D-144 — без
 * изменений): класс, дистанция, режимы стрельбы, структурный урон (`n`, `s`, `flat`, `type` —
 * ⚙️ A5, D-147: урон отдельными полями, строковой формулы нет), бронебойность, обойма, флажок
 * осечки. Добавлено в фазе 1: `reload`, `qualities`, `rules` и миксин `physical`.
 * @rule OW-DATA-ITEM
 * @rule OW-UI-ATTACK-SLICE
 */
import { BaseItemData } from "./base-item.mjs";
import { intField } from "../fields.mjs";
import { physicalFields } from "./physical.mjs";
import { rulesField } from "../rules.mjs";
import { formatDamage } from "../item-damage.mjs";
import { assertItemSystem } from "../model-checks.mjs";

const { BooleanField, NumberField, SchemaField, StringField, TypedObjectField } = foundry.data.fields;

/**
 * Схема оружия: поля среза + `reload`, `qualities`, `physical`, `rules` (п. 2).
 * `qualities` — карта «id особенности из `CONFIG.OW.weaponQualities` → X или `null`»; неизвестный
 * ключ — ошибка: `validateKey` бросает `RangeError` (в v14 `false` молча удаляет ключ — так
 * нельзя, Q-262 B1).
 * @rule OW-DATA-ITEM
 */
export class WeaponData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["OW.Item.Weapon"];

  /** @internal */
  static defineSchema() {
    return {
      ...super.defineSchema(),
      class: new StringField({ required: true, initial: "basic", choices: () => CONFIG.OW.weaponClasses }),
      range: intField(0, { min: 0 }), // м
      rof: new SchemaField({ // 0 — режима нет (п. 1.2)
        single: new BooleanField({ required: true, initial: true }),
        semi: intField(0, { min: 0 }),
        full: intField(0, { min: 0 }),
      }),
      damage: new SchemaField({
        n: intField(1, { min: 1 }),
        s: new NumberField({ required: true, nullable: false, integer: true, initial: 10, choices: [5, 10] }), // к5 — к10 пополам (D-014)
        flat: intField(0),
        type: new StringField({ required: true, initial: "impact", choices: () => CONFIG.OW.damageTypes }),
      }),
      pen: intField(0, { min: 0 }),
      clip: new SchemaField({
        value: intField(0, { min: 0 }),
        max: intField(0, { min: 0 }),
      }),
      jammed: new BooleanField({ required: true, initial: false }),
      // Перезарядка [Ц3]: «2 ПД» → { type: "multiFull", count: 2 }; `count` читается только при multiFull.
      reload: new SchemaField({
        type: new StringField({ required: true, initial: "full", choices: ["none", "half", "full", "multiFull"] }),
        count: intField(2, { min: 2 }),
      }),
      // Ключ — id особенности из CONFIG.OW.weaponQualities, значение — X или null [Ц4]. Неизвестный
      // ключ — ошибка: validateKey бросает RangeError (в v14 явный возврат false молча удаляет
      // ключ — так нельзя, Q-262 B1; TypedObjectField.Options.validateKey).
      qualities: new TypedObjectField(
        new NumberField({ required: true, nullable: true, integer: true, initial: null }),
        { validateKey: (key) => {
          // D-149 (Q-270 R1): принадлежность реестру — только собственный ключ (наследуемые
          // имена вроде toString не проходят как id особенности)
          if (!Object.hasOwn(CONFIG.OW.weaponQualities, key)) {
            throw new RangeError(`system.qualities: неизвестная особенность оружия «${key}» (реестр CONFIG.OW.weaponQualities)`);
          }
        } },
      ),
      ...physicalFields(),
      rules: rulesField(), // п. 7
    };
  }

  /**
   * Производное: `damage.formula` — показ урона без типа («1к10+3»), компонент записи [Ц2].
   * @rule OW-DATA-ITEM
   */
  prepareDerivedData() {
    this.damage.formula = formatDamage(this.damage);
  }

  /**
   * Инварианты предмета — `assertItemSystem` (п. 8); путь создания.
   * @rule OW-DATA-ITEM
   * @param {object} data источник
   * @throws {RangeError} нарушен инвариант
   */
  static validateJoint(data) {
    super.validateJoint(data);
    assertItemSystem("weapon", data);
  }
}
