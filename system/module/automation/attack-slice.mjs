/**
 * Чистый модуль-оркестратор атаки первого среза Foundry (OW-UI-ATTACK-SLICE п. 2, D-144):
 * проверка и разрешение атаки, переключение стороны вторичного попадания, избегание, урон,
 * текст критического эффекта, отмена записи.
 *
 * Ограничения п. 2: без `game` / `canvas` / `Roll` / `foundry` / `ui`; импортирует только
 * `data/*` и `dice/*` (правила уже реализованы в них — здесь только порядок вызовов по
 * пп. 2.2–2.8); все броски приходят готовыми числами; ошибки входа — `RangeError`; вход не
 * мутируется. Формы входа — п. 2.1 (`ActorView`, `WeaponView`, `AttackInput`); от моделей
 * данных модуль не зависит.
 */

import { attackTestModifiers, actionHits, canUseAction } from "../data/actions.mjs";
import { rangeBand, attackPermission, circumstanceModifiers } from "../data/circumstances.mjs";
import { ammoCost } from "../data/ammo.mjs";
import { burstHits, burstZones } from "../data/burst-hits.mjs";
import { resolveJam } from "../data/jams.mjs";
import { hitLocation } from "../data/hit-location.mjs";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "../data/evasion.mjs";
import { resolveHit } from "../data/quality-damage.mjs";
import { replacedDieValue, rawDamage } from "../data/damage.mjs";
import { hitPenetration } from "../data/penetration.mjs";
import { resolveArmourHit } from "../data/armour.mjs";
import { resolveFury } from "../data/righteous-fury.mjs";
import { resolveHitDamage, critTable } from "../data/critical.mjs";
import { applyUnnaturalDegrees } from "../data/unnatural.mjs";
import { fatigueModifier } from "../data/fatigue.mjs";
import { testTarget } from "../dice/modifiers.mjs";
import { resolveRolledTest } from "../dice/auto.mjs";
import table8_7 from "../data/tables/table-8-7.mjs";
import table8_8 from "../data/tables/table-8-8.mjs";
import table8_9 from "../data/tables/table-8-9.mjs";
import table8_10 from "../data/tables/table-8-10.mjs";
import table8_11 from "../data/tables/table-8-11.mjs";
import table8_12 from "../data/tables/table-8-12.mjs";
import table8_13 from "../data/tables/table-8-13.mjs";
import table8_14 from "../data/tables/table-8-14.mjs";
import table8_15 from "../data/tables/table-8-15.mjs";
import table8_16 from "../data/tables/table-8-16.mjs";
import table8_17 from "../data/tables/table-8-17.mjs";
import table8_18 from "../data/tables/table-8-18.mjs";
import table8_19 from "../data/tables/table-8-19.mjs";
import table8_20 from "../data/tables/table-8-20.mjs";
import table8_21 from "../data/tables/table-8-21.mjs";
import table8_22 from "../data/tables/table-8-22.mjs";

import { optionalObject, requireObject } from "../data/validate.mjs";

const fail = (msg) => { throw new RangeError(msg); };
const WEAPON_CLASSES = new Set(["melee", "pistol", "basic", "heavy", "thrown", "vehicle"]);
const ARM_LEG = /^(left|right)(Arm|Leg)$/;

const weaponOf = (w, name = "weapon") => {
  if (!w || typeof w !== "object" || Array.isArray(w)) fail(`${name} должен быть объектом`);
  if (typeof w.class !== "string" || !WEAPON_CLASSES.has(w.class)) fail(`${name}.class: ${w.class}`);
  if (w.class !== "melee" && w.class !== "thrown" && w.class !== "vehicle") {
    if (!w.rof || typeof w.rof !== "object") fail(`${name}.rof — объект { single, semi, full }`);
  }
  return w;
};

const modeOf = (weapon) => (weapon.class === "melee" ? "melee" : "ranged");
const ammoModeOf = (action) => (action === "standardAttack" ? "single" : action === "semiAuto" ? "burst" : "full");

/* ───────────── п. 2.2: доступные действия ───────────── */

