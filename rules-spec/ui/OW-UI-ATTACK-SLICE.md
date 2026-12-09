---
id: OW-UI-ATTACK-SLICE
title: Срез Foundry — атака, избегание, урон и крит (интеграционная карточка)
status: draft
phase: 2
verified_by:
code: []
tests: []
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
- избегание: «Уклонение» или «Парирование» [Ц2], [Ц6]; ступени снимают попадания очереди [Ц7];
- урон каждого оставшегося попадания:
  - бросок урона, замена кости ступенями (п. 2.5, ⚙️ A1);
  - бронебойность, броня зоны, БВ;
  - праведный гнев;
  - запись в раны и критический урон [Ц5];
- урон применяется **автоматически**; у Мастера есть кнопка «Отменить»;
- критический эффект — **только текст** строки таблицы. Эффекты Мастер накладывает вручную;
- минимальный отладочный лист, общий для `character` и `npc`, и минимальный лист предметов `weapon` / `armour`.

**Не входит** (каждый пункт ведёт к фазе по `ROADMAP.md`):
- остальные действия Таблицы 8-1 и учёт действий хода;
- учёт реакций за раунд (⚙️ A2);
- прицеливание как действие: в диалоге есть только поле бонуса;
- особенности оружия, включая «Надёжное», «Ненадёжное» и «Разрывное»;
- боеприпасы-предметы, перезарядка как действие;
- снятие осечки по правилам `OW-COMBAT-JAMS`;
- товарищи и дубль (`OW-COMBAT-DOUBLES-COMRADE`);
- укрытие, силовые поля, таланты;
- ступени от сверхъестественных характеристик в тестах (⚙️ A3);
- состояния и эффекты критов;
- трекер боя, боевая панель, Active Effects;
- импорт профилей, компендиумы.

### 1. Модели данных

Все числовые поля задаются как `NumberField({ required: true, nullable: false, integer: true, initial })` (`FOUNDRY_V14_PITFALLS.md` §4, `DATA_MODEL.md` §3). Фабрики полей лежат в `system/module/data/fields.mjs`.

**1.1 Актёр: `data/actor/base-actor.mjs` → `BaseActorData`.** От него наследуются `CharacterData` и `NpcData`; оба сохраняют поля `biography` и `notes`.

| Поле | Схема | По умолчанию |
|---|---|---|
| `characteristics.<ws\|bs\|s\|t\|ag\|int\|per\|wp\|fel>` | `{ base 0–100, advance 0–4, modifier, unnatural ≥ 0 }` (`characteristicField`, `DATA_MODEL.md` §3) | 25 / 0 / 0 / 0 |
| `wounds` | `{ max ≥ 0, damage ≥ 0, crit ≥ 0 }` | 10 / 0 / 0 |
| `fatigue` | int ≥ 0 | 0 |
| `size` | int 1–10 (Таблица 5-6) | 4 |
| `skills.dodge.rank`, `skills.parry.rank` | int 0–4 | 0 |

Производные значения (`prepareDerivedData` модели) не хранятся:
- `c.total = characteristicTotal(c.base, c.advance, c.modifier)` (`OW-CHAR-ADVANCE`);
- `c.bonus = unnaturalBonus(max(0, c.total), c.unnatural)` (`OW-CORE-UNNATURAL`).

Схема умений временная, только для среза. В фазе 1 её заменяет `TypedObjectField` из `DATA_MODEL.md` §4.3, с миграцией.

