# Q-259 — ревью исправлений Foundry-прогонов 2 и 3

**Проверяемый снимок:** `6676de34a12f7c688863391dda7526b1a322c10f` (`6676de34`).
**Точные коммиты:** Run 2 — `ccc572f4c03f4c6c28d201a32a8da2042f4ddb90`; Run 3 — `95a977520957a8f2e258b3fcffc2eabbcbde79f6`.
**Итоговый вердикт:** **замечания** — эффективный write-токен всё ещё доступен шагам до публикации; дополнительно выявлены пробелы регрессионного покрытия для многокостного `d10` и частичных данных прототипа.

## Вердикт по карточке

| Карточка | Вердикт | Основание |
|---|---|---|
| `OW-UI-ATTACK-SLICE` | **замечания** | Код исправлений Run 2/3 проходит проверенные сценарии. Блокирует остаточная утечка write-токена в workflow; перечислены также тестовые пробелы, хотя текущие реализации соответствуют API и прямым пробам. |

## Объём и общие проверки

Сверены полные диффы обоих указанных коммитов (включая `system`, `tests`, шаблоны, изменения карточки, записи прогонов и очередь), соответствующие участки карточки `rules-spec/ui/OW-UI-ATTACK-SLICE.md`, пункты `.agents/REVIEW_QUEUE.md` §§8–9 и `.github/workflows/dev-build.yml` после Q257-5.

В снимке выполнены `npm ci`, `npm run -s check` и `npm test`: все завершились успешно, **1263/1263** теста. `check` оставил предупреждения `keywords` для `rules-spec/foundry/OW-DATA-ACTOR.md`, `rules-spec/foundry/OW-DATA-ITEM.md` и `rules-spec/ui/OW-UI-ATTACK-SLICE.md`; они не относятся к проверяемым правкам.

Для API использованы декларации `@league-of-foundry-developers/foundry-vtt-types` **14.371.0**, commit `1f0328713d837ec5ed0bd0e5755fdd94831aa191`. Foundry runtime в этой проверке не запускался; где уместно, отдельно указаны записанные пользователем результаты настоящего v14-прогона.

## Разбор правок

### Run 2 — `DialogV2.wait`

