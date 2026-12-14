---
id: OW-DATA-ITEM
title: Фаза 1 — модели данных предметов и поле system.rules (интеграционная карточка)
status: verified
phase: 1
verified_by: "независимые проверяющие (Arena Agent Mode): правила — Q-261, Q-264, Q-267 (PASS на a8e9caa3); стыки с Foundry v14 — Q-262, Q-265 (без блокеров на c0b53267), 2026-12-11"
code: [system/module/data/item/physical.mjs, system/module/data/item/weapon.mjs, system/module/data/item/armour.mjs, system/module/data/item/gear.mjs, system/module/data/item/ammo.mjs, system/module/data/item/talent.mjs, system/module/data/item/trait.mjs, system/module/data/item/base-item.mjs, system/module/data/rules.mjs, system/module/data/item-damage.mjs, system/module/data/model-checks.mjs, system/module/documents/item.mjs, system/module/config.mjs]
tests: [tests/foundry/data-item.test.mjs, tests/data/rules.test.mjs, tests/data/item-damage.test.mjs, tests/data/model-checks.test.mjs]
depends: [OW-DATA-ACTOR, OW-COMBAT-ARMOUR, OW-COMBAT-JAMS, OW-COMBAT-AMMO, OW-COMBAT-AMMO-SPECIAL, OW-COMBAT-DAMAGE, OW-TALENT-COST, OW-UI-ATTACK-SLICE]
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
- `qualities` — `TypedObjectField(NumberField({ integer, nullable: true, initial: null }))`. Ключ — id особенности из реестра `CONFIG.OW.weaponQualities`, значение — X особенности «(Х)» или `null` [Ц4]. Неизвестный ключ — ошибка: `validateKey` **бросает** `RangeError`, а не возвращает `false` (в v14 `false` молча удаляет ключ; Q-262 B1).
- `rules` — п. 7.

Реестр `CONFIG.OW.weaponQualities`: ключи — id особенностей **оружия**, которые читают модули движка — вложенно (`weapon.traits.<id>`) или плоско (`weapon.<id>`, например `reliable`, `twinLinked`, `spray`, `blast`; Q-262 B3). Признаки существ (`daemonic`, `incorporeal`, `multipleArms`, …) сюда не входят. Подписи — названия заметок `06 Арсенал/Особенности оружия/`. Полный список «id → заметка» — в отчёте исполнителя; ревьюер сверяет его с хранилищем.

**Разбор и показ урона** — чистые функции в `system/module/data/item-damage.mjs` (`@rule OW-DATA-ITEM`):
- `parseDamage(text)` → `{ n, s, flat, type, footnote }` из записи профиля [Ц2]:
  - формат `<n>к<5|10>[±<flat>]␣?<Э|В|У|Р>[␣?*]`: буква типа **обязательна**, необязательны только `±<flat>`, сноска `*` и пробелы (вокруг знака, перед буквой и перед `*`);
  - числа — безопасные целые JS (`Number.isSafeInteger`): `n` ≥ 1, `flat` — любое безопасное целое; иначе `RangeError` (Q-270, D-149);
  - буква → `damageType`: Э → `energy`, В → `explosive`, У → `impact`, Р → `rending` [Ц1];
  - буква типа **обязательна**: у всех числовых записей урона в таблицах главы VI тип указан (ревью Q-261, B4); нет буквы → `RangeError`;
  - `*` → `footnote: true` (сноска к профилю; её смысл импорт переносит в описание или `qualities`);
  - всё прочее → `RangeError`: в том числе `*` вместо урона (гранатомёт, ракетная установка, миномёт — урон от боеприпаса), `-` (урона нет: болас, дымовая граната и т. п.) и рейтинг особенности «Взрыв (10+1к10)». Как хранить оружие «без урона» и «урон от боеприпаса» — импорт фазы 3 (B-065); подменять их `1к10` или нулём нельзя.
- `formatDamage({ n, s, flat })` → строка «1к10+3», «2к10», «1к10-2» — **компонент** записи без типа; сам по себе он не вход `parseDamage` (лист добавляет к нему сокращение типа). Лист показывает её и сокращение типа из `CONFIG.OW.damageTypes` [Ц2].
- Модель оружия кладёт `damage.formula = formatDamage(damage)` в `prepareDerivedData`.

