/**
 * Эффекты критического урона: категории словаря, фильтры, подавление, разрешение условных эффектов,
 * длительность и накопление экземпляров (OW-COMBAT-CRITICAL пп. 4–6).
 * Сами состояния (оглушение, кровотечение, ампутация …) ведут их карточки; здесь — общий учёт.
 */

import { canActOutOfTurn } from "./actions.mjs";
import { currentCharValue } from "./char-damage.mjs";
import { optionalObject } from "./validate.mjs";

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
  recurringChance: "risk",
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
 * `chance` (`per: 'once'`): выпал — `effects`, не выпал — ничего. `roll`: одна ветвь на полосу.
 * Повторный `chance` (`per: 'round' | 'turnEnd'`) при наложении не бросается (ревью Q-139).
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
  if (!Array.isArray(effects)) throw new RangeError("эффекты строки — массив"); // Q-263 (C-069): null — RangeError
  f = optionalObject(f, "filterCritEffects.f"); // Q-263 (C-069): null/массив — RangeError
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

const RISK_PER = new Set(["round", "turnEnd"]);

function recurringInstance(e) {
  if (!RISK_PER.has(e.per)) throw new RangeError(`chance.per: ${e.per}`);
  const { kind, ...rest } = e;
  void kind;
  return { ...rest, kind: "recurringChance", effects: e.effects ?? [] };
}

/**
 * Разрешить условные эффекты: `decide(effect)` возвращает исход (`testOrElse`/`limbLossTest` — `{ success }`,
 * `chance` — `{ hit }`, `roll` — `{ value }`, `when` — `{ holds }`); остаётся плоский список наложенных эффектов в порядке строки.
 * Повторный `chance` (`per` ≠ `once`: 8-16/7, 8-20/7) **не** бросается — накладывается экземпляр риска
 * `recurringChance` (те же `pct`, `per`, `condition`, `duration`, `endsOnHit`, отфильтрованные `effects`), броски — `recurringRiskStep` (ревью Q-139).
 * Применять к результату `filterCritEffects` — тогда условные эффекты без содержимого не бросаются.
 * Пошагово (D-086 «б», ревью Q-135): `apply(effect)` вызывается для каждого наложенного эффекта **сразу**, до следующего
 * `decide`, в том числе внутри ветвей — тест строки видит уже применённую усталость и т. п.
 * `apply` — **обязательный** аргумент-функция (ревью Q-140): без него `RangeError`, даже если в списке нет условных эффектов.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: эффекты строк по порядку текста
 * @param {object[]} effects
 * @param {(effect: object) => object} decide
 * @param {(effect: object) => (object|void)} apply обязателен; применяет эффект к состоянию до следующего `decide`,
 *   может вернуть заменённый эффект (например, с брошенными костями)
 * @returns {object[]}
 * @throws {RangeError} `apply` не функция; неверный исход; значение `roll` вне полос
 */