/**
 * Доступные действия атаки (п. 2.2): melee — только `standardAttack`; `pistol`/`basic`/`heavy` —
 * `standardAttack` при `rof.single`, `semiAuto` при `rof.semi > 0`, `fullAuto` при `rof.full > 0`
 * (порядок фикс); `thrown`/`vehicle` — `[]` (вне среза).
 * @rule OW-UI-ATTACK-SLICE
 * @see Only War — Книга правил/08 Бой/Действия/Дальнобойные атаки.md — режимы стрельбы
 * @param {object} weapon `WeaponView` (`{ id, class, range, rof, damage, pen, clip, jammed }`)
 * @returns {string[]} id действий в порядке `standardAttack`, `semiAuto`, `fullAuto`
 * @throws {RangeError} `weapon` не объект, `class` неизвестен, нет `rof` у стрелкового класса
 */
export function attackActions(weapon) {
  weaponOf(weapon);
  if (weapon.class === "melee") return ["standardAttack"];
  if (weapon.class === "thrown" || weapon.class === "vehicle") return [];
  const out = [];
  if (weapon.rof.single) out.push("standardAttack");
  if (weapon.rof.semi > 0) out.push("semiAuto");
  if (weapon.rof.full > 0) out.push("fullAuto");
  return out;
}

/* ───────────── п. 2.3: проверка атаки ───────────── */

/**
 * Проверка атаки (п. 2.3). Проверки строго по порядку, первая сработавшая даёт код:
 * 1. `input.action` не входит в `attackActions(weapon)` — `MODE`;
 * 2. `semiAuto`/`fullAuto`: `canUseAction` (ACTIONS п. 5) — при `ok: false` его `code`
 *    (`REQUIREMENT` — очередь неустановленного тяжёлого оружия; грантов в срезе нет); проверка
 *    **раньше** осечки (кейс 33);
 * 3. `ranged` и `weapon.jammed` — `JAMMED`;
 * 4. `attackerEngaged = engagedWithTarget || engagedOther`;
 * 5. `ranged`: `range = rangeBand({ distance, range, attackerEngaged, pistol })`;
 * 6. `attackPermission({ kind: mode, attackerEngaged, engagedWithTarget, pistol, band })` —
 *    при `ok: false` его `code`: `NOT_ENGAGED` / `ENGAGED_RANGED` / `OUT_OF_RANGE`;
 * 7. `ranged`: `ammoCost({ weapon: { rof }, mode: single | burst | full })` —
 *    `clip.value < cost` → `NO_AMMO` (D-101 «а»).
 * @rule OW-UI-ATTACK-SLICE
 * @see Only War — Книга правил/08 Бой/Состояния/Огонь.md — осечка (JAMS), боеприпасы (AMMO D-101)
 * @param {{attacker: object, weapon: object, defender: object,
 *   input: {action: string, distance?: number, aim?: number, braced?: boolean,
 *   engagedWithTarget?: boolean, engagedOther?: boolean, otherModifier?: number}}} p
 * @returns {{ok: true, range: object|null}|{ok: false, code: string}}
 * @throws {RangeError} вход не по контракту
 */
