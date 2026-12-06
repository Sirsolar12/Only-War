

## C-038 · открыта
- Тип: исправления по решению
- Карточка: `rules-spec/08-combat/OW-COMBAT-CIRCUMSTANCES.md` (и ещё 3 карточки: `CRIT-EXPLOSIVE`, `QUALITY-INDIRECT`, `TWO-WEAPON`)
- Снимок: `aef50c35`
- Ждёт: Q-190
- Модуль: `system/module/data/circumstances.mjs`, `system/module/data/crit-rows/explosive.mjs`, `system/module/data/quality-indirect.mjs`, `system/module/data/two-weapon.mjs`; тесты — соответствующие `tests/rules/*.test.mjs`
- Отчёт: `rules-spec/digests/2026-12-06-code-d127-C-038.md`

### Задание
**Код по решению D-127** (`.agents/DECISIONS.md`). К каждому пункту — тест по кейсу карточки.
- **«г»** `resolveOpposedVsHelpless`: полная ничья `dos` и `bonus` → `{ winner: 'a', outcome: 'win', dos: auto.dos }`; если автоуспех у обеих сторон (форма входа — по карточке п. 5) → `gmDecision`. Кейс 32b; JSDoc.
- **«д»** CIRCUMSTANCES: тень — `target.dim` (снимается `ignoreDim`), `target.obscured` — туман, дымка, дым; поправить JSDoc/подписи источников модификаторов (поведение флагов не меняется). Кейс 32c.
- **«в»** `crit-rows/explosive.mjs`, 8-12/10+: радиус волны — радиус `ammoBlast` строки 9, если детонация была; иначе свой 1к10. Форма выхода — по выбору исполнителя в рамках DSL (`radius` со ссылкой на радиус детонации), с JSDoc; кейсы 10, 10a.
- **«л»** `quality-indirect.mjs`: `suppressingFire` и `calledShot` по невидимой цели — штраф −10 (снимается `comradeAssist`), `actionType`/`grant` — `null` (тип и так полный), «Бомбардир» не уменьшает; прочие действия — `outsideScope` как сейчас. Кейс 13z.
- **«м»** `two-weapon.mjs`: предмет пустой руки `{ id: 'unarmed:left'|'unarmed:right', unarmed: true, oneHanded: true }` принимается как оружие пары (вызывающая сторона подаёт его только при природном оружии / «Кулачном бойце»); `null` — по-прежнему `NOT_TWO_ITEMS`. Кейс 15a.
- Записи «Код» карточек — дописать.
- **Решения:** D-013…D-127 — правила.

Отчёт пиши строго в указанный файл.
