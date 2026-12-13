---
id: OW-DATA-ACTOR
title: Фаза 1 — модели данных актёров (character, npc) и производные значения (интеграционная карточка)
status: verified
phase: 1
verified_by: "независимые проверяющие (Arena Agent Mode): правила — Q-261, Q-264, Q-267 (PASS на a8e9caa3); стыки с Foundry v14 — Q-262, Q-265 (без блокеров на c0b53267), 2026-12-11"
code: [system/module/data/fields.mjs, system/module/data/actor/base-actor.mjs, system/module/data/actor/character.mjs, system/module/data/actor/npc.mjs, system/module/data/model-checks.mjs, system/module/documents/actor.mjs, system/module/applications/sheets/debug-actor-sheet.mjs]
tests: [tests/foundry/data-actor.test.mjs, tests/data/model-checks.test.mjs]
depends: [OW-CORE-CHAR-BONUS, OW-CORE-UNNATURAL, OW-CORE-MOVEMENT, OW-CHAR-ADVANCE, OW-CHAR-WOUNDS, OW-CHAR-FATE, OW-SKILL-LIST, OW-SKILL-RANKS, OW-SKILL-COST, OW-COMBAT-FATIGUE, OW-COMBAT-ARMOUR, OW-UI-ATTACK-SLICE]
---

# Фаза 1: модели актёров и производные значения

Интеграционная карточка (D-025, D-146, D-147). **Новых правил здесь нет.** Все числа считают уже реализованные модули `system/module/data/` по своим карточкам. Карточка задаёт:
- полную схему `TypeDataModel` для актёров `character` и `npc` вместо минимальной схемы среза;
- какие производные значения считаются в `prepareDerivedData` и какой функцией движка;
- проверки входа и тесты.

Предметы — в карточке `OW-DATA-ITEM`. Ссылки «п. N» без имени карточки ведут на раздел «Формализация» этой карточки.

## Источники
- [[Only War — Книга правил/03 Создание персонажа/01 Шаг 1 Генерация характеристик]] — бонус характеристики
- [[Only War — Книга правил/03 Создание персонажа/22 Склонности]] — универсальная склонность у всех
- [[Only War — Книга правил/03 Создание персонажа/21 Стартовый опыт]] — очки опыта
- [[Only War — Книга правил/03 Создание персонажа/23 Улучшения характеристик]] — улучшения +5, по порядку
- [[Only War — Книга правил/04 Умения/03 Использование умения без тренировки]] — −20 без обучения, специализированные умения
- [[Only War — Книга правил/08 Бой/12 Раны]] — раны и урон
- [[Only War — Книга правил/08 Бой/13 Усталость]] — порог усталости
- [[Only War — Книга правил/05 Таланты и особенности/Особенности/Размер (Х) (Size (X))]] — Таблица 5-6
- [[Only War — Книга правил/06 Арсенал/28 Доспехи]] — доспехи на одной зоне не складываются
- [[Only War — Книга правил/01 Игровой процесс/13 Использование очков судьбы]] — очки судьбы
- Решения: D-022 (раны), D-025, D-027/D-028 (судьба), D-043 (слои брони), D-144/D-145 (срез), D-146, D-147.
- Проект: `.agents/DATA_MODEL.md` §3–§4 (с поправками D-147, п. 0), `.agents/ROADMAP.md` фаза 1.

## Цитаты

> [!quote] Only War — Книга правил/03 Создание персонажа/01 Шаг 1 Генерация характеристик.md
> Каждая характеристика имеет свой *бонус* – число, равное количеству полных десятков в характеристике.

[Ц1]

> [!quote] Only War — Книга правил/03 Создание персонажа/23 Улучшения характеристик.md
> Приобретая улучшение характеристики, игрок увеличивает на +5 значение характеристики и отмечает это в листе персонажа.

[Ц2]

> [!quote] Only War — Книга правил/03 Создание персонажа/22 Склонности.md
> Чтобы отразить это, все персонажи **Only War** имеют *универсальную склонность*.

[Ц3]

> [!quote] Only War — Книга правил/03 Создание персонажа/21 Стартовый опыт.md
> Стартовый опыт можно потратить на улучшения характеристик, покупку умений, талантов или улучшений *товарищей*.

[Ц4]

> [!quote] Only War — Книга правил/04 Умения/03 Использование умения без тренировки.md
> Единственное исключение – специализированные умения, которые всегда требуют обучения, и которые нельзя применять, не имея.