**1.2 Оружие: `data/item/weapon.mjs` → `WeaponData`.**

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
- `documents/actor.mjs` → `OnlyWarActor extends Actor`, метод `sliceView()` возвращает `ActorView` (п. 2.1).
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
- `ch` — итоговые `{ ws, bs, s, t, ag }` (`total`);
- `bonus` — `{ ws, s, t, ag }` (`bonus` из п. 1.1);
- `unnatural` — `{ t }`;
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
2. `mode === 'ranged'` и `weapon.jammed` — `JAMMED`.
3. Вовлечённость: `attackerEngaged = engagedWithTarget || engagedOther`.
4. Только для `ranged`: `range = rangeBand({ distance, range: weapon.range, attackerEngaged, pistol: class === 'pistol' })`.
5. Вызывается `attackPermission({ kind: mode, attackerEngaged, engagedWithTarget, pistol, band: range?.band })`. При `ok: false` возвращается его `code`: `NOT_ENGAGED`, `ENGAGED_RANGED` или `OUT_OF_RANGE`.
6. Только для `ranged`: `cost = ammoCost({ weapon: { rof }, mode: single | burst | full }).cost`. Режим соответствует действию: `standardAttack` → `single`, `semiAuto` → `burst`, `fullAuto` → `full`. Если `clip.value < cost` — `NO_AMMO` (D-101 «а»).

**2.4 `resolveAttack({ attacker, weapon, defender, input, roll, rng })`.** Здесь `roll` — к100 (1–100), `rng` — функция `() => [0, 1)` для стороны в `burstZones`. Шаги:
1. Вызывается `checkAttack`; при `ok: false` его результат возвращается без изменений.
2. Модификаторы собираются в список `{ source, value }` в таком порядке:
   - `attackTestModifiers({ id: action, mode, aim: aim || null, heavy: class === 'heavy', braced })`;
   - `circumstanceModifiers({ test: mode === 'melee' ? 'meleeAttack' : 'rangedAttack', range, target: { size: defender.size } }).modifiers`, переименованные `{ source: id, value }`;
   - `{ source: 'fatigue', value: fatigueModifier(attacker.fatigue) }`, если значение ≠ 0;
   - `{ source: 'other', value: otherModifier }`, если ≠ 0.
3. Цель теста: `t = testTarget(attacker.ch[mode === 'melee' ? 'ws' : 'bs'], values)`; дальше используется `t.target` и `t.capped` [Ц1].
4. Тест:
   - очередь: `b = burstHits({ mode: semi | full, rof: rof.semi | rof.full, roll, target: t.target })`, затем `success = b.success`, `dos = b.dos`, `dof = null`, `hits = b.hits`;
   - иначе: `r = resolveRolledTest(roll, t.target)`, затем `hits = actionHits('standardAttack', { mode, success, dos, hitMultiplier: 1, wsBonus: attacker.bonus.ws })`. Для `ranged` вместо `wsBonus` передаётся `rof: 1`.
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
  4. `test = evasionTest(et.value, roll, autoFail)`, где `autoFail` — `options.dodge.autoFail === true` при уклонении.
  5. `a = applyEvasion(atk, def, choice, test)`. Снимаемые попадания выбирает правило по умолчанию модуля (`removeIds` не передаётся).
  6. Выход: `{ ok: true, skill, weaponId, target: et.value, modifiers: et.modifiers, roll, success, dos, negatedIds: a.negatedIds, remainingIds: a.remainingIds }` [Ц2], [Ц7].

**2.6 `resolveDamage({ result, weapon, attacker, defender, hitIds, rolls, furyScope })`.**

Вход:
- `hitIds` — оставшиеся попадания в порядке `hitList`;
- `rolls[hitId]` — `{ dice: number[] (weapon.damage.n значений к10, 1–10), critD10: 1–10 }`;
- `furyScope` — `all` | `pcAndNamed`.

Состояние `w` начинается с `defender.wounds`. Для каждого `hitId` по порядку:
1. `zone` берётся из `hitList`. `ranged = result.mode === 'ranged'`. `testMode`: для `standardAttack` — `single`, иначе `semi` | `full`.
2. `q = resolveHit({ profile: { n, s }, rolls: dice, ranged, aimApplied: result.aim > 0, mode: testMode, dos: result.dos, hit: true, t: defender.ch.t, ut: defender.unnatural.t })`. Без «Точного» `q.faces[i]` соответствует `q.dice[i]`.
3. Замена кости ступенями [Ц3], ⚙️ A1:
   - кандидаты — индексы `i`, для которых `replacedDieValue({ dos, pool: q.dicePools[i], primitive: q.primitive, proven: q.proven }) > q.dice[i]` и при этом грань не вызывает гнев (не `q.faces[i].furyEligible && q.faces[i].face ≥ 10`);
   - `replaceIndex` — кандидат с наименьшим `q.dice[i]`, при равенстве — с меньшим индексом;
   - если кандидатов нет, `replaceIndex = null`.
