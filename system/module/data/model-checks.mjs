/**
 * Инварианты моделей данных документов (`OW-DATA-ITEM` п. 8; у актёра — `OW-DATA-ACTOR` п. 6,
 * добавляется в C-074). Чистые функции: бросают `RangeError`, вход не меняют. Вызываются из
 * `validateJoint` модели (путь создания) и из `OnlyWarItem._preUpdate` на слиянии `_source.system`
 * и `changes.system` (путь обновления; Q-262 B2).
 * @rule OW-DATA-ITEM
 */
import { requireRecord, requireArray, optionalArray } from "./validate.mjs";
import { assertRules } from "./rules.mjs";
import { SKILLS } from "./skills.mjs";
import { FATE_MAX_LIMIT } from "./fate.mjs";

/** Типы предметов фазы 1 (D-147). @internal */
const ITEM_TYPES = new Set(["weapon", "armour", "gear", "ammo", "talent", "trait"]);

/**
 * Инварианты предмета (`OW-DATA-ITEM` п. 8):
 * - `rules` — каждый элемент через `validateRule` (п. 7);
 * - `armour`: каждая зона из `erased` есть в `locations` (п. 3);
 * - `talent`: 0 или ровно две различные склонности, все — из `CONFIG.OW.aptitudes` [Ц8, D-155].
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
      // D-149 (Q-270 R1): принадлежность реестру — только собственный ключ
      if (!Object.hasOwn(CONFIG.OW.hitLocations, z)) throw new RangeError(`system.locations: неизвестная зона ${String(z)}`);
    }
    for (const z of system.erased ?? []) {
      if (!zones.includes(z)) throw new RangeError(`system.erased: зона ${String(z)} вне system.locations`);
    }
  }
  // D-155: [] — «склонности не заданы» (начальное значение пустого Create Item) или ровно две
  // различные; одна выбранная склонность — отказ (сообщение прежнее — кейс 36)
  if (type === "talent") {
    const aptitudes = requireArray(system.aptitudes ?? [], "system.aptitudes");
    if (aptitudes.length !== 0 && aptitudes.length !== 2) {
      throw new RangeError(`system.aptitudes: у таланта ровно две склонности, не ${aptitudes.length}`);
    }
    for (const a of aptitudes) {
      if (!Object.hasOwn(CONFIG.OW.aptitudes, a)) throw new RangeError(`system.aptitudes: неизвестная склонность ${String(a)}`); // D-149
    }
    if (new Set(aptitudes).size !== 2 && aptitudes.length === 2) {
      throw new RangeError(`system.aptitudes: две различные склонности (повтор удвоил бы совпадение и скидку, D-149)`); // ITEM кейс 36
    }
  }
}

/** Типы актёров фазы 1 (D-147). @internal */
const ACTOR_TYPES = new Set(["character", "npc"]);

/**
 * Инварианты актёра (`OW-DATA-ACTOR` п. 6; D-147):
 * - `wounds.damage ≤ wounds.max` (D-022: обычный урон 0…max; сверх — `crit`);
 * - `size` — целое 1–10 (п. 0; страхует схему на пути обновления, кейс 24);
 * - `skills`: ключи — из `SKILLS`; у специализированного умения ранг на корне — нарушение [Ц5];
 * - `character`: `fate.value ≤ fate.max`; `fate.max ≤ FATE_MAX_LIMIT` (D-027); каждое
 *   `fate.temporary[i].burnable === false` (иначе `assertFate` движка бросит при расчёте);
 *   элементы `aptitudes` — из `CONFIG.OW.aptitudes`.
 * Вызывается в `validateJoint` модели (создание) и в `OnlyWarActor._preUpdate` на слиянии
 * `_source.system` и `changes.system` (обновление; Q-262 B2, Q-265).
 * @rule OW-DATA-ACTOR
 * @param {string} type тип актёра (`character` | `npc`)
 * @param {object} system итоговый `system` документа
 * @returns {void}
 * @throws {RangeError} неизвестный тип или нарушен инвариант
 */
export function assertActorSystem(type, system) {
  if (!ACTOR_TYPES.has(type)) throw new RangeError(`assertActorSystem: неизвестный тип актёра ${String(type)}`);
  requireRecord(system, "system");
  const w = system.wounds;
  if (w && typeof w === "object" && Number.isInteger(w.max) && Number.isInteger(w.damage) && w.damage > w.max) {
    throw new RangeError(`system.wounds.damage (${w.damage}) больше wounds.max (${w.max}) — сверх — в crit (D-022)`);
  }
  const size = system.size;
  if (size !== undefined && (!Number.isInteger(size) || size < 1 || size > 10)) {
    throw new RangeError(`system.size должен быть целым 1–10: ${String(size)}`); // Таблица 5-6 [Ц9], D-147
  }
  for (const [id, s] of Object.entries(system.skills ?? {})) {
    if (!Object.hasOwn(SKILLS, id)) throw new RangeError(`system.skills: неизвестное умение «${id}» (реестр SKILLS)`); // D-149
    const def = SKILLS[id];
    if (def.specialist === true && (s?.rank ?? 0) > 0) {
      throw new RangeError(`system.skills.${id}: ранг на корне специализированного умения — ранги только в specialities [Ц5]`);
    }
  }
  if (type === "character") {
    const fate = system.fate;
    if (fate && typeof fate === "object") {
      if (fate.max !== undefined && (!Number.isInteger(fate.max) || fate.max > FATE_MAX_LIMIT || fate.max < 0)) {
        throw new RangeError(`system.fate.max должен быть целым 0…${FATE_MAX_LIMIT} (D-027): ${String(fate.max)}`);
      }
      if (Number.isInteger(fate.max) && Number.isInteger(fate.value) && fate.value > fate.max) {
        throw new RangeError(`system.fate.value (${fate.value}) больше fate.max (${fate.max})`);
      }
      for (const [i, t] of (fate.temporary ?? []).entries()) {
        if (t?.burnable !== false) {
          throw new RangeError(`system.fate.temporary[${i}].burnable должен быть false — разовые очки не сгорают (D-027)`);
        }
      }
    }
    for (const a of system.aptitudes ?? []) {
      if (!Object.hasOwn(CONFIG.OW.aptitudes, a)) throw new RangeError(`system.aptitudes: неизвестная склонность ${String(a)}`); // D-149
    }
  }
}
