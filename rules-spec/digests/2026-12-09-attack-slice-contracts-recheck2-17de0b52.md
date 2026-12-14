# Повторная сверка стыков интеграционной карточки OW-UI-ATTACK-SLICE (diff 210457bb → 17de0b52)

**Снимок:** `17de0b52`. **Объект:** `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (D-144; исправления по ревью Q-244 и Q-245). **Задача:** Q-247 — повторная сверка стыков **только по diff**; правила не проверялись — это Q-246. Код и карточку не трогали.

**Метод.** По диффу сверены изменённые места п. 2 на соответствие существующим экспортам и формам. Кейсы 30, 39, 39а, 41 воспроизведены живыми вызовами по п. 2 (скрипт приведён в конце). Проверен снимок: `npm run -s check` — OK (lint-v14, 1152/1152 тестов, i18n OK — 131 ключ, карточки 54, rules OK, tables OK — 31).

## П. 2.5, шаг 5 — форма `applyUnnaturalDegrees` исправлена

Карточка теперь задаёт `test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos − 1 : t0.dof − 1 }, X)` с пояснением (`evasionTest` поля `extra` не выдаёт, проверка формы требует `extra = (success ? dos : dof) − 1`). **Форма проходит проверку при успехе и при провале с любым `dof`.** Проверено живыми вызовами:

- успех: `evasionTest(40, 35)` → `{ success: true, dos: 1, dof: 0 }` → `extra 0` → `applyUnnaturalDegrees` → `{ success: true, dos: 2, dof: 0, extra: 1 }` (кейс 39: `dos 2`, `negatedIds [h2, h3]`, `remainingIds [h1]` ✓);
- провал `dof 1`: `{ success: false, dos: 0, dof: 1 }` → `extra 0` — проходит (бросок 41);
- провал `dof 2`: `{ success: false, dos: 0, dof: 2 }` → `extra 1` — проходит (кейс 39а: бросок 55, `dof 2` без изменений, сняты `[]`, ошибки формы нет ✓);
- провал `dof 7`: `{ success: false, dos: 0, dof: 7 }` → `extra 6` — проходит.

Замечание Q-245 по п. 2.5 устранено. Готовый `{ success, dos }` — допустимый вход `applyEvasion` (EVASION п. 3) ✓.

## П. 2.6, проход 1 — выбор замены по приросту `write`

Карточка теперь для каждого кандидата считает не только `dealt`, но и записываемый урон: `write = resolveFury({ …шаг 7…, dealt }).write` — «гнев без пробития записывает 1 и при `dealt 0` (на другие попадания замена не влияет)». Выбор: наибольший прирост `write`, затем `dealt`, затем `raw`, затем более раннее попадание, затем меньший `i`.

**Реализуем на существующих экспортах.** `resolveFury({ success: true, faces, dealt, scope, attacker, critRolls })` принимает те же входы, что и в шаге 7 (`faces` — все выпавшие грани, `scope` — `furyScope`, `attacker: { isPC, named }`, `critRolls: [⌈critD10 / 2⌉]`), а `dealt` для кандидата — значение `dealtTotal` от `resolveArmourHit` данного попадания с заменой и без. Возвращает `{ fury, write, … }` — поле `write` доступно для сравнения ✓. Для гнева без пробития модуль корректно выдаёт `write: 1` при `dealt ≤ 0` (проверено в коде: `if (dealt <= 0) return { …, write: 1, … }`).

**Кейс 30** (одна замена на атаку, выбор по `write`): кандидаты h1 (+2 к raw, +0 к dealt, +0 к write), h2 (+1, +0, +0), h3 (+1, +1, +1) — замена только у h3: `replaceIndex [null, null, 0]`, `h1 raw 4 dealt 0`, `h2 raw 5 dealt 0`, `h3 raw 6 dealt 3`, `woundsAfter { 10, 3, 0 }` ✓ — выбор по `write` даёт тот же результат, что и прежний по `dealt` (у h3 оба прироста +1).

**Кейс 41** (замена и гнев без пробития, weapon D `{ n: 2, s: 10, flat: 0, type: 'impact' }`): кандидаты h1 (кость 1: +4 к raw, dealt 0 → 1, но write 1 → 1 — гнев уже записывает 1, прирост `write` 0) и h2 (кость 0 или 1: +1 к raw, dealt 0 → 1, write 0 → 1, прирост `write` 1). Выбор по `write` → замена у h2, индекс 0. Попадания: `h1 { replaceIndex null, raw 11, dealt 0, гнев, write 1, furyEffect null }`, `h2 { replaceIndex 0, raw 9, dealt 1, write 1 }`; `woundsAfter { 10, 2, 0 }` ✓ — при замене у h1 (когда прирост `write` 0, а у h2 +1) сумма ран была бы 1, как и указано в карточке. Сравнение candidate-оценок по `write` корректно учитывает запись 1 урона гневом без пробития.

## Проба: кейсы 30, 39, 39а, 41

Все выходы совпадают с таблицей карточки:

- **30** — `replaceIndex [null, null, 0]`; `h1 raw 4 dealt 0`, `h2 raw 5 dealt 0`, `h3 raw 6 dealt 3`; `woundsAfter { 10, 3, 0 }` ✓.
- **39** — цель 40, `dos 2`, `negatedIds [h2, h3]`, `remainingIds [h1]` ✓.
- **39а** — провал, `dof 2` без изменений, `negatedIds []`, ошибки формы нет ✓.
- **41** — `h1 { replaceIndex null, raw 11, dealt 0, гнев, write 1, furyEffect null }`; `h2 { replaceIndex 0, raw 9, dealt 1, write 1 }`; `woundsAfter { 10, 2, 0 }` ✓.

Остальные изменения диффа (фикстура оружия D, явные входы кейсов 21–26, 33, 37, запись в журнал) — уточнения входов и данных, не касающиеся контрактов модулей; п. 2.8 `canUndo`, п. 2.7 `critText`, Foundry-поток и ⚙️-допущения по diff не менялись.

## Вердикт: PASS

Исправление по замечанию Q-245 (форма п. 2.5, шаг 5) верно и проходит проверку формы при успехе и при провале с любым `dof` (включая `dof 2` и `dof 7`). Выбор замены по приросту `write` (п. 2.6, проход 1) реализуем на существующих экспортах — `resolveFury` оценивается для кандидата с теми же `faces`/`scope`/`attacker`/`critRolls`, что в шаге 7, и корректно выдаёт `write 1` при гневе без пробития. Все воспроизведённые кейсы (30, 39, 39а, 41) совпадают с таблицей карточки. Снимок `17de0b52` проходит `npm run -s check` и `npm test` (1152/1152). Замечаний к стыкам нет.

## Приложение: проба (текст скрипта)

```js
// Проба Q-247: воспроизведение кейсов 30, 39, 39а, 41 живыми вызовами по п. 2
// карточки OW-UI-ATTACK-SLICE (снимок 17de0b52, выбор замены по приросту write).
import assert from "node:assert/strict";
import { testTarget } from "./system/module/dice/modifiers.mjs";
import { resolveRolledTest } from "./system/module/dice/auto.mjs";
import { attackTestModifiers, actionHits, canUseAction } from "./system/module/data/actions.mjs";
import { rangeBand, attackPermission, circumstanceModifiers } from "./system/module/data/circumstances.mjs";
import { ammoCost } from "./system/module/data/ammo.mjs";
import { burstHits, burstZones } from "./system/module/data/burst-hits.mjs";
import { resolveJam } from "./system/module/data/jams.mjs";
import { hitLocation } from "./system/module/data/hit-location.mjs";
import { evasionOptions, evasionTarget, evasionTest, applyEvasion } from "./system/module/data/evasion.mjs";
import { resolveHit } from "./system/module/data/quality-damage.mjs";
import { replacedDieValue, rawDamage } from "./system/module/data/damage.mjs";
import { hitPenetration } from "./system/module/data/penetration.mjs";
import { resolveArmourHit } from "./system/module/data/armour.mjs";
import { resolveFury } from "./system/module/data/righteous-fury.mjs";
import { resolveHitDamage, critTable } from "./system/module/data/critical.mjs";
import { applyUnnaturalDegrees } from "./system/module/data/unnatural.mjs";
import { fatigueModifier } from "./system/module/data/fatigue.mjs";

