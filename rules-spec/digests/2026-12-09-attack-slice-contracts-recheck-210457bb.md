# Повторная сверка стыков интеграционной карточки OW-UI-ATTACK-SLICE (diff f9d7cf66 → 210457bb)

**Снимок:** `210457bb`. **Объект:** `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (D-144, исправления по ревью Q-242 и замечаниям Q-243). **Задача:** Q-245 — повторная сверка стыков **только по diff**; правила (цитаты, допущения) не проверялись — это Q-244. Код и карточку не трогали.

**Метод.** По диффу сверены все новые и изменённые вызовы п. 2 на существование экспорта и форму входа/выхода. Кейсы 24, 28, 30, 31, 33, 34, 35, 37, 38, 39, 40 воспроизведены живыми вызовами по п. 2 (скрипт приведён в конце). Проверен снимок: `npm run -s check` — OK (lint-v14, 1152/1152 тестов, i18n OK — 131 ключ, карточки 54, rules OK, tables OK — 31).

## П. 2 — новые и изменённые вызовы

**`canUseAction` (п. 2.3, шаг 2).** Существует в `system/module/data/actions.mjs`. Форма: `canUseAction(id, ctx)`; для `semiAuto`/`fullAuto` проверяет `rofOf(w, 'semi'|'full') ≤ 0` и `heavy && !braced` (без гранта `heavyBurstUnbraced`). Карточка вызывает `canUseAction(action, { weapon: { rof, heavy: class === 'heavy', braced } })` — форма совпадает (`rofOf = w?.rof?.[m] ?? 0`). Выход `{ ok: false, code: 'REQUIREMENT', reason }` — карточка возвращает его `code` ✓. Сравнение кейсов 24, 33 подтверждает порядок шага 2 (требование) перед шагом 3 (осечка): при `jammed: true` выдаётся `REQUIREMENT`, не `JAMMED` ✓.

**`applyUnnaturalDegrees` (п. 2.4, шаг 4; п. 2.5, шаг 5).** Существует в `system/module/data/unnatural.mjs`. Форма: `applyUnnaturalDegrees(result, x)`; `result` проходит `assertTestResult` (`system/module/data/validate.mjs`): обязательны `success`, `dos`, `dof`, `extra`, причём `extra = (success ? dos : dof) − 1`. 
- П. 2.4, шаг 4: вход `resolveRolledTest(roll, t.target)` выдаёт `{ success, dos, dof, extra, auto }` — все поля на месте, форма допустима ✓ (кейс 37: `dos 6` при X 3, провал `dof 2` без изменений).
- **П. 2.5, шаг 5 — форма входа ошибочна при провале с `dof ≥ 2`.** `evasionTest` выдаёт только `{ success, dos, dof }` (поля `extra` нет). Карточка задаёт `test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos − 1 : 0 }, X)`. При успехе это корректно (`extra = dos − 1`). При провале ставится `extra = 0`, но `assertTestResult` требует `extra = dof − 1`: при `dof = 1` (бросок ровно на 1–9 выше цели) форма проходит (кейс 39, бросок 41), а при `dof ≥ 2` (бросок на 10+ выше цели) — бросает `RangeError` (проверено живым вызовом: `evasionTest(40, 50)` → `{ success: false, dos: 0, dof: 2 }`, форма карточки → `RangeError`). Исполнитель на such провал наскочит на стоп-ошибку данных вместо результата теста. Верная форма: `extra: t0.success ? t0.dos − 1 : t0.dof − 1` (или передача полного результата с корректным `extra`). Это ошибка формы вызова в карточке — исправить в карточке (не в коде).

**`burstHits({ dosBonus })` (п. 2.4, шаг 4).** Параметр `dosBonus = 0` существует в подписке. Семантика: `dos = success ? deg.dos + dosBonus : 0` — добавляется только при успехе, и число попаданий считается от полного `dos` ✓ (кейс 38: X 2 → `dosBonus 1`, `dos 3`, `hits 2`; без unnatural — `dos 2`, `hits 1`).

**`burstZones({ sideOverride })` в `switchSide` (п. 2.4а).** Параметр `sideOverride = {}` существует; `sideOverride[n]` берётся для попадания `n ≥ 2` ✓. Форма вызова в карточке (`{ hits, first: hitList[0].zone, sideOverride }`) совпадает; `first` не меняется (попадание 1), `hitId` и остальные поля выходят неизменными, вход не мутируется ✓ (кейс 40: `[body, body, rightArm]`, исходный `result` не изменился, `h1`/`h2` — `RangeError`).

**`resolveFury({ attacker: { isPC, named } })` (п. 2.6, шаг 7).** `furyAllowedFor(scope, attacker)` читает `attacker.isPC || attacker.named || (attacker.touchedByFates ?? 0) > 0` — поле `named` поддерживается ✓. Проверено кейсом 28: при `pcAndNamed` безымянный NPC — гнева нет (`write 6`, `furyEffect null`), значимый NPC и ИП — гнев (`write 6`, `furyEffect { table-8-8, 2 }`). Также сверено: в п. 2.6 шаге 7 теперь передаются **все** выпавшие грани (включая заменённую «10») — `furyTriggered` читает грани, `critRoll` не зависит от замены ✓ (кейс 31: заменена грань 10 у к5, гнев сохраняется, `critRoll 3`, `furyEffect { table-8-20, 3 }`).

**Двухпроходный выбор замены (п. 2.6).** Оркестраторная логика (вне модулей): проход 1 собирает кандидатов `(hitId, i)` по `replacedDieValue > q.dice[i]`, проход 2 применяет не более одной замены на атаку (D-032) с указанным порядком выбора (прирост `dealt`, затем `raw`, затем более раннее попадание, затем меньший `i`). Реализуемо на уже свернутых экспортах (`replacedDieValue`, `rawDamage`, `hitPenetration`, `resolveArmourHit`) ✓ (кейс 30: кандидаты h1/h2/h3, замена только у h3 — `replaceIndex [null, null, 0]`, `woundsAfter { 10, 3, 0 }`).

**`critText` (п. 2.7): метка `10+` и набор таблиц.** Исправление верно: в `data/tables/` последняя строка таблиц 8-7…8-22 помечена `10+` (проверены 8-8, 8-16, 8-20, 8-22), `critTable` нормирует `total ≥ 10` до `row: 10`, поэтому чтение по `label = row ≥ 10 ? '10+' : String(row)` корректно ✓ (кейс 34: `critEffect { table-8-8, 10 }` → строка `10+` найдена; кейс 35: `critEffect { table-8-22, 6 }`, заголовок «Таблица 8-22 «Эффекты резаного критического урона в ногу»»). Набор 8-7…8-22 совпадает с reachable-набором `critTable` (8-6 — не таблица эффектов) — замечание Q-243 п. 1 исправлено.

## Пп. 1, 3 — изменённые места

- **`NpcData.named` (п. 1.1, §4).** Новое поле модели — код модели (фаза 1), контракт описывает его как `BooleanField`, по умолчанию `false`, только у `NpcData`. Потребитель: `ActorView.named` (п. 2.1) → `resolveFury({ attacker: { isPC, named } })` — потребитель существует и читает поле ✓. Тест слоя Foundry (§4) ожидает флажок на листе NPC — Foundry-код будущей задачи, допустимая постановка.
- **Файлы моделей (п. 1.1–1.2).** `base-actor.mjs` обозначен как новый файл, классы переписываются в существующих заглушках `character.mjs`/`npc.mjs`; `WeaponData`/`ArmourData` переезжают из `base-item.mjs` в собственные файлы. Это перемещение в коде задачи 1 — файлы на снимке отсутствуют, как и раньше; карточка явно описывает план перемещения (снижает риск расхождения с планом ARCHITECTURE.md) ✓.
- **`ow-side` в п. 3.2.** Кнопка «⇄» у вторичных попаданий (n ≥ 2) в руку/ногу — **только Мастер**, локальный `switchSide` без сокета, обновление флага `result` и перерисовка `content`. Подход допустим для Foundry v14 по `FOUNDRY_V14_PITFALLS.md`: обработчик на карточке через `data-action` + `static DEFAULT_OPTIONS.actions` (§5), видимость по правам (§5: лист режима «только чтение» и для владельца — `this.isEditable`), после начала защиты (`state ≠ 'awaitingDefence'`) кнопка скрывается — согласуется с условиями отображения кнопок защиты (п. 3.2.1). Условие «зона — рука или нога, n ≥ 2» совпадает с проверкой в `switchSide` ✓.
- **Оговорка о сверке API (п. 3.1, шаг 6).** Карточка теперь прямо указывает: `CONFIG.Dice.randomUniform`, `canvas.grid.measurePath` и `game.user.targets` не описаны в `FOUNDRY_V14_PITFALLS.md` — исполнитель сверяет их с исходниками установленной v14 по §1 документа, при ином API берётся ядро v14 и замена указывается в отчёте. Эти API не входят в охваченный набор документа (документ покрывает `CONFIG.Dice.rolls`); оговорка корректно перекладывает проверку на источники — замечание Q-243 п. 3 учтено ✓.
- **§3.4 / «Ловушки памяти».** Флаг `result` хранит новые зоны после переключения — согласуется с выходом `switchSide` (копия `result` с новым `hitList`) ✓. Новые записи ловушек (одна замена на атаку, гнев заменённой «10», REQUIREMENT, `10+`, ступени D-019) согласуются с проверенными модулями ✓.

## Проба: кейсы 24, 28, 30, 31, 33, 34, 35, 37, 38, 39, 40

Все выходы совпадают с таблицей карточки:

- **24** — `{ ok: false, code: 'REQUIREMENT' }` без броска и списания при `braced false`; при `braced true` — `modifiers [{action, −10}]`, цель 40 ✓.
- **28** — безымянный NPC: `dealt 6`, гнева нет, `write 6`, `furyEffect null`; значимый NPC и ИП: гнев, `write 6`, `furyEffect { table-8-8, 2 }` ✓.
- **30** — кандидаты h1/h2/h3, замена только у h3: `replaceIndex [null, null, 0]`; `h1 raw 4 dealt 0`, `h2 raw 5 dealt 0`, `h3 raw 6 dealt 3`; `woundsAfter { 10, 3, 0 }` ✓.
- **31** — цель 80, `dos 7`, зона body; `replaceIndex 0`, `raw 10` (7 + БС 3), `dealt 3`, гнев сохраняется: `write 3`, `critRoll 3`, `furyEffect { table-8-20, 3 }`, раны 0 → 3 ✓.
- **33** — `checkAttack` и `resolveAttack` выдают `{ ok: false, code: 'REQUIREMENT' }` как без осечки, так и с `jammed: true` (требование раньше осечки) ✓.
- **34** — `raw 12`, `dealt 5`, `normal 0`, `critAdded 5`, `critEffect { table-8-8, 10 }`, `woundsAfter { 10, 10, 13 }`; `critText` берёт строку `10+` ✓.
- **35** — `raw 10` (7 + БС 3), `dealt 7`, `normal 1`, `critAdded 6`, `critEffect { table-8-22, 6 }`; заголовок и строка «6» таблицы на месте ✓.
- **37** — цель 45 (X цель не меняет), `dos 6` (4 + ⌈3/2⌉); при броске 60 — провал, `dof 2` без изменений ✓.
- **38** — с `unnatural.bs 2`: `dos 3`, `hits 2`, зоны `[body, body]`; без — `dos 2`, `hits 1` ✓.
- **39** — цель 40, `dos 2`, `negatedIds [h2, h3]`, `remainingIds [h1]`; при броске 41 — провал, сняты `[]` ✓ (в этом кейсе `dof = 1`, поэтому форма п. 2.5 проходит — см. замечание выше).
- **40** — `switchSide(h3)` → зоны `[body, body, rightArm]`, `hitId` те же, исходный `result` не изменён; `h1` (первое попадание) и `h2` (торс) — `RangeError` ✓.

## Вердикт: PASS с одним замечанием по форме вызова

Все новые и изменённые вызовы п. 2 существуют с верными формами входа/выхода, kecuali **п. 2.5, шаг 5**: форма `applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos − 1 : 0 }, X)` бросает `RangeError` при провале избегания с `dof ≥ 2`, потому что `evasionTest` не выдаёт поле `extra`, а `assertTestResult` требует `extra = dof − 1`. При успехе и при провале с `dof = 1` форма работает (кейс 39). Исправление в карточке: `extra: t0.success ? t0.dos − 1 : t0.dof − 1`. Остальные проверенные стыки (`canUseAction`, `burstHits({ dosBonus })`, `burstZones({ sideOverride })`, `resolveFury({ attacker: { isPC, named } })`, двухпроходный выбор замены, `critText` с меткой `10+` и набором 8-7…8-22, `NpcData.named`, кнопка `ow-side` и оговорка о сверке API) — совпадают с кодом и документом Foundry v14. Замечание не касается правил (Q-244), это ошибка формы вызова в карточке, исправимая в карточке до кода.

## Приложение: проба (текст скрипта)

```js
// Проба Q-245: воспроизведение кейсов 24, 28, 30, 31, 33, 34, 35, 37, 38, 39, 40
// живыми вызовами по п. 2 карточки OW-UI-ATTACK-SLICE (снимок 210457bb).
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

