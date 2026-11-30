# Архитектура данных и механик — Only War (Foundry VTT v14)

**Статус документа:** Проект на согласование (Этап 1)  
**Целевая платформа:** Foundry Virtual Tabletop **v14** (`minimum: "14"`, `verified: "14.369"`)  
**Охват правил:** `Only_War_Core_Rulebook_Rus (5) (1) (1).pdf` (Базовая книга + Набор Мастера + Эррата 1.0) и `Дополнения.pdf` (*Молот Императора*, *Щит Человечества*, *Братья по оружию*).

---

## 1. Системный манифест (`system.json`) и структура пакета

### Ключевые параметры `system.json` (v14)
- **`id`:** `"only-war"` (при установке в Foundry папка в `Data/systems/` называется `only-war`).
- **`type`:** `"system"` (новое явное поле манифеста Foundry v14).
- **`compatibility`:** `{ "minimum": "14", "verified": "14.369" }`.
- **`esmodules`:** `["only-war.mjs"]` — единая точка входа ES-модулей.
- **`styles`:** `[{ "src": "styles/only-war.css" }]` — все селекторы изолированы под корневым классом `.only-war`.
- **`languages`:** русский язык (`lang/ru.json`) первым как основной язык книг правил + полный паритет английских ключей (`lang/en.json`).
- **`initiative`:** `"1d10 + @characteristics.ag.bonus + @initiative.bonus"` (поддержка талантов «Молниеносные рефлексы», «Боевое чутьё» — переключение на `per.bonus` — и приказов).
- **`grid`:** `{ "type": 1, "distance": 1, "units": "м", "diagonals": 0 }` (1 клетка = 1 метр, стандарт тактического боя Only War).
- **`primaryTokenAttribute`:** `"wounds"` (у техники переопределяется в `_preCreate` прототипа токена на `"structuralIntegrity"`).
- **`secondaryTokenAttribute`:** `"fatigue"`.
- **`socket`:** `true` (для синхронизации встречных реакций Уклонения/Парирования, урона по целям и приказов отделению).
- **Никакого `template.json`:** все подтипы объявляются в `documentTypes` с серверной санитизацией `htmlFields` и защитой `gmOnlyFields`.

### Матрица `documentTypes` в `system.json`

```json
{
  "documentTypes": {
    "Actor": {
      "character": {
        "htmlFields": ["details.biography", "details.notes"],
        "gmOnlyFields": ["details.gmNotes"]
      },
      "npc": {
        "htmlFields": ["specialRules", "notes"],
        "gmOnlyFields": ["gmNotes"]
      },
      "vehicle": {
        "htmlFields": ["specialRules", "notes"],
        "gmOnlyFields": ["gmNotes"]
      },
      "regiment": {
        "htmlFields": ["history", "squad.objectives", "squad.notes"],
        "gmOnlyFields": ["gmNotes"]
      }
    },
    "Item": {
      "skill":        { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "talent":       { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "trait":        { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "order":        { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "psychicPower": { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "weapon":       { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "ammunition":   { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "armour":       { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "gear":         { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "cybernetic":   { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "modification": { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "specialty":    { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "regimentOption": { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] },
      "injury":       { "htmlFields": ["description"], "gmOnlyFields": ["gmNotes"] }
    }
  }
}
```

### Слоистая файловая архитектура

```text
only-war/
├── system.json
├── only-war.mjs                     # Точка входа: Hooks.once("init" | "i18nInit" | "ready")
├── AGENTS.md                        # Системный контракт и правила API v14 для ИИ
├── CLAUDE.md                        # Указатель на AGENTS.md и скиллы
├── docs/
│   ├── GLOSSARY.md                  # Русско-английский глоссарий и коды таблиц
│   └── data-architecture.md         # Настоящая спецификация моделей и формул
├── module/
│   ├── config.mjs                   # Константы ONLY_WAR (характеристики, склонности, таблицы)
│   ├── data/                        # Слой Data: чистые TypeDataModel без работы с UI
│   │   ├── fields.mjs               # Переиспользуемые фабрики SchemaField / миксины
│   │   ├── actor/
│   │   │   ├── base-creature.mjs    # Общая база живых существ (character + npc)
│   │   │   ├── character.mjs        # Гвардеец / Персонаж игрока
│   │   │   ├── npc.mjs              # Противник / Скакун / Приспешник / Орда
│   │   │   ├── vehicle.mjs          # Техника / Самолёт / Артиллерия / Укрепление
│   │   │   └── regiment.mjs         # Полк и Отделение (Лист отделения + снабжение)
│   │   └── item/
│   │       ├── base-item.mjs        # Базовые и материальные (Physical) миксины
│   │       ├── skill.mjs            # Умение
│   │       ├── talent.mjs           # Талант
│   │       ├── trait.mjs            # Особенность
│   │       ├── order.mjs            # Приказ / Способность товарища / Фигура пилотажа
│   │       ├── psychic-power.mjs    # Психосила
│   │       ├── weapon.mjs           # Оружие (ручное, тяжёлое, курсовое, бомбы)
│   │       ├── ammunition.mjs       # Боеприпасы / Спецпатроны / Снаряды / Наконечники копий
│   │       ├── armour.mjs           # Доспех / Защитное поле
│   │       ├── gear.mjs             # Снаряжение / Медикаменты / Инструменты / Трофеи
│   │       ├── cybernetic.mjs       # Аугментика
│   │       ├── modification.mjs     # Улучшение оружия / техники / самолёта
│   │       ├── specialty.mjs        # Специальность (базовая, продвинутая, гибридная, ас)
│   │       ├── regiment-option.mjs  # Элемент конструктора полка (мир, командир, доктрина, недостаток)
│   │       └── injury.mjs           # Критическая травма / Расстройство / Мутация / Осквернение
│   ├── documents/                   # Слой Documents: подклассы Actor, Item, ActiveEffect, Combatant
│   ├── dice/                        # Слой Rules/Dice: d100, DoS/DoF, атаки, урон, криты, варп, снабжение
│   ├── canvas/                      # Слой Integration: Scene Regions для Взрыва (X) и Распыляющего
│   └── applications/                # Слой Presentation: ApplicationV2 листы, диалоги бросков, мастера
├── templates/                       # Части Handlebars (.hbs) для PARTS листов и карточек чата
├── styles/                          # CSS с переменными тем Foundry v14 (theme-dark / theme-light)
├── lang/                            # ru.json (основной) + en.json (100% паритет ключей)
├── packs/                           # Скомпилированные базы LevelDB (генерируются CLI)
│   └── _source/                     # Единственный редактируемый источник JSON компендиумов
└── tools/                           # Детерминированные парсеры PDF, экспорт и валидация паков
```

