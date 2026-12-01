import { ONLY_WAR, SYSTEM_ID } from "../config.mjs";
import {
  rollCharacteristicTest,
  rollExtendedTest,
  rollFearTest,
  rollLogisticsTest,
  rollMalignancyTest,
  rollMutationTest,
  rollRequisitionTest,
  rollTraumaTest,
  rollPsychicPower,
  rollSkillTest,
  rollWeaponAttack
} from "../dice/rolls.mjs";
import { computeMedicaeFirstAid } from "../helpers/test-resolution.mjs";
import { computeCombatTurnStartTick } from "../helpers/weapon-qualities.mjs";
import { applyCriticalState, rollCriticalInjury } from "../dice/critical-application.mjs";
import { resolveVehicleFireTick } from "../helpers/critical-effects.mjs";
import {
  computeDropRucksackRelief,
  resolveChemDose,
  resolveGadgetEffect
} from "../helpers/inventory-automation.mjs";
import { buildSustainedPowerEffect } from "../helpers/psykana-automation.mjs";
import { TALENT_TRIGGERS, computeSkillTalentModifiers } from "../helpers/talent-automation.mjs";
import {
  SPECIALTY_ABILITIES,
  buildCompanionActorData,
  buildOrderEffectChanges
} from "../helpers/trait-order-automation.mjs";
import { placeAreaRegion } from "../canvas/regions.mjs";

/**
 * Custom Actor Document class for Only War (Foundry VTT v14).
 */
export default class OnlyWarActor extends Actor {
  static getDefaultArtwork(actorData = {}) {
    const map = {
      character: "systems/only-war/assets/icons/guardsman.svg",
      npc: "systems/only-war/assets/icons/adversary.svg",
      vehicle: "systems/only-war/assets/icons/tank-chimera.svg",
      regiment: "systems/only-war/assets/icons/regiment-banner.svg"
    };
    const img = map[actorData.type] || "systems/only-war/assets/icons/guardsman.svg";
    return { img, texture: { src: img } };
  }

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
  getSkillTarget(skillKey, { specialization = "", characteristicOverride = "", situationalMod = 0 } = {}) {
    const item = this.getSkillItem(skillKey, specialization);
    const skillMeta = ONLY_WAR.SKILLS[skillKey];
    const charKey = characteristicOverride || item?.system.characteristic || skillMeta?.characteristic || "int";
    const charData = this.system.characteristics?.[charKey];
    const baseTotal = charData?.total ?? 0;
    const talentSkill = computeSkillTalentModifiers(this, skillKey, {
      hasTrainedItem: Boolean(item),
      situationalMod
    });
    const rankMod = item
      ? item.system.totalModifier
      : (talentSkill.rankOverrideMod !== null ? talentSkill.rankOverrideMod : -20);
    const fatigueMod = this.system.fatigue?.testPenalty ?? 0;

    return {
      characteristic: charKey,
      characteristicTotal: baseTotal,
      unnaturalDoS: charData?.unnaturalDoS ?? 0,
      rank: item?.system.rank ?? (talentSkill.rankOverrideMod === 0 ? 1 : 0),
      rankModifier: rankMod,
      talentBonus: talentSkill.flatBonus,
      talentExtraDoS: talentSkill.extraDoS,
      maxDofReduction: talentSkill.maxDofReduction,
      commandTargetsFormula: talentSkill.commandTargetsFormula,
      fatigueModifier: fatigueMod,
      target: Math.max(0, baseTotal + rankMod + talentSkill.flatBonus + fatigueMod),
      item
    };
  }

  /**
   * Check whether this Actor owns a Talent with the given canonical `slug` (or matching localized name).
   */
  hasTalent(slug, specialization = "") {
    const normSlug = slug.trim().toLowerCase();
    const normSpec = specialization.trim().toLowerCase();
    for (const item of this.items) {
      if (item.type !== "talent") continue;
      const itemSlug = (item.system.slug || item.system.ruleKey || "").trim().toLowerCase();
      if (itemSlug !== normSlug) continue;
      if (!normSpec || item.system.specialization.trim().toLowerCase() === normSpec) {
        return true;
      }
    }
    return false;
  }

  /**
   * Check whether this Actor owns a Trait with the given canonical `slug` (returning its rating or `true`).
   */
  hasTrait(slug) {
    const normSlug = slug.trim().toLowerCase();
    for (const item of this.items) {
      if (item.type === "trait" && (item.system.slug || "").trim().toLowerCase() === normSlug) {
        return item.system.rating > 0 ? item.system.rating : true;
      }
    }
    return false;
  }

