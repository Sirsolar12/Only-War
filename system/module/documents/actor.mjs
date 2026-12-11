/**
 * Актёр среза Foundry (OW-UI-ATTACK-SLICE п. 1.4, D-144). Класс регистрируется в `init` задачей 3
 * (C-057); здесь — только класс и вид `ActorView` (п. 2.1).
 * @rule OW-UI-ATTACK-SLICE
 */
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
   * Вид `ActorView` (п. 2.1): итоговые характеристики, бонусы, сверхъестественные ступени, раны,
   * ранги «Уклонения»/«Парирования», надетая броня с зонами, оружие ближнего боя.
   * `named` — только у `npc` (D-035), у `character` всегда `false`.
   * @rule OW-UI-ATTACK-SLICE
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
    view.skills = { dodge: sys.skills.dodge.rank, parry: sys.skills.parry.rank };
    const items = Array.from(this.items ?? []); // Collection итерируема; в тестах — массив
    view.armour = items
      .filter((it) => it.type === "armour" && it.system?.equipped === true
        && Array.isArray(it.system?.locations) && it.system.locations.length > 0)
      .map((it) => ({ ap: it.system.ap, zones: [...new Set(it.system.locations)], type: it.system.type, layer: it.system.layer }));
    view.meleeWeapons = items
      .filter((it) => it.type === "weapon" && it.system?.class === "melee")
      .map((it) => ({ id: it.id, traits: {} }));
    return view;
  }
}
