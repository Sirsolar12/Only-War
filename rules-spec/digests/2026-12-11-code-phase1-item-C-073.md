# Отчёт кода — фаза 1, модели предметов и `system.rules` (C-073)

Задача C-073 (`.agents/CODE_QUEUE.md` § C-073): реализовать карточку `OW-DATA-ITEM` целиком —
схемы шести типов предметов (D-147), миксин `physical`, урон полями с `parseDamage`/`formatDamage`,
`weaponProfile()`, `armourPiece()`, `syncErased`, `system.rules` с `validateRule`, `assertItemSystem`
в `validateJoint` и в `OnlyWarItem._preUpdate` (сначала `syncErased`), `validateKey` бросает,
регистрация типов и лист отладки на все шесть типов. Все 35 тест-кейсов — тестами (номер кейса в
имени). Обвязка — как в `OW-DATA-ACTOR` п. 7. Срез не затронут: `weaponView()` и attack-flow
не менялись (B-066). Миграций нет (D-147). Статус карточки не менялся.

## Реализация

**Модели** (`system/module/data/item/`):
- `physical.mjs` — миксин `physicalFields()` (п. 1): `quantity` (`intField(1,{min:0})`), `weight`
  (`NumberField` `required: true, nullable: false, min: 0, initial: 0` — `required` явно, дробное
  допустимо), `availability`/`craftsmanship` (`choices` из `CONFIG.OW`, `initial: "common"`),
  `equipped` (`initial: false`; у `armour` переопределяется на `true` после спреда — как в срезе).
- `weapon.mjs` (п. 2) — поля среза без изменений + `reload` (`SchemaField{type: choices
  ["none","half","full","multiFull"], initial "full"; count: intField(2,{min:2})}`), `qualities`
  (`TypedObjectField(NumberField({required, nullable: true, integer, initial: null}), {validateKey})`),
  `physical`, `rules`; `prepareDerivedData` кладёт `damage.formula = formatDamage(damage)`;
  `validateJoint` → `assertItemSystem("weapon", data)`.
- `armour.mjs` (п. 3) — поля среза без изменений + `physical` (`equipped` → `true`),
  `corrosion: zoneIntsField()` (добавлена в `fields.mjs` по `OW-DATA-ACTOR` п. 1 — C-074 её не
  дублирует), `erased: SetField(StringField({choices: CONFIG.OW.hitLocations}), {initial: []})`,
  `rules`; `validateJoint` → `assertItemSystem("armour", data)`.
- `gear.mjs`, `ammo.mjs`, `talent.mjs`, `trait.mjs` (пп. 4–6) — `GearData`/`TalentData`/`TraitData`
  переехали из `base-item.mjs` в собственные файлы; `ammo` — `catalogId`
  (`StringField{nullable: true, initial: null, choices: Object.keys(AMMO_CATALOG)}`); `talent` —
  `tier` (1–3), `aptitudes` (`ArrayField` `min:2, max:2`, инвариант «ровно 2»), `prerequisites`/
  `specialization` (`blank: true`), `stackable`; `trait` — `category` (creature/regiment/vehicle),
  `value` (`nullable int`, X «(Х)»). Производное `cost` — в `prepareDerivedData` таланта: только на
  актёре `character`, `talentCost(countMatchingAptitudes(aptitudes, apt ∪ {"general"}), tier)`;
  без актёра или у `npc` — `null` (кейсы 15–17).
- `base-item.mjs` — `BaseItemData` (описание + цепочка `super.validateJoint?.()`), без
  `GearData/TalentData/TraitData`; `_module.mjs` — шесть моделей.