[Ц5]

> [!quote] Only War — Книга правил/08 Бой/12 Раны.md
> Даже когда персонажа ранят, это ранение не снижает его количество ран.

[Ц6]

> [!quote] Only War — Книга правил/08 Бой/13 Усталость.md
> Персонаж, набравший количество уровней *усталости*, равное своему бонусу Выносливости и все ещё стоящий на ногах, получает определенные побочные эффекты.

[Ц7]

> [!quote] Only War — Книга правил/08 Бой/Боевые условия/Усталость.md
> *Усталый* персонаж получает штраф -10 на все тесты, включая тесты Ближнего и Дальнего боя.

[Ц8]

> [!quote] Only War — Книга правил/05 Таланты и особенности/Особенности/Размер (Х) (Size (X)).md
> Существо принадлежит к одной из десяти категорий размера, указанных в **таблице 5-6 «Размеры»**.

[Ц9]

> [!quote] Only War — Книга правил/06 Арсенал/28 Доспехи.md
> Ваш персонаж может одновременно носить доспехи нескольких разных типов, но их защитные качества не будут складываться. Если одну зону защиты покрывают сразу несколько доспехов, учитывайте только тот, что предоставляет наибольший показатель ОБ.

[Ц10]

> [!quote] Only War — Книга правил/01 Игровой процесс/13 Использование очков судьбы.md
> Персонаж располагает ограниченным запасом *очков судьбы*, который уменьшается на 1 с каждым потраченным очком.

[Ц11]

## Формализация

### 0. Объём и отступления от DATA_MODEL (D-147)
- Типы актёров фазы 1 — только `character` и `npc`. Товарищ — фаза 8, техника — фаза 12 (D-147).
- **Миграции нет.** Схемы среза не переносятся, `migrateData` не пишется: пользователь пересоздаёт тестовый мир (D-147). Поля среза, которые остаются, сохраняют имя и смысл. Совместимость старого мира **не гарантируется**; какое именно сообщение покажет Foundry на старом мире, карточка не обещает (Q-262).
- `size` — **целое 1–10**, начальное 4 (как в срезе, `movement.mjs` и Таблица 5-6 [Ц9]). `StringField` из DATA_MODEL §4.1 не используется (D-147, аналитик).
- В схеме умения **не хранятся** `characteristic` и `specialist` (в отличие от DATA_MODEL §4.3). Они берутся из `SKILLS` (`system/module/data/skills.mjs`), чтобы данные мира не расходились с движком.
- Не входят в фазу 1: `psy` (фаза 9), `regiment`/`specialty` (фаза 7), `comrade` (фаза 8), журнал `advances` (B-060), `tier`/`fear` у NPC (фазы 10–11). Поля для них не создавать.

### 1. Общие поля (`system/module/data/fields.mjs`)
Остаются `intField`, `characteristicField`, `woundsField` из среза без изменений. Добавить:
- `specialityField()` → `SchemaField({ label: StringField(required, blank: false), rank: intField(0, {min:0, max:4}), modifier: intField(0) })`;
- `skillField()` → `SchemaField({ rank: intField(0, {min:0, max:4}), modifier: intField(0), specialities: TypedObjectField(specialityField()) })`;
- `fateField()` → `SchemaField({ max: intField(0, {min:0, max:FATE_MAX_LIMIT}), value: intField(0, {min:0, max:FATE_MAX_LIMIT}), temporary: ArrayField(SchemaField({ source: StringField(required, blank: false), expires: StringField(choices: ["scene","session"]), burnable: BooleanField(initial: false) })) })`;
- `zoneIntsField()` → `SchemaField` по ключам `CONFIG.OW.hitLocations` (`head`, `rightArm`, `leftArm`, `body`, `rightLeg`, `leftLeg`), каждое — `intField(0, {min:0})`.

Ранги 0–4 — Таблица 4-1 (OW-SKILL-RANKS). Предел очков судьбы — `FATE_MAX_LIMIT` из `fate.mjs` (D-027).

### 2. `base-actor` (общее для `character` и `npc`)
Хранимые поля:

