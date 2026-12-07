## Q-207 · открыта
- Тип: ревью кода
- Карточка: `rules-spec/08-combat/OW-COMBAT-ACTIONS.md` (и ещё: `ORDERS`, `DOUBLES-COMRADE`, `CONTACT`, `CIRCUMSTANCES`, `CRITICAL`, `QUALITY-ONHIT`, `UNARMED-GRAPPLE`, `SUPPRESSION`, `CRIT-IMPACT`)
- Снимок: `ce5645f2`
- Исполнитель: `arena/b2e1a170-only-war@ce5645f (C-041)`
- Отчёт: `rules-spec/digests/2026-12-07-backlog-group1-code-review-ce5645f2.md`

### Задание
**Ревью кода (объём — C-041: группа 1 бэклога, D-132…D-135)** — по разделу «Ревью кода» этого файла. Задание исполнителя — история `.agents/CODE_QUEUE.md` (C-041), отчёт `rules-spec/digests/2026-12-07-code-backlog-group1-C-041.md`; дифф — `git diff e42688d8 ce5645f2 -- system/ tests/`. Карточки — на снимке `ae919a16` (= `ce5645f2` по правилам).
1. `actions.mjs` п. 12 (принуждение): режимы и исключённые `id`, поля приёмов (булевы / `replaceAttack`), перемещающие действия строк 4/6, `prone` (+`inCover` сильнее), проверка остатка после подъёма (именно этот подъём), «Невозможность» — перебор кандидатов каталога и грантов через п. 2a, `CAPPED` раньше `COMPULSION`, `compelled` при неактивном требовании; кейсы 72–74, 78–80, 83–92 — без подгонки.
2. `actions.mjs` п. 2a / п. 3 / п. 8: `cap: 'all'` (свободные, `outsideBudget`, `sustain`), `canActOutOfTurn`, `useDelayedAction` (право сохраняется), `ownTurn`-грант и требования «Контрольного выстрела»; кейсы 75–77, 81, 82, 87. Потребители `canActOutOfTurn`: `orders.mjs` `repositionOutOfTurn`, `suppression.mjs` `overwatchTrigger`, `critical-effects.mjs` `extraAttackAllowed` — соответствие карточкам (контроль не снимается, грант сгорает); нет ли циклов импортов.
3. `critical.mjs` шаги 1а/1б и выход `received`; `quality-onhit.mjs` — вход `received` (обязателен только при `hit`), путь `applyOnHit` с внутренним конвейером записи (`ctx.target`): **нет ли двойного применения медали/временных ран** при вызове после `resolveHitDamage`; осознанно изменённые тесты dealt → received (D-134 «в»); кейсы CRITICAL 44–46, QUALITY-ONHIT 32–35, 6/10/21.
4. `orders.mjs`: `acquired`/`tier`, `playDead` (`canHear`, `CANNOT_HEAR`, `playingDeadEnded` только у принятого), «Тактическое отступление» — новый код `COMMAND_FAILED` при провале (в карточке: «провал — эффекта нет») — допустим ли как выход или расхождение; кейсы 30–34. `doubles-comrade.mjs`/`contact.mjs` `playingDead` (25–27, CONTACT 27); `circumstances.mjs` `attackBans` (36–37).
5. `unarmed-grapple.mjs`: профиль `luminen`, без −20, `damage` с «Борцом» (+winnerDos, D-133 «д»), выход `ownerToughnessTest`; кейсы 51–52.
- **Решения:** D-013…D-135 — правила.

Отчёт пиши строго в указанный файл.