  /**
   * Spend 1 Fate Point for any of the 5 core Only War Fate uses:
   * `"reroll"` | `"bonus10"` | `"extraDoS"` | `"initiative10"` | `"healWounds"`.
   */
  async spendFate(useKey = "reroll") {
    const cur = Number(this.system.fate?.value ?? 0);
    if (cur <= 0) {
      ui?.notifications?.warn(game.i18n.localize("ONLY_WAR.Notify.noFatePoints"));
      return false;
    }

    await this.update({ "system.fate.value": cur - 1 });

    if (useKey === "healWounds" && this.system.wounds) {
      const roll = await new Roll("1d5").evaluate();
      const hardAsNailsBonus = this.hasTalent("h-hard-as-nails") ? (this.system.characteristics?.t?.bonus ?? 0) : 0;
      const healedTotal = roll.total + hardAsNailsBonus;
      const nextWounds = Math.min(this.system.wounds.max, this.system.wounds.value + healedTotal);
      const updates = { "system.wounds.value": nextWounds };
      if ((this.statuses?.has?.("stunned") || (this.system.combatState?.stunRounds ?? 0) > 0) && this.system.combatState) {
        updates["system.combatState.stunRounds"] = 0;
        await this.toggleStatusEffect?.("stunned", { active: false });
      }
      await this.update(updates);
      await roll.toMessage({
        speaker: ChatMessage.implementation.getSpeaker({ actor: this }),
        flavor: `${this.name} — ${game.i18n.localize("ONLY_WAR.FateUse.healWounds")} (+${healedTotal})`
      });
    } else if (useKey === "initiative10") {
      const combat = game.combat;
      const combatant = combat?.combatants?.find(c => c.actorId === this.id);
      if (combatant) {
        const initBonus = this.system.initiative?.totalBonus ?? this.system.characteristics?.ag?.bonus ?? 3;
        await combatant.update({ initiative: 10 + initBonus });
      }
    }

    return true;
  }

  /**
   * Permanently burn 1 Fate Point (`fate.max - 1`) to survive lethal damage at 0 Wounds.
   */
  async burnFate() {
    const max = Number(this.system.fate?.max ?? 0);
    if (max <= 0) return false;
    const nextMax = Math.max(0, max - 1);
    const updates = {
      "system.fate.max": nextMax,
      "system.fate.value": Math.min(Number(this.system.fate?.value ?? 0), nextMax)
    };
    if (this.system.wounds) {
      updates["system.wounds.value"] = Math.max(1, this.system.wounds.value);
    }
    await this.update(updates);
    await this.toggleStatusEffect?.("dead", { active: false });
    await this.toggleStatusEffect?.("bleeding", { active: false });
    await this.toggleStatusEffect?.("onFire", { active: false });
    return true;
  }

  /**
   * Update Combat Stance or Aim Mode in `system.combatState`.
   */
  async setCombatStance(stanceKey = "none") {
    if (!this.system.combatState || !(stanceKey in ONLY_WAR.COMBAT_STANCES)) return;
    await this.update({ "system.combatState.stance": stanceKey });
    if (stanceKey === "overwatch") await this.toggleStatusEffect?.("overwatch", { active: true });
    else if (this.statuses?.has?.("overwatch")) await this.toggleStatusEffect?.("overwatch", { active: false });
  }

  async setAimMode(aimKey = "none") {
    if (!this.system.combatState || !(aimKey in ONLY_WAR.AIM_MODES)) return;
    await this.update({ "system.combatState.aim": aimKey });
  }

  /**
   * Consume 1 Reaction in the current Combat Round if available.
   */
  async consumeReaction() {
    if (!this.system.combatState) return true;
    const avail = this.system.combatState.availableReactions ?? 1;
    if (avail <= 0) {
      ui?.notifications?.warn(`${this.name}: ${game.i18n.localize("ONLY_WAR.Notify.noReactionsLeft")}`);
      return false;
    }
    await this.update({ "system.combatState.reactionsUsed": (this.system.combatState.reactionsUsed ?? 0) + 1 });
    return true;
  }