**Правила** (`system/module/data/rules.mjs`, п. 7): `ruleField()` — схема §5.9 без изменений полей
(`type/selector/stage/value/formula/predicate/mode/label/key/options`); `rulesField()` —
`ArrayField(ruleField())` у всех шести типов; `validateRule(rule)` — `requireRecord` сверху
(Q-263), `type` ∈ `CONFIG.OW.ruleTypes` (24), `modifier`/`situational`: целое `value` ≠ `null` (20),
непустой селектор по грамматике фазы 1 (23), `modifier` → `mode: "always"`, `situational` →
`toggle|prompt` (21); `note`: непустой `label`, `value = null` (22); `predicate`/`options` — объекты,
не массивы и не `null`. Грамматика селектора: `test`, `attack[:melee|ranged]`, `initiative`,
`characteristic:<id>`, `skill:<id>[:<spec>]` (специализация — только у `SKILLS[id].specialist`),
`weapon:class:<id>`, `weapon:quality:<id>`; остальное (`weapon:group`, `power`, `fear`, …) —
`RangeError` до своих фаз.

**Урон** (`system/module/data/item-damage.mjs`, п. 2): `parseDamage` — regex
`^(\d+)к(5|10)(?:\s*([+-])\s*(\d+))?\s*([ЭВУР])(\s*\*)?$` (пробелы — вокруг знака, перед буквой и
перед `*`; буква обязательна; кейс 33), `footnote` для `*`; всё прочее (`*`, `-`, к6, «Взрыв
(10+1к10)», запись без буквы) — `RangeError`. `formatDamage({n,s,flat})` — `requireRecord` +
строгие поля, компонент записи без типа (7).

**Инварианты** (`system/module/data/model-checks.mjs`, п. 8): `assertItemSystem(type, system)` —
`requireRecord` сверху; `assertRules` (каждый элемент через `validateRule`); `armour`: каждая зона
`erased` ∈ `locations` (13, 32); `talent`: ровно две склонности из `CONFIG.OW.aptitudes` (18, 27,
32). Вызов: `validateJoint` каждой модели (создание) и `OnlyWarItem._preUpdate` (обновление, Q-262
B2): итог = `mergeObject(this._source.system, changes.system, {inplace: false, applyOperators:
true})`; порядок — сначала `syncErased` (только `armour`; при фиксации стирания полный новый список
кладётся в `changes.system.erased` **в том же обновлении**), затем `assertItemSystem`. Ошибка
пробрасывается — обновление не сохраняется. `_preCreate` у брони — `syncErased(pieceFrom(_source.system),
{})` + `updateSource` (⚙️ A17: `wearer = {}`, стирания от владельца — фаза 11).

**Методы документа** (`system/module/documents/item.mjs`): `weaponView()` не менялся; добавлены
`weaponProfile()` (п. 2, Q-262 B3): все поля `weaponView()` + `reload` (`none` → `"-"`, `half` →
`"half"`, `full` → `"full"`, `multiFull` → `count`; иное — `RangeError`), `quality` =
`craftsmanship`, `traits` = `{<id>: X ?? true}` (8, 9, 11); `armourPiece()` (п. 3): `{ap, zones:
[...new Set(locations)], type, layer, quality: craftsmanship, corrosion, erased: [...erased]}`
(12).

**Реестры** (`system/module/config.mjs`): `CONFIG.OW.weaponQualities` — 38 id; `CONFIG.OW.ruleTypes`
— `modifier`, `situational`, `note` (подписи в `lang/*.json`). Регистрация: `ammo` в
`system.json → documentTypes.Item` (`htmlFields: ["description"]`), шесть моделей в
`CONFIG.Item.dataModels`, лист отладки — `types` из шести, `TYPES.Item.ammo` в языках.

### Реестр `weaponQualities`: id → заметка «06 Арсенал/Особенности оружия/»

Ключи — id особенностей **оружия**, которые читают модули движка (плоско `weapon.<id>` или
вложенно `weapon.traits.<id>`, Q-262 B3); признаки существ (`daemonic`, `incorporeal`,
`multipleArms`, …) — не в реестре. Подписи (`OW.WeaponQuality.<id>.label`) — названия заметок
хранилища. Движок не читает «Неточное (Inaccurate)» (0 вхождений в `system/module`) — в реестре
его нет (39-я заметка). id `smoke` — по чтению движка (`ammo-special.mjs` TRAIT_KEYS, `quality-area`),
заметка — «Дымовое (Х) (Smoking (X))».