// Фикстуры карточки (снимок 210457bb): общие умолчания ActorView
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
const sword = { id: "M", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 10, flat: 0, type: "rending" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false };
const dagger = { id: "K", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 5, flat: 0, type: "rending" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false };
const heavyStub = { id: "T", class: "heavy", range: 120, rof: { single: false, semi: 0, full: 10 },
  damage: { n: 1, s: 10, flat: 4, type: "impact" }, pen: 3, clip: { value: 200, max: 200 }, jammed: false };
const heavyStubPrimed = { ...heavyStub, id: "Tp", rof: { single: true, semi: 3, full: 10 } };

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

// checkAttack по п. 2.3 (снимок 210457bb): шаг 2 — canUseAction для очередей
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

// resolveAttack по п. 2.4 (снимок 210457bb): ступени D-019 в п. 4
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

// resolveDamage по п. 2.6 (снимок 210457bb): два прохода, одна замена на атаку
function resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope }) {
  const ranged = result.mode === "ranged";
  const testMode = result.action === "standardAttack" ? "single" : result.action === "semiAuto" ? "semi" : "full";
  const dos = result.dos;
  const rawOf = (q, replaceIndex) => rawDamage({ dice: q.dice, flat: weapon.damage.flat, addSb: result.mode === "melee",
    sb: attacker.bonus.s, dos, replaceIndex, dicePools: q.dicePools, primitive: q.primitive, proven: q.proven }).raw;
  const dealtOf = (hitId, q, replaceIndex) => {
    const hit = result.hitList.find((h) => h.hitId === hitId);
    const raw = rawOf(q, replaceIndex);
    const p = hitPenetration({ profile: { table: weapon.pen }, dos, target: { halvePen: false, zoneViscous: false } });
    const hitSt = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged };
    return resolveArmourHit({ zone: hit.zone, raw, tb: q.tb, hit: hitSt, pieces: defender.armour, wearer: { isPC: defender.isPC } }).dealtTotal;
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
        candidates.push({ hitId, i,
          dealtGain: dealtOf(hitId, q[hitId], i) - dealtOf(hitId, q[hitId], null),
          rawGain: rawOf(q[hitId], i) - rawOf(q[hitId], null) });
      }
    }
  }
  // Выбор: наибольший прирост dealt, затем raw, затем более раннее попадание, затем меньший i
  let chosen = null;
  if (candidates.length) {
    const order = new Map(hitIds.map((id, k) => [id, k]));
    chosen = [...candidates].sort((a, b) =>
      (b.dealtGain - a.dealtGain) || (b.rawGain - a.rawGain)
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

const input = (over = {}) => ({ action: "standardAttack", distance: 0, aim: 0, braced: false,
  engagedWithTarget: false, engagedOther: false, otherModifier: 0, ...over });

// ===== Кейс 24: С, ДБ 50, Т, fullAuto, дистанция 100, бросок 14, braced false / true =====
const shooter50 = { ...shooter, ch: { ...shooter.ch, bs: 50 } };
const c24a = checkAttack({ attacker: shooter50, weapon: heavyStub, defender: target, input: input({ action: "fullAuto", distance: 100, braced: false }) });
show("кейс24a", c24a);
assert.deepEqual(c24a, { ok: false, code: "REQUIREMENT" });
const c24b = resolveAttack({ attacker: shooter50, weapon: heavyStub, defender: target, input: input({ action: "fullAuto", distance: 100, braced: true }), roll: 14, rng: () => 0.5 });
show("кейс24b", { modifiers: c24b.modifiers, target: c24b.target });
assert.deepEqual(c24b.modifiers, [{ source: "action", value: -10 }]);
assert.equal(c24b.target, 40);

// ===== Кейс 28: pcAndNamed — три атакующих =====
const result19 = { mode: "ranged", action: "standardAttack", aim: 0, dos: 4, hitList: [{ hitId: "h1", zone: "body" }] };
for (const [label, att, expectFury, expectRow] of [
  ["кейс28-npc-anon", { ...shooter, isPC: false, named: false }, false, null],
  ["кейс28-npc-named", { ...shooter, isPC: false, named: true }, true, 2],
  ["кейс28-pc", { ...shooter, isPC: true, named: false }, true, 2],
]) {
  const d = resolveDamage({ result: result19, weapon: lasgun, attacker: att, defender: target,
    hitIds: ["h1"], rolls: { h1: { dice: [10], critD10: 3 } }, furyScope: "pcAndNamed" });
  show(label, { dealt: d.hits[0].dealt, fury: d.hits[0].fury, write: d.hits[0].write,
    furyEffect: d.hits[0].furyEffect, woundsAfter: d.woundsAfter });
  assert.equal(d.hits[0].dealt, 6);
  assert.equal(d.hits[0].fury, expectFury);
  assert.equal(d.hits[0].write, 6);
  if (expectRow === null) assert.equal(d.hits[0].furyEffect, null);
  else assert.deepEqual(d.hits[0].furyEffect, { tableId: "table-8-8", row: expectRow });
}

// ===== Кейс 30: одна замена на атаку =====
const result7 = (() => {
  // пересоздаём результат кейса 7: С ДБ 50, А, fullAuto, дистанция 50, бросок 14, rng 0.1
  return resolveAttack({ attacker: shooter50, weapon: autogun, defender: target, input: input({ action: "fullAuto", distance: 50 }), roll: 14, rng: () => 0.1 });
})();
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

// ===== Кейс 31: замена грани 10 у к5 =====
const shooterWs70 = { ...shooter, ch: { ...shooter.ch, ws: 70 } };
const c31a = resolveAttack({ attacker: shooterWs70, weapon: dagger, defender: target,
  input: input({ engagedWithTarget: true }), roll: 14, rng: () => 0.5 });
show("кейс31-attack", { target: c31a.target, dos: c31a.dos, zone: c31a.hitList[0].zone });
assert.equal(c31a.target, 80);
assert.equal(c31a.dos, 7);
assert.equal(c31a.hitList[0].zone, "body");
const c31 = resolveDamage({ result: c31a, weapon: dagger, attacker: shooterWs70, defender: target,
  hitIds: ["h1"], rolls: { h1: { dice: [10], critD10: 5 } }, furyScope: "all" });
show("кейс31-damage", { replaceIndex: c31.hits[0].replaceIndex, raw: c31.hits[0].raw, dealt: c31.hits[0].dealt,
  fury: c31.hits[0].fury, write: c31.hits[0].write, critRoll: c31.hits[0].furyEffect?.row,
  furyEffect: c31.hits[0].furyEffect, woundsAfter: c31.woundsAfter });
assert.equal(c31.hits[0].replaceIndex, 0);
assert.equal(c31.hits[0].raw, 10);
assert.equal(c31.hits[0].dealt, 3);
assert.equal(c31.hits[0].fury, true);
assert.equal(c31.hits[0].write, 3);
assert.deepEqual(c31.hits[0].furyEffect, { tableId: "table-8-20", row: 3 });
assert.deepEqual(c31.woundsAfter, { max: 10, damage: 3, crit: 0 });

// ===== Кейс 33: Т′ semiAuto — REQUIREMENT до осечки =====
const c33a = checkAttack({ attacker: shooter50, weapon: heavyStubPrimed, defender: target, input: input({ action: "semiAuto", distance: 100, braced: false }) });
const c33b = checkAttack({ attacker: shooter50, weapon: { ...heavyStubPrimed, jammed: true }, defender: target, input: input({ action: "semiAuto", distance: 100, braced: false }) });
show("кейс33", { check: c33a, checkJammed: c33b });
assert.deepEqual(c33a, { ok: false, code: "REQUIREMENT" });
assert.deepEqual(c33b, { ok: false, code: "REQUIREMENT" });
const c33r = resolveAttack({ attacker: shooter50, weapon: heavyStubPrimed, defender: target, input: input({ action: "semiAuto", distance: 100, braced: false }), roll: 14, rng: () => 0.5 });
assert.deepEqual(c33r, { ok: false, code: "REQUIREMENT" });

// ===== Кейс 34: накопленный крит ≥ 10 =====
const target34 = { ...target, wounds: { max: 10, damage: 10, crit: 8 } };
const c34 = resolveDamage({ result: result19, weapon: lasgun, attacker: shooter, defender: target34,
  hitIds: ["h1"], rolls: { h1: { dice: [9], critD10: 1 } }, furyScope: "all" });
show("кейс34", { raw: c34.hits[0].raw, dealt: c34.hits[0].dealt, normal: c34.hits[0].normal,
  critAdded: c34.hits[0].critAdded, critEffect: c34.hits[0].critEffect, woundsAfter: c34.woundsAfter });
assert.equal(c34.hits[0].raw, 12);
assert.equal(c34.hits[0].dealt, 5);
assert.equal(c34.hits[0].normal, 0);
assert.equal(c34.hits[0].critAdded, 5);
assert.deepEqual(c34.woundsAfter, { max: 10, damage: 10, crit: 13 });
assert.deepEqual(c34.hits[0].critEffect, { tableId: "table-8-8", row: 10 });
// critText с меткой 10+
const table88 = (await import("./system/module/data/tables/table-8-8.mjs")).default;
const label = 10 >= 10 ? "10+" : String(10);
const row10plus = table88.rows.find((r) => r[0] === label);
console.log("кейс34 critText label:", label, "->", JSON.stringify(row10plus));
assert.ok(row10plus);

// ===== Кейс 35: резаный урон в ногу =====
const result35 = { mode: "melee", action: "standardAttack", aim: 0, dos: 2, hitList: [{ hitId: "h1", zone: "rightLeg" }] };
const target35 = { ...target, wounds: { max: 10, damage: 9, crit: 0 } };
const c35 = resolveDamage({ result: result35, weapon: sword, attacker: shooter, defender: target35,
  hitIds: ["h1"], rolls: { h1: { dice: [7], critD10: 1 } }, furyScope: "all" });
show("кейс35", { raw: c35.hits[0].raw, dealt: c35.hits[0].dealt, normal: c35.hits[0].normal,
  critAdded: c35.hits[0].critAdded, critEffect: c35.hits[0].critEffect, woundsAfter: c35.woundsAfter });
assert.equal(c35.hits[0].raw, 10);
assert.equal(c35.hits[0].dealt, 7);
assert.equal(c35.hits[0].normal, 1);
assert.equal(c35.hits[0].critAdded, 6);
assert.deepEqual(c35.hits[0].critEffect, { tableId: "table-8-22", row: 6 });
const table822 = (await import("./system/module/data/tables/table-8-22.mjs")).default;
const row6 = table822.rows.find((r) => r[0] === "6");
console.log("кейс35 critText:", table822.title, "->", JSON.stringify(row6[1].slice(0, 40) + "…"));
assert.equal(table822.title, "Таблица 8-22 «Эффекты резаного критического урона в ногу»");
assert.ok(row6);

// ===== Кейс 37: сверхъестественность в атаке =====
const shooterUnnBs3 = { ...shooter, unnatural: { ws: 0, bs: 3, ag: 0, t: 0 } };
const c37a = resolveAttack({ attacker: shooterUnnBs3, weapon: lasgun, defender: target, input: input({ distance: 50 }), roll: 14, rng: () => 0.5 });
const c37b = resolveAttack({ attacker: shooterUnnBs3, weapon: lasgun, defender: target, input: input({ distance: 50 }), roll: 60, rng: () => 0.5 });
show("кейс37", { a: { target: c37a.target, dos: c37a.dos }, b: { target: c37b.target, success: c37b.success, dof: c37b.dof } });
assert.equal(c37a.target, 45);
assert.equal(c37a.dos, 6);
assert.equal(c37b.target, 45);
assert.equal(c37b.success, false);
assert.equal(c37b.dof, 2);

// ===== Кейс 38: сверхъестественность в очереди =====
const shooterUnnBs2 = { ...shooter, ch: { ...shooter.ch, bs: 50 }, unnatural: { ws: 0, bs: 2, ag: 0, t: 0 } };
const c38a = resolveAttack({ attacker: shooterUnnBs2, weapon: autogun, defender: target, input: input({ action: "semiAuto", distance: 50 }), roll: 35, rng: () => 0.9 });
const c38b = resolveAttack({ attacker: { ...shooter, ch: { ...shooter.ch, bs: 50 } }, weapon: autogun, defender: target, input: input({ action: "semiAuto", distance: 50 }), roll: 35, rng: () => 0.9 });
show("кейс38", { withUnnatural: { dos: c38a.dos, hits: c38a.hits, zones: c38a.hitList.map((h) => h.zone) },
  without: { dos: c38b.dos, hits: c38b.hits } });
assert.equal(c38a.dos, 3);
assert.equal(c38a.hits, 2);
assert.deepEqual(c38a.hitList.map((h) => h.zone), ["body", "body"]);
assert.equal(c38b.dos, 2);
assert.equal(c38b.hits, 1);

// ===== Кейс 39: сверхъестественность в избегании =====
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
  // п. 2.5, шаг 5 карточки (снимок 210457bb)
  const X = defender.unnatural[choice.skill === "dodge" ? "ag" : "ws"];
  const test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos - 1 : 0 }, X);
  const a = applyEvasion(atk, def, choice, test);
  return { ok: true, skill: choice.skill, weaponId: choice.weaponId, target: et.value, modifiers: et.modifiers,
    roll, success: test.success, dos: test.dos, negatedIds: a.negatedIds, remainingIds: a.remainingIds };
}
const targetUnnAg2 = { ...target, unnatural: { ws: 0, bs: 0, ag: 2, t: 0 } };
const c39a = resolveEvasion({ result: result7, attackerId: shooter50.id, weaponId: autogun.id, defender: targetUnnAg2,
  engagedWithTarget: false, choice: { skill: "dodge" }, roll: 35 });
