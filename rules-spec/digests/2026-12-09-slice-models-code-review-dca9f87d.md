# Q-249: ревью кода — модели и виды среза (OW-UI-ATTACK-SLICE, п. 1, п. 2.1)

**Снимок:** `dca9f87d` · **Задание:** C-055 (отчёт исполнителя `rules-spec/digests/2026-12-09-code-slice-models-C-055.md`) · **Ветка:** `arena/bbf9a74a-only-war` · **Объём:** `git diff c6da23a8 dca9f87d -- system/module/data system/module/documents tests/foundry tests/system-init.test.mjs` (12 файлов, +426/−26)

## Вердикт: PASS

Код соответствует п. 1 и п. 2.1 карточки `rules-spec/ui/OW-UI-ATTACK-SLICE.md`. Предметные модели (актрёры, оружие, броня) заданы по таблицам с правильными схемами, умолчаниями и пределами, производные вычисляются через существующие функции без дублирования формул, виды `sliceView`/`weaponView` возвращают только заявленные поля и фильтры. Ограничения слоев соблюдены, lint и полный набор тестов зелёные. **Замечаний по коду нет.**

## 1. Модели (п. 1.1–1.3)

**Актёр — `data/actor/base-actor.mjs` → `BaseActorData`** (новый файл). `CharacterData` и `NpcData` наследуют его, оба сохраняют `biography`/`notes` (HTMLField). Соответствие таблице п. 1.1:

- `characteristics.<ws…fel>` (9 ключей) — `characteristicField()` → `SchemaField({ base: intField(25, {min: 0, max: 100}), advance: intField(0, {min: 0, max: 4}), modifier: intField(0), unnatural: intField(0, {min: 0}) })`. Все числовые поля — `NumberField({ required: true, nullable: false, integer: true, initial })` (`FOUNDRY_V14_PITFALLS.md` §4, фабрика `intField` в `data/fields.mjs`).
- `wounds` — `{ max: intField(10, {min: 0}), damage: intField(0, {min: 0}), crit: intField(0, {min: 0}) }` — 10/0/0.
- `fatigue` — `intField(0, { min: 0 })`; `size` — `intField(4, { min: 1, max: 10 })` (Таблица 5-6).
- `skills.dodge.rank`, `skills.parry.rank` — `intField(0, { min: 0, max: 4 })`; схема умений временно только для среза, миграция в `TypedObjectField` заявлена в комментариях (фаза 1, `DATA_MODEL.md` §4.3).
- `named` — только у `NpcData` (`BooleanField`, `initial: false`), присутствует в схеме `NpcData`, отсутствует в `CharacterData` (проверено в тесте и пробе).

**Оружие — `data/item/weapon.mjs` → `WeaponData`** (переезд из `base-item.mjs`). Соответствие п. 1.2: `class` (StringField, choices `() => CONFIG.OW.weaponClasses`, initial `"basic"`), `range` (int ≥ 0, 0), `rof` (`{ single: BooleanField(true), semi: int ≥ 0, full: int ≥ 0 }`, 0 — нет режима), `damage` (`{ n: int ≥ 1, s: NumberField(initial 10, choices [5, 10]), flat: int, type: StringField(initial "impact", choices `() => CONFIG.OW.damageTypes`) }`), `pen` (int ≥ 0, 0), `clip` (`{ value ≥ 0, max ≥ 0 }`, 0/0), `jammed` (BooleanField, false). Урон хранится структурно (`n`, `s`, `flat`), не формулой — расхождение с `DATA_MODEL.md` §5.2 заявлено в карточке (⚙️ A5) и в JSDoc класса.

**Броня — `data/item/armour.mjs` → `ArmourData`** (переезд из `base-item.mjs`). Соответствие п. 1.3: `ap` (int ≥ 0, 0), `locations` (`ArrayField(StringField(choices `() => CONFIG.OW.hitLocations`), initial ["body"])`), `type` (choices `["primitive", "flak", "carapace", "other"]` — множество `TYPES` в `armour.mjs`, initial `"flak"`), `layer` (int, 0; D-043), `equipped` (BooleanField, true). `GearData`, `TalentData`, `TraitData` остались в `base-item.mjs`; `_module.mjs` импортирует новые файлы, ключи `ACTOR_MODELS` (character, npc) и `ITEM_MODELS` (weapon, armour, gear, talent, trait) прежние и согласованы с `system.json → documentTypes` (проверка `tests/manifest.test.mjs` зелёная).