| id | Заметка | id | Заметка |
|---|---|---|---|
| accurate | Точное (Accurate) | ogrynProof | Огриноустойчивое (Ogryn-Proof) |
| balanced | Сбалансированное (Balanced) | overheats | Перегревающееся (Overheats) |
| blast | Взрыв (Х) (Blast (X)) | powerField | Силовое поле (Power Field) |
| concussive | Оглушающее (Х) (Concussive (X)) | primitive | Примитивное (Х) (Primitive (X)) |
| corrosive | Коррозийное (Corrosive) | proven | Проверенное (Х) (Proven (X)) |
| crippling | Калечащее (Х) (Crippling (X)) | recharge | Перезарядка (Recharge) |
| defensive | Оборонительное (Defensive) | reliable | Надёжное (Reliable) |
| felling | Разящее (Х) (Felling (X)) | razorSharp | Бритвенной остроты (Razor Sharp) |
| flexible | Гибкое (Flexible) | sanctified | Освященное (Sanctified) |
| flame | Огненное (Flame) | scatter | Разброс (Scatter) |
| force | Психосиловое (Force) | shocking | Шоковое (Shocking) |
| hallucinogenic | Галлюциногенное (Х) (Hallucinogenic (X)) | smoke | Дымовое (Х) (Smoking (X)) |
| haywire | Электромагнитное (Х) (Haywire (X)) | snare | Опутывающее (Х) (Snare (X)) |
| indirect | Навесное (Х) (Indirect (X)) | spray | Распыляющее (Spray) |
| lance | Лэнс (Lance) | storm | Штурмовое (Storm) |
| maximal | Максимальный режим (Maximal) | tearing | Разрывное (Tearing) |
| melta | Мельта (Melta) | toxic | Токсичное (Х) (Toxic (X)) |
| unreliable | Ненадёжное (Unreliable) | twinLinked | Спаренное (Twin-linked) |
| unbalanced | Несбалансированное (Unbalanced) | unwieldy | Громоздкое (Unwieldy) |

Чтения движка: плоско — `reliable`/`unreliable` (`jams.mjs`), `blast`/`spray` (`quality-*`),
`twinLinked` (`two-weapon`, ammo), `storm`/`maximal`/`recharge` (`ammo.mjs`), `ogrynProof`
(`creature-traits`), `smoke` (ammo + облако `quality-area`); вложенно — `balanced`/`unbalanced`/
`defensive`/`unwieldy`/`powerField` (`evasion.mjs` WEAPON_TRAITS), `razorSharp`/`melta`/`lance`
(`penetration`, `quality-damage`); через профиль попадания — `accurate`, `tearing`, `proven`,
`primitive`, `toxic`, `corrosive`, `flame`, `shocking`, `crippling`, `concussive`, `snare`,
`hallucinogenic`, `felling`, `indirect`, `sanctified`, `force`, `scatter`, `haywire`
(`quality-onhit`, `quality-indirect`, `circumstances`, `critical-effects`).

## Обвязка тестов (`tests/helpers/ow-foundry.mjs`; `OW-DATA-ACTOR` п. 7, Q-262 B5)

Сверялась с декларациями `foundry-vtt-types`, ветка `14_371`
(`src/foundry/common/data/fields.d.mts`):
- `TypedObjectField.Options.validateKey?: (key) => boolean | void` — «явный возврат ровно `false`
  удаляет ключ; falsey (`undefined`) — ключ валиден». В схемах системы `validateKey` **бросает**
  `RangeError` (Q-262 B1); мок вызывает `options.validateKey` на каждом ключе, исключение
  пробрасывается, при `false` ключ трактуется как удалённый (v14-семантика).
- `SetField extends ArrayField` — источник массив, инициализированное значение `Set`; мок даёт
  `Set` при заполнении `initial` и принимает массив или `Set` при проверке; неверный элемент —
  отказ (`dropInvalidElements` не ставится нигде).
- `ArrayField.Options.min/max` — проверка длины; элементы — через поле элемента.
- `required`/`nullable` у `DataField`: отсутствие обязательного поля и `null` при
  `nullable: false` — `RangeError` (B-064); отсутствующие ключи заполняются из `initial`
  (рекурсивно для `SchemaField`).
