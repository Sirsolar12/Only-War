/**
 * Особенности существ: «Многорукое (Х)» — число атак серии ближнего боя, грант серии для
 * OW-COMBAT-ACTIONS п. 3a, модификаторы рабочей и нерабочих рук, цели серии, бонус к «Атлетике»;
 * «Бестелесное» и «Фазовое» — признак бесплотности, переключение фазы, бонус к «Скрытности» и
 * допуск урона в обе стороны (OW-COMBAT-CREATURE-TRAITS, D-138 «а»–«г»).
 *
 * Стыки — живые: значения штрафов руки/пары и таланты стиля — как OW-COMBAT-TWO-WEAPON п. 2–2.1;
 * сумма и предел внешних модификаторов теста — OW-CORE-DIFFICULTY (D-016); маршрут получателя
 * попадания — OW-COMBAT-DOUBLES-COMRADE / OW-COMBAT-QUALITY-AREA (harmAdmission вызывается для
 * фактического получателя, ревью Q-215 B1). Бонус «Атлетике»/«Скрытности» уходит во внешние
 * модификаторы теста умения.
 */

import { requireObject, requireRecord, optionalObject, optionalBool } from "./validate.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const isStr = (v) => typeof v === "string" && v.length > 0;

/** Существо п. 0: объект с `traits` (объект особенностей) — базовая форма для всех функций. */
function creatureOf(c, name) {
  if (!c || typeof c !== "object" || Array.isArray(c)) fail(`${name} должен быть объектом существа`);
  if (!c.traits || typeof c.traits !== "object" || Array.isArray(c.traits)) fail(`${name}: traits — объект особенностей`);
  return c;
}

/**
 * Чтение булевых признаков п. 0 (ревью Q-253 B6): `undefined` = `false`; заданный не-boolean
 * признак, который читает функция, — `RangeError` («строка или число в булевом признаке — ошибка
 * данных, а не „есть признак“»; нормализацию «Демоническое (Х)» и пси-рейтинга делает вызывающая
 * сторона).
 * @internal
 */
function boolTraitsOk(t, names) {
  for (const name of names) {
    const v = t[name];
    if (v !== undefined && typeof v !== "boolean") fail(`traits.${name} должен быть boolean: ${v}`);
  }
}

/**
 * Предмет в руке `arms[k]` (Q-268 R5): форма OW-COMBAT-TWO-WEAPON п. 0 — запись с непустым `id`;
 * читаемые функциями модуля поля (`mode`, `oneHanded`, `weaponClass`, `traits.balanced`) — по своим
 * типам, если заданы (строка/число вместо boolean — ошибка данных, не «молча нет предмета»).
 * @internal
 */
function armItemOf(value, k) {
  const it = requireRecord(value, `arms[${k}]`);
  if (!isStr(it.id)) fail(`arms[${k}]: предмет без непустого id`);
  if (!isStr(it.mode)) fail(`arms[${k}].mode должен быть непустой строкой: ${String(it.mode)}`);
  if (typeof it.oneHanded !== "boolean") fail(`arms[${k}].oneHanded должен быть boolean: ${it.oneHanded}`);
  // weaponClass — строка или null (синтетическая рука unarmed:*, D-127 «м»; кейс 35a)
  if (it.weaponClass !== undefined && it.weaponClass !== null && !isStr(it.weaponClass)) fail(`arms[${k}].weaponClass должен быть строкой или null: ${String(it.weaponClass)}`);
  if (it.traits !== undefined) {
    const t = requireObject(it.traits, `arms[${k}].traits`);
    if (t.balanced !== undefined && typeof t.balanced !== "boolean") fail(`arms[${k}].traits.balanced должен быть boolean: ${t.balanced}`);
  }
  return it;
}

/** «Многорукое (Х)»: целое Х ≥ 2 либо отсутствует/`null` (п. 0). */
function multiArmsOf(traits) {
  const x = traits.multipleArms ?? null;
  if (x === null) return null;
  if (!Number.isInteger(x) || x < 2) fail(`multipleArms ${x} — целое ≥ 2`);
  return x;
}

