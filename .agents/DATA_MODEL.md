# Модель данных

> Источник истины — `system.json → documentTypes` и классы в `system/module/data/`. Этот документ задаёт **целевую** схему. Если код от неё отличается, обнови документ в том же PR и запиши причину в `DECISIONS.md`.

## 1. Принципы

1. **Хранится только ввод.** Всё, что можно вычислить (бонусы характеристик, итоговые значения умений, броня по зонам, скорость, порог усталости, стоимость улучшений), считается в `prepareDerivedData()` и в БД не пишется.
2. **Характеристика = база + улучшения + модификатор.**
   - `base` — сгенерированное значение;
   - `advance` — число купленных улучшений, 0–4, каждое даёт +5;
   - `modifier` — прочее; Active Effects меняют именно `modifier` или `unnatural`.
3. **Умения хранятся в схеме персонажа**, а не отдельными Item. Описания умений лежат в компендиуме-журнале и подтягиваются по `@UUID`. У специализированных умений («Обыденное знание (Имперская Гвардия)») есть вложенная карта `specialities`.
4. **Таланты, особенности, психосилы, приказы, снаряжение** — это embedded Item.
5. **Ссылки** между документами задаются через `DocumentUUIDField` (например, товарищ → персонаж-владелец), а не через имена.
6. **Числа:** `NumberField({ required: true, nullable: false, integer: true, initial: 0 })`. Для необязательных чисел (например, `range` у оружия ближнего боя) явно указывается `nullable: true`, а `null` обрабатывается в коде.
7. **Перечисления** задаются через `StringField({ choices: OW.someMap, initial, required: true, blank: false })`. Ключи берутся из `config.mjs`, подписи — из `lang/*.json`.
8. **Источник:** у каждого Item и Actor есть `source: { book, page, note }`, где `note` — путь к заметке хранилища. Это нужно для аудита и сверки.

## 2. `system.json → documentTypes`

```json
"documentTypes": {
  "Actor": {
    "character": { "htmlFields": ["biography", "notes"] },
    "npc":       { "htmlFields": ["description", "notes"] },
    "comrade":   { "htmlFields": ["description"] },
    "vehicle":   { "htmlFields": ["description"] }
  },
  "Item": {
    "weapon":        { "htmlFields": ["description"] },
    "armour":        { "htmlFields": ["description"] },
    "forceField":    { "htmlFields": ["description"] },
    "gear":          { "htmlFields": ["description"] },
    "ammo":          { "htmlFields": ["description"] },
    "weaponUpgrade": { "htmlFields": ["description"] },
    "cybernetic":    { "htmlFields": ["description"] },
    "talent":        { "htmlFields": ["description"] },
    "trait":         { "htmlFields": ["description"] },
    "psychicPower":  { "htmlFields": ["description"] },
    "order":         { "htmlFields": ["description"] },
    "regiment":      { "htmlFields": ["description"] },
    "specialty":     { "htmlFields": ["description"] },
    "mentalTrauma":  { "htmlFields": ["description"] },
    "malignancy":    { "htmlFields": ["description"] },
    "mutation":      { "htmlFields": ["description"] }
  }
}
```

`squad` (Actor) и `vehicleWeapon` (отдельный тип или `weapon` с `class: "vehicle"`) пока не утверждены. Перед добавлением спроси пользователя.

## 3. Общие поля (фабрики в `data/fields.mjs`)

```js
const { SchemaField, NumberField, StringField } = foundry.data.fields;
const int = (initial = 0, opts = {}) =>
  new NumberField({ required: true, nullable: false, integer: true, initial, ...opts });

/** Характеристика Only War. @see "Only War — Книга правил/01 Игровой процесс/03 Характеристики и их бонусы.md" */
export const characteristicField = () => new SchemaField({
  base:      int(25, { min: 0, max: 100 }),
  advance:   int(0, { min: 0, max: 4 }),     // Простое, Среднее, Отточенное, Предельное (Таблица 3-14)
  modifier:  int(0),
  unnatural: int(0, { min: 0 })              // Сверхъестественная характеристика (+N) к бонусу
});

export const resourceField = (max = 0) => new SchemaField({
  value: int(max, { min: 0 }),
  max:   int(max, { min: 0 })
});

export const sourceField = () => new SchemaField({
  book: new StringField({ required: true, blank: true, initial: "core" }),  // core | hammer | shield | brothers
  page: int(0, { min: 0 }),
  note: new StringField({ required: true, blank: true, initial: "" })
});
```