export function checkAttack(p = {}) {
  const { attacker, weapon, defender, input } = optionalObject(p, "checkAttack"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  requireObject(attacker, "attacker"); // Q-263 (C-069)
  requireObject(defender, "defender"); // Q-263 (C-069)
  weaponOf(weapon);
  requireObject(input, "input");
  const mode = modeOf(weapon);
  if (!attackActions(weapon).includes(input.action)) return { ok: false, code: "MODE" }; // шаг 1
  if (input.action === "semiAuto" || input.action === "fullAuto") { // шаг 2 — раньше осечки
    const u = canUseAction(input.action, { weapon: { rof: weapon.rof, heavy: weapon.class === "heavy", braced: input.braced } });
    if (!u.ok) return { ok: false, code: u.code };
  }
  if (mode === "ranged" && weapon.jammed) return { ok: false, code: "JAMMED" }; // шаг 3
  const attackerEngaged = input.engagedWithTarget === true || input.engagedOther === true; // шаг 4
  let range = null;
  if (mode === "ranged") {
    range = rangeBand({ distance: input.distance, range: weapon.range, attackerEngaged, pistol: weapon.class === "pistol" }); // шаг 5
  }
  const perm = attackPermission({ kind: mode, attackerEngaged, engagedWithTarget: input.engagedWithTarget === true,
    pistol: weapon.class === "pistol", band: range?.band }); // шаг 6
  if (!perm.ok) return { ok: false, code: perm.code };
  if (mode === "ranged") { // шаг 7 (D-101 «а»)
    const cost = ammoCost({ weapon: { rof: weapon.rof }, mode: ammoModeOf(input.action) }).cost;
    if (weapon.clip.value < cost) return { ok: false, code: "NO_AMMO" };
  }
  return { ok: true, range };
}

/* ───────────── п. 2.4: разрешение атаки ───────────── */

/**
 * Разрешение атаки (п. 2.4): `checkAttack` → модификаторы в фиксированном порядке (действие
 * `attackTestModifiers`, обстоятельства `circumstanceModifiers` с переименованием `{ id }` →
 * `{ source }`, усталость, прочий) → цель `testTarget` (сумма и предел ±60, `capped`) → тест:
 * очередь — `burstHits({ mode, rof, roll, target, dosBonus: ⌈X / 2⌉ })` (ступени D-019 входят в
 * `dos` и попадания; бонус только к успешному тесту); иначе —
 * `applyUnnaturalDegrees(resolveRolledTest(roll, target), X)` и `actionHits('standardAttack', …)`
 * (`melee` — `wsBonus`, `ranged` — `rof: 1`). Осечка только для `ranged`:
 * `resolveJam` (`forcedMiss` → `hits 0`; новое состояние `weaponJammed = weapon.jammed || j.jammed`).
 * Зоны при `hits ≥ 1`: первое — `hitLocation({ roll })` (обращённый бросок), очередь —
 * `burstZones({ hits, first, rng })`, `hitId` — `'h1'`, `'h2'`, … Боезапас списывается при любом
 * исходе (D-101 «г»); у melee `ammoSpent`/`clipAfter` — `null`.
 * @rule OW-UI-ATTACK-SLICE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — тест атаки, очереди, осечка
 * @param {{attacker: object, weapon: object, defender: object, input: object, roll: number,
 *   rng?: () => number}} p `roll` — к100 (1–100); `rng` — `() => [0, 1)` для сторон в `burstZones`
 * @returns {{ok: true, mode, action, aim, modifiers, target, capped, roll, success, dos, dof,
 *   jammed, weaponJammed, hits, hitList, ammoSpent, clipAfter}|{ok: false, code: string}}
 * @throws {RangeError} вход не по контракту
 */
export function resolveAttack(p = {}) {
  const { attacker, weapon, defender, input, roll, rng } = optionalObject(p, "resolveAttack"); // Q-263 (C-069): верхний аргумент — запись; null/массив — RangeError
  const mode = modeOf(weaponOf(weapon));
  const chk = checkAttack({ attacker, weapon, defender, input });
  if (!chk.ok) return chk;
  const range = chk.range;
  const modifiers = [];
  for (const m of attackTestModifiers({ id: input.action, mode, aim: input.aim || null, heavy: weapon.class === "heavy", braced: input.braced })) {
    modifiers.push({ source: m.source, value: m.value });
  }
  for (const m of circumstanceModifiers({ test: mode === "melee" ? "meleeAttack" : "rangedAttack", range, target: { size: defender.size } }).modifiers) {
    modifiers.push({ source: m.id, value: m.value }); // переименование { id, value } → { source, value }
  }
  const fat = fatigueModifier(attacker.fatigue);
  if (fat !== 0) modifiers.push({ source: "fatigue", value: fat });
  if (input.otherModifier !== 0) modifiers.push({ source: "other", value: input.otherModifier });
  const t = testTarget(attacker.ch[mode === "melee" ? "ws" : "bs"], modifiers.map((m) => m.value));
  const X = attacker.unnatural[mode === "melee" ? "ws" : "bs"]; // сверхъестественность теста (D-019)
  let success, dos, dof, hits;
  if (input.action !== "standardAttack") {
    const b = burstHits({ mode: input.action === "semiAuto" ? "semi" : "full",
      rof: input.action === "semiAuto" ? weapon.rof.semi : weapon.rof.full,
      roll, target: t.target, dosBonus: Math.ceil(X / 2) });
    success = b.success; dos = b.dos; dof = null; hits = b.hits;
  } else {
    const r = applyUnnaturalDegrees(resolveRolledTest(roll, t.target), X);
    success = r.success; dos = r.dos; dof = r.dof;
    hits = actionHits("standardAttack", { mode, success: r.success, dos: r.dos, hitMultiplier: 1,
      ...(mode === "melee" ? { wsBonus: attacker.bonus.ws } : { rof: 1 }) });
  }
  let jammed = false, weaponJammed = weapon.jammed;
  if (mode === "ranged") { // осечка (JAMS), шаг 5
    const j = resolveJam({ roll, testSuccess: success, kind: input.action === "standardAttack" ? "single" : "burst", weapon: { id: weapon.id } });
    if (j.forcedMiss) hits = 0;
    jammed = j.jammed ?? false;
    weaponJammed = weapon.jammed || j.jammed;
  }
  let hitList = [];
  if (hits >= 1) { // шаг 6: зоны
    const first = hitLocation({ roll });
    const zones = hits === 1 ? [first] : burstZones({ hits, first, rng });
    hitList = zones.map((zone, i) => ({ hitId: "h" + (i + 1), zone }));
  }
  let ammoSpent = null, clipAfter = null;
  if (mode === "ranged") { // шаг 7: списание при любом исходе (D-101 «г»)
    ammoSpent = ammoCost({ weapon: { rof: weapon.rof }, mode: ammoModeOf(input.action) }).cost;
    clipAfter = weapon.clip.value - ammoSpent;
  }
  return { ok: true, mode, action: input.action, aim: input.aim, modifiers, target: t.target, capped: t.capped,
    roll, success, dos, dof, jammed, weaponJammed, hits, hitList, ammoSpent, clipAfter };
}

/* ───────────── п. 2.4а: переключение стороны вторичного попадания ───────────── */

const OTHER_SIDE = { left: "right", right: "left" };

/**
 * Переключение стороны вторичного попадания Мастером (п. 2.4а, D-016, BURST-HITS «Сторона»):
 * допустимо только для попадания с номером `n ≥ 2` в руку или ногу (первое — по Таблице 8-3 —
 * не переключается; торс/голова — не рука и не нога) — иначе `RangeError`. Новые зоны —
 * `burstZones({ hits, first: hitList[0].zone, sideOverride })`, где каждому попаданию `m ≥ 2`
 * в руку/ногу оставлена его текущая сторона (`left`/`right`), а попаданию `n` — противоположная.
 * Выход — копия `result` с новым `hitList`: `hitId` и прочие поля не меняются, у остальных
 * попаданий зоны прежние. Вход не мутируется.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{hits: number, hitList: Array<{hitId: string, zone: string}>}} result выход `resolveAttack`
 * @param {string} hitId переключаемое попадание
 * @returns {object} копия `result` с новым `hitList`
 * @throws {RangeError} `hitId` не найден, первое попадание, зона не рука/нога, вход не по контракту
 */
export function switchSide(result, hitId) {
  if (!result || typeof result !== "object" || !Array.isArray(result.hitList)) fail("result — выход resolveAttack с hitList");
  const index = result.hitList.findIndex((h) => h.hitId === hitId);
  if (index < 0) fail(`hitId ${hitId} не найден в hitList`);
  const n = index + 1;
  if (n < 2) fail(`переключается только вторичное попадание (n ≥ 2): ${hitId}`);
  const zone = result.hitList[index].zone;
  if (!ARM_LEG.test(zone)) fail(`сторона есть только у руки и ноги: ${zone}`);
  const side = zone.startsWith("left") ? "left" : "right";
  const sideOverride = {};
  result.hitList.forEach((h, i) => { // m ≥ 2, рука или нога
    const m = i + 1;
    if (m < 2 || !ARM_LEG.test(h.zone)) return;
    sideOverride[m] = m === n ? OTHER_SIDE[side] : h.zone.startsWith("left") ? "left" : "right";
  });
  const zones = burstZones({ hits: result.hits, first: result.hitList[0].zone, sideOverride });
  return { ...result, hitList: result.hitList.map((h, i) => ({ ...h, zone: zones[i] })) };
}

/* ───────────── п. 2.5: избегание ───────────── */

/**
 * Вход атаки для `OW-COMBAT-EVASION` п. 0 (п. 2.5): `{ id: 'slice', attackerId, mode, area: false,
 * storm: false, hitList: [{ hitId, target: 'self', zone }], attackerWeapon: { id }, noDodge: [],
 * noParry: [] }`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{mode: string, hitList: Array<{hitId: string, zone: string}>}} result выход `resolveAttack`
 * @param {string} attackerId id атакующего
 * @param {string} weaponId id оружия атаки
 * @returns {object} вход атаки EVASION
 * @throws {RangeError} `result` не по контракту
 */
export function evasionAttack(result, attackerId, weaponId) {
  if (!result || typeof result !== "object" || !Array.isArray(result.hitList)) fail("result — выход resolveAttack с hitList");
  return { id: "slice", attackerId, mode: result.mode, area: false, storm: false,
    hitList: result.hitList.map((h) => ({ hitId: h.hitId, target: "self", zone: h.zone })),
    attackerWeapon: { id: weaponId }, noDodge: [], noParry: [] };
}

/**
 * Вход защищающегося для `OW-COMBAT-EVASION` п. 0 (п. 2.5): `{ characteristics: { ag, ws },
 * agB, skills, engagedWith: engagedWithTarget ? [attackerId] : [], meleeWeapons }`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {object} defender `ActorView` защищающегося
 * @param {string} attackerId id атакующего
 * @param {boolean} engagedWithTarget атакующий в контакте с защищающимся
 * @returns {object} вход защищающегося EVASION
 * @throws {RangeError} вход не по контракту
 */
export function evasionDefender(defender, attackerId, engagedWithTarget) {
  if (!defender || typeof defender !== "object") fail("defender должен быть объектом ActorView");
  return { characteristics: { ag: defender.ch.ag, ws: defender.ch.ws }, agB: defender.bonus.ag,
    skills: defender.skills, engagedWith: engagedWithTarget ? [attackerId] : [], meleeWeapons: defender.meleeWeapons };
}

/**
 * Права избегания (п. 2.5): `evasionOptions(evasionAttack(…), evasionDefender(…))` без изменений.
 * Против дальней атаки парирование запрещено [Ц6] — код `RANGED`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{mode: string, hitList: Array}} result выход `resolveAttack`
 * @param {string} attackerId id атакующего
 * @param {string} weaponId id оружия атаки
 * @param {object} defender `ActorView` защищающегося
 * @param {boolean} engagedWithTarget атакующий в контакте с защищающимся
 * @returns {{dodge: object, parry: object}} выход `evasionOptions`
 * @throws {RangeError} вход не по контракту
 */
export function evasionChoices(result, attackerId, weaponId, defender, engagedWithTarget) {
  return evasionOptions(evasionAttack(result, attackerId, weaponId), evasionDefender(defender, attackerId, engagedWithTarget));
}

/**
 * Разрешение избегания (п. 2.5, [Ц2], [Ц6], [Ц7]): права (`evasionChoices`; `allowed === false` →
 * `{ ok: false, reason }`) → внешний модификатор усталости (`fatigueModifier` ≠ 0 →
 * `[{ source: 'fatigue', value }]`) → `evasionTarget` → `evasionTest(et.value, roll, autoFail)`
 * (`autoFail` — `options.dodge.autoFail === true` при уклонении) → сверхъестественные ступени
 * (D-019): `applyUnnaturalDegrees({ ...t0, extra: t0.success ? dos − 1 : dof − 1 }, X)` — форма
 * `extra` обязательна (`evasionTest` её не выдаёт), провал не меняется; `X` —
 * `defender.unnatural.ag` при уклонении, `.ws` при парировании → `applyEvasion` (снимаемые
 * попадания — правило умолчания EVASION, `removeIds` не передаётся).
 * @rule OW-UI-ATTACK-SLICE
 * @see Only War — Книга правил/08 Бой/Избегание (Evasion).md — уклонение и парирование
 * @param {{result: object, attackerId: string, weaponId: string, defender: object,
 *   engagedWithTarget: boolean, choice: {skill: string, weaponId?: string}, roll: number}} p
 * @returns {{ok: true, skill, weaponId, target, modifiers, roll, success, dos, dof, negatedIds,
 *   remainingIds}|{ok: false, reason: string}}
 * @throws {RangeError} вход не по контракту
 */
export function resolveEvasion({ result, attackerId, weaponId, defender, engagedWithTarget, choice, roll } = {}) {
  const atk = evasionAttack(result, attackerId, weaponId);
  const def = evasionDefender(defender, attackerId, engagedWithTarget);
  const choices = evasionOptions(atk, def);
  if (choices[choice.skill].allowed === false) return { ok: false, reason: choices[choice.skill].reason };
  const fat = fatigueModifier(defender.fatigue);
  const external = fat !== 0 ? [{ source: "fatigue", value: fat }] : [];
  const et = evasionTarget(atk, def, choice, external);
  const t0 = evasionTest(et.value, roll, choices[choice.skill].autoFail === true);
  const X = defender.unnatural[choice.skill === "dodge" ? "ag" : "ws"]; // D-019
  const test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos - 1 : t0.dof - 1 }, X);
  const a = applyEvasion(atk, def, choice, test);
  return { ok: true, skill: choice.skill, weaponId: choice.weaponId, target: et.value, modifiers: et.modifiers,
    roll, success: test.success, dos: test.dos, dof: test.dof, negatedIds: a.negatedIds, remainingIds: a.remainingIds };
}

