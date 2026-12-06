

## Q-188 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-QUALITY-ONHIT.md`
- Снимок: `20a14330`
- Исполнитель: `arena/b2e1a170-only-war@51e178e (C-036)`
- Отчёт: `rules-spec/digests/2026-12-06-quality-onhit-code-review1-20a14330.md`

### Задание
**Ревью кода** — по разделу «Ревью кода» этого файла.
1. `system/module/data/quality-onhit.mjs` против «Формализации» ONHIT пп. 0–9: `hitFlag` (прямое — флаги ARMOUR; безуронное — яма по зоне/виду, площадной «Взрыв» без отмены); `applyOnHit` — урон и крит **до** тестов (28m), «Токсичное» до пп. 4–7, смерть останавливает тесты; «Калечащее» (D-096 «в», срабатывание по бюджету ACTIONS), «Токсичное», «Огненное» (`orderDie` D-107 «б», `flameIgnite` → `fire.ignite`), «Галлюциногенное» (D-098, D-115, Таблица 6-7), «Оглушающее» (prone при `dealt > sb` независимо от теста), «Шоковое», «Опутывающее» (D-100 «е»), «Освященное».
2. Стыки: `armour`, `critical`, `crit-rows`, `critical-effects`, `fire`, `fatigue`, `quality-damage` (п. 5а — кость приказа не дублируется), `jams`, `actions`, `dice/*`.
3. Тесты `tests/rules/quality-onhit.test.mjs`: все кейсы — без подгонки.
4. Отчёт исполнителя `rules-spec/digests/2026-12-06-code-quality-onhit-C-036.md`.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## Q-189 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md`
- Снимок: `20a14330`
- Исполнитель: `arena/b2e1a170-only-war@216affc (C-037)`
- Отчёт: `rules-spec/digests/2026-12-06-orders-code-review1-20a14330.md`

### Задание
**Ревью кода** — по разделу «Ревью кода» этого файла.
1. `system/module/data/orders.mjs` против «Формализации» ORDERS пп. 0–7: `giveOrder` (доставка, контакт через `contact.mjs`, D-114 «а», доступность временным/сервиторам/огрину), `applicableOrders` (контакт исполнителя в момент теста D-112 «б»; «Огонь!» — один выход `fireOrder = max(bonus) + tracer`, D-123 «а», D-110 «б»; «В бой!» — B-027), «В укрытие!» (`takeCoverNow`, `endCoverByMove` D-110 «а», ратлинг), страх и безумие/порча (D-110 «в»), `comradeTask`, `canRun`, `healWound` (D-110 «г»).
2. Примыкающее: `magIsTracer` в `ammo-special.mjs` (заряженный магазин в момент теста).
3. Стыки: `contact`, `actions` (`validateTurn`), `armour` п. 7 (маршрут товарища), `circumstances`, `suppression`, `doubles-comrade`.
4. Тесты `tests/rules/orders.test.mjs`: все кейсы — без подгонки.
5. Отчёт исполнителя `rules-spec/digests/2026-12-06-code-orders-C-037.md`.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.