Декларация v14 задаёт `DialogV2.wait` как `Promise<WaitReturn<Config>>`; `OneButtonReturnType` вычисляется как `NullishCoalesce<Awaited<Return>, Action>`, а dismiss без `rejectClose: true` даёт `null` (`src/foundry/client/applications/api/dialog.d.mts:285, 576–597` в указанном commit деклараций; [источник](https://github.com/League-of-Foundry-Developers/foundry-vtt-types/blob/1f0328713d837ec5ed0bd0e5755fdd94831aa191/src/foundry/client/applications/api/dialog.d.mts#L285-L297)). Здесь callback кнопки `cancel` возвращает `null`, значит `wait` возвращает строку `"cancel"`; закрытие окна возвращает `null`. Callback `attack` возвращает объект `AttackInput` из `parseAttackForm` (`system/module/applications/dialogs/attack-dialog.mjs:74–97`). Проверка `result && typeof result === "object"` переводит строку/`null` в отмену и оставляет объект ввода без потери (`system/module/applications/dialogs/attack-dialog.mjs:94–97`); `startAttack` выходит до броска, списания обоймы и создания сообщения (`system/module/automation/attack-flow.mjs:70–95`). Настоящий объект `AttackInput` не отбрасывается.

Мок нового теста имитирует именно `await callback(...) ?? button.action` (`tests/foundry/slice-attacker.test.mjs:435–451`), что совпадает с декларацией. Прямая проба с таким мокированием дала: `cancel → null`, закрытие → `null`, валидный callback → объект `{ action: "standardAttack", aim: 10, distance: 12, ... }`. Тест также проверяет отсутствие уведомлений, сообщений и обновлений обоймы, затем успешный следующий вызов — блокировка снята. Мутация с возвратом сырого результата `wait` **поймана**: тест отмены упал (14 pass / 1 fail).

### Run 2 — `_preCreate`, прототип токена и декларации v14

В `foundry-vtt-types` метод `ClientDocument._preCreate` оставлен закомментированным из-за цикличности типов (`src/foundry/client/documents/abstract/client-document.d.mts:216–224`); базовая декларация `Document._preCreate` документирует три аргумента, `Promise<boolean | void>`, использование `updateSource` для изменения ещё не сохранённого документа и `false` как отказ создания (`src/foundry/common/abstract/document.d.mts:812–820`). Специализированная декларация hook имеет те же `data, options, user` и результат (`src/foundry/common/abstract/type-data.d.mts:426–430`). Реализация `async _preCreate(data, options, user)` вызывает и ожидает `super`, сохраняет `false`-veto и возвращает прежний `true`/`undefined` (`system/module/documents/actor.mjs:12–22`).

Для `character` дефолты задаются только там, где соответствующее вложенное поле отсутствует: `foundry.utils.getProperty(data, ...) !== undefined` — отдельно для `sight.enabled`, `actorLink` и `disposition` (`system/module/documents/actor.mjs:16–21`). Поэтому заданные `false`, `0` или `-1` не затираются. `CONST.TOKEN_DISPOSITIONS.FRIENDLY` существует в v14 и равен `1` (`src/foundry/common/constants.d.mts:1178–1199` в commit деклараций). Обновление выполняется через `this.updateSource`, как требует контракт `_preCreate`; декларация `DataModel.updateSource` говорит, что изменения раскрываются/валидируются, но отдельно оставляет TODO о типизации dot-keys (`src/foundry/common/abstract/data.d.mts:348–365` в commit деклараций). То есть типы не доказывают поддержку плоских путей; записанный настоящий прогон 2 сообщает, что новый персонаж получил включённое зрение, связь с актёром и дружественную disposition (`.agents/SLICE_FOUNDRY_CHECK.md:109–126`).

Прямые локальные пробы текущего метода: новый персонаж получил три dot-path изменения; частичный набор `{ prototypeToken: { sight: { enabled: false } } }` сохранил `false` и добавил только `actorLink: true` и `disposition: 1`; данные с явно заданными всеми тремя значениями не создали patch; `npc` не получил patch; родительский `_preCreate`, вернувший `false`, остановил создание. Это также не перезаписывает существующие значения при дублировании/импорте, если они переданы в данных создания. Сам сценарий компендия/дублирования в настоящем Foundry отдельно не запускался.

Тест `tests/foundry/slice-models.test.mjs:159–169` покрывает значения по умолчанию, полный набор явных значений и `npc`; удаление `updateSource` **поймано** (8 pass / 1 fail). Но он не проверяет частичную запись прототипа или возврат `false` из родителя: мутант, проверяющий только наличие корневого `prototypeToken` вместо каждого листового поля, прошёл 9/9 тестов; удаление ветки `allowed === false` тоже прошло 9/9. Текущий код эти пробы проходит, однако требуемая защита путей импорта/дублирования тестами неполна.

### Run 2 — имена листов

Контекст актёра передаёт `docName: this.actor.name` (`system/module/applications/sheets/debug-actor-sheet.mjs:42–50`), контекст предмета — `docName: this.item.name` (`system/module/applications/sheets/debug-item-sheet.mjs:29–41`). Оба шаблона содержат `<input type="text" name="name" value="{{docName}}" required>` (`system/templates/actor/debug-sheet.hbs:3`, `system/templates/item/debug-sheet.hbs:3`). В декларациях v14 имя и `Actor`, и `Item` — `StringField<{ required: true; blank: false; ... }>` (`src/foundry/client/documents/actor.d.mts:378–379`, `src/foundry/client/documents/item.d.mts:360–361` в commit деклараций): пустое значение не является допустимым именем документа, а HTML `required` не даёт отправить обычную пустую форму.

Тест предмета проверяет точное значение `docName` и `required`; удаление `required` поймано (5 pass / 1 fail). Проверка актёра в `tests/foundry/slice-templates.test.mjs:176` утверждает лишь наличие `name="name" value="`, не конкретное значение и не `required`: мутации, удалившие `required` у актёра или передавшие пустой `docName`, прошли 6/6. Кроме того, тесты не выполняют реальную пустую отправку ApplicationV2-формы. Код контекста/шаблона корректен, но регрессионная гарантия для поля имени актёра слабая; фактический пустой submit в этой проверке не заявляю.

### Run 3 — исходный `d10`, рендер и старые карточки

`resolveDamage` кладёт копию `rolls[hitId].dice` в `d10` только при `weapon.damage.s === 5`, иначе `null` (`system/module/automation/attack-slice.mjs:434`). Карточка при создании сохраняет `d.hits` в `flags["only-war"]` (`system/module/automation/socket.mjs:175–193`). Рендер сопоставляет `h.d10?.[idx]` тому же индексу `h.dice[idx]`, отсутствующее значение превращает в `null`, а шаблон показывает подпись только при наличии `d.d10` (`system/module/automation/socket.mjs:84–100`, `system/templates/chat/damage.hbs:11–13`). Историческая карточка без поля `d10` поэтому продолжает отображать обычные кости; `undoDamage` может безопасно перерисовать её (`system/module/automation/socket.mjs:253–270`). Тест старой формы и нового к5 отображения находится в `tests/foundry/slice-defence.test.mjs:628–644`.

Проба с двумя костями `[4, 10]` дала для к5: отображаемые d5 `[2, 5]`, `d10: [4, 10]`, `fury: true`; для к10 с теми же источниками — `d10: null`. Следовательно, текущая индексация верна. Отсутствие `d10` в записи поймано мутацией (41 pass / 1 fail), а рендер к5 с исходной гранью `9` проверяет новый текст. Однако все новые assertions на источники используют одну кость (`tests/automation/attack-slice.test.mjs:443–460`; `slice-defence.test.mjs:640–644`). Мутация, разворачивающая массив `d10`, прошла весь `attack-slice.test.mjs` (42/42): тестовой защиты от перестановки source-faces у многокостного к5 нет. Это пробел покрытия именно в запрошенной проверке соответствия индексов; текущая реализация прямую многокостную пробу проходит.

### Run 3 — отключённые поля предмета

`DebugItemSheet._prepareContext` передаёт `isGM: game.user.isGM === true` (`system/module/applications/sheets/debug-item-sheet.mjs:29–41`). Только `system.clip.value` и `system.jammed` получают `disabled (not isGM)`; `system.clip.max` остаётся включённым (`system/templates/item/debug-sheet.hbs:26–29`). Тесты проверяют GM-рендер, отключённые поля Игрока и доступность `clip.max` (`tests/foundry/slice-templates.test.mjs:124–135`); мутация, оставляющая `clip.value` включённым не-Мастеру, поймана (5 pass / 1 fail). Записанный пользователем просмотр 0.1.3 также сообщает, что эти поля отключены у Игрока и доступны Мастеру (`.agents/SLICE_FOUNDRY_CHECK.md:136,142`).

Декларация v14 указывает, что `FormDataExtended` расширяет `FormData` и что опция включения disabled-полей по умолчанию `false` (`src/foundry/client/applications/ux/form-data-extended.d.mts:14–19, 64–82` в commit деклараций). Следовательно, при обычной отправке disabled `clip.value`/`jammed` не попадают в объект формы; они не должны сбрасываться вместе с прочими редактируемыми полями, а без disabled-атрибута Мастер может менять их. Это UI-ограничение, не серверная проверка прав. Тесты проверяют HTML-атрибуты, но не сериализацию `FormDataExtended` и не итоговый `item.update` после изменения другого поля; прямой тест отправки/отсутствия сброса был бы надёжнее.

## Блокирующее замечание

### Q259-1 — P1: `actions/checkout@v4` сохраняет write-токен для `npm ci` и тестов

**Локус:** `.github/workflows/dev-build.yml:15–16, 31, 36–38, 49–57`.

Q257-5 действительно исправил область `GH_TOKEN`: переменная задана только в шаге публикации (`:49–52`). Условие job также ограничивает ручные и push-запуски доверенными refs — только `main` и `arena/921d72fd-only-war` (`:10–13, 22–27`). Но job выдаёт `contents: write` (`:15–16`), а `actions/checkout@v4` оставлен без `persist-credentials: false` (`:31`). У checkout v4 default token — `${{ github.token }}` и `persist-credentials` по умолчанию `true`; README прямо указывает, что auth сохраняется в локальном git config для скриптов и удаляется только post-job ([`action.yml`](https://github.com/actions/checkout/blob/11d5960a326750d5838078e36cf38b85af677262/action.yml#L12-L16), [README](https://github.com/actions/checkout/blob/11d5960a326750d5838078e36cf38b85af677262/README.md#L9), [`persist-credentials`](https://github.com/actions/checkout/blob/11d5960a326750d5838078e36cf38b85af677262/action.yml#L52-L54)). Поэтому lifecycle script из `npm ci` или код `npm run -s check` до шага публикации может прочитать локальный extraheader из `.git/config` и использовать write-доступ через git. Перенос `GH_TOKEN` не устранил исходный риск для write credential.

**Исправление:** задать `with: persist-credentials: false` у checkout, сохранив отдельный `GH_TOKEN` только на publish step. Токен всё ещё используется самим checkout для fetch, но не остаётся доступным npm/test-процессам через локальный git config.

**Публикация проверена:** последний `gh run list --workflow dev-build.yml` — run `48791506734`, ref `arena/921d72fd-only-war`, SHA `47e8b67ef250500262d2889a31b77df44a8ea5f6`, conclusion `success`. `gh run view` показывает успешные `npm ci`, проверки, сборку и публикацию; release `dev` обновлён до `0.1.5` с `only-war.zip` и `system.json`. Таким образом, branch guard и рабочая публикация подтверждены; блокирует именно неустранённое сохранение токена до конца job.

## Мутации и применимость `.agents/REVIEW_QUEUE.md` §§8–9

Локальные мутанты запускались по одному в `/tmp/ow-snap-q259`, после каждого файл восстанавливался; снимок остался чистым. **Пойманы:** отмена, если вернуть сырой результат `DialogV2.wait`; удаление `_preCreate`-patch; удаление `required` у имени предмета; потеря `d10`; разрешение `clip.value` не-Мастеру. **Выжили:** перестановка многокостного `d10`; проверка лишь корневого `prototypeToken` вместо каждого поля; удаление обработки `super._preCreate === false`; удаление `required`/`docName` у поля имени актёра. Это и есть перечисленные выше пробелы, не дефекты текущих ветвей кода.

П. 8 проверен в объёме диффа: новых `addEventListener` и новых асинхронных обработчиков пользовательских действий, меняющих документы, в Run 2/3 нет; `resolveDamage` и рендер — вычисления без записи. Отмена атаки выходит до обновления предмета и создания сообщения, а `startAttack` снимает in-flight lock через `finally` (`system/module/automation/attack-flow.mjs:37–48, 70–95`). `_preCreate` меняет только pending source через `updateSource` и сохраняет родительский veto (`system/module/documents/actor.mjs:12–22`). Не-Мастер видит disabled controls, но это UI, не самостоятельная граница прав; GM-контекст и возможность редактирования сверены выше.

П. 9 соблюдён: выводы привязаны к `файл:строка`, API сверены с версией деклараций, результаты мутаций и проб приведены явно. Код, карточки, статусы и очередь в отчёте не изменялись.

## Ответ аналитика

- **Q259-1 (P1)** — исправлено аналитиком в `.github/workflows/dev-build.yml`: `actions/checkout@v4` с `persist-credentials: false`; `GH_TOKEN` по-прежнему только на шаге публикации. Проверка — следующий запуск dev-сборки.
- **Пробелы тестов** (многокостный к5 и порядок `d10`; частичный `prototypeToken` и `false` от родительского `_preCreate`; значение `docName` и `required` у имени актёра) — в задачу C-070, код не меняется.
- Q-259 закрыта.
