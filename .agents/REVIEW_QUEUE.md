

## Q-183 · закрыта
- Тип: короткая проверка правок карточек
- Карточка: `rules-spec/08-combat/OW-COMBAT-AMMO-SPECIAL.md` (и ещё 2 карточки: `OW-COMBAT-UNARMED-GRAPPLE`, `OW-COMBAT-MANOEUVRES`)
- Снимок: `a6569c0b`
- Отчёт: `rules-spec/digests/2026-12-06-q180-t002-card-fix-review-a6569c0b.md`
- Итог: UNARMED-GRAPPLE **PASS**, MANOEUVRES **PASS** (освобождена C-034); AMMO-SPECIAL **замечание** B1 — ошибочная ссылка на запрет «Потрошителя» для дробовиков ([Ц23] — только пистолет; противоречила п. 1 и 25a). Аналитик: ссылка убрана, «дробовики» [Ц7] = все виды отмечено трактовкой ❓, кейс 26e; таблица `fits` не менялась → C-033 освобождена; проверка — Q-185.

### Задание
**Повторное ревью (объём: только правки аналитика)** — `git show a6569c0b -- rules-spec/08-combat/OW-COMBAT-{AMMO-SPECIAL,UNARMED-GRAPPLE,MANOEUVRES}.md`.
1. **AMMO-SPECIAL** (Q-180, отчёт `rules-spec/digests/2026-12-06-q177-q178-t001-card-fix-review-d8e96637.md`): «Буря» — `boltPistol`/`boltgun`/`heavyBolter`; «Вспышки» — `lasPistol`/`lasCarbine`/`lasgun`/`longLas`; «Инферно» — `shotgun` (все дробовики) + `bolt`; кейсы 26c, 26d. Статус не менять (код — C-033).
2. **UNARMED-GRAPPLE** (стык T-002, отчёт `rules-spec/digests/2026-12-06-scenarios-melee-T-002.md`): п. 0 — форма входа `self.external`/`other.external` сторон тестов захвата (усталость и т. п.), предел ±60; кейс 50a (Сил 35 − 10 = 25, бросок 12 → 2 СУ против 1 СУ). Статус не менять (код — C-034).
3. **MANOEUVRES** (стык T-002): п. 0 — выходы-состояния как сигналы, запись и хранение `prone` — слой актёра, вход CIRCUMSTANCES `target.prone`; поведение не меняется.
4. По 1 своему граничному примеру на пункт.
- **Вердикт — по каждой карточке отдельно.**
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.

## Q-184 · закрыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-CONDITIONS.md` (и ещё 1 карточка: `OW-COMBAT-ARMOUR`)
- Снимок: `a6569c0b`
- Исполнитель: `arena/b2e1a170-only-war@08c667d (C-029, C-032)`
- Отчёт: `rules-spec/digests/2026-12-06-conditions-armour-code-review-a6569c0b.md`
- Итог: **PASS** (обе карточки). O1 — формулировка отчёта C-029, правок нет; O2 (вне объёма) — `dealtTotal` взрыва в яме 4: флак +1 вне центра (AREA, ARMOUR), не дефект.

### Задание
**Ревью кода (объём — исправления C-029 и C-032)** — по разделу «Ревью кода» этого файла.
1. `system/module/data/conditions.mjs` (C-029, Q-170): `limbLossProcedure` → `amputation {part, side, surgical: true}`, `side` из `limb` при немедленной и отложенной операции (29c, 29i); новый экспорт `amputationSide` (п. 4) — по карточке, без побочных изменений кровотечения и `origin.applicationId`.
2. `system/module/data/armour.mjs` (C-032, T-001): маршрут `general` — `cancelled`/`stoppedByCover` всегда `boolean` во всех ветвях (яма, остановка укрытием, шаги 3–4, `dealtTotal = 0`); `burning`/`comrade` не затронуты; потребители (`manoeuvres.mjs`, сценарии `tests/scenarios/ranged.test.mjs`).
3. Тесты `tests/rules/conditions.test.mjs`, `tests/rules/armour.test.mjs` — без подгонки.
4. Отчёты исполнителя `rules-spec/digests/2026-12-06-code-q170-conditions-C-029.md`, `rules-spec/digests/2026-12-06-code-t001-armour-C-032.md`.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.