| Поле | Тип | Примечание |
|---|---|---|
| `biography`, `notes` | `HTMLField` | как в срезе |
| `characteristics.<ws\|bs\|s\|t\|ag\|int\|per\|wp\|fel>` | `characteristicField()` | как в срезе; `advance` 0–4 [Ц2] |
| `wounds` | `woundsField()` | как в срезе: `max`, `damage`, `crit` (D-022, [Ц6]) |
| `fatigue` | `intField(0, {min:0})` | уровни усталости |
| `size` | `intField(4, {min:1, max:10})` | Таблица 5-6 [Ц9] |
| `skills` | `TypedObjectField(skillField())` | ключ — id из `SKILLS`; неизвестный ключ — ошибка: `validateKey` **бросает** `RangeError` (возврат `false` в v14 молча удаляет ключ — так нельзя, Q-262 B1) |

- **Начальное значение `skills`** — запись для каждого id из `SKILLS`: `{ rank: 0, modifier: 0, specialities: {} }`. Отсутствующий ключ (например, у документа, созданного с неполным `skills`) читается как ранг 0. `getSkillRank` уже так работает.
- **Специализированное умение** (`SKILLS[id].specialist === true`): ранги хранятся только в `specialities.<ключ>`. Каждая специализация — отдельное умение (OW-SKILL-LIST). Ключ — произвольный slug, `label` — название для листа («Имперская Гвардия»). `rank > 0` на корне специализированного умения — нарушение инварианта (п. 6) [Ц5].
- **Инвариант** (п. 6): `wounds.damage ≤ wounds.max` (D-022: обычный урон 0…max; сверх — `crit`).

### 3. `character`
Поля `base-actor` и дополнительно:

| Поле | Тип | Примечание |
|---|---|---|
| `experience` | `SchemaField({ total: intField(0,{min:0}), spent: intField(0,{min:0}) })` | [Ц4] |
| `aptitudes` | `SetField(StringField({ choices: CONFIG.OW.aptitudes }))`, начальное `["general"]` | [Ц3] |
| `fate` | `fateField()` | D-027/D-028, [Ц11] |
| `insanity` | `intField(0, {min:0})` | только хранение; правила — фаза 10 |
| `corruption` | `intField(0, {min:0})` | только хранение; правила — фаза 10 |

- Инварианты (п. 6): `fate.value ≤ fate.max`; каждое `fate.temporary[i].burnable === false` (D-027; иначе `assertFate` движка бросит при расчёте).
- Универсальная склонность есть у всех [Ц3]: производные расчёты (п. 5.5) используют `aptitudes ∪ {"general"}`, даже если `general` убрали из хранимого набора.

### 4. `npc`
Поля `base-actor` и дополнительно:
- `named` — `BooleanField`, как в срезе (D-035);
- `armour` — `zoneIntsField()`: ОБ по зонам числами, как в статблоке (D-147).

### 5. Производные значения
Считаются в `prepareDerivedData` модели (п. 5.1–5.6) и в `OnlyWarActor.prepareDerivedData()` после подготовки предметов (п. 5.7–5.8). Хранимые поля не меняются. Каждое значение — вызов функции движка, без собственной арифметики.

1. **Характеристики** — как в срезе: `c.total = characteristicTotal(base, advance, modifier)`, `c.bonus = unnaturalBonus(max(0, total), unnatural)` [Ц1].
2. **Умения** — для каждого id из `SKILLS`:
   - обычное: `s.target = skillTestTarget(characteristics[SKILLS[id].characteristic].total, rank, modifier ? [modifier] : []).target`, `s.canTest = canTestSkill(SKILLS[id], rank)`;
   - специализированное: на корне `target = null`, `canTest = false`; на каждой специализации `sp.target` и `sp.canTest` тем же расчётом по рангу специализации [Ц5].
   - Штраф усталости и ситуативные модификаторы в `target` **не входят**: это модификаторы теста (фаза 2).
3. **Усталость**: `fatigueThreshold = characteristics.t.bonus` [Ц7]; `fatiguePenalty = fatigueModifier(fatigue)` (0 или −10 [Ц8]; флаги талантов — позже).
4. **Раны**: `wounds.criticallyWounded = isCriticallyWounded(wounds)`.
5. **Скорость**: `movement = movementRates(movementBase(characteristics.ag.bonus, size))` без поля `chargeRunTest`, только `{half, full, charge, run}` (OW-CORE-MOVEMENT, [Ц9]).
6. **Только `character`:**
   - `fate.available = availableFate(fate)` [Ц11];
   - `experience.available = total − spent` (может быть отрицательным — лист показывает как есть, ошибки нет);
   - `c.advanceCost = characteristicAdvanceCost(countMatchingAptitudes(CHARACTERISTIC_APTITUDES[k], apt), c.advance)`, `null` после четвёртого уровня (OW-CHAR-ADVANCE, Таблица 3-14);
   - `s.nextCost` (у обычного умения и у каждой специализации) = `skillRankCost(countMatchingAptitudes(SKILLS[id].aptitudes, apt), rank)`, `null` при ранге 4 (OW-SKILL-COST, Таблица 3-16). У корня специализированного — `null`;
   - здесь `apt = aptitudes ∪ {"general"}` (п. 3).