**Профиль оружия для движка — метод `OnlyWarItem#weaponProfile()`** (Q-262 B3). Возвращает новый объект:
- все поля `weaponView()` среза без изменений;
- `reload`: `none` → `"-"`, `half` → `"half"`, `full` → `"full"`, `multiFull` → `count` (форма входа `reloadHalf` в `ammo.mjs`);
- `quality` = `craftsmanship` (форма входа `effectiveJamTraits` в `jams.mjs`);
- `traits` = `{ <id>: X ?? true }` из `qualities`.

`weaponView()` и `attack-flow` в фазе 1 **не меняются**: срез работает как прежде. Модули движка читают особенности в разных формах (вложенно и плоско, `blast` — булево или число); проекции профиля под каждого потребителя и подключение к атаке — карточка атаки фазы 4 (B-066). В фазе 1 тесты проверяют только вывод `weaponProfile()`.

### 3. `armour`
Поля среза без изменений: `ap`, `locations`, `type`, `layer`, `equipped` [Ц6]. Плюс `physical` и:
- `corrosion` — `zoneIntsField()` (из `OW-DATA-ACTOR` п. 1): накопленная коррозия по зонам (D-043, D-049);
- `erased` — `SetField(StringField({ choices: CONFIG.OW.hitLocations }))`: зоны, стёртые коррозией;
- инвариант (п. 8): каждая зона из `erased` есть в `locations`;
- `rules` — п. 7.

- **Доспех для движка — метод `OnlyWarItem#armourPiece()`**: `{ ap, zones: [...new Set(locations)], type, layer, quality: craftsmanship, corrosion, erased: [...erased] }`. Слой здесь — хранимый; итоговую нумерацию слоёв на актёре делает `OnlyWarActor#armourPieces()` (`OW-DATA-ACTOR` п. 5.7). При `craftsmanship: "common"`, нулевой коррозии и пустом `erased` ОБ совпадает со срезом.
- **Фиксация стирания** (Q-261 B3; OW-COMBAT-ARMOUR п. 1, D-049): стёртая коррозией зона не восстанавливается без ремонта, даже если постоянный ОБ потом снова вырос. Поэтому при каждом изменении составляющих постоянного ОБ (`ap`, `craftsmanship`, `type`, `locations`, `corrosion`) итог проходит через `syncErased(armourPiece(итог), wearer)` из `armour.mjs`, и новые зоны `erased` записываются **в том же обновлении**:
  - путь обновления — `OnlyWarItem._preUpdate(changes)`: итог = слияние `_source.system` и `changes.system` (как в `OW-DATA-ACTOR` п. 6); если `syncErased` добавил зоны, в `changes.system.erased` кладётся полный новый список;
  - путь создания — `_preCreate` с `updateSource`;
  - `wearer` в фазе 1 — `{}`: составляющие ОБ от владельца («Бронник» и т. п.) появятся с автоматизацией талантов (фаза 11); тогда же пересинхронизация брони при смене талантов актёра. До этого `wearer`-зависимые стирания не фиксируются (ограничение объёма, ⚙️ A17);
  - ремонт (снятие `erased` и обнуление `corrosion`) — отдельное действие фазы 4; ручная правка Мастером на листе отладки — допустима.

### 4. `gear`
`physical` + `description` + `rules`. Других полей в фазе 1 нет.

### 5. `ammo`
`physical` + `description` + `rules` и:
- `catalogId` — `StringField({ nullable: true, initial: null, choices: Object.keys(AMMO_CATALOG) })` из `ammo-special.mjs`. `null` — обычные боеприпасы, иначе — id каталога особых боеприпасов карточки OW-COMBAT-AMMO-SPECIAL (Таблица 6-15 [Ц7] и профили Mk XVI). Код, читающий `catalogId`, обходит каталог при `null`: `ammoById(null)` бросает `RangeError`.

Совместимость с оружием и зарядка — фаза 4 (функции `canLoad`/`loadSpecialAmmo` уже есть). Здесь только хранение.

