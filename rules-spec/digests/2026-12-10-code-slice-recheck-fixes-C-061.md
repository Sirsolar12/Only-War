# C-061: исправления слоя Foundry по перепроверке Q-252

Карточка: `rules-spec/ui/OW-UI-ATTACK-SLICE.md` (снимок = HEAD ветки аналитика на момент взятия),
отчёт перепроверки: `rules-spec/digests/2026-12-10-slice-foundry-recheck.md` (замечания F-01…F-11).
Все 10 пунктов задания выполнены; `npm run -s check` зелёный (lint-v14, 1241/1241 тестов,
i18n 259 ключей, rules/tables OK).

## F-01 — registerSheet классами документов (п. 4)

`system/only-war.mjs`: `foundry.applications.apps.DocumentSheetConfig.registerSheet` получает
`foundry.documents.Actor` / `foundry.documents.Item` (не строки `"Actor"` / `"Item"`), scope и
`makeDefault: true` без изменений.

Мок в `tests/system-init.test.mjs` отклоняет не-класс (`typeof documentClass !== "function"` →
`TypeError`) и фиксирует аргументы; новый тест проверяет, что `init` дошёл до регистрации листов
(классы совпадают с `foundry.documents`) и далее до настроек. Мок в
`tests/foundry/slice-attacker.test.mjs` — такой же строгий, init-тест проверяет
`documentClass.name === "Actor"|"Item"`.

## F-02 — не исправляется (⚙️ A13)

Принято решение (правка карточки от 2026-12-10): отправитель сокета v14 сервером не
удостоверяется; проверка прав по `userId` защищает от ошибок интерфейса, не от ручной подмены
(доверие за столом; надёжный маршрут — фаза 6). В `registerSocket` (`system/only-war.mjs`)
добавлен комментарий.

## F-04 — проверка владельца на входе `startAttack` (п. 3.1 шаг 1)

`system/module/automation/attack-flow.mjs`: `startAttack` при `actor.isOwner !== true` —
предупреждение `OW.Slice.notOwner` и выход без броска/списания. Кнопка на листе — не защита
доступа.

## F-06 — блокировка по `item.uuid` (п. 3.1 шаг 1)

Тот же файл: модульный `Set attacksInFlight`; проверка и добавление — синхронно, до первого
`await` (тело шагов 2–9 вынесено во внутреннюю `startAttackInner`), снятие в `finally`. Второй
одновременный вызов `startAttack` того же оружия — тихий выход без сообщения: две атаки не могут
списать одну обойму. Тест: два вызова без `await` — второй `null`, сообщение одно, обойма −1.

## F-07 — сбой после списания боезапаса (п. 3.1 шаг 9)

`ChatMessage.create` (вместе с рендером `attack.hbs`) в `try`: исключение — `console.error` с
результатом `resolveAttack` и `ui.notifications.error` (`OW.Slice.attackError`), `startAttack`
возвращает `null`; боезапас **не** возвращается — его правит Мастер на листе (⚙️ A8, A9). Тест:
`create` бросает — `console.error`/уведомление есть, `item.update` с `clipAfter` сохранился.

## F-08 — `defaultDistance` через `getActiveTokens()` (п. 3.1 шаг 4)

`system/module/applications/dialogs/attack-dialog.mjs`: токены текущей сцены —
`attackerDoc.getActiveTokens()[0]` / `defenderDoc.getActiveTokens()[0]` (свойства `Actor.tokens`
в v14 нет), `canvas.grid.measurePath([at.center, dt.center])`; без токенов — `null` (поле пустое
и обязательное, ⚙️ A6). Тесты: расстояние из `measurePath` по центрам обоих токенов; документ без
`getActiveTokens` → `null`.

## П. 9 — диалог без вложенной формы

`attackFormHTML` — корень `<div class="only-war ow-attack-dialog">` вместо `<form>`: внешнюю
форму создаёт `DialogV2`. Тест: `<form` отсутствует, корень и поля `AttackInput` на месте, у
ближнего боя поля расстояния нет и `engagedWithTarget` по умолчанию отмечено.

## F-03 — частичный сбой защиты, состояние `failed` (п. 3.2 шаг 4.7)

`system/module/automation/socket.mjs`, `handleDefence`: флаг «раны записаны» (`woundsRecorded`)
ставится сразу после успешного `defender.update`; исключение после него — `state = 'failed'`
(карточка атаки перерисовывается с текстом `OW.Slice.card.failed`, кнопок защиты при `failed`
шаблон не рендерит), `console.error` с `woundsBefore` / `woundsAfter` / id сообщения урона, если
оно создано; исключение до записи ран — прежний откат в `'awaitingDefence'`. Обновление `state` в
обработчике исключения обёрнуто в собственный `try/catch` (ошибка восстановления —
`console.error`, то же уведомление, исключение из `handleDefence` не выходит). Уведомление:
`OW.Slice.defenceFailed` при `failed`, `OW.Slice.defenceError` при откате. Повторного урона нет;
если сообщение урона создано, раны откатывает его кнопка «Отменить».