/** Руки многорукого `arms`: объект, ключей ровно Х («Ошибки данных»); `null` — пустая рука. */
function armsOf(c, x) {
  // Q-263 №4 (C-071): arms — запись { [armId]: item | null } и при отсутствии «Многорукого»;
  // явный null/массив — RangeError (отсутствие — {} для чтения)
  const arms = c.arms === undefined ? null : requireObject(c.arms, "creature.arms");
  if (x !== null && (!arms || Object.keys(arms).length !== x)) {
    fail(`arms: ключей ${arms ? Object.keys(arms).length : "нет"}, «Многорукое (${x})» — ровно ${x}`);
  }
  const out = {};
  for (const [k, v] of Object.entries(arms ?? {})) out[k] = v === null ? null : armItemOf(v, k); // Q-268 R5
  return out;
}

const ambiOf = (c) => {
  // Q-263 №4 (C-071): talents — запись (null/массив — RangeError), ambidextrous — boolean (строка — RangeError)
  const t = optionalObject(c.talents, "creature.talents");
  return optionalBool(t.ambidextrous, "talents.ambidextrous") === true;
};

/**
 * Рука (ключ `arms`), в которой лежит предмет с id `id`: значения `arms` — предметы с собственными
 * `id` (форма — OW-COMBAT-TWO-WEAPON п. 0). Нет предмета с таким `id` ни в одной руке — RangeError
 * («item не в arms», «Ошибки данных»); нужен и для рабочей руки, и для талантов стиля (п. 3).
 */
function armHolding(arms, id) {
  if (!isStr(id)) fail(`предмет ${id ?? "—"} не в arms`);
  const arm = Object.keys(arms).find((k) => arms[k] !== null && arms[k].id === id);
  if (arm === undefined) fail(`предмет ${id} не в arms`);
  return arm;
}

/**
 * Талант стиля снижает штраф пары на 10 (D-079 «г»), условия — как OW-COMBAT-TWO-WEAPON п. 2.1:
 * «Танец с саблями» — все предметы группы `melee`, одноручные и сбалансированные (допущение 2);
 * «Стрельба по-македонски» и «Офицерское оружие» — только для пары из двух предметов (пистолеты /
 * пистолет + рукопашный), в серии ближнего боя не применимы.
 */
function styleTalent(c, group, arms) {
  const items = group.map((id) => arms[armHolding(arms, id)]);
  // B-064 (D-146): talents — запись; явный null/массив — ошибка (отсутствие — {} для немногорукого)
  const t = c.talents === undefined ? {} : requireObject(c.talents, "talents");
  // Q-263 №4 (C-071): флаги талантов — boolean; строка/null — RangeError (не тихий «нет таланта»)
  optionalBool(t.bladeDancer, "talents.bladeDancer");
  optionalBool(t.gunslinger, "talents.gunslinger");
  optionalBool(t.sidearm, "talents.sidearm");
  if (t.bladeDancer === true && items.every((w) => w.mode === "melee" && w.oneHanded === true && w.traits?.balanced === true)) return "bladeDancer";
  if (group.length === 2) {
    if (t.gunslinger === true && items.every((w) => w.weaponClass === "pistol")) return "gunslinger";
    if (t.sidearm === true
      && ((items[0].weaponClass === "pistol" && items[1].mode === "melee") || (items[1].weaponClass === "pistol" && items[0].mode === "melee"))) return "sidearm";
  }
  return null;
}

/**
 * Бесплотность (п. 0): «Бестелесное» бесплотно всегда, «Фазовое» — только в бесплотном состоянии
 * (`phased`) [Ц16][Ц18][Ц20].
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {{traits?: object, phased?: boolean}} c существо п. 0
 * @returns {boolean}
 * @throws {RangeError} `traits.incorporeal`/`traits.phase` заданы и не boolean (п. 0, ревью Q-253 B6)
 */
export function isIncorporeal(c) {
  // Q-263 №4 (C-071): c — запись существа (null/массив/строка — RangeError, не false через c?.traits)
  c = requireRecord(c, "creature");
  // B-064/B6 (Q-258): traits — запись (null/массив — ошибка данных); заданный не-boolean признак
  // (включая daemonic/psyker — Q-258, числа) — ошибка
  const t = requireObject(c.traits === undefined ? {} : c.traits, "traits");
  boolTraitsOk(t, ["incorporeal", "phase", "daemonic", "psyker"]);
  // Q-263 №4 (C-071): phased — boolean (JSDoc/карточка); строка/null — RangeError
  const phased = optionalBool(c.phased, "phased");
  return t.incorporeal === true || (t.phase === true && phased === true);
}