/* ───────────── п. 2.6: урон ───────────── */

/**
 * Урон по оставшимся попаданиям (п. 2.6, D-031, D-032, D-035, [Ц3]–[Ц5]).
 *
 * **Проход 1 — кости и выбор замены:** для каждого `hitId` —
 * `resolveHit({ profile: { n, s }, rolls: dice, ranged, aimApplied: result.aim > 0, mode: testMode,
 * dos, hit: true, t, ut: defender.unnatural.t })`; кандидат замены — пара `(hitId, i)`, где
 * `replacedDieValue({ dos, pool, primitive, proven })` > `q.dice[i]`. Замену получает **не больше
 * одного** кандидата на всю атаку (D-032): для каждого кандидата урон считается с заменой и без —
 * выбор по наибольшему приросту записываемого урона `write` (`resolveFury` без пробития пишет 1
 * и при `dealt 0`), при равенстве — `dealt`, затем `raw`, затем более раннее попадание, затем
 * меньший `i`; кандидатов нет — замены нет (⚙️ A1). Грань «10» заменяема — гнев сохраняется
 * (гнев по выпавшим граням, D-031).
 *
 * **Проход 2 — урон** в порядке `hitIds`, состояние ран от `defender.wounds`: `rawDamage`
 * (`addSb` — melee, `sb: attacker.bonus.s`, `replaceIndex`) → `hitPenetration` →
 * `resolveArmourHit` (броню не меняет — износа в срезе нет) → `resolveFury({ success: true,
 * faces: q.faces, dealt, scope, attacker: { isPC, named }, critRolls: [⌈critD10 / 2⌉] })`
 * (все выпавшие грани, включая заменённую кость — D-031) → `resolveHitDamage` → `critTable`
 * при `fury.critRoll ≠ null`. Запись попадания — п. 2.6 шаг 10.
 * @rule OW-UI-ATTACK-SLICE
 * @see Only War — Книга правил/08 Бой/07 Атака.md — урон, праведный гнев, «Точный»/«Сокрушающий»
 * @param {{result: object, weapon: object, attacker: object, defender: object,
 *   hitIds: string[], rolls: Record<string, {dice: number[], critD10: number}>,
 *   furyScope: "all"|"pcAndNamed"}} p
 * @returns {{hits: object[], woundsBefore: object, woundsAfter: object}}
 * @throws {RangeError} вход не по контракту (`rolls[hitId]` обязателен для каждого `hitId`)
 */
