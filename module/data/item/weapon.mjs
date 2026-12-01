import { ONLY_WAR } from "../../config.mjs";
import { resolveJamThreshold } from "../../helpers/rules.mjs";
import { PhysicalItemData, physicalItemSchema } from "./base-item.mjs";

const {
  ArrayField,
  BooleanField,
  DocumentIdField,
  NumberField,
  SchemaField,
  SetField,
  StringField,
  TypedObjectField
} = foundry.data.fields;

/**
 * TypeDataModel for `Item` subtype `weapon`.
 * Supports melee, pistols, basic, heavy, grenades, vehicle mounts, artillery, and aircraft bombs/missiles.
 */
export default class WeaponData extends PhysicalItemData {
  static LOCALIZATION_PREFIXES = ["ONLY_WAR.Item.base", "ONLY_WAR.Item.Physical", "ONLY_WAR.Item.Weapon"];

  static defineSchema() {
    return {
      ...physicalItemSchema(),
      weaponClass: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.WEAPON_CLASSES,
        initial: "basic"
      }),
      weaponGroup: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.WEAPON_GROUPS,
        initial: "las"
      }),
      range: new NumberField({ required: true, nullable: false, min: 0, initial: 100 }),
      rangeFormula: new StringField({ required: true, blank: true, initial: "" }),
      rof: new SchemaField({
        single: new BooleanField({ required: true, initial: true }),
        semi: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
        full: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 })
      }),
      damage: new SchemaField({
        formula: new StringField({ required: true, blank: false, initial: "1d10+3" }),
        type: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.DAMAGE_TYPES,
          initial: "energy"
        }),
        addSB: new BooleanField({ required: true, initial: false }),
        maxSB: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null })
      }),
      penetration: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 0 }),
      clip: new SchemaField({
        value: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 60 }),
        max: new NumberField({ required: true, nullable: false, integer: true, min: 0, initial: 60 }),
        loadedAmmoId: new DocumentIdField({ required: false, nullable: true, initial: null })
      }),
      reload: new StringField({ required: true, blank: true, initial: "full" }),
      qualities: new TypedObjectField(
        new SchemaField({
          value: new NumberField({ required: false, nullable: true, integer: true, initial: null })
        })
      ),
      lasMode: new StringField({
        required: true,
        blank: false,
        choices: ONLY_WAR.LAS_MODES,
        initial: "standard"
      }),
      maximalActive: new BooleanField({ required: true, initial: false }),
      braced: new BooleanField({ required: true, initial: false }),
      recharging: new BooleanField({ required: true, initial: false }),
      // Combat round from which a Recharge / overheated weapon may fire again (fired in R → ready in R+2).
      rechargeReadyRound: new NumberField({ required: true, nullable: true, integer: true, min: 0, initial: null }),
      jammed: new BooleanField({ required: true, initial: false }),
      twoHanded: new BooleanField({ required: true, initial: true }),
      requiredTalent: new StringField({ required: true, blank: true, initial: "" }),
      upgrades: new ArrayField(new DocumentIdField({ required: true, nullable: false })),
      mount: new SchemaField({
        slot: new StringField({
          required: true,
          blank: false,
          choices: ONLY_WAR.MOUNT_SLOTS,
          initial: "none"
        }),
        facingArcs: new SetField(
          new StringField({ required: true, blank: false, choices: ONLY_WAR.FACING_ARCS })
        ),
        crewIndex: new NumberField({ required: false, nullable: true, integer: true, min: 0, initial: null })
      })
    };
  }

  /** @override */
  prepareDerivedData() {
    super.prepareDerivedData();

    const isMelee = this.weaponClass === "melee";
    const isLas = this.weaponGroup === "las" && !isMelee;
    const lasMeta = isLas ? (ONLY_WAR.LAS_MODES[this.lasMode] ?? ONLY_WAR.LAS_MODES.standard) : ONLY_WAR.LAS_MODES.standard;

    // Effective qualities after craftsmanship + lasMode + loaded special ammunition
    const effQualities = foundry.utils.deepClone(this.qualities ?? {});
    if (!isMelee) {
      if (this.craftsmanship === "poor") {
        effQualities.unreliable = { value: null };
      } else if (this.craftsmanship === "good") {
        effQualities.reliable = { value: null };
      }
    }

    let ammoDamageDelta = 0;
    let ammoPenDelta = 0;
    let ammoRangeMultiplier = 1;
    let effectiveDamageType = this.damage.type;

    const loadedAmmo = this.clip.loadedAmmoId ? this.parent?.actor?.items?.get(this.clip.loadedAmmoId) : null;
    if (loadedAmmo?.type === "ammunition") {
      const mods = loadedAmmo.system.modifiers;
      ammoDamageDelta += Number(mods.damageDelta ?? 0);
      ammoPenDelta += Number(mods.penDelta ?? 0);
      ammoRangeMultiplier = Number(mods.rangeMultiplier ?? 1) || 1;
      if (mods.damageType) effectiveDamageType = mods.damageType;
      for (const [qKey, qVal] of Object.entries(mods.addQualities ?? {})) {
        effQualities[qKey] = foundry.utils.deepClone(qVal);
      }
      for (const qRemove of mods.removeQualities ?? []) {
        delete effQualities[qRemove];
      }
    }

    if (isLas && this.lasMode === "overload") {
      delete effQualities.reliable;
      effQualities.unreliable = { value: null };
    }

    // Melee craftsmanship bonuses (Core p. 161)
    let craftsmanshipHitBonus = 0;
    let craftsmanshipDamageBonus = 0;
    if (isMelee) {
      if (this.craftsmanship === "poor") craftsmanshipHitBonus = -10;
      else if (this.craftsmanship === "good") craftsmanshipHitBonus = 5;
      else if (this.craftsmanship === "best") {
        craftsmanshipHitBonus = 10;
        craftsmanshipDamageBonus = 1;
      }
    }

    // Attached Weapon Modifications (up to 4 slots per Core p. 163)
    let modHitBonus = 0;
    let modSingleShotBonus = 0;
    let modBurstBonus = 0;
    let modDamageDelta = 0;
    let modPenDelta = 0;
    let modRangeDelta = 0;
    let modRangeMultiplier = 1;
    let modClipMultiplier = 1;
    let hasSuspensors = false;
    let ignoresLongRangeOnFullAim = false;
    let ignoresDarkness = false;

    const upgradeIds = (this.upgrades ?? []).slice(0, 4);
    for (const upgId of upgradeIds) {
      const upg = this.parent?.actor?.items?.get(upgId);
      if (!upg || upg.type !== "modification") continue;
      const m = upg.system.modifiers ?? {};
      modHitBonus += Number(m.hitBonus ?? 0);
      modSingleShotBonus += Number(m.singleShotBonus ?? 0);
      modDamageDelta += Number(m.damageDelta ?? 0);
      modPenDelta += Number(m.penDelta ?? 0);
      modRangeDelta += Number(m.rangeDelta ?? 0);
      if (m.clipMultiplier && m.clipMultiplier !== 1) modClipMultiplier *= Number(m.clipMultiplier);

      const nm = (upg.name || "").toLowerCase();
      const slug = upg.system.slug || "";
      if (slug.includes("mono") || nm.includes("монозаточ")) {
        modPenDelta += 2;
        delete effQualities.primitive;
      }
      if (slug.includes("suspensor") || nm.includes("суспензор")) {
        hasSuspensors = true;
        modRangeMultiplier *= 0.5;
      }
      if (slug.includes("motion-predictor") || nm.includes("предиктор")) {
        modBurstBonus += 10;
      }
      if (slug.includes("red-dot") || nm.includes("коллиматор")) {
        if (!m.singleShotBonus) modSingleShotBonus += 10;
      }
      if (slug.includes("custom-grip") || nm.includes("анатомическ")) {
        if (!m.hitBonus) modHitBonus += 5;
      }
      if (slug.includes("backpack") || nm.includes("ранцев")) {
        if (!m.clipMultiplier || m.clipMultiplier === 1) modClipMultiplier *= 4;
      }
      if (slug.includes("telescopic") || slug.includes("omni-scope") || nm.includes("оптическ") || nm.includes("омни-прицел")) {
        ignoresLongRangeOnFullAim = true;
      }
      if (slug.includes("photo-sight") || slug.includes("preysense") || nm.includes("фотоприцел") || nm.includes("тепловиз")) {
        ignoresDarkness = true;
      }
    }

    // Maximal mode (+10m range, +1d10 dmg, +2 Pen, Blast +2, Recharge, 3x ammo)
    const isMaximal = Boolean(effQualities.maximal) && this.maximalActive;
    if (isMaximal) {
      const prevBlast = Number(effQualities.blast?.value ?? 0);
      effQualities.blast = { value: prevBlast + 2 };
      effQualities.recharge = { value: null };
    }

    const ammoPerShot = isLas
      ? lasMeta.ammoMultiplier
      : (isMaximal ? 3 : 1);

    this.effectiveQualities = effQualities;
    this.ammoPerShot = ammoPerShot;
    this.effectiveRange = Math.max(
      0,
      Math.round((this.range + modRangeDelta + (isMaximal ? 10 : 0)) * ammoRangeMultiplier * modRangeMultiplier)
    );
    this.effectiveClipMax = Math.max(0, Math.round(this.clip.max * modClipMultiplier));
    this.effectivePenetration = Math.max(
      0,
      this.penetration + lasMeta.penBonus + ammoPenDelta + modPenDelta + (isMaximal ? 2 : 0)
    );
    this.effectiveDamageBonus = lasMeta.damageBonus + ammoDamageDelta + modDamageDelta + craftsmanshipDamageBonus;
    this.effectiveDamageType = effectiveDamageType;
    this.craftsmanshipHitBonus = craftsmanshipHitBonus + modHitBonus;
    this.modSingleShotBonus = modSingleShotBonus;
    this.modBurstBonus = modBurstBonus;
    this.isEffectivelyBraced = Boolean(this.braced || hasSuspensors || this.parent?.actor?.system?.traitsSummary?.isAutoStabilized);
    this.ignoresLongRangeOnFullAim = ignoresLongRangeOnFullAim;
    this.ignoresDarkness = ignoresDarkness;

    this.jamThreshold = isMelee || this.weaponClass === "thrown" || this.weaponClass === "grenade"
      ? null
      : resolveJamThreshold({
          spray: Boolean(effQualities.spray),
          bestCraftsmanship: this.craftsmanship === "best",
          reliable: Boolean(effQualities.reliable),
          unreliable: Boolean(effQualities.unreliable),
          lasMode: isLas ? this.lasMode : "standard"
        });
  }
}