/**
 * Число атак многорукого (п. 1, D-138 «а»): `1 + ⌊Х/2⌋` — Х = 2 → 2, Х = 3 → 2 (третья рука лишней
 * атаки не даёт), Х = 4 → 3, Х = 6 → 4 [Ц2].
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {number} x рейтинг «Многорукого (Х)»
 * @returns {number}
 * @throws {RangeError} Х не целое или < 2
 */
export function multiArmAttacks(x) {
  if (!Number.isInteger(x) || x < 2) fail(`многорукость ${x} — целое ≥ 2`);
  return 1 + Math.floor(x / 2);
}

/**
 * Грант серии многорукого (п. 2, D-138 «а», «б»): нужна «Парное оружие (Рукопашная)» (`NO_TALENT` —
 * одна атака, так у Гротеска [Ц10][Ц11] и Кхимеры [Ц12][Ц13]); предметы серии — предметы рук с
 * `mode: 'melee'` и `oneHanded: true` (в том числе синтетические `unarmed:*`, D-127 «м») в порядке
 * ключей `arms`, пустые руки (`null`) в серию не входят; `k < 2` — `NOT_TWO_ITEMS`;
 * `N = min(multiArmAttacks(X), k)` — «атак столько, сколько предметов» (допущение 1).
 * Серия — только ближний бой [Ц2][Ц6]: дистанционные предметы в серию не входят; пара «Стрельба» /
 * смешанная — грант OW-COMBAT-TWO-WEAPON п. 1 (вне этой функции).
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {{traits: object, talents?: object, arms?: object}} creature существо п. 0
 * @returns {{grant: object|null, reason: string|null}}
 * @throws {RangeError} без «Многорукого»; число ключей `arms` ≠ Х
 */
export function multiArmGrant(creature) {
  const c = creatureOf(creature, "creature");
  const x = multiArmsOf(c.traits);
  if (x === null) fail("multiArmGrant — только для многорукого (traits.multipleArms)");
  const arms = armsOf(c, x);
  // Q-263 №4 (C-071): talents — запись (null/массив — RangeError, не NO_TALENT); twoWeaponMelee — boolean
  const talents = optionalObject(c.talents, "creature.talents");
  optionalBool(talents.twoWeaponMelee, "talents.twoWeaponMelee");
  if (talents.twoWeaponMelee !== true) return { grant: null, reason: "NO_TALENT" };
  const items = Object.keys(arms)
    .filter((k) => arms[k] !== null && arms[k].mode === "melee" && arms[k].oneHanded === true)
    .map((k) => {
      if (!isStr(arms[k].id)) fail(`arms[${k}]: предмет без id`);
      return arms[k].id;
    });
  if (items.length < 2) return { grant: null, reason: "NOT_TWO_ITEMS" };
  const attacks = Math.min(multiArmAttacks(x), items.length);
  return { grant: { kind: "twoWeapon", modes: ["melee"], items, attacks, source: "multipleArms" }, reason: null };
}

/**
 * Модификаторы рук (п. 3, D-138 «б») — уходят как `external` в тест атаки (OW-COMBAT-ACTIONS п. 4;
 * сумма и предел ±60 — OW-CORE-DIFFICULTY); нулевые значения в список не входят. Значения — как
 * OW-COMBAT-TWO-WEAPON п. 2–2.1, рабочая рука — по `dominantArm`:
 * одиночная атака (`group: null`) — `offHand −20` вне рабочей руки без «Амбидекстрии» [Ц3];
 * атака серии или пары — штраф пары `−20` (с «Амбидекстрией» `−10`) каждой атаке [Ц4][Ц5],
 * талант стиля снижает его на 10 не ниже 0 (`twoWeapon`), плюс `offHand −20` вне рабочей руки без
 * «Амбидекстрии» (рабочая рука одна, талант стиля его не меняет) [Ц4].
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {{creature: object, item: string, group: string[]|null}} ctx
 * @returns {Array<{source: string, value: number}>}
 * @throws {RangeError} `item` не в `arms`; `group` короче 2 или без `item`; нет `dominantArm` (или вне `arms`) без «Амбидекстрии», когда нужна рука
 */
