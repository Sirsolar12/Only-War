import {
  countMatchingAptitudes,
  orderXpCost,
  skillRankXpCost,
  talentXpCost
} from "../helpers/rules.mjs";
import {
  postItemToChat,
  rollPsychicPower,
  rollSkillTest,
  rollWeaponAttack
} from "../dice/rolls.mjs";

/**
 * Custom Item Document class for Only War (Foundry VTT v14).
 */
export default class OnlyWarItem extends Item {
  static getDefaultArtwork(itemData = {}) {
    const map = {
      weapon: "systems/only-war/assets/icons/lasgun.svg",
      armour: "systems/only-war/assets/icons/flak-armour.svg",
      ammunition: "systems/only-war/assets/icons/ammunition.svg",
      gear: "systems/only-war/assets/icons/medikit-chem.svg",
      cybernetic: "systems/only-war/assets/icons/bionics.svg",
      modification: "systems/only-war/assets/icons/weapon-mod.svg",
      skill: "systems/only-war/assets/icons/skill-cog.svg",
      talent: "systems/only-war/assets/icons/talent-aquila.svg",
      trait: "systems/only-war/assets/icons/trait-skull.svg",
      order: "systems/only-war/assets/icons/order-vox.svg",
      psychicPower: "systems/only-war/assets/icons/psykana-eye.svg",
      specialty: "systems/only-war/assets/icons/specialty-star.svg",
      regimentOption: "systems/only-war/assets/icons/regiment-banner.svg",
      injury: "systems/only-war/assets/icons/injury-blood.svg"
    };
    const img = map[itemData.type] || "systems/only-war/assets/icons/talent-aquila.svg";
    return { img };
  }

  /** @override */
  getRollData() {
    const rollData = { ...(this.system ?? {}) };
    if (this.actor) {
      rollData.actor = this.actor.getRollData();
      Object.assign(rollData, rollData.actor);
    }
    return rollData;
  }

  /**
   * Count how many aptitudes on the owning Character match this Item (`0`, `1`, or `2`).
   */
  get matchingAptitudes() {
    const actorAptitudes = this.actor?.system?.aptitudes;
    if (!actorAptitudes) return 0;
    return countMatchingAptitudes(actorAptitudes, this.system.aptitude1, this.system.aptitude2);
  }

  /**
   * Next upgrade XP cost for an owned or compendium Skill, Talent, or Order.
   */
  get nextUpgradeXpCost() {
    const matches = this.matchingAptitudes;
    if (this.type === "skill") {
      const nextRank = (this.system.rank ?? 0) + 1;
      return nextRank <= 4 ? skillRankXpCost(nextRank, matches) : null;
    }
    if (this.type === "talent") {
      return talentXpCost(this.system.tier ?? 1, matches);
    }
    if (this.type === "order") {
      if (this.system.xpCost > 0) return this.system.xpCost;
      if (this.system.tier > 0) return orderXpCost(this.system.tier, matches);
      return 0;
    }
    if (this.type === "psychicPower") {
      return this.system.xpCost ?? 0;
    }
    return null;
  }

  /**
   * Effective Skill target number when embedded on a Creature Actor.
   */
  get effectiveTarget() {
    if (this.type !== "skill" || !this.actor?.system?.characteristics) return null;
    const ch = this.actor.system.characteristics[this.system.characteristic];
    if (!ch) return null;
    const fatiguePenalty = this.actor.system.fatigue?.testPenalty ?? 0;
    return Math.max(0, ch.total + this.system.totalModifier + fatiguePenalty);
  }

  /**
   * Post this Item's enriched card to Chat.
   */
  async postToChat(options = {}) {
    return postItemToChat(this, options);
  }

  /**
   * Trigger the primary roll/action for this Item (`weapon` attack, `psychicPower` focus, `skill` test, `order` toggle + chat, etc.).
   */
  async roll(options = {}) {
    if (!this.actor) return this.postToChat(options);

    if (this.type === "weapon") {
      return rollWeaponAttack(this.actor, this, options);
    }
    if (this.type === "psychicPower") {
      return rollPsychicPower(this.actor, this, options);
    }
    if (this.type === "skill") {
      return rollSkillTest(this.actor, this.system.key, {
        ...options,
        specialization: this.system.specialization
      });
    }
    if (this.type === "order" && this.system.requiresTest) {
      await this.postToChat(options);
      return rollSkillTest(this.actor, this.system.skillKey || "command", {
        ...options,
        difficulty: this.system.difficulty || "challenging"
      });
    }
    return this.postToChat(options);
  }
}
