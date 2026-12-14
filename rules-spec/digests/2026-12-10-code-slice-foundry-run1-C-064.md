# C-064: исправления по прогону 1 настоящей Foundry v14

Карточка: `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (п. 3.1, п. 4); снимок = HEAD ветки аналитика на
момент взятия (`26f1cea`). Источник: `.agents/SLICE_FOUNDRY_CHECK.md` «Прогоны → Прогон 1»
(снимок `2e577908`) и `.agents/FOUNDRY_V14_PITFALLS.md` §5. `npm run -s check` зелёный:
lint-v14: OK, тесты **1258/1258** (было 1251), i18n **260 ключей**, rules/tables OK.

## 1. Шаблоны без несуществующих помощников

В v14 нет `selected`, `contains`, `join` (`Missing helper` — п. 3 прогона; сломанный лист
предмета и, после добавления брони, лист актёра).

- `system/templates/item/debug-sheet.hbs`: все `{{selected (eq …)}}` заменены на
  `{{selectOptions …}}` — `classChoices` / `damageTypeChoices` / `armourTypeChoices` собираются
  в `_prepareContext` из `CONFIG.OW` (`{ value, label: <ключ i18n> }`, `localize=true`);
  `damageSizeChoices` — `[{ value: 5, label: "к5" }, { value: 10, label: "к10" }]` (подписи уже
  текстовые, `localize` не передаётся); `{{checked (contains ../system.locations pair.id)}}`
  заменены на `locationChoices` — `{ id, label: локализованная подпись, checked: locations.includes(id) }`
  из контекста.
- `system/templates/actor/debug-sheet.hbs`: `(join a.locations ", ")` → готовая строка
  `a.locationsLine`, которую `_prepareContext` DebugActorSheet собирает из локализованных
  подписей зон (`CONFIG.OW.hitLocations[id].label`).
- `owChoices` в листах больше не используется (остался для карточек чата и прочих мест).

## 2. Сохранение зон брони

Поле `system.locations` — `ArrayField` (`data/item/armour.mjs:25`). Отметка зон —
**одноимённые чекбоксы** `<input type="checkbox" name="system.locations" value="{{c.id}}" {{checked c.checked}}>`.
FormDataExtended ядра собирает несколько значений одного имени в массив — несколько отмеченных
зон сохраняются массивом. Снятие всех отметок не ломает документ: неотмеченные чекбоксы не
отправляются вовсе, поле остаётся прежним (не `null` и не `[]`, документ остаётся валидным).

**Допущение для ручной проверки:** `<multi-checkbox>` ядра не использован — в PITFALLS §5 он не
перечислен как проверенный для v14; вместо него стандартное поведение форм (несколько чекбоксов
с одним `name` — массив). Если полный сброс зон понадобится, он делается прямым редактированием
предмета — с листа поле остаётся неизменным.

## 3. Прокрутка

`DebugActorSheet.position.height: 700`, `DebugItemSheet.position.height: 560` (окно по-прежнему
`resizable: true`); в `system/styles/only-war.css` — `.ow-debug-actor, .ow-debug-item { height:
100%; overflow-y: auto; }` (PITFALLS §5: содержимое окна ApplicationV2 само не прокручивается).

## 4. Данные нового оружия

`DebugActorSheet.#onNewWeapon` создаёт оружие с `system: { class: "melee", range: 0 }` —
корректный профиль ближнего оружия, `checkAttack` проходит (п. 6 прогона: прежнее «Новое
оружие» падало `RangeError: range — число > 0: 0`). Умолчания модели (`class: 'basic'`,
`range: 0`, C-055) не тронуты; дальнее оружие пользователь настраивает на листе предмета.

## 5. Ошибка данных не должна быть необработанной

`startAttackInner` (`attack-flow.mjs`): шаги 2–7 (виды `weaponView`/`sliceView`, `attackActions`,
диалог, `checkAttack`, бросок, `resolveAttack`, списание) обёрнуты в `try` с переменными,
объявленными до `try` (урок C-059); в `catch`:

- `RangeError` → `console.error("only-war | startAttack: ошибка данных:", error)` и
  `ui.notifications.error(game.i18n.localize("OW.Slice.dataError", { message: error.message }))`
  — новый ключ i18n `OW.Slice.dataError`: ru «Ошибка данных: {message}», en «Data error:
  {message}»; выход без последствий — до броска и списания обоймы не происходит (все
  валидационные источники срабатывают до `item.update`);