7. **Доспехи для движка — метод `OnlyWarActor#armourPieces()`** (единственный источник `pieces` для п. 5.8 и п. 5.9):
   - берутся надетые предметы `armour` (`equipped === true`, непустые `locations`);
   - **слои нумеруются заново** (Q-261 B1): предметы сортируются по хранимому `system.layer`, затем по `sort`, затем по `id`, и получают `layer` = 0, 1, 2, … по порядку. Хранимый `layer` — только ключ порядка «внутренний → внешний» (D-043: больший `layer` — внешний), его уникальность не требуется. Так два надетых предмета с умолчанием `layer: 0` на общей зоне дают законный вход `zoneArmour`;
   - форма доспеха предмета — `OW-DATA-ITEM` п. 3 (`ap`, `zones`, `type`, `layer`, `quality`, `corrosion`, `erased`);
   - у `npc` — дополнительно **псевдодоспех статблока** (D-147): `{ ap: {<зона>: n}, zones: [<зона>], type: "other", layer: -1 }`, где **и** `ap`, **и** `zones` строятся из одного набора — зон с `n > 0` (Q-261 B2: ключ `ap` вне `zones` — ошибка данных у `zoneArmour`). Если все числа 0, псевдодоспеха нет. Он всегда самый внутренний (`-1` меньше любого слоя предмета).
8. **Броня по зонам** (`OnlyWarActor.prepareDerivedData()`, после предметов): `system.armourAP.<зона> = zoneArmour({ zone, pieces: armourPieces() }).zoneAP0` для каждой из шести зон. Наибольший ОБ на зоне выбирает сама `zoneArmour` (OW-COMBAT-ARMOUR, [Ц10]).
9. **`sliceView()`** перевести на новую схему: `skills.dodge/parry` = `getSkillRank(system.skills, "dodge"/"parry")`; `armour` = `armourPieces()`. Форма доспеха в виде **меняется** (новые поля и перенумерация слоёв); остальные поля вида — нет.

### 6. Проверки входа и инварианты (B-064, пункт 10 «Ревью кода»)
- **Поля.** Пределы и типы задаёт схема (`min`/`max`/`integer`/`choices`, `required: true`, `nullable: false`). `SetField`/`ArrayField` — без `dropInvalidElements`: неверный элемент — отказ, а не молчаливое удаление. `validateKey` у `TypedObjectField` бросает, а не возвращает `false` (п. 2).
- **Инварианты** (межполевые условия п. 2–3) — чистая функция `assertActorSystem(type, system)` в `system/module/data/model-checks.mjs` (`@rule OW-DATA-ACTOR`), бросает `RangeError`. Вызывается в двух местах:
  - `validateJoint` модели — путь создания;
  - `OnlyWarActor._preUpdate(changes, options, user)` — путь обновления: итог = `foundry.utils.mergeObject(this._source.system, changes.system ?? {}, { inplace: false, applyOperators: true })`, затем `assertActorSystem`. В v14 опция `performDeletions` устарела и переименована в `applyOperators` (Q-265) — старое имя не использовать. Слияние должно обрабатывать операторы обновления Foundry (удаление и замена ключа) так же, как их применит сам документ: итог, который проверяет `assertActorSystem`, — это будущее состояние, без удалённых ключей (кейс 30); ошибка пробрасывается, обновление не сохраняется. Причина: в v14 `validateJoint` не гарантирован для частичного обновления (Q-262 B2). Пример: у актёра `wounds.damage 8` обновление только `wounds.max: 5` — отказ.
- Расчёт производных не глотает исключения движка: ошибка данных видна в консоли. Чтобы один испорченный актёр не ломал мир, `try/catch` только на уровне `OnlyWarActor.prepareDerivedData`: `console.error` и `null` в производных этого актёра.

