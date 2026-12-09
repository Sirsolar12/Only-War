/**
 * Оружие среза Foundry (OW-UI-ATTACK-SLICE п. 1.2, D-144): класс, дистанция, режимы стрельбы,
 * структурный урон (`n`, `s`, `flat`, `type` — ⚙️ A5, расходится с `DATA_MODEL.md` §5.2; конвертер
 * формул — фаза 1), бронебойность, обойма, флажок осечки. Класс переезжает из `base-item.mjs`.
 * @rule OW-UI-ATTACK-SLICE
 * @internal каркас схемы, механики не содержит
 */
import { BaseItemData } from "./base-item.mjs";
import { intField } from "../fields.mjs";

const { BooleanField, NumberField, SchemaField, StringField } = foundry.data.fields;

/**
 * Схема оружия среза: класс, дистанция, режимы, структурный урон, ББ, обойма, осечка (п. 1.2).
 * @internal каркас схемы, механики не содержит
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
    };
  }
}