const show = (label, value) => console.log(`${label}: ${JSON.stringify(value)}`);

// Фикстуры карточки (снимок 17de0b52)
const shooter = {
  id: "S", isPC: true, named: false,
  ch: { ws: 40, bs: 35, s: 35, t: 30, ag: 35 },
  bonus: { ws: 4, s: 3, t: 3, ag: 3 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 0, parry: 0 },
  armour: [],
  meleeWeapons: [],
};
const target = {
  id: "C", isPC: false, named: false,
  ch: { ws: 35, bs: 30, s: 30, t: 30, ag: 40 },
  bonus: { ws: 3, s: 3, t: 3, ag: 4 },
  unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 1 },
  armour: [{ ap: 4, zones: ["body"], type: "flak", layer: 0 }],
  meleeWeapons: [{ id: "knife", traits: {} }],
};
const lasgun = { id: "L", class: "basic", range: 100, rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { value: 60, max: 60 }, jammed: false };
const autogun = { id: "A", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 1, s: 10, flat: 3, type: "impact" }, pen: 0, clip: { value: 30, max: 30 }, jammed: false };
const doubleGun = { id: "D", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 2, s: 10, flat: 0, type: "impact" }, pen: 0, clip: { value: 30, max: 30 }, jammed: false };

const modeOf = (w) => (w.class === "melee" ? "melee" : "ranged");

