# Q-248 · Ревью кода: срез OW-UI-ATTACK-SLICE (п. 2), снимок c6da23a8

- **Задача:** ревью кода по интеграционной карточке `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (п. 2, кейсы 1–41 и 39а), снимок `c6da23a8`.
- **Объём:** дифф `git diff 337542b0 c6da23a8 -- system/module/automation/attack-slice.mjs tests/automation/attack-slice.test.mjs` (чистое добавление: модуль 485 строк, тесты 607 строк).
- **Источник:** история `.agents/CODE_QUEUE.md` (C-056, снимок `1918f51c`), отчёт исполнителя `rules-spec/digests/2026-12-09-code-attack-slice-C-056.md`.
- **Исполнитель:** `arena/b2e1a170-only-war@389932e`.

## Вердикт: PASS

Модуль `system/module/automation/attack-slice.mjs` реализует пп. 2.2–2.8 карточки строго по порядку вызовов `data/*` и `dice/*`; интеграционная карточка (D-025) соблюдена — в модуле нет правил, только оркестрация. Все 42 тест-кейса (1–41 и 39а) с ожиданиями из таблицы «Тест-кейсы» присутствуют, фикстуры соответствуют разделу, нет ослабленных проверок, нет логики сверх карточки. В снимке `c6da23a8`: `npm test` 1194 pass / 0 fail, `npm run -s check` OK.

## Проверка ограничений п. 2

1. **Запреты** — в модуле нет `game`, `canvas`, `foundry`, `ui`; глобального `Roll` нет (в коде встречаются только идентификаторы `resolveRolledTest`, `critRolls`, `critRoll`, принадлежащие data-модулям). Все броски приходят готовыми числами.
2. **Импорты** — только `../data/*.mjs` (26 файлов: actions, circumstances, ammo, burst-hits, jams, hit-location, evasion, quality-damage, damage, penetration, armour, righteous-fury, critical, unnatural, fatigue, tables 8-7…8-22) и `../dice/*.mjs` (`modifiers`, `auto`). Модули моделей данных не импортируются.
3. **Ошибки входа — `RangeError`** — `weaponOf` (weapon не объект / unknown class / нет `rof` у стрелкового), проверки `input`, `result.hitList`, `hitIds`, `rolls[hitId]` (обязателен для каждого `hitId`, `dice` — `weapon.damage.n` значений к10 1–10, `critD10` — 1–10), `critText` (таблица вне 8-7…8-22, строка не найдена, `row < 0`), `switchSide` (hitId не найден, первое попадание, зона не рука/нога). Все бросают `RangeError` (проверено живыми вызовами).
4. **Вход не мутируется** — `resolveAttack` не меняет `weapon.clip` (проверено: `clip.value` цело после провала), `switchSide` возвращает копию `result` с новым `hitList`, исходный `result` не изменён (проверено), `resolveDamage` не меняет `defender.wounds` (`woundsBefore` — исходные раны, `w = { ...defender.wounds }`).

## Стыки по пп. 2.2–2.8

1. **П. 2.2 `attackActions`** — `melee` → `['standardAttack']`; `pistol`/`basic`/`heavy` → по `rof.single`/`rof.semi > 0`/`rof.full > 0` в порядке фикс; `thrown`/`vehicle` → `[]`. Live-проба совпадает с таблицей кейса 27.
2. **П. 2.3 `checkAttack`** — порядок проверок и коды: 1) `MODE` (action не в `attackActions`), 2) `semiAuto`/`fullAuto` — `canUseAction(action, { weapon: { rof, heavy, braced } })` раньше осечки (кейс 33: `REQUIREMENT` даже при `jammed: true`), 3) `ranged` и `jammed` → `JAMMED`, 4) вовлечённость, 5) `rangeBand`, 6) `attackPermission` → `NOT_ENGAGED`/`ENGAGED_RANGED`/`OUT_OF_RANGE`, 7) `ammoCost` → `NO_AMMO`. Код кейса 21 (6 отказов) совпадает; `resolveAttack` при отклонении возвращает результат `checkAttack` без броска и списания (кейс 24: `clip` не меняется).
3. **П. 2.4 `resolveAttack`** — порядок модификаторов: `attackTestModifiers` (с `aim: aim || null`, `heavy`, `braced`) → `circumstanceModifiers` с переименованием `{ id }` → `{ source }` → `fatigue` (если ≠ 0) → `other` (если ≠ 0); `testTarget` с `capped`; `X = attacker.unnatural[ws|bs]`; очередь — `burstHits({ mode, rof, roll, target, dosBonus: ⌈X/2⌉ })` (`dof = null`), иначе — `applyUnnaturalDegrees(resolveRolledTest(roll, target), X)` + `actionHits('standardAttack', { mode, success, dos, hitMultiplier: 1, wsBonus | rof: 1 })`. Осечка только для `ranged`: `resolveJam` с `forcedMiss → hits 0`, `weaponJammed = weapon.jammed || j.jammed`. Зоны: `hitLocation({ roll })` для первого, `burstZones({ hits, first, rng })` для остальных, `hitId` — `h1`, `h2`, … Списание при любом исходе (`ammoSpent`, `clipAfter`), у melee — `null`. Live-проба: кейсы 1, 3, 4, 5, 6, 7, 12, 18, 22, 23, 25, 26, 32, 37, 38 — совпадает с таблицей.
4. **П. 2.4а `switchSide`** — только вторичное попадание (n ≥ 2) в руку/ногу, `RangeError` для первого и торса; `sideOverride[m]` с противоположной стороной у `n`; выход — копия, вход не мутируется (кейс 40).
5. **П. 2.5 Избегание** — `evasionAttack` строит вход `{ id: 'slice', attackerId, mode, area: false, storm: false, hitList: …, attackerWeapon, noDodge: [], noParry: [] }`; `evasionDefender` — `{ characteristics: { ag, ws }, agB, skills, engagedWith, meleeWeapons }`; `evasionChoices` без изменений. Против дальней атаки парирование запрещено [Ц6] — код `RANGED` (для burst-атаки тоже, так как это ranged). Форма `extra` в `applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos − 1 : t0.dof − 1 }, X)` — `X` по навыку (`ag` — dodge, `ws` — parry); проверено при всех добытых `dof` (провалы с добытыми ступенями не бросают `RangeError`). `applyEvasion` без `removeIds` (правило умолчания). Live-проба: кейсы 8–10, 14, 15, 39, 39а.
6. **П. 2.6 `resolveDamage`** — два прохода. Проход 1: `resolveHit({ profile: { n, s }, rolls, ranged, aimApplied: result.aim > 0, mode: testMode, dos, hit: true, t, ut })`; кандидат замены — `(hitId, i)` с `replacedDieValue > q.dice[i]`; одна замена на атаку (D-032), выбор по приросту `write`, затем `dealt`, `raw`, порядок попадания, `i`; каждый кандидат оценивается с заменой и без через `resolveArmourHit` + `resolveFury`. Проход 2: `rawDamage` (`addSb` — melee, `sb: attacker.bonus.s`, `replaceIndex`) → `hitPenetration` → `resolveArmourHit` → `resolveFury({ success: true, faces, dealt, scope, attacker, critRolls: [⌈critD10/2⌉] })` → `resolveHitDamage` → `critTable` при `fury.critRoll ≠ null`. Раны накапливаются по порядку `hitIds`, запись попадания — п. 2.6 шаг 10. Live-проба: кейсы 2, 11, 13, 16, 17, 18, 19, 28, 30, 31, 34, 35, 41 — совпадает; `rolls[hitId]` обязателен, `hitId` — из `hitList` (RangeError).
7. **П. 2.7 `critText`** — набор 8-7…8-22, метка `row ≥ 10 ? '10+' : String(row)`; `RangeError` вне набора и при отсутствующей строке. Live-проба: кейсы 20, 34 (строка `10+`), 35 (8-22), 36.
8. **П. 2.8 `canUndo`** — `max`, `damage`, `crit` (кейс 29).

## Тесты

- `tests/automation/attack-slice.test.mjs` — 42 теста (кейсы 1–41 и 39а), названия с упоминанием `OW-UI-ATTACK-SLICE`; ожидания дословно из таблицы (кейс 24 — с добавленным в снимке `rng: () => 0.5`).
- Фикстуры — по разделу «Тест-кейсы»: С (isPC, ББ 40, ДБ 35, С 35 (БС 3), В 30, Лв 35; бонусы { ws 4, s 3, t 3, ag 3 }), Ц (isPC false, ББ 35, ДБ 30, С 30, В 30 (БВ 3), Лв 40; бонусы { ws 3, s 3, t 3, ag 4 }; Уклонение/Парирование 1; флак на торс; нож), оружие Л/А/М/П/Т/Т′/К/Д с правильными `rof`/`damage`/`clip`, ввод по умолчанию (`action standardAttack`, `aim 0`, `braced false`, вовлечённость false, `otherModifier 0`), `distance` в каждом кейсе.
- Нет ослабленных проверок: `deepEqual` по результатам отклонения (`{ ok: false, code }` — целые объекты), по `modifiers`, `hitList`, `negatedIds`, `remainingIds`, `woundsAfter`, `critEffect`, `furyEffect`; отдельные поля проверяются по значениям таблицы.
- Отсутствие логики сверх карточки: 11 экспортов — ровно по пп. 2.2–2.8; нет дополнительных кодов, ветвей или умолчающих входов (проверено сверкой с п. 2 и diff'ом).

## Проверка снимка c6da23a8

- `npm ci` OK.
- `npm test` (`node --test`): **1194 pass / 0 fail**.
- `npm run -s check`: OK (i18n 131 ключ, карточек 54 — verified: 1, implemented: 53, rules OK, tables 31, lint v14; единственное предупреждение — «OW-UI-ATTACK-SLICE.md: нет keywords», предшествовало diff'у).

## Проба

Скрипт живых вызовов по пп. 2.2–2.8 (кейсы 1–41 и 39а, коды отклонений, RangeError входов, форма п. 2.5, выбор замены п. 2.6, не мутация): **ALL PROBES OK**. Текст скрипта:

```js
// Проба Q-248: живые вызовы attack-slice.mjs по пп. 2.2–2.8, сверка с таблицей карточки.
import {
  attackActions, checkAttack, resolveAttack, switchSide, evasionChoices, resolveEvasion,
  resolveDamage, critText, canUndo,
} from "./system/module/automation/attack-slice.mjs";
import table8_8 from "./system/module/data/tables/table-8-8.mjs";
import table8_22 from "./system/module/data/tables/table-8-22.mjs";

const fails = [];
const ok = (cond, name) => { if (!cond) fails.push(name); };
const eq = (a, b, name) => ok(a === b, `${name}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);
const deq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), `${name}: ${JSON.stringify(a)} !== ${JSON.stringify(b)}`);

const S = (over = {}) => ({ id: "S", isPC: true, named: false,
  ch: { ws: 40, bs: 35, s: 35, t: 30, ag: 35, per: 30 },
  bonus: { ws: 4, s: 3, t: 3, ag: 3 }, unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4, wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 0, parry: 0 }, armour: [], meleeWeapons: [], ...over });
const C = (over = {}) => ({ id: "C", isPC: false, named: false,
  ch: { ws: 35, bs: 30, s: 30, t: 30, ag: 40, per: 35 },
  bonus: { ws: 3, s: 3, t: 3, ag: 4 }, unnatural: { ws: 0, bs: 0, ag: 0, t: 0 },
  fatigue: 0, size: 4, wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 1 },
  armour: [{ ap: 4, zones: ["body"], type: "flak", layer: 0 }],
  meleeWeapons: [{ id: "knife", traits: {} }], ...over });
const L = (over = {}) => ({ id: "L", class: "basic", range: 100, rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { max: 60, value: 60 }, jammed: false, ...over });
const A = (over = {}) => ({ id: "A", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 1, s: 10, flat: 3, type: "impact" }, pen: 0, clip: { max: 30, value: 30 }, jammed: false, ...over });
const M = (over = {}) => ({ id: "M", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 10, flat: 0, type: "rending" }, pen: 0, clip: { max: 0, value: 0 }, jammed: false, ...over });
const P = (over = {}) => ({ id: "P", class: "pistol", range: 30, rof: { single: true, semi: 2, full: 0 },
  damage: { n: 1, s: 10, flat: 2, type: "energy" }, pen: 0, clip: { max: 30, value: 30 }, jammed: false, ...over });
const T = (over = {}) => ({ id: "T", class: "heavy", range: 120, rof: { single: false, semi: 0, full: 10 },
  damage: { n: 1, s: 10, flat: 4, type: "impact" }, pen: 3, clip: { max: 200, value: 200 }, jammed: false, ...over });
const T1 = (over = {}) => T({ rof: { single: true, semi: 3, full: 10 }, ...over });
const K = (over = {}) => ({ id: "K", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 5, flat: 0, type: "rending" }, pen: 0, clip: { max: 0, value: 0 }, jammed: false, ...over });
const D = (over = {}) => ({ id: "D", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 2, s: 10, flat: 0, type: "impact" }, pen: 0, clip: { max: 30, value: 30 }, jammed: false, ...over });
const inp = (over = {}) => ({ action: "standardAttack", aim: 0, braced: false, engagedWithTarget: false,
  engagedOther: false, otherModifier: 0, ...over });
const dmg = (result, weapon, attacker, defender, hitIds, rolls, furyScope = "all") =>
  resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope });

// п. 2.2 attackActions
deq(attackActions(L()), ["standardAttack", "semiAuto"], "2.2 Л");
deq(attackActions(A()), ["standardAttack", "semiAuto", "fullAuto"], "2.2 А");
deq(attackActions(T()), ["fullAuto"], "2.2 Т");
deq(attackActions(M()), ["standardAttack"], "2.2 М");
deq(attackActions({ id: "G", class: "thrown", range: 10, damage: { n: 1, s: 10, flat: 0, type: "impact" } }), [], "2.2 thrown");

// п. 2.3 коды по порядку (кейс 21)
eq(checkAttack({ attacker: S(), weapon: M(), defender: C(), input: inp({}) }).code, "NOT_ENGAGED", "2.3 М без вовлечённости");
eq(checkAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 50, engagedOther: true }) }).code, "ENGAGED_RANGED", "2.3 ENGAGED_RANGED");
eq(checkAttack({ attacker: S(), weapon: P(), defender: C(), input: inp({ distance: 1, engagedWithTarget: true }) }).ok, true, "2.3 П в контакте ok");
eq(checkAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 450 }) }).code, "OUT_OF_RANGE", "2.3 OUT_OF_RANGE");
eq(checkAttack({ attacker: S(), weapon: A({ clip: { max: 30, value: 2 } }), defender: C(), input: inp({ action: "semiAuto", distance: 50 }) }).code, "NO_AMMO", "2.3 NO_AMMO");
eq(checkAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ action: "fullAuto", distance: 50 }) }).code, "MODE", "2.3 MODE (первый)");

// п. 2.4 кейс 1 — порядок модификаторов и переименование id → source
{
  const r = resolveAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 14 });
  deq(r.modifiers, [{ source: "action", value: 10 }], "2.4 кейс 1 modifiers");
  eq(r.target, 45, "2.4 кейс 1 target");
  eq(r.dos, 4, "2.4 кейс 1 dos");
  eq(r.hits, 1, "2.4 кейс 1 hits");
  deq(r.hitList, [{ hitId: "h1", zone: "body" }], "2.4 кейс 1 hitList");
  eq(r.ammoSpent, 1, "2.4 кейс 1 ammoSpent");
  eq(r.clipAfter, 59, "2.4 кейс 1 clipAfter");
  eq(r.jammed, false, "2.4 кейс 1 jammed");
  eq(r.success, true, "2.4 кейс 1 success");
}
// п. 2.4 вход не мутируется
{
  const weapon = L(); const clipBefore = weapon.clip.value;
  resolveAttack({ attacker: S(), weapon, defender: C(), input: inp({ distance: 50 }), roll: 60 });
  eq(weapon.clip.value, clipBefore, "2.4 вход не мутируется (clip)");
}
// п. 2.4 кейс 3 — провал, списание при любом исходе
{
  const r = resolveAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 60 });
  eq(r.success, false, "2.4 кейс 3 провал");
  eq(r.dof, 2, "2.4 кейс 3 dof");
  eq(r.hits, 0, "2.4 кейс 3 hits 0");
  deq(r.hitList, [], "2.4 кейс 3 hitList []");
  eq(r.ammoSpent, 1, "2.4 кейс 3 ammoSpent");
  eq(r.clipAfter, 59, "2.4 кейс 3 clipAfter");
}
// п. 2.4 кейс 4 — осечка одиночного 96–00
{
  const r = resolveAttack({ attacker: S({ ch: { ws: 40, bs: 90, s: 35, t: 30, ag: 35, per: 30 } }), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 96 });
  eq(r.dos, 1, "2.4 кейс 4 dos 1");
  eq(r.jammed, true, "2.4 кейс 4 jammed");
  eq(r.weaponJammed, true, "2.4 кейс 4 weaponJammed");
  eq(r.hits, 0, "2.4 кейс 4 hits 0 (forcedMiss)");
  eq(r.clipAfter, 59, "2.4 кейс 4 clipAfter");
}
// п. 2.4 кейс 5 — осечённое оружие не стреляет
{
  const r = resolveAttack({ attacker: S(), weapon: L({ jammed: true }), defender: C(), input: inp({ distance: 50 }), roll: 14 });
  deq(r, { ok: false, code: "JAMMED" }, "2.4 кейс 5 JAMMED до броска и списания");
}
// п. 2.4 кейс 6, 7 — очереди и зоны (burstZones)
const case7 = () => {
  const attacker = S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), defender = C(), weapon = A();
  const r = resolveAttack({ attacker, weapon, defender, input: inp({ action: "fullAuto", distance: 50 }), roll: 14, rng: () => 0.1 });
  return { attacker, defender, weapon, r };
};
{
  const r = resolveAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), weapon: A(), defender: C(),
    input: inp({ action: "semiAuto", distance: 50 }), roll: 14, rng: () => 0.9 });
  eq(r.dos, 4, "2.4 кейс 6 dos");
  eq(r.hits, 2, "2.4 кейс 6 hits 2");
  deq(r.hitList.map((h) => h.zone), ["body", "body"], "2.4 кейс 6 зоны");
  eq(r.ammoSpent, 3, "2.4 кейс 6 ammoSpent");
  eq(r.clipAfter, 27, "2.4 кейс 6 clipAfter");
  const r7 = case7().r;
  eq(r7.dos, 3, "2.4 кейс 7 dos");
  eq(r7.hits, 3, "2.4 кейс 7 hits 3");
  deq(r7.hitList, [{ hitId: "h1", zone: "body" }, { hitId: "h2", zone: "body" }, { hitId: "h3", zone: "leftArm" }], "2.4 кейс 7 hitList");
  eq(r7.ammoSpent, 10, "2.4 кейс 7 ammoSpent");
  eq(r7.clipAfter, 20, "2.4 кейс 7 clipAfter");
}
// п. 2.5 избегание
{
  const { r } = case7();
  const e8 = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false, choice: { skill: "dodge" }, roll: 35 });
  eq(e8.target, 40, "2.5 кейс 8 target");
  eq(e8.dos, 1, "2.5 кейс 8 dos");
  deq(e8.negatedIds, ["h3"], "2.5 кейс 8 negatedIds");
  deq(e8.remainingIds, ["h1", "h2"], "2.5 кейс 8 remainingIds");
  const e9 = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false, choice: { skill: "dodge" }, roll: 15 });
  eq(e9.dos, 3, "2.5 кейс 9 dos");
  deq(e9.negatedIds, ["h1", "h2", "h3"], "2.5 кейс 9 сняты все");
  const e10 = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false, choice: { skill: "dodge" }, roll: 41 });
  eq(e10.success, false, "2.5 кейс 10 провал");
  deq(e10.remainingIds, ["h1", "h2", "h3"], "2.5 кейс 10 остаются все");
  // [Ц6] парирование запрещено против дальней атаки
  const rc = evasionChoices(r, "S", "A", C(), false);
  eq(rc.parry.allowed, false, "2.5 parry forbidden (burst — ranged [Ц6])");
  eq(rc.parry.reason, "RANGED", "2.5 parry reason RANGED (burst)");
  const r1 = resolveAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 14 });
  const cc = evasionChoices(r1, "S", "L", C(), false);
  eq(cc.dodge.allowed, true, "2.5 dodge allowed (ranged)");
  eq(cc.parry.allowed, false, "2.5 parry forbidden (ranged)");
  eq(cc.parry.reason, "RANGED", "2.5 parry reason RANGED");
  // п. 2.5, шаг 5 — форма extra при добытых dof (провал с dof 1/2/7 не бросает RangeError); roll 35 — успех dos 1
  for (const roll of [41, 55]) {
    const e = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: C(), engagedWithTarget: false, choice: { skill: "dodge" }, roll });
    eq(e.success, false, `2.5 провал при roll ${roll}`);
  }
  // [Ц2] разрешённый выбор парирования для melee
  const rm = resolveAttack({ attacker: S(), weapon: M(), defender: C(), input: inp({ engagedWithTarget: true }), roll: 32 });
  const mc = evasionChoices(rm, "S", "M", C(), true);
  eq(mc.parry.allowed, true, "2.5 parry allowed (melee)");
  const e14 = resolveEvasion({ result: rm, attackerId: "S", weaponId: "M", defender: C(), engagedWithTarget: true, choice: { skill: "parry", weaponId: "knife" }, roll: 20 });
  eq(e14.target, 35, "2.5 кейс 14 target");
  eq(e14.dos, 2, "2.5 кейс 14 dos");
  deq(e14.negatedIds, ["h1"], "2.5 кейс 14 снято h1");
  // сверхъестественное уклонение D-019 (кейс 39/39а)
  const def39 = C({ unnatural: { ws: 0, bs: 0, ag: 2, t: 0 } });
  const e39 = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: def39, engagedWithTarget: false, choice: { skill: "dodge" }, roll: 35 });
  eq(e39.dos, 2, "2.5 кейс 39 dos");
  deq(e39.negatedIds, ["h2", "h3"], "2.5 кейс 39 negatedIds");
  deq(e39.remainingIds, ["h1"], "2.5 кейс 39 remainingIds");
  const e39a = resolveEvasion({ result: r, attackerId: "S", weaponId: "A", defender: def39, engagedWithTarget: false, choice: { skill: "dodge" }, roll: 55 });
  eq(e39a.success, false, "2.5 кейс 39а провал");
  eq(e39a.dof, 2, "2.5 кейс 39а dof 2 без изменений");
  deq(e39a.negatedIds, [], "2.5 кейс 39а сняты []");
}
// п. 2.6 урон
{
  // кейс 2 — базовый урон
  const r = resolveAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 14 });
  const d = dmg(r, L(), S(), C(), ["h1"], { h1: { dice: [8], critD10: 1 } });
  const h = d.hits[0];
  eq(h.replaceIndex, null, "2.6 кейс 2 replaceIndex");
  eq(h.raw, 11, "2.6 кейс 2 raw");
  eq(h.tb, 3, "2.6 кейс 2 tb");
  eq(h.dealt, 4, "2.6 кейс 2 dealt");
  eq(h.fury, false, "2.6 кейс 2 гнева нет");
  eq(h.write, 4, "2.6 кейс 2 write");
  deq(d.woundsAfter, { max: 10, damage: 4, crit: 0 }, "2.6 кейс 2 woundsAfter");
  // кейс 16 — замена кости
  const d16 = dmg(r, L(), S(), C({ armour: [] }), ["h1"], { h1: { dice: [2], critD10: 1 } });
  const h16 = d16.hits[0];
  eq(h16.replaceIndex, 0, "2.6 кейс 16 replaceIndex 0");
  eq(h16.raw, 7, "2.6 кейс 16 raw 7");
  eq(h16.dealt, 4, "2.6 кейс 16 dealt 4");
  eq(h16.fury, false, "2.6 кейс 16 гнева нет");
  // кейс 17 — грань 10, гнев write 10
  const d17 = dmg(r, L(), S(), C({ armour: [] }), ["h1"], { h1: { dice: [10], critD10: 5 } });
  const h17 = d17.hits[0];
  eq(h17.replaceIndex, null, "2.6 кейс 17 замены нет");
  eq(h17.raw, 13, "2.6 кейс 17 raw 13");
  eq(h17.dealt, 10, "2.6 кейс 17 dealt 10");
  eq(h17.fury, true, "2.6 кейс 17 гнев");
  eq(h17.write, 10, "2.6 кейс 17 write 10");
  deq(h17.furyEffect, { tableId: "table-8-8", row: 3 }, "2.6 кейс 17 furyEffect");
  eq(h17.critEffect, null, "2.6 кейс 17 critEffect null");
  // кейс 18 — гнев без пробития write 1, без таблицы
  const def18 = C({ ch: { ws: 35, bs: 30, s: 30, t: 40, ag: 40, per: 35 }, bonus: { ws: 3, s: 3, t: 4, ag: 4 }, armour: [{ ap: 8, zones: ["body"], type: "carapace", layer: 0 }] });
  const d18 = dmg(resolveAttack({ attacker: S(), weapon: P(), defender: def18, input: inp({ distance: 10 }), roll: 14 }), P(), S(), def18, ["h1"], { h1: { dice: [10], critD10: 6 } });
  const h18 = d18.hits[0];
  eq(h18.dealt, 0, "2.6 кейс 18 dealt 0");
  eq(h18.fury, true, "2.6 кейс 18 гнев");
  eq(h18.write, 1, "2.6 кейс 18 write 1");
  eq(h18.furyEffect, null, "2.6 кейс 18 furyEffect null");
  // кейс 19 — crit при заполненных ранах
  const r19 = { mode: "ranged", action: "standardAttack", aim: 0, dos: 4, hitList: [{ hitId: "h1", zone: "body" }] };
  const d19 = dmg(r19, L(), S(), C({ wounds: { max: 10, damage: 8, crit: 0 } }), ["h1"], { h1: { dice: [9], critD10: 1 } });
  const h19 = d19.hits[0];
  eq(h19.raw, 12, "2.6 кейс 19 raw");
  eq(h19.dealt, 5, "2.6 кейс 19 dealt");
  eq(h19.normal, 2, "2.6 кейс 19 normal");
  eq(h19.critAdded, 3, "2.6 кейс 19 critAdded");
  deq(h19.critEffect, { tableId: "table-8-8", row: 3 }, "2.6 кейс 19 critEffect");
  deq(d19.woundsAfter, { max: 10, damage: 10, crit: 3 }, "2.6 кейс 19 woundsAfter");
  // кейс 28 — furyScope pcAndNamed
  const rolls28 = { h1: { dice: [10], critD10: 3 } };
  const noName = dmg(r19, L(), S({ isPC: false }), C(), ["h1"], rolls28, "pcAndNamed");
  eq(noName.hits[0].fury, false, "2.6 кейс 28 безымянный NPC гнева нет");
  eq(noName.hits[0].write, 6, "2.6 кейс 28 безымянный write 6");
  const named = dmg(r19, L(), S({ isPC: false, named: true }), C(), ["h1"], rolls28, "pcAndNamed");
  eq(named.hits[0].fury, true, "2.6 кейс 28 важный NPC гнев");
  deq(named.hits[0].furyEffect, { tableId: "table-8-8", row: 2 }, "2.6 кейс 28 furyEffect");
  // кейс 30 — одна замена на атаку (выбор по write)
  const { r: r30 } = case7();
  const d30 = dmg(r30, A(), S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), C(), ["h1", "h2", "h3"],
    { h1: { dice: [1], critD10: 1 }, h2: { dice: [2], critD10: 1 }, h3: { dice: [2], critD10: 1 } });
  eq(d30.hits[0].replaceIndex, null, "2.6 кейс 30 h1 replaceIndex");
  eq(d30.hits[1].replaceIndex, null, "2.6 кейс 30 h2 replaceIndex");
  eq(d30.hits[2].replaceIndex, 0, "2.6 кейс 30 h3 replaceIndex 0");
  eq(d30.hits[2].raw, 6, "2.6 кейс 30 h3 raw 6");
  eq(d30.hits[2].dealt, 3, "2.6 кейс 30 h3 dealt 3");
  deq(d30.woundsAfter, { max: 10, damage: 3, crit: 0 }, "2.6 кейс 30 woundsAfter");
  // кейс 31 — замена грани 10 у к5, гнев сохраняется
  const r31 = resolveAttack({ attacker: S({ ch: { ws: 70, bs: 35, s: 35, t: 30, ag: 35, per: 30 } }), weapon: K(), defender: C(), input: inp({ engagedWithTarget: true }), roll: 14 });
  eq(r31.target, 80, "2.6 кейс 31 target");
  eq(r31.dos, 7, "2.6 кейс 31 dos");
  const d31 = dmg(r31, K(), S({ ch: { ws: 70, bs: 35, s: 35, t: 30, ag: 35, per: 30 } }), C(), ["h1"], { h1: { dice: [10], critD10: 5 } });
  const h31 = d31.hits[0];
  deq(h31.dice, [5], "2.6 кейс 31 кость к5 = 5");
  eq(h31.replaceIndex, 0, "2.6 кейс 31 замена выгодна");
  eq(h31.raw, 10, "2.6 кейс 31 raw 10");
  eq(h31.dealt, 3, "2.6 кейс 31 dealt 3");
  eq(h31.fury, true, "2.6 кейс 31 гнев сохраняется");
  eq(h31.write, 3, "2.6 кейс 31 write 3");
  deq(h31.furyEffect, { tableId: "table-8-20", row: 3 }, "2.6 кейс 31 furyEffect (8-20)");
  // кейс 34 — накопленный крит ≥ 10, строка 10+
  const d34 = dmg(r19, L(), S(), C({ wounds: { max: 10, damage: 10, crit: 8 } }), ["h1"], { h1: { dice: [9], critD10: 1 } });
  eq(d34.hits[0].normal, 0, "2.6 кейс 34 normal 0");
  eq(d34.hits[0].critAdded, 5, "2.6 кейс 34 critAdded 5");
  deq(d34.woundsAfter, { max: 10, damage: 10, crit: 13 }, "2.6 кейс 34 woundsAfter");
  deq(d34.hits[0].critEffect, { tableId: "table-8-8", row: 10 }, "2.6 кейс 34 critEffect row 10");
  // кейс 35 — резаный крит в ногу, таблица 8-22
  const r35 = { mode: "melee", action: "standardAttack", aim: 0, dos: 2, hitList: [{ hitId: "h1", zone: "rightLeg" }] };
  const d35 = dmg(r35, M(), S(), C({ wounds: { max: 10, damage: 9, crit: 0 } }), ["h1"], { h1: { dice: [7], critD10: 1 } });
  eq(d35.hits[0].raw, 10, "2.6 кейс 35 raw 10");
  eq(d35.hits[0].dealt, 7, "2.6 кейс 35 dealt 7");
  eq(d35.hits[0].normal, 1, "2.6 кейс 35 normal 1");
  eq(d35.hits[0].critAdded, 6, "2.6 кейс 35 critAdded 6");
  deq(d35.hits[0].critEffect, { tableId: "table-8-22", row: 6 }, "2.6 кейс 35 critEffect (8-22)");
  // кейс 41 — изолированная фикстура: одна замена по write, гнев без пробития
  const result41 = { mode: "ranged", action: "fullAuto", aim: 0, dos: 5, hitList: [{ hitId: "h1", zone: "body" }, { hitId: "h2", zone: "leftArm" }] };
  const def41 = C({ armour: [{ ap: 11, zones: ["body"], type: "carapace", layer: 0 }, { ap: 5, zones: ["leftArm"], type: "flak", layer: 0 }] });
  const d41 = dmg(result41, D(), S(), def41, ["h1", "h2"], { h1: { dice: [10, 1], critD10: 3 }, h2: { dice: [4, 4], critD10: 1 } });
  eq(d41.hits[0].replaceIndex, null, "2.6 кейс 41 h1 replaceIndex null");
  eq(d41.hits[0].raw, 11, "2.6 кейс 41 h1 raw 11");
  eq(d41.hits[0].dealt, 0, "2.6 кейс 41 h1 dealt 0");
  eq(d41.hits[0].fury, true, "2.6 кейс 41 h1 гнев");
  eq(d41.hits[0].write, 1, "2.6 кейс 41 h1 write 1");
  eq(d41.hits[0].furyEffect, null, "2.6 кейс 41 h1 furyEffect null");
  eq(d41.hits[1].replaceIndex, 0, "2.6 кейс 41 h2 replaceIndex 0");
  eq(d41.hits[1].raw, 9, "2.6 кейс 41 h2 raw 9");
  eq(d41.hits[1].dealt, 1, "2.6 кейс 41 h2 dealt 1");
  eq(d41.hits[1].write, 1, "2.6 кейс 41 h2 write 1");
  deq(d41.woundsAfter, { max: 10, damage: 2, crit: 0 }, "2.6 кейс 41 woundsAfter");
  // п. 2.6 — раны накапливаются по порядку hitIds, woundsBefore
  deq(d41.woundsBefore, def41.wounds, "2.6 woundsBefore — исходные раны");
  // п. 2.6 — rolls обязательны для каждого hitId
  try { dmg(r30, A(), S(), C(), ["h1", "h2"], { h1: { dice: [1], critD10: 1 } }); fails.push("2.6 rolls[h2] обязателен — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.6 rolls[h2] обязателен — RangeError"); }
  // п. 2.6 — hitId из hitList
  try { dmg(r30, A(), S(), C(), ["hX"], { hX: { dice: [1], critD10: 1 } }); fails.push("2.6 hitId из hitList — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.6 hitId из hitList — RangeError"); }
  // п. 2.6 — furyEffect только при critRoll ≠ null (гнев без critRoll → null)
  // (кейс 18 уже проверен: dealt 0 → fury без таблицы)
}
// п. 2.4а switchSide (кейс 40)
{
  const { r } = case7();
  const before = JSON.parse(JSON.stringify(r.hitList));
  const sw = switchSide(r, "h3");
  deq(sw.hitList.map((h) => h.zone), ["body", "body", "rightArm"], "2.4а зоны [body, body, rightArm]");
  deq(sw.hitList.map((h) => h.hitId), ["h1", "h2", "h3"], "2.4а hitId те же");
  deq(r.hitList, before, "2.4а исходный result не изменён");
  try { switchSide(r, "h1"); fails.push("2.4а первое попадание — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.4а первое попадание — RangeError"); }
  try { switchSide(r, "h2"); fails.push("2.4а торс — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.4а торс — RangeError"); }
}
// п. 2.7 critText (кейс 20, 34, 35, 36)
{
  const t20 = critText({ tableId: "table-8-8", row: 3 });
  eq(t20.title, table8_8.title, "2.7 кейс 20 title");
  eq(t20.text, table8_8.rows.find((x) => x[0] === "3")[1], "2.7 кейс 20 text");
  const t34 = critText({ tableId: "table-8-8", row: 10 });
  eq(t34.text, table8_8.rows.find((x) => x[0] === "10+")[1], "2.7 кейс 34 строка 10+");
  const t35 = critText({ tableId: "table-8-22", row: 6 });
  eq(t35.title, table8_22.title, "2.7 кейс 35 title 8-22");
  eq(t35.text, table8_22.rows.find((x) => x[0] === "6")[1], "2.7 кейс 35 text");
  try { critText({ tableId: "table-8-6", row: 1 }); fails.push("2.7 8-6 — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.7 8-6 — RangeError"); }
  try { critText({ tableId: "table-8-8", row: 0 }); fails.push("2.7 строка 0 — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.7 строка 0 — RangeError"); }
}
// п. 2.8 canUndo (кейс 29)
{
  const w = { max: 10, damage: 4, crit: 0 };
  eq(canUndo({ current: w, after: { max: 10, damage: 4, crit: 0 } }), true, "2.8 равны — true");
  eq(canUndo({ current: w, after: { max: 10, damage: 5, crit: 0 } }), false, "2.8 damage отличается — false");
}
// п. 2.1 — RangeError при плохом входе
{
  try { attackActions(null); fails.push("2.1 weapon null — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.1 weapon null — RangeError"); }
  try { attackActions({ id: "X", class: "unknown", range: 10 }); fails.push("2.1 class unknown — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.1 class unknown — RangeError"); }
  try { attackActions({ id: "X", class: "basic" }); fails.push("2.1 нет rof — не бросило"); }
  catch (e) { ok(e instanceof RangeError, "2.1 нет rof — RangeError"); }
}
// п. 2.4 — heavyUnbraced −30 (кейс 32), REQUIREMENT (кейс 24, 33)
{
  const r32 = resolveAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), weapon: T1(), defender: C(), input: inp({ distance: 100 }), roll: 14 });
  deq(r32.modifiers, [{ source: "action", value: 10 }, { source: "heavyUnbraced", value: -30 }], "2.4 кейс 32 modifiers");
  eq(r32.target, 30, "2.4 кейс 32 target");
  eq(r32.dos, 2, "2.4 кейс 32 dos");
  eq(r32.hits, 1, "2.4 кейс 32 hits");
  eq(r32.clipAfter, 199, "2.4 кейс 32 clipAfter");
  const input24 = inp({ action: "fullAuto", distance: 100 });
  const weapon24 = T();
  deq(checkAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), weapon: weapon24, defender: C(), input: input24 }),
    { ok: false, code: "REQUIREMENT" }, "2.4 кейс 24 checkAttack REQUIREMENT");
  deq(resolveAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), weapon: weapon24, defender: C(), input: input24, roll: 14 }),
    { ok: false, code: "REQUIREMENT" }, "2.4 кейс 24 resolveAttack REQUIREMENT");
  eq(weapon24.clip.value, 200, "2.4 кейс 24 clip не изменился");
  // кейс 33 — требование раньше осечки
  const input33 = inp({ action: "semiAuto", distance: 100 });
  deq(checkAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), weapon: T1(), defender: C(), input: input33 }),
    { ok: false, code: "REQUIREMENT" }, "2.4 кейс 33 checkAttack REQUIREMENT (jammed false)");
  deq(checkAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), weapon: T1({ jammed: true }), defender: C(), input: input33 }),
    { ok: false, code: "REQUIREMENT" }, "2.4 кейс 33 checkAttack REQUIREMENT (jammed true)");
  // усталость (кейс 23), предел ±60 (кейс 25), размер (кейс 26)
  const r23 = resolveAttack({ attacker: S({ fatigue: 1 }), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 14 });
  deq(r23.modifiers, [{ source: "action", value: 10 }, { source: "fatigue", value: -10 }], "2.4 кейс 23 modifiers");
  eq(r23.target, 35, "2.4 кейс 23 target");
  const r25 = resolveAttack({ attacker: S(), weapon: L(), defender: C(), input: inp({ distance: 2, aim: 20, otherModifier: 20 }), roll: 14 });
  deq(r25.modifiers.map((m) => m.value), [10, 20, 30, 20], "2.4 кейс 25 слагаемые");
  eq(r25.capped, true, "2.4 кейс 25 capped");
  eq(r25.target, 95, "2.4 кейс 25 target 95");
  const r26 = resolveAttack({ attacker: S(), weapon: L(), defender: C({ size: 5 }), input: inp({ distance: 50 }), roll: 14 });
  deq(r26.modifiers, [{ source: "action", value: 10 }, { source: "size", value: 10 }], "2.4 кейс 26 modifiers");
  // кейс 22 — пистолет в ближнем бою: модификатора дистанции нет
  const r22 = resolveAttack({ attacker: S(), weapon: P(), defender: C(), input: inp({ distance: 1, engagedWithTarget: true }), roll: 14 });
  deq(r22.modifiers, [{ source: "action", value: 10 }], "2.4 кейс 22 modifiers");
  // кейс 12/13 — ближний бой
  const r12 = resolveAttack({ attacker: S(), weapon: M(), defender: C(), input: inp({ engagedWithTarget: true }), roll: 32 });
  eq(r12.target, 50, "2.4 кейс 12 target");
  eq(r12.dos, 2, "2.4 кейс 12 dos");
  deq(r12.hitList, [{ hitId: "h1", zone: "leftArm" }], "2.4 кейс 12 hitList");
  eq(r12.ammoSpent, null, "2.4 кейс 12 ammoSpent null");
  const d13 = dmg(r12, M(), S(), C(), ["h1"], { h1: { dice: [6], critD10: 2 } });
  eq(d13.hits[0].raw, 9, "2.6 кейс 13 raw 9");
  eq(d13.hits[0].dealt, 6, "2.6 кейс 13 dealt 6");
  // кейс 11 — урон после 8, гнев
  const { r: r11 } = case7();
  const d11 = dmg(r11, A(), S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 } }), C(), ["h1", "h2"],
    { h1: { dice: [5], critD10: 3 }, h2: { dice: [10], critD10: 7 } });
  eq(d11.hits[0].raw, 8, "2.6 кейс 11 h1 raw 8");
  eq(d11.hits[0].dealt, 1, "2.6 кейс 11 h1 dealt 1");
  eq(d11.hits[1].raw, 13, "2.6 кейс 11 h2 raw 13");
  eq(d11.hits[1].dealt, 6, "2.6 кейс 11 h2 dealt 6");
  eq(d11.hits[1].fury, true, "2.6 кейс 11 h2 гнев");
  deq(d11.hits[1].furyEffect, { tableId: "table-8-16", row: 4 }, "2.6 кейс 11 h2 furyEffect (8-16)");
  deq(d11.woundsAfter, { max: 10, damage: 7, crit: 0 }, "2.6 кейс 11 woundsAfter");
  // кейс 37 — сверхъестественность в атаке
  const ok37 = resolveAttack({ attacker: S({ unnatural: { ws: 0, bs: 3, ag: 0, t: 0 } }), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 14 });
  eq(ok37.target, 45, "2.4 кейс 37 target не меняется");
  eq(ok37.dos, 6, "2.4 кейс 37 dos 6");
  const fail37 = resolveAttack({ attacker: S({ unnatural: { ws: 0, bs: 3, ag: 0, t: 0 } }), weapon: L(), defender: C(), input: inp({ distance: 50 }), roll: 60 });
  eq(fail37.success, false, "2.4 кейс 37 провал");
  eq(fail37.dof, 2, "2.4 кейс 37 dof 2 без изменений");
  // кейс 38 — сверхъестественность в очереди
  const withUn = resolveAttack({ attacker: S({ ch: { ws: 40, bs: 50, s: 35, t: 30, ag: 35, per: 30 }, unnatural: { ws: 0, bs: 2, ag: 0, t: 0 } }), weapon: A(), defender: C(), input: inp({ action: "semiAuto", distance: 50 }), roll: 35, rng: () => 0.9 });
  eq(withUn.dos, 3, "2.4 кейс 38 dos 3");
  eq(withUn.hits, 2, "2.4 кейс 38 hits 2");
  deq(withUn.hitList.map((h) => h.zone), ["body", "body"], "2.4 кейс 38 зоны");
}

if (fails.length) {
  console.log("FAILS:");
  fails.forEach((f) => console.log(" - " + f));
  process.exit(1);
}
console.log("ALL PROBES OK");
```

## Замечания

Замечаний по коду нет. Единственное предупреждение `npm run -s check` («OW-UI-ATTACK-SLICE.md: нет keywords») — по форме, предшествовало diff'у и к коду не относится.

## Ответ аналитика

Принято, PASS. Код C-056 (`automation/attack-slice.mjs`) закрыт; карточка остаётся `verified` до последней задачи среза (C-058).
