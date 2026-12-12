# C-060: исправления по калибровочной перепроверке Q-253 (B2–B6)

Карточки: `OW-COMBAT-TALENTS-MISC`, `OW-COMBAT-SPECIAL-COMRADES`, `OW-COMBAT-CREATURE-TRAITS`
(снимок = HEAD ветки аналитика на момент взятия, `9222c56`). Источник замечаний:
`rules-spec/digests/2026-12-10-engine-calibration-recheck.md` (B2–B6 и «Ответ аналитика»).
B1 (`@see`) в задачу не входит — бэклог B-063. `npm run -s check` зелёный: lint-v14, тесты
**1242/1242** (было 1241), i18n 259 ключей, rules/tables OK.

## B2 — TALENTS-MISC: регрессионная защита `psychicFire` (только тест)

`tests/rules/talents-misc.test.mjs`, кейс 13: добавлено
`fireAdmission({ target: { immune: ["fire"] }, attack: { psychicFire: "yes" } })` → `RangeError`.
Код не менялся (валидация обоих флагов в `fireAdmission` уже была — мутация «исключить
`psychicFire` из цикла» теперь ловится тестом).

## B3 — SPECIAL-COMRADES: границы D-014 в «Перехвате» (только тест)

`tests/rules/special-comrades.test.mjs`, кейс 33 дополнен двумя группами через `testModifiers`
(предел ±60, D-016):

- цель −20 (ББ 40, модификатор −60): бросок **01** → `success: true`, бросок 02 → `false`;
- цель 100 (ББ 40, модификатор +60): бросок 99 → `true`, бросок **100** → `success: false`.

Мутант `roll <= target` теперь падает на обоих краях (раньше проходил файл 34/34). Код не
менялся.

## B4 — CREATURE-TRAITS: регрессионная защита `source.force` (только тест)

`tests/rules/creature-traits.test.mjs`, кейс 29: добавлено
`harmAdmission({ attacker: { traits: {} }, target: BROTHER, source: { psychic: false, force: "yes" } })`
→ `RangeError`. Код не менялся.

## B5 — SPECIAL-COMRADES: согласованность `heal` с состоянием (код + тесты)

`system/module/data/special-comrades.mjs`: новая внутренняя `checkHealConsistency(c)` рядом с
`checkHeal` — если поле `heal` задано, то требуется `hasFourStages(c)` и
`state ∈ { lightlyWounded, heavilyWounded }`, иначе `RangeError`. Вызывается:

- `comradeHit` — сразу после проверки `state`, **до** ранних выходов п. 2.1 (мёртв) и п. 2.1a/2.2
  (укрытие, поле «Клипея»): `dead` с заданным `heal` — ошибка данных, а не «без изменений»
  (уточнение п. 0 после ревью Q-254);
- `healMedicae` — до проверки наличия `heal`: `healthy` с заданным `heal` — ошибка, а не
  успешное лечение;
- `healTick` — до раннего выхода «без счётчика»: `dead` с заданным `heal` больше не
  «воскресает» (воспроизведение Q-253 давало `healthy`), а бросает `RangeError`.

`@throws`-контракты JSDoc всех трёх функций дополнены. Тест B5 (новый блок после кейса 12):
`healTick` с `state: 'dead'` + `heal`, `healMedicae` с `state: 'healthy'` + `heal`,
`comradeHit` обычного товарища с `heal` (без четырёх состояний), `comradeHit` `dead` + `heal`
(до раннего выхода), `healTick` `healthy` + `heal` у огрина — все `RangeError`. Существующие
тесты «healthy/dead без `heal` — без изменений» не затронуты.

## B6 — CREATURE-TRAITS: булевы признаки строго boolean (код + тесты)

`system/module/data/creature-traits.mjs`: новая внутренняя `boolTraitsOk(traits, names)` —
`undefined` = `false`, заданный не-boolean признак → `RangeError` (нормализация «Демоническое
(Х)» и пси-рейтинга — у вызывающей стороны, п. 0 после ревью Q-254/Q-253 B6). Валидация
расставлена по местам чтения:

- `isIncorporeal` — `incorporeal`, `phase`;
- `phaseShiftGrant` — `phase`;
- `harmAdmission` — у атакующего `incorporeal`, `phase`, `daemonic`, `warpEntity`, `psyker`,
  `harmsMaterial`, у цели `incorporeal`, `phase` (на входе, до ветвей результата).

`Boolean(...)` в `harmAdmission` убран: `daemonic === true`, `psyker === true` — строка `"no"`
больше не считается доказательством признака (воспроизведение Q-253 давало допуск). Контракт
`multipleArms` (целое Х ≥ 2 или `null`) не тронут (ревью Q-254 B1). `naturalWeapon` функциями
модуля не читается — правило п. 0 действует для будущих мест чтения.

Тесты: кейс 29 дополнен `daemonic: "no"` и `psyker: "no"` → `RangeError`, а также
`phaseShiftGrant({ traits: { phase: "yes" } })` → `RangeError`; существующие тесты с
`daemonic: 3` / `psyker: 4` заменены на `true` (кейсы 21, 23, 30 — ожидаемые исходы не
изменились).

## Сценарии `tests/scenarios/`

Не менялись. Проверено: сценарные фикстуры уже передают булевы признаки (`psyker: true`,
`daemonic: true`), ни один сценарий после B6 не падает — описывать нечего.

## Журналы карточек

По одной записи «**Код** (C-060, …)» в конец «Журнала» каждой из трёх карточек; существующие
строки, статусы и поля не менялись.

## Проверка

`npm run -s check` — зелёный: eslint, `lint-v14: OK`, тесты **1242/1242**, `i18n: OK (259
ключей)`, `rules:check OK`, `tables: OK (31)`. (`npm ci` перед прогоном — снапшот очистил
`node_modules`.)