4. `raw = rawDamage({ dice: q.dice, flat, addSb: mode === 'melee', sb: attacker.bonus.s, dos, replaceIndex, dicePools: q.dicePools, primitive: q.primitive, proven: q.proven }).raw`.
5. Бронебойность: `p = hitPenetration({ profile: { table: weapon.pen }, dos, target: { halvePen: false, zoneViscous: false } })`. Затем `hit = { penCover: p.cover, penArmour: p.armour, penArmourNoViscous: p.armourNoViscous, ranged }` — стык из `tests/scenarios/ranged.test.mjs`.
6. `a = resolveArmourHit({ zone, raw, tb: q.tb, hit, pieces: defender.armour, wearer: { isPC: defender.isPC } })`. Броню не меняет (износа и коррозии в срезе нет).
7. Праведный гнев: `fury = resolveFury({ success: true, faces: q.faces без элемента replaceIndex (D-031), dealt: a.dealtTotal, scope: furyScope, attacker: { isPC: attacker.isPC }, critRolls: [ceil(critD10 / 2)] })` [Ц4], D-014.
8. Запись урона: `hd = resolveHitDamage({ wounds: w, n: fury.write, attack: { kind: mode, damageType: weapon.damage.type, zone } })`, затем `w = hd.wounds` [Ц5].
9. Эффект гнева: `furyEffect = fury.critRoll === null ? null : critTable({ damageType, zone, total: fury.critRoll })`.
10. Запись попадания:

    ```
    { hitId, zone, dice: q.dice, replaceIndex, raw, pen: p.armour, tb: q.tb, dealt: a.dealtTotal,
      fury: fury.fury, write: fury.write, normal: hd.normal, critAdded: hd.critAdded,
      critEffect: hd.effect, furyEffect, woundsAfter: w }
    ```

Выход: `{ hits, woundsBefore: defender.wounds, woundsAfter: w }`.

**2.7 `critText({ tableId, row })`** возвращает `{ title, text }`. Данные берутся из `data/tables/<tableId>.mjs`: строка, у которой `rows[k][0] === String(row)`. Поддерживаются все таблицы, которые может вернуть `critTable` (8-6…8-21). Если таблица или строка не найдена — `RangeError`.

**2.8 `canUndo({ current, after })`** возвращает `true`, когда `current` и `after` совпадают по `max`, `damage` и `crit`.

### 3. Поток в Foundry (`automation/attack-flow.mjs`, `automation/socket.mjs`)

Для `automation/*` действует то же правило, что для остального кода: экспорт с JSDoc `@rule` или `@internal` (`check-rules`). Модуль `attack-flow.mjs` вправе обращаться к `game`, `Roll`, `ChatMessage` и `ui`; вычисления он берёт только из `attack-slice.mjs`.

**3.1 Атака (клиент атакующего, владелец актёра).**
1. Кнопка «Атаковать» у оружия на листе (`data-action="attack"`, `data-item-id`) вызывает `startAttack(actor, item)`.
2. Проверка цели: у пользователя должна быть ровно одна цель (`game.user.targets.size === 1`). У токена цели есть актёр типа `character` или `npc`, и это не сам атакующий. Иначе — `ui.notifications.warn` и выход.
3. Если `attackActions` вернул пустой список — предупреждение и выход.
4. Диалог `DialogV2` (`applications/dialogs/attack-dialog.mjs`) с полями `AttackInput`:
   - `action` — список из `attackActions`;
   - `distance` — только для дальнего боя. По умолчанию равна расстоянию между токенами (`canvas.grid.measurePath`), если оба токена на текущей сцене; иначе поле пустое и обязательное (⚙️ A6);
   - `aim` — 0 / +10 / +20;
   - `braced` — только для класса `heavy`;
   - `engagedWithTarget` — по умолчанию отмечено для ближнего боя;
   - `engagedOther`;
   - `otherModifier` — по умолчанию 0.

   Отмена диалога — выход без последствий.