export function resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope } = {}) {
  weaponOf(weapon);
  if (!result || typeof result !== "object" || !Array.isArray(result.hitList)) fail("result — выход resolveAttack с hitList");
  if (!Array.isArray(hitIds)) fail(`hitIds должен быть массивом: ${hitIds}`);
  if (!rolls || typeof rolls !== "object") fail("rolls — объект { dice, critD10 } по каждому hitId");
  const ranged = result.mode === "ranged";
  const testMode = result.action === "standardAttack" ? "single" : result.action === "semiAuto" ? "semi" : "full";
  const dos = result.dos;
  const hitOf = (hitId) => {
    const hit = result.hitList.find((h) => h.hitId === hitId);
    if (!hit) fail(`hitId ${hitId} не найден в hitList`);
    return hit;
  };
  const rollOf = (hitId) => {
    const r = rolls[hitId];
    if (!r || typeof r !== "object") fail(`rolls[${hitId}] обязателен — { dice, critD10 }`);
    if (!Array.isArray(r.dice) || r.dice.length !== weapon.damage.n || !r.dice.every((d) => Number.isInteger(d) && d >= 1 && d <= 10)) {
      fail(`rolls[${hitId}].dice — ${weapon.damage.n} значений к10 (1–10): ${JSON.stringify(r.dice)}`);
    }
    if (!Number.isInteger(r.critD10) || r.critD10 < 1 || r.critD10 > 10) fail(`rolls[${hitId}].critD10 должен быть целым 1–10: ${r.critD10}`);
    return r;
  };
  const rawOf = (q, replaceIndex) => rawDamage({ dice: q.dice, flat: weapon.damage.flat, addSb: result.mode === "melee",
    sb: attacker.bonus.s, dos, replaceIndex, dicePools: q.dicePools, primitive: q.primitive, proven: q.proven }).raw;
  const assessed = (hitId, q, replaceIndex) => { // dealt и write попадания (шаги 4–7) для выбора замены
    const hit = hitOf(hitId);
    const raw = rawOf(q, replaceIndex);
    const p = hitPenetration({ profile: { table: weapon.pen }, dos, target: { halvePen: false, zoneViscous: false } });
    const hitSt = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged };
    const a = resolveArmourHit({ zone: hit.zone, raw, tb: q.tb, hit: hitSt, pieces: defender.armour, wearer: { isPC: defender.isPC } });
    const fury = resolveFury({ success: true, faces: q.faces, dealt: a.dealtTotal, scope: furyScope,
      attacker: { isPC: attacker.isPC, named: attacker.named }, critRolls: [Math.ceil(rolls[hitId].critD10 / 2)] });
    return { dealt: a.dealtTotal, write: fury.write };
  };
  // Проход 1 — кости и выбор замены (D-032: не больше одной на атаку, ⚙️ A1)
  const q = {};
  for (const hitId of hitIds) {
    const r = rollOf(hitId);
    q[hitId] = resolveHit({ profile: { n: weapon.damage.n, s: weapon.damage.s }, rolls: r.dice,
      ranged, aimApplied: result.aim > 0, mode: testMode, dos, hit: true, t: defender.ch.t, ut: defender.unnatural.t });
  }
  const candidates = [];
  for (const hitId of hitIds) {
    for (let i = 0; i < q[hitId].dice.length; i++) {
      const v = replacedDieValue({ dos, pool: q[hitId].dicePools[i], primitive: q[hitId].primitive, proven: q[hitId].proven });
      if (v > q[hitId].dice[i]) {
        const withR = assessed(hitId, q[hitId], i);
        const without = assessed(hitId, q[hitId], null);
        candidates.push({ hitId, i, writeGain: withR.write - without.write,
          dealtGain: withR.dealt - without.dealt, rawGain: rawOf(q[hitId], i) - rawOf(q[hitId], null) });
      }
    }
  }
  let chosen = null;
  if (candidates.length) {
    const order = new Map(hitIds.map((id, k) => [id, k]));
    chosen = [...candidates].sort((a, b) =>
      (b.writeGain - a.writeGain) || (b.dealtGain - a.dealtGain) || (b.rawGain - a.rawGain)
      || (order.get(a.hitId) - order.get(b.hitId)) || (a.i - b.i))[0];
  }
  // Проход 2 — урон
  const hits = [];
  let w = { ...defender.wounds };
  for (const hitId of hitIds) {
    const hit = hitOf(hitId);
    const zone = hit.zone;
    const replaceIndex = chosen && chosen.hitId === hitId ? chosen.i : null;
    const raw = rawOf(q[hitId], replaceIndex);
    const p = hitPenetration({ profile: { table: weapon.pen }, dos, target: { halvePen: false, zoneViscous: false } });
    const hitSt = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged };
    const a = resolveArmourHit({ zone, raw, tb: q[hitId].tb, hit: hitSt, pieces: defender.armour, wearer: { isPC: defender.isPC } });
    const fury = resolveFury({ success: true, faces: q[hitId].faces, dealt: a.dealtTotal, scope: furyScope,
      attacker: { isPC: attacker.isPC, named: attacker.named }, critRolls: [Math.ceil(rolls[hitId].critD10 / 2)] });
    const hd = resolveHitDamage({ wounds: w, n: fury.write, attack: { kind: result.mode, damageType: weapon.damage.type, zone } });
    w = hd.wounds;
    const furyEffect = fury.critRoll === null ? null : critTable({ damageType: weapon.damage.type, zone, total: fury.critRoll });
    hits.push({ hitId, zone, dice: q[hitId].dice, d10: weapon.damage.s === 5 ? [...rolls[hitId].dice] : null, replaceIndex, raw, pen: p.armour, tb: q[hitId].tb, dealt: a.dealtTotal,
      fury: fury.fury, write: fury.write, normal: hd.normal, critAdded: hd.critAdded,
      critEffect: hd.effect, furyEffect, woundsAfter: w });
  }
  return { hits, woundsBefore: defender.wounds, woundsAfter: w };
}