function attackActions(weapon) {
  if (weapon.class === "melee") return ["standardAttack"];
  if (weapon.class === "thrown" || weapon.class === "vehicle") return [];
  const out = [];
  if (weapon.rof.single) out.push("standardAttack");
  if (weapon.rof.semi > 0) out.push("semiAuto");
  if (weapon.rof.full > 0) out.push("fullAuto");
  return out;
}

function checkAttack({ attacker, weapon, defender, input }) {
  const mode = modeOf(weapon);
  if (!attackActions(weapon).includes(input.action)) return { ok: false, code: "MODE" };
  if (input.action === "semiAuto" || input.action === "fullAuto") {
    const u = canUseAction(input.action, { weapon: { rof: weapon.rof, heavy: weapon.class === "heavy", braced: input.braced } });
    if (!u.ok) return { ok: false, code: u.code };
  }
  if (mode === "ranged" && weapon.jammed) return { ok: false, code: "JAMMED" };
  const attackerEngaged = input.engagedWithTarget || input.engagedOther;
  let range = null;
  if (mode === "ranged") {
    range = rangeBand({ distance: input.distance, range: weapon.range, attackerEngaged, pistol: weapon.class === "pistol" });
  }
  const perm = attackPermission({ kind: mode, attackerEngaged, engagedWithTarget: input.engagedWithTarget,
    pistol: weapon.class === "pistol", band: range?.band });
  if (!perm.ok) return { ok: false, code: perm.code };
  if (mode === "ranged") {
    const modeName = input.action === "standardAttack" ? "single" : input.action === "semiAuto" ? "burst" : "full";
    const cost = ammoCost({ weapon: { rof: weapon.rof }, mode: modeName }).cost;
    if (weapon.clip.value < cost) return { ok: false, code: "NO_AMMO" };
  }
  return { ok: true, range };
}

