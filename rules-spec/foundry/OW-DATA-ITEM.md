---
id: OW-DATA-ITEM
title: Фаза 1 — модели данных предметов и поле system.rules (интеграционная карточка)
status: draft
phase: 1
verified_by:
code: []
tests: []
depends: [OW-DATA-ACTOR, OW-COMBAT-ARMOUR, OW-COMBAT-AMMO, OW-COMBAT-AMMO-SPECIAL, OW-COMBAT-DAMAGE, OW-TALENT-COST, OW-UI-ATTACK-SLICE]
---

# Фаза 1: модели предметов и `system.rules`

Интеграционная карточка (D-025, D-146, D-147). **Новых правил здесь нет.** Карточка задаёт:
- схемы `TypeDataModel` для предметов `weapon`, `armour`, `gear`, `ammo`, `talent`, `trait` и общий миксин `physical`;
- разбор и показ урона оружия (поля ↔ запись книги «1к10+3 Э»);
- поле `system.rules`, реестр `CONFIG.OW.ruleTypes` (`modifier`, `situational`, `note`) и проверку правил;
- что предмет передаёт движку и актёру.

Актёры и производные актёра — в карточке `OW-DATA-ACTOR`. Ссылки «п. N» без имени карточки ведут на раздел «Формализация» этой карточки.

## Источники
- [[Only War — Книга правил/06 Арсенал/06 Оружие]] — профиль оружия: урон, магазин, перезарядка, особенности
- [[Only War — Книга правил/06 Арсенал/08 Лазерное оружие]] — пример профиля (лазган М36)
- [[Only War — Книга правил/06 Арсенал/07 Особенности оружия]] — особенности оружия
- [[Only War — Книга правил/06 Арсенал/05 Качество снаряжения]] — качество у всех предметов
- [[Only War — Книга правил/06 Арсенал/28 Доспехи]] — зоны и ОБ доспехов
- [[Only War — Книга правил/06 Арсенал/26 Необычные боеприпасы]] — Таблица 6-15
- [[Only War — Книга правил/05 Таланты и особенности/Таланты/Амбидекстрия (Ambidextrous)]] — формат таланта: уровень, требования, склонности
- Решения: D-014 (к5), D-025, D-043 (слои брони), D-144/D-145 (срез), D-146, D-147.
- Проект: `.agents/DATA_MODEL.md` §5 (с поправкой D-147 для урона), `.agents/AUTOMATION.md` §4, `.agents/ROADMAP.md` фаза 1.

## Цитаты

> [!quote] Only War — Книга правил/06 Арсенал/06 Оружие.md
> **Урон:** этот показатель описывает количество и тип наносимого урона.

[Ц1]

> [!quote] Only War — Книга правил/06 Арсенал/08 Лазерное оружие.md
> | Название | Класс | Дист | РО | Урон | ББ | Маг | Пер | Особенности | Вес | Доступность |

> [!quote] Only War — Книга правил/06 Арсенал/08 Лазерное оружие.md
> | Лазган М36 | Основное | 100 м. | 1/3/- | 1к10+3 Э | 0 | 60 | ПД | Надежное | 4 кг | Обычный |

[Ц2]

> [!quote] Only War — Книга правил/06 Арсенал/06 Оружие.md
> **Перезарядка (Пер):** здесь указывается, сколько действий необходимо потратить для того, чтобы перезарядить это оружие.

[Ц3]

> [!quote] Only War — Книга правил/06 Арсенал/06 Оружие.md
> **Особенности:** здесь перечислены особенности, которыми обладает оружие (такие как, например, необходимость перезарядки после каждого выстрела или способность наносить урон по площади).

[Ц4]

> [!quote] Only War — Книга правил/06 Арсенал/05 Качество снаряжения.md
> Все предметы в игре имеют показатель *качества*.

[Ц5]

> [!quote] Only War — Книга правил/06 Арсенал/28 Доспехи.md
> | Звериные шкуры | Руки, торс | 1 | 5 кг | Обычный |

[Ц6]

> [!quote] Only War — Книга правил/06 Арсенал/26 Необычные боеприпасы.md
> Отнюдь не все боеприпасы созданы равными – среди них хватает сложных или необычных образчиков, что не доверят простому гвардейцу.

[Ц7]

> [!quote] Only War — Книга правил/05 Таланты и особенности/Таланты/Амбидекстрия (Ambidextrous).md
> **Уровень:** 1

> [!quote] Only War — Книга правил/05 Таланты и особенности/Таланты/Амбидекстрия (Ambidextrous).md
> **Склонности:** Ближний бой, Дальний бой

