/**
 * Общая схема актёра Foundry (`OW-DATA-ACTOR` п. 2; срез `OW-UI-ATTACK-SLICE` п. 1.1, D-144 — имена
 * и смысл хранимых полей без изменений): характеристики, раны, усталость, размер, умения. От класса
 * наследуются `CharacterData` и `NpcData`. Числовые поля — `NumberField({ required: true, nullable:
 * false, integer: true })` (`FOUNDRY_V14_PITFALLS.md` §4). `skills` — `TypedObjectField(skillField())`
 * по всем умениям `SKILLS`; `characteristic`/`specialist` в схеме не хранятся (п. 0) — берутся из
 * реестра `SKILLS`. Не входят в фазу 1: `psy`, `regiment`/`specialty`, `comrade`, `advances`,
 * `tier`/`fear` у NPC (п. 0, D-147) — поля для них не создаются. Хранимые поля среза
 * (`biography`…`size`) сохраняют имя и смысл (`OW-UI-ATTACK-SLICE` п. 1.1).
 * @rule OW-DATA-ACTOR
 * @rule OW-UI-ATTACK-SLICE
 */
import { characteristicField, intField, skillField, woundsField } from "../fields.mjs";
import { characteristicTotal } from "../advancement.mjs";
import { unnaturalBonus } from "../unnatural.mjs";
import { SKILLS, skillTestTarget, canTestSkill } from "../skills.mjs";
import { fatigueModifier } from "../fatigue.mjs";
import { isCriticallyWounded } from "../wounds.mjs";
import { movementBase, movementRates } from "../movement.mjs";

const { HTMLField, SchemaField, TypedObjectField } = foundry.data.fields;

const CHAR_KEYS = ["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"];

/**
 * Схема актёра: характеристики, раны, усталость, размер, умения (п. 2).
 * Начальное `skills` — запись `{rank: 0, modifier: 0, specialities: {}}` для каждого id из
 * `SKILLS`. Неизвестный ключ — ошибка: `validateKey` бросает `RangeError` (в v14 `false` молча
 * удаляет ключ — так нельзя, Q-262 B1).
 * @rule OW-DATA-ACTOR
 */
export class BaseActorData extends foundry.abstract.TypeDataModel {
  /** @internal */
  static defineSchema() {
    return {
      biography: new HTMLField({ required: true, blank: true }),
      notes: new HTMLField({ required: true, blank: true }),
      characteristics: new SchemaField(Object.fromEntries(CHAR_KEYS.map((k) => [k, characteristicField()]))),
      wounds: woundsField(),
      fatigue: intField(0, { min: 0 }),
      size: intField(4, { min: 1, max: 10 }), // Таблица 5-6 [Ц9], п. 0: целое 1–10 (D-147)
      skills: new TypedObjectField(skillField(), {
        required: true,
        initial: Object.fromEntries(Object.keys(SKILLS).map((id) => [id, { rank: 0, modifier: 0, specialities: {} }])),
        validateKey: (key) => {
          if (!Object.hasOwn(SKILLS, key)) throw new RangeError(`system.skills: неизвестное умение «${key}» (реестр SKILLS)`); // D-149: собственный ключ
        },
      }),
    };
  }

  /**
   * Базовая цепочка проверки совместности; в моках `TypeDataModel` без `validateJoint` — пропуск.
   * @internal
   * @param {object} data источник
   */
  static validateJoint(data) {
    super.validateJoint?.(data);
  }

  /**
   * Производные значения пп. 5.1–5.5 — каждое вызовом функции движка, без собственной арифметики;
   * хранимые поля не меняются. Расчёт терпит частичный документ (без `skills`/`size`/`wounds` —
   * блок пропускается): производные — не хранимые поля, пишутся на присутствующие записи.
   * @rule OW-DATA-ACTOR
   */
  prepareDerivedData() {
    // 5.1 Характеристики [Ц1] — как в срезе
    for (const c of Object.values(this.characteristics ?? {})) {
      c.total = characteristicTotal(c.base, c.advance, c.modifier);
      c.bonus = unnaturalBonus(Math.max(0, c.total), c.unnatural);
    }
    const chars = this.characteristics;
    // 5.2 Умения [Ц5]: обычное — target/canTest по рангу; специализированное — корень без теста,
    // каждая специализация тем же расчётом по своему рангу. Штраф усталости и ситуативные
    // модификаторы в target не входят — это модификаторы теста (фаза 2).
    const skills = this.skills;
    if (skills && typeof skills === "object") {
      for (const id of Object.keys(skills)) {
        if (!Object.hasOwn(SKILLS, id)) continue; // D-149: наследуемые имена не умения (частичный документ)
        const def = SKILLS[id];
        const s = skills[id];
        if (!s || typeof s !== "object") continue;
        const targetFor = (rank, modifier) =>
          skillTestTarget(chars?.[def.characteristic]?.total, rank, modifier ? [modifier] : []).target;
        if (def.specialist === true) {
          s.target = null; // [Ц5]: без обучения не бросается вовсе
          s.canTest = false;
          for (const sp of Object.values(s.specialities ?? {})) {
            if (!sp || typeof sp !== "object") continue;
            sp.target = targetFor(sp.rank, sp.modifier);
            sp.canTest = canTestSkill(def, sp.rank);
          }
        } else {
          s.target = targetFor(s.rank, s.modifier);
          s.canTest = canTestSkill(def, s.rank);
        }
      }
    }
    // 5.3 Усталость [Ц7][Ц8]: штраф −10 не зависит от числа уровней; флаги талантов — позже.
    const tBonus = chars?.t?.bonus;
    if (Number.isInteger(tBonus)) {
      this.fatigueThreshold = tBonus;
      if (this.fatigue !== undefined) this.fatiguePenalty = fatigueModifier(this.fatigue);
    }
    // 5.4 Раны (D-022, [Ц6])
    if (this.wounds && typeof this.wounds === "object") {
      this.wounds.criticallyWounded = isCriticallyWounded(this.wounds);
    }
    // 5.5 Скорость (OW-CORE-MOVEMENT, [Ц9]) — без поля chargeRunTest, только дистанции.
    const agBonus = chars?.ag?.bonus;
    if (Number.isInteger(agBonus) && Number.isInteger(this.size)) {
      const rates = movementRates(movementBase(agBonus, this.size));
      this.movement = { half: rates.half, full: rates.full, charge: rates.charge, run: rates.run };
    }
  }
}
