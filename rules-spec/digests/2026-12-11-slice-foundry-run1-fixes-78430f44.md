# Q-257 — Повторное ревью C-063/C-064 и правок Foundry-run 1

**Снимок:** `78430f4459a3dc0d30ea86daf3a8efef3fb2a1bc`

**Вердикт: замечания.** C-063 закрывает четыре заявленных пробела тестами, и все четыре новые проверки поймали повторённые мутации. Профиль нового оружия и форма зон брони согласуются с моделью и декларациями v14; локальная сборка workflow кладёт `system.json` в корень архива и выставляет dev-ссылки. Но `startAttack` превращает `RangeError` из `item.update` после броска в «ошибку данных», а тест не проверяет эту границу. Значение `damage.s` передаётся в `selectOptions` как число вопреки строковым типам API; тест скрывает это собственной реализацией помощника. Новый линтер шаблонов пропускает helper в triple-stash и неверно отмечает допустимый `else if`. В dev workflow токен записи задан на весь job, включая `npm ci` и тесты, а ручной запуск не ограничен ref.

## Объём и проверки

Изучены история C-063/C-064 в `.agents/CODE_QUEUE.md`, оба отчёта исполнителя, прогон 1 в `.agents/SLICE_FOUNDRY_CHECK.md`, `.agents/FOUNDRY_V14_PITFALLS.md` §5, п. 3.1/4 и A14 карточки `OW-UI-ATTACK-SLICE.md`. Проверен указанный diff `9222c56c..78430f44` по `system/`, `tests/`, `tools/`, `.github/`; старые изменения C-060/C-062 в чистых модулях правил здесь не ревьюировал — для них в очереди отдельная Q-258. В целевом диапазоне C-063/C-064 и правок аналитика — 14 файлов, 563 добавления и 88 удалений.

В worktree `78430f44`: `npm ci` установил 156 пакетов, audit — 0 уязвимостей; `npm run -s check` прошёл (lint-v14, 1258/1258 тестов, i18n 260 ключей, карточки 54/54, таблицы 31), затем отдельно `npm test` — 1258/1258. Есть прежнее предупреждение карточки без `keywords`, полнота поиска по хранилищам не проверяется. `git diff --check` чистый. Foundry v14 run 2 не приложен и не запускался; поведение формы/скролла в настоящем окне по этому ревью не подтверждено.

Для сверки API использованы декларации `@league-of-foundry-developers/foundry-vtt-types@14.369.0-beta.20261027165341` (пакет проекта не устанавливает). Они объявляют `selectOptions` в `src/foundry/client/applications/handlebars.d.mts:272`, `selected` только как string / набор строк (`:472–491`), `FormSelectOption.value` как string (`src/foundry/client/applications/forms/fields.d.mts:316–324`); `HTMLMultiCheckboxElement.value` — `string[]` (`src/foundry/client/applications/elements/multi-select.d.mts:8–43`). `ArrayField` по умолчанию имеет `min: 0` (`src/foundry/common/data/fields.d.mts:3044–3055`), а у `system.locations` в модели нет ограничения `min` (`system/module/data/item/armour.mjs:25`). Поэтому пустой массив `[]` совместим с объявленной схемой. Сам submit в Foundry всё же требует ручной проверки.

## Сверка заданий

