# C-042 — тесты и сверка по D-136 (ACTIONS кейсы 76, 93)

## Вердикт
готово. Тесты приведены к правкам карточек D-136 (снимок `0174a4d`); `system/module/data/actions.mjs` **не менялся** — как и ожидала проверка аналитика, код C-041 уже соответствовал D-136 «а»/«б» (смоук всех шести строк кейса 93 совпал с таблицей карточки до правок). Тесты ORDERS `COMMAND_FAILED` и обоих носителей порога QUALITY-ONHIT существовали — не дублировались. `npm run -s check`: lint-v14 OK; тесты **982/982** (+1); i18n OK (131); карточек 49 (implemented 49); tables OK (31).

## Изменения
- **ACTIONS кейс 93** (`tests/rules/actions.test.mjs`, п. 12 + п. 6, D-136 «а»/«б») — все шесть строк таблицы дословно. Фикстура: `extended = { id: 'other', instance: 'e1', subtypes: [], halfActionsLeft: 4 }`. (а) строка 6, `prone`, вне укрытия, `actionCaps [{ pinned, oneHalf }]`, грант `g4`: `[standUp (grant, compelled)]` → `COMPULSION` — по пп. 2/2a `move half` ещё допустим, п. 6 критерий кандидата не отменяет; `[standUp, move half]` → `BUSY_EXTENDED`; с `abandonExtended` → ok, `extended: null`/`completed: null` (прогресс потерян). (б) строка 3, `held: 'melee'`: `[allOut (compelled)]` → `BUSY_EXTENDED`; с `abandonExtended` → ok; при `halfActionsLeft: 2` — `[{ other, instance: 'e1', continue: true }]` → `COMPULSION` (продолжение — не обязательное действие строки).
- **ACTIONS кейс 76** (D-136 «в») — тест приведён к новой формулировке, четыре ветви: ok (обычное право свободно, не свой ход) / `REACTION_SPENT` при доп. праве избегания (грант `extraEvasion` «Шаг в сторону», обычное право потрачено) / `REQUIREMENT` `stanceEvasionOnly` при `defensiveStance` (обычное право потрачено — проверка раньше обычного права, как кейс 38) / `OWN_TURN` (в свой ход).
- **JSDoc** (`quality-onhit.mjs` `applyOnHit`, D-136 «г»): одна строка о двух носителях порога — по умолчанию `received` (пп. 2, 3, 7), `dealt` — «Оглушающее» (п. 6, Q-188 O1).
- **ORDERS п. 1.7 / QUALITY-ONHIT п. 0** — только формулировки карточек (снимок); тесты `COMMAND_FAILED` (кейс 31b `orders.test.mjs`) и носителей порога (`received 0/1` пп. 2/3/7 и `dealt 0` п. 6 — `quality-onhit.test.mjs`) уже есть, новых не требуется.

## Карточка
`OW-COMBAT-ACTIONS` — запись «Код» (кейсы 76, 93, модуль не менялся).

## Не менялось
`actions.mjs` и прочие модули, сценарии T-008 (`tests/scenarios/backlog-group1-d132.test.mjs` — зелёные), прочие тесты.

## Проверка
`npm run -s check`: lint-v14 OK; тесты **982/982** (было 981, +1: кейс 93; кейс 76 переработан в объёме одного теста); i18n OK (131 ключей); карточек 49 (implemented: 49); tables OK (31). Файлов кода/тестов просмотрено: 143 — OK.

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-07.