[Ц8]

> [!quote] Only War — Книга правил/06 Арсенал/22 Низкотехнологичное оружие.md
> | Импровизированное | Ближнего боя | - | 1к10-2 | 0 | Огриноустойчивое., Несбалансиро- |  | - | - |

[Ц9]

## Формализация

### 0. Объём (D-147)
- Типы предметов фазы 1: `weapon`, `armour`, `gear`, `ammo`, `talent`, `trait`. Психосилы — фаза 9, полк и специальность — фаза 7, приказы и улучшения оружия — позже. Схемы для них не создавать.
- **Миграции нет** (D-147). Поля среза у `weapon` и `armour` сохраняют имя и смысл.
- `rules` в фазе 1 только **хранятся и проверяются**. Применение модификаторов к тестам — фаза 2.

### 1. Миксин `physical` (`system/module/data/item/physical.mjs`)
Для `weapon`, `armour`, `gear`, `ammo`:

| Поле | Тип |
|---|---|
| `quantity` | `intField(1, {min:0})` |
| `weight` | `NumberField({ required, nullable: false, min: 0, initial: 0 })` — кг, дробное допустимо |
| `availability` | `StringField({ choices: CONFIG.OW.availability, initial: "common" })` |
| `craftsmanship` | `StringField({ choices: CONFIG.OW.craftsmanship, initial: "common" })` [Ц5] |
| `equipped` | `BooleanField` — начальное `false`; у `armour` — `true`, как в срезе |

`common` — ключ строки «Обычный» Таблицы 6-2 в `CONFIG.OW.availability` (есть со среза).

### 2. `weapon`
Поля среза без изменений: `class`, `range`, `rof {single, semi, full}`, `damage {n, s, flat, type}`, `pen`, `clip {value, max}`, `jammed`. Урон — **отдельными полями**, не строкой (D-147) [Ц1].

Добавить:
- `reload` — `SchemaField({ type: StringField(choices: ["none","half","full","multiFull"], initial: "full"), count: intField(2, {min:2}) })` [Ц3]. `count` читается только при `multiFull` (запись книги «2 ПД» → `count: 2`).
- `qualities` — `TypedObjectField(NumberField({ integer, nullable: true, initial: null }))`. Ключ — id особенности из реестра `CONFIG.OW.weaponQualities`, значение — X особенности «(Х)» или `null` [Ц4]. Неизвестный ключ — ошибка проверки (`validateKey`).
- `rules` — п. 7.

Реестр `CONFIG.OW.weaponQualities`: ключи — ровно те id особенностей, которые модули движка читают из `weapon.traits` (`grep` по `system/module/data/*.mjs` и `system/module/automation/*.mjs`). Подписи — названия заметок `06 Арсенал/Особенности оружия/`. Полный список «id → заметка» — в отчёте исполнителя; ревьюер сверяет его с хранилищем.

**Разбор и показ урона** — чистые функции в `system/module/data/item-damage.mjs` (`@rule OW-DATA-ITEM`):
- `parseDamage(text)` → `{ n, s, flat, type, footnote }` из записи профиля [Ц2]:
  - формат `<n>к<5|10>[±<flat>][ <Э|В|У|Р>][ *]`, пробелы вокруг знака и букв необязательны;
  - буква → `damageType`: Э → `energy`, В → `explosive`, У → `impact`, Р → `rending` [Ц1];
  - нет буквы → `type: null`, тип задаёт импорт (например «1к10-2» у импровизированного оружия [Ц9]);
  - `*` → `footnote: true` (сноска к профилю; её смысл импорт переносит в описание или `qualities`);
  - всё прочее (например «Взрыв (3+1к10)») → `RangeError`.
- `formatDamage({ n, s, flat })` → строка «1к10+3», «2к10», «1к10-2». Лист показывает её и сокращение типа из `CONFIG.OW.damageTypes` [Ц2].
- Модель оружия кладёт `damage.formula = formatDamage(damage)` в `prepareDerivedData`.

**Адаптер к движку** (метод модели, используется атакой и тестами): `reload` → `"-"` / `"half"` / `"full"` / `count` (`reloadHalf` в `ammo.mjs`); `qualities` → объект `traits` `{ id: X ?? true }`.

### 3. `armour`
Поля среза без изменений: `ap`, `locations`, `type`, `layer`, `equipped` [Ц6]. Плюс `physical` и:
- `corrosion` — `zoneIntsField()` (из `OW-DATA-ACTOR` п. 1): накопленная коррозия по зонам (D-043, D-049);
- `erased` — `SetField(StringField({ choices: CONFIG.OW.hitLocations }))`: зоны, стёртые коррозией;
- `validateJoint`: каждая зона из `erased` есть в `locations`;
- `rules` — п. 7.