  /**
   * Perform Medicae First Aid on `targetActor` (defaults to `this`).
   */
  async performFirstAid(targetActor = null) {
    const patient = targetActor || ([...(game.user?.targets ?? [])][0]?.actor) || this;
    if (!patient?.system?.wounds) return null;

    const alreadyTreated = Boolean(patient.system.combatState?.firstAidReceived);
    if (alreadyTreated) {
      ui?.notifications?.warn(`${patient.name}: ${game.i18n.localize("ONLY_WAR.Notify.firstAidAlreadyUsed")}`);
      return null;
    }

    const hasMasterChirurgeon = this.hasTalent("master-chirurgeon");
    const patientHardy = Boolean(patient.hasTalent?.("hardy"));
    const effectiveCrit = patientHardy ? 0 : (patient.system.wounds.critical ?? 0);
    const preCalc = computeMedicaeFirstAid({
      woundsValue: patientHardy ? Math.max(patient.system.wounds.value, patient.system.wounds.max - 1) : patient.system.wounds.value,
      woundsMax: patient.system.wounds.max,
      criticalDamage: effectiveCrit,
      targetTB: patient.system.characteristics?.t?.bonus ?? 3,
      healerIntB: this.system.characteristics?.int?.bonus ?? 3,
      hasMasterChirurgeon,
      alreadyTreated
    });

    const msg = await this.rollSkill("medicae", {
      situationalMod: preCalc.testPenalty
    });
    if (!msg) return null;

    const state = msg.getFlag("only-war", "state");
    const rollTotal = msg.rolls?.[0]?.total ?? 100;
    const success = rollTotal <= (state?.effectiveTarget ?? 0);
    const dos = success ? 1 + Math.floor(((state?.effectiveTarget ?? 0) - rollTotal) / 10) + (state?.unnaturalDoS ?? 0) : 0;

    if (success) {
      const healRes = computeMedicaeFirstAid({
        woundsValue: patient.system.wounds.value,
        woundsMax: patient.system.wounds.max,
        criticalDamage: effectiveCrit,
        targetTB: patient.system.characteristics?.t?.bonus ?? 3,
        healerIntB: this.system.characteristics?.int?.bonus ?? 3,
        success: true,
        dos,
        hasMasterChirurgeon,
        alreadyTreated: false
      });
      const psyHealBonus = this.hasTalent("b-psy-healing") ? (this.system.psy?.effectiveRating ?? this.system.psy?.rating ?? 0) : 0;
      const totalHealed = healRes.woundsHealed + psyHealBonus;
      const finalWounds = Math.min(patient.system.wounds.max, patient.system.wounds.value + totalHealed);
      if (totalHealed > 0) {
        await patient.update({
          "system.wounds.value": finalWounds,
          "system.combatState.firstAidReceived": true
        });
        ui?.notifications?.info(`${patient.name}: +${totalHealed} ${game.i18n.localize("ONLY_WAR.Actor.base.FIELDS.wounds.label")}`);
      }
      if (hasMasterChirurgeon || this.hasTalent("h-field-dressing")) {
        await patient.toggleStatusEffect?.("bleeding", { active: false });
      }
    }
    return msg;
  }

  /**
   * Execute start-of-turn lifecycle ticks during Combat (`onFire`, `bleeding`, `regeneration`, `stunRounds`, reactions reset).
   */
  async onCombatTurnStart() {
    if (!this.system.combatState || !this.system.wounds) return null;
    await this.tickCriticalEffectDurations();

    const isOnFire = this.statuses?.has?.("onFire") ?? false;
    const isBleeding = this.statuses?.has?.("bleeding") ?? false;
    const regenTrait = this.hasTrait("regeneration");
    const regenRating = typeof regenTrait === "number" ? regenTrait : (regenTrait ? 1 : 0);

    let fireDamageRoll = 0;
    if (isOnFire) {
      const r = await new Roll("1d10").evaluate();
      fireDamageRoll = r.total;
    }

    let bleedDeathRoll = 50;
    let bleedReroll = 50;
    if (isBleeding) {
      const b1 = await new Roll("1d100").evaluate();
      bleedDeathRoll = b1.total;
      if (this.hasTalent("die-hard")) {
        const b2 = await new Roll("1d100").evaluate();
        bleedReroll = b2.total;
      }
    }

    let regenToughnessSuccess = false;
    if (regenRating > 0 && this.system.wounds.value < this.system.wounds.max && !isOnFire) {
      const tRoll = await new Roll("1d100").evaluate();
      regenToughnessSuccess = tRoll.total <= (this.system.characteristics?.t?.total ?? 30);
    }

    const tick = computeCombatTurnStartTick({
      currentWounds: this.system.wounds.value,
      maxWounds: this.system.wounds.max,
      toughnessBonus: this.system.characteristics?.t?.bonus ?? 3,
      stunRounds: this.system.combatState.stunRounds ?? 0,
      stance: this.system.combatState.stance ?? "none",
      isOnFire,
      isBleeding,
      regenerationRating: regenRating,
      hasDieHard: this.hasTalent("die-hard"),
      fireDamageRoll,
      bleedDeathRoll,
      bleedReroll,
      regenToughnessSuccess
    });

    await this.update({
      "system.wounds.value": tick.nextWounds,
      "system.combatState.stunRounds": tick.nextStunRounds,
      "system.combatState.stance": tick.nextStance,
      "system.combatState.reactionsUsed": 0,
      "system.combatState.actionsUsed": { half: 0, full: false, free: 0 }
    });

    if (tick.nextStunRounds === 0 && (this.system.combatState.stunRounds ?? 0) > 0) {
      await this.toggleStatusEffect?.("stunned", { active: false });
    }
    if ((tick.nextStunRounds > 0 || this.system.fatigue?.isUnconscious) && this.system.psy?.sustained?.length > 0) {
      await this.clearAllSustainedPowers();
    }
    if (tick.bledOut) {
      await this.toggleStatusEffect?.("dead", { active: true });
    }

    return tick;
  }

