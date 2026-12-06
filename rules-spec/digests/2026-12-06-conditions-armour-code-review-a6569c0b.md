# Q-184: повторное ревью кода — исправления C-029 (conditions) и C-032 (armour)

Дата: **2026-12-06**. Роль: **ревьюер** (по «Порядку для ревьюера» `REVIEW_QUEUE.md`). Задача Q-184.
Объём: **только** исправления C-029 и C-032. Объекты: `system/module/data/conditions.mjs` + `tests/rules/conditions.test.mjs` (исполнитель **C-029**, отчёт `rules-spec/digests/2026-12-06-code-q170-conditions-C-029.md`); `system/module/data/armour.mjs` + `tests/rules/armour.test.mjs` (исполнитель **C-032**, отчёт `rules-spec/digests/2026-12-06-code-t001-armour-C-032.md`).
Снимок задания: **`a6569c0b`** (ветка исполнителя), импорт — 17 файлов: C-029 conditions fix (по ревью Q-170), C-032 armour fix (по T-001), тесты обоих, карточки; записи журналов карточек — CONDITIONS:314, ARMOUR:471. Экология снимка: `npm ci` — 0 ошибок; `npm run check` — OK; `npm test` — **776 тестов: 775 pass, 1 todo, 0 fail, 0 skipped** (расхождение счётчика «776/775» — один объявленный node-`todo`, не сбой).

## Вердикт

**PASS (обе карточки).** C-029: `limbLossProcedure` выдаёт `amputation {part, side, surgical: true}` с одной точки на обе ветви операции, сторона извлекается из `limb` (немедленная и отложенная, кейсы 29c/29i); новый экспорт `amputationSide` соответствует п. 4. C-032: на общем маршруте `cancelled`/`stoppedByCover` — boolean во всех ветвях (яма, остановка укрытием, шаги 3–4, `dealtTotal = 0`); `burning`/`comrade` не затронуты; потребители совместимы. Кровотечение и `origin.applicationId` не менялись — по карточке. Тесты без подгонки. Код не правился; замечаний уровня блокера нет.

## C-029 — CONDITIONS (карточка OW-COMBAT-CONDITIONS)

**П. 3, шаги 2–3 (операции).** `limbLossProcedure` — обе ветви (успех/провал теста медика; немедленная операция и отложенная по п. 3) возвращают ампутацию одной формы `{part, side, surgical: true}`. Сторона:
- `limb: 'rightLeg'/'rightArm'…` → `side: 'right'`; `left*` → `'left'` (кейс 29c: обе ветви исхода медика);
- `limb: 'hit'` → зона: аргумент `zone` приоритетнее `effect.zone` (кейс 29i: обе ветви); без зоны — `RangeError`;
- `limb: null` → `side: undefined`; сторона из множества `SIDES` — как есть; прочее — `RangeError`.

**П. 4 (прямая ампутация строкой крита).** Новый экспорт `amputationSide(effect, zone?)` — унит-тест (`limb 'hit'` → зона попадания; зона, привязанная в эффекте; `RangeError` без зоны) и интеграционный блок: строка крита таблицы 8-22 → `critRowEffects` → `amputationSide` → `mergeAmputations` даёт запись `[{part, side}]`; `origin.applicationId` строки не меняется; кровотечение ампутации — по п. 4.1 (порядок не менялся).

**Побочные следы.** Диф `conditions.mjs` против базового `d8e96637` не содержит изменений `bleedingOfEffect`/`applyBleeding`/`origin`; в ожиданиях тестов кейсов 10/11/29b/29c добавлен только `side`. Журнал карточки (CONDITIONS:314) дословно: п. 3 шаги 2–3, п. 4 (side из limb/зоны; eye — необязателен), кейсы 29c/29i.

## C-032 — ARMOUR (карточка T-001: флаги общего маршрута)

Маршрут general: три выхода, все флаги boolean:
- **полевая яма**: `{cancelled: true, stoppedByCover: false}` (и `dealtTotal: 0`);
- **остановка укрытием** (`raw ≤ coverAP`): `{cancelled: false, stoppedByCover: true}` — фикс T-001 (`armour.mjs:386`);
- **шаги 3–4** (прохождение брони/ТБ, включая `dealtTotal = 0`): `{cancelled: false, stoppedByCover: false}`.

