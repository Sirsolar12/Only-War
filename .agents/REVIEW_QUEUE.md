

## Q-194 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-CIRCUMSTANCES.md` (и ещё: `CRIT-EXPLOSIVE`, `QUALITY-INDIRECT`, `TWO-WEAPON`, `ACTIONS`, `CRIT-IMPACT`, `CONTACT`, `AMMO`, `ORDERS`)
- Снимок: `9c44f136`
- Исполнитель: `arena/b2e1a170-only-war@409187b0 (C-038)`
- Отчёт: `rules-spec/digests/2026-12-06-d127-d129-code-review-9c44f136.md`

### Задание
**Ревью кода (объём — C-038, решения D-127 и D-129)** — по разделу «Ревью кода» этого файла. Задание исполнителя — история `.agents/CODE_QUEUE.md` (C-038), отчёт `rules-spec/digests/2026-12-06-code-d127-d129-C-038.md`.
1. `circumstances.mjs` `resolveOpposedVsHelpless` (D-127 «г»): шаг 4 — победа стороны с автоуспехом; форма входа `other.auto`; обе с автоуспехом → `gmDecision`; кейсы 32b–32e. Подписи источников «д» (поведение флагов прежнее).
2. `crit-rows/explosive.mjs` 8-12/10+ (D-127 «в»): форма радиуса `{ detonation: 'ammoBlast', else: '1к10' }` — согласована ли с DSL `area` CRITICAL п. 5 и с тем, кто раскатывает кости; кейсы 10, 10a.
3. `quality-indirect.mjs` (D-127 «л»): `INDIRECT_SHOT_ACTIONS`, `actionType`/`grant` `null`, «Бомбардир» не действует; кейс 14 переведён на `charge` — не ослаблен ли.
4. `contact.mjs` `followMove` (D-129 «б»): обязательный `moveId`, `comrade.state` при `run`, порядок проверок; копия набора состояний `canRun` (ORDERS п. 7) — риск расхождения; `autoFollow`.
5. `ammo.mjs` `reload` (D-129 «в»): `jamFreeReload` при `extended`; 17a/19 без сигнала — прежние.
6. Тесты 53n2 (в т. ч. вариант `[crit c1, ww E1, ww E2]` — откуда грант до серии и не противоречит ли D-129 «а»), 15a, 8a, 27h, 21a, `comrades-state` сценарий — без подгонки.
- **Решения:** D-013…D-129 — правила.

Отчёт пиши строго в указанный файл.

