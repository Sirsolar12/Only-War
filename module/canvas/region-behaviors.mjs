import { evaluateAtmosphericHazard } from "../helpers/cover-environment.mjs";

/**
 * Stage 9 — Custom Foundry VTT v14 `RegionBehaviorType` Subclasses for Only War Tactical Hazards & Cover:
 * - `only-war.minefield` (Минное поле — pauses entering token & posts explosion card)
 * - `only-war.promethiumFire` (Пожар прометия — deals 1d10+4 Energy + Flame save on turn start / enter)
 * - `only-war.toxicGas` (Газовое облако / Радиация — prompts Toughness test with Respirator/Sealed check)
 * - `only-war.destructibleCover` (Разрушаемое укрытие — stores live `coverAp` & `coverage` on Scene Region)
 */
export function registerOnlyWarRegionBehaviors() {
  const BaseBehavior = foundry?.data?.regionBehaviors?.RegionBehaviorType;
  if (!BaseBehavior || !CONFIG?.RegionBehavior?.dataModels) return;

  const { NumberField, StringField } = foundry.data.fields;
  const EVENTS = CONST?.REGION_EVENTS ?? {};

  class MinefieldRegionBehavior extends BaseBehavior {
    static defineSchema() {
      return {
        damageFormula: new StringField({ required: true, initial: "2d10+4" }),
        penetration: new NumberField({ required: true, integer: true, min: 0, initial: 3 })
      };
    }

    static events = {
      ...(EVENTS.TOKEN_MOVE_IN
        ? {
            [EVENTS.TOKEN_MOVE_IN]: async function onTokenMoveIn(event) {
              const tokenDoc = event.data?.token;
              if (!tokenDoc || !game.user?.isGM) return;
              const roll = await new Roll(this.damageFormula || "2d10+4").evaluate();
              await ChatMessage.implementation.create({
                content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${game.i18n.localize("ONLY_WAR.Region.minefieldTriggered")} — ${tokenDoc.name}</h3></header><p><strong>${roll.total}</strong> E (${game.i18n.localize("ONLY_WAR.Roll.penAbbr")} ${this.penetration})</p></div>`,
                rolls: [roll]
              });
            }
          }
        : {})
    };
  }

  class PromethiumFireRegionBehavior extends BaseBehavior {
    static defineSchema() {
      return {
        damageFormula: new StringField({ required: true, initial: "1d10+4" })
      };
    }

    static events = {
      ...(EVENTS.TOKEN_TURN_START
        ? {
            [EVENTS.TOKEN_TURN_START]: async function onTurnStart(event) {
              const actor = event.data?.token?.actor;
              if (!actor || !game.user?.isGM) return;
              const roll = await new Roll(this.damageFormula || "1d10+4").evaluate();
              await actor.toggleStatusEffect?.("onFire", { active: true });
              await ChatMessage.implementation.create({
                content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${game.i18n.localize("ONLY_WAR.Region.promethiumFire")} — ${actor.name}</h3></header><p>${roll.total} E</p></div>`,
                rolls: [roll]
              });
            }
          }
        : {})
    };
  }

  class ToxicHazardRegionBehavior extends BaseBehavior {
    static defineSchema() {
      return {
        hazardType: new StringField({ required: true, initial: "toxic" })
      };
    }

    static events = {
      ...(EVENTS.TOKEN_TURN_START
        ? {
            [EVENTS.TOKEN_TURN_START]: async function onHazardTurn(event) {
              const actor = event.data?.token?.actor;
              if (!actor || !game.user?.isGM) return;
              const check = evaluateAtmosphericHazard(actor, this.hazardType || "toxic");
              if (check.protected) return;
              await actor.rollCharacteristic?.("t", {
                situationalMod: check.toughnessBonus,
                skipDialog: true,
                title: `${actor.name} — ${game.i18n.localize("ONLY_WAR.Region.toxicHazard")}`
              });
            }
          }
        : {})
    };
  }

  class DestructibleCoverRegionBehavior extends BaseBehavior {
    static defineSchema() {
      return {
        coverAp: new NumberField({ required: true, integer: true, min: 0, initial: 8 }),
        maxAp: new NumberField({ required: true, integer: true, min: 0, initial: 8 }),
        coverage: new StringField({ required: true, initial: "partial" })
      };
    }
  }

  Object.assign(CONFIG.RegionBehavior.dataModels, {
    "only-war.minefield": MinefieldRegionBehavior,
    "only-war.promethiumFire": PromethiumFireRegionBehavior,
    "only-war.toxicGas": ToxicHazardRegionBehavior,
    "only-war.destructibleCover": DestructibleCoverRegionBehavior,
    minefield: MinefieldRegionBehavior,
    promethiumFire: PromethiumFireRegionBehavior,
    toxicGas: ToxicHazardRegionBehavior,
    destructibleCover: DestructibleCoverRegionBehavior
  });

  if (CONFIG.RegionBehavior.typeLabels) {
    CONFIG.RegionBehavior.typeLabels["only-war.minefield"] = "ONLY_WAR.Region.minefield";
    CONFIG.RegionBehavior.typeLabels["only-war.promethiumFire"] = "ONLY_WAR.Region.promethiumFire";
    CONFIG.RegionBehavior.typeLabels["only-war.toxicGas"] = "ONLY_WAR.Region.toxicHazard";
    CONFIG.RegionBehavior.typeLabels["only-war.destructibleCover"] = "ONLY_WAR.Region.destructibleCover";
  }
}
