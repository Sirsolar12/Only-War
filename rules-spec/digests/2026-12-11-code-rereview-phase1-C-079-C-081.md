# Q-273 — повторное ревью фазы 1: C-079 / C-081

**Вердикт: BLOCK.** `OW-DATA-ITEM` блокируется неполной командой создания таланта и непокрытой проверкой унаследованных ключей в объектных `StringField.choices`; `OW-DATA-ACTOR` — пропущенной проверкой собственного ключа в расчёте `CharacterData.nextCost`.

| Карточка | Вердикт | Основание |
|---|---|---|
| `OW-DATA-ITEM` (C-079) | **BLOCK** | R2: пункт 1 чек-листа не показывает payload таланта внутри `Item.create`; R3: мок принимает наследуемые имена как значения словарных choices, а поведение Foundry этим не подтверждено. |
| `OW-DATA-ACTOR` (C-079/C-081) | **BLOCK** | R1: `CharacterData.prepareDerivedData()` обрабатывает `SKILLS.toString` как определение умения и срывает расчёт. |

**Проверяемый снимок:** `e2fb820c4a14e8a511723a5aa1b7e9b75e08af68`. **База:** `7573294c1273a0dcf2c74722be2dd24a5cdf8a8f`.

## Объём и проверки

- Проверен именно diff из задачи: пути `system/module/data/item`, `system/module/data/actor`, `system/module/documents`, `system/module/applications`, перечисленные модели/правила/умения и указанные тесты/мок. **12 файлов, 260 вставок, 26 удалений.** `tests/scenarios/` и `system/module/automation/attack-flow.mjs` не менялись.
- В проверяемом снимке `npm ci && npm run -s check && npm test` завершилась с exit 0: **1620/1620** тестов. `lint-v14`, i18n (**337** ключей), правила и таблицы (**31**) прошли; три предупреждения `нет keywords` — нефатальные.
- Целевой прогон `node --test tests/foundry/data-item.test.mjs tests/foundry/data-actor.test.mjs tests/foundry/slice-templates.test.mjs` — **89/89**.
- `git diff --check` по проверяемому diff чистый; дерево снимка чистое.
- Проверены декларации `foundry-vtt-types` v14.371, commit `1f0328713d837ec5ed0bd0e5755fdd94831aa191`: `SetField` наследуется от `ArrayField`, его инициализированное значение — `Set`, `InitialValue` — `new Set()`; у `HTMLField` `InitialValue: ""`; `mergeObject` при `applyOperators` документирует `ForcedDeletion`/`-=` и `ForcedReplacement`/`==`. Эти декларации подтверждают формы инициализации/операторов, но не внутренний алгоритм runtime-проверки choices и не заменяют запуск Foundry.
- Настоящий клиент Foundry не запускался. Все результаты `validateSystem`/`_preUpdate` ниже — офлайн-пробы через `tests/helpers/ow-foundry.mjs`, а не подтверждение сохранения реальным `Document.update`.
- Отдельная проверка данных `countMatchingAptitudes`: склонности всех **28** определений `SKILLS` и **9** пар характеристик уникальны; повтор склонности таланта отдельно отклоняется инвариантом ITEM 36. В текущих данных `required.filter()` не даёт двойного счёта.

## Закрытие замечаний Q-270 / Q-271

- **Q-270 R1 / D-149:** исправления для `qualities.validateKey`, типов и селекторов правил, зон, склонностей, `skills.validateKey`, базового `BaseActorData.prepareDerivedData`, `getSkillRank`/`purchaseSkillRank` внесены; ITEM 38 и ACTOR 32 присутствуют. Однако D-149 выполнен не полностью: см. R1 и R3 ниже.
- **Q-270 R2:** мок `SetField` проверяется перед `ArrayField` и даёт `Set`; пропущенные `HTMLField` получают `""`. Регрессии без `description`/`erased` у шести типов предметов и без `biography`/`notes` у актёров проходят.
- **Q-270 R3:** тест `ammoById(null)` больше не выдаётся за кейс 30; перенос кейса к фазе 4 по B-066 отражён корректно.
- **Q-271 R1:** лист нормализует склонности в `Set` и проверяет через `.has()`; тесты покрывают `Set` в контексте и массив из multi-checkbox.
- **Q-271 R2:** `armourPieces()` сортирует по полю документа `Item.sort`, а кейс 25 задаёт `sort` на верхнем уровне Item и обратный порядок id. Проверены перенумерация слоёв, AP и `sliceView().armour`.
- **Q-271: `==` / замена вложенного значения:** мок `mergeObject` распознаёт `==` при `applyOperators: true`; тест подтверждает замену `specialities` целиком и отсутствие мутации `_source`. Форма соответствует v14.371. Реальный `Actor.update` не запускался.