В доспех движка (`pieces`, в `sliceView` и в `armourAP` актёра) добавить `quality: craftsmanship`, `corrosion`, `erased` (как массив). Остальное — как в срезе. При `craftsmanship: "common"`, нулевой коррозии и пустом `erased` результат совпадает со срезом.

### 4. `gear`
`physical` + `description` + `rules`. Других полей в фазе 1 нет.

### 5. `ammo`
`physical` + `description` + `rules` и:
- `catalogId` — `StringField({ nullable: true, initial: null, choices: Object.keys(AMMO_CATALOG) })` из `ammo-special.mjs`. `null` — обычные боеприпасы, иначе — строка Таблицы 6-15 [Ц7].

Совместимость с оружием и зарядка — фаза 4 (функции `canLoad`/`loadSpecialAmmo` уже есть). Здесь только хранение.

### 6. `talent` и `trait`
`talent`:
- `tier` — `intField(1, {min:1, max:3})` [Ц8];
- `aptitudes` — `ArrayField(StringField({ choices: CONFIG.OW.aptitudes }))`, ровно 2 элемента (`validateJoint`) [Ц8];
- `prerequisites` — `StringField({ blank: true })`, текст книги («Ловкость 30»); машиночитаемые требования — фаза 7;
- `specialization` — `StringField({ blank: true })` («Владение оружием (Лаз)»);
- `stackable` — `BooleanField`;
- `rules` — п. 7.
- Производное `cost` (только у таланта на актёре `character`): `talentCost(countMatchingAptitudes(aptitudes, apt), tier)`, где `apt = aptitudes актёра ∪ {"general"}` (OW-TALENT-COST, `OW-DATA-ACTOR` п. 3). Без актёра или у `npc` — `null`.

`trait`:
- `category` — `StringField({ choices: ["creature", "regiment", "vehicle"], initial: "creature" })`;
- `value` — `intField` с `nullable: true, initial: null` — X особенности «(Х)»;
- `rules` — п. 7.

### 7. `system.rules` (`system/module/data/rules.mjs`, `@rule OW-DATA-ITEM`)
Схема элемента — `.agents/DATA_MODEL.md` §5.9 без изменений полей: `type`, `selector`, `stage`, `value`, `formula`, `predicate`, `mode`, `label`, `key`, `options`. Поле `rules: ArrayField(ruleField())` есть у всех шести типов предметов.

- `CONFIG.OW.ruleTypes` = `modifier`, `situational`, `note` (ROADMAP фаза 1), подписи в `lang/*.json`.
- `stage` — `choices: ["test", "damage", "penetration", "initiative"]`, начальное `"test"` (AUTOMATION.md §4, строка `modifier`).
- Чистая функция `validateRule(rule)` бросает `RangeError` на нарушении. Модель предмета вызывает её для каждого элемента в `validateJoint`:
  - `modifier`, `situational`: `value` — целое, не `null`; `selector` не пуст и подходит под грамматику ниже;
  - `situational`: `mode` ∈ {`toggle`, `prompt`}; `modifier`: `mode` = `always`;
  - `note`: `label` не пуст; `value` = `null`;
  - `predicate` и `options` — объекты, не массивы и не `null`; их содержимое в фазе 1 не проверяется (вычисляет фаза 2).
- **Грамматика селектора фазы 1** (AUTOMATION.md §4):
  - `test`, `attack`, `attack:melee`, `attack:ranged`, `initiative`;
  - `characteristic:<id>` (id из `CONFIG.OW.characteristics`);
  - `skill:<id>` и `skill:<id>:<ключ специализации>` (id из `SKILLS`; специализация допустима только у специализированного умения);
  - `weapon:class:<id>` (из `CONFIG.OW.weaponClasses`), `weapon:quality:<id>` (из `CONFIG.OW.weaponQualities`).
  - Иное — `RangeError`.

### 8. Проверки входа и тесты
- Пределы и типы — схема (`min`/`max`/`integer`/`choices`, `nullable: false`, кроме полей, где `null` разрешён явно). Неверное значение отклоняется при `create`/`update`, без молчаливой обрезки (B-064, пункт 10 «Ревью кода»).
- Тесты:
  - `tests/foundry/data-item.test.mjs` — схемы, `validateKey`/`validateJoint`, производные, адаптер к движку (обвязка как в `tests/foundry/slice-models.test.mjs`);
  - `tests/data/item-damage.test.mjs` — `parseDamage`/`formatDamage`;
  - `tests/data/rules.test.mjs` — `validateRule`.