### 6. `talent` и `trait`
`talent`:
- `tier` — `intField(1, {min:1, max:3})` [Ц8];
- `aptitudes` — `ArrayField(StringField({ choices: CONFIG.OW.aptitudes }), { max: 2 })`, **0 или 2** **различных** элемента (D-155: `[]` — «не заданы», начальное значение; иначе талант нельзя создать через интерфейс; при `[]` `cost` — `null`); то же — инвариант п. 8 [Ц8] (у таланта две разные склонности; повтор удвоил бы скидку — Q-270, D-149);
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
- Чистая функция `validateRule(rule)` бросает `RangeError` на нарушении. Её вызывает для каждого элемента `rules` проверка инвариантов предмета (п. 8):
  - `modifier`, `situational`: `value` — целое, не `null`; `selector` не пуст и подходит под грамматику ниже;
  - `situational`: `mode` ∈ {`toggle`, `prompt`}; `modifier`: `mode` = `always`;
  - `note`: `label` не пуст; `value` = `null`;
  - `predicate` и `options` — объекты, не массивы и не `null`; их содержимое в фазе 1 не проверяется (вычисляет фаза 2).
- **Грамматика селектора фазы 1** — подмножество AUTOMATION.md §4; остальные селекторы (`weapon:group`, `power`, `fear`, …) добавляются вместе с полями и фазами, которые их дают:
  - `test`, `attack`, `attack:melee`, `attack:ranged`, `initiative`;
  - `characteristic:<id>` (id из `CONFIG.OW.characteristics`);
  - `skill:<id>` и `skill:<id>:<ключ специализации>` (id из `SKILLS`; специализация допустима только у специализированного умения);
  - `weapon:class:<id>` (из `CONFIG.OW.weaponClasses`), `weapon:quality:<id>` (из `CONFIG.OW.weaponQualities`).
  - Иное — `RangeError`.

### 8. Проверки входа, инварианты, регистрация и тесты
- **Поля.** Пределы и типы — схема (`min`/`max`/`integer`/`choices`, `required: true`, `nullable: false`, кроме полей, где `null` разрешён явно). `weight` — `required: true` явно (у `NumberField` v14 по умолчанию не обязателен и nullable). `SetField`/`ArrayField` — без `dropInvalidElements`. Неверное значение — отказ, а не обрезка (B-064, пункт 10 «Ревью кода»).
- **Инварианты** — чистая функция `assertItemSystem(type, system)` в `system/module/data/model-checks.mjs` (`@rule OW-DATA-ITEM`): `erased ⊆ locations`, ровно две различные склонности таланта, `validateRule` для каждого элемента `rules`. Вызывается в `validateJoint` модели (создание) и в `OnlyWarItem._preUpdate` на слиянии `_source.system` и `changes.system` (обновление; Q-262 B2) — как у актёра (`OW-DATA-ACTOR` п. 6). Порядок в `_preUpdate`: сначала `syncErased` (п. 3), затем `assertItemSystem`.
- **Регистрация** (Q-262): типы `gear`, `ammo`, `talent`, `trait` — в `system/system.json` (`documentTypes.Item`, `htmlFields: ["description"]`), в `CONFIG.Item.dataModels`, подписи типов в `lang/*.json`; лист отладки предмета открывает все шесть типов (поля нового типа — минимально, как у среза).
- **Тесты:**
  - `tests/foundry/data-item.test.mjs` — схемы, `validateKey`, `weaponProfile()`, `armourPiece()`, `syncErased` в `_preUpdate`, `_preUpdate` с инвариантами, `cost` таланта; обвязка — как в `OW-DATA-ACTOR` п. 7;
  - `tests/data/model-checks.test.mjs` — `assertItemSystem`;
  - `tests/data/item-damage.test.mjs` — `parseDamage`/`formatDamage`;
  - `tests/data/rules.test.mjs` — `validateRule`;
  - `tests/manifest.test.mjs` — новые типы и `htmlFields`;
  - `tests/system-init.test.mjs` — лист отладки предмета зарегистрирован для всех шести типов (`options.types`; Q-265).
- **Тесты среза** остаются зелёными; допустимые изменения ожиданий — только перечисленные в `OW-DATA-ACTOR` п. 7.
- **Ручная проверка в Foundry** — чек-лист `OW-DATA-ACTOR` п. 8 и дополнительно: создать по предмету каждого из шести типов через интерфейс; оружию задать особенность и перезарядку «2 ПД» — сохраняются; доспеху `best`, коррозия торса 3 при ОБ 3, затем `common` — торс в `erased`, затем снова `best` — торс остаётся в `erased`.