## 4. Actor

### 4.1 `base-actor` (общее для character / npc)

| Поле | Тип | Примечание |
|---|---|---|
| `characteristics.<ws\|bs\|s\|t\|ag\|int\|per\|wp\|fel>` | `characteristicField()` | Ключи из `OW.characteristics` |
| `wounds` | `{ max, damage, crit }` | D-022, OW-CHAR-WOUNDS: `damage` — обычный урон 0…max, `crit` — критический ≥ 0. Расчёт — `module/data/wounds.mjs` |
| `fatigue` | int ≥ 0 | Уровни усталости |
| `size` | `StringField(choices: OW.sizes)` | Таблица 5-6; влияет на БЛ для движения и модификатор попадания |
| `skills` | `TypedObjectField(skillField)` | См. 4.3 |
| `biography` / `description` | `HTMLField` | |
| `source` | `sourceField()` | |

**Производные (`prepareDerivedData`):**
```js
for (const c of Object.values(this.characteristics)) {
  c.total = c.base + c.advance * 5 + c.modifier;
  c.bonus = Math.floor(c.total / 10) + c.unnatural; // unnatural — итог по источникам: module/data/unnatural.mjs (D-026, D-029)
}
// Скорость: module/data/movement.mjs (OW-CORE-MOVEMENT) — B = БЛ + модификатор размера (Таблица 5-6),
// «Четвероногое» ×2 (+2 за пару ног сверх двух пар), Таблица 1-4; B ≤ 0 → ½/1/2/3, B > 10 → B/2B/3B/6B.
// Броня по зонам — максимум ОБ среди надетых предметов armour, покрывающих зону (+ эффекты).
// Порог усталости = БВ. Усталость > БВ → без сознания («08 Бой/13 Усталость»).
// Хотя бы один уровень усталости → −10 ко всем тестам (там же).
```

> Броня и надетые предметы считаются в `OnlyWarActor.prepareDerivedData()` (после подготовки embedded Items), а не в `system.prepareDerivedData()`, если нужен доступ к `this.parent.items` уже с их derived-данными. Порядок подготовки описан в `FOUNDRY_V14_PITFALLS.md` §3.

### 4.2 `character` (extends base-actor)

| Поле | Тип | Примечание |
|---|---|---|
| `experience` | `{ total, spent }` | Доступно = total − spent (derived). Стартовый опыт описан в «03 Создание персонажа/21 Стартовый опыт» |
| `aptitudes` | `SetField(StringField({ choices: OW.aptitudes }))` | Всегда содержит `general`. Дубликаты от полка/специальности заменяются выбором характеристики (см. «22 Склонности») |
| `fate` | `{ max, value, temporary[] }` | OW-CHAR-FATE, D-027/D-028: `0 ≤ value ≤ max ≤ 5`; `temporary[] = {source, expires: scene\|session, burnable}` — разовые очки. Расчёт — `module/data/fate.mjs` |
| `insanity` | int ≥ 0 | Психические травмы и пороги описаны в главе 9 |
| `corruption` | int ≥ 0 | Осквернения и мутации описаны в главе 9 |
| `psy` | `{ rating: int, nature: "bound"\|"unbound"\|"daemonic", sustained: int }` | Только для псайкеров. Остальным выставляется `rating 0` |
| `regiment` | `StringField` (id embedded Item) или derived | Ровно один Item `regiment` на персонажа. Ссылка вычисляется из `items` |
| `specialty` | аналогично | Ровно один Item `specialty` |
| `comrade` | `DocumentUUIDField({ type: "Actor" })` | Связанный товарищ |
| `advances` | `ArrayField(SchemaField({ type, key, cost, timestamp }))` | Журнал покупок за ОО. Пригодится для отката и аудита |