export function multiArmModifiers(ctx = {}) {
  ctx = requireRecord(ctx, "multiArmModifiers"); // Q-263 №4 (C-071): null/декорированный массив — RangeError
  const c = creatureOf(ctx.creature, "creature");
  const x = multiArmsOf(c.traits);
  const arms = armsOf(c, x);
  const itemArm = armHolding(arms, ctx.item); // рука с этим предметом; нет — RangeError («Ошибки данных»)
  const ambi = ambiOf(c);
  let dominant = null;
  if (!ambi) {
    if (!isStr(c.dominantArm) || !(c.dominantArm in arms)) fail("dominantArm — рабочий ключ arms (без «Амбидекстрии» рука нужна)");
    dominant = c.dominantArm;
  }
  const offHand = () => (!ambi && dominant !== itemArm ? [{ source: "offHand", value: -20 }] : []);
  // Q-263 №4 (C-071): group — обязательное поле (JSDoc); null разрешён карточкой (одиночная атака),
  // отсутствие — RangeError (D-146: обязательное поле без значения)
  if (ctx.group === undefined) fail("group — обязателен: массив из ≥ 2 id или null (одиночная атака)");
  if (ctx.group === null) return offHand();
  if (!Array.isArray(ctx.group) || ctx.group.length < 2 || !ctx.group.includes(ctx.item)) {
    fail("group — массив из ≥ 2 id предметов этой серии/пары, включающий item");
  }
  const base = ambi ? -10 : -20;
  const out = [];
  if (styleTalent(c, ctx.group, arms) !== null) {
    const v = Math.min(0, base + 10);
    if (v !== 0) out.push({ source: "twoWeapon", value: v });
  } else if (base !== 0) out.push({ source: "twoWeapon", value: base });
  return [...out, ...offHand()];
}

/**
 * Цели серии (п. 4): каждая цель вовлечена в ближний бой с существом (`engagedWithTarget` — выход
 * OW-COMBAT-CIRCUMSTANCES п. 3); цели могут быть разными и повторяться — «против любой цели в
 * ближнем бою» [Ц6]. Обе/все атаки — обычные атаки: каждая своим броском, оружием и уроном.
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {Array<{item: string, target: string, engagedWithTarget: boolean}>} attacks атаки серии
 * @returns {{result: 'ok'|'TWO_WEAPON_TARGET'}}
 * @throws {RangeError} элемент без `item`/`target` или с не-boolean `engagedWithTarget`
 */
export function seriesTargetCheck(attacks) {
  if (!Array.isArray(attacks) || attacks.length === 0) fail("attacks — непустой массив атак серии");
  for (const raw of attacks) {
    const a = requireRecord(raw, "attacks[]"); // Q-263 №4 (C-071): элемент — запись (декорированный массив — RangeError)
    if (!isStr(a.item) || !isStr(a.target)) fail("атака серии: item и target обязательны");
    if (typeof a.engagedWithTarget !== "boolean") fail(`engagedWithTarget должен быть boolean: ${a.engagedWithTarget}`);
  }
  return { result: attacks.every((a) => a.engagedWithTarget) ? "ok" : "TWO_WEAPON_TARGET" };
}

/**
 * Бонусы к умениям (п. 5) — во внешние модификаторы теста умения (OW-CORE-DIFFICULTY, предел ±60):
 * «Многорукое» — «Атлетика» +10 (в том числе плавание и лазание) [Ц1]; бесплотное — «Скрытность»
 * +30 [Ц15][Ц19]; у бестелесного с «Фазовым» в бесплотном состоянии — один бонус +30 (допущение 4).
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {{creature: object, skill: string}} ctx
 * @returns {Array<{source: string, value: number}>}
 * @throws {RangeError} `skill` не строка
 */
export function traitSkillModifiers(ctx = {}) {
  ctx = requireRecord(ctx, "traitSkillModifiers"); // Q-263 №4 (C-071): null/декорированный массив — RangeError
  const c = creatureOf(ctx.creature, "creature");
  if (!isStr(ctx.skill)) fail(`skill: ${ctx.skill ?? "—"}`);
  const out = [];
  if (ctx.skill === "athletics" && multiArmsOf(c.traits) !== null) out.push({ source: "multipleArms", value: 10 });
  if (ctx.skill === "stealth" && isIncorporeal(c)) out.push({ source: "incorporeal", value: 30 });
  return out;
}