| Пункт | Результат |
|---|---|
| 1. Helpers / линтер | **Частично.** Текущие шаблоны проходят, обычный helper с hash-аргументами и subexpression ловится. Есть пропуск triple-stash и ложное срабатывание на `else if`; детали ниже. |
| 2. `selectOptions` | Строковые словари и `localize=true` для ключей локализации подготовлены верно. Числовой `damage.s` не соответствует объявленному строковому формату; тест проверяет самодельный helper, не v14. |
| 3. Зоны брони | **По декларациям согласовано:** `<multi-checkbox>` принимает `<option selected>` и возвращает массив строк; `[]` допустим по `ArrayField min: 0`. Реальный FormDataExtended/submit не запускался. |
| 4. `RangeError` | **Не исправлено полностью, блокирует:** catch охватывает шаг 7 `item.update` после `Roll.evaluate`; fault injection показывает неверную классификацию. `finally` при этом снимает `attacksInFlight`. |
| 5. Новое оружие | **Согласовано.** `class: 'melee'` присутствует в `CONFIG.OW.weaponClasses`/схеме; `attackActions` выдаёт `standardAttack` для melee, а `checkAttack` не проверяет ranged-дистанцию для melee. `range: 0` разрешён моделью (`WeaponData`, `range: intField(0, { min: 0 })`). |
| 6. Мутации C-063 | **Подтверждено.** F-11, F-05, F-09 и F-03 каждый раз упали на соответствующей временной мутации. F-05 mock действительно применяет запись только после `await setImmediate`. |
| 7. `dev-build.yml` | **Сборка/публикация согласованы, защита токена — замечание.** Проверки стоят до build/release; версии из `GITHUB_RUN_NUMBER`, манифест и download ведут на `dev`. Локальная упаковка дала `0.1.777`, `system.json` в корне ZIP. `GH_TOKEN` открыт всему job, включая npm lifecycle/test steps; `workflow_dispatch` не ограничен разрешёнными refs. |
| 8. A14 | Межклиентские гонки и неоднозначная запись F-03/F-05/F-09 остаются принятыми ограничениями A14; это не повторно открытые замечания Q-256. |

## Замечания

### Q257-1 — P1: `RangeError` из `item.update` после броска скрывается как ошибка данных

**Файл:** `system/module/automation/attack-flow.mjs:55–93`, особенно `76–92`. Требование: `.agents/CODE_QUEUE.md` (история C-064, п. 5) — показать ошибку данных для `RangeError` из видов/проверки, но не ловить `RangeError` от списания после броска.

Один `try` оборачивает вычисления, `await new Roll(...).evaluate()`, `resolveAttack` и `await item.update(...)`. Catch проверяет только `error instanceof RangeError`, поэтому не различает ошибку чистых данных и отказ обновления предмета.

**Воспроизведение на snapshot:** с валидными целями/диалогом временно заменил `item.update` на `async () => { throw new RangeError("update rejected"); }`, посчитал вызовы `Roll.evaluate`, затем вызвал `startAttack(actor, item)`. Фактически: `Roll.evaluate` вызван 1 раз; `startAttack` вернул `null`; атакующий получил `OW.Slice.dataError` с `update rejected`; update боезапаса и карточки атаки нет. Ожидаемо: ошибка шага 7 не должна сообщаться как ошибка исходных данных (и её нельзя проглатывать под этим catch). Временная повторная попытка после восстановления `item.update` успешно создала одну карточку и одно обновление — `attacksInFlight` очищается внешним `finally` (`attack-flow.mjs:44–48`). Тест C-064 `slice-attacker.test.mjs` проверяет `RangeError` из `weaponView`, но не ошибку из `item.update` после броска.

Нужно отделить catch ошибок данных от записи в документ либо явно пропускать ошибку шага 7; добавить тест, который подтверждает: бросок уже был, ошибка не отображается как `dataError`, lock снят, боезапас/сообщение не маскируются под успешную валидацию.

### Q257-2 — P2: числовой `damage.s` передан в строковый контракт `selectOptions`

**Файлы:** `system/module/applications/sheets/debug-item-sheet.mjs:40`, `system/templates/item/debug-sheet.hbs:18`, `tests/foundry/slice-templates.test.mjs:41–49,97–112`.

`damageSizeChoices` содержит `{ value: 5|10 }`, а шаблон передаёт `selected=system.damage.s`, где модель `NumberField` возвращает число. Декларация v14 описывает choices как `FormSelectOption` со строковым `value`, а `selected` — строку/набор строк. Тест не использует реализацию Foundry: его самодельный `selectOptions` явно выполняет `String(value) === String(selected)` и поэтому гарантирует тестовый результат за пределами проверенного контракта. Он проверяет только выбранное значение `10`, не `5`.

