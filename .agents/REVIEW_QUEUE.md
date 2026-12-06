

## Q-192 · открыта
- Тип: короткая проверка правок карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-ORDERS.md` (и ещё: `CIRCUMSTANCES`, `QUALITY-INDIRECT`, `CONDITIONS`)
- Снимок: `36f81971`
- Отчёт: `rules-spec/digests/2026-12-06-q191-fix-review-36f81971.md`

### Задание
**Повторная проверка (объём: исправления по Q-191)** — `git show 36f81971 -- rules-spec/08-combat/` и отчёт `rules-spec/digests/2026-12-06-q190-fix-review-75bda39b.md`.
1. ORDERS п. 6 (замечание Q-191): замена задачи по бюджету п. 1 (в текущем ходу — только при свободном полном действии), прежняя прерывается без второго исполнения, срок новой — `max(1, N − helpers)`; кейс 21a — пересчитать по коду `orders.mjs` (`giveOrder`, снимок) и п. 1; запись «Код».
2. Рекомендации: CIRCUMSTANCES п. 5 шаг 4 (`winner` — сторона с автоуспехом) и историческая запись C-013; QUALITY-INDIRECT 13z (`braced`, длинная очередь); CONDITIONS п. 6 — контракт времени таймера, кейс 25e.
- **Вердикт — по каждой карточке отдельно.** Статусы не менять.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.

## Q-193 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-FIRE.md` (и ещё: `CONDITIONS`, `QUALITY-INDIRECT`, `QUALITY-ONHIT`, `EVASION`, `MANOEUVRES`, `ACTIONS`, `CRITICAL`)
- Снимок: `27d279fa`
- Исполнитель: `arena/b2e1a170-only-war@496719b8 (C-039)`
- Отчёт: `rules-spec/digests/2026-12-06-backlog-code-review-27d279fa.md`

### Задание
**Ревью кода (объём — пакет C-039)** — по разделу «Ревью кода» этого файла. Задание исполнителя — история `.agents/CODE_QUEUE.md` (C-039), отчёт `rules-spec/digests/2026-12-06-code-backlog-C-039.md`.
1. `fire.mjs`: `exposureDamage` + `ctx.burning` (21g, D-120 «д»); `directionD10` паники через `scatterDirection` (`0` = 10, 21h), грани урона — 1–10.
2. `quality-indirect.mjs`: `gmPenalties` только при ¬`seesTarget`. `quality-onhit.mjs`: без `dealt` у порога «dealt ≥ 1» — `RangeError` (Q-188 O1), остальные особенности не задеты.
3. `conditions.mjs` (B-028: порядок проверок `startVacuum`, JSDoc), `evasion.mjs` (B-025), `manoeuvres.mjs` (B-026) — только валидация, поведение на валидных входах прежнее.
4. Тесты: 21g, 21h, 25d, 7b, 53z1 (стаббер), 20a, новые `RangeError` — без подгонки; сценарии `tests/scenarios/` не сломаны.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.