### 7. Тесты
- `tests/foundry/data-actor.test.mjs` и `tests/data/model-checks.test.mjs`: схема (поля, пределы, начальные значения), `validateKey`, `assertActorSystem`, `_preUpdate` (в том числе на изменениях с оператором удаления ключа — кейс 30) и все тест-кейсы ниже.
- **Обвязка** (Q-262 B5): моки `foundry.data.fields` в тестах расширить классами `TypedObjectField` (вызывает `validateKey` для каждого ключа; исключение пробрасывается) и `SetField` (даёт `Set`), `ArrayField` с `min`/`max`. Общий помощник обвязки `validateSystem(Model, data)` проходит поля схемы и затем `validateJoint`. Это эмуляция: настоящее поведение Foundry подтверждает ручная проверка п. 8.
- **Тесты среза** (`tests/foundry/slice-*.test.mjs`, `tests/automation/attack-slice.test.mjs`) остаются зелёными. Разрешено менять только (Q-262 B4):
  - создание фикстур под новую схему `skills`;
  - точные списки ключей схем актёра/оружия/брони (`slice-models.test.mjs`) — на новые списки;
  - ожидаемую форму доспеха в `sliceView` (`slice-models.test.mjs`) — на форму п. 5.7.
  Остальные ожидания среза не меняются.

### 8. Ручная проверка в Foundry (пользователь, сборка dev; D-145)
Агенты Foundry не запускают. Чек-лист для пользователя — в отчёте исполнителя, по пунктам:
1. Новый мир; создать персонажа и NPC через интерфейс и через консоль `Actor.create({name, type})` — без ошибок, у персонажа есть все умения с рангом 0.
2. В консоли `actor.update({"system.skills.notASkill": {rank: 1}})` — ошибка, ключ не появился.
3. `actor.update({"system.wounds.max": 5})` при `damage 8` — ошибка, значение не изменилось.
4. Надеть два доспеха на торс с одинаковым слоем (шкуры ОБ 1 тип «примитивная», флак ОБ 3 тип «флак») — `armourAP.body` = 3, атака по торсу работает.
5. NPC: статблок `body 3`, шлем `head 2` — `armourAP` торс 3, голова 2.
6. Атака среза (стрелковая и ближняя) по персонажу и NPC работает как в сборке 0.1.3.
7. Персонажу добавить специализацию «Общие знания (Имперская Гвардия)» с рангом 1, затем удалить её (через интерфейс или консоль оператором удаления ключа v14) — удаление сохраняется, ошибок нет, ключа нет.
8. В консоли `actor.update({"system.aptitudes": ["general", "notAnAptitude"]})` — ошибка, склонности прежние (неверный элемент не отброшен молча).

