const EQUIP_DEPENDENT_TYPES = new Set(["weapon", "armour", "gear", "modification"]);

/**
 * Custom ActiveEffect Document for Foundry VTT v14 (Active Effects V2).
 * Automatically suppresses transferred Item effects when gear is unequipped,
 * cybernetics are uninstalled, orders are inactive, or injuries are healed.
 */
export default class OnlyWarActiveEffect extends ActiveEffect {
  /** @override */
  get isSuppressed() {
    if (super.isSuppressed) return true;

    const parent = this.parent;
    if (!parent || parent.documentName !== "Item") return false;

    const sys = parent.system;
    if (!sys) return false;

    if (EQUIP_DEPENDENT_TYPES.has(parent.type)) {
      return !sys.equipped;
    }
    if (parent.type === "cybernetic") {
      return !sys.installed;
    }
    if (parent.type === "order") {
      return !sys.active;
    }
    if (parent.type === "injury") {
      return Boolean(sys.healed);
    }

    return false;
  }
}