- `NumberField` `integer`/`min`/`max`/`choices`; `StringField` `blank`/`choices` (массив, словарь
  или функция); `BooleanField` строго boolean; `ObjectField` — объект, не `null`/массив.
- `foundry.utils.mergeObject`/`deepClone` — достаточная эмуляция для слияния `_source.system` +
  `changes.system` с операторами v14 (`applyOperators`, ключи `-=…`).

`validateSystem(Model, data)` — проходит поля схемы (с подстановкой `initial`) и затем
`validateJoint` модели. **Не эмулируется**: приведение строк формы к числам, `clean()` элементов,
внутренний конвейер `DataModel._validateModel`, документное `create`/`update` целиком — это
закрывает ручная проверка в Foundry (D-145).

## Тесты (+54; полный `npm run -s check` — 1379/1379)

Все 35 тест-кейсов карточки (номер кейса в имени теста):

| Кейсы | Файл |
|---|---|
| 1–7, 33 | `tests/data/item-damage.test.mjs` (10 тестов) |
| 19–24 | `tests/data/rules.test.mjs` (8 тестов) |
| 13, 32 (слой инвариантов), отказы Q-263 | `tests/data/model-checks.test.mjs` (5 тестов) |
| 8–12, 14–18, 25–31, 34, 35 + схемы шести типов, `validateKey`, `syncErased` в `_preCreate`/`_preUpdate`, оператор удаления v14, `cost` | `tests/foundry/data-item.test.mjs` (30 тестов) |
| шесть типов + `htmlFields` | `tests/manifest.test.mjs` (+1) |
| лист отладки — все шесть типов (`options.types`) | `tests/system-init.test.mjs`, `tests/foundry/slice-attacker.test.mjs` |

Тесты среза: зелёные; правки — только разрешённые (`OW-DATA-ACTOR` п. 7): списки ключей схем
оружия/брони в `slice-models.test.mjs` и `system-init.test.mjs`, типы листа предмета в
`slice-attacker.test.mjs`, добавление мок-классов полей (`SetField`/`ObjectField`/`TypedObjectField`)
в моки `foundry` трёх тест-файлов. Ожидания среза (attack-flow, диалоги, карточки) не менялись.

## Мутации (каждая — локально, восстановлено; append/новые тесты обязаны упасть)

| # | Мутация | Модуль | Результат |
|---|---|---|---|
| M1 | убрать проверку `erased ⊆ locations` | model-checks | поймана: 51/53 (кейсы 13, 32) |
| M2 | склонности: «непустые» вместо «ровно 2» | model-checks | поймана: 51/53 (кейсы 18, 27) |
| M3 | `value: null` у modifier разрешён | rules | поймана: 51/53 (кейс 20) |
| M4 | селектор `weapon:group` разрешён | rules | поймана: 52/53 (кейс 23) |
| M5 | `_preUpdate` без `syncErased` | documents/item | поймана: 52/53 (кейс 26) |
| M6 | `validateKey` возвращает `false` вместо броска (v14-ловушка) | item/weapon | поймана: 50/53 (кейсы 10, 29, validateKey) |
| M7 | буква типа урона необязательна | item-damage | поймана: 51/53 (кейсы 4, 33) |
| M8 | `weight` nullable | item/physical | поймана: 51/53 (кейс 25) |

Контрольный прогон после восстановления: 53/53 по четырём файлам, полный check 1379/1379.

## Чек-лист ручной проверки в Foundry (пользователь, сборка dev; D-145)

Агенты Foundry не запускают. Базовый чек-лист — `OW-DATA-ACTOR` п. 8 (актёры, C-074) остаётся в
силе; дополнительно по `OW-DATA-ITEM` п. 8:

1. Новый мир (миграций нет — старые миры пересоздаются, D-147). Создать предмет **каждого из шести
   типов** через интерфейс (лист отладки открывается для всех шести) и через консоль
   `Item.create({name, type: "…"})` — без ошибок.