Яма не отменяет взрывы и распыления (кейс 67b, проба П4); маршрут `burning` и маршрут товарища (`comrade`) не менялись (проба П4: burning возвращает результат general-формы с `false/false`). Потребители: `manoeuvres.mjs:408` (`arm.stoppedByCover === true`) — совместим, boolean теперь гарантирован контрактом; `tests/scenarios/ranged.test.mjs` зелёный. Тесты: кейсы 57a/65a/65c ужесточены `undefined → false` (сужение контракта, не ослабление), +блок «67-flag» на три исхода. Журнал карточки (ARMOUR:471) дословен.

## Стыки

- **crit-rows ↔ conditions**: эффект строки крита несёт именную конечность — `crit-rows.mjs:34–35` нормализует `limb: 'hit'` зоной попадания ещё при построении; ветвь `'hit'` в `amputationSide` остаётся защитной для эффектов до нормализации. Расхождения код↔карточка нет (см. O1).
- **armour ↔ manoeuvres**: `stoppedByCover === true` в `manoeuvres.mjs:408` — семантика флага не изменилась, изменился только тип (boolean всегда).
- **conditions ↔ ARMOUR-тесты**: ампутации не участвуют в arm.mjs; пересечений дифов нет.

## Тесты

Условия: +3 блока (29i — обе ветви; unit `amputationSide`; прямая ампутация строки с origin/bleeding) + `side` в ожиданиях 10/11/29b/29c. Броня: 57a/65a/65c `undefined → false`, +67-flag. Фикстуры карточные; правки задокументированы исполнителями, семантику не меняют; подгонки нет.

## Пробы (свои примеры, все зелёные)

- **П1 (limbLossProcedure, side во всех ветвях)**: успех медика — `rightLeg/foot` → `side: 'right'`; провал — `leftArm/hand` → `'left'`; `limb: 'hit'` + `zone: 'rightArm'` → `'right'`.
- **П2 (amputationSide, приоритет и границы)**: `({limb:'hit', zone:'leftLeg'}, 'rightArm')` → `'right'` (аргумент сильнее `effect.zone`); только аргумент — работает; пустой эффект → `undefined`; `zone: 'body'` без стороны и `limb: 'midLeg'` → `RangeError`.
- **П3 (прямая ампутация)**: `table-8-19, row 10, zone rightArm` → эффект с `limb: 'rightArm'` (нормализация crit-rows), `amputationSide` → `'right'`, `mergeAmputations` → `[{arm, right}]`; кровотечение несёт `origin.applicationId` строки; эффект с `limb: 'hit'` до нормализации тоже даёт сторону из зоны.
- **П4 (ARMOUR general/burning)**: яма — `[true, false]` (dealtTotal 0); остановка укрытием (raw 3 ≤ ОБ 4) — `[false, true]`; прохождение (raw 20) и нулевой урон (raw 7) — `[false, false]`; взрыв в яме — `cancelled: false`; распыление с `ignoreCover` в яме — `cancelled: false`; маршрут burning — результат general-формы, `cancelled/stoppedByCover = false/false`.

## Наблюдения (не блокеры)

- **O1**: отчёт C-029 описывает эффект строки крита как `limb: 'hit'` + зона; фактически потребители видят именную конечность — нормализация `crit-rows.mjs:34–35` происходит при построении эффекта. Код и карточка согласованы; ветвь `'hit'` в `amputationSide` защитная. Исправления не требует (формулировка отчёта, не кода).
- **O2 (вне объёма Q-184)**: арифметика `dealtTotal` для взрыва в яме (raw 12, ТБ 3, ОБ 4 → 4, а не 5 по простому `raw − ТБ − ОБ`) — деталь формулы шага 4; кейс 67b сюиты зелёный, флаги — предмет C-032 — верны.

## Итог

Обе карточки — **PASS**, код не правился. Отчёт: `rules-spec/digests/2026-12-06-conditions-armour-code-review-a6569c0b.md`. Счёт снимка: 776 = 775 pass + 1 todo, 0 fail, 0 skipped.
