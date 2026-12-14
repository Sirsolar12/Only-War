# C-065: исправления по ревью Q-257 (Q257-1…Q257-4)

Карточка: `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (п. 3.1, п. 4); снимок = HEAD ветки аналитика на
момент взятия (`7456e06`). Источник: `rules-spec/digests/2026-12-11-slice-foundry-run1-fixes-78430f44.md`
(Q257-1…Q257-4 и «Ответ аналитика»). Q257-5 (workflow) исправлен аналитиком — `.github/` не
трогался. `npm run -s check` зелёный: lint-v14: OK, тесты **1263/1263** (было 1258), i18n
**262 ключа** (ключи прогонов 2–3), rules/tables OK.

## Q257-1 — граница перехвата `RangeError` (P1)

`system/module/automation/attack-flow.mjs`, `startAttackInner`: `try` с обработчиком «ошибка
данных» сужен до шагов **до записи** — виды (`weaponView`/`sliceView`), `attackActions`,
диалог, `checkAttack`, бросок, `resolveAttack`. `mode` вынесен в объявления до `try` (нужен
шагу 7). `item.update` шага 7 (обойма/осечка) — **вне** перехвата: исключение обновления
предмета после броска обрабатывается как раньше (не маскируется под `OW.Slice.dataError`,
`startAttack` отклоняется), боезапас и карточка не сообщаются как ошибка исходных данных;
блокировка `attacksInFlight` снимается внешним `finally` при любом исходе.

Тест (`tests/foundry/slice-attacker.test.mjs`, Q257-1): `item.update` бросает `RangeError("update
rejected")` после броска → `startAttack` отклоняется с `RangeError`, `ui.notifications.error`
**не** вызван (нет `dataError`), сообщение не создано, бросок уже был; следующая атака тем же
оружием проходит (lock снят) — одно сообщение, обойма −1.

**Мутация:** `item.update` шага 7 временно возвращён под `try` → тест **упал** (вместе с
четырьмя прежними тестами, рассчитанными на успешный update; в исходнике они проходят).
Восстановление — из сохранённой копии файла (не `git checkout`: первый прогон мутации
случайно стёр вместе с мутацией и саму правку — накладывалась повторно).

## Q257-2 — строковый контракт `selectOptions`

`system/module/applications/sheets/debug-item-sheet.mjs`: `damageSizeChoices` — `value`
строками (`"5"`, `"10"`); новое поле контекста `damageSizeSelected = String(sys.damage.s)`
(безопасно `sys.damage?.s` — у брони `damage` не задано). `system/templates/item/debug-sheet.hbs`:
`selected=damageSizeSelected` (не числовое `system.damage.s`). Сохранение не менялось —
`NumberField` модели приводит строку формы к числу.

Тестовый `selectOptions` в `tests/foundry/slice-templates.test.mjs` — по декларации v14
без неявного приведения: `selected === value` (строки слева и справа). Проверены **оба**
варианта: `damage.s: 10` → `<option value="10" selected>`, `damage.s: 5` →
`<option value="5" selected>` (и только один `selected` в селекте). Прогоны 2–3 пользователя
уже подтвердили сохранение выбора к5/к10 в настоящем v14 (D-145).

## Q257-3 — triple-stash и блок без аргументов

`tools/lint-v14.mjs`, `lintTemplate`:

- разбор тегов расширен до `{{{expr}}}` (regex `\{\{\{?\s*([^{}]+?)\s*\}\}\}?`) — raw-output
  вызывает тот же `Missing helper` в Handlebars, раньше линтер молчал. Тесты:
  `{{{unknown x}}}` → `["unknown"]`, `{{{join a ", "}}}` → `["join"]`;
- блок без аргументов `{{#name}}` — помощник, если имя не встроенная блочная форма ядра.
  **Стратегия:** встроенные блочные формы — `if` / `unless` / `each` / `with` (множество
  `CORE_BLOCKS`) — блок без аргументов не находка; любое иное однословное имя (не путь с точкой,
  не `this`, не `@…`) — находка, если не в разрешённом наборе. Путь-блок `{{#list}}` считается
  помощником: в шаблонах среза таких нет, детерминированно ловится `Missing helper`; путь-блок
  нужно писать как `{{#each list}}`. Тесты: `{{#unknown}}` → `["unknown"]`;
  `{{#if}}{{#each}}{{#unless}}{{#with}}` — без находок; `{{#list}}` → `["list"]`.

## Q257-4 — `{{else if …}}` и безопасные формы

- ветка `{{else if x}}` / `{{else unless x}}` / `{{else each item}}` — имя после `else`
  проверяется по перечню как обычный вызов (`if`/`unless`/`each` в ядре — без находок;
  `{{else unknown x}}` → `["unknown"]`); `{{else}}` без ветки — не помощник (раньше
  валидный `{{else if b}}` давал ложное срабатывание `else`);
- явные безопасные формы одним тестом: `{{this}}`, `{{else}}`, `{{@index}}`, `{{@last}}`,
  `{{@root.x}}`, `{{../x}}` — без находок (`@`-пути и `../` не матчатся головным токеном,
  `this` — контекст).

## Текущие шаблоны

После изменений — без находок линтера (`lint-v14: OK`, включая новую проверку шаблонов;
прогон в общем `check`).

## Файлы

- `system/module/automation/attack-flow.mjs` — граница перехвата (Q257-1);
- `system/module/applications/sheets/debug-item-sheet.mjs`, `system/templates/item/debug-sheet.hbs`
  — строковый контракт (Q257-2);
- `tools/lint-v14.mjs` — triple-stash, no-arg-блоки, else-ветки (Q257-3/Q257-4);
- `tests/tools/lint-v14.test.mjs` (+2 теста), `tests/foundry/slice-templates.test.mjs`
  (строгий helper, 5/10), `tests/foundry/slice-attacker.test.mjs` (+1 тест Q257-1).

## Проверка

`npm run -s check` — зелёный: eslint, `lint-v14: OK`, тесты **1263/1263**, `i18n: OK (262
ключа)`, `rules:check OK`, `tables: OK (31)`. Мутация Q257-1 выполнена по одной с восстановлением
из копии; итоговое дерево содержит только изменения задания и журнала карточки.

## Ответ аналитика

Код принят в ветку аналитика коммитом `47e8b67e` (из `arena/b2e1a170-only-war@6416b51`). Проверено: `npm run -s check` зелёный (1263/1263); дифф ограничен файлами задачи и журналом карточки, `package.json` не тронут. Аналитик лично прочитал:
- `attack-dialog`/`attack-flow`: `item.update` вынесен из `try`, `mode` поднят выше — ошибка обновления предмета больше не маскируется под отмену;
- `damageSizeChoices` — строковые значения `"5"`/`"10"` и `damageSizeSelected` для `selectOptions` v14;
- `tests/tools/lint-v14`: разбор `{{{…}}}`, `{{else if}}`, `CORE_BLOCKS`, `@`/`this`.

Независимое ревью кода — Q-260. C-065 закрыта.
