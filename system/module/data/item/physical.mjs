/**
 * Миксин `physical` (`OW-DATA-ITEM` п. 1): общие физические поля предметов `weapon`, `armour`,
 * `gear`, `ammo`. Качество есть у **всех** предметов [Ц5], а не только у оружия. Подключение —
 * спред в `defineSchema` конкретной модели: `...physicalFields()`.
 * @rule OW-DATA-ITEM
 */
import { intField } from "../fields.mjs";

const { BooleanField, NumberField, StringField } = foundry.data.fields;

/**
 * Поля `physical` (п. 1): `quantity`, `weight` (кг, дробное допустимо; `required: true` явно — у
 * `NumberField` v14 по умолчанию не обязателен и nullable), `availability` (Таблица 6-2, `common` —
 * «Обычный»), `craftsmanship` [Ц5], `equipped` (начальное `false`; у `armour` — `true`, как в
 * срезе — модель брони переопределяет после спреда).
 * @rule OW-DATA-ITEM
 * @returns {object} поля для спреда в `defineSchema`
 */
export const physicalFields = () => ({
  quantity: intField(1, { min: 0 }),
  weight: new NumberField({ required: true, nullable: false, min: 0, initial: 0 }),
  availability: new StringField({ required: true, initial: "common", choices: () => CONFIG.OW.availability }),
  craftsmanship: new StringField({ required: true, initial: "common", choices: () => CONFIG.OW.craftsmanship }),
  equipped: new BooleanField({ required: true, initial: false }),
});
