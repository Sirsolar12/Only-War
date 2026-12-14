---
id: OW-UI-ATTACK-SLICE
title: Срез Foundry — атака, избегание, урон и крит (интеграционная карточка)
status: implemented
phase: 2
foundry_checked: "пользователь, ручная проверка в Foundry v14 — прогоны 1–3, сборка dev 0.1.3, все 21 пункт ✅, 2026-12-11 (D-145)"
verified_by: "независимый проверяющий (Arena Agent Mode), Q-242 → Q-244 → Q-246 (правила, PASS_WITH_NOTES на 17de0b52) + ревьюер кода, Q-243 → Q-245 → Q-247 (стыки, PASS на 17de0b52), 2026-12-09"
code: [system/module/automation/attack-slice.mjs, system/module/data/fields.mjs, system/module/data/actor/base-actor.mjs, system/module/data/actor/character.mjs, system/module/data/actor/npc.mjs, system/module/data/item/weapon.mjs, system/module/data/item/armour.mjs, system/module/documents/actor.mjs, system/module/documents/item.mjs, system/only-war.mjs, system/module/settings.mjs, system/module/config.mjs, system/module/automation/attack-flow.mjs, system/module/applications/sheets/debug-actor-sheet.mjs, system/module/applications/sheets/debug-item-sheet.mjs, system/module/applications/dialogs/attack-dialog.mjs, system/module/automation/socket.mjs, system/module/applications/chat/attack-cards.mjs, system/templates/chat/attack.hbs, system/templates/chat/damage.hbs]
tests: [tests/automation/attack-slice.test.mjs, tests/foundry/slice-models.test.mjs, tests/foundry/slice-attacker.test.mjs, tests/foundry/slice-defence.test.mjs]
depends: [OW-CORE-DIFFICULTY, OW-CORE-DEGREES, OW-CORE-AUTO-SUCCESS-FAILURE, OW-CORE-CHAR-BONUS, OW-CORE-UNNATURAL, OW-CHAR-ADVANCE, OW-CHAR-WOUNDS, OW-SKILL-RANKS, OW-COMBAT-ACTIONS, OW-COMBAT-CIRCUMSTANCES, OW-COMBAT-BURST-HITS, OW-COMBAT-JAMS, OW-COMBAT-AMMO, OW-COMBAT-HIT-LOCATION, OW-COMBAT-EVASION, OW-COMBAT-QUALITY-DAMAGE, OW-COMBAT-DAMAGE, OW-COMBAT-PENETRATION, OW-COMBAT-ARMOUR, OW-COMBAT-RIGHTEOUS-FURY, OW-COMBAT-CRITICAL, OW-COMBAT-FATIGUE]
---

# Срез Foundry: атака → избегание → урон → крит

Интеграционная карточка (D-025, D-144). **Новых правил здесь нет.** Все числа берутся из уже реализованных модулей `system/module/data/` и `system/module/dice/` по их карточкам. Карточка задаёт:
- минимальные модели данных;
- чистый модуль-оркестратор, который вызывает эти функции в нужном порядке;
- подключение к Foundry v14: лист, диалог, карточки чата, сокет, отмена.

Ссылки «п. N» без имени карточки ведут на раздел «Формализация» этой карточки.