---

## 2. Модели данных `Actor` (`foundry.abstract.TypeDataModel`)

> **Золотое правило подготовки данных Foundry v14:**
> 1. В `defineSchema()` объявляются **только хранимые в БД (`_source`) поля**, у каждого листового поля задан `initial` (и `nullable: false` для чисел, где `null` не нужен).
> 2. Порядок жизненного цикла: `prepareBaseData()` → подготовка встроенных `Item` → `applyActiveEffects("initial")` → `prepareDerivedData()` → `applyActiveEffects("final")`.
> 3. Все вычисляемые показатели (`total`, `bonus`, `movement`, `armour`, `encumbrance`, `experience.spent`) рассчитываются в `prepareDerivedData()` и **никогда** не сохраняются в БД.

### 2.1. Базовая модель `CreatureActorData` (общая для `character` и `npc`)

| Путь в `system` | Тип поля (`foundry.data.fields`) | В БД / Вычисл. | Назначение и правила |
|---|---|---|---|
| `characteristics.<key>.base` | `NumberField({ int, min: 0, initial: 25 })` | БД | Базовое значение характеристики (`ws`, `bs`, `s`, `t`, `ag`, `int`, `per`, `wp`, `fel`). |
| `characteristics.<key>.advance` | `NumberField({ int, min: 0, max: 4, initial: 0 })` | БД | Купленные ступени улучшения (`0`…`4`, каждая даёт `+5`; Табл. 3-14). |
| `characteristics.<key>.modifier` | `NumberField({ int, initial: 0 })` | БД | Постоянная или эффектная поправка к значению. |
| `characteristics.<key>.damage` | `NumberField({ int, min: 0, initial: 0 })` | БД | Временный урон характеристике (Табл. 8-6; снижает и значение, и бонус). |
| `characteristics.<key>.unnatural` | `NumberField({ int, min: 0, initial: 0 })` | БД + Derived | Значение «Сверхъестественной характеристики (X)» (суммируется с встроенными `trait`). |
| `characteristics.<key>.total` | `number` | **Derived** | `Math.max(0, base + advance * 5 + modifier - damage)`. |
| `characteristics.<key>.baseBonus` | `number` | **Derived** | `Math.floor(total / 10)` (чистый десяток характеристики). |
| `characteristics.<key>.bonus` | `number` | **Derived** | `baseBonus + unnatural` (итоговый БХ, отображается как `7/52` при `unnatural > 0`). |
| `characteristics.<key>.unnaturalDoS` | `number` | **Derived** | `Math.ceil(unnatural / 2)` — бонусные ступени успеха при успешном тесте характеристики (Core стр. 10). |
| `wounds.value` | `NumberField({ int, min: 0, initial: 10 })` | БД | **Оставшиеся здоровые раны** (`0..max`) — совместимо с нативным баром токена Foundry. |
| `wounds.max` | `NumberField({ int, min: 1, initial: 10 })` | БД | Максимум ран (может повышаться талантом «Крепкий орешек» через ActiveEffect `initial`). |
| `wounds.critical` | `NumberField({ int, min: 0, initial: 0 })` | БД | Накопленный критический урон сверх `0` ран. |
| `wounds.taken` | `number` | **Derived** | `Math.max(0, wounds.max - wounds.value)`. |
| `wounds.heavilyDamaged` | `boolean` | **Derived** | `wounds.taken > 2 * characteristics.t.bonus` (правило тяжелораненого для «Медики»). |
| `fatigue.value` | `NumberField({ int, min: 0, initial: 0 })` | БД | Текущие уровни усталости (`>= 1` даёт штраф `−10` ко всем тестам; Core стр. 16). |
| `fatigue.bonus` | `NumberField({ int, initial: 0 })` | БД | Модификатор порога усталости от талантов/эффектов. |
| `fatigue.max` | `number` | **Derived** | Порог сознания в Only War: **`characteristics.t.bonus + fatigue.bonus`** (превышение = обморок на `10 − БВ` мин). |
| `size` | `NumberField({ int, min: 1, max: 10, initial: 4 })` | БД + Derived | Размер существа по Табл. 5-6 (`4` = Средний; переопределяется особенностью `Размер (X)`). |
| `movement.bonus` | `NumberField({ int, initial: 0 })` | БД | Модификатор Бонуса Ловкости для расчёта скорости (напр. «Спринтер»). |
| `movement.{half,full,charge,run}` | `number` | **Derived** | Скорость в бою (м) по Табл. 1-4 с учётом `size`, особенности «Четвероногое» (`БЛ × 2`), перегрузки и травм ног. |
| `movement.narrative.{minute,hour,day}` | `number` | **Derived** | Повествовательная скорость по Табл. 1-5. |
| `psy.rating` | `NumberField({ int, min: 0, initial: 0 })` | БД | Пси-рейтинг (`0` — не псайкер). |
| `psy.class` | `StringField({ choices: ["bound","unbound","daemonic"], initial: "bound" })` | БД | Тип псайкера (влияет на лимит форсирования `+3`/`+4` и модификатор Табл. 7-2 «Варп-феномены»). |
| `psy.sustained` | `ArrayField(DocumentIdField)` | БД | Список поддерживаемых психосил (снижает эффективный ПР и накладывает условия поддержания). |
| `initiative.characteristic` | `StringField({ initial: "ag" })` | БД | Характеристика инициативы (можно переключить на `per` или `int` талантами). |
| `initiative.bonus` | `NumberField({ int, initial: 0 })` | БД | Доп. бонус к броску инициативы. |
| `armour.<loc>` | `{ total, armorPoints, natural, machine, toughness, subType }` | **Derived** | Защита по 6 зонам (`head`, `rightArm`, `leftArm`, `body`, `rightLeg`, `leftLeg`) + активное `forceField`. |