show("кейс39a", c39a);
assert.equal(c39a.target, 40);
assert.equal(c39a.dos, 2);
assert.deepEqual(c39a.negatedIds, ["h2", "h3"]);
assert.deepEqual(c39a.remainingIds, ["h1"]);
const c39b = resolveEvasion({ result: result7, attackerId: shooter50.id, weaponId: autogun.id, defender: targetUnnAg2,
  engagedWithTarget: false, choice: { skill: "dodge" }, roll: 41 });
show("кейс39b", c39b);
assert.equal(c39b.success, false);
assert.deepEqual(c39b.negatedIds, []);

// ===== Кейс 40: switchSide =====
function switchSide(result, hitId) {
  const idx = result.hitList.findIndex((h) => h.hitId === hitId);
  if (idx < 1) throw new RangeError("первое попадание не переключается");
  const zone = result.hitList[idx].zone;
  if (zone !== "rightArm" && zone !== "leftArm" && zone !== "rightLeg" && zone !== "leftLeg") {
    throw new RangeError("зона не рука/нога");
  }
  const sideOverride = {};
  for (let m = 2; m <= result.hitList.length; m++) {
    const z = result.hitList[m - 1].zone;
    if (z === "rightArm" || z === "leftArm" || z === "rightLeg" || z === "leftLeg") {
      sideOverride[m] = z.endsWith("right") ? "right" : "left";
    }
  }
  sideOverride[idx + 1] = sideOverride[idx + 1] === "left" ? "right" : "left";
  const zones = burstZones({ hits: result.hitList.length, first: result.hitList[0].zone, sideOverride });
  const hitList = result.hitList.map((h, i) => ({ hitId: h.hitId, zone: zones[i] }));
  return { ...result, hitList };
}
const before = JSON.stringify(result7.hitList);
const c40 = switchSide(result7, "h3");
show("кейс40", { zones: c40.hitList.map((h) => h.zone), hitIds: c40.hitList.map((h) => h.hitId),
  originalUnchanged: JSON.stringify(result7.hitList) === before });