## Тест-кейсы
| # | Вход | Ожидается | Основание |
|---|---|---|---|
| 1 | `parseDamage("1к10+3 Э")` | `{n:1, s:10, flat:3, type:"energy", footnote:false}` | [Ц1], [Ц2] |
| 2 | `parseDamage("2к10 В")` | `{n:2, s:10, flat:0, type:"explosive", footnote:false}` | [Ц1] |
| 3 | `parseDamage("1к5+2 У")` | `{n:1, s:5, flat:2, type:"impact", footnote:false}` | [Ц1], D-014 |
| 4 | `parseDamage("1к10-2 У")` / `parseDamage("1к10-2")` | `{n:1, s:10, flat:-2, type:"impact", footnote:false}` / `RangeError` | п. 2 |
| 5 | `parseDamage("3к10 Э *")` | `{n:3, s:10, flat:0, type:"energy", footnote:true}` | п. 2 |
| 6 | `parseDamage("1к6+1 Э")`, `parseDamage("Взрыв (10+1к10)")`, `parseDamage("")`, `parseDamage("*")`, `parseDamage("-")` | `RangeError` | п. 2 |
| 7 | `formatDamage` для кейсов 1, 2, 4 (первый вариант) | «1к10+3», «2к10», «1к10-2» | п. 2 |
| 8 | Лазган М36: `reload {type:"full"}`, `qualities {reliable: null}`, `craftsmanship "common"` | `weaponProfile()`: `reload "full"`, `traits {reliable: true}`, `quality "common"` | [Ц2], [Ц3] |
| 9 | `reload {type:"multiFull", count:2}` / `{type:"none"}` / `{type:"half"}` | `2` / `"-"` / `"half"` | [Ц3], `reloadHalf` |
| 10 | `qualities {notAQuality: null}` | отклонено | п. 2 |
| 11 | `qualities {blast: 3}` (если `blast` в реестре) | `traits {blast: 3}` | [Ц4] |
| 12 | Звериные шкуры (Таблица 6-17, примитивная броня): `ap 1`, `locations [rightArm, leftArm, body]`, `type "primitive"`, `layer 0`, `craftsmanship "common"`, коррозии нет | `armourPiece()`: `{ap:1, zones:[rightArm,leftArm,body], type:"primitive", layer:0, quality:"common", corrosion:{все шесть зон: 0}, erased:[]}` | [Ц6], п. 3 |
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
| 25 | `weight: -1` / `quantity: 1.5` / `weight: null` | отклонено | п. 1, п. 8 |
| 26 | Флак-жилет `ap 3` (торс), `best`, `corrosion.body 3`, `erased []`; обновление `craftsmanship: "common"`; затем обновление `craftsmanship: "best"` | после первого: `erased ["body"]` в том же обновлении; после второго: `erased ["body"]` остаётся | Q-261 B3, D-049 |
| 27 | talent с `["ws","bs"]`; обновление только `aptitudes: ["ws"]` | отказ, склонности прежние | п. 8 |
| 28 | armour `locations ["body","head"]`, `erased ["head"]`; обновление только `locations: ["body"]` | отказ | п. 8 |
| 29 | `qualities.notAQuality` при обновлении | ошибка, ключ не удалён молча | п. 2 |
| 30 | ammo `catalogId null` — код, читающий каталог | `ammoById` не вызывается. **Отложен до фазы 4** (B-066): в фазе 1 потребителя `catalogId` нет (Q-270 R3), тест пишется вместе с потребителем | п. 5 |
| 31 | `armourPiece()` шкур из кейса 12 и флак-жилета `ap 3` (торс, `type "flak"`); `zoneArmour` по торсу для каждого отдельно с попаданием «Взрыв» вне центра (`hit {blast: true, inBlastCentre: false}`) | шкуры — ОБ 1, флак — ОБ 4 (+1 только у флака) | OW-COMBAT-ARMOUR п. 1, D-041, Q-264 B2 |
| 32 | armour `erased ["notAZone"]` / talent `aptitudes ["ws", "notAnAptitude"]` | отказ; элемент не отброшен молча | п. 8, Q-265 |
| 33 | `parseDamage("1к10+3Э")` / `parseDamage("1к10 + 3 Э")` / `parseDamage("1к10+3")` | `{n:1, s:10, flat:3, type:"energy", footnote:false}` / то же / `RangeError` | п. 2, Q-267 |
| 34 | шкуры и флак-жилет из кейса 31 отдельно: «Взрыв» в центре (`inBlastCentre: true`) и попадание без «Взрыва» | 1 и 3 в обоих случаях | OW-COMBAT-ARMOUR п. 1, Q-267 |
| 35 | шкуры и флак-жилет из кейса 31 вместе, «Взрыв» вне центра | торс `max(1, 3+1)` = 4 (не 5); рука — 1 | OW-COMBAT-ARMOUR п. 1, D-041, Q-267 |
| 36 | talent `aptitudes ["ws", "ws"]` при создании и при обновлении | отказ | п. 6, п. 8, D-149 |
| 37 | `parseDamage("0к10 Э")` / `parseDamage("9007199254740993к10 Э")` / `parseDamage("1к10+9007199254740993 Э")` | `RangeError` | п. 2, D-149 |
| 38 | `qualities {toString: null}` / `aptitudes ["constructor", "ws"]` / armour `locations ["toString"]` / rule `type "toString"` / селектор `skill:constructor` | отказ: id проверяется как **собственный** ключ реестра | п. 2, п. 7, п. 8, D-149 |
| 39 | каждый из шести типов создан **без `system`** (начальные значения схемы — путь Create Item); talent без `system` на character | создан, инвариант пройден; talent: `aptitudes []`, `cost` `null` | D-155 |
| 40 | лист отладки таланта: выбрана одна склонность из двух `<select>` / две различные / обе пустые | `system.aptitudes` не отправлено (без ошибки) / `["ws","bs"]` сохранено / `[]` | D-155 |

