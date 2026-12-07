
## C-040 · открыта
- Тип: исправления по правке карточки
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md`
- Снимок: `ceaa6a92`
- Ждёт: Q-199
- Модуль: `system/module/data/orders.mjs`; тесты — `tests/rules/orders.test.mjs` (при необходимости фикстуры `tests/scenarios/*`)
- Отчёт: `rules-spec/digests/2026-12-07-code-orders-servitors-C-040.md`

### Задание
**Сервиторы в ORDERS по правке карточки** (ревью Q-198 B1–B3; `git show ceaa6a92 -- rules-spec/08-combat/OW-COMBAT-ORDERS.md`). Поведение, не названное ниже, не менять.
- `checkComrade`: `servitorKind` — добавить `clypeus`; `praetorian` (bool, по умолчанию `false`) допустим только при `servitorKind` ∈ {`combat`, `pugnis`, `clypeus`, `gunner`}, иначе `RangeError`; набор состояний: огрин и сервитор с `praetorian` — 4 стадии, сервитор без корпуса — `{healthy, wounded, dead}` (кейс 7b).
- `giveOrder` п. 1.6: сервитору `kind ≠ common` — только при `order.servitors === true` (проверка `temporary` п. 1.5 остаётся раньше и не снимается); `fire` для `clypeus` → `ORDER_NOT_ALLOWED` (кейсы 7, 7c).
- `fireAdds` +10 — только `gunner` с `praetorian`; `frayAdds` +10 — только боевые (`combat`/`pugnis`/`clypeus`) с `praetorian` (кейсы 5a, 7a; фикстуру 5a дополнить `praetorian: true`).
- `canRun` и копия в `contact.mjs` не меняются (наборы состояний те же); проверить кейс 7b «Бег».
- JSDoc `giveOrder`/`comrade`; запись «Код» карточки.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.