Тесты: `ChatMessage.create` бросает после успешного `defender.update` → `failed`, уведомление и
журнал с `woundsBefore/woundsAfter/damageMessageId: null`, карточка с текстом failed без
`data-defence`, повторный `handleDefence` ничего не делает, `defender.update` ровно один раз;
сбой любого `message.update` → `null`, а не исключение.

## F-09 — «⇄» перечитывает состояние и блокировку (п. 3.2 п. 1, п. 2.4а)

`socket.mjs`: экспортирован `isDefenceInFlight(messageId)`. `attack-cards.mjs`, `onSideButton`:
`state` перечитывается из `message.flags['only-war'].state` (не из снимка флага, захваченного
при подготовке карточки); при `state !== 'awaitingDefence'` или активной обработке защиты клик
игнорируется. Тесты: в окне обработки (update сообщения отложен, state в флагах ещё
`awaitingDefence`) клик «⇄» не меняет зоны; после `state: 'resolved'` хук удаляет кнопки и не
ставит обработчик; при `awaitingDefence` зона h3 сменилась (`leftArm` → `rightArm`), флаг
`result` и content обновлены.

## F-05 — отмена урона: блокировка и защищённое обновление (п. 3.3)

`undoDamage`: модульный `Set undoInFlight` по `message.id` — синхронно до первого `await`,
снятие в `finally`; раны цели читаются после `fromUuid`, непосредственно перед записью; ошибка
`message.update` после успешного отката ран — `console.error` и `ui.notifications.error`
(`OW.Slice.undoUpdateError`), раны уже возвращены, повторная отмена получит предупреждение
`canUndo` (⚙️ A9). Тесты: два вызова без `await` — откат и обновление сообщения один раз; сбой
`message.update` — раны откачены, журнал/уведомление, повторная отмена даёт `undoBlocked`.

## F-10 — replaced-кость при индексе 0 (п. 3.5)

`renderDamageHTML`: поле `replaced` вычисляется на каждой кости
(`dice.map((value, idx) => ({ value, replaced: idx === h.replaceIndex }))`), `damage.hbs` —
отметка по `d.replaced` (старый шаблон `and h.replaceIndex` считал индекс 0 ложью). Тесты
(интеграционный в `slice-defence` — `renderDamageHTML` + реальный Handlebars; шаблонный в
`slice-templates`): индекс 0, индекс 1, `null` — ровно одна пометка / ни одной.

## F-11 — «Перезарядить»/«Заклинило» только Мастеру (п. 4)

`system/templates/actor/debug-sheet.hbs`: флажок `toggleJammed` и кнопка `reload` в
`{{#if ../isGM}}` (`../` — внутри `{{#each weapons}}`; раньше контекста `isGM` не было вовсе).
`system/module/applications/sheets/debug-actor-sheet.mjs`: `isGM: game.user.isGM === true` в
контексте, `#onReload`/`#onToggleJammed` при `game.user.isGM !== true` выходят без изменения
документа. Тест (`slice-templates`): при `isGM: false` элементов нет, «Атаковать»/«Открыть»/
«Удалить»/«Надета» остаются; структура листа не зависит от прав.

## Тесты

- `tests/system-init.test.mjs`: мок `registerSheet` — классы, строки отклоняются (+1 тест).
- `tests/foundry/slice-attacker.test.mjs` (11): +5 — isOwner (F-04), два вызова без `await`
  (F-06), сбой создания сообщения (F-07), `defaultDistance` по `getActiveTokens` (F-08),
  форма без вложенного `<form>` (п. 9).
- `tests/foundry/slice-defence.test.mjs` (19): +7 — failed после записи ран (F-03), сбой
  восстановления state (F-03), «⇄» в окне блокировки и по `state` (F-09, ×2), две параллельные
  отмены и сбой обновления сообщения урона (F-05, ×2), replaced-кость при индексе 0 (F-10).
  `renderTemplate` мока теперь компилирует реальные шаблоны Handlebars (`handlebars` из
  `node_modules`, devDependency) с хелперами ядра и `owIsLimb` из `only-war.mjs` — карточки
  атаки и урона рендерятся по-настоящему.
- `tests/foundry/slice-templates.test.mjs` (новый, 2): F-11 — GM-only элементы
  `debug-sheet.hbs`; F-10 — отметка `replaced` в `damage.hbs`.

## Проверка

`npm run -s check` — зелёный: eslint, `lint-v14: OK`, тесты 1241/1241 (было 1220),
`i18n: OK (259 ключей)` (ru/en совпадают: `notOwner`, `attackError`, `defenceFailed`,
`undoUpdateError`, `card.failed`), `rules:check OK`, `tables: OK (31)`.

## Допущения для ручной проверки в v14

- `DocumentSheetConfig.registerSheet(foundry.documents.Actor, …)` — сверить с исходниками
  установленной v14 (F-01).
- `actor.getActiveTokens()[0].center` — токены текущей сцены; `canvas.grid.measurePath` — как
  прежде (⚙️ A6, F-08).
- Поведение `DialogV2.wait` с корнем `<div>` без вложенной формы: `button.form` — внешняя форма
  диалога, `FormData(form)` читает поля `div.ow-attack-dialog` (п. 9).
