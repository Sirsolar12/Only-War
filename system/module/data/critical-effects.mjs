/**
 * Эффекты критического урона: категории словаря, фильтры, подавление, разрешение условных эффектов,
 * длительность и накопление экземпляров (OW-COMBAT-CRITICAL пп. 4–6).
 * Сами состояния (оглушение, кровотечение, ампутация …) ведут их карточки; здесь — общий учёт.
 */

const CATEGORY = {
  fatigue: "fatigue",
  stun: "stun",
  prone: "condition", blind: "condition", deaf: "condition", bleeding: "condition", unconscious: "condition",
  ignite: "ignite",
  limbUseless: "limb", limbBroken: "limb", handOccupied: "limb",
  amputation: "limbLoss", limbLossProcedure: "limbLoss",
  charDamage: "char", charLoss: "char", charHalve: "char", charSet: "char",
  testPenalty: "penalty",
  actionLimit: "action", extraAttack: "action", forcedAction: "action",
  move: "move", knockback: "move",
  dropItem: "item", itemDestroyed: "item", itemBreakChance: "item",
  death: "death",
  woundsDamage: "wounds",
  area: "area", hazard: "area",
  narrative: null,
};
const CONDITIONAL = new Set(["testOrElse", "chance", "roll", "limbLossTest", "when"]);

/**
 * Категория эффекта словаря п. 5 (для фильтров п. 6). Условные эффекты категории не имеют — фильтруются по ветвям.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: виды эффектов критических таблиц
 * @param {{kind: string}} effect
 * @returns {string|null}
 * @throws {RangeError} неизвестный вид или условный эффект
 */
export function effectCategory(effect) {
  if (CONDITIONAL.has(effect?.kind)) throw new RangeError(`условный эффект ${effect.kind} не имеет категории — фильтруется по ветвям`);
  if (!Object.hasOwn(CATEGORY, effect?.kind)) throw new RangeError(`неизвестный вид эффекта: ${effect?.kind}`);
  return CATEGORY[effect.kind];
}

/**
 * Ветви условного эффекта в явном виде.
 * `limbLossTest` (ревью Q-135): провал — `limbLossProcedure { part, limb }` (операция или отложенная `limbUseless`
 * до операции — CONDITIONS п. 3, D-114 «е»; категория `limbLoss`), успех — `limbUseless { part, limb, weeks(1к5+1) }`
 * и `onSuccess`.
 * `chance`: выпал — `effects`, не выпал — ничего. `roll`: одна ветвь на полосу.
 */
function carry(e) {
  const o = {};
  for (const k of ["limb", "source", "origin"]) if (e[k] !== undefined) o[k] = e[k];
  return o;
}

function branchesOf(e) {
  switch (e.kind) {
    case "testOrElse": return { onFail: e.onFail ?? [], onSuccess: e.onSuccess ?? [] };
    case "when": return { onTrue: e.onTrue ?? [], onFalse: e.onFalse ?? [] };
    case "limbLossTest":
      return {
        onFail: e.onFail ?? [{ kind: "limbLossProcedure", part: e.part, ...carry(e) }],
        onSuccess: e.expanded ? (e.onSuccess ?? [])
          : [{ kind: "limbUseless", part: e.part, ...carry(e), duration: { weeks: "1к5+1" }, via: "limbLossTest" }, ...(e.onSuccess ?? [])],
      };
    case "chance": return { effects: e.effects ?? [] };
    case "roll": return Object.fromEntries((e.bands ?? []).map((b, i) => [`band${i}`, b.effects ?? []]));
    default: throw new RangeError(`не условный эффект: ${e.kind}`);
  }
}

function rebuild(e, br) {
  switch (e.kind) {
    case "testOrElse": return { ...e, onFail: br.onFail, onSuccess: br.onSuccess };
    case "when": return { ...e, onTrue: br.onTrue, onFalse: br.onFalse };
    case "limbLossTest": return { ...e, onFail: br.onFail, onSuccess: br.onSuccess, expanded: true };
    case "chance": return { ...e, effects: br.effects };
    case "roll": return { ...e, bands: e.bands.map((b, i) => ({ ...b, effects: br[`band${i}`] })) };
    default: throw new RangeError(`не условный эффект: ${e.kind}`);
  }
}

