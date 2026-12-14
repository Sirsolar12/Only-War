/**
 * Предмет Foundry (`OW-DATA-ITEM` пп. 2–3, 8; срез `OW-UI-ATTACK-SLICE` п. 1.4, D-144): виды
 * `weaponView()` / `weaponProfile()` / `armourPiece()`, фиксация стирания брони (`syncErased`,
 * Q-261 B3, D-049) в `_preCreate`/`_preUpdate` и инварианты `assertItemSystem` в `_preUpdate`.
 * Класс регистрируется в `init` (C-057).
 * @rule OW-DATA-ITEM
 */
import { syncErased } from "../data/armour.mjs";
import { assertItemSystem } from "../data/model-checks.mjs";

/**
 * Снимок доспеха из **слияния** `_source.system` и `changes.system` (или из `_source.system` при
 * создании): форма входа `checkPiece`/`syncErased` в `armour.mjs`. Слой здесь — хранимый; итоговую
 * нумерацию слоёв на актёре делает `OnlyWarActor#armourPieces()` (`OW-DATA-ACTOR` п. 5.7).
 * @rule OW-DATA-ITEM
 * @param {object} sys итоговый `system` брони
 * @returns {object} `{ ap, zones, type, layer, quality, corrosion, erased }`
 */
const pieceFrom = (sys) => ({
  ap: sys.ap,
  zones: [...new Set(sys.locations ?? [])],
  type: sys.type,
  layer: sys.layer ?? 0,
  quality: sys.craftsmanship,
  corrosion: { ...(sys.corrosion ?? {}) },
  erased: sys.erased == null ? [] : [...sys.erased], // SetField: в рантайме Set, в источнике массив
});

export class OnlyWarItem extends foundry.documents.Item {
  /**
   * Вид `WeaponView` (п. 2.1): снимок полей оружия для чистого модуля атаки. В фазе 1 не меняется
   * (B-066): срез работает как прежде.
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

  /**
   * Профиль оружия для движка (`OW-DATA-ITEM` п. 2, Q-262 B3): все поля `weaponView()` без
   * изменений, `reload` в форме входа `reloadHalf` (`ammo.mjs`): `none` → `"-"`, `half` →
   * `"half"`, `full` → `"full"`, `multiFull` → `count`; `quality` = `craftsmanship` (форма входа
   * `effectiveJamTraits` в `jams.mjs`); `traits` = `{ <id>: X ?? true }` из `qualities`.
   * Проекции профиля под каждого потребителя — карточка атаки фазы 4 (B-066); в фазе 1 тесты
   * проверяют только вывод `weaponProfile()`.
   * @rule OW-DATA-ITEM
   * @returns {object} новый объект — `WeaponView` + `reload`, `quality`, `traits`
   * @throws {RangeError} предмет не `weapon` или `reload.type` вне схемы
   */
  weaponProfile() {
    const view = this.weaponView();
    const sys = this.system;
    const type = sys.reload?.type;
    const reload = type === "multiFull" ? sys.reload.count
      : type === "none" ? "-"
        : type === "half" ? "half"
          : type === "full" ? "full"
            : (() => { throw new RangeError(`weaponProfile: reload.type: ${String(type)} (none | half | full | multiFull)`); })();
    const traits = Object.fromEntries(
      Object.entries(sys.qualities ?? {}).map(([id, x]) => [id, x ?? true]),
    );
    return { ...view, reload, quality: sys.craftsmanship, traits };
  }

  /**
   * Доспех для движка (`OW-DATA-ITEM` п. 3): `{ ap, zones, type, layer, quality, corrosion,
   * erased }`. При `craftsmanship: "common"`, нулевой коррозии и пустом `erased` ОБ совпадает со
   * срезом. Слой — хранимый; нумерацию слоёв делает актёр (`OW-DATA-ACTOR` п. 5.7).
   * @rule OW-DATA-ITEM
   * @returns {object} новый объект — форма входа `zoneArmour`/`syncErased` (`armour.mjs`)
   * @throws {RangeError} предмет не `armour`
   */
  armourPiece() {
    if (this.type !== "armour") throw new RangeError(`armourPiece — только у предметов armour: ${this.type}`);
    return pieceFrom(this.system);
  }

  /**
   * Путь создания (`OW-DATA-ITEM` п. 3): у брони стёртые коррозией зоны (из начальных данных)
   * фиксируются через `syncErased(armourPiece(итог), wearer)` — новые зоны `erased` записываются
   * через `updateSource` в том же создании. `wearer` в фазе 1 — `{}` (⚙️ A17): стирания от
   * составляющих владельца — с автоматизацией талантов (фаза 11). Инварианты на создании
   * проверяет `validateJoint` модели (п. 8).
   * @rule OW-DATA-ITEM
   */
  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;
    if (this.type !== "armour") return allowed;
    const piece = pieceFrom(this._source.system ?? {});
    const synced = syncErased(piece, {});
    if (synced !== piece) this.updateSource({ "system.erased": synced.erased });
    return allowed;
  }

  /**
   * Путь обновления (`OW-DATA-ITEM` пп. 3, 8; Q-262 B2): итог = слияние `_source.system` и
   * `changes.system` (операторы v14 — `applyOperators`, как у актёра `OW-DATA-ACTOR` п. 6).
   * Порядок: сначала `syncErased` (если стирание зафиксировано — полный новый список `erased`
   * кладётся в `changes.system.erased` в том же обновлении; стёртая зона не восстанавливается без
   * ремонта, даже если постоянный ОБ потом снова вырос), затем `assertItemSystem`. Ошибка
   * пробрасывается — обновление не сохраняется.
   * @rule OW-DATA-ITEM
   */
  async _preUpdate(changes, options, user) {
    const allowed = await super._preUpdate(changes, options, user);
    if (allowed === false) return false;
    const merged = foundry.utils.mergeObject(this._source.system ?? {}, changes.system ?? {},
      { inplace: false, applyOperators: true });
    if (this.type === "armour") {
      const piece = pieceFrom(merged);
      const synced = syncErased(piece, {}); // wearer = {} (⚙️ A17) — в фазе 1
      if (synced !== piece) {
        changes.system.erased = synced.erased;
        merged.erased = synced.erased;
      }
    }
    assertItemSystem(this.type, merged);
    return allowed;
  }
}