function resolveAttack({ attacker, weapon, defender, input, roll, rng }) {
  const mode = modeOf(weapon);
  const chk = checkAttack({ attacker, weapon, defender, input });
  if (!chk.ok) return chk;
  const range = chk.range;
  const modifiers = [];
  for (const m of attackTestModifiers({ id: input.action, mode, aim: input.aim || null, heavy: weapon.class === "heavy", braced: input.braced })) {
    modifiers.push({ source: m.source, value: m.value });
  }
  for (const m of circumstanceModifiers({ test: mode === "melee" ? "meleeAttack" : "rangedAttack", range, target: { size: defender.size } }).modifiers) {
    modifiers.push({ source: m.id, value: m.value });
  }
  const fat = fatigueModifier(attacker.fatigue);
  if (fat !== 0) modifiers.push({ source: "fatigue", value: fat });
  if (input.otherModifier !== 0) modifiers.push({ source: "other", value: input.otherModifier });
  const t = testTarget(attacker.ch[mode === "melee" ? "ws" : "bs"], modifiers.map((m) => m.value));
  const X = attacker.unnatural[mode === "melee" ? "ws" : "bs"];
  let success, dos, dof, hits;
  if (input.action !== "standardAttack") {
    const b = burstHits({ mode: input.action === "semiAuto" ? "semi" : "full", rof: input.action === "semiAuto" ? weapon.rof.semi : weapon.rof.full,
      roll, target: t.target, dosBonus: Math.ceil(X / 2) });
    success = b.success; dos = b.dos; dof = null; hits = b.hits;
  } else {
    const r = applyUnnaturalDegrees(resolveRolledTest(roll, t.target), X);
    success = r.success; dos = r.dos; dof = r.dof;
    hits = actionHits("standardAttack", { mode, success: r.success, dos: r.dos, hitMultiplier: 1,
      ...(mode === "melee" ? { wsBonus: attacker.bonus.ws } : { rof: 1 }) });
  }
  let jammed = false, weaponJammed = weapon.jammed;
  if (mode === "ranged") {
    const j = resolveJam({ roll, testSuccess: success, kind: input.action === "standardAttack" ? "single" : "burst", weapon: { id: weapon.id } });
    if (j.forcedMiss) hits = 0;
    jammed = j.jammed ?? false;
    weaponJammed = weapon.jammed || j.jammed;
  }
  let hitList = [];
  if (hits >= 1) {
    const first = hitLocation({ roll });
    const zones = hits === 1 ? [first] : burstZones({ hits, first, rng });
    hitList = zones.map((zone, i) => ({ hitId: "h" + (i + 1), zone }));
  }
  const cost = mode === "ranged" ? ammoCost({ weapon: { rof: weapon.rof }, mode: input.action === "standardAttack" ? "single" : input.action === "semiAuto" ? "burst" : "full" }).cost : null;
  return { ok: true, mode, action: input.action, aim: input.aim, modifiers, target: t.target, capped: t.capped,
    roll, success, dos, dof, jammed, weaponJammed, hits, hitList,
    ammoSpent: mode === "ranged" ? cost : null, clipAfter: mode === "ranged" ? weapon.clip.value - cost : null };
}

// resolveDamage по п. 2.6 (снимок 17de0b52): выбор замены по приросту write
function resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope }) {
  const ranged = result.mode === "ranged";
  const testMode = result.action === "standardAttack" ? "single" : result.action === "semiAuto" ? "semi" : "full";
  const dos = result.dos;
  const rawOf = (q, replaceIndex) => rawDamage({ dice: q.dice, flat: weapon.damage.flat, addSb: result.mode === "melee",
    sb: attacker.bonus.s, dos, replaceIndex, dicePools: q.dicePools, primitive: q.primitive, proven: q.proven }).raw;
  const assessed = (hitId, q, replaceIndex) => {
    const hit = result.hitList.find((h) => h.hitId === hitId);
    const raw = rawOf(q, replaceIndex);
    const p = hitPenetration({ profile: { table: weapon.pen }, dos, target: { halvePen: false, zoneViscous: false } });
    const hitSt = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged };
    const a = resolveArmourHit({ zone: hit.zone, raw, tb: q.tb, hit: hitSt, pieces: defender.armour, wearer: { isPC: defender.isPC } });
    // одинаковые faces/scope/attacker/critRolls, что в шаге 7
    const fury = resolveFury({ success: true, faces: q.faces, dealt: a.dealtTotal, scope: furyScope,
      attacker: { isPC: attacker.isPC, named: attacker.named }, critRolls: [Math.ceil(rolls[hitId].critD10 / 2)] });
    return { dealt: a.dealtTotal, write: fury.write };
  };
  // Проход 1 — кости и выбор замены (не больше одной на атаку, D-032)
  const q = {};
  for (const hitId of hitIds) {
    q[hitId] = resolveHit({ profile: { n: weapon.damage.n, s: weapon.damage.s }, rolls: rolls[hitId].dice,
      ranged, aimApplied: result.aim > 0, mode: testMode, dos, hit: true, t: defender.ch.t, ut: defender.unnatural.t });
  }
  const candidates = [];
  for (const hitId of hitIds) {
    for (let i = 0; i < q[hitId].dice.length; i++) {
      const v = replacedDieValue({ dos, pool: q[hitId].dicePools[i], primitive: q[hitId].primitive, proven: q[hitId].proven });
      if (v > q[hitId].dice[i]) {
        const withR = assessed(hitId, q[hitId], i);
        const without = assessed(hitId, q[hitId], null);
        candidates.push({ hitId, i,
          writeGain: withR.write - without.write,
          dealtGain: withR.dealt - without.dealt,
          rawGain: rawOf(q[hitId], i) - rawOf(q[hitId], null) });
      }
    }
  }
  // Выбор: наибольший прирост write, затем dealt, затем raw, затем более раннее попадание, затем меньший i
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
    const hit = result.hitList.find((h) => h.hitId === hitId);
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
    hits.push({ hitId, zone, dice: q[hitId].dice, replaceIndex, raw, pen: p.armour, tb: q[hitId].tb, dealt: a.dealtTotal,
      fury: fury.fury, write: fury.write, normal: hd.normal, critAdded: hd.critAdded,
      critEffect: hd.effect, furyEffect, woundsAfter: w });
  }
  return { hits, woundsBefore: defender.wounds, woundsAfter: w };
}

