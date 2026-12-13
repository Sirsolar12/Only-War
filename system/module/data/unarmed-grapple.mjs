/**
 * OW-COMBAT-UNARMED-GRAPPLE — бой без оружия и захват (карточка
 * `rules-spec/08-combat/OW-COMBAT-UNARMED-GRAPPLE.md`, снимок 1ce5b7a): профиль удара (п. 1),
 * безоружная атака (п. 2), последствия попадания (п. 3), попытка захвата (п. 4.0), состояние
 * захвата и ход участников (п. 4.1), действия контролирующего (п. 4.2), действия жертвы (п. 4.3),
 * товарищ — жертва захвата (п. 4.4). Тест попадания, избегание, урон и броня — ACTIONS / EVASION /
 * DAMAGE / ARMOUR; состязательные тесты — `dice/opposed.mjs`; приёмы — `manoeuvres.mjs`.
 * Здесь — только правила этой карточки. Все функции чистые, вход не мутируется;
 * ошибки данных — `RangeError` (раздел «Ошибки данных» карточки).
 */
import { resolveOpposed } from "../dice/opposed.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";
import { testTarget } from "../dice/modifiers.mjs";
import { characteristicBonus } from "./characteristics.mjs";
import { optionalObject, optionalArray, optionalBool, requireRecord } from "./validate.mjs";
import { skillTestTarget } from "./skills.mjs";
import { rawDamage } from "./damage.mjs";
import { resolveArmourHit } from "./armour.mjs";
import { furyTriggered } from "./righteous-fury.mjs";
import { attackTestModifiers, catalogSubtypes } from "./actions.mjs";
import { opposedResult } from "./manoeuvres.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const intGE = (v, name, min = 0) => {
  if (!Number.isInteger(v) || v < min) fail(`${name}: ${v} — целое ≥ ${min}`);
  return v;
};
const intAny = (v, name) => {
  if (!Number.isInteger(v)) fail(`${name}: ${v} — целое`);
  return v;
};
const bool = (v, name) => {
  if (typeof v !== "boolean") fail(`${name}: ${v} — требуется boolean`);
  return v;
};
const sizeOf = (v, name) => {
  if (!Number.isInteger(v) || v < 1 || v > 10) fail(`${name} вне 1…10: ${v}`);
  return v;
};
const strId = (v, name) => {
  if (typeof v !== "string" || v.length === 0) fail(`${name} — непустая строка`);
  return v;
};

/** Грань к10 из rng в [0, 1). */
function rollFace(rng, name = "rng") {
  if (typeof rng !== "function") throw new RangeError(`${name}: требуется функция`);
  const v = rng();
  if (typeof v !== "number" || v < 0 || v >= 1) throw new RangeError(`${name} вне [0, 1): ${v}`);
  return 1 + Math.floor(v * 10);
}

/** Кость урона профиля из грани к10: «Примитивное (Х)» ограничивает грань; к5 — половина с округлением вверх (D-014). */
function dieFromFace(profile, faceValue) {
  intGE(faceValue, "face", 1);
  const capped = profile.primitive !== undefined ? Math.min(faceValue, intGE(profile.primitive, "primitive", 1)) : faceValue;
  const sides = intGE(profile.sides ?? 10, "profile.sides", 1);
  return Math.ceil((capped * sides) / 10);
}

function assertGrapple(g) {
  if (!g || typeof g !== "object" || Array.isArray(g)) fail("grapple: требуется состояние захвата"); // D-150/C-082: декорированный массив не принимаем
  strId(g.controllerId, "grapple.controllerId");
  strId(g.victimId, "grapple.victimId");
  if (g.victimProneByThrow !== undefined && typeof g.victimProneByThrow !== "boolean") {
    fail("grapple.victimProneByThrow — boolean");
  }
}

/* ───────────── п. 1: профиль удара ───────────── */

/**
 * Профиль удара (п. 1) — единственный источник урона безоружной атаки, урона «Сбивания с ног»
 * (`OW-COMBAT-MANOEUVRES` п. 3) и урона в захвате (п. 4.2). Без природного оружия — `1к5−3+БС`,
 * ударный, `unarmedRules: true` [Ц1]; «Порхай как бабочка…» — бонус Ловкости вместо бонуса Силы [Ц33].
 * Природное оружие («Природное оружие» или «Кулачный боец» [Ц26]) — `1к10+БС` [Ц25], тип — ударный
 * для «Кулачного бойца» и по профилю существа для прочих; «Примитивное (7)», если профиль не указывает
 * иное [Ц25][Ц29]; «Смертоносное природное оружие» (в т. ч. «Мастер кулачного боя» [Ц27]) — без
 * «Примитивного» [Ц28]. `unarmedRules: false` (D-071 «а») — это атака оружием: владелец «считается
 * вооружённым», штраф −20 п. 2, безоружная усталость и «десятки как пятёрки» (п. 3) не применяются.
 * к5 — грань к10 / 2 с округлением вверх (D-014).
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244–245: 1к5−3+БС, усталость, гнев
 * @see Only War — Книга правил/05 Таланты и особенности/Особенности/Природное оружие (Natural Weapon).md — 1к10+БС, «Примитивное (7)»
 * @param {{sb?: number, ab?: number, naturalWeapon?: boolean, unarmedWarrior?: boolean,
 *   deadlyNaturalWeapon?: boolean, unarmedMaster?: boolean, rabbitPunch?: boolean,
 *   naturalProfile?: {sides?: number, flat?: number, type?: string, primitive?: number|null, pen?: number},
 *   luminen?: boolean, wpb?: number}} char `luminen: true` — профиль-замена «Светоносного удара»
 *   (п. 1, D-132 «е», B-043): `1к10 + БСВ` (`wpb` — бонус Силы Воли), энергетический, «Шоковое»,
 *   ББ 0, `unarmedRules: false` — не безоружный профиль; старшие ветви не читаются
 * @returns {{kind: 'unarmed'|'natural'|'luminen', dice: {count: number, sides: number}, sides: number, flat: number,
 *   type: string, primitive: number|undefined, pen: number, unarmedRules: boolean, armed: true,
 *   bonus: number, bonusSource: 'sb'|'ab'|'wpb', features?: {shocking: boolean}}}
 * @throws {RangeError} `sb`/`ab`/`wpb`/поля `naturalProfile` не по контракту
 */