function filterTree(effects, keep) {
  const out = [];
  for (const e of effects) {
    if (CONDITIONAL.has(e.kind)) {
      const br = branchesOf(e);
      const filtered = Object.fromEntries(Object.entries(br).map(([k, v]) => [k, filterTree(v, keep)]));
      if (Object.values(filtered).some((v) => v.length > 0)) out.push(rebuild(e, filtered));
    } else if (keep(e)) {
      out.push(e);
    }
  }
  return out;
}

/**
 * Фильтры п. 6 — до наложения, рекурсивно по ветвям; условный эффект с пустыми ветвями отбрасывается без броска.
 * Только для строк таблиц крит. урона (область фильтров, ревью Q-126); стимм — не здесь, а `isSuppressed` (D-123 «б»).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Порождение кошмаров (Stuff of Nightmares).md — эффекты игнорируются, если не убивают
 * @see Only War — Дополнения/Братья по оружию/02 Псайкана Милитарум/Психосилы/Долг превыше рассудка (Duty Over Sanity).md — с. 51: кроме потери конечностей, смерти, огня
 * @see Only War — Дополнения/Братья по оружию/02 Псайкана Милитарум/Таланты/Несгораемый (Fire-proof).md — огонь не воздействует
 * @see Only War — Книга правил/03 Создание персонажа/11 Комиссар.md — с. 82–84: «Полевая казнь»
 * @param {object[]} effects упорядоченный список эффектов строки (п. 5)
 * @param {object} [f]
 * @param {boolean} [f.nightmare]     «Порождение кошмаров»: остаётся только `death` (D-083 «е»)
 * @param {boolean} [f.dutyBeyondReason] «Долг превыше рассудка»: остаются `limbLoss`, `death`, `ignite`
 * @param {boolean} [f.fireproof]     «Несгораемый»: без `ignite`
 * @param {boolean} [f.ignoreCritEffects] «Полевая казнь»: ничего
 * @param {{psychic?: boolean, forceWeapon?: boolean, sanctified?: boolean}} [f.attack] снимает «Порождение кошмаров»
 * @returns {object[]} отфильтрованный список; условные эффекты — с явными ветвями (`limbLossTest.expanded`)
 */
export function filterCritEffects(effects, f = {}) {
  if (!Array.isArray(effects)) throw new RangeError("эффекты строки — массив");
  if (f.ignoreCritEffects) return [];
  const nightmare = f.nightmare && !(f.attack?.psychic || f.attack?.forceWeapon || f.attack?.sanctified);
  const allowed = (cat) => {
    if (nightmare && cat !== "death") return false;
    if (f.dutyBeyondReason && !["limbLoss", "death", "ignite"].includes(cat)) return false;
    if (f.fireproof && cat === "ignite") return false;
    return true;
  };
  return filterTree(effects, (e) => allowed(effectCategory(e)));
}

/**
 * Разрешить условные эффекты: `decide(effect)` возвращает исход (`testOrElse`/`limbLossTest` — `{ success }`,
 * `chance` — `{ hit }`, `roll` — `{ value }`, `when` — `{ holds }`); остаётся плоский список наложенных эффектов в порядке строки.
 * Применять к результату `filterCritEffects` — тогда условные эффекты без содержимого не бросаются.
 * Пошагово (D-086 «б», ревью Q-135): `apply(effect)` вызывается для каждого наложенного эффекта **сразу**, до следующего
 * `decide`, в том числе внутри ветвей — тест строки видит уже применённую усталость и т. п.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: эффекты строк по порядку текста
 * @param {object[]} effects
 * @param {(effect: object) => object} decide
 * @param {(effect: object) => (object|void)} [apply] применить эффект; может вернуть заменённый эффект (например, с брошенными костями)
 * @returns {object[]}
 * @throws {RangeError} неверный исход; значение `roll` вне полос
 */
export function settleCritEffects(effects, decide, apply) {
  const out = [];
  for (const e of effects) {
    if (!CONDITIONAL.has(e.kind)) { out.push(apply ? (apply(e) ?? e) : e); continue; }
    const br = branchesOf(e);
    const r = decide(e);
    let chosen;
    if (e.kind === "testOrElse" || e.kind === "limbLossTest") {
      if (typeof r?.success !== "boolean") throw new RangeError(`${e.kind}: нужен исход { success }`);
      chosen = r.success ? br.onSuccess : br.onFail;
    } else if (e.kind === "when") {
      if (typeof r?.holds !== "boolean") throw new RangeError(`when(${e.cond}): нужен исход { holds }`);
      chosen = r.holds ? br.onTrue : br.onFalse;
    } else if (e.kind === "chance") {
      if (typeof r?.hit !== "boolean") throw new RangeError("chance: нужен исход { hit }");
      chosen = r.hit ? br.effects : [];
    } else {
      const i = e.bands.findIndex((b) => r?.value >= b.range[0] && r?.value <= b.range[1]);
      if (i < 0) throw new RangeError(`roll: значение ${r?.value} вне полос`);
      chosen = br[`band${i}`];
    }
    out.push(...settleCritEffects(chosen, decide, apply));
  }
  return out;
}