## Тест-кейсы
| # | Вход | Ожидается | Основание |
|---|---|---|---|
| 1 | Ловкость: base 34, advance 1, modifier 0 | total 39, bonus 3 | [Ц1], [Ц2] |
| 2 | Ловкость 39, size 4 | movement 3 / 6 / 9 / 18 | п. 5.5, OW-CORE-MOVEMENT |
| 3 | Ловкость 39, size 10 | movement 9 / 18 / 27 / 54 | п. 5.5, Таблица 5-6 |
| 4 | Ловкость 5 (bonus 0), size 1 | movement ½ / 1 / 2 / 3 | п. 5.5, D-019 |
| 5 | Выносливость 35; fatigue 0 / 1 / 3 | threshold 3; penalty 0 / −10 / −10 | [Ц7], [Ц8] |
| 6 | Ловкость 39; dodge rank 0 / rank 2 | target 19 / 49, canTest true | [Ц5], OW-SKILL-RANKS |
| 7 | Интеллект 30; commonLore без специализаций; специализация «Имперская Гвардия» rank 1 | корень: target null, canTest false; специализация: target 30, canTest true | [Ц5] |
| 8 | `skills.commonLore.rank = 1` | создание/обновление отклонено | п. 2 |
| 9 | `skills.unknownSkill` | создание отклонено (`validateKey`) | п. 2 |
| 10 | wounds max 10, damage 10, crit 0 / crit 1 | criticallyWounded false / true | п. 5.4 |
| 11 | wounds max 10, damage 11 | отклонено | п. 2 |
| 12 | character: aptitudes `["general","ag","finesse"]`; Ловкость advance 1; Выносливость advance 0 | advanceCost Ловкости 250, Выносливости 500 | Таблица 3-14, 3-15 |
| 13 | то же; любая характеристика с advance 4 | advanceCost null | п. 5.6 |
| 14 | то же; dodge rank 2; commonLore специализация rank 0 | nextCost dodge 600; специализации 200 | Таблица 3-16, 3-17 |
| 15 | aptitudes `[]` (general убран); commonLore специализация rank 0 | nextCost 200 (`general` учитывается всегда → 1 совпадение из пары int + general) | [Ц3], п. 3 |
| 16 | experience total 600, spent 250 | available 350 | [Ц4] |
| 17 | fate max 2, value 1, одно разовое очко `{source:"x", expires:"scene", burnable:false}` | available 2 | [Ц11], OW-CHAR-FATE |
| 18 | fate max 2, value 3 | отклонено | п. 3 |
| 19 | fate.max 6 | отклонено | D-027 |
| 20 | character: надеты флак-жилет body 3 (layer 0) и панцирь body+leftArm 4 (layer 1); шлем head 2 не надет | armourAP body 4, leftArm 4, head 0, прочие 0 | [Ц10] |
| 21 | npc: статблок body 3, head 0; надет шлем head+body 2 (layer 0) | armourAP body 3, head 2 | D-147, [Ц10] |
| 22 | npc: статблок все зоны 4, предметов нет | armourAP все 4; `sliceView().armour` — один псевдодоспех layer −1 | п. 5.7–5.8 |
| 23 | npc: статблок все 0, предметов нет | armourAP все 0; `sliceView().armour` пуст | п. 5.7 |
| 24 | `size: 0` / `size: 11` / `size: 4.5` | отклонено | п. 2 |
| 25 | character: надеты шкуры `ap 1` (руки, торс, `type "primitive"`) и флак-жилет `ap 3` (торс, `type "flak"`), оба хранимый `layer 0`, `sort` 100 и 200 | `armourPieces()` — слои 0 и 1; armourAP body 3, руки 1 | Q-261 B1, [Ц10] |
| 26 | npc из кейса 21 | псевдодоспех `{ap:{body:3}, zones:["body"], type:"other", layer:-1}` — без ключа `head` | Q-261 B2 |
| 27 | актёр с `wounds.damage 8`; обновление только `wounds.max: 5` | `_preUpdate` бросает, `max` остался прежним | п. 6 |
| 28 | character `fate {max:2, value:2}`; обновление только `fate.max: 1` | бросает | п. 6 |
| 29 | `skills.notASkill` при создании и при обновлении | ошибка, ключ не удалён молча | п. 2, п. 6 |
| 30 | character с `skills.commonLore.specialities.imperialGuard {rank 1}`; обновление, удаляющее эту специализацию оператором удаления ключа Foundry | `_preUpdate` проверяет итог без ключа, обновление принято | п. 6, Q-265 |
| 31 | `aptitudes ["general", "notAnAptitude"]` при создании и при обновлении | отказ; элемент не отброшен молча | п. 6, Q-265 |
| 32 | `skills.toString` / `skills.constructor` при создании и при обновлении; `aptitudes ["general", "toString"]` | отказ: id — собственный ключ реестра (`Object.hasOwn`) | п. 2, п. 6, D-149 |

## Пробелы и решения
- Объём фазы, урон полями, броня NPC, отказ от миграции — D-147.
- ⚙️ A16 (аналитик): коррозия псевдодоспеха статблока NPC в фазе 1 не хранится — у него нет полей `corrosion`/`erased`. Это ограничение объёма, а не правило: в фазе 1 «Коррозийное» не применяется. До подключения коррозии (фаза 4) нужно решить, считается ли статблок носимым ОБ, и хранить его состояние так, чтобы коррозия не сбрасывалась при пересборке (Q-261).
- ❓ Открытых вопросов нет.

## Ловушки памяти
- Бонус — десятки итоговой характеристики плюс сверхъестественные ступени; считает `unnaturalBonus`, а не `Math.floor` в модели [Ц1].
- Универсальная склонность есть у всех [Ц3], даже если её нет в хранимом наборе.
- Специализированное умение без обучения не бросается вовсе [Ц5]; −20 за неподготовленность — только для обычных.
- Несколько доспехов на зоне не складываются — берётся наибольший [Ц10]; это же правило для статблока NPC (D-147). Носить несколько доспехов на одной зоне законно: одинаковый хранимый слой — не ошибка, слои нумерует `armourPieces()`.
- Штраф усталости −10 не зависит от числа уровней [Ц8].

