

## Q-187 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-AMMO-SPECIAL.md` (и ещё 1 карточка: `OW-COMBAT-UNARMED-GRAPPLE`)
- Снимок: `2fb880b8`
- Исполнитель: `arena/b2e1a170-only-war@c59f5c8 (C-033, C-034)`
- Отчёт: `rules-spec/digests/2026-12-06-ammo-special-grapple-code-review-2fb880b8.md`

### Задание
**Ревью кода (объём — исправления C-033 и C-034)** — по разделу «Ревью кода» этого файла.
1. `system/module/data/ammo-special.mjs` (C-033, Q-178 B1 + Q-180/Q-183): `fits` каталога дословно по нормативной таблице п. 0; O1 (удалён `weaponTraits`); O3 (id `manStopper`, нет остатков `telescopic`); кейсы 26a–26e.
2. `system/module/data/unarmed-grapple.mjs` (C-034, T-002): `self.external`/`other.external` во всех сторонах тестов захвата (`controllerAction`, `victimAction` с `escape`/`reverse`/`slip`, сопротивление), до предела ±60; кейс 50a; `tests/scenarios/melee.test.mjs` — изменён только флаг `todo`.
3. Тесты `tests/rules/ammo-special.test.mjs`, `tests/rules/unarmed-grapple.test.mjs` — без подгонки.
4. Отчёты исполнителя `rules-spec/digests/2026-12-06-code-q178-ammo-special-C-033.md`, `rules-spec/digests/2026-12-06-code-t002-grapple-C-034.md`.
- **Решения:** D-013…D-126 — правила.

Отчёт пиши строго в указанный файл.
