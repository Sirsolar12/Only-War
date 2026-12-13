/**
 * OW-COMBAT-TWO-WEAPON — бой двумя руками (карточка `rules-spec/08-combat/OW-COMBAT-TWO-WEAPON.md`,
 * снимок 1ce5b7a): право на пару (п. 1), модификаторы руки и пары (п. 2, таланты стиля п. 2.1),
 * цели пары (п. 3), огонь двумя оружиями полным действием (п. 4), «Стрельба от бедра» с парой (п. 5).
 * Бюджет хода, порядок атак, закрытый список действий и `TWO_WEAPON` — `actions.mjs` п. 3a (грант
 * `twoWeapon`); модификаторы уходят как `external` в тест атаки (ACTIONS п. 4, предел ±60 —
 * `OW-CORE-DIFFICULTY`); допустимость дистанционной атаки вовлечённого — `OW-COMBAT-CIRCUMSTANCES`
 * (выходы передаёт вызывающая сторона); осечки — `jams.mjs`, тесты подавления — `suppression.mjs`.
 * Все функции чистые, вход не мутируется; ошибки данных — `RangeError` (раздел «Ошибки данных» карточки).
 */
import { requireRecord, optionalObject } from "./validate.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const strId = (v, name) => {
  if (typeof v !== "string" || v.length === 0) fail(`${name} — непустая строка`);
  return v;
};
const bool = (v, name) => {
  if (typeof v !== "boolean") fail(`${name}: ${v} — требуется boolean`);
  return v;
};

const TALENTS = ["ambidextrous", "twoWeaponMelee", "twoWeaponRanged", "bladeDancer", "gunslinger", "sidearm", "independentTargeting", "hipShooting"];

function assertItem(w, name) {
  if (!w || typeof w !== "object" || Array.isArray(w)) fail(`${name}: требуется объект предмета`);
  strId(w.id, `${name}.id`);
  if (w.mode !== "melee" && w.mode !== "ranged") fail(`${name}.mode: ${w.mode} вне melee|ranged`);
  bool(w.oneHanded, `${name}.oneHanded`);
  if (w.weaponClass !== undefined && w.weaponClass !== null && typeof w.weaponClass !== "string") fail(`${name}.weaponClass — строка`);
  if (w.traits !== undefined && (typeof w.traits !== "object" || w.traits === null || Array.isArray(w.traits))) {
    fail(`${name}.traits — объект`);
  }
  if (w.rof !== undefined && w.rof !== null) {
    const rof = w.rof;
    if (typeof rof !== "object" || Array.isArray(rof)) fail(`${name}.rof — объект { single, semi, full }`);
    for (const k of ["single", "semi", "full"]) {
      if (rof[k] !== undefined && (!Number.isInteger(rof[k]) || rof[k] < 0)) fail(`${name}.rof.${k}: ${rof[k]} — целое ≥ 0`);
    }
  }
}

function assertHands(hands) {
  if (!hands || typeof hands !== "object" || Array.isArray(hands)) fail("hands: требуется объект { left, right }");
  if (!("left" in hands) || !("right" in hands)) fail("hands: нужны ключи left и right");
  if (hands.left !== null) assertItem(hands.left, "hands.left");
  if (hands.right !== null) assertItem(hands.right, "hands.right");
}

function assertWielder(wielder) {
  wielder = requireRecord(wielder, "wielder"); // Q-263 (C-068): null/декорированный массив — RangeError
  if (wielder.dominantHand !== undefined && wielder.dominantHand !== "left" && wielder.dominantHand !== "right") {
    fail(`wielder.dominantHand: ${wielder.dominantHand} вне left|right`);
  }
  if (wielder.talents !== undefined) {
    const t = wielder.talents;
    if (typeof t !== "object" || t === null || Array.isArray(t)) fail("wielder.talents — объект флагов");
    for (const k of TALENTS) {
      if (t[k] !== undefined && typeof t[k] !== "boolean") fail(`wielder.talents.${k}: ${t[k]} — boolean`);
    }
  }
}

function assertAttackSide(a, name) {
  a = requireRecord(a, name); // Q-263 (C-068): null/декорированный массив — RangeError
  if (a.mode !== "melee" && a.mode !== "ranged") fail(`${name}.mode: ${a.mode} вне melee|ranged`);
  strId(a.item, `${name}.item`);
  strId(a.target, `${name}.target`);
  bool(a.engagedWithTarget, `${name}.engagedWithTarget`);
}