Это не доказывает, что именно установленный runtime обязательно теряет выбор; однако код не соответствует объявленному интерфейсу, а выбранность числового значения не подтверждена v14-тестом. Привести option values и selected к строкам на границе helper и проверить оба варианта; подтверждение реальным Foundry run 2 также закроет runtime-неопределённость. Для остальных селектов `value` — строковый ID, labels — ключи локализации и `localize=true`; для `к5`/`к10` подписи текстовые, флаг локализации правильно не передан.

### Q257-3 — P2: линтер пропускает helper в triple-stash и неровно обрабатывает блоки

**Файл:** `tools/lint-v14.mjs:83–95`; тесты `tests/tools/lint-v14.test.mjs:43–54`.

Регулярное выражение ищет только `{{...}}`, поэтому не анализирует raw-output форму `{{{...}}}`. В отдельном Node-вызове `lintTemplate("{{{unknown x}}}")` вернул `[]`, тогда как реальный Handlebars (`handlebars@4.7.10`) при рендере той же разметки выбрасывает `Missing helper: "unknown"`. Это оставляет способ вернуть в шаблон тот же runtime-сбой, от которого должен защищать новый lint.

С аргументом `{{#unknown x}}…{{/unknown}}` helper отмечается; точный no-arg блок `{{#unknown}}…{{/unknown}}` пропускается из-за `if (!expr.slice(...).trim()) continue` на строке 94. Поскольку Handlebars может трактовать такой блок и как путь контекста, правило требует явной стратегии/теста, но заявленная форма блока сейчас не проверена. Текущие шаблоны не содержат triple-stash и проходят lint.

### Q257-4 — P2: допустимый `{{else if ...}}` даёт ложное нарушение

**Файл:** `tools/lint-v14.mjs:90–95`; тесты `tests/tools/lint-v14.test.mjs:51–53`.

Синтаксис `{{else if b}}` — валидная ветка Handlebars. Вызов `lintTemplate("{{#if a}}A{{else if b}}B{{/if}}")` возвращает helper `else`; `Handlebars.compile` той же строки с `{ a: false, b: true }` штатно рендерит `B`. Причина — общий разбор заголовка как helper с аргументами; особая форма `else if` не распознана. Это не ломает текущие шаблоны, но ложно блокирует допустимый шаблон. Добавить поддержку/тест для `else if`, а также явные benign cases для `this`, `else`, `@index` и `@last`: текущий тест покрывает `@last` и пути, но не остальные перечисленные формы.

### Q257-5 — P1: dev workflow отдаёт write-токен всем шагам и не ограничивает ручной ref

**Файл:** `.github/workflows/dev-build.yml:13–16,22–37,48–55`.

`GH_TOKEN: ${{ github.token }}` задан в `jobs.build.env` (стр. 26–28), поэтому тот же токен с `permissions: contents: write` доступен не только `gh release`, но и `npm ci`/`npm run -s check` (стр. 35–37), включая lifecycle scripts и произвольный код тестов. В файле токен не печатается и буквального секрета нет; замечание — избыточное раскрытие credential процессам, которым он не нужен. Дополнительно `workflow_dispatch` объявлен без ref guard (стр. 13), несмотря на allowlist только для push (`main`, `arena/921d72fd-only-war`, стр. 10–12): ручной запуск с другим выбранным ref также попадает в job с write-token.

Оставить `GH_TOKEN` только на шаге публикации и ограничить ручной запуск доверенными refs (либо добавить условие на build/publish job). Остальная последовательность корректна: `npm ci` → зелёный `npm run -s check` → ZIP; только `contents: write`; архив собран из содержимого `system/` с `system.json` в корне; ссылки указывают на pre-release `dev`; `GITHUB_RUN_NUMBER` повышает версию.