2. Оружию задать особенность и перезарядку «2 ПД» — сохраняются: `item.update({"system.qualities.reliable":
   null})` и `item.update({"system.reload": {type: "multiFull", count: 2}})` (тип перезарядки —
   и через лист); `item.weaponProfile()` в консоли показывает `reload: 2`, `traits: {reliable:
   true}`, `quality: "common"`; у лазгана `system.damage.formula` = «1к10+3» после
   `prepareDerivedData`.
3. Неизвестная особенность: `item.update({"system.qualities.notAQuality": null})` — ошибка, ключ
   **не появился** (не удалён молча, Q-262 B1).
4. Доспеху `best` (флак-жилет ОБ 3, торс): `item.update({"system.corrosion.body": 3})`, затем
   `item.update({"system.craftsmanship": "common"})` — торс в `system.erased` **в том же
   обновлении**; затем `item.update({"system.craftsmanship": "best"})` — торс **остаётся** в
   `erased` (постоянный ОБ снова > 0, стирание не восстанавливается — D-049).
5. `item.update({"system.erased": ["head"]})` при зонах без головы — ошибка, `erased` прежний
   (инвариант `erased ⊆ locations`).
6. Талант: создание без двух склонностей — отказ (инвариант «ровно 2»); обновление
   `{"system.aptitudes": ["ws"]}` — отказ, склонности прежние; на персонаже со склонностями
   `[general, ws, finesse]` `talent.system.cost` = 300 (Таблица 3-18), без совпадений — 600, у NPC
   и без актёра — `null`.
7. Боеприпасы: `{"system.catalogId": null}` и `{"system.catalogId": "flash"}` — приняты;
   `{"system.catalogId": "xyz"}` — ошибка.
8. Строгий вход: `{"system.weight": -1}` / `{"system.weight": null}` / `{"system.quantity": 1.5}`
   — ошибки (не обрезка); `{"system.rules": [{type: "handler", …}]}` — ошибка (тип не в реестре
   фазы 1); правило с `selector: "weapon:group:las"` — ошибка (селектор вне грамматики фазы 1).
9. Атака среза (стрелковая и ближняя) работает как в сборке 0.1.3 (`weaponView()` и attack-flow
   не менялись); в листе предмета добавились выбор перезарядки (weapon) и минимальные поля
   gear/ammo/talent/trait.

## Примечания для C-074 (OW-DATA-ACTOR)

- `zoneIntsField()` уже в `system/module/data/fields.mjs` (п. 1 карточки актёра) — не дублировать.
- Обвязка — `tests/helpers/ow-foundry.mjs` (см. «Обвязка»): `installFoundry()` до динамического
  импорта системных модулей, `validateSystem(Model, data)`, `mergeObject`/`deepClone` для
  `_preUpdate`.
- `model-checks.mjs` содержит только `assertItemSystem`; `assertActorSystem` добавляется рядом
  (тот же файл, экспорт с `@rule OW-DATA-ACTOR`).
- `skills` актёра — `TypedObjectField(skillField())` с бросающим `validateKey` по `SKILLS` —
  паттерн как у `qualities` оружия (`weapon.mjs`).

## Процесс

- Claim C-073 → коммит `ad829ec` (push обычный, ветка уже на вершине аналитика).
- Полный `npm run -s check` зелёный: eslint + lint-v14 OK, **1379/1379** pass (было 1325; +54),
  i18n **328** ключей (было 262), rules OK, tables OK (31).

## Ответ аналитика

Код принят (`961e1b42`, из `arena/b2e1a170-only-war@23e8be3`), `npm run -s check` зелёный — 1379/1379, i18n 328 ключей. Изменения тестов среза — только разрешённые карточкой: списки ключей схем, `options.types` листа, классы моков. Независимое ревью кода и стыков с Foundry — Q-270. Ручную проверку в Foundry пользователь проведёт по чек-листу этого отчёта вместе с чек-листом C-074 на одной сборке dev: миры всё равно пересоздаются (D-147). Примечания для C-074 учтены, C-074 разблокирована.