5. Вызывается `checkAttack`. При отказе — `ui.notifications.warn` с локализованным кодом; броска нет, боезапас не меняется.
6. Бросок: `roll = await new Roll('1d100').evaluate()`, `rng = () => CONFIG.Dice.randomUniform()`. Затем `resolveAttack`.
7. Только для дальнего боя: `item.update({ 'system.clip.value': clipAfter, 'system.jammed': weaponJammed })`.
8. Создаётся сообщение `ChatMessage.create({ speaker, rolls: [roll], content, flags })`:
   - `content` — `templates/chat/attack.hbs`;
   - `flags['only-war']` — по п. 3.4;
   - `state = hits > 0 ? 'awaitingDefence' : 'resolved'`.

**3.2 Защита (кнопки карточки атаки → активный Мастер).**
1. Хук `renderChatMessageHTML` (`applications/chat/attack-cards.mjs`) показывает кнопки, только если выполнены все условия:
   - `type === 'attack'`;
   - `state === 'awaitingDefence'`;
   - пользователь — Мастер или владелец актёра-цели.

   Остальным кнопки скрываются.

   Набор кнопок:
   - «Уклонение» (`ow-dodge`) и «Парирование» (`ow-parry`) — по `evasionChoices`, вычисленному при отрисовке по текущему `ActorView` цели. Запрещённая кнопка не показывается;
   - «Без защиты» (`ow-take`) — всегда.
2. При парировании с несколькими оружиями ближнего боя открывается `DialogV2` выбора оружия; с одним оружием оно выбирается сразу.
3. Запрос `{ action: 'defence', messageId, userId, choice }`, где `choice` — `{ skill: 'dodge' }`, `{ skill: 'parry', weaponId }` или `{ skill: null }`:
   - если текущий пользователь — `game.user.isActiveGM`, запрос обрабатывается локально;
   - иначе отправляется `game.socket.emit('system.only-war', …)`;
   - если активного Мастера нет (`!game.users.activeGM`), выводится предупреждение и запрос не отправляется.
4. Обработчик у активного Мастера `handleDefence`:
   1. Сообщение должно существовать, иметь `type === 'attack'` и `state === 'awaitingDefence'`; иначе запрос игнорируется (защита от двойного клика).
   2. Права: отправитель — Мастер или `defender.testUserPermission(user, 'OWNER')`; иначе запрос игнорируется.
   3. Сразу ставится `state = 'resolving'`.
   4. При `choice.skill`: бросок `1d100`, затем `resolveEvasion` по свежему `defender.sliceView()`. Остаются `remainingIds`. При `{ skill: null }` остаются все `hitId`.
   5. Если попадания остались:
      - на каждое попадание бросаются `${n}d10` и `1d10` (крит гнева), затем `resolveDamage` с `furyScope = game.settings.get('only-war', 'righteousFuryScope')`;
      - выполняется `defender.update({ 'system.wounds': woundsAfter })` — автоматически, без подтверждения (D-144 «б»);
      - создаётся сообщение урона: `templates/chat/damage.hbs`, флаги по п. 3.4.
   6. Сообщение атаки обновляется: `state = 'resolved'`, `evasion`, `damageMessageId`. Его `content` перерисовывается из шаблона по новым флагам.
   7. При исключении: `state` возвращается в `'awaitingDefence'`, `console.error`, Мастеру выводится `ui.notifications.error`.
5. Сокет регистрируется в `ready`: `game.socket.on('system.only-war', data => { if (!game.user.isActiveGM) return; … })`.

**3.3 Отмена урона.** Кнопка «Отменить» (`ow-undo`) на карточке урона показывается только Мастеру и только при `undone === false`. По клику:
- если `canUndo({ current: defender.system.wounds, after: woundsAfter })` — `defender.update({ 'system.wounds': woundsBefore })`, затем `undone = true` и перерисовка карточки;
- иначе выводится предупреждение «Раны цели изменились после этого урона — отмена невозможна», ничего не меняется.

Боезапас, осечку и избегание кнопка не откатывает (⚙️ A9).