/**
 * Переключение фазы (п. 6): владелец «Фазового» каждый ход выдаёт грант `extraAction` (`half`,
 * `misc`) [Ц18]; действие хода — `{ id: 'phaseShift', grant: 'phase' }` (OW-COMBAT-ACTIONS п. 2.0(б));
 * после действия `phased` меняется сразу (допущение 10). Грант один на ход: второе переключение —
 * повторная ссылка на грант (RangeError ACTIONS). У существа без «Фазового» — `null`.
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {{traits?: object}} creature существо п. 0
 * @returns {object|null} грант `{ kind: 'extraAction', id: 'phaseShift', type: 'half', subtypes: ['misc'], source: 'phase' }`
 * @throws {RangeError} `traits.phase` задан и не boolean (п. 0, ревью Q-253 B6)
 */
export function phaseShiftGrant(creature) {
  const c = creatureOf(creature, "creature");
  boolTraitsOk(c.traits, ["phase"]); // п. 0 (B6)
  if (c.traits.phase !== true) return null;
  return { kind: "extraAction", id: "phaseShift", type: "half", subtypes: ["misc"], source: "phase" };
}

/**
 * Допуск урона (п. 7, D-138 «в», «г») для фактического получателя попадания — после маршрута
 * товарища/области (OW-COMBAT-DOUBLES-COMRADE, OW-COMBAT-QUALITY-AREA) и до его конвейера
 * (HIT-LOCATION, ARMOUR, состояние товарища, эффекты при попадании — ревью Q-215 B1); `phased` —
 * на момент попадания (допущение 10).
 * - Атакующий бесплотен, цель материальна — допуск только при `harmsMaterial` (особая способность
 *   профиля; брат по оружию ранит материальных, D-138 «г») [Ц17][Ц20][Ц25], иначе
 *   `INCORPOREAL_ATTACKER`; психосила бесплотного — так же (допущение 9).
 * - Цель бесплотна — допуск, если атакующий бесплотен, демон («Демоническое», любой Х),
 *   создание Варпа, урон психосилы или психосиловое оружие в руках псайкера [Ц16][Ц20][Ц21];
 *   освящённое оружие, «Варп-оружие», огонь и прочие обычные источники не допускают (D-138 «в»)
 *   [Ц22], иначе `INCORPOREAL_TARGET`. Освящённость допуска не даёт.
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @param {{attacker: object, target: object, source: {psychic: boolean, force: boolean}}} ctx
 * @returns {{admitted: boolean, reason: string|null}}
 * @throws {RangeError} нет `source` или `psychic`/`force` не boolean; заданный не-boolean признак
 *   `traits`, который читает функция (п. 0, ревью Q-253 B6 — `Boolean()` убран: строка/число —
 *   ошибка данных, нормализация у вызывающей стороны)
 */
export function harmAdmission(ctx = {}) {
  ctx = requireRecord(ctx, "harmAdmission"); // Q-263 №4 (C-071): null/декорированный массив — RangeError
  const attacker = creatureOf(ctx.attacker, "attacker");
  const target = creatureOf(ctx.target, "target");
  if (!ctx.source || typeof ctx.source !== "object" || Array.isArray(ctx.source)) fail("source — объект { psychic, force }");
  if (typeof ctx.source.psychic !== "boolean" || typeof ctx.source.force !== "boolean") {
    fail(`source.psychic/source.force — boolean: ${ctx.source.psychic}, ${ctx.source.force}`);
  }
  boolTraitsOk(attacker.traits, ["incorporeal", "phase", "daemonic", "warpEntity", "psyker", "harmsMaterial"]); // п. 0 (B6)
  boolTraitsOk(target.traits, ["incorporeal", "phase"]);
  const attackIncorporeal = isIncorporeal(attacker);
  const targetIncorporeal = isIncorporeal(target);
  if (attackIncorporeal && !targetIncorporeal && attacker.traits.harmsMaterial !== true) {
    return { admitted: false, reason: "INCORPOREAL_ATTACKER" };
  }
  if (targetIncorporeal) {
    const admitted = attackIncorporeal
      || attacker.traits.daemonic === true
      || attacker.traits.warpEntity === true
      || ctx.source.psychic === true
      || (ctx.source.force === true && attacker.traits.psyker === true);
    return admitted ? { admitted: true, reason: null } : { admitted: false, reason: "INCORPOREAL_TARGET" };
  }
  return { admitted: true, reason: null };
}

/* ───────────── п. 8: «Автостабилизация» [Ц27][Ц28] (D-143, B-059) ───────────── */