- иные исключения — переброшены (`throw error`) — как раньше (необработанные).

Тест (`slice-attacker`): `weaponView` бросает `RangeError` → ровно одно уведомление с текстом
ошибки, без `item.update` и сообщения; `TypeError` → `startAttack` отклоняется (прежнее
поведение), обойма не тронута.

## 6. Защита от повтора — статическая проверка линтером

`tools/lint-v14.mjs`:

- `CORE_HELPERS` — перечень ядра v14 из PITFALLS §5 (включая сравнения `eq`…`not` и встроенные
  `if/unless/each/with/lookup/log`);
- `systemHelpers(source)` — имена, зарегистрированные через `Handlebars.registerHelper("имя", …)`
  в `only-war.mjs` (`owChoices`, `owIsLimb`);
- `lintTemplate(text, allowed)` — по каждому выражению `{{…}}` шаблона: подвыражения `(name …)`
  и головной токен с аргументами должны быть в разрешённом наборе, иначе находка `{ line,
  helper }`. Пути контекста (`{{w.name}}`, `{{system.x}}` — точка или отсутствие аргументов),
  `{{@last}}`, `{{else}}`, закрывающие блоки и комментарии (`{{!-- --}}`) помощниками не
  считаются;
- CLI: для каждого `.hbs` из `system/templates/**` — проверка с набором «ядро + система»,
  ошибка с файлом и строкой; находит умеет валить общий exit-код вместе с проверками API.

Тесты (`tests/tools/lint-v14.test.mjs`): шаблон с `{{join a.locations ", "}}` → `["join"]`;
`{{selected (eq …)}}` → `["selected"]` (`eq` — в ядре); `{{checked (contains …)}}` →
`["contains"]`; `{{localize (concat …)}}` / `{{selectOptions …}}` / пути контекста / `{{@last}}`
/ `{{/each}}` — без ошибок; **все текущие шаблоны системы** проходят (после п. 1).

## 7. Тесты с настоящим Handlebars

`tests/foundry/slice-templates.test.mjs` переписан: регистрируются **только** помощники из
перечня PITFALLS §5 (`localize`, `checked`, `concat`, `not`, `eq`, `gt`, `selectOptions`) и
помощники системы (`owIsLimb`) — подставной `join` удалён (в `slice-defence.test.mjs` тоже).
`selectOptions` реализован по PITFALLS §5 (сравнение `String(value) === String(selected)`,
`localize` по флагу). Новое:

- лист предмета-**оружия**: контекст из настоящего `DebugItemSheet._prepareContext` (mock-цепочка
  `foundry.applications` с `_prepareContext` в базовых листах), рендер без исключений;
  `<option value="melee" selected>`, `<option value="10" selected>` (число `damage.s`
  сравнивается строкой — см. §2 допущение), `<option value="impact" selected>`; варианты —
  из реального `CONFIG.OW` (импортирован `module/config.mjs`);
- лист предмета-**брони**: `value="flak" selected`; зоны — `value="head" checked`,
  `value="body" checked`, правая рука не отмечена, подписи локализованы («Голова», «Правая рука»);
- лист **актёра с бронёй**: `locationsLine === "Голова, Торс"` (строка из `_prepareContext`,
  без `join`), GM-элементы на месте; в режиме `isGM: false` — «Перезарядить»/«Заклинило»
  скрыты, «Атаковать» доступна;
- прежние тесты F-11 (шаблон) и F-10 (replaced-кость) сохранены.

`slice-defence.test.mjs` — только удаление регистрации `join`.

## Проверка

`npm run -s check` — зелёный: eslint, `lint-v14: OK` (включая новую проверку шаблонов), тесты
**1258/1258**, `i18n: OK (260 ключей)` (ru/en совпадают: `dataError`), `rules:check OK`,
`tables: OK (31)`.

## Ожидание для ручной проверки (прогон 2)

- Лист предмета открывается: выбор класса/типа/кубатуры урона через `selectOptions`, отметка
  нескольких зон брони сохраняется массивом, снятие всех отметок не ломает документ;
- лист актёра прокручивается целиком (высота 700), окно изменяет размер;
- «Новое оружие» → «Атаковать» доходит до диалога и броска (профиль melee/range 0 валиден);
- при ошибке данных атака показывает «Ошибка данных: …» вместо падения в консоль.