## Проверки C-063 на мутациях

Повторил локально по одной, каждое изменение восстановлено и worktree снимка остался чистым:

- `system/module/applications/sheets/debug-actor-sheet.mjs:78,85`: оба GM-guard заменены на `if (false) return` → целевой тест `tests/foundry/slice-attacker.test.mjs:370–405` завершился 1/1 fail.
- `system/module/automation/socket.mjs:255`: проверка `undoInFlight.has` заменена на `if (false)` → F-05 `tests/foundry/slice-defence.test.mjs:642–671` завершился 1/1 fail. Mock действительно ждёт `setImmediate` до применения ран (`:653–657`).
- `system/module/applications/chat/attack-cards.mjs:113`: state/in-flight guard в `onSideButton` отключён → F-09 `tests/foundry/slice-defence.test.mjs:673–712` завершился 1/1 fail после ожидания защиты и отложенных update.
- `system/module/applications/chat/attack-cards.mjs:43–46`: удаление `[data-side]` при `state !== 'awaitingDefence'` отключено → F-03 `tests/foundry/slice-defence.test.mjs:714–746` завершился 1/1 fail.

Дополнительные граничные вызовы Node:

- неизвестный обычный helper `{{unknown a=b}}` → находка `unknown`; неизвестный subexpression `{{checked (unknown x)}}` → находка `unknown`; неизвестный block helper с аргументом `{{#unknown x}}` → находка `unknown`.
- допустимые `{{person.name}} {{@index}} {{@last}} {{this}} {{else}} {{/each}}` и Handlebars-комментарий с `unknown` → находок нет.
- `{{{unknown x}}}` → линтер молчит, но Handlebars бросает `Missing helper`; валидный `{{else if b}}` → линтер сообщает `else`, Handlebars рендерит ветку `B`.
- Fault injection `item.update` с `RangeError` после `Roll.evaluate` → `dataError`, ноль обновлений боезапаса и карточек; последующая попытка успешно проходит, подтверждая освобождение lock.

## Итог

Исправления Foundry-run 1 в шаблонах, `multi-checkbox`, профиле melee и структуре dev ZIP выглядят согласованными по проверенному объёму; C-063 тесты действительно ловят заявленные регрессии. До приёмки нужны исправление/тест границы `item.update`, соответствие `selectOptions` строковой декларации, завершение покрытия линтера по формам тегов и сужение области write-токена workflow. Скролл, submit нескольких/нулевых зон и числовой select всё ещё следует подтвердить следующим настоящим Foundry v14 run 2.

## Ответ аналитика

- **Q257-1 (P1)** — принято. Сужение `try` до шагов 2–6 (виды, `checkAttack`, бросок, `resolveAttack`); `item.update` шага 7 — вне перехвата ошибок данных. → C-065 п. 1.
- **Q257-2 (P2)** — принято. Прогоны 2–3 пользователя в настоящем v14 подтвердили, что выбор к5/к10 сохраняется и отображается (нож 1к5 бил костью к5), но контракт `selectOptions` — строки: привести `value` и `selected` к строкам, тест-помощник — по декларации, проверить оба значения. → C-065 п. 2.
- **Q257-3, Q257-4 (P2)** — принято: triple-stash, блок без аргументов, `{{else if …}}`, явные безопасные формы. → C-065 пп. 3–4.
- **Q257-5 (P1)** — исправлено аналитиком (workflow — его файл): `GH_TOKEN` только на шаге публикации; job выполняется только для `main` и ветки разработки (в т. ч. при ручном запуске). Проверка — в Q-259.
- Прокрутка, зоны брони (`<multi-checkbox>`, несколько и ноль зон) и числовой выбор — подтверждены пользователем в прогонах 2–3 (`.agents/SLICE_FOUNDRY_CHECK.md`); срез принят (D-145).
