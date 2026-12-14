# C-054 — код: «Автостабилизация» (B-059, D-143) — `autostabilized`

## Вердикт
готово. П. 8 карточки `OW-COMBAT-CREATURE-TRAITS` (снимок `b29bd20e`, проверка Q-240 PASS_WITH_NOTES — редакционные правки и кейс 35a включены) реализован точно по заданию: новый экспорт `autostabilized({ creature, weapon, allHandsOnWeapon? })`, кейсы 32–36 и 35a дословно. ACTIONS **не менялся** — стык D-143 «б» исполняется вызывающей стороной (`braced: braced || autostabilized(…)`), кейс 33 — через живые функции ACTIONS. Прочее поведение модуля не менялось. `npm ci` → `npm run -s check`: тесты **1152/1152** (+6 кейсов 32–36, 35a); lint-v14 OK; i18n OK (131); карточек 53 (implemented: 53); tables OK (31).

## Реализация (`system/module/data/creature-traits.mjs`, п. 8)
- **`autostabilized({ creature, weapon, allHandsOnWeapon? })` → boolean**:
  - `false`, если `weapon.weaponClass ≠ 'heavy'` — в том числе `null` (синтетическая рука п. 0, кейс 35a — не `RangeError`);
  - иначе `true`, если выполнено **любое**: `creature.traits.autostabilized` (любое тяжёлое оружие существа — огрин, «Талос», мутант-здоровяк и т. п. [Ц27]); `weapon.gravSuspensor` (только это оружие [Ц28]); `creature.traits.thirdArm` ∧ `allHandsOnWeapon` («Третья рука» [Ц9]). Иначе `false`.
- **Валидация** (`RangeError`): `weapon` не объект или без непустого `id`; `weaponClass` не строка и не `null` (кейс 36 `5`); `traits.autostabilized` / `traits.thirdArm` / `weapon.gravSuspensor` заданы и не boolean (`'yes'`, `1`); `allHandsOnWeapon` не boolean, **когда обязателен** — при `thirdArm` и тяжёлом оружии, даже если другой источник уже даёт `true` (в т. ч. отсутствует → `RangeError`); при не-тяжёлом оружии флаг **не читается** и не валидируется (кейс 35: лазган без `allHandsOnWeapon` → `false`).
- **Стык с ACTIONS** (D-143 «б») — код ACTIONS не менялся: вызывающая сторона передаёт в ACTIONS п. 4 (модификаторы) и п. 5 (требования) `braced: braced || autostabilized(…)`. Проверено живыми функциями на кейсе 33: тяжёлый стаббер (`–/–/8`) огрина — `canUseAction('fullAuto', { weapon: { rof: { full: 8 }, heavy: true, braced: true } })` → ok (`REQUIREMENT` очередей нет, ACTIONS п. 5); `attackTestModifiers({ id: 'fullAuto', mode: 'ranged', heavy: true, braced: true })` → `[{ action: −10 }]` (без −30 п. 4.4); `validateTurn([move (half), fullAuto])` → ok (перемещение «установку» не снимает — состояние braced передаёт вызывающая сторона). Грант `heavyBurstUnbraced` не нужен и не дублируется.

## Тесты (`tests/rules/creature-traits.test.mjs`, кейсы 32–36, 35a дословно)
- **32**: огрин (`traits.autostabilized`) — тяжёлый стаббер `true`, «Потрошитель» (`basic`) `false`; гвардеец без особенности — `false`.
- **33**: `braced = false || autostabilized(огрин, HS)` → `true`; ход `[move (half), fullAuto]` — `validateTurn` ok; `canUseAction` → ok без `REQUIREMENT`; модификатор `fullAuto` — `[{ action: −10 }]` без −30.
- **34**: автопушка М34 с `gravSuspensor: true` → `true`; тяжёлый стаббер без подвеса → `false` (гравиподвес — только своё оружие).
- **35**: мутант с «Третьей рукой» (`multipleArms: 3, thirdArm`) — `allHandsOnWeapon: true` → `true`, `false` → `false`; лазган (`basic`) без `allHandsOnWeapon` → `false` (не тяжёлое — флаг не читается).
- **35a**: синтетическая рука `{ id: 'unarmed:L', mode: 'melee', weaponClass: null }` → `false`, не `RangeError`.
- **36**: пять ошибок данных — `RangeError` (weapon без `id`; `weaponClass: 5`; `traits.autostabilized: 'yes'`; `gravSuspensor: 1`; `thirdArm` + тяжёлое без `allHandsOnWeapon`).

## Карточка
`OW-COMBAT-CREATURE-TRAITS` — запись «Код» (C-054) в журнале после ревью Q-240; заголовок/ключевые слова/п. 8/кейсы уже в карточке (снимок аналитика); статус `implemented`.

## Не менялось
`actions.mjs` (стык — вход вызывающей стороны, кейс 47 зелёный), прочие функции `creature-traits.mjs` (`multiArm*`, `phaseShiftGrant`, `harmAdmission`, `isIncorporeal`, `traitSkillModifiers`), остальные модули и карточки. Прежние 1146 тестов — зелёные.

## Проверка
`npm ci` → `npm run -s check`: тесты **1152/1152** (было 1146 после C-053: +6 кейсов CREATURE-TRAITS 32–36, 35a); lint-v14 OK; i18n OK (131 ключей); карточек 53 (implemented: 53); tables OK (31).

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-08.