/**
 * «Автостабилизация» (п. 8, D-143 «в»): тяжёлое оружие существа с особенностью [Ц27] **всегда**
 * считается установленным на опору (D-143 «а») — действие «Установка» не нужно, перемещение
 * «установку» не снимает, ограничения сектора поворота нет; стрельба из оружия с гравиподвесом —
 * как имеющего особенность, только для этого оружия [Ц28]. Результат: `false`, если
 * `weapon.weaponClass ≠ 'heavy'` (строка или `null` — синтетическая рука п. 0 не тяжёлое,
 * кейс 35a); иначе `true`, если выполнено любое: `traits.autostabilized` (любое тяжёлое оружие
 * существа), `weapon.gravSuspensor` (только это оружие), `traits.thirdArm` ∧ `allHandsOnWeapon`
 * (все рабочие руки держат это оружие [Ц9]).
 *
 * **Стык с ACTIONS** (D-143 «б»): вызывающая сторона передаёт в ACTIONS п. 4 (модификаторы) и
 * п. 5 (требования) `braced: braced || autostabilized(…)` — снимаются только −30 неустановленного
 * тяжёлого оружия (п. 4.4) и `REQUIREMENT` очередей (п. 5); модификаторы режимов (−10 длинной
 * очереди и т. п.) — как обычно; грант `heavyBurstUnbraced` («Бугрящиеся бицепсы») не нужен и не
 * дублируется. Код ACTIONS не меняется (кейс 33).
 * @rule OW-COMBAT-CREATURE-TRAITS
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Автостабилизация (Autostabilized).md
 * @see Only War — Книга правил/06 Арсенал/23 Улучшения оружия.md — «Гравиподвес» [Ц28]
 * @param {{creature: object, weapon: object, allHandsOnWeapon?: boolean}} o
 *   `creature.traits.autostabilized` / `creature.traits.thirdArm` — bool, необязательны;
 *   `weapon = { id, weaponClass, gravSuspensor? }` (форма OW-COMBAT-TWO-WEAPON п. 0);
 *   `allHandsOnWeapon` (bool) — обязателен при `traits.thirdArm` и тяжёлом оружии, даже если
 *   другой источник уже даёт `true`; иначе не читается
 * @returns {boolean}
 * @throws {RangeError} `weapon` не объект или без непустого `id`; `weaponClass` не строка и не
 *   `null`; `traits.autostabilized` / `traits.thirdArm` / `weapon.gravSuspensor` заданы и не
 *   boolean; `allHandsOnWeapon` не boolean, когда обязателен (в т. ч. отсутствует)
 */
export function autostabilized(o = {}) {
  o = requireRecord(o, "autostabilized"); // Q-263 №4 (C-071): null/декорированный массив — RangeError
  const creature = creatureOf(o.creature, "creature");
  const w = o.weapon;
  if (!w || typeof w !== "object" || Array.isArray(w) || typeof w.id !== "string" || w.id.length === 0) {
    fail(`weapon должен быть объектом с непустым id: ${w?.id}`);
  }
  if (typeof w.weaponClass !== "string" && w.weaponClass !== null) fail(`weapon.weaponClass должен быть строкой или null: ${w.weaponClass}`);
  const traits = creature.traits;
  if (traits.autostabilized !== undefined && typeof traits.autostabilized !== "boolean") fail(`traits.autostabilized должен быть boolean: ${traits.autostabilized}`);
  if (traits.thirdArm !== undefined && typeof traits.thirdArm !== "boolean") fail(`traits.thirdArm должен быть boolean: ${traits.thirdArm}`);
  if (w.gravSuspensor !== undefined && typeof w.gravSuspensor !== "boolean") fail(`weapon.gravSuspensor должен быть boolean: ${w.gravSuspensor}`);
  if (w.weaponClass !== "heavy") return false; // не тяжёлое (в т. ч. null) — флаг allHandsOnWeapon не читается
  const thirdArm = traits.thirdArm === true;
  if (thirdArm && typeof o.allHandsOnWeapon !== "boolean") {
    fail(`allHandsOnWeapon обязателен (boolean) при «Третьей руке» и тяжёлом оружии: ${o.allHandsOnWeapon}`);
  }
  return traits.autostabilized === true || w.gravSuspensor === true || (thirdArm && o.allHandsOnWeapon === true);
}
