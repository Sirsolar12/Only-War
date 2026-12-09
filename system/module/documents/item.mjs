/**
 * Предмет среза Foundry (OW-UI-ATTACK-SLICE п. 1.4, D-144). Класс регистрируется в `init` задачей 3
 * (C-057); здесь — только класс и вид `WeaponView` (п. 2.1).
 * @rule OW-UI-ATTACK-SLICE
 */
export class OnlyWarItem extends foundry.documents.Item {
  /**
   * Вид `WeaponView` (п. 2.1): снимок полей оружия для чистого модуля атаки.
   * @rule OW-UI-ATTACK-SLICE
   * @returns {object} `WeaponView` — `{ id, class, range, rof, damage, pen, clip, jammed }`
   * @throws {RangeError} предмет не `weapon`
   */
  weaponView() {
    if (this.type !== "weapon") throw new RangeError(`weaponView — только у предметов weapon: ${this.type}`);
    const sys = this.system;
    return {
      id: this.id,
      class: sys.class,
      range: sys.range,
      rof: { single: sys.rof.single, semi: sys.rof.semi, full: sys.rof.full },
      damage: { n: sys.damage.n, s: sys.damage.s, flat: sys.damage.flat, type: sys.damage.type },
      pen: sys.pen,
      clip: { value: sys.clip.value, max: sys.clip.max },
      jammed: sys.jammed,
    };
  }
}
