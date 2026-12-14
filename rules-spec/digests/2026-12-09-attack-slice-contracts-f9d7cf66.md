# Ревью стыков интеграционной карточки OW-UI-ATTACK-SLICE (до кода)

**Снимок:** `f9d7cf66`. **Объект:** `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (D-144, черновик аналитика; кода по карточке ещё нет). **Задача:** Q-243 — сверить карточку как контракт с уже реализованными модулями `system/module/data/*` и `system/module/dice/*`, чтобы исполнитель не упёрся в несуществующие функции или поля. Правила (цитаты, арифметика кейсов, допущения) не проверялись — это Q-242. Код и карточку не трогали.

**Метод.** Для каждого вызова п. 2 проверена существование экспорта, имя, форма входа и форма выхода. Кейсы 1, 6, 7, 8, 11, 18, 19, 25 (п. 2 задания) воспроизведены цепочкой живых вызовов из п. 2 карточки через реализованные модули (скрипт приведён в конце). Дополнительно воспроизведены кейсы 2, 4, 16, 17, 21 — для стыков DAMAGE/JAMS/⚙️ A1. Снимок проверен: `npm run -s check` — OK (lint-v14, 1152/1152 тестов, i18n OK — 131 ключ, карточки 54, rules OK, tables OK — 31).

## П. 2 — экспорты: все существуют, формы совпадают

Все 27 названных экспортов существуют с верными именами; формы входа/выхода совпадают с карточкой.

| Вызов (карточка) | Модуль | Форма входа (сверена) | Форма выхода (сверена) |
|---|---|---|---|
| `testTarget` | `dice/modifiers.mjs` | `(characteristic, modifiers[], outsideCap = [])` | `{ raw, total, capped, target }` — карточка берёт `t.target` и `t.capped` ✓ |
| `resolveRolledTest` | `dice/auto.mjs` | `(roll 1–100, target)` | `{ success, dos, dof, extra, auto }` ✓ |
| `attackTestModifiers` | `data/actions.mjs` | `{ id, mode, aim (null\|10\|20), heavy, braced }` | `[{ source, value }]`; `ACTION_MOD`: standardAttack +10, semiAuto 0, fullAuto −10; `heavyUnbraced` −30 при ranged+heavy+!braced ✓ |
| `circumstanceModifiers` | `data/circumstances.mjs` | `{ test, range, target: { size } }`; `range` обязателен только при `rangedAttack` | `.modifiers` — `[{ id, value, source }]`, карточка переименовывает в `{ source: id, value }` ✓; дистанции: в упор +30, короткая +10, обычная 0 (не выдаётся), размер по `SIZE_MOD` (5 → +10) ✓ |
| `rangeBand` | `data/circumstances.mjs` | `{ distance, range, attackerEngaged, pistol, scatter, grants }` | `{ band, pistolInMelee, traitBand, shortRange }` ✓ |
| `attackPermission` | `data/circumstances.mjs` | `{ kind, attackerEngaged, engagedWithTarget, targetAdjacentUnconscious, pistol, band, grants, attackBans }` | `{ ok, code }`; коды `NOT_ENGAGED`, `ENGAGED_RANGED`, `OUT_OF_RANGE` (+`TARGET_DETERRED`) ✓ |
| `ammoCost` | `data/ammo.mjs` | `{ weapon: { rof }, mode: single\|burst\|full, … }` | `{ ok: true, cost }` (режим с `null` → `{ ok: false, code: 'MODE' }`) — карточка читает `.cost` ✓ |
| `burstHits` | `data/burst-hits.mjs` | `{ mode: semi\|full, rof, roll, target }` | `{ success, dos, jammed, hits, rof, storm }` — **`dof` не выдаёт**, карточка ставит `dof = null` ✓ (как и требовалось) |
| `burstZones` | `data/burst-hits.mjs` | `{ hits, first, rng, sideOverride }` | массив зон по Таблице 8-2; `rng` нужен для limb-зон ✓ |
| `actionHits` | `data/actions.mjs` | `(id, ctx)`; для `melee` обязателен `wsBonus`, для `ranged` — `rof: 1` (не suppressing) | число попаданий ✓ — совпадает с п. 2.4 (`wsBonus` для melee, `rof: 1` для ranged) |
| `resolveJam` | `data/jams.mjs` | `{ roll, testSuccess, kind: single\|burst, weapon: { id } }` — `testSuccess` обязателен для single/burst | `{ jammed, jam, forcedMiss, noDamage, … }` — карточка читает `j.forcedMiss` и `j.jammed` ✓ |
| `hitLocation` | `data/hit-location.mjs` | `{ roll }` | зона; 14 → 41 → торс ✓ |
| `evasionOptions` | `data/evasion.mjs` | `(attack, defender, area?)`; форма атаки п. 0 (id, attackerId, mode, area, hitList, storm, attackerWeapon, noDodge, noParry) | `{ dodge: { allowed, reason?, autoFail? }, parry: { allowed, reason?, weapons? } }`; против стрельбы парирование → код `RANGED` ✓ |
| `evasionTarget` | `data/evasion.mjs` | `(attack, defender, choice, external = [])` | `{ characteristic, value, modifiers }` ✓ |
| `evasionTest` | `data/evasion.mjs` | `(target, roll, autoFail = false)` | `{ success, dos, dof }`; автопровал без броска ✓ |
| `applyEvasion` | `data/evasion.mjs` | `(attack, defender, choice, test, opts = {})` | `negatedIds`, `remainingIds`, …; без `removeIds` выбор по умолчанию — **последние n попаданий** ✓ (кейс 8: снято `[h3]`) |
| `resolveHit` | `data/quality-damage.mjs` (**не** critical.mjs) | `{ profile: { n, s }, rolls, ranged, aimApplied, mode, dos, hit, t, ut }` | `{ dice, dicePools, primitive, proven, values, pools, faces, tb }`; `faces[i]` = `{ face, origin, furyEligible }`; без «Точного» `faces[i]` ↔ `dice[i]` ✓ |
| `replacedDieValue` | `data/damage.mjs` | `{ dos, pool, primitive, proven }` | значение ступеней для пула ✓ |
| `rawDamage` | `data/damage.mjs` | `{ dice, flat, addSb, sb, dos, replaceIndex, dicePools, primitive, proven }` | `{ raw, values, faces, replaced }` — карточка читает `.raw` ✓ |
| `hitPenetration` | `data/penetration.mjs` | `{ profile: { table }, dos, target: { halvePen, zoneViscous } }` | `{ cover, armour, armourNoViscous, … }` ✓ |
| `resolveArmourHit` | `data/armour.mjs` | `{ zone, raw, tb, hit, pieces, wearer }`; стык: `hit = { penCover, penArmour, penArmourNoViscous, ranged }` (как в `tests/scenarios/ranged.test.mjs`:46–48); pieces `{ ap, zones, type, layer }`, wearer `{ isPC }` | `dealtTotal` (и другие флагами T-001) ✓ |
| `resolveFury` | `data/righteous-fury.mjs` | `{ success, faces, dealt, scope, attacker, critRolls, … }` | `{ fury, write, critRoll, … }`; гнев без пробития — `write 1`, `critRoll null` ✓ |
| `resolveHitDamage` | `data/critical.mjs` | `{ wounds, n, attack: { kind, damageType, zone } }` | `{ wounds, normal, critAdded, effect, … }` ✓ |
| `critTable` | `data/critical.mjs` | `{ damageType, zone, total }` | `{ tableId, row }`; по умолчанию reachable-набор 8-7…8-22 ✓ (см. замечание 1) |
| `fatigueModifier` | `data/fatigue.mjs` | `(level, { tireless, tasteOfAsh, neverDie })` | −10 при level ≥ 1 ✓ |
| `characteristicTotal` | `data/advancement.mjs` | `(base, advance, other = 0)` | `base + 5·advance + other` ✓ |
| `unnaturalBonus` | `data/unnatural.mjs` | `(value, x)` | `⌊value/10⌋ + x` ✓ |

Таблицы п. 2.7: `data/tables/` содержит 8-6…8-22; строки кривых таблиц хранят номер строки как строку (`rows[k][0] === "3"`), поэтому чтение `critText` по `rows[k][0] === String(row)` работает (проверено на table-8-8, строка 3).

Особо проверенные стыки:
- `q.faces[i]` ↔ `q.dice[i]` в `resolveHit` — без «Точного» (в срезе исключены особенности оружия) массивы равны по длине и порядку; главы гнева идут из `faces` (`furyFace`), значения урона — из `dice` (с учётом «Примитивного»/«Проверенного»). Карточка использует именно это разделение ✓.
- `replaceIndex` в `rawDamage` — индекс в `dice[]`; `rawDamage` проверяет его в пределах длины и пула ✓.
- `dof` у очереди — `burstHits` его не выдаёт, карточка ставит `null` ✓.
- `mode` для `resolveHit` (`single`/`semi`/`full` по действию) и `attack.kind` для `resolveHitDamage` (`result.mode`) — совпадают с ожиданиями модулей ✓.
- Выбор снимаемых попаданий по умолчанию в `applyEvasion` — последние n (кейс 8 ✓).

## Проба: кейсы 1, 6, 7, 8, 11, 18, 19, 25

Цепочка живых вызовов по п. 2 (скрипт в конце отчёта). Все выходы совпадают с таблицей карточки:

- **Кейс 1** — `modifiers [{action, +10}]`, цель 45, успех, `dos 4`, `hits 1`, `hitList [{h1, body}]`, `ammoSpent 1`, `clipAfter 59`, `jammed false` ✓.
- **Кейс 6** — `modifiers [{action, 0}]`, цель 50, `dos 4`, `hits 2`, зоны `[body, body]`, `ammoSpent 3`, `clipAfter 27` ✓.
- **Кейс 7** — `modifiers [{action, −10}]`, цель 40, `dos 3`, `hits 3`, зоны `[body, body, leftArm]` (rng 0.1 → left), `ammoSpent 10`, `clipAfter 20` ✓.
- **Кейс 8** — цель 40, `dos 1`, `negatedIds [h3]`, `remainingIds [h1, h2]` ✓.
- **Кейс 11** — `h1`: raw 8, dealt 1, раны 0→1; `h2`: raw 13, dealt 6, гнев, `furyEffect { table-8-16, 4 }`, раны 1→7; `woundsAfter {10, 7, 0}` ✓.
- **Кейс 18** — `modifiers [{action, +10}, {range, +10}]`, цель 55, `dos 5`; raw 12, dealt 0, гнев `write 1`, `furyEffect null`, раны 0→1 ✓.
- **Кейс 19** — raw 12, dealt 5, `normal 2`, `critAdded 3`, `critEffect { table-8-8, 3 }`, `woundsAfter {10, 10, 3}` ✓.
- **Кейс 25** — слагаемые +10, +20, +30 (в упор), +20; `capped true`, цель 95 ✓.

Дополнительно (для стыков, не в списке задания): **кейс 2** (raw 11, dealt 4, без гнева, раны 0→4) ✓; **кейс 4** (цель 100, dos 1, `jammed true`, `weaponJammed true`, hits 0, `clipAfter 59` — осечка одиночного 96–00) ✓; **кейс 16** (`replaceIndex 0`, raw 7, dealt 4, гнева нет — заменённая грань не учитывается) ✓; **кейс 17** (замены нет — грань 10 гнев, raw 13, dealt 10, гнев, critRoll по critD10) ✓; **кейс 21** — отказы `checkAttack`: `NOT_ENGAGED`, `ENGAGED_RANGED`, `ok` (пистолет в ближнем бою), `OUT_OF_RANGE`, `NO_AMMO`, `MODE` — все коды выданы в порядке п. 2.3 ✓.

## Пп. 1, 3–4 — модели, слои, Foundry

**П. 1 (модели данных).** Схемы п. 1.1–1.3 — это код будущей фазы 1: на снимке существуют только каркасы. `data/actor/character.mjs` (`CharacterData`) и `npc.mjs` (`NpcData`) пока имеют только текстовые поля; `data/item/base-item.mjs` содержит пустые классы `WeaponData`, `ArmourData` и др. Схемы характеристик/ран/умений, `fields.mjs` и документы `documents/actor.mjs`/`documents/item.mjs` — предмет задачи 1 «Разбиения на задачи кода» карточки, их отсутствие на снимке ожидаемо. Конвенции сверены: `NumberField({ required: true, nullable: false, initial })` по `FOUNDRY_V14_PITFALLS.md` §4 ✓; словари — ключи `CONFIG.OW.weaponClasses` / `OW.damageTypes` / `OW.hitLocations` есть в `config.mjs` ✓; множество типов брони `{ primitive, flak, carapace, other}` совпадает с `TYPES` в `armour.mjs` ✓; производные `total = characteristicTotal(base, advance, modifier)` и `bonus = unnaturalBonus(max(0, total), unnatural)` совпадают с формами модулей ✓. ⚙️ A4 (броня NPC — предметы) и ⚙️ A5 (урон полями n/s/flat/type) согласуются с тем, что `resolveArmourHit` принимает pieces-предметы и `resolveHit` — `profile { n, s }` + `flat`; расхождение с `DATA_MODEL.md` §5.2 карточкой обозначила как допущение ⚙️ A5 (фаза 1).

**П. 3 (Foundry-поток).** Все упомянутые API подтверждены `.agents/FOUNDRY_V14_PITFALLS.md`: `HandlebarsApplicationMixin(ActorSheetV2/ItemSheetV2)` (§5), `static DEFAULT_OPTIONS.actions` с обработчиками через `data-action` (§5), `DialogV2.wait/prompt` вместо AppV1 `Dialog` (§8), хук `renderChatMessageHTML` для кнопок на карточках (§6), `DocumentSheetConfig.registerSheet` вместо `Actors.registerSheet` (§8), `await new Roll(...).evaluate()` (§6), сокет — обработчик только у `game.user.isActiveGM` (§8), настройки регистрируются в `init` с локализованной подписью при `config: true` (§8). `system/module/settings.mjs` существует и реализует этот паттерн (`registerSettings()` → `game.settings.register`), поэтому настройка `righteousFuryScope` вписывается в существующую схему ✓. Слой `automation/` и `documents/` на снимке отсутствуют — они запланированы `.agents/ARCHITECTURE.md` §2–3 (`config ← data ← documents ← automation ← applications`, `dice/*` чистые функции), и файлы карточки (`automation/attack-slice.mjs`, `attack-flow.mjs`, `socket.mjs`, `documents/actor.mjs`, `documents/item.mjs`) соответствуют этой структуре. Ограничения чистого модуля (§2: без `game`/`Roll`/`foundry`/`ui`, импорты только `data/*` и `dice/*`) согласуются со слоями зависимостей ARCHITECTURE.md §3. Правило `check-rules` (правило 6: каждый экспорт в `system/module/{dice,automation,data}/` должен иметь `@rule` или `@internal`) охватывает и `automation/*` — карточка это учитывает ✓. Права и идемпотентность `handleDefence` (п. 3.2.4) и отмена (п. 3.3) описываются через core-API (`game.messages`, `testUserPermission(user, 'OWNER')`, `game.user.isActiveGM`, `item.update`, флаги сообщений) — формы допустимые; степень их проверки — на этапе кода задачи 4.

**П. 4.** Листы, шаблоны, локализация, стили — код будущих задач 3–4 (на снимке нет `applications/`, `templates/`, `styles/`); паттерны заимствования (PARTS с одним корневым элементом, `_prepareContext`, ключи `OW.Slice.*`, `system/lang/{ru,en}.json`) соответствуют `FOUNDRY_V14_PITFALLS.md` §5 и существующей практике (i18n-check проверяет `system/lang/ru.json` и `en.json` — 131 ключ).

## Разбиение на задачи кода

Задачи 1 (модели и виды) и 2 (чистый модуль) не зависят друг от друга — чистый модуль использует только существующие `data/*` и `dice/*`. Задача 3 зависит от 1 и 2, задача 4 — от 3. Циклических зависимостей нет; у каждой задачи входы ясны из пп. 1–3.

## Замечания (не блокирующие)

1. **§2.7 — набор таблиц critTable.** Карточка пишет «8-6…8-21». По модулю `critTable` без параметра `table` reachable-набор — **8-7…8-22** (energy arm 7 … rending leg 22; 8-6 — таблица снижения характеристик, не кривая). `critText` читает таблицу по id генерически, поэтому это неточность формулировки, не ломающая контракт; при доработке карточки стоит написать 8-7…8-22.
2. **§1.4 и §4 — пути файлов.** На снимке нет `data/actor/base-actor.mjs`, `data/item/weapon.mjs`, `data/item/armour.mjs`, `data/fields.mjs`, `documents/`, `applications/`, `templates/`, `styles/` — это файлы задач кода (карточка сама их перечисляет в «Разбиении»), контракт не нарушен, но исполнитель создаёт их с нуля; существующие каркасы — `data/actor/{character,npc}.mjs` и `data/item/base-item.mjs`. Уточнение путей в карточке снизит риск расхождения с планом ARCHITECTURE.md.
3. **`CONFIG.Dice.randomUniform` (§3.1 п. 6).** API не охвачен `FOUNDRY_V14_PITFALLS.md` (в документе есть только `CONFIG.Dice.rolls`). Это стабильный core-API Foundry (функция в `[0, 1)`, существует с v10); если в v14 он переименован — по методу §1 документа (источники установленной версии) — но на основании репозиторного источника это не указать, рекомендовано проверить по установленным источникам перед кодом. Аналогично не охвачены документом `canvas.grid.measurePath`, `game.user.targets`, `game.messages` — core-API, стандартные для v14.
4. **П. 2.4 — `circumstanceModifiers` и беспомощная цель.** Вызов карточки передаёт `target: { size }` без `attacker.wsBonus`; при `target.helpless === true` модуль требует `attacker.wsBonus` и выбросит `RangeError`. В границах среза (§0) flags состояния не идут, поэтому в срезе это недостижимо — но если срез позже расширится на беспомощную цель, вызов нужно дополнить (информация для исполнителя).
5. **⚙️ A3** подтверждена формально: `burstHits` не имеет входа для ступеней сверхъестественных характеристик (`applyUnnaturalDegrees` добавляет ступени на стороне вызова) — бэклог B-062 остаётся заявленным, контракт среза в этом не ломаный.

## Вердикт: PASS

Карточка OW-UI-ATTACK-SLICE (D-144) сверена как контракт с реализованными модулями: все 27 экспортов п. 2 существуют с верными именами и формами входа/выхода; таблицы 8-6…8-22 на месте; проба кейсов 1, 6, 7, 8, 11, 18, 19, 25 (и дополнительно 2, 4, 16, 17, 21) даёт выходы, совпадающие с таблицей карточки; слои, Foundry-API и правила ревью (check-rules, lint-v14, i18n) согласованы. Замечания 1–5 — уточнения формулировок и проверка одного незадокументированного core-API, ни одна не блокирует выполнение задачи кода по карточке.

## Приложение: проба (текст скрипта)

```js
// Проба Q-243: воспроизведение кейсов 1, 6, 7, 8, 11, 18, 19, 25 цепочкой живых
// вызовов из п. 2 карточки OW-UI-ATTACK-SLICE через уже реализованные модули.
import assert from "node:assert/strict";
import { testTarget } from "./system/module/dice/modifiers.mjs";
import { resolveRolledTest } from "./system/module/dice/auto.mjs";
import { attackTestModifiers, actionHits } from "./system/module/data/actions.mjs";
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
import { fatigueModifier } from "./system/module/data/fatigue.mjs";

const show = (label, value) => console.log(`${label}: ${JSON.stringify(value)}`);

// Фикстуры карточки
const shooter = {
  id: "shooter", isPC: true,
  ch: { ws: 40, bs: 35, s: 35, t: 30, ag: 35 },
  bonus: { ws: 4, s: 3, t: 3, ag: 3 },
  unnatural: { t: 0 }, fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 1 },
  armour: [],
  meleeWeapons: [],
};
const target = {
  id: "target", isPC: false,
  ch: { ws: 35, bs: 30, s: 30, t: 30, ag: 40 },
  bonus: { ws: 3, s: 3, t: 3, ag: 3 },
  unnatural: { t: 0 }, fatigue: 0, size: 4,
  wounds: { max: 10, damage: 0, crit: 0 },
  skills: { dodge: 1, parry: 1 },
  armour: [{ ap: 4, zones: ["body"], type: "flak", layer: 0 }],
  meleeWeapons: [{ id: "knife", traits: {} }],
};
const lasgun = { id: "lasgun", class: "basic", range: 100, rof: { single: true, semi: 3, full: 0 },
  damage: { n: 1, s: 10, flat: 3, type: "energy" }, pen: 0, clip: { value: 60, max: 60 }, jammed: false };
const autogun = { id: "autogun", class: "basic", range: 90, rof: { single: true, semi: 3, full: 10 },
  damage: { n: 1, s: 10, flat: 3, type: "impact" }, pen: 0, clip: { value: 30, max: 30 }, jammed: false };
const pistol = { id: "pistol", class: "pistol", range: 30, rof: { single: true, semi: 2, full: 0 },
  damage: { n: 1, s: 10, flat: 2, type: "energy" }, pen: 0, clip: { value: 30, max: 30 }, jammed: false };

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
  let success, dos, dof, hits;
  if (input.action !== "standardAttack") {
    const b = burstHits({ mode: input.action === "semiAuto" ? "semi" : "full", rof: input.action === "semiAuto" ? weapon.rof.semi : weapon.rof.full, roll, target: t.target });
    success = b.success; dos = b.dos; dof = null; hits = b.hits;
  } else {
    const r = resolveRolledTest(roll, t.target);
    success = r.success; dos = r.dos; dof = r.dof;
    hits = actionHits("standardAttack", { mode, success, dos, hitMultiplier: 1,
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
  const test = evasionTest(et.value, roll, choices[choice.skill].autoFail === true);
  const a = applyEvasion(atk, def, choice, test);
  return { ok: true, skill: choice.skill, weaponId: choice.weaponId, target: et.value, modifiers: et.modifiers,
    roll, success: test.success, dos: test.dos, negatedIds: a.negatedIds, remainingIds: a.remainingIds };
}

function resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope }) {
  const hits = [];
  let w = { ...defender.wounds };
  for (const hitId of hitIds) {
    const hit = result.hitList.find((h) => h.hitId === hitId);
    const zone = hit.zone;
    const ranged = result.mode === "ranged";
    const testMode = result.action === "standardAttack" ? "single" : result.action === "semiAuto" ? "semi" : "full";
    const q = resolveHit({ profile: { n: weapon.damage.n, s: weapon.damage.s }, rolls: rolls[hitId].dice,
      ranged, aimApplied: result.aim > 0, mode: testMode, dos: result.dos, hit: true, t: defender.ch.t, ut: defender.unnatural.t });
    let replaceIndex = null;
    for (let i = 0; i < q.dice.length; i++) {
      if (replacedDieValue({ dos: result.dos, pool: q.dicePools[i], primitive: q.primitive, proven: q.proven }) > q.dice[i]
        && !(q.faces[i].furyEligible && q.faces[i].face >= 10)) {
        if (replaceIndex === null || q.dice[i] < q.dice[replaceIndex]) replaceIndex = i;
      }
    }
    const raw = rawDamage({ dice: q.dice, flat: weapon.damage.flat, addSb: result.mode === "melee", sb: attacker.bonus.s,
      dos: result.dos, replaceIndex, dicePools: q.dicePools, primitive: q.primitive, proven: q.proven }).raw;
    const p = hitPenetration({ profile: { table: weapon.pen }, dos: result.dos, target: { halvePen: false, zoneViscous: false } });
    const hitSt = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged };
    const a = resolveArmourHit({ zone, raw, tb: q.tb, hit: hitSt, pieces: defender.armour, wearer: { isPC: defender.isPC } });
    const faces = q.faces.filter((_, i) => i !== replaceIndex);
    const fury = resolveFury({ success: true, faces, dealt: a.dealtTotal, scope: furyScope,
      attacker: { isPC: attacker.isPC }, critRolls: [Math.ceil(rolls[hitId].critD10 / 2)] });
    const hd = resolveHitDamage({ wounds: w, n: fury.write, attack: { kind: result.mode, damageType: weapon.damage.type, zone } });
    w = hd.wounds;
    const furyEffect = fury.critRoll === null ? null : critTable({ damageType: weapon.damage.type, zone, total: fury.critRoll });
    hits.push({ hitId, zone, dice: q.dice, replaceIndex, raw, pen: p.armour, tb: q.tb, dealt: a.dealtTotal,
      fury: fury.fury, write: fury.write, normal: hd.normal, critAdded: hd.critAdded,
      critEffect: hd.effect, furyEffect, woundsAfter: w });
  }
  return { hits, woundsBefore: defender.wounds, woundsAfter: w };
}

const input = (over = {}) => ({ action: "standardAttack", distance: 0, aim: 0, braced: false,
  engagedWithTarget: false, engagedOther: false, otherModifier: 0, ...over });

// Кейс 1: С, Л, standardAttack, дистанция 50, бросок 14
const c1 = resolveAttack({ attacker: shooter, weapon: lasgun, defender: target, input: input({ distance: 50 }), roll: 14, rng: () => 0.5 });
show("кейс1", { modifiers: c1.modifiers, target: c1.target, success: c1.success, dos: c1.dos, hits: c1.hits,
  hitList: c1.hitList, ammoSpent: c1.ammoSpent, clipAfter: c1.clipAfter, jammed: c1.jammed });
assert.deepEqual(c1.modifiers, [{ source: "action", value: 10 }]);
assert.equal(c1.target, 45);
assert.equal(c1.success, true);
assert.equal(c1.dos, 4);
assert.equal(c1.hits, 1);
assert.deepEqual(c1.hitList, [{ hitId: "h1", zone: "body" }]);
assert.equal(c1.ammoSpent, 1);
assert.equal(c1.clipAfter, 59);
assert.equal(c1.jammed, false);

// Кейс 6: С (ДБ 50), А, semiAuto, дистанция 50, бросок 14, rng 0.9
const shooter50 = { ...shooter, ch: { ...shooter.ch, bs: 50 } };
const c6 = resolveAttack({ attacker: shooter50, weapon: autogun, defender: target, input: input({ action: "semiAuto", distance: 50 }), roll: 14, rng: () => 0.9 });
show("кейс6", { modifiers: c6.modifiers, target: c6.target, dos: c6.dos, hits: c6.hits, zones: c6.hitList.map((h) => h.zone),
  ammoSpent: c6.ammoSpent, clipAfter: c6.clipAfter });
assert.deepEqual(c6.modifiers, [{ source: "action", value: 0 }]);
assert.equal(c6.target, 50);
assert.equal(c6.dos, 4);
assert.equal(c6.hits, 2);
assert.deepEqual(c6.hitList.map((h) => h.zone), ["body", "body"]);
assert.equal(c6.ammoSpent, 3);
assert.equal(c6.clipAfter, 27);

// Кейс 7: С (ДБ 50), А, fullAuto, дистанция 50, бросок 14, rng 0.1
const c7 = resolveAttack({ attacker: shooter50, weapon: autogun, defender: target, input: input({ action: "fullAuto", distance: 50 }), roll: 14, rng: () => 0.1 });
show("кейс7", { modifiers: c7.modifiers, target: c7.target, dos: c7.dos, hits: c7.hits, zones: c7.hitList.map((h) => h.zone),
  ammoSpent: c7.ammoSpent, clipAfter: c7.clipAfter });
assert.deepEqual(c7.modifiers, [{ source: "action", value: -10 }]);
assert.equal(c7.target, 40);
assert.equal(c7.dos, 3);
assert.equal(c7.hits, 3);
assert.deepEqual(c7.hitList.map((h) => h.zone), ["body", "body", "leftArm"]);
assert.equal(c7.ammoSpent, 10);
assert.equal(c7.clipAfter, 20);

// Кейс 8: избегание после кейса 7 — Ц, уклонение, бросок 35
const c8 = resolveEvasion({ result: c7, attackerId: shooter50.id, weaponId: autogun.id, defender: target,
  engagedWithTarget: false, choice: { skill: "dodge" }, roll: 35 });
show("кейс8", c8);
assert.equal(c8.target, 40);
assert.equal(c8.dos, 1);
assert.deepEqual(c8.negatedIds, ["h3"]);
assert.deepEqual(c8.remainingIds, ["h1", "h2"]);

// Кейс 11: урон после кейса 8 (dos 3): h1 dice [5], h2 dice [10], critD10 у h2 = 7
const rolls11 = { h1: { dice: [5], critD10: 1 }, h2: { dice: [10], critD10: 7 } };
const c11 = resolveDamage({ result: c7, weapon: autogun, attacker: shooter50, defender: target,
  hitIds: ["h1", "h2"], rolls: rolls11, furyScope: "all" });
show("кейс11", c11);
assert.equal(c11.hits[0].raw, 8);
assert.equal(c11.hits[0].dealt, 1);
assert.deepEqual(c11.hits[0].woundsAfter, { max: 10, damage: 1, crit: 0 });
assert.equal(c11.hits[1].raw, 13);
assert.equal(c11.hits[1].dealt, 6);
assert.equal(c11.hits[1].fury, true);
assert.equal(c11.hits[1].furyEffect.tableId, "table-8-16");
assert.equal(c11.hits[1].furyEffect.row, 4);
assert.deepEqual(c11.woundsAfter, { max: 10, damage: 7, crit: 0 });

// Кейс 18: С, П, standardAttack, дистанция 10, бросок 14; Ц с В 40 и карапасом ap 8 на торс; dice [10]
const target18 = { ...target, ch: { ...target.ch, t: 40 },
  armour: [{ ap: 8, zones: ["body"], type: "carapace", layer: 0 }] };
const c18 = resolveAttack({ attacker: shooter, weapon: pistol, defender: target18, input: input({ distance: 10 }), roll: 14, rng: () => 0.5 });
show("кейс18-attack", { modifiers: c18.modifiers, target: c18.target, dos: c18.dos });
assert.deepEqual(c18.modifiers, [{ source: "action", value: 10 }, { source: "range", value: 10 }]);
assert.equal(c18.target, 55);
assert.equal(c18.dos, 5);
const c18d = resolveDamage({ result: c18, weapon: pistol, attacker: shooter, defender: target18,
  hitIds: ["h1"], rolls: { h1: { dice: [10], critD10: 1 } }, furyScope: "all" });
show("кейс18-damage", c18d);
assert.equal(c18d.hits[0].raw, 12);
assert.equal(c18d.hits[0].dealt, 0);
assert.equal(c18d.hits[0].fury, true);
assert.equal(c18d.hits[0].write, 1);
assert.equal(c18d.hits[0].furyEffect, null);
assert.deepEqual(c18d.woundsAfter, { max: 10, damage: 1, crit: 0 });

// Кейс 19: урон Л по Ц с ранами {10, 8, 0}, торс, dos 4, dice [9]
const target19 = { ...target, wounds: { max: 10, damage: 8, crit: 0 } };
const attack19 = { mode: "ranged", action: "standardAttack", aim: 0, dos: 4, hitList: [{ hitId: "h1", zone: "body" }] };
const c19 = resolveDamage({ result: attack19, weapon: lasgun, attacker: shooter, defender: target19,
  hitIds: ["h1"], rolls: { h1: { dice: [9], critD10: 1 } }, furyScope: "all" });
show("кейс19", c19);
assert.equal(c19.hits[0].raw, 12);
assert.equal(c19.hits[0].dealt, 5);
assert.equal(c19.hits[0].normal, 2);
assert.equal(c19.hits[0].critAdded, 3);
assert.deepEqual(c19.hits[0].critEffect, { tableId: "table-8-8", row: 3 });
assert.deepEqual(c19.woundsAfter, { max: 10, damage: 10, crit: 3 });

// Кейс 25: С, Л, дистанция 2, aim 20, otherModifier 20
const c25 = resolveAttack({ attacker: shooter, weapon: lasgun, defender: target,
  input: input({ distance: 2, aim: 20, otherModifier: 20 }), roll: 14, rng: () => 0.5 });
show("кейс25", { modifiers: c25.modifiers, target: c25.target, capped: c25.capped });
assert.deepEqual(c25.modifiers, [{ source: "action", value: 10 }, { source: "aim", value: 20 }, { source: "range", value: 30 }, { source: "other", value: 20 }]);
assert.equal(c25.capped, true);
assert.equal(c25.target, 95);

console.log("ALL PROBES OK");

// Кейс 21: отказы checkAttack
const sword = { id: "sword", class: "melee", range: 0, rof: { single: false, semi: 0, full: 0 },
  damage: { n: 1, s: 10, flat: 0, type: "rending" }, pen: 0, clip: { value: 0, max: 0 }, jammed: false };
assert.deepEqual(checkAttack({ attacker: shooter, weapon: sword, defender: target, input: input() }), { ok: false, code: "NOT_ENGAGED" });
assert.deepEqual(checkAttack({ attacker: shooter, weapon: lasgun, defender: target, input: input({ distance: 50, engagedOther: true }) }), { ok: false, code: "ENGAGED_RANGED" });
assert.deepEqual(checkAttack({ attacker: shooter, weapon: pistol, defender: target, input: input({ distance: 1, engagedWithTarget: true }) }).ok, true);
assert.deepEqual(checkAttack({ attacker: shooter, weapon: lasgun, defender: target, input: input({ distance: 450 }) }), { ok: false, code: "OUT_OF_RANGE" });
const autogunLow = { ...autogun, clip: { value: 2, max: 30 } };
assert.deepEqual(checkAttack({ attacker: shooter, weapon: autogunLow, defender: target, input: input({ action: "semiAuto", distance: 50 }) }), { ok: false, code: "NO_AMMO" });
assert.deepEqual(checkAttack({ attacker: shooter, weapon: lasgun, defender: target, input: input({ action: "fullAuto", distance: 50 }) }), { ok: false, code: "MODE" });
console.log("кейс21 OK");

// critText: строка таблицы 8-8, строка 3
const table88 = (await import("./system/module/data/tables/table-8-8.mjs")).default;
const row3 = table88.rows.find((r) => r[0] === "3");
console.log("table-8-8 row 3:", JSON.stringify(row3));
assert.ok(row3);

// Кейс 2: урон после кейса 1, dice [8], critD10 1
const c2 = resolveDamage({ result: c1, weapon: lasgun, attacker: shooter, defender: target,
  hitIds: ["h1"], rolls: { h1: { dice: [8], critD10: 1 } }, furyScope: "all" });
show("кейс2", { raw: c2.hits[0].raw, tb: c2.hits[0].tb, dealt: c2.hits[0].dealt, fury: c2.hits[0].fury, woundsAfter: c2.woundsAfter });
assert.equal(c2.hits[0].raw, 11);
assert.equal(c2.hits[0].tb, 3);
assert.equal(c2.hits[0].dealt, 4);
assert.equal(c2.hits[0].fury, false);
assert.deepEqual(c2.woundsAfter, { max: 10, damage: 4, crit: 0 });

// Кейс 4: С с ДБ 90, Л, standardAttack, бросок 96
const shooter90 = { ...shooter, ch: { ...shooter.ch, bs: 90 } };
const c4 = resolveAttack({ attacker: shooter90, weapon: lasgun, defender: target, input: input({ distance: 50 }), roll: 96, rng: () => 0.5 });
show("кейс4", { target: c4.target, dos: c4.dos, jammed: c4.jammed, weaponJammed: c4.weaponJammed, hits: c4.hits, clipAfter: c4.clipAfter });
assert.equal(c4.target, 100);
assert.equal(c4.dos, 1);
assert.equal(c4.jammed, true);
assert.equal(c4.weaponJammed, true);
assert.equal(c4.hits, 0);
assert.equal(c4.clipAfter, 59);

// Кейс 16: замена — кейс 1 по Ц без брони, dice [2]
const targetNoArmour = { ...target, armour: [] };
const c16 = resolveDamage({ result: c1, weapon: lasgun, attacker: shooter, defender: targetNoArmour,
  hitIds: ["h1"], rolls: { h1: { dice: [2], critD10: 1 } }, furyScope: "all" });
show("кейс16", { replaceIndex: c16.hits[0].replaceIndex, raw: c16.hits[0].raw, dealt: c16.hits[0].dealt, fury: c16.hits[0].fury });
assert.equal(c16.hits[0].replaceIndex, 0);
assert.equal(c16.hits[0].raw, 7);
assert.equal(c16.hits[0].dealt, 4);
assert.equal(c16.hits[0].fury, false);

// Кейс 17: кейс 1 с dice [10] по Ц без брони
const c17 = resolveDamage({ result: c1, weapon: lasgun, attacker: shooter, defender: targetNoArmour,
  hitIds: ["h1"], rolls: { h1: { dice: [10], critD10: 4 } }, furyScope: "all" });
show("кейс17", { replaceIndex: c17.hits[0].replaceIndex, raw: c17.hits[0].raw, dealt: c17.hits[0].dealt,
  fury: c17.hits[0].fury, critRoll: c17.hits[0].furyEffect?.row });
assert.equal(c17.hits[0].replaceIndex, null);
assert.equal(c17.hits[0].raw, 13);
assert.equal(c17.hits[0].dealt, 10);
assert.equal(c17.hits[0].fury, true);
assert.equal(c17.hits[0].furyEffect.row, 2); // critD10 4 → ⌈4/2⌉ = 2

console.log("EXTRA PROBES OK");
```

## Ответ аналитика

Принято, вердикт PASS. Замечания учтены в карточке `rules-spec/ui/OW-UI-ATTACK-SLICE.md` вместе с исправлениями Q-242:

1. п. 2.7 — таблицы 8-7…8-22; 8-6 не таблица эффектов (кейс 36).
2. п. 1 — `base-actor.mjs`, `weapon.mjs`, `armour.mjs` — новые файлы; `character.mjs` / `npc.mjs` переписываются; `GearData` / `TalentData` / `TraitData` остаются в `base-item.mjs`.
3. п. 3.1 — `CONFIG.Dice.randomUniform`, `canvas.grid.measurePath`, `game.user.targets` исполнитель сверяет с исходниками v14 и указывает замену в отчёте.
4. `helpless` — вне среза (раздел «Пробелы и решения»).
5. A3 снято: ступени D-019 в очереди передаются через `dosBonus`.

Изменились вызовы п. 2 (`canUseAction`, `applyUnnaturalDegrees`, `burstHits({ dosBonus })`, `burstZones({ sideOverride })`, `resolveFury({ attacker.named })`), поэтому поставлена повторная сверка стыков по диффу — Q-245.