## Пробелы и решения
- Урон полями и импорт «1к10+3 Э» — D-147. Строковая формула DATA_MODEL §5.2 не используется.
- Сноска `*` после числового урона (гербицидные граната и мина «3к10 Э *», силовой кулак «2к10 Э *»): смысл у каждой сноски свой; разбирает импорт фазы 3, здесь только признак `footnote`.
- B-065: оружие «без урона» (`-`) и «урон от боеприпаса» (`*`) — представление и импорт в фазе 3.
- B-066: разные формы особенностей оружия у модулей движка (вложенно/плоско, `blast` булево/число) — проекции профиля в карточке атаки фазы 4.
- ⚙️ A17 (аналитик): `syncErased` в фазе 1 с `wearer = {}`; стирания от составляющих владельца — с автоматизацией талантов (фаза 11).
- ❓ Открытых вопросов нет.

## Ловушки памяти
- Тип урона — одна буква из четырёх: Э, В, У, Р [Ц1]. Других типов нет.
- У всех числовых записей урона главы VI тип указан; там, где конвертер разорвал строку таблицы (импровизированное оружие), буква стоит на следующей строке — это повреждение хранилища, а не профиль без типа.
- Качество есть у **всех** предметов [Ц5], а не только у оружия.
- Талант покупается по двум склонностям и уровню [Ц8]; универсальная склонность учитывается всегда (`OW-DATA-ACTOR`).

## Журнал