/* ───────────── п. 0: рука атаки ───────────── */

/**
 * Рука атаки (п. 0): `main`, если предмет в руке `dominantHand`, иначе `off`; предмета нет ни в
 * одной руке — `RangeError`. При «Амбидекстрии» рука не важна — возвращается `main` (функции
 * модификаторов не дают `offHand` [Ц5][Ц14]); без «Амбидекстрии» и без `dominantHand`, когда рука
 * нужна, — `RangeError`. Поле `offhand` ACTIONS п. 3a — маркер порядка атаки, не руки (кейс 7).
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/08 Бой/09 Бой двумя руками.md — с. 245: атаки не основной рукой −20
 * @internal
 * @param {{dominantHand?: 'left'|'right', talents?: object}} wielder
 * @param {{left: object|null, right: object|null}} hands
 * @param {string} itemId id предмета этой атаки
 * @returns {'main'|'off'}
 * @throws {RangeError} предмет не в руках; нет `dominantHand` без «Амбидекстрии»
 */
function handOf(wielder, hands, itemId) {
  const inHand = (w, side) => (w !== null && w?.id === itemId ? side : null);
  const side = inHand(hands?.left, "left") ?? inHand(hands?.right, "right");
  if (side === null) fail(`предмет атаки не в руках: ${itemId}`);
  if (wielder?.talents?.ambidextrous === true) return "main"; // рука не важна [Ц5][Ц14]
  const d = wielder?.dominantHand;
  if (d !== "left" && d !== "right") fail("нет dominantHand без «Амбидекстрии», когда нужна рука");
  return side === d ? "main" : "off";
}

/* ───────────── п. 1: право на пару ───────────── */

/**
 * Право на пару (п. 1) [Ц2][Ц12][Ц13]: в обеих руках по предмету (иначе `NOT_TWO_ITEMS` — «кулак +
 * нож» и «два кулака» тоже, D-079 «в»), оба `oneHanded` (иначе `NOT_ONE_HANDED`), специализация
 * покрывает пару: оба `melee` — «Парное оружие (Рукопашная)», оба `ranged` — «(Стрельба)», смешанная
 * — оба таланта (иначе `NO_TALENT`). Грант — для ACTIONS п. 3a; пересчитывается при каждой смене
 * предметов в руках.
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Парное оружие (Two Weapon Wielder).md — с. 144: две специализации
 *
 * Синтетический предмет безоружной руки `unarmed:left|right` (подаётся вызывающей только при природном
 * оружии или «Кулачном бойце», D-079 «в») — полноправный предмет пары (D-127 «м»); `null` (пустая рука)
 * — `NOT_TWO_ITEMS`.
 * @param {{dominantHand?: 'left'|'right', talents?: object}} wielder
 * @param {{left: object|null, right: object|null}} hands
 * @returns {{grant: {kind: 'twoWeapon', modes: string[], items: string[], source: 'twoWeaponWielder'}|null,
 *   reason: 'NOT_TWO_ITEMS'|'NOT_ONE_HANDED'|'NO_TALENT'|null}}
 * @throws {RangeError} предмет в руке не по контракту
 */
export function twoWeaponGrant(wielder, hands) {
  assertWielder(wielder);
  assertHands(hands);
  const left = hands.left;
  const right = hands.right;
  if (left === null || right === null) return { grant: null, reason: "NOT_TWO_ITEMS" };
  if (left.oneHanded !== true || right.oneHanded !== true) return { grant: null, reason: "NOT_ONE_HANDED" };
  const modes = [...new Set([left.mode, right.mode])];
  const t = wielder.talents ?? {};
  const covered = modes.length === 1
    ? (modes[0] === "melee" ? t.twoWeaponMelee === true : t.twoWeaponRanged === true)
    : t.twoWeaponMelee === true && t.twoWeaponRanged === true;
  if (!covered) return { grant: null, reason: "NO_TALENT" };
  return {
    grant: { kind: "twoWeapon", modes, items: [left.id, right.id], source: "twoWeaponWielder" },
    reason: null,
  };
}

/* ───────────── п. 2.1: таланты стиля ───────────── */

