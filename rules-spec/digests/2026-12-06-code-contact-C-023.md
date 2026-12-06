# C-023 — код: `OW-COMBAT-CONTACT` (контакт с товарищем, фаза 8, чистые правила)

## Вердикт
готово. Карточка реализована по «Формализации» пп. 0–5 и всем 26 тест-кейсам (+10a, 10b, 10c) — модуль `contact.mjs`, 31 тест-блок. Открытых ❓ в карточке нет; B-029 в правилах/карточке не значится (grep по `rules-spec/` пуст) — «Не реализовано» ниже отражает фактические границы объёма.

## Файлы
- `system/module/data/contact.mjs` — новый модуль (8 экспортов + константы).
- `tests/rules/contact.test.mjs` — новый, 31 блок на кейсы 1–26/10a/10b/10c и валидацию входов.
- `rules-spec/08-combat/OW-COMBAT-CONTACT.md` — `status: implemented`, `code:`/`tests:`, запись «**Код** (фаза 8, C-023)», строка журнала.

## Реализация
- **П. 1, предикат** — `contactRange(rangeMods) = max(5, …range)` (наибольший радиус, не сумма; источники: `frontier` 15 [Ц12], `wingman` 500 [Ц13]; элемент обязан нести `source` и `range ≥ 5` — иначе `RangeError`); `inContact({ distance, solidBarrier, rangeMods }) = distance ≤ range ∧ ¬solidBarrier` [Ц1], «в пределах» — включительно (5 — да, 5.5 — нет); `distance` −1/NaN/не число — `RangeError` (кейс 26); без хранимого состояния (D-109 «б») — «разрыв»/«восстановление» бесплатны (кейсы 13–14).
- **П. 2** — `orderContact({ gmControlled, inContact, requiresContact, deliverOutOfContact })`: `gmControlled` → `GM_CONTROLLED` [Ц9]; обычный приказ (`requiresContact: true` по умолчанию) вне контакта → `NOT_IN_CONTACT` [Ц6]; видпередатчик (`deliverOutOfContact: true`, флаг от карточки снаряжения) допускает отдачу и возвращает `{ ok: true, outOfContact: true }` [Ц15] — выгода приказа остаётся у ORDERS (проверка контакта **исполнителя в момент теста**, D-112 «б»); `directTarget({ inContact })` → в контакте `{ canTargetDirectly: false, code: 'COMRADE_PROTECTED' }` [Ц10], вне — `{ canTargetDirectly: true }` [Ц11]; особые перенаправляющие приказы («Телохранитель», «Выручай!», «Не ждите смерти!») — владельцы (Q-095): сюда приходит только `inContact`.
- **П. 3, `followMove`** — порядок проверок: контакт **в момент траты** (до перемещения) → не `gmControlled` → бюджет товарища (`validateTurn` ACTIONS с добавленным `{ id: 'followMove', type: 'half' }`; каталог уже содержит `followMove` half/move по Q-103) → конец `endDistance ≤ 5` **буквально** (константа `FOLLOW_END_RANGE = 5`; 6 м → `FOLLOW_END_OUT_OF_RANGE` даже при радиусе фронтира 15 — ревью Q-161). Коды: `NOT_IN_CONTACT`, `GM_CONTROLLED`, `COMRADE_NO_ACTIONS` (бюджет: `FULL_PLUS_HALF`/`TOO_MANY`/`CAPPED` — **приоритет бюджета над `SAME_HALF`**), `SAME_HALF` (второе `followMove` за ход, п. 3 ACTIONS); гранты вне бюджета **персонажа** («Партизанская война») в бюджет товарища не переносятся (Q-100) — в `comrade.turn` их нет. Успех возвращает `{ ok: true, action: { id: 'followMove', type: 'half' } }` — добавить в `comrade.turn.actions`.
- **П. 4** — `MOVE_ORDER_IDS` / `isMoveOrder`: `disengage`, `move`, `run`, `standUp`, `tacticalAdvance` — передвижение по приказу и в контакте (D-109 «а»), и вне [Ц5] (исключение из [Ц6]); разрыв после перемещения пересчитывает `inContact` (кейс 13: конец в 20 м). `autoFollow({ disabled, …})` — сервитор без иного приказа выполняет п. 3 без приказа [Ц14]; `disabled: true` (приказ «иначе») → `AUTO_FOLLOW_OFF` до отмены (кейс 24).
- **П. 5** — `gmControlled` ≠ разрыв контакта (D-109 «в»): вне контакта приказы допустимы (кейс 20); флаг Мастера отклоняет приказы и следование `GM_CONTROLLED` (кейс 21).
- Валидации входов (boolean-поля, массивы, дистанции ≥ 0) — `RangeError`, без подстановки умолчаний для смысловых полей.

## Формы выхода для владельцев (ORDERS и INDIRECT ещё без кода)
- **ORDERS п. 1.1–1.2 (`giveOrder`)**: `orderContact({ gmControlled: comrade.gmControlled, inContact: inContact(pair), requiresContact: <из карточки приказа>, deliverOutOfContact: <флаг видпередатчика> })` → `{ ok, code?: 'GM_CONTROLLED'|'NOT_IN_CONTACT', outOfContact?: true }`; `requiresContact: false` — для `MOVE_ORDER_IDS` и приказов с оговоркой «вне контакта» (мастер-артиллерист, «Приманка» — проверку `¬inContact` делает их владелец).
- **ORDERS п. 2 (фильтр грантов `fireOrder`/`outnumberFloor`, Q-101)**: перед каждым тестом — `inContact({ distance: executorDistance, solidBarrier, rangeMods: executorRangeMods })` от **исполнителя** гранта; неприменимые гранты отфильтровываются до выбора лучшего `max(bonus)` (кейс 16: 45 → 50 при возврате в контакт).
- **DOUBLES-COMRADE**: `comrades[].inContact` = п. 1 — уже потребляется `resolveDouble`/`blastComrades` (кейс 10c: не-дубль 23 не переходит [общее правило], дубль 33 переходит; кейс 19: площадное задевание).
- **INDIRECT `comradeAssist` (D-103 «в»)**: требование — `inContact(pair)` от помощника; дополнительного кода в CONTACT не нужно.
- **ACTIONS**: `comrade.turn` — вход `validateTurn`; `followMove` возвращает готовый элемент `actions[]`.

## Не реализовано (вне объёма, как в карточке)
- Перенаправления особых приказов («Телохранитель», «Выручай!», «Не ждите смерти!») — карточки приказов/способностей (фаза 8), маршрут задаёт владелец.
- ORDERS (`giveOrder`, лимиты, гранты), INDIRECT, карточки специальностей — ещё без кода; формы выхода выше.
- Товарищ без сознания / мёртв (карточка товарищей), контакт в технике (фаза 12), общие приказы Сержанта, `canDeliver` (слышит/вокс — ORDERS п. 0, решение Мастера).
- Выводы карточки без решения оставлены выводами: наибольший радиус; конец следования — буквально 5 м; `autoFollow` тратит частичное действие; «твёрдая преграда» — Мастер.

## Проверка
`node --test tests/rules/contact.test.mjs` — 31/31 (после двух правок: ожидание кейса 22 — радиусы по каждому товарищу; маппинг кодов бюджета в `followMove` — `TOO_MANY` → `COMRADE_NO_ACTIONS` вместо `SAME_HALF`). `npm run -s check`: lint-v14 OK; тесты **619/619** (588 + 31); i18n OK (131); карточек 49 (draft 6, verified 1, implemented 42); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `bc068015`, задание — очередь C-023.