/* ───────────── п. 2.7: текст критического эффекта ───────────── */

const CRIT_TABLES = {
  "table-8-7": table8_7, "table-8-8": table8_8, "table-8-9": table8_9,
  "table-8-10": table8_10, "table-8-11": table8_11, "table-8-12": table8_12,
  "table-8-13": table8_13, "table-8-14": table8_14, "table-8-15": table8_15,
  "table-8-16": table8_16, "table-8-17": table8_17, "table-8-18": table8_18,
  "table-8-19": table8_19, "table-8-20": table8_20, "table-8-21": table8_21,
  "table-8-22": table8_22,
};

/**
 * Текст критического эффекта (п. 2.7): строка таблицы `data/tables/<tableId>.mjs`, у которой
 * `rows[k][0]` равна метке `row ≥ 10 ? '10+' : String(row)` (последняя строка таблиц эффектов
 * помечена `10+`; `critTable` нормирует накопленный критический урон 10 и больше до `row: 10`).
 * Поддерживаются все таблицы, которые может вернуть `critTable`: 8-7…8-22 (8-6 — таблица снижения
 * характеристик, не таблица эффектов). Таблица вне набора или строка не найдена — `RangeError`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{tableId: string, row: number}} p выход `critTable` / `hd.effect`
 * @returns {{title: string, text: string}} заголовок таблицы и текст строки
 * @throws {RangeError} таблица вне 8-7…8-22, строка не найдена
 */
export function critText({ tableId, row } = {}) {
  const table = CRIT_TABLES[tableId];
  if (!table) fail(`таблица вне набора критических эффектов (8-7…8-22): ${tableId}`);
  if (!Number.isInteger(row) || row < 0) fail(`row должен быть целым ≥ 0: ${row}`);
  const label = row >= 10 ? "10+" : String(row);
  const found = table.rows.find((r) => r[0] === label);
  if (!found) fail(`строка ${label} не найдена в ${tableId}`);
  return { title: table.title, text: found[1] };
}

/* ───────────── п. 2.8: отмена записи ───────────── */

/**
 * Возможность отмены записи урона (п. 2.8): `true`, когда `current` и `after` совпадают по
 * `max`, `damage` и `crit`.
 * @rule OW-UI-ATTACK-SLICE
 * @param {{max: number, damage: number, crit: number}} current раны до
 * @param {{max: number, damage: number, crit: number}} after раны после
 * @returns {boolean}
 */
export function canUndo({ current, after } = {}) {
  return current?.max === after?.max && current?.damage === after?.damage && current?.crit === after?.crit;
}