/**
 * Талант стиля пары (п. 2.1) — не более одного, условия различаются типами пары предметов:
 * «Танец с саблями» — оба melee, одноручные и «Сбалансированные» [Ц15]; «Стрельба по-македонски» —
 * оба пистолеты [Ц16]; «Офицерское оружие» — один пистолет, другой melee [Ц17].
 * @rule OW-COMBAT-TWO-WEAPON
 * @internal
 * @param {{talents?: object}} wielder
 * @param {{left: object|null, right: object|null}} hands
 * @returns {'bladeDancer'|'gunslinger'|'sidearm'|null}
 */
function styleTalent(wielder, hands) {
  const t = wielder?.talents ?? {};
  const l = hands.left;
  const r = hands.right;
  if (t.bladeDancer === true && [l, r].every((w) => w.mode === "melee" && w.oneHanded === true && w.traits?.balanced === true)) {
    return "bladeDancer";
  }
  if (t.gunslinger === true && [l, r].every((w) => w.weaponClass === "pistol")) return "gunslinger";
  if (t.sidearm === true
    && ((l.weaponClass === "pistol" && r.mode === "melee") || (r.weaponClass === "pistol" && l.mode === "melee"))) {
    return "sidearm";
  }
  return null;
}

/* ───────────── п. 2: модификаторы руки и пары ───────────── */

/**
 * Модификаторы руки и пары (п. 2) — уходят как `external` в тест атаки (ACTIONS п. 4, сумма и
 * предел ±60 — `OW-CORE-DIFFICULTY`); нулевые значения в список не входят.
 * Одиночная атака (`pair: false`): предмет в нерабочей руке без «Амбидекстрии» → `offHand −20`
 * [Ц3][Ц14]; иначе `[]` (две руки не нужны).
 * Атака пары (`pair: true`; без гранта п. 1 — `RangeError`): штраф пары `−20` [Ц4][Ц12], с
 * «Амбидекстрией» `−10` [Ц5][Ц14]; талант стиля (п. 2.1) снижает **только** штраф пары на 10,
 * `min(0, …)` — положительным не становится (D-079 «г») [Ц15][Ц16][Ц17]; `{source: 'twoWeapon'}`,
 * если ≠ 0; плюс `offHand −20`, если предмет в нерабочей руке без «Амбидекстрии» [Ц4] — талант
 * стиля его не меняет (D-079 «г»).
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/08 Бой/09 Бой двумя руками.md — с. 245: −20 пары, −40 нерабочей, «Амбидекстрия» −10
 * @param {{wielder: {dominantHand?: 'left'|'right', talents?: object},
 *   hands: {left: object|null, right: object|null}, item: string, pair: boolean}} ctx
 * @returns {Array<{source: 'twoWeapon'|'offHand', value: number}>}
 * @throws {RangeError} предмет не в руках; нет `dominantHand`; `pair: true` без гранта п. 1
 */
export function twoWeaponModifiers(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): null/массив — RangeError
  const { wielder, hands, item, pair } = ctx;
  assertWielder(wielder);
  assertHands(hands);
  strId(item, "item");
  bool(pair, "pair");
  if (pair === true) {
    const { grant } = twoWeaponGrant(wielder, hands);
    if (!grant) fail("pair: true без гранта п. 1");
  }
  const hand = handOf(wielder, hands, item);
  const ambi = wielder?.talents?.ambidextrous === true;
  if (pair !== true) {
    return hand === "off" && !ambi ? [{ source: "offHand", value: -20 }] : [];
  }
  let base = ambi ? -10 : -20;
  if (styleTalent(wielder, hands) !== null) base = Math.min(0, base + 10);
  const out = [];
  if (base !== 0) out.push({ source: "twoWeapon", value: base });
  if (hand === "off" && !ambi) out.push({ source: "offHand", value: -20 });
  return out;
}

/* ───────────── п. 3: цели пары ───────────── */