  /**
   * Toggle a Sustained Psychic Power on/off, syncing `system.psy.sustained` and its `@pr` `ActiveEffect V2`!
   */
  async toggleSustainedPower(powerId) {
    const power = this.items.get(powerId);
    if (!power || power.type !== "psychicPower" || !this.system.psy) return false;

    const current = [...(this.system.psy.sustained ?? [])];
    const isActive = current.includes(powerId);

    if (isActive) {
      const next = current.filter(id => id !== powerId);
      await this.update({ "system.psy.sustained": next });
      for (const ef of [...(this.effects ?? [])]) {
        if (ef.flags?.["only-war"]?.sustainedPowerId === powerId) {
          await ef.delete();
        }
      }
      return false;
    }

    const next = [...current, powerId];
    await this.update({ "system.psy.sustained": next });
    const effPR = Math.max(1, this.system.psy.effectiveRating || this.system.psy.rating || 1);
    const efData = buildSustainedPowerEffect(power, effPR);
    await ActiveEffect.implementation.create(efData, { parent: this });
    return true;
  }

  async clearAllSustainedPowers() {
    if (!this.system.psy) return;
    await this.update({ "system.psy.sustained": [] });
    for (const ef of [...(this.effects ?? [])]) {
      if (ef.flags?.["only-war"]?.sustainedPowerId) {
        await ef.delete();
      }
    }
  }

  /**
   * Toggle an Order/Directive/Stance active state and synchronize its `ActiveEffect V2` modifiers!
   */
  async toggleOrderEffect(orderItem) {
    if (!orderItem || orderItem.type !== "order") return false;
    const nextActive = !orderItem.system.active;
    await orderItem.update({ "system.active": nextActive });

    for (const ef of [...(this.effects ?? [])]) {
      if (ef.flags?.["only-war"]?.orderItemId === orderItem.id) {
        await ef.delete();
      }
    }

    if (nextActive) {
      const changes = buildOrderEffectChanges(orderItem);
      await ActiveEffect.implementation.create(
        {
          name: orderItem.name,
          img: orderItem.img || "icons/svg/aura.svg",
          system: { changes },
          flags: { "only-war": { orderItemId: orderItem.id } }
        },
        { parent: this }
      );
    }
    return nextActive;
  }

  /**
   * Use a Combat Chem / Ration or activate a Scene Gadget (`Glow-Globe`, `Stummer`, `Screamer`, `Mine`).
   */
  async useConsumableOrGadget(itemId) {
    const item = this.items.get(itemId);
    if (!item) return null;

    const tRoll = await new Roll("1d100").evaluate();
    const d10 = await new Roll("1d10").evaluate();
    const chem = resolveChemDose(item, {
      toughnessRoll: tRoll.total,
      actorToughness: this.system.characteristics?.t?.total ?? 35,
      sideEffectD10: d10.total
    });

    if (chem.isChem) {
      const nextQty = Math.max(0, (item.system.quantity ?? 1) - 1);
      await item.update({ "system.quantity": nextQty });

      const actorUpdates = {};
      if (chem.healsWounds && this.system.wounds) {
        actorUpdates["system.wounds.value"] = Math.min(this.system.wounds.max, this.system.wounds.value + chem.healsWounds);
      }
      if (chem.recoversFatigue && this.system.fatigue) {
        actorUpdates["system.fatigue.value"] = Math.max(0, this.system.fatigue.value - chem.recoversFatigue);
      }
      if (chem.sideEffect?.extraFatigue && this.system.fatigue) {
        actorUpdates["system.fatigue.value"] = (this.system.fatigue.value ?? 0) + chem.sideEffect.extraFatigue;
      }
      if (Object.keys(actorUpdates).length > 0) await this.update(actorUpdates);
      if (chem.stopsBleeding) await this.toggleStatusEffect?.("bleeding", { active: false });

      if (chem.clearsChemsAndToxins) {
        for (const ef of [...(this.effects ?? [])]) {
          if (ef.flags?.["only-war"]?.chemKey) await ef.delete();
        }
      } else if (chem.changes.length > 0) {
        const chemMods = chem.changes;
        await ActiveEffect.implementation.create(
          {
            name: item.name,
            img: item.img || "systems/only-war/assets/icons/medikit-chem.svg",
            system: { changes: chemMods },
            flags: { "only-war": { chemKey: chem.matchedKey } }
          },
          { parent: this }
        );
      }
      ui?.notifications?.info(`${this.name}: ${item.name} — ${chem.summary}`);
      return chem;
    }

    const gadget = resolveGadgetEffect(item);
    if (gadget.gadgetType === "tokenLight") {
      const tokenDoc = this.getActiveTokens?.()?.[0]?.document;
      if (tokenDoc) {
        const isLit = (tokenDoc.light?.bright ?? 0) > 0;
        await tokenDoc.update({
          light: isLit ? { dim: 0, bright: 0 } : gadget.lightConfig
        });
      }
      return gadget;
    }
    if (gadget.gadgetType === "region") {
      await placeAreaRegion({
        shapeType: gadget.shapeType,
        radiusMeters: gadget.radiusMeters,
        color: gadget.color,
        label: gadget.label
      });
      return gadget;
    }

    return item.postToChat();
  }

