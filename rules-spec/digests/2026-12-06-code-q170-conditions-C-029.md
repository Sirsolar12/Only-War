# C-029 — код: исправления по ревью Q-170 (`OW-COMBAT-CONDITIONS`, ампутации)

## Вердикт
готово. Блокер ревью Q-170 (строка «Код отстаёт до задачи исполнителя (C-029)» оставлена в карточке, как велено). К каждому пункту — тест. `origin.applicationId` и порядок кровотечения не менялись.

## Правка 1 — `side` в хирургической ампутации (п. 3, шаги 2–3)
`limbLossProcedure` выдавал `amputation { part, surgical: true }` без `side` — контракт п. 4 требует сторону, а исходная конечность (`effect.limb`) на границе терялась. Стало: `{ part, side, surgical: true }`, где `side` — из `limb` эффекта (`rightLeg` → `right`, `leftLeg` → `left`) — и при немедленной, и при отложенной операции (обе ветви проходят через одну точку; кейс 29i):
- «правая» ветвь: `limb: rightLeg, part: foot` → `{ foot, side: right }` → список `[{leg, left}, {foot, right}]` — обе записи;
- «левая» ветвь: `limb: leftLeg, part: foot` → `{ foot, side: left }` → `[{leg, left}]` без изменений (стопа поглощена ногой той же стороны — правило Q-168 O1).
Кейс 29c (стороны): ожидание обновлено — хирургическая ампутация правой стопы `{ foot, side: right, surgical: true }`; прямая `amputation { leg, side: right }` строки 8-22/10 — далее без изменений.

## Правка 2 — преобразование зоны в сторону для прямых ампутаций (п. 4)
Новый экспорт **`amputationSide(effect, zone?)`** в `conditions.mjs` — единственная точка преобразования «зона/конечность → сторона»:
- `limb` эффекта — источник (`right*` → `right`, `left*` → `left`; уже нормализованная сторона — как есть);
- `limb: 'hit'` — сторона из зоны попадания строки крита (`zone` в эффекте или вторым аргументом): `rightArm`/`leftArm`/`rightLeg`/`leftLeg`; без зоны — `RangeError`;
- `limb: null` / отсутствует (части головы `eye`/`ear`) — `undefined` (важно только число потерянных);
- конечность без стороны (`'head'`, `'midLeg'`) — `RangeError`.
Прямые ампутации строк крита (`critRowEffects` → `{ kind: 'amputation', part, limb: 'hit', zone, origin }`) превращаются в записи списка потерянных частей `[{part, side}]` через `amputationSide` + `mergeAmputations` (тест: 8-22/10 в `rightLeg` → `{leg, right}`; 8-19/10 в `leftArm` → `{arm, left}`); `origin.applicationId` эффекта и его `bleeding` (п. 4.1) не меняются (проверено: bleeding прямой ампутации несёт тот же `applicationId`).
Потребители (`critRowEffects` не менялся, `bleedingOfEffect`/`applyBleeding` не менялись) — превращение в список делает вызывающая сторона по этому хелперу; второй источник стороны (зона) назван карточкой п. 4.

## Файлы
- `system/module/data/conditions.mjs` — `limbLossProcedure` (+`side`), новый экспорт `amputationSide`.
- `tests/rules/conditions.test.mjs` — +3 блока (кейс 29i, unit-тесты `amputationSide`, прямая ампутация строки → запись с сохранением origin/bleeding); ожидания кейсов 10, 11, 29b, 29c дополнены `side` (выход по уточнённой карточке). Итог — 50/50.
- `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md` — запись «**Код, ревью Q-170** (C-029)» в журнале (строка «Код отстаёт…» не тронута).

## Не менялось
`limbLossResolve`, `uselessLimbPenalties`, `applyBleeding` (дедуп по `origin.applicationId` — п. 4.1), `mergeAmputations` (правило поглощения 29h), `amputationEffects`, `fallDamage`/`gmMod` (19a), `crit-rows.mjs`/`critical-effects.mjs` — ревью касалось только передачи стороны.

## Проверка
`node --test tests/rules/conditions.test.mjs` — 50/50. `npm run -s check`: lint-v14 OK; тесты **771/771** (768 + 3); i18n OK (131); карточек 49 (draft 1, verified 1, implemented 47); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-06. Снимок карточки `bb38c24a`, ревью Q-170 (`…q161-q162-q168-card-fix-review-71cfdeb.md`).