**Замена `description` → `biography` у NPC.** Допустима: заглушки фазы 0, миров с данными нет (отчёт исполнителя C-055 явно оговаривает это; п. 1.1 требует «оба сохраняют поля `biography` и `notes`»). system.json не менялся — `htmlFields` у NPC остаётся `["description", "notes"]`; это расхождение с DATA_MODEL §2 заявлено как временное, миграции не требует (данные NPC в срезе создаются заново). **Замечание носит информативный характер, код не требует правок.**

## 2. Производные

`BaseActorData.prepareDerivedData()` вычисляет без дублирования формул: `c.total = characteristicTotal(c.base, c.advance, c.modifier)` (`OW-CHAR-ADVANCE`; `base + 5·advance + modifier`, с проверкой advance 0…4) и `c.bonus = unnaturalBonus(Math.max(0, c.total), c.unnatural)` (`OW-CORE-UNNATURAL`; `characteristicBonus(total) + X`, где `characteristicBonus = floor(value / 10)`). Проверено: `35 / 2 / −5 / 1` → `total 40`, `bonus 5` (4 + 1) — точный пример п. 1.1. Производные не хранятся в схеме.

## 3. Виды (п. 2.1)

**`OnlyWarActor.sliceView()`** — возвращает `ActorView`: `id` (uuid), `isPC` (type character/npc), `named` (только из system.named, у character всегда false), `ch` (ws/bs/s/t/ag — total), `bonus` (ws/s/t/ag), `unnatural` (ws/bs/ag/t), `wounds` (копия), `skills` (ранги), `fatigue`, `size`. Фильтр брони: `type === "armour" && equipped === true && locations.length > 0`, зоны — `[...new Set(locations)]` (повторы снимаются), без дублирования предметов; `meleeWeapons` — только `class === "melee"`. Вид не мутирует документ (проверено в пробе: до/после совпадают).

**`OnlyWarItem.weaponView()`** — снимок полей оружия `{ id, class, range, rof, damage, pen, clip, jammed }`; у предмета не type `"weapon"` бросает `RangeError` (проверено в тесте и пробе).

## 4. Слои, lint, JSDoc

- `data` не обращается к `game` (проверка grep чистая); `documents` — только глобальный `foundry` (Foundry-классы), automation не тянут; зависимости по диаграмме `ARCHITECTURE.md` §3.
- `node tools/lint-v14.mjs system` — **OK**.
- JSDoc: `@rule OW-UI-ATTACK-SLICE` на всех экспортах модулей среза (14 отметок в data + documents), `@internal` на классах и `defineSchema` (каркас схемы, механики не содержит).
- Правка `tests/system-init.test.mjs` — только расширение подставного `foundry.data.fields` (добавлены SchemaField/NumberField/StringField/BooleanField/ArrayField) и **усиленные** проверки: списки ключей схем расширились с `["biography", "notes"]`/`["description"]` до полных списков п. 1 — проверки не ослаблены.

## 5. Тесты

`tests/foundry/slice-models.test.mjs` — 8 тестов: ключи схем п. 1 (актрёры: character/npc + named только у npc; предметы: weapon/armour), производные (пример 35/2/−5/1 → 40/5), виды (sliceView NPC с фильтром брони/зонами/meleeWeapons, sliceView character, weaponView снимок, weaponView у не-оружия — RangeError). Подставные foundry-глобалы в стиле `system-init.test.mjs`, без запуска Foundry. Охват пунктов «модели», «производные», «виды» полный; ослабленных проверок нет.

## 6. Проверки снимка

- `npm ci` — OK (150 пакетов).
- `npm test` — **1202 пройдено, 0 провалов** (к предыдущему снимку +8, новые тесты slice-models).
- `npm run -s check` — **OK** (i18n 131 ключ, карточки, tables; пометка по `OW-UI-ATTACK-SLICE.md: нет keywords` — по карточке, не по коду, информативно).
- Проба `probe-q249.mjs` (подставные foundry-глобалы): **ALL PROBES OK** — 136 проверок: пределы и initial всех NumberField, choices (weaponClasses, damageTypes, hitLocations, TYPES, [5, 10]), named только у NpcData, производные 40/5, фильтры брони (equipped, зоны без повторов, без дубликатов), meleeWeapons, не-мутация вида, weaponView и RangeError для не-weapon.

## Заключение

**PASS.** Код среза моделей и видов соответствует карточке OW-UI-ATTACK-SLICE (п. 1, п. 2.1), слоям ARCHITECTURE §3 и lint-v14. Замечаний по коду нет. system.json/htmlFields NPC (description) — информативное расхождение заглушек фазы 0, заявленное в отчёте исполнителя.

## Ответ аналитика

Принято, PASS. Информативное замечание о `htmlFields` NPC в `system.json` (`description` вместо `biography`) передано исполнителю в задачу C-058 (правка манифеста вместе с последней задачей среза).
