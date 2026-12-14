# Код: исправления по ревью Q-168 — OW-COMBAT-CONDITIONS (C-022)

- **Задача**: «исправления по ревью» — O1 и O4 отчёта `rules-spec/digests/2026-12-06-conditions-code-review1-56419242.md` по уточнённой карточке; к каждому пункту — тест.
- **Вердикт**: `готово`. Статус карточки `implemented` сохранён, `code`/`tests` не менялись (`system/module/data/conditions.mjs`, `tests/rules/conditions.test.mjs`), запись «Код» дописана.

## Файлы

- `system/module/data/conditions.mjs` — правки O1, O4.
- `tests/rules/conditions.test.mjs` — +2 теста (кейсы 29h, 19a), перевод вызовов п. 4.4 на записи `{part, side}`.
- `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md` — запись «**Код** (фаза 4, C-022)».
- `rules-spec/digests/2026-12-06-code-q168-conditions-C-022.md` — этот отчёт.

## По каждому замечанию

- **O1** (п. 4, кейс 29h): список потерянных частей — `[{ part, side }]`; `side` ∈ {left, right} обязателен для `hand`/`arm`/`foot`/`leg` (из зоны попадания строки крита), для `eye` — необязателен (валидация `ampEntry`); `mergeAmputations(existing, entry)` поглощает меньшую часть **только на той же стороне** (группа + `side`): правая кисть → левая рука — обе записи, правая кисть → правая рука — `[{arm, right}]`, правая рука → правая кисть — без изменений; вторая запись `eye` не добавляется. Вызовы и тесты п. 4.4 переведены со строк на записи `{part, side}` (ожидания п. 4.4 сохранены в новой форме). Тест: кейс 29h (3 строки таблицы дословно + левая стопа/правая нога + 2 `RangeError` + `eye` без `side`).
- **O4** (п. 5, кейс 19a): `fallDamage` принимает `gmMod` — целое любого знака (было `numGE ≥ 0`); `raw = d10 + h + gmMod − Σ fallReduce`, страховка `n = max(0, raw − tb)` уже в модуле. `fallReduce[]` не менялся (в задаче — только `gmMod`). Тест: кейс 19a дословно (`raw = 4 + 6 − 4 = 6`, `n = 6 − 3 = 3`) + `RangeError` на нецелое `gmMod`.

## Допущения

- Записи списка — только объекты `{part, side?}`; строковая форма («hand») — `RangeError` (карточка задаёт список объектов; «обнови вызовы и тесты, где список строк»).
- Для `eye` переданный `side` сохраняется в записи (не отбрасывается) — важен только число потерянных глаз, форма записи допускает обе.
- O2, O3, O5 — вне объёма C-022 (в задаче перечислены только O1 и O4).

## Вопросы к карточке

- Нет: уточнение п. 4 (`amputation { part, side }`, «той же стороны») и п. 5 (`gmMod` любого знака) закрывают оба замечания однозначно.

## Проверки

- `node --test tests/rules/conditions.test.mjs`: **47/47** (45 блоков C-019 + 2 новых).
- `npm ci --silent`; `npm test`: **588/588**; `npm run -s check`: OK (119 файлов, линтер без ошибок; таблицы OK (31)).

## Проверка чистоты перед коммитом

```
git fetch -q origin refs/heads/arena/921d72fd-only-war && git diff --name-status FETCH_HEAD HEAD
```
Вывод (только файлы задачи):
```
M	rules-spec/08-combat/OW-COMBAT-CONDITIONS.md
A	rules-spec/digests/2026-12-06-code-q168-conditions-C-022.md
M	system/module/data/conditions.mjs
M	tests/rules/conditions.test.mjs
```