- 2026-12-11 — **Код** (C-073, D-147): фаза 1 реализована целиком. Модели шести типов — `item/{physical,weapon,armour,gear,ammo,talent,trait}.mjs` (`GearData`/`TalentData`/`TraitData` переехали из `base-item.mjs` в собственные файлы); `reload` [Ц3], `qualities` — `TypedObjectField` с бросающим `validateKey` (Q-262 B1; в v14 `false` молча удаляет ключ), `corrosion: zoneIntsField()` (добавлена в `fields.mjs` по `OW-DATA-ACTOR` п. 1), `erased: SetField`, `physical` (у брони `equipped` → `true`, как в срезе), `rules` у всех шести. `rules.mjs`: `ruleField()` (§5.9 без изменений полей), `rulesField()`, `validateRule` — `requireRecord` сверху, типы реестра фазы 1, целое `value` ≠ `null` у modifier/situational, `mode` (`always` / `toggle|prompt`), `note` — непустой label и `value = null`, `predicate`/`options` — объекты, селектор по грамматике фазы 1 (`test`, `attack[:melee|ranged]`, `initiative`, `characteristic:<id>`, `skill:<id>[:<spec>]` — специализация только у специализированного умения, `weapon:class:<id>`, `weapon:quality:<id>`; `weapon:group`/`power`/`fear` — до своих фаз). `item-damage.mjs`: `parseDamage` (буква типа обязательна [Ц1]; кейс 33 — пробелы вокруг знака и перед буквой; `*` → `footnote`; `-`/`*`/к6/«Взрыв (10+1к10)» — `RangeError`, B-065), `formatDamage` — компонент записи без типа [Ц2]; `prepareDerivedData` оружия кладёт `damage.formula`. `model-checks.mjs`: `assertItemSystem` (`erased ⊆ locations`, ровно две склонности из реестра, `validateRule` на каждый элемент; `requireRecord` сверху — Q-263) в `validateJoint` каждой модели и в `OnlyWarItem._preUpdate` (Q-262 B2: слияние `_source.system` + `changes.system` с `applyOperators`; порядок — сначала `syncErased` (полный новый список в `changes.system.erased` в том же обновлении; `wearer = {}`, ⚙️ A17), затем `assertItemSystem`); `_preCreate` брони фиксирует стирание через `updateSource`. Методы: `weaponProfile()` (`reload` none→«-»/half/full/multiFull→count [Ц3], `quality` = craftsmanship (форма `effectiveJamTraits`), `traits` = `X ?? true`) и `armourPiece()` (п. 3) — `weaponView()`/attack-flow не менялись (B-066); ремонт — фаза 4, «Бронник» и пересинхронизация по талантам — фаза 11. Реестры: `CONFIG.OW.weaponQualities` — 38 id особенностей оружия, читаемых движком плоско или вложенно («Неточное (Inaccurate)» движок не читает — нет в реестре; список «id → заметка» — в отчёте), `CONFIG.OW.ruleTypes` (3). Регистрация: `ammo` в system.json (`htmlFields: ["description"]`), шесть моделей, лист отладки на все шесть типов (минимальные поля новых типов, перезарядка у weapon; `system.rules` на листе не редактируются — применение фаза 2), `TYPES.Item.ammo` в языках; `cost` таланта — `talentCost` только на character (без актёра/npc — `null`, кейсы 15–17). Тесты: все 35 кейсов — `tests/data/item-damage.test.mjs`, `tests/data/rules.test.mjs`, `tests/data/model-checks.test.mjs`, `tests/foundry/data-item.test.mjs` (номер кейса в имени); обвязка `tests/helpers/ow-foundry.mjs` (`validateSystem`, `TypedObjectField`/`SetField`/`ArrayField` с min/max — по foundry-vtt-types 14_371; что эмулируется — в отчёте); тесты среза зелёные (правки — только разрешённые п. 8/`OW-DATA-ACTOR` п. 7: списки ключей схем, типы листа, мок-классы полей). 8 мутаций (инварианты, селектор, `value: null`, `syncErased`, `validateKey` → `false`, буква типа, `weight` nullable) — каждая поймана. Проверка — npm run check 1379/1379, i18n 328 ключей. Чек-лист ручной проверки в Foundry — в отчёте; чек-лист актёра (`OW-DATA-ACTOR` п. 8) остаётся в силе.
- 2026-12-11 — **Аналитик** (Q-270, D-149): проверка id реестров через собственный ключ; новые кейсы; см. D-149.
- 2026-12-11 — **Код** (C-079, D-149): по ревью Q-270 — R1: проверки id по реестрам только по собственному ключу (`Object.hasOwn`): `qualities.validateKey` (weapon.mjs), типы и селекторы `rules.mjs`, зоны/склонности `assertItemSystem` (model-checks.mjs); регрессии `toString`/`constructor` — кейс 38. R2: мок `tests/helpers/ow-foundry.mjs` — ветка `SetField` раньше `ArrayField` (инициализированное значение `new Set()`), `HTMLField` — начальное `""` (декларации v14 14_371); регрессия — все шесть типов без `description`/`erased` проходят с начальными как в v14. R3: кейс 30 отложен (B-066) — тест переименован в проверку функции каталога `ammoById` (без номера кейса). Кейс 36: склонности таланта — две различные (`new Set(aptitudes).size === 2`, инвариант `assertItemSystem`). Кейс 37: `parseDamage` — безопасные целые JS (`Number.isSafeInteger` для `n`/`flat`), `n ≥ 1`; `formatDamage` — тот же класс (без «1к10+1e+42»). Кейсы 15–17 повторены на настоящей модели актёра C-074 (`CharacterData`/`NpcData`, талант с `parent.actor`). Единый чек-лист ручной проверки — в отчёте `rules-spec/digests/2026-12-11-code-phase1-fixes-C-079.md`.