  /**
   * Drop Rucksack (Free Action): un-equip & drop stowed rucksack items to immediately clear `overloaded` penalty!
   */
  async dropRucksack() {
    const relief = computeDropRucksackRelief([...this.items]);
    if (relief.droppedCount === 0) return relief;

    for (const id of relief.droppedItemIds) {
      const it = this.items.get(id);
      if (it) await it.delete();
    }
    ui?.notifications?.info(`${this.name}: −${relief.relievedWeightKg} кг (${relief.droppedCount})`);
    return relief;
  }

  /**
   * Spawn or link a live Companion Actor (`Guardsman`, `Servitor`, `Cyber-Construct`, `Servo-Skull`, `Mount`, `Wingman`).
   */
  async spawnCompanion() {
    if (this.type !== "character") return null;
    const comp = this.system.comrade;
    if (comp.actorUuid) {
      const existing = await fromUuid(comp.actorUuid);
      if (existing) {
        existing.sheet?.render({ force: true });
        return existing;
      }
    }

    const data = buildCompanionActorData({
      companionType: comp.type || "guardsman",
      name: comp.name || `${this.name} — ${game.i18n.localize("ONLY_WAR.Actor.Character.FIELDS.comrade.label")}`,
      regimentName: this.system.regiment?.name || ""
    });
    const created = await Actor.implementation.create(data);
    if (created) {
      await this.update({ "system.comrade.actorUuid": created.uuid });
      created.sheet?.render({ force: true });
    }
    return created;
  }