function evasionAttack(result, attackerId, weaponId) {
  return { id: "slice", attackerId, mode: result.mode, area: false, storm: false,
    hitList: result.hitList.map((h) => ({ hitId: h.hitId, target: "self", zone: h.zone })),
    attackerWeapon: { id: weaponId }, noDodge: [], noParry: [] };
}
function evasionDefender(defender, attackerId, engagedWithTarget) {
  return { characteristics: { ag: defender.ch.ag, ws: defender.ch.ws }, agB: defender.bonus.ag,
    skills: defender.skills, engagedWith: engagedWithTarget ? [attackerId] : [], meleeWeapons: defender.meleeWeapons };
}
function resolveEvasion({ result, attackerId, weaponId, defender, engagedWithTarget, choice, roll }) {
  const atk = evasionAttack(result, attackerId, weaponId);
  const def = evasionDefender(defender, attackerId, engagedWithTarget);
  const choices = evasionOptions(atk, def);
  if (choices[choice.skill].allowed === false) return { ok: false, reason: choices[choice.skill].reason };
  const external = fatigueModifier(defender.fatigue) !== 0 ? [{ source: "fatigue", value: fatigueModifier(defender.fatigue) }] : [];
  const et = evasionTarget(atk, def, choice, external);
  const t0 = evasionTest(et.value, roll, choices[choice.skill].autoFail === true);
  // п. 2.5, шаг 5 (снимок 17de0b52): исправленная форма
  const X = defender.unnatural[choice.skill === "dodge" ? "ag" : "ws"];
  const test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos - 1 : t0.dof - 1 }, X);
  const a = applyEvasion(atk, def, choice, test);
  return { ok: true, skill: choice.skill, weaponId: choice.weaponId, target: et.value, modifiers: et.modifiers,
    roll, success: test.success, dos: test.dos, dof: test.dof, negatedIds: a.negatedIds, remainingIds: a.remainingIds };
}

const input = (over = {}) => ({ action: "standardAttack", distance: 0, aim: 0, braced: false,
  engagedWithTarget: false, engagedOther: false, otherModifier: 0, ...over });

// ===== Кейс 30: одна замена на атаку (выбор по write) =====
const shooter50 = { ...shooter, ch: { ...shooter.ch, bs: 50 } };
const result7 = resolveAttack({ attacker: shooter50, weapon: autogun, defender: target,
  input: input({ action: "fullAuto", distance: 50 }), roll: 14, rng: () => 0.1 });
assert.deepEqual(result7.hitList.map((h) => h.zone), ["body", "body", "leftArm"]);
const c30 = resolveDamage({ result: result7, weapon: autogun, attacker: shooter50, defender: target,
  hitIds: ["h1", "h2", "h3"],
  rolls: { h1: { dice: [1], critD10: 1 }, h2: { dice: [2], critD10: 1 }, h3: { dice: [2], critD10: 1 } },
  furyScope: "all" });
show("кейс30", { replaceIndexes: c30.hits.map((h) => h.replaceIndex),
  hits: c30.hits.map((h) => ({ hitId: h.hitId, raw: h.raw, dealt: h.dealt })), woundsAfter: c30.woundsAfter });
assert.deepEqual(c30.hits.map((h) => h.replaceIndex), [null, null, 0]);
assert.deepEqual(c30.hits.map((h) => ({ hitId: h.hitId, raw: h.raw, dealt: h.dealt })),
  [{ hitId: "h1", raw: 4, dealt: 0 }, { hitId: "h2", raw: 5, dealt: 0 }, { hitId: "h3", raw: 6, dealt: 3 }]);
assert.deepEqual(c30.woundsAfter, { max: 10, damage: 3, crit: 0 });