- 2026-12-13 — **Код** (C-085, D-149/D-151): по ревью Q-273 (R1–R3). R1 (актёр) — см. `OW-DATA-ACTOR`. R3 — реестры `CONFIG.OW.*` без прототипа (`config.mjs` `dict` → `Object.create(null)`): словарные `choices` предметов (`weapon.class`, `weapon.damage.type`, `armour.type`, `availability`, `craftsmanship`, `hitLocations` у `locations`/`erased`, `aptitudes` таланта, `ruleTypes` у `system.rules[].type`) отвергают `toString`/`constructor` при любой `_isValidChoice`; мок `ow-foundry.mjs` эмулирует худший случай `value in choices`; регрессия — `data-item.test.mjs`. Механика неизменна.
- 2026-12-14 — **Аналитик** (D-155): `talent.aptitudes` — 0 или 2 различных (`[]` — начальное, «не заданы»; иначе талант не создаётся через интерфейс); лист отладки — два `<select>`, одна выбранная склонность не отправляется; кейсы 39–40. Код — C-091.
- 2026-12-14 — **Код** (D-155, C-091): `talent.aptitudes` — 0 или 2 различных. Схема: у `ArrayField` снят `min: 2` (`talent.mjs`, `initial: []` — пустой Create Item создаёт талант); инвариант `assertItemSystem` (`model-checks.mjs`): длина 0 — ок, иначе прежние проверки длины/неизвестной/повтора (сообщения и кейсы 18/27/32/36/38 не менялись). Лист отладки: два `<select name="system.aptitudes.0/.1">` с пустым вариантом «—» (`debug-sheet.hbs`), контекст `aptitudeChoices` (подписи локализованы, пустой вариант без ключа), отправка формы через `_prepareSubmitData` → чистая `prepareAptitudes(v0, v1)` (`debug-item-sheet.mjs`, экспорт): одна выбранная — ключ не уходит (на документе остаётся `[]`), ни одной — `[]`, две — массив; синхронный хук — без исключений (типы ApplicationV2). Подпись поля — «Склонности (0 или 2)» / «Aptitudes (0 or 2)» (`lang/ru.json`, `lang/en.json`). `cost` не менялся: талант вне актёра — `null` (кейс 17). Тесты: кейс 39 — все 6 типов с пустым `system` и талант без актёра (`data-item.test.mjs`), `model-checks.test.mjs` — `[]`/отсутствие поля приняты (изменённые ожидания — только эти два, разрешение D-155); кейс 40 — `prepareAptitudes`, рендер двух select и `_prepareSubmitData` офлайн (`slice-templates.test.mjs`). Проверка — npm ci && npm run check 1674/1674, i18n 337 ключей, tables 31, OK. Итоговый чек-лист ручной проверки (Q-278 №1–5, D-155) — в отчёте C-091.
- 2026-12-15 — **Код** (C-093): по ревью Q-282 — 1.1: нормализация склонностей перенесена из `_prepareSubmitData` в `_processFormData` (`debug-item-sheet.mjs`): базовый хук v14 вызывает его до `document.validate`, поэтому одна выбранная склонность не может быть отвергнута до правки; мок `DocumentSheetV2` в `slice-templates.test.mjs` моделирует порядок «`_processFormData` → `validate` → возврат» (validate бросает на aptitudes длины 1 или с `""`), регрессии: одна — ключа нет и tier сохранён, две — массив, две пустые — `[]`; самотест с временным возвратом нормализации после `super` падает («aptitudes отвергнуты validate»). 1.2 и п. 4: заменённые блоки чек-листа (п. 22 — сообщения урона по `attackMessageId` до удаления атак и финальная проверка обоих типов; п. 1а шаг 3 — «та же вкладка» и `apt1a` по имени документа) приведены в отчёте C-093; итоговый чек-лист собирает аналитик (C-091 + блоки C-093). Проверка — `npm ci && npm run -s check` 1682/1682.