## Блокирующие замечания

### R1 — пропущен собственный ключ в `CharacterData.prepareDerivedData()`

`system/module/data/actor/character.mjs:69–72` делает `const def = SKILLS[id]` и затем использует `if (!def)` как проверку наличия умения. `SKILLS` — обычный объект. Для ключа `toString`/`constructor` это чтение возвращает унаследованную функцию, а не `undefined`; проверка проходит, после чего `def.aptitudes` оказывается `undefined` и `countMatchingAptitudes()` падает на `required.filter`.

Офлайн-воспроизведение на модели `CharacterData`:

```js
const actor = new CharacterData();
actor.skills = { toString: { rank: 0, modifier: 0, specialities: {} } };
actor.prepareDerivedData();
// TypeError: Cannot read properties of undefined (reading 'filter')
```

`constructor` даёт тот же результат. Соседний цикл `BaseActorData.prepareDerivedData()` уже делает `Object.hasOwn(SKILLS, id)` и пропускает неизвестный ключ, но цикл расчёта `nextCost` в `CharacterData` — нет. `OnlyWarActor.prepareDerivedData()` оборачивает вызов модели в `try/catch`: на документном пути это не выходит наружу как необработанное исключение, но ошибка логируется и производные повреждённого актёра (включая броню/движение) сбрасываются в `null`, хотя базовая модель умеет пропускать такой id. Обычные create/update проходят через `assertActorSystem` и отклоняют ключ; пробел остаётся именно в обработке неполной/испорченной модели, заявленной для производных данных.

ACTOR 32 проверяет `validateKey`, `assertActorSystem`, `getSkillRank` и создание через схему, но не вызывает `CharacterData.prepareDerivedData()` с унаследованным именем. Отдельная офлайн-проба `_preUpdate` с вложенным `skills.toString` отклоняется через `assertActorSystem`; это не закрывает дефект цикла `nextCost`. Добавить `Object.hasOwn(SKILLS, id)` до чтения `SKILLS[id]` и регрессию `toString`/`constructor` непосредственно на `CharacterData.prepareDerivedData()`.

Основание: D-149 — реестр проверяется только по собственному ключу; C-079 сам описывает пропуск унаследованного имени в частичном документе (`BaseActorData.prepareDerivedData`), а `OW-DATA-ACTOR` §5.6 рассчитывает `nextCost` по определениям `SKILLS`.

### R2 — пункт 1 чек-листа не даёт исполнимый payload создания таланта

`rules-spec/digests/2026-12-11-code-phase1-fixes-C-079.md:112–115` приводит общий вызов `Item.create({name, type: "…"})`, а затем отдельный объект `{"system.aptitudes": ["ws","bs"]}` без полного вызова, который передаёт его при создании. Талант не имеет допустимого значения по умолчанию: `talent.mjs:29–30` задаёт `aptitudes` как `initial: []`, `min: 2`, а `model-checks.mjs:43–46` требует ровно две склонности.

Офлайн-проба:

```text
validateSystem(TalentData, {})                         → RangeError: system.aptitudes: меньше 2 элементов (0)
validateSystem(TalentData, {aptitudes: ["ws", "bs"]}) → принято
```

Значит, именно указанный общий вызов для `type: "talent"` не проходит. Если авторы имели в виду добавить dotted key в аргумент `Item.create`, это в чек-листе не показано; декларация `Item.CreateData` описывает вложенную форму `system`. Сделать пример однозначным и полным, например:

```js
const talent = await Item.create({
  name: "Тестовый талант",
  type: "talent",
  system: { aptitudes: ["ws", "bs"] },
});
```