---

### 2.2. `Actor` подтип `character` («Гвардеец / Персонаж игрока»)

Расширяет `CreatureActorData` всеми подсистемами игрока из Базовой книги и трёх книг `Дополнения.pdf`:

| Путь в `system` | Тип поля | Назначение |
|---|---|---|
| `regiment.actorUuid` | `DocumentUUIDField({ type: "Actor", nullable: true })` | Ссылка на документ `Actor` типа `regiment` (для синхронизации полковых бонусов, излюбленного оружия и снабжения). |
| `regiment.name`, `homeWorld`, `commandingOfficer`, `regimentType`, `doctrines`, `drawbacks` | `StringField` / `ArrayField(StringField)` | Локальный снимок данных полка (работает даже без созданного Actor полка). |
| `specialty.current` | `StringField({ initial: "" })` | Название текущей специальности (линейной, поддержки, продвинутой, гибридной или аса). |
| `specialty.tier` | `StringField({ choices: ["core","support","advanced","hybrid","aeronautica"], initial: "core" })` | Ступень карьерного пути. |
| `specialty.history` | `ArrayField(new SchemaField({ name, tier, xpSpent }))` | История смены и продвижения специальностей. |
| `aptitudes` | `SetField(new StringField({ choices: APTITUDES }))` | Набор склонностей персонажа (из 19 склонностей Табл. 3-15/3-17; используется для авторасчёта цены ОО). |
| `fate.{value, max}` | `NumberField({ int, min: 0 })` | Очки судьбы (текущие / максимум; сжигание уменьшает `max` на 1). |
| `insanity.{points, bonus}` | `NumberField({ int, min: 0 })` | Очки безумия → derived `degree = Math.floor(points / 10)` (Табл. 9-7). |
| `corruption.{points, bonus}` | `NumberField({ int, min: 0 })` | Очки порчи → derived `degree = Math.floor(points / 10)` (Табл. 9-10). |
| `experience.{total, startingSpent}` | `NumberField({ int, min: 0, initial: 0 })` | Всего получено ОО → derived `spent` (сумма покупок характеристик + умений + талантов + приказов + психосил + смены специальностей) и `available = total - spent`. |
| `experience.log` | `ArrayField(new SchemaField({ id, type, label, cost, timestamp }))` | Полный журнал трат ОО с возможностью отката ошибочной покупки. |
| `comrade` | `SchemaField` | **`hasComrade`** (`boolean`), **`type`** (`"guardsman" \| "servitor" \| "ogryn" \| "ratling" \| "psyker" \| "mount"`), **`name`**, **`demeanour`** (характер / отклонение сервитора), **`state`** (`"healthy" \| "wounded" \| "dead"`), **`cohesion`** (`boolean`, в контакте ≤ 5 м), **`actorUuid`** (опциональный токен сервитора/скакуна), **`notes`**. |
| `pay.{thrones, scrip}` | `NumberField({ min: 0, initial: 0 })` | Гвардейское жалованье из *Братьев по оружию*: **Тронные золотые** и **Крестоносные кроны**. |
| `serviceRecord` | `SchemaField` | **`rank`** (звание), **`medals`** (`ArrayField`), **`punishments`** (`ArrayField`, дисциплинарные взыскания из *Братьев по оружию*), **`fallenComrades`** (`ArrayField({ name, causeOfDeath, mission })`). |
| `details` | `SchemaField` | `playerName`, `demeanour` (Табл. 3-21), `age`, `gender`, `build`, `skin`, `hair`, `eyes`, `quirks`, `superstition`, `memento`, `biography` (`HTMLField`), `notes` (`HTMLField`), `gmNotes` (`HTMLField`, `gmOnly: true`). |
| `encumbrance` | **Derived** | По сумме `БС + БВ` (Табл. 1-7): `carry`, `lift`, `push`, `value` (суммарный вес предметов), `overloaded` (`value > carry`). |

---

### 2.3. `Actor` подтип `npc` («Противник / Скакун / Приспешник / Орда»)

Расширяет `CreatureActorData` под все 5 классов врагов Главы XI, ездовых животных *Молота Императора* и массовые формирования:

| Путь в `system` | Тип поля | Назначение |
|---|---|---|
| `classification` | `StringField({ choices: ["troop","elite","master","commander","minion","mount"], initial: "troop" })` | Класс NPC: **Рядовой**, **Элита**, **Босс**, **Лидер**, **Приспешник**, **Скакун**. |
| `faction` | `StringField({ initial: "unaligned" })` | Фракция (`imperium`, `severanDominate`, `orks`, `chaos`, `darkEldar`, `tyranids`, `xenos`, `fauna`, `unaligned`). |
| `threatRating` | `NumberField({ int, min: 0, initial: 0 })` | Оценка угрозы для Мастера. |
| `autoKillOnRighteousFury` | `BooleanField({ initial: true })` | Опциональное правило Мастера (Core стр. 16): мгновенная гибель рядового NPC при срабатывании праведного гнева. |
| `leaderUuid` | `DocumentUUIDField({ type: "Actor", nullable: true })` | Для Приспешников — привязка к Лидеру (механика «Лидеры и приспешники», Core стр. 21). |
| `horde` | `SchemaField({ enabled: BooleanField, magnitude: { value, max } })` | Поддержка Орд / крупных формирований пехоты. |
| `mountRules` | `SchemaField({ riderUuid: DocumentUUIDField, saddleBonus: NumberField })` | Для `classification === "mount"` — всадник и критическая таблица скакунов (Табл. 3-23 *Молота Императора*). |
| `specialRules`, `notes`, `gmNotes` | `HTMLField` | Спецправила статблока (напр. «В куче — сила!», «Кошмарные эксперименты») и заметки Мастера. |

---

### 2.4. `Actor` подтип `vehicle` («Техника / Самолёт / Артиллерия / Укрепление»)

Единая модель для наземных машин (Глава VIII), самолётов и глиссеров (*Аэронавтика Империалис*, `Дополнения.pdf` стр. 25–27), зенитной/полевой артиллерии и фортификаций (бункеры, бастионы, посадочные площадки, линии обороны из *Братьев по оружию*, стр. 20–21):