- Тесты среза остаются зелёными. Менять в них можно только создание фикстур.

## Тест-кейсы
| # | Вход | Ожидается | Основание |
|---|---|---|---|
| 1 | `parseDamage("1к10+3 Э")` | `{n:1, s:10, flat:3, type:"energy", footnote:false}` | [Ц1], [Ц2] |
| 2 | `parseDamage("2к10 В")` | `{n:2, s:10, flat:0, type:"explosive", footnote:false}` | [Ц1] |
| 3 | `parseDamage("1к5+2 У")` | `{n:1, s:5, flat:2, type:"impact", footnote:false}` | [Ц1], D-014 |
| 4 | `parseDamage("1к10-2")` | `{n:1, s:10, flat:-2, type:null, footnote:false}` | [Ц9] |
| 5 | `parseDamage("3к10 Э *")` | `{n:3, s:10, flat:0, type:"energy", footnote:true}` | п. 2 |
| 6 | `parseDamage("1к6+1 Э")`, `parseDamage("Взрыв (3+1к10)")`, `parseDamage("")` | `RangeError` | п. 2 |
| 7 | `formatDamage` для кейсов 1, 2, 4 | «1к10+3», «2к10», «1к10-2» | п. 2 |
| 8 | Лазган М36: `reload {type:"full"}`, `qualities {reliable: null}` | адаптер: `reload "full"`, `traits {reliable: true}` | [Ц2], [Ц3] |
| 9 | `reload {type:"multiFull", count:2}` / `{type:"none"}` / `{type:"half"}` | `2` / `"-"` / `"half"` | [Ц3], `reloadHalf` |
| 10 | `qualities {notAQuality: null}` | отклонено | п. 2 |
| 11 | `qualities {blast: 3}` (если `blast` в реестре) | `traits {blast: 3}` | [Ц4] |
| 12 | Звериные шкуры: `ap 1`, `locations [rightArm, leftArm, body]`, `craftsmanship "common"` | доспех движка `{ap:1, zones:[rightArm,leftArm,body], quality:"common", corrosion:{…нули}, erased:[]}` | [Ц6], п. 3 |
| 13 | armour `erased ["head"]`, `locations ["body"]` | отклонено | п. 3 |
| 14 | ammo `catalogId "flash"` / `null` / `"xyz"` | принято / принято / отклонено | [Ц7] |
| 15 | talent `tier 1`, `aptitudes ["ws","bs"]` на character с `["general","ag","finesse"]` | `cost` 600 | [Ц8], Таблица 3-18 |
| 16 | тот же talent на character с `["general","ws","finesse"]` | `cost` 300 | Таблица 3-18 |
| 17 | talent без актёра / на npc | `cost null` | п. 6 |
| 18 | talent `aptitudes ["ws"]` / `tier 4` | отклонено | п. 6 |
| 19 | rule `{type:"modifier", selector:"skill:dodge", value:10, mode:"always"}` | принято | п. 7 |
| 20 | rule `{type:"modifier", selector:"skill:dodge", value:null}` | отклонено | п. 7 |
| 21 | rule `{type:"situational", selector:"characteristic:wp", value:10, mode:"always"}` | отклонено (`mode`) | п. 7 |
| 22 | rule `{type:"note", label:"OW.Note.X", value:null}` / `{type:"note", label:""}` | принято / отклонено | п. 7 |
| 23 | selector `skill:commonLore:imperialGuard` / `skill:dodge:x` / `skill:nope` / `weapon:group:las` | принято / отклонено / отклонено / отклонено | п. 7 |
| 24 | rule `{type:"handler", …}` | отклонено (тип не в реестре фазы 1) | п. 7 |
| 25 | `weight: -1` / `quantity: 1.5` | отклонено | п. 1 |

## Пробелы и решения
- Урон полями и импорт «1к10+3 Э» — D-147. Строковая формула DATA_MODEL §5.2 не используется.
- Сноска `*` в профиле ([Ц9] и гранаты «3к10 Э *»): смысл у каждой сноски свой; разбирает импорт фазы 3, здесь только признак `footnote`.
- ❓ Открытых вопросов нет.

## Ловушки памяти
- Тип урона — одна буква из четырёх: Э, В, У, Р [Ц1]. Других типов нет.
- У части профилей тип не указан [Ц9] — это не ошибка записи.
- Качество есть у **всех** предметов [Ц5], а не только у оружия.
- Талант покупается по двум склонностям и уровню [Ц8]; универсальная склонность учитывается всегда (`OW-DATA-ACTOR`).
