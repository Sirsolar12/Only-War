---
id: OW-DATA-ACTOR
title: Фаза 1 — модели данных актёров (character, npc) и производные значения (интеграционная карточка)
status: draft
phase: 1
verified_by:
code: []
tests: []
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
- **Миграции нет.** Схемы среза не переносятся, `migrateData` не пишется: пользователь пересоздаёт тестовый мир (D-147). Поля среза, которые остаются, сохраняют имя и смысл, чтобы работали код среза и его тесты.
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
| `skills` | `TypedObjectField(skillField())` | ключ — id из `SKILLS`; неизвестный ключ — ошибка проверки (`validateKey`) |

- **Начальное значение `skills`** — запись для каждого id из `SKILLS`: `{ rank: 0, modifier: 0, specialities: {} }`. Отсутствующий ключ (например, у документа, созданного с неполным `skills`) читается как ранг 0. `getSkillRank` уже так работает.
- **Специализированное умение** (`SKILLS[id].specialist === true`): ранги хранятся только в `specialities.<ключ>`. Каждая специализация — отдельное умение (OW-SKILL-LIST). Ключ — произвольный slug, `label` — название для листа («Имперская Гвардия»). `rank > 0` на корне специализированного умения — ошибка проверки документа (`validateJoint`) [Ц5].
- **Совместная проверка (`validateJoint`)**: `wounds.damage ≤ wounds.max` (D-022: обычный урон 0…max; сверх — `crit`).

### 3. `character`
Поля `base-actor` и дополнительно:

| Поле | Тип | Примечание |
|---|---|---|
| `experience` | `SchemaField({ total: intField(0,{min:0}), spent: intField(0,{min:0}) })` | [Ц4] |
| `aptitudes` | `SetField(StringField({ choices: CONFIG.OW.aptitudes }))`, начальное `["general"]` | [Ц3] |
| `fate` | `fateField()` | D-027/D-028, [Ц11] |
| `insanity` | `intField(0, {min:0})` | только хранение; правила — фаза 10 |
| `corruption` | `intField(0, {min:0})` | только хранение; правила — фаза 10 |

- `validateJoint`: `fate.value ≤ fate.max`; каждое `fate.temporary[i].burnable === false` (D-027; иначе `assertFate` движка бросит при расчёте).
- Универсальная склонность есть у всех [Ц3]: производные расчёты (п. 5.5) используют `aptitudes ∪ {"general"}`, даже если `general` убрали из хранимого набора.

### 4. `npc`
Поля `base-actor` и дополнительно:
- `named` — `BooleanField`, как в срезе (D-035);
- `armour` — `zoneIntsField()`: ОБ по зонам числами, как в статблоке (D-147).

### 5. Производные значения
Считаются в `prepareDerivedData` модели (п. 5.1–5.5) и в `OnlyWarActor.prepareDerivedData()` после подготовки предметов (п. 5.6). Хранимые поля не меняются. Каждое значение — вызов функции движка, без собственной арифметики.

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
7. **Броня по зонам** (`OnlyWarActor.prepareDerivedData()`, после предметов): `system.armourAP.<зона> = zoneArmour({ zone, pieces }).zoneAP0` для каждой из шести зон (OW-COMBAT-ARMOUR, [Ц10]). Состав `pieces`:
   - надетые предметы `armour` (`equipped === true`, непустые `locations`) — как в `sliceView` среза;
   - у `npc` — дополнительно **псевдодоспех статблока** (D-147): `{ ap: {<зона>: n}, zones: [зоны с n > 0], type: "other", layer: L }`, где `L = (наименьший layer среди предметов) − 1`, а без предметов `L = −1`. Если все числа 0, псевдодоспеха нет. Наибольший ОБ на зоне выбирает сама `zoneArmour` [Ц10].
8. **`sliceView()`** перевести на новую схему: `skills.dodge/parry` = `getSkillRank(system.skills, "dodge"/"parry")`; в `armour` у `npc` — тот же псевдодоспех (п. 5.7). Остальные поля вида не меняются, поэтому тесты среза остаются зелёными.

### 6. Проверки входа (B-064, пункт 10 «Ревью кода»)
- Пределы и типы задаёт схема (`min`/`max`/`integer`/`choices`, `nullable: false`). Неверное значение отклоняется Foundry при `create`/`update`, а не обрезается молча.
- Совместные условия — п. 2, п. 3 (`validateJoint`).
- Расчёт производных не глотает исключения движка: ошибка данных видна в консоли (документ при этом не должен «ломать» весь мир — `try/catch` только на уровне `OnlyWarActor.prepareDerivedData` с `console.error` и `null` в производных этого актёра).

### 7. Тесты
- `tests/foundry/data-actor.test.mjs` на той же обвязке, что `tests/foundry/slice-models.test.mjs`: схема (поля, пределы, начальные значения, `validateKey`, `validateJoint`) и все тест-кейсы ниже.
- Тесты среза (`tests/foundry/slice-*.test.mjs`, `tests/automation/attack-slice.test.mjs`) — зелёные без изменения ожиданий. Изменять в них можно только создание фикстур под новую схему `skills`.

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

## Пробелы и решения
- Объём фазы, урон полями, броня NPC, отказ от миграции — D-147.
- ⚙️ A16 (аналитик): коррозия псевдодоспеха статблока NPC в фазе 1 не хранится — у него нет полей `corrosion`/`erased`. Если понадобится, решается вместе с атакой из фазы 4.
- ❓ Открытых вопросов нет.

## Ловушки памяти
- Бонус — десятки итоговой характеристики плюс сверхъестественные ступени; считает `unnaturalBonus`, а не `Math.floor` в модели [Ц1].
- Универсальная склонность есть у всех [Ц3], даже если её нет в хранимом наборе.
- Специализированное умение без обучения не бросается вовсе [Ц5]; −20 за неподготовленность — только для обычных.
- Несколько доспехов на зоне не складываются — берётся наибольший [Ц10]; это же правило для статблока NPC (D-147).
- Штраф усталости −10 не зависит от числа уровней [Ц8].
