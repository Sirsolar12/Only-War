# C-044 — тесты по Q-210 (ACTIONS кейс 95, QUALITY-ONHIT кейс 36)

## Вердикт
готово. Тесты добавлены по правкам карточек Q-210 (снимок `c063f4d2`); `system/module/data/actions.mjs` и `quality-onhit.mjs` **не менялись** (кроме JSDoc) — как и ожидала проверка аналитика, смоки всех шести итогов кейса 95 и обоих ветвей кейса 36 совпали с таблицами до правок. `npm run -s check`: lint-v14 OK; тесты **985/985** (+2); i18n OK (131); карточек 49 (implemented 49); tables OK (31).

## Изменения
- **ACTIONS кейс 95** (`tests/rules/actions.test.mjs`, п. 12 + п. 2a; D-136 «д», ревью Q-210 B1/B2) — шесть итогов дословно. Фикстура: строка 0, `held: 'melee'`, без внезапности, грантов нет. (а) `actionCaps [{ s1, oneHalf }]`, `sustain: 'half'`: `[]` → ok (кандидат `standardAttack` half вместе с поддержанием half нарушает п. 2a — требование не действует); `[standardAttack melee (compelled)]` → `CAPPED` (п. 2a раньше п. 12). (б) то же, `sustain: null`: `[]` → `COMPULSION` (кандидат проходит п. 2a — требование действует); атака → ok. (в) `actionCaps []`: `sustain: 'full'` + `[standardAttack melee (compelled)]` → `FULL_PLUS_HALF`; `sustain: 'half'` (наиболее требовательная сила прекращена) → ok (два частичных; поддержание уменьшается, не обязательно `null`).
- **QUALITY-ONHIT кейс 36** (`tests/rules/quality-onhit.test.mjs`, п. 0, п. 6, [Ц12]; ревью Q-210 B3) — «Оглушающее (1)» по цели с «Порождением кошмаров» (`stun ∈ immune`), БС 3: `dealt` 0 → `{ applied: true, noTest: true, prone: false }` (теста нет, не сбит); `dealt` 4 → `{ applied: true, noTest: true, prone: true }` (теста нет, сбит с ног — порог сбивания `dealt > sb` независим от теста).
- **JSDoc `applyOnHit`** (`quality-onhit.mjs`): к фразе о тесте у достигшего попадания добавлено «если `stun ∉ immune`» (при иммунитете теста нет, но порог сбивания проверяется — кейс 36), формулировка приведена дословно к карточке п. 0.
- **Код не менялся**: поведение `validateTurn`/`compulsionImpossible` и `concussiveHit` подтверждено смоками до правок и полным прогоном.

## Карточки
`OW-COMBAT-ACTIONS` и `OW-COMBAT-QUALITY-ONHIT` — короткие записи «Код» (кейсы 95 и 36, модули не менялись).

## Не менялось
Модули (кроме JSDoc `applyOnHit`), сценарии, существующие тесты (983 прежних без изменений, кейсы 93–94 из C-042/C-043 зелёные).

## Проверка
`npm run -s check`: lint-v14 OK; тесты **985/985** (было 983, +2 — кейсы 95 и 36); i18n OK (131 ключей); карточек 49 (implemented: 49); tables OK (31). Файлов кода/тестов просмотрено: 143 — OK.

---
Исполнитель: агент Arena (ветка `arena/b2e1a170-only-war`), 2026-12-08.