## Журнал

- 2026-12-11 — **Код** (C-074, D-147): фаза 1 актёров реализована целиком. Поля п. 1 — `specialityField`/`skillField`/`fateField` в `fields.mjs` (`zoneIntsField` — с C-073); `base-actor.mjs`: хранимые поля среза без изменений, `size` целое 1–10 (D-147), `skills: TypedObjectField(skillField())` с начальной записью `{rank: 0, modifier: 0, specialities: {}}` для каждого id из `SKILLS` и бросающим `validateKey` (Q-262 B1; `characteristic`/`specialist` не хранятся — п. 0); `character.mjs` (п. 3): `experience` [Ц4], `aptitudes: SetField` начальное `["general"]` [Ц3], `fate: fateField()` (D-027/D-028 [Ц11]), `insanity`/`corruption` — хранение (фаза 10); `npc.mjs` (п. 4): `named` (D-035) + `armour: zoneIntsField()` (D-147). Производные — функции движка, без собственной арифметики: 5.1 `characteristicTotal`+`unnaturalBonus` [Ц1]; 5.2 умения [Ц5] — `skillTestTarget`/`canTestSkill` (специализированный корень — `target: null, canTest: false`, специализации — по своему рангу; модификаторы теста в `target` не входят); 5.3 `fatigueThreshold = t.bonus` [Ц7], `fatiguePenalty = fatigueModifier` [Ц8]; 5.4 `isCriticallyWounded` (D-022 [Ц6]); 5.5 `movementRates(movementBase(ag.bonus, size))` без `chargeRunTest` [Ц9]; 5.6 только у character — `availableFate` [Ц11], `experience.available`, `advanceCost` (Таблицы 3-14/3-15, `null` после 4-го уровня), `nextCost` (Таблицы 3-16/3-17, у корня специализированного — `null`), `apt = aptitudes ∪ {general}` [Ц3]. `model-checks.mjs`: `assertActorSystem` — `wounds.damage ≤ max`, `size` 1–10, ключи `skills` из `SKILLS` и ранг на корне специализированного — нарушение [Ц5], `fate.value ≤ max` / `max ≤ FATE_MAX_LIMIT` / `burnable === false` (D-027), элементы `aptitudes` — из реестра; вызов в `validateJoint` обеих моделей (создание) и в `OnlyWarActor._preUpdate` (обновление: слияние `_source.system` + `changes.system` с `applyOperators` — Q-262 B2/Q-265; итог — будущее состояние без удалённых ключей, кейс 30; ошибка пробрасывается). `documents/actor.mjs`: `armourPieces()` (п. 5.7, Q-261 B1) — сортировка по хранимому `layer`/`sort`/`id`, перенумерация слоёв 0,1,2,…, форма `OW-DATA-ITEM` п. 3, у NPC псевдодоспех статблока `{ap, zones, type "other", layer −1}` из одного набора зон с n > 0 (Q-261 B2), всегда самый внутренний (коррозия не хранится — ⚙️ A16); `prepareDerivedData` — 5.8 `system.armourAP.<зона> = zoneArmour({zone, pieces}).zoneAP0` ([Ц10]) с одним `try/catch`: `console.error` + `null` в производных испорченного актёра; `sliceView()` (п. 5.9) — ранги через `getSkillRank`, доспех из `armourPieces()`, остальное без изменений. Лист отладки: у character — опыт/судьба (max, value)/безумие/развращённость/склонности (multi-checkbox), у npc — ОБ статблока по зонам; двойная атрибуция `@rule OW-DATA-ACTOR` + `@rule OW-UI-ATTACK-SLICE`. Тесты: `tests/foundry/data-actor.test.mjs` (41, все кейсы с номером в имени) + append `tests/data/model-checks.test.mjs` (+8); обвязка C-073 (`tests/helpers/ow-foundry.mjs`; mergeObject поддерживает оператор удаления v14 для кейса 30). Срез зелёный — правки только разрешённые (Q-262 B4): списки ключей схем актёра (`slice-models`, `system-init`), форма доспеха в `sliceView` на п. 5.7. 8 мутаций (инварианты, корень специализированного, `apt` без general, перенумерация слоёв, ключи `ap` псевдодоспеха, `assertActorSystem` в `_preUpdate`, `try/catch`) — каждая поймана. Проверка — npm run check 1428/1428, i18n 337 ключей. Чек-лист ручной проверки в Foundry (п. 8) — в отчёте.
- 2026-12-11 — **Аналитик** (Q-270, D-149): проверка id реестров через собственный ключ; новые кейсы; см. D-149.
- 2026-12-11 — **Код** (C-079, D-149): по ревью Q-270 — R1: проверки id по реестрам только по собственному ключу (`Object.hasOwn`): `skills.validateKey` и чтение `SKILLS[id]` в `prepareDerivedData` (base-actor.mjs), умения/склонности `assertActorSystem` (model-checks.mjs), `SKILLS` в `getSkillRank`/`purchaseSkillRank` (skills.mjs); регрессии `toString`/`constructor` (validateKey, инвариант у character и npc, `getSkillRank`, создание) — кейс 32. R2: мок `tests/helpers/ow-foundry.mjs` — `HTMLField` начальное `""`, `SetField` ветка раньше `ArrayField`; регрессия — character/npc без `biography`/`notes` проходят. Интеграция стоимости таланта (кейсы 15–17) — на настоящих моделях `CharacterData`/`NpcData`. Единый чек-лист ручной проверки — в отчёте `rules-spec/digests/2026-12-11-code-phase1-fixes-C-079.md`.
- 2026-12-11 — **Код** (C-081, Q-271): R1 — лист отладки: членство склонностей — нормализация iterable к `Set` + `Set.has` (`aptitudes instanceof Set ? … : new Set(…)`) — рантайм-форма `SetField` больше не роняет `_prepareContext` (`(sys.aptitudes ?? []).includes` был TypeError); регрессии — контекст с `aptitudes: new Set(["general", "ws"])` отмечает ровно эти склонности (`slice-templates`), массив формы и `Set` проходят `assertActorSystem`/`_preUpdate` (`data-actor`). R2 — `armourPieces()` сортирует по документному `Item.sort` (v14), не `system.sort`; фикстура кейса 25 — `sort` на уровне Item при обратном порядке id (`a-flak` 200 / `z-hides` 100), закреплены порядок типов, слои `armourPieces()` и `sliceView().armour`. Мок `mergeObject` — оператор `==` (`ForcedReplacement`, декларации v14.371 `helpers.d.mts`): значение заменяет ключ целиком; тест `_preUpdate` — замена `specialities` целиком, обычное слияние сохранило бы прежнюю специализацию. Пустая строка в конце `fields.mjs` убрана (Q-271). Механика не менялась; чек-лист C-079 дополнен (пп. 19–21 отчёта).