**Стоимость улучшений** (считается функцией в `dice/tables.mjs`, а не хранится):

| Совпавших склонностей | Хар-ка: Простое / Среднее / Отточенное / Предельное | Умение: ранг 1 / 2 / 3 / 4 | Талант: ур. 1 / 2 / 3 |
|---|---|---|---|
| 2 | 100 / 250 / 500 / 750 | 100 / 200 / 300 / 400 | 200 / 300 / 400 |
| 1 | 250 / 500 / 750 / 1000 | 200 / 400 / 600 / 800 | 300 / 450 / 600 |
| 0 | 500 / 750 / 1000 / 2500 | 300 / 600 / 900 / 1200 | 600 / 900 / 1200 |

Источники: таблицы 3-14, 3-16, 3-18. Склонности характеристик заданы в Таблице 3-15, умений — в Таблице 3-17, талантов — в описании каждого таланта (поле `aptitudes`).

### 4.3 Умения (`skills`)

```js
const skillField = () => new SchemaField({
  characteristic: new StringField({ required: true, choices: () => CONFIG.OW.characteristics, initial: "int" }),
  rank:     int(0, { min: 0, max: 4 }),   // Таблица 4-1
  modifier: int(0),
  specialist: new BooleanField({ initial: false }),
  specialities: new TypedObjectField(new SchemaField({
    label:    new StringField({ required: true, blank: false }),
    rank:     int(0, { min: 0, max: 4 }),
    modifier: int(0)
  }))
});
// Начальное значение skills заполняется в _preCreate актёра из OW.skills, а не в initial схемы,
// чтобы добавление нового умения в config не ломало старые документы (см. migrateData).
```

**Производное:** `target = characteristic.total + (rank === 0 ? -20 : (rank - 1) * 10) + modifier`.

### 4.4 `npc`

Схема как у base-actor плюс:
- `tier`: `troops` | `elite` | `master`;
- `armour.<location>`: int. Броня NPC задаётся числами напрямую, как в статблоке, но предметы брони тоже допускаются;
- `fear`: рейтинг страха;
- `traits` и `talents` — embedded Item.

Умения NPC хранятся так же, но отображаются только ненулевые (в статблоке: «Атлетика (Сил)», «Запугивание (Сил)+10»).

### 4.5 `comrade`

| Поле | Тип | Примечание |
|---|---|---|
| `owner` | `DocumentUUIDField({ type: "Actor" })` | Персонаж-гвардеец |
| `state` | `"healthy"\|"wounded"\|"dead"` | Ран нет («08 Бой/20 Атаки по товарищам»): первое попадание → ранен, второе → мёртв |
| `inContact` | boolean | Контакт с персонажем («08 Бой/18 Контакт») |
| `woundedAt` | int (мировое время) \| null | Лечение длится 7 дней, тест Медики сокращает срок на число ступеней |
| `characteristics`, `skills` | как у NPC | Профиль товарища для полка («03 Создание персонажа/31 Создание товарища») |

### 4.6 `vehicle`

| Поле | Тип | Примечание |
|---|---|---|
| `vehicleType` | `StringField(choices: OW.vehicleTypes)` | «06 Арсенал/38 Типы боевой техники» |
| `armour.front/side/rear` | int | |
| `integrity` | `{ value, max }` | Структурная целостность |
| `manoeuvrability` | int | Модификатор к «Управлению» |
| `speed` | `{ tactical, cruising }` | «39 Скорость машин» — сверить с заметкой |
| `size` | choices | |
| `crew` | `ArrayField(SchemaField({ role, actorUuid }))` | Водитель, наводчики |
| `traits` | embedded Item `trait` с `category: "vehicle"` | «Особенности техники» |

Критические попадания и поломки бросаются по таблицам 8-24…8-32, которые лежат в компендиуме RollTable.

## 5. Item

### 5.1 Физические предметы (mixin `physical`)