/**
 * Цели пары (п. 3) → `ok` | `TWO_WEAPON_TARGET` | `ENGAGED_RANGED`. Порядок проверок (ревью 2):
 * сначала допустимость каждой дистанционной атаки (`ENGAGED_RANGED`), затем цели
 * (`TWO_WEAPON_TARGET`); `ok` — только если пройдены все проверки.
 * - Дистанционная атака вовлечённого персонажа (в смешанной паре — всегда: цель вовлечена с
 *   персонажем) — только пистолет или грант `rangedWhileEngaged` (CIRCUMSTANCES п. 2); одноручный
 *   хват основного оружия класс не меняет [Ц2][Ц10].
 * - Атаки ближнего боя (и дистанционные смешанной пары [Ц10]) — только по цели, вовлечённой с
 *   персонажем (`engagedWithTarget`); цели могут быть разными [Ц7].
 * - Две дистанционные по разным целям — не дальше 10 м между целями [Ц11], с «Независимым
 *   прицеливанием» — без предела [Ц18]; одна цель — проверка расстояния пройдена.
 * Действие и режим огня каждой атаки выбираются отдельно [Ц9]; обе атаки — обычные атаки.
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/08 Бой/09 Бой двумя руками.md — с. 245: разные цели не дальше 10 м; пистолеты — по вовлечённым
 * @param {{wielder: {dominantHand?: 'left'|'right', talents?: object},
 *   first: {mode: string, item: string, target: string, engagedWithTarget: boolean},
 *   second: {mode: string, item: string, target: string, engagedWithTarget: boolean},
 *   attackerEngaged: boolean, distanceBetweenTargets?: number, rangedWhileEngaged?: boolean}} ctx
 * @returns {{result: 'ok'|'TWO_WEAPON_TARGET'|'ENGAGED_RANGED'}}
 * @throws {RangeError} стороны не по контракту; нет `distanceBetweenTargets` у двух дистанционных атак по разным целям
 */
export function pairTargetCheck(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): null/массив — RangeError
  const { wielder, first, second, attackerEngaged } = ctx;
  assertWielder(wielder);
  assertAttackSide(first, "first");
  assertAttackSide(second, "second");
  bool(attackerEngaged, "attackerEngaged");
  if (ctx.hands !== undefined) assertHands(ctx.hands); // D-150/C-082: валидируем структуру рук при наличии
  const mixed = first.mode !== second.mode;
  const bothRanged = first.mode === "ranged" && second.mode === "ranged";
  // 1. допустимость дистанционных атак вовлечённого (ревью 2 — до проверки целей)
  for (const a of [first, second]) {
    if (a.mode !== "ranged") continue;
    const engagedShot = attackerEngaged === true || (mixed && a.engagedWithTarget === true);
    if (!engagedShot) continue;
    const held = [ctx.hands?.left, ctx.hands?.right].find((w) => w !== null && w?.id === a.item) ?? null;
    if (held === null) fail(`предмет атаки не в руках: ${a.item}`);
    const pistol = held.weaponClass === "pistol";
    if (!pistol && ctx.rangedWhileEngaged !== true) return { result: "ENGAGED_RANGED" };
  }
  // 2. две дистанционные по разным целям — расстояние [Ц11][Ц18]
  if (bothRanged && first.target !== second.target) {
    if (ctx.distanceBetweenTargets === undefined) {
      fail("нет distanceBetweenTargets у двух дистанционных атак по разным целям");
    }
    const d = ctx.distanceBetweenTargets;
    if (!Number.isInteger(d) || d < 0) fail(`distanceBetweenTargets: ${d} — целое ≥ 0`);
    if (wielder.talents?.independentTargeting !== true && d > 10) return { result: "TWO_WEAPON_TARGET" };
  }
  // 3. вовлечённость цели: ближний бой — всегда; дистанционная смешанной пары — [Ц10]
  for (const a of [first, second]) {
    const needsEngaged = a.mode === "melee" || mixed;
    if (needsEngaged && a.engagedWithTarget !== true) return { result: "TWO_WEAPON_TARGET" };
  }
  return { result: "ok" };
}

/* ───────────── п. 4.1: огонь на подавление ───────────── */

/**
 * Требования огня на подавления двумя оружиями (п. 4.1, D-079 «а»): грант п. 1 с
 * `modes = ['ranged']` и каждое из двух оружий может стрелять короткой или длинной очередью
 * (`rof.semi` или `rof.full`) [Ц26]. Иначе огонь на подавление ведётся одним оружием по обычным
 * правилам. Огонь — одно полное действие, одна область [Ц9]; режим очереди у каждого оружия свой;
 * у каждого оружия свой тест ДБ (−20 подавления [Ц27] + `twoWeaponModifiers(pair: true)`) и своя
 * осечка; тесты подавления — `OW-COMBAT-SUPPRESSION` п. 1.1, сложность — по оружию, выстрелившему
 * без осечки (D-076 «в»).
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/08 Бой/Действия/Огонь на подавление (Suppressing Fire).md — с. 240: очереди, сложный тест
 * @param {{dominantHand?: 'left'|'right', talents?: object}} wielder
 * @param {{left: object|null, right: object|null}} hands
 * @returns {{pair: boolean}}
 * @throws {RangeError} предмет в руке не по контракту
 */