**3.4 Флаги сообщений** (`flags['only-war']`, `v: 1`).

Атака:

```
{ v, type: 'attack', attackerUuid, attackerName, defenderUuid, defenderName, weaponId, weaponName,
  attacker: ActorView, weapon: WeaponView, input: AttackInput, result, state, evasion: null | {…},
  damageMessageId: null | string }
```

`attacker` и `weapon` — снимки на момент атаки: от них считаются БС и класс оружия при уроне.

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
  - число попаданий и зоны;
  - после защиты — навык, цель, бросок, ступени, снятые попадания.
- Карточка урона: по каждому попаданию —
  - зона, кости (заменённая отмечена), сырой урон, ББ, БВ, итоговый урон;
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
  - характеристики: `base`, `advance`, `modifier`, `unnatural` (ввод), `total` и `bonus` (только чтение);
  - раны `max`, `damage`, `crit`; усталость; размер;
  - ранги «Уклонения» и «Парирования»;
  - список оружия: профиль одной строкой, `clip`, флажок `jammed`, кнопки «Атаковать», «Перезарядить» (`clip.value = clip.max`, ⚙️ A8), «Открыть», «Удалить»;
  - список брони: `ap`, зоны, флажок `equipped`, кнопки «Открыть», «Удалить»;
  - кнопки «Новое оружие» и «Новая броня».

  Действия задаются через `static DEFAULT_OPTIONS.actions`.
- **Лист предмета** `applications/sheets/debug-item-sheet.mjs`: `HandlebarsApplicationMixin(ItemSheetV2)` для `weapon` и `armour`, все поля из п. 1.2 и п. 1.3.
- **Настройка** `righteousFuryScope`: мир, `config: true`, choices `all` / `pcAndNamed`, по умолчанию `all` (D-035, `ARCHITECTURE.md` §6) [Ц4]. Регистрируется в `settings.mjs`.
- **Локализация:** все строки идут через ключи `OW.Slice.*`, `OW.Setting.righteousFuryScope.*` и подписи полей в `lang/ru.json` и `lang/en.json`; ключи совпадают (`npm run i18n:check`).
- **Стили** — минимальные, в `styles/only-war.css`, с префиксом класса `.only-war`.

## Тест-кейсы

Юнит-тесты чистого модуля `attack-slice.mjs` — в `tests/automation/attack-slice.test.mjs`, в названиях тестов упоминается `OW-UI-ATTACK-SLICE`.

Фикстуры:
- **Стрелок С** (`isPC: true`): ББ 40, ДБ 35, С 35 (БС 3), В 30, Лв 35; бонусы `{ ws: 4, s: 3, t: 3, ag: 3 }`; усталость 0.
- **Цель Ц** (`isPC: false`):
  - Лв 40, ББ 35, В 30 (БВ 3), `unnatural.t` 0, размер 4;
  - раны `{ max: 10, damage: 0, crit: 0 }`;
  - «Уклонение» 1, «Парирование» 1;
  - броня — флак `{ ap: 4, zones: ['body'], type: 'flak', layer: 0 }`;
  - нож `meleeWeapons: [{ id: 'knife', traits: {} }]`.
- **Лазган Л:** `basic`, дистанция 100, `rof { single: true, semi: 3, full: 0 }`, урон `{ n: 1, s: 10, flat: 3, type: 'energy' }`, ББ 0, обойма 60/60.
- **Автомат А:** `basic`, 90, `{ true, 3, 10 }`, `{ 1, 10, 3, 'impact' }`, ББ 0, 30/30.
- **Меч М:** `melee`, 0, `{ false, 0, 0 }`, `{ 1, 10, 0, 'rending' }`, ББ 0, 0/0.
- **Лазпистолет П:** `pistol`, 30, `{ true, 2, 0 }`, `{ 1, 10, 2, 'energy' }`, ББ 0, 30/30.
- **Тяжёлый стаббер Т:** `heavy`, 120, `{ false, 0, 10 }`, `{ 1, 10, 4, 'impact' }`, ББ 3, 200/200.