| Поле | Тип |
|---|---|
| `quantity` | int ≥ 0, initial 1 |
| `weight` | `NumberField({ min: 0, initial: 0 })` (кг, допускается дробное) |
| `availability` | `StringField(choices: OW.availability)` (Таблица 6-2) |
| `craftsmanship` | `poor`/`common`/`good`/`best` (Таблица 6-6) |
| `equipped` | boolean |

### 5.2 `weapon`

| Поле | Тип | Пример (лазган) |
|---|---|---|
| `class` | `melee`/`thrown`/`pistol`/`basic`/`heavy`/`vehicle` | `basic` |
| `group` | `las`/`solidProjectile`/`bolt`/`melta`/`plasma`/`flame`/`lowTech`/`launcher`/`grenade`/`exotic`/`chain`/`power`/`force`/`shock`… | `las` |
| `range` | int \| null (м) | 100 |
| `rof` | `{ single: bool, semi: int, full: int }` | `S/3/–` → `{true,3,0}` |
| `damage` | `{ formula: StringField, type: damageType }` | `1d10+3`, `energy` |
| `penetration` | int | 0 |
| `clip` | `{ value, max }` | 60/60 |
| `reload` | `StringField(choices: OW.reloadTimes)` | `full` |
| `qualities` | `ArrayField(SchemaField({ key: StringField(choices: OW.weaponQualities), value: int\|null }))` | `[{key:"reliable"}]` |
| `upgrades` | `ArrayField(DocumentUUIDField)` или embedded weaponUpgrade | |
| `ammo` | id/uuid загруженных боеприпасов | |

В профиле книги урон записан как «1к10+3 Э». При импорте `к` заменяется на `d`, буква переводится в `damageType` (Э→energy, В→explosive, У→impact, Р→rending).

### 5.3 `armour`
- `locations`: `SetField` из `head`, `rightArm`, `leftArm`, `body`, `rightLeg`, `leftLeg`. Книга пишет «Руки, торс», при импорте это раскрывается в обе руки + body.
- `ap`: int (или `apByLocation` для доспехов с разной защитой по зонам);
- `type`: `primitive`/`flak`/`mesh`/`carapace`/`power`/… (влияет на особенность «Примитивное»).
- Состояние (ввод, хранится): `corrosion` — накопленная коррозия по зонам; `erased` — `SetField` зон, стёртых коррозией (D-043, D-049). Оба очищает только ремонт. **После каждого изменения составляющих постоянного ОБ** (`ap`, постоянные модификаторы, `quality`, действие «Бронника» у носителя) при ненулевой коррозии модель данных вызывает `syncErased` (`OW-COMBAT-ARMOUR` п. 1) в составе того же обновления (`_preUpdate` предмета/актёра), иначе стирание может «ожить» без ремонта.

### 5.4 `talent`
- `tier`: 1–3;
- `aptitudes`: `[a1, a2]`;
- `prerequisites`: строка + машиночитаемый массив `{type:"characteristic", key:"ag", min:30}` (вторичен);
- `specialization`: строка для талантов вида «Владение оружием (Лаз)»;
- `stackable`, `rank`;
- эффекты задаются через Active Effects на Item (`transfer: true`).

### 5.5 `trait`
- `category`: `creature`/`vehicle`/`regiment`;
- `value`: int | null (для «Размер (Крупный) (5)», «Сверхъестественная Сила (+2)»);
- Active Effects.

### 5.6 `psychicPower`
Поля из «07 Психосилы/10 Формат психосил»:
- `discipline`;
- `cost` (ОО);
- `prerequisites`;
- `action` (`half`/`full`/`reaction`/…);
- `focusTest`: `{ characteristic, skill, modifier, opposed }`;
- `range` (строка-формула, например «ПР×10 м»);
- `sustain`: `none`/`free`/`half`/`full`;
- `subtypes`: `SetField` (атака, концентрация, …);
- `attack`: `{ type: bolt|barrage|storm|blast, damage, penetration, qualities }`, может отсутствовать;
- `phenomenaNote`.