- 2026-12-13 — **Код** (C-085, D-149/D-151): по ревью Q-273 (R1–R3). R1 — `CharacterData.prepareDerivedData` пропускает унаследованные ключи `skills` по собственному ключу (`Object.hasOwn(SKILLS, id)`) в расчёте `nextCost`; регрессия — прямой вызов модели без документного try/catch. R3 — реестры `CONFIG.OW.*` без прототипа (`config.mjs` `dict` → `Object.create(null)`): словарные `choices` (`weapon.class`, `damage.type`, `armour.type`, `availability`, `craftsmanship`, `hitLocations` у `locations`/`erased`, `aptitudes`, `ruleTypes`) отвергают `toString`/`constructor` при любой `_isValidChoice`; мок `ow-foundry.mjs` эмулирует худший случай `value in choices`; регрессии — `data-item.test.mjs`/`data-actor.test.mjs`. Механика неизменна.
- 2026-12-14 — **Код** (D-155, C-091): кейс 39 — `character` и `npc` с пустым `system` проходят валидацию начальными значениями (`data-actor.test.mjs`, `validateSystem(Model, {})`); код актёров не менялся. Чек-лист C-091: п. 10 — набор ключей `skills` равен `Object.keys(CONFIG.OW.skills)` (раньше `>= 25`), п. 19 — без API-обновлений (пользователь отмечает/снимает «Дальний бой» на листе), п. 14/20 — броня на цели («Ксенос» атакует «Солдат», защита «Без защиты», урон сверяется с `resolveArmourHit` и `sliceView().armour`); импорты блоков — `/systems/only-war/module/…` (D-155). Проверка — npm ci && npm run check 1674/1674, OK.