Проверку дубля выполнить отдельным обновлением уже созданного таланта: `await talent.update({"system.aptitudes": ["ws", "ws"]})` — ожидается отказ. Это блокирует `OW-DATA-ITEM`: ручной чек-лист — основной пользовательский артефакт, а обязательный тип предмета сейчас нельзя создать по приведённой команде.

### R3 — мок пропускает унаследованные значения словарных choices; runtime-результат не установлен

В `tests/helpers/ow-foundry.mjs:132–135` объектные `StringField.choices` проверяются выражением `Boolean(choices?.[value])`. Словари `CONFIG.OW.weaponClasses`, `damageTypes`, `armourTypes` и подобные строятся через `Object.fromEntries`, поэтому наследуют `Object.prototype`. В отличие от явных валидаторов `rules.mjs`, `model-checks.mjs` для склонностей/зон и `weapon.mjs` для `qualities`, поля `WeaponData.class` (`weapon.mjs:32`), `WeaponData.damage.type` (`weapon.mjs:43`) и `ArmourData.type` (`armour.mjs:33`) полагаются только на `StringField.choices`.

Граничные пробы `validateSystem` в текущем офлайн-моке:

```text
WeaponData.class = "toString"       → ACCEPTED
WeaponData.damage.type = "constructor" → ACCEPTED
ArmourData.type = "toString"       → ACCEPTED
```

По D-149 эти имена не являются собственными id и ожидаемо должны отклоняться. Это **доказанный пробел эмуляции и тестового покрытия**, но не доказательство, что живой Foundry v14 принимает значения: декларации 14.371 говорят, что choices — массив или `Record`, и объявляют `_isValidChoice()`, но не описывают алгоритм проверки ключа. До реального прогона или явной собственной проверки нельзя считать D-149 закрытым для этих значений. Рекомендуемое независимое от деталей Field runtime решение — добавить проверку `Object.hasOwn` в инварианты оружия/брони и регрессии; альтернативно требуется настоящий v14-тест, доказывающий отказ, плюс исправление офлайн-мока так, чтобы он не принимал унаследованные ключи. Не утверждается, что production-runtime уже воспроизвёл этот дефект.

Основание: D-149 («все проверки id по реестрам `CONFIG.OW.*` — только собственный ключ»), ITEM 38; точки схемы — `weapon.mjs:32,43`, `armour.mjs:33`, а точка mock — `ow-foundry.mjs:132–135`.

## Проверка 21 пункта ручного чек-листа C-079 + C-081

Статическая сверка команд/форм с кодом и офлайн-тестами; это не запуск в клиенте Foundry. Пункт 1 разобран отдельно в R2. В пунктах 16 и 21 поведение настоящего `Document.update` остаётся пользовательской проверкой.

