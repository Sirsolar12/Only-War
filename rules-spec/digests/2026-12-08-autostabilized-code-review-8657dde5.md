# Ревью кода — C-054 (OW-COMBAT-CREATURE-TRAITS п. 8 «Автостабилизация», D-143, кейсы 32–36, 35a)

**Снимок:** `8657dde5` (Import C-054 — autostabilized code; код C-054 из `arena/b2e1a170-only-war@38d76b4`).
**Исполнитель:** C-054 — отчёт `rules-spec/digests/2026-12-08-code-autostabilized-C-054.md`.
**Объект:** `system/module/data/creature-traits.mjs` (новый экспорт `autostabilized`), `tests/rules/creature-traits.test.mjs` (кейсы 32–36, 35a).
**Дифф:** `git diff a2fda85d 8657dde5 -- system/module/data/creature-traits.mjs tests/rules/creature-traits.test.mjs` (+6 кейсов).

## Вердикт: PASS

П. 8 карточки OW-COMBAT-CREATURE-TRAITS реализован точно по заданию: новый экспорт `autostabilized({ creature, weapon, allHandsOnWeapon? })`, кейсы 32–36 и 35a — дословно по таблицам. ACTIONS не менялся — стык D-143 «б» исполняется вызывающей стороной (`braced: braced || autostabilized(…)`), кейс 33 — через живые функции ACTIONS. Прочее поведение модуля не менялось. `npm run -s check`: lint-v14 OK; тесты **1152/1152**; i18n OK (131); карточки 53 (implemented 53); tables OK (31). Блокирующих замечаний нет.

## 1. `autostabilized` — источники, границы, ошибки данных

- **Результат (D-143 «в»):** `false`, если `weapon.weaponClass ≠ 'heavy'` — в том числе `null` (синтетическая рука п. 0, кейс 35a — не `RangeError`). Иначе `true`, если выполнено **любое** из:
  - `creature.traits.autostabilized` — любое тяжёлое оружие существа [Ц27];
  - `weapon.gravSuspensor` — только это оружие [Ц28];
  - `creature.traits.thirdArm` ∧ `allHandsOnWeapon` — все рабочие руки держат оружие [Ц9].
  Иначе `false`.
- **Условная обязательность `allHandsOnWeapon`:** обязателен (boolean) при `thirdArm` и тяжёлом оружии — **в т. ч. когда другой источник уже даёт `true`** (проверено: `autostabilized + thirdArm` без `allHandsOnWeapon` → `RangeError`; с `allHandsOnWeapon: false` → `true` от `autostabilized`). При не-тяжёлом оружии флаг **не читается и не валидируется** (кейс 35: лазган без `allHandsOnWeapon` → `false`; проверено: `thirdArm` + `basic` — без ошибки).
- **Ошибки данных — `RangeError`:** `weapon` не объект или без непустого `id`; `weaponClass` не строка и не `null` (кейс 36 `5`, в т. ч. `undefined`); `traits.autostabilized` / `traits.thirdArm` / `weapon.gravSuspensor` заданы и не boolean (`'yes'`, `1`); `allHandsOnWeapon` не boolean, когда обязателен (в т. ч. отсутствует).

## 2. Кейсы 32–36, 35a

- **32** — огрин (`traits.autostabilized`) — тяжёлый стаббер → `true`; «Потрошитель» (`basic`) → `false`; гвардеец без особенности → `false`.
- **33** — `braced = false || autostabilized(огрин, HS)` → `true`; через живые функции ACTIONS: `canUseAction('fullAuto', { weapon: { rof, heavy, braced } })` → `{ ok: true }` (`REQUIREMENT` очередей нет, ACTIONS п. 5); `attackTestModifiers({ id: 'fullAuto', mode: 'ranged', heavy, braced })` → `[{ source: 'action', value: -10 }]` — без −30 неустановленного тяжёлого оружия (п. 4.4, `heavyUnbraced` не добавляется); `validateTurn([move (half), fullAuto])` → ok (перемещение «установку» не снимает — состояние `braced` передаёт вызывающая сторона). Проверено для сравнения: без `braced` — `-30` добавляется.
- **34** — автопушка М34 с `gravSuspensor: true` → `true`; тяжёлый стаббер без подвеса → `false` (гравиподвес — только своё оружие).
- **35** — мутант с «Третьей рукой» (`multipleArms: 3, thirdArm`) — `allHandsOnWeapon: true` → `true`, `false` → `false`; лазган (`basic`) без `allHandsOnWeapon` → `false` (не тяжёлое — флаг не читается).
- **35a** — синтетическая рука `{ id: 'unarmed:L', mode: 'melee', weaponClass: null }` → `false`, не `RangeError`.
- **36** — пять ошибок данных — `RangeError` (weapon без `id`; `weaponClass: 5`; `traits.autostabilized: 'yes'`; `gravSuspensor: 1`; `thirdArm` + тяжёлое без `allHandsOnWeapon`).
- Ожидания из таблиц, без подставленных исходов.

## 3. Валидация `creature` и прочее поведение

- **`creatureOf` (общий) не ломает вызов для существ без «Многорукого»:** проверка требует только объект с объектом `traits` — `multipleArms`/`thirdArm`/`autostabilized` читаются условно (проверено: гвардеец `{ traits: {} }` — ok; `thirdArm: false` — ok). Прежние функции модуля (`multiArm*`, `phaseShiftGrant`, `harmAdmission`, `isIncorporeal`, `traitSkillModifiers`) — не тронуты; `actions.mjs` — не менялся (стык — вход вызывающей стороны); прежние 1146 тестов — зелёные.

## Замечания (не блокирующие)

- **O1:** `autostabilized` не проверяет `creature.traits` как «блок профиля» — читает только два ключа; чужие ключи проходят молча. Соответствует формализации п. 8 (вход `creature.traits.*` поимёнован).
- **O2:** Порядок проверок: `weapon` → `weaponClass` → flags traits/weapon → `allHandsOnWeapon` (при `thirdArm` и heavy) → критерий. Если `weaponClass` не-heavy и `thirdArm` задан — флаг не читается, ошибки по не-boolean flags всё равно проверяются до возврата `false` (проверено: `gravSuspensor: 1` с `basic` — `RangeError`). Соответствует формализации, где валидация входов идёт до результата.
- **O3:** Сравнение `w.weaponClass !== "heavy"` — строковое равенство; `weaponClass: "heavy "` (с пробелом) не подходит. Соответствует формализации (точное равенство `'heavy'`).

## Проверки

- `npm ci` → `npm run -s check`: lint-v14 OK; тесты **1152/1152** (+6: кейсы 32–36, 35a); i18n OK (131); карточки 53 (implemented 53); tables OK (31).
- Пробы ручного запуска (П1–П5): все три источника (`autostabilized`, `gravSuspensor`, `thirdArm` ∧ `allHandsOnWeapon`), границы `weaponClass: null`, условная обязательность `allHandsOnWeapon` (в т. ч. при другом источнике), все данные-ошибки, валидация `creature` без «Многорукого», кейс 33 через живые `canUseAction`/`attackTestModifiers`/`validateTurn` (в т. ч. сравнение без `braced`) — все зелёные.