Ввод по умолчанию: `aim 0`, `braced false`, `engagedWithTarget false`, `engagedOther false`, `otherModifier 0`.

| # | Вход | Ожидается | Основание |
|---|---|---|---|
| 1 | С, Л, `standardAttack`, дистанция 50, бросок 14 | `modifiers [{action, +10}]`, цель 45, успех, `dos 4`, `hits 1`, `hitList [{h1, body}]`, `ammoSpent 1`, `clipAfter 59`, `jammed false` | [Ц1]; ACTIONS п. 4; CIRCUMSTANCES п. 1 (50 из 100 — обычная, 0); HIT-LOCATION (14 → 41 → торс) |
| 2 | Урон кейса 1, `dice [8]`, `critD10 1` | замены нет (4 < 8), `raw 11`, `tb 3`, `dealt 4` (11 − 3 − 4), гнева нет, раны 0 → 4 | DAMAGE, ARMOUR; пример книги «07 Атака» (11 − 3 − 4 = 4) |
| 3 | С, Л, `standardAttack`, бросок 60 | провал, `hits 0`, `hitList []`, `clipAfter 59` (списание при любом исходе), `checkAttack` выдаёт `ok` | [Ц1]; AMMO D-101 «г» |
| 4 | Стрелок с ДБ 90, Л, `standardAttack`, бросок 96 | цель 100, успех `dos 1`, `jammed true`, `weaponJammed true`, `hits 0`, `clipAfter 59` | JAMS (одиночный 96–00, осечка — промах) |
| 5 | Л с `jammed: true`, `standardAttack` | `{ ok: false, code: 'JAMMED' }`, без броска и списания | п. 2.3.2 |
| 6 | С, ДБ 50, А, `semiAuto`, дистанция 50, бросок 14, `rng () => 0.9` | `modifiers [{action, 0}]` (сумма 0), цель 50, `dos 4`, `hits 2`, зоны `[body, body]`, `ammoSpent 3`, `clipAfter 27` | BURST-HITS (1 + ⌊(4 − 1) / 2⌋ = 2); Таблица 8-2 |
| 7 | С, ДБ 50, А, `fullAuto`, дистанция 50, бросок 14, `rng () => 0.1` | `modifiers [{action, −10}]`, цель 40, `dos 3`, `hits 3`, зоны `[body, body, leftArm]`, `ammoSpent 10`, `clipAfter 20` | BURST-HITS (по попаданию на ступень); Таблица 8-2, D-016 |
| 8 | Избегание после кейса 7: Ц, уклонение, бросок 35 | цель 40, `dos 1`, `negatedIds [h3]`, `remainingIds [h1, h2]` | [Ц7]; EVASION п. 3 |
| 9 | Как 8, бросок 15 | `dos 3`, сняты `[h1, h2, h3]`, `remainingIds []`; урона нет | [Ц7] |
| 10 | Как 8, бросок 41 | провал, `negatedIds []`, остаются все три | [Ц2] |
| 11 | Урон после кейса 8 (`dos 3`): `h1 dice [5]`, `h2 dice [10]`, `critD10` у `h2` — 7 | `h1`: `raw 8`, `dealt 1`, раны 0 → 1. `h2`: `raw 13`, `dealt 6`, гнев, `critRoll 4` (⌈7 / 2⌉), `furyEffect { table-8-16, 4 }`, раны 1 → 7. `woundsAfter { 10, 7, 0 }` | RIGHTEOUS-FURY, D-014; CRITICAL (ударный, торс) |
| 12 | С, М, `standardAttack`, `engagedWithTarget true`, бросок 32 | цель 50, `dos 2`, `hits 1`, зона `leftArm` (32 → 23), `ammoSpent null` | ACTIONS; HIT-LOCATION |
| 13 | Урон кейса 12, `dice [6]` | замены нет, `raw 9` (6 + 0 + БС 3), брони на руке нет, `dealt 6`, раны 0 → 6 | «07 Атака» шаг 4 (бонус Силы в ближнем бою); D-035 |
| 14 | Парирование после кейса 12: ножом, бросок 20 | `evasionChoices.parry.allowed true`, цель 35, `dos 2`, снято `[h1]`; урона нет | [Ц6]; EVASION |
| 15 | `evasionChoices` после кейса 1 (дальняя атака) | `dodge.allowed true`, `parry { allowed: false, reason: 'RANGED' }` | [Ц6] |
| 16 | Замена: кейс 1 по Ц без брони, `dice [2]` | `replaceIndex 0`, `raw 7` (4 + 3), `dealt 4`; гнева нет (заменённая грань не учитывается) | [Ц3]; D-031; ⚙️ A1 |
| 17 | Кейс 1 с `dice [10]` по Ц без брони | замены нет (у грани 10 гнев), `raw 13`, `dealt 10`, гнев, `critRoll` по `critD10` | ⚙️ A1; RIGHTEOUS-FURY |
| 18 | С, П, `standardAttack`, дистанция 10, бросок 14; Ц с В 40 (БВ 4) и карапасом `ap 8` на торс; `dice [10]` | `modifiers [{action, +10}, {range, +10}]` (короткая: 10 < 15), цель 55, `dos 5`; `raw 12`, `dealt 0`, гнев: `write 1`, `furyEffect null`, раны 0 → 1 | RIGHTEOUS-FURY (гнев без пробития — 1 урон, без таблицы); CIRCUMSTANCES п. 1 |
| 19 | Урон Л по Ц с ранами `{ 10, 8, 0 }`, торс, `dos 4`, `dice [9]` | `raw 12`, `dealt 5`, `normal 2`, `critAdded 3`, `critEffect { table-8-8, 3 }`, `woundsAfter { 10, 10, 3 }` | [Ц5]; D-019; CRITICAL |
| 20 | `critText({ table-8-8, 3 })` | `title` — заголовок «Таблица 8-8 «Эффекты энергетического критического урона в торс»», `text` — текст строки «3» модуля таблицы | п. 2.7 |
| 21 | Отказы `checkAttack`: М без вовлечённости; Л с `engagedOther true`; П с `engagedWithTarget true`, дистанция 1; Л на 450 м; А с обоймой 2 и `semiAuto`; Л и `fullAuto` | `NOT_ENGAGED`; `ENGAGED_RANGED`; `ok`; `OUT_OF_RANGE`; `NO_AMMO`; `MODE` | CIRCUMSTANCES п. 2; AMMO; п. 2.2 |
| 22 | П в ближнем бою (дистанция 1, `engagedWithTarget true`), бросок 14 | модификатора дистанции нет: `modifiers [{action, +10}]` | CIRCUMSTANCES п. 1 (`pistolInMelee`) |
| 23 | С с усталостью 1, Л, дистанция 50 | в `modifiers` есть `{fatigue, −10}`, цель 35 | FATIGUE |
| 24 | С, ДБ 50, Т, `fullAuto`, дистанция 100 (обычная), `braced false` / `true` | `[{action, −10}, {heavyUnbraced, −30}]` / `[{action, −10}]` | ACTIONS п. 4 |
| 25 | С, Л, дистанция 2, `aim 20`, `otherModifier 20` | слагаемые +10, +20, +30 (в упор), +20; `raw 80`, `capped true`, цель 95 (35 + 60) | OW-CORE-DIFFICULTY (предел ±60) |
| 26 | Ц размера 5, Л, дистанция 50 | есть `{size, +10}` | CIRCUMSTANCES п. 4 (Таблица 5-6) |
| 27 | `attackActions`: Л; А; Т; М; `thrown` | `[standardAttack, semiAuto]`; `[standardAttack, semiAuto, fullAuto]`; `[fullAuto]`; `[standardAttack]`; `[]` | п. 2.2 |
| 28 | `furyScope 'pcAndNamed'`, атакующий `isPC: false`, `dice [10]`, `dealt 6` | гнева нет, `write 6`, `furyEffect null`. С `isPC: true` — гнев | [Ц4]; D-035 |
| 29 | `canUndo`: `current` равен `after`; `current.damage` отличается | `true`; `false` | п. 2.8 |

