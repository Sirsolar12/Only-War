/**
 * Актёр Foundry (`OW-DATA-ACTOR` пп. 5.7–5.9, 6; срез `OW-UI-ATTACK-SLICE` п. 1.4, D-144): метод
 * `armourPieces()` — единственный источник `pieces` для брони по зонам и `sliceView`; производные
 * п. 5.8 (`armourAP`) в `prepareDerivedData` с одним `try/catch` (ошибка данных видна в консоли,
 * производные испорченного актёра — `null`); инварианты `assertActorSystem` в `_preUpdate` на
 * слиянии с операторами v14 (`applyOperators`, Q-265). Класс регистрируется в `init` (C-057).
 * @rule OW-DATA-ACTOR
 */
import { zoneArmour } from "../data/armour.mjs";
import { assertActorSystem } from "../data/model-checks.mjs";
import { getSkillRank } from "../data/skills.mjs";

export class OnlyWarActor extends foundry.documents.Actor {
  /**
   * Прототип токена нового персонажа (п. 1.4, ⚙️ A15): зрение включено, токен связан с актёром,
   * дружественный. Явно переданные в данных создания поля не перезаписываются. У `npc` — умолчания Foundry.
   * @rule OW-UI-ATTACK-SLICE
   */
  async _preCreate(data, options, user) {
    const allowed = await super._preCreate(data, options, user);
    if (allowed === false) return false;
    if (this.type !== "character") return allowed;
    const given = (path) => foundry.utils.getProperty(data, `prototypeToken.${path}`) !== undefined;
    const patch = {};
    if (!given("sight.enabled")) patch["prototypeToken.sight.enabled"] = true;
    if (!given("actorLink")) patch["prototypeToken.actorLink"] = true;
    if (!given("disposition")) patch["prototypeToken.disposition"] = CONST.TOKEN_DISPOSITIONS.FRIENDLY;
    if (Object.keys(patch).length) this.updateSource(patch);
    return allowed;
  }

  /**
   * Путь обновления (`OW-DATA-ACTOR` п. 6; Q-262 B2): итог = слияние `_source.system` и
   * `changes.system` (операторы v14 — `applyOperators`; опция `performDeletions` устарела и
   * переименована, Q-265). Итог, который проверяет `assertActorSystem`, — это будущее состояние,
   * без удалённых ключей (кейс 30); ошибка пробрасывается — обновление не сохраняется.
   * @rule OW-DATA-ACTOR
   */
  async _preUpdate(changes, options, user) {
    const allowed = await super._preUpdate(changes, options, user);
    if (allowed === false) return false;
    const merged = foundry.utils.mergeObject(this._source.system ?? {}, changes.system ?? {},
      { inplace: false, applyOperators: true });
    assertActorSystem(this.type, merged);
    return allowed;
  }

  /**
   * Производные (`OW-DATA-ACTOR` пп. 5, 6): 5.1–5.6 — моделью, затем 5.8 — броня по зонам.
   * Расчёт не глотает исключения движка: ошибка данных видна в консоли; чтобы один испорченный
   * актёр не ломал мир, `try/catch` только здесь — `console.error` и `null` в производных этого
   * актёра.
   * @rule OW-DATA-ACTOR
   */
  prepareDerivedData() {
    try {
      super.prepareDerivedData?.(); // 5.1–5.6 (модель, включая character-only 5.6)
      // 5.8 Броня по зонам: наибольший ОБ на зоне выбирает сама zoneArmour (OW-COMBAT-ARMOUR, [Ц10]).
      const pieces = this.armourPieces();
      const armourAP = {};
      for (const zone of Object.keys(CONFIG.OW.hitLocations)) {
        armourAP[zone] = zoneArmour({ zone, pieces }).zoneAP0;
      }
      this.system.armourAP = armourAP;
    } catch (err) {
      console.error(`only-war | prepareDerivedData (${this.type ?? "actor"} ${this.name ?? this.id ?? ""}):`, err);
      const sys = this.system;
      if (sys && typeof sys === "object") {
        sys.armourAP = null; // null в производных этого актёра (п. 6)
        sys.movement = null;
        sys.fatigueThreshold = null;
        sys.fatiguePenalty = null;
        if (sys.wounds) sys.wounds.criticallyWounded = null;
      }
    }
  }

