import { ONLY_WAR } from "../config.mjs";

/**
 * Custom Actor Document class for Only War (Foundry VTT v14).
 */
export default class OnlyWarActor extends Actor {
  /** @override */
  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;

    const prototypeToken = {};

    if (this.type === "character") {
      prototypeToken.actorLink = true;
      prototypeToken.disposition = CONST.TOKEN_DISPOSITIONS.FRIENDLY;
      prototypeToken.sight = { enabled: true };
    } else if (this.type === "npc") {
      prototypeToken.disposition = CONST.TOKEN_DISPOSITIONS.HOSTILE;
    } else if (this.type === "vehicle") {
      prototypeToken.bar1 = { attribute: "structuralIntegrity" };
      prototypeToken.bar2 = { attribute: null };
    } else if (this.type === "regiment") {
      prototypeToken.actorLink = true;
      prototypeToken.disposition = CONST.TOKEN_DISPOSITIONS.FRIENDLY;
    }

    if (Object.keys(prototypeToken).length > 0) {
      this.updateSource({ prototypeToken });
    }
    return true;
  }

  /**
   * Expose convenient roll shortcuts (`@ws`, `@wsb`, `@sb`, `@tb`, `@agb`, `@pr`, `@si`, etc.).
   * @override
   */
  getRollData() {
    const data = super.getRollData();

    if (this.system.characteristics) {
      for (const key of ONLY_WAR.CHARACTERISTIC_KEYS) {
        const ch = this.system.characteristics[key];
        if (!ch) continue;
        data[key] = ch.total;
        data[`${key}b`] = ch.bonus;
      }
    }

    if (this.system.psy) {
      data.pr = this.system.psy.effectiveRating ?? this.system.psy.rating ?? 0;
    }

    if (this.system.structuralIntegrity) {
      data.si = this.system.structuralIntegrity.value;
    }

    if (this.system.logistics) {
      data.logistics = this.system.logistics.effectiveRating ?? this.system.logistics.baseRating ?? 0;
    }

    return data;
  }

  /**
   * Find an embedded Skill item by canonical `key` and optional `specialization`.
   */
  getSkillItem(skillKey, specialization = "") {
    const normSpec = specialization.trim().toLowerCase();
    for (const item of this.items) {
      if (item.type !== "skill" || item.system.key !== skillKey) continue;
      if (!normSpec || item.system.specialization.trim().toLowerCase() === normSpec) {
        return item;
      }
    }
    return null;
  }

  /**
   * Compute effective target number for any Skill (falling back to Untrained `-20` when not owned).
   */
  getSkillTarget(skillKey, { specialization = "", characteristicOverride = "" } = {}) {
    const item = this.getSkillItem(skillKey, specialization);
    const skillMeta = ONLY_WAR.SKILLS[skillKey];
    const charKey = characteristicOverride || item?.system.characteristic || skillMeta?.characteristic || "int";
    const charData = this.system.characteristics?.[charKey];
    const baseTotal = charData?.total ?? 0;
    const rankMod = item ? item.system.totalModifier : -20;
    const fatigueMod = this.system.fatigue?.testPenalty ?? 0;

    return {
      characteristic: charKey,
      characteristicTotal: baseTotal,
      unnaturalDoS: charData?.unnaturalDoS ?? 0,
      rank: item?.system.rank ?? 0,
      rankModifier: rankMod,
      fatigueModifier: fatigueMod,
      target: Math.max(0, baseTotal + rankMod + fatigueMod),
      item
    };
  }

  /**
   * Check whether this Actor owns a Talent with the given canonical `slug`.
   */
  hasTalent(slug, specialization = "") {
    const normSpec = specialization.trim().toLowerCase();
    for (const item of this.items) {
      if (item.type !== "talent" || item.system.slug !== slug) continue;
      if (!normSpec || item.system.specialization.trim().toLowerCase() === normSpec) {
        return true;
      }
    }
    return false;
  }
}