  /**
   * Activate a Character's Specialty Signature Ability (`Summary Execution`, `War Hymns`, `Luminen/Potentia`, etc.)!
   */
  async activateSpecialtyAbility() {
    let specItem = this.items.find(i => i.type === "specialty");
    let specSlug = specItem?.system?.slug || "";
    if (!specSlug && this.system.specialty?.current) {
      const cur = this.system.specialty.current.toLowerCase();
      if (cur.includes("комиссар")) specSlug = "commissar";
      else if (cur.includes("священник")) specSlug = "ministorum-priest";
      else if (cur.includes("техножрец")) specSlug = "tech-priest-enginseer";
      else if (cur.includes("огрин")) specSlug = "ogryn";
      else if (cur.includes("ратлинг")) specSlug = "ratling";
      else if (cur.includes("сержант")) specSlug = "sergeant";
      else if (cur.includes("врач")) specSlug = "medic";
      else if (cur.includes("штурмовик")) specSlug = "storm-trooper";
      else if (cur.includes("водитель")) specSlug = "operator";
      else if (cur.includes("летописец")) specSlug = "remembrancer";
      else if (cur.includes("псайкер")) specSlug = "sanctioned-psyker";
      else specSlug = "weapon-specialist";
    }

    const ability = SPECIALTY_ABILITIES[specSlug] ?? SPECIALTY_ABILITIES["weapon-specialist"];
    if (ability.key === "summaryExecution" && this.system.comrade?.canAct) {
      await this.update({ "system.comrade.state": "dead", "system.comrade.cohesion": false });
      await this.toggleStatusEffect?.("pinned", { active: false });
    }

    return ChatMessage.implementation.create({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this }),
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${this.name} — ${ability.name}</h3></header><p>${ability.summary}</p></div>`
    });
  }

  /**
   * Trigger a Tier-B Talent Action (`Luminen Shock`, `Luminen Blast`, `Prosanguine`, `Frenzy`, `Iron Jaw`, etc.).
   */
  async triggerTalentAction(slug) {
    const meta = TALENT_TRIGGERS[slug];
    if (!meta) return null;

    const icon = "systems/only-war/assets/icons/talent-aquila.svg";
    const toggleTalentBuff = async (effectSlug, changes) => {
      const existing = [...(this.effects ?? [])].find(e => e.flags?.["only-war"]?.talentSlug === effectSlug);
      if (existing) {
        await existing.delete();
        return null;
      }
      return ActiveEffect.implementation.create(
        { name: meta.label, img: icon, system: { changes }, flags: { "only-war": { talentSlug: effectSlug } } },
        { parent: this }
      );
    };

    if (slug === "frenzy") {
      return toggleTalentBuff("frenzy", [
        { key: "system.characteristics.ws.modifier", type: "add", value: 10 },
        { key: "system.characteristics.s.modifier", type: "add", value: 10 },
        { key: "system.characteristics.t.modifier", type: "add", value: 10 },
        { key: "system.characteristics.wp.modifier", type: "add", value: 10 },
        { key: "system.characteristics.bs.modifier", type: "add", value: -20 },
        { key: "system.characteristics.int.modifier", type: "add", value: -20 }
      ]);
    }
    if (slug === "h-overcharge-bionics") {
      return toggleTalentBuff("h-overcharge-bionics", [
        { key: "system.characteristics.s.modifier", type: "add", value: 20 },
        { key: "system.characteristics.ag.modifier", type: "add", value: 20 }
      ]);
    }
    if (slug === "h-mighty-thew") {
      if (this.system.fatigue) await this.update({ "system.fatigue.value": (this.system.fatigue.value ?? 0) + 1 });
      return toggleTalentBuff("h-mighty-thew", [{ key: "system.characteristics.s.modifier", type: "add", value: 20 }]);
    }
    if (slug === "sh-strong-in-faith") {
      const wpb = this.system.characteristics?.wp?.bonus ?? 3;
      const bonus = Math.ceil(wpb / 2) * 5;
      return toggleTalentBuff("sh-strong-in-faith", [
        { key: "system.characteristics.ws.modifier", type: "add", value: bonus },
        { key: "system.characteristics.bs.modifier", type: "add", value: bonus },
        { key: "system.characteristics.wp.modifier", type: "add", value: bonus }
      ]);
    }
    if (slug === "weapon-tech") {
      const intB = this.system.characteristics?.int?.bonus ?? 3;
      return toggleTalentBuff("weapon-tech", [{ key: "system.characteristics.bs.modifier", type: "add", value: intB * 2 }]);
    }
    if (slug === "h-rousing-oration" || slug === "h-inspiring-words" || slug === "h-final-verdict" || slug === "sh-denunciatory-litany" || slug === "h-divine-cook") {
      await this.toggleStatusEffect?.("pinned", { active: false });
      return toggleTalentBuff(slug, [{ key: "system.characteristics.wp.modifier", type: "add", value: slug === "sh-denunciatory-litany" ? 20 : 10 }]);
    }
    if (slug === "b-flagellant") {
      const selfDmg = await new Roll("1d5").evaluate();
      if (this.system.wounds) {
        await this.update({ "system.wounds.value": Math.max(1, this.system.wounds.value - selfDmg.total) });
      }
      return toggleTalentBuff("b-flagellant", [{ key: "system.characteristics.wp.modifier", type: "add", value: 10 }]);
    }
    if (slug === "warp-lock") {
      const warpDmg = await new Roll("1d5").evaluate();
      if (this.system.wounds) {
        await this.update({ "system.wounds.value": Math.max(0, this.system.wounds.value - warpDmg.total) });
      }
      return warpDmg.toMessage({ speaker: ChatMessage.implementation.getSpeaker({ actor: this }), flavor: meta.label });
    }
    if (slug === "iron-jaw") {
      const msg = await this.rollCharacteristic("t", { skipDialog: true });
      if (msg?.getFlag("only-war", "state")?.success) {
        await this.toggleStatusEffect?.("stunned", { active: false });
        if (this.system.combatState) await this.update({ "system.combatState.stunRounds": 0 });
      }
      return msg;
    }
    if (slug === "prosanguine") {
      const msg = await this.rollSkill("techUse", { skipDialog: true });
      if (msg?.getFlag("only-war", "state")?.success && this.system.wounds) {
        const heal = await new Roll("1d5").evaluate();
        await this.update({ "system.wounds.value": Math.min(this.system.wounds.max, this.system.wounds.value + heal.total) });
      }
      return msg;
    }
    if (slug === "sh-restorative-coil") {
      if (this.system.wounds) {
        const tb = this.system.characteristics?.t?.bonus ?? 3;
        const heal = await new Roll("1d5").evaluate();
        await this.update({ "system.wounds.value": Math.min(this.system.wounds.max, this.system.wounds.value + heal.total + tb) });
        return heal;
      }
    }
    if (slug === "sh-luminen-charge-tap" || slug === "meditation") {
      const msg = await this.rollCharacteristic(slug === "meditation" ? "wp" : "t", { skipDialog: true });
      const st = msg?.getFlag("only-war", "state");
      if (st?.success && this.system.fatigue) {
        const cleared = 1 + Math.max(0, (st.dos ?? 1) - 1);
        await this.update({ "system.fatigue.value": Math.max(0, (this.system.fatigue.value ?? 0) - cleared) });
      }
      return msg;
    }
    if (slug === "technical-knock") {
      const jammed = [...(this.items ?? [])].find(i => i.type === "weapon" && i.system?.jammed);
      if (jammed) await jammed.update({ "system.jammed": false });
    }
    if (slug === "sh-impeccable-upkeep") {
      const targetItem = [...(this.items ?? [])].find(i => (i.type === "weapon" || i.type === "armour") && i.system?.equipped);
      const ladder = ["poor", "common", "good", "best"];
      if (targetItem) {
        const idx = ladder.indexOf(targetItem.system.craftsmanship || "common");
        if (idx >= 0 && idx < 3) await targetItem.update({ "system.craftsmanship": ladder[idx + 1] });
      }
    }
    if (slug === "leap-up") {
      await this.toggleStatusEffect?.("prone", { active: false });
    }
    if (slug === "h-crack-shot-ace") {
      await this.setAimMode("half");
    }
    if (slug === "h-field-dressing" || slug === "h-dont-you-die-on-me") {
      return this.performFirstAid();
    }
    if (slug === "assassin-strike") {
      return this.rollSkill("acrobatics", { skipDialog: true, title: `${this.name} — ${meta.label}` });
    }
    if (slug === "h-confirm-kill") {
      return this.rollCharacteristic("per", { skipDialog: true, title: `${this.name} — ${meta.label}` });
    }
    if (slug === "disarm" || slug === "takedown" || slug === "counter-attack" || slug === "whirlwind-of-death" || slug === "blademaster") {
      return this.rollCharacteristic("ws", { skipDialog: true, situationalMod: slug === "counter-attack" ? -20 : 0, title: `${this.name} — ${meta.label}` });
    }
    if (slug === "b-telekinetic-blow" || slug === "ferric-summons" || slug === "sh-thunderous-denunciation" || slug === "sh-blessing-of-flame") {
      return this.rollCharacteristic("wp", { skipDialog: true, title: `${this.name} — ${meta.label}` });
    }
    if (slug === "luminen-shock" || slug === "luminen-blast") {
      if (this.system.fatigue) {
        await this.update({ "system.fatigue.value": (this.system.fatigue.value ?? 0) + 1 });
      }
      return this.rollCharacteristic(slug === "luminen-shock" ? "ws" : "bs", { skipDialog: true, title: `${this.name} — ${meta.label}` });
    }
    if (slug === "b-omniscience" || slug === "eye-of-vengeance" || slug === "h-saviour" || slug === "sh-ratling-scrounger") {
      await this.spendFate("bonus10");
    }

    return ChatMessage.implementation.create({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this }),
      content: `<div class="only-war ow-chat-card"><header class="ow-card-header"><h3>${this.name} — ${meta.label}</h3></header></div>`
    });
  }

  /**
   * Apply a Critical Effect card (creature Tables 8-7 … 8-22, mounts 3-23, vehicles 8-25 … 8-28,
   * fortifications 3-3): rolls the row's dice and tests, updates the Actor, statuses, Active Effects and
   * creates an `injury` Item for creatures.
   * @param {object} critState  `flags.only-war.state` of a critical chat card.
   */
  async applyCriticalInjury(critState) {
    if (!critState?.options) return null;
    return applyCriticalState(this, critState);
  }

  /**
   * Damage that ignores armour and Toughness bonus (e.g. «Последняя предосторожность», Core ch. III).
   * Wounds are reduced first; any excess becomes Critical Damage (Core ch. VIII). The source gives no damage
   * type or location, so the chat message asks the GM to pick the critical table when one is needed.
   * @param {number} amount
   * @param {object} [options]
   * @param {string} [options.label]  Source shown in chat.
   * @param {Roll}   [options.roll]   The damage roll, attached to the message.
   * @returns {Promise<{wounds:number, critical:number, criticalAdded:number}|null>}
   */
  async sufferDirectDamage(amount, { label = "", roll = null } = {}) {
    const wounds = this.system.wounds;
    if (!wounds) return null;
    const dmg = Math.max(0, Math.trunc(Number(amount) || 0));
    const fromWounds = Math.min(wounds.value, dmg);
    const criticalAdded = dmg - fromWounds;
    const result = {
      wounds: wounds.value - fromWounds,
      critical: (wounds.critical ?? 0) + criticalAdded,
      criticalAdded
    };
    await this.update({ "system.wounds.value": result.wounds, "system.wounds.critical": result.critical });
    const lines = [
      `<p><strong>${label || game.i18n.localize("ONLY_WAR.Damage.direct")}</strong>: ${game.i18n.localize("ONLY_WAR.Damage.directApplied", { name: this.name, amount: dmg })}</p>`
    ];
    if (criticalAdded > 0) {
      lines.push(`<p>${game.i18n.localize("ONLY_WAR.Damage.directCritical", { amount: criticalAdded, total: result.critical })}</p>`);
    }
    await ChatMessage.implementation.create({
      author: game.user.id,
      speaker: ChatMessage.implementation.getSpeaker({ actor: this }),
      content: `<div class="only-war ow-chat-card">${lines.join("")}</div>`,
      rolls: roll ? [roll] : []
    });
    return result;
  }

  /**
   * Tick temporary Critical Effect Active Effects that last a number of rounds.
   */
  async tickCriticalEffectDurations() {
    const toDelete = [];
    const toUpdate = [];
    for (const ef of this.effects ?? []) {
      const rounds = ef.flags?.[SYSTEM_ID]?.roundsRemaining;
      if (!ef.flags?.[SYSTEM_ID]?.criticalEffect || !Number.isFinite(rounds)) continue;
      if (rounds <= 1) toDelete.push(ef.id);
      else toUpdate.push({ _id: ef.id, [`flags.${SYSTEM_ID}.roundsRemaining`]: rounds - 1 });
    }
    if (toDelete.length) await this.deleteEmbeddedDocuments("ActiveEffect", toDelete);
    if (toUpdate.length) await this.updateEmbeddedDocuments("ActiveEffect", toUpdate);
  }

  /**
   * End-of-round fire check for a burning vehicle (Table 8-32): 1d10 + 1 per round after the first;
   * 10+ → 8 Critical Damage ignoring armour, rolled on the Hull table.
   */
  async rollVehicleFireCheck() {
    if (this.type !== "vehicle" || !this.system.status?.onFire) return null;
    const d10 = await new Roll("1d10").evaluate();
    const fireRounds = this.system.status.fireRounds ?? 0;
    const tick = resolveVehicleFireTick(d10.total, fireRounds);
    const updates = { "system.status.fireRounds": fireRounds + 1 };
    const prevCrit = this.system.structuralIntegrity.critical ?? 0;
    if (tick.detonates) {
      updates["system.structuralIntegrity.value"] = 0;
      updates["system.structuralIntegrity.critical"] = prevCrit + tick.criticalDamage;
    }
    await this.update(updates);
    await d10.toMessage({
      speaker: ChatMessage.implementation.getSpeaker({ actor: this }),
      flavor: `${this.name} — ${game.i18n.localize("ONLY_WAR.Critical.Vehicle.fireCheck")} (8-32): ${tick.roll}${tick.bonus ? ` + ${tick.bonus}` : ""} = ${tick.total}`
        + (tick.detonates ? ` — ${game.i18n.localize("ONLY_WAR.Critical.Vehicle.fireDetonation")}` : "")
    });
    if (tick.detonates) {
      await rollCriticalInjury(this, { vehicleLocation: "hull", criticalTotal: prevCrit + tick.criticalDamage });
    }
    return tick;
  }

  /**
   * Roll a Characteristic d100 test.
   */
  async rollCharacteristic(charKey, options = {}) {
    return rollCharacteristicTest(this, charKey, options);
  }

  /**
   * Roll a Skill d100 test.
   */
  async rollSkill(skillKey, options = {}) {
    return rollSkillTest(this, skillKey, options);
  }

  /**
   * Roll an Extended Skill test.
   */
  async rollExtended(options = {}) {
    return rollExtendedTest(this, options);
  }

  /**
   * Roll a Fear test (1..4).
   */
  async rollFear(fearRating = 1, options = {}) {
    return rollFearTest(this, fearRating, options);
  }

  /** Trauma test (Willpower + Table 9-7 → Table 9-8). */
  async rollTrauma(options = {}) {
    return rollTraumaTest(this, options);
  }

  /** Malignancy test (Willpower + Table 9-10 → Table 9-9). */
  async rollMalignancy(options = {}) {
    return rollMalignancyTest(this, options);
  }

  /** Mutation test (two characteristics, each once). */
  async rollMutation(options = {}) {
    return rollMutationTest(this, options);
  }

  /**
   * Roll a Weapon attack by Item or Item ID.
   */
  async rollWeapon(weaponOrId, options = {}) {
    const weapon = typeof weaponOrId === "string" ? this.items.get(weaponOrId) : weaponOrId;
    return rollWeaponAttack(this, weapon, options);
  }

  /**
   * Roll a Focus Power test for an embedded Psychic Power.
   */
  async rollPower(powerOrId, options = {}) {
    const power = typeof powerOrId === "string" ? this.items.get(powerOrId) : powerOrId;
    return rollPsychicPower(this, power, options);
  }

  /**
   * «Тест снабжения» for one item (Core ch. VI, Table 6-2).
   */
  async rollLogistics(options = {}) {
    return rollLogisticsTest(this, options);
  }

  /**
   * «Запрашиваемое снаряжение» for a mission (Core ch. VI, Tables 6-3 … 6-5).
   */
  async rollRequisition(options = {}) {
    return rollRequisitionTest(this, options);
  }
}