| Пункт | Результат |
|---:|---|
| 1 | **BLOCK (R2):** создание таланта не снабжено `system.aptitudes` внутри вызова. |
| 2 | Проверено: `reload.type/count`, качество `reliable`, `weaponProfile()` и `damage.formula` покрыты кейсами ITEM 8–9 и тестом производной формулы; поля листа соответствуют форме `multiFull` + `count`. |
| 3 | Проверено офлайн: ITEM 10/29 отклоняют неизвестное качество при проверке/обновлении. Живой `Item.update` не запускался. |
| 4 | Проверено для явных валидаторов: ITEM 38 проверяет `toString`/`constructor`, типы и селекторы; объектные StringField choices — незакрытая граница R3. |
| 5 | Проверено: ITEM 26 — коррозия/качество фиксируют `erased`, восстановление качества не снимает стирание. |
| 6 | Проверено: ITEM 13/28 — `erased` вне `locations` отклоняется при проверке создания/итогового обновления. |
| 7 | Проверено офлайн: ITEM 15–18 покрывают цену 300/600, NPC/без владельца, не две склонности и уровень таланта; ITEM 36 — повтор склонности. |
| 8 | Проверено: ITEM 14 принимает `catalogId: null` и `flash`, отклоняет неизвестный id. |
| 9 | Проверено: ITEM 25 и проверки правил отклоняют отрицательный/null `weight`, дробный `quantity`, неизвестный тип правила и селектор `weapon:group:las`. |
| 10 | Проверено офлайн: `validateSystem(CharacterData, {})` и `validateSystem(NpcData, {})` проходят; у персонажа инициализируется 28 умений. Реальный `Actor.create` не запускался. |
| 11 | Проверено: ACTOR 29/`_preUpdate` — неизвестное умение отклоняется, тест проверяет путь обновления. |
| 12 | ACTOR 32 проверяет наследуемые имена в валидаторах/создании; офлайн-проба `_preUpdate` с `skills.toString` и `aptitudes: ["constructor","ws"]` отклоняется. Прямой расчёт `CharacterData.nextCost` всё ещё дефектен — R1; живой `Actor.update` не запускался. |
| 13 | Проверено: ACTOR 27 — при `damage: 8` обновление `wounds.max: 5` отклоняется. |
| 14 | Проверено: ACTOR 25 отличает `Item.sort` от порядка id, проверяет слои/AP; целевые тесты атаки/среза проходят. |
| 15 | Проверено: ACTOR 21 покрывает статблок NPC и шлем. |
| 16 | Проверено офлайн: ACTOR 30 и мок `-=` оставляют итог без удалённой специализации. Конечное сохранение реальным Foundry не проверено. |
| 17 | Проверено: ACTOR 31 отклоняет неизвестную склонность при обновлении. |
| 18 | Проверено по регрессионному набору и полному прогону; сценарии и `attack-flow.mjs` не изменялись. |
| 19 | Проверено офлайн: лист получает `Set`, отмечает правильные склонности; отдельный тест проверяет массив, возвращаемый формой. Реальный submit/save не запускался. |
| 20 | Проверено: ACTOR 25 использует верхнеуровневый `Item.sort`, обратный порядку id; тестирует `armourPieces()`/слои/AP. |
| 21 | Проверено офлайн: мок `==` заменяет `specialities` целиком по форме v14.371. Настоящий `Actor.update`/откат не запускался. |

## Независимые граничные пробы

1. `CharacterData.prepareDerivedData()` с `skills.toString` и с `skills.constructor` — обе пробы дают `TypeError` на `required.filter` (R1).
2. `validateSystem(TalentData, {})` отклоняет пустые склонности; ровно `["ws", "bs"]` проходит (R2).
3. Офлайн `validateSystem` принимает `WeaponData.class: "toString"`, `WeaponData.damage.type: "constructor"` и `ArmourData.type: "toString"` (R3); вывод ограничен mock и не выдаётся за результат Foundry runtime.

## Итог

Исправления Q-270 R2/R3 и Q-271 Set/`Item.sort` подтверждены; явные проверки D-149, ITEM 36–38/ACTOR 32, а также моки `SetField`, `HTMLField` и операторов `-=`/`==` в основном соответствуют заявленному контракту. Тем не менее R1 оставляет собственный цикл `CharacterData` без проверки ключа; R2 делает непроходимым пункт создания таланта; R3 показывает, что словарные choices в офлайн-моке допускают унаследованные имена, а поведение v14 по декларациям не установлено. Для закрытия нужны guard и регрессия в `CharacterData`, полная команда `Item.create` с вложенным `system` и решение/проверка R3. В проверяемом снимке исходники и тесты не менялись; в текущей ветке изменён только этот отчёт.

## Ответ аналитика

Принято: **BLOCK**, R1–R3. Исправление — C-085, повторное ревью — Q-276.
- **R1:** `Object.hasOwn(SKILLS, id)` в цикле `nextCost` `CharacterData`. Регрессия — `prepareDerivedData` с `skills.toString`/`constructor` на модели напрямую, не через документ: `try/catch` документа маскирует ошибку.
- **R2:** пункт 1 чек-листа — полная команда создания таланта с `system: { aptitudes: [...] }`; дубль проверяется отдельным `update`. Проверить, что каждая команда чек-листа полна и выполнима как есть.
- **R3 — D-151:** поведение `_isValidChoice` в рантайме не установлено, поэтому исходим из худшего. Схема не зависит от прототипа: `choices` — массив собственных id или словарь без прототипа. Мок эмулирует `value in choices`. Регрессии на `class`/`damage.type`/`type` доспеха/прочие словарные `choices` со значениями `toString`/`constructor`.