### 5.7 `order`
- `kind`: `standard`/`specialist`;
- `action`: `half`/`full`;
- `cost` (ОО, для специальных);
- `specialty`: id специальности, которой доступен;
- `effect`: HTMLField;
- `prerequisites`.

### 5.8 `regiment` и `specialty`
Это «пакеты создания». Применение пакета (`actor.applyCreationPackage(item)`) добавляет модификаторы характеристик, склонности, умения, таланты и снаряжение и **записывает, что было добавлено**, чтобы можно было откатить.
- `regiment`:
  - `homeworld`;
  - `commander`;
  - `type`;
  - `doctrines[]`;
  - `characteristicMods`;
  - `aptitudes`;
  - `skills[]`;
  - `talents[]` (uuid);
  - `kit[]` (uuid + qty);
  - `logistics` (уровень снабжения);
  - `wounds` (модификатор);
  - `comradeProfile`.
- `specialty`:
  - `kind` (`guardsman`/`support`);
  - `characteristicMods`;
  - `aptitudes`;
  - `skills[]`;
  - `talents[]`;
  - `gear[]`;
  - `wounds` (формула, например `8+1d5`);
  - `orders[]`.

## 5.9 Автоматизация у Item (все типы с механикой)

```js
rules: new ArrayField(new SchemaField({
  type:      new StringField({ required: true, choices: () => CONFIG.OW.ruleTypes }),
  selector:  new StringField({ required: true, blank: true, initial: "" }),   // "skill:dodge", "weapon:group:las", …
  stage:     new StringField({ required: true, blank: true, initial: "test" }),
  value:     new NumberField({ required: false, nullable: true, integer: true, initial: null }),
  formula:   new StringField({ required: false, blank: true, initial: "" }),
  predicate: new ObjectField({ initial: {} }),   // декларативное условие, проверяется automation/predicate.mjs
  mode:      new StringField({ required: true, choices: ["always", "toggle", "prompt"], initial: "always" }),
  label:     new StringField({ required: false, blank: true, initial: "" }),  // ключ локализации или текст
  key:       new StringField({ required: false, blank: true, initial: "" }),  // для type:"handler"/"grantQuality"/…
  options:   new ObjectField({ initial: {} })
}))
```

Схема правил расширяется по мере реализации типов из `AUTOMATION.md` §4. Валидация конкретного типа выполняется в `rules/<type>.mjs`. `flags.only-war.automation` хранит статус покрытия: `full|partial|note|none`.

## 5.10 Боевое и временное состояние

Состояние, которое живёт только в бою, хранится на **комбатанте** (`combatant.flags["only-war"]`): `reactionsUsed`, `actionsUsed`. Так оно исчезает вместе с боем.

На **актёре** хранится то, что переживает бой: состояния и эффекты с длительностью (Active Effects), `aiming` (статус), заклинившее оружие (`weapon.system.jammed`), поддерживаемые психосилы (`psy.sustained` + эффекты), таймеры лечения (`woundedAt`).

## 6. Active Effects

- Изменения хранятся в `effect.system.changes` и ссылаются на **хранимые** поля: `system.characteristics.ag.modifier`, `system.characteristics.s.unnatural`, `system.skills.dodge.modifier`.
- Ссылки на derived-поля (`system.characteristics.ag.bonus`) в фазе по умолчанию (`initial`) **не работают**: такие эффекты применяются до `prepareDerivedData`. Предпочтительно заводить хранимое поле-модификатор. Фазу `final` (v14) используй только после проверки по исходникам, когда именно она применяется.
- Состояния (оглушён, сбит с ног, в огне, …) заводятся в `CONFIG.statusEffects` (объект) с id из глоссария и иконками из `system/assets`.

## 7. Миграции

- В каждой модели есть `static migrateData(source)`: переименования полей и приведение старых форм выполняются там (без записи в БД).
- Глобальные миграции, которым нужна запись в БД, живут в `module/migrations/<version>.mjs`. Их запускает только активный ГМ в `ready` по настройке `systemMigrationVersion`.
- Ключи `choices` никогда не переименовываются без миграции.