**Тесты слоя Foundry** (без запуска Foundry, с подменой глобальных объектов, как в `tests/system-init.test.mjs`):
- **модели:** ключи схем из п. 1;
- **производные:** при `base 35, advance 2, modifier −5, unnatural 1` получается `total 40, bonus 5`;
- **виды:** `sliceView` и `weaponView` по подставным документам: неэкипированная броня и броня без зон не попадают в `armour`;
- **инициализация:** `init` регистрирует классы документов, листы, настройку `righteousFuryScope`;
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
10. Короткая и длинная очередь автоматом: несколько зон; уклонение снимает попадания по ступеням; урон только по оставшимся.
11. Ближний бой мечом с отметкой «вовлечён»: кнопка «Парирование» есть; без отметки — отказ «не вовлечён».
12. Выстрел из заклинившего оружия — отказ; снятие флажка «Заклинило» на листе возвращает оружие.
13. Игрок-владелец Культиста нажимает «Уклонение», когда Мастер в сети, — всё проходит; без Мастера — предупреждение.
14. Настройка «Праведный гнев: только ИП и важные NPC» — у NPC-атакующего гнева нет.

## Разбиение на задачи кода (после `verified`)

1. **Модели и виды:**
   - `data/fields.mjs`, `data/actor/base-actor.mjs`, `character.mjs`, `npc.mjs`;
   - `data/item/weapon.mjs`, `armour.mjs`, `data/_module.mjs`;
   - `documents/actor.mjs`, `documents/item.mjs`;
   - тесты моделей и видов.