## Источники
- [[Only War — Книга правил/08 Бой/07 Атака#Шаг 2: Атакующий бросает тест]] — с. 243: тест на попадание, избегание после попадания
- [[Only War — Книга правил/08 Бой/07 Атака#Шаг 4: Атакующий определяет урон]] — с. 244: урон, замена кости ступенями
- [[Only War — Книга правил/08 Бой/07 Атака#Праведный гнев для игровых персонажей и NPC]] — с. 245: опция «гнев только у ИП и важных NPC»
- [[Only War — Книга правил/08 Бой/07 Атака#Шаг 5: Цель получает урон]] — с. 245: запись урона, критический урон
- [[Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion)]] — с. 238–239: избегание очередей
- Решения: D-014 (к5 = к10/2 с округлением вверх), D-016 (сторона руки/ноги — случайно), D-025, D-031 (замена кости ступенями — не грань гнева), D-035 (`righteousFuryScope`), D-144.

## Цитаты

> [!quote] Only War — Книга правил/08 Бой/07 Атака.md
> Если выпавший результат равен или меньше модифицированной на шаге 1 характеристике, атака попадает в цель.

[Ц1]

> [!quote] Only War — Книга правил/08 Бой/07 Атака.md
> Цель, в которую попала атака, может попытаться избежать её при помощи своей реакции. Подробнее см. описание действия *«Избегание атаки»*. В случае успешного его выполнения, успешная атака аннулируется и не наносит урона.

[Ц2]

> [!quote] Only War — Книга правил/08 Бой/07 Атака.md
> Атакующий может по своему желанию заменить количество урона, выпавшее на одной кости количеством ступеней успеха, которые он набрал в броске на попадание.

[Ц3]

> [!quote] Only War — Книга правил/08 Бой/07 Атака.md
> Наконец, Мастер может постановить, что *праведный гнев* – удел лишь игровых персонажей и высокоуровневых NPC (важных и именных).

[Ц4]

> [!quote] Only War — Книга правил/08 Бой/07 Атака.md
> Цель записывает полученный урон, складывает с ранее полученным и сравнивает его со своим количеством ран. Если общее количество полученного урона превышает показатель ран цели, все превышение засчитывается как *критический урон*. Мастер сверяется с нужной таблицей (исходя из типа урона, зоны попадания и количества понесенного критического урона).

[Ц5]

> [!quote] Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion).md
> В ближнем бою для избегания атаки персонаж может применять как *«Парирование»*, так и *«Уклонение»*, от стрельбы же он обязан применять *«Уклонение»*.

[Ц6]

> [!quote] Only War — Книга правил/08 Бой/Действия/Избегание атаки (Evasion).md
> каждая ступень успеха в тесте *«Уклонения»* снимает одно попадание.

[Ц7]

## Формализация

### 0. Границы среза (D-144)

**Входит:**
- атаки:
  - стандартная атака ближнего боя;
  - стандартная атака дальнего боя (одиночный выстрел);
  - короткая очередь (`semiAuto`) и длинная очередь (`fullAuto`);
- зоны вторичных попаданий очереди по Таблице 8-2; сторону руки/ноги Мастер может переключить до защиты (D-016, п. 2.4а);
- избегание: «Уклонение» или «Парирование» [Ц2], [Ц6]; ступени снимают попадания очереди [Ц7];
- дополнительные ступени сверхъестественной характеристики в тестах атаки и избегания (D-019, `OW-CORE-UNNATURAL`);
- урон каждого оставшегося попадания:
  - бросок урона; замена кости ступенями — у одного попадания атаки (D-032, п. 2.6, ⚙️ A1);
  - бронебойность, броня зоны, БВ;
  - праведный гнев;
  - запись в раны и критический урон [Ц5];
- урон применяется **автоматически**; у Мастера есть кнопка «Отменить»;
- критический эффект — **только текст** строки таблицы. Эффекты Мастер накладывает вручную;
- минимальный отладочный лист, общий для `character` и `npc`, и минимальный лист предметов `weapon` / `armour`.

**Не входит** (каждый пункт ведёт к фазе по `ROADMAP.md`):
- остальные действия Таблицы 8-1 и учёт действий хода;
- учёт реакций за раунд (⚙️ A2);
- распределение попаданий очереди по нескольким целям: все попадания идут в одну выбранную цель (⚙️ A12);
- прицеливание как действие: в диалоге есть только поле бонуса;
- особенности оружия, включая «Надёжное», «Ненадёжное» и «Разрывное»;
- боеприпасы-предметы, перезарядка как действие;
- снятие осечки по правилам `OW-COMBAT-JAMS`;
- товарищи и дубль (`OW-COMBAT-DOUBLES-COMRADE`);
- укрытие, силовые поля, таланты;
- состояния и эффекты критов;
- трекер боя, боевая панель, Active Effects;
- импорт профилей, компендиумы.

### 1. Модели данных

Все числовые поля задаются как `NumberField({ required: true, nullable: false, integer: true, initial })` (`FOUNDRY_V14_PITFALLS.md` §4, `DATA_MODEL.md` §3). Фабрики полей лежат в `system/module/data/fields.mjs`.

**1.1 Актёр: `data/actor/base-actor.mjs` → `BaseActorData`** (новый файл). От него наследуются `CharacterData` и `NpcData` — классы в существующих заглушках `data/actor/character.mjs` и `data/actor/npc.mjs` переписываются; оба сохраняют поля `biography` и `notes`.

| Поле | Схема | По умолчанию |
|---|---|---|
| `characteristics.<ws\|bs\|s\|t\|ag\|int\|per\|wp\|fel>` | `{ base 0–100, advance 0–4, modifier, unnatural ≥ 0 }` (`characteristicField`, `DATA_MODEL.md` §3) | 25 / 0 / 0 / 0 |
| `wounds` | `{ max ≥ 0, damage ≥ 0, crit ≥ 0 }` | 10 / 0 / 0 |
| `fatigue` | int ≥ 0 | 0 |
| `size` | int 1–10 (Таблица 5-6) | 4 |
| `skills.dodge.rank`, `skills.parry.rank` | int 0–4 | 0 |

Только у `NpcData` есть ещё поле `named` (`BooleanField`, по умолчанию `false`): важный или именной NPC либо NPC с «Печатью Судьбы». Оно нужно для настройки `righteousFuryScope = pcAndNamed` (D-035, [Ц4]).

Производные значения (`prepareDerivedData` модели) не хранятся:
- `c.total = characteristicTotal(c.base, c.advance, c.modifier)` (`OW-CHAR-ADVANCE`);
- `c.bonus = unnaturalBonus(max(0, c.total), c.unnatural)` (`OW-CORE-UNNATURAL`).

Схема умений временная, только для среза. В фазе 1 её заменяет `TypedObjectField` из `DATA_MODEL.md` §4.3, с миграцией.

**1.2 Оружие: `data/item/weapon.mjs` → `WeaponData`.** Классы `WeaponData` и `ArmourData` переезжают из `data/item/base-item.mjs` в собственные файлы; `GearData`, `TalentData`, `TraitData` остаются в `base-item.mjs`; `data/_module.mjs` импортирует новые файлы.

| Поле | Схема | По умолчанию |
|---|---|---|
| `class` | `StringField`, choices — ключи `OW.weaponClasses` | `basic` |
| `range` | int ≥ 0 (м) | 0 |
| `rof` | `{ single: BooleanField, semi: int ≥ 0, full: int ≥ 0 }`; 0 — режима нет | `true` / 0 / 0 |
| `damage` | `{ n: int ≥ 1, s: 5 \| 10, flat: int, type }`; `type` — ключ `OW.damageTypes` | 1 / 10 / 0 / `impact` |
| `pen` | int ≥ 0 | 0 |
| `clip` | `{ value ≥ 0, max ≥ 0 }` | 0 / 0 |
| `jammed` | `BooleanField` | `false` |

Урон хранится структурно (`n`, `s`, `flat`), а не формулой. Это расходится с `DATA_MODEL.md` §5.2 (⚙️ A5).

**1.3 Броня: `data/item/armour.mjs` → `ArmourData`.**

| Поле | Схема | По умолчанию |
|---|---|---|
| `ap` | int ≥ 0 | 0 |
| `locations` | `ArrayField(StringField)`, choices — ключи `OW.hitLocations` | `["body"]` |
| `type` | `primitive` / `flak` / `carapace` / `other` (множество `TYPES` в `armour.mjs`) | `flak` |
| `layer` | int (D-043) | 0 |
| `equipped` | `BooleanField` | `true` |

Броня NPC в срезе задаётся тоже предметами `armour`. Числа `armour.<зона>` из `DATA_MODEL.md` §4.4 появятся в фазе 1 (⚙️ A4).

**1.4 Документы.**
- `documents/actor.mjs` → `OnlyWarActor extends Actor`, метод `sliceView()` возвращает `ActorView` (п. 2.1). `_preCreate`: у нового `character` прототип токена — зрение включено, токен связан с актёром, расположение «дружественный» (⚙️ A15); поля, переданные явно в данных создания, не перезаписываются.
- `documents/item.mjs` → `OnlyWarItem extends Item`, метод `weaponView()` возвращает `WeaponView` (п. 2.1).
- Оба класса регистрируются в `init`: `CONFIG.Actor.documentClass`, `CONFIG.Item.documentClass`.

### 2. Чистый модуль `system/module/automation/attack-slice.mjs`

Ограничения модуля:
- без `game`, `canvas`, `Roll`, `foundry`, `ui`;
- импортирует только `data/*` и `dice/*`;
- все броски приходят готовыми числами;
- ошибки входа бросают `RangeError`.

Экспорты помечаются `@rule OW-UI-ATTACK-SLICE`, когда карточка станет `verified`.

**2.1 Формы входа.**

`ActorView`:
- `id` — `actor.uuid`;
- `isPC` — `type === 'character'`;
- `named` — `system.named` у `npc`, `false` у `character`;
- `ch` — итоговые `{ ws, bs, s, t, ag }` (`total`);
- `bonus` — `{ ws, s, t, ag }` (`bonus` из п. 1.1);
- `unnatural` — `{ ws, bs, ag, t }` (поле `unnatural` характеристик);
- `fatigue`, `size`, `wounds` — как в схеме (копия);
- `skills` — `{ dodge, parry }`, ранги 0–4;
- `armour` — список `{ ap, zones, type, layer }`. Берутся предметы `armour` с `equipped` и непустыми `locations`; `zones` — `locations` без повторов;
- `meleeWeapons` — `[{ id, traits: {} }]` по предметам `weapon` с `class === 'melee'` (`id` — id предмета).

`WeaponView`:
- `id` — id предмета;
- `class`, `range`;
- `rof` — `{ single, semi, full }`;
- `damage` — `{ n, s, flat, type }`;
- `pen`;
- `clip` — `{ value, max }`;
- `jammed`.

Режим атаки: `mode = class === 'melee' ? 'melee' : 'ranged'`.

`AttackInput`:
- `action` — `standardAttack` | `semiAuto` | `fullAuto`;
- `distance` — число ≥ 0, только для `ranged`;
- `aim` — 0 | 10 | 20;
- `braced` — boolean;
- `engagedWithTarget` — boolean;
- `engagedOther` — boolean;
- `otherModifier` — целое.

**2.2 `attackActions(weapon)`** возвращает массив id действий в порядке `standardAttack`, `semiAuto`, `fullAuto`:
- класс `melee` — `['standardAttack']`;
- класс `pistol`, `basic` или `heavy`:
  - `standardAttack`, если `rof.single`;
  - `semiAuto`, если `rof.semi > 0`;
  - `fullAuto`, если `rof.full > 0`;
- класс `thrown` или `vehicle` — `[]` (вне среза).

**2.3 `checkAttack({ attacker, weapon, defender, input })`** возвращает `{ ok: true, range }` или `{ ok: false, code }`. Проверки идут строго по порядку, первая сработавшая даёт код:
1. `input.action` не входит в `attackActions(weapon)` — `MODE`.
2. Только для `semiAuto` и `fullAuto`: `canUseAction(action, { weapon: { rof, heavy: class === 'heavy', braced } })` (ACTIONS п. 5). При `ok: false` возвращается его `code` — `REQUIREMENT` (очередь неустановленного тяжёлого оружия; грантов в срезе нет).
3. `mode === 'ranged'` и `weapon.jammed` — `JAMMED`.
4. Вовлечённость: `attackerEngaged = engagedWithTarget || engagedOther`.
5. Только для `ranged`: `range = rangeBand({ distance, range: weapon.range, attackerEngaged, pistol: class === 'pistol' })`.
6. Вызывается `attackPermission({ kind: mode, attackerEngaged, engagedWithTarget, pistol, band: range?.band })`. При `ok: false` возвращается его `code`: `NOT_ENGAGED`, `ENGAGED_RANGED` или `OUT_OF_RANGE`.
7. Только для `ranged`: `cost = ammoCost({ weapon: { rof }, mode: single | burst | full }).cost`. Режим соответствует действию: `standardAttack` → `single`, `semiAuto` → `burst`, `fullAuto` → `full`. Если `clip.value < cost` — `NO_AMMO` (D-101 «а»).

**2.4 `resolveAttack({ attacker, weapon, defender, input, roll, rng })`.** Здесь `roll` — к100 (1–100), `rng` — функция `() => [0, 1)` для стороны в `burstZones`. Шаги:
1. Вызывается `checkAttack`; при `ok: false` его результат возвращается без изменений.
2. Модификаторы собираются в список `{ source, value }` в таком порядке:
   - `attackTestModifiers({ id: action, mode, aim: aim || null, heavy: class === 'heavy', braced })`;
   - `circumstanceModifiers({ test: mode === 'melee' ? 'meleeAttack' : 'rangedAttack', range, target: { size: defender.size } }).modifiers`, переименованные `{ source: id, value }`;
   - `{ source: 'fatigue', value: fatigueModifier(attacker.fatigue) }`, если значение ≠ 0;
   - `{ source: 'other', value: otherModifier }`, если ≠ 0.
3. Цель теста: `t = testTarget(attacker.ch[mode === 'melee' ? 'ws' : 'bs'], values)`; дальше используется `t.target` и `t.capped` [Ц1].
4. Тест. `X = attacker.unnatural[mode === 'melee' ? 'ws' : 'bs']` — сверхъестественность характеристики теста (D-019).
   - очередь: `b = burstHits({ mode: semi | full, rof: rof.semi | rof.full, roll, target: t.target, dosBonus: ⌈X / 2⌉ })`, затем `success = b.success`, `dos = b.dos`, `dof = null`, `hits = b.hits`. Дополнительные ступени входят в `dos` и в число попаданий; `burstHits` добавляет `dosBonus` только к успешному тесту (D-019, `OW-COMBAT-BURST-HITS`);
   - иначе: `r = applyUnnaturalDegrees(resolveRolledTest(roll, t.target), X)`, затем `hits = actionHits('standardAttack', { mode, success: r.success, dos: r.dos, hitMultiplier: 1, wsBonus: attacker.bonus.ws })`. Для `ranged` вместо `wsBonus` передаётся `rof: 1`.
5. Осечка, только для `ranged`: `j = resolveJam({ roll, testSuccess: success, kind: action === 'standardAttack' ? 'single' : 'burst', weapon: { id: weapon.id } })`. Если `j.forcedMiss`, то `hits = 0`. Новое состояние оружия: `weaponJammed = weapon.jammed || j.jammed`.
6. Зоны (только при `hits ≥ 1`):
   - `first = hitLocation({ roll })`;
   - при `hits = 1` зоны — `[first]`, иначе `burstZones({ hits, first, rng })`;
   - `hitList = zones.map((zone, i) => ({ hitId: 'h' + (i + 1), zone }))`.
7. Боезапас списывается при любом исходе (D-101 «г»): `ammoSpent = cost`, `clipAfter = clip.value − cost`. Для `melee` оба поля равны `null`.

Выход:

```
{ ok: true, mode, action, aim, modifiers, target, capped, roll, success, dos, dof,
  jammed, weaponJammed, hits, hitList, ammoSpent, clipAfter }
```

Здесь `jammed = j?.jammed ?? false`.

**2.4а `switchSide(result, hitId)`** — переключение стороны вторичного попадания Мастером (D-016, `OW-COMBAT-BURST-HITS` «Сторона»).
- Допустимо, только если `hitId` — попадание с номером `n ≥ 2` и его зона — рука или нога; иначе `RangeError`. Первое попадание (по Таблице 8-3) не переключается.
- Новые зоны: `burstZones({ hits, first: hitList[0].zone, sideOverride })`, где `sideOverride[m]` для каждого попадания `m ≥ 2` в руку или ногу — его текущая сторона (`left` / `right`), а у попадания `n` — противоположная.
- Выход — копия `result` с новым `hitList`: `hitId` и прочие поля не меняются, у остальных попаданий зоны прежние. Вход не мутируется.

**2.5 Избегание.**
- `evasionAttack(result, attackerId, weaponId)` строит вход атаки `OW-COMBAT-EVASION` п. 0:

  ```
  { id: 'slice', attackerId, mode: result.mode, area: false, storm: false,
    hitList: result.hitList.map(h => ({ hitId: h.hitId, target: 'self', zone: h.zone })),
    attackerWeapon: { id: weaponId }, noDodge: [], noParry: [] }
  ```

- `evasionDefender(defender, attackerId, engagedWithTarget)` строит вход защищающегося:

  ```
  { characteristics: { ag: defender.ch.ag, ws: defender.ch.ws }, agB: defender.bonus.ag,
    skills: defender.skills, engagedWith: engagedWithTarget ? [attackerId] : [],
    meleeWeapons: defender.meleeWeapons }
  ```

- `evasionChoices(...)` возвращает `evasionOptions(evasionAttack(...), evasionDefender(...))` без изменений. Против дальней атаки парирование запрещено [Ц6]: код `RANGED`.
- `resolveEvasion({ result, attackerId, weaponId, defender, engagedWithTarget, choice, roll })`:
  1. Если `evasionChoices(...)[choice.skill].allowed === false`, возвращается `{ ok: false, reason }`.
  2. Внешний модификатор усталости: `external = fatigueModifier(defender.fatigue) ≠ 0 ? [{ source: 'fatigue', value }] : []`.
  3. `et = evasionTarget(atk, def, choice, external)`.
  4. `t0 = evasionTest(et.value, roll, autoFail)`, где `autoFail` — `options.dodge.autoFail === true` при уклонении.
  5. Сверхъестественные ступени (D-019): `test = applyUnnaturalDegrees({ ...t0, extra: t0.success ? t0.dos − 1 : t0.dof − 1 }, X)` (`evasionTest` поля `extra` не выдаёт, а проверка формы требует `extra = (success ? dos : dof) − 1`), где `X = defender.unnatural[choice.skill === 'dodge' ? 'ag' : 'ws']`. Провал не меняется. Готовый `{ success, dos }` — допустимый вход `applyEvasion` (EVASION п. 3).
  6. `a = applyEvasion(atk, def, choice, test)`. Снимаемые попадания выбирает правило по умолчанию модуля (`removeIds` не передаётся).
  7. Выход: `{ ok: true, skill, weaponId, target: et.value, modifiers: et.modifiers, roll, success: test.success, dos: test.dos, negatedIds: a.negatedIds, remainingIds: a.remainingIds }` [Ц2], [Ц7].

**2.6 `resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope })`.**

Вход:
- `hitIds` — оставшиеся попадания в порядке `hitList`;
- `rolls[hitId]` — `{ dice: number[] (weapon.damage.n значений к10, 1–10), critD10: 1–10 }` — обязательно для **каждого** `hitId`, даже если гнев не сработает;
- `furyScope` — `all` | `pcAndNamed`.

Общие значения: `ranged = result.mode === 'ranged'`; `testMode` — `single` для `standardAttack`, иначе `semi` | `full`; `dos = result.dos`.

**Проход 1 — кости и выбор замены.** Для каждого `hitId`:
1. `zone` — из `hitList`.
2. `q[hitId] = resolveHit({ profile: { n, s }, rolls: dice, ranged, aimApplied: result.aim > 0, mode: testMode, dos, hit: true, t: defender.ch.t, ut: defender.unnatural.t })`. Без «Точного» `q.faces[i]` соответствует `q.dice[i]`.
3. Для каждого индекса `i` кости: `v = replacedDieValue({ dos, pool: q.dicePools[i], primitive: q.primitive, proven: q.proven })`. Кандидат — пара `(hitId, i)` с `v > q.dice[i]`.

Замену получает **не больше одного** кандидата на всю атаку (D-032) [Ц3], ⚙️ A1. Для каждого кандидата его попадание считается с заменой и без: `dealt` (шаги 4–6 прохода 2) и записываемый урон `write = resolveFury({ …шаг 7…, dealt }).write` — гнев без пробития записывает 1 и при `dealt 0` (на другие попадания замена не влияет). Выбирается кандидат с наибольшим приростом `write`; при равенстве — с наибольшим приростом `dealt`, затем `raw`; далее — более раннее попадание, затем меньший `i`. Если кандидатов нет, замены нет. Грань с «10» тоже может быть заменена, если это выгодно: гнев от этого не теряется (шаг 7, D-031).

**Проход 2 — урон.** Состояние `w` начинается с `defender.wounds`. Для каждого `hitId` по порядку `hitIds`:
4. `replaceIndex` — выбранный `i`, если это попадание выбрано на проходе 1, иначе `null`. `raw = rawDamage({ dice: q.dice, flat, addSb: mode === 'melee', sb: attacker.bonus.s, dos, replaceIndex, dicePools: q.dicePools, primitive: q.primitive, proven: q.proven }).raw`.
5. Бронебойность: `p = hitPenetration({ profile: { table: weapon.pen }, dos, target: { halvePen: false, zoneViscous: false } })`. Затем `hit = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged }` — стык из `tests/scenarios/ranged.test.mjs`.
6. `a = resolveArmourHit({ zone, raw, tb: q.tb, hit, pieces: defender.armour, wearer: { isPC: defender.isPC } })`. Броню не меняет (износа и коррозии в срезе нет).
7. Праведный гнев: `fury = resolveFury({ success: true, faces: q.faces, dealt: a.dealtTotal, scope: furyScope, attacker: { isPC: attacker.isPC, named: attacker.named }, critRolls: [⌈critD10 / 2⌉] })` [Ц4], D-014, D-035. Передаются **все** выпавшие грани, включая грань заменённой кости: гнев определяется по выпавшим граням, число ступеней гранью не является (D-031).
8. Запись урона: `hd = resolveHitDamage({ wounds: w, n: fury.write, attack: { kind: mode, damageType: weapon.damage.type, zone } })`, затем `w = hd.wounds` [Ц5].
9. Эффект гнева: `furyEffect = fury.critRoll === null ? null : critTable({ damageType, zone, total: fury.critRoll })`.
10. Запись попадания:

    ```
    { hitId, zone, dice: q.dice, d10 /* к5: исходные грани к10 (rolls.dice), иначе null */, replaceIndex, raw, pen: p.armour, tb: q.tb, dealt: a.dealtTotal,
      fury: fury.fury, write: fury.write, normal: hd.normal, critAdded: hd.critAdded,
      critEffect: hd.effect, furyEffect, woundsAfter: w }
    ```

Выход: `{ hits, woundsBefore: defender.wounds, woundsAfter: w }`.

**2.7 `critText({ tableId, row })`** возвращает `{ title, text }`. Данные берутся из `data/tables/<tableId>.mjs`: строка, у которой `rows[k][0]` равна метке `label = row ≥ 10 ? '10+' : String(row)`. Последняя строка таблиц крит. эффектов в данных и в книге помечена `10+`, а `critTable` нормирует накопленный критический урон 10 и больше до `row: 10`. Поддерживаются все таблицы, которые может вернуть `critTable`: 8-7…8-22 (8-6 — таблица снижения характеристик, не таблица эффектов). Таблица вне этого набора или строка не найдена — `RangeError`.

**2.8 `canUndo({ current, after })`** возвращает `true`, когда `current` и `after` совпадают по `max`, `damage` и `crit`.

### 3. Поток в Foundry (`automation/attack-flow.mjs`, `automation/socket.mjs`)

Для `automation/*` действует то же правило, что для остального кода: экспорт с JSDoc `@rule` или `@internal` (`check-rules`). Модуль `attack-flow.mjs` вправе обращаться к `game`, `Roll`, `ChatMessage` и `ui`; вычисления он берёт только из `attack-slice.mjs`.

**3.1 Атака (клиент атакующего, владелец актёра).**
1. Кнопка «Атаковать» у оружия на листе (`data-action="attack"`, `data-item-id`) вызывает `startAttack(actor, item)`. На входе `startAttack`:
   - пользователь не владелец атакующего (`actor.isOwner === false`) — `ui.notifications.warn` и выход (кнопка на листе — не защита доступа);
   - `item.uuid` уже в модульном наборе атак «в обработке» — выход без сообщения (повторный клик / второй диалог); иначе `uuid` заносится в набор синхронно, до первого `await`, и снимается в `finally`.
2. Проверка цели: у пользователя должна быть ровно одна цель (`game.user.targets.size === 1`). У токена цели есть актёр типа `character` или `npc`, и это не сам атакующий. Иначе — `ui.notifications.warn` и выход.
3. Если `attackActions` вернул пустой список — предупреждение и выход.
4. Диалог `DialogV2` (`applications/dialogs/attack-dialog.mjs`) с полями `AttackInput`:
   - `action` — список из `attackActions`;
   - `distance` — только для дальнего боя. По умолчанию равна расстоянию между токенами (`canvas.grid.measurePath` между `center` первых токенов `actor.getActiveTokens()` атакующего и цели; свойства `Actor.tokens` в v14 нет — ревью Q-252 F-08), если оба токена на текущей сцене; иначе поле пустое и обязательное (⚙️ A6). `canvas.grid.measurePath` и `game.user.targets` (п. 3.1, шаг 2) исполнитель сверяет с исходниками установленной v14 так же, как `CONFIG.Dice.randomUniform` (шаг 6);
   - `aim` — 0 / +10 / +20;
   - `braced` — только для класса `heavy`;
   - `engagedWithTarget` — по умолчанию отмечено для ближнего боя;
   - `engagedOther`;
   - `otherModifier` — по умолчанию 0.

   Отмена диалога — выход без последствий. Результат `DialogV2.wait`, не являющийся объектом, — отмена: когда обработчик кнопки возвращает `null`, v14 возвращает идентификатор кнопки (`"cancel"`), закрытие окна — `null` (прогон 2).
5. Вызывается `checkAttack`. При отказе — `ui.notifications.warn` с локализованным кодом; броска нет, боезапас не меняется.
6. Бросок: `roll = await new Roll('1d100').evaluate()`, `rng = () => CONFIG.Dice.randomUniform()`. Затем `resolveAttack`. `CONFIG.Dice.randomUniform` в `FOUNDRY_V14_PITFALLS.md` не описан: исполнитель проверяет его по исходникам установленной v14 (§1 документа); если API другой — берётся равномерный генератор ядра v14, а замена указывается в отчёте задачи.
7. Только для дальнего боя: `item.update({ 'system.clip.value': clipAfter, 'system.jammed': weaponJammed })`.
8. Создаётся сообщение `ChatMessage.create({ speaker, rolls: [roll], content, flags })`:
   - `content` — `templates/chat/attack.hbs`;
   - `flags['only-war']` — по п. 3.4;
   - `state = hits > 0 ? 'awaitingDefence' : 'resolved'`.
9. Исключение после шага 7 (рендер или создание сообщения): `console.error` с результатом `resolveAttack`, `ui.notifications.error` атакующему (клиент, выполнявший атаку; Мастер узнаёт от игрока — карточки атаки в чате нет; ревью Q-256 F-07); боезапас **не** возвращается — его правит Мастер на листе (⚙️ A8, A9).

**3.2 Защита (кнопки карточки атаки → активный Мастер).**
1. Хук `renderChatMessageHTML` (`applications/chat/attack-cards.mjs`) показывает кнопки, только если выполнены все условия:
   - `type === 'attack'`;
   - `state === 'awaitingDefence'`;
   - пользователь — Мастер (`game.user.isGM`, любой, не только активный) или владелец актёра-цели.

   Остальным кнопки скрываются.

   Набор кнопок:
   - «Уклонение» (`ow-dodge`) и «Парирование» (`ow-parry`) — по `evasionChoices`, вычисленному при отрисовке по текущему `ActorView` цели. Запрещённая кнопка не показывается;
   - «Без защиты» (`ow-take`) — всегда;
   - «⇄» (`ow-side`, `data-hit-id`) у каждого вторичного попадания (`n ≥ 2`) в руку или ногу — **только Мастеру**. По клику Мастер локально применяет `switchSide` (п. 2.4а), обновляет флаг `result` и перерисовывает `content`; запрос через сокет не нужен. Перед изменением обработчик перечитывает `message.flags['only-war'].state` и проверяет, что `messageId` не «в обработке» защиты (шаг 4.1, экспорт из `socket.mjs`); иначе клик игнорируется (ревью Q-252 F-09). После начала защиты (`state ≠ 'awaitingDefence'`) кнопки нет: зоны фиксируются до избегания и урона.
2. При парировании с несколькими оружиями ближнего боя открывается `DialogV2` выбора оружия; с одним оружием оно выбирается сразу.
3. Запрос `{ action: 'defence', messageId, userId, choice }`, где `choice` — `{ skill: 'dodge' }`, `{ skill: 'parry', weaponId }` или `{ skill: null }`:
   - если текущий пользователь — `game.user.isActiveGM`, запрос обрабатывается локально;
   - иначе отправляется `game.socket.emit('system.only-war', …)`;
   - если активного Мастера нет (`!game.users.activeGM`), выводится предупреждение и запрос не отправляется.
4. Обработчик у активного Мастера `handleDefence`:
   1. Сообщение должно существовать, иметь `type === 'attack'` и `state === 'awaitingDefence'`; иначе запрос игнорируется (защита от двойного клика).
      Проверка `state` сама по себе от двойного клика не защищает: флаг меняется только после ответа сервера на `message.update`. Поэтому сразу после проверки, **до первого `await`**, `messageId` заносится в модульный `Set` «в обработке» у активного Мастера; запрос с `messageId` из этого набора игнорируется. Запись снимается в `finally` (и при успехе, и при исключении).
   2. Права: отправитель (`game.users.get(userId)`) — Мастер или `defender.testUserPermission(user, 'OWNER')`; неизвестный `userId` или нет прав — запрос игнорируется.
   3. Сразу ставится `state = 'resolving'`.
   4. При `choice.skill`: бросок `1d100`, затем `resolveEvasion` по свежему `defender.sliceView()`. Остаются `remainingIds`. При `{ skill: null }` остаются все `hitId`.
   5. Если попадания остались:
      - на каждое попадание бросаются `${n}d10` и `1d10` (крит гнева), затем `resolveDamage` с `furyScope = game.settings.get('only-war', 'righteousFuryScope')`;
      - выполняется `defender.update({ 'system.wounds': woundsAfter })` — автоматически, без подтверждения (D-144 «б»);
      - создаётся сообщение урона: `templates/chat/damage.hbs`, флаги по п. 3.4.
   6. Сообщение атаки обновляется: `state = 'resolved'`, `evasion`, `damageMessageId`. Его `content` перерисовывается из шаблона по новым флагам.
   7. При исключении:
      - **до** успешного `defender.update` — `state` возвращается в `'awaitingDefence'` (повтор разрешён), `console.error`, Мастеру `ui.notifications.error`;
      - **после** успешного `defender.update` — `state = 'failed'` (кнопок защиты и «⇄» нет; карточка атаки показывает «Защита прервана после записи ран — проверьте раны»), `console.error` с `woundsBefore`, `woundsAfter` и id сообщения урона, если оно создано; Мастеру `ui.notifications.error`. Повторного урона нет; если сообщение урона создано, раны откатываются его кнопкой «Отменить»;
      - обновление `state` в обработчике исключения само обёрнуто в `try/catch`: его ошибка — `console.error` и то же уведомление, исключение из `handleDefence` не выходит (ревью Q-252 F-03).
5. Сокет регистрируется в `ready`: `game.socket.on('system.only-war', data => { if (!game.user.isActiveGM) return; … })`.

**3.3 Отмена урона.** Кнопка «Отменить» (`ow-undo`) на карточке урона показывается только Мастеру (`game.user.isGM`) и только при `undone === false`. Обработчик срабатывает только по клику на саму кнопку. По клику (локально у этого Мастера):
- `messageId` сообщения урона уже в модульном наборе отмен «в обработке» — клик игнорируется; иначе заносится синхронно и снимается в `finally` (ревью Q-252 F-05);
- раны цели читаются после `fromUuid`, непосредственно перед записью; если `canUndo({ current: defender.system.wounds, after: woundsAfter })` — `defender.update({ 'system.wounds': woundsBefore })`, затем `undone = true` и перерисовка карточки; ошибка обновления сообщения после отката ран — `console.error` и `ui.notifications.error` (раны уже возвращены, повторная отмена получит предупреждение `canUndo`);
- иначе выводится предупреждение «Раны цели изменились после этого урона — отмена невозможна», ничего не меняется.

Боезапас, осечку и избегание кнопка не откатывает (⚙️ A9).

**3.4 Флаги сообщений** (`flags['only-war']`, `v: 1`).

Атака:

```
{ v, type: 'attack', attackerUuid, attackerName, defenderUuid, defenderName, weaponId, weaponName,
  attacker: ActorView, weapon: WeaponView, input: AttackInput, result, state, evasion: null | {…},
  damageMessageId: null | string }
```

`state` ∈ {`awaitingDefence`, `resolving`, `resolved`, `failed`} (`failed` — п. 3.2 шаг 4.7). `attacker` и `weapon` — снимки на момент атаки: от них считаются БС и класс оружия при уроне. `result` после переключения стороны (п. 2.4а) хранит уже новые зоны.

Урон:

```
{ v, type: 'damage', attackMessageId, defenderUuid, defenderName, hits, woundsBefore, woundsAfter, undone }
```

**3.5 Содержимое карточек.**
- Карточка атаки:
  - атакующий, оружие, действие, цель;
  - все слагаемые модификаторов и пометка «предел ±60», если `capped`;
  - цель теста, бросок, успех или провал, ступени;
  - «осечка», если `jammed`;
  - число попаданий и зоны; у вторичных попаданий в руку или ногу — кнопка «⇄» для Мастера до защиты (п. 3.2);
  - после защиты — навык, цель, бросок, ступени, снятые попадания.
- Карточка урона: по каждому попаданию —
  - зона, кости (заменённая отмечена — одна на всю атаку; у к5 рядом исходная грань к10 — `d10` записи попадания, по ней определяется гнев, D-014), сырой урон, ББ, БВ, итоговый урон;
  - «Праведный гнев» с записанным числом;
  - раны до и после, добавленный критический урон;
  - для `critEffect` и `furyEffect` — заголовок и текст строки по `critText`;
  - строка «Эффекты накладывает Мастер вручную» (D-144 «в»).

### 4. Листы, настройки, локализация

- **Лист актёра** `applications/sheets/debug-actor-sheet.mjs`: `HandlebarsApplicationMixin(ActorSheetV2)`, регистрируется через `foundry.applications.apps.DocumentSheetConfig.registerSheet` для `character` и `npc`, `makeDefault: true`. Используются:
  - `PARTS` с одним корневым элементом — `templates/actor/debug-sheet.hbs`;
  - `form.submitOnChange: true`;
  - `_prepareContext`.

  Содержимое листа:
  - имя актёра (`name`, ввод; прогон 2);
  - характеристики: `base`, `advance`, `modifier`, `unnatural` (ввод), `total` и `bonus` (только чтение);
  - раны `max`, `damage`, `crit`; усталость; размер;
  - ранги «Уклонения» и «Парирования»;
  - только у `npc` — флажок «Важный NPC» (`named`);
  - список оружия: профиль одной строкой, `clip`, флажок `jammed`, кнопки «Атаковать», «Перезарядить» (`clip.value = clip.max`, ⚙️ A8), «Открыть», «Удалить». Флажок `jammed` и «Перезарядить» подписаны как ручные отладочные операции Мастера (⚙️ A7, A8), а не как действия по правилам; они **видны только Мастеру**, обработчики проверяют `game.user.isGM` (ревью Q-252 F-11);
  - список брони: `ap`, зоны, флажок `equipped`, кнопки «Открыть», «Удалить»;
  - кнопки «Новое оружие» и «Новая броня».

  Действия задаются через `static DEFAULT_OPTIONS.actions`.
- **Лист предмета** `applications/sheets/debug-item-sheet.mjs`: `HandlebarsApplicationMixin(ItemSheetV2)` для `weapon` и `armour`: имя предмета (`name`, ввод; прогон 2) и все поля из п. 1.2 и п. 1.3. Поля `clip.value` и `jammed` у не-Мастера отключены (⚙️ A7, A8; прогон 3).
- **Настройка** `righteousFuryScope`: мир, `config: true`, choices `all` / `pcAndNamed`, по умолчанию `all` (D-035, `ARCHITECTURE.md` §6) [Ц4]. Регистрируется в `settings.mjs`.
- **Локализация:** все строки идут через ключи `OW.Slice.*`, `OW.Setting.righteousFuryScope.*` и подписи полей в `lang/ru.json` и `lang/en.json`; ключи совпадают (`npm run i18n:check`).
- **Стили** — минимальные, в `styles/only-war.css`, с префиксом класса `.only-war`.

## Тест-кейсы

Юнит-тесты чистого модуля `attack-slice.mjs` — в `tests/automation/attack-slice.test.mjs`, в названиях тестов упоминается `OW-UI-ATTACK-SLICE`.

Фикстуры. Общие умолчания `ActorView`, если в фикстуре или кейсе не сказано иное: `named false`, `unnatural { ws: 0, bs: 0, ag: 0, t: 0 }`, `fatigue 0`, `size 4`, `wounds { max: 10, damage: 0, crit: 0 }`, `skills { dodge: 0, parry: 0 }`, `armour []`, `meleeWeapons []`. Умолчания `WeaponView`: `jammed false`, `pen` — «ББ» фикстуры, `clip.max = clip.value`. `id` — латинская буква фикстуры: актёры `'S'`, `'C'`; оружие `'L'`, `'A'`, `'M'`, `'P'`, `'T'`, `'K'`, `'D'`. «С, ДБ 50» и подобное — фикстура с одним изменённым полем (`ch.bs = 50`; бонус пересчитывается, только если сказано).
- **Стрелок С** (`isPC: true`): ББ 40, ДБ 35, С 35 (БС 3), В 30, Лв 35; бонусы `{ ws: 4, s: 3, t: 3, ag: 3 }`.
- **Цель Ц** (`isPC: false`):
  - ББ 35, ДБ 30, С 30, В 30 (БВ 3), Лв 40; бонусы `{ ws: 3, s: 3, t: 3, ag: 4 }`;
  - раны `{ max: 10, damage: 0, crit: 0 }`;
  - «Уклонение» 1, «Парирование» 1;
  - броня — флак `{ ap: 4, zones: ['body'], type: 'flak', layer: 0 }`;
  - нож `meleeWeapons: [{ id: 'knife', traits: {} }]`.
- **Лазган Л:** `basic`, дистанция 100, `rof { single: true, semi: 3, full: 0 }`, урон `{ n: 1, s: 10, flat: 3, type: 'energy' }`, ББ 0, обойма 60/60.
- **Автомат А:** `basic`, 90, `{ true, 3, 10 }`, `{ 1, 10, 3, 'impact' }`, ББ 0, 30/30.
- **Меч М:** `melee`, 0, `{ false, 0, 0 }`, `{ 1, 10, 0, 'rending' }`, ББ 0, 0/0.
- **Лазпистолет П:** `pistol`, 30, `{ true, 2, 0 }`, `{ 1, 10, 2, 'energy' }`, ББ 0, 30/30.
- **Тяжёлый стаббер Т:** `heavy`, 120, `{ false, 0, 10 }`, `{ 1, 10, 4, 'impact' }`, ББ 3, 200/200. **Т′** — Т с `rof { true, 3, 10 }` (условный профиль для проверки требований).
- **Кинжал К:** `melee`, 0, `{ false, 0, 0 }`, `{ 1, 5, 0, 'rending' }`, ББ 0, 0/0 (кость к5 — к10, делённая пополам с округлением вверх).

Ввод по умолчанию: `action 'standardAttack'`, `aim 0`, `braced false`, `engagedWithTarget false`, `engagedOther false`, `otherModifier 0`. У `distance` умолчания нет — для дальнего боя она указана в каждом кейсе. У вызовов `resolveAttack` бросок указан в каждом кейсе, даже если `checkAttack` отклоняет атаку до броска.

| # | Вход | Ожидается | Основание |
|---|---|---|---|
| 1 | С, Л, `standardAttack`, дистанция 50, бросок 14 | `modifiers [{action, +10}]`, цель 45, успех, `dos 4`, `hits 1`, `hitList [{h1, body}]`, `ammoSpent 1`, `clipAfter 59`, `jammed false` | [Ц1]; ACTIONS п. 4; CIRCUMSTANCES п. 1 (50 из 100 — обычная, 0); HIT-LOCATION (14 → 41 → торс) |
| 2 | Урон кейса 1, `dice [8]`, `critD10 1` | замены нет (4 < 8), `raw 11`, `tb 3`, `dealt 4` (11 − 3 − 4), гнева нет, раны 0 → 4 | DAMAGE, ARMOUR; пример книги «07 Атака» (11 − 3 − 4 = 4) |
| 3 | С, Л, `standardAttack`, дистанция 50, бросок 60 | цель 45, провал, `dof 2`, `hits 0`, `hitList []`, `clipAfter 59` (списание при любом исходе), `checkAttack` выдаёт `ok` | [Ц1]; AMMO D-101 «г» |
| 4 | С с ДБ 90, Л, `standardAttack`, дистанция 50, бросок 96 | цель 100, успех `dos 1`, `jammed true`, `weaponJammed true`, `hits 0`, `clipAfter 59` | JAMS (одиночный 96–00, осечка — промах) |
| 5 | С, Л с `jammed: true`, `standardAttack`, дистанция 50, бросок 14 | `{ ok: false, code: 'JAMMED' }`, без броска и списания | п. 2.3, шаг 3 |
| 6 | С, ДБ 50, А, `semiAuto`, дистанция 50, бросок 14, `rng () => 0.9` | `modifiers [{action, 0}]` (сумма 0), цель 50, `dos 4`, `hits 2`, зоны `[body, body]`, `ammoSpent 3`, `clipAfter 27` | BURST-HITS (1 + ⌊(4 − 1) / 2⌋ = 2); Таблица 8-2 |
| 7 | С, ДБ 50, А, `fullAuto`, дистанция 50, бросок 14, `rng () => 0.1` | `modifiers [{action, −10}]`, цель 40, `dos 3`, `hits 3`, зоны `[body, body, leftArm]`, `ammoSpent 10`, `clipAfter 20` | BURST-HITS (по попаданию на ступень); Таблица 8-2, D-016 |
| 8 | Избегание после кейса 7: Ц, уклонение, бросок 35 | цель 40, `dos 1`, `negatedIds [h3]`, `remainingIds [h1, h2]` | [Ц7]; EVASION п. 3 |
| 9 | Как 8, бросок 15 | `dos 3`, сняты `[h1, h2, h3]`, `remainingIds []`; урона нет | [Ц7] |
| 10 | Как 8, бросок 41 | провал, `negatedIds []`, остаются все три | [Ц2] |
| 11 | Урон после кейса 8 (`dos 3`): `h1 { dice [5], critD10 3 }`, `h2 { dice [10], critD10 7 }` | замены нет (3 меньше обеих костей). `h1`: `raw 8`, `dealt 1`, гнева нет, раны 0 → 1. `h2`: `raw 13`, `dealt 6`, гнев, `critRoll 4` (⌈7 / 2⌉), `furyEffect { table-8-16, 4 }`, раны 1 → 7. `woundsAfter { 10, 7, 0 }` | RIGHTEOUS-FURY, D-014; CRITICAL (ударный, торс) |
| 12 | С, М, `standardAttack`, `engagedWithTarget true`, бросок 32 | цель 50, `dos 2`, `hits 1`, зона `leftArm` (32 → 23), `ammoSpent null` | ACTIONS; HIT-LOCATION |
| 13 | Урон кейса 12, `dice [6]`, `critD10 2` | замены нет (2 < 6), `raw 9` (6 + 0 + БС 3), брони на руке нет, `dealt 6`, гнева нет, раны 0 → 6 | «07 Атака» шаг 4 (бонус Силы в ближнем бою); D-035 |
| 14 | Парирование после кейса 12: ножом, бросок 20 | `evasionChoices.parry.allowed true`, цель 35, `dos 2`, снято `[h1]`; урона нет | [Ц6]; EVASION |
| 15 | `evasionChoices` после кейса 1 (дальняя атака) | `dodge.allowed true`, `parry { allowed: false, reason: 'RANGED' }` | [Ц6] |
| 16 | Замена: кейс 1 по Ц без брони, `dice [2]`, `critD10 1` | `replaceIndex 0`, `raw 7` (4 + 3), `dealt 4`; гнева нет (выпала грань 2) | [Ц3]; D-031, D-032; ⚙️ A1 |
| 17 | Кейс 1 с `dice [10]`, `critD10 5` по Ц без брони | замены нет (4 < 10), `raw 13`, `dealt 10`, гнев, `write 10`, `critRoll 3` (⌈5 / 2⌉), `furyEffect { table-8-8, 3 }`, `critEffect null`, раны 0 → 10 | RIGHTEOUS-FURY, D-014; CRITICAL (энергетический, торс) |
| 18 | С, П, `standardAttack`, дистанция 10, бросок 14; Ц с В 40 (БВ 4, `bonus.t 4`) и карапасом `{ ap: 8, zones: ['body'], type: 'carapace', layer: 0 }` вместо флака; `dice [10]`, `critD10 6` | `modifiers [{action, +10}, {range, +10}]` (короткая: 10 < 15), цель 55, `dos 5`; замены нет; `raw 12`, `dealt 0`, гнев: `write 1`, `furyEffect null`, раны 0 → 1 | RIGHTEOUS-FURY (гнев без пробития — 1 урон, без таблицы); CIRCUMSTANCES п. 1 |
| 19 | Урон Л по Ц с ранами `{ 10, 8, 0 }`: `result { mode: 'ranged', action: 'standardAttack', aim: 0, dos: 4, hitList: [{ h1, body }] }`, `dice [9]`, `critD10 1` | `raw 12`, `dealt 5`, `normal 2`, `critAdded 3`, `critEffect { table-8-8, 3 }`, `woundsAfter { 10, 10, 3 }` | [Ц5]; D-019; CRITICAL |
| 20 | `critText({ table-8-8, 3 })` | `title` — заголовок «Таблица 8-8 «Эффекты энергетического критического урона в торс»», `text` — текст строки «3» модуля таблицы | п. 2.7 |
| 21 | Отказы `checkAttack`: М без вовлечённости; Л, дистанция 50, `engagedOther true`; П, дистанция 1, `engagedWithTarget true`; Л, дистанция 450; А с обоймой 2, `semiAuto`, дистанция 50; Л, `fullAuto`, дистанция 50 | `NOT_ENGAGED`; `ENGAGED_RANGED`; `ok`; `OUT_OF_RANGE`; `NO_AMMO`; `MODE` | CIRCUMSTANCES п. 2; AMMO; п. 2.2 |
| 22 | С, П, `standardAttack`, ближний бой (дистанция 1, `engagedWithTarget true`), бросок 14 | модификатора дистанции нет: `modifiers [{action, +10}]` | CIRCUMSTANCES п. 1 (`pistolInMelee`) |
| 23 | С с усталостью 1, Л, `standardAttack`, дистанция 50, бросок 14 | `modifiers [{action, +10}, {fatigue, −10}]`, цель 35 | FATIGUE |
| 24 | С, ДБ 50, Т, `fullAuto`, дистанция 100 (обычная), бросок 14, `rng () => 0.5`, `braced false` / `true` | `{ ok: false, code: 'REQUIREMENT' }` — без броска, `clip` не меняется / `modifiers [{action, −10}]`, цель 40 | ACTIONS п. 4, п. 5 (очередь тяжёлого оружия — только установленного) |
| 25 | С, Л, `standardAttack`, дистанция 2, `aim 20`, `otherModifier 20`, бросок 14 | слагаемые +10, +20, +30 (в упор), +20; `raw 80`, `capped true`, цель 95 (35 + 60) | OW-CORE-DIFFICULTY (предел ±60) |
| 26 | Ц размера 5, С, Л, `standardAttack`, дистанция 50, бросок 14 | `modifiers [{action, +10}, {size, +10}]` | CIRCUMSTANCES п. 4 (Таблица 5-6) |
| 27 | `attackActions`: Л; А; Т; М; `thrown` | `[standardAttack, semiAuto]`; `[standardAttack, semiAuto, fullAuto]`; `[fullAuto]`; `[standardAttack]`; `[]` | п. 2.2 |
| 28 | `furyScope 'pcAndNamed'`; урон Л по Ц: `result` как в кейсе 19, раны `{ 10, 0, 0 }`, `dice [10]`, `critD10 3`; атакующий — С с `isPC false, named false` / `isPC false, named true` / `isPC true` | безымянный NPC: `dealt 6`, гнева нет, `write 6`, `furyEffect null`. Важный NPC и ИП: гнев, `write 6`, `furyEffect { table-8-8, 2 }` | [Ц4]; D-035 |
| 29 | `canUndo`: `current` равен `after`; `current.damage` отличается | `true`; `false` | п. 2.8 |
| 30 | Одна замена на атаку: урон после кейса 7 без защиты (`dos 3`, зоны `[body, body, leftArm]`), `h1 { dice [1] }`, `h2 { dice [2] }`, `h3 { dice [2] }`, у всех `critD10 1` | кандидаты: `h1` (+2 к `raw`, +0 к `dealt`), `h2` (+1, +0), `h3` (+1, +1). Замена только у `h3`: `replaceIndex` `null` / `null` / `0`. `h1`: `raw 4`, `dealt 0`; `h2`: `raw 5`, `dealt 0`; `h3`: `raw 6`, брони на руке нет, `dealt 3`. `woundsAfter { 10, 3, 0 }` | [Ц3]; D-032; ⚙️ A1 |
| 31 | Замена грани 10 у к5: С с ББ 70, К, `standardAttack`, `engagedWithTarget true`, бросок 14; урон `dice [10]`, `critD10 5` | цель 80, `dos 7`, зона `body`. Кость к5 = 5, замена выгодна (7 > 5): `replaceIndex 0`, `raw 10` (7 + 0 + БС 3), `dealt 3` (10 − 3 − 4). Гнев сохраняется (выпала грань 10): `write 3`, `critRoll 3`, `furyEffect { table-8-20, 3 }`; раны 0 → 3 | [Ц3]; D-031; RIGHTEOUS-FURY |
| 32 | С, ДБ 50, Т′, `standardAttack`, дистанция 100, бросок 14, `braced false` | `modifiers [{action, +10}, {heavyUnbraced, −30}]`, цель 30, `dos 2`, `hits 1`, `clipAfter 199` | ACTIONS п. 4 (одиночный выстрел без установки — −30) |
| 33 | С, ДБ 50, Т′, `semiAuto`, дистанция 100, `braced false`, бросок 14; то же с `jammed: true` | `checkAttack` и `resolveAttack` — `{ ok: false, code: 'REQUIREMENT' }` в обоих случаях (требование проверяется раньше осечки); бросок не используется, списания нет | ACTIONS п. 5; п. 2.3, шаг 2 |
| 34 | Накопленный крит ≥ 10: урон Л по Ц с ранами `{ 10, 10, 8 }`, `result` как в кейсе 19, `dice [9]`, `critD10 1`; затем `critText(critEffect)` | `raw 12`, `dealt 5`, `normal 0`, `critAdded 5`, `woundsAfter { 10, 10, 13 }`, `critEffect { table-8-8, 10 }`; `critText` берёт строку `10+` таблицы 8-8 | [Ц5]; CRITICAL; п. 2.7 |
| 35 | Резаный урон в ногу: `result { mode: 'melee', action: 'standardAttack', aim: 0, dos: 2, hitList: [{ h1, rightLeg }] }`, С, М, Ц с ранами `{ 10, 9, 0 }`, `dice [7]`, `critD10 1`; затем `critText(critEffect)` | `raw 10` (7 + 0 + БС 3), брони на ноге нет, `dealt 7`, `normal 1`, `critAdded 6`, `critEffect { table-8-22, 6 }`; `title` — «Таблица 8-22 «Эффекты резаного критического урона в ногу»», `text` — строка «6» | CRITICAL; п. 2.7 |
| 36 | `critText({ table-8-6, 1 })`; `critText({ table-8-8, 0 })` | `RangeError`; `RangeError` | п. 2.7 |
| 37 | Сверхъестественность в атаке: С с `unnatural.bs 3`, Л, `standardAttack`, дистанция 50, бросок 14; то же, бросок 60 | цель 45 (X цель не меняет), `dos 6` (4 + ⌈3 / 2⌉); при броске 60 — провал, `dof 2` без изменений | D-019; OW-CORE-UNNATURAL |
| 38 | Сверхъестественность в очереди: С с ДБ 50 и `unnatural.bs 2`, А, `semiAuto`, дистанция 50, бросок 35, `rng () => 0.9`; то же без `unnatural` | `dos 3`, `hits 2`, зоны `[body, body]`; без `unnatural` — `dos 2`, `hits 1` | D-019; BURST-HITS (`dosBonus`) |
| 39 | Сверхъестественность в избегании: после кейса 7 Ц с `unnatural.ag 2`, уклонение, бросок 35; то же, бросок 41 | цель 40, `dos 2` (1 + 1), `negatedIds [h2, h3]`, `remainingIds [h1]`; при броске 41 — провал, сняты `[]` | D-019; [Ц7]; EVASION п. 3 |
| 39а | Как 39, бросок 55 (провал на 2 ступени) | провал, `dof 2` без изменений, сняты `[]`; ошибки формы нет (`extra = dof − 1`) | D-019; п. 2.5, шаг 5 |
| 40 | `switchSide` после кейса 7: `h3`; затем `h1` и `h2` | зоны `[body, body, rightArm]`, `hitId` те же, исходный `result` не изменён; для `h1` (первое попадание) и `h2` (торс) — `RangeError` | D-016; п. 2.4а |
| 41 | Изолированная фикстура `resolveDamage` (зоны заданы напрямую, а не получены одной очередью по Таблице 8-2). Замена и гнев без пробития: Д (`basic`, 90, `{ true, 3, 10 }`, `{ 2, 10, 0, 'impact' }`, ББ 0, 30/30); `result { mode: 'ranged', action: 'fullAuto', aim: 0, dos: 5, hitList: [{ h1, body }, { h2, leftArm }] }`; С; Ц с бронёй `[{ ap: 11, zones: ['body'], type: 'carapace', layer: 0 }, { ap: 5, zones: ['leftArm'], type: 'flak', layer: 0 }]`; `h1 { dice [10, 1], critD10 3 }`, `h2 { dice [4, 4], critD10 1 }` | кандидаты: `h1` кость 1 (+4 к `raw`, `dealt` 0 → 1, но `write` 1 → 1: гнев уже записывает 1), `h2` кость 0 или 1 (+1, `dealt` 0 → 1, `write` 0 → 1). Замена у `h2`, индекс 0. `h1`: `replaceIndex null`, `raw 11`, `dealt 0`, гнев, `write 1`, `furyEffect null`; `h2`: `replaceIndex 0`, `raw 9`, `dealt 1`, `write 1`. `woundsAfter { 10, 2, 0 }` (при замене у `h1` было бы 1) | D-032; RIGHTEOUS-FURY («dealt ≤ 0» — 1 урон); ⚙️ A1 |

**Тесты слоя Foundry** (без запуска Foundry, с подменой глобальных объектов, как в `tests/system-init.test.mjs`):
- **модели:** ключи схем из п. 1;
- **производные:** при `base 35, advance 2, modifier −5, unnatural 1` получается `total 40, bonus 5`;
- **виды:** `sliceView` и `weaponView` по подставным документам: неэкипированная броня и броня без зон не попадают в `armour`;
- **инициализация:** `init` регистрирует классы документов, листы, настройку `righteousFuryScope`;
- **модели:** у `NpcData` есть `named`, у `CharacterData` — нет; `sliceView` даёт `named` по п. 2.1;
- **сокет:** `handleDefence` игнорирует сообщение с `state !== 'awaitingDefence'` и запрос пользователя без прав (подставные `game.messages` и `fromUuid`).

## Ручная проверка в Foundry v14 (пользователь, в конце среза — D-144 «д»)

1. Мир на системе запускается без ошибок в консоли.
2. Создать персонажа «Стрелок» и NPC «Культист». Открывается отладочный лист; изменения характеристик сохраняются; `total` и `bonus` пересчитываются.
3. Стрелку добавить лазган (кейс-фикстура Л) и меч; Культисту — флак `ap 4` на торс и нож; Культисту «Уклонение» 1.
4. Поставить оба токена на сцену; выбрать Культиста целью; у лазгана нажать «Атаковать». В диалоге подставлена дистанция между токенами.
5. Атака без цели или с двумя целями — предупреждение, сообщения нет.
6. Попадание: в карточке видны слагаемые, цель, бросок, ступени, зона; обойма −1.
7. Под игроком Культиста (или Мастером) — кнопки «Уклонение» и «Без защиты»; «Парирования» против стрельбы нет. Игрок без прав кнопок не видит.
8. «Без защиты» — карточка урона; раны Культиста изменились на «итог»; повторный клик по кнопкам атаки ничего не делает.
9. «Отменить» (Мастер) возвращает раны; повторно кнопки нет. Если раны изменить вручную до отмены — предупреждение, раны не меняются.
10. Короткая и длинная очередь автоматом: несколько зон; Мастер кнопкой «⇄» меняет сторону вторичного попадания в руку или ногу, игрок этой кнопки не видит; уклонение снимает попадания по ступеням; урон только по оставшимся; заменённая кость отмечена не больше чем у одного попадания.
11. Ближний бой мечом с отметкой «вовлечён»: кнопка «Парирование» есть; без отметки — отказ «не вовлечён».
12. Выстрел из заклинившего оружия — отказ; снятие флажка «Заклинило» на листе возвращает оружие.
13. Игрок-владелец Культиста нажимает «Уклонение», когда Мастер в сети, — всё проходит; без Мастера — предупреждение.
14. Настройка «Праведный гнев: только ИП и важные NPC» — у обычного NPC-атакующего гнева нет; после отметки «Важный NPC» (`named`) на листе NPC гнев есть.
15. Тяжёлый стаббер без отметки «Установлено» — длинная очередь отклоняется, обойма не меняется.

## Разбиение на задачи кода (после `verified`)

1. **Модели и виды:**
   - `data/fields.mjs`, `data/actor/base-actor.mjs`, `character.mjs`, `npc.mjs`;
   - `data/item/weapon.mjs`, `armour.mjs`, `data/_module.mjs`;
   - `documents/actor.mjs`, `documents/item.mjs`;
   - тесты моделей и видов.
2. **Чистый модуль** `automation/attack-slice.mjs` и тесты кейсов 1–41 (с 39а).
3. **Сторона атакующего:**
   - листы актёра и предмета, диалог атаки;
   - `startAttack`, карточка атаки, шаблоны, локализация, настройка;
   - регистрация в `only-war.mjs`.
4. **Сторона защиты:**
   - `renderChatMessageHTML`, сокет, `handleDefence`;
   - карточка урона, отмена;
   - тесты сокета.

Задачи 1 и 2 можно делать параллельно. Задача 3 зависит от 1 и 2, задача 4 — от 3.

## Пробелы и решения

Решения D-144 «а»–«д» — от пользователя. Пункты ⚙️ — допущения аналитика для среза; их подтверждает пользователь при приёмке.

- ⚙️ **A1 — какую кость заменить, выбирает автоматика.** Правила: замена — не больше одной кости на всю атаку (D-032); грань с «10» заменять можно, гнев сохраняется (D-031). Само автоматическое решение — не правило книги: [Ц3] оставляет выбор атакующему. Допущение среза — только способ выбора: из выгодных замен берётся дающая наибольший прирост записываемого урона (`write`, с учётом 1 урона от гнева без пробития), затем `dealt`, затем `raw`, затем более раннее попадание (п. 2.6, проход 1; кейсы 30, 41). Это максимизирует сумму ран от атаки, но не учитывает иных игровых последствий: например, игрок мог бы предпочесть замену ради пробития и строки крита гнева. Право выбора остаётся правилом книги, но в текущем срезе ручного выбора нет — это ограничение среза для приёмки пользователем; ручной выбор и настройка `automation.autoSubstituteDoS` из `AUTOMATION.md` §10 — фаза 2.
- ⚙️ **A2 — реакции не считаются.** Избегание доступно один раз на карточку атаки. Правило «одна реакция за раунд» соблюдают игроки, учёт реакций — фаза 5 (трекер, `canReact` / `spendReaction`).
- **A3 — снято** (Q-242 B5). Дополнительные ступени сверхъестественной характеристики — правило D-019, они применяются: одиночная атака — п. 2.4, шаг 4 (`applyUnnaturalDegrees`); очередь — `burstHits({ dosBonus })`; избегание — п. 2.5, шаг 5. Бэклог B-062 закрыт этой карточкой.
- ⚙️ **A4 — броня NPC — предметы.** Числа брони по зонам из `DATA_MODEL.md` §4.4 — фаза 1.
- ⚙️ **A5 — урон оружия хранится полями `n`, `s`, `flat`, `type`,** а не формулой. Конвертер формул и импорт — фаза 1; `DATA_MODEL.md` §5.2 обновить в фазе 1.
- ⚙️ **A6 — дистанция** подставляется по токенам и редактируется в диалоге. Автоматическая вовлечённость по токенам (`automation.range`) — фаза 4/6. Флажки вовлечённости ставит игрок.
- ⚙️ **A7 — осечка снимается флажком `jammed` на листе** — ручная отладочная операция Мастера, на листе подписана так. Правила снятия (`clearJam`, `OW-COMBAT-JAMS`) — фаза 4.
- ⚙️ **A8 — «Перезарядить»** заполняет обойму без траты действия и без предмета боеприпасов — ручная отладочная операция, на листе подписана так. Перезарядка по правилам — фаза 4.
- ⚙️ **A9 — «Отменить» откатывает только раны цели** и только если они не менялись после урона. Боезапас и осечку Мастер правит на листе.
- ⚙️ **A10 — признак важного NPC хранится флажком `named`.** Правило D-035: при `pcAndNamed` гнев вызывают ИП, важные и именные NPC и NPC с «Печатью Судьбы». В срезе все три вида NPC отмечаются одним флажком `system.named`, который ставит Мастер; отдельного счётчика «Печати Судьбы» нет (фаза 3/5).
- ⚙️ **A11 — разрешение защиты выполняет активный Мастер** (броски избегания и урона — у него). Без Мастера в сети защита недоступна.
- ⚙️ **A13 — отправитель запроса защиты не удостоверяется сервером.** `game.socket` v14 — обычный сокет без личности отправителя; `userId` в запросе задаёт сам клиент (ревью Q-252 F-02). Проверка прав по `userId` защищает от ошибок интерфейса, но не от игрока, вручную шлющего сокет-события из консоли. Худший исход — выбор защиты за чужую цель; броски и расчёт всё равно у Мастера. Для среза принято (доверие за столом); надёжная проверка — фаза 6 (запрос через документ с правами или серверный маршрут).
- ⚙️ **A14 — блокировки среза действуют в пределах одного клиента** (атака — у атакующего, защита — у активного Мастера, отмена — у нажавшего Мастера). Не покрыто (ревью Q-256, остатки F-03, F-05, F-09): запись ран сохранена сервером, но клиент Мастера получил ошибку — состояние возвращается в `awaitingDefence`, повтор возможен; новая запись ран цели в промежутке между проверкой `canUndo` и записью отмены — отмена её затирает; «⇄» второго Мастера, пока у него не появилось новое состояние карточки. Все три требуют одновременных действий в окне в доли секунды или сбоя сети; для отладочного среза принято. Надёжная запись (транзакция через документ / сравнение перед записью на сервере) — фаза 6.
- ⚙️ **A15 — прототип токена персонажа** (прогон 2): у `character` при создании включено зрение, токен связан с актёром и дружественный — иначе Игрок не видит сцену своим токеном. У `npc` — умолчания Foundry. Полные настройки токенов — фаза 6.
- ⚙️ **A12 — очередь бьёт одну цель.** Все попадания очереди идут в выбранную цель; перенос лишних попаданий на соседние цели ([[Only War — Книга правил/08 Бой/Действия/Короткая очередь (Semi-Auto Burst)]]) — фаза 4 вместе с трекером и шаблонами.
- Цель `helpless` (атака с бонусом ББ атакующего) в срез не входит — состояний нет (фаза 5).
- Дубль на тесте атаки (товарищ, [[Only War — Книга правил/08 Бой/07 Атака#Шаг 2: Атакующий бросает тест]]) в срезе не обрабатывается: товарищей нет.

## Ловушки памяти
- Ступени: `dos = 1 + ⌊(цель − бросок) / 10⌋` (`OW-CORE-DEGREES`). При цели 50 и броске 14 это 4, а не 5 (кейсы 6, 11).
- Короткая очередь: `1 + ⌊(dos − 1) / 2⌋` попаданий, не больше РО (`OW-COMBAT-BURST-HITS`). Длинная — по одному на ступень. Сам код этого не считает — вызывает `burstHits`.
- Осечка одиночного выстрела — 96–00, очереди — 94–00 (`OW-COMBAT-JAMS`). Осечка — промах даже при успехе (кейс 4).
- Бонус Силы прибавляется только в ближнем бою (шаг 4 «07 Атака»; `addSb` по классу, D-035) (кейс 13).
- Гнев без пробития — ровно 1 урон и без таблицы (кейс 18). С пробитием — `write = dealt`, а эффект гнева крит. урона не добавляет.
- Против стрельбы парирования нет [Ц6] (кейс 15).
- Уклонение от очереди снимает **по одному попаданию на ступень** [Ц7], от одиночной атаки — само попадание.
- Стык PENETRATION → ARMOUR: поля `penCover` / `penArmour` / `penArmourNoViscous` (не `cover` / `armour`).
- к5 крита гнева — `⌈к10 / 2⌉` (D-014), не нативный `1d5`.
- Замена кости ступенями — **одна на всю атаку**, а не на каждое попадание очереди (D-032, кейс 30). Выбор — по приросту `write`, а не `dealt`: гнев без пробития уже записывает 1 (кейс 41).
- Заменённая грань «10» гнев **сохраняет**: в `resolveFury` идут все выпавшие грани (D-031, кейс 31).
- Очередь из неустановленного тяжёлого оружия запрещена (`REQUIREMENT`), а −30 — только одиночному выстрелу (кейсы 24, 32, 33).
- Последняя строка таблиц крит. эффектов — метка `10+`, а не `10`; таблицы — 8-7…8-22 (кейсы 34–36).
- Сверхъестественные ступени входят в `dos` атаки и избегания, только при успехе (D-019, кейсы 37–39).

## Журнал
- 2026-12-09 — черновик (аналитик), D-144.
- 2026-12-09 — исправления по ревью Q-242 (B1–B8) и замечаниям Q-243 (1–5): одна замена на атаку, гнев заменённой «10», требование очереди тяжёлого оружия, таблицы 8-7…8-22 и метка `10+`, ступени D-019, флажок `named`, полные фикстуры, переключение стороны (кейсы 30–40) (аналитик).
- 2026-12-09 — исправления по ревью Q-244 (B1: выбор замены по `write`, кейс 41; B2: явные входы кейсов 21–26, 33, 37) и Q-245 (форма `extra` в п. 2.5, кейс 39а) (аналитик).
- 2026-12-09 — `verified`: Q-246 PASS_WITH_NOTES, Q-247 PASS; редакционные правки по Q-246 (кейс 41 помечен изолированной фикстурой, уточнена формулировка A1), правила и кейсы не менялись (аналитик).
- 2026-12-09 — **Код** (срез, задача 2, C-056): `system/module/automation/attack-slice.mjs` — экспорты п. 2 (`attackActions`, `checkAttack`, `resolveAttack`, `switchSide`, `evasionAttack`, `evasionDefender`, `evasionChoices`, `resolveEvasion`, `resolveDamage`, `critText`, `canUndo`); тесты кейсов 1–41 и 39а — `tests/automation/attack-slice.test.mjs`. Кейс 24 дополнен входом `rng` (при `braced true` очередь даёт 3 попадания, `burstZones` нужна сторона) — вопрос исполнителя, ожидания не менялись (аналитик).
- 2026-12-09 — **Код** (срез, задача 1, C-055): `data/fields.mjs` (`intField`, `characteristicField`, `woundsField`); `BaseActorData` (`data/actor/base-actor.mjs`, `prepareDerivedData` через `characteristicTotal` / `unnaturalBonus`), `CharacterData`, `NpcData` (+ `named`); `WeaponData`, `ArmourData` в собственных файлах; `OnlyWarActor.sliceView()`, `OnlyWarItem.weaponView()` (п. 2.1). Тесты — `tests/foundry/slice-models.test.mjs`; подставной `foundry` в `tests/system-init.test.mjs` дополнен классами полей. Регистрация в `only-war.mjs` — задача 3 (аналитик).
- 2026-12-09 — **Код** (срез, задача 3, C-057): регистрация документов, листов, шаблонов и настройки `righteousFuryScope` в `init`; `automation/attack-flow.mjs` — `startAttack` (п. 3.1, флаги п. 3.4); диалог атаки `applications/dialogs/attack-dialog.mjs` (`DialogV2.wait`, `defaultDistance` по `canvas.grid.measurePath`); отладочные листы актёра и предмета (п. 4); шаблоны `templates/{actor,item}/debug-sheet.hbs`, `templates/chat/attack.hbs` (содержимое п. 3.5 без кнопок); `config.mjs` — словарь `armourTypes`; локализация `OW.Slice.*`, `OW.Setting.righteousFuryScope.*`, подписи полей. Тесты — `tests/foundry/slice-attacker.test.mjs`. Допущения для ручной проверки: `CONFIG.Dice.randomUniform`, `canvas.grid.measurePath`, `game.user.targets`, `DialogV2.wait`, `actor.tokens` (аналитик).
- 2026-12-09 — **Код** (срез, задача 4, C-058): сторона защиты. `automation/socket.mjs` (новый) — `handleDefence` по п. 3.2 шаг 4 (сообщение существует, `type attack`, `state awaitingDefence` — иначе игнор; права: Мастер или `defender.testUserPermission(user, 'OWNER')` — иначе игнор; сразу `state = 'resolving'`; при `choice.skill` — бросок к100 и `resolveEvasion` по свежему `sliceView()` цели (`engagedWithTarget` — из `input` флага; при `{ skill: null }` остаются все `hitId`; при недоступной защите — исключение); по каждому оставшемуся попаданию броски `${n}d10` и к10 гнева (`roll.dice[0].results`), `resolveDamage` с `furyScope` из настройки `righteousFuryScope`, `defender.update({ 'system.wounds': woundsAfter })` автоматически (D-144 «б»); сообщение урона `templates/chat/damage.hbs` с флагами п. 3.4 (`type damage`, `attackMessageId`, `hits`, `woundsBefore/After`, `undone: false`); сообщение атаки — `state 'resolved'`, `evasion`, `damageMessageId`, контент перерисован из шаблона по новым флагам; при исключении — `state` откат в `'awaitingDefence'`, `console.error`, `ui.notifications.error` Мастеру. `registerSocket()` в `ready`: канал `system.only-war`, обработчик только у активного Мастера. `undoDamage` (п. 3.3): `canUndo` → `defender.update woundsBefore`, `undone = true`, перерисовка; иначе предупреждение `OW.Slice.undoBlocked` без изменений (боезапас, осечка, избегание не откатываются — ⚙️ A9). `automation/attack-flow.mjs` — `requestDefence` (п. 3.2 шаг 3): у активного Мастера — локально `handleDefence`, иначе `game.socket.emit('system.only-war', …)`, без активного Мастера — предупреждение и запрос не отправляется; `renderAttackHTML(flag)` — общий рендер карточки атаки из флагов (создание, «⇄», после защиты). `applications/chat/attack-cards.mjs` (новый) — `registerChatCards` в `init`: хук `renderChatMessageHTML`; кнопки защиты только при `type attack` и `state awaitingDefence`, Мастеру или владельцу актёра-цели (иначе удаляются из DOM); «Уклонение»/«Парирование» — по `evasionChoices` от свежего `sliceView()` цели, запрещённая не показывается; «Без защиты» — всегда; «⇄» (`data-side`, `data-hit-id`) — только Мастеру, только у `n ≥ 2` в руку/ногу; клик «⇄» — локально: `switchSide`, обновление флага `result` и перерисовка `content`, без сокета; парирование с несколькими оружиями — `DialogV2` выбора (имена из документов предметов), с одним — сразу. `templates/chat/attack.hbs` — блок защиты после ответа (навык, цель, бросок, ступени, снятые попадания) и кнопки; `templates/chat/damage.hbs` (новый) — карточка урона п. 3.5: зона, кости (заменённая отмечена — одна на атаку), сырой урон, ББ, БВ, итог, «Праведный гнев» с записанным числом, добавленный критический урон, `critEffect`/`furyEffect` — заголовок и текст строки через `critText` (сборка в `renderDamageHTML`), раны до/после, строка «Эффекты накладывает Мастер вручную» (D-144 «в»), кнопка «Отменить» только при `undone === false`. `only-war.mjs` — `registerChatCards()` в `init`, `registerSocket()` в `ready`, хелпер `owIsLimb` (зона рука/нога для «⇄»). `system.json` — `htmlFields` npc: `biography`, `notes` (поле переименовано в C-055, замечание ревью Q-249). Локализация — ключи `OW.Slice.defence.*`, `OW.Slice.evasionBlock.*`, `OW.Slice.damage.*`, `noActiveGM`, `defenceError`, `undoBlocked`; ru/en совпадают. Стили — кнопки карточек, кости урона (заменённая выделена), эффекты. Тесты `tests/foundry/slice-defence.test.mjs` (8): «сокет» — регистрация канала в `ready`; `handleDefence` игнорирует `state !== 'awaitingDefence'` и запрос пользователя без прав (подставные `game.messages` и `fromUuid`); защита «без защиты» — раны обновлены, сообщение урона с флагами п. 3.4, `state 'resolved'`; защита уклонением — `negatedIds`/`remainingIds` в флагах, урон по оставшимся; откат `state` при исключении; отмена (`canUndo` true → раны `woundsBefore`, `undone true`; false → предупреждение, без изменений). `tests/system-init.test.mjs` и `tests/foundry/slice-attacker.test.mjs` — mock `Hooks.on` (карточки чата). Проверка — npm run check 1216/1216. `status` переведён в `implemented` — последняя задача среза.
- 2026-12-09 — при переносе C-058 из `system.json` убран служебный ключ `comment` (маркер `@rule` для check-rules в манифесте Foundry не нужен), `system.json` исключён из `code:`; правка `htmlFields` npc сохранена (аналитик).
- 2026-12-09 — по ручной сверке кода C-058 при приёме Q-251: п. 3.2 шаг 4.1 — блокировка `messageId` до первого `await` (проверки `state` от двойного клика мало); шаг 4.2 — неизвестный `userId` игнорируется; п. 3.2 п. 1 и п. 3.3 — «Мастер» = `isGM`; обработчик «Отменить» — только по кнопке. Задача C-059 (аналитик).
- 2026-12-09 — **Код** (срез, C-059): исправления по приёму Q-251 — `prepareDamageCard` вешает `undoDamage` только на клик по `[data-undo]` (п. 3.3); `handleDefence` — модульный `Set` `messageId` «в обработке», проверка и добавление синхронно до первого `await`, снятие в `finally` (двойной клик не даёт двойной урон; после отката `state` сообщение обрабатывается снова); `senderAllowed` при неизвестном `userId` игнорирует запрос (п. 3.2 шаг 4.2); кнопки защиты, «⇄» и «Отменить» — по `game.user.isGM` (любой Мастер), обработка запроса — по-прежнему у активного Мастера (п. 3.2 п. 1, п. 3.3). Тесты `tests/foundry/slice-defence.test.mjs` +4: два вызова `handleDefence` подряд без `await` — урон один раз, набор освобождён в `finally` (повторная обработка после отката проверена через исключение), неизвестный `userId`, клик вне `[data-undo]` / по кнопке, не-активный Мастер видит кнопки. Проверка — npm run check 1220/1220.
- 2026-12-10 — по перепроверке Q-252 (FAIL): п. 3.1 — проверка владельца и блокировка по `item.uuid` на входе `startAttack`, дистанция через `actor.getActiveTokens()`, шаг 9 (сбой после списания); п. 3.2 — «⇄» перепроверяет `state` и блокировку защиты, шаг 4.7 — состояние `failed` после записи ран (без повторного урона), защищённое восстановление; п. 3.3 — блокировка отмены; п. 4 — «Перезарядить» / «Заклинило» только Мастеру; ⚙️ A13 — отправитель сокета не удостоверяется. Задача C-061 (аналитик).
- 2026-12-10 — **Код** (срез, C-061): исправления по перепроверке Q-252 — `only-war.mjs` F-01: `DocumentSheetConfig.registerSheet` получает классы `foundry.documents.Actor`/`Item` (не строки), в `registerSocket` комментарий ⚙️ A13 (отправитель сокета не удостоверяется); `attack-flow.mjs` F-04/F-06/F-07: проверка `actor.isOwner` на входе, модульный Set по `item.uuid` «в обработке» (синхронно до первого `await`, снятие в `finally`, второй одновременный вызов — тихий выход без списания), сбой рендера/создания сообщения после списания обоймы — `console.error` с результатом `resolveAttack` и `ui.notifications.error`, боезапас не возвращается (⚙️ A8/A9); `attack-dialog.mjs` F-08: `defaultDistance` — центры `actor.getActiveTokens()[0]` через `canvas.grid.measurePath` (свойства `Actor.tokens` в v14 нет), п. 9: `attackFormHTML` — корень `<div class="only-war ow-attack-dialog">` без вложенного `<form>` (внешнюю форму создаёт DialogV2); `socket.mjs` F-03: шаг 4.7 — флаг «раны записаны» после успешного `defender.update`, исключение после — `state = 'failed'` (console.error с woundsBefore/woundsAfter/id сообщения урона; карточка перерисована с текстом failed, кнопок нет; повторного урона нет, раны откатывает «Отменить»), восстановление state в собственном try/catch; F-09: экспорт `isDefenceInFlight(messageId)`, «⇄» перечитывает `message.flags['only-war'].state` и игнорирует клик при блокировке; F-05: `undoDamage` — модульный Set `messageId` (синхронно, снятие в `finally`), раны читаются после `fromUuid` непосредственно перед записью, ошибка `message.update` после отката — `console.error` + `ui.notifications.error`, раны уже возвращены (повторная отмена получит предупреждение `canUndo`); F-10: `renderDamageHTML` — поле `replaced` на каждой кости (индекс 0 валиден), `damage.hbs` — отметка по `d.replaced`; F-11: «Перезарядить»/«Заклинило» — `{{#if ../isGM}}` в `debug-sheet.hbs` и `game.user.isGM` в обработчиках `debug-actor-sheet.mjs`; F-02 не исправляется — комментарий ⚙️ A13 в `registerSocket`. Тесты: `tests/system-init.test.mjs` (мок `registerSheet` — классы, строки отклоняются), `tests/foundry/slice-attacker.test.mjs` +5 (isOwner, два вызова без `await`, сбой создания, `defaultDistance` по `getActiveTokens`, форма без вложенного `<form>`), `tests/foundry/slice-defence.test.mjs` +7 (failed после записи ран — `defender.update` ровно один раз, сбой восстановления, «⇄» в окне блокировки и по `state`, две параллельные отмены, сбой обновления сообщения урона, replaced-кость при индексе 0; `renderTemplate` теперь рендерит реальные шаблоны Handlebars из node_modules), `tests/foundry/slice-templates.test.mjs` (новый, F-10/F-11 — реальный рендер `debug-sheet.hbs`/`damage.hbs`). Проверка — npm run check 1241/1241.
- 2026-12-10 — по повторному ревью Q-256: п. 3.1 шаг 9 — уведомление только атакующему (F-07); ⚙️ A14 — остатки F-03/F-05/F-09 (межклиентские гонки и «запись сохранена, ответ потерян») приняты как ограничение среза; тесты обработчиков — C-063 (аналитик).
- 2026-12-10 — **Код** (срез, C-063): тестовые пробелы Q-256 (только тесты, код не менялся) — F-11: обработчики `reload`/`toggleJammed` через `DebugActorSheet.DEFAULT_OPTIONS.actions` с подставным `this` — при `isGM: false` `item.update` не вызван, при Мастере — вызван (`tests/foundry/slice-attacker.test.mjs`, поведение, а не только шаблон); F-05: две отмены одного сообщения без `await` с mock-`defender.update`, откладывающим применение ран на тик — `defender.update` ровно один раз (мутация `undoInFlight` → две записи, тест роняется); F-09: клик «⇄» в окне обработки защиты — тест дожидается завершения защиты и всех отложенных `message.update` и проверяет неизменность `flags.only-war.result` (мутация проверки `state`/`isDefenceInFlight` в `onSideButton` роняет тест); F-03: карточка в состоянии `failed` после хука `renderChatMessageHTML` — хук удаляет из DOM и `[data-defence]`, и `[data-side]` (шаблон failed рендерит разметку «⇄» без блока защиты — убирает именно хук). Мутации проверены локально (по одной, с восстановлением): F-11 guard-ы `if (false)` → тест упал; F-05 `if (undoInFlight…)` → `if (false)` → упал; F-09 удаление guard-а `onSideButton` → упал; F-03 хук без удаления side-кнопок → упал. Проверка — npm run check 1251/1251.
- 2026-12-10 — **Код** (срез, C-064): исправления по прогону 1 настоящей v14 — `item/debug-sheet.hbs`: помощников `selected`/`contains` в v14 нет — выбор `<select>` через `selectOptions` (варианты `classChoices`/`damageTypeChoices`/`damageSizeChoices`/`armourTypeChoices` собирает `_prepareContext` DebugItemSheet из `CONFIG.OW`, `localize=true`), зоны брони — `locationChoices` с признаком `checked` из контекста и одноимённые чекбоксы `system.locations` (FormDataExtended собирает массив — ArrayField; снятие всех отметок не отправляет поле, документ не ломается); `actor/debug-sheet.hbs`: `(join …)` → готовая строка `locationsLine` из `_prepareContext` (локализованные подписи зон); листы — `position.height` (700/560) и `overflow-y: auto` для корня частей (PITFALLS §5); «Новое оружие» — профиль `class: 'melee'`, `range: 0` (умолчания модели не тронуты); `startAttack` — `RangeError` из чистого модуля и видов (шаги 2–7) до броска и списания: `console.error` + `ui.notifications.error` «Ошибка данных: <сообщение>» (ключ `OW.Slice.dataError`), иные исключения — как раньше; `tools/lint-v14.mjs` — статическая проверка шаблонов: каждый помощник (`{{name …}}`/`{{#name …}}`/`(name …)`) — из перечня PITFALLS §5 или зарегистрирован в `only-war.mjs`, иначе ошибка с файлом и строкой (пути контекста без аргументов не считаются); тесты: настоящим Handlebars с **только** перечнем §5 и помощниками системы (`join`/`selected`/`contains` убраны), рендер листа предмета (weapon/armour) и листа актёра с бронёй из `_prepareContext` — выбранные значения и отмеченные зоны соответствуют данным, тест инструмента (`{{join a ", "}}` → ошибка; текущие шаблоны — без ошибок), тест ошибки данных. Проверка — npm run check 1258/1258, lint-v14: OK (260 ключей).
- 2026-12-11 — по прогону 2 пользователя в Foundry v14: п. 3.1 шаг 4 — нерезультат-объект `DialogV2.wait` = отмена («Отмена» давала «Ошибка данных: input — объект AttackInput»); п. 4 — поле имени на листах актёра и предмета; п. 1.4 и ⚙️ A15 — прототип токена `character` (зрение, связь, дружественный). Код — аналитик, ревью — Q-259.
- 2026-12-11 — по прогону 3: п. 2.6 шаг 10 и п. 3.5 — у к5 запись попадания хранит исходные грани к10 (`d10`), карточка урона показывает их рядом с костью (гнев по грани 10 не виден по «5»); п. 4 — на листе предмета `clip.value` и `jammed` у не-Мастера отключены (⚙️ A7, A8: Игрок отмечал осечку через лист предмета). Код — аналитик, ревью — Q-259.
- 2026-12-11 — **Срез принят пользователем** (D-145): ручная проверка в Foundry v14, прогоны 1–3 (сборки 0.1.1–0.1.3), все 21 пункт ✅, включая п. 13 при `pcAndNamed`. Находки прогонов исправлены (C-064, правки аналитика «Run 2/3 fixes»); ревью кода — Q-257…Q-259.
- 2026-12-11 — **Код** (срез, C-065): исправления по ревью Q-257 — Q257-1: перехват `RangeError` «ошибка данных» в `startAttackInner` сужен до шагов до записи (виды `sliceView`/`weaponView`, `checkAttack`, бросок, `resolveAttack`), `item.update` шага 7 — вне перехвата: отказ обновления предмета после броска обрабатывается как раньше (исключение, не `OW.Slice.dataError`), блокировка `attacksInFlight` снимается внешним `finally` (тест: `item.update` бросает `RangeError` после броска → нет уведомления dataError, сообщение нет, следующая атака тем же оружием проходит; мутация «update под try» роняет тест); Q257-2: `damageSizeChoices` — `value` строками ("5"/"10"), `damageSizeSelected` — `String(system.damage.s)` в контексте (`sys.damage?.s`), сохранение не менялось (`NumberField` приводит строку формы); тестовый `selectOptions` — по декларации v14 без неявного приведения (`selected === value`), проверены выбор и 5, и 10; Q257-3: `lintTemplate` разбирает `{{{…}}}` (raw-output — тот же Missing helper), блок без аргументов `{{#name}}` — помощник, если имя не встроенная блочная форма ядра (`if`/`unless`/`each`/`with`); путь-блок без точки (`{{#list}}`) считается помощником — в шаблонах среза не используется (стратегия в отчёте); Q257-4: `{{else if x}}`/`{{else unless x}}`/`{{else each …}}` — имя после `else` проверяется по перечню как обычный вызов, `{{else}}` без ветки — безопасен; явные безопасные формы в тесте: `this`, `else`, `@index`, `@last`, `@root.x`, `../x`. Тесты: `tests/tools/lint-v14.test.mjs` +2 (triple-stash/no-arg-блоки; else-ветки и безопасные формы), `tests/foundry/slice-templates.test.mjs` (строгий helper, 5/10), `tests/foundry/slice-attacker.test.mjs` +1 (Q257-1). Текущие шаблоны — без находок линтера. Проверка — npm run check 1263/1263, lint-v14: OK (262 ключа).
- 2026-12-11 — **Код** (C-070): правки по ревью Q-260/Q-259 — `attack-flow.mjs` (шаг 7): `item.update`, вернувший `undefined` (отмена `_preUpdate`/хуком, v14 `Promise<this | undefined>`), останавливает атаку как исключение — карточка не создаётся, `ui.notifications.error` «Ошибка данных» (ключ `OW.Slice.dataError`), блокировка снимается внешним finally; тесты Q260-2 — строковый контракт `damageSizeChoices[].value`/`damageSizeSelected` и `damage.s`-NumberField схемы (integer, choices [5,10]); тесты Q-259 — порядок d10 по индексам у многокостного к5 (D-014), частичный `prototypeToken` и вето родителя в `_preCreate` персонажа, `docName`+`required` у имени актёра (`tests/foundry/slice-{attacker,templates,models,defence}.test.mjs`). 3 мутации (проверка undefined, числовой контракт, reverse d10) — каждая роняет свой тест.
- 2026-12-11 — **Код** (B-064, C-069): `attack-slice.mjs` по Q-263 — только входы экспортов: `checkAttack`/`resolveAttack` → `optionalObject` + `requireObject(attacker/defender/input)` (null/массив/строка — `RangeError`); поведение среза (D-145) не менялось. Append-тест в `tests/automation/attack-slice.test.mjs`; 43 теста; отчёт `rules-spec/digests/2026-12-11-code-b064-group4-C-069.md`.
- 2026-12-11 — **Код** (C-073, фаза 1): расширение срезовых поверхностей предметов без изменения поведения среза — `item/weapon.mjs`/`item/armour.mjs`: поля среза пп. 1.2–1.3 без изменений, добавлены `reload`/`qualities`/`physical`/`rules` (владелец — `OW-DATA-ITEM`); `weaponView()` не менялся (B-066); `debug-item-sheet.mjs` + `debug-sheet.hbs`: типы листа — все шесть типов фазы 1 (`OW-DATA-ITEM` п. 8), у weapon — выбор перезарядки, у новых типов — минимальные поля; в обоих файлах двойная атрибуция `@rule OW-DATA-ITEM` + `@rule OW-UI-ATTACK-SLICE`. Тесты среза: обновлены только разрешённые ожидания (списки ключей схем оружия/брони в `slice-models`/`system-init`, типы листа в `slice-attacker`) и добавлены мок-классы полей (SetField/ObjectField/TypedObjectField). Детали — в журнале `OW-DATA-ITEM` и отчёте `rules-spec/digests/2026-12-11-code-phase1-item-C-073.md`.
- 2026-12-11 — **Код** (C-074, фаза 1): расширение срезовых поверхностей актёров без изменения поведения среза — `data/actor/{base-actor,character,npc}.mjs`: хранимые поля среза п. 1.1 без изменений (`characteristicField`/`woundsField`/`size`), добавлены `skills` TypedObjectField по `SKILLS` и поля фазы 1 (владелец — `OW-DATA-ACTOR`); `documents/actor.mjs`: `sliceView()` — ранги умений через `getSkillRank`, доспех — `armourPieces()` (форма п. 5.7 OW-DATA-ACTOR: новые поля и перенумерация слоёв), остальные поля вида без изменений; `debug-actor-sheet.mjs`/шаблон — минимальные поля фазы 1 (опыт/судьба/склонности у character, ОБ статблока у npc); двойная атрибуция `@rule OW-DATA-ACTOR` + `@rule OW-UI-ATTACK-SLICE`. Тесты среза: обновлены только разрешённые (Q-262 B4) — списки ключей схем актёра (`slice-models`, `system-init`), форма доспеха в `sliceView`; фикстуры `skills` и остальные ожидания не менялись. Детали — в журнале `OW-DATA-ACTOR` и отчёте `rules-spec/digests/2026-12-11-code-phase1-actor-C-074.md`.