export function settleCritEffects(effects, decide, apply) {
  if (typeof apply !== "function") {
    throw new RangeError(`settleCritEffects: apply — обязательный аргумент-функция (порядок применения, ревью Q-140): ${typeof apply}`);
  }
  const out = [];
  for (const e of effects) {
    if (e.kind === "chance" && (e.per ?? "once") !== "once") {
      const inst = recurringInstance(e);
      out.push(apply(inst) ?? inst);
      continue;
    }
    if (!CONDITIONAL.has(e.kind)) { out.push(apply(e) ?? e); continue; }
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
 * (D-123 «б»); «Полевая казнь» — только эффекты крит. урона (`source: 'crit'`, ревью Q-126) до конца боя;
 * «Неубиваемый» (`neverDie`, D-140 «в», «г» — до конца боя): `stun` — экземпляры `stun` любого источника;
 * `wounds` — экземпляры `source: 'crit'` категорий `penalty` (`testPenalty`), `limb` (`limbUseless`,
 * `limbBroken`, `handOccupied` — кроме `limbUseless` с `duration: 'untilSurgery'`, отложенная ампутация),
 * `move` длительные (`half`, `fixed1m`, `noRunCharge`, `standUpFull`), `action` (`actionLimit`,
 * `forcedAction`), `condition` `unconscious` / `blind` / `deaf` с длительностью; **не** подавляются
 * `death`, `limbLoss`, `bleeding`, мгновенные (`prone`, `knockback`, `woundsDamage`), `item`, `area`,
 * `ignite`; характеристики (`char`) — не здесь, а по значению `effectiveChar` (п. 8, D-141 «д»).
 * Экземпляр при этом живёт по своему сроку, таймер идёт; по окончании боя действуют все неистёкшие.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/06 Арсенал/32 Медикаменты и наркотики.md — с. 194–196: стимм — пока действует, нельзя оглушить, урон характеристикам не учитывается
 * @see Only War — Книга правил/03 Создание персонажа/11 Комиссар.md — с. 82–84: «Полевая казнь»
 * @param {{kind: string, source?: string, duration?: object|string, mode?: string}} instance
 * @param {{stimm?: boolean, ignoreCritEffects?: boolean, neverDie?: {wounds?: boolean, stun?: boolean}}} [ctx]
 * @returns {boolean}
 */
export function isSuppressed(instance, ctx = {}) {
  ctx = optionalObject(ctx, "isSuppressed.ctx"); // Q-263 (C-069): null/массив — RangeError
  if (ctx.ignoreCritEffects && instance.source === "crit") return true;
  const cat = effectCategory(instance);
  if (ctx.stimm && (cat === "char" || cat === "stun")) return true;
  const nd = ctx.neverDie ?? {};
  if (nd.stun === true && cat === "stun") return true; // п. 3.5: оглушение любого источника
  if (nd.wounds === true && instance.source === "crit") { // п. 3.3, D-140 «г»
    const k = instance.kind;
    if (cat === "penalty") return true;
    if (k === "limbUseless" || k === "limbBroken" || k === "handOccupied") {
      return !(k === "limbUseless" && instance.duration === "untilSurgery");
    }
    if (k === "move" && ["half", "fixed1m", "noRunCharge", "standUpFull"].includes(instance.mode)) return true;
    if (k === "actionLimit" || k === "forcedAction") return true;
    if (k === "unconscious") return true;
    if ((k === "blind" || k === "deaf") && instance.duration !== undefined) return true;
  }
  return false;
}

/**
 * Эффективное значение характеристики при активном «Неубиваемом» (`wounds`) (п. 8, D-141 «д»,
 * ревью Q-221 B2): `max(current, combatStart)` — не учитываются снижения **любого** источника,
 * полученные в этом бою (`charDamage`, `charLoss`, `charSet`, `charHalve`, «Токсичное» и т. п.);
 * потери прежних боёв действуют. Для тестов и бонусов (допущение 8). Агрегаты `base` / `permLoss` /
 * `damage` меняются как обычно. Таблица 8-6 — по эффективному значению, **кроме** Выносливости 0 →
 * `death` по фактическому `current` (смерть не предотвращается [Ц4] — вызывающая сторона проверяет
 * `zeroCharEffect('t', current)` по фактическому значению).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250: урон характеристикам, Таблица 8-6
 * @param {{base: number, permLoss: number, damage: number}} c характеристика
 * @param {{neverDieWounds: boolean, combatStart?: number, halved?: boolean, setValue?: number|null}} o
 *   `combatStart` — `current` на начало боя (снимок вызывающей стороны); обязателен при активном гранте;
 *   `halved` / `setValue` — действующие модификаторы текущего значения (см. `currentCharValue`)
 * @returns {number}
 * @throws {RangeError} `neverDieWounds` не boolean; `combatStart` не задан при активном гранте
 */
export function effectiveChar(c, o = {}) {
  o = optionalObject(o, "effectiveChar.opts"); // Q-263 (C-069): null/массив — RangeError
  c = optionalObject(c, "effectiveChar.c"); // Q-263 (C-069): null/массив — RangeError
  if (typeof o.neverDieWounds !== "boolean") throw new RangeError(`neverDieWounds должен быть boolean: ${o.neverDieWounds}`);
  const current = currentCharValue(c, { halved: o.halved, setValue: o.setValue });
  if (!o.neverDieWounds) return current;
  if (o.combatStart === undefined || !Number.isFinite(o.combatStart)) {
    throw new RangeError("combatStart обязателен при активном «Неубиваемом» (wounds) — снимок начала боя");
  }
  return Math.max(current, o.combatStart);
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
 * `scope` (ревью Q-140, кейс 41): `'all'` — любой тест; `'allExceptT'` — любой, кроме `char = 't'`; ключи через «+»
 * (`ws+bs`, `per+int`) — тест одной из характеристик; `'limbTests'` — только при `ctx.limb` = `limb` экземпляра
 * (связь теста с конечностью определяет вызывающая сторона), без `ctx.limb` не применяется; неизвестный `scope` —
 * `RangeError`. Подавленные (`ignoreCritEffects`) не учитываются.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: штрафы к тестам из строк, накапливаются
 * @see Only War — Книга правил/01 Игровой процесс/11 Сложность тестов.md — предел модификаторов ±60
 * @param {object[]} instances действующие экземпляры (`effectiveInstances`)
 * @param {string} char ключ характеристики (`per`, `ws` …)
 * @param {{ignoreCritEffects?: boolean, stimm?: boolean, limb?: string}} [ctx] `limb` — конечность, к которой относится тест
 * @returns {number[]}
 * @throws {RangeError} неизвестный `scope` у неподавленного экземпляра
 */
export function critTestPenalties(instances, char, ctx = {}) {
  ctx = optionalObject(ctx, "critTestPenalties.ctx"); // Q-263 (C-069): null/массив — RangeError
  if (!Array.isArray(instances)) throw new RangeError("instances — массив экземпляров"); // Q-263 (C-069): null/запись — RangeError
  if (typeof char !== "string" || !char) throw new RangeError(`характеристика: ${char}`);
  const CHARS = new Set(["ws", "bs", "s", "t", "ag", "int", "per", "wp", "fel"]);
  const out = [];
  for (const i of instances) {
    if (i.kind !== "testPenalty" || isSuppressed(i, ctx)) continue;
    const scope = i.scope;
    if (scope === "all") out.push(i.value);
    else if (scope === "allExceptT") { if (char !== "t") out.push(i.value); }
    else if (scope === "limbTests") { if (ctx.limb !== undefined && ctx.limb === i.limb) out.push(i.value); }
    else if (typeof scope === "string" && scope.length > 0 && scope.split("+").every((k) => CHARS.has(k))) {
      if (scope.split("+").includes(char)) out.push(i.value); // ключи через «+» (per+int) — тест одной из характеристик
    } else throw new RangeError(`неизвестный scope testPenalty: ${JSON.stringify(scope)}`);
  }
  return out;
}

/**
 * Смерть от строки (п. 7): есть ли среди наложенных (уже разрешённых) эффектов `death`; источник — `origin`
 * первого такого эффекта. Спасение (очко судьбы и т. п.) — вне этой функции.
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — с. 250–256: строки со смертью
 * @see Only War — Книга правил/01 Игровой процесс/14 Сжигание очков судьбы.md — спасение — вне функции
 * Сначала проверяется **весь** список на неразрешённые условные эффекты (ревью Q-139), затем ищется первая смерть.
 * @param {object[]} settled результат `settleCritEffects`
 * @returns {{died: boolean, source: object|null}}
 * @throws {RangeError} в списке остался условный эффект (в любом месте)
 */
export function critDeath(settled) {
  const open = settled.find((e) => CONDITIONAL.has(e.kind));
  if (open) throw new RangeError(`${open.kind}: сначала разрешить ветви`);
  const d = settled.find((e) => e.kind === "death");
  return d ? { died: true, source: d.origin ?? null } : { died: false, source: null };
}

/**
 * Шаг экземпляра повторного риска `recurringChance` (ревью Q-139).
 * - `per: 'round'` (8-16/7, D-089 «а», D-092 «б»): бросок, если в этом раунде персонаж совершил любое действие
 *   (в т. ч. реакцию, передвижение), — в конце его хода (`event: 'turnEnd'`) или сразу после реакции **после** его хода
 *   (`event: 'reaction'`, `afterOwnTurn`); не больше одного броска за раунд (`rolledThisRound`).
 * - `per: 'turnEnd'` (8-20/7, D-091 «б»): бросок в конце каждого своего хода; `endsOnHit` — после выпадения риск снят.
 * Срок (`untilMedical`) и снятие медпомощью — `isEffectActive` / вызывающая сторона. Выпавшие `effects` разрешать
 * `settleCritEffects` (могут содержать условные).
 * @rule OW-COMBAT-CRITICAL
 * @see Only War — Книга правил/08 Бой/14 Урон характеристикам.md — Таблица 8-16/7: 20 % каждый раунд, если действует; Таблица 8-20/7: 20 % в конце каждого хода
 * @param {{kind: 'recurringChance', per: 'round'|'turnEnd', pct: number, effects: object[], endsOnHit?: boolean}} instance
 * @param {{event: 'turnEnd'|'reaction', acted?: boolean, afterOwnTurn?: boolean, rolledThisRound?: boolean}} ctx
 * @param {(instance: object) => {hit: boolean}} decide бросок к100 ≤ `pct`
 * @returns {{due: boolean, hit: boolean, effects: object[], ends: boolean}}
 * @throws {RangeError} не экземпляр риска; неизвестное событие; неверный исход
 */
export function recurringRiskStep(instance, ctx, decide) {
  ctx = optionalObject(ctx, "recurringRiskStep.ctx"); // Q-263 (C-069): null/массив — RangeError
  if (instance?.kind !== "recurringChance" || !RISK_PER.has(instance.per)) throw new RangeError("нужен экземпляр recurringChance");
  if (!["turnEnd", "reaction"].includes(ctx?.event)) throw new RangeError(`событие: ${ctx?.event}`);
  const due = instance.per === "turnEnd"
    ? ctx.event === "turnEnd"
    : Boolean(ctx.acted) && !ctx.rolledThisRound && (ctx.event === "turnEnd" || Boolean(ctx.afterOwnTurn));
  if (!due) return { due: false, hit: false, effects: [], ends: false };
  const r = decide(instance);
  if (typeof r?.hit !== "boolean") throw new RangeError("recurringChance: нужен исход { hit }");
  return { due: true, hit: r.hit, effects: r.hit ? instance.effects : [], ends: r.hit && Boolean(instance.endsOnHit) };
}

/* ───────────── немедленная доп. атака 8-17/10+ (CRIT-IMPACT п. 3, D-094 «в», D-134 «а») ───────────── */

/**
 * Допуск немедленной доп. атаки строки 8-17/10+ (грант `crit-8-17`, D-094 «в»; D-134 «а»): срабатывает
 * всегда, **кроме** долга «Спасителя» — атака исполняется сразу после вызвавшей атаки **без**
 * `validateTurn`, поэтому сначала `canActOutOfTurn` (`OW-COMBAT-ACTIONS` п. 2a). Долг (`cap: 'all'`)
 * → `CAPPED`: доп. атаки нет, грант `crit-8-17` **сгорает** (долг сильнее D-129 «а» «срабатывает
 * всегда»); иначе — атака разрешена (стандартная, тем же оружием, вне бюджета и лимита — грант).
 * @rule OW-COMBAT-CRIT-IMPACT
 * @see Only War — Книга правил/08 Бой/13 Критический урон.md — Таблица 8-17, строка 10+
 * @param {{actionCaps?: Array<{source: string, cap: string, only?: string[]}>}} ctx `{ actionCaps }` — долги владельца атаки (ACTIONS п. 2a)
 * @returns {{ok: true} | {ok: false, code: 'CAPPED'}}
 * @throws {RangeError} `actionCaps` не по контракту ACTIONS п. 2a
 */
export function extraAttackAllowed(p = {}) {
  const { actionCaps } = optionalObject(p, "extraAttackAllowed"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const r = canActOutOfTurn({ actionCaps });
  return r.ok ? { ok: true } : { ok: false, code: r.code }; // CAPPED — единственный код canActOutOfTurn
}
