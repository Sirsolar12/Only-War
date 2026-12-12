# C-052 — код: «Быстрое выхватывание» (B-009, D-142 «г») — `quickDrawGrants`

## Вердикт
готово. П. 5 карточки `OW-COMBAT-TALENTS-MISC` (снимок `81128906`, проверка Q-236 PASS_WITH_NOTES) реализован точно по заданию: новый экспорт `quickDrawGrants({ items })` в `system/module/data/talents-misc.mjs`, кейсы 40–42 дословно. ACTIONS **не менялся** — гранты потребляются п. 2.0(б) без правок (проверено живым `validateTurn` на кейсе 41; механика 53d/53d2 — точный грант по `item`, одна ссылка — одно действие). Прочее поведение модуля не менялось. `npm ci` → `npm run -s check`: тесты **1138/1138** (+3 кейса 40–42); lint-v14 OK; i18n OK (131); карточек 53 (implemented: 53); tables OK (31).

## Реализация (`system/module/data/talents-misc.mjs`, п. 5)
- **`quickDrawGrants({ items })` → массив грантов** — по **одному** на каждый подходящий предмет: `{ kind: 'extraAction', id: 'ready', type: 'free', subtypes: ['misc'], item: id, source: 'quickDraw' }` (ACTIONS п. 2.0(б): точный грант на предмет; одна ссылка — одно действие, поэтому каждое оружие — не больше одного раза за ход).
- **Критерий предмета**: `weaponClass` ∈ {`pistol`, `basic`} **или** `mode: 'melee'` ∧ `oneHanded: true`; прочее (тяжёлое, двуручное ближнего боя — эвисцератор, гранаты и иные предметы) — гранта нет, «Подготовка» по общему правилу (частичное). Форма элемента — `{ id, mode, weaponClass?, oneHanded? }` (`OW-COMBAT-TWO-WEAPON` «Руки»); выхватываемые предметы (не в руках) решает вызывающая сторона.
- **Ошибки данных — `RangeError`**: `items` не массив; элемент без непустого `id`; повтор `id`; `oneHanded` задан и не boolean.
- **ACTIONS без изменений** (по заданию — проверить): ключ гранта в ACTIONS — `source/id/item/instance` (`grantKey`), поэтому два гранта `quickDraw` с разными `item` (лазпистолеты A и B) различаются и оба потребляются; `findActionGrant` сопоставляет точный грант по `item` и даёт `RangeError` на вторую ссылку («повторная ссылка на грант quickDraw/ready») — п. 2.0(б), кейс 53d2, правки не потребовались.

## Тесты (`tests/rules/talents-misc.test.mjs`, кейсы 40–42 дословно)
- **40**: лазпистолет `pistol`, лазган `basic`, нож (`melee`, `oneHanded`) — гранты (deepEqual всех трёх, `source: 'quickDraw'`); эвисцератор (`oneHanded: false`) и тяжёлый болтер (`heavy`) — нет.
- **41** — живой `validateTurn` (ACTIONS п. 2.0(б), как кейс 53d2): (а) ход `[ready A, ready B, standardAttack, move (half)]` по грантам из `quickDrawGrants` → ok (обе подготовки свободны; `standardAttack` в каталоге — `half`, бюджет «два частичных» соблюдён); (б) второе `ready` A по тому же гранту → `RangeError` (одна ссылка — одно действие).
- **42**: повтор `id` → `RangeError`; элемент без `id` → `RangeError`; `oneHanded: 'yes'` → `RangeError`; + граница `items` не массив → `RangeError`.

## Карточка
`OW-COMBAT-TALENTS-MISC` — запись «Код» (C-052) в журнале после ревью Q-236; `code:`/`tests:` — без изменений (модуль и файл тестов уже указаны с C-049); статус `implemented`.

## Не менялось
Пп. 1–4 модуля (`ripperChargeGrant`, `ripperChargeMove`, `ripperChargeShot`, `fireAdmission`, `neverDie`) — прежние 39 кейсов зелёные; `actions.mjs`, прочие модули и карточки не менялись (1135 прежних тестов — зелёные).

## Проверка
`npm ci` → `npm run -s check`: тесты **1138/1138** (было 1135 после C-051: +3 кейса TALENTS-MISC 40–42); lint-v14 OK; i18n OK (131 ключей); карточек 53 (implemented: 53); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-08.