export function pairSuppressingFire(wielder, hands) {
  const { grant } = twoWeaponGrant(wielder, hands);
  if (!grant || !(grant.modes.length === 1 && grant.modes[0] === "ranged")) return { pair: false };
  const canBurst = (w) => (w?.rof?.semi ?? 0) > 0 || (w?.rof?.full ?? 0) > 0;
  return { pair: canBurst(hands.left) && canBurst(hands.right) };
}

/* ───────────── п. 4.2: тест подавления пары ───────────── */

/**
 * Тест подавления пары при срабатывании контроля сектора (п. 4.2, D-079 «д», ревью 1): один тест на
 * срабатывание (`OW-COMBAT-SUPPRESSION` п. 3.6), **если хотя бы один** дистанционный выстрел пары
 * состоялся без осечки (`OW-COMBAT-JAMS`); осечка у всех её выстрелов (или единственного выстрела
 * смешанной пары) — теста нет; атака ближнего боя теста подавления не даёт. Сложность теста —
 * `pinningTest` (source `overwatch` → +0; подавление — по `suppressionBurstMode`, D-076 «в»).
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/08 Бой/Действия/Контроль сектора (Overwatch).md — с. 239: условия срабатывания
 * @param {Array<{kind: 'single'|'semiAuto'|'fullAuto'|'melee', jammed?: boolean}>} shots выстрелы пары
 * @returns {{tests: boolean}}
 * @throws {RangeError} `shots` не массив выстрелов по контракту
 */
export function pairSuppression(shots) {
  if (!Array.isArray(shots) || shots.length === 0) fail("shots — непустой массив выстрелов пары"); // Q-263 (C-068): requireArray-эквивалент
  shots.forEach((s, i) => {
    if (!s || typeof s !== "object" || Array.isArray(s)) fail(`shots[${i}] — объект выстрела`);
    if (!["single", "semiAuto", "fullAuto", "melee"].includes(s.kind)) {
      fail(`shots[${i}].kind: ${s.kind} вне single|semiAuto|fullAuto|melee`);
    }
    if (s.kind !== "melee" && typeof s.jammed !== "boolean") fail(`shots[${i}].jammed — boolean`);
  });
  return { tests: shots.some((s) => s.kind !== "melee" && s.jammed === false) };
}

/* ───────────── п. 5: «Стрельба от бедра» с парой ───────────── */

/**
 * Число выстрелов «Стрельбы от бедра» (п. 5) [Ц19]: 2 — если есть `hipShooting` и грант п. 1 с
 * `modes = ['ranged']` (по дистанционному оружию в каждой руке); иначе 1 (при `hipShooting`); без
 * `hipShooting` — `RangeError`. Каждый выстрел — одиночный (очереди нельзя); при двух выстрелах
 * оба — атаки пары (штрафы п. 2 с `pair: true` [Ц12], цели — п. 3). Действие и его модификаторы —
 * будущая карточка «Стрельбы от бедра».
 * @rule OW-COMBAT-TWO-WEAPON
 * @see Only War — Книга правил/05 Таланты и особенности/Таланты/Стрельба от бедра (Hip Shooting).md — с. 147: два одиночных выстрела с «Парным оружием»
 * @param {{dominantHand?: 'left'|'right', talents?: object}} wielder
 * @param {{left: object|null, right: object|null}} hands
 * @returns {1|2}
 * @throws {RangeError} нет `hipShooting`
 */
export function hipShootingShots(wielder, hands) {
  assertWielder(wielder);
  if (wielder?.talents?.hipShooting !== true) fail("hipShootingShots без «Стрельбы от бедра» — ошибка данных");
  assertHands(hands);
  const { grant } = twoWeaponGrant(wielder, hands);
  return grant !== null && grant.modes.length === 1 && grant.modes[0] === "ranged" ? 2 : 1;
}
