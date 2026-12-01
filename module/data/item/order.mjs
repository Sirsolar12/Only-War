import { ONLY_WAR } from "../../config.mjs";
import { BaseItemData, baseItemSchema } from "./base-item.mjs";

const {
  BooleanField,
  NumberField,
  StringField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `order`.
 * Covers Comrade Orders, Squad Command Orders, Servitor Directives, Aerial Manoeuvres, and Duel Stances.
 */
export default class OrderData extends BaseItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Order"];

  /** Earlier versions allowed a non-existent order tier 3. */
  static migrateData(source) {
    if (Number(source?.tier) > 2) source.tier = 2;
    return super.migrateData(source);
  }

  static defineSchema() {
    return {
      ...baseItemSchema(),
      orderType: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.ORDER_TYPES,
        initial: "comrade"
      }),
      action: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.ACTION_TYPES,
        initial: "half"
      }),
      // 0 = flat-cost advance (xpCost); 1 = простой, 2 = ветеранский (Supplements Table 3-4).
      tier: new NumberField({ required: true, nullable: false, integer: true, min: 0, max: 2, initial: 0 }),
      aptitude1: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.APTITUDES,
        initial: "leadership"
      }),
      aptitude2: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.APTITUDES,
        initial: "general"
      }),
      requiresCohesion: new BooleanField({ required: true, initial: true }),
      requiresTest: new BooleanField({ required: true, initial: false }),
      skillKey: new StringField({ required: true, blank: true, initial: "command" }),
      characteristic: new StringField({ required: true, blank: true, initial: "fel" }),
      difficulty: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.DIFFICULTIES,
        initial: "challenging"
      }),
      xpCost: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 200 }),
      prerequisites: new StringField({ required: true, blank: true, initial: "" }),
      active: new BooleanField({ required: true, initial: false }),
      grantedFree: new BooleanField({ required: true, initial: false }),
      xpPaid: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null })
    };
  }
}