2. **Чистый модуль** `automation/attack-slice.mjs` и тесты кейсов 1–29.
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

- ⚙️ **A1 — замена кости ступенями автоматически, когда выгодно.** [Ц3] оставляет выбор атакующему. В срезе кость заменяется, если `replacedDieValue > значения кости`, кроме грани, вызывающей гнев (D-031: заменённая грань гнев теряет). Это никогда не хуже ручного выбора по урону. Настройка `automation.autoSubstituteDoS` из `AUTOMATION.md` §10 и ручная кнопка — фаза 2.
- ⚙️ **A2 — реакции не считаются.** Избегание доступно один раз на карточку атаки. Правило «одна реакция за раунд» соблюдают игроки, учёт реакций — фаза 5 (трекер, `canReact` / `spendReaction`).
- ⚙️ **A3 — сверхъестественные характеристики:** `unnatural` входит в бонусы (`bonus.s`, `bonus.t`, `bonus.ag`, `ut` в `resolveHit`). Дополнительные ступени `applyUnnaturalDegrees` в тестах атаки и избегания в срезе не добавляются. Для очередей не определено, через какой вход их передавать в `burstHits`. Это бэклог B-062.
- ⚙️ **A4 — броня NPC — предметы.** Числа брони по зонам из `DATA_MODEL.md` §4.4 — фаза 1.
- ⚙️ **A5 — урон оружия хранится полями `n`, `s`, `flat`, `type`,** а не формулой. Конвертер формул и импорт — фаза 1; `DATA_MODEL.md` §5.2 обновить в фазе 1.
- ⚙️ **A6 — дистанция** подставляется по токенам и редактируется в диалоге. Автоматическая вовлечённость по токенам (`automation.range`) — фаза 4/6. Флажки вовлечённости ставит игрок.
- ⚙️ **A7 — осечка снимается флажком `jammed` на листе.** Правила снятия (`clearJam`, `OW-COMBAT-JAMS`) — фаза 4.
- ⚙️ **A8 — «Перезарядить»** заполняет обойму без траты действия и без предмета боеприпасов.
- ⚙️ **A9 — «Отменить» откатывает только раны цели** и только если они не менялись после урона. Боезапас и осечку Мастер правит на листе.
- ⚙️ **A10 — `pcAndNamed`:** атакующий-NPC в срезе гнева не вызывает. Признаков «именной NPC» и «Печать Судьбы» в модели пока нет.
- ⚙️ **A11 — разрешение защиты выполняет активный Мастер** (броски избегания и урона — у него). Без Мастера в сети защита недоступна.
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

## Журнал
- 2026-12-09 — черновик (аналитик), D-144.