  /**
   * Доспехи для движка (`OW-DATA-ACTOR` п. 5.7, Q-261 B1) — единственный источник `pieces` для
   * п. 5.8 и `sliceView`. Надетые предметы `armour` (`equipped === true`, непустые `locations`);
   * **слои нумеруются заново**: сортировка по хранимому `system.layer`, затем `sort`, затем `id`,
   * и `layer` = 0, 1, 2, … — хранимый `layer` только ключ порядка «внутренний → внешний» (D-043:
   * больший — внешний), его уникальность не требуется; два предмета с умолчанием `layer: 0` на
   * общей зоне дают законный вход `zoneArmour`. Форма доспеха — `OW-DATA-ITEM` п. 3. У `npc` —
   * псевдодоспех статблока (D-147): `{ap, zones, type: "other", layer: -1}` из одного набора зон
   * с `n > 0` (Q-261 B2: ключ `ap` вне `zones` — ошибка данных у `zoneArmour`); все нули —
   * псевдодоспеха нет; всегда самый внутренний. Коррозия статблока не хранится (⚙️ A16).
   * @rule OW-DATA-ACTOR
   * @returns {object[]} доспехи в форме входа `zoneArmour`/`syncErased` (`armour.mjs`)
   */
  armourPieces() {
    const items = Array.from(this.items ?? []).filter((it) =>
      it.type === "armour" && it.system?.equipped === true
      && Array.isArray(it.system?.locations) && it.system.locations.length > 0);
    items.sort((a, b) => ((a.system.layer ?? 0) - (b.system.layer ?? 0))
      || ((a.sort ?? 0) - (b.sort ?? 0)) // Q-271 R2/C-081: sort — документное поле Item (v14), не system
      || String(a.id ?? "").localeCompare(String(b.id ?? "")));
    const pieces = items.map((it, i) => {
      const sys = it.system;
      const piece = {
        ap: sys.ap,
        zones: [...new Set(sys.locations)],
        type: sys.type,
        layer: i, // перенумерация слоёв (Q-261 B1)
        corrosion: { ...(sys.corrosion ?? {}) },
        erased: sys.erased == null ? [] : [...sys.erased], // SetField: в рантайме Set
      };
      if (sys.craftsmanship !== undefined) piece.quality = sys.craftsmanship;
      return piece;
    });
    if (this.type === "npc") {
      const armour = this.system?.armour ?? {};
      const zones = Object.keys(CONFIG.OW.hitLocations).filter((z) => (armour[z] ?? 0) > 0);
      if (zones.length > 0) {
        pieces.unshift({ // самый внутренний (п. 5.7): −1 меньше любого слоя предмета
          ap: Object.fromEntries(zones.map((z) => [z, armour[z]])),
          zones,
          type: "other",
          layer: -1,
          corrosion: {},
          erased: [],
        });
      }
    }
    return pieces;
  }

  /**
   * Вид `ActorView` (п. 2.1 среза; `OW-DATA-ACTOR` п. 5.9): итоговые характеристики, бонусы,
   * сверхъестественные ступени, раны, ранги «Уклонения»/«Парирования» — через `getSkillRank`
   * (новая схема `skills`), надетая броня — `armourPieces()` (форма п. 5.7: новые поля и
   * перенумерация слоёв; у `npc` — псевдодоспех статблока). Остальные поля вида — без изменений.
   * `named` — только у `npc` (D-035), у `character` всегда `false`.
   * @rule OW-DATA-ACTOR
   * @returns {object} `ActorView` — `{ id, isPC, named, ch, bonus, unnatural, fatigue, size,
   *   wounds, skills, armour, meleeWeapons }`
   */
  sliceView() {
    const sys = this.system;
    const view = {
      id: this.uuid,
      isPC: this.type === "character",
      named: this.type === "npc" ? (sys.named ?? false) : false,
      ch: {}, bonus: {}, unnatural: {},
    };
    for (const k of ["ws", "bs", "s", "t", "ag"]) view.ch[k] = sys.characteristics[k].total;
    for (const k of ["ws", "s", "t", "ag"]) view.bonus[k] = sys.characteristics[k].bonus;
    for (const k of ["ws", "bs", "ag", "t"]) view.unnatural[k] = sys.characteristics[k].unnatural;
    view.fatigue = sys.fatigue;
    view.size = sys.size;
    view.wounds = { max: sys.wounds.max, damage: sys.wounds.damage, crit: sys.wounds.crit };
    view.skills = { dodge: getSkillRank(sys.skills ?? {}, "dodge"), parry: getSkillRank(sys.skills ?? {}, "parry") };
    view.armour = this.armourPieces();
    view.meleeWeapons = Array.from(this.items ?? [])
      .filter((it) => it.type === "weapon" && it.system?.class === "melee")
      .map((it) => ({ id: it.id, traits: {} }));
    return view;
  }
}