| Путь в `system` | Тип поля | Назначение |
|---|---|---|
| `category` | `StringField({ choices: ["ground","walker","skimmer","aircraft","artillery","fortification"], initial: "ground" })` | Основная категория объекта. |
| `locomotion` | `StringField({ choices: ["tracked","wheeled","walker","skimmer","aircraft","stationary"], initial: "tracked" })` | Тип ходовой / движителя. |
| `structuralIntegrity.{value, max, critical}` | `NumberField({ int, min: 0 })` | **Прочность корпуса** (`value` от `0` до `max`) + накопленный критический урон. |
| `armour.{front, side, rear}` | `NumberField({ int, min: 0 })` | Броня: **Лоб**, **Борт**, **Корма**. |
| `manoeuvrability` | `NumberField({ int, initial: 0 })` | Модификатор **Манёвренности** (к тестам «Управления»). |
| `speed.{tactical, cruising}` | `NumberField({ min: 0 })` | **Тактическая скорость** (м/ход) и **Крейсерская скорость** (км/ч). |
| `speed.currentState` | `StringField({ choices: ["stationary","half","full","floorIt"], initial: "stationary" })` | Текущий режим движения (влияет на попадание по машине и стрельбу экипажа). |
| `size` | `NumberField({ int, min: 1, max: 10, initial: 7 })` | Размер машины по Табл. 5-6 (`7` = Огромный → бонус `+30` к попаданию). |
| `carryingCapacity` | `SchemaField({ passengers: NumberField, text: StringField })` | Транспортная вместимость (напр. «12 гвардейцев и их снаряжение»). |
| `crew` | `ArrayField(SchemaField({ id, role, label, actorUuid, defaultSkill, characteristicValue }))` | Посты экипажа (`водитель/пилот`, `командир`, `стрелок башни`, `стрелок корпуса`, `бортстрелок`) с привязкой к Actor персонажа/NPC или автономным показателем экипажа NPC. |
| `status` | `SchemaField({ onFire, outOfControl, immobilised, hullDown, openTopped })` | Боевые состояния машины (Пожар Табл. 8-32, Потеря управления Табл. 8-29, Окопана). |
| `flight` | `SchemaField` | **Аэронавтика Империалис:** `altitude` (`"grounded" \| "napOfTheEarth" \| "low" \| "high" \| "orbital"`), `skimmerCapable` (`boolean`, режим глиссера «Валькирии»), `skimmerActive` (`boolean`), `orbitalCapable` (`boolean`), `turnStepMeters` (`initial: 400` м на 45°). |
| `fortification` | `SchemaField` | **Укрепления:** `criticalLimit` (порог крит. урона до обрушения), `buildSuccesses.{value, max}`, `buildDifficulty`, `undergroundLevels`, `reinforced` (ферробетон и бронекристалл). |
| `availability` | `StringField({ initial: "rare" })` | Доступность при запросе через снабжение. |
| `specialRules`, `notes`, `gmNotes` | `HTMLField` | Описание, компоновка бойниц/люков и заметки Мастера. |

---

### 2.5. `Actor` подтип `regiment` («Полк и Отделение»)