assert.deepEqual(c40.hitList.map((h) => h.zone), ["body", "body", "rightArm"]);
assert.deepEqual(c40.hitList.map((h) => h.hitId), ["h1", "h2", "h3"]);
assert.equal(JSON.stringify(result7.hitList), before);
assert.throws(() => switchSide(result7, "h1"), RangeError);
assert.throws(() => switchSide(result7, "h2"), RangeError);

// ===== Дополнительная проверка формы п. 2.5, шаг 5: провал с dof ≥ 2 =====
// evasionTest выдаёт { success, dos, dof } (extra не выдаёт); форма карточки
// extra: t0.success ? t0.dos − 1 : 0 — при dof ≥ 2 бросает RangeError.
const t0 = evasionTest(40, 50); // провал, dof = 2
show("форма п.2.5 при dof 2", t0);
assert.throws(() => applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos - 1 : 0 }, 0), RangeError);

console.log("ALL PROBES OK");
```

## Ответ аналитика

Принято, вердикт PASS. Форма в п. 2.5, шаг 5 исправлена: `extra: t0.success ? t0.dos − 1 : t0.dof − 1`. Добавлен кейс 39а: провал уклонения на 2 ступени при `unnatural.ag 2` — `dof 2` без изменений, без `RangeError`.

По ревью Q-244 B1 изменился и вызов в п. 2.6: на проходе 1 для каждого кандидата вызывается `resolveFury` (с заменой и без), выбор идёт по приросту `write` (кейс 41). Сверка этих двух мест по диффу — Q-247.
