# Ревью кода — C-052 (OW-COMBAT-TALENTS-MISC п. 5 «Быстрое выхватывание», кейсы 40–42)

**Снимок:** `c57810db` (Import Q-237 (PASS) and C-052 — Quick Draw code; код C-052 из `arena/b2e1a170-only-war@2771bf8`).
**Исполнитель:** C-052 — отчёт `rules-spec/digests/2026-12-08-code-quick-draw-C-052.md`.
**Объект:** `system/module/data/talents-misc.mjs` (новый экспорт `quickDrawGrants`), `tests/rules/talents-misc.test.mjs` (кейсы 40–42).
**Дифф:** `git diff 4e63e3b c57810db -- system/module/data/talents-misc.mjs tests/rules/talents-misc.test.mjs` (+142/−1; `actions.mjs` и прочие модули — без изменений).

## Вердикт: PASS

П. 5 карточки OW-COMBAT-TALENTS-MISC реализован точно по заданию: новый экспорт `quickDrawGrants({ items })`, кейсы 40–42 дословно по таблицам. ACTIONS не менялся — гранты потребляются п. 2.0(б) без правок (проверено живым `validateTurn` на кейсе 41). Прочее поведение модуля не менялось. `npm run -s check`: lint-v14 OK; тесты **1138/1138**; i18n OK (131); карточки 53 (implemented 53); tables OK (31). Блокирующих замечаний нет.

## 1. `quickDrawGrants` — форма гранта, критерии, ошибки данных

- **Форма гранта:** по одному на каждый подходящий предмет — `{ kind: 'extraAction', id: 'ready', type: 'free', subtypes: ['misc'], item: id, source: 'quickDraw' }` (ACTIONS п. 2.0(б): точный грант по `item`).
- **Критерий предмета:** `weaponClass` ∈ {`pistol`, `basic`} **или** `mode: 'melee'` ∧ `oneHanded: true`. Проверено: лазпистолет (`pistol`) → грант; лазган (`basic`) → грант; нож (`melee`, `oneHanded: true`) → грант; эвисцератор (`melee`, `oneHanded: false`) → нет; тяжёлый болтер (`heavy`) → нет; без `weaponClass`/без `oneHanded` → нет; пустой массив → пустой ответ.
- **Ошибки данных — `RangeError`:** `items` не массив; элемент без непустого `id` (в т. ч. пустая строка, не-строка); повтор `id`; `oneHanded` задан и не boolean.
- **Порядок проверок:** `items` → по элементам: `id` → `oneHanded` → повтор `id` → критерий. Проверено: `oneHanded` ошибка срабатывает до повтора `id` (два элемента с одним `id` и не-boolean `oneHanded` — падает на `oneHanded`); `id` ошибка срабатывает до `oneHanded`. Критерий не оценивается на элементах с ошибками данных.

## 2. Кейсы 40–42

- **40** — лазпистолет `pistol`, лазган `basic`, нож (`melee`, `oneHanded: true`) → гранты (deepEqual всех трёх, `source: 'quickDraw'`); эвисцератор (`oneHanded: false`) и тяжёлый болтер (`heavy`) — нет.
- **41** — через живой `validateTurn` (ACTIONS п. 2.0(б), кейс 53d2): (а) ход `[ready A, ready B, standardAttack, move (half)]` по грантам из `quickDrawGrants` → ok (обе подготовки свободны; `standardAttack` — каталожное `half`, бюджет соблюдён); (б) второе `ready` A по тому же гранту → `RangeError` (одна ссылка — одно действие).
- **42** — повтор `id` → `RangeError`; элемент без `id` → `RangeError`; `oneHanded: 'yes'` → `RangeError`; граница `items` не массив → `RangeError`.

## 3. ACTIONS не менялся; отсутствие побочных изменений

- **`actions.mjs` — без изменений** (в дифф не вошёл): ключ гранта `grantKey` — `[source, id, item, instance]` — различает два гранта `quickDraw` с разными `item` (лазпистолеты A и B), поэтому оба потребляются; внутренний `findActionGrant` сопоставляет точный грант по `item` (не экспортируется — потребление через `validateTurn`, что подтверждается кейсом 41(б)).
- **Побочных изменений модуля нет:** пп. 1–4 (`ripperChargeGrant`, `ripperChargeMove`, `ripperChargeShot`, `fireAdmission`, `neverDie`) — прежние 39 кейсов зелёные; `actions.mjs`, прочие модули и карточки не менялись (1135 прежних тестов — зелёные).

## Замечания (не блокирующие)

- **O1:** `quickDrawGrants` не валидирует `mode`/`weaponClass` как значения (ожидает конкретные строки); некорректные значения просто не подпадают под критерий (грант не выдаётся) — это соответствует формализации п. 5 (критерий по равенству). Допустимо.
- **O2:** Повтор `id` проверяется **до** критерия, но **после** `oneHanded` — при элементе с дублирующим `id` и не-boolean `oneHanded` падает сообщение о `oneHanded`. Если вызывающей стороне важно сообщение о дубле — можно переставить; на сам результат (RangeError) не влияет.
- **O3:** Функция не мутирует вход `items` (выдаёт новый массив) — соответствует конвенции модуля.

## Проверки

- `npm ci` → `npm run -s check`: lint-v14 OK; тесты **1138/1138** (+3: кейсы 40–42); i18n OK (131); карточки 53 (implemented 53); tables OK (31).
- Проба ручного запуска: форма гранта и критерии (в т. ч. отрицательные: тяжёлое, двуручное, отсутствующие поля), все четыре ошибки данных, порядок проверок (`id` → `oneHanded` → повтор), живой `validateTurn` на кейсах 41(а)/(б) — все зелёные.
