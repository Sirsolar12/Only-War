/**
 * Инварианты моделей данных документов (`OW-DATA-ITEM` п. 8; у актёра — `OW-DATA-ACTOR` п. 6,
 * добавляется в C-074). Чистые функции: бросают `RangeError`, вход не меняют. Вызываются из
 * `validateJoint` модели (путь создания) и из `OnlyWarItem._preUpdate` на слиянии `_source.system`
 * и `changes.system` (путь обновления; Q-262 B2).
 * @rule OW-DATA-ITEM
 */
import { requireRecord, requireArray, optionalArray } from "./validate.mjs";
import { assertRules } from "./rules.mjs";

/** Типы предметов фазы 1 (D-147). @internal */
const ITEM_TYPES = new Set(["weapon", "armour", "gear", "ammo", "talent", "trait"]);

/**
 * Инварианты предмета (`OW-DATA-ITEM` п. 8):
 * - `rules` — каждый элемент через `validateRule` (п. 7);
 * - `armour`: каждая зона из `erased` есть в `locations` (п. 3);
 * - `talent`: ровно две склонности, обе — из `CONFIG.OW.aptitudes` [Ц8].
 * Остальные пределы и типы задаёт схема полей (`min`/`max`/`integer`/`choices`); здесь — только
 * межполевые условия.
 * @rule OW-DATA-ITEM
 * @param {string} type тип предмета (`weapon`…`trait`)
 * @param {object} system итоговый `system` документа (слияние `_source.system` и `changes.system`)
 * @returns {void}
 * @throws {RangeError} неизвестный тип или нарушен инвариант
 */
export function assertItemSystem(type, system) {
  if (!ITEM_TYPES.has(type)) throw new RangeError(`assertItemSystem: неизвестный тип предмета ${String(type)}`);
  requireRecord(system, "system");
  assertRules(optionalArray(system.rules, "system.rules")); // undefined → [], null/запись — RangeError
  if (type === "armour") {
    const zones = requireArray(system.locations ?? [], "system.locations");
    for (const z of zones) {
      if (!CONFIG.OW.hitLocations[z]) throw new RangeError(`system.locations: неизвестная зона ${String(z)}`);
    }
    for (const z of system.erased ?? []) {
      if (!zones.includes(z)) throw new RangeError(`system.erased: зона ${String(z)} вне system.locations`);
    }
  }
  if (type === "talent") {
    const aptitudes = requireArray(system.aptitudes ?? [], "system.aptitudes");
    if (aptitudes.length !== 2) {
      throw new RangeError(`system.aptitudes: у таланта ровно две склонности, не ${aptitudes.length}`);
    }
    for (const a of aptitudes) {
      if (!CONFIG.OW.aptitudes[a]) throw new RangeError(`system.aptitudes: неизвестная склонность ${String(a)}`);
    }
  }
}
