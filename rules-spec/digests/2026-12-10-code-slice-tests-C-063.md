# C-063: тестовые пробелы Q-256 (только тесты)

Карточка: `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (пп. 3.2–3.3, 4); снимок = HEAD ветки аналитика
на момент взятия (`2e57790`). Источник: `rules-spec/digests/2026-12-10-slice-foundry-recheck2-e396ec86.md`
(«Ответ аналитика», тестовые пробелы F-11/F-05/F-09/F-03). Код системы (`system/**`) не менялся.
`npm run -s check` зелёный: lint-v14, тесты **1251/1251** (было 1247), i18n 259 ключей,
rules/tables OK.

Каждый новый тест проверен мутацией по требованию задания: проверяемая строка временно
убиралась/заменялась, тест падал, исходник восстанавливался.

## F-11 — обработчики листа, поведение а не только шаблон

`tests/foundry/slice-attacker.test.mjs`: лист берётся из регистрации `init`
(`registeredSheets[...].sheetClass` = `DebugActorSheet`); обработчики вызываются через
`DebugActorSheet.DEFAULT_OPTIONS.actions.reload/toggleJammed.call(fakeThis, {}, button)` с
подставным `this = { actor: { items: { get } } }` и предметом с записывающим `update`:

- `game.user.isGM = false` → `item.update` **не** вызван ни для «Перезарядить», ни для
  «Заклинило»;
- `game.user.isGM = true` → `reload` даёт `{ "system.clip.value": 60 }` (полная обойма),
  `toggleJammed` читает `button.checked` (чекбокс, не состояние предмета):
  `{ checked: true }` → `{ "system.jammed": true }`, `{ checked: false }` → `{ "system.jammed": false }`;
  ровно три `update` от Мастера.

После теста `game.user.isGM` удаляется из mock (фикстура других тестов не зависит).

**Мутация:** оба guard-а `if (game.user.isGM !== true) return;` в `debug-actor-sheet.mjs`
заменены на `if (false) return;` → тест **упал** (не-Мастер получил 3 update). Восстановлено.

## F-05 — две отмены с отложенным применением ран

`tests/foundry/slice-defence.test.mjs`: после обычной защиты создаётся сообщение урона;
`defender.update` заменён mock-ом, который **откладывает** применение ран на следующий тик
(`await setImmediate` до записи в `defender.updates` и `system.wounds`). Две `undoDamage`
подряд без `await`:

- с блокировкой: вторая отмена — `null` по `undoInFlight`, `defender.update` ровно один раз,
  откат на `woundsBefore`;
- **мутация** `if (undoInFlight.has(message.id)) return null;` → `if (false) return null;` →
  тест **упал**: обе отмены прошли `canUndo` до применения ран (раны ещё старые), две записи.
  Воспроизводит пробу Q-256: прежний тест с синхронным mock-`update` мутанта не ловил
  (первый update успевал примениться до продолжения второго вызова). Восстановлено.

Это же закрывает тестовый пробел, не саму межоперационную гонку F-05 (принята как ⚙️ A14 —
надёжная запись в фазе 6).

## F-09 — «⇄» в окне обработки: дожидаемся всех обещаний

`tests/foundry/slice-defence.test.mjs`: `message.update` — mock с задержкой (тиком); защита
стартует, в окне (state в флагах ещё `awaitingDefence`) делается клик «⇄» по h3 (рука, n=3),
затем тест дожидается `handleDefence` **и** применяет все отложенные обновления (4 тика), и
только тогда проверяет:

- `flags.only-war.state === 'resolved'` (защита завершилась штатно);
- `flags.only-war.result.hitList[2].zone === 'leftArm'` и `hitId === 'h3'` — **result не
  изменился**.

**Мутация:** удаление проверки `state`/`isDefenceInFlight` из `onSideButton`
(`attack-cards.mjs`) → тест **упал** (клик применил `switchSide` после завершения защиты —
зона стала `rightArm`). Прежний тест F-09 проверял зону после одного тика, до завершения
`message.update`, — мутант его не ловил (замечание Q-256). Восстановлено. Саму гонку
второго GM-клиента (отдельный runtime, `inFlight` не общий) принята как ⚙️ A14.

## F-03 — failed после хука: нет `[data-defence]` и нет `[data-side]`

`tests/foundry/slice-defence.test.mjs`: карточка атаки со `state: 'failed'` рендерится
реальным Handlebars (`renderAttackHTML`), затем хук `renderChatMessageHTML`
(`registerChatCards`) с mock-`html` и тремя кнопками защиты + тремя «⇄» (h1, h2, h3):

- предусловия: в разметке `content` блока защиты **нет** (шаблон рендерит его только при
  `awaitingDefence`), но разметка `data-side` у вторичного попадания в конечность **есть** —
  из отрисованной карточки её убирает именно хук (замечание Q-256);
- хук удаляет из DOM все шесть кнопок (`removed === true`) и не устанавливает обработчик
  клика.

**Мутация:** из ветки `state !== 'awaitingDefence'` в `prepareAttackCard` удалено
`sideButtons.forEach((b) => b.remove())` → тест **упал** (side-кнопки остались). Попутно упал
и прежний тест «⇄» по `resolved` — оба защищают ветку. Восстановлено.

## Файлы

- `tests/foundry/slice-attacker.test.mjs` — +1 тест (F-11, поведение обработчиков).
- `tests/foundry/slice-defence.test.mjs` — +3 теста (F-05, F-09, F-03); в импортах добавлен
  `renderAttackHTML`.

## Проверка

`npm run -s check` — зелёный: eslint, `lint-v14: OK`, тесты **1251/1251**, `i18n: OK (259
ключей)`, `rules:check OK`, `tables: OK (31)`. Мутации выполнялись по одной с восстановлением
исходников (`git status` чистый между прогонами); итоговое дерево содержит только изменения
тестов и журнала карточки.

## Ограничения (приняты аналитиком как ⚙️ A14)

Сами гонки F-03 (commit-then-reject `defender.update`), F-05 (новая запись ран между
`canUndo` и записью отмены) и F-09 («⇄» из второго GM-клиента, отдельный runtime) исправлениями
кода не закрываются — приняты как ограничение отладочного среза; надёжная запись — фаза 6.
Эта задача — только тестовое покрытие для обнаружимых в одном runtime дефектов.