// ===== Кейс 39: сверхъестественность в избегании (бросок 35) =====
const targetUnnAg2 = { ...target, unnatural: { ws: 0, bs: 0, ag: 2, t: 0 } };
const c39 = resolveEvasion({ result: result7, attackerId: shooter50.id, weaponId: autogun.id, defender: targetUnnAg2,
  engagedWithTarget: false, choice: { skill: "dodge" }, roll: 35 });
show("кейс39", c39);
assert.equal(c39.target, 40);
assert.equal(c39.dos, 2);
assert.deepEqual(c39.negatedIds, ["h2", "h3"]);
assert.deepEqual(c39.remainingIds, ["h1"]);

// ===== Кейс 39а: провал на 2 ступени (бросок 55) — форма проходит =====
const c39a = resolveEvasion({ result: result7, attackerId: shooter50.id, weaponId: autogun.id, defender: targetUnnAg2,
  engagedWithTarget: false, choice: { skill: "dodge" }, roll: 55 });
show("кейс39а", c39a);
assert.equal(c39a.success, false);
assert.equal(c39a.dof, 2);
assert.deepEqual(c39a.negatedIds, []);
assert.deepEqual(c39a.remainingIds, ["h1", "h2", "h3"]);

// ===== Кейс 41: замена и гнев без пробития =====
const result41 = { mode: "ranged", action: "fullAuto", aim: 0, dos: 5,
  hitList: [{ hitId: "h1", zone: "body" }, { hitId: "h2", zone: "leftArm" }] };
const target41 = { ...target,
  armour: [{ ap: 11, zones: ["body"], type: "carapace", layer: 0 }, { ap: 5, zones: ["leftArm"], type: "flak", layer: 0 }] };
const c41 = resolveDamage({ result: result41, weapon: doubleGun, attacker: shooter, defender: target41,
  hitIds: ["h1", "h2"],
  rolls: { h1: { dice: [10, 1], critD10: 3 }, h2: { dice: [4, 4], critD10: 1 } },
  furyScope: "all" });
show("кейс41", { h1: { replaceIndex: c41.hits[0].replaceIndex, raw: c41.hits[0].raw, dealt: c41.hits[0].dealt,
    fury: c41.hits[0].fury, write: c41.hits[0].write, furyEffect: c41.hits[0].furyEffect },
  h2: { replaceIndex: c41.hits[1].replaceIndex, raw: c41.hits[1].raw, dealt: c41.hits[1].dealt, write: c41.hits[1].write },
  woundsAfter: c41.woundsAfter });
assert.equal(c41.hits[0].replaceIndex, null);
assert.equal(c41.hits[0].raw, 11);
assert.equal(c41.hits[0].dealt, 0);
assert.equal(c41.hits[0].fury, true);
assert.equal(c41.hits[0].write, 1);
assert.equal(c41.hits[0].furyEffect, null);
assert.equal(c41.hits[1].replaceIndex, 0);
assert.equal(c41.hits[1].raw, 9);
assert.equal(c41.hits[1].dealt, 1);
assert.equal(c41.hits[1].write, 1);
assert.deepEqual(c41.woundsAfter, { max: 10, damage: 2, crit: 0 });

// ===== Дополнительная проверка формы п. 2.5, шаг 5 (все случаи) =====
const cases = [[40, 35, "успех"], [40, 41, "провал dof 1"], [40, 50, "провал dof 2"], [40, 55, "провал dof 2"], [40, 100, "провал dof 7"]];
for (const [tgt, roll, label] of cases) {
  const t0 = evasionTest(tgt, roll);
  const test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos - 1 : t0.dof - 1 }, 2);
  show(`форма п.2.5 ${label}`, { t0, test });
  assert.doesNotThrow(() => applyEvasion({ id: "a", attackerId: "x", mode: "ranged", area: false, storm: false,
    hitList: [{ hitId: "h1", target: "self", zone: "body" }], attackerWeapon: { id: "w" }, noDodge: [], noParry: [] },
    { characteristics: { ag: 40, ws: 35 }, agB: 4, skills: { dodge: 1, parry: 1 }, engagedWith: [], meleeWeapons: [] },
    { skill: "dodge" }, test));
}

console.log("ALL PROBES OK");
```

## Ответ аналитика

Принято, PASS. Карточка переведена в `verified` вместе с Q-246; поставлены задачи кода C-055 (модели и виды) и C-056 (чистый модуль `attack-slice.mjs`).
