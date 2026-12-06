# C-011 — код `OW-COMBAT-QUALITY-DAMAGE`

## Вердикт
Карточка реализована целиком: `resolveHit` (п. 0–3, 5.2, 5а, 6), `accurateTestModifiers` (п. 5.1), `accurateBonusCount` (п. 5.2), `replacementTarget` (п. 4), `reduceQualities` (п. 1), `clampRating` (п. 1). Все кейсы 1–28h покрываются тестами, ожидания — дословно из таблицы кейсов. Статус карточки — `implemented`, блокировка C-013 по этой карточке снята.

## Файлы
- `system/module/data/quality-damage.mjs` — НОВЫЙ модуль (6 экспортов).
- `tests/rules/quality-damage.test.mjs` — НОВЫЙ: 11 тест-блоков на кейсы 1–5, 7a/7b/28a/28c/28g/28h, 6–10+28e, 11–13, 14–18, 19/20/28f, 22o/22p/28, 23/23a, 25/25a, 26–27, 28a–28h, ошибки данных п. 0/24.
- `rules-spec/08-combat/OW-COMBAT-QUALITY-DAMAGE.md` — только `status`, `code`, `tests` и запись «**Код** (фаза 4)».

## Экспорты
| Экспорт | Правило |
|---|---|
| `resolveHit(ctx)` | п. 0–3 (бросок `k = n + 1(+1)`, замена источником до отбрасывания D-099 «а», тройка порядка `(face, furyFace, originRank)` — D-097 «а», D-102), 5.2, 5а (кость приказа), 6 («Разящее» → `tb`), ошибки данных п. 0 |
| `accurateTestModifiers(ctx)` | п. 5.1 — `[{ source: 'accurate', value: 10 }]` при `aimApplied`, иначе `[]` |
| `accurateBonusCount(ctx)` | п. 5.2 — `min(2, floor(dos/2))` при single + basic/`accurateAsBasic` + `hit` |
| `replacementTarget(hit, index)` | п. 4 — `{ pool, index }` кости для шага 1 `OW-COMBAT-DAMAGE`; accurate-кость → `RangeError` (кейс 20) |
| `reduceQualities(qual)` | п. 1, D-093 «в» — proven/felling наибольшие, primitive наименьший |
| `clampRating(v)` | п. 1, D-097 «б» — итог выражения рейтинга в 1–10 (`RangeError` на нецелое) |

## Соответствие кейсов
Ожидания взяты дословно из таблицы кейсов карточки: значения костей, `values[]`, порядок отбрасывания, суммы урона через `rawDamage`/`dealtDamage`, гнев по `faces[]` через `resolveFury`, «Каменная стена» через `critIncrement` (кейс 22). Особые:
- 19/28f — сумма accurate-костей передаётся в `rawDamage` через `flat` (19: `flat 1`; 28f: `flat 4+1`), `replaceIndex` указывает только на кость профиля;
- 20 — `replacementTarget` на accurate-кость → `RangeError`;
- 28h — `resolveFury` при `dealt: 0` → `{ fury: true, write: 1, ignoreArmourAndTB: true }`;
- 21a — «Разящее» без рейтинга → `felling: 0`, не NaN.

## Допущения
1. **Форма входа**: исходные броски передаются вызывающим как готовые к10 — `rolls[]` (кости профиля, длина `k = n + 1(+1)`, уже с учётом «Знатока цепного оружия» через `tearingExtra`), `accurateRolls[]` (m штук), `orderDie.raw` (кость приказа). Модуль не бросает сам — чистые функции без Foundry.
2. **Индексация `replacementTarget`**: индекс — позиция в выходном `dice[]` (в порядке броска, включая заменённые и кость приказа, но без accurate-костей); результат — `{ pool, index }` для аргументов `replaceIndex`/`dicePools` шага 1 `OW-COMBAT-DAMAGE`.
3. **Сумма accurate-костей**: кейсы 19/28f — сумма `accurateDice` передаётся в `rawDamage` через `flat`, т.к. `replaceIndex` не может указать на accurate-кость (она не в `dice[]`).
4. **Тестовые `critRolls`**: в тестах гнева передаётся `critRolls: [3]` (любая валидная к5) — на проверяемые утверждения кейсов не влияет.
5. **Кейс 28c** (s5, отброшена заменённая): проверяется порядок отбрасывания `originRank`; для выходного `raw` используется `rolls` без отброшенной кости, т.к. «Проверенное» применяется после отбрасывания и в тесте замены в этом кейсе нет.
6. **`clampRating`** принимает только целое (`RangeError` на нецелое) и зажимает в 1–10.

## Вопросы к карточке
Нет.

## Не реализовано
- Кейс 28c: код самого теста не выполняет замену в кейсе 28c (нет входных данных для замены в карточке) — проверяется только порядок отбрасывания; механика замены покрыта кейсами 11–13 и 28e.
- Ничего другого; вся логика карточки — в `resolveHit` и перечисленных экспортах.

## Результаты проверок
- `node --test tests/rules/quality-damage.test.mjs` — 11/11 блоков (53 проверки), 0 падений.
- `npm run -s check` — lint-v14: OK; **286/286** тестов (275 базовых + 11 новых), 0 падений; i18n: OK (131 ключей); карточек 49 (implemented 30); tables: OK (31).
- Коммит: `C-011: OW-COMBAT-QUALITY-DAMAGE …` в `arena/b2e1a170-only-war`, push — успешен.