/**
 * Подавлен ли действующий экземпляр сейчас (п. 6): стимм — `char` и `stun` любого источника на время дозы
 * (D-123 «б»); «Полевая казнь» — только эффекты крит. урона (`source: 'crit'`, ревью Q-126) до конца боя.
 * Экземпляр при этом живёт по своему сроку, таймер идёт.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/06 Арсенал/32 Медикаменты и наркотики.md — с. 194–196: стимм — пока действует, нельзя оглушить, урон характеристикам не учитывается
 * @see Only War — Книга правил/03 Создание персонажа/11 Комиссар.md — с. 82–84: «Полевая казнь»
 * @param {{kind: string, source?: string}} instance
 * @param {{stimm?: boolean, ignoreCritEffects?: boolean}} [ctx]
 * @returns {boolean}
 */
export function isSuppressed(instance, ctx = {}) {
  if (ctx.ignoreCritEffects && instance.source === "crit") return true;
  const cat = effectCategory(instance);
  return Boolean(ctx.stimm && (cat === "char" || cat === "stun"));
}

/* ---------- длительность (п. 4) ---------- */

const pos = (clock, actor) => {
  if (actor === null) return clock.order.length;
  const i = clock.order.indexOf(actor);
  if (i < 0) throw new RangeError(`участник ${actor} не в порядке инициативы`);
  return i;
};
const before = (a, b) => a.round < b.round || (a.round === b.round && a.slot < b.slot);
const UNIT_MIN = { minutes: 1, hours: 60, days: 1440, weeks: 10080 };

/**
 * Точка окончания для `rounds(N)` и `nextTurn` (D-083 «д»): `rounds(N)` — в начале хода того, в чей ход эффект
 * наложен, через N раундов; `nextTurn` — сразу после ближайшего хода пострадавшего.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/04 Как проходит бой.md — раунды и порядок инициативы
 * @see Only War — Книга правил/08 Бой/Состояния/Оглушение.md — с. 257–258: длительность в раундах
 * @param {object} instance `{ duration, appliedAt: { round, turnOf }, targetId }`
 * @param {{order: string[]}} clock порядок инициативы
 * @returns {{round: number, slot: number}|null} `null` — срок не раундовый
 */
export function roundEndPoint(instance, clock) {
  const d = instance.duration;
  const at = instance.appliedAt;
  if (d && typeof d === "object" && "rounds" in d) {
    if (!Number.isInteger(d.rounds) || d.rounds < 1) throw new RangeError(`rounds(N): N ≥ 1, целое: ${d.rounds}`);
    return { round: at.round + d.rounds, slot: pos(clock, at.turnOf) };
  }
  if (d === "nextTurn") {
    const t = pos(clock, instance.targetId);
    const a = pos(clock, at.turnOf);
    const round = t > a ? at.round : at.round + 1;
    return { round, slot: t + 1 };
  }
  return null;
}

/**
 * Действует ли экземпляр в момент `clock` (п. 4).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: сроки эффектов (раунды, часы, до медпомощи)
 * @see Only War — Книга правил/08 Бой/Состояния/Потеря сознания.md — без указанной длительности — 10 минут
 * @param {object} instance `{ id, duration, appliedAt: { round, turnOf, minutes? }, targetId }`
 * @param {object} clock `{ round, order, current }` (`current` — чей ход начинается; `null` — конец раунда);
 *   `minutes` — игровое время; `combatOver`; `medicalReceived`, `healed` — для пострадавшего;
 *   `isActive(id)` — для `linked`
 * @returns {boolean}
 */