Общий документ полка и игрового отделения (реализует официальный **«Лист отделения»** со стр. 26 Core Rulebook, конструктор полка с бюджетом 12 очков + недостатки полка из *Молота*/*Щита* и систему запросов снабжения Главы VI):

| Путь в `system` | Тип поля | Назначение |
|---|---|---|
| `number`, `motto`, `commanderName` | `StringField` | Номер/название полка, девиз, имя полковника. |
| `creation.{budget, drawbackBonus}` | `NumberField({ int, initial: 12 / 0 })` | Бюджет очков создания полка (`12 + очки за Недостатки полка` Табл. 1-5) → derived `spent`, `remaining`. |
| `characteristicModifiers.<key>` | `NumberField({ int, initial: 0 })` | Итоговые модификаторы характеристик полка (суммируются из вложенных `regimentOption`). |
| `woundsModifier` | `NumberField({ int, initial: 0 })` | Модификатор стартовых ран гвардейцев полка. |
| `favouredWeapons.{basic, heavy}` | `StringField` | Излюбленное основное и тяжёлое оружие полка (`+10` к тестам снабжения на них и их боекомплект). |
| `kitPoints.{budget, bonus}` | `NumberField({ int, initial: 30 / 0 })` | Очки оснащения стандартного набора (Табл. 2-6) → derived `spent`, `remaining`. |
| `logistics.{baseRating, frontConditionMod, missionStatusMod, timeAtFrontMod}` | `NumberField` | **Уровень снабжения** (Табл. 6-1 и 6-3) → derived `effectiveRating` для бросков запроса снаряжения прямо с листа отделения. |
| `squad.callsign` | `StringField` | Позывной отделения. |
| `squad.members` | `ArrayField(DocumentUUIDField({ type: "Actor" }))` | Персонажи отделения (автоматически подтягивает сводку бойцов и статусы их Товарищей). |
| `squad.vehicles` | `ArrayField(DocumentUUIDField({ type: "Actor" }))` | Приписанная техника отделения («Химера», «Леман Русс», «Валькирия»). |
| `squad.casualties` | `ArrayField(SchemaField({ name, role, causeOfDeath, date }))` | Книга памяти павших бойцов и товарищей отделения. |
| `history`, `squad.objectives`, `squad.notes`, `gmNotes` | `HTMLField` | Боевой путь полка, текущие приказы командования и заметки. |

---

## 3. Модели данных `Item` (`foundry.abstract.TypeDataModel`)

### 3.1. Общие миксины предметов (`module/data/item/base-item.mjs`)
- **`baseItemSchema()`** (есть у **всех** 14 подтипов `Item`):
  - `slug`: `StringField({ initial: "" })` — канонический идентификатор (напр. `"lasgun-m36"`, `"rapid-reload"`) для дедупликации, проверки требований и мастеров создания.
  - `source`: `SchemaField({ book: StringField({ initial: "core" }), page: StringField({ initial: "" }) })`.
  - `description`: `HTMLField({ required: true, blank: true })`.
  - `gmNotes`: `HTMLField({ required: true, blank: true, gmOnly: true })`.
- **`physicalItemSchema()`** (для `weapon`, `ammunition`, `armour`, `gear`, `cybernetic`, `modification`):
  - `quantity`: `NumberField({ int, min: 0, initial: 1 })`.
  - `weight`: `NumberField({ min: 0, initial: 0 })` (кг на 1 шт.) → derived `totalWeight = quantity * weight`.
  - `availability`: `StringField({ choices: AVAILABILITIES, initial: "common" })` (Табл. 6-2).
  - `craftsmanship`: `StringField({ choices: ["poor","common","good","best"], initial: "common" })` (Табл. 6-6).
  - `equipped`: `BooleanField({ initial: false })`.
  - `stowed`: `BooleanField({ initial: false })` (сложено в ранце/транспорте — не занимает руки, опционально сбрасывается в бою).
  - `standardKit`: `BooleanField({ initial: false })` (входит в полковой набор).
  - `kitPointCost`: `NumberField({ int, min: 0, initial: 0 })` (стоимость в очках оснащения по Табл. 2-6).
  - `isRelic`: `BooleanField({ initial: false })`, `isTrophy`: `BooleanField({ initial: false })` (*Щит Человечества* / *Братья по оружию*).
  - `pattern`: `SchemaField({ worldName: StringField, merits: ArrayField(StringField), flaws: ArrayField(StringField) })` — достоинства и недостатки моделей снаряжения разных миров-кузниц (*Молот Императора*, Табл. 3-21…3-27).

---

### 3.2. Спецификация всех 14 подтипов `Item`

| Подтип `Item` | Ключевые поля `defineSchema()` | Производные данные и механики |
|---|---|---|
| **`skill`** (Умение) | `key` (из 28 умений), `characteristic` (`ws`…`fel`), `aptitude1`, `aptitude2`, `isSpecialist` (`bool`), `specialization` (`string`), `rank` (`0..4`: Неподг. / Обуч. / Трен. / Опытн. / Ветеран), `bonus` (`int`), `descriptors` (`SetField`). | `rankModifier = rank === 0 ? -20 : (rank - 1) * 10`; `target` (от характеристики владельца); `nextRankXpCost` по совпадению склонностей `0/1/2` (Табл. 3-16). |
| **`talent`** (Талант) | `tier` (`1 \| 2 \| 3`), `aptitude1`, `aptitude2`, `prerequisites` (`string`), `prereqData` (`ArrayField` для автопроверки), `isSpecialist`, `specialization`, `stackable` (`bool`), `rank` (`min: 1`), `xpPaid` (`int`). | Авторасчёт стоимости ОО по Табл. 3-18 (`200/300/600`, `300/450/900`, `400/600/1200`); передача `ActiveEffect` на владельца. |
| **`trait`** (Особенность) | `category` (`"creature" \| "vehicle" \| "aircraft"`), `hasRating` (`bool`), `rating` (`NumberField`, nullable), `targetCharacteristic` (`string` для Сверхъестественной хар-ки). | Автоматически агрегируется в `CreatureActorData` (`unnatural`, `size`, `naturalArmour`, `machine`, `daemonic`, `quadruped`, `autoStabilized`, `fear`). |
| **`order`** (Приказ / Манёвр) | `orderType` (`"comrade" \| "squad" \| "servitorDirective" \| "aerialManoeuvre" \| "duelStance"`), `action` (`free`/`half`/`full`/`reaction`/`passive`), `requiresCohesion` (`bool`), `requiresTest` (`bool`), `skillKey`, `characteristic`, `difficulty`, `aptitude1`, `aptitude2`, `xpCost`, `prerequisites`, `active` (`bool`). | Позволяет одной кнопкой отдать приказ в чат (с тестом «Командования»/«Управления» при `requiresTest`) и включить `ActiveEffect` на раунд (`active: true`). |
| **`psychicPower`** (Психосила) | `discipline`, `subtypes` (`SetField`), `action`, `focusPower` (`{ characteristic, skillKey, difficulty, opposed, opposedSkill }`), `range`, `sustained` (`"no" \| "free" \| "half" \| "full"`), `xpCost`, `prerequisites`, `attack` (`{ enabled, weaponClass, damageFormula, damagePerPR, damageType, pen, penPerPR, rof, qualities, blastPerPR }`). | Диалог выбора уровня мощи (`Сдерживаемая` / `Полная сила` / `Сверх сил`), автопроверка дубля и бросок Табл. 7-2 «Варп-феномены» → Табл. 7-3 «Варп-прорывы». |
| **`weapon`** (Оружие) | `physicalItemSchema()` + `weaponClass`, `weaponGroup`, `range` (`number`), `rangeFormula` (напр. `"@sb * 3"` для гранат), `rof` (`{ single: bool, semi: int, full: int }`), `damage` (`{ formula, type, addSB, maxSB }`), `penetration` (`int`), `clip` (`{ value, max, loadedAmmoId }`), `reload`, `qualities` (`TypedObjectField`), `lasMode` (`"standard" \| "overcharge" \| "overload"`), `jammed` (`bool`), `upgrades` (`ArrayField`, макс. 4), `mount` (`{ slot, facingArcs, crewIndex }`). | Учёт качества оружия (`Низкое`: Ненадёжное / −10 ББ в рукопашной; `Хорошее`: +5 ББ в рукопашной или Надёжное; `Высшее`: +10 ББ и +1 урон, никогда не клинит!), режима лазгана (`1`/`2`/`4` заряда), заряженных спецпатронов и штрафа `−20` без таланта «Выучка с оружием». |
| **`ammunition`** (Боеприпасы) | `physicalItemSchema()` + `ammoType` (`"standard" \| "special" \| "ordnanceShell" \| "lanceTip"`), `weaponGroups` (`SetField`), `weaponClasses` (`SetField`), `modifiers` (`{ damageDelta, damageType, penDelta, rangeMultiplier, addQualities, removeQualities }`). | Выбирается в селекторе магазина оружия, автоматически пересчитывает эффективный урон, ББ и свойства выстрела. |
| **`armour`** (Доспех / Поле) | `physicalItemSchema()` + `armourType`, `locations` (`{ head, rightArm, leftArm, body, rightLeg, leftLeg }`), `flakBlastBonus` (`bool`, `+1 ОБ` против непрямого Взрыва), `maxAgility` (`nullable`), `powerArmour` (`{ sbBonus, sizeBonus, powered, battery: { value, max } }`), `forceField` (`{ enabled, rating, overloadOverride, overloaded }`). | Качество доспеха (`Низкое`: −10 Ловкости; `Хорошее`: +1 ОБ на первое попадание в раунде; `Высшее`: ½ веса и +1 ОБ на все зоны!), порог перегрузки поля по Табл. 6-18 (`15 / 10 / 5 / 1`). |
| **`gear`** (Снаряжение) | `physicalItemSchema()` + `gearCategory` (`clothing`, `tool`, `drug`, `medical`, `comms`, `survival`, `ration`, `relic`, `trophy`, `misc`), `consumable` (`{ enabled, uses: { value, max }, autoDestroy }`). | Списание доз медикаментов/пайков/зарядов, перенос бонусов через `ActiveEffect`. |
| **`cybernetic`** (Аугментика) | `physicalItemSchema()` + `location` (`head`…`leftLeg`, `internal`, `implant`), `installed` (`bool`), `locationToughnessBonus` (`int`, напр. `+2` БВ на бионическую конечность). | Активна только при `installed: true`; учитывает табличные различия `Низкого / Среднего / Хорошего / Высшего` качества бионики. |
| **`modification`** (Улучшение) | `physicalItemSchema()` + `targetType` (`"weapon" \| "vehicle" \| "aircraft" \| "armour" \| "fortification"`), `slot`, `allowedClasses` (`SetField`), `modifiers` (`SchemaField`). | Прикрепляется к оружию (лимит 4 улучшения по Главе VI) или технике/самолёту. |
| **`specialty`** (Специальность) | `tier` (`"core" \| "support" \| "advanced" \| "hybrid" \| "aeronautica"`), `transitionCost` (`int`, напр. `0` на старте, `300`/`600` или цена входа продвинутой спец.), `prerequisites`, `characteristicBonus`, `aptitudes` (`SetField`), `woundsBase` (`int`), `comradeType`, `startingSkills`, `startingTalents`, `startingTraits`, `startingGear`, `startingOrders`, `choiceGroups` (`ArrayField`). | Используется как открываемая карточка компендиума И как декларативный источник данных для Мастера создания / смены специальности. |
| **`regimentOption`** (Опция полка) | `optionType` (`"homeWorld" \| "commandingOfficer" \| "regimentType" \| "trainingDoctrine" \| "equipmentDoctrine" \| "drawback"`), `cost` (`int`, отрицательная или с `bonusPoints` для Недостатков полка Табл. 1-5), `characteristicModifiers`, `characteristicChoices`, `aptitude`, `woundsModifier`, `skills`, `talents`, `traits`, `kitItems`, `kitPointsBonus`, `favouredWeaponGrant`. | Перетаскивается на лист `regiment` или выбирается в Мастере полка (автоматически считает бюджет 12 очков и формирует стартовый набор гвардейца). |
| **`injury`** (Травма / Мутация) | `injuryType` (`"criticalInjury" \| "mentalDisorder" \| "malignancy" \| "mutation"`), `severity`, `location`, `damageType`, `durationText`, `healed` (`bool`), `permanent` (`bool`). | Раздельно выводится в блоках «Критические травмы», «Психические расстройства» и «Мутации и осквернения»; эффекты подавляются при `healed: true`. |

---

## 4. Active Effects V2 и Статусы (Foundry VTT v14)

В соответствии с API Foundry VTT v14 (`14.369`):
1. **Хранение изменений:** строго в `effect.system.changes` со строковым `type` (`"add"`, `"subtract"`, `"multiply"`, `"upgrade"`, `"downgrade"`, `"override"`, `"custom"`). Устаревшие `effect.changes`, `CONST.ACTIVE_EFFECT_MODES` и удалённый `CONFIG.ActiveEffect.legacyTransferral` **не используются**.
2. **Двухфазное применение (`phase`):**
   - `phase: "initial"` — модифицирует базовые поля (`system.characteristics.ag.modifier`, `system.wounds.max`, `system.fatigue.bonus`, `system.characteristics.s.unnatural`) **до** расчёта производных бонусов и скоростей в `prepareDerivedData()`.
   - `phase: "final"` — модифицирует уже рассчитанные производные значения (`system.armour.body.total`, `system.movement.run`, итоговые бонусы к броскам).
3. **Умное подавление (`OnlyWarActiveEffect#isSuppressed`):**
   Перенесённый с предмета эффект (`transfer: true`) автоматически подавляется, если:
   - родительский `weapon` / `armour` / `gear` имеет `equipped === false` (кроме предметов категории `passive`);
   - родительский `cybernetic` имеет `installed === false`;
   - родительский `order` имеет `active === false`;
   - родительский `injury` имеет `healed === true`.
4. **Реестр боевых состояний (`CONFIG.statusEffects` — объект с ключами по `id` в v14):**
   `stunned` (Оглушён), `prone` (Сбит с ног), `pinned` (Прижат огнём: −20 ДБ, только полудействие), `blinded` (Ослеплён), `deafened` (Оглох), `onFire` (Горит: 1к10 Э в раунд без брони + тест СВ), `bleeding` (Кровотечение), `grappling` (Захват), `fatigued` (Усталость: −10 ко всем тестам), `unconscious` (Без сознания), `uselessArm` / `uselessLeg`, `fearShock` (В шоке), `dead` (Мёртв — `CONFIG.specialStatusEffects.DEFEATED`).

---

## 5. Математическое ядро бросков и боевых формул

### 5.1. Процентный тест к100 и Ступени успеха / провала (Core стр. 2, 10)
```text
effectiveTarget = clamp(characteristicTotal + skillRankMod + difficultyMod + situationalMod + fatigueMod, 1, 100)
```
- Если `roll <= effectiveTarget` (и нет автопровала оружия при осечке):
  - **Успех:** `dos = 1 + Math.floor((effectiveTarget - roll) / 10) + unnaturalDoS`
  - (`unnaturalDoS` добавляется на успешных тестах, привязанных к характеристике со «Сверхъестественной характеристикой (X)»: `Math.ceil(X / 2)`).
- Если `roll > effectiveTarget`:
  - **Провал:** `dof = 1 + Math.floor((roll - effectiveTarget) / 10)`

### 5.2. Попадание, Очереди, Осечки, Зоны и Дубли Товарища (Глава VIII)
- **Режимы стрельбы:**
  - Одиночный выстрел: `+10` (Стандартная атака, Табл. 8-5), `1` попадание.
  - Короткая очередь (`Semi-Auto`): `+0`, `1` попадание + `1` доп. попадание за каждые **2 дополнительные ступени успеха** (до `rof.semi`).
  - Длинная очередь (`Full-Auto`): `−10`, `1` попадание + `1` доп. попадание за **каждую ступень успеха** сверх первой? *(Уточнение по Core Гл. VIII: в Only War короткая очередь `+0` даёт доп. попадание за каждые 2 DoS, длинная очередь `−10` даёт 1 попадание + по 1 за каждую DoS сверх первой, т.е. равно общему числу DoS, но не выше `rof.full`; при «Штормовом» (`Storm`) число попаданий удваивается!)*
  - Огонь на подавление (`Suppressing Fire`): `−20` на тест пиннинга СВ врагам в секторе 45°, попадания на `1 + Math.floor(dos / 2)`.
- **Пороги осечки (`Jam`):**
  - `Распыляющее` (`Spray`) / без броска попадания → нет осечек;
  - `Надёжное` (`Reliable`) или `Высшее качество` → никогда (у Высшего) / только на `100` (у Надёжного);
  - `Ненадёжное` (`Unreliable`) или `Перегрузка` лазгана → `91–100`;
  - Огонь на подавление → `94–100`;
  - Стандартная стрельба → `96–100`.
- **Зона попадания:** инверсия цифр броска (`04 → 40` Торс, `70 → 07` Голова, `100 → 00` Левая нога) + цепочка последовательных зон из Таблицы 8-2 для множественных попаданий очереди.
- **Попадание в Товарища в контакте (Core стр. 17):** если против гвардейца с `comrade.cohesion === true` выпал **успешный дубль** (`11, 22, 33…`), одно из попаданий перенаправляется в Товарища (`Здоров → Ранен → Мёртв`), оставляя игроку право отменить его реакцией Уклонения / Парирования.

### 5.3. Расчёт урона, Защитных полей, Брони и Праведного гнева
1. **Кости урона и замена на DoS (Core стр. 16):**
   - При `Разрывном` (`Tearing`) бросается `+1d10` и отбрасывается наименьшая кость.
   - На каждой оставшейся кости сначала фиксируется факт выпадения **натуральной `10`** (для Праведного гнева), затем применяются `Примитивное (X)` (`die = Math.min(die, X)`) и `Проверенное (X)` (`die = Math.max(die, X)`).
   - Для контактных и стрелковых атак с броском попадания: если наименьшая кость `< hitDoS`, она может быть заменена на `Math.min(10, hitDoS)` (в диалоге/карточке урона включено по умолчанию с индикацией замены).
2. **Защитное поле (Табл. 6-18, 6-19):** если активно `forceField`, бросок `d100 <= protectionRating` полностью поглощает попадание; если при этом бросок `<= overloadThreshold`, поле перегружается (`overloaded = true`).
3. **Чистый урон по существу:**
   ```text
   effectivePen = basePen * (hasRazorSharp && hitDoS >= 3 ? 2 : 1) * (hasMeltaAtShortRange ? 2 : 1)
   effectiveAP  = Math.max(0, locationArmour - effectivePen)
   effectiveTB  = baseTB + Math.max(0, unnaturalTB - fellingRating) + daemonicTB
   netDamage    = Math.max(0, rawDamage - effectiveAP - effectiveTB)
   ```
4. **Чистый урон по технике / самолёту:**
   - Выбирается проекция (`front` / `side` / `rear`). Пробитие брони: `rawDamage + effectivePen - facingArmour`. Если `> 0`, разница вычитается из `structuralIntegrity.value`. При падении `structuralIntegrity.value <= 0` или натуральной `10` на урон (пробившем броню) — бросок критического попадания техники по Таблицам 8-24…8-28!
5. **Праведный гнев (Core стр. 16):** если выпала натуральная `10` на кости урона **и** `netDamage >= 1`, автоматически выполняется бросок **`1d5`** по соответствующей таблице критического урона (`Табл. 8-7…8-22` по паре `[damageType, hitLocationGroup]`, либо мгновенная смерть рядового NPC при включённом флаге `autoKillOnRighteousFury`).

### 5.4. Шаблоны площадного оружия через Scene Regions (Foundry v14)
Поскольку документ `MeasuredTemplate` удалён в Foundry v14, карточка атаки для оружия со свойствами **`Взрыв (X)`** (`круг радиусом X м`), **`Распыляющее`** (`конус 30° длиной range м`) и **`Дымовое (X)`** размещает на канвасе `RegionDocument` (слой `Regions`), автоматически подсвечивая задетые токены для пакетного нанесения урона и тестов Уклонения.

---

## 6. Компендиумы (`packs/_source/`) и Дорожная карта этапов

### План библиотек компендиумов (`system.json -> packs`)

| Имя пака (`name`) | Тип документа | Содержимое (Core + Дополнения) |
|---|---|---|
| `skills` | `Item` (`skill`) | 28 базовых и преднастроенных специализированных умений |
| `talents` | `Item` (`talent`) | Таланты 1–3 ур. из Core, *Молота*, *Щита* и *Братьев по оружию* |
| `traits` | `Item` (`trait`) | Особенности существ, машин, техники и авиации |
| `orders` | `Item` (`order`) | Товарищеские и командные приказы, директивы сервиторов, манёвры асов, стойки дуэлей |
| `psychic-powers` | `Item` (`psychicPower`) | Дисциплины главы VII Core + *Псайкана Милитарум* |
| `armoury` | `Item` (`weapon`, `ammunition`, `armour`, `gear`, `cybernetic`, `modification`) | Полный арсенал Core + 3 книг дополнений |
| `regiment-options` | `Item` (`regimentOption`) | Родные миры, командиры, типы полков, доктрины и недостатки полков |
| `specialties` | `Item` (`specialty`) | 12 базовых + продвинутые, гибридные и авиационные специальности |
| `injuries-mutations` | `Item` (`injury`) | Травмы, шок/расстройства, осквернения и мутации |
| `bestiary-vehicles` | `Actor` (`npc`, `vehicle`) | Противники гл. XI, скакуны, наземная техника, самолёты и укрепления |
| `tables` | `RollTable` | Критический урон (16 табл. существ + 4 табл. техники + скакуны), Варп-феномены/прорывы, Шок, Травмы, Трофеи |
| `rules-reference` | `JournalEntry` | Справочные таблицы и памятки игрока/Мастера |

> **Требования v14 к JSON в `packs/_source/`:**
> - Строго 16-символьный алфавитно-цифровой `_id` (`/^[A-Za-z0-9]{16}$/`, детерминированно генерируемый из `packName:slug`).
> - Валидный `_key` (`!items!<_id>`, `!actors!<_id>`, `!tables!<_id>`, `!tables.results!<tableId>.<resultId>`).
> - Обязательные числовые поля `_stats.createdTime` и `_stats.modifiedTime` (требование `DocumentStatsField` в Foundry v14!).
> - Сборка в LevelDB исключительно через `@foundryvtt/foundryvtt-cli` (`fvtt package pack`).

---

### Поэтапный план реализации (после утверждения архитектуры)

- **Этап 1 (Текущий):** Подключение скиллов `.agents/skills/`, регламент `AGENTS.md`, глоссарий `docs/GLOSSARY.md` и согласование `docs/data-architecture.md`.
- **Этап 2 (Ядро системы и модели данных v14):** `system.json`, `only-war.mjs`, `module/config.mjs`, все 4 `Actor` и 14 `Item` классов `TypeDataModel`, подклассы `Document`, `ActiveEffect` V2, статусы, базовые `lang/ru.json` + `lang/en.json` и автотесты формул `prepareDerivedData()`.
- **Этап 3 (Механика бросков, Бой и Листы `ApplicationV2`):** движок тестов к100 (`DoS`/`DoF`), атаки, очереди, урон, праведный гнев, пси-броски, снабжение, Scene Regions + гримдарк-листы `ApplicationV2` (`CharacterSheet`, `NpcSheet`, `VehicleSheet`, `RegimentSheet`, `ItemSheet`) без единой строчки jQuery.
- **Этап 4 (Контент и Мастера Базовой книги правил):** детерминированный перенос всего контента `Only_War_Core_Rulebook_Rus` в `packs/_source/`, компиляция LevelDB-паков и интерактивные пошаговые `RegimentWizard` + `CharacterWizard` + менеджер прокачки за ОО.
- **Этап 5 (Дополнения — «Молот Императора» и «Щит Человечества»):** продвинутые специальности, недостатки полков, модели кузниц (достоинства/недостатки снаряжения), верховой бой/скакуны, сервиторы, огрины/ратлинги/священники/машиноведы и расширенный арсенал.
- **Этап 6 (Дополнения — «Братья по оружию» и Аэронавтика Империалис):** гибридные специальности, поединки, *Псайкана Милитарум*, фортификации, трофеи, жалованье/наказания, воздушный бой самолётов, зенитная артиллерия и асы.

---

## 7. Расширения схем `TypeDataModel` для Этапов 7–12 (`v0.7.0` → `v1.0.0`)

В рамках реализации сводного плана [`docs/MASTER_DEVELOPMENT_PLAN.md`](MASTER_DEVELOPMENT_PLAN.md) схемы `TypeDataModel` расширяются следующими строго обратно-совместимыми полями (с валидными `initial` значениями):

1. **`CreatureActorData` (`character`, `npc`):**
   - `combatState`: тактическое состояние бойца в раунде (`aim`, `stance`, `reactionsUsed`, `bonusReactions`, `grappleState`, `grapplePartnerUuid`, `feintTargetUuid`, `duelOpponentUuid`, `duelStance`, `crippledRating`, `firstAidReceived`, `stunRounds`, `coverAp`, `coverType`, `actionsUsed`: `{ half: Boolean, full: Boolean, free: Number }`).
2. **`NpcData` (`npc`):**
   - `customArmour`: режим собственной брони НИП без предметов (`mode`: `"items" | "simple" | "locations"`, `simple`: `NumberField`, `locations`: `hitLocationsSchema(0)`).
3. **`VehicleData` (`vehicle`):**
   - `passengers`: массив `DocumentUUIDField` актёров в десантном отсеке;
   - `formation`: `{ name: StringField, type: StringField, leaderUuid: DocumentUUIDField }`;
   - `tailingTargetUuid`: `DocumentUUIDField` цели при воздушном преследовании («На хвосте»);
   - `sinkingProgress`: `NumberField` прогресса затопления водного транспорта (`watercraft`).
4. **`RegimentData` (`regiment`):**
   - `commandStanding`: репутация отделения у офицеров Полкового Штаба (`commander`, `commissar`, `quartermaster`, `mechanicus`, `ministorum`, от `-50` до `+50`);
   - `massBattle`: трекер Массового сражения (`advantage`: от `-100` до `+100`, `phase`: `StringField`);
   - `camp`: состояние марша, запаса суточных пайков/топлива и смен ночного караула;
   - `activeOperation`: текущее Боевое Распоряжение (название, тип, задачи основная/вторичная/секретная, точность разведки, таймер).
5. **Предметы (`WeaponData`, `ArmourData`, `TalentData`, `InjuryData`, `GearData`, `CyberneticData`):**
   - `WeaponData`: `braced` (`BooleanField`), `recharging` (`BooleanField`), расчёт до 4 прикреплённых `upgrades` (`ModificationData`) и дочернего подствольного оружия;
   - `ArmourData`: `locationDamage` (`hitLocationsSchema(0)`) для стачивания брони качеством `Едкое (Corrosive)` до ремонта, флаги герметичности `sealed`;
   - `TalentData`: `ruleKey` (`StringField`) для привязки к `TalentAutomationEngine`;
   - `InjuryData`: `disablesLimb` (`BooleanField`), `seversLimb` (`BooleanField`) для автоматического учёта травм и ампутаций конечностей до исцеления или протезирования;
   - `GearData`: `toolSkillKey` (`StringField`) и `toolBonus` (`NumberField`) для автоподхвата инструментов, `lightRadius` (`NumberField`) для источников света, `drugEffectKey` (`StringField`) для боевой химии.