export function unarmedProfile(char) {
  char = optionalObject(char, "char"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const sb = intGE(char.sb ?? 0, "sb");
  const ab = intGE(char.ab ?? 0, "ab");
  optionalBool(char.luminen, "luminen");
  optionalBool(char.naturalWeapon, "naturalWeapon");
  optionalBool(char.unarmedWarrior, "unarmedWarrior");
  optionalBool(char.deadlyNaturalWeapon, "deadlyNaturalWeapon");
  optionalBool(char.unarmedMaster, "unarmedMaster");
  optionalBool(char.rabbitPunch, "rabbitPunch");
  // «Светоносный удар» (п. 1, D-132 «е», B-043): профиль-замена по выбору владельца таланта —
  // 1к10 + БСВ, энергетический, «Шоковое», ББ 0, не безоружный профиль (безоружной усталости и
  // «десятков как пятёрок» нет). Наличие светоносных батарей — владелец таланта.
  if (char.luminen === true) {
    return {
      kind: "luminen",
      dice: { count: 1, sides: 10 },
      sides: 10,
      flat: 0,
      type: "energy",
      primitive: undefined,
      pen: 0,
      unarmedRules: false,
      armed: true,
      bonus: intGE(char.wpb ?? 0, "wpb"),
      bonusSource: "wpb",
      features: { shocking: true },
    };
  }
  const natural = char.naturalWeapon === true || char.unarmedWarrior === true;
  const deadly = char.deadlyNaturalWeapon === true || char.unarmedMaster === true;
  if (!natural) {
    const rabbit = char.rabbitPunch === true;
    return {
      kind: "unarmed",
      dice: { count: 1, sides: 5 },
      sides: 5,
      flat: -3,
      type: "impact",
      primitive: undefined,
      pen: 0,
      unarmedRules: true,
      armed: true,
      bonus: rabbit ? ab : sb,
      bonusSource: rabbit ? "ab" : "sb",
    };
  }
  const p = optionalObject(char.naturalProfile, "char.naturalProfile"); // Q-263 (C-068): null/массив — RangeError
  const sides = intGE(p.sides ?? 10, "naturalProfile.sides", 1);
  const flat = intAny(p.flat ?? 0, "naturalProfile.flat");
  const primitive = p.primitive === null ? undefined
    : p.primitive !== undefined ? intGE(p.primitive, "naturalProfile.primitive", 1)
    : deadly ? undefined : 7;
  return {
    kind: "natural",
    dice: { count: 1, sides },
    sides,
    flat,
    type: p.type ?? "impact",
    primitive,
    pen: intGE(p.pen ?? 0, "naturalProfile.pen"),
    unarmedRules: false,
    armed: true,
    bonus: sb,
    bonusSource: "sb",
  };
}

/* ───────────── п. 2: безоружная атака ───────────── */

/**
 * Модификатор безоружной атаки (п. 2): −20, только если атакующий безоружен, а цель вооружена
 * [Ц1][Ц23]; `armed` — держит оружие ближнего боя или пистолет, либо имеет природное оружие /
 * «Кулачного бойца» [Ц25][Ц26] (D-071 «а»). Значение подставляется как `external` в
 * `attackTestModifiers` (ACTIONS, сумма с пределом ±60). Право на атаку — вовлечённость в ближний
 * бой или бессознательная цель рядом (`canMeleeTarget`, `OW-COMBAT-CIRCUMSTANCES`; D-118 «г») —
 * вызывающий передаёт готовым флагом `engaged`, иначе код `NOT_ENGAGED`.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244: средний (+0) или сложный (−20) тест ББ
 * @param {{attacker: {weapon?: boolean, natural?: boolean}, defender: {weapon?: boolean, natural?: boolean},
 *   engaged?: boolean, luminen?: boolean}} ctx `luminen: true` — заявлен «Светоносный удар» (п. 1,
 *   D-132 «е», B-043: атака ББ без оружия «без штрафов за отсутствие оружия») — штрафа −20 нет
 * @returns {{modifier: number} | {code: 'NOT_ENGAGED'}}
 */
export function unarmedAttack(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const armed = (s) => s.weapon === true || s.natural === true;
  if (ctx.engaged !== true) return { code: "NOT_ENGAGED" };
  // Q-263 (C-068): стороны — записи (null/массив — RangeError); luminen — boolean
  const attacker = optionalObject(ctx.attacker, "ctx.attacker");
  const defender = optionalObject(ctx.defender, "ctx.defender");
  optionalBool(attacker.weapon, "ctx.attacker.weapon");
  optionalBool(attacker.natural, "ctx.attacker.natural");
  optionalBool(defender.weapon, "ctx.defender.weapon");
  optionalBool(defender.natural, "ctx.defender.natural");
  return { modifier: !armed(attacker) && armed(defender)
    && optionalBool(ctx.luminen, "ctx.luminen") !== true ? -20 : 0 };
}

/* ───────────── п. 3: последствия попадания ───────────── */

/**
 * Безоружная усталость (п. 3, D-071 «б», D-073 «а»): `unarmedRules` профиля, урон есть
 * (`dealtTotal > 0`) и `dealtTotal ≥ targetTB` — БВ цели с учётом сверхъестественной Выносливости.
 * `dealtTotal` — итоговый урон попадания после брони и БВ (выход ARMOUR, включая излишек коррозии,
 * D-043). Её вызывают `OW-COMBAT-MANOEUVRES` (урон «Сбивания с ног») и п. 4.2.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244: урон ≥ бонуса Выносливости цели — уровень усталости
 * @param {{unarmedRules: boolean}} profile профиль удара п. 1
 * @param {number} dealtTotal целое ≥ 0
 * @param {number} targetTB целое ≥ 0
 * @returns {boolean}
 * @throws {RangeError} `dealtTotal`/`targetTB` — не целые ≥ 0; `profile.unarmedRules` — не boolean
 */
export function unarmedFatigue(profile, dealtTotal, targetTB) {
  profile = requireRecord(profile, "profile"); // Q-263 (C-068): null/массив — RangeError
  if (typeof profile.unarmedRules !== "boolean") {
    fail("profile.unarmedRules — boolean");
  }
  intGE(dealtTotal, "dealtTotal");
  intGE(targetTB, "targetTB");
  return profile.unarmedRules && dealtTotal > 0 && dealtTotal >= targetTB;
}

/**
 * Последствия попадания безоружной атаки (п. 3): уровень безоружной усталости (0 или 1) и признак
 * безоружного правила. Гнев — по `OW-COMBAT-RIGHTEOUS-FURY` в полном объёме: при `unarmedRules`
 * грань «10» к10 урона считается 5 для суммы (у к5 это и так 5, D-014), но гнев вызывает; у
 * природного оружия — обычный гнев с «Примитивным» (п. 1). Урон и броня — DAMAGE → ARMOUR по профилю.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244: выпавшие десятки считаются пятёрками; праведный гнев в полном объёме
 * @param {{profile: {unarmedRules: boolean}, dealtTotal: number, targetTB: number}} hit
 * @returns {{fatigue: 0|1, unarmedRules: boolean}}
 * @throws {RangeError} как у `unarmedFatigue`
 */
export function unarmedHitEffects(hit) {
  hit = optionalObject(hit, "hit"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const fatigue = unarmedFatigue(hit.profile, hit.dealtTotal, hit.targetTB) ? 1 : 0;
  return { fatigue, unarmedRules: hit.profile.unarmedRules };
}

/* ───────────── п. 4.0: попытка захвата ───────────── */

/**
 * Попытка захвата (п. 4.0) вместо урона: атакующий безоружен (не держит **оружия** — природное
 * оружие и «Кулачный боец» при пустых руках не мешают, D-071 «а», ревью 2); действие —
 * `standardAttack` или `charge` с флагом `grapple: true` (натиск — только с абсолютно пустыми
 * руками [Ц22]); несовместимо с `calledShot`/`takedown`/оглушением; участники не должны уже быть
 * в захвате [Ц8]. Тест — тест Ближнего боя «как обычно» [Ц2]: модификатор действия (ACTIONS) +
 * штраф п. 2 (−20, только у безоружного — без природного оружия / «Кулачного бойца» — против
 * вооружённой цели, D-073 «а») + −20 против «Коренастой» цели (D-071 «в», [Ц30]) + `external`.
 * Успех (попадание, не снятое избеганием) → состояние захвата, урона нет [Ц2]. Дубль при товарище
 * попытку не перенаправляет (D-076 «а») — `resolveDouble` не вызывается. Право (вовлечённость /)
 * бессознательная цель рядом — `canMeleeTarget`, вызывающий передаёт флагом `engaged`.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244: попытка захвата стандартной атакой или натиском
 * @see Only War — Книга правил/08 Бой/Действия/Захват (Grapple).md — с. 238: тест ББ как обычно, реакции по общим правилам
 * @param {{attack: {id: 'standardAttack'|'charge', grapple: boolean, calledShot?: boolean, takedown?: boolean, stun?: boolean},
 *   ws: number, roll: number, attackerId: string, defenderId: string,
 *   attacker: {holdsWeapon?: boolean, holdsItem?: boolean, naturalWeapon?: boolean, unarmedWarrior?: boolean},
 *   defender: {holdsWeapon?: boolean, naturalWeapon?: boolean, sturdy?: boolean},
 *   engaged?: boolean, evaded?: boolean, external?: number, alreadyGrappled?: boolean}} ctx
 * @returns {{result: 'hit', target: number, grapple: {controllerId: string, victimId: string, victimProneByThrow: false}}
 *   | {result: 'miss'|'evaded'|'ALREADY_GRAPPLED'|'NOT_ENGAGED', target?: number}}
 * @throws {RangeError} нарушение ограничений п. 4.0 или ошибки данных
 */
export function grappleAttempt(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const atk = optionalObject(ctx.attack, "ctx.attack"); // Q-263 (C-068): null/массив — RangeError
  bool(atk.grapple, "attack.grapple");
  const id = atk.id;
  if (id !== "standardAttack" && id !== "charge") fail(`grapple — только standardAttack или charge: ${id}`);
  if (atk.calledShot === true || atk.takedown === true || atk.stun === true) {
    fail("grapple несовместим с calledShot/takedown/оглушением");
  }
  const a = optionalObject(ctx.attacker, "ctx.attacker"); // Q-263 (C-068)
  bool(a.holdsWeapon, "attacker.holdsWeapon");
  bool(a.holdsItem, "attacker.holdsItem");
  optionalBool(a.naturalWeapon, "attacker.naturalWeapon");
  optionalBool(a.unarmedWarrior, "attacker.unarmedWarrior");
  if (a.holdsWeapon) fail("попытка захвата у атакующего, который держит оружие (ревью 2)");
  if (id === "charge" && a.holdsItem) fail("натиск с предметом в руках — захвата нет [Ц22]");
  const d = optionalObject(ctx.defender, "ctx.defender"); // Q-263 (C-068)
  optionalBool(d.holdsWeapon, "defender.holdsWeapon");
  optionalBool(d.naturalWeapon, "defender.naturalWeapon");
  optionalBool(d.sturdy, "defender.sturdy");
  const ws = intGE(ctx.ws, "ws");
  const roll = intGE(ctx.roll, "roll", 1);
  if (ctx.alreadyGrappled === true) return { result: "ALREADY_GRAPPLED" };
  if (ctx.engaged !== true) return { result: "NOT_ENGAGED" };
  const armed = (s) => s.holdsWeapon === true || s.naturalWeapon === true;
  const mods = [...attackTestModifiers({ id, mode: "melee" })];
  if (!a.naturalWeapon && !a.unarmedWarrior && armed(d)) mods.push({ source: "unarmedVsArmed", value: -20 });
  if (d.sturdy === true) mods.push({ source: "sturdyDefender", value: -20 });
  const external = ctx.external ?? 0;
  intAny(external, "external");
  mods.push({ source: "external", value: external });
  const { target } = testTarget(ws, mods.map((m) => m.value));
  const t = resolveRolledTest(roll, target);
  if (ctx.evaded === true) return { result: "evaded", target };
  if (!t.success) return { result: "miss", target };
  return {
    result: "hit",
    target,
    grapple: {
      controllerId: strId(ctx.attackerId, "attackerId"),
      victimId: strId(ctx.defenderId, "defenderId"),
      victimProneByThrow: false,
    },
  };
}

/* ───────────── п. 4.1: состояние захвата ───────────── */

/**
 * Состояние захвата (п. 4.1): источник запретов для `canReact` — `reactionBans: [{source: 'grapple',
 * until: 'state'}]` (запрет переживает смену раунда, снимается при окончании захвата, ревью 1);
 * вовлечённость участников друг с другом — пока оба в сознании (D-118 «г», D-122 — захват
 * бессознательной жертвы не прекращается); окончание захвата — `ended`: `released` (прерван
 * свободным действием контролирующего, [Ц6]), `noAction` (контролирующий не совершил «Захват»,
 * [Ц9]), `escaped` (освобождение/ускользание), `controllerDown` (контролирующий без сознания или
 * погиб), `victimDead` (товарищ мёртв, п. 4.4), `otherEffect`. Для товарища-жертвы — выход
 * `comradeGrappled: {comradeId, by}` для владельца приказа и `actionCaps: [{source: 'grapple',
 * cap: 'none'}]` для ACTIONS (п. 4.4, D-078).
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244: последствия захвата для участников
 * @param {{controllerId: string, victimId: string, victimProneByThrow?: boolean}} grapple
 * @param {{released?: boolean, noAction?: boolean, escaped?: boolean, controllerDown?: boolean,
 *   victimDead?: boolean, otherEffect?: boolean, victimUnconscious?: boolean,
 *   controllerUnconscious?: boolean, victimComrade?: boolean}} [flags]
 * @returns {{grapple: object, ended: string|null, reactionBans: object[], engaged: boolean,
 *   comradeGrappled?: {comradeId: string, by: string}, actionCaps?: object[]}}
 * @throws {RangeError} `grapple` не по контракту
 */
export function grappleState(grapple, flags = {}) {
  flags = optionalObject(flags, "flags"); // Q-263 (C-068): null/массив — RangeError
  assertGrapple(grapple);
  for (const k of ["released", "noAction", "escaped", "controllerDown", "victimDead", "otherEffect",
    "victimUnconscious", "controllerUnconscious", "victimComrade"]) {
    optionalBool(flags[k], `flags.${k}`); // Q-269 R4/C-077: boolean при заданном — не truthy
  }
  const ended = flags.released === true ? "released"
    : flags.noAction === true ? "noAction"
    : flags.escaped === true ? "escaped"
    : flags.controllerDown === true ? "controllerDown"
    : flags.victimDead === true ? "victimDead"
    : flags.otherEffect === true ? "otherEffect"
    : null;
  const state = {
    grapple: { ...grapple },
    ended,
    reactionBans: ended === null ? [{ source: "grapple", until: "state" }] : [],
    engaged: ended === null && flags.victimUnconscious !== true && flags.controllerUnconscious !== true,
  };
  if (flags.victimComrade === true && ended === null) {
    state.comradeGrappled = { comradeId: grapple.victimId, by: grapple.controllerId };
    state.actionCaps = [{ source: "grapple", cap: "none" }];
  }
  return state;
}

/**
 * Бонус +20 тестам Ближнего боя против цели, находящейся в захвате [Ц7]: любой атакующий со стороны,
 * кроме участника, атакующего свою противоположность в этом же захвате — контролирующему бонуса нет
 * (D-118 «д», ревью Q-119). Только ближний бой: дистанционные атаки — 0.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/08 Бой без оружия.md — с. 244: +20 к тестам ББ по любой цели в захвате
 * @param {{controllerId: string, victimId: string}} grapple
 * @param {string} attackerId
 * @param {{mode?: 'melee'|'ranged'}} [opts]
 * @returns {number} 20 или 0
 * @throws {RangeError} `grapple`/`attackerId`/`mode` не по контракту
 */
export function attackModifierAgainstGrappled(grapple, attackerId, o = {}) {
  const { mode = "melee" } = optionalObject(o, "opts"); // Q-263 (C-068): null/массив — RangeError
  assertGrapple(grapple);
  strId(attackerId, "attackerId");
  if (mode !== "melee" && mode !== "ranged") fail(`mode: ${mode} вне melee|ranged`);
  if (mode !== "melee") return 0;
  const counterpart = attackerId === grapple.controllerId ? grapple.victimId
    : attackerId === grapple.victimId ? grapple.controllerId : null;
  return counterpart === null ? 20 : 0;
}

/**
 * Ход участника захвата (п. 4.1): из не-свободных действий — только «Захват» (`grapple`, у обоих —
 * полное действие, D-071 «а»; `type: 'half'` — ошибка данных) и свободные этой карточки.
 * Контролирующий: обязан совершить «Захват» первым не-свободным действием [Ц9] — иначе захват
 * прекращается до него (`ended: 'noAction'`, ход далее проверяется обычным порядком ACTIONS);
 * прервать захват — свободным действием `release` в своём ходу [Ц2][Ц6] → `ended: 'released'`.
 * Жертва: действие не «Захват» (кроме дополнительного по гранту `grappleEscape`, п. 4.3) —
 * `GRAPPLE_ONLY` [Ц5]. Бюджет и лимиты ACTIONS ход проверяет отдельно (`validateTurn`).
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/Действия/Захват (Grapple).md — с. 238: контролирующий обязан совершать «Захват» полным действием
 * @param {{actions: object[], ownTurn: boolean}} turn
 * @param {'controller'|'victim'} role
 * @returns {{ok: boolean, ended: 'released'|'noAction'|null, errors?: Array<{code: string, index?: number}>}}
 * @throws {RangeError} `role` вне controller|victim; `grapple` с `type: 'half'`; данные хода не по контракту
 */
export function validateGrappleTurn(turn, role) {
  turn = optionalObject(turn, "turn"); // Q-263 (C-068): null/массив — RangeError
  if (role !== "controller" && role !== "victim") fail(`role: ${role} вне controller|victim`);
  const actions = turn.actions;
  if (!Array.isArray(actions)) fail("actions — массив");
  bool(turn.ownTurn, "turn.ownTurn");
  for (const a of actions) {
    if (a !== null && typeof a === "object" && Array.isArray(a)) fail("action: объект действия, не массив");
    if (a?.id === "grapple" && a.type !== undefined && a.type !== "full") {
      fail("«Захват» у участника — полное действие (D-071 «а»)");
    }
  }
  const release = actions.find((a) => a?.id === "release");
  if (release && !turn.ownTurn) return { ok: false, errors: [{ code: "REQUIREMENT" }] };
  if (role === "controller") {
    if (release) return { ok: true, ended: "released" };
    const first = actions.find((a) => a?.type !== "free");
    if (first && first.id !== "grapple") return { ok: true, ended: "noAction" };
    return { ok: true, ended: null };
  }
  const bad = actions.findIndex((a) => a != null && a.id !== "grapple" && a.grant !== "grappleEscape");
  if (bad >= 0) return { ok: false, errors: [{ code: "GRAPPLE_ONLY", index: bad }] };
  return { ok: true, ended: null };
}

/* ───────────── п. 0: стороны состязательных тестов ───────────── */

/**
 * Сторона состязательного теста в захвате (п. 0): цель — характеристика (или умение «Атлетика» при
 * «Борце», [Ц31]) + модификаторы; ступени перед сравнением — к успешному тесту прибавляются
 * сверхъестественная характеристика `ceil(X/2)` (D-019), размер `max(0, sizeSelf − sizeOther)` [Ц19]
 * и помощь +1 при хотя бы одном помощнике (D-021) [Ц34]; провал бонусных ступеней не получает.
 * `bonus` для сравнения — бонус характеристики теста (Сила — и для «Атлетики»).
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @internal
 * @param {{char: number, roll: number, unnaturalX?: number, size?: number, assistants?: number,
 *   gmAllowsAssist?: boolean, athleteRank?: number, sturdy?: boolean, wrestler?: boolean,
 *   external?: number}} s сторона: `external` — внешние модификаторы этой стороны (усталость,
 *   таланты, условия; целое, по умолчанию 0 — T-002), входит в сумму модификаторов до предела ±60 (D-016)
 * @param {object[]} extraMods модификаторы цели (`{source, value}`)
 * @param {number} otherSize размер противоположной стороны
 * @param {string} name имя стороны для ошибок
 * @returns {{success: boolean, dos: number, bonus: number, roll: number, target: number}}
 * @throws {RangeError} сторона не по контракту; помощников больше двух без разрешения Мастера
 */
function sideOf(s, extraMods, otherSize, name) {
  if (!s || typeof s !== "object" || Array.isArray(s)) fail(`${name}: требуется объект стороны`);
  intGE(s.char, `${name}.char`);
  if (!Number.isInteger(s.roll) || s.roll < 1 || s.roll > 100) fail(`${name}.roll: ${s.roll} — целое 1–100`);
  if (s.unnaturalX !== undefined) intGE(s.unnaturalX, `${name}.unnaturalX`);
  sizeOf(s.size, `${name}.size`);
  const assistants = intGE(s.assistants ?? 0, `${name}.assistants`);
  if (assistants > 2 && s.gmAllowsAssist !== true) {
    fail(`${name}: помощников больше двух без разрешения Мастера (OW-CORE-ASSIST)`);
  }
  if (s.athleteRank !== undefined && (!Number.isInteger(s.athleteRank) || s.athleteRank < 0 || s.athleteRank > 4)) {
    fail(`${name}.athleteRank: ${s.athleteRank} — целое 0…4`);
  }
  const mods = [...extraMods];
  const external = s.external ?? 0; // T-002: внешние модификаторы стороны (усталость, таланты, условия)
  intAny(external, `${name}.external`);
  mods.push({ source: "external", value: external });
  for (let i = 0; i < assistants; i += 1) mods.push({ source: "assist", value: 10 });
  const values = mods.map((m) => m.value);
  const target = s.athleteRank !== undefined
    ? skillTestTarget(s.char, s.athleteRank, values).target
    : testTarget(s.char, values).target;
  const t = resolveRolledTest(s.roll, target);
  let dos = t.dos;
  if (t.success) {
    if (s.unnaturalX) dos += Math.ceil(s.unnaturalX / 2);
    if (otherSize !== undefined) dos += Math.max(0, s.size - otherSize);
    if (assistants > 0) dos += 1;
  }
  return { success: t.success, dos, bonus: characteristicBonus(s.char), roll: s.roll, target };
}

const victimProneMods = (prone) => (prone
  ? [{ source: "throwProne", value: 10 }, { source: "proneTarget", value: 10 }]
  : []);
const sturdyMods = (s) => (s?.sturdy === true ? [{ source: "sturdyVictim", value: 20 }] : []);

/* ───────────── п. 4.2: действия контролирующего ───────────── */

/**
 * Урон «Нанесения урона» (п. 4.2, [Ц10]): победа → одно попадание в торс профилем удара п. 1
 * (без броска зоны), «Борец» — `+ winnerDos` к урону [Ц31]; урон и броня — DAMAGE → ARMOUR без
 * укрытия (`ignoreCover`); праведный гнев — п. 3; усталость `1 + (unarmedFatigue ? 1 : 0)`
 * (D-071 «а»: у природного оружия — только 1). Поражение — урона нет, жертва не освобождается.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @internal
 * @param {object} ctx вход `controllerAction` с `kind: 'damage'`
 * @param {number} winnerDos ступени победителя
 * @param {object} grapple состояние захвата
 * @returns {{zone: 'body', face: number, raw: number, dealt: number, dealtTotal: number, fury: boolean, fatigue: number, pieces: object[],
 *   ownerToughnessTest?: {char: string, mod: number}}}
 *   `ownerToughnessTest` — только у профиля «Светоносного удара» (D-132 «е»: после каждого применения —
 *   Средний (+0) тест Выносливости владельца, провал → +1 усталость владельцу, OW-COMBAT-FATIGUE)
 * @throws {RangeError} профиль/tb/грань не по контракту
 */
function damageHit(ctx, winnerDos, grapple) {
  const profile = ctx.profile;
  if (!profile || typeof profile !== "object" || typeof profile.unarmedRules !== "boolean") {
    fail("damage: profile — полный профиль удара п. 1");
  }
  const tb = intGE(ctx.tb, "tb");
  const face = ctx.face ?? rollFace(ctx.rng);
  const die = dieFromFace(profile, face);
  // «Светоносный удар» в захвате (п. 4.2, D-132 «е», D-133 «д»): вместо урона профиля п. 1 —
  // попадание профилем `luminen` ПЛЮС прибавка «Борца» +winnerDos («дополнительный урон» за
  // успешный тест не ограничен обычным профилем); безусловная усталость жертвы сохраняется,
  // второй уровень (п. 3) — нет (unarmedRules: false); тест Выносливости владельца — отдельно
  const wrestler = ctx.self?.wrestler === true ? winnerDos : 0;
  const raw = rawDamage({ dice: [die], flat: (profile.flat ?? 0) + wrestler, addSb: true, sb: profile.bonus });
  const arm = resolveArmourHit({
    zone: "body",
    raw: raw.raw,
    tb,
    hit: { penCover: 0, penArmour: 0, penArmourNoViscous: 0, ignoreCover: true },
    pieces: optionalArray(ctx.pieces, "ctx.pieces"), // Q-263 (C-068): null/запись — RangeError
  });
  const fury = furyTriggered({ success: true, faces: [{ face, origin: "rolled", furyEligible: true }] });
  const fatigue = 1 + (unarmedFatigue(profile, arm.dealtTotal, tb) ? 1 : 0);
  return {
    zone: "body",
    face,
    raw: raw.raw,
    dealt: arm.dealt,
    dealtTotal: arm.dealtTotal,
    fury,
    fatigue,
    pieces: arm.pieces,
    ...(profile.kind === "luminen" ? { ownerToughnessTest: { char: "t", mod: 0 } } : {}),
  };
}

/**
 * Действия контролирующего (п. 4.2, [Ц9]) — содержимое единственного полного действия «Захват»
 * этого хода. `damage` [Ц10] — состязательный тест Силы, победа → попадание в торс (см. `damageHit`);
 * `throw` [Ц11] — победа → жертва сбита с ног (`victimProneByThrow: true`), дальше все
 * состязательные тесты контролирующего +10 за бросок и +10 за атаку сбитого с ног [Ц11][Ц24];
 * `push` [Ц12] — победа → сдвиг `min(1 + winnerDos, halfMove)` м; `ready` [Ц13] — свой предмет ok,
 * предмет жертвы — только с разрешения Мастера, иначе `REQUIREMENT`; `lift` [Ц14] — только если
 * оба лежат (`bothProne`), победа → оба встают, бонусы броска пропадают; `use` [Ц15] — как вне
 * захвата (D-118 «д»): `attackModifier: 0`, атаку проводит вызывающий по общим правилам.
 * Сопротивление жертвы — «Коренастое» +20 к цели (D-071 «в», [Ц30]). Против товарища-жертвы
 * `resolveOpposed` не вызывается — ветвь `resolveVsComrade` (п. 4.4, D-078).
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/Действия/Захват (Grapple).md — с. 238–239: действия персонажа, контролирующего захват
 * @param {{kind: 'damage'|'throw'|'push'|'ready'|'lift'|'use',
 *   grapple: {controllerId: string, victimId: string, victimProneByThrow?: boolean},
 *   self?: {char: number, roll: number, unnaturalX?: number, size?: number, assistants?: number,
 *     gmAllowsAssist?: boolean, athleteRank?: number, sturdy?: boolean, wrestler?: boolean,
 *     external?: number},
 *   other?: {char: number, roll: number, unnaturalX?: number, size?: number, assistants?: number,
 *     gmAllowsAssist?: boolean, athleteRank?: number, sturdy?: boolean, external?: number},
 *   profile?: object, tb?: number, pieces?: object[], face?: number, rng?: Function,
 *   halfMove?: number, item?: string, victimItem?: string, gmAllowsVictimItem?: boolean,
 *   bothProne?: boolean, vsComrade?: boolean}} ctx
 * @returns {{result: string, winnerDos?: number, selfTarget?: number, otherTarget?: number,
 *   hit?: object, grapple: object, pushMeters?: number, bothStand?: boolean,
 *   comradeHit?: boolean, attackModifier?: number, item?: string}}
 * @throws {RangeError} `kind` вне множества; нет состояния захвата; стороны/урон не по контракту
 */
export function controllerAction(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const kind = ctx.kind;
  if (kind !== "damage" && kind !== "throw" && kind !== "push" && kind !== "ready" && kind !== "lift" && kind !== "use") {
    fail(`действие контролирующего вне damage|throw|push|ready|lift|use: ${kind}`);
  }
  assertGrapple(ctx.grapple);
  const grapple = { ...ctx.grapple };
  if (kind === "use") return { result: "use", attackModifier: 0 };
  if (kind === "ready") {
    optionalBool(ctx.gmAllowsVictimItem, "ctx.gmAllowsVictimItem");
    if (ctx.victimItem !== undefined) {
      strId(ctx.victimItem, "ready.victimItem");
      if (ctx.gmAllowsVictimItem !== true) return { result: "REQUIREMENT" };
      return { result: "ok", item: ctx.victimItem };
    }
    strId(ctx.item, "ready.item");
    return { result: "ok", item: ctx.item };
  }
  if (kind === "lift" && ctx.bothProne !== true) return { result: "REQUIREMENT" };
  const selfMods = victimProneMods(grapple.victimProneByThrow === true);
  if (ctx.vsComrade !== true && (!ctx.other || typeof ctx.other !== "object")) {
    fail("other: требуется сторона состязательного теста");
  }
  const otherSize = ctx.other?.size;
  const a = sideOf(ctx.self, selfMods, otherSize, "self");
  if (ctx.vsComrade === true) {
    const r = resolveVsComrade(a);
    const base = { selfTarget: a.target, grapple };
    if (r.outcome !== "win") return { ...base, result: r.outcome }; // bothFailed — эффекта нет (D-025)
    // п. 4.4 (ревью Q-157): следствия — «как для обычной жертвы» (п. 4.2); попадание по товарищу даёт только damage
    if (kind === "damage") return { ...base, result: "win", winnerDos: r.dos, comradeHit: true };
    if (kind === "throw") return { ...base, result: "win", winnerDos: r.dos, grapple: { ...grapple, victimProneByThrow: true } };
    if (kind === "push") {
      intGE(ctx.halfMove, "halfMove", 1);
      return { ...base, result: "win", winnerDos: r.dos, pushMeters: Math.min(1 + r.dos, ctx.halfMove) };
    }
    return { ...base, result: "win", winnerDos: r.dos, bothStand: true, grapple: { ...grapple, victimProneByThrow: false } }; // lift
  }
  const b = sideOf(ctx.other, sturdyMods(ctx.other), ctx.self.size, "other");
  const base = { selfTarget: a.target, otherTarget: b.target };
  const { result, winnerDos } = opposedResult(resolveOpposed(a, b));
  if (result !== "attackerWon") return { ...base, result, winnerDos, grapple };
  if (kind === "damage") return { ...base, result, winnerDos, hit: damageHit(ctx, winnerDos, grapple), grapple };
  if (kind === "throw") return { ...base, result, winnerDos, grapple: { ...grapple, victimProneByThrow: true } };
  if (kind === "push") {
    intGE(ctx.halfMove, "halfMove", 1);
    return { ...base, result, winnerDos, pushMeters: Math.min(1 + winnerDos, ctx.halfMove), grapple };
  }
  return { ...base, result, winnerDos, bothStand: true, grapple: { ...grapple, victimProneByThrow: false } };
}

/* ───────────── п. 4.3: действия жертвы ───────────── */

/**
 * Грант дополнительного частичного действия после освобождения (п. 4.1, D-071 «а», D-072):
 * `{kind: 'extraAction', source: 'grappleEscape', id, type: 'half', subtypes, outsideBudget: true}`
 * для выбранного игроком каталожного частичного действия (подтипы — каталожные). По ACTIONS п. 2.0
 * действие не входит в бюджет, но входит в лимит подтипов п. 4: подтип «Атака» — `ATTACK_LIMIT`.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @internal
 * @param {{id: string, mode?: string, subtypes?: string[]}} chosen выбранное каталожное частичное действие
 * @returns {object} грант для `validateTurn`
 * @throws {RangeError} `chosen` не по контракту или действие не из каталога
 */
function escapeGrant(chosen) {
  if (!chosen || typeof chosen.id !== "string") fail("chosen: нужно выбранное каталожное частичное действие");
  return {
    kind: "extraAction",
    source: "grappleEscape",
    id: chosen.id,
    type: "half",
    subtypes: catalogSubtypes(chosen.id, chosen),
    outsideBudget: true,
  };
}

/**
 * Действия жертвы (п. 4.3). `escape` [Ц16] — состязательный тест Силы (или «Атлетики» при
 * «Борце», [Ц31]; «Акробатикой» — нет, D-073 «б» → `RangeError`): победа → захват прекращён,
 * грант дополнительного частичного действия. `slip` [Ц17][Ц32] — средний (+0) тест «Акробатики»
 * (не состязательный; ранг 0 — штраф необученного умения `OW-SKILL-RANKS`): успех → то же.
 * `reverse` [Ц18] — состязательный тест Силы: победа → роли меняются
 * (`victimProneByThrow: false`), новый контролирующий немедленно выполняет одно действие п. 4.2
 * (`ctx.immediate`) в рамках того же полного действия, без гранта. «Коренастое» жертвы — +20 ко
 * всем её тестам в захвате (D-071 «в», [Ц30]); контролирующему — ничего. Товарищ-жертва действий
 * не совершает — `REQUIREMENT` (п. 4.4, D-078).
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/Действия/Захват (Grapple).md — с. 239: освобождение, ускользание, перехват контроля
 * @param {{kind: 'escape'|'slip'|'reverse',
 *   grapple: {controllerId: string, victimId: string, victimProneByThrow?: boolean},
 *   self?: {char?: number, ag?: number, rank?: number, roll: number, unnaturalX?: number, size?: number,
 *     assistants?: number, gmAllowsAssist?: boolean, athleteRank?: number, sturdy?: boolean,
 *     external?: number},
 *   other?: {char: number, roll: number, unnaturalX?: number, size?: number, assistants?: number,
 *     gmAllowsAssist?: boolean, athleteRank?: number, sturdy?: boolean, external?: number},
 *   skill?: string, chosen?: {id: string, mode?: string, subtypes?: string[]},
 *   immediate?: object, isComrade?: boolean}} ctx `external` сторон (T-002) — во всех действиях
 *   жертвы, включая `slip` (self.external); целое, по умолчанию 0, предел ±60 (D-016)
 * @returns {{result: string, winnerDos?: number, target?: number, ended?: 'escaped',
 *   grant?: object, grapple: object, immediate?: object}}
 * @throws {RangeError} `kind`/стороны/«Акробатика» в escape — не по контракту
 */
export function victimAction(ctx) {
  ctx = optionalObject(ctx, "ctx"); // Q-263 (C-068): верхний аргумент — запись; null/массив — RangeError
  const kind = ctx.kind;
  if (kind !== "escape" && kind !== "slip" && kind !== "reverse") {
    fail(`действие жертвы вне escape|slip|reverse: ${kind}`);
  }
  assertGrapple(ctx.grapple);
  if (ctx.isComrade === true) return { result: "REQUIREMENT" };
  const grapple = { ...ctx.grapple };
  if (kind === "slip") {
    const s = optionalObject(ctx.self, "ctx.self"); // Q-263 (C-068)
    const ag = intGE(s.ag, "self.ag");
    const rank = intGE(s.rank ?? 0, "self.rank");
    const ext = s.external ?? 0; // T-002: external и в slip
    intAny(ext, "self.external");
    const target = skillTestTarget(ag, rank, [...sturdyMods(s).map((m) => m.value), ext]).target;
    const t = resolveRolledTest(s.roll ?? 0, target);
    return t.success
      ? { result: "win", target, ended: "escaped", grant: escapeGrant(ctx.chosen), grapple }
      : { result: "fail", target, grapple };
  }
  if (kind === "escape" && ctx.skill === "acrobatics") {
    fail("«Акробатика» — только «Ускользание» (D-073 «б»)");
  }
  const a = sideOf(ctx.self, sturdyMods(ctx.self), ctx.other?.size, "self");
  const b = sideOf(ctx.other, victimProneMods(grapple.victimProneByThrow === true), ctx.self?.size, "other");
  const base = { selfTarget: a.target, otherTarget: b.target };
  const { result, winnerDos } = opposedResult(resolveOpposed(a, b));
  if (result !== "attackerWon") return { ...base, result, winnerDos, grapple };
  if (kind === "escape") {
    return { ...base, result, winnerDos, ended: "escaped", grant: escapeGrant(ctx.chosen), grapple };
  }
  const swapped = { controllerId: grapple.victimId, victimId: grapple.controllerId, victimProneByThrow: false };
  const immediate = ctx.immediate !== undefined ? controllerAction({ ...ctx.immediate, grapple: swapped }) : undefined;
  return { ...base, result, winnerDos, grapple: immediate?.grapple ?? swapped, immediate };
}

/* ───────────── п. 4.4: товарищ — жертва захвата ───────────── */

/**
 * Состязательный тест против товарища-жертвы (п. 4.4, D-078, ревью 4): `resolveOpposed` **не**
 * вызывается — синтетический бросок товарища не создаётся. `a` — обычный результат теста
 * действующего (`{success, dos, bonus, roll}`, ступени перед сравнением уже прибавлены); победа
 * действующего → `{winner: 'a', outcome: 'win', dos: a.dos}` (ступени победителя — его собственные);
 * иначе `{winner: null, outcome: 'bothFailed'}` — решение Мастера, до него эффекта нет. Ничьей
 * (`reroll`) в этой ветви не бывает.
 * @rule OW-COMBAT-UNARMED-GRAPPLE
 * @see Only War — Книга правил/08 Бой/20 Атаки по товарищам.md — с. 258–259, 261–262: товарищ не бросает тестов
 * @param {{success: boolean, dos: number, bonus?: number, roll: number}} a
 * @returns {{winner: 'a', outcome: 'win', dos: number} | {winner: null, outcome: 'bothFailed'}}
 * @throws {RangeError} `a` не по контракту результата теста
 */
export function resolveVsComrade(a) {
  a = requireRecord(a, "a"); // Q-263 (C-068): null/декорированный массив — RangeError
  if (typeof a.success !== "boolean") fail(`a.success: ${a.success} — boolean`);
  const roll = intGE(a.roll ?? 1, "a.roll", 1);
  if (roll > 100) fail(`a.roll: ${roll} — целое 1–100`);
  const dos = intGE(a.dos ?? 0, "a.dos");
  if (a.success && dos < 1) fail(`a: успех требует dos ≥ 1 (получено ${dos})`);
  if (!a.success && dos > 0) fail(`a: провал не имеет ступеней успеха (dos ${dos})`);
  if (a.bonus !== undefined) intAny(a.bonus, "a.bonus");
  if (a.success) return { winner: "a", outcome: "win", dos };
  return { winner: null, outcome: "bothFailed" };
}