export function isEffectActive(instance, clock) {
  const d = instance.duration;
  if (d === "permanent") return true;
  if (d === "instant") return false;
  if (d === "endOfCombat") return !clock.combatOver;
  if (d === "untilMedical") return !clock.medicalReceived;
  if (d === "untilHealed") return !clock.healed;
  const now = { round: clock.round, slot: pos(clock, clock.current ?? null) };
  if (d === "endOfRound") return before(now, { round: instance.appliedAt.round, slot: clock.order.length });
  if (d && typeof d === "object") {
    if ("firstOf" in d) return d.firstOf.every((x) => isEffectActive({ ...instance, duration: x }, clock));
    if ("linked" in d) {
      if (typeof clock.isActive !== "function") throw new RangeError("linked: нужен clock.isActive(id)");
      return clock.isActive(d.linked);
    }
    const unit = Object.keys(UNIT_MIN).find((u) => u in d);
    if (unit) {
      if (!Number.isFinite(clock.minutes) || !Number.isFinite(instance.appliedAt.minutes)) throw new RangeError("срок во времени: нужны minutes");
      return clock.minutes - instance.appliedAt.minutes < d[unit] * UNIT_MIN[unit];
    }
  }
  const end = roundEndPoint(instance, clock);
  if (!end) throw new RangeError(`неизвестная длительность: ${JSON.stringify(d)}`);
  return before(now, end);
}

/**
 * Группа взаимоисключения (п. 4): скорость (`move.half` / `move.fixed1m`) или `charSet` одной характеристики
 * (не `permanent`); иначе `null` — экземпляры одного состояния независимы.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: эффекты накапливаются
 * @param {object} effect
 * @returns {string|null}
 */
export function exclusiveGroup(effect) {
  if (effect.kind === "move" && (effect.mode === "half" || effect.mode === "fixed1m")) return "move";
  if (effect.kind === "charSet" && !effect.permanent) return `charSet:${effect.char}`;
  return null;
}

/**
 * Действующие экземпляры (п. 4): одинаковые состояния — пока активен хоть один; в группе взаимоисключения
 * действует последний наложенный активный (истёк — снова действует предыдущий активный, D-083 «в»).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: эффекты накапливаются
 * @param {object[]} instances в порядке наложения
 * @param {object} clock см. `isEffectActive`
 * @returns {object[]} действующие экземпляры в порядке наложения
 */
export function effectiveInstances(instances, clock) {
  const active = instances.filter((i) => isEffectActive(i, clock));
  const lastOfGroup = new Map();
  for (const i of active) {
    const g = exclusiveGroup(i);
    if (g) lastOfGroup.set(g, i);
  }
  return active.filter((i) => {
    const g = exclusiveGroup(i);
    return !g || lastOfGroup.get(g) === i;
  });
}

/**
 * Модификаторы теста от действующих экземпляров `testPenalty` для характеристики `char` (кейс 17, D-083 «к»):
 * экземпляры складываются; предел ±60 — общий для всех модификаторов теста (`sumModifiers`, D-016) у вызывающей стороны.
 * `scope` — ключи через «+» (`per+int`), `all` — любой тест. Подавленные (`ignoreCritEffects`) не учитываются.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: штрафы к тестам из строк, накапливаются
 * @see Only War — Книга правил/01 Игровой процесс/11 Сложность тестов.md — предел модификаторов ±60
 * @param {object[]} instances действующие экземпляры (`effectiveInstances`)
 * @param {string} char ключ характеристики (`per`, `ws` …)
 * @param {{ignoreCritEffects?: boolean, stimm?: boolean}} [ctx]
 * @returns {number[]}
 */
export function critTestPenalties(instances, char, ctx = {}) {
  if (typeof char !== "string" || !char) throw new RangeError(`характеристика: ${char}`);
  return instances
    .filter((i) => i.kind === "testPenalty" && !isSuppressed(i, ctx))
    .filter((i) => i.scope === "all" || String(i.scope).split("+").includes(char))
    .map((i) => i.value);
}

/**
 * Смерть от строки (п. 7): есть ли среди наложенных (уже разрешённых) эффектов `death`; источник — `origin`
 * первого такого эффекта. Спасение (очко судьбы и т. п.) — вне этой функции.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: строки со смертью
 * @see Only War — Книга правил/01 Игровой процесс/14 Сжигание очков судьбы.md — спасение — вне функции
 * @param {object[]} settled результат `settleCritEffects`
 * @returns {{died: boolean, source: object|null}}
 * @throws {RangeError} в списке остался условный эффект
 */
export function critDeath(settled) {
  for (const e of settled) {
    if (CONDITIONAL.has(e.kind)) throw new RangeError(`${e.kind}: сначала разрешить ветви`);
    if (e.kind === "death") return { died: true, source: e.origin ?? null };
  }
  return { died: false, source: null };
}
